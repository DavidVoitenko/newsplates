import { formatNumber, formatTick } from '../core/format';
import { clamp01 } from '../core/motion';
import { computeDomain, linearScale } from '../core/scale';
import { fitText, measureTextWidth, resolveVerticalLabels, truncateText } from '../core/text';
import type { Point, Rect, Tick } from '../core/types';

export interface VolatilityHorizon {
  label: string;
  min: number;
  max: number;
  p25?: number;
  median?: number;
  p75?: number;
  current: number;
}

export interface ConeXTick {
  index: number;
  x: number;
  label: string;
  box: Rect;
}

export interface ConeEndLabel {
  id: 'max' | 'current' | 'median' | 'min';
  text: string;
  fontSize: number;
  anchor: Point;
  box: Rect;
  leaderPath: string | null;
}

export interface VolatilityConeLayout {
  width: number;
  height: number;
  chartRect: Rect;
  yTicks: Tick[];
  xTicks: ConeXTick[];
  tickFontSize: number;
  sliceXs: number[];
  outerBandPath: string;
  innerBandPath: string;
  upperPath: string;
  lowerPath: string;
  medianPath: string;
  currentPath: string;
  currentPoints: Point[];
  endLabels: ConeEndLabel[];
  lastPercentile: number;
}

export interface LayoutVolatilityConeInput {
  horizons: readonly VolatilityHorizon[];
  width: number;
  height: number;
  scale?: number;
  currentLabel?: string;
  suffix?: string;
  decimals?: number;
}

const linePath = (pts: readonly Point[]): string =>
  pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');

const bandPath = (top: readonly Point[], bottom: readonly Point[]): string => {
  if (top.length < 2) return '';
  const fwd = top
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ');
  const back = [...bottom]
    .reverse()
    .map((p) => `L ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ');
  return `${fwd} ${back} Z`;
};

const pickXTicks = (
  horizons: readonly VolatilityHorizon[],
  xs: readonly number[],
  chartRect: Rect,
  fontSize: number,
  scale: number,
): ConeXTick[] => {
  if (horizons.length === 0) return [];
  const gap = Math.round(18 * scale);
  const y = chartRect.y + chartRect.height + Math.round(10 * scale);
  const h = Math.round(fontSize * 1.2);
  const make = (index: number): ConeXTick => {
    const label = truncateText(
      horizons[index].label,
      Math.min(chartRect.width * 0.4, 150 * scale),
      fontSize,
      'figures',
    );
    const w = measureTextWidth(label, fontSize, 'figures');
    const x = xs[index];
    const left = Math.min(chartRect.x + chartRect.width - w, Math.max(chartRect.x, x - w / 2));
    return { index, x, label, box: { x: left, y, width: w, height: h } };
  };
  if (horizons.length === 1) return [make(0)];
  const first = make(0);
  const last = make(horizons.length - 1);
  if (first.box.x + first.box.width + gap > last.box.x) return [first];
  const out: ConeXTick[] = [first];
  for (let i = 1; i < horizons.length - 1; i += 1) {
    const cand = make(i);
    const prev = out[out.length - 1];
    if (
      cand.box.x >= prev.box.x + prev.box.width + gap &&
      cand.box.x + cand.box.width + gap <= last.box.x
    ) {
      out.push(cand);
    }
  }
  out.push(last);
  return out;
};

export const layoutVolatilityCone = (input: LayoutVolatilityConeInput): VolatilityConeLayout => {
  const scale = input.scale ?? 1;
  const width = Math.max(220, input.width);
  const height = Math.max(160, input.height);
  const tickFontSize = Math.round(26 * scale);
  const suffix = input.suffix ?? '%';
  const decimals = input.decimals ?? 1;

  const clean = input.horizons.map((h) => {
    const rawLo = Number.isFinite(h.min) ? h.min : 0;
    const rawHi = Number.isFinite(h.max) ? h.max : rawLo;
    const min = Math.min(rawLo, rawHi);
    const max = Math.max(rawLo, rawHi);
    const span = max - min;
    const p25 =
      h.p25 !== undefined && Number.isFinite(h.p25)
        ? Math.min(max, Math.max(min, h.p25))
        : min + span * 0.25;
    const p75 =
      h.p75 !== undefined && Number.isFinite(h.p75)
        ? Math.min(max, Math.max(p25, h.p75))
        : min + span * 0.75;
    const median =
      h.median !== undefined && Number.isFinite(h.median)
        ? Math.min(p75, Math.max(p25, h.median))
        : (p25 + p75) / 2;
    const current = Number.isFinite(h.current) ? h.current : median;
    return { label: h.label, min, p25, median, p75, max, current };
  });

  const domain = computeDomain(
    clean.flatMap((h) => [h.min, h.max, h.current]),
    { padding: 0.1, tickCount: 5 },
  );
  const yLabels = domain.ticks.map((v) => formatTick(v, domain.step, { suffix }));
  const widestY = yLabels.reduce(
    (m, s) => Math.max(m, measureTextWidth(s, tickFontSize, 'figures')),
    0,
  );
  const leftGutter = Math.min(width * 0.22, Math.ceil(widestY + 20 * scale));
  const leaderGap = Math.round(20 * scale);
  const railW =
    clean.length > 0
      ? Math.max(
          Math.round(196 * scale),
          Math.min(Math.round(280 * scale), Math.round(width * 0.24)),
        )
      : 0;
  const topBand = Math.round(16 * scale);
  const bottomBand = Math.round(48 * scale);

  const chartRect: Rect = {
    x: leftGutter,
    y: topBand,
    width: Math.max(80, width - leftGutter - railW - (clean.length > 0 ? leaderGap : 0)),
    height: Math.max(80, height - topBand - bottomBand),
  };

  const yScale = linearScale(
    [domain.min, domain.max],
    [chartRect.y + chartRect.height, chartRect.y],
  );
  const yTicks: Tick[] = domain.ticks.map((v, i) => ({
    value: v,
    position: yScale(v),
    label: yLabels[i],
  }));

  if (clean.length === 0) {
    return {
      width,
      height,
      chartRect,
      yTicks,
      xTicks: [],
      tickFontSize,
      sliceXs: [],
      outerBandPath: '',
      innerBandPath: '',
      upperPath: '',
      lowerPath: '',
      medianPath: '',
      currentPath: '',
      currentPoints: [],
      endLabels: [],
      lastPercentile: 0.5,
    };
  }

  const sliceXs = clean.map((_, i) =>
    clean.length === 1
      ? chartRect.x + chartRect.width / 2
      : chartRect.x + (i / (clean.length - 1)) * chartRect.width,
  );
  const toPts = (pick: (h: (typeof clean)[number]) => number): Point[] =>
    clean.map((h, i) => ({ x: sliceXs[i], y: yScale(pick(h)) }));

  const hiPts = toPts((h) => h.max);
  const loPts = toPts((h) => h.min);
  const p75Pts = toPts((h) => h.p75);
  const p25Pts = toPts((h) => h.p25);
  const medPts = toPts((h) => h.median);
  const curPts = toPts((h) => h.current);

  const last = clean[clean.length - 1];
  const lastX = sliceXs[sliceXs.length - 1];
  const railX = chartRect.x + chartRect.width + leaderGap;
  const railAvail = Math.max(60, width - railX);
  const curTitle = input.currentLabel ?? 'Current';
  const rawEnds: Array<{ id: ConeEndLabel['id']; label: string; y: number }> = [
    {
      id: 'max',
      label: `Max ${formatNumber(last.max, { decimals, suffix })}`,
      y: yScale(last.max),
    },
    {
      id: 'current',
      label: `${curTitle} ${formatNumber(last.current, { decimals, suffix })}`,
      y: yScale(last.current),
    },
    {
      id: 'median',
      label: `Med ${formatNumber(last.median, { decimals, suffix })}`,
      y: yScale(last.median),
    },
    {
      id: 'min',
      label: `Min ${formatNumber(last.min, { decimals, suffix })}`,
      y: yScale(last.min),
    },
  ];

  const prepared = rawEnds.map((e) => {
    const fit = fitText(e.label, {
      maxWidth: railAvail,
      preferredSize: Math.round(26 * scale),
      minSize: tickFontSize,
      maxLines: 1,
      profile: 'figures',
    });
    return {
      ...e,
      text: fit.lines[0] ?? '',
      fontSize: fit.fontSize,
      w: Math.min(railAvail, fit.width),
      h: Math.round(fit.fontSize * 1.24),
    };
  });
  const slots = resolveVerticalLabels(
    prepared.map((p) => ({ id: p.id, target: p.y, size: p.h })),
    chartRect.y,
    chartRect.y + chartRect.height,
    Math.round(10 * scale),
  );
  const byId = new Map(slots.map((s) => [s.id, s]));
  const elbowX = chartRect.x + chartRect.width + Math.round(leaderGap * 0.45);

  const endLabels: ConeEndLabel[] = prepared.map((p) => {
    const slot = byId.get(p.id);
    const top = slot ? slot.start : p.y - p.h / 2;
    const h = slot ? slot.size : p.h;
    const cy = top + h / 2;
    const leaderPath =
      Math.abs(cy - p.y) > 3 * scale || lastX < chartRect.x + chartRect.width - 2
        ? `M ${lastX.toFixed(1)} ${p.y.toFixed(1)} L ${elbowX.toFixed(1)} ${cy.toFixed(1)} L ${(railX - 5 * scale).toFixed(1)} ${cy.toFixed(1)}`
        : null;
    return {
      id: p.id,
      text: p.text,
      fontSize: p.fontSize,
      anchor: { x: lastX, y: p.y },
      box: { x: railX, y: top, width: p.w, height: h },
      leaderPath,
    };
  });

  const lastSpan = last.max - last.min;
  const lastPercentile = lastSpan > 0 ? clamp01((last.current - last.min) / lastSpan) : 0.5;

  return {
    width,
    height,
    chartRect,
    yTicks,
    xTicks: pickXTicks(clean, sliceXs, chartRect, tickFontSize, scale),
    tickFontSize,
    sliceXs,
    outerBandPath: bandPath(hiPts, loPts),
    innerBandPath: bandPath(p75Pts, p25Pts),
    upperPath: linePath(hiPts),
    lowerPath: linePath(loPts),
    medianPath: linePath(medPts),
    currentPath: linePath(curPts),
    currentPoints: curPts,
    endLabels,
    lastPercentile,
  };
};

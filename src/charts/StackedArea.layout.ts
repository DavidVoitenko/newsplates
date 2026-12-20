import { area as d3Area, curveLinear, curveMonotoneX, line as d3Line } from 'd3-shape';
import { formatNumber, formatTick } from '../core/format';
import { computeDomain, linearScale } from '../core/scale';
import { fitText, measureTextWidth, resolveVerticalLabels, truncateText } from '../core/text';
import type { Point, Rect, Tick } from '../core/types';

export interface StackedAreaSeries {
  id?: string;
  label: string;
  values: readonly (number | null)[];
  color?: string;
  highlight?: boolean;
}

export interface StackedBandPoint {
  index: number;
  x: number;
  y0: number;
  y1: number;
  raw: number;
  display: number;
}

export interface StackedAreaBand {
  id: string;
  index: number;
  label: string;
  highlighted: boolean;
  color?: string;
  runs: StackedBandPoint[][];
  areaPaths: string[];
  topPaths: string[];
  lastValue: number | null;
  lastShare: number | null;
  lastMidY: number | null;
  lastX: number | null;
}

export interface StackedAreaLabel {
  seriesId: string;
  seriesIndex: number;
  highlighted: boolean;
  color?: string;
  placement: 'inside' | 'rail';
  nameText: string;
  valueText: string;
  fontSize: number;
  valueFontSize: number;
  box: Rect;
  anchorPoint: Point | null;
  leaderPath: string | null;
}

export interface StackedAreaXTick {
  index: number;
  x: number;
  label: string;
  box: Rect;
}

export interface StackedAreaLayout {
  width: number;
  height: number;
  chartRect: Rect;
  mode: 'raw' | 'percent';
  yTicks: Tick[];
  xTicks: StackedAreaXTick[];
  tickFontSize: number;
  bands: StackedAreaBand[];
  directLabels: StackedAreaLabel[];
}

export interface LayoutStackedAreaInput {
  labels: readonly string[];
  series: readonly StackedAreaSeries[];
  width: number;
  height: number;
  scale?: number;
  mode?: 'raw' | 'percent';
  highlight?: string | number;
  prefix?: string;
  suffix?: string;
  decimals?: number;
  compact?: boolean;
  smooth?: boolean;
  labelPlacement?: 'auto' | 'rail';
}

const isValidNonNeg = (v: number | null | undefined): v is number =>
  typeof v === 'number' && Number.isFinite(v) && v >= 0;

const selectXTicks = (
  labels: readonly string[],
  xAt: (i: number) => number,
  chartRect: Rect,
  fontSize: number,
  scale: number,
): StackedAreaXTick[] => {
  if (labels.length === 0) return [];
  const gap = Math.round(22 * scale);
  const y = chartRect.y + chartRect.height + Math.round(12 * scale);
  const h = Math.round(fontSize * 1.2);
  const make = (index: number): StackedAreaXTick => {
    const label = truncateText(
      labels[index] ?? '',
      Math.min(chartRect.width * 0.45, 220 * scale),
      fontSize,
      'figures',
    );
    const w = measureTextWidth(label, fontSize, 'figures');
    const x = xAt(index);
    const left = Math.min(chartRect.x + chartRect.width - w, Math.max(chartRect.x, x - w / 2));
    return { index, x, label, box: { x: left, y, width: w, height: h } };
  };
  if (labels.length === 1) return [make(0)];
  const first = make(0);
  const last = make(labels.length - 1);
  if (first.box.x + first.box.width + gap > last.box.x) return [first];
  const out: StackedAreaXTick[] = [first];
  for (let i = 1; i < labels.length - 1; i += 1) {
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

const interpAtX = (run: readonly StackedBandPoint[], x: number): { y0: number; y1: number } => {
  if (x <= run[0].x) return { y0: run[0].y0, y1: run[0].y1 };
  const last = run[run.length - 1];
  if (x >= last.x) return { y0: last.y0, y1: last.y1 };
  for (let i = 0; i < run.length - 1; i += 1) {
    const a = run[i];
    const b = run[i + 1];
    if (x >= a.x && x <= b.x) {
      const t = b.x === a.x ? 0 : (x - a.x) / (b.x - a.x);
      return { y0: a.y0 + (b.y0 - a.y0) * t, y1: a.y1 + (b.y1 - a.y1) * t };
    }
  }
  return { y0: last.y0, y1: last.y1 };
};

/** Finds a guaranteed collision-free interior box strictly inside a stacked band. */
const findInsideBox = (
  runs: readonly StackedBandPoint[][],
  boxW: number,
  boxH: number,
  scale: number,
): Rect | null => {
  const marginX = Math.round(14 * scale);
  const minSlack = Math.round(16 * scale);
  let best: { rect: Rect; score: number } | null = null;

  for (const run of runs) {
    if (run.length < 2) continue;
    const minX = run[0].x + marginX;
    const maxX = run[run.length - 1].x - marginX;
    if (maxX - minX < boxW) continue;

    const candidates: number[] = [];
    for (let i = 0; i < run.length; i += 1) {
      candidates.push(run[i].x);
      if (i + 1 < run.length) candidates.push((run[i].x + run[i + 1].x) / 2);
    }

    for (const cx of candidates) {
      const xL = Math.max(minX, Math.min(maxX - boxW, cx - boxW / 2));
      const xR = xL + boxW;
      const sampleXs = [xL, xR];
      for (const pt of run) {
        if (pt.x > xL && pt.x < xR) sampleXs.push(pt.x);
      }
      let ceilY = -Infinity;
      let floorY = Infinity;
      for (const sx of sampleXs) {
        const { y0, y1 } = interpAtX(run, sx);
        if (y1 > ceilY) ceilY = y1;
        if (y0 < floorY) floorY = y0;
      }
      const slack = floorY - ceilY - boxH;
      if (slack >= minSlack) {
        const rightBias = (xL - minX) / Math.max(1, maxX - minX);
        const score = slack + rightBias * 6 * scale;
        if (!best || score > best.score) {
          best = {
            rect: { x: xL, y: (ceilY + floorY - boxH) / 2, width: boxW, height: boxH },
            score,
          };
        }
      }
    }
  }
  return best ? best.rect : null;
};

interface BuiltStage {
  chartRect: Rect;
  yTicks: Tick[];
  xTicks: StackedAreaXTick[];
  bands: StackedAreaBand[];
}

const buildStage = (
  input: LayoutStackedAreaInput,
  mode: 'raw' | 'percent',
  width: number,
  height: number,
  leftGutter: number,
  railReserve: number,
  topBand: number,
  bottomBand: number,
  domain: { min: number; max: number; step: number; ticks: number[] },
  yTickLabels: readonly string[],
  tickFontSize: number,
  scale: number,
  hlIndex: number,
): BuiltStage => {
  const chartRect: Rect = {
    x: leftGutter,
    y: topBand,
    width: Math.max(80, width - leftGutter - railReserve),
    height: Math.max(60, height - topBand - bottomBand),
  };
  const catCount = Math.max(input.labels.length, ...input.series.map((s) => s.values.length));
  const xAt = (i: number): number =>
    catCount <= 1
      ? chartRect.x + chartRect.width / 2
      : chartRect.x + (i / (catCount - 1)) * chartRect.width;
  const yScale = linearScale(
    [domain.min, domain.max],
    [chartRect.y + chartRect.height, chartRect.y],
  );
  const yTicks: Tick[] = domain.ticks.map((v, i) => ({
    value: v,
    position: yScale(v),
    label: yTickLabels[i],
  }));
  const xTicks = selectXTicks(input.labels, xAt, chartRect, tickFontSize, scale);

  const complete: boolean[] = Array.from({ length: catCount }, (_, c) => {
    if (input.series.length === 0) return false;
    const vals = input.series.map((s) => s.values[c]);
    if (!vals.every(isValidNonNeg)) return false;
    if (mode === 'percent') return vals.reduce((acc, v) => acc + v, 0) > 0;
    return true;
  });
  const totals = complete.map((ok, c) =>
    ok ? input.series.reduce((acc, s) => acc + (s.values[c] as number), 0) : null,
  );
  const accBottom = Array.from({ length: catCount }, () => 0);

  const areaGen = d3Area<StackedBandPoint>()
    .x((p) => p.x)
    .y0((p) => p.y0)
    .y1((p) => p.y1)
    .curve(input.smooth ? curveMonotoneX : curveLinear);
  const topGen = d3Line<StackedBandPoint>()
    .x((p) => p.x)
    .y((p) => p.y1)
    .curve(input.smooth ? curveMonotoneX : curveLinear);

  const bands: StackedAreaBand[] = input.series.map((s, index) => {
    const runs: StackedBandPoint[][] = [];
    let current: StackedBandPoint[] = [];
    let lastValue: number | null = null;
    let lastShare: number | null = null;
    let lastMidY: number | null = null;
    let lastX: number | null = null;

    for (let c = 0; c < catCount; c += 1) {
      const total = totals[c];
      const raw = s.values[c];
      if (!complete[c] || total === null || !isValidNonNeg(raw)) {
        if (current.length > 0) {
          runs.push(current);
          current = [];
        }
        continue;
      }
      const display = mode === 'percent' ? (raw / total) * 100 : raw;
      const startVal = accBottom[c];
      const endVal = startVal + display;
      accBottom[c] = endVal;
      const pt: StackedBandPoint = {
        index: c,
        x: xAt(c),
        y0: yScale(startVal),
        y1: yScale(endVal),
        raw,
        display,
      };
      current.push(pt);
      lastValue = raw;
      lastShare = total > 0 ? raw / total : 0;
      lastMidY = (pt.y0 + pt.y1) / 2;
      lastX = pt.x;
    }
    if (current.length > 0) runs.push(current);

    return {
      id: s.id ?? `series-${index}`,
      index,
      label: s.label,
      highlighted: index === hlIndex,
      color: s.color,
      runs,
      areaPaths: runs.map((r) => (r.length >= 2 ? (areaGen(r) ?? '') : '')),
      topPaths: runs.map((r) => (r.length >= 2 ? (topGen(r) ?? '') : '')),
      lastValue,
      lastShare,
      lastMidY,
      lastX,
    };
  });

  return { chartRect, yTicks, xTicks, bands };
};

export const layoutStackedArea = (input: LayoutStackedAreaInput): StackedAreaLayout => {
  const scale = input.scale ?? 1;
  const width = Math.max(180, input.width);
  const height = Math.max(120, input.height);
  const mode = input.mode ?? 'raw';
  const placementMode = input.labelPlacement ?? 'auto';
  const tickFontSize = Math.round(26 * scale);
  const labelFont = Math.round(28 * scale);
  const valFont = Math.round(26 * scale);

  const catCount = Math.max(input.labels.length, ...input.series.map((s) => s.values.length));
  const totals: number[] = [];
  for (let c = 0; c < catCount; c += 1) {
    if (input.series.length === 0) continue;
    const vals = input.series.map((s) => s.values[c]);
    if (vals.every(isValidNonNeg)) totals.push(vals.reduce((a, b) => a + b, 0));
  }

  const domain =
    mode === 'percent'
      ? { min: 0, max: 100, step: 25, ticks: [0, 25, 50, 75, 100] }
      : computeDomain(totals, { includeZero: true, padding: 0.06, tickCount: 5 });
  const yTickLabels = domain.ticks.map((v) =>
    mode === 'percent'
      ? `${v}%`
      : formatTick(v, domain.step, {
          prefix: input.prefix,
          suffix: input.suffix,
          compact: input.compact,
        }),
  );
  const widestY = yTickLabels.reduce(
    (m, l) => Math.max(m, measureTextWidth(l, tickFontSize, 'figures')),
    0,
  );
  const leftGutter = Math.min(width * 0.24, Math.ceil(widestY + 20 * scale));
  const topBand = Math.round(14 * scale);
  const bottomBand = Math.round(52 * scale);
  const hlIndex =
    typeof input.highlight === 'number'
      ? input.highlight
      : typeof input.highlight === 'string'
        ? input.series.findIndex((s) => s.label === input.highlight || s.id === input.highlight)
        : input.series.findIndex((s) => s.highlight === true);

  const formatEnd = (b: StackedAreaBand): string => {
    if (b.lastValue === null) return '';
    if (mode === 'percent') return `${Math.round((b.lastShare ?? 0) * 100)}%`;
    return formatNumber(b.lastValue, {
      decimals: input.decimals,
      prefix: input.prefix,
      suffix: input.suffix,
      compact: input.compact,
    });
  };

  const leaderGap = Math.round(20 * scale);
  const railW =
    input.series.length > 0
      ? Math.max(
          Math.round(180 * scale),
          Math.min(Math.round(330 * scale), Math.round(width * 0.25)),
        )
      : 0;

  let stage = buildStage(
    input,
    mode,
    width,
    height,
    leftGutter,
    placementMode === 'rail' && railW > 0 ? railW + leaderGap : 0,
    topBand,
    bottomBand,
    domain,
    yTickLabels,
    tickFontSize,
    scale,
    hlIndex,
  );

  const tryInside = (b: StackedAreaBand): StackedAreaLabel | null => {
    if (placementMode === 'rail' || b.lastValue === null) return null;
    const valueText = formatEnd(b);
    const nameW = measureTextWidth(b.label, labelFont, 'text');
    const valW = measureTextWidth(valueText, valFont, 'figures');
    const boxW = Math.max(nameW, valW) + Math.round(16 * scale);
    const boxH = Math.round(labelFont * 1.15 + valFont * 1.15);
    const inside = findInsideBox(b.runs, boxW, boxH, scale);
    if (!inside) return null;
    return {
      seriesId: b.id,
      seriesIndex: b.index,
      highlighted: b.highlighted,
      color: b.color,
      placement: 'inside',
      nameText: b.label,
      valueText,
      fontSize: labelFont,
      valueFontSize: valFont,
      box: inside,
      anchorPoint: null,
      leaderPath: null,
    };
  };

  // Re-layout with right rail if any series cannot fit cleanly inside its band.
  const firstPassNeedRail =
    placementMode === 'rail' ||
    stage.bands.some((b) => b.lastValue !== null && tryInside(b) === null);
  if (firstPassNeedRail && placementMode !== 'rail' && railW > 0) {
    stage = buildStage(
      input,
      mode,
      width,
      height,
      leftGutter,
      railW + leaderGap,
      topBand,
      bottomBand,
      domain,
      yTickLabels,
      tickFontSize,
      scale,
      hlIndex,
    );
  }

  const insideLabels: StackedAreaLabel[] = [];
  const railBands: StackedAreaBand[] = [];
  for (const band of stage.bands) {
    if (band.lastValue === null || band.lastMidY === null || band.lastX === null) continue;
    const inside = tryInside(band);
    if (inside) insideLabels.push(inside);
    else railBands.push(band);
  }

  const railX = stage.chartRect.x + stage.chartRect.width + leaderGap;
  const railAvailW = Math.max(40, width - railX);
  const preparedRail = railBands.map((b) => {
    const valueText = formatEnd(b);
    const fit = fitText(b.label, {
      maxWidth: railAvailW,
      preferredSize: labelFont,
      minSize: Math.round(26 * scale),
      maxLines: 1,
      profile: 'text',
    });
    const vw = measureTextWidth(valueText, valFont, 'figures');
    const boxW = Math.min(railAvailW, Math.max(fit.width, vw));
    const boxH = Math.round(fit.fontSize * 1.1 + valFont * 1.15);
    return { b, nameText: fit.lines[0] ?? '', fontSize: fit.fontSize, valueText, boxW, boxH };
  });

  const resolvedRail = resolveVerticalLabels(
    preparedRail.map((p) => ({ id: p.b.id, target: p.b.lastMidY!, size: p.boxH })),
    stage.chartRect.y,
    stage.chartRect.y + stage.chartRect.height,
    Math.round(12 * scale),
  );
  const slotById = new Map(resolvedRail.map((s) => [s.id, s]));

  const railLabels: StackedAreaLabel[] = preparedRail.map((p) => {
    const slot = slotById.get(p.b.id);
    const top = slot ? slot.start : p.b.lastMidY! - p.boxH / 2;
    const h = slot ? slot.size : p.boxH;
    const cy = top + h / 2;
    const elbowX = stage.chartRect.x + stage.chartRect.width + Math.round(leaderGap * 0.45);
    const leaderPath = `M ${p.b.lastX!.toFixed(1)} ${p.b.lastMidY!.toFixed(1)} L ${elbowX.toFixed(1)} ${cy.toFixed(1)} L ${(railX - 6 * scale).toFixed(1)} ${cy.toFixed(1)}`;
    return {
      seriesId: p.b.id,
      seriesIndex: p.b.index,
      highlighted: p.b.highlighted,
      color: p.b.color,
      placement: 'rail',
      nameText: p.nameText,
      valueText: p.valueText,
      fontSize: p.fontSize,
      valueFontSize: valFont,
      box: { x: railX, y: top, width: p.boxW, height: h },
      anchorPoint: { x: p.b.lastX!, y: p.b.lastMidY! },
      leaderPath,
    };
  });

  return {
    width,
    height,
    chartRect: stage.chartRect,
    mode,
    yTicks: stage.yTicks,
    xTicks: stage.xTicks,
    tickFontSize,
    bands: stage.bands,
    directLabels: [...insideLabels, ...railLabels].sort((a, b) => a.seriesIndex - b.seriesIndex),
  };
};

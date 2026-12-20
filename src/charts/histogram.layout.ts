import { curveMonotoneX, line as d3Line } from 'd3-shape';
import { formatNumber, formatTick } from '../core/format';
import { computeDomain, linearScale, niceStep, rectsOverlap } from '../core/scale';
import { measureTextWidth, truncateText } from '../core/text';
import type { Point, Rect, Tick } from '../core/types';

export interface HistogramBin {
  start: number;
  end: number;
  value: number;
  label?: string;
  highlight?: boolean;
}

export interface HistogramBinLayout {
  index: number;
  start: number;
  end: number;
  value: number;
  label: string;
  highlighted: boolean;
  barRect: Rect;
  centerX: number;
  topY: number;
  valueText: string;
  valueBox: Rect | null;
}

export interface HistogramXTick {
  value: number;
  x: number;
  label: string;
  box: Rect;
}

export interface HistogramReferenceLayout {
  value: number;
  x: number;
  label: string;
  box: Rect;
}

export interface HistogramLayout {
  width: number;
  height: number;
  plotRect: Rect;
  baselineY: number;
  xScaleType: 'linear' | 'log';
  yTicks: Tick[];
  xTicks: HistogramXTick[];
  tickFontSize: number;
  valueFontSize: number;
  bins: HistogramBinLayout[];
  curvePath: string;
  areaPath: string;
  reference: HistogramReferenceLayout | null;
}

export interface LayoutHistogramInput {
  bins?: readonly HistogramBin[];
  values?: readonly number[];
  binCount?: number;
  width: number;
  height: number;
  scale?: number;
  xScale?: 'linear' | 'log';
  highlight?: number | string;
  density?: boolean;
  showValues?: boolean;
  referenceValue?: number;
  referenceLabel?: string;
  xPrefix?: string;
  xSuffix?: string;
  xDecimals?: number;
  yPrefix?: string;
  ySuffix?: string;
  yDecimals?: number;
  compact?: boolean;
}

export const binValues = (values: readonly number[], targetBins?: number): HistogramBin[] => {
  const finite = values.filter((v) => Number.isFinite(v));
  if (finite.length === 0) return [];
  const minVal = Math.min(...finite);
  const maxVal = Math.max(...finite);
  if (minVal === maxVal) return [{ start: minVal - 0.5, end: maxVal + 0.5, value: finite.length }];
  const desired = Math.max(
    3,
    Math.min(16, Math.round(targetBins ?? Math.ceil(Math.log2(finite.length) + 1))),
  );
  const step = niceStep(maxVal - minVal, desired + 1);
  const start = Math.floor(minVal / step) * step;
  const end = Math.max(start + step, Math.ceil(maxVal / step) * step);
  const count = Math.max(1, Math.min(24, Math.round((end - start) / step)));
  const counts = new Array<number>(count).fill(0);
  for (const v of finite) {
    counts[Math.min(count - 1, Math.max(0, Math.floor((v - start) / step + 1e-9)))] += 1;
  }
  return counts.map((value, i) => ({
    start: Number((start + i * step).toPrecision(12)),
    end: Number((start + (i + 1) * step).toPrecision(12)),
    value,
  }));
};

const selectHistogramXTicks = (
  candidates: readonly number[],
  step: number,
  xAt: (v: number) => number,
  plotRect: Rect,
  fontSize: number,
  scale: number,
  opts: { prefix?: string; suffix?: string; decimals?: number; compact?: boolean },
): HistogramXTick[] => {
  const unique = Array.from(new Set(candidates.filter((v) => Number.isFinite(v)))).sort(
    (a, b) => a - b,
  );
  if (unique.length === 0) return [];
  const gap = Math.round(18 * scale);
  const y = plotRect.y + plotRect.height + Math.round(12 * scale);
  const h = Math.round(fontSize * 1.2);
  const makeTick = (value: number): HistogramXTick => {
    const label =
      opts.decimals !== undefined ? formatNumber(value, opts) : formatTick(value, step, opts);
    const w = measureTextWidth(label, fontSize, 'figures');
    const x = xAt(value);
    const left = Math.min(plotRect.x + plotRect.width - w, Math.max(plotRect.x, x - w / 2));
    return { value, x, label, box: { x: left, y, width: w, height: h } };
  };
  const first = makeTick(unique[0]);
  if (unique.length === 1) return [first];
  const last = makeTick(unique[unique.length - 1]);
  if (first.box.x + first.box.width + gap > last.box.x) return [first];
  const picked: HistogramXTick[] = [first];
  for (let i = 1; i < unique.length - 1; i += 1) {
    const cand = makeTick(unique[i]);
    const prev = picked[picked.length - 1];
    if (
      cand.box.x >= prev.box.x + prev.box.width + gap &&
      cand.box.x + cand.box.width + gap <= last.box.x
    ) {
      picked.push(cand);
    }
  }
  picked.push(last);
  return picked;
};

/** Monotone cubic spline stays within each segment's endpoint Y bounds, giving an exact clearance ceiling. */
const curveCeilingOverSpan = (
  pts: readonly Point[],
  x0: number,
  x1: number,
  fallbackY: number,
): number => {
  let minY = fallbackY;
  for (let i = 0; i < pts.length - 1; i += 1) {
    if (pts[i + 1].x >= x0 && pts[i].x <= x1) {
      minY = Math.min(minY, pts[i].y, pts[i + 1].y);
    }
  }
  return minY;
};

export const layoutHistogram = (input: LayoutHistogramInput): HistogramLayout => {
  const scale = input.scale ?? 1;
  const width = Math.max(180, input.width);
  const height = Math.max(140, input.height);
  const portrait = height > width * 1.1;
  const tickFontSize = Math.round(26 * scale);
  const valueFontSize = Math.round(26 * scale);
  const showValues = input.showValues ?? true;
  const density = Boolean(input.density);

  const sourceBins =
    input.bins && input.bins.length > 0
      ? input.bins.filter(
          (b) => Number.isFinite(b.start) && Number.isFinite(b.end) && b.end > b.start,
        )
      : binValues(input.values ?? [], input.binCount);

  const safeVals = sourceBins.map((b) => (Number.isFinite(b.value) ? Math.max(0, b.value) : 0));
  const yDomain = computeDomain(safeVals, { includeZero: true, padding: 0.14, tickCount: 5 });
  const yTickLabels = yDomain.ticks.map((v) =>
    formatTick(v, yDomain.step, {
      prefix: input.yPrefix,
      suffix: input.ySuffix,
      compact: input.compact,
    }),
  );
  const widestY = yTickLabels.reduce(
    (max, l) => Math.max(max, measureTextWidth(l, tickFontSize, 'figures')),
    0,
  );
  const leftGutter = Math.min(width * 0.24, Math.ceil(widestY + 20 * scale));
  const rightPad = Math.round(14 * scale);
  const hasRef = input.referenceValue !== undefined && Number.isFinite(input.referenceValue);
  const topBand = Math.round((hasRef ? 64 : 44) * scale);
  const bottomBand = Math.round(52 * scale);

  const plotRect: Rect = {
    x: leftGutter,
    y: topBand,
    width: Math.max(60, width - leftGutter - rightPad),
    height: Math.max(60, height - topBand - bottomBand),
  };
  const baselineY = plotRect.y + plotRect.height;
  const yScale = linearScale([0, yDomain.max], [baselineY, plotRect.y]);
  const yTicks: Tick[] = yDomain.ticks.map((value, i) => ({
    value,
    position: yScale(value),
    label: yTickLabels[i],
  }));

  if (sourceBins.length === 0) {
    return {
      width,
      height,
      plotRect,
      baselineY,
      xScaleType: 'linear',
      yTicks,
      xTicks: [],
      tickFontSize,
      valueFontSize,
      bins: [],
      curvePath: '',
      areaPath: '',
      reference: null,
    };
  }

  const xScaleType: 'linear' | 'log' =
    input.xScale === 'log' && sourceBins.every((b) => b.start > 0 && b.end > 0) ? 'log' : 'linear';
  const tx = (v: number): number => (xScaleType === 'log' ? Math.log(v) : v);
  const domMin = Math.min(...sourceBins.map((b) => b.start));
  const domMax = Math.max(...sourceBins.map((b) => b.end));
  const txScale = linearScale([tx(domMin), tx(domMax)], [plotRect.x, plotRect.x + plotRect.width]);
  const xAt = (v: number): number => txScale(tx(v));

  const xDomain = computeDomain([domMin, domMax], { tickCount: portrait ? 4 : 6 });
  const xCandidates =
    xScaleType === 'log'
      ? [...sourceBins.map((b) => b.start), sourceBins[sourceBins.length - 1].end]
      : xDomain.ticks.filter((t) => t >= domMin - 1e-9 && t <= domMax + 1e-9);
  const xTicks = selectHistogramXTicks(
    xCandidates.length >= 2
      ? xCandidates
      : [...sourceBins.map((b) => b.start), sourceBins[sourceBins.length - 1].end],
    xDomain.step,
    xAt,
    plotRect,
    tickFontSize,
    scale,
    { prefix: input.xPrefix, suffix: input.xSuffix, decimals: input.xDecimals },
  );

  const hlIdx =
    typeof input.highlight === 'number'
      ? input.highlight
      : typeof input.highlight === 'string'
        ? sourceBins.findIndex((b) => b.label === input.highlight)
        : sourceBins.findIndex((b) => b.highlight === true);

  const rawBins: HistogramBinLayout[] = sourceBins.map((bin, index) => {
    const val = Number.isFinite(bin.value) ? Math.max(0, bin.value) : 0;
    const x0 = xAt(bin.start);
    const x1 = xAt(bin.end);
    const xStart = Math.min(x0, x1);
    const barW = Math.max(1, Math.abs(x1 - x0));
    const topY = yScale(val);
    return {
      index,
      start: bin.start,
      end: bin.end,
      value: val,
      label: bin.label ?? `${bin.start}–${bin.end}`,
      highlighted: index === hlIdx,
      barRect: { x: xStart, y: topY, width: barW, height: Math.max(0, baselineY - topY) },
      centerX: xStart + barW / 2,
      topY,
      valueText: formatNumber(val, {
        decimals: input.yDecimals,
        prefix: input.yPrefix,
        suffix: input.ySuffix,
        compact: input.compact,
      }),
      valueBox: null,
    };
  });

  const pts: Point[] = rawBins.map((b) => ({ x: b.centerX, y: b.topY }));
  const curvePath =
    pts.length >= 2
      ? (d3Line<Point>()
          .x((p) => p.x)
          .y((p) => p.y)
          .curve(curveMonotoneX)(pts) ?? '')
      : '';
  const areaPath =
    curvePath && pts.length >= 2
      ? `${curvePath} L ${pts[pts.length - 1].x.toFixed(1)} ${baselineY.toFixed(1)} L ${pts[0].x.toFixed(1)} ${baselineY.toFixed(1)} Z`
      : '';

  let reference: HistogramReferenceLayout | null = null;
  if (
    hasRef &&
    input.referenceValue !== undefined &&
    input.referenceValue >= domMin &&
    input.referenceValue <= domMax &&
    (xScaleType !== 'log' || input.referenceValue > 0)
  ) {
    const rx = xAt(input.referenceValue);
    const rawLabel =
      input.referenceLabel ??
      formatNumber(input.referenceValue, {
        prefix: input.xPrefix,
        suffix: input.xSuffix,
        decimals: input.xDecimals,
      });
    const label = truncateText(
      rawLabel,
      Math.min(plotRect.width * 0.55, 320 * scale),
      tickFontSize,
      'text',
    );
    const boxW = measureTextWidth(label, tickFontSize, 'text') + Math.round(20 * scale);
    const boxH = Math.round(tickFontSize * 1.4);
    const boxX = Math.min(plotRect.x + plotRect.width - boxW, Math.max(plotRect.x, rx - boxW / 2));
    reference = {
      value: input.referenceValue,
      x: rx,
      label,
      box: {
        x: boxX,
        y: Math.max(0, plotRect.y - boxH - Math.round(12 * scale)),
        width: boxW,
        height: boxH,
      },
    };
  }

  if (showValues) {
    const peakVal = Math.max(...rawBins.map((b) => b.value));
    const priority = [...rawBins].sort(
      (a, b) =>
        Number(b.highlighted) - Number(a.highlighted) ||
        Number(b.value === peakVal) - Number(a.value === peakVal) ||
        a.index - b.index,
    );
    const placed: Rect[] = [];
    const valH = Math.round(valueFontSize * 1.15);
    const gap = Math.round(10 * scale);
    const lift = Math.round((density ? 12 : 8) * scale);
    for (const bin of priority) {
      if (bin.value <= 0) continue;
      const w = measureTextWidth(bin.valueText, valueFontSize, 'figures');
      const boxX = Math.min(
        plotRect.x + plotRect.width - w,
        Math.max(plotRect.x, bin.centerX - w / 2),
      );
      const ceilingY = density
        ? curveCeilingOverSpan(pts, boxX - 4 * scale, boxX + w + 4 * scale, bin.topY)
        : bin.topY;
      const boxY = Math.max(plotRect.y, ceilingY - valH - lift);
      if (boxY + valH > ceilingY - 2 * scale) continue;
      const box: Rect = { x: boxX, y: boxY, width: w, height: valH };
      const padded: Rect = {
        x: box.x - gap / 2,
        y: box.y - 2 * scale,
        width: box.width + gap,
        height: box.height + 4 * scale,
      };
      if (reference && rectsOverlap(padded, reference.box)) continue;
      if (!placed.some((other) => rectsOverlap(other, padded))) {
        bin.valueBox = box;
        placed.push(padded);
      }
    }
  }

  return {
    width,
    height,
    plotRect,
    baselineY,
    xScaleType,
    yTicks,
    xTicks,
    tickFontSize,
    valueFontSize,
    bins: rawBins,
    curvePath,
    areaPath,
    reference,
  };
};

import { formatNumber, formatTick } from '../core/format';
import { computeDomain, linearScale } from '../core/scale';
import { fitText, measureTextWidth } from '../core/text';
import type { Rect } from '../core/types';

export interface BoxPlotGroup {
  label: string;
  low: number;
  q1: number;
  median: number;
  q3: number;
  high: number;
  outliers?: readonly number[];
  detail?: string;
  highlight?: boolean;
  color?: string;
}

export interface BoxPlotTick {
  value: number;
  x: number;
  label: string;
  box: Rect;
}

export interface BoxPlotRowLayout {
  index: number;
  label: string;
  labelText: string;
  labelFontSize: number;
  labelBox: Rect;
  medianText: string;
  medianBox: Rect | null;
  highlighted: boolean;
  color?: string;
  rowRect: Rect;
  centerY: number;
  boxRect: Rect;
  xLow: number;
  xQ1: number;
  xMedian: number;
  xQ3: number;
  xHigh: number;
  outlierXs: number[];
}

export interface BoxPlotLayout {
  width: number;
  height: number;
  portrait: boolean;
  scaleType: 'linear' | 'log';
  plotRect: Rect;
  axisY: number;
  zeroX: number | null;
  ticks: BoxPlotTick[];
  tickFontSize: number;
  valueFontSize: number;
  valueColumnX: number | null;
  rows: BoxPlotRowLayout[];
}

export interface LayoutBoxPlotInput {
  groups: readonly BoxPlotGroup[];
  width: number;
  height: number;
  scale?: number;
  scaleType?: 'linear' | 'log';
  highlight?: string | number;
  includeZero?: boolean;
  showMedianValues?: boolean;
  prefix?: string;
  suffix?: string;
  decimals?: number;
  compact?: boolean;
}

const quantileSorted = (sorted: readonly number[], p: number): number => {
  if (sorted.length === 0) return 0;
  if (sorted.length === 1) return sorted[0];
  const idx = p * (sorted.length - 1);
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (idx - lo);
};

/** Compute exact Tukey 5-number summary and 1.5x IQR outliers from raw values. */
export const summarizeBoxValues = (
  label: string,
  values: readonly number[],
  extra?: { detail?: string; highlight?: boolean; color?: string },
): BoxPlotGroup => {
  const sorted = values.filter((v) => Number.isFinite(v)).sort((a, b) => a - b);
  if (sorted.length === 0) {
    return { label, low: 0, q1: 0, median: 0, q3: 0, high: 0, outliers: [], ...extra };
  }
  const q1 = quantileSorted(sorted, 0.25);
  const median = quantileSorted(sorted, 0.5);
  const q3 = quantileSorted(sorted, 0.75);
  const iqr = q3 - q1;
  const loFence = q1 - 1.5 * iqr;
  const hiFence = q3 + 1.5 * iqr;
  const inFence = sorted.filter((v) => v >= loFence && v <= hiFence);
  const outliers = sorted.filter((v) => v < loFence || v > hiFence);
  return {
    label,
    low: inFence.length > 0 ? inFence[0] : sorted[0],
    q1,
    median,
    q3,
    high: inFence.length > 0 ? inFence[inFence.length - 1] : sorted[sorted.length - 1],
    outliers,
    ...extra,
  };
};

const selectBoxTicks = (
  values: readonly number[],
  step: number,
  xAt: (v: number) => number,
  plotRect: Rect,
  fontSize: number,
  scale: number,
  opts: { prefix?: string; suffix?: string; decimals?: number; compact?: boolean },
): BoxPlotTick[] => {
  const sorted = Array.from(new Set(values.filter((v) => Number.isFinite(v)))).sort(
    (a, b) => a - b,
  );
  if (sorted.length === 0) return [];
  const gap = Math.round(18 * scale);
  const y = plotRect.y + plotRect.height + Math.round(14 * scale);
  const h = Math.round(fontSize * 1.2);
  const makeTick = (value: number): BoxPlotTick => {
    const label =
      opts.decimals !== undefined
        ? formatNumber(value, opts)
        : formatTick(value, step, {
            prefix: opts.prefix,
            suffix: opts.suffix,
            compact: opts.compact,
          });
    const w = measureTextWidth(label, fontSize, 'figures');
    const x = xAt(value);
    const left = Math.min(plotRect.x + plotRect.width - w, Math.max(plotRect.x, x - w / 2));
    return { value, x, label, box: { x: left, y, width: w, height: h } };
  };
  const first = makeTick(sorted[0]);
  if (sorted.length === 1) return [first];
  const last = makeTick(sorted[sorted.length - 1]);
  if (first.box.x + first.box.width + gap > last.box.x) return [first];
  const picked: BoxPlotTick[] = [first];
  for (let i = 1; i < sorted.length - 1; i += 1) {
    const cand = makeTick(sorted[i]);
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

export const layoutBoxPlot = (input: LayoutBoxPlotInput): BoxPlotLayout => {
  const scale = input.scale ?? 1;
  const width = Math.max(180, input.width);
  const height = Math.max(140, input.height);
  const portrait = height > width * 1.1;
  const minFont = Math.round(26 * scale);
  const tickFontSize = minFont;
  const valueFontSize = minFont;
  const prefLabelFont = Math.round(30 * scale);
  const showMed = input.showMedianValues ?? true;
  const fmtOpts = {
    prefix: input.prefix,
    suffix: input.suffix,
    decimals: input.decimals,
    compact: input.compact,
  };

  const groups = input.groups.map((g) => {
    const five = [g.low, g.q1, g.median, g.q3, g.high]
      .map((v) => (Number.isFinite(v) ? v : 0))
      .sort((a, b) => a - b);
    const outliers = (g.outliers ?? []).filter((v) => Number.isFinite(v));
    return {
      ...g,
      low: five[0],
      q1: five[1],
      median: five[2],
      q3: five[3],
      high: five[4],
      outliers,
    };
  });

  const allVals = groups.flatMap((g) => [g.low, g.q1, g.median, g.q3, g.high, ...g.outliers]);
  const canLog = input.scaleType === 'log' && allVals.length > 0 && allVals.every((v) => v > 0);
  const scaleType: 'linear' | 'log' = canLog ? 'log' : 'linear';

  const bottomBand = Math.round(56 * scale);
  const topPad = Math.round(12 * scale);

  let labelColW = 0;
  let valueColW = 0;
  let valueColumnX: number | null = null;
  let plotX = Math.round(8 * scale);
  let plotW = width - Math.round(16 * scale);

  if (!portrait && groups.length > 0) {
    const widestLab = groups.reduce(
      (max, g) => Math.max(max, measureTextWidth(g.label, prefLabelFont, 'text')),
      0,
    );
    labelColW = Math.min(
      Math.round(width * 0.28),
      Math.max(Math.round(140 * scale), Math.ceil(widestLab + 14 * scale)),
    );
    if (showMed) {
      const widestMed = groups.reduce(
        (max, g) =>
          Math.max(
            max,
            measureTextWidth(formatNumber(g.median, fmtOpts), valueFontSize, 'figures'),
          ),
        0,
      );
      valueColW = Math.min(
        Math.round(width * 0.16),
        Math.max(Math.round(92 * scale), Math.ceil(widestMed + 20 * scale)),
      );
      valueColumnX = width - valueColW;
    }
    const gap = Math.round(20 * scale);
    plotX = labelColW + gap;
    plotW = Math.max(
      80,
      width - plotX - (valueColW > 0 ? valueColW + gap : Math.round(12 * scale)),
    );
  }

  const plotRect: Rect = {
    x: plotX,
    y: topPad,
    width: plotW,
    height: Math.max(80, height - topPad - bottomBand),
  };
  const axisY = plotRect.y + plotRect.height;

  let domMin = 0;
  let domMax = 1;
  let tickStep = 0.25;
  let rawTicks: number[] = [0, 1];
  if (scaleType === 'log') {
    const logs = allVals.map((v) => Math.log(v));
    const minL = Math.min(...logs);
    const maxL = Math.max(...logs);
    const pad = maxL > minL ? (maxL - minL) * 0.06 : Math.log(1.25);
    domMin = Math.exp(minL - pad);
    domMax = Math.exp(maxL + pad);
    rawTicks = Array.from({ length: 5 }, (_, i) =>
      Math.exp(minL - pad + (maxL - minL + 2 * pad) * (i / 4)),
    );
    tickStep = (domMax - domMin) / 4;
  } else {
    const domain = computeDomain(allVals, {
      includeZero: input.includeZero ?? false,
      padding: 0.06,
      tickCount: portrait ? 4 : 5,
    });
    domMin = domain.min;
    domMax = domain.max;
    tickStep = domain.step;
    rawTicks = domain.ticks;
  }

  const tx = (v: number): number =>
    scaleType === 'log' ? Math.log(Math.max(Number.MIN_VALUE, v)) : v;
  const xMap = linearScale([tx(domMin), tx(domMax)], [plotRect.x, plotRect.x + plotRect.width]);
  const xAt = (v: number): number => xMap(tx(v));
  const zeroX = scaleType === 'linear' && domMin <= 0 && domMax >= 0 ? xAt(0) : null;
  const ticks = selectBoxTicks(rawTicks, tickStep, xAt, plotRect, tickFontSize, scale, fmtOpts);

  const hlIdx =
    typeof input.highlight === 'number'
      ? input.highlight
      : typeof input.highlight === 'string'
        ? groups.findIndex((g) => g.label === input.highlight)
        : groups.findIndex((g) => g.highlight === true);

  const count = Math.max(1, groups.length);
  const rowH = plotRect.height / count;
  const boxH = Math.max(22 * scale, Math.min(54 * scale, rowH * (portrait ? 0.34 : 0.48)));

  const rows: BoxPlotRowLayout[] = groups.map((g, index) => {
    const rowTop = plotRect.y + index * rowH;
    const rowRect: Rect = { x: 0, y: rowTop, width, height: rowH };
    const centerY = portrait ? rowTop + rowH * 0.68 : rowTop + rowH / 2;
    const medianText = formatNumber(g.median, fmtOpts);
    const medW = measureTextWidth(medianText, valueFontSize, 'figures');
    const medH = Math.round(valueFontSize * 1.15);

    const availLabW = portrait
      ? Math.max(60, plotRect.width - (showMed ? medW + 18 * scale : 0))
      : Math.max(60, labelColW);
    const fitted = fitText(g.label, {
      maxWidth: availLabW,
      preferredSize: prefLabelFont,
      minSize: minFont,
      maxLines: 1,
      profile: 'text',
    });
    const labH = Math.round(fitted.fontSize * 1.15);
    const labY = portrait ? rowTop + Math.max(4 * scale, rowH * 0.14) : centerY - labH / 2;
    const labelBox: Rect = {
      x: portrait ? plotRect.x : 0,
      y: labY,
      width: fitted.width,
      height: labH,
    };
    const medianBox: Rect | null = showMed
      ? {
          x: portrait
            ? Math.max(labelBox.x + labelBox.width + 12 * scale, plotRect.x + plotRect.width - medW)
            : width - medW,
          y: portrait ? labY + (labH - medH) / 2 : centerY - medH / 2,
          width: medW,
          height: medH,
        }
      : null;

    const xLow = xAt(g.low);
    const xQ1 = xAt(g.q1);
    const xMedian = xAt(g.median);
    const xQ3 = xAt(g.q3);
    const xHigh = xAt(g.high);

    return {
      index,
      label: g.label,
      labelText: fitted.lines[0] ?? '',
      labelFontSize: fitted.fontSize,
      labelBox,
      medianText,
      medianBox,
      highlighted: index === hlIdx,
      color: g.color,
      rowRect,
      centerY,
      boxRect: {
        x: xQ1,
        y: centerY - boxH / 2,
        width: Math.max(2 * scale, xQ3 - xQ1),
        height: boxH,
      },
      xLow,
      xQ1,
      xMedian,
      xQ3,
      xHigh,
      outlierXs: g.outliers.map((v) => xAt(v)),
    };
  });

  return {
    width,
    height,
    portrait,
    scaleType,
    plotRect,
    axisY,
    zeroX,
    ticks,
    tickFontSize,
    valueFontSize,
    valueColumnX,
    rows,
  };
};

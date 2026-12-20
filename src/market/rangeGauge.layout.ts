import { formatNumber, formatTick } from '../core/format';
import { clamp01 } from '../core/motion';
import { computeDomain, linearScale } from '../core/scale';
import { fitText, measureTextWidth } from '../core/text';
import type { Rect, Tick } from '../core/types';

export interface RangeBandItem {
  label: string;
  low: number;
  high: number;
  current: number;
  reference?: number;
  prefix?: string;
  suffix?: string;
  decimals?: number;
}

export interface RangeRowLayout {
  index: number;
  label: string;
  low: number;
  high: number;
  current: number;
  fraction: number;
  labelText: string;
  currentText: string;
  lowText: string;
  highText: string;
  fontSize: number;
  labelBox: Rect;
  currentBox: Rect;
  trackRect: Rect;
  bandStartX: number;
  bandEndX: number;
  currentX: number;
  referenceX: number | null;
  lowBox: Rect | null;
  highBox: Rect | null;
}

export interface RangeGaugeLayout {
  width: number;
  height: number;
  singleMode: boolean;
  sharedScale: boolean;
  axisY: number;
  axisTicks: Tick[];
  tickFontSize: number;
  heroValueText: string;
  heroPctText: string;
  heroFontSize: number;
  heroBox: Rect | null;
  rows: RangeRowLayout[];
}

export interface LayoutRangeGaugeInput {
  items: readonly RangeBandItem[];
  width: number;
  height: number;
  scale?: number;
  sharedScale?: boolean;
  prefix?: string;
  suffix?: string;
  decimals?: number;
  showPercentile?: boolean;
}

export const layoutRangeGauge = (input: LayoutRangeGaugeInput): RangeGaugeLayout => {
  const scale = input.scale ?? 1;
  const width = Math.max(220, input.width);
  const height = Math.max(160, input.height);
  const tickFontSize = Math.round(26 * scale);
  const showPct = input.showPercentile ?? true;

  const clean = input.items.map((it) => {
    const rawLo = Number.isFinite(it.low) ? it.low : 0;
    const rawHi = Number.isFinite(it.high) ? it.high : rawLo;
    const low = Math.min(rawLo, rawHi);
    const high = Math.max(rawLo, rawHi);
    const current = Number.isFinite(it.current) ? it.current : low;
    const reference =
      it.reference !== undefined && Number.isFinite(it.reference) ? it.reference : undefined;
    return { ...it, low, high, current, reference };
  });

  if (clean.length === 0) {
    return {
      width,
      height,
      singleMode: false,
      sharedScale: false,
      axisY: 0,
      axisTicks: [],
      tickFontSize,
      heroValueText: '',
      heroPctText: '',
      heroFontSize: tickFontSize,
      heroBox: null,
      rows: [],
    };
  }

  const singleMode = clean.length === 1;
  const sharedScale = singleMode || (input.sharedScale ?? false);
  const fmtItem = (it: (typeof clean)[number], v: number) =>
    formatNumber(v, {
      decimals: it.decimals ?? input.decimals,
      prefix: it.prefix ?? input.prefix,
      suffix: it.suffix ?? input.suffix,
    });

  let domainMin = 0;
  let domainMax = 100;
  let axisTicks: Tick[] = [];
  if (sharedScale) {
    const vals = clean.flatMap((it) => [
      it.low,
      it.high,
      it.current,
      ...(it.reference !== undefined ? [it.reference] : []),
    ]);
    const dom = computeDomain(vals, { padding: 0.04, tickCount: 5 });
    domainMin = dom.min;
    domainMax = dom.max;
    const xTick = linearScale([domainMin, domainMax], [0, width]);
    const ref = clean[0];
    axisTicks = dom.ticks.map((v) => ({
      value: v,
      position: xTick(v),
      label: formatTick(v, dom.step, {
        prefix: ref.prefix ?? input.prefix,
        suffix: ref.suffix ?? input.suffix,
      }),
    }));
  } else {
    const pctTicks = [0, 25, 50, 75, 100];
    const xTick = linearScale([0, 100], [0, width]);
    axisTicks = pctTicks.map((v) => ({ value: v, position: xTick(v), label: `${v}%` }));
  }

  const xGlobal = linearScale([domainMin, domainMax], [0, width]);
  let heroValueText = '';
  let heroPctText = '';
  let heroFontSize = tickFontSize;
  let heroBox: Rect | null = null;
  let topOffset = 0;

  if (singleMode) {
    const it = clean[0];
    const frac = it.high > it.low ? clamp01((it.current - it.low) / (it.high - it.low)) : 0.5;
    heroValueText = fmtItem(it, it.current);
    heroPctText = showPct
      ? `${formatNumber(frac * 100, { decimals: 0, suffix: '%' })} of range`
      : '';
    const pctW = heroPctText
      ? measureTextWidth(heroPctText, Math.round(30 * scale), 'figures') + 24 * scale
      : 0;
    const fit = fitText(heroValueText, {
      maxWidth: Math.max(120, width - pctW),
      preferredSize: Math.round(74 * scale),
      minSize: Math.round(38 * scale),
      maxLines: 1,
      profile: 'figures',
    });
    heroValueText = fit.lines[0] ?? heroValueText;
    heroFontSize = fit.fontSize;
    heroBox = { x: 0, y: 0, width, height: Math.round(heroFontSize * 1.2 + 12 * scale) };
    topOffset = heroBox.height + Math.round(28 * scale);
  }

  const axisY = topOffset + Math.round(42 * scale);
  const rowsTop = axisY + Math.round(24 * scale);
  const rowsH = Math.max(80, height - rowsTop);
  const pitch = rowsH / clean.length;
  const lineH = Math.round(tickFontSize * 1.24);
  const showFoot = pitch >= 112 * scale;
  const trackH = Math.max(
    24 * scale,
    Math.min(
      singleMode ? 54 * scale : 38 * scale,
      pitch - lineH - (showFoot ? lineH + 20 * scale : 18 * scale),
    ),
  );

  const rows: RangeRowLayout[] = clean.map((it, index) => {
    const rowY = rowsTop + index * pitch;
    const span = it.high - it.low;
    const fraction = span > 0 ? clamp01((it.current - it.low) / span) : 0.5;
    const xAt = (v: number) =>
      sharedScale ? xGlobal(v) : span > 0 ? clamp01((v - it.low) / span) * width : width / 2;
    const bandStartX = sharedScale ? xAt(it.low) : 0;
    const bandEndX = sharedScale ? xAt(it.high) : width;
    const currentX = xAt(it.current);
    const referenceX = it.reference !== undefined ? xAt(it.reference) : null;

    const curText = singleMode
      ? ''
      : showPct
        ? `${fmtItem(it, it.current)} (${formatNumber(fraction * 100, { decimals: 0, suffix: '%' })})`
        : fmtItem(it, it.current);
    const curW = curText ? measureTextWidth(curText, tickFontSize, 'figures') : 0;
    const labFit = fitText(it.label, {
      maxWidth: Math.max(80, width - curW - 20 * scale),
      preferredSize: Math.round(28 * scale),
      minSize: tickFontSize,
      maxLines: 1,
      profile: 'text',
    });
    const labelBox: Rect = { x: 0, y: rowY, width: labFit.width, height: lineH };
    const currentBox: Rect = { x: width - curW, y: rowY, width: curW, height: lineH };
    const trackY = rowY + lineH + Math.round(8 * scale);
    const trackRect: Rect = { x: 0, y: trackY, width, height: trackH };

    const lowText = `Low ${fmtItem(it, it.low)}`;
    const highText = `High ${fmtItem(it, it.high)}`;
    let lowBox: Rect | null = null;
    let highBox: Rect | null = null;
    if (showFoot) {
      const fy = trackY + trackH + Math.round(8 * scale);
      const lw = measureTextWidth(lowText, tickFontSize, 'figures');
      const hw = measureTextWidth(highText, tickFontSize, 'figures');
      const lx = Math.min(Math.max(0, bandStartX), Math.max(0, width - lw - hw - 16 * scale));
      const hx = Math.max(lx + lw + 16 * scale, Math.min(width - hw, bandEndX - hw));
      if (hx + hw <= width + 0.5) {
        lowBox = { x: lx, y: fy, width: lw, height: lineH };
        highBox = { x: hx, y: fy, width: hw, height: lineH };
      }
    }

    return {
      index,
      label: it.label,
      low: it.low,
      high: it.high,
      current: it.current,
      fraction,
      labelText: labFit.lines[0] ?? '',
      currentText: curText,
      lowText,
      highText,
      fontSize: labFit.fontSize,
      labelBox,
      currentBox,
      trackRect,
      bandStartX,
      bandEndX,
      currentX,
      referenceX,
      lowBox,
      highBox,
    };
  });

  return {
    width,
    height,
    singleMode,
    sharedScale,
    axisY,
    axisTicks,
    tickFontSize,
    heroValueText,
    heroPctText,
    heroFontSize,
    heroBox,
    rows,
  };
};

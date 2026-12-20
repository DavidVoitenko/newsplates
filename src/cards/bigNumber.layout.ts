import { formatNumber, formatTick } from '../core/format';
import { clamp01 } from '../core/motion';
import { computeDomain, linearScale } from '../core/scale';
import { fitLabel, fitText, measureTextWidth } from '../core/text';
import type { Point, Rect, Tick } from '../core/types';

export interface BigNumberDelta {
  value: number | string;
  label?: string;
  direction?: 'up' | 'down' | 'flat';
}

export interface BigNumberSparklineLayout {
  zone: Rect;
  plotRect: Rect;
  points: Point[];
  path: string;
  areaPath: string;
  yTicks: Tick[];
  tickFontSize: number;
  startLabel?: string;
  endLabel?: string;
}

export interface BigNumberLayout {
  width: number;
  height: number;
  sideBySide: boolean;
  heroZone: Rect;
  valueText: string;
  valueFontSize: number;
  valueBox: Rect;
  decimals: number | undefined;
  deltaText: string | null;
  deltaDirection: 'up' | 'down' | 'flat';
  deltaFontSize: number;
  deltaBox: Rect | null;
  unitText: string | null;
  unitFontSize: number;
  unitBox: Rect | null;
  labelLines: string[];
  labelFontSize: number;
  labelBox: Rect | null;
  contextLines: string[];
  contextFontSize: number;
  contextBox: Rect | null;
  sparkline: BigNumberSparklineLayout | null;
}

export interface LayoutBigNumberInput {
  value: number;
  from?: number;
  unit?: string;
  label?: string;
  context?: string;
  delta?: BigNumberDelta;
  sparkline?: readonly number[];
  sparklineLabels?: readonly [string, string];
  prefix?: string;
  suffix?: string;
  decimals?: number;
  compact?: boolean;
  signed?: boolean;
  formatValue?: (value: number) => string;
  width: number;
  height: number;
  scale?: number;
}

const decimalPlaces = (value: number): number => {
  if (!Number.isFinite(value) || Number.isInteger(value)) return 0;
  const parts = String(Math.abs(value)).split('.');
  return parts[1] ? Math.min(4, parts[1].length) : 0;
};

export const resolveCountDecimals = (
  from: number,
  to: number,
  explicit?: number,
): number | undefined => {
  if (explicit !== undefined) return explicit;
  return Math.max(
    decimalPlaces(Number.isFinite(from) ? from : 0),
    decimalPlaces(Number.isFinite(to) ? to : 0),
  );
};

export const interpolateCountValue = (from: number, to: number, progress: number): number => {
  const safeFrom = Number.isFinite(from) ? from : 0;
  const safeTo = Number.isFinite(to) ? to : 0;
  const t = clamp01(progress);
  return t <= 0 ? safeFrom : t >= 1 ? safeTo : safeFrom + (safeTo - safeFrom) * t;
};

export const formatBigNumberValue = (
  value: number,
  options: Pick<
    LayoutBigNumberInput,
    'prefix' | 'suffix' | 'decimals' | 'compact' | 'signed' | 'formatValue'
  >,
): string =>
  options.formatValue
    ? options.formatValue(value)
    : formatNumber(value, {
        decimals: options.decimals,
        prefix: options.prefix,
        suffix: options.suffix,
        compact: options.compact,
        signed: options.signed,
      });

const buildSparkline = (
  values: readonly number[],
  zone: Rect,
  scale: number,
  portrait: boolean,
  input: LayoutBigNumberInput,
): BigNumberSparklineLayout => {
  const tickFontSize = Math.round((portrait ? 30 : 26) * scale);
  const domain = computeDomain(values, { includeZero: false, padding: 0.08, tickCount: 3 });
  const tickLabels = domain.ticks.map((v) =>
    formatTick(v, domain.step, {
      prefix: input.prefix,
      suffix: input.suffix,
      compact: input.compact,
    }),
  );
  const widestTick = tickLabels.reduce(
    (max, text) => Math.max(max, measureTextWidth(text, tickFontSize, 'figures')),
    0,
  );
  const leftGutter = Math.min(zone.width * 0.32, Math.ceil(widestTick + 18 * scale));
  const topPad = Math.round(20 * scale);
  const bottomBand = input.sparklineLabels
    ? Math.round((portrait ? 50 : 44) * scale)
    : Math.round(18 * scale);
  const plotRect: Rect = {
    x: zone.x + leftGutter,
    y: zone.y + topPad,
    width: Math.max(60, zone.width - leftGutter - Math.round(16 * scale)),
    height: Math.max(50, zone.height - topPad - bottomBand),
  };
  const yScale = linearScale([domain.min, domain.max], [plotRect.y + plotRect.height, plotRect.y]);
  const points: Point[] = values.map((v, i) => ({
    x: plotRect.x + (i / Math.max(1, values.length - 1)) * plotRect.width,
    y: yScale(v),
  }));
  const path = points
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ');
  const baseY = (plotRect.y + plotRect.height).toFixed(1);
  const areaPath = `${path} L ${points[points.length - 1].x.toFixed(1)} ${baseY} L ${points[0].x.toFixed(1)} ${baseY} Z`;
  const yTicks: Tick[] = domain.ticks.map((v, i) => ({
    value: v,
    position: yScale(v),
    label: tickLabels[i],
  }));
  return {
    zone,
    plotRect,
    points,
    path,
    areaPath,
    yTicks,
    tickFontSize,
    startLabel: input.sparklineLabels?.[0],
    endLabel: input.sparklineLabels?.[1],
  };
};

export const layoutBigNumber = (input: LayoutBigNumberInput): BigNumberLayout => {
  const scale = input.scale ?? 1;
  const width = Math.max(240, input.width);
  const height = Math.max(180, input.height);
  const portrait = height > width;
  const from = input.from ?? 0;
  const decimals = resolveCountDecimals(from, input.value, input.decimals);
  const fmtOpts = { ...input, decimals };
  const valueText = formatBigNumberValue(input.value, fmtOpts);
  const fromText = formatBigNumberValue(from, fmtOpts);
  const measureSample = valueText.length >= fromText.length ? valueText : fromText;

  const validSpark = (input.sparkline ?? []).filter((v) => Number.isFinite(v));
  const hasSpark = validSpark.length >= 2;
  const sideBySide = hasSpark && width >= 1120 * scale && width > height * 1.15;
  const gutter = Math.round((sideBySide ? 52 : portrait ? 44 : 30) * scale);

  let heroZone: Rect = { x: 0, y: 0, width, height };
  let sparkZone: Rect | null = null;
  if (sideBySide) {
    const leftW = Math.round((width - gutter) * 0.57);
    heroZone = { x: 0, y: 0, width: leftW, height };
    sparkZone = { x: leftW + gutter, y: 0, width: width - leftW - gutter, height };
  } else if (hasSpark) {
    const sparkH = portrait
      ? Math.round(Math.min(height * 0.42, Math.max(360 * scale, height * 0.37)))
      : Math.min(Math.round(height * 0.34), Math.round(300 * scale));
    const heroH = Math.max(140, height - sparkH - gutter);
    heroZone = { x: 0, y: 0, width, height: heroH };
    sparkZone = { x: 0, y: heroH + gutter, width, height: height - heroH - gutter };
  }

  const padX = Math.round(28 * scale);
  const textW = Math.max(120, heroZone.width - padX * 2);
  const textX = heroZone.x + padX;
  const minFont = Math.round(26 * scale);

  const deltaFontSize = Math.round((portrait ? 36 : 28) * scale);
  let deltaText: string | null = null;
  let deltaDirection: 'up' | 'down' | 'flat' = 'flat';
  if (input.delta) {
    const rawVal = input.delta.value;
    const formatted =
      typeof rawVal === 'number' ? formatNumber(rawVal, { signed: true }) : rawVal.trim();
    deltaText = input.delta.label ? `${formatted}  ${input.delta.label}` : formatted;
    deltaDirection =
      input.delta.direction ??
      (typeof rawVal === 'number' ? (rawVal > 0 ? 'up' : rawVal < 0 ? 'down' : 'flat') : 'flat');
  }
  const deltaH = deltaText ? Math.round((portrait ? 62 : 48) * scale) : 0;

  const unitFit = input.unit
    ? fitLabel(input.unit, {
        maxWidth: textW,
        preferredSize: Math.round((portrait ? 38 : 30) * scale),
        minSize: minFont,
        maxLines: 1,
        profile: 'text',
      })
    : null;
  const labelFit = input.label
    ? fitLabel(input.label, {
        maxWidth: textW,
        preferredSize: Math.round((portrait ? 56 : 42) * scale),
        minSize: Math.round(28 * scale),
        maxLines: portrait ? 3 : 2,
        profile: 'display',
      })
    : null;
  const contextFit = input.context
    ? fitLabel(input.context, {
        maxWidth: textW,
        preferredSize: Math.round((portrait ? 38 : 30) * scale),
        minSize: minFont,
        maxLines: portrait ? 4 : 3,
        profile: 'text',
      })
    : null;

  const gap = Math.round((portrait ? 28 : 18) * scale);
  const unitH = unitFit ? Math.round(unitFit.fontSize * 1.25) : 0;
  const labelH = labelFit ? labelFit.lines.length * Math.round(labelFit.fontSize * 1.15) : 0;
  const ctxH = contextFit ? contextFit.lines.length * Math.round(contextFit.fontSize * 1.32) : 0;
  const ctxGap = Math.round((portrait ? 20 : 14) * scale);
  const otherH =
    (deltaH ? deltaH + gap : 0) +
    (unitH ? unitH + Math.round(10 * scale) : 0) +
    (labelH ? labelH + gap : 0) +
    (ctxH ? ctxH + ctxGap : 0);

  const maxHeroH = Math.max(
    Math.round(80 * scale),
    heroZone.height - otherH - Math.round(36 * scale),
  );
  const preferredHero = Math.min(
    Math.round((sideBySide ? 168 : portrait ? 260 : 196) * scale),
    Math.round(maxHeroH * 0.88),
  );
  const valFit = fitText(measureSample, {
    maxWidth: textW,
    preferredSize: Math.max(Math.round(64 * scale), preferredHero),
    minSize: Math.round(52 * scale),
    maxLines: 1,
    profile: 'figures',
  });
  const valH = Math.round(valFit.fontSize * 1.16);
  let curY = heroZone.y + Math.max(0, Math.round((heroZone.height - (valH + otherH)) / 2));

  let deltaBox: Rect | null = null;
  if (deltaText) {
    const rawW = measureTextWidth(deltaText, deltaFontSize, 'figures') + Math.round(44 * scale);
    deltaBox = { x: textX, y: curY, width: Math.min(textW, Math.ceil(rawW)), height: deltaH };
    curY += deltaH + gap;
  }
  const valueBox: Rect = { x: textX, y: curY, width: textW, height: valH };
  curY += valH;
  let unitBox: Rect | null = null;
  if (unitFit) {
    curY += Math.round(10 * scale);
    unitBox = { x: textX, y: curY, width: textW, height: unitH };
    curY += unitH;
  }
  let labelBox: Rect | null = null;
  if (labelFit) {
    curY += gap;
    labelBox = { x: textX, y: curY, width: textW, height: labelH };
    curY += labelH;
  }
  const contextBox: Rect | null = contextFit
    ? { x: textX, y: curY + ctxGap, width: textW, height: ctxH }
    : null;

  return {
    width,
    height,
    sideBySide,
    heroZone,
    valueText,
    valueFontSize: valFit.fontSize,
    valueBox,
    decimals,
    deltaText,
    deltaDirection,
    deltaFontSize,
    deltaBox,
    unitText: unitFit?.lines[0] ?? null,
    unitFontSize: unitFit?.fontSize ?? Math.round(28 * scale),
    unitBox,
    labelLines: labelFit?.lines ?? [],
    labelFontSize: labelFit?.fontSize ?? Math.round(36 * scale),
    labelBox,
    contextLines: contextFit?.lines ?? [],
    contextFontSize: contextFit?.fontSize ?? Math.round(28 * scale),
    contextBox,
    sparkline: sparkZone ? buildSparkline(validSpark, sparkZone, scale, portrait, input) : null,
  };
};

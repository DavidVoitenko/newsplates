import { curveLinear, curveMonotoneX, line as d3Line } from 'd3-shape';
import { formatNumber, formatTick } from '../core/format';
import { computeDomain, linearScale } from '../core/scale';
import { fitText, measureTextWidth, resolveVerticalLabels, truncateText } from '../core/text';
import { contrastInk } from '../core/theme';
import type { Point, Rect, Theme, Tick } from '../core/types';

export interface LineSeries {
  id?: string;
  label: string;
  values: readonly (number | null)[];
  color?: string;
  highlight?: boolean;
}

export interface LineEvent {
  index?: number;
  x?: number | string;
  label: string;
}

export interface LineBand {
  from: number | string;
  to: number | string;
  label?: string;
}

export interface LineSeriesLayout {
  id: string;
  index: number;
  secondaryIndex: number;
  label: string;
  highlighted: boolean;
  color?: string;
  segments: Point[][];
  paths: string[];
  endPoint: Point | null;
  endValue: number | null;
}

export interface LineEndLabel {
  seriesId: string;
  seriesIndex: number;
  secondaryIndex: number;
  highlighted: boolean;
  color?: string;
  nameText: string;
  valueText: string;
  fontSize: number;
  valueFontSize: number;
  anchorPoint: Point;
  box: Rect;
  leaderPath: string | null;
}

export interface LineEventLayout {
  index: number;
  x: number;
  label: string;
  fontSize: number;
  box: Rect;
  stemPath: string;
}

export interface LineBandLayout {
  x: number;
  y: number;
  width: number;
  height: number;
  label: string;
  labelFontSize: number;
  labelBox: Rect | null;
  stemPath: string | null;
}

export interface LineXTick {
  index: number;
  value?: number;
  x: number;
  label: string;
  box: Rect;
}

export interface LineChartLayout {
  width: number;
  height: number;
  chartRect: Rect;
  xMode: 'numeric' | 'category';
  zeroY: number | null;
  yTicks: Tick[];
  xTicks: LineXTick[];
  tickFontSize: number;
  series: LineSeriesLayout[];
  endLabels: LineEndLabel[];
  events: LineEventLayout[];
  band: LineBandLayout | null;
}

export interface LayoutLineChartInput {
  labels: readonly (string | number)[];
  series: readonly LineSeries[];
  events?: readonly LineEvent[];
  band?: LineBand;
  width: number;
  height: number;
  scale?: number;
  highlight?: string | number;
  prefix?: string;
  suffix?: string;
  decimals?: number;
  compact?: boolean;
  includeZero?: boolean;
  showEndValues?: boolean;
  smooth?: boolean;
}

export interface LineSeriesStyle {
  stroke: string;
  strokeWidth: number;
  strokeDasharray?: string;
  lineOpacity: number;
  nameColor: string;
  valueColor: string;
}

export interface LineChromeColors {
  xTickColor: string;
  bandFill: string;
  bandFillOpacity: number;
  bandStroke: string;
  bandCapStroke: string;
  bandLabelBg: string | null;
  bandLabelColor: string;
  eventTagBg: string | null;
  eventLabelColor: string;
}

interface Rgb {
  r: number;
  g: number;
  b: number;
}

const NUMERIC_LABEL_RE = /^[+-]?(?:\d+\.?\d*|\.\d+)$/;

const WIRE_SECONDARY_STYLES: readonly { width: number; dash: string }[] = [
  { width: 3.2, dash: '12 7' },
  { width: 2.6, dash: '4 6' },
  { width: 3.0, dash: '14 5 3 5' },
  { width: 2.2, dash: '2 5' },
];

const parseHexRgb = (hex: string): Rgb | null => {
  const clean = hex.trim().replace(/^#/, '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  if (!/^[0-9a-fA-F]{6}$/.test(full)) return null;
  return {
    r: parseInt(full.slice(0, 2), 16),
    g: parseInt(full.slice(2, 4), 16),
    b: parseInt(full.slice(4, 6), 16),
  };
};

const toHexChannel = (value: number): string =>
  Math.max(0, Math.min(255, Math.round(value)))
    .toString(16)
    .padStart(2, '0')
    .toUpperCase();

const formatHexRgb = (rgb: Rgb): string =>
  `#${toHexChannel(rgb.r)}${toHexChannel(rgb.g)}${toHexChannel(rgb.b)}`;

const channelToLinear = (channel: number): number => {
  const s = channel / 255;
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
};

const rgbLuminance = (rgb: Rgb): number =>
  0.2126 * channelToLinear(rgb.r) +
  0.7152 * channelToLinear(rgb.g) +
  0.0722 * channelToLinear(rgb.b);

export const contrastRatio = (fgHex: string, bgHex: string): number => {
  const fg = parseHexRgb(fgHex);
  const bg = parseHexRgb(bgHex);
  if (!fg || !bg) return 1;
  const l1 = rgbLuminance(fg);
  const l2 = rgbLuminance(bg);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
};

const mixRgb = (a: Rgb, b: Rgb, t: number): Rgb => ({
  r: a.r + (b.r - a.r) * t,
  g: a.g + (b.g - a.g) * t,
  b: a.b + (b.b - a.b) * t,
});

/** Shift a color toward high-contrast ink only as far as needed to satisfy WCAG AA. */
export const ensureContrastColor = (
  colorHex: string,
  bgHex: string,
  fallbackHex: string,
  minRatio = 4.5,
): string => {
  const fg = parseHexRgb(colorHex);
  const bg = parseHexRgb(bgHex);
  if (!fg || !bg) return fallbackHex;
  if (contrastRatio(colorHex, bgHex) >= minRatio) return colorHex;

  const fallbackRgb = parseHexRgb(fallbackHex);
  const target: Rgb =
    fallbackRgb && contrastRatio(fallbackHex, bgHex) >= minRatio
      ? fallbackRgb
      : rgbLuminance(bg) > 0.5
        ? { r: 0, g: 0, b: 0 }
        : { r: 255, g: 255, b: 255 };

  let low = 0;
  let high = 1;
  let best = formatHexRgb(target);
  for (let step = 0; step < 16; step += 1) {
    const mid = (low + high) / 2;
    const candidate = formatHexRgb(mixRgb(fg, target, mid));
    if (contrastRatio(candidate, bgHex) >= minRatio) {
      best = candidate;
      high = mid;
    } else {
      low = mid;
    }
  }
  return best;
};

export const resolveLineSeriesStyle = (
  series: { index: number; secondaryIndex: number; highlighted: boolean; color?: string },
  hasHighlight: boolean,
  theme: Theme,
  scale = 1,
): LineSeriesStyle => {
  const isWire = theme.frame === 'block';
  if (isWire) {
    const isPrimary = hasHighlight ? series.highlighted : series.index === 0;
    const secRank = hasHighlight ? series.secondaryIndex : Math.max(0, series.index - 1);
    const secSpec = WIRE_SECONDARY_STYLES[secRank % WIRE_SECONDARY_STYLES.length];
    const stroke = series.color ?? theme.ink;
    const textColor = ensureContrastColor(stroke, theme.paper, theme.ink, 4.5);
    return {
      stroke,
      strokeWidth: (isPrimary ? (hasHighlight ? 5.5 : 5.0) : secSpec.width) * scale,
      strokeDasharray: isPrimary ? undefined : secSpec.dash,
      lineOpacity: 1,
      nameColor: textColor,
      valueColor: textColor,
    };
  }

  let stroke: string;
  if (series.color) {
    stroke = series.color;
  } else if (series.highlighted) {
    stroke = theme.accent;
  } else if (hasHighlight) {
    const palette = theme.series.filter((c) => c !== theme.accent);
    stroke = palette[series.secondaryIndex % Math.max(1, palette.length)] ?? theme.muted;
  } else {
    stroke = theme.series[series.index % Math.max(1, theme.series.length)] ?? theme.ink;
  }

  const nameBase = series.highlighted ? stroke : theme.ink;
  return {
    stroke,
    strokeWidth: (series.highlighted ? 5.5 : hasHighlight ? 3.2 : 4.2) * scale,
    lineOpacity: hasHighlight && !series.highlighted ? 0.72 : 1,
    nameColor: ensureContrastColor(nameBase, theme.paper, theme.ink, 4.5),
    valueColor: ensureContrastColor(stroke, theme.paper, theme.ink, 4.5),
  };
};

export const resolveLineChromeColors = (theme: Theme): LineChromeColors => {
  const isWire = theme.frame === 'block';
  const isTopRule = theme.frame === 'top-rule';
  const bandLabelBg = isWire ? theme.ink : null;
  const eventTagBg = isWire ? theme.ink : isTopRule ? theme.accent : null;
  return {
    xTickColor: ensureContrastColor(isWire ? theme.ink : theme.muted, theme.paper, theme.ink, 4.5),
    bandFill: theme.ink,
    bandFillOpacity: isWire ? 0.09 : 0.075,
    bandStroke: isWire ? theme.ink : theme.rule,
    bandCapStroke: theme.frame === 'hairline' ? theme.accent : theme.ink,
    bandLabelBg,
    bandLabelColor: bandLabelBg
      ? ensureContrastColor(contrastInk(bandLabelBg, theme), bandLabelBg, theme.paper, 4.5)
      : ensureContrastColor(theme.ink, theme.paper, theme.ink, 4.5),
    eventTagBg,
    eventLabelColor: eventTagBg
      ? ensureContrastColor(contrastInk(eventTagBg, theme), eventTagBg, theme.paper, 4.5)
      : ensureContrastColor(theme.ink, theme.paper, theme.ink, 4.5),
  };
};

const parseNumericLabel = (label: string | number): number | null => {
  if (typeof label === 'number') return Number.isFinite(label) ? label : null;
  const trimmed = label.trim();
  if (!trimmed || !NUMERIC_LABEL_RE.test(trimmed)) return null;
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) ? parsed : null;
};

const formatNumericXTick = (value: number, step: number): string => {
  const normalized = Math.abs(value) < 1e-12 ? 0 : value;
  if (Math.abs(normalized) >= 10000) return formatTick(normalized, step);
  const absStep = Math.abs(step);
  const decimals = absStep >= 1 || absStep === 0 ? 0 : Math.min(3, Math.ceil(-Math.log10(absStep)));
  const sign = normalized < 0 ? '−' : '';
  return `${sign}${Math.abs(normalized).toFixed(decimals)}`;
};

const buildCandidateSteps = (span: number, allIntegers: boolean): number[] => {
  const minExp = Math.floor(Math.log10(span / 12)) - 1;
  const maxExp = Math.ceil(Math.log10(span)) + 1;
  const bases = [1, 2, 2.5, 5];
  const steps: number[] = [];
  for (let exp = minExp; exp <= maxExp; exp += 1) {
    const mag = 10 ** exp;
    for (const base of bases) {
      const step = Number((base * mag).toPrecision(10));
      if (allIntegers && !Number.isInteger(step)) continue;
      if (step > 0 && Number.isFinite(step)) steps.push(step);
    }
  }
  return steps;
};

const ticksForStep = (xMin: number, xMax: number, step: number): number[] => {
  const start = Math.ceil((xMin - step * 1e-9) / step) * step;
  const values: number[] = [];
  for (let k = 0; k < 24; k += 1) {
    const raw = start + k * step;
    if (raw > xMax + step * 1e-9) break;
    const clean = Math.abs(raw) < 1e-12 ? 0 : Number(raw.toPrecision(12));
    if (clean >= xMin - step * 1e-9 && clean <= xMax + step * 1e-9) values.push(clean);
  }
  return values;
};

const ticksFitWithoutOverlap = (ticks: readonly LineXTick[], gap: number): boolean => {
  for (let i = 1; i < ticks.length; i += 1) {
    const prev = ticks[i - 1].box;
    const curr = ticks[i].box;
    if (prev.x + prev.width + gap > curr.x) return false;
  }
  return true;
};

const selectNumericXTicks = (
  xMin: number,
  xMax: number,
  allIntegers: boolean,
  xScale: (value: number) => number,
  chartRect: Rect,
  fontSize: number,
  scale: number,
): LineXTick[] => {
  const gap = Math.round(24 * scale);
  const y = chartRect.y + chartRect.height + Math.round(12 * scale);
  const h = Math.round(fontSize * 1.2);
  const makeTick = (value: number, index: number, step: number): LineXTick => {
    const label = formatNumericXTick(value, step);
    const w = measureTextWidth(label, fontSize, 'figures');
    const x = xScale(value);
    const left = Math.min(chartRect.x + chartRect.width - w, Math.max(chartRect.x, x - w / 2));
    return { index, value, x, label, box: { x: left, y, width: w, height: h } };
  };

  const span = xMax - xMin;
  if (!(span > 0)) return [makeTick(xMin, 0, 1)];

  const maxTicks = Math.max(2, Math.min(8, Math.floor(chartRect.width / Math.max(125 * scale, 1))));
  const steps = buildCandidateSteps(span, allIntegers);
  let relaxedFallback: LineXTick[] | null = null;

  for (const step of steps) {
    const vals = ticksForStep(xMin, xMax, step);
    if (vals.length < 2) continue;
    const built = vals.map((v, i) => makeTick(v, i, step));
    if (!ticksFitWithoutOverlap(built, gap)) continue;
    if (vals.length <= maxTicks) return built;
    if (!relaxedFallback) relaxedFallback = built;
  }
  if (relaxedFallback) return relaxedFallback;

  const edges = [makeTick(xMin, 0, span), makeTick(xMax, 1, span)];
  return ticksFitWithoutOverlap(edges, gap) ? edges : [edges[0]];
};

const selectCategoryXTicks = (
  labels: readonly (string | number)[],
  xAt: (i: number) => number,
  chartRect: Rect,
  fontSize: number,
  scale: number,
): LineXTick[] => {
  if (labels.length === 0) return [];
  const gap = Math.round(22 * scale);
  const y = chartRect.y + chartRect.height + Math.round(12 * scale);
  const h = Math.round(fontSize * 1.2);
  const makeTick = (index: number): LineXTick => {
    const raw = String(labels[index] ?? '');
    const label = truncateText(
      raw,
      Math.min(chartRect.width * 0.45, 220 * scale),
      fontSize,
      'figures',
    );
    const w = measureTextWidth(label, fontSize, 'figures');
    const x = xAt(index);
    const left = Math.min(chartRect.x + chartRect.width - w, Math.max(chartRect.x, x - w / 2));
    return { index, x, label, box: { x: left, y, width: w, height: h } };
  };
  if (labels.length === 1) return [makeTick(0)];

  const first = makeTick(0);
  const last = makeTick(labels.length - 1);
  if (first.box.x + first.box.width + gap > last.box.x) return [first];

  const picked: LineXTick[] = [first];
  for (let i = 1; i < labels.length - 1; i += 1) {
    const cand = makeTick(i);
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

const splitSegments = (
  values: readonly (number | null)[],
  xAt: (i: number) => number,
  yAt: (v: number) => number,
): Point[][] => {
  const segments: Point[][] = [];
  let current: Point[] = [];
  for (let i = 0; i < values.length; i += 1) {
    const v = values[i];
    if (typeof v === 'number' && Number.isFinite(v)) {
      current.push({ x: xAt(i), y: yAt(v) });
    } else if (current.length > 0) {
      segments.push(current);
      current = [];
    }
  }
  if (current.length > 0) segments.push(current);
  return segments;
};

const layoutEndLabels = (
  seriesLayouts: readonly LineSeriesLayout[],
  chartRect: Rect,
  width: number,
  leaderGap: number,
  scale: number,
  input: LayoutLineChartInput,
): LineEndLabel[] => {
  const showEndValues = input.showEndValues ?? true;
  const endFontSize = Math.round(28 * scale);
  const endValueFont = Math.round(26 * scale);
  const railX = chartRect.x + chartRect.width + leaderGap;
  const railAvailW = Math.max(40, width - railX);

  const prepared = seriesLayouts
    .filter(
      (s): s is LineSeriesLayout & { endPoint: Point; endValue: number } =>
        s.endPoint !== null && s.endValue !== null,
    )
    .map((s) => {
      const valueText = showEndValues
        ? formatNumber(s.endValue, {
            decimals: input.decimals,
            prefix: input.prefix,
            suffix: input.suffix,
            compact: input.compact,
          })
        : '';
      const nameFit = fitText(s.label, {
        maxWidth: railAvailW,
        preferredSize: endFontSize,
        minSize: Math.round(26 * scale),
        maxLines: 1,
        profile: 'text',
      });
      const valW = valueText ? measureTextWidth(valueText, endValueFont, 'figures') : 0;
      const boxW = Math.min(railAvailW, Math.max(nameFit.width, valW));
      const boxH = showEndValues
        ? Math.round(nameFit.fontSize * 1.1 + endValueFont * 1.15)
        : Math.round(nameFit.fontSize * 1.2);
      return {
        s,
        nameText: nameFit.lines[0] ?? '',
        fontSize: nameFit.fontSize,
        valueText,
        boxW,
        boxH,
      };
    });

  const resolved = resolveVerticalLabels(
    prepared.map((item) => ({ id: item.s.id, target: item.s.endPoint.y, size: item.boxH })),
    chartRect.y,
    chartRect.y + chartRect.height,
    Math.round(12 * scale),
  );
  const slotById = new Map(resolved.map((slot) => [slot.id, slot]));

  return prepared.map((item) => {
    const slot = slotById.get(item.s.id);
    const top = slot ? slot.start : item.s.endPoint.y - item.boxH / 2;
    const h = slot ? slot.size : item.boxH;
    const cy = top + h / 2;
    const displaced = Math.abs(cy - item.s.endPoint.y) > 4 * scale;
    const elbowX = chartRect.x + chartRect.width + Math.round(leaderGap * 0.45);
    const leaderPath =
      displaced || item.s.endPoint.x < chartRect.x + chartRect.width - 2
        ? `M ${item.s.endPoint.x.toFixed(1)} ${item.s.endPoint.y.toFixed(1)} L ${elbowX.toFixed(1)} ${cy.toFixed(1)} L ${(railX - 6 * scale).toFixed(1)} ${cy.toFixed(1)}`
        : null;
    return {
      seriesId: item.s.id,
      seriesIndex: item.s.index,
      secondaryIndex: item.s.secondaryIndex,
      highlighted: item.s.highlighted,
      color: item.s.color,
      nameText: item.nameText,
      valueText: item.valueText,
      fontSize: item.fontSize,
      valueFontSize: endValueFont,
      anchorPoint: item.s.endPoint,
      box: { x: railX, y: top, width: item.boxW, height: h },
      leaderPath,
    };
  });
};

const layoutTopAnnotations = (
  input: LayoutLineChartInput,
  chartRect: Rect,
  pointCount: number,
  xAt: (i: number) => number,
  resolveXValue: (value: number | string) => number | null,
  scale: number,
): { events: LineEventLayout[]; band: LineBandLayout | null } => {
  const fontSize = Math.round(26 * scale);
  const padX = Math.round(12 * scale);
  const flagH = Math.round(fontSize * 1.48);
  const flagY = Math.max(0, chartRect.y - flagH - Math.round(14 * scale));
  const slotsInput: { id: string; target: number; size: number }[] = [];

  let rawBand: { x: number; width: number; centerX: number; label: string; boxW: number } | null =
    null;
  if (input.band) {
    const posA = resolveXValue(input.band.from);
    const posB = resolveXValue(input.band.to);
    if (posA !== null && posB !== null) {
      const left = Math.max(chartRect.x, Math.min(posA, posB));
      const right = Math.min(chartRect.x + chartRect.width, Math.max(posA, posB));
      const bandW = Math.max(2, right - left);
      const centerX = left + bandW / 2;
      const trimmed = (input.band.label ?? '').trim();
      const label = trimmed
        ? truncateText(trimmed, Math.min(chartRect.width * 0.85, 420 * scale), fontSize, 'text')
        : '';
      const boxW = label
        ? Math.min(chartRect.width, measureTextWidth(label, fontSize, 'text') + padX * 2)
        : 0;
      rawBand = { x: left, width: bandW, centerX, label, boxW };
      if (label && boxW > 0) slotsInput.push({ id: 'band', target: centerX, size: boxW });
    }
  }

  const rawEvents = (input.events ?? []).map((ev, i) => {
    const clampedIdx = Math.max(0, Math.min(Math.max(0, pointCount - 1), ev.index ?? 0));
    const resolvedX = ev.x !== undefined ? resolveXValue(ev.x) : null;
    const x =
      resolvedX !== null
        ? Math.max(chartRect.x, Math.min(chartRect.x + chartRect.width, resolvedX))
        : xAt(clampedIdx);
    const text = truncateText(
      ev.label,
      Math.min(chartRect.width * 0.65, 360 * scale),
      fontSize,
      'text',
    );
    const boxW = Math.min(chartRect.width, measureTextWidth(text, fontSize, 'text') + padX * 2);
    slotsInput.push({ id: `ev-${i}`, target: x, size: boxW });
    return { i, clampedIdx, x, text, boxW };
  });

  // Resolve band and event labels together so neither overlaps in the top strip.
  const resolvedSlots = resolveVerticalLabels(
    slotsInput,
    chartRect.x,
    chartRect.x + chartRect.width,
    Math.round(12 * scale),
  );
  const slotById = new Map(resolvedSlots.map((slot) => [slot.id, slot]));

  let band: LineBandLayout | null = null;
  if (rawBand) {
    const slot = rawBand.label ? slotById.get('band') : undefined;
    const labelBox: Rect | null =
      rawBand.label && slot ? { x: slot.start, y: flagY, width: slot.size, height: flagH } : null;
    const stemX = labelBox
      ? Math.min(labelBox.x + labelBox.width - 6, Math.max(labelBox.x + 6, rawBand.centerX))
      : rawBand.centerX;
    const stemPath = labelBox
      ? `M ${stemX.toFixed(1)} ${(flagY + flagH).toFixed(1)} L ${rawBand.centerX.toFixed(1)} ${chartRect.y.toFixed(1)}`
      : null;
    band = {
      x: rawBand.x,
      y: chartRect.y,
      width: rawBand.width,
      height: chartRect.height,
      label: rawBand.label,
      labelFontSize: fontSize,
      labelBox,
      stemPath,
    };
  }

  const events: LineEventLayout[] = rawEvents.map((ev) => {
    const slot = slotById.get(`ev-${ev.i}`);
    const boxX = slot ? slot.start : Math.max(chartRect.x, ev.x - ev.boxW / 2);
    const boxW = slot ? slot.size : ev.boxW;
    const stemX = Math.min(boxX + boxW - 6, Math.max(boxX + 6, ev.x));
    const stemPath = `M ${stemX.toFixed(1)} ${(flagY + flagH).toFixed(1)} L ${ev.x.toFixed(1)} ${chartRect.y.toFixed(1)}`;
    return {
      index: ev.clampedIdx,
      x: ev.x,
      label: ev.text,
      fontSize,
      box: { x: boxX, y: flagY, width: boxW, height: flagH },
      stemPath,
    };
  });

  return { events, band };
};

export const layoutLineChart = (input: LayoutLineChartInput): LineChartLayout => {
  const scale = input.scale ?? 1;
  const width = Math.max(180, input.width);
  const height = Math.max(120, input.height);
  const tickFontSize = Math.round(26 * scale);

  const finiteValues = input.series.flatMap((s) =>
    s.values.filter((v): v is number => typeof v === 'number' && Number.isFinite(v)),
  );
  const domain = computeDomain(finiteValues, {
    includeZero: input.includeZero ?? false,
    padding: 0.08,
    tickCount: 5,
  });
  const yTickLabels = domain.ticks.map((v) =>
    formatTick(v, domain.step, {
      prefix: input.prefix,
      suffix: input.suffix,
      compact: input.compact,
    }),
  );
  const widestY = yTickLabels.reduce(
    (max, label) => Math.max(max, measureTextWidth(label, tickFontSize, 'figures')),
    0,
  );
  const leftGutter = Math.min(width * 0.24, Math.ceil(widestY + 20 * scale));
  const leaderGap = Math.round(26 * scale);
  const hasSeries = input.series.length > 0;
  const railW = hasSeries
    ? Math.max(Math.round(180 * scale), Math.min(Math.round(350 * scale), Math.round(width * 0.25)))
    : 0;
  const hasTopAnnotation = (input.events?.length ?? 0) > 0 || Boolean(input.band?.label?.trim());
  const topBand = hasTopAnnotation ? Math.round(62 * scale) : Math.round(16 * scale);
  const bottomBand = Math.round(52 * scale);

  const chartRect: Rect = {
    x: leftGutter,
    y: topBand,
    width: Math.max(60, width - leftGutter - railW - (hasSeries ? leaderGap : 0)),
    height: Math.max(60, height - topBand - bottomBand),
  };

  const pointCount = Math.max(input.labels.length, ...input.series.map((s) => s.values.length));
  const parsedLabels = input.labels.map(parseNumericLabel);
  const isNumericX =
    input.labels.length > 0 &&
    input.labels.length >= pointCount &&
    parsedLabels.every((v): v is number => v !== null);
  const numericX = isNumericX ? (parsedLabels as number[]) : [];
  const xMin = isNumericX ? Math.min(...numericX) : 0;
  const xMax = isNumericX ? Math.max(...numericX) : Math.max(0, pointCount - 1);
  const numericXScale = linearScale([xMin, xMax], [chartRect.x, chartRect.x + chartRect.width]);

  const xAt = (i: number): number => {
    if (isNumericX) {
      const val = numericX[Math.max(0, Math.min(numericX.length - 1, i))];
      return xMin === xMax ? chartRect.x + chartRect.width / 2 : numericXScale(val);
    }
    return pointCount <= 1
      ? chartRect.x + chartRect.width / 2
      : chartRect.x + (i / (pointCount - 1)) * chartRect.width;
  };

  const resolveXValue = (value: number | string): number | null => {
    if (isNumericX) {
      const parsed = parseNumericLabel(value);
      if (parsed === null) return null;
      return xMin === xMax ? chartRect.x + chartRect.width / 2 : numericXScale(parsed);
    }
    if (typeof value === 'number' && Number.isFinite(value)) {
      return xAt(Math.max(0, Math.min(Math.max(0, pointCount - 1), value)));
    }
    const idx = input.labels.findIndex((label) => String(label) === String(value));
    return idx >= 0 ? xAt(idx) : null;
  };

  const yScale = linearScale(
    [domain.min, domain.max],
    [chartRect.y + chartRect.height, chartRect.y],
  );
  const zeroY = domain.min <= 0 && domain.max >= 0 ? yScale(0) : null;
  const yTicks: Tick[] = domain.ticks.map((v, i) => ({
    value: v,
    position: yScale(v),
    label: yTickLabels[i],
  }));
  const xTicks = isNumericX
    ? selectNumericXTicks(
        xMin,
        xMax,
        numericX.every(Number.isInteger),
        numericXScale,
        chartRect,
        tickFontSize,
        scale,
      )
    : selectCategoryXTicks(input.labels, xAt, chartRect, tickFontSize, scale);

  const pathGen = d3Line<Point>()
    .x((p) => p.x)
    .y((p) => p.y)
    .curve(input.smooth ? curveMonotoneX : curveLinear);

  const hlIndex =
    typeof input.highlight === 'number'
      ? input.highlight
      : typeof input.highlight === 'string'
        ? input.series.findIndex((s) => s.label === input.highlight || s.id === input.highlight)
        : input.series.findIndex((s) => s.highlight === true);

  let nextSecondary = 0;
  const seriesLayouts: LineSeriesLayout[] = input.series.map((s, index) => {
    const highlighted = index === hlIndex;
    const secondaryIndex = highlighted ? -1 : nextSecondary++;
    const segments = splitSegments(s.values, xAt, yScale);
    const paths = segments.map((seg) => (seg.length >= 2 ? (pathGen(seg) ?? '') : ''));
    let endPoint: Point | null = null;
    let endValue: number | null = null;
    for (let i = s.values.length - 1; i >= 0; i -= 1) {
      const v = s.values[i];
      if (typeof v === 'number' && Number.isFinite(v)) {
        endValue = v;
        endPoint = { x: xAt(i), y: yScale(v) };
        break;
      }
    }
    return {
      id: s.id ?? `series-${index}`,
      index,
      secondaryIndex,
      label: s.label,
      highlighted,
      color: s.color,
      segments,
      paths,
      endPoint,
      endValue,
    };
  });

  const endLabels = layoutEndLabels(seriesLayouts, chartRect, width, leaderGap, scale, input);
  const { events, band } = layoutTopAnnotations(
    input,
    chartRect,
    pointCount,
    xAt,
    resolveXValue,
    scale,
  );

  return {
    width,
    height,
    chartRect,
    xMode: isNumericX ? 'numeric' : 'category',
    zeroY,
    yTicks,
    xTicks,
    tickFontSize,
    series: seriesLayouts,
    endLabels,
    events,
    band,
  };
};

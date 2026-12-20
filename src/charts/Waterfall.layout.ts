import { formatNumber, formatTick } from '../core/format';
import { computeDomain, linearScale, rectsOverlap } from '../core/scale';
import { fitText, measureTextWidth } from '../core/text';
import type { Rect, Tick } from '../core/types';

export type WaterfallStepKind = 'delta' | 'total';

export interface WaterfallStep {
  label: string;
  value?: number;
  kind?: WaterfallStepKind;
  highlight?: boolean;
}

export interface WaterfallBar {
  index: number;
  label: string;
  kind: WaterfallStepKind;
  value: number;
  base: number;
  top: number;
  highlighted: boolean;
  barRect: Rect;
  baseY: number;
  topY: number;
  valueText: string;
  valueFontSize: number;
  valueBox: Rect;
  categoryLines: string[];
  categoryFontSize: number;
  categoryBox: Rect;
}

export interface WaterfallConnector {
  fromIndex: number;
  toIndex: number;
  x1: number;
  x2: number;
  y: number;
}

export interface WaterfallLayout {
  width: number;
  height: number;
  chartRect: Rect;
  zeroY: number;
  ticks: Tick[];
  tickFontSize: number;
  bars: WaterfallBar[];
  connectors: WaterfallConnector[];
}

export interface LayoutWaterfallInput {
  steps: readonly WaterfallStep[];
  width: number;
  height: number;
  scale?: number;
  prefix?: string;
  suffix?: string;
  decimals?: number;
  compact?: boolean;
  formatValue?: (value: number, kind: WaterfallStepKind) => string;
}

interface RawStep {
  index: number;
  label: string;
  kind: WaterfallStepKind;
  value: number;
  base: number;
  top: number;
  highlighted: boolean;
}

const buildRunningSteps = (steps: readonly WaterfallStep[]): RawStep[] => {
  let running = 0;
  return steps.map((step, index) => {
    const kind: WaterfallStepKind = step.kind ?? 'delta';
    if (kind === 'total') {
      const val = step.value !== undefined && Number.isFinite(step.value) ? step.value : running;
      running = val;
      return {
        index,
        label: step.label,
        kind,
        value: val,
        base: 0,
        top: val,
        highlighted: Boolean(step.highlight),
      };
    }
    const delta = step.value !== undefined && Number.isFinite(step.value) ? step.value : 0;
    const base = running;
    const top = running + delta;
    running = top;
    return {
      index,
      label: step.label,
      kind,
      value: delta,
      base,
      top,
      highlighted: Boolean(step.highlight),
    };
  });
};

const resolveNonOverlappingValueBox = (
  preferred: Rect,
  altY: number,
  placed: readonly Rect[],
  minY: number,
  maxY: number,
  stepY: number,
): Rect => {
  const clampY = (y: number) => Math.max(minY, Math.min(maxY - preferred.height, y));
  const candidates = [
    clampY(preferred.y),
    clampY(altY),
    clampY(preferred.y - stepY),
    clampY(preferred.y + stepY),
    clampY(altY - stepY),
    clampY(altY + stepY),
  ];
  for (const cy of candidates) {
    const box: Rect = { ...preferred, y: cy };
    if (!placed.some((p) => rectsOverlap(p, box))) return box;
  }
  return { ...preferred, y: clampY(preferred.y) };
};

export const layoutWaterfall = (input: LayoutWaterfallInput): WaterfallLayout => {
  const scale = input.scale ?? 1;
  const width = Math.max(220, input.width);
  const height = Math.max(160, input.height);
  const minFont = Math.round(26 * scale);
  const tickFontSize = minFont;
  const valueFontSize = minFont;

  const raw = buildRunningSteps(input.steps);
  const levels = raw.flatMap((r) => [r.base, r.top]);
  const domain = computeDomain(levels, { includeZero: true, padding: 0.1, tickCount: 5 });
  const tickLabels = domain.ticks.map((v) =>
    formatTick(v, domain.step, {
      prefix: input.prefix,
      suffix: input.suffix,
      compact: input.compact,
    }),
  );
  const widestY = tickLabels.reduce(
    (max, t) => Math.max(max, measureTextWidth(t, tickFontSize, 'figures')),
    0,
  );
  const leftGutter = Math.min(width * 0.24, Math.ceil(widestY + 20 * scale));
  const topBand = Math.round(44 * scale);
  const bottomBand = Math.round(80 * scale);

  const chartRect: Rect = {
    x: leftGutter,
    y: topBand,
    width: Math.max(80, width - leftGutter),
    height: Math.max(60, height - topBand - bottomBand),
  };

  const yScale = linearScale(
    [domain.min, domain.max],
    [chartRect.y + chartRect.height, chartRect.y],
  );
  const zeroY = yScale(0);
  const ticks: Tick[] = domain.ticks.map((v, i) => ({
    value: v,
    position: yScale(v),
    label: tickLabels[i],
  }));

  if (raw.length === 0) {
    return { width, height, chartRect, zeroY, ticks, tickFontSize, bars: [], connectors: [] };
  }

  const slotW = chartRect.width / raw.length;
  const barW = Math.max(18 * scale, Math.min(136 * scale, slotW * 0.6));
  const valGap = Math.round(10 * scale);
  const catGap = Math.round(14 * scale);
  const placedValues: Rect[] = [];

  const bars: WaterfallBar[] = raw.map((step) => {
    const slotX = chartRect.x + step.index * slotW;
    const barX = slotX + (slotW - barW) / 2;
    const baseY = yScale(step.base);
    const topY = yScale(step.top);
    const barRect: Rect = {
      x: barX,
      y: Math.min(baseY, topY),
      width: barW,
      height: Math.abs(topY - baseY),
    };

    const valueText = input.formatValue
      ? input.formatValue(step.value, step.kind)
      : formatNumber(step.value, {
          decimals: input.decimals,
          prefix: input.prefix,
          suffix: input.suffix,
          compact: input.compact,
          signed: step.kind === 'delta',
        });
    const valW = measureTextWidth(valueText, valueFontSize, 'figures');
    const valH = Math.round(valueFontSize * 1.15);
    const valX = Math.max(chartRect.x, Math.min(width - valW, barX + barW / 2 - valW / 2));
    const goesDown = step.kind === 'delta' ? step.value < 0 : step.top < 0;
    const prefY = goesDown ? barRect.y + barRect.height + valGap : barRect.y - valGap - valH;
    const altY = goesDown ? barRect.y - valGap - valH : barRect.y + barRect.height + valGap;
    const valueBox = resolveNonOverlappingValueBox(
      { x: valX, y: prefY, width: valW, height: valH },
      altY,
      placedValues,
      0,
      chartRect.y + chartRect.height,
      valH + Math.round(6 * scale),
    );
    placedValues.push(valueBox);

    const catFit = fitText(step.label, {
      maxWidth: Math.max(24, slotW - 8 * scale),
      preferredSize: Math.round(28 * scale),
      minSize: minFont,
      maxLines: 2,
      profile: 'text',
    });
    const catLineH = Math.round(catFit.fontSize * 1.18);
    const catH = Math.max(catLineH, catFit.lines.length * catLineH);
    const catW = Math.min(slotW - 6 * scale, catFit.width);
    const categoryBox: Rect = {
      x: slotX + (slotW - catW) / 2,
      y: chartRect.y + chartRect.height + catGap,
      width: catW,
      height: catH,
    };

    return {
      ...step,
      barRect,
      baseY,
      topY,
      valueText,
      valueFontSize,
      valueBox,
      categoryLines: catFit.lines,
      categoryFontSize: catFit.fontSize,
      categoryBox,
    };
  });

  const connectors: WaterfallConnector[] = [];
  for (let i = 0; i < bars.length - 1; i += 1) {
    const cur = bars[i];
    const next = bars[i + 1];
    connectors.push({
      fromIndex: cur.index,
      toIndex: next.index,
      x1: cur.barRect.x + cur.barRect.width,
      x2: next.barRect.x,
      y: cur.topY,
    });
  }

  return { width, height, chartRect, zeroY, ticks, tickFontSize, bars, connectors };
};

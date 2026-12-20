import { formatNumber, formatTick } from '../core/format';
import { computeDomain, linearScale, rectsOverlap } from '../core/scale';
import { fitLabel, measureTextWidth } from '../core/text';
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
  categoryTier: 0 | 1;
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
    running += delta;
    return {
      index,
      label: step.label,
      kind,
      value: delta,
      base,
      top: running,
      highlighted: Boolean(step.highlight),
    };
  });
};

const resolveValueBox = (
  preferred: Rect,
  altY: number,
  placed: readonly Rect[],
  minY: number,
  maxY: number,
  stepY: number,
): Rect => {
  const clampY = (y: number) => Math.max(minY, Math.min(maxY - preferred.height, y));
  for (const cy of [
    clampY(preferred.y),
    clampY(altY),
    clampY(preferred.y - stepY),
    clampY(preferred.y + stepY),
    clampY(altY - stepY),
    clampY(altY + stepY),
  ]) {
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
  const domain = computeDomain(
    raw.flatMap((r) => [r.base, r.top]),
    { includeZero: true, padding: 0.1, tickCount: 5 },
  );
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
  const chartWidth = Math.max(80, width - leftGutter);
  const topBand = Math.round(44 * scale);
  const catGap = Math.round(14 * scale);
  const slotW = raw.length > 0 ? chartWidth / raw.length : chartWidth;
  const singleSlotMaxW = Math.max(24, slotW - 8 * scale);

  const singleFits = raw.map((step) =>
    fitLabel(step.label, {
      maxWidth: singleSlotMaxW,
      preferredSize: Math.round(28 * scale),
      minSize: minFont,
      maxLines: 2,
      profile: 'text',
    }),
  );
  const useTwoTiers = raw.length > 1 && singleFits.some((f) => !f.fits);
  const tierMaxW = Math.max(singleSlotMaxW, slotW * 1.88 - 10 * scale);
  const catFits = useTwoTiers
    ? raw.map((step) => {
        const cx = leftGutter + (step.index + 0.5) * slotW;
        const edgeMax = Math.max(
          singleSlotMaxW,
          Math.min(tierMaxW, 2 * Math.min(cx, width - cx) - 2 * scale),
        );
        return fitLabel(step.label, {
          maxWidth: edgeMax,
          preferredSize: Math.round(28 * scale),
          minSize: minFont,
          maxLines: 2,
          profile: 'text',
        });
      })
    : singleFits;

  const tier0H = catFits.reduce(
    (m, f, i) =>
      !useTwoTiers || i % 2 === 0 ? Math.max(m, f.lines.length * Math.round(f.fontSize * 1.18)) : m,
    Math.round(minFont * 1.18),
  );
  const tier1H = useTwoTiers
    ? catFits.reduce(
        (m, f, i) =>
          i % 2 === 1 ? Math.max(m, f.lines.length * Math.round(f.fontSize * 1.18)) : m,
        Math.round(minFont * 1.18),
      )
    : 0;
  const tierGap = useTwoTiers ? Math.round(12 * scale) : 0;
  const bottomBand = useTwoTiers
    ? catGap + tier0H + tierGap + tier1H + Math.round(6 * scale)
    : Math.round(80 * scale);

  const chartRect: Rect = {
    x: leftGutter,
    y: topBand,
    width: chartWidth,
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

  if (raw.length === 0)
    return { width, height, chartRect, zeroY, ticks, tickFontSize, bars: [], connectors: [] };

  const barW = Math.max(18 * scale, Math.min(136 * scale, slotW * 0.6));
  const valGap = Math.round(10 * scale);
  const placedValues: Rect[] = [];

  const bars: WaterfallBar[] = raw.map((step, i) => {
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
    const valueBox = resolveValueBox(
      { x: valX, y: prefY, width: valW, height: valH },
      altY,
      placedValues,
      0,
      chartRect.y + chartRect.height,
      valH + Math.round(6 * scale),
    );
    placedValues.push(valueBox);

    const catFit = catFits[i];
    const tier: 0 | 1 = useTwoTiers && i % 2 === 1 ? 1 : 0;
    const catLineH = Math.round(catFit.fontSize * 1.18);
    const catH = Math.max(catLineH, catFit.lines.length * catLineH);
    const catW = catFit.width;
    const catY = chartRect.y + chartRect.height + catGap + (tier === 1 ? tier0H + tierGap : 0);
    const categoryBox: Rect = {
      x: Math.max(0, Math.min(width - catW, slotX + slotW / 2 - catW / 2)),
      y: catY,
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
      categoryTier: tier,
    };
  });

  const connectors: WaterfallConnector[] = [];
  for (let i = 0; i < bars.length - 1; i += 1) {
    connectors.push({
      fromIndex: bars[i].index,
      toIndex: bars[i + 1].index,
      x1: bars[i].barRect.x + bars[i].barRect.width,
      x2: bars[i + 1].barRect.x,
      y: bars[i].topY,
    });
  }
  return { width, height, chartRect, zeroY, ticks, tickFontSize, bars, connectors };
};

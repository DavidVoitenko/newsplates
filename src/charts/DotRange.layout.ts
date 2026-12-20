import { formatNumber, formatTick } from '../core/format';
import { computeDomain, linearScale } from '../core/scale';
import { fitText, measureTextWidth } from '../core/text';
import type { Rect, Tick } from '../core/types';

export interface DotRangeDatum {
  id?: string;
  label: string;
  start: number;
  end: number;
  highlight?: boolean;
  color?: string;
}

export interface DotRangeRow {
  id: string;
  index: number;
  label: string;
  start: number;
  end: number;
  reversed: boolean;
  merged: boolean;
  highlighted: boolean;
  color?: string;
  y: number;
  startX: number;
  endX: number;
  labelText: string;
  labelFontSize: number;
  labelBox: Rect;
  startValueText: string;
  endValueText: string;
  valueFontSize: number;
  startValueBox: Rect;
  endValueBox: Rect;
}

export interface DotRangeLayout {
  width: number;
  height: number;
  stacked: boolean;
  keyY: number;
  axisY: number;
  plotRect: Rect;
  trackLeft: number;
  trackRight: number;
  zeroX: number | null;
  ticks: Tick[];
  tickFontSize: number;
  dotRadius: number;
  rows: DotRangeRow[];
}

export interface LayoutDotRangeInput {
  data: readonly DotRangeDatum[];
  width: number;
  height: number;
  scale?: number;
  startLabel?: string;
  endLabel?: string;
  highlight?: string | number;
  sort?: 'none' | 'span' | 'start' | 'end';
  prefix?: string;
  suffix?: string;
  decimals?: number;
  compact?: boolean;
  includeZero?: boolean;
  formatValue?: (value: number) => string;
}

const sortData = (
  data: readonly DotRangeDatum[],
  sort: LayoutDotRangeInput['sort'],
): DotRangeDatum[] => {
  const items = [...data];
  if (sort === 'span') items.sort((a, b) => Math.abs(b.end - b.start) - Math.abs(a.end - a.start));
  else if (sort === 'start') items.sort((a, b) => a.start - b.start);
  else if (sort === 'end') items.sort((a, b) => b.end - a.end);
  return items;
};

const resolveHighlight = (items: readonly DotRangeDatum[], highlight?: string | number): number => {
  if (typeof highlight === 'number')
    return highlight >= 0 && highlight < items.length ? highlight : -1;
  if (typeof highlight === 'string') {
    return items.findIndex((d) => d.label === highlight || d.id === highlight);
  }
  return items.findIndex((d) => d.highlight === true);
};

const fmtVal = (v: number, input: LayoutDotRangeInput): string =>
  input.formatValue
    ? input.formatValue(v)
    : formatNumber(v, {
        decimals: input.decimals,
        prefix: input.prefix,
        suffix: input.suffix,
        compact: input.compact,
      });

export const layoutDotRange = (input: LayoutDotRangeInput): DotRangeLayout => {
  const scale = input.scale ?? 1;
  const width = Math.max(220, input.width);
  const height = Math.max(140, input.height);
  const stacked = width < 1060 * scale;
  const tickFontSize = Math.round(26 * scale);
  const hasKey = Boolean(input.startLabel || input.endLabel);
  const keyBand = hasKey ? Math.round(42 * scale) : 0;
  const keyY = Math.round(18 * scale);
  const axisY = keyBand + Math.round(42 * scale);

  const labelRailW = stacked
    ? 0
    : Math.max(
        Math.round(180 * scale),
        Math.min(Math.round(360 * scale), Math.round(width * 0.24)),
      );
  const railGap = stacked ? 0 : Math.round(20 * scale);
  const plotRect: Rect = {
    x: labelRailW + railGap,
    y: axisY + Math.round(14 * scale),
    width: Math.max(100, width - labelRailW - railGap),
    height: Math.max(60, height - axisY - Math.round(14 * scale)),
  };

  const items = sortData(input.data, input.sort);
  const allValues = items.flatMap((d) => [
    Number.isFinite(d.start) ? d.start : 0,
    Number.isFinite(d.end) ? d.end : 0,
  ]);
  const domain = computeDomain(allValues, {
    includeZero: input.includeZero ?? false,
    padding: 0.04,
    tickCount: 5,
  });

  const minFont = Math.round(26 * scale);
  const valueFontSize = Math.round(26 * scale);
  const dotRadius = Math.round(10 * scale);
  const valPad = Math.round(12 * scale);

  const formattedPairs = items.map((d) => {
    const start = Number.isFinite(d.start) ? d.start : 0;
    const end = Number.isFinite(d.end) ? d.end : 0;
    return { start, end, sTxt: fmtVal(start, input), eTxt: fmtVal(end, input) };
  });
  const widestVal = formattedPairs.reduce(
    (max, p) =>
      Math.max(
        max,
        measureTextWidth(p.sTxt, valueFontSize, 'figures'),
        measureTextWidth(p.eTxt, valueFontSize, 'figures'),
      ),
    Math.round(52 * scale),
  );
  const sidePad = Math.min(
    Math.round(plotRect.width * 0.22),
    Math.ceil(widestVal + dotRadius + valPad),
  );
  const trackLeft = plotRect.x + sidePad;
  const trackRight = Math.max(trackLeft + 40, plotRect.x + plotRect.width - sidePad);
  const xScale = linearScale([domain.min, domain.max], [trackLeft, trackRight]);
  const zeroX = domain.min <= 0 && domain.max >= 0 ? xScale(0) : null;
  const ticks: Tick[] = domain.ticks.map((v) => ({
    value: v,
    position: xScale(v),
    label: formatTick(v, domain.step, {
      prefix: input.prefix,
      suffix: input.suffix,
      compact: input.compact,
    }),
  }));

  if (items.length === 0) {
    return {
      width,
      height,
      stacked,
      keyY,
      axisY,
      plotRect,
      trackLeft,
      trackRight,
      zeroX,
      ticks,
      tickFontSize,
      dotRadius,
      rows: [],
    };
  }

  const hlIndex = resolveHighlight(items, input.highlight);
  const rowH = plotRect.height / items.length;
  const prefLabelFont = Math.max(
    minFont,
    Math.min(Math.round(32 * scale), Math.round(rowH * 0.34)),
  );

  const rows: DotRangeRow[] = items.map((item, index) => {
    const { start, end, sTxt, eTxt } = formattedPairs[index];
    const startX = xScale(start);
    const endX = xScale(end);
    const reversed = start > end;
    const merged = Math.abs(end - start) < 1e-12;
    const rowTop = plotRect.y + index * rowH;
    const y = stacked ? rowTop + rowH * 0.68 : rowTop + rowH * 0.5;

    const fittedLabel = fitText(item.label, {
      maxWidth: stacked ? plotRect.width : Math.max(40, labelRailW),
      preferredSize: prefLabelFont,
      minSize: minFont,
      maxLines: 1,
      profile: 'text',
    });
    const labelY = stacked ? rowTop + rowH * 0.26 : y;
    const labelBox: Rect = {
      x: stacked ? plotRect.x : Math.max(0, labelRailW - fittedLabel.width),
      y: labelY - fittedLabel.fontSize * 0.56,
      width: fittedLabel.width,
      height: fittedLabel.fontSize * 1.12,
    };

    const sW = measureTextWidth(sTxt, valueFontSize, 'figures');
    const eW = measureTextWidth(eTxt, valueFontSize, 'figures');
    const valH = valueFontSize * 1.12;
    const valY = y - valH / 2;

    if (merged) {
      const rx = Math.min(width - sW, startX + dotRadius + valPad);
      const box: Rect = { x: Math.max(plotRect.x, rx), y: valY, width: sW, height: valH };
      return {
        id: item.id ?? `range-${index}`,
        index,
        label: item.label,
        start,
        end,
        reversed: false,
        merged: true,
        highlighted: index === hlIndex,
        color: item.color,
        y,
        startX,
        endX,
        labelText: fittedLabel.lines[0] ?? '',
        labelFontSize: fittedLabel.fontSize,
        labelBox,
        startValueText: sTxt,
        endValueText: '',
        valueFontSize,
        startValueBox: box,
        endValueBox: { x: box.x + box.width, y: valY, width: 0, height: 0 },
      };
    }

    const leftIsStart = !reversed;
    const leftX = Math.min(startX, endX);
    const rightX = Math.max(startX, endX);
    const leftW = leftIsStart ? sW : eW;
    const rightW = leftIsStart ? eW : sW;
    const lx = Math.max(plotRect.x, leftX - dotRadius - valPad - leftW);
    const rx = Math.min(width - rightW, rightX + dotRadius + valPad);
    const leftBox: Rect = { x: lx, y: valY, width: leftW, height: valH };
    const rightBox: Rect = {
      x: Math.max(leftBox.x + leftBox.width + 4 * scale, rx),
      y: valY,
      width: rightW,
      height: valH,
    };

    return {
      id: item.id ?? `range-${index}`,
      index,
      label: item.label,
      start,
      end,
      reversed,
      merged: false,
      highlighted: index === hlIndex,
      color: item.color,
      y,
      startX,
      endX,
      labelText: fittedLabel.lines[0] ?? '',
      labelFontSize: fittedLabel.fontSize,
      labelBox,
      startValueText: sTxt,
      endValueText: eTxt,
      valueFontSize,
      startValueBox: leftIsStart ? leftBox : rightBox,
      endValueBox: leftIsStart ? rightBox : leftBox,
    };
  });

  return {
    width,
    height,
    stacked,
    keyY,
    axisY,
    plotRect,
    trackLeft,
    trackRight,
    zeroX,
    ticks,
    tickFontSize,
    dotRadius,
    rows,
  };
};

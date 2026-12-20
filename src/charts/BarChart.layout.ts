import { formatNumber, formatTick } from '../core/format';
import { computeDomain, linearScale } from '../core/scale';
import { fitText, measureTextWidth } from '../core/text';
import type { Rect, Tick } from '../core/types';

export interface BarDatum {
  label: string;
  value: number;
  highlight?: boolean;
  color?: string;
}

export interface BarLayoutRow {
  index: number;
  label: string;
  value: number;
  highlighted: boolean;
  negative: boolean;
  color?: string;
  barRect: Rect;
  labelText: string;
  labelFontSize: number;
  labelBox: Rect;
  labelAnchor: 'start' | 'end';
  labelInside: boolean;
  valueText: string;
  valueFontSize: number;
  valueBox: Rect;
  valueAnchor: 'start' | 'end';
  valueInside: boolean;
}

export interface BarChartLayout {
  width: number;
  height: number;
  plotRect: Rect;
  axisY: number;
  zeroX: number;
  ticks: Tick[];
  tickFontSize: number;
  rows: BarLayoutRow[];
}

export interface LayoutBarChartInput {
  data: readonly BarDatum[];
  width: number;
  height: number;
  scale?: number;
  highlight?: string | number;
  sort?: 'none' | 'desc' | 'asc';
  prefix?: string;
  suffix?: string;
  decimals?: number;
  compact?: boolean;
  showAxis?: boolean;
  formatValue?: (value: number) => string;
}

const resolveHighlightIndex = (items: readonly BarDatum[], highlight?: string | number): number => {
  if (typeof highlight === 'number') {
    return highlight >= 0 && highlight < items.length ? highlight : -1;
  }
  if (typeof highlight === 'string') {
    return items.findIndex((item) => item.label === highlight);
  }
  return items.findIndex((item) => item.highlight === true);
};

interface PlacementArgs {
  item: BarDatum;
  barRect: Rect;
  zeroX: number;
  plotWidth: number;
  pad: number;
  minFont: number;
  prefLabelFont: number;
  valueFont: number;
  valueText: string;
}

const placeRowText = ({
  item,
  barRect,
  zeroX,
  plotWidth,
  pad,
  minFont,
  prefLabelFont,
  valueFont,
  valueText,
}: PlacementArgs) => {
  const neg = item.value < 0;
  const valW = measureTextWidth(valueText, valueFont, 'figures');
  const rawLabW = measureTextWidth(item.label, prefLabelFont, 'text');
  const minLabNeed = Math.min(rawLabW, 110 * (minFont / 26));
  const rowCy = barRect.y + barRect.height / 2;
  const boxFor = (x: number, w: number, fs: number): Rect => ({
    x,
    y: rowCy - fs * 0.56,
    width: w,
    height: fs * 1.12,
  });

  // Case 1: both label and value fit comfortably inside the bar.
  if (barRect.width >= rawLabW + valW + pad * 3) {
    const labelX = neg ? barRect.x + barRect.width - pad - rawLabW : barRect.x + pad;
    const valueX = neg ? barRect.x + pad : barRect.x + barRect.width - pad - valW;
    return {
      labelText: item.label,
      labelFontSize: prefLabelFont,
      labelBox: boxFor(labelX, rawLabW, prefLabelFont),
      labelAnchor: (neg ? 'end' : 'start') as 'start' | 'end',
      labelInside: true,
      valueBox: boxFor(valueX, valW, valueFont),
      valueAnchor: (neg ? 'start' : 'end') as 'start' | 'end',
      valueInside: true,
    };
  }

  // Case 2: label fits inside the bar, value sits right outside the bar tip.
  const outsideSpace = neg ? barRect.x - pad : plotWidth - (barRect.x + barRect.width) - pad;
  if (outsideSpace >= valW + pad && barRect.width >= minLabNeed + pad * 2) {
    const fitted = fitText(item.label, {
      maxWidth: Math.max(12, barRect.width - pad * 2),
      preferredSize: prefLabelFont,
      minSize: minFont,
      maxLines: 1,
      profile: 'text',
    });
    const labelX = neg ? barRect.x + barRect.width - pad - fitted.width : barRect.x + pad;
    const valueX = neg ? barRect.x - pad - valW : barRect.x + barRect.width + pad;
    return {
      labelText: fitted.lines[0] ?? '',
      labelFontSize: fitted.fontSize,
      labelBox: boxFor(labelX, fitted.width, fitted.fontSize),
      labelAnchor: (neg ? 'end' : 'start') as 'start' | 'end',
      labelInside: true,
      valueBox: boxFor(valueX, valW, valueFont),
      valueAnchor: (neg ? 'end' : 'start') as 'start' | 'end',
      valueInside: false,
    };
  }

  // Case 3: long bar reaching the plot edge — fit both inside without touching.
  if (barRect.width >= valW + pad * 3 + 48 * (minFont / 26)) {
    const maxLabW = Math.max(12, barRect.width - valW - pad * 3);
    const fitted = fitText(item.label, {
      maxWidth: maxLabW,
      preferredSize: prefLabelFont,
      minSize: minFont,
      maxLines: 1,
      profile: 'text',
    });
    const labelX = neg ? barRect.x + barRect.width - pad - fitted.width : barRect.x + pad;
    const valueX = neg ? barRect.x + pad : barRect.x + barRect.width - pad - valW;
    return {
      labelText: fitted.lines[0] ?? '',
      labelFontSize: fitted.fontSize,
      labelBox: boxFor(labelX, fitted.width, fitted.fontSize),
      labelAnchor: (neg ? 'end' : 'start') as 'start' | 'end',
      labelInside: true,
      valueBox: boxFor(valueX, valW, valueFont),
      valueAnchor: (neg ? 'start' : 'end') as 'start' | 'end',
      valueInside: true,
    };
  }

  // Case 4: short or zero bar — place label and value outside on the roomier side.
  const leftAvail = Math.max(0, barRect.x - pad);
  const rightStart = neg ? zeroX + pad : barRect.x + barRect.width + pad;
  const rightAvail = Math.max(0, plotWidth - rightStart);
  const placeLeft = neg && leftAvail >= rightAvail;
  const avail = placeLeft ? leftAvail : rightAvail;
  const fitted = fitText(item.label, {
    maxWidth: Math.max(12, avail - valW - pad),
    preferredSize: prefLabelFont,
    minSize: minFont,
    maxLines: 1,
    profile: 'text',
  });
  const labelX = placeLeft ? barRect.x - pad - valW - pad - fitted.width : rightStart;
  const valueX = placeLeft ? barRect.x - pad - valW : rightStart + fitted.width + pad;
  return {
    labelText: fitted.lines[0] ?? '',
    labelFontSize: fitted.fontSize,
    labelBox: boxFor(Math.max(0, labelX), fitted.width, fitted.fontSize),
    labelAnchor: 'start' as 'start' | 'end',
    labelInside: false,
    valueBox: boxFor(Math.max(0, valueX), valW, valueFont),
    valueAnchor: 'start' as 'start' | 'end',
    valueInside: false,
  };
};

export const layoutBarChart = (input: LayoutBarChartInput): BarChartLayout => {
  const scale = input.scale ?? 1;
  const width = Math.max(120, input.width);
  const height = Math.max(80, input.height);
  const showAxis = input.showAxis ?? true;
  const tickFontSize = Math.round(26 * scale);
  const axisTop = showAxis ? Math.round(44 * scale) : 0;
  const plotRect: Rect = {
    x: 0,
    y: axisTop + Math.round(14 * scale),
    width,
    height: Math.max(40, height - axisTop - Math.round(14 * scale)),
  };

  const items = [...input.data];
  if (input.sort === 'desc') items.sort((a, b) => b.value - a.value);
  else if (input.sort === 'asc') items.sort((a, b) => a.value - b.value);

  const values = items.map((d) => (Number.isFinite(d.value) ? d.value : 0));
  const domain = computeDomain(values, { includeZero: true, tickCount: 5 });
  const xScale = linearScale([domain.min, domain.max], [plotRect.x, plotRect.x + plotRect.width]);
  const zeroX = xScale(0);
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
    return { width, height, plotRect, axisY: axisTop, zeroX, ticks, tickFontSize, rows: [] };
  }

  const count = items.length;
  const pitch = plotRect.height / count;
  const gap = Math.max(8 * scale, Math.min(20 * scale, Math.round(pitch * 0.22)));
  const barH = Math.max(24 * scale, Math.min(118 * scale, pitch - gap));
  const totalRowsH = count * barH + (count - 1) * gap;
  const startY = plotRect.y + Math.max(0, (plotRect.height - totalRowsH) / 2);
  const minFont = Math.round(26 * scale);
  const prefLabelFont = Math.max(
    minFont,
    Math.min(Math.round(36 * scale), Math.round(barH * 0.46)),
  );
  const valueFont = Math.max(minFont, Math.min(Math.round(38 * scale), Math.round(barH * 0.48)));
  const pad = Math.round(16 * scale);
  const hlIndex = resolveHighlightIndex(items, input.highlight);

  const rows: BarLayoutRow[] = items.map((item, index) => {
    const val = Number.isFinite(item.value) ? item.value : 0;
    const endX = xScale(val);
    const barRect: Rect = {
      x: Math.min(zeroX, endX),
      y: startY + index * (barH + gap),
      width: Math.abs(endX - zeroX),
      height: barH,
    };
    const valueText = input.formatValue
      ? input.formatValue(val)
      : formatNumber(val, {
          decimals: input.decimals,
          prefix: input.prefix,
          suffix: input.suffix,
          compact: input.compact,
        });
    const text = placeRowText({
      item: { ...item, value: val },
      barRect,
      zeroX,
      plotWidth: plotRect.width,
      pad,
      minFont,
      prefLabelFont,
      valueFont,
      valueText,
    });
    return {
      index,
      label: item.label,
      value: val,
      highlighted: index === hlIndex,
      negative: val < 0,
      color: item.color,
      barRect,
      valueText,
      valueFontSize: valueFont,
      ...text,
    };
  });

  return { width, height, plotRect, axisY: axisTop, zeroX, ticks, tickFontSize, rows };
};

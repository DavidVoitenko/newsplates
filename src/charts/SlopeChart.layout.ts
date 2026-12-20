import { formatNumber } from '../core/format';
import { computeDomain, linearScale } from '../core/scale';
import { fitText, measureTextWidth, resolveVerticalLabels, truncateText } from '../core/text';
import type { Point, Rect, Tick } from '../core/types';

export interface SlopeDatum {
  id?: string;
  label: string;
  start: number;
  end: number;
  highlight?: boolean;
  color?: string;
}

export interface SlopeLabelLayout {
  text: string;
  valueText: string;
  fontSize: number;
  box: Rect;
  leaderPath: string | null;
}

export interface SlopeRowLayout {
  id: string;
  index: number;
  label: string;
  start: number;
  end: number;
  delta: number;
  highlighted: boolean;
  color?: string;
  startPoint: Point;
  endPoint: Point;
  leftLabel: SlopeLabelLayout;
  rightLabel: SlopeLabelLayout;
}

export interface SlopeChartLayout {
  width: number;
  height: number;
  compactLeft: boolean;
  leftX: number;
  rightX: number;
  plotTop: number;
  plotBottom: number;
  headerFontSize: number;
  leftHeaderText: string;
  rightHeaderText: string;
  leftHeaderBox: Rect;
  rightHeaderBox: Rect;
  ticks: Tick[];
  rows: SlopeRowLayout[];
}

export interface LayoutSlopeChartInput {
  data: readonly SlopeDatum[];
  leftLabel: string;
  rightLabel: string;
  width: number;
  height: number;
  scale?: number;
  highlight?: string | number;
  prefix?: string;
  suffix?: string;
  decimals?: number;
  compact?: boolean;
  includeZero?: boolean;
  showDelta?: boolean;
  formatValue?: (value: number) => string;
}

const resolveHighlight = (data: readonly SlopeDatum[], highlight?: string | number): number => {
  if (typeof highlight === 'number')
    return highlight >= 0 && highlight < data.length ? highlight : -1;
  if (typeof highlight === 'string') {
    return data.findIndex((d) => d.label === highlight || d.id === highlight);
  }
  return data.findIndex((d) => d.highlight === true);
};

const formatVal = (value: number, input: LayoutSlopeChartInput, signed = false): string =>
  input.formatValue && !signed
    ? input.formatValue(value)
    : formatNumber(value, {
        decimals: input.decimals,
        prefix: input.prefix,
        suffix: input.suffix,
        compact: input.compact,
        signed,
      });

export const layoutSlopeChart = (input: LayoutSlopeChartInput): SlopeChartLayout => {
  const scale = input.scale ?? 1;
  const width = Math.max(240, input.width);
  const height = Math.max(160, input.height);
  const minFont = Math.round(26 * scale);
  const labelFont = Math.round(28 * scale);
  const headerFontSize = Math.round(30 * scale);
  const headerH = Math.round(48 * scale);
  const plotTop = headerH + Math.round(26 * scale);
  const plotBottom = Math.max(plotTop + 40, height - Math.round(18 * scale));
  const dotGap = Math.round(22 * scale);

  const compactLeft = width < 1120 * scale;
  const fmtStart = input.data.map((d) => formatVal(Number.isFinite(d.start) ? d.start : 0, input));
  const widestStartVal = fmtStart.reduce(
    (max, t) => Math.max(max, measureTextWidth(t, labelFont, 'figures')),
    Math.round(84 * scale),
  );
  const leftRailW = compactLeft
    ? Math.min(Math.round(width * 0.2), Math.ceil(widestStartVal + 18 * scale))
    : Math.round(width * 0.28);
  const rightRailW = compactLeft ? Math.round(width * 0.4) : Math.round(width * 0.28);
  const leftX = leftRailW + dotGap;
  const rightX = Math.max(leftX + Math.round(width * 0.24), width - rightRailW - dotGap);

  const maxHdrW = Math.max(60, (rightX - leftX) * 0.45 + Math.min(leftRailW, rightRailW) * 0.5);
  const leftHeaderText = truncateText(input.leftLabel, maxHdrW, headerFontSize, 'display');
  const rightHeaderText = truncateText(input.rightLabel, maxHdrW, headerFontSize, 'display');
  const lhW = measureTextWidth(leftHeaderText, headerFontSize, 'display');
  const rhW = measureTextWidth(rightHeaderText, headerFontSize, 'display');
  const leftHeaderBox: Rect = {
    x: Math.max(0, Math.min(leftX - lhW / 2, (leftX + rightX) / 2 - lhW - 8 * scale)),
    y: 0,
    width: lhW,
    height: headerH,
  };
  const rightHeaderBox: Rect = {
    x: Math.min(
      width - rhW,
      Math.max(rightX - rhW / 2, leftHeaderBox.x + leftHeaderBox.width + 12 * scale),
    ),
    y: 0,
    width: rhW,
    height: headerH,
  };

  const allValues = input.data.flatMap((d) => [
    Number.isFinite(d.start) ? d.start : 0,
    Number.isFinite(d.end) ? d.end : 0,
  ]);
  const domain = computeDomain(allValues, {
    includeZero: input.includeZero ?? false,
    padding: 0.08,
    tickCount: 5,
  });
  const yScale = linearScale([domain.min, domain.max], [plotBottom, plotTop]);
  const ticks: Tick[] = domain.ticks.map((v) => ({
    value: v,
    position: yScale(v),
    label: formatVal(v, input),
  }));

  if (input.data.length === 0) {
    return {
      width,
      height,
      compactLeft,
      leftX,
      rightX,
      plotTop,
      plotBottom,
      headerFontSize,
      leftHeaderText,
      rightHeaderText,
      leftHeaderBox,
      rightHeaderBox,
      ticks,
      rows: [],
    };
  }

  const hlIndex = resolveHighlight(input.data, input.highlight);
  const slotH = Math.round(labelFont * 1.32);
  const slotGap = Math.round(8 * scale);

  const prepared = input.data.map((d, index) => {
    const start = Number.isFinite(d.start) ? d.start : 0;
    const end = Number.isFinite(d.end) ? d.end : 0;
    const id = d.id ?? `slope-${index}`;
    const startVal = formatVal(start, input);
    const endVal = formatVal(end, input);
    const deltaStr = input.showDelta ? ` (${formatVal(end - start, input, true)})` : '';
    const rightVal = `${endVal}${deltaStr}`;

    const leftMaxW = Math.max(36, leftX - dotGap);
    const leftRaw = compactLeft ? startVal : `${d.label}  ${startVal}`;
    const leftFit = fitText(leftRaw, {
      maxWidth: leftMaxW,
      preferredSize: labelFont,
      minSize: minFont,
      maxLines: 1,
      profile: compactLeft ? 'figures' : 'text',
    });

    const rightMaxW = Math.max(36, width - (rightX + dotGap));
    const rightRaw = `${rightVal}  ${d.label}`;
    const rightFit = fitText(rightRaw, {
      maxWidth: rightMaxW,
      preferredSize: labelFont,
      minSize: minFont,
      maxLines: 1,
      profile: 'text',
    });

    return {
      id,
      index,
      label: d.label,
      start,
      end,
      delta: end - start,
      highlighted: index === hlIndex,
      color: d.color,
      startPoint: { x: leftX, y: yScale(start) },
      endPoint: { x: rightX, y: yScale(end) },
      startVal,
      rightVal,
      leftFit,
      rightFit,
    };
  });

  const leftSlots = resolveVerticalLabels(
    prepared.map((p) => ({ id: p.id, target: p.startPoint.y, size: slotH })),
    plotTop,
    plotBottom,
    slotGap,
  );
  const rightSlots = resolveVerticalLabels(
    prepared.map((p) => ({ id: p.id, target: p.endPoint.y, size: slotH })),
    plotTop,
    plotBottom,
    slotGap,
  );
  const leftById = new Map(leftSlots.map((slot) => [slot.id, slot]));
  const rightById = new Map(rightSlots.map((slot) => [slot.id, slot]));

  const rows: SlopeRowLayout[] = prepared.map((p) => {
    const ls = leftById.get(p.id);
    const rs = rightById.get(p.id);
    const ly = ls ? ls.start : p.startPoint.y - slotH / 2;
    const lh = ls ? ls.size : slotH;
    const lcy = ly + lh / 2;
    const lBoxW = Math.min(leftX - dotGap, p.leftFit.width);
    const lBox: Rect = { x: Math.max(0, leftX - dotGap - lBoxW), y: ly, width: lBoxW, height: lh };
    const lLeader =
      Math.abs(lcy - p.startPoint.y) > 4 * scale
        ? `M ${p.startPoint.x.toFixed(1)} ${p.startPoint.y.toFixed(1)} L ${(leftX - dotGap * 0.45).toFixed(1)} ${lcy.toFixed(1)} L ${(leftX - dotGap + 4 * scale).toFixed(1)} ${lcy.toFixed(1)}`
        : null;

    const ry = rs ? rs.start : p.endPoint.y - slotH / 2;
    const rh = rs ? rs.size : slotH;
    const rcy = ry + rh / 2;
    const rBoxW = Math.min(width - (rightX + dotGap), p.rightFit.width);
    const rBox: Rect = { x: rightX + dotGap, y: ry, width: rBoxW, height: rh };
    const rLeader =
      Math.abs(rcy - p.endPoint.y) > 4 * scale
        ? `M ${p.endPoint.x.toFixed(1)} ${p.endPoint.y.toFixed(1)} L ${(rightX + dotGap * 0.45).toFixed(1)} ${rcy.toFixed(1)} L ${(rightX + dotGap - 4 * scale).toFixed(1)} ${rcy.toFixed(1)}`
        : null;

    return {
      id: p.id,
      index: p.index,
      label: p.label,
      start: p.start,
      end: p.end,
      delta: p.delta,
      highlighted: p.highlighted,
      color: p.color,
      startPoint: p.startPoint,
      endPoint: p.endPoint,
      leftLabel: {
        text: p.leftFit.lines[0] ?? '',
        valueText: p.startVal,
        fontSize: p.leftFit.fontSize,
        box: lBox,
        leaderPath: lLeader,
      },
      rightLabel: {
        text: p.rightFit.lines[0] ?? '',
        valueText: p.rightVal,
        fontSize: p.rightFit.fontSize,
        box: rBox,
        leaderPath: rLeader,
      },
    };
  });

  return {
    width,
    height,
    compactLeft,
    leftX,
    rightX,
    plotTop,
    plotBottom,
    headerFontSize,
    leftHeaderText,
    rightHeaderText,
    leftHeaderBox,
    rightHeaderBox,
    ticks,
    rows,
  };
};

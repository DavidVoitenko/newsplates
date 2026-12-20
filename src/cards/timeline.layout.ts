import { formatTick } from '../core/format';
import { computeDomain, linearScale } from '../core/scale';
import { fitText, resolveVerticalLabels } from '../core/text';
import type { Point, Rect } from '../core/types';

export interface TimelineEvent {
  date: string;
  label: string;
  note?: string;
  /** Optional numeric coordinate (e.g. year) for proportional spacing along the axis. */
  position?: number;
  highlight?: boolean;
}

export interface TimelineAxisTick {
  value: number;
  label: string;
  position: number;
}

export interface TimelineEventLayout {
  index: number;
  side: 'top' | 'bottom' | 'right';
  highlighted: boolean;
  dot: Point;
  stemPath: string;
  dateText: string;
  dateFontSize: number;
  dateBox: Rect;
  cardBox: Rect;
  labelLines: string[];
  labelFontSize: number;
  noteLines: string[];
  noteFontSize: number;
}

export interface TimelineLayout {
  width: number;
  height: number;
  orientation: 'horizontal' | 'vertical';
  proportional: boolean;
  axisStart: Point;
  axisEnd: Point;
  axisTicks: TimelineAxisTick[];
  tickFontSize: number;
  events: TimelineEventLayout[];
}

export interface LayoutTimelineInput {
  events: readonly TimelineEvent[];
  width: number;
  height: number;
  scale?: number;
  highlight?: number;
}

const formatAxisValue = (value: number, step: number): string =>
  Number.isInteger(value) && value >= 1000 && value <= 2999
    ? String(value)
    : formatTick(value, step);

const resolveProportional = (events: readonly TimelineEvent[]) => {
  const positions = events.map((e) => e.position);
  const allFinite =
    events.length >= 2 &&
    positions.every((p): p is number => typeof p === 'number' && Number.isFinite(p));
  if (!allFinite) return { proportional: false, min: 0, max: 1, positions: [] as number[] };
  const nums = positions as number[];
  const min = Math.min(...nums);
  const max = Math.max(...nums);
  return { proportional: max > min, min, max, positions: nums };
};

const layoutHorizontal = (
  events: readonly TimelineEvent[],
  width: number,
  height: number,
  scale: number,
  hlIndex: number,
  prop: ReturnType<typeof resolveProportional>,
): TimelineLayout => {
  const tickFontSize = Math.round(26 * scale);
  const axisY = Math.round(height * 0.5);
  const marginX = Math.round(80 * scale);
  const trackStart = marginX;
  const trackEnd = Math.max(trackStart + 40, width - marginX);
  const posScale = linearScale([prop.min, prop.max], [trackStart, trackEnd]);

  const dotXs = events.map((_, i) =>
    prop.proportional
      ? posScale(prop.positions[i])
      : events.length === 1
        ? width / 2
        : trackStart + (i / (events.length - 1)) * (trackEnd - trackStart),
  );

  const axisTicks: TimelineAxisTick[] = prop.proportional
    ? computeDomain(prop.positions, { tickCount: 5 })
        .ticks.filter((v) => v >= prop.min - 1e-6 && v <= prop.max + 1e-6)
        .map((v, _, arr) => ({
          value: v,
          label: formatAxisValue(v, arr.length > 1 ? Math.abs(arr[1] - arr[0]) : 1),
          position: posScale(v),
        }))
    : [];

  const stemGap = Math.round(44 * scale);
  const cardH = Math.max(Math.round(120 * scale), axisY - stemGap - Math.round(12 * scale));
  const gapX = Math.round(18 * scale);
  const padX = Math.round(14 * scale);

  const placeSide = (side: 'top' | 'bottom', indices: number[]): Map<number, Rect> => {
    const map = new Map<number, Rect>();
    if (indices.length === 0) return map;
    const rawW = Math.floor((width - gapX * Math.max(0, indices.length - 1)) / indices.length);
    const cardW = Math.min(Math.round(460 * scale), Math.max(Math.round(150 * scale), rawW));
    const slots = resolveVerticalLabels(
      indices.map((idx) => ({ id: String(idx), target: dotXs[idx], size: cardW })),
      0,
      width,
      gapX,
    );
    const cardY = side === 'top' ? axisY - stemGap - cardH : axisY + stemGap;
    for (const slot of slots) {
      map.set(Number(slot.id), { x: slot.start, y: cardY, width: slot.size, height: cardH });
    }
    return map;
  };

  const topRects = placeSide(
    'top',
    events.map((_, i) => i).filter((i) => i % 2 === 0),
  );
  const bottomRects = placeSide(
    'bottom',
    events.map((_, i) => i).filter((i) => i % 2 === 1),
  );

  const eventLayouts: TimelineEventLayout[] = events.map((ev, i) => {
    const side: 'top' | 'bottom' = i % 2 === 0 ? 'top' : 'bottom';
    const cardBox = (side === 'top' ? topRects.get(i) : bottomRects.get(i))!;
    const dot: Point = { x: dotXs[i], y: axisY };
    const cardCx = cardBox.x + cardBox.width / 2;
    const cardEdgeY = side === 'top' ? cardBox.y + cardBox.height : cardBox.y;
    const midY = side === 'top' ? axisY - stemGap * 0.48 : axisY + stemGap * 0.48;
    const stemPath =
      Math.abs(dot.x - cardCx) < 2
        ? `M ${dot.x.toFixed(1)} ${dot.y.toFixed(1)} L ${dot.x.toFixed(1)} ${cardEdgeY.toFixed(1)}`
        : `M ${dot.x.toFixed(1)} ${dot.y.toFixed(1)} L ${dot.x.toFixed(1)} ${midY.toFixed(1)} L ${cardCx.toFixed(1)} ${midY.toFixed(1)} L ${cardCx.toFixed(1)} ${cardEdgeY.toFixed(1)}`;

    const innerW = Math.max(80, cardBox.width - padX * 2);
    const dateFit = fitText(ev.date, {
      maxWidth: innerW,
      preferredSize: Math.round(28 * scale),
      minSize: Math.round(26 * scale),
      maxLines: 1,
      profile: 'figures',
    });
    const labelFit = fitText(ev.label, {
      maxWidth: innerW,
      preferredSize: Math.round(32 * scale),
      minSize: Math.round(26 * scale),
      maxLines: 2,
      profile: 'display',
    });
    const noteFit = ev.note
      ? fitText(ev.note, {
          maxWidth: innerW,
          preferredSize: Math.round(26 * scale),
          minSize: Math.round(26 * scale),
          maxLines: cardH >= 220 * scale ? 3 : 2,
          profile: 'text',
        })
      : null;

    const dateH = Math.round(dateFit.fontSize * 1.35);
    const dateBox: Rect = {
      x: cardBox.x + padX,
      y: cardBox.y + Math.round(12 * scale),
      width: Math.min(innerW, Math.ceil(dateFit.width + 20 * scale)),
      height: dateH,
    };
    return {
      index: i,
      side,
      highlighted: i === hlIndex,
      dot,
      stemPath,
      dateText: dateFit.lines[0] ?? '',
      dateFontSize: dateFit.fontSize,
      dateBox,
      cardBox,
      labelLines: labelFit.lines,
      labelFontSize: labelFit.fontSize,
      noteLines: noteFit?.lines ?? [],
      noteFontSize: noteFit?.fontSize ?? Math.round(26 * scale),
    };
  });

  return {
    width,
    height,
    orientation: 'horizontal',
    proportional: prop.proportional,
    axisStart: { x: trackStart, y: axisY },
    axisEnd: { x: trackEnd, y: axisY },
    axisTicks,
    tickFontSize,
    events: eventLayouts,
  };
};

const layoutVertical = (
  events: readonly TimelineEvent[],
  width: number,
  height: number,
  scale: number,
  hlIndex: number,
  prop: ReturnType<typeof resolveProportional>,
): TimelineLayout => {
  const tickFontSize = Math.round(26 * scale);
  const dateColW = Math.round(142 * scale);
  const axisX = dateColW + Math.round(34 * scale);
  const cardX = axisX + Math.round(34 * scale);
  const cardW = Math.max(160, width - cardX);
  const marginY = Math.round(36 * scale);
  const trackStart = marginY;
  const trackEnd = Math.max(trackStart + 40, height - marginY);
  const posScale = linearScale([prop.min, prop.max], [trackStart, trackEnd]);

  const dotYs = events.map((_, i) =>
    prop.proportional
      ? posScale(prop.positions[i])
      : events.length === 1
        ? height / 2
        : trackStart + (i / (events.length - 1)) * (trackEnd - trackStart),
  );

  const gapY = Math.round(12 * scale);
  const rawCardH = Math.floor(
    (height - gapY * Math.max(0, events.length - 1)) / Math.max(1, events.length),
  );
  const cardH = Math.min(Math.round(190 * scale), Math.max(Math.round(74 * scale), rawCardH));
  const slots = resolveVerticalLabels(
    events.map((_, i) => ({ id: String(i), target: dotYs[i], size: cardH })),
    0,
    height,
    gapY,
  );
  const slotByIdx = new Map(slots.map((s) => [Number(s.id), s]));
  const padX = Math.round(16 * scale);

  const eventLayouts: TimelineEventLayout[] = events.map((ev, i) => {
    const slot = slotByIdx.get(i)!;
    const cardBox: Rect = { x: cardX, y: slot.start, width: cardW, height: slot.size };
    const dot: Point = { x: axisX, y: dotYs[i] };
    const cardCy = cardBox.y + cardBox.height / 2;
    const midX = axisX + Math.round(16 * scale);
    const stemPath =
      Math.abs(dot.y - cardCy) < 2
        ? `M ${dot.x.toFixed(1)} ${dot.y.toFixed(1)} L ${cardX.toFixed(1)} ${dot.y.toFixed(1)}`
        : `M ${dot.x.toFixed(1)} ${dot.y.toFixed(1)} L ${midX.toFixed(1)} ${dot.y.toFixed(1)} L ${midX.toFixed(1)} ${cardCy.toFixed(1)} L ${cardX.toFixed(1)} ${cardCy.toFixed(1)}`;

    const dateFit = fitText(ev.date, {
      maxWidth: dateColW - Math.round(8 * scale),
      preferredSize: Math.round(28 * scale),
      minSize: Math.round(26 * scale),
      maxLines: 1,
      profile: 'figures',
    });
    const innerW = Math.max(100, cardW - padX * 2);
    const labelFit = fitText(ev.label, {
      maxWidth: innerW,
      preferredSize: Math.round((cardBox.height >= 120 * scale ? 34 : 30) * scale),
      minSize: Math.round(26 * scale),
      maxLines: ev.note && cardBox.height < 115 * scale ? 1 : 2,
      profile: 'display',
    });
    const noteFit = ev.note
      ? fitText(ev.note, {
          maxWidth: innerW,
          preferredSize: Math.round(26 * scale),
          minSize: Math.round(26 * scale),
          maxLines: cardBox.height >= 145 * scale ? 2 : 1,
          profile: 'text',
        })
      : null;

    const dateH = Math.round(dateFit.fontSize * 1.35);
    const dateBox: Rect = {
      x: 0,
      y: Math.max(cardBox.y, cardCy - dateH / 2),
      width: dateColW,
      height: Math.min(cardBox.height, dateH),
    };
    return {
      index: i,
      side: 'right',
      highlighted: i === hlIndex,
      dot,
      stemPath,
      dateText: dateFit.lines[0] ?? '',
      dateFontSize: dateFit.fontSize,
      dateBox,
      cardBox,
      labelLines: labelFit.lines,
      labelFontSize: labelFit.fontSize,
      noteLines: noteFit?.lines ?? [],
      noteFontSize: noteFit?.fontSize ?? Math.round(26 * scale),
    };
  });

  return {
    width,
    height,
    orientation: 'vertical',
    proportional: prop.proportional,
    axisStart: { x: axisX, y: trackStart },
    axisEnd: { x: axisX, y: trackEnd },
    axisTicks: [],
    tickFontSize,
    events: eventLayouts,
  };
};

export const layoutTimeline = (input: LayoutTimelineInput): TimelineLayout => {
  const scale = input.scale ?? 1;
  const width = Math.max(240, input.width);
  const height = Math.max(180, input.height);
  const orientation = width >= 1200 * scale && width > height ? 'horizontal' : 'vertical';
  if (input.events.length === 0) {
    const mid = orientation === 'horizontal' ? height / 2 : width / 2;
    return {
      width,
      height,
      orientation,
      proportional: false,
      axisStart: orientation === 'horizontal' ? { x: 40, y: mid } : { x: mid, y: 40 },
      axisEnd:
        orientation === 'horizontal' ? { x: width - 40, y: mid } : { x: mid, y: height - 40 },
      axisTicks: [],
      tickFontSize: Math.round(26 * scale),
      events: [],
    };
  }
  const hlIndex =
    typeof input.highlight === 'number'
      ? input.highlight
      : input.events.findIndex((e) => e.highlight === true);
  const prop = resolveProportional(input.events);
  return orientation === 'horizontal'
    ? layoutHorizontal(input.events, width, height, scale, hlIndex, prop)
    : layoutVertical(input.events, width, height, scale, hlIndex, prop);
};

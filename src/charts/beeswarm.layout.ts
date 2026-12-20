import { formatNumber, formatTick } from '../core/format';
import { computeDomain, linearScale } from '../core/scale';
import { fitText, measureTextWidth, resolveVerticalLabels, truncateText } from '../core/text';
import type { Point, Rect } from '../core/types';

export interface BeeswarmDatum {
  id?: string;
  label: string;
  value: number;
  group?: string;
  highlight?: boolean;
  color?: string;
}

export interface BeeswarmPointLayout {
  id: string;
  index: number;
  groupIndex: number;
  label: string;
  value: number;
  group: string;
  highlighted: boolean;
  color?: string;
  x: number;
  y: number;
  r: number;
}

export interface BeeswarmLaneLayout {
  index: number;
  label: string;
  labelText: string;
  labelFontSize: number;
  labelBox: Rect | null;
  centerY: number;
  bandTop: number;
  bandBottom: number;
  median: number;
  medianX: number;
  medianText: string;
  medianBox: Rect | null;
  count: number;
}

export interface BeeswarmCallout {
  pointId: string;
  point: Point;
  label: string;
  valueText: string;
  highlighted: boolean;
  box: Rect;
  leaderPath: string;
}

export interface BeeswarmXTick {
  value: number;
  x: number;
  label: string;
  box: Rect;
}

export interface BeeswarmLayout {
  width: number;
  height: number;
  portrait: boolean;
  plotRect: Rect;
  axisY: number;
  zeroX: number | null;
  xTicks: BeeswarmXTick[];
  tickFontSize: number;
  dotRadius: number;
  dotPadding: number;
  lanes: BeeswarmLaneLayout[];
  points: BeeswarmPointLayout[];
  callouts: BeeswarmCallout[];
}

export interface LayoutBeeswarmInput {
  data: readonly BeeswarmDatum[];
  groups?: readonly string[];
  width: number;
  height: number;
  scale?: number;
  highlight?: string | readonly string[];
  includeZero?: boolean;
  showMedian?: boolean;
  dotRadius?: number;
  prefix?: string;
  suffix?: string;
  decimals?: number;
  compact?: boolean;
}

interface PackCandidate {
  id: string;
  index: number;
  groupIndex: number;
  label: string;
  value: number;
  group: string;
  highlighted: boolean;
  color?: string;
  x: number;
}

const tryPackLane = (
  items: readonly PackCandidate[],
  centerY: number,
  r: number,
  pad: number,
): { placed: BeeswarmPointLayout[]; maxExtent: number } => {
  const ordered = [...items].sort((a, b) => a.x - b.x || a.value - b.value || a.index - b.index);
  const d = 2 * r + pad;
  const dEps = d + 0.06;
  const dSq = d * d - 1e-6;
  const placed: BeeswarmPointLayout[] = [];
  let maxExtent = 0;

  for (let i = 0; i < ordered.length; i += 1) {
    const cur = ordered[i];
    const neighbors: BeeswarmPointLayout[] = [];
    for (let j = placed.length - 1; j >= 0; j -= 1) {
      if (cur.x - placed[j].x >= dEps) break;
      neighbors.push(placed[j]);
    }
    const candidates: number[] = [centerY];
    for (const nb of neighbors) {
      const dx = cur.x - nb.x;
      const dy = Math.sqrt(Math.max(0, dEps * dEps - dx * dx));
      candidates.push(nb.y - dy, nb.y + dy);
    }
    let bestY = centerY;
    let bestScore = Number.POSITIVE_INFINITY;
    const preferUpper = i % 2 === 0;
    for (const candY of candidates) {
      let ok = true;
      for (const nb of neighbors) {
        const dx = cur.x - nb.x;
        const dy = candY - nb.y;
        if (dx * dx + dy * dy < dSq) {
          ok = false;
          break;
        }
      }
      if (!ok) continue;
      const dist = Math.abs(candY - centerY);
      const tieBreak = preferUpper ? (candY <= centerY ? 0 : 1e-4) : candY >= centerY ? 0 : 1e-4;
      const score = dist + tieBreak;
      if (score < bestScore) {
        bestScore = score;
        bestY = candY;
      }
    }
    maxExtent = Math.max(maxExtent, Math.abs(bestY - centerY) + r);
    placed.push({ ...cur, y: bestY, r });
  }
  return { placed, maxExtent };
};

const selectBeeswarmTicks = (
  values: readonly number[],
  step: number,
  xAt: (v: number) => number,
  plotRect: Rect,
  fontSize: number,
  scale: number,
  opts: { prefix?: string; suffix?: string; compact?: boolean },
): BeeswarmXTick[] => {
  if (values.length === 0) return [];
  const gap = Math.round(18 * scale);
  const y = plotRect.y + plotRect.height + Math.round(14 * scale);
  const h = Math.round(fontSize * 1.2);
  const makeTick = (value: number): BeeswarmXTick => {
    const label = formatTick(value, step, opts);
    const w = measureTextWidth(label, fontSize, 'figures');
    const x = xAt(value);
    const left = Math.min(plotRect.x + plotRect.width - w, Math.max(plotRect.x, x - w / 2));
    return { value, x, label, box: { x: left, y, width: w, height: h } };
  };
  const first = makeTick(values[0]);
  if (values.length === 1) return [first];
  const last = makeTick(values[values.length - 1]);
  if (first.box.x + first.box.width + gap > last.box.x) return [first];
  const picked: BeeswarmXTick[] = [first];
  for (let i = 1; i < values.length - 1; i += 1) {
    const cand = makeTick(values[i]);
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

const medianOf = (values: readonly number[]): number => {
  if (values.length === 0) return 0;
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 === 1 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
};

export const layoutBeeswarm = (input: LayoutBeeswarmInput): BeeswarmLayout => {
  const scale = input.scale ?? 1;
  const width = Math.max(180, input.width);
  const height = Math.max(140, input.height);
  const portrait = height > width * 1.1;
  const minFont = Math.round(26 * scale);
  const tickFontSize = minFont;
  const labelFontPref = Math.round(28 * scale);
  const showMedian = input.showMedian ?? true;
  const fmtOpts = {
    prefix: input.prefix,
    suffix: input.suffix,
    decimals: input.decimals,
    compact: input.compact,
  };

  const highlightSet = new Set<string>(
    typeof input.highlight === 'string'
      ? [input.highlight]
      : Array.isArray(input.highlight)
        ? input.highlight
        : [],
  );

  const finiteData = input.data.map((d, index) => ({
    id: d.id ?? `pt-${index}`,
    index,
    label: d.label,
    value: Number.isFinite(d.value) ? d.value : 0,
    group: d.group ?? '',
    highlighted:
      d.highlight === true ||
      highlightSet.has(d.label) ||
      (d.id !== undefined && highlightSet.has(d.id)),
    color: d.color,
  }));

  const hasGroups = Boolean(input.groups?.length) || finiteData.some((d) => d.group.length > 0);
  const groupNames = hasGroups
    ? input.groups && input.groups.length > 0
      ? [...input.groups]
      : Array.from(new Set(finiteData.map((d) => d.group || 'Other')))
    : [''];

  const hasCallouts = finiteData.some((d) => d.highlighted);
  const topBand = hasCallouts ? Math.round(62 * scale) : Math.round(14 * scale);
  const bottomBand = Math.round(56 * scale);

  let labelColW = 0;
  let rightColW = 0;
  if (hasGroups && !portrait) {
    const widestLab = groupNames.reduce(
      (max, g) => Math.max(max, measureTextWidth(g, labelFontPref, 'text')),
      0,
    );
    labelColW = Math.min(
      Math.round(width * 0.25),
      Math.max(Math.round(130 * scale), Math.ceil(widestLab + 14 * scale)),
    );
  }
  if (showMedian && !portrait) {
    const medSample =
      finiteData.length > 0 ? formatNumber(medianOf(finiteData.map((d) => d.value)), fmtOpts) : '0';
    rightColW = Math.min(
      Math.round(width * 0.14),
      Math.max(
        Math.round(88 * scale),
        Math.ceil(measureTextWidth(medSample, minFont, 'figures') + 16 * scale),
      ),
    );
  }

  const gap = Math.round(18 * scale);
  const plotX = labelColW > 0 ? labelColW + gap : Math.round(14 * scale);
  const plotW = Math.max(
    80,
    width - plotX - (rightColW > 0 ? rightColW + gap : Math.round(14 * scale)),
  );
  const plotRect: Rect = {
    x: plotX,
    y: topBand,
    width: plotW,
    height: Math.max(80, height - topBand - bottomBand),
  };
  const axisY = plotRect.y + plotRect.height;

  const domain = computeDomain(
    finiteData.map((d) => d.value),
    { includeZero: input.includeZero ?? false, padding: 0.05, tickCount: portrait ? 4 : 6 },
  );
  const dotPadding = Math.max(2, Math.round(2.5 * scale));
  const laneCount = Math.max(1, groupNames.length);
  const laneH = plotRect.height / laneCount;
  const headerReserve = hasGroups && portrait ? Math.round(38 * scale) : 0;
  const usableHalfBand = Math.max(12 * scale, (laneH - headerReserve) * 0.44);
  const preferredR =
    input.dotRadius !== undefined
      ? Math.max(4 * scale, input.dotRadius * scale)
      : Math.max(
          5.5 * scale,
          Math.min(
            13 * scale,
            Math.round(
              (finiteData.length > 80 ? 7.5 : finiteData.length > 30 ? 9.5 : 12.5) * scale,
            ),
          ),
        );
  const minR = Math.max(3.5 * scale, 4 * scale);

  // Shrink horizontal range by preferredR so edge dots stay strictly inside plotRect.
  const xMap = linearScale(
    [domain.min, domain.max],
    [plotRect.x + preferredR, plotRect.x + plotRect.width - preferredR],
  );
  const zeroX = domain.min <= 0 && domain.max >= 0 ? xMap(0) : null;
  const xTicks = selectBeeswarmTicks(
    domain.ticks,
    domain.step,
    xMap,
    plotRect,
    tickFontSize,
    scale,
    {
      prefix: input.prefix,
      suffix: input.suffix,
      compact: input.compact,
    },
  );

  // Choose one shared radius across all lanes so dot sizes stay visually comparable.
  const groupedItems = groupNames.map((name, groupIndex) =>
    finiteData
      .filter((d) => (hasGroups ? (d.group || 'Other') === name : true))
      .map((d): PackCandidate => ({ ...d, groupIndex, x: xMap(d.value) })),
  );

  let chosenR = preferredR;
  let packedByLane: BeeswarmPointLayout[][] = [];
  for (let attempt = 0; attempt < 9; attempt += 1) {
    let fitsAll = true;
    const trial: BeeswarmPointLayout[][] = [];
    for (let gi = 0; gi < groupNames.length; gi += 1) {
      const bandTop = plotRect.y + gi * laneH + headerReserve;
      const bandBottom = plotRect.y + (gi + 1) * laneH;
      const cy = (bandTop + bandBottom) / 2;
      const res = tryPackLane(groupedItems[gi], cy, chosenR, dotPadding);
      if (res.maxExtent > usableHalfBand) fitsAll = false;
      trial.push(res.placed);
    }
    packedByLane = trial;
    if (fitsAll || chosenR <= minR + 0.05) break;
    chosenR = Math.max(minR, chosenR * 0.84);
  }

  const points = packedByLane.flat();
  const lanes: BeeswarmLaneLayout[] = groupNames.map((name, gi) => {
    const bandTop = plotRect.y + gi * laneH;
    const bandBottom = plotRect.y + (gi + 1) * laneH;
    const centerY = (bandTop + headerReserve + bandBottom) / 2;
    const lanePts = packedByLane[gi] ?? [];
    const med = medianOf(lanePts.map((p) => p.value));
    const medX = xMap(med);
    const medianText = formatNumber(med, fmtOpts);
    const medW = measureTextWidth(medianText, minFont, 'figures');
    const medH = Math.round(minFont * 1.15);

    let labelBox: Rect | null = null;
    let labelText = '';
    let labelFontSize = minFont;
    if (hasGroups) {
      const maxW = portrait
        ? Math.max(60, plotRect.width - (showMedian ? medW + 16 * scale : 0))
        : Math.max(60, labelColW);
      const fit = fitText(name, {
        maxWidth: maxW,
        preferredSize: labelFontPref,
        minSize: minFont,
        maxLines: 1,
        profile: 'text',
      });
      labelText = fit.lines[0] ?? '';
      labelFontSize = fit.fontSize;
      const lh = Math.round(fit.fontSize * 1.15);
      labelBox = {
        x: portrait ? plotRect.x : 0,
        y: portrait ? bandTop + 4 * scale : centerY - lh / 2,
        width: fit.width,
        height: lh,
      };
    }

    const medianBox: Rect | null =
      showMedian && lanePts.length > 0
        ? {
            x: portrait
              ? Math.max(
                  labelBox ? labelBox.x + labelBox.width + 12 * scale : plotRect.x,
                  plotRect.x + plotRect.width - medW,
                )
              : width - medW,
            y: portrait ? bandTop + 4 * scale : centerY - medH / 2,
            width: medW,
            height: medH,
          }
        : null;

    return {
      index: gi,
      label: name,
      labelText,
      labelFontSize,
      labelBox,
      centerY,
      bandTop,
      bandBottom,
      median: med,
      medianX: medX,
      medianText,
      medianBox,
      count: lanePts.length,
    };
  });

  // Resolve direct callouts for highlighted points along the top band without overlap.
  const hlPoints = points
    .filter((p) => p.highlighted)
    .sort((a, b) => a.x - b.x || a.index - b.index)
    .slice(0, portrait ? 3 : 4);
  const rawCalls = hlPoints.map((pt) => {
    const valStr = formatNumber(pt.value, fmtOpts);
    const full = `${pt.label} ${valStr}`;
    const text = truncateText(full, Math.min(plotRect.width * 0.48, 300 * scale), minFont, 'text');
    const padX = Math.round(10 * scale);
    return {
      pt,
      label: text,
      valueText: valStr,
      boxW: Math.min(plotRect.width, measureTextWidth(text, minFont, 'text') + padX * 2),
    };
  });
  const resolvedCalls = resolveVerticalLabels(
    rawCalls.map((c) => ({ id: c.pt.id, target: c.pt.x, size: c.boxW })),
    plotRect.x,
    plotRect.x + plotRect.width,
    Math.round(12 * scale),
  );
  const callById = new Map(resolvedCalls.map((slot) => [slot.id, slot]));
  const callH = Math.round(minFont * 1.44);
  const callY = Math.max(0, plotRect.y - callH - Math.round(12 * scale));

  const callouts: BeeswarmCallout[] = rawCalls.map((c) => {
    const slot = callById.get(c.pt.id);
    const bx = slot ? slot.start : Math.max(plotRect.x, c.pt.x - c.boxW / 2);
    const bw = slot ? slot.size : c.boxW;
    const stemTopX = Math.min(bx + bw - 6, Math.max(bx + 6, c.pt.x));
    const elbowY = plotRect.y - Math.round(4 * scale);
    const leaderPath = `M ${stemTopX.toFixed(1)} ${(callY + callH).toFixed(1)} L ${c.pt.x.toFixed(1)} ${elbowY.toFixed(1)} L ${c.pt.x.toFixed(1)} ${(c.pt.y - c.pt.r).toFixed(1)}`;
    return {
      pointId: c.pt.id,
      point: { x: c.pt.x, y: c.pt.y },
      label: c.label,
      valueText: c.valueText,
      highlighted: true,
      box: { x: bx, y: callY, width: bw, height: callH },
      leaderPath,
    };
  });

  return {
    width,
    height,
    portrait,
    plotRect,
    axisY,
    zeroX,
    xTicks,
    tickFontSize,
    dotRadius: chosenR,
    dotPadding,
    lanes,
    points,
    callouts,
  };
};

import { formatNumber, formatTick } from '../core/format';
import { clamp01, staggerProgress, timelineBudget } from '../core/motion';
import { computeDomain, linearScale } from '../core/scale';
import { fitText, measureTextWidth } from '../core/text';
import type { Rect, Tick } from '../core/types';

export interface BarRaceEntry {
  id?: string;
  label: string;
  value: number;
  highlight?: boolean;
  color?: string;
}

export interface BarRaceStep {
  period: string;
  entries: readonly BarRaceEntry[];
}

export interface BarRaceTiming {
  rowsStart: number;
  rowStagger: number;
  growFrames: number;
  buildEnd: number;
  settleFrames: number;
  raceStart: number;
  transitionFrames: number;
  betweenHoldFrames: number;
  segmentFrames: number;
  latestEffectEnd: number;
  compressed: boolean;
}

export interface BarRaceTimingInput {
  durationInFrames: number;
  fps?: number;
  rowCount: number;
  stepCount: number;
  enter?: number;
  exit?: number;
  finalHoldFrames?: number;
}

export interface BarRaceRow {
  id: string;
  entityIndex: number;
  label: string;
  value: number;
  rank: number;
  rankFrom: number;
  rankTo: number;
  isLeader: boolean;
  highlighted: boolean;
  negative: boolean;
  color?: string;
  buildProgress: number;
  barRect: Rect;
  labelText: string;
  labelFontSize: number;
  labelBox: Rect;
  valueText: string;
  valueFontSize: number;
  valueBox: Rect;
  valueInside: boolean;
}

export interface BarRaceLayout {
  width: number;
  height: number;
  plotRect: Rect;
  axisY: number;
  zeroX: number;
  ticks: Tick[];
  tickFontSize: number;
  periodLabel: string;
  nextPeriodLabel: string;
  periodProgress: number;
  periodBox: Rect;
  periodFontSize: number;
  timing: BarRaceTiming;
  rows: BarRaceRow[];
}

export interface LayoutBarRaceInput {
  steps: readonly BarRaceStep[];
  frame: number;
  durationInFrames: number;
  fps?: number;
  width: number;
  height: number;
  scale?: number;
  enter?: number;
  exit?: number;
  highlight?: string;
  maxBars?: number;
  prefix?: string;
  suffix?: string;
  decimals?: number;
  compact?: boolean;
  formatValue?: (value: number) => string;
}

const easeInOutCubic = (t: number): number => {
  const u = clamp01(t);
  return u < 0.5 ? 4 * u * u * u : 1 - (-2 * u + 2) ** 3 / 2;
};

export const resolveBarRaceTiming = ({
  durationInFrames,
  fps = 30,
  rowCount,
  stepCount,
  enter = 0,
  exit,
  finalHoldFrames,
}: BarRaceTimingInput): BarRaceTiming => {
  const safeFps = Number.isFinite(fps) && fps > 0 ? fps : 30;
  const k = safeFps / 30;
  const budget = timelineBudget(durationInFrames, safeFps, enter, exit);
  const rows = Math.max(1, Math.floor(rowCount));
  const segments = Math.max(0, Math.floor(stepCount) - 1);
  const hold = Math.max(0, Math.round(finalHoldFrames ?? 10 * k));
  const rowsStart = budget.enterFrame + Math.round(8 * k);
  const deadline = Math.max(rowsStart + 2, budget.exitFrame - hold);

  const nom = { stagger: 4 * k, grow: 26 * k, settle: 10 * k, trans: 34 * k, gap: 20 * k };
  const min = { stagger: 1, grow: 10 * k, settle: 3 * k, trans: 6 * k, gap: 2 * k };
  const nomBuildEnd = rowsStart + (rows - 1) * nom.stagger + nom.grow;
  const nomRaceStart = nomBuildEnd + nom.settle;
  const nomEnd =
    segments > 0 ? nomRaceStart + (segments - 1) * (nom.trans + nom.gap) + nom.trans : nomBuildEnd;

  if (nomEnd <= deadline) {
    return {
      rowsStart,
      rowStagger: nom.stagger,
      growFrames: nom.grow,
      buildEnd: nomBuildEnd,
      settleFrames: nom.settle,
      raceStart: nomRaceStart,
      transitionFrames: nom.trans,
      betweenHoldFrames: nom.gap,
      segmentFrames: nom.trans + nom.gap,
      latestEffectEnd: nomEnd,
      compressed: false,
    };
  }

  const avail = Math.max(2, deadline - rowsStart);
  const minRace = segments > 0 ? segments * min.trans + Math.max(0, segments - 1) * min.gap : 0;
  const minBuild = (rows - 1) * min.stagger + min.grow + min.settle;
  const scaleFactor = avail / Math.max(1, minBuild + minRace);
  const ratio = Math.min(1, scaleFactor);
  const buildBudget = Math.min(
    (rows - 1) * nom.stagger + nom.grow + nom.settle,
    Math.max(minBuild * ratio, avail - minRace),
  );
  const extraBuild = Math.max(0, buildBudget - minBuild * ratio);
  const growFrames = min.grow * ratio + Math.min((nom.grow - min.grow) * ratio, extraBuild);
  const remAfterGrow = Math.max(0, extraBuild - (growFrames - min.grow * ratio));
  const rowSpan = Math.max(0, rows - 1);
  const rowStagger =
    rowSpan > 0
      ? min.stagger * ratio + Math.min((nom.stagger - min.stagger) * ratio, remAfterGrow / rowSpan)
      : 0;
  const remAfterStagger = Math.max(0, remAfterGrow - (rowStagger - min.stagger * ratio) * rowSpan);
  const settleFrames =
    min.settle * ratio + Math.min((nom.settle - min.settle) * ratio, remAfterStagger);
  const buildEnd = rowsStart + rowSpan * rowStagger + growFrames;
  const raceStart = buildEnd + settleFrames;
  const raceBudget = Math.max(0, deadline - raceStart);

  const transitionFrames =
    segments > 0
      ? Math.min(
          nom.trans,
          Math.max(1, (raceBudget - Math.max(0, segments - 1) * min.gap * ratio) / segments),
        )
      : 0;
  const betweenHoldFrames =
    segments > 1
      ? Math.min(nom.gap, Math.max(0, (raceBudget - segments * transitionFrames) / (segments - 1)))
      : 0;
  const segmentFrames = transitionFrames + betweenHoldFrames;
  const latestEffectEnd =
    segments > 0 ? raceStart + (segments - 1) * segmentFrames + transitionFrames : buildEnd;

  return {
    rowsStart,
    rowStagger,
    growFrames,
    buildEnd,
    settleFrames,
    raceStart,
    transitionFrames,
    betweenHoldFrames,
    segmentFrames,
    latestEffectEnd,
    compressed: true,
  };
};

interface EntityMeta {
  id: string;
  label: string;
  index: number;
  highlight: boolean;
  color?: string;
}

const collectEntities = (steps: readonly BarRaceStep[], highlight?: string): EntityMeta[] => {
  const map = new Map<string, EntityMeta>();
  for (const step of steps) {
    for (const entry of step.entries) {
      const id = entry.id ?? entry.label;
      const existing = map.get(id);
      if (!existing) {
        map.set(id, {
          id,
          label: entry.label,
          index: map.size,
          highlight: entry.highlight === true || highlight === id || highlight === entry.label,
          color: entry.color,
        });
      } else {
        if (entry.highlight) existing.highlight = true;
        if (!existing.color && entry.color) existing.color = entry.color;
      }
    }
  }
  return Array.from(map.values());
};

const rankMapForStep = (
  step: BarRaceStep,
  entities: readonly EntityMeta[],
): Map<string, { value: number; rank: number }> => {
  const raw = new Map<string, number>();
  for (const e of step.entries) {
    raw.set(e.id ?? e.label, Number.isFinite(e.value) ? e.value : 0);
  }
  const scored = entities.map((meta) => ({
    id: meta.id,
    index: meta.index,
    value: raw.get(meta.id) ?? 0,
  }));
  scored.sort((a, b) => b.value - a.value || a.index - b.index);
  const out = new Map<string, { value: number; rank: number }>();
  scored.forEach((item, rank) => out.set(item.id, { value: item.value, rank }));
  return out;
};

export const layoutBarRace = (input: LayoutBarRaceInput): BarRaceLayout => {
  const scale = input.scale ?? 1;
  const width = Math.max(200, input.width);
  const height = Math.max(120, input.height);
  const tickFontSize = Math.round(26 * scale);
  const axisY = Math.round(56 * scale);
  const labelRailW = Math.max(
    Math.round(160 * scale),
    Math.min(Math.round(320 * scale), Math.round(width * 0.25)),
  );
  const railGap = Math.round(18 * scale);
  const plotRect: Rect = {
    x: labelRailW + railGap,
    y: axisY + Math.round(14 * scale),
    width: Math.max(80, width - labelRailW - railGap),
    height: Math.max(60, height - axisY - Math.round(14 * scale)),
  };
  const periodFontSize = Math.round(40 * scale);
  const periodBox: Rect = {
    x: 0,
    y: Math.max(0, axisY - Math.round(48 * scale)),
    width: labelRailW,
    height: Math.round(46 * scale),
  };

  const entities = collectEntities(input.steps, input.highlight);
  const visibleCount = Math.min(
    entities.length,
    Math.max(1, Math.floor(input.maxBars ?? entities.length)),
  );
  const timing = resolveBarRaceTiming({
    durationInFrames: input.durationInFrames,
    fps: input.fps,
    rowCount: visibleCount,
    stepCount: input.steps.length,
    enter: input.enter,
    exit: input.exit,
  });

  const allValues = input.steps.flatMap((st) =>
    st.entries.map((e) => (Number.isFinite(e.value) ? e.value : 0)),
  );
  const domain = computeDomain(allValues, { includeZero: true, tickCount: 5 });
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

  if (input.steps.length === 0 || entities.length === 0) {
    return {
      width,
      height,
      plotRect,
      axisY,
      zeroX,
      ticks,
      tickFontSize,
      periodLabel: '',
      nextPeriodLabel: '',
      periodProgress: 0,
      periodBox,
      periodFontSize,
      timing,
      rows: [],
    };
  }

  const segCount = Math.max(0, input.steps.length - 1);
  let segIdx = 0;
  let u = 0;
  if (segCount > 0 && input.frame >= timing.raceStart) {
    const elapsed = input.frame - timing.raceStart;
    segIdx = Math.min(segCount - 1, Math.floor(elapsed / Math.max(1e-6, timing.segmentFrames)));
    const local = Math.max(0, elapsed - segIdx * timing.segmentFrames);
    u = easeInOutCubic(local / Math.max(1e-6, timing.transitionFrames));
  }
  const nextIdx = Math.min(input.steps.length - 1, segIdx + 1);
  const stepA = rankMapForStep(input.steps[segIdx], entities);
  const stepB = rankMapForStep(input.steps[nextIdx], entities);

  const pitch = plotRect.height / visibleCount;
  const gap = Math.max(8 * scale, Math.min(20 * scale, Math.round(pitch * 0.22)));
  const barH = Math.max(28 * scale, Math.min(104 * scale, pitch - gap));
  const totalH = visibleCount * barH + (visibleCount - 1) * gap;
  const startY = plotRect.y + Math.max(0, (plotRect.height - totalH) / 2);
  const minFont = Math.round(26 * scale);
  const labelFont = Math.max(minFont, Math.min(Math.round(32 * scale), Math.round(barH * 0.46)));
  const valueFont = Math.max(minFont, Math.min(Math.round(32 * scale), Math.round(barH * 0.46)));
  const pad = Math.round(14 * scale);

  const scored = entities
    .map((meta) => {
      const a = stepA.get(meta.id) ?? { value: 0, rank: meta.index };
      const b = stepB.get(meta.id) ?? a;
      const value = a.value + (b.value - a.value) * u;
      const rank = a.rank + (b.rank - a.rank) * u;
      return { meta, a, b, value, rank };
    })
    .filter((item) => item.a.rank < visibleCount || item.b.rank < visibleCount);

  const leaderVal = Math.max(...scored.map((s) => s.value), -Infinity);
  const rows: BarRaceRow[] = scored.map(({ meta, a, b, value, rank }) => {
    const buildProgress =
      input.frame >= timing.raceStart
        ? 1
        : staggerProgress(input.frame, a.rank, {
            startFrame: timing.rowsStart,
            staggerFrames: timing.rowStagger,
            durationFrames: timing.growFrames,
          });
    const fullEndX = xScale(value);
    const barW = Math.abs(fullEndX - zeroX) * buildProgress;
    const neg = value < 0;
    const y = startY + rank * (barH + gap);
    const barRect: Rect = { x: neg ? zeroX - barW : zeroX, y, width: barW, height: barH };
    const rowCy = y + barH / 2;

    const fittedLabel = fitText(meta.label, {
      maxWidth: Math.max(40, labelRailW - Math.round(40 * scale)),
      preferredSize: labelFont,
      minSize: minFont,
      maxLines: 1,
      profile: 'text',
    });
    const labelBox: Rect = {
      x: Math.max(0, labelRailW - fittedLabel.width),
      y: rowCy - fittedLabel.fontSize * 0.56,
      width: fittedLabel.width,
      height: fittedLabel.fontSize * 1.12,
    };

    const valueText = input.formatValue
      ? input.formatValue(value)
      : formatNumber(value, {
          decimals: input.decimals,
          prefix: input.prefix,
          suffix: input.suffix,
          compact: input.compact,
        });
    const valW = measureTextWidth(valueText, valueFont, 'figures');
    const outsideX = neg ? barRect.x - pad - valW : barRect.x + barRect.width + pad;
    const fitsOutside = neg ? outsideX >= plotRect.x : outsideX + valW <= width;
    const valueInside = !fitsOutside && barRect.width >= valW + pad * 2;
    const rawValX = valueInside
      ? neg
        ? barRect.x + pad
        : barRect.x + barRect.width - pad - valW
      : Math.max(plotRect.x, Math.min(width - valW, outsideX));
    const valueBox: Rect = {
      x: rawValX,
      y: rowCy - valueFont * 0.56,
      width: valW,
      height: valueFont * 1.12,
    };

    return {
      id: meta.id,
      entityIndex: meta.index,
      label: meta.label,
      value,
      rank,
      rankFrom: a.rank,
      rankTo: b.rank,
      isLeader: value >= leaderVal - 1e-9,
      highlighted: meta.highlight,
      negative: neg,
      color: meta.color,
      buildProgress,
      barRect,
      labelText: fittedLabel.lines[0] ?? '',
      labelFontSize: fittedLabel.fontSize,
      labelBox,
      valueText,
      valueFontSize: valueFont,
      valueBox,
      valueInside,
    };
  });

  return {
    width,
    height,
    plotRect,
    axisY,
    zeroX,
    ticks,
    tickFontSize,
    periodLabel: input.steps[segIdx].period,
    nextPeriodLabel: input.steps[nextIdx].period,
    periodProgress: u,
    periodBox,
    periodFontSize,
    timing,
    rows,
  };
};

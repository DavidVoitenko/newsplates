import { formatNumber } from '../core/format';
import { fitText, measureTextWidth, resolveVerticalLabels } from '../core/text';
import type { Rect, Theme } from '../core/types';
import { pickReadableInk, type WirePatternKind } from './palette';

export interface WaffleItem {
  label: string;
  value: number;
  color?: string;
  highlight?: boolean;
  neutral?: boolean;
}

export interface WaffleCell {
  index: number;
  row: number;
  col: number;
  groupIndex: number;
  rect: Rect;
}

export interface WaffleGroupLayout {
  index: number;
  label: string;
  value: number;
  share: number;
  count: number;
  highlighted: boolean;
  neutral: boolean;
  color?: string;
  labelText: string;
  figureText: string;
  labelFontSize: number;
  figureFontSize: number;
  box: Rect;
  anchorY: number;
}

export interface WaffleGroupStyle {
  fill: string;
  swatchFill: string;
  rawColor: string;
  ink: string;
  isPattern: boolean;
  neutral: boolean;
}

export interface WaffleLayout {
  width: number;
  height: number;
  columns: number;
  rows: number;
  gridRect: Rect;
  cellSize: number;
  cellGap: number;
  cells: WaffleCell[];
  groups: WaffleGroupLayout[];
  stacked: boolean;
}

export interface LayoutWaffleInput {
  data: readonly WaffleItem[];
  width: number;
  height: number;
  scale?: number;
  columns?: number;
  rows?: number;
  highlight?: string | number;
  prefix?: string;
  suffix?: string;
  decimals?: number;
  compact?: boolean;
  showCount?: boolean;
  formatValue?: (value: number) => string;
}

const NEUTRAL_RE = /^(other|others|rest|remaining|misc)\b/i;
const WIRE_INKED: readonly WirePatternKind[] = ['solid', 'diag', 'horiz', 'dots', 'cross', 'vert'];

const waffleNeutralFill = (theme: Theme): string => {
  if (theme.frame === 'block') return theme.paper;
  if (theme.frame === 'hairline') return '#46564F';
  return theme.rule;
};

const waffleExtraSeries = (theme: Theme): readonly string[] => {
  if (theme.frame === 'hairline') return ['#5E8C7D', '#A37B8F'];
  if (theme.frame === 'ruled') return ['#3E6B5C', '#6B4E71'];
  return ['#4D6B53', '#7A4B5E'];
};

/** Assign distinct adjacent fills across all themes and give residual buckets the neutral tone. */
export const resolveWaffleGroupStyles = (
  groups: readonly Pick<WaffleGroupLayout, 'highlighted' | 'neutral' | 'color'>[],
  theme: Theme,
  patternPrefix: string,
): WaffleGroupStyle[] => {
  const hasHighlight = groups.some((g) => g.highlighted);
  if (theme.frame === 'block') {
    const pool = hasHighlight ? WIRE_INKED.slice(1) : WIRE_INKED;
    let cursor = 0;
    let prevFill = '';
    return groups.map((g) => {
      if (g.highlighted) {
        prevFill = theme.ink;
        return {
          fill: theme.ink,
          swatchFill: theme.ink,
          rawColor: theme.ink,
          ink: theme.paper,
          isPattern: false,
          neutral: false,
        };
      }
      if (g.neutral && !g.color) {
        const fill = prevFill === theme.paper ? `url(#${patternPrefix}-dots)` : theme.paper;
        prevFill = fill;
        return {
          fill,
          swatchFill: fill,
          rawColor: theme.paper,
          ink: theme.ink,
          isPattern: fill !== theme.paper,
          neutral: true,
        };
      }
      let kind = pool[cursor % pool.length];
      let fill = kind === 'solid' ? theme.ink : `url(#${patternPrefix}-${kind})`;
      if (fill === prevFill && pool.length > 1) {
        cursor += 1;
        kind = pool[cursor % pool.length];
        fill = kind === 'solid' ? theme.ink : `url(#${patternPrefix}-${kind})`;
      }
      cursor += 1;
      prevFill = fill;
      const isSolid = kind === 'solid';
      return {
        fill,
        swatchFill: fill,
        rawColor: isSolid ? theme.ink : theme.paper,
        ink: isSolid ? theme.paper : theme.ink,
        isPattern: !isSolid,
        neutral: false,
      };
    });
  }

  const neutralFill = waffleNeutralFill(theme);
  const pool = Array.from(
    new Set(
      [...theme.series, ...waffleExtraSeries(theme)].filter(
        (c) => (!hasHighlight || c !== theme.accent) && c !== neutralFill,
      ),
    ),
  );
  let cursor = 0;
  let prevFill = '';
  return groups.map((g) => {
    let rawColor: string;
    const isNeutral = g.neutral && !g.highlighted && !g.color;
    if (g.color) {
      rawColor = g.color;
    } else if (g.highlighted) {
      rawColor = theme.accent;
    } else if (isNeutral) {
      rawColor = prevFill === neutralFill ? theme.muted : neutralFill;
    } else {
      let cand = pool[cursor % Math.max(1, pool.length)] ?? theme.ink;
      if (cand === prevFill && pool.length > 1) {
        cursor += 1;
        cand = pool[cursor % pool.length];
      }
      cursor += 1;
      rawColor = cand;
    }
    prevFill = rawColor;
    return {
      fill: rawColor,
      swatchFill: rawColor,
      rawColor,
      ink: pickReadableInk(rawColor, theme),
      isPattern: false,
      neutral: isNeutral,
    };
  });
};

/** Largest-remainder allocation guaranteeing sum(counts) === totalCells. */
const allocateCells = (values: readonly number[], totalCells: number): number[] => {
  const sum = values.reduce((acc, v) => acc + v, 0);
  if (sum <= 0 || totalCells <= 0) return values.map(() => 0);
  const exact = values.map((v) => (v / sum) * totalCells);
  const counts = exact.map((e) => Math.floor(e));
  let remainder = totalCells - counts.reduce((acc, c) => acc + c, 0);
  const order = exact
    .map((e, i) => ({ i, frac: e - counts[i] }))
    .sort((a, b) => b.frac - a.frac || a.i - b.i);
  for (let k = 0; k < order.length && remainder > 0; k += 1) {
    counts[order[k].i] += 1;
    remainder -= 1;
  }
  return counts;
};

export const layoutWaffle = (input: LayoutWaffleInput): WaffleLayout => {
  const scale = input.scale ?? 1;
  const width = Math.max(160, input.width);
  const height = Math.max(160, input.height);
  const columns = Math.max(1, Math.min(25, Math.round(input.columns ?? 10)));
  const rows = Math.max(1, Math.min(25, Math.round(input.rows ?? 10)));
  const totalCells = columns * rows;
  const stacked = width < height * 1.15;

  const valid = input.data
    .map((item, index) => ({ index, item }))
    .filter((e) => Number.isFinite(e.item.value) && e.item.value > 0);

  if (valid.length === 0) {
    return {
      width,
      height,
      columns,
      rows,
      gridRect: { x: 0, y: 0, width: 0, height: 0 },
      cellSize: 0,
      cellGap: 0,
      cells: [],
      groups: [],
      stacked,
    };
  }

  const total = valid.reduce((acc, e) => acc + e.item.value, 0);
  const counts = allocateCells(
    valid.map((e) => e.item.value),
    totalCells,
  );
  const hlIndex =
    typeof input.highlight === 'number'
      ? input.highlight
      : typeof input.highlight === 'string'
        ? input.data.findIndex((d) => d.label === input.highlight)
        : input.data.findIndex((d) => d.highlight === true);

  const cellGap = Math.max(3, Math.round(5 * scale));
  const minFont = Math.round(26 * scale);
  const railGap = Math.round(42 * scale);
  const rowGap = Math.round(14 * scale);

  let gridX = 0;
  let gridY = 0;
  let cellSize = 10;
  let railX = 0;
  let railW = width;
  let readCols = 1;
  let readoutY = 0;
  const rowH = Math.round(64 * scale);

  if (!stacked) {
    const targetRailW = Math.max(Math.round(360 * scale), Math.round(width * 0.38));
    const availW = Math.max(100, width - targetRailW - railGap);
    cellSize = Math.max(
      6,
      Math.floor(
        Math.min(
          (availW - (columns - 1) * cellGap) / columns,
          (height - (rows - 1) * cellGap) / rows,
        ),
      ),
    );
    const gridW = columns * cellSize + (columns - 1) * cellGap;
    const gridH = rows * cellSize + (rows - 1) * cellGap;
    gridY = Math.max(0, Math.round((height - gridH) / 2));
    railX = gridW + railGap;
    railW = Math.max(140, width - railX);
  } else {
    readCols = valid.length > 3 && width >= 620 * scale ? 2 : 1;
    const readRows = Math.ceil(valid.length / readCols);
    const readoutH = readRows * rowH + Math.max(0, readRows - 1) * rowGap;
    const availH = Math.max(120, height - readoutH - Math.round(30 * scale));
    cellSize = Math.max(
      6,
      Math.floor(
        Math.min(
          (width - (columns - 1) * cellGap) / columns,
          (availH - (rows - 1) * cellGap) / rows,
        ),
      ),
    );
    const gridW = columns * cellSize + (columns - 1) * cellGap;
    const gridH = rows * cellSize + (rows - 1) * cellGap;
    gridX = Math.max(0, Math.round((width - gridW) / 2));
    readoutY = gridH + Math.round(28 * scale);
  }

  const gridRect: Rect = {
    x: gridX,
    y: gridY,
    width: columns * cellSize + (columns - 1) * cellGap,
    height: rows * cellSize + (rows - 1) * cellGap,
  };

  // Fill cells in strict contiguous row-major runs per group.
  const cells: WaffleCell[] = [];
  const bounds = valid.map(() => ({ minY: Infinity, maxY: -Infinity }));
  let cellIdx = 0;
  for (let g = 0; g < valid.length; g += 1) {
    for (let k = 0; k < counts[g] && cellIdx < totalCells; k += 1) {
      const row = Math.floor(cellIdx / columns);
      const col = cellIdx % columns;
      const cx = gridX + col * (cellSize + cellGap);
      const cy = gridY + row * (cellSize + cellGap);
      cells.push({
        index: cellIdx,
        row,
        col,
        groupIndex: g,
        rect: { x: cx, y: cy, width: cellSize, height: cellSize },
      });
      if (cy < bounds[g].minY) bounds[g].minY = cy;
      if (cy + cellSize > bounds[g].maxY) bounds[g].maxY = cy + cellSize;
      cellIdx += 1;
    }
  }

  const formatFig = (v: number, share: number, count: number): string => {
    if (input.formatValue) return input.formatValue(v);
    if (input.showCount) return `${count}/${totalCells}`;
    const hasUnit = input.prefix !== undefined || input.suffix !== undefined;
    return hasUnit
      ? formatNumber(v, {
          decimals: input.decimals,
          prefix: input.prefix,
          suffix: input.suffix,
          compact: input.compact,
        })
      : `${formatNumber(share * 100, { decimals: input.decimals ?? 1 })}%`;
  };

  const swatchW = Math.round(26 * scale);
  const colGap = Math.round(24 * scale);
  const prepared = valid.map((entry, g) => {
    const share = entry.item.value / total;
    const count = counts[g];
    const figureText = formatFig(entry.item.value, share, count);
    const highlighted = entry.index === hlIndex;
    const neutral =
      entry.item.neutral ??
      (!highlighted && !entry.item.color && NEUTRAL_RE.test(entry.item.label.trim()));
    const colW = stacked ? (width - (readCols - 1) * colGap) / readCols : railW;
    const figFit = fitText(figureText, {
      maxWidth: Math.max(60, colW * 0.42),
      preferredSize: Math.round((highlighted ? 42 : 34) * scale),
      minSize: minFont,
      maxLines: 1,
      profile: 'figures',
    });
    const figW = measureTextWidth(figureText, figFit.fontSize, 'figures');
    const labFit = fitText(entry.item.label, {
      maxWidth: Math.max(40, colW - swatchW - figW - Math.round(18 * scale)),
      preferredSize: Math.round(30 * scale),
      minSize: minFont,
      maxLines: 1,
      profile: 'text',
    });
    const b = bounds[g];
    const anchorY = Number.isFinite(b.minY) ? (b.minY + b.maxY) / 2 : gridY + gridRect.height / 2;
    const itemH = Math.max(
      Math.round(52 * scale),
      Math.round(Math.max(figFit.fontSize, labFit.fontSize) * 1.45),
    );
    return {
      entry,
      g,
      share,
      count,
      highlighted,
      neutral,
      figureText,
      figFont: figFit.fontSize,
      labelText: labFit.lines[0] ?? '',
      labFont: labFit.fontSize,
      anchorY,
      itemH,
      colW,
    };
  });

  const slots = !stacked
    ? new Map(
        resolveVerticalLabels(
          prepared.map((p) => ({ id: String(p.g), target: p.anchorY, size: p.itemH })),
          gridY,
          gridY + gridRect.height,
          Math.round(12 * scale),
        ).map((s) => [s.id, s]),
      )
    : null;

  const groups: WaffleGroupLayout[] = prepared.map((p, idx) => {
    const slot = slots?.get(String(p.g));
    const box: Rect = !stacked
      ? {
          x: railX,
          y: slot ? slot.start : p.anchorY - p.itemH / 2,
          width: railW,
          height: slot ? slot.size : p.itemH,
        }
      : {
          x: (idx % readCols) * (p.colW + colGap),
          y: readoutY + Math.floor(idx / readCols) * (rowH + rowGap),
          width: p.colW,
          height: rowH,
        };
    return {
      index: p.entry.index,
      label: p.entry.item.label,
      value: p.entry.item.value,
      share: p.share,
      count: p.count,
      highlighted: p.highlighted,
      neutral: p.neutral,
      color: p.entry.item.color,
      labelText: p.labelText,
      figureText: p.figureText,
      labelFontSize: p.labFont,
      figureFontSize: p.figFont,
      box,
      anchorY: p.anchorY,
    };
  });

  return { width, height, columns, rows, gridRect, cellSize, cellGap, cells, groups, stacked };
};

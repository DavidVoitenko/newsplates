import { formatNumber } from '../core/format';
import { fitText, measureTextWidth, truncateText } from '../core/text';
import type { Rect } from '../core/types';

export interface TreemapItem {
  label: string;
  value: number;
  color?: string;
  highlight?: boolean;
}

export interface TreemapTile {
  index: number;
  label: string;
  value: number;
  share: number;
  highlighted: boolean;
  color?: string;
  rect: Rect;
  labelMode: 'full' | 'label-only' | 'callout';
  labelLines: string[];
  labelFontSize: number;
  valueText: string;
  valueFontSize: number;
}

export interface TreemapCallout {
  tileIndex: number;
  label: string;
  valueText: string;
  box: Rect;
  fontSize: number;
}

export interface TreemapLayout {
  width: number;
  height: number;
  mapRect: Rect;
  tiles: TreemapTile[];
  callouts: TreemapCallout[];
  total: number;
}

export interface LayoutTreemapInput {
  data: readonly TreemapItem[];
  width: number;
  height: number;
  scale?: number;
  highlight?: string | number;
  prefix?: string;
  suffix?: string;
  decimals?: number;
  compact?: boolean;
  showPercent?: boolean;
  formatValue?: (value: number) => string;
}

interface AreaNode {
  index: number;
  item: TreemapItem;
  area: number;
}

const worstAspect = (row: readonly AreaNode[], side: number): number => {
  const sum = row.reduce((acc, n) => acc + n.area, 0);
  if (sum <= 0 || side <= 0) return Infinity;
  let maxA = 0;
  let minA = Infinity;
  for (const n of row) {
    if (n.area > maxA) maxA = n.area;
    if (n.area < minA) minA = n.area;
  }
  const s2 = side * side;
  return Math.max((s2 * maxA) / (sum * sum), (sum * sum) / (s2 * Math.max(minA, 1e-9)));
};

/** Deterministic Bruls et al. squarified treemap inside `bounds`. */
const squarify = (
  items: readonly { index: number; item: TreemapItem }[],
  total: number,
  bounds: Rect,
): Array<{ index: number; item: TreemapItem; rect: Rect }> => {
  const queue: AreaNode[] = items.map((entry) => ({
    ...entry,
    area: (entry.item.value / total) * bounds.width * bounds.height,
  }));
  const out: Array<{ index: number; item: TreemapItem; rect: Rect }> = [];
  let x = bounds.x;
  let y = bounds.y;
  let remW = bounds.width;
  let remH = bounds.height;
  let row: AreaNode[] = [];

  const flush = () => {
    if (row.length === 0 || remW <= 0 || remH <= 0) return;
    const area = row.reduce((acc, n) => acc + n.area, 0);
    if (remW >= remH) {
      const colW = Math.min(remW, area / remH);
      let cy = y;
      for (const node of row) {
        const h = area > 0 ? (node.area / area) * remH : 0;
        out.push({
          index: node.index,
          item: node.item,
          rect: { x, y: cy, width: colW, height: h },
        });
        cy += h;
      }
      x += colW;
      remW = Math.max(0, remW - colW);
    } else {
      const rowH = Math.min(remH, area / remW);
      let cx = x;
      for (const node of row) {
        const w = area > 0 ? (node.area / area) * remW : 0;
        out.push({
          index: node.index,
          item: node.item,
          rect: { x: cx, y, width: w, height: rowH },
        });
        cx += w;
      }
      y += rowH;
      remH = Math.max(0, remH - rowH);
    }
    row = [];
  };

  for (const node of queue) {
    if (row.length === 0) {
      row.push(node);
      continue;
    }
    const side = Math.min(remW, remH);
    if (worstAspect([...row, node], side) <= worstAspect(row, side)) {
      row.push(node);
    } else {
      flush();
      row = [node];
    }
  }
  flush();
  return out;
};

const fitTileCopy = (
  entry: { index: number; item: TreemapItem; rect: Rect },
  total: number,
  hlIndex: number,
  scale: number,
  formatVal: (v: number, share: number) => string,
): TreemapTile => {
  const { rect, item, index } = entry;
  const share = item.value / total;
  const valueText = formatVal(item.value, share);
  const minFont = Math.round(26 * scale);
  const padX = Math.round(14 * scale);
  const padY = Math.round(12 * scale);
  const innerW = rect.width - padX * 2;
  const innerH = rect.height - padY * 2;
  const diag = Math.sqrt(Math.max(1, rect.width * rect.height));
  const prefLabel = Math.max(minFont, Math.min(Math.round(42 * scale), Math.round(diag * 0.11)));
  const prefValue = Math.max(minFont, Math.min(Math.round(46 * scale), Math.round(diag * 0.125)));

  const valFit = fitText(valueText, {
    maxWidth: Math.max(1, innerW),
    preferredSize: prefValue,
    minSize: minFont,
    maxLines: 1,
    profile: 'figures',
  });
  const labFit = fitText(item.label, {
    maxWidth: Math.max(1, innerW),
    preferredSize: prefLabel,
    minSize: minFont,
    maxLines: innerH >= minFont * 3.4 ? 2 : 1,
    profile: 'text',
  });

  const labelH = labFit.lines.length * labFit.fontSize * 1.12;
  const valueH = valFit.fontSize * 1.1;
  const gap = Math.round(6 * scale);
  const validLabel = labFit.lines.length > 0 && labFit.lines[0] !== '' && labFit.lines[0] !== '…';
  const validVal =
    !valFit.truncated && measureTextWidth(valueText, valFit.fontSize, 'figures') <= innerW;

  let labelMode: 'full' | 'label-only' | 'callout' = 'callout';
  if (innerW > 0 && validLabel && validVal && labelH + gap + valueH <= innerH) {
    labelMode = 'full';
  } else if (innerW > 0 && validLabel && !labFit.truncated && labelH <= innerH) {
    labelMode = 'label-only';
  }

  return {
    index,
    label: item.label,
    value: item.value,
    share,
    highlighted: index === hlIndex,
    color: item.color,
    rect,
    labelMode,
    labelLines: labelMode === 'callout' ? [] : labFit.lines,
    labelFontSize: labFit.fontSize,
    valueText,
    valueFontSize: valFit.fontSize,
  };
};

const buildCallouts = (
  tiles: readonly TreemapTile[],
  y: number,
  width: number,
  scale: number,
): TreemapCallout[] => {
  const small = tiles.filter((t) => t.labelMode === 'callout');
  if (small.length === 0) return [];
  const fontSize = Math.round(26 * scale);
  const h = Math.round(fontSize * 1.3);
  const gap = Math.round(20 * scale);
  const swatch = Math.round(24 * scale);
  const out: TreemapCallout[] = [];
  let cursorX = 0;

  for (const tile of small) {
    const avail = width - cursorX;
    if (avail < swatch + fontSize * 3) break;
    const raw = `${tile.label} ${tile.valueText}`;
    const fitted = truncateText(raw, avail - swatch, fontSize, 'text');
    if (!fitted) break;
    const w = swatch + measureTextWidth(fitted, fontSize, 'text');
    out.push({
      tileIndex: tile.index,
      label: tile.label,
      valueText: tile.valueText,
      box: { x: cursorX, y, width: Math.min(avail, w), height: h },
      fontSize,
    });
    cursorX += w + gap;
  }
  return out;
};

export const layoutTreemap = (input: LayoutTreemapInput): TreemapLayout => {
  const scale = input.scale ?? 1;
  const width = Math.max(120, input.width);
  const height = Math.max(80, input.height);
  const valid = input.data
    .map((item, index) => ({ index, item }))
    .filter((entry) => Number.isFinite(entry.item.value) && entry.item.value > 0)
    .sort((a, b) => b.item.value - a.item.value || a.index - b.index);

  if (valid.length === 0) {
    return {
      width,
      height,
      mapRect: { x: 0, y: 0, width, height },
      tiles: [],
      callouts: [],
      total: 0,
    };
  }

  const total = valid.reduce((sum, entry) => sum + entry.item.value, 0);
  const hlIndex =
    typeof input.highlight === 'number'
      ? input.highlight
      : typeof input.highlight === 'string'
        ? input.data.findIndex((d) => d.label === input.highlight)
        : input.data.findIndex((d) => d.highlight === true);

  const formatVal = (v: number, share: number): string => {
    const base = input.formatValue
      ? input.formatValue(v)
      : formatNumber(v, {
          decimals: input.decimals,
          prefix: input.prefix,
          suffix: input.suffix,
          compact: input.compact,
        });
    return input.showPercent ? `${base} (${Math.round(share * 100)}%)` : base;
  };

  const fullRect: Rect = { x: 0, y: 0, width, height };
  let mapRect = fullRect;
  let tiles = squarify(valid, total, mapRect).map((e) =>
    fitTileCopy(e, total, hlIndex, scale, formatVal),
  );

  // Reserve a bottom footnote strip when any tile is too small for 26px+ interior text.
  if (tiles.some((t) => t.labelMode === 'callout') && height > 180 * scale) {
    const stripH = Math.round(44 * scale);
    mapRect = { x: 0, y: 0, width, height: Math.max(80, height - stripH) };
    tiles = squarify(valid, total, mapRect).map((e) =>
      fitTileCopy(e, total, hlIndex, scale, formatVal),
    );
  }

  const callouts = buildCallouts(
    tiles,
    mapRect.y + mapRect.height + Math.round(10 * scale),
    width,
    scale,
  );
  return { width, height, mapRect, tiles, callouts, total };
};

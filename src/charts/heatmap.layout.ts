import { formatNumber } from '../core/format';
import { fitText, measureTextWidth, truncateText } from '../core/text';
import type { Rect, Theme } from '../core/types';

export interface HeatmapRow {
  label: string;
  values: readonly (number | null)[];
}

export type HeatmapPattern = 'none' | 'dots' | 'hatch-pos' | 'hatch-neg' | 'crosshatch' | 'solid';

export interface HeatmapSwatch {
  fill: string;
  textColor: string;
  pattern: HeatmapPattern;
  badgeFill: string | null;
  insetBorder: boolean;
}

export interface HeatmapCellLayout {
  rowIndex: number;
  colIndex: number;
  value: number | null;
  text: string;
  showText: boolean;
  bucketIndex: number;
  rect: Rect;
  swatch: HeatmapSwatch;
}

export interface HeatmapHeaderLayout {
  index: number;
  label: string;
  box: Rect;
}

export interface HeatmapLegendTick {
  value: number;
  x: number;
  label: string;
  box: Rect;
}

export interface HeatmapLayout {
  width: number;
  height: number;
  mode: 'sequential' | 'diverging';
  domainMin: number;
  domainMax: number;
  gridRect: Rect;
  gap: number;
  cellWidth: number;
  cellHeight: number;
  headerFontSize: number;
  cellFontSize: number;
  swatches: HeatmapSwatch[];
  legendRect: Rect;
  legendTicks: HeatmapLegendTick[];
  colHeaders: HeatmapHeaderLayout[];
  rowHeaders: HeatmapHeaderLayout[];
  cells: HeatmapCellLayout[];
}

export interface LayoutHeatmapInput {
  columns: readonly string[];
  rows: readonly HeatmapRow[];
  width: number;
  height: number;
  scale?: number;
  theme: Theme;
  mode?: 'auto' | 'sequential' | 'diverging';
  showValues?: boolean;
  prefix?: string;
  suffix?: string;
  decimals?: number;
  signed?: boolean;
  compact?: boolean;
}

const channelLin = (v: number): number => {
  const s = v / 255;
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
};

const luminanceOf = (hex: string): number => {
  const clean = hex.trim().replace(/^#/, '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  return 0.2126 * channelLin(r) + 0.7152 * channelLin(g) + 0.0722 * channelLin(b);
};

export const wcagContrastRatio = (hexA: string, hexB: string): number => {
  const la = luminanceOf(hexA);
  const lb = luminanceOf(hexB);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
};

const pickAccessibleInk = (bg: string, darkInk: string, lightInk: string): string =>
  wcagContrastRatio(bg, darkInk) >= wcagContrastRatio(bg, lightInk) ? darkInk : lightInk;

const solidSwatch = (fill: string, darkInk: string, lightInk: string): HeatmapSwatch => ({
  fill,
  textColor: pickAccessibleInk(fill, darkInk, lightInk),
  pattern: 'none',
  badgeFill: null,
  insetBorder: false,
});

/** Stepped print-newsroom ramps where every bucket clears WCAG 4.5:1 text contrast. */
export const resolveHeatmapPalette = (
  theme: Theme,
  mode: 'sequential' | 'diverging',
): HeatmapSwatch[] => {
  if (theme.frame === 'block') {
    const paper = theme.paper;
    const ink = theme.ink;
    if (mode === 'diverging') {
      return [
        { fill: ink, textColor: paper, pattern: 'solid', badgeFill: null, insetBorder: true },
        { fill: paper, textColor: ink, pattern: 'hatch-neg', badgeFill: paper, insetBorder: true },
        { fill: paper, textColor: ink, pattern: 'dots', badgeFill: paper, insetBorder: true },
        { fill: paper, textColor: ink, pattern: 'none', badgeFill: null, insetBorder: false },
        { fill: paper, textColor: ink, pattern: 'hatch-pos', badgeFill: paper, insetBorder: false },
        {
          fill: paper,
          textColor: ink,
          pattern: 'crosshatch',
          badgeFill: paper,
          insetBorder: false,
        },
        { fill: ink, textColor: paper, pattern: 'solid', badgeFill: null, insetBorder: false },
      ];
    }
    return [
      { fill: paper, textColor: ink, pattern: 'none', badgeFill: null, insetBorder: false },
      { fill: paper, textColor: ink, pattern: 'dots', badgeFill: paper, insetBorder: false },
      { fill: paper, textColor: ink, pattern: 'hatch-pos', badgeFill: paper, insetBorder: false },
      { fill: paper, textColor: ink, pattern: 'crosshatch', badgeFill: paper, insetBorder: false },
      { fill: ink, textColor: paper, pattern: 'solid', badgeFill: null, insetBorder: false },
    ];
  }
  if (theme.frame === 'ruled') {
    const fills =
      mode === 'diverging'
        ? ['#14484A', '#206366', '#9EC5C4', '#DCE5EB', '#E3B4A4', '#A33922', '#6E2212']
        : ['#DCE5EB', '#B9CEDB', '#8CAEC4', '#264D6B', '#14213D'];
    return fills.map((f) => solidSwatch(f, theme.ink, '#F8F8F5'));
  }
  if (theme.frame === 'hairline') {
    const fills =
      mode === 'diverging'
        ? ['#76B7A0', '#4C917D', '#214038', '#1A231F', '#47311E', '#C78A32', '#E8A33D']
        : ['#1A231F', '#283730', '#4A5236', '#C78A32', '#E8A33D'];
    return fills.map((f) => solidSwatch(f, theme.paper, theme.ink));
  }
  const fills =
    mode === 'diverging'
      ? ['#1C3D5A', '#2D5D80', '#9FBDD1', '#DFE1DC', '#E3A796', '#B82A22', '#7D1410']
      : ['#DFE1DC', '#E6C9BC', '#DF9A87', '#B82A22', '#7D1410'];
  return fills.map((f) => solidSwatch(f, theme.ink, '#F8F8F5'));
};

export const mapValueToBucket = (
  value: number,
  domainMin: number,
  domainMax: number,
  mode: 'sequential' | 'diverging',
  bucketCount: number,
): number => {
  const n = Math.max(1, bucketCount);
  const span = domainMax - domainMin;
  if (!Number.isFinite(span) || span <= 0) return Math.floor(n / 2);
  if (mode === 'diverging') {
    const norm = Math.max(
      -1,
      Math.min(1, value / Math.max(Math.abs(domainMin), Math.abs(domainMax))),
    );
    const scaled = ((norm + 1) / 2) * (n - 1);
    return Math.max(0, Math.min(n - 1, Math.round(scaled)));
  }
  const t = Math.max(0, Math.min(1, (value - domainMin) / span));
  return Math.max(0, Math.min(n - 1, Math.floor(t * n * 0.999999)));
};

export const layoutHeatmap = (input: LayoutHeatmapInput): HeatmapLayout => {
  const scale = input.scale ?? 1;
  const width = Math.max(200, input.width);
  const height = Math.max(160, input.height);
  const minFont = Math.round(26 * scale);
  const headerFontSize = minFont;
  const showValues = input.showValues ?? true;
  const cols = input.columns.length;
  const nRows = input.rows.length;

  const finiteVals = input.rows.flatMap((r) =>
    r.values.filter((v): v is number => typeof v === 'number' && Number.isFinite(v)),
  );
  const hasNeg = finiteVals.some((v) => v < 0);
  const hasPos = finiteVals.some((v) => v > 0);
  const mode: 'sequential' | 'diverging' =
    input.mode && input.mode !== 'auto'
      ? input.mode
      : hasNeg && hasPos
        ? 'diverging'
        : 'sequential';

  let domainMin = finiteVals.length > 0 ? Math.min(...finiteVals) : 0;
  let domainMax = finiteVals.length > 0 ? Math.max(...finiteVals) : 1;
  if (mode === 'diverging') {
    const maxAbs = Math.max(Math.abs(domainMin), Math.abs(domainMax), 1e-6);
    domainMin = -maxAbs;
    domainMax = maxAbs;
  } else if (domainMin === domainMax) {
    domainMax = domainMin + 1;
  }

  const fmtOpts = {
    prefix: input.prefix,
    suffix: input.suffix,
    decimals: input.decimals,
    signed: input.signed ?? mode === 'diverging',
    compact: input.compact,
  };
  const swatches = resolveHeatmapPalette(input.theme, mode);

  const legendH = Math.round(20 * scale);
  const legendBand = Math.round(58 * scale);
  const legendW = Math.min(
    Math.round(380 * scale),
    Math.max(Math.round(200 * scale), Math.round(width * 0.34)),
  );
  const legendRect: Rect = { x: width - legendW, y: 0, width: legendW, height: legendH };
  const tickVals = mode === 'diverging' ? [domainMin, 0, domainMax] : [domainMin, domainMax];
  const legendTicks: HeatmapLegendTick[] = tickVals.map((val, i) => {
    const ratio = tickVals.length === 1 ? 0 : i / (tickVals.length - 1);
    const x = legendRect.x + ratio * legendRect.width;
    const label = formatNumber(val, fmtOpts);
    const w = measureTextWidth(label, minFont, 'figures');
    const left =
      i === 0
        ? legendRect.x
        : i === tickVals.length - 1
          ? legendRect.x + legendRect.width - w
          : x - w / 2;
    return {
      value: val,
      x,
      label,
      box: {
        x: left,
        y: legendRect.y + legendH + Math.round(6 * scale),
        width: w,
        height: Math.round(minFont * 1.15),
      },
    };
  });

  const widestRow = input.rows.reduce(
    (max, r) => Math.max(max, measureTextWidth(r.label, headerFontSize, 'text')),
    0,
  );
  const labelColW =
    nRows > 0
      ? Math.min(
          Math.round(width * 0.26),
          Math.max(Math.round(110 * scale), Math.ceil(widestRow + 18 * scale)),
        )
      : 0;
  const labelGap = Math.round(14 * scale);
  const colHeaderH = Math.round(44 * scale);
  const gap =
    input.theme.frame === 'block' || input.theme.frame === 'hairline'
      ? 0
      : input.theme.frame === 'ruled'
        ? Math.round(2 * scale)
        : Math.round(4 * scale);

  const gridX = labelColW > 0 ? labelColW + labelGap : 0;
  const gridY = legendBand + colHeaderH;
  const gridW = Math.max(60, width - gridX);
  const gridH = Math.max(60, height - gridY);
  const gridRect: Rect = { x: gridX, y: gridY, width: gridW, height: gridH };

  const cellWidth = cols > 0 ? Math.max(12, (gridW - gap * Math.max(0, cols - 1)) / cols) : gridW;
  const cellHeight =
    nRows > 0 ? Math.max(24, (gridH - gap * Math.max(0, nRows - 1)) / nRows) : gridH;
  const cellFontSize = Math.max(
    minFont,
    Math.min(Math.round(30 * scale), Math.floor(cellHeight * 0.46)),
  );

  const rowHeaders: HeatmapHeaderLayout[] = input.rows.map((r, ri) => {
    const fit = fitText(r.label, {
      maxWidth: Math.max(40, labelColW - 6 * scale),
      preferredSize: headerFontSize,
      minSize: minFont,
      maxLines: 1,
      profile: 'text',
    });
    const y = gridY + ri * (cellHeight + gap);
    return {
      index: ri,
      label: fit.lines[0] ?? '',
      box: { x: 0, y, width: labelColW, height: cellHeight },
    };
  });

  // Select non-overlapping column headers across narrow and wide frames.
  const colHeaders: HeatmapHeaderLayout[] = [];
  const colGap = Math.round(10 * scale);
  let lastRight = -Infinity;
  for (let ci = 0; ci < cols; ci += 1) {
    const cx = gridX + ci * (cellWidth + gap) + cellWidth / 2;
    const text = truncateText(
      input.columns[ci],
      Math.max(cellWidth, 80 * scale),
      headerFontSize,
      'figures',
    );
    const w = measureTextWidth(text, headerFontSize, 'figures');
    const left = Math.min(gridX + gridW - w, Math.max(gridX, cx - w / 2));
    if (left >= lastRight + colGap) {
      colHeaders.push({
        index: ci,
        label: text,
        box: { x: left, y: legendBand, width: w, height: colHeaderH },
      });
      lastRight = left + w;
    }
  }

  const emptySwatch: HeatmapSwatch = {
    fill: input.theme.paper,
    textColor: input.theme.muted,
    pattern: 'none',
    badgeFill: null,
    insetBorder: false,
  };

  const formattedAll = finiteVals.map((v) => formatNumber(v, fmtOpts));
  const widestCellText = formattedAll.reduce(
    (max, t) => Math.max(max, measureTextWidth(t, cellFontSize, 'figures')),
    0,
  );
  const canShowCellText =
    showValues && cellWidth >= widestCellText + 8 * scale && cellHeight >= cellFontSize * 1.1;

  const cells: HeatmapCellLayout[] = [];
  for (let ri = 0; ri < nRows; ri += 1) {
    const row = input.rows[ri];
    for (let ci = 0; ci < cols; ci += 1) {
      const raw = row.values[ci];
      const val = typeof raw === 'number' && Number.isFinite(raw) ? raw : null;
      const bucketIndex =
        val === null ? -1 : mapValueToBucket(val, domainMin, domainMax, mode, swatches.length);
      const swatch = bucketIndex >= 0 ? swatches[bucketIndex] : emptySwatch;
      const text = val === null ? '' : formatNumber(val, fmtOpts);
      cells.push({
        rowIndex: ri,
        colIndex: ci,
        value: val,
        text,
        showText: canShowCellText && val !== null,
        bucketIndex,
        rect: {
          x: gridX + ci * (cellWidth + gap),
          y: gridY + ri * (cellHeight + gap),
          width: cellWidth,
          height: cellHeight,
        },
        swatch,
      });
    }
  }

  return {
    width,
    height,
    mode,
    domainMin,
    domainMax,
    gridRect,
    gap,
    cellWidth,
    cellHeight,
    headerFontSize,
    cellFontSize,
    swatches,
    legendRect,
    legendTicks,
    colHeaders,
    rowHeaders,
    cells,
  };
};

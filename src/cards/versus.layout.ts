import { formatNumber } from '../core/format';
import { fitText } from '../core/text';
import type { Rect } from '../core/types';

export interface VersusSide {
  name: string;
  subtitle?: string;
  color?: string;
}

export interface VersusRow {
  label: string;
  left: string | number;
  right: string | number;
  winner?: 'left' | 'right' | 'tie' | 'none';
  higherIsBetter?: boolean;
  prefix?: string;
  suffix?: string;
  decimals?: number;
  compact?: boolean;
}

export interface VersusSideHeaderLayout {
  nameText: string;
  nameFontSize: number;
  subtitleText: string | null;
  subtitleFontSize: number;
  color?: string;
  box: Rect;
}

export interface VersusRowLayout {
  index: number;
  winner: 'left' | 'right' | 'tie' | 'none';
  hasBars: boolean;
  rowBox: Rect;
  labelLines: string[];
  labelFontSize: number;
  labelBox: Rect;
  leftText: string;
  leftFontSize: number;
  leftValueBox: Rect;
  leftBarRect: Rect | null;
  leftRatio: number;
  rightText: string;
  rightFontSize: number;
  rightValueBox: Rect;
  rightBarRect: Rect | null;
  rightRatio: number;
}

export interface VersusLayout {
  width: number;
  height: number;
  portrait: boolean;
  leftHeader: VersusSideHeaderLayout;
  rightHeader: VersusSideHeaderLayout;
  vsLabel: string;
  vsFontSize: number;
  vsBox: Rect;
  rows: VersusRowLayout[];
}

export interface LayoutVersusInput {
  left: VersusSide;
  right: VersusSide;
  rows: readonly VersusRow[];
  vsLabel?: string;
  width: number;
  height: number;
  scale?: number;
}

export const resolveVersusWinner = (row: VersusRow): 'left' | 'right' | 'tie' | 'none' => {
  if (row.winner) return row.winner;
  if (
    typeof row.left === 'number' &&
    typeof row.right === 'number' &&
    Number.isFinite(row.left) &&
    Number.isFinite(row.right)
  ) {
    if (Math.abs(row.left - row.right) < 1e-12) return 'tie';
    const higher = row.higherIsBetter ?? true;
    return (higher ? row.left > row.right : row.left < row.right) ? 'left' : 'right';
  }
  return 'none';
};

const formatCell = (value: string | number, row: VersusRow): string =>
  typeof value === 'number'
    ? formatNumber(value, {
        decimals: row.decimals,
        prefix: row.prefix,
        suffix: row.suffix,
        compact: row.compact,
      })
    : value;

const buildSideHeader = (side: VersusSide, box: Rect, scale: number): VersusSideHeaderLayout => {
  const innerW = Math.max(80, box.width - Math.round(32 * scale));
  const nameFit = fitText(side.name, {
    maxWidth: innerW,
    preferredSize: Math.round(44 * scale),
    minSize: Math.round(28 * scale),
    maxLines: 1,
    profile: 'display',
  });
  const subFit = side.subtitle
    ? fitText(side.subtitle, {
        maxWidth: innerW,
        preferredSize: Math.round(26 * scale),
        minSize: Math.round(26 * scale),
        maxLines: 1,
        profile: 'text',
      })
    : null;
  return {
    nameText: nameFit.lines[0] ?? '',
    nameFontSize: nameFit.fontSize,
    subtitleText: subFit?.lines[0] ?? null,
    subtitleFontSize: subFit?.fontSize ?? Math.round(26 * scale),
    color: side.color,
    box,
  };
};

export const layoutVersus = (input: LayoutVersusInput): VersusLayout => {
  const scale = input.scale ?? 1;
  const width = Math.max(280, input.width);
  const height = Math.max(200, input.height);
  const portrait = height > width;
  const vsLabel = (input.vsLabel ?? 'VS').trim() || 'VS';

  const headerH = Math.round((portrait ? 124 : 116) * scale);
  const vsSize = Math.round((portrait ? 66 : 76) * scale);
  const vsGap = Math.round(16 * scale);
  const sideW = Math.max(90, Math.floor((width - vsSize - vsGap * 2) / 2));

  const leftHeader = buildSideHeader(
    input.left,
    { x: 0, y: 0, width: sideW, height: headerH },
    scale,
  );
  const rightHeader = buildSideHeader(
    input.right,
    { x: width - sideW, y: 0, width: sideW, height: headerH },
    scale,
  );
  const vsBox: Rect = {
    x: sideW + vsGap,
    y: Math.round((headerH - vsSize) / 2),
    width: vsSize,
    height: vsSize,
  };
  const vsFit = fitText(vsLabel, {
    maxWidth: Math.max(24, vsSize - Math.round(14 * scale)),
    preferredSize: Math.round(30 * scale),
    minSize: Math.round(26 * scale),
    maxLines: 1,
    profile: 'display',
  });

  if (input.rows.length === 0) {
    return {
      width,
      height,
      portrait,
      leftHeader,
      rightHeader,
      vsLabel: vsFit.lines[0] ?? vsLabel,
      vsFontSize: vsFit.fontSize,
      vsBox,
      rows: [],
    };
  }

  const rowsTop = headerH + Math.round(22 * scale);
  const availH = Math.max(80, height - rowsTop);
  const rowGap = Math.round(10 * scale);
  const count = input.rows.length;
  const maxRowH = Math.round((portrait ? 186 : 138) * scale);
  const rowH = Math.min(
    maxRowH,
    Math.max(
      Math.round(78 * scale),
      Math.floor((availH - rowGap * Math.max(0, count - 1)) / count),
    ),
  );
  const totalRowsH = count * rowH + Math.max(0, count - 1) * rowGap;
  const startY = rowsTop + Math.max(0, Math.round((availH - totalRowsH) / 2));

  const centerW = portrait
    ? width
    : Math.round(Math.min(360 * scale, Math.max(210 * scale, width * 0.24)));
  const colGap = Math.round(18 * scale);
  const colW = portrait
    ? Math.floor((width - colGap) / 2)
    : Math.max(100, Math.floor((width - centerW - colGap * 2) / 2));
  const barH = Math.round(14 * scale);

  const rows: VersusRowLayout[] = input.rows.map((row, index) => {
    const rowY = startY + index * (rowH + rowGap);
    const rowBox: Rect = { x: 0, y: rowY, width, height: rowH };
    const winner = resolveVersusWinner(row);
    const bothNumeric =
      typeof row.left === 'number' &&
      typeof row.right === 'number' &&
      Number.isFinite(row.left) &&
      Number.isFinite(row.right);
    const absL = bothNumeric ? Math.abs(row.left as number) : 0;
    const absR = bothNumeric ? Math.abs(row.right as number) : 0;
    const maxMag = Math.max(absL, absR);
    const leftRatio = bothNumeric && maxMag > 0 ? absL / maxMag : 0;
    const rightRatio = bothNumeric && maxMag > 0 ? absR / maxMag : 0;

    const leftTextRaw = formatCell(row.left, row);
    const rightTextRaw = formatCell(row.right, row);
    const valPref = Math.round((portrait ? 34 : rowH >= 110 * scale ? 36 : 30) * scale);
    const leftFit = fitText(leftTextRaw, {
      maxWidth: Math.max(60, colW - Math.round(16 * scale)),
      preferredSize: valPref,
      minSize: Math.round(26 * scale),
      maxLines: 1,
      profile: 'figures',
    });
    const rightFit = fitText(rightTextRaw, {
      maxWidth: Math.max(60, colW - Math.round(16 * scale)),
      preferredSize: valPref,
      minSize: Math.round(26 * scale),
      maxLines: 1,
      profile: 'figures',
    });
    const labelFit = fitText(row.label, {
      maxWidth: Math.max(80, centerW - Math.round(16 * scale)),
      preferredSize: Math.round(28 * scale),
      minSize: Math.round(26 * scale),
      maxLines: portrait ? 1 : 2,
      profile: 'text',
    });

    if (portrait) {
      const labelH = Math.round(labelFit.fontSize * 1.25);
      const labelBox: Rect = { x: 0, y: rowY + Math.round(8 * scale), width, height: labelH };
      const valY = labelBox.y + labelH + Math.round(8 * scale);
      const valH = Math.round(Math.max(leftFit.fontSize, rightFit.fontSize) * 1.2);
      const leftValueBox: Rect = { x: 0, y: valY, width: colW, height: valH };
      const rightValueBox: Rect = { x: width - colW, y: valY, width: colW, height: valH };
      const barY = valY + valH + Math.round(8 * scale);
      const maxBarW = Math.max(40, colW - Math.round(8 * scale));
      return {
        index,
        winner,
        hasBars: bothNumeric,
        rowBox,
        labelLines: labelFit.lines,
        labelFontSize: labelFit.fontSize,
        labelBox,
        leftText: leftFit.lines[0] ?? '',
        leftFontSize: leftFit.fontSize,
        leftValueBox,
        leftBarRect: bothNumeric
          ? { x: colW - leftRatio * maxBarW, y: barY, width: leftRatio * maxBarW, height: barH }
          : null,
        leftRatio,
        rightText: rightFit.lines[0] ?? '',
        rightFontSize: rightFit.fontSize,
        rightValueBox,
        rightBarRect: bothNumeric
          ? { x: width - colW, y: barY, width: rightRatio * maxBarW, height: barH }
          : null,
        rightRatio,
      };
    }

    const labelBox: Rect = { x: colW + colGap, y: rowY, width: centerW, height: rowH };
    const valH = Math.round(Math.max(leftFit.fontSize, rightFit.fontSize) * 1.2);
    const barGap = Math.round(10 * scale);
    const blockH = bothNumeric ? valH + barGap + barH : valH;
    const valY = rowY + Math.max(0, Math.round((rowH - blockH) / 2));
    const leftValueBox: Rect = { x: 0, y: valY, width: colW, height: valH };
    const rightValueBox: Rect = { x: width - colW, y: valY, width: colW, height: valH };
    const barY = valY + valH + barGap;
    const maxBarW = Math.max(40, colW - Math.round(8 * scale));

    return {
      index,
      winner,
      hasBars: bothNumeric,
      rowBox,
      labelLines: labelFit.lines,
      labelFontSize: labelFit.fontSize,
      labelBox,
      leftText: leftFit.lines[0] ?? '',
      leftFontSize: leftFit.fontSize,
      leftValueBox,
      leftBarRect: bothNumeric
        ? { x: colW - leftRatio * maxBarW, y: barY, width: leftRatio * maxBarW, height: barH }
        : null,
      leftRatio,
      rightText: rightFit.lines[0] ?? '',
      rightFontSize: rightFit.fontSize,
      rightValueBox,
      rightBarRect: bothNumeric
        ? { x: width - colW, y: barY, width: rightRatio * maxBarW, height: barH }
        : null,
      rightRatio,
    };
  });

  return {
    width,
    height,
    portrait,
    leftHeader,
    rightHeader,
    vsLabel: vsFit.lines[0] ?? vsLabel,
    vsFontSize: vsFit.fontSize,
    vsBox,
    rows,
  };
};

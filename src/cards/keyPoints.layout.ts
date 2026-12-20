import { fitText, measureTextWidth } from '../core/text';
import type { Rect } from '../core/types';

export interface KeyPointItem {
  label: string;
  note?: string;
  metric?: string;
  highlight?: boolean;
}

export interface KeyPointRowLayout {
  index: number;
  indexText: string;
  highlighted: boolean;
  rowBox: Rect;
  indexBox: Rect;
  indexFontSize: number;
  labelLines: string[];
  labelFontSize: number;
  labelBox: Rect;
  noteLines: string[];
  noteFontSize: number;
  noteBox: Rect | null;
  metricText: string | null;
  metricFontSize: number;
  metricBox: Rect | null;
}

export interface KeyPointsLayout {
  width: number;
  height: number;
  columns: 1 | 2;
  rows: KeyPointRowLayout[];
}

export interface LayoutKeyPointsInput {
  points: readonly KeyPointItem[];
  width: number;
  height: number;
  scale?: number;
  highlight?: number;
}

export const layoutKeyPoints = (input: LayoutKeyPointsInput): KeyPointsLayout => {
  const scale = input.scale ?? 1;
  const width = Math.max(240, input.width);
  const height = Math.max(160, input.height);
  const count = input.points.length;
  if (count === 0) return { width, height, columns: 1, rows: [] };

  const columns: 1 | 2 = count >= 6 && width >= 1360 * scale && height < 900 * scale ? 2 : 1;
  const rowsPerCol = Math.ceil(count / columns);
  const colGap = columns === 2 ? Math.round(44 * scale) : 0;
  const colW = Math.floor((width - colGap * (columns - 1)) / columns);
  const rowGap = Math.round(14 * scale);
  const rawRowH = Math.floor((height - rowGap * Math.max(0, rowsPerCol - 1)) / rowsPerCol);
  const rowH = Math.min(Math.round(196 * scale), Math.max(Math.round(84 * scale), rawRowH));
  const totalH = rowsPerCol * rowH + Math.max(0, rowsPerCol - 1) * rowGap;
  const startY = Math.max(0, Math.round((height - totalH) / 2));

  const hlIndex =
    typeof input.highlight === 'number'
      ? input.highlight
      : input.points.findIndex((p) => p.highlight === true);

  const indexW = Math.round(78 * scale);
  const indexGap = Math.round(22 * scale);
  const indexFontSize = Math.round((rowH >= 130 * scale ? 38 : 32) * scale);
  const metricFontSize = Math.round(28 * scale);

  const rows: KeyPointRowLayout[] = input.points.map((item, i) => {
    const col = columns === 2 ? Math.floor(i / rowsPerCol) : 0;
    const rowInCol = columns === 2 ? i % rowsPerCol : i;
    const rowX = col * (colW + colGap);
    const rowY = startY + rowInCol * (rowH + rowGap);
    const rowBox: Rect = { x: rowX, y: rowY, width: colW, height: rowH };

    let metricText: string | null = null;
    let metricBoxW = 0;
    const metricGap = Math.round(18 * scale);
    if (item.metric) {
      const maxMetricW = Math.min(Math.round(210 * scale), Math.floor(colW * 0.28));
      const mFit = fitText(item.metric, {
        maxWidth: maxMetricW,
        preferredSize: metricFontSize,
        minSize: Math.round(26 * scale),
        maxLines: 1,
        profile: 'figures',
      });
      metricText = mFit.lines[0] ?? '';
      metricBoxW = Math.min(
        maxMetricW,
        Math.ceil(measureTextWidth(metricText, mFit.fontSize, 'figures') + 24 * scale),
      );
    }

    const textX = rowX + indexW + indexGap;
    const textW = Math.max(
      110,
      colW - indexW - indexGap - (metricText ? metricBoxW + metricGap : 0),
    );
    const labelPref = Math.round((rowH >= 135 * scale ? 38 : 32) * scale);
    const labelFit = fitText(item.label, {
      maxWidth: textW,
      preferredSize: labelPref,
      minSize: Math.round(26 * scale),
      maxLines: item.note && rowH < 130 * scale ? 1 : 2,
      profile: 'display',
    });
    const noteFit = item.note
      ? fitText(item.note, {
          maxWidth: textW,
          preferredSize: Math.round(27 * scale),
          minSize: Math.round(26 * scale),
          maxLines: rowH >= 145 * scale ? 2 : 1,
          profile: 'text',
        })
      : null;

    const labelLineH = Math.round(labelFit.fontSize * 1.18);
    const noteLineH = noteFit ? Math.round(noteFit.fontSize * 1.28) : 0;
    const labelH = labelFit.lines.length * labelLineH;
    const noteH = noteFit ? noteFit.lines.length * noteLineH : 0;
    const innerGap = noteFit ? Math.round(6 * scale) : 0;
    const contentH = labelH + innerGap + noteH;
    const contentY = rowY + Math.max(0, Math.round((rowH - contentH) / 2));

    const indexBox: Rect = {
      x: rowX,
      y: rowY + Math.round((rowH - Math.min(rowH, Math.round(62 * scale))) / 2),
      width: indexW,
      height: Math.min(rowH, Math.round(62 * scale)),
    };
    const labelBox: Rect = { x: textX, y: contentY, width: textW, height: labelH };
    const noteBox: Rect | null = noteFit
      ? { x: textX, y: contentY + labelH + innerGap, width: textW, height: noteH }
      : null;
    const metricH = Math.min(rowH, Math.round(48 * scale));
    const metricBox: Rect | null = metricText
      ? {
          x: rowX + colW - metricBoxW,
          y: rowY + Math.round((rowH - metricH) / 2),
          width: metricBoxW,
          height: metricH,
        }
      : null;

    return {
      index: i,
      indexText: String(i + 1).padStart(2, '0'),
      highlighted: i === hlIndex,
      rowBox,
      indexBox,
      indexFontSize,
      labelLines: labelFit.lines,
      labelFontSize: labelFit.fontSize,
      labelBox,
      noteLines: noteFit?.lines ?? [],
      noteFontSize: noteFit?.fontSize ?? Math.round(26 * scale),
      noteBox,
      metricText,
      metricFontSize,
      metricBox,
    };
  });

  return { width, height, columns, rows };
};

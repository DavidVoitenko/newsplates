import { describe, expect, it } from 'vitest';
import { computeFrameLayout, rectsOverlap, themes } from '../../src';
import { layoutDotRange } from '../../src/charts/DotRange.layout';

const liquids = [
  { label: 'Acetic acid', start: 17, end: 118 },
  { label: 'Water', start: 0, end: 100, highlight: true },
  { label: 'Ethanol', start: -114, end: 78 },
  { label: 'Zero span', start: 40, end: 40 },
  { label: 'Reversed', start: 80, end: 20 },
];

describe('DotRange layout', () => {
  it('avoids overlaps across 16:9, 9:16, and 1:1 and stacks labels in portrait', () => {
    for (const [w, h] of [
      [1920, 1080],
      [1080, 1920],
      [1080, 1080],
    ]) {
      const frame = computeFrameLayout({
        width: w,
        height: h,
        title: 'Ranges',
        theme: themes.ledger,
      });
      const layout = layoutDotRange({
        data: liquids,
        startLabel: 'Freezing',
        endLabel: 'Boiling',
        suffix: '°C',
        width: frame.plot.width,
        height: frame.plot.height,
        scale: frame.scale,
      });
      expect(layout.stacked).toBe(frame.plot.width < 1060 * frame.scale);
      expect(layout.zeroX).not.toBeNull();

      for (const row of layout.rows) {
        expect(row.labelFontSize).toBeGreaterThanOrEqual(26);
        expect(row.valueFontSize).toBeGreaterThanOrEqual(26);
        expect(row.labelBox.x).toBeGreaterThanOrEqual(0);
        expect(row.startValueBox.x).toBeGreaterThanOrEqual(0);
        expect(row.startValueBox.x + row.startValueBox.width).toBeLessThanOrEqual(
          layout.width + 0.5,
        );
        if (!row.merged) {
          expect(rectsOverlap(row.startValueBox, row.endValueBox)).toBe(false);
          expect(row.endValueBox.x + row.endValueBox.width).toBeLessThanOrEqual(layout.width + 0.5);
        }
        expect(rectsOverlap(row.labelBox, row.startValueBox)).toBe(false);
      }
    }
  });

  it('scales dot positions linearly and supports sorting by span', () => {
    const layout = layoutDotRange({
      data: [
        { label: 'Short', start: 0, end: 50 },
        { label: 'Double', start: 0, end: 100 },
      ],
      sort: 'span',
      width: 1600,
      height: 500,
    });
    expect(layout.rows[0].label).toBe('Double');
    const spanDouble = layout.rows[0].endX - layout.rows[0].startX;
    const spanShort = layout.rows[1].endX - layout.rows[1].startX;
    expect(spanDouble / spanShort).toBeCloseTo(2, 4);
  });
});

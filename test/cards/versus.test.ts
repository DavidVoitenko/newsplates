import { describe, expect, it } from 'vitest';
import { computeFrameLayout, rectsOverlap, themes } from '../../src';
import { layoutVersus, resolveVersusWinner } from '../../src/cards/versus.layout';

describe('Versus layout & proportional bars', () => {
  const rows = [
    { label: 'Diameter', left: 12756, right: 6792, suffix: ' km', decimals: 0 },
    { label: 'Surface gravity', left: 9.8, right: 3.7, suffix: ' m/s²', decimals: 1 },
    { label: 'Natural moons', left: 1, right: 2, decimals: 0 },
    { label: 'Atmosphere', left: 'N₂ / O₂', right: 'CO₂' },
  ];

  it('infers winners accurately and builds strictly proportional comparison bars', () => {
    expect(resolveVersusWinner(rows[0])).toBe('left');
    expect(resolveVersusWinner(rows[2])).toBe('right');
    expect(resolveVersusWinner(rows[3])).toBe('none');
    expect(
      resolveVersusWinner({ label: 'Latency', left: 12, right: 24, higherIsBetter: false }),
    ).toBe('left');

    const layout = layoutVersus({
      left: { name: 'Earth', subtitle: '1.00 AU' },
      right: { name: 'Mars', subtitle: '1.52 AU' },
      rows,
      width: 1776,
      height: 740,
    });
    const r0 = layout.rows[0];
    expect(r0.hasBars).toBe(true);
    expect(r0.rightBarRect!.width / r0.leftBarRect!.width).toBeCloseTo(6792 / 12756, 4);
    expect(layout.rows[3].hasBars).toBe(false);
    expect(layout.rows[3].leftBarRect).toBeNull();
  });

  it('keeps headers, labels, values, and bars non-overlapping across 16:9, 9:16, 1:1', () => {
    for (const [w, h] of [
      [1920, 1080],
      [1080, 1920],
      [1080, 1080],
    ]) {
      const frame = computeFrameLayout({
        width: w,
        height: h,
        title: 'Earth and Mars',
        theme: themes.night,
      });
      const layout = layoutVersus({
        left: { name: 'Earth' },
        right: { name: 'Mars' },
        rows,
        width: frame.plot.width,
        height: frame.plot.height,
        scale: frame.scale,
      });
      expect(rectsOverlap(layout.leftHeader.box, layout.vsBox)).toBe(false);
      expect(rectsOverlap(layout.vsBox, layout.rightHeader.box)).toBe(false);
      for (let i = 0; i < layout.rows.length; i += 1) {
        const row = layout.rows[i];
        expect(row.labelFontSize).toBeGreaterThanOrEqual(26);
        expect(row.leftFontSize).toBeGreaterThanOrEqual(26);
        expect(row.rightFontSize).toBeGreaterThanOrEqual(26);
        expect(rectsOverlap(row.leftValueBox, row.rightValueBox)).toBe(false);
        expect(rectsOverlap(row.leftValueBox, row.labelBox)).toBe(false);
        if (row.leftBarRect) {
          expect(rectsOverlap(row.leftValueBox, row.leftBarRect)).toBe(false);
        }
        if (i > 0) expect(rectsOverlap(layout.rows[i - 1].rowBox, row.rowBox)).toBe(false);
      }
    }
  });

  it('handles zero-vs-zero numeric rows without NaN', () => {
    const layout = layoutVersus({
      left: { name: 'A' },
      right: { name: 'B' },
      rows: [{ label: 'Delta', left: 0, right: 0 }],
      width: 1200,
      height: 500,
    });
    expect(layout.rows[0].winner).toBe('tie');
    expect(layout.rows[0].leftBarRect!.width).toBe(0);
    expect(layout.rows[0].rightBarRect!.width).toBe(0);
  });
});

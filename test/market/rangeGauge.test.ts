import { describe, expect, it } from 'vitest';
import { rectsOverlap } from '../../src/core/scale';
import { layoutRangeGauge } from '../../src/market/rangeGauge.layout';

const ITEMS = [
  { label: 'Large-Cap Index', low: 4920, high: 5910, current: 5765, reference: 5540, decimals: 0 },
  {
    label: 'Spot Gold',
    low: 2140,
    high: 2790,
    current: 2648,
    reference: 2490,
    prefix: '$',
    decimals: 0,
  },
  {
    label: 'Crude Benchmark',
    low: 64.2,
    high: 86.8,
    current: 71.4,
    reference: 75.0,
    prefix: '$',
    decimals: 1,
  },
];

describe('RangeGauge layout', () => {
  it('positions markers proportionally in single-hero, multi-row, and shared-scale modes', () => {
    for (const [width, height] of [
      [1776, 760],
      [976, 1580],
      [936, 760],
    ]) {
      const single = layoutRangeGauge({ items: [ITEMS[0]], width, height, scale: 1 });
      expect(single.singleMode).toBe(true);
      expect(single.tickFontSize).toBeGreaterThanOrEqual(26);
      expect(single.heroBox).not.toBeNull();
      const r0 = single.rows[0];
      expect(r0.fraction).toBeCloseTo((5765 - 4920) / (5910 - 4920), 5);
      expect((r0.currentX - r0.bandStartX) / (r0.bandEndX - r0.bandStartX)).toBeCloseTo(
        r0.fraction,
        5,
      );
      if (r0.lowBox && r0.highBox) {
        expect(rectsOverlap(r0.lowBox, r0.highBox)).toBe(false);
      }

      const multi = layoutRangeGauge({ items: ITEMS, width, height, scale: 1 });
      expect(multi.rows).toHaveLength(3);
      for (let i = 0; i < multi.rows.length; i += 1) {
        const row = multi.rows[i];
        expect(rectsOverlap(row.labelBox, row.currentBox)).toBe(false);
        expect(row.currentX / width).toBeCloseTo(row.fraction, 5);
        if (i > 0) {
          expect(rectsOverlap(multi.rows[i - 1].trackRect, row.trackRect)).toBe(false);
        }
      }
    }

    const shared = layoutRangeGauge({
      items: [
        { label: 'Asset A', low: 100, high: 200, current: 150 },
        { label: 'Asset B', low: 150, high: 350, current: 250 },
      ],
      sharedScale: true,
      width: 1400,
      height: 600,
    });
    const spanA = shared.rows[0].bandEndX - shared.rows[0].bandStartX;
    const spanB = shared.rows[1].bandEndX - shared.rows[1].bandStartX;
    expect(spanB / spanA).toBeCloseTo(2, 4);
  });

  it('handles empty list and zero-width ranges safely', () => {
    expect(layoutRangeGauge({ items: [], width: 1200, height: 600 }).rows).toHaveLength(0);
    const flat = layoutRangeGauge({
      items: [{ label: 'Pinned', low: 100, high: 100, current: 100 }],
      width: 1200,
      height: 600,
    });
    expect(flat.rows[0].fraction).toBe(0.5);
    expect(Number.isFinite(flat.rows[0].currentX)).toBe(true);
  });
});

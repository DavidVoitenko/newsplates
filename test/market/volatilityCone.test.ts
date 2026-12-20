import { describe, expect, it } from 'vitest';
import { rectsOverlap } from '../../src/core/scale';
import { layoutVolatilityCone } from '../../src/market/volatilityCone.layout';

const HORIZONS = [
  { label: '10D', min: 10, p25: 14, median: 18, p75: 24, max: 35, current: 22 },
  { label: '30D', min: 12, p25: 15, median: 18, p75: 22, max: 30, current: 20 },
  { label: '60D', min: 13, p25: 16, median: 18, p75: 21, max: 28, current: 18.2 },
  { label: '180D', min: 14, p25: 16, median: 18, p75: 20, max: 24, current: 18.1 },
];

describe('VolatilityCone layout', () => {
  it('separates colliding end labels and preserves linear Y scaling across aspect ratios', () => {
    for (const [width, height] of [
      [1776, 760],
      [976, 1580],
      [936, 760],
    ]) {
      const layout = layoutVolatilityCone({ horizons: HORIZONS, width, height, scale: 1 });
      expect(layout.tickFontSize).toBeGreaterThanOrEqual(26);
      expect(layout.endLabels).toHaveLength(4);
      expect(layout.outerBandPath.endsWith('Z')).toBe(true);
      expect(layout.innerBandPath.endsWith('Z')).toBe(true);

      // Verify linear proportionality on Y axis using current points (22, 20, 18.2).
      const dyA = layout.currentPoints[1].y - layout.currentPoints[0].y; // -2
      const dyB = layout.currentPoints[2].y - layout.currentPoints[1].y; // -1.8
      expect(dyB / dyA).toBeCloseTo(1.8 / 2.0, 4);

      // Colliding current (18.1) and median (18.0) must never overlap in end labels.
      for (let i = 0; i < layout.endLabels.length; i += 1) {
        const a = layout.endLabels[i];
        expect(a.fontSize).toBeGreaterThanOrEqual(26);
        expect(a.box.x + a.box.width).toBeLessThanOrEqual(width + 0.5);
        for (let j = i + 1; j < layout.endLabels.length; j += 1) {
          expect(rectsOverlap(a.box, layout.endLabels[j].box)).toBe(false);
        }
      }
      for (let i = 1; i < layout.xTicks.length; i += 1) {
        expect(rectsOverlap(layout.xTicks[i - 1].box, layout.xTicks[i].box)).toBe(false);
      }
    }
  });

  it('handles empty, single horizon, and inverted min/max safely', () => {
    const empty = layoutVolatilityCone({ horizons: [], width: 1200, height: 600 });
    expect(empty.endLabels).toHaveLength(0);

    const single = layoutVolatilityCone({
      horizons: [{ label: '30D', min: 25, max: 15, current: 20 }],
      width: 1200,
      height: 600,
    });
    expect(single.currentPoints).toHaveLength(1);
    expect(single.lastPercentile).toBeCloseTo(0.5, 4);
    expect(Number.isFinite(single.currentPoints[0].y)).toBe(true);
  });
});

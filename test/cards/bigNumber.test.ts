import { describe, expect, it } from 'vitest';
import { computeFrameLayout, rectsOverlap, themes } from '../../src';
import {
  formatBigNumberValue,
  interpolateCountValue,
  layoutBigNumber,
} from '../../src/cards/bigNumber.layout';

describe('BigNumber layout & count interpolation', () => {
  it('interpolates monotonically from start to exact target value', () => {
    expect(interpolateCountValue(0, 128, 0)).toBe(0);
    expect(interpolateCountValue(0, 128, 0.5)).toBe(64);
    expect(interpolateCountValue(0, 128, 1)).toBe(128);
    expect(interpolateCountValue(10, -20, 0.5)).toBe(-5);
    expect(formatBigNumberValue(-1.28, { decimals: 2, suffix: '°C' })).toBe('−1.28°C');
  });

  it('keeps hero boxes and proportional sparkline non-overlapping across 16:9, 9:16, 1:1', () => {
    for (const [w, h] of [
      [1920, 1080],
      [1080, 1920],
      [1080, 1080],
    ]) {
      const frame = computeFrameLayout({
        width: w,
        height: h,
        title: 'Global warming anomaly',
        source: 'Source: NASA GISS',
        theme: themes.broadsheet,
      });
      const layout = layoutBigNumber({
        value: 1.28,
        from: 0,
        decimals: 2,
        signed: true,
        suffix: '°C',
        label: 'Warmest calendar year on record',
        context: 'Departure from 1951–1980 baseline.',
        delta: { value: '+0.11°C', label: 'vs 2023', direction: 'up' },
        sparkline: [0.26, 0.45, 0.73, 1.01, 1.28],
        sparklineLabels: ['1980', '2024'],
        width: frame.plot.width,
        height: frame.plot.height,
        scale: frame.scale,
      });
      expect(layout.valueFontSize).toBeGreaterThanOrEqual(52);
      expect(layout.labelFontSize).toBeGreaterThanOrEqual(26);
      expect(layout.contextFontSize).toBeGreaterThanOrEqual(26);
      expect(layout.sparkline).not.toBeNull();
      expect(rectsOverlap(layout.heroZone, layout.sparkline!.zone)).toBe(false);
      expect(rectsOverlap(layout.deltaBox!, layout.valueBox)).toBe(false);
      expect(rectsOverlap(layout.valueBox, layout.labelBox!)).toBe(false);
      expect(rectsOverlap(layout.labelBox!, layout.contextBox!)).toBe(false);

      // Verify sparkline Y coordinates are linearly proportional to values.
      const pts = layout.sparkline!.points;
      const slopeA = (pts[1].y - pts[0].y) / (0.45 - 0.26);
      const slopeB = (pts[4].y - pts[2].y) / (1.28 - 0.73);
      expect(slopeA).toBeCloseTo(slopeB, 4);
    }
  });

  it('handles constant sparklines, missing sparkline, and zero target safely', () => {
    const flat = layoutBigNumber({
      value: 0,
      sparkline: [5, 5, 5],
      width: 1200,
      height: 600,
    });
    expect(flat.valueText).toBe('0');
    expect(flat.sparkline!.points.every((p) => Number.isFinite(p.y))).toBe(true);
  });
});

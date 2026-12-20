import { describe, expect, it } from 'vitest';
import { layoutBoxPlot, summarizeBoxValues } from '../../src/charts/boxplot.layout';
import { rectsOverlap } from '../../src/core/scale';

describe('BoxPlot layout', () => {
  it('computes exact Tukey quartiles and flags 1.5x IQR outliers', () => {
    const summary = summarizeBoxValues('Cluster A', [10, 12, 13, 14, 15, 16, 17, 18, 45]);
    expect(summary.median).toBe(15);
    expect(summary.q1).toBe(13);
    expect(summary.q3).toBe(17);
    expect(summary.low).toBe(10);
    expect(summary.high).toBe(18);
    expect(summary.outliers).toEqual([45]);
  });

  it('positions whiskers, quartiles, and median proportionally along X', () => {
    const layout = layoutBoxPlot({
      width: 1776,
      height: 760,
      scale: 1,
      groups: [
        { label: 'Alpha', low: 0, q1: 25, median: 50, q3: 75, high: 100 },
        { label: 'Beta', low: 20, q1: 40, median: 60, q3: 80, high: 100, outliers: [120] },
      ],
    });
    const a = layout.rows[0];
    expect(a.xMedian - a.xLow).toBeCloseTo(a.xHigh - a.xMedian, 3);
    expect(a.xQ3 - a.xQ1).toBeCloseTo((a.xHigh - a.xLow) * 0.5, 3);
    expect(layout.rows[1].outlierXs[0]).toBeGreaterThan(layout.rows[1].xHigh);
  });

  it('avoids label, median, and tick collisions across 16:9, 9:16, and 1:1', () => {
    const groups = [
      { label: 'North Atlantic Station', low: -0.4, q1: -0.1, median: 0.2, q3: 0.6, high: 1.1 },
      { label: 'Equatorial Pacific', low: -0.2, q1: 0.1, median: 0.4, q3: 0.8, high: 1.3 },
      { label: 'Southern Ocean', low: -0.5, q1: -0.2, median: 0.0, q3: 0.3, high: 0.7 },
    ];
    for (const [width, height] of [
      [1776, 760],
      [976, 1500],
      [936, 740],
    ]) {
      const layout = layoutBoxPlot({ width, height, scale: 1, groups, suffix: '°C' });
      expect(layout.tickFontSize).toBeGreaterThanOrEqual(26);
      expect(layout.zeroX).not.toBeNull();
      for (let i = 1; i < layout.ticks.length; i += 1) {
        expect(rectsOverlap(layout.ticks[i - 1].box, layout.ticks[i].box)).toBe(false);
      }
      for (const row of layout.rows) {
        expect(row.labelFontSize).toBeGreaterThanOrEqual(26);
        if (row.medianBox) {
          expect(rectsOverlap(row.labelBox, row.medianBox)).toBe(false);
        }
      }
    }
  });

  it('handles log scale, non-positive fallback, and zero-spread groups safely', () => {
    const logLayout = layoutBoxPlot({
      width: 1400,
      height: 600,
      scaleType: 'log',
      groups: [{ label: 'Log', low: 1, q1: 10, median: 100, q3: 1000, high: 10000 }],
    });
    expect(logLayout.scaleType).toBe('log');
    const r = logLayout.rows[0];
    expect(r.xMedian - r.xQ1).toBeCloseTo(r.xQ3 - r.xMedian, 3);

    const flat = layoutBoxPlot({
      width: 1400,
      height: 600,
      scaleType: 'log',
      groups: [{ label: 'Zero', low: 0, q1: 0, median: 0, q3: 0, high: 0 }],
    });
    expect(flat.scaleType).toBe('linear');
    expect(Number.isFinite(flat.rows[0].xMedian)).toBe(true);
  });
});

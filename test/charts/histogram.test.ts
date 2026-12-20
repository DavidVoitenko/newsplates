import { describe, expect, it } from 'vitest';
import { binValues, layoutHistogram } from '../../src/charts/histogram.layout';
import { rectsOverlap } from '../../src/core/scale';

describe('Histogram layout', () => {
  it('scales unequal bins proportionally on X and heights proportionally on Y', () => {
    const layout = layoutHistogram({
      width: 1776,
      height: 760,
      scale: 1,
      bins: [
        { start: 0, end: 10, value: 20 },
        { start: 10, end: 30, value: 40, highlight: true },
        { start: 30, end: 40, value: 10 },
      ],
    });
    expect(layout.bins).toHaveLength(3);
    expect(layout.bins[1].barRect.width).toBeCloseTo(layout.bins[0].barRect.width * 2, 3);
    expect(layout.bins[1].barRect.height).toBeCloseTo(layout.bins[0].barRect.height * 2, 3);
    expect(layout.bins[2].barRect.height).toBeCloseTo(layout.bins[0].barRect.height * 0.5, 3);
    expect(layout.bins[1].highlighted).toBe(true);
    expect(layout.tickFontSize).toBeGreaterThanOrEqual(26);
    expect(layout.valueFontSize).toBeGreaterThanOrEqual(26);
  });

  it('bins raw values deterministically and preserves total count', () => {
    const raw = [-0.4, -0.2, -0.1, 0, 0.1, 0.2, 0.3, 0.5, 0.8, 1.1, 1.2];
    const a = binValues(raw, 6);
    const b = binValues(raw, 6);
    expect(a).toEqual(b);
    expect(a.reduce((sum, bin) => sum + bin.value, 0)).toBe(raw.length);
    for (let i = 1; i < a.length; i += 1) {
      expect(a[i].start).toBeCloseTo(a[i - 1].end, 8);
    }
  });

  it('keeps ticks, bars, reference tag, and labels clear across 16:9, 9:16, and 1:1', () => {
    const values = Array.from({ length: 60 }, (_, i) => (i - 30) * 0.05);
    for (const [width, height] of [
      [1776, 760],
      [976, 1500],
      [936, 740],
    ]) {
      const layout = layoutHistogram({
        width,
        height,
        scale: 1,
        values,
        binCount: 12,
        referenceValue: 0,
        referenceLabel: 'Zero baseline',
      });
      for (let i = 1; i < layout.xTicks.length; i += 1) {
        expect(rectsOverlap(layout.xTicks[i - 1].box, layout.xTicks[i].box)).toBe(false);
      }
      expect(layout.reference).not.toBeNull();
      const valBoxes = layout.bins.filter((b) => b.valueBox !== null);
      for (let i = 0; i < valBoxes.length; i += 1) {
        const box = valBoxes[i].valueBox!;
        expect(box.y + box.height).toBeLessThanOrEqual(valBoxes[i].barRect.y);
        expect(rectsOverlap(box, layout.reference!.box)).toBe(false);
        for (let j = i + 1; j < valBoxes.length; j += 1) {
          expect(rectsOverlap(box, valBoxes[j].valueBox!)).toBe(false);
        }
      }
    }
  });

  it('lifts bar labels clear of the density curve envelope when density is enabled', () => {
    const layout = layoutHistogram({
      width: 1776,
      height: 760,
      scale: 1,
      density: true,
      bins: [
        { start: 0, end: 10, value: 4 },
        { start: 10, end: 20, value: 38 },
        { start: 20, end: 30, value: 12 },
        { start: 30, end: 40, value: 34 },
        { start: 40, end: 50, value: 6 },
      ],
    });
    for (const bin of layout.bins) {
      if (!bin.valueBox) continue;
      const box = bin.valueBox;
      for (let i = 0; i < layout.bins.length - 1; i += 1) {
        const a = layout.bins[i];
        const b = layout.bins[i + 1];
        if (b.centerX >= box.x && a.centerX <= box.x + box.width) {
          expect(box.y + box.height).toBeLessThan(Math.min(a.topY, b.topY));
        }
      }
    }
  });

  it('handles empty input, single bin, all zeros, and log fallback safely', () => {
    expect(layoutHistogram({ width: 1200, height: 600, bins: [] }).bins).toHaveLength(0);
    const single = layoutHistogram({
      width: 1200,
      height: 600,
      bins: [{ start: -5, end: 5, value: 0 }],
      xScale: 'log',
    });
    expect(single.xScaleType).toBe('linear');
    expect(single.bins[0].barRect.height).toBe(0);
    const logOk = layoutHistogram({
      width: 1200,
      height: 600,
      xScale: 'log',
      bins: [
        { start: 1, end: 10, value: 5 },
        { start: 10, end: 100, value: 12 },
      ],
    });
    expect(logOk.xScaleType).toBe('log');
    expect(logOk.bins[0].barRect.width).toBeCloseTo(logOk.bins[1].barRect.width, 3);
  });
});

import { describe, expect, it } from 'vitest';
import { computeFrameLayout, rectsOverlap, themes } from '../../src';
import { layoutBarRace, resolveBarRaceTiming } from '../../src/charts/BarRace.layout';

const steps = [
  {
    period: '2021',
    entries: [
      { label: 'North Grid', value: 120 },
      { label: 'Coastline', value: 90 },
      { label: 'Highland', value: 60 },
    ],
  },
  {
    period: '2023',
    entries: [
      { label: 'North Grid', value: 110 },
      { label: 'Coastline', value: 180 },
      { label: 'Highland', value: 150 },
    ],
  },
];

describe('BarRace layout', () => {
  it('smoothly swaps ranks over time and keeps bars proportional to values', () => {
    const start = layoutBarRace({
      steps,
      frame: 50,
      durationInFrames: 180,
      width: 1776,
      height: 740,
    });
    const midFrame = Math.round(start.timing.raceStart + start.timing.transitionFrames * 0.5);
    const mid = layoutBarRace({
      steps,
      frame: midFrame,
      durationInFrames: 180,
      width: 1776,
      height: 740,
    });
    const end = layoutBarRace({
      steps,
      frame: 175,
      durationInFrames: 180,
      width: 1776,
      height: 740,
    });

    const coastStart = start.rows.find((r) => r.label === 'Coastline')!;
    const coastMid = mid.rows.find((r) => r.label === 'Coastline')!;
    const coastEnd = end.rows.find((r) => r.label === 'Coastline')!;

    expect(coastStart.rank).toBe(1);
    expect(coastMid.rank).toBeGreaterThan(0);
    expect(coastMid.rank).toBeLessThan(1);
    expect(coastEnd.rank).toBe(0);
    expect(coastEnd.isLeader).toBe(true);
    expect(coastEnd.barRect.y).toBeLessThan(coastStart.barRect.y);

    // Numeric axis proportionality: value 180 bar is 1.5x wider than value 120 bar on same domain.
    const northStart = start.rows.find((r) => r.label === 'North Grid')!;
    expect(coastEnd.barRect.width / northStart.barRect.width).toBeCloseTo(180 / 120, 2);

    // Pure determinism regardless of call order.
    const midAgain = layoutBarRace({
      steps,
      frame: midFrame,
      durationInFrames: 180,
      width: 1776,
      height: 740,
    });
    expect(midAgain).toEqual(mid);
  });

  it('compresses timing for short clips and fits 16:9, 9:16, and 1:1 without overlaps', () => {
    const tight = resolveBarRaceTiming({ durationInFrames: 60, rowCount: 4, stepCount: 4 });
    expect(tight.compressed).toBe(true);
    expect(tight.latestEffectEnd).toBeLessThanOrEqual(60);

    for (const [w, h] of [
      [1920, 1080],
      [1080, 1920],
      [1080, 1080],
    ]) {
      const frame = computeFrameLayout({ width: w, height: h, title: 'Race', theme: themes.wire });
      const layout = layoutBarRace({
        steps,
        frame: 150,
        durationInFrames: 180,
        width: frame.plot.width,
        height: frame.plot.height,
        scale: frame.scale,
      });
      for (const row of layout.rows) {
        expect(row.labelFontSize).toBeGreaterThanOrEqual(26);
        expect(row.valueFontSize).toBeGreaterThanOrEqual(26);
        expect(rectsOverlap(row.labelBox, row.valueBox)).toBe(false);
        expect(rectsOverlap(layout.periodBox, row.barRect)).toBe(false);
        expect(row.valueBox.x + row.valueBox.width).toBeLessThanOrEqual(layout.width + 0.5);
      }
    }
  });
});

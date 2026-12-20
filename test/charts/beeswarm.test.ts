import { describe, expect, it } from 'vitest';
import { layoutBeeswarm, type BeeswarmDatum } from '../../src/charts/beeswarm.layout';
import { rectsOverlap } from '../../src/core/scale';

describe('Beeswarm layout', () => {
  it('packs dense and heavily tied points with zero circle overlap and exact determinism', () => {
    const tied: BeeswarmDatum[] = Array.from({ length: 28 }, (_, i) => ({
      label: `Item ${i}`,
      value: i < 14 ? 0 : (i % 5) * 2,
      group: i % 2 === 0 ? 'Group A' : 'Group B',
      highlight: i === 0 || i === 27,
    }));
    const first = layoutBeeswarm({ width: 1776, height: 760, scale: 1, data: tied });
    const second = layoutBeeswarm({ width: 1776, height: 760, scale: 1, data: tied });
    expect(first.points).toEqual(second.points);

    const minDist = 2 * first.dotRadius + first.dotPadding - 0.05;
    for (let i = 0; i < first.points.length; i += 1) {
      for (let j = i + 1; j < first.points.length; j += 1) {
        const a = first.points[i];
        const b = first.points[j];
        if (a.groupIndex !== b.groupIndex) continue;
        expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThanOrEqual(minDist);
      }
    }
  });

  it('preserves strict X-axis proportionality without jittering values', () => {
    const data: BeeswarmDatum[] = [
      { label: 'Low', value: 10 },
      { label: 'Mid', value: 30 },
      { label: 'High', value: 50 },
      { label: 'Tie', value: 30 },
    ];
    const layout = layoutBeeswarm({ width: 1600, height: 700, scale: 1, data });
    const byLabel = new Map(layout.points.map((p) => [p.label, p]));
    const low = byLabel.get('Low')!;
    const mid = byLabel.get('Mid')!;
    const high = byLabel.get('High')!;
    const tie = byLabel.get('Tie')!;
    expect(mid.x - low.x).toBeCloseTo(high.x - mid.x, 4);
    expect(tie.x).toBeCloseTo(mid.x, 6);
    expect(Math.abs(tie.y - mid.y)).toBeGreaterThanOrEqual(
      2 * layout.dotRadius + layout.dotPadding - 0.05,
    );
  });

  it('separates callouts, lane labels, and ticks across 16:9, 9:16, and 1:1', () => {
    const data: BeeswarmDatum[] = [
      { label: 'Mercury', value: 5.43, group: 'Rocky', highlight: true },
      { label: 'Earth', value: 5.51, group: 'Rocky', highlight: true },
      { label: 'Venus', value: 5.24, group: 'Rocky' },
      { label: 'Mars', value: 3.93, group: 'Rocky' },
      { label: 'Saturn', value: 0.69, group: 'Giants', highlight: true },
      { label: 'Jupiter', value: 1.33, group: 'Giants' },
      { label: 'Neptune', value: 1.64, group: 'Giants' },
    ];
    for (const [width, height] of [
      [1776, 760],
      [976, 1500],
      [936, 740],
    ]) {
      const layout = layoutBeeswarm({ width, height, scale: 1, data, suffix: ' g/cm³' });
      expect(layout.tickFontSize).toBeGreaterThanOrEqual(26);
      for (let i = 1; i < layout.xTicks.length; i += 1) {
        expect(rectsOverlap(layout.xTicks[i - 1].box, layout.xTicks[i].box)).toBe(false);
      }
      for (let i = 0; i < layout.callouts.length; i += 1) {
        for (let j = i + 1; j < layout.callouts.length; j += 1) {
          expect(rectsOverlap(layout.callouts[i].box, layout.callouts[j].box)).toBe(false);
        }
      }
      for (const lane of layout.lanes) {
        if (lane.labelBox && lane.medianBox) {
          expect(rectsOverlap(lane.labelBox, lane.medianBox)).toBe(false);
        }
      }
    }
  });
});

import { describe, expect, it } from 'vitest';
import { THEME_NAMES, computeFrameLayout, rectsOverlap, themes } from '../../src';
import { layoutWaffle, resolveWaffleGroupStyles } from '../../src/charts/Waffle.layout';

const CRUST = [
  { label: 'Oxygen', value: 46.6 },
  { label: 'Silicon', value: 27.7 },
  { label: 'Aluminum', value: 8.1 },
  { label: 'Iron', value: 5.0 },
  { label: 'Calcium', value: 3.6 },
  { label: 'Other elements', value: 9.0 },
];

describe('Waffle layout', () => {
  it('allocates exact contiguous cells and places readouts cleanly in 16:9, 9:16, and 1:1', () => {
    for (const [w, h] of [
      [1920, 1080],
      [1080, 1920],
      [1080, 1080],
    ]) {
      const frame = computeFrameLayout({
        width: w,
        height: h,
        title: 'Elements in continental crust',
        source: 'Source: USGS',
        theme: themes.ledger,
      });
      const layout = layoutWaffle({
        data: CRUST,
        width: frame.plot.width,
        height: frame.plot.height,
        scale: frame.scale,
      });
      expect(layout.cells).toHaveLength(100);
      expect(layout.stacked).toBe(frame.plot.width < frame.plot.height * 1.15);
      expect(layout.groups.reduce((s, g) => s + g.count, 0)).toBe(100);

      for (let c = 0; c < layout.cells.length; c += 1) {
        expect(layout.cells[c].index).toBe(c);
        if (c > 0)
          expect(layout.cells[c].groupIndex).toBeGreaterThanOrEqual(layout.cells[c - 1].groupIndex);
      }

      for (let i = 0; i < layout.groups.length; i += 1) {
        const g = layout.groups[i];
        expect(Math.abs(g.count / 100 - g.share)).toBeLessThan(0.01);
        expect(g.labelFontSize).toBeGreaterThanOrEqual(26);
        expect(g.figureFontSize).toBeGreaterThanOrEqual(26);
        expect(rectsOverlap(layout.gridRect, g.box)).toBe(false);
        if (layout.stacked) {
          expect(g.box.y).toBeGreaterThanOrEqual(layout.gridRect.y + layout.gridRect.height);
        } else {
          expect(g.box.x).toBeGreaterThanOrEqual(layout.gridRect.x + layout.gridRect.width);
        }
        for (let j = i + 1; j < layout.groups.length; j += 1) {
          expect(rectsOverlap(g.box, layout.groups[j].box)).toBe(false);
        }
      }
    }

    expect(layoutWaffle({ data: CRUST, width: 800, height: 800 }).stacked).toBe(true);
    expect(layoutWaffle({ data: CRUST, width: 1200, height: 700 }).stacked).toBe(false);
  });

  it('distinguishes adjacent groups and styles residual buckets neutrally in every theme', () => {
    const layout = layoutWaffle({ data: CRUST, width: 1600, height: 760, highlight: 'Oxygen' });
    expect(layout.groups[5].neutral).toBe(true);
    const eight = Array.from({ length: 8 }, (_, i) => ({ label: `Group ${i + 1}`, value: 10 + i }));
    const eightLayout = layoutWaffle({
      data: eight,
      width: 1600,
      height: 760,
      highlight: 'Group 1',
    });

    for (const name of THEME_NAMES) {
      const crustStyles = resolveWaffleGroupStyles(layout.groups, themes[name], `w-${name}`);
      expect(new Set(crustStyles.map((s) => s.fill)).size).toBe(CRUST.length);
      expect(crustStyles[5].neutral).toBe(true);
      expect(crustStyles[5].fill).not.toBe(crustStyles[1].fill);

      const eightStyles = resolveWaffleGroupStyles(eightLayout.groups, themes[name], `e-${name}`);
      for (let i = 1; i < eightStyles.length; i += 1) {
        expect(eightStyles[i].fill).not.toBe(eightStyles[i - 1].fill);
      }
    }
  });

  it('handles empty, all-zero, and single-group inputs cleanly', () => {
    expect(layoutWaffle({ width: 800, height: 600, data: [] }).cells).toHaveLength(0);
    expect(
      layoutWaffle({ width: 800, height: 600, data: [{ label: 'Zero', value: 0 }] }).cells,
    ).toHaveLength(0);
    const single = layoutWaffle({
      width: 1200,
      height: 600,
      columns: 5,
      rows: 4,
      data: [{ label: 'All', value: 12 }],
    });
    expect(single.cells).toHaveLength(20);
    expect(single.groups[0].count).toBe(20);
  });
});

import { describe, expect, it } from 'vitest';
import { THEME_NAMES, computeFrameLayout, rectsOverlap, themes } from '../../src';
import { contrastRatio, resolveSeriesStyle } from '../../src/charts/palette';
import { layoutTreemap } from '../../src/charts/Treemap.layout';

const CONTINENTS = [
  { label: 'Asia', value: 44.6 },
  { label: 'Africa', value: 30.4 },
  { label: 'North America', value: 24.7 },
  { label: 'South America', value: 17.8 },
  { label: 'Antarctica', value: 14.2 },
  { label: 'Europe', value: 10.2 },
  { label: 'Oceania', value: 8.5 },
];

describe('Treemap layout', () => {
  it('partitions area strictly proportionally without overlap across aspect ratios', () => {
    for (const [w, h] of [
      [1920, 1080],
      [1080, 1920],
      [1080, 1080],
    ]) {
      const frame = computeFrameLayout({
        width: w,
        height: h,
        title: 'Land area by continent',
        source: 'Source: UN Statistics Division',
        theme: themes.broadsheet,
      });
      const layout = layoutTreemap({
        data: CONTINENTS,
        width: frame.plot.width,
        height: frame.plot.height,
        scale: frame.scale,
        suffix: 'M km²',
      });
      const mapArea = layout.mapRect.width * layout.mapRect.height;
      expect(layout.tiles).toHaveLength(CONTINENTS.length);
      for (let i = 0; i < layout.tiles.length; i += 1) {
        const t = layout.tiles[i];
        const ratio = (t.rect.width * t.rect.height) / mapArea;
        expect(ratio).toBeCloseTo(t.value / layout.total, 4);
        expect(t.labelFontSize).toBeGreaterThanOrEqual(26);
        expect(t.valueFontSize).toBeGreaterThanOrEqual(26);
        for (let j = i + 1; j < layout.tiles.length; j += 1) {
          expect(rectsOverlap(t.rect, layout.tiles[j].rect)).toBe(false);
        }
      }
    }
  });

  it('moves tiny tiles to non-overlapping callouts and handles empty/zero/single inputs', () => {
    const skewed = layoutTreemap({
      width: 1776,
      height: 760,
      scale: 1,
      data: [
        { label: 'Dominant', value: 980 },
        { label: 'Tiny A', value: 5 },
        { label: 'Tiny B', value: 4 },
      ],
    });
    expect(skewed.tiles.some((t) => t.labelMode === 'callout')).toBe(true);
    for (let i = 1; i < skewed.callouts.length; i += 1) {
      expect(rectsOverlap(skewed.callouts[i - 1].box, skewed.callouts[i].box)).toBe(false);
    }

    expect(layoutTreemap({ width: 800, height: 400, data: [] }).tiles).toHaveLength(0);
    expect(
      layoutTreemap({ width: 800, height: 400, data: [{ label: 'Zero', value: 0 }] }).tiles,
    ).toHaveLength(0);
    const single = layoutTreemap({ width: 800, height: 400, data: [{ label: 'Only', value: 50 }] });
    expect(single.tiles[0].rect.width).toBeCloseTo(800, 3);
    expect(single.tiles[0].rect.height).toBeCloseTo(400, 3);
  });

  it('guarantees >= 4.5:1 label contrast across all themes and pattern distinction in wire', () => {
    for (const name of THEME_NAMES) {
      const theme = themes[name];
      const wireFills = new Set<string>();
      for (let i = 0; i < 6; i += 1) {
        const st = resolveSeriesStyle(i, i === 0, true, undefined, theme, 't');
        expect(contrastRatio(st.ink, st.rawColor)).toBeGreaterThanOrEqual(4.5);
        if (name === 'wire') wireFills.add(st.fill);
      }
      if (name === 'wire') expect(wireFills.size).toBe(6);
    }
  });
});

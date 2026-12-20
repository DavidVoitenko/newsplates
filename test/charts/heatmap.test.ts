import { describe, expect, it } from 'vitest';
import {
  layoutHeatmap,
  mapValueToBucket,
  resolveHeatmapPalette,
  wcagContrastRatio,
} from '../../src/charts/heatmap.layout';
import { rectsOverlap } from '../../src/core/scale';
import { THEME_NAMES, themes } from '../../src/core/theme';

describe('Heatmap layout and accessibility', () => {
  it('guarantees >= 4.5:1 WCAG text contrast for every bucket across all themes', () => {
    for (const name of THEME_NAMES) {
      const theme = themes[name];
      for (const mode of ['sequential', 'diverging'] as const) {
        const swatches = resolveHeatmapPalette(theme, mode);
        expect(swatches.length).toBeGreaterThanOrEqual(5);
        for (const sw of swatches) {
          const textBg = sw.badgeFill ?? sw.fill;
          expect(wcagContrastRatio(textBg, sw.textColor)).toBeGreaterThanOrEqual(4.5);
        }
      }
    }
  });

  it('encodes wire buckets via patterns and borders rather than yellow shades', () => {
    const wireSeq = resolveHeatmapPalette(themes.wire, 'sequential');
    const wireDiv = resolveHeatmapPalette(themes.wire, 'diverging');
    for (const sw of [...wireSeq, ...wireDiv]) {
      expect([themes.wire.paper, themes.wire.ink]).toContain(sw.fill);
    }
    const seqKeys = new Set(wireSeq.map((s) => `${s.pattern}-${s.insetBorder}`));
    expect(seqKeys.size).toBe(wireSeq.length);
    const divKeys = new Set(wireDiv.map((s) => `${s.pattern}-${s.insetBorder}`));
    expect(divKeys.size).toBe(wireDiv.length);
  });

  it('centers diverging domain symmetrically on zero and handles nulls and aspect ratios', () => {
    const columns = ['0', '1', '2', '3', '4', '5'];
    const rows = [
      { label: '1970s', values: [-0.2, -0.1, 0.0, 0.1, null, 0.2] },
      { label: '2010s', values: [0.6, 0.7, 0.8, 0.9, 1.0, 1.2] },
    ];
    for (const [width, height] of [
      [1776, 760],
      [976, 1500],
      [936, 740],
    ]) {
      const layout = layoutHeatmap({
        width,
        height,
        scale: 1,
        theme: themes.broadsheet,
        columns,
        rows,
        decimals: 1,
      });
      expect(layout.mode).toBe('diverging');
      expect(layout.domainMin).toBeCloseTo(-1.2, 6);
      expect(layout.domainMax).toBeCloseTo(1.2, 6);
      expect(layout.headerFontSize).toBeGreaterThanOrEqual(26);
      expect(layout.cellFontSize).toBeGreaterThanOrEqual(26);
      const zeroBucket = mapValueToBucket(
        0,
        layout.domainMin,
        layout.domainMax,
        'diverging',
        layout.swatches.length,
      );
      expect(zeroBucket).toBe(Math.floor(layout.swatches.length / 2));
      for (let i = 1; i < layout.colHeaders.length; i += 1) {
        expect(rectsOverlap(layout.colHeaders[i - 1].box, layout.colHeaders[i].box)).toBe(false);
      }
      const missingCell = layout.cells.find((c) => c.rowIndex === 0 && c.colIndex === 4);
      expect(missingCell?.value).toBeNull();
      expect(missingCell?.showText).toBe(false);
    }
  });
});

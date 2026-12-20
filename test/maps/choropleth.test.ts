import { describe, expect, it } from 'vitest';
import { rectsOverlap } from '../../src/core/scale';
import { THEME_NAMES, themes } from '../../src/core/theme';
import { contrastRatio, labelPlateColors, resolveCountryKey } from '../../src/maps/atlas';
import { choroplethWirePattern, layoutChoropleth } from '../../src/maps/Choropleth.layout';

describe('Choropleth layout', () => {
  it('resolves ISO-2, ISO-3, numeric codes, and country names', () => {
    expect(resolveCountryKey('US')).toBe('840');
    expect(resolveCountryKey('USA')).toBe('840');
    expect(resolveCountryKey('840')).toBe('840');
    expect(resolveCountryKey('United States')).toBe('840');
    expect(resolveCountryKey('BR')).toBe('076');
    expect(resolveCountryKey('76')).toBe('076');
    expect(resolveCountryKey('Unknownland')).toBeNull();
  });

  it('keeps scale ticks strictly proportional to values and non-overlapping', () => {
    const layout = layoutChoropleth({
      width: 1776,
      height: 760,
      scale: 1,
      steps: 5,
      data: [
        { id: 'RU', value: 17.1 },
        { id: 'CA', value: 9.98 },
        { id: 'BR', value: 8.52 },
        { id: 'DE', value: 0.36 },
      ],
    });
    expect(layout.tickFontSize).toBeGreaterThanOrEqual(26);
    expect(layout.labelFontSize).toBeGreaterThanOrEqual(26);
    const barStart = layout.bins[0].rect.x;
    const barEnd =
      layout.bins[layout.bins.length - 1].rect.x + layout.bins[layout.bins.length - 1].rect.width;
    const span = layout.domain.max - layout.domain.min;
    for (const tick of layout.ticks) {
      const expected = barStart + ((tick.value - layout.domain.min) / span) * (barEnd - barStart);
      expect(tick.position).toBeCloseTo(expected, 5);
    }
    const ru = layout.features.find((f) => f.key === '643');
    const de = layout.features.find((f) => f.key === '276');
    expect(ru?.revealIndex).toBe(0);
    expect(de?.revealIndex).toBe(3);
  });

  it('separates callouts, table, and scale across aspect ratios and themes', () => {
    for (const [width, height] of [
      [1776, 760],
      [976, 1520],
      [936, 760],
    ]) {
      for (const frameStyle of ['top-rule', 'block', 'ruled', 'hairline'] as const) {
        const layout = layoutChoropleth({
          width,
          height,
          scale: 1,
          frameStyle,
          callouts: ['RU', 'CA', 'US', 'BR'],
          data: [
            { id: 'RU', value: 17.1 },
            { id: 'CA', value: 9.98 },
            { id: 'US', value: 9.53 },
            { id: 'BR', value: 8.52 },
            { id: 'AU', value: 7.69 },
          ],
        });
        expect(rectsOverlap(layout.mapRect, layout.scaleRect)).toBe(false);
        if (layout.tableRect) {
          expect(rectsOverlap(layout.mapRect, layout.tableRect)).toBe(false);
          expect(rectsOverlap(layout.scaleRect, layout.tableRect)).toBe(false);
        }
        for (let i = 0; i < layout.callouts.length; i += 1) {
          for (let j = i + 1; j < layout.callouts.length; j += 1) {
            expect(rectsOverlap(layout.callouts[i].box, layout.callouts[j].box)).toBe(false);
          }
        }
      }
    }
  });

  it('distinguishes wire bins by distinct patterns and keeps label contrast >= 4.5:1', () => {
    const patterns = new Set([0, 1, 2, 3, 4].map((i) => choroplethWirePattern(i, 5)));
    expect(patterns.size).toBe(5);
    for (const name of THEME_NAMES) {
      const theme = themes[name];
      const plate = labelPlateColors(theme, true);
      expect(contrastRatio(plate.fg, plate.bg)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(plate.valueFg, plate.bg)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(theme.muted, theme.paper)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('handles negative values, single country, and all zeros safely', () => {
    const neg = layoutChoropleth({
      width: 1400,
      height: 700,
      data: [
        { id: 'US', value: -12 },
        { id: 'DE', value: 8 },
      ],
    });
    expect(neg.domain.min).toBeLessThanOrEqual(-12);
    expect(neg.domain.max).toBeGreaterThanOrEqual(8);

    const zeros = layoutChoropleth({
      width: 1400,
      height: 700,
      data: [
        { id: 'FR', value: 0 },
        { id: 'JP', value: 0 },
      ],
    });
    expect(zeros.domain.max).toBeGreaterThan(zeros.domain.min);
  });
});

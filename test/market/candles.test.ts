import { describe, expect, it } from 'vitest';
import { rectsOverlap } from '../../src/core/scale';
import { THEME_NAMES, themes } from '../../src/core/theme';
import { layoutCandles } from '../../src/market/candles.layout';
import { accessibleInk, contrastRatio, toneTextColor } from '../../src/market/marketTheme';

const SAMPLE = [
  { label: '09:30', open: 100, high: 110, low: 95, close: 108, volume: 200 },
  { label: '10:00', open: 108, high: 115, low: 104, close: 106, volume: 400 },
  { label: '10:30', open: 106, high: 120, low: 105, close: 118, volume: 600 },
  { label: '11:00', open: 118, high: 125, low: 112, close: 114, volume: 300 },
];

describe('Candles layout', () => {
  it('maps prices and volumes proportionally across aspect ratios without overlaps', () => {
    for (const [width, height] of [
      [1776, 760],
      [976, 1580],
      [936, 760],
    ]) {
      const layout = layoutCandles({ candles: SAMPLE, width, height, scale: 1, prefix: '$' });
      expect(layout.tickFontSize).toBeGreaterThanOrEqual(26);
      expect(layout.candles).toHaveLength(4);
      expect(layout.volumeRect).not.toBeNull();
      expect(layout.lastPrice).not.toBeNull();

      // Volume bar height is strictly proportional to volume (400 is 2x 200, 600 is 3x 200).
      const v0 = layout.candles[0].volumeRect!.height;
      const v1 = layout.candles[1].volumeRect!.height;
      const v2 = layout.candles[2].volumeRect!.height;
      expect(v1 / v0).toBeCloseTo(2, 4);
      expect(v2 / v0).toBeCloseTo(3, 4);

      // Price Y is strictly linear: equal price intervals produce equal pixel deltas.
      const dy1 = layout.candles[0].openY - layout.candles[1].openY; // +8
      const dy2 = layout.candles[1].openY - layout.candles[2].closeY; // +10
      expect(dy2 / dy1).toBeCloseTo(10 / 8, 4);

      // No overlaps between price pane, volume pane, last-price box, and X ticks.
      expect(rectsOverlap(layout.priceRect, layout.volumeRect!)).toBe(false);
      expect(rectsOverlap(layout.priceRect, layout.lastPrice!.box)).toBe(false);
      for (let i = 1; i < layout.xTicks.length; i += 1) {
        expect(rectsOverlap(layout.xTicks[i - 1].box, layout.xTicks[i].box)).toBe(false);
      }
    }
  });

  it('handles empty, single, and flat OHLC candles safely', () => {
    const empty = layoutCandles({ candles: [], width: 1200, height: 600 });
    expect(empty.candles).toHaveLength(0);
    expect(empty.lastPrice).toBeNull();

    const flat = layoutCandles({
      candles: [{ label: 'T1', open: 50, high: 50, low: 50, close: 50, volume: 0 }],
      width: 1200,
      height: 600,
    });
    expect(flat.candles).toHaveLength(1);
    expect(Number.isFinite(flat.candles[0].bodyRect.y)).toBe(true);
    expect(flat.candles[0].bodyRect.height).toBeGreaterThan(0);
  });

  it('maintains >= 4.5:1 label contrast in every theme', () => {
    for (const name of THEME_NAMES) {
      const theme = themes[name];
      for (const tone of ['ink', 'muted', 'positive', 'negative', 'accent'] as const) {
        expect(contrastRatio(toneTextColor(theme, tone), theme.paper)).toBeGreaterThanOrEqual(4.5);
      }
      expect(
        contrastRatio(accessibleInk(theme.positive, theme), theme.positive),
      ).toBeGreaterThanOrEqual(4.5);
      expect(
        contrastRatio(accessibleInk(theme.negative, theme), theme.negative),
      ).toBeGreaterThanOrEqual(4.5);
    }
  });
});

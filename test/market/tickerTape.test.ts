import { describe, expect, it } from 'vitest';
import { rectsOverlap } from '../../src/core/scale';
import { layoutTickerTape } from '../../src/market/tickerTape.layout';

const ITEMS = [
  {
    symbol: 'SPX',
    name: 'Large-Cap Index',
    price: 5842.6,
    changePct: 1.14,
    history: [5770, 5790, 5810, 5842.6],
  },
  { symbol: 'NDX', price: 20418.2, changePct: 1.62, history: [20100, 20250, 20418.2] },
  { symbol: 'US10Y', price: 4.18, changePct: -0.95, suffix: '%', history: [4.23, 4.2, 4.18] },
  { symbol: 'GOLD', price: 2648.5, changePct: 0.48, prefix: '$', history: [2634, 2641, 2648.5] },
  { symbol: 'WTI', price: 71.4, changePct: -1.32, prefix: '$', history: [72.5, 71.9, 71.4] },
];

describe('TickerTape layout', () => {
  it('lays out lead quote and tape cells without overlap in 16:9, 9:16, and 1:1', () => {
    for (const [width, height] of [
      [1776, 760],
      [976, 1580],
      [936, 760],
    ]) {
      const layout = layoutTickerTape({ items: ITEMS, featured: 'SPX', width, height, scale: 1 });
      expect(layout.tickFontSize).toBeGreaterThanOrEqual(26);
      expect(layout.lead).not.toBeNull();
      expect(layout.cells).toHaveLength(4);

      const lead = layout.lead!;
      expect(rectsOverlap(lead.symbolBox, lead.priceBox)).toBe(false);
      expect(rectsOverlap(lead.priceBox, lead.deltaBox)).toBe(false);
      if (lead.sparkRect) {
        expect(rectsOverlap(lead.priceBox, lead.sparkRect)).toBe(false);
        expect(rectsOverlap(lead.deltaBox, lead.sparkRect)).toBe(false);
      }

      for (let i = 0; i < layout.cells.length; i += 1) {
        const c = layout.cells[i];
        expect(c.fontSize).toBeGreaterThanOrEqual(26);
        expect(rectsOverlap(c.symbolBox, c.deltaBox)).toBe(false);
        expect(rectsOverlap(c.symbolBox, c.priceBox)).toBe(false);
        expect(rectsOverlap(c.priceBox, c.deltaBox)).toBe(false);
        expect(c.rect.x + c.rect.width).toBeLessThanOrEqual(width + 0.5);
        for (let j = i + 1; j < layout.cells.length; j += 1) {
          expect(rectsOverlap(c.rect, layout.cells[j].rect)).toBe(false);
        }
      }
    }
  });

  it('handles empty and single-item tapes cleanly', () => {
    const empty = layoutTickerTape({ items: [], width: 1200, height: 600 });
    expect(empty.lead).toBeNull();
    expect(empty.cells).toHaveLength(0);

    const single = layoutTickerTape({ items: [ITEMS[0]], width: 1200, height: 600 });
    expect(single.lead?.symbol).toBe('SPX');
    expect(single.cells).toHaveLength(0);
  });
});

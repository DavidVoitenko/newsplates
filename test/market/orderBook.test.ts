import { describe, expect, it } from 'vitest';
import { rectsOverlap } from '../../src/core/scale';
import { layoutOrderBook } from '../../src/market/orderBook.layout';

const BIDS = [
  { price: 100.0, size: 100 },
  { price: 99.5, size: 200 },
  { price: 99.0, size: 300 },
];
const ASKS = [
  { price: 100.5, size: 150 },
  { price: 101.0, size: 150 },
  { price: 101.5, size: 100 },
];

describe('OrderBook layout', () => {
  it('computes shares, spread, and proportional cumulative bar widths across sizes', () => {
    for (const [width, height] of [
      [1776, 760],
      [976, 1580],
      [936, 760],
    ]) {
      const layout = layoutOrderBook({
        bids: BIDS,
        asks: ASKS,
        width,
        height,
        scale: 1,
        pricePrefix: '$',
      });
      expect(layout.fontSize).toBeGreaterThanOrEqual(26);
      expect(layout.bidTotal).toBe(600);
      expect(layout.askTotal).toBe(400);
      expect(layout.bidShare).toBeCloseTo(0.6, 5);
      expect(layout.askShare).toBeCloseTo(0.4, 5);
      expect(layout.spreadText).toContain('0.50');
      expect(layout.mirrored).toBe(width >= 1100);

      // Proportional depth: 600 cum bid must be 1.5x the 400 cum ask bar width.
      const maxBidRow = layout.rows
        .filter((r) => r.side === 'bid')
        .sort((a, b) => b.cumulative - a.cumulative)[0];
      const maxAskRow = layout.rows
        .filter((r) => r.side === 'ask')
        .sort((a, b) => b.cumulative - a.cumulative)[0];
      expect(maxBidRow.barRect.width / maxAskRow.barRect.width).toBeCloseTo(1.5, 4);

      expect(rectsOverlap(layout.bidHeaderBox, layout.askHeaderBox)).toBe(false);
      for (const row of layout.rows) {
        expect(rectsOverlap(row.priceBox, row.sizeBox)).toBe(false);
        expect(row.barRect.x).toBeGreaterThanOrEqual(-0.5);
        expect(row.barRect.x + row.barRect.width).toBeLessThanOrEqual(width + 0.5);
      }
    }
  });

  it('handles zero sizes and empty sides without NaN', () => {
    const empty = layoutOrderBook({ bids: [], asks: [], width: 1200, height: 600 });
    expect(empty.bidShare).toBe(0.5);
    expect(empty.rows).toHaveLength(0);

    const zeroed = layoutOrderBook({
      bids: [{ price: 50, size: 0 }],
      asks: [{ price: 51, size: 0 }],
      width: 960,
      height: 760,
    });
    expect(zeroed.bidShare).toBe(0.5);
    expect(Number.isFinite(zeroed.rows[0].barRect.width)).toBe(true);
  });
});

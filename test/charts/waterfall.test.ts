import { describe, expect, it } from 'vitest';
import { computeFrameLayout, rectsOverlap, themes } from '../../src';
import { layoutWaterfall, type WaterfallStep } from '../../src/charts/Waterfall.layout';

const bridge: WaterfallStep[] = [
  { label: 'Opening', value: 420, kind: 'total' },
  { label: 'Farebox', value: 85 },
  { label: 'Grants', value: 60 },
  { label: 'Fleet', value: -110 },
  { label: 'Energy', value: -45 },
  { label: 'Signals', value: -70 },
  { label: 'Closing', kind: 'total' },
];

describe('Waterfall layout', () => {
  it('computes cumulative totals, proportional heights, and bridge connectors accurately', () => {
    const layout = layoutWaterfall({
      steps: bridge,
      width: 1700,
      height: 700,
      prefix: '$',
      suffix: 'M',
    });
    expect(layout.bars).toHaveLength(7);
    expect(layout.bars[6].value).toBe(340);
    expect(layout.bars[6].base).toBe(0);
    expect(layout.bars[6].top).toBe(340);

    // Connector from bar i sits at bar i's running top.
    expect(layout.connectors).toHaveLength(6);
    for (let i = 0; i < layout.connectors.length; i += 1) {
      expect(layout.connectors[i].y).toBeCloseTo(layout.bars[i].topY, 4);
    }

    // Proportional heights: +85 delta vs -110 delta matches exact ratio 85/110.
    expect(layout.bars[1].barRect.height / layout.bars[3].barRect.height).toBeCloseTo(85 / 110, 4);
  });

  it('keeps value and category labels non-overlapping across 16:9, 9:16, and 1:1', () => {
    for (const [w, h] of [
      [1920, 1080],
      [1080, 1920],
      [1080, 1080],
    ]) {
      const frame = computeFrameLayout({
        width: w,
        height: h,
        title: 'Bridge',
        theme: themes.night,
      });
      const layout = layoutWaterfall({
        steps: bridge,
        width: frame.plot.width,
        height: frame.plot.height,
        scale: frame.scale,
      });
      for (let i = 0; i < layout.bars.length; i += 1) {
        const a = layout.bars[i];
        expect(a.valueFontSize).toBeGreaterThanOrEqual(26);
        expect(a.categoryFontSize).toBeGreaterThanOrEqual(26);
        expect(a.valueBox.x + a.valueBox.width).toBeLessThanOrEqual(layout.width + 0.5);
        for (let j = i + 1; j < layout.bars.length; j += 1) {
          expect(rectsOverlap(a.valueBox, layout.bars[j].valueBox)).toBe(false);
          expect(rectsOverlap(a.categoryBox, layout.bars[j].categoryBox)).toBe(false);
        }
      }
    }
  });

  it('handles negative zero-crossing swings and all-zero deltas safely', () => {
    const swing = layoutWaterfall({
      steps: [
        { label: 'Start', value: 30, kind: 'total' },
        { label: 'Drop', value: -80 },
        { label: 'Flat', value: 0 },
        { label: 'End', kind: 'total' },
      ],
      width: 1200,
      height: 500,
    });
    expect(swing.bars[3].value).toBe(-50);
    expect(swing.bars[2].barRect.height).toBe(0);
    expect(swing.bars[3].barRect.y).toBeCloseTo(swing.zeroY, 4);
  });
});

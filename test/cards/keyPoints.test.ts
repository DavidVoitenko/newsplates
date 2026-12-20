import { describe, expect, it } from 'vitest';
import { computeFrameLayout, rectsOverlap, themes } from '../../src';
import { layoutKeyPoints } from '../../src/cards/keyPoints.layout';

describe('KeyPoints layout', () => {
  const points = [
    {
      label: 'Strong nuclear force',
      note: 'Binds quarks inside nucleons.',
      metric: '10⁻¹⁵ m',
      highlight: true,
    },
    { label: 'Electromagnetism', note: 'Acts between charged particles.', metric: 'Infinite' },
    { label: 'Weak nuclear force', note: 'Mediates radioactive beta decay.', metric: '10⁻¹⁸ m' },
    { label: 'Gravitation', note: 'Shapes cosmic structure via spacetime.', metric: 'Infinite' },
  ];

  it('keeps rows, indices, text, and metrics non-overlapping across 16:9, 9:16, 1:1', () => {
    for (const [w, h] of [
      [1920, 1080],
      [1080, 1920],
      [1080, 1080],
    ]) {
      const frame = computeFrameLayout({
        width: w,
        height: h,
        title: 'Four fundamental interactions',
        theme: themes.broadsheet,
      });
      const layout = layoutKeyPoints({
        points,
        width: frame.plot.width,
        height: frame.plot.height,
        scale: frame.scale,
      });
      expect(layout.rows).toHaveLength(4);
      expect(layout.rows[0].highlighted).toBe(true);
      for (let i = 0; i < layout.rows.length; i += 1) {
        const row = layout.rows[i];
        expect(row.labelFontSize).toBeGreaterThanOrEqual(26);
        expect(row.noteFontSize).toBeGreaterThanOrEqual(26);
        expect(rectsOverlap(row.indexBox, row.labelBox)).toBe(false);
        expect(rectsOverlap(row.labelBox, row.noteBox!)).toBe(false);
        expect(rectsOverlap(row.labelBox, row.metricBox!)).toBe(false);
        if (i > 0) expect(rectsOverlap(layout.rows[i - 1].rowBox, row.rowBox)).toBe(false);
      }
    }
  });

  it('switches to a two-column grid for dense lists in landscape without overlap', () => {
    const dense = Array.from({ length: 6 }, (_, i) => ({
      label: `Takeaway item ${i + 1}`,
      note: 'Concise supporting observation for the briefing.',
    }));
    const layout = layoutKeyPoints({ points: dense, width: 1776, height: 740, scale: 1 });
    expect(layout.columns).toBe(2);
    for (let i = 0; i < layout.rows.length; i += 1) {
      for (let j = i + 1; j < layout.rows.length; j += 1) {
        expect(rectsOverlap(layout.rows[i].rowBox, layout.rows[j].rowBox)).toBe(false);
      }
    }
    expect(layoutKeyPoints({ points: [], width: 1200, height: 600 }).rows).toHaveLength(0);
  });
});

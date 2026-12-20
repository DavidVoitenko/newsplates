import { describe, expect, it } from 'vitest';
import { computeFrameLayout, rectsOverlap, themes } from '../../src';
import { layoutSankey } from '../../src/charts/Sankey.layout';

const BUDGET_NODES = [
  { id: 'solar', label: 'Solar input' },
  { id: 'atmos', label: 'Clouds & air' },
  { id: 'surface', label: 'Earth surface' },
  { id: 'reflected', label: 'Reflected' },
  { id: 'absorbed', label: 'Absorbed heat' },
];

const BUDGET_LINKS = [
  { source: 'solar', target: 'atmos', value: 154 },
  { source: 'solar', target: 'surface', value: 186 },
  { source: 'atmos', target: 'reflected', value: 77 },
  { source: 'atmos', target: 'absorbed', value: 77 },
  { source: 'surface', target: 'reflected', value: 23 },
  { source: 'surface', target: 'absorbed', value: 163 },
];

describe('Sankey layout', () => {
  it('lays out multi-stage flows with proportional node heights and non-overlapping labels', () => {
    for (const [w, h] of [
      [1920, 1080],
      [1080, 1920],
      [1080, 1080],
    ]) {
      const frame = computeFrameLayout({
        width: w,
        height: h,
        title: 'Earth solar energy budget',
        source: 'Source: NASA Earth Observatory',
        theme: themes.broadsheet,
      });
      const layout = layoutSankey({
        nodes: BUDGET_NODES,
        links: BUDGET_LINKS,
        width: frame.plot.width,
        height: frame.plot.height,
        scale: frame.scale,
        suffix: ' W/m²',
      });
      expect(layout.columnCount).toBe(3);
      expect(layout.nodes).toHaveLength(5);
      expect(layout.links).toHaveLength(6);

      const ratios = layout.nodes.map((n) => n.rect.height / n.value);
      for (const r of ratios) {
        expect(r).toBeCloseTo(ratios[0], 3);
      }

      for (const node of layout.nodes) {
        expect(node.fontSize).toBeGreaterThanOrEqual(26);
        expect(node.valueFontSize).toBeGreaterThanOrEqual(26);
        expect(node.labelBox.x).toBeGreaterThanOrEqual(0);
        expect(node.labelBox.x + node.labelBox.width).toBeLessThanOrEqual(layout.width + 0.5);
      }
      for (let col = 0; col < layout.columnCount; col += 1) {
        const colNodes = layout.nodes.filter((n) => n.column === col);
        for (let i = 0; i < colNodes.length; i += 1) {
          for (let j = i + 1; j < colNodes.length; j += 1) {
            expect(rectsOverlap(colNodes[i].labelBox, colNodes[j].labelBox)).toBe(false);
          }
        }
      }
    }
  });

  it('drops cycles, non-positive links, and empty graphs safely without throwing', () => {
    const cyclic = layoutSankey({
      width: 1200,
      height: 600,
      nodes: [{ id: 'a' }, { id: 'b' }, { id: 'c' }],
      links: [
        { source: 'a', target: 'b', value: 40 },
        { source: 'b', target: 'c', value: 30 },
        { source: 'c', target: 'a', value: 10 },
        { source: 'a', target: 'c', value: -5 },
      ],
    });
    expect(cyclic.links).toHaveLength(2);
    expect(cyclic.nodes.every((n) => Number.isFinite(n.rect.y))).toBe(true);

    const empty = layoutSankey({ width: 800, height: 500, nodes: [], links: [] });
    expect(empty.nodes).toHaveLength(0);
    expect(empty.links).toHaveLength(0);
  });
});

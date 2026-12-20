import { describe, expect, it } from 'vitest';
import { computeFrameLayout, rectsOverlap, themes } from '../../src';
import { layoutStackedArea } from '../../src/charts/StackedArea.layout';

const LABELS = ['2019', '2020', '2021', '2022', '2023', '2024'];
const SERIES = [
  { label: 'Hydro', values: [42, 43, 44, 43, 45, 46] },
  { label: 'Wind', values: [18, 22, 28, 34, 40, 48] },
  { label: 'Solar', values: [8, 11, 15, 21, 29, 38] },
  { label: 'Geothermal', values: [4, 4, 5, 5, 6, 6] },
];

describe('StackedArea layout', () => {
  it('keeps y-axis strictly proportional from zero and prevents direct-label collisions', () => {
    for (const [w, h] of [
      [1920, 1080],
      [1080, 1920],
      [1080, 1080],
    ]) {
      const frame = computeFrameLayout({
        width: w,
        height: h,
        title: 'Regional power mix',
        source: 'Sample data',
        theme: themes.broadsheet,
      });
      const layout = layoutStackedArea({
        labels: LABELS,
        series: SERIES,
        width: frame.plot.width,
        height: frame.plot.height,
        scale: frame.scale,
        suffix: ' TWh',
      });
      expect(layout.yTicks[0].value).toBe(0);
      expect(layout.tickFontSize).toBeGreaterThanOrEqual(26);
      const topTick = layout.yTicks[layout.yTicks.length - 1];
      const pxPerUnit = (layout.yTicks[0].position - topTick.position) / topTick.value;
      for (const tick of layout.yTicks) {
        expect(layout.yTicks[0].position - tick.position).toBeCloseTo(tick.value * pxPerUnit, 4);
      }

      expect(layout.directLabels).toHaveLength(SERIES.length);
      for (let i = 0; i < layout.directLabels.length; i += 1) {
        const a = layout.directLabels[i];
        expect(a.fontSize).toBeGreaterThanOrEqual(26);
        expect(a.valueFontSize).toBeGreaterThanOrEqual(26);
        expect(a.box.x + a.box.width).toBeLessThanOrEqual(layout.width + 0.5);
        for (let j = i + 1; j < layout.directLabels.length; j += 1) {
          expect(rectsOverlap(a.box, layout.directLabels[j].box)).toBe(false);
        }
      }
      for (let i = 1; i < layout.xTicks.length; i += 1) {
        expect(rectsOverlap(layout.xTicks[i - 1].box, layout.xTicks[i].box)).toBe(false);
      }
    }
  });

  it('supports percent mode, atomic null gaps, single point, and long labels', () => {
    const pct = layoutStackedArea({
      width: 1600,
      height: 700,
      mode: 'percent',
      labels: ['Q1', 'Q2', 'Q3', 'Q4'],
      series: [
        { label: 'Electroencephalographically', values: [30, null, 40, 50] },
        { label: 'Secondary', values: [70, 50, 60, 50] },
      ],
    });
    expect(pct.yTicks[pct.yTicks.length - 1].value).toBe(100);
    expect(pct.bands[0].runs).toHaveLength(2);
    expect(pct.bands[1].runs).toHaveLength(2);

    const single = layoutStackedArea({
      width: 1200,
      height: 600,
      labels: ['2024'],
      series: [{ label: 'Only', values: [25] }],
    });
    expect(single.directLabels).toHaveLength(1);
    expect(Number.isFinite(single.directLabels[0].box.x)).toBe(true);
  });
});

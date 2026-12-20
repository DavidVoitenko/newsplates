import { describe, expect, it } from 'vitest';
import {
  computeFrameLayout,
  layoutBarChart,
  layoutLineChart,
  measureTextWidth,
  rectsOverlap,
  themes,
} from '../src';

describe('Frame layout', () => {
  it('separates header, plot, and footer across aspect ratios', () => {
    for (const [width, height] of [
      [1920, 1080],
      [1080, 1920],
      [1080, 1080],
    ]) {
      const layout = computeFrameLayout({
        width,
        height,
        title: 'Surface gravity across the Solar System',
        subtitle: 'Equatorial acceleration in m/s²',
        source: 'Source: NASA Planetary Fact Sheet',
        theme: themes.broadsheet,
      });
      expect(rectsOverlap(layout.header, layout.plot)).toBe(false);
      expect(rectsOverlap(layout.plot, layout.footer)).toBe(false);
      expect(layout.plot.height).toBeGreaterThan(200);
      if (width === 1920 && height === 1080) {
        expect(layout.headline.titleFontSize).toBeGreaterThanOrEqual(64);
        expect(layout.headline.titleFontSize).toBeLessThanOrEqual(96);
      }
    }
  });
});

describe('BarChart layout', () => {
  it('keeps labels and values non-overlapping and >= 26px at 1080p', () => {
    const layout = layoutBarChart({
      width: 1776,
      height: 760,
      scale: 1,
      highlight: 'Earth',
      suffix: ' m/s²',
      data: [
        { label: 'Jupiter', value: 24.8 },
        { label: 'Earth', value: 9.8 },
        { label: 'Mars', value: 3.7 },
        { label: 'Pluto', value: 0.6 },
      ],
    });
    expect(layout.tickFontSize).toBeGreaterThanOrEqual(26);
    expect(layout.rows.filter((r) => r.highlighted)).toHaveLength(1);
    for (let i = 0; i < layout.rows.length; i += 1) {
      const row = layout.rows[i];
      expect(row.labelFontSize).toBeGreaterThanOrEqual(26);
      expect(row.valueFontSize).toBeGreaterThanOrEqual(26);
      expect(rectsOverlap(row.labelBox, row.valueBox)).toBe(false);
      expect(row.labelBox.x + row.labelBox.width).toBeLessThanOrEqual(layout.width + 0.5);
      expect(row.valueBox.x + row.valueBox.width).toBeLessThanOrEqual(layout.width + 0.5);
      if (i > 0) {
        expect(rectsOverlap(layout.rows[i - 1].barRect, row.barRect)).toBe(false);
      }
    }
  });

  it('fits long single-word bar labels without clipping outside the plot', () => {
    const layout = layoutBarChart({
      width: 900,
      height: 600,
      scale: 1,
      data: [
        { label: 'Psychoneuroimmunology', value: 95 },
        { label: 'Electroencephalographically', value: 12 },
      ],
    });
    for (const row of layout.rows) {
      expect(rectsOverlap(row.labelBox, row.valueBox)).toBe(false);
      expect(measureTextWidth(row.labelText, row.labelFontSize, 'text')).toBeLessThanOrEqual(
        row.labelBox.width + 1,
      );
      expect(row.labelBox.x).toBeGreaterThanOrEqual(0);
      expect(row.labelBox.x + row.labelBox.width).toBeLessThanOrEqual(layout.width + 0.5);
    }
  });

  it('handles negative values, single point, and all zeros', () => {
    const neg = layoutBarChart({
      width: 1400,
      height: 500,
      scale: 1,
      data: [
        { label: 'Gain', value: 18 },
        { label: 'Loss', value: -24 },
        { label: 'Flat', value: 0 },
      ],
    });
    expect(neg.rows[0].barRect.x).toBeCloseTo(neg.zeroX, 5);
    expect(neg.rows[1].barRect.x + neg.rows[1].barRect.width).toBeCloseTo(neg.zeroX, 5);
    expect(neg.rows[1].valueText.startsWith('−')).toBe(true);
    for (const row of neg.rows) {
      expect(rectsOverlap(row.labelBox, row.valueBox)).toBe(false);
    }

    const single = layoutBarChart({
      width: 1200,
      height: 400,
      data: [{ label: 'Only', value: 42 }],
    });
    expect(single.rows).toHaveLength(1);
    expect(single.rows[0].barRect.width).toBeGreaterThan(0);

    const zeros = layoutBarChart({
      width: 1200,
      height: 400,
      data: [
        { label: 'Alpha', value: 0 },
        { label: 'Beta', value: 0 },
      ],
    });
    for (const row of zeros.rows) {
      expect(Number.isFinite(row.barRect.x)).toBe(true);
      expect(row.barRect.width).toBe(0);
      expect(rectsOverlap(row.labelBox, row.valueBox)).toBe(false);
    }
  });
});

describe('LineChart layout', () => {
  it('separates colliding direct end labels and dense events without overlap', () => {
    const layout = layoutLineChart({
      width: 1776,
      height: 760,
      scale: 1,
      labels: ['2018', '2019', '2020', '2021', '2022'],
      events: [
        { index: 2, label: 'Policy shift' },
        { index: 2, label: 'Supply shock' },
      ],
      series: [
        { label: 'North Atlantic', values: [10, 12, 14, 15, 16.0] },
        { label: 'Pacific Basin', values: [8, 11, 13, 15.2, 16.0] },
        { label: 'Indian Ocean', values: [6, 9, 12, 15.4, 16.0] },
        { label: 'Southern Ocean', values: [5, 8, 11, 15.6, 16.0] },
        { label: 'Electroencephalographically', values: [4, 7, 10, 15.8, 16.0] },
      ],
    });
    expect(layout.endLabels).toHaveLength(5);
    for (let i = 0; i < layout.endLabels.length; i += 1) {
      const a = layout.endLabels[i];
      expect(a.fontSize).toBeGreaterThanOrEqual(26);
      expect(a.box.x + a.box.width).toBeLessThanOrEqual(layout.width + 0.5);
      for (let j = i + 1; j < layout.endLabels.length; j += 1) {
        expect(rectsOverlap(a.box, layout.endLabels[j].box)).toBe(false);
      }
    }
    expect(rectsOverlap(layout.events[0].box, layout.events[1].box)).toBe(false);
    for (let i = 1; i < layout.xTicks.length; i += 1) {
      expect(rectsOverlap(layout.xTicks[i - 1].box, layout.xTicks[i].box)).toBe(false);
    }
  });

  it('handles negative values, single point, null gaps, and all zeros', () => {
    const neg = layoutLineChart({
      width: 1600,
      height: 700,
      labels: ['Q1', 'Q2', 'Q3', 'Q4'],
      series: [{ label: 'Balance', values: [-12, -4, null, 8] }],
    });
    expect(neg.zeroY).not.toBeNull();
    expect(neg.series[0].segments).toHaveLength(2);
    expect(neg.series[0].endValue).toBe(8);

    const single = layoutLineChart({
      width: 1600,
      height: 700,
      labels: ['2025'],
      series: [{ label: 'Single', values: [15] }],
    });
    expect(single.series[0].endPoint).not.toBeNull();
    expect(Number.isFinite(single.series[0].endPoint?.x)).toBe(true);
    expect(Number.isFinite(single.series[0].endPoint?.y)).toBe(true);

    const zeros = layoutLineChart({
      width: 1600,
      height: 700,
      labels: ['A', 'B', 'C'],
      series: [
        { label: 'Series A', values: [0, 0, 0] },
        { label: 'Series B', values: [0, 0, 0] },
      ],
    });
    expect(zeros.zeroY).not.toBeNull();
    expect(rectsOverlap(zeros.endLabels[0].box, zeros.endLabels[1].box)).toBe(false);
  });
});

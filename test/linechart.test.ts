import { describe, expect, it } from 'vitest';
import { THEME_NAMES, rectsOverlap, themes } from '../src';
import {
  contrastRatio,
  layoutLineChart,
  resolveLineChromeColors,
  resolveLineSeriesStyle,
} from '../src/charts/LineChart.layout';

describe('LineChart numeric vs categorical X scale', () => {
  it('positions uneven numeric years proportionally and chooses round axis ticks', () => {
    const years = ['1900', '1920', '1940', '1960', '1980', '2000', '2010', '2020', '2024'];
    const layout = layoutLineChart({
      width: 1776,
      height: 760,
      scale: 1,
      labels: years,
      series: [
        { label: 'Global mean', values: [-0.16, -0.27, 0.1, 0.0, 0.18, 0.44, 0.68, 0.98, 1.28] },
      ],
    });

    expect(layout.xMode).toBe('numeric');
    const pts = layout.series[0].segments[0];
    expect(pts).toHaveLength(years.length);

    const spanX = pts[pts.length - 1].x - pts[0].x;
    expect(spanX).toBeCloseTo(layout.chartRect.width, 4);
    expect((pts[3].x - pts[0].x) / spanX).toBeCloseTo((1960 - 1900) / (2024 - 1900), 4);
    expect((pts[7].x - pts[5].x) / (pts[5].x - pts[0].x)).toBeCloseTo(20 / 100, 4);
    expect((pts[8].x - pts[7].x) / (pts[7].x - pts[6].x)).toBeCloseTo(4 / 10, 4);

    expect(layout.xTicks.length).toBeGreaterThanOrEqual(4);
    const tickValues = layout.xTicks.map((t) => t.value ?? Number.NaN);
    expect(tickValues.every(Number.isFinite)).toBe(true);
    const step = tickValues[1] - tickValues[0];
    expect(step).toBeGreaterThan(0);
    for (let i = 0; i < layout.xTicks.length; i += 1) {
      expect(layout.xTicks[i].label.includes(',')).toBe(false);
      expect(tickValues[i] % step).toBe(0);
      expect(tickValues[i]).toBeGreaterThanOrEqual(1900);
      expect(tickValues[i]).toBeLessThanOrEqual(2024);
      if (i > 0) {
        expect(tickValues[i] - tickValues[i - 1]).toBe(step);
        expect(rectsOverlap(layout.xTicks[i - 1].box, layout.xTicks[i].box)).toBe(false);
      }
    }
  });

  it('produces clean non-overlapping round ticks for dense 1880-2024 annual series', () => {
    const years = Array.from({ length: 145 }, (_, i) => 1880 + i);
    const values = years.map((y) => (y - 1950) * 0.01);
    for (const width of [1776, 900]) {
      const layout = layoutLineChart({
        width,
        height: 760,
        scale: width < 1000 ? 0.85 : 1,
        labels: years,
        series: [{ label: 'Annual mean', values }],
      });
      expect(layout.xMode).toBe('numeric');
      expect(layout.xTicks.length).toBeGreaterThanOrEqual(3);
      expect(layout.xTicks.length).toBeLessThanOrEqual(8);
      for (let i = 1; i < layout.xTicks.length; i += 1) {
        expect(rectsOverlap(layout.xTicks[i - 1].box, layout.xTicks[i].box)).toBe(false);
      }
    }
  });

  it('keeps equal horizontal steps for categorical labels', () => {
    const layout = layoutLineChart({
      width: 1600,
      height: 700,
      labels: ['Q1', 'Q2', 'Q3', 'Q4'],
      series: [{ label: 'Output', values: [10, 14, 12, 18] }],
    });
    expect(layout.xMode).toBe('category');
    const pts = layout.series[0].segments[0];
    const step0 = pts[1].x - pts[0].x;
    expect(pts[2].x - pts[1].x).toBeCloseTo(step0, 4);
    expect(pts[3].x - pts[2].x).toBeCloseTo(step0, 4);
  });
});

describe('LineChart theme styling and WCAG contrast', () => {
  it('draws wire secondary lines in black with distinct thickness and dashes', () => {
    const wire = themes.wire;
    const primary = resolveLineSeriesStyle(
      { index: 0, secondaryIndex: -1, highlighted: true },
      true,
      wire,
      1,
    );
    const sec0 = resolveLineSeriesStyle(
      { index: 1, secondaryIndex: 0, highlighted: false },
      true,
      wire,
      1,
    );
    const sec1 = resolveLineSeriesStyle(
      { index: 2, secondaryIndex: 1, highlighted: false },
      true,
      wire,
      1,
    );

    expect(primary.stroke).toBe(wire.ink);
    expect(sec0.stroke).toBe(wire.ink);
    expect(sec1.stroke).toBe(wire.ink);
    expect(primary.lineOpacity).toBe(1);
    expect(sec0.lineOpacity).toBe(1);
    expect(sec1.lineOpacity).toBe(1);
    expect(primary.strokeDasharray).toBeUndefined();
    expect(sec0.strokeDasharray).toBeTruthy();
    expect(sec1.strokeDasharray).toBeTruthy();
    expect(sec0.strokeDasharray).not.toBe(sec1.strokeDasharray);
    expect(primary.strokeWidth).toBeGreaterThan(sec0.strokeWidth);
    expect(primary.strokeWidth).toBeGreaterThan(sec1.strokeWidth);
    expect(contrastRatio(sec0.nameColor, wire.paper)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(sec1.valueColor, wire.paper)).toBeGreaterThanOrEqual(4.5);
  });

  it('maintains >= 4.5:1 label contrast across all themes, all series, and chrome', () => {
    for (const themeName of THEME_NAMES) {
      const theme = themes[themeName];
      const chrome = resolveLineChromeColors(theme);
      expect(contrastRatio(chrome.xTickColor, theme.paper)).toBeGreaterThanOrEqual(4.5);
      expect(
        contrastRatio(chrome.bandLabelColor, chrome.bandLabelBg ?? theme.paper),
      ).toBeGreaterThanOrEqual(4.5);
      expect(
        contrastRatio(chrome.eventLabelColor, chrome.eventTagBg ?? theme.paper),
      ).toBeGreaterThanOrEqual(4.5);

      for (const hasHighlight of [false, true]) {
        const seriesCount = Math.max(theme.series.length, 5);
        for (let i = 0; i < seriesCount; i += 1) {
          const highlighted = hasHighlight && i === 0;
          const secondaryIndex = highlighted ? -1 : hasHighlight ? i - 1 : i;
          const styled = resolveLineSeriesStyle(
            { index: i, secondaryIndex, highlighted },
            hasHighlight,
            theme,
            1,
          );
          expect(contrastRatio(styled.nameColor, theme.paper)).toBeGreaterThanOrEqual(4.5);
          expect(contrastRatio(styled.valueColor, theme.paper)).toBeGreaterThanOrEqual(4.5);
        }
      }

      for (const rawColor of [...theme.series, '#856E00', '#999999']) {
        const custom = resolveLineSeriesStyle(
          { index: 1, secondaryIndex: 0, highlighted: false, color: rawColor },
          true,
          theme,
          1,
        );
        expect(contrastRatio(custom.nameColor, theme.paper)).toBeGreaterThanOrEqual(4.5);
        expect(contrastRatio(custom.valueColor, theme.paper)).toBeGreaterThanOrEqual(4.5);
      }
    }
  });
});

describe('LineChart period band', () => {
  it('places a shaded period band proportionally on numeric years with a non-overlapping header', () => {
    const years = Array.from({ length: 145 }, (_, i) => 1880 + i);
    const layout = layoutLineChart({
      width: 1776,
      height: 760,
      scale: 1,
      labels: years,
      band: { from: 1951, to: 1980, label: '1951–1980 baseline' },
      events: [{ x: 1965, label: 'Mid-century reference' }],
      series: [{ label: 'Global mean', values: years.map((y) => (y - 1965) * 0.01) }],
    });

    expect(layout.band).not.toBeNull();
    const band = layout.band!;
    const pts = layout.series[0].segments[0];
    expect(band.x).toBeCloseTo(pts[1951 - 1880].x, 4);
    expect(band.x + band.width).toBeCloseTo(pts[1980 - 1880].x, 4);
    expect(band.y).toBe(layout.chartRect.y);
    expect(band.height).toBe(layout.chartRect.height);
    expect(band.labelFontSize).toBeGreaterThanOrEqual(26);
    expect(band.labelBox).not.toBeNull();
    expect(rectsOverlap(band.labelBox!, layout.chartRect)).toBe(false);
    expect(rectsOverlap(band.labelBox!, layout.events[0].box)).toBe(false);
    expect(band.labelBox!.x).toBeGreaterThanOrEqual(layout.chartRect.x - 0.5);
    expect(band.labelBox!.x + band.labelBox!.width).toBeLessThanOrEqual(
      layout.chartRect.x + layout.chartRect.width + 0.5,
    );
  });

  it('supports period bands on categorical axes by label name', () => {
    const layout = layoutLineChart({
      width: 1600,
      height: 700,
      labels: ['Q1', 'Q2', 'Q3', 'Q4'],
      band: { from: 'Q2', to: 'Q3', label: 'Mid-year' },
      series: [{ label: 'Revenue', values: [20, 30, 35, 40] }],
    });
    expect(layout.band).not.toBeNull();
    const pts = layout.series[0].segments[0];
    expect(layout.band!.x).toBeCloseTo(pts[1].x, 4);
    expect(layout.band!.x + layout.band!.width).toBeCloseTo(pts[2].x, 4);
  });
});

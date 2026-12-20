import { describe, expect, it } from 'vitest';
import { computeFrameLayout, rectsOverlap, themes } from '../../src';
import { layoutSlopeChart } from '../../src/charts/SlopeChart.layout';

const collidingData = [
  { label: 'Northport', start: 20, end: 36, highlight: true },
  { label: 'Riverbend', start: 20, end: 36 },
  { label: 'Westgate', start: 20, end: 36 },
  { label: 'Electroencephalographically', start: 10, end: 5 },
];

describe('SlopeChart layout', () => {
  it('resolves colliding left and right labels without overlap across aspect ratios', () => {
    for (const [w, h] of [
      [1920, 1080],
      [1080, 1920],
      [1080, 1080],
    ]) {
      const frame = computeFrameLayout({
        width: w,
        height: h,
        title: 'Slopes',
        theme: themes.broadsheet,
      });
      const layout = layoutSlopeChart({
        data: collidingData,
        leftLabel: '2015',
        rightLabel: '2025',
        width: frame.plot.width,
        height: frame.plot.height,
        scale: frame.scale,
        suffix: '%',
      });
      expect(layout.rightX - layout.leftX).toBeGreaterThan(layout.width * 0.23);
      expect(rectsOverlap(layout.leftHeaderBox, layout.rightHeaderBox)).toBe(false);

      for (let i = 0; i < layout.rows.length; i += 1) {
        const a = layout.rows[i];
        expect(a.leftLabel.fontSize).toBeGreaterThanOrEqual(26);
        expect(a.rightLabel.fontSize).toBeGreaterThanOrEqual(26);
        expect(a.leftLabel.box.x).toBeGreaterThanOrEqual(-0.5);
        expect(a.rightLabel.box.x + a.rightLabel.box.width).toBeLessThanOrEqual(layout.width + 0.5);
        for (let j = i + 1; j < layout.rows.length; j += 1) {
          expect(rectsOverlap(a.leftLabel.box, layout.rows[j].leftLabel.box)).toBe(false);
          expect(rectsOverlap(a.rightLabel.box, layout.rows[j].rightLabel.box)).toBe(false);
        }
      }
      expect(layout.rows.some((r) => r.rightLabel.leaderPath !== null)).toBe(true);
    }
  });

  it('positions dots proportionally to values and handles negative and zero inputs', () => {
    const layout = layoutSlopeChart({
      data: [
        { label: 'Low', start: -10, end: 0 },
        { label: 'Mid', start: 0, end: 10 },
        { label: 'High', start: 10, end: 20 },
      ],
      leftLabel: 'Before',
      rightLabel: 'After',
      width: 1600,
      height: 700,
    });
    const dy1 = layout.rows[0].startPoint.y - layout.rows[1].startPoint.y;
    const dy2 = layout.rows[1].startPoint.y - layout.rows[2].startPoint.y;
    expect(dy1).toBeCloseTo(dy2, 4);
    expect(dy1).toBeGreaterThan(0);

    const zeros = layoutSlopeChart({
      data: [{ label: 'Flat', start: 0, end: 0 }],
      leftLabel: 'A',
      rightLabel: 'B',
      width: 1000,
      height: 500,
    });
    expect(Number.isFinite(zeros.rows[0].startPoint.y)).toBe(true);
    expect(zeros.rows[0].startPoint.y).toBeCloseTo(zeros.rows[0].endPoint.y, 4);
  });
});

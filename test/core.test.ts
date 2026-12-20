import { describe, expect, it } from 'vitest';
import {
  THEME_NAMES,
  computeDomain,
  contrastInk,
  envelopeOpacity,
  fitText,
  formatNumber,
  linearScale,
  measureTextWidth,
  rectsOverlap,
  resolveTheme,
  resolveVerticalLabels,
  revealProgress,
  themes,
  wrapText,
} from '../src';

describe('themes', () => {
  it('defines four structurally distinct newsroom themes', () => {
    const frames = new Set(THEME_NAMES.map((name) => themes[name].frame));
    expect(frames.size).toBe(4);
    expect(resolveTheme('broadsheet').paper).toBe('#E8E9E6');
    expect(resolveTheme('wire').paper).toBe('#FFD21F');
    expect(resolveTheme('ledger').paper).toBe('#E6ECEF');
    expect(resolveTheme('night').paper).toBe('#101513');
  });

  it('chooses readable contrast ink on dark and light marks', () => {
    expect(contrastInk('#D7261E', themes.broadsheet)).toBe('#F8F8F5');
    expect(contrastInk('#E8E9E6', themes.broadsheet)).toBe('#111111');
    expect(contrastInk('#0E0E0E', themes.wire)).toBe('#FFD21F');
  });
});

describe('text layout and collision resolution', () => {
  it('spreads identical targets vertically without overlap inside bounds', () => {
    const slots = resolveVerticalLabels(
      [
        { id: 'a', target: 200, size: 48 },
        { id: 'b', target: 200, size: 48 },
        { id: 'c', target: 200, size: 48 },
        { id: 'd', target: 205, size: 48 },
        { id: 'e', target: 205, size: 48 },
      ],
      40,
      500,
      10,
    );
    expect(slots).toHaveLength(5);
    for (let i = 0; i < slots.length; i += 1) {
      expect(slots[i].start).toBeGreaterThanOrEqual(40 - 0.01);
      expect(slots[i].start + slots[i].size).toBeLessThanOrEqual(500 + 0.01);
      if (i > 0) {
        expect(slots[i].start).toBeGreaterThanOrEqual(
          slots[i - 1].start + slots[i - 1].size + 9.99,
        );
      }
    }
  });

  it('fits very long words inside a narrow width without overflow', () => {
    const longWord = 'Electroencephalographically';
    const maxWidth = 240;
    const fitted = fitText(longWord, {
      maxWidth,
      preferredSize: 48,
      minSize: 26,
      maxLines: 1,
      profile: 'text',
    });
    expect(fitted.lines).toHaveLength(1);
    expect(measureTextWidth(fitted.lines[0], fitted.fontSize, 'text')).toBeLessThanOrEqual(
      maxWidth,
    );

    const wrapped = wrapText(`Measured ${longWord} signal`, maxWidth, 28, 4, 'text');
    for (const line of wrapped.lines) {
      expect(measureTextWidth(line, 28, 'text')).toBeLessThanOrEqual(maxWidth);
    }
  });
});

describe('scale, format, and motion', () => {
  it('handles negative values, single points, and all zeros safely', () => {
    const mixed = computeDomain([-35, 12, 64], { includeZero: true });
    expect(mixed.min).toBeLessThanOrEqual(-35);
    expect(mixed.max).toBeGreaterThanOrEqual(64);
    expect(mixed.ticks).toContain(0);

    const allNeg = computeDomain([-90, -15], { includeZero: true });
    expect(allNeg.max).toBe(0);
    expect(allNeg.min).toBeLessThanOrEqual(-90);

    const zeros = computeDomain([0, 0, 0], { includeZero: true });
    expect(zeros.max).toBeGreaterThan(zeros.min);
    expect(zeros.ticks.every((t) => !Object.is(t, -0))).toBe(true);

    const single = computeDomain([42]);
    expect(single.min).toBeLessThan(42);
    expect(single.max).toBeGreaterThan(42);

    const scale = linearScale([single.min, single.max], [0, 500]);
    expect(Number.isFinite(scale(42))).toBe(true);
  });

  it('formats negative, compact, and zero values deterministically', () => {
    expect(formatNumber(-1250.5, { decimals: 1 })).toBe('−1,250.5');
    expect(formatNumber(-0)).toBe('0');
    expect(formatNumber(2_450_000, { compact: true })).toBe('2.5M');
    expect(formatNumber(Number.NaN)).toBe('—');
  });

  it('keeps editorial motion monotonic without overshoot', () => {
    let prev = 0;
    for (let f = 0; f <= 40; f += 1) {
      const p = revealProgress(f, 5, 25);
      expect(p).toBeGreaterThanOrEqual(prev);
      expect(p).toBeLessThanOrEqual(1);
      prev = p;
    }
    expect(revealProgress(18, 5, 25)).toBe(revealProgress(18, 5, 25));
    expect(envelopeOpacity(10, 30, 150, 0, 4)).toBe(1);
    expect(envelopeOpacity(149, 30, 150, 0, 4)).toBe(0);
  });

  it('detects rectangle overlaps accurately', () => {
    expect(
      rectsOverlap({ x: 0, y: 0, width: 10, height: 10 }, { x: 10, y: 0, width: 10, height: 10 }),
    ).toBe(false);
    expect(
      rectsOverlap({ x: 0, y: 0, width: 12, height: 10 }, { x: 10, y: 0, width: 10, height: 10 }),
    ).toBe(true);
  });
});

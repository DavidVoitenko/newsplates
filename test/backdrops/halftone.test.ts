import { describe, expect, it } from 'vitest';
import { THEME_NAMES, themes } from '../../src/core/theme';
import { layoutHalftone } from '../../src/backdrops/halftone.layout';
import { cyclePhase } from '../../src/backdrops/shared';

describe('Halftone layout', () => {
  it('loops seamlessly across the loop boundary and animates mid-cycle', () => {
    const start = layoutHalftone({
      width: 1920,
      height: 1080,
      phase: cyclePhase(0, 30, 8),
      theme: themes.broadsheet,
      seed: 11,
    });
    const end = layoutHalftone({
      width: 1920,
      height: 1080,
      phase: cyclePhase(240, 30, 8),
      theme: themes.broadsheet,
      seed: 11,
    });
    const nearEnd = layoutHalftone({
      width: 1920,
      height: 1080,
      phase: 0.999,
      theme: themes.broadsheet,
      seed: 11,
    });
    const mid = layoutHalftone({
      width: 1920,
      height: 1080,
      phase: 0.25,
      theme: themes.broadsheet,
      seed: 11,
    });

    expect(end).toEqual(start);
    expect(mid.dots[0].radius).not.toBeCloseTo(start.dots[0].radius, 3);
    expect(Math.abs(nearEnd.dots[0].radius - start.dots[0].radius)).toBeLessThan(0.1);
  });

  it('changes mark structure across all four themes', () => {
    const shapes = new Set(
      THEME_NAMES.map(
        (name) =>
          layoutHalftone({ width: 1920, height: 1080, phase: 0.2, theme: themes[name] }).shape,
      ),
    );
    expect(shapes.size).toBe(4);
    const wire = layoutHalftone({ width: 1920, height: 1080, phase: 0.2, theme: themes.wire });
    expect(wire.dots.some((d) => d.hollow)).toBe(true);
    expect(wire.dots.some((d) => !d.hollow)).toBe(true);
  });

  it('adapts cleanly to 16:9, 9:16, and 1:1 and respects intensity zero', () => {
    for (const [width, height] of [
      [1920, 1080],
      [1080, 1920],
      [1080, 1080],
    ]) {
      const layout = layoutHalftone({ width, height, phase: 0.3, theme: themes.ledger });
      expect(layout.dots.length).toBeGreaterThan(80);
      expect(
        layout.dots.every((d) => Number.isFinite(d.x) && Number.isFinite(d.radius) && d.radius > 0),
      ).toBe(true);
    }
    const zero = layoutHalftone({
      width: 1080,
      height: 1080,
      phase: 0.3,
      theme: themes.night,
      intensity: 0,
    });
    expect(zero.dots.every((d) => d.opacity === 0)).toBe(true);
  });
});

import { describe, expect, it } from 'vitest';
import { THEME_NAMES, themes } from '../../src/core/theme';
import { layoutDotMatrix } from '../../src/backdrops/dotMatrix.layout';
import { cyclePhase } from '../../src/backdrops/shared';

describe('DotMatrix layout', () => {
  it('loops seamlessly and animates point sizing over phase', () => {
    const start = layoutDotMatrix({
      width: 1920,
      height: 1080,
      phase: cyclePhase(0, 30, 8),
      theme: themes.broadsheet,
      seed: 67,
    });
    const end = layoutDotMatrix({
      width: 1920,
      height: 1080,
      phase: cyclePhase(240, 30, 8),
      theme: themes.broadsheet,
      seed: 67,
    });
    const mid = layoutDotMatrix({
      width: 1920,
      height: 1080,
      phase: 0.25,
      theme: themes.broadsheet,
      seed: 67,
    });
    const nearEnd = layoutDotMatrix({
      width: 1920,
      height: 1080,
      phase: 0.999,
      theme: themes.broadsheet,
      seed: 67,
    });

    expect(end).toEqual(start);
    expect(mid.points[0].size).not.toBeCloseTo(start.points[0].size, 3);
    expect(Math.abs(nearEnd.points[0].size - start.points[0].size)).toBeLessThan(0.08);
  });

  it('assigns a distinct glyph structure to each theme', () => {
    const glyphs = new Set(
      THEME_NAMES.map(
        (name) =>
          layoutDotMatrix({ width: 1920, height: 1080, phase: 0.2, theme: themes[name] }).glyph,
      ),
    );
    expect(glyphs.size).toBe(4);
    const wire = layoutDotMatrix({ width: 1920, height: 1080, phase: 0.2, theme: themes.wire });
    expect(wire.points.some((p) => p.hollow)).toBe(true);
    expect(wire.points.some((p) => !p.hollow)).toBe(true);
  });

  it('adapts rows and columns to portrait, landscape, and square frames', () => {
    const wide = layoutDotMatrix({ width: 1920, height: 1080, phase: 0, theme: themes.ledger });
    const tall = layoutDotMatrix({ width: 1080, height: 1920, phase: 0, theme: themes.ledger });
    const sq = layoutDotMatrix({ width: 1080, height: 1080, phase: 0, theme: themes.ledger });

    expect(wide.cols).toBeGreaterThan(wide.rows);
    expect(tall.rows).toBeGreaterThan(tall.cols);
    expect(sq.cols).toBe(sq.rows);
  });
});

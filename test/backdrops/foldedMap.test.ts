import { describe, expect, it } from 'vitest';
import { themes } from '../../src/core/theme';
import { layoutFoldedMap } from '../../src/backdrops/foldedMap.layout';
import { cyclePhase } from '../../src/backdrops/shared';

describe('FoldedMap layout', () => {
  it('loops seamlessly and breathes graticule and route over phase', () => {
    const start = layoutFoldedMap({
      width: 1920,
      height: 1080,
      phase: cyclePhase(0, 30, 8),
      theme: themes.broadsheet,
      seed: 79,
    });
    const end = layoutFoldedMap({
      width: 1920,
      height: 1080,
      phase: cyclePhase(240, 30, 8),
      theme: themes.broadsheet,
      seed: 79,
    });
    const mid = layoutFoldedMap({
      width: 1920,
      height: 1080,
      phase: 0.25,
      theme: themes.broadsheet,
      seed: 79,
    });

    expect(end).toEqual(start);
    expect(mid.routePath).not.toBe(start.routePath);
    expect(mid.graticule[0].d).not.toBe(start.graticule[0].d);
  });

  it('changes structural fold treatment per theme', () => {
    const wire = layoutFoldedMap({ width: 1920, height: 1080, phase: 0.2, theme: themes.wire });
    const ledger = layoutFoldedMap({ width: 1920, height: 1080, phase: 0.2, theme: themes.ledger });
    const night = layoutFoldedMap({ width: 1920, height: 1080, phase: 0.2, theme: themes.night });

    expect(wire.panels.some((p) => p.hatched)).toBe(true);
    expect(wire.panels.every((p) => !p.shaded)).toBe(true);
    expect(wire.creases.every((c) => Boolean(c.dash))).toBe(true);
    expect(ledger.neatline).not.toBeNull();
    expect(night.graticule.every((g) => Boolean(g.dash))).toBe(true);
  });

  it('adapts fold panel counts for 16:9, 9:16, and 1:1', () => {
    const wide = layoutFoldedMap({ width: 1920, height: 1080, phase: 0, theme: themes.broadsheet });
    const tall = layoutFoldedMap({ width: 1080, height: 1920, phase: 0, theme: themes.broadsheet });
    const sq = layoutFoldedMap({ width: 1080, height: 1080, phase: 0, theme: themes.broadsheet });

    expect([wide.cols, wide.rows]).toEqual([4, 2]);
    expect([tall.cols, tall.rows]).toEqual([2, 4]);
    expect([sq.cols, sq.rows]).toEqual([3, 3]);
  });
});

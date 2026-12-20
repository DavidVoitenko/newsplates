import { describe, expect, it } from 'vitest';
import { THEME_NAMES, themes } from '../../src/core/theme';
import { layoutContourLines } from '../../src/backdrops/contourLines.layout';
import { cyclePhase } from '../../src/backdrops/shared';

describe('ContourLines layout', () => {
  it('loops seamlessly and stays deterministic by seed', () => {
    const start = layoutContourLines({
      width: 1920,
      height: 1080,
      phase: cyclePhase(0, 30, 8),
      theme: themes.broadsheet,
      seed: 23,
    });
    const end = layoutContourLines({
      width: 1920,
      height: 1080,
      phase: cyclePhase(240, 30, 8),
      theme: themes.broadsheet,
      seed: 23,
    });
    const mid = layoutContourLines({
      width: 1920,
      height: 1080,
      phase: 0.25,
      theme: themes.broadsheet,
      seed: 23,
    });
    const altSeed = layoutContourLines({
      width: 1920,
      height: 1080,
      phase: 0,
      theme: themes.broadsheet,
      seed: 99,
    });

    expect(end).toEqual(start);
    expect(mid.paths[0].d).not.toBe(start.paths[0].d);
    expect(altSeed.paths[0].d).not.toBe(start.paths[0].d);
  });

  it('uses distinct contour structures per theme', () => {
    const modes = new Set(
      THEME_NAMES.map(
        (name) =>
          layoutContourLines({ width: 1920, height: 1080, phase: 0.1, theme: themes[name] }).mode,
      ),
    );
    expect(modes.size).toBe(4);
    const ledger = layoutContourLines({
      width: 1920,
      height: 1080,
      phase: 0.1,
      theme: themes.ledger,
    });
    expect(ledger.paths.every((p) => p.closed)).toBe(true);
    expect(ledger.ticks).toHaveLength(3);
    const wire = layoutContourLines({ width: 1920, height: 1080, phase: 0.1, theme: themes.wire });
    expect(new Set(wire.paths.map((p) => p.dash ?? 'solid')).size).toBe(3);
  });

  it('produces valid geometry across 16:9, 9:16, and 1:1', () => {
    for (const [width, height] of [
      [1920, 1080],
      [1080, 1920],
      [1080, 1080],
    ]) {
      const layout = layoutContourLines({ width, height, phase: 0.4, theme: themes.night });
      expect(layout.paths.length).toBeGreaterThanOrEqual(9);
      expect(layout.paths.every((p) => p.d.startsWith('M ') && !p.d.includes('NaN'))).toBe(true);
    }
  });
});

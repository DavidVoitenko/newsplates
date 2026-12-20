import { describe, expect, it } from 'vitest';
import { THEME_NAMES, themes } from '../../src/core/theme';
import { cyclePhase } from '../../src/backdrops/shared';
import { layoutTileGrid } from '../../src/backdrops/tileGrid.layout';

describe('TileGrid layout', () => {
  it('loops seamlessly and propagates wave over phase', () => {
    const start = layoutTileGrid({
      width: 1920,
      height: 1080,
      phase: cyclePhase(0, 30, 8),
      theme: themes.ledger,
      seed: 41,
    });
    const end = layoutTileGrid({
      width: 1920,
      height: 1080,
      phase: cyclePhase(240, 30, 8),
      theme: themes.ledger,
      seed: 41,
    });
    const mid = layoutTileGrid({
      width: 1920,
      height: 1080,
      phase: 0.25,
      theme: themes.ledger,
      seed: 41,
    });
    const nearEnd = layoutTileGrid({
      width: 1920,
      height: 1080,
      phase: 0.999,
      theme: themes.ledger,
      seed: 41,
    });

    expect(end).toEqual(start);
    expect(mid.cells[0].wave).not.toBeCloseTo(start.cells[0].wave, 3);
    expect(Math.abs(nearEnd.cells[0].wave - start.cells[0].wave)).toBeLessThan(0.02);
  });

  it('uses distinct tessellation geometries per theme', () => {
    const geometries = new Set(
      THEME_NAMES.map(
        (name) =>
          layoutTileGrid({ width: 1920, height: 1080, phase: 0.2, theme: themes[name] }).geometry,
      ),
    );
    expect(geometries.size).toBe(4);
    const wire = layoutTileGrid({ width: 1920, height: 1080, phase: 0.2, theme: themes.wire });
    expect(wire.cells.some((c) => c.hatched)).toBe(true);
    expect(wire.cells.some((c) => Boolean(c.dash))).toBe(true);
  });

  it('fills 16:9, 9:16, and 1:1 without invalid paths', () => {
    for (const [width, height] of [
      [1920, 1080],
      [1080, 1920],
      [1080, 1080],
    ]) {
      const layout = layoutTileGrid({ width, height, phase: 0.3, theme: themes.night });
      expect(layout.cells.length).toBeGreaterThan(80);
      expect(layout.cells.every((c) => c.path.startsWith('M ') && !c.path.includes('NaN'))).toBe(
        true,
      );
    }
  });
});

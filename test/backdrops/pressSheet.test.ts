import { describe, expect, it } from 'vitest';
import { THEME_NAMES, themes } from '../../src/core/theme';
import { layoutPressSheet } from '../../src/backdrops/pressSheet.layout';
import { cyclePhase } from '../../src/backdrops/shared';

describe('PressSheet layout', () => {
  it('loops seamlessly across the repeat tile period', () => {
    const start = layoutPressSheet({
      width: 1920,
      height: 1080,
      phase: cyclePhase(0, 30, 8),
      theme: themes.broadsheet,
    });
    const end = layoutPressSheet({
      width: 1920,
      height: 1080,
      phase: cyclePhase(240, 30, 8),
      theme: themes.broadsheet,
    });
    const mid = layoutPressSheet({
      width: 1920,
      height: 1080,
      phase: 0.5,
      theme: themes.broadsheet,
    });

    expect(end).toEqual(start);
    expect(mid.stripShift).toBeCloseTo(start.stripTile * 0.5, 5);
  });

  it('changes structural chrome across themes', () => {
    const variants = new Set(
      THEME_NAMES.map(
        (name) =>
          layoutPressSheet({ width: 1920, height: 1080, phase: 0.2, theme: themes[name] }).variant,
      ),
    );
    expect(variants.size).toBe(4);
    expect(
      layoutPressSheet({ width: 1920, height: 1080, phase: 0.2, theme: themes.wire }).swatches.some(
        (s) => s.kind === 'hatched',
      ),
    ).toBe(true);
    expect(
      layoutPressSheet({ width: 1920, height: 1080, phase: 0.2, theme: themes.ledger })
        .innerTrimRect,
    ).not.toBeNull();
    expect(
      layoutPressSheet({ width: 1920, height: 1080, phase: 0.2, theme: themes.night }).targets,
    ).toHaveLength(5);
  });

  it('orients spine fold by aspect ratio across 16:9, 9:16, and 1:1', () => {
    const wide = layoutPressSheet({
      width: 1920,
      height: 1080,
      phase: 0,
      theme: themes.broadsheet,
    });
    const tall = layoutPressSheet({
      width: 1080,
      height: 1920,
      phase: 0,
      theme: themes.broadsheet,
    });
    const sq = layoutPressSheet({ width: 1080, height: 1080, phase: 0, theme: themes.broadsheet });

    expect(wide.spineFold?.x1).toBe(wide.spineFold?.x2);
    expect(tall.spineFold?.y1).toBe(tall.spineFold?.y2);
    expect(sq.corners).toHaveLength(4);
  });
});

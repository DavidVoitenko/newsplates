import { describe, expect, it } from 'vitest';
import { themes } from '../../src/core/theme';
import { layoutRuledPaper } from '../../src/backdrops/ruledPaper.layout';
import { cyclePhase } from '../../src/backdrops/shared';

describe('RuledPaper layout', () => {
  it('loops seamlessly across loop duration and moves mid-cycle', () => {
    const a = layoutRuledPaper({
      width: 1920,
      height: 1080,
      phase: cyclePhase(0, 30, 6),
      theme: themes.ledger,
    });
    const b = layoutRuledPaper({
      width: 1920,
      height: 1080,
      phase: cyclePhase(180, 30, 6),
      theme: themes.ledger,
    });
    const mid = layoutRuledPaper({ width: 1920, height: 1080, phase: 0.5, theme: themes.ledger });
    const nearEnd = layoutRuledPaper({
      width: 1920,
      height: 1080,
      phase: 0.999,
      theme: themes.ledger,
    });

    expect(b).toEqual(a);
    expect(mid.cursorY).toBeGreaterThan(a.cursorY + 200);
    expect(Math.abs(nearEnd.cursorY - a.cursorY)).toBeLessThan(1);
  });

  it('gives each theme distinct structural ruling', () => {
    const broad = layoutRuledPaper({
      width: 1920,
      height: 1080,
      phase: 0.2,
      theme: themes.broadsheet,
    });
    const wire = layoutRuledPaper({ width: 1920, height: 1080, phase: 0.2, theme: themes.wire });
    const ledger = layoutRuledPaper({
      width: 1920,
      height: 1080,
      phase: 0.2,
      theme: themes.ledger,
    });
    const night = layoutRuledPaper({ width: 1920, height: 1080, phase: 0.2, theme: themes.night });

    expect(wire.punches.length).toBeGreaterThan(0);
    expect(broad.punches.length).toBe(0);
    expect(ledger.verticals.filter((v) => v.accent)).toHaveLength(2);
    expect(night.lines.some((l) => Boolean(l.dash))).toBe(true);
  });

  it('adapts column count across 16:9, 9:16, and 1:1', () => {
    expect(
      layoutRuledPaper({ width: 1920, height: 1080, phase: 0, theme: themes.broadsheet })
        .columnCount,
    ).toBe(4);
    expect(
      layoutRuledPaper({ width: 1080, height: 1920, phase: 0, theme: themes.broadsheet })
        .columnCount,
    ).toBe(2);
    expect(
      layoutRuledPaper({ width: 1080, height: 1080, phase: 0, theme: themes.broadsheet })
        .columnCount,
    ).toBe(3);
  });
});

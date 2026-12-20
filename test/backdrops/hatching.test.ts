import { describe, expect, it } from 'vitest';
import { themes } from '../../src/core/theme';
import { layoutHatching } from '../../src/backdrops/hatching.layout';
import { cyclePhase } from '../../src/backdrops/shared';

describe('Hatching layout', () => {
  it('loops seamlessly across the period and sways secondary angle', () => {
    const start = layoutHatching({
      width: 1920,
      height: 1080,
      phase: cyclePhase(0, 30, 8),
      theme: themes.broadsheet,
      seed: 53,
    });
    const end = layoutHatching({
      width: 1920,
      height: 1080,
      phase: cyclePhase(240, 30, 8),
      theme: themes.broadsheet,
      seed: 53,
    });
    const mid = layoutHatching({
      width: 1920,
      height: 1080,
      phase: 0.25,
      theme: themes.broadsheet,
      seed: 53,
    });
    const nearEnd = layoutHatching({
      width: 1920,
      height: 1080,
      phase: 0.999,
      theme: themes.broadsheet,
      seed: 53,
    });

    expect(end).toEqual(start);
    expect(mid.layers[1].angleDeg).not.toBeCloseTo(start.layers[1].angleDeg, 2);
    expect(Math.abs(nearEnd.layers[1].angleDeg - start.layers[1].angleDeg)).toBeLessThan(0.05);
  });

  it('differentiates line weights, dashes, and angles by theme', () => {
    const wire = layoutHatching({ width: 1920, height: 1080, phase: 0.2, theme: themes.wire });
    const ledger = layoutHatching({ width: 1920, height: 1080, phase: 0.2, theme: themes.ledger });
    const night = layoutHatching({ width: 1920, height: 1080, phase: 0.2, theme: themes.night });

    expect(wire.layers[0].strokeWidth).toBeGreaterThan(wire.layers[1].strokeWidth * 1.5);
    expect(wire.layers[1].dash).toBeDefined();
    expect(ledger.datumRule).not.toBeNull();
    expect(night.layers[0].dash).toBeDefined();
    expect(night.layers[1].accent).toBe(true);
  });

  it('scales spacing cleanly for 16:9, 9:16, and 1:1', () => {
    for (const [width, height] of [
      [1920, 1080],
      [1080, 1920],
      [1080, 1080],
    ]) {
      const layout = layoutHatching({ width, height, phase: 0.4, theme: themes.broadsheet });
      expect(layout.layers[0].spacing).toBeGreaterThanOrEqual(10);
      expect(layout.layers[1].spacing).toBeGreaterThanOrEqual(10);
    }
  });
});

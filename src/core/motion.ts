export const clamp01 = (value: number): number =>
  !Number.isFinite(value) ? 0 : Math.min(1, Math.max(0, value));

export const easeLinear = (t: number): number => clamp01(t);

/** Monotonic ease-out cubic: settles firmly with zero bounce or overshoot. */
export const easeEditorial = (t: number): number => {
  const u = clamp01(t);
  return 1 - (1 - u) ** 3;
};

export const revealProgress = (
  frame: number,
  startFrame: number,
  durationFrames: number,
  easing: (t: number) => number = easeEditorial,
): number => {
  if (!Number.isFinite(frame) || !Number.isFinite(startFrame)) return 0;
  if (!Number.isFinite(durationFrames) || durationFrames <= 0) {
    return frame >= startFrame ? 1 : 0;
  }
  return easing(clamp01((frame - startFrame) / durationFrames));
};

export interface StaggerOptions {
  startFrame: number;
  staggerFrames: number;
  durationFrames: number;
  easing?: (t: number) => number;
}

export const staggerProgress = (frame: number, index: number, options: StaggerOptions): number => {
  const delay = Math.max(0, index) * Math.max(0, options.staggerFrames);
  return revealProgress(
    frame,
    options.startFrame + delay,
    options.durationFrames,
    options.easing ?? easeEditorial,
  );
};

export interface TimelineBudget {
  enterFrame: number;
  exitFrame: number;
  availableFrames: number;
}

export const timelineBudget = (
  durationInFrames: number,
  fps: number,
  enterSec = 0,
  exitSec?: number,
): TimelineBudget => {
  const safeFps = Number.isFinite(fps) && fps > 0 ? fps : 30;
  const total = Math.max(1, Math.floor(durationInFrames));
  const enterFrame = Math.max(0, Math.round(Math.max(0, enterSec) * safeFps));
  const exitFrame =
    exitSec !== undefined && Number.isFinite(exitSec)
      ? Math.min(total, Math.max(enterFrame + 1, Math.round(exitSec * safeFps)))
      : total;
  return {
    enterFrame,
    exitFrame,
    availableFrames: Math.max(1, exitFrame - enterFrame),
  };
};

export const envelopeOpacity = (
  frame: number,
  fps: number,
  durationInFrames: number,
  enterSec = 0,
  exitSec?: number,
): number => {
  const safeFps = Number.isFinite(fps) && fps > 0 ? fps : 30;
  const fadeFrames = Math.max(1, Math.round(safeFps * 0.2));
  const budget = timelineBudget(durationInFrames, safeFps, enterSec, exitSec);
  const fadeIn =
    enterSec <= 0 ? 1 : revealProgress(frame, budget.enterFrame, fadeFrames, easeEditorial);
  if (exitSec === undefined || !Number.isFinite(exitSec)) return fadeIn;
  const fadeOut = 1 - revealProgress(frame, budget.exitFrame, fadeFrames, easeLinear);
  return clamp01(Math.min(fadeIn, fadeOut));
};

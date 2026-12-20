import type React from 'react';
import { clamp01 } from '../core/motion';
import type { Theme, ThemeName } from '../core/types';

export const TAU = Math.PI * 2;

export interface BackdropBase {
  theme?: ThemeName | Theme;
  seed?: number;
  /** Seamless loop period in seconds. Defaults to 8. */
  loop?: number;
  /** Visual strength in [0, 1]. Defaults to 1. */
  intensity?: number;
  /** Paint theme.paper behind the pattern. Defaults to true. */
  paper?: boolean;
  style?: React.CSSProperties;
  children?: React.ReactNode;
}

export interface BackdropLayoutInput {
  width: number;
  height: number;
  /** Normalized loop phase in [0, 1). */
  phase: number;
  theme: Theme;
  seed?: number;
  intensity?: number;
}

export interface BackdropPalette {
  ink: string;
  rule: string;
  accent: string;
  muted: string;
  isWire: boolean;
  isLedger: boolean;
  isNight: boolean;
  isBroadsheet: boolean;
}

export const normalizePhase = (phase: number): number => {
  if (!Number.isFinite(phase)) return 0;
  const wrapped = ((phase % 1) + 1) % 1;
  return wrapped >= 1 - 1e-12 || wrapped < 1e-12 ? 0 : wrapped;
};

export const cyclePhase = (frame: number, fps: number, loopSec = 8): number => {
  const safeFps = Number.isFinite(fps) && fps > 0 ? fps : 30;
  const safeLoop = Number.isFinite(loopSec) && loopSec > 0 ? Math.max(0.5, loopSec) : 8;
  return normalizePhase((Number.isFinite(frame) ? frame : 0) / (safeFps * safeLoop));
};

export const frameScale = (
  width: number,
  height: number,
): { width: number; height: number; scale: number } => {
  const safeW = Number.isFinite(width) ? Math.max(160, width) : 1920;
  const safeH = Number.isFinite(height) ? Math.max(160, height) : 1080;
  return { width: safeW, height: safeH, scale: Math.min(safeW, safeH) / 1080 };
};

export const clampIntensity = (intensity?: number): number => clamp01(intensity ?? 1);

/** Deterministic hash in [0, 1) so layout math stays independent of runtime RNG. */
export const seededUnit = (seed: number, key: string): number => {
  const input = `${Number.isFinite(seed) ? Math.floor(seed) : 0}:${key}`;
  let h = 2166136261 >>> 0;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b) >>> 0;
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35) >>> 0;
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
};

export const safeSvgId = (rawId: string, prefix: string): string =>
  `${prefix}-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`;

export const backdropPalette = (theme: Theme): BackdropPalette => {
  const isWire = theme.frame === 'block';
  const isLedger = theme.frame === 'ruled';
  const isNight = theme.frame === 'hairline';
  // Use muted ink for backdrop rules so subtle patterns stay legible across light and dark papers.
  return {
    ink: theme.ink,
    rule: isWire ? theme.ink : theme.muted,
    accent: isWire ? theme.ink : theme.accent,
    muted: isWire ? theme.ink : theme.muted,
    isWire,
    isLedger,
    isNight,
    isBroadsheet: !isWire && !isLedger && !isNight,
  };
};

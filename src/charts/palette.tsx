import React from 'react';
import type { Theme } from '../core/types';

export type WirePatternKind = 'solid' | 'diag' | 'horiz' | 'dots' | 'cross' | 'vert' | 'open';

export interface SeriesStyle {
  fill: string;
  swatchFill: string;
  rawColor: string;
  ink: string;
  isPattern: boolean;
  stroke: string;
  dash?: string;
  strokeMult: number;
}

const WIRE_PATTERNS: readonly WirePatternKind[] = [
  'solid',
  'diag',
  'horiz',
  'dots',
  'cross',
  'vert',
  'open',
];

const WIRE_DASHES: readonly (string | undefined)[] = [
  undefined,
  '14 6',
  '6 5',
  '18 5 4 5',
  '3 5',
  '10 4 3 4',
  '8 4',
];

const WIRE_MULT: readonly number[] = [1.45, 1.15, 1.0, 1.25, 0.9, 1.1, 1.0];

const toLinear = (c: number): number => {
  const s = c / 255;
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
};

const luminance = (hex: string): number | null => {
  const clean = hex.trim().replace(/^#/, '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((ch) => ch + ch)
          .join('')
      : clean;
  if (!/^[0-9a-fA-F]{6}$/.test(full)) return null;
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
};

export const contrastRatio = (hexA: string, hexB: string): number => {
  const la = luminance(hexA);
  const lb = luminance(hexB);
  if (la === null || lb === null) return 1;
  const hi = Math.max(la, lb);
  const lo = Math.min(la, lb);
  return (hi + 0.05) / (lo + 0.05);
};

/** Picks ink with highest WCAG contrast (>= 4.5:1 across all theme palettes). */
export const pickReadableInk = (fillHex: string, theme: Theme): string => {
  const candidates =
    theme.frame === 'block'
      ? [theme.paper, theme.ink]
      : [theme.ink, theme.paper, '#FFFFFF', '#111111'];
  let best = candidates[0];
  let bestRatio = contrastRatio(best, fillHex);
  for (let i = 1; i < candidates.length; i += 1) {
    const ratio = contrastRatio(candidates[i], fillHex);
    if (ratio > bestRatio) {
      best = candidates[i];
      bestRatio = ratio;
    }
  }
  return best;
};

/** Ensures text drawn directly on theme paper always meets WCAG AA (>= 4.5:1). */
export const pickTextOnPaper = (colorHex: string, theme: Theme): string => {
  if (theme.frame === 'block') return theme.ink;
  return contrastRatio(colorHex, theme.paper) >= 4.5 ? colorHex : theme.ink;
};

export const resolveSeriesStyle = (
  index: number,
  highlighted: boolean,
  hasHighlight: boolean,
  customColor: string | undefined,
  theme: Theme,
  patternPrefix: string,
): SeriesStyle => {
  if (theme.frame === 'block') {
    const slot = highlighted
      ? 0
      : hasHighlight
        ? 1 + (index % (WIRE_PATTERNS.length - 1))
        : index % WIRE_PATTERNS.length;
    const kind = WIRE_PATTERNS[slot];
    const dash = WIRE_DASHES[slot];
    const strokeMult = WIRE_MULT[slot];
    if (kind === 'solid') {
      return {
        fill: theme.ink,
        swatchFill: theme.ink,
        rawColor: theme.ink,
        ink: theme.paper,
        isPattern: false,
        stroke: theme.ink,
        dash,
        strokeMult,
      };
    }
    if (kind === 'open') {
      return {
        fill: theme.paper,
        swatchFill: theme.paper,
        rawColor: theme.paper,
        ink: theme.ink,
        isPattern: false,
        stroke: theme.ink,
        dash,
        strokeMult,
      };
    }
    const url = `url(#${patternPrefix}-${kind})`;
    return {
      fill: url,
      swatchFill: url,
      rawColor: theme.paper,
      ink: theme.ink,
      isPattern: true,
      stroke: theme.ink,
      dash,
      strokeMult,
    };
  }

  let rawColor = customColor;
  if (!rawColor) {
    if (highlighted) {
      rawColor = theme.accent;
    } else if (hasHighlight) {
      const palette = theme.series.filter((c) => c !== theme.accent);
      rawColor = palette[index % Math.max(1, palette.length)] ?? theme.muted;
    } else {
      rawColor = theme.series[index % theme.series.length] ?? theme.ink;
    }
  }
  return {
    fill: rawColor,
    swatchFill: rawColor,
    rawColor,
    ink: pickReadableInk(rawColor, theme),
    isPattern: false,
    stroke: rawColor,
    strokeMult: highlighted ? 1.3 : 1,
  };
};

export interface WirePatternDefsProps {
  prefix: string;
  theme: Theme;
  scale?: number;
}

export const WirePatternDefs: React.FC<WirePatternDefsProps> = ({ prefix, theme, scale = 1 }) => {
  if (theme.frame !== 'block') return null;
  const u = Math.max(8, Math.round(12 * scale));
  const sw = Math.max(1.8, 2.6 * scale);
  return (
    <>
      <pattern id={`${prefix}-diag`} width={u} height={u} patternUnits="userSpaceOnUse">
        <rect width={u} height={u} fill={theme.paper} />
        <path
          d={`M ${-u * 0.25} ${u * 0.25} L ${u * 0.25} ${-u * 0.25} M 0 ${u} L ${u} 0 M ${u * 0.75} ${u * 1.25} L ${u * 1.25} ${u * 0.75}`}
          stroke={theme.ink}
          strokeWidth={sw}
        />
      </pattern>
      <pattern id={`${prefix}-horiz`} width={u} height={u} patternUnits="userSpaceOnUse">
        <rect width={u} height={u} fill={theme.paper} />
        <line x1={0} y1={u * 0.5} x2={u} y2={u * 0.5} stroke={theme.ink} strokeWidth={sw} />
      </pattern>
      <pattern id={`${prefix}-dots`} width={u} height={u} patternUnits="userSpaceOnUse">
        <rect width={u} height={u} fill={theme.paper} />
        <circle cx={u * 0.5} cy={u * 0.5} r={Math.max(2, 2.5 * scale)} fill={theme.ink} />
      </pattern>
      <pattern
        id={`${prefix}-cross`}
        width={u * 1.2}
        height={u * 1.2}
        patternUnits="userSpaceOnUse"
      >
        <rect width={u * 1.2} height={u * 1.2} fill={theme.paper} />
        <path
          d={`M 0 0 L ${u * 1.2} ${u * 1.2} M ${u * 1.2} 0 L 0 ${u * 1.2}`}
          stroke={theme.ink}
          strokeWidth={Math.max(1.4, 1.8 * scale)}
        />
      </pattern>
      <pattern id={`${prefix}-vert`} width={u} height={u} patternUnits="userSpaceOnUse">
        <rect width={u} height={u} fill={theme.paper} />
        <line x1={u * 0.5} y1={0} x2={u * 0.5} y2={u} stroke={theme.ink} strokeWidth={sw} />
      </pattern>
    </>
  );
};

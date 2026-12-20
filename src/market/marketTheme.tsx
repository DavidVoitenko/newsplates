import React from 'react';
import type { Theme } from '../core/types';

const toLinear = (channel: number): number => {
  const s = channel / 255;
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
};

export const relativeLuminance = (hex: string): number => {
  const clean = hex.trim().replace(/^#/, '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  if (!/^[0-9a-fA-F]{6}$/.test(full)) return 0;
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
};

export const contrastRatio = (hexA: string, hexB: string): number => {
  const l1 = relativeLuminance(hexA);
  const l2 = relativeLuminance(hexB);
  const hi = Math.max(l1, l2);
  const lo = Math.min(l1, l2);
  return (hi + 0.05) / (lo + 0.05);
};

/** Select light or dark ink maximizing WCAG contrast on a solid fill. */
export const accessibleInk = (bgHex: string, theme: Theme): string => {
  const light = theme.frame === 'block' ? theme.paper : '#F8F8F5';
  const dark = theme.frame === 'hairline' ? theme.paper : theme.ink;
  return contrastRatio(bgHex, dark) >= contrastRatio(bgHex, light) ? dark : light;
};

export type LabelTone = 'ink' | 'muted' | 'positive' | 'negative' | 'accent';

/** Contrast-safe (>= 4.5:1) label color against theme.paper in every theme. */
export const toneTextColor = (theme: Theme, tone: LabelTone): string => {
  if (tone === 'ink') return theme.ink;
  if (tone === 'muted') return theme.muted;
  if (theme.frame === 'block') return theme.ink;
  if (theme.frame === 'top-rule' && (tone === 'negative' || tone === 'accent')) {
    return '#9E1B16';
  }
  if (tone === 'positive') return theme.positive;
  if (tone === 'negative') return theme.negative;
  return theme.accent;
};

export const sanitizeId = (raw: string): string => raw.replace(/[^a-zA-Z0-9_-]/g, '');

export interface HatchDefsProps {
  id: string;
  ink: string;
  paper: string;
  scale?: number;
}

/** High-contrast line hatch patterns for wire theme differentiation without hue shifts. */
export const HatchDefs: React.FC<HatchDefsProps> = ({ id, ink, paper, scale = 1 }) => {
  const sparse = Math.max(8, Math.round(12 * scale));
  const dense = Math.max(6, Math.round(8 * scale));
  const stroke = Math.max(1.5, 2 * scale);
  return (
    <>
      <pattern
        id={`${id}-hatch`}
        width={sparse}
        height={sparse}
        patternUnits="userSpaceOnUse"
        patternTransform="rotate(45)"
      >
        <rect width={sparse} height={sparse} fill={paper} />
        <line x1={0} y1={0} x2={0} y2={sparse} stroke={ink} strokeWidth={stroke} />
      </pattern>
      <pattern
        id={`${id}-dense`}
        width={dense}
        height={dense}
        patternUnits="userSpaceOnUse"
        patternTransform="rotate(-45)"
      >
        <rect width={dense} height={dense} fill={paper} />
        <line x1={0} y1={0} x2={0} y2={dense} stroke={ink} strokeWidth={stroke * 1.15} />
      </pattern>
    </>
  );
};

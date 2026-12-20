import type { Rect } from '../core/types';
import {
  TAU,
  backdropPalette,
  clampIntensity,
  frameScale,
  normalizePhase,
  type BackdropLayoutInput,
} from './shared';

export type PressVariant = 'imposition' | 'proof' | 'folio' | 'negative';

export interface CropCorner {
  x: number;
  y: number;
  dx: number;
  dy: number;
  arm: number;
}

export interface RegistrationTarget {
  cx: number;
  cy: number;
  radius: number;
  cross: number;
  opacity: number;
}

export interface PressSwatch {
  x: number;
  width: number;
  kind: 'solid' | 'accent' | 'hatched' | 'hollow';
  opacity: number;
}

export interface PressSheetLayout {
  width: number;
  height: number;
  scale: number;
  variant: PressVariant;
  trimRect: Rect;
  innerTrimRect: Rect | null;
  trimDash?: string;
  trimStrokeWidth: number;
  spineFold: { x1: number; y1: number; x2: number; y2: number } | null;
  corners: CropCorner[];
  targets: RegistrationTarget[];
  stripY: number;
  stripHeight: number;
  stripTile: number;
  stripShift: number;
  swatches: PressSwatch[];
  markOpacity: number;
}

export const layoutPressSheet = (input: BackdropLayoutInput): PressSheetLayout => {
  const { width, height, scale } = frameScale(input.width, input.height);
  const phase = normalizePhase(input.phase);
  const k = clampIntensity(input.intensity);
  const pal = backdropPalette(input.theme);

  const variant: PressVariant = pal.isWire
    ? 'proof'
    : pal.isLedger
      ? 'folio'
      : pal.isNight
        ? 'negative'
        : 'imposition';
  const pad = Math.round((pal.isWire ? 44 : 52) * scale);
  const trimRect: Rect = { x: pad, y: pad, width: width - pad * 2, height: height - pad * 2 };
  const inset = Math.round(10 * scale);
  const innerTrimRect: Rect | null =
    variant === 'folio' || variant === 'negative'
      ? {
          x: trimRect.x + inset,
          y: trimRect.y + inset,
          width: trimRect.width - inset * 2,
          height: trimRect.height - inset * 2,
        }
      : null;

  const arm = Math.round((pal.isWire ? 34 : 28) * scale);
  const corners: CropCorner[] = [
    { x: trimRect.x, y: trimRect.y, dx: -1, dy: -1, arm },
    { x: trimRect.x + trimRect.width, y: trimRect.y, dx: 1, dy: -1, arm },
    { x: trimRect.x, y: trimRect.y + trimRect.height, dx: -1, dy: 1, arm },
    { x: trimRect.x + trimRect.width, y: trimRect.y + trimRect.height, dx: 1, dy: 1, arm },
  ];

  const baseR = (pal.isWire ? 12 : 10.5) * scale * (1 + 0.08 * Math.sin(phase * TAU));
  const cross = baseR * 1.8;
  const midX = width / 2;
  const midY = height / 2;
  const edgeOff = pad * 0.52;
  const targets: RegistrationTarget[] = [
    { cx: midX, cy: edgeOff, radius: baseR, cross, opacity: 0.56 * k },
    { cx: midX, cy: height - edgeOff, radius: baseR, cross, opacity: 0.56 * k },
    { cx: edgeOff, cy: midY, radius: baseR, cross, opacity: 0.56 * k },
    { cx: width - edgeOff, cy: midY, radius: baseR, cross, opacity: 0.56 * k },
  ];
  if (variant === 'negative') {
    targets.push({
      cx: midX,
      cy: midY,
      radius: baseR * 1.45,
      cross: cross * 1.65,
      opacity: 0.46 * k,
    });
  }

  const spineFold =
    variant === 'imposition'
      ? width >= height
        ? { x1: midX, y1: trimRect.y, x2: midX, y2: trimRect.y + trimRect.height }
        : { x1: trimRect.x, y1: midY, x2: trimRect.x + trimRect.width, y2: midY }
      : null;

  const stripTile = Math.round(96 * scale);
  const stripShift = phase * stripTile;
  const stripHeight = Math.round((pal.isWire ? 16 : 12) * scale);
  const stripY = Math.round(pad * 0.42 - stripHeight / 2);
  const swatches: PressSwatch[] =
    variant === 'proof'
      ? [
          { x: 0, width: stripTile * 0.28, kind: 'solid', opacity: 0.52 * k },
          { x: stripTile * 0.34, width: stripTile * 0.28, kind: 'hatched', opacity: 0.52 * k },
          { x: stripTile * 0.68, width: stripTile * 0.24, kind: 'hollow', opacity: 0.48 * k },
        ]
      : [
          { x: 0, width: stripTile * 0.26, kind: 'solid', opacity: 0.38 * k },
          { x: stripTile * 0.34, width: stripTile * 0.22, kind: 'accent', opacity: 0.58 * k },
          { x: stripTile * 0.64, width: stripTile * 0.24, kind: 'hollow', opacity: 0.4 * k },
        ];

  return {
    width,
    height,
    scale,
    variant,
    trimRect,
    innerTrimRect,
    trimDash:
      variant === 'proof'
        ? `${Math.round(14 * scale)} ${Math.round(8 * scale)}`
        : variant === 'negative'
          ? `${Math.round(5 * scale)} ${Math.round(7 * scale)}`
          : undefined,
    trimStrokeWidth: (pal.isWire ? 3.8 : 1.8) * scale,
    spineFold,
    corners,
    targets,
    stripY,
    stripHeight,
    stripTile,
    stripShift,
    swatches,
    markOpacity: (pal.isWire ? 0.54 : 0.44) * k,
  };
};

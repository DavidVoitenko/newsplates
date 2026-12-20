import {
  TAU,
  backdropPalette,
  clampIntensity,
  frameScale,
  normalizePhase,
  seededUnit,
  type BackdropLayoutInput,
} from './shared';

export interface HatchLayer {
  angleDeg: number;
  spacing: number;
  tileWidth: number;
  shift: number;
  strokeWidth: number;
  opacity: number;
  dash?: string;
  accent: boolean;
}

export interface HatchingLayout {
  width: number;
  height: number;
  scale: number;
  layers: [HatchLayer, HatchLayer];
  datumRule: { x1: number; y1: number; x2: number; y2: number; opacity: number } | null;
}

export const layoutHatching = (input: BackdropLayoutInput): HatchingLayout => {
  const { width, height, scale } = frameScale(input.width, input.height);
  const phase = normalizePhase(input.phase);
  const k = clampIntensity(input.intensity);
  const seed = input.seed ?? 53;
  const pal = backdropPalette(input.theme);

  const swayPhi = seededUnit(seed, 'sway') * TAU;
  const base1 = pal.isWire ? 28 : pal.isLedger ? 30 : pal.isNight ? -32 : 45;
  const base2 = pal.isWire ? -62 : pal.isLedger ? 60 : pal.isNight ? 58 : -42;
  const angle2 = base2 + (pal.isWire ? 2.4 : 3.2) * Math.sin(phase * TAU + swayPhi);

  const spacing1 = Math.max(
    10,
    Math.round((pal.isWire ? 28 : pal.isLedger ? 20 : pal.isNight ? 24 : 18) * scale),
  );
  const spacing2 = Math.max(
    10,
    Math.round((pal.isWire ? 22 : pal.isLedger ? 26 : pal.isNight ? 26 : 21) * scale),
  );
  const dash1 = pal.isNight ? `${Math.round(6 * scale)} ${Math.round(8 * scale)}` : undefined;
  const dash2 = pal.isWire
    ? `${Math.round(10 * scale)} ${Math.round(8 * scale)}`
    : pal.isNight
      ? `${Math.round(3 * scale)} ${Math.round(9 * scale)}`
      : undefined;

  const layer1: HatchLayer = {
    angleDeg: base1,
    spacing: spacing1,
    tileWidth: Math.round((pal.isNight ? 14 : 36) * scale),
    shift: phase * spacing1,
    strokeWidth: (pal.isWire ? 3.2 : 1.7) * scale,
    opacity: (pal.isWire ? 0.34 : 0.28) * k,
    dash: dash1,
    accent: false,
  };
  const layer2: HatchLayer = {
    angleDeg: angle2,
    spacing: spacing2,
    tileWidth: Math.round((pal.isWire ? 18 : pal.isNight ? 12 : 36) * scale),
    shift: (1 - phase) * spacing2,
    strokeWidth: (pal.isWire ? 1.8 : 1.4) * scale,
    opacity: (pal.isWire ? 0.3 : pal.isNight ? 0.34 : 0.22) * k,
    dash: dash2,
    accent: pal.isNight,
  };

  const diagOff = (0.18 + 0.04 * Math.sin(phase * TAU)) * width;
  const datumRule =
    pal.isBroadsheet || pal.isLedger
      ? { x1: diagOff, y1: 0, x2: diagOff + height * 0.65, y2: height, opacity: 0.52 * k }
      : null;

  return { width, height, scale, layers: [layer1, layer2], datumRule };
};

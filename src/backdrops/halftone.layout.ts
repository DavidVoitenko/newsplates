import {
  TAU,
  backdropPalette,
  clampIntensity,
  frameScale,
  normalizePhase,
  seededUnit,
  type BackdropLayoutInput,
} from './shared';

export type HalftoneShape = 'circle' | 'square' | 'diamond' | 'ring';

export interface HalftoneDot {
  x: number;
  y: number;
  radius: number;
  opacity: number;
  accent: boolean;
  hollow: boolean;
}

export interface HalftoneLayout {
  width: number;
  height: number;
  scale: number;
  shape: HalftoneShape;
  pitch: number;
  staggered: boolean;
  strokeWidth: number;
  dots: HalftoneDot[];
}

export interface LayoutHalftoneInput extends BackdropLayoutInput {
  density?: number;
}

export const layoutHalftone = (input: LayoutHalftoneInput): HalftoneLayout => {
  const { width, height, scale } = frameScale(input.width, input.height);
  const phase = normalizePhase(input.phase);
  const k = clampIntensity(input.intensity);
  const seed = input.seed ?? 11;
  const pal = backdropPalette(input.theme);
  const density = Number.isFinite(input.density) ? Math.max(0.5, Math.min(2, input.density!)) : 1;

  const shape: HalftoneShape = pal.isWire
    ? 'square'
    : pal.isLedger
      ? 'diamond'
      : pal.isNight
        ? 'ring'
        : 'circle';
  const staggered = pal.isBroadsheet || pal.isLedger;
  const basePitch = pal.isWire ? 62 : pal.isLedger ? 54 : pal.isNight ? 66 : 58;
  const pitch = Math.max(18, (basePitch * scale) / density);

  const angle = (0.35 + seededUnit(seed, 'angle') * 0.8) * Math.PI;
  const dirX = Math.cos(angle);
  const dirY = Math.sin(angle);
  const wavelength = Math.max(width, height) * (0.48 + seededUnit(seed, 'wl') * 0.24);
  const cx = width * (0.28 + seededUnit(seed, 'cx') * 0.44);
  const cy = height * (0.28 + seededUnit(seed, 'cy') * 0.44);
  const radialWl = Math.min(width, height) * (0.55 + seededUnit(seed, 'rwl') * 0.25);

  const cols = Math.ceil(width / pitch) + 1;
  const rows = Math.ceil(height / pitch) + 1;
  const dots: HalftoneDot[] = [];

  for (let row = 0; row < rows; row += 1) {
    const offset = staggered && row % 2 === 1 ? pitch * 0.5 : 0;
    const y = (row + 0.5) * pitch;
    if (y > height + pitch * 0.5) continue;
    for (let col = 0; col < cols; col += 1) {
      const x = (col + 0.5) * pitch - offset;
      if (x < -pitch * 0.5 || x > width + pitch * 0.5) continue;

      const proj = x * dirX + y * dirY;
      const dist = Math.hypot(x - cx, y - cy);
      const w1 = 0.5 + 0.5 * Math.sin((proj / wavelength - phase) * TAU);
      const w2 = 0.5 + 0.5 * Math.cos((dist / radialWl + phase) * TAU);
      const tone = 0.65 * w1 + 0.35 * w2;

      // Wire uses discrete press tiers and hollow vs solid ink instead of soft shades.
      const stepped = pal.isWire ? (tone > 0.72 ? 1 : tone > 0.42 ? 0.55 : 0.22) : tone;
      const minR = (pal.isWire ? 2.4 : 1.6) * scale;
      const maxR = (pal.isWire ? 8.4 : pal.isNight ? 7.0 : 6.8) * scale;
      const radius = minR + (maxR - minR) * stepped;
      const accent = tone > 0.8;
      const hollow = pal.isNight || (pal.isWire && tone > 0.42 && tone <= 0.72);
      const baseOp = pal.isWire
        ? accent
          ? 0.26
          : hollow
            ? 0.22
            : 0.14
        : (0.06 + 0.17 * tone) * (accent ? 1.25 : 1);

      dots.push({ x, y, radius, opacity: baseOp * k, accent, hollow });
    }
  }

  return {
    width,
    height,
    scale,
    shape,
    pitch,
    staggered,
    strokeWidth: (pal.isWire ? 2.2 : 1.35) * scale,
    dots,
  };
};

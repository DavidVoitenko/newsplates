import {
  TAU,
  backdropPalette,
  clampIntensity,
  frameScale,
  normalizePhase,
  seededUnit,
  type BackdropLayoutInput,
} from './shared';

export type MatrixGlyph = 'dot' | 'punch' | 'cross' | 'reticle';

export interface MatrixPoint {
  x: number;
  y: number;
  size: number;
  opacity: number;
  accent: boolean;
  hollow: boolean;
}

export interface DotMatrixLayout {
  width: number;
  height: number;
  scale: number;
  glyph: MatrixGlyph;
  pitch: number;
  cols: number;
  rows: number;
  strokeWidth: number;
  points: MatrixPoint[];
}

export const layoutDotMatrix = (input: BackdropLayoutInput): DotMatrixLayout => {
  const { width, height, scale } = frameScale(input.width, input.height);
  const phase = normalizePhase(input.phase);
  const k = clampIntensity(input.intensity);
  const seed = input.seed ?? 67;
  const pal = backdropPalette(input.theme);

  const glyph: MatrixGlyph = pal.isWire
    ? 'punch'
    : pal.isLedger
      ? 'cross'
      : pal.isNight
        ? 'reticle'
        : 'dot';
  const pitch = Math.max(24, Math.round((pal.isWire ? 56 : pal.isNight ? 68 : 52) * scale));
  const cols = Math.max(4, Math.floor(width / pitch));
  const rows = Math.max(4, Math.floor(height / pitch));
  const startX = (width - (cols - 1) * pitch) / 2;
  const startY = (height - (rows - 1) * pitch) / 2;
  const p1 = seededUnit(seed, 'p1') * TAU;
  const p2 = seededUnit(seed, 'p2') * TAU;
  const points: MatrixPoint[] = [];

  for (let row = 0; row < rows; row += 1) {
    const ny = rows > 1 ? row / (rows - 1) : 0.5;
    for (let col = 0; col < cols; col += 1) {
      const nx = cols > 1 ? col / (cols - 1) : 0.5;
      const s1 = 0.5 + 0.5 * Math.sin((nx * 2 - phase) * TAU + p1);
      const s2 = 0.5 + 0.5 * Math.cos((ny * 2 + nx + phase) * TAU + p2);
      const energy = 0.6 * s1 + 0.4 * s2;
      const accent = energy > 0.84;
      const hollow = pal.isWire ? energy > 0.48 && energy <= 0.78 : pal.isNight && !accent;
      const baseSize = (pal.isWire ? 4.2 : pal.isLedger ? 4.2 : 3.2) * scale;
      const size = baseSize + energy * (pal.isWire ? 6.0 : 4.4) * scale;
      const opacity =
        (pal.isWire ? (accent ? 0.54 : hollow ? 0.42 : 0.3) : accent ? 0.62 : 0.2 + 0.28 * energy) *
        k;

      points.push({
        x: startX + col * pitch,
        y: startY + row * pitch,
        size,
        opacity,
        accent,
        hollow,
      });
    }
  }

  return {
    width,
    height,
    scale,
    glyph,
    pitch,
    cols,
    rows,
    strokeWidth: (pal.isWire ? 2.4 : 1.8) * scale,
    points,
  };
};

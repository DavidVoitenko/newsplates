import {
  TAU,
  backdropPalette,
  clampIntensity,
  frameScale,
  normalizePhase,
  seededUnit,
  type BackdropLayoutInput,
} from './shared';

export type TileGeometry = 'square' | 'brick' | 'hex' | 'brackets';

export interface TileCell {
  cx: number;
  cy: number;
  width: number;
  height: number;
  path: string;
  wave: number;
  active: boolean;
  hatched: boolean;
  strokeWidth: number;
  opacity: number;
  dash?: string;
}

export interface TileGridLayout {
  width: number;
  height: number;
  scale: number;
  geometry: TileGeometry;
  cellSize: number;
  cells: TileCell[];
}

const hexPath = (cx: number, cy: number, r: number): string => {
  let d = '';
  for (let v = 0; v < 6; v += 1) {
    const a = (v * Math.PI) / 3;
    d += `${v === 0 ? 'M' : 'L'} ${(cx + Math.cos(a) * r).toFixed(1)} ${(cy + Math.sin(a) * r).toFixed(1)} `;
  }
  return `${d.trim()} Z`;
};

const bracketPath = (cx: number, cy: number, half: number, arm: number): string => {
  const l = cx - half;
  const r = cx + half;
  const t = cy - half;
  const b = cy + half;
  return [
    `M ${l.toFixed(1)} ${(t + arm).toFixed(1)} L ${l.toFixed(1)} ${t.toFixed(1)} L ${(l + arm).toFixed(1)} ${t.toFixed(1)}`,
    `M ${(r - arm).toFixed(1)} ${t.toFixed(1)} L ${r.toFixed(1)} ${t.toFixed(1)} L ${r.toFixed(1)} ${(t + arm).toFixed(1)}`,
    `M ${r.toFixed(1)} ${(b - arm).toFixed(1)} L ${r.toFixed(1)} ${b.toFixed(1)} L ${(r - arm).toFixed(1)} ${b.toFixed(1)}`,
    `M ${(l + arm).toFixed(1)} ${b.toFixed(1)} L ${l.toFixed(1)} ${b.toFixed(1)} L ${l.toFixed(1)} ${(b - arm).toFixed(1)}`,
  ].join(' ');
};

export const layoutTileGrid = (input: BackdropLayoutInput): TileGridLayout => {
  const { width, height, scale } = frameScale(input.width, input.height);
  const phase = normalizePhase(input.phase);
  const k = clampIntensity(input.intensity);
  const seed = input.seed ?? 41;
  const pal = backdropPalette(input.theme);

  const geometry: TileGeometry = pal.isWire
    ? 'brick'
    : pal.isLedger
      ? 'hex'
      : pal.isNight
        ? 'brackets'
        : 'square';

  const cellSize = Math.round((geometry === 'hex' ? 62 : geometry === 'brick' ? 96 : 84) * scale);
  const cxOrigin = width * (0.25 + seededUnit(seed, 'cx') * 0.5);
  const cyOrigin = height * (0.25 + seededUnit(seed, 'cy') * 0.5);
  const wavelength = Math.min(width, height) * (0.48 + seededUnit(seed, 'wl') * 0.24);
  const cells: TileCell[] = [];

  if (geometry === 'hex') {
    const stepX = cellSize * 1.5;
    const stepY = cellSize * Math.sqrt(3);
    const cols = Math.ceil(width / stepX) + 1;
    const rows = Math.ceil(height / stepY) + 1;
    for (let col = 0; col < cols; col += 1) {
      for (let row = 0; row < rows; row += 1) {
        const cx = col * stepX;
        const cy = row * stepY + (col % 2 === 1 ? stepY / 2 : 0);
        const wave =
          0.5 +
          0.5 * Math.sin((Math.hypot(cx - cxOrigin, cy - cyOrigin) / wavelength - phase) * TAU);
        const active = wave > 0.78;
        cells.push({
          cx,
          cy,
          width: cellSize * 2,
          height: stepY,
          path: hexPath(cx, cy, cellSize * 0.88),
          wave,
          active,
          hatched: false,
          strokeWidth: (active ? 1.8 : 1.0) * scale,
          opacity: (0.08 + 0.16 * wave * wave) * k,
        });
      }
    }
    return { width, height, scale, geometry, cellSize, cells };
  }

  const tileW = geometry === 'brick' ? cellSize * 1.45 : cellSize;
  const tileH = geometry === 'brick' ? cellSize * 0.72 : cellSize;
  const cols = Math.ceil(width / tileW) + 2;
  const rows = Math.ceil(height / tileH) + 1;

  for (let row = 0; row < rows; row += 1) {
    const shiftX = geometry === 'brick' && row % 2 === 1 ? tileW * 0.5 : 0;
    for (let col = -1; col < cols; col += 1) {
      const cx = (col + 0.5) * tileW + shiftX;
      const cy = (row + 0.5) * tileH;
      if (cx + tileW < 0 || cx - tileW > width) continue;
      const wave =
        0.5 + 0.5 * Math.sin((Math.hypot(cx - cxOrigin, cy - cyOrigin) / wavelength - phase) * TAU);
      const active = wave > 0.76;
      const hatched = geometry === 'brick' && wave > 0.76;
      const halfW = tileW * 0.44;
      const halfH = tileH * 0.44;
      const path =
        geometry === 'brackets'
          ? bracketPath(cx, cy, halfW, tileW * 0.14)
          : `M ${(cx - halfW).toFixed(1)} ${(cy - halfH).toFixed(1)} H ${(cx + halfW).toFixed(1)} V ${(cy + halfH).toFixed(1)} H ${(cx - halfW).toFixed(1)} Z`;

      cells.push({
        cx,
        cy,
        width: halfW * 2,
        height: halfH * 2,
        path,
        wave,
        active,
        hatched,
        strokeWidth: (geometry === 'brick' ? (active ? 2.6 : 1.2) : active ? 1.8 : 1.0) * scale,
        opacity: (geometry === 'brick' ? (active ? 0.24 : 0.13) : 0.08 + 0.17 * wave * wave) * k,
        dash:
          geometry === 'brick' && wave < 0.35
            ? `${Math.round(6 * scale)} ${Math.round(6 * scale)}`
            : undefined,
      });
    }
  }

  return { width, height, scale, geometry, cellSize, cells };
};

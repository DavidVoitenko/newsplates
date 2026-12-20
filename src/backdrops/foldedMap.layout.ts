import type { Rect } from '../core/types';
import {
  TAU,
  backdropPalette,
  clampIntensity,
  frameScale,
  normalizePhase,
  seededUnit,
  type BackdropLayoutInput,
} from './shared';

export interface MapPanel {
  rect: Rect;
  shaded: boolean;
  hatched: boolean;
  opacity: number;
}

export interface MapCrease {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  orientation: 'vertical' | 'horizontal';
  valley: boolean;
  strokeWidth: number;
  opacity: number;
  shadowWidth: number;
  shadowOpacity: number;
  highlightOpacity: number;
  dash?: string;
}

export interface GraticuleCurve {
  d: string;
  opacity: number;
  dash?: string;
}

export interface FoldedMapLayout {
  width: number;
  height: number;
  scale: number;
  cols: number;
  rows: number;
  panels: MapPanel[];
  creases: MapCrease[];
  graticule: GraticuleCurve[];
  routePath: string;
  routeOpacity: number;
  neatline: Rect | null;
}

export const layoutFoldedMap = (input: BackdropLayoutInput): FoldedMapLayout => {
  const { width, height, scale } = frameScale(input.width, input.height);
  const phase = normalizePhase(input.phase);
  const k = clampIntensity(input.intensity);
  const seed = input.seed ?? 79;
  const pal = backdropPalette(input.theme);

  const cols = width > height ? 4 : height > width ? 2 : 3;
  const rows = width > height ? 2 : height > width ? 4 : 3;
  const panelW = width / cols;
  const panelH = height / rows;

  const panels: MapPanel[] = [];
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const alt = (r + c) % 2 === 1;
      const pulse = 0.5 + 0.5 * Math.sin(phase * TAU + (r + c) * 0.9);
      panels.push({
        rect: { x: c * panelW, y: r * panelH, width: panelW, height: panelH },
        shaded: alt && !pal.isWire,
        hatched: alt && pal.isWire,
        opacity:
          (pal.isWire
            ? 0.18 + 0.08 * pulse
            : pal.isNight
              ? 0.1 + 0.06 * pulse
              : 0.065 + 0.045 * pulse) * k,
      });
    }
  }

  const creases: MapCrease[] = [];
  const wireDash = `${Math.round(12 * scale)} ${Math.round(7 * scale)}`;
  const shadowWidth = Math.round((pal.isWire ? 20 : 48) * scale);
  const shadowOpacity = (pal.isWire ? 0.24 : pal.isNight ? 0.44 : 0.24) * k;
  const highlightOpacity = (pal.isWire ? 0 : pal.isNight ? 0.18 : 0.45) * k;
  const creaseStroke = (pal.isWire ? 3.2 : 2.2) * scale;
  const creaseOpacity = (pal.isWire ? 0.58 : 0.48) * k;

  for (let c = 1; c < cols; c += 1) {
    const x = c * panelW;
    creases.push({
      x1: x,
      y1: 0,
      x2: x,
      y2: height,
      orientation: 'vertical',
      valley: c % 2 === 1,
      strokeWidth: creaseStroke,
      opacity: creaseOpacity,
      shadowWidth,
      shadowOpacity,
      highlightOpacity,
      dash: pal.isWire ? wireDash : undefined,
    });
  }
  for (let r = 1; r < rows; r += 1) {
    const y = r * panelH;
    creases.push({
      x1: 0,
      y1: y,
      x2: width,
      y2: y,
      orientation: 'horizontal',
      valley: r % 2 === 1,
      strokeWidth: creaseStroke,
      opacity: creaseOpacity,
      shadowWidth,
      shadowOpacity,
      highlightOpacity,
      dash: pal.isWire ? wireDash : undefined,
    });
  }

  const graticule: GraticuleCurve[] = [];
  const gratDash = pal.isNight ? `${Math.round(3 * scale)} ${Math.round(7 * scale)}` : undefined;
  const bend = 16 * scale * Math.sin(phase * TAU);
  for (let i = 1; i < cols * 2; i += 1) {
    const u = i / (cols * 2);
    const x = u * width;
    graticule.push({
      d: `M ${x.toFixed(1)} 0 Q ${(x + (u - 0.5) * bend * 2.2).toFixed(1)} ${(height / 2).toFixed(1)} ${x.toFixed(1)} ${height.toFixed(1)}`,
      opacity: (pal.isWire ? 0.28 : 0.26) * k,
      dash: gratDash,
    });
  }
  for (let j = 1; j < rows * 2; j += 1) {
    const v = j / (rows * 2);
    const y = v * height;
    graticule.push({
      d: `M 0 ${y.toFixed(1)} Q ${(width / 2).toFixed(1)} ${(y + (v - 0.5) * bend * 1.6).toFixed(1)} ${width.toFixed(1)} ${y.toFixed(1)}`,
      opacity: (pal.isWire ? 0.28 : 0.26) * k,
      dash: gratDash,
    });
  }

  const routeY0 = height * (0.25 + seededUnit(seed, 'ry0') * 0.5);
  const routeY1 = height * (0.25 + seededUnit(seed, 'ry1') * 0.5);
  const midY =
    (routeY0 + routeY1) / 2 + 34 * scale * Math.sin(phase * TAU + seededUnit(seed, 'rp') * TAU);
  const routePath = `M 0 ${routeY0.toFixed(1)} Q ${(width * 0.5).toFixed(1)} ${midY.toFixed(1)} ${width.toFixed(1)} ${routeY1.toFixed(1)}`;
  const pad = Math.round(32 * scale);
  const neatline: Rect | null = pal.isLedger
    ? { x: pad, y: pad, width: width - pad * 2, height: height - pad * 2 }
    : null;

  return {
    width,
    height,
    scale,
    cols,
    rows,
    panels,
    creases,
    graticule,
    routePath,
    routeOpacity: (pal.isWire ? 0.54 : 0.5) * k,
    neatline,
  };
};

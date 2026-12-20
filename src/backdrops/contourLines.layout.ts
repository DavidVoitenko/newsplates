import {
  TAU,
  backdropPalette,
  clampIntensity,
  frameScale,
  normalizePhase,
  seededUnit,
  type BackdropLayoutInput,
} from './shared';

export type ContourMode = 'waves' | 'faceted' | 'peaks' | 'bathymetry';

export interface ContourPath {
  d: string;
  closed: boolean;
  accent: boolean;
  indexLine: boolean;
  strokeWidth: number;
  opacity: number;
  dash?: string;
}

export interface SummitTick {
  x: number;
  y: number;
  size: number;
  opacity: number;
}

export interface ContourLinesLayout {
  width: number;
  height: number;
  scale: number;
  mode: ContourMode;
  paths: ContourPath[];
  ticks: SummitTick[];
}

const buildWaveContours = (
  width: number,
  height: number,
  scale: number,
  phase: number,
  seed: number,
  k: number,
  mode: 'waves' | 'faceted' | 'bathymetry',
): ContourPath[] => {
  const count = mode === 'faceted' ? 9 : 11;
  const segments = mode === 'faceted' ? 14 : 44;
  const accentIdx = Math.floor(seededUnit(seed, 'accent') * (count - 2)) + 1;
  const paths: ContourPath[] = [];

  for (let i = 0; i < count; i += 1) {
    const r = (key: string) => seededUnit(seed, `c-${i}-${key}`);
    const baseY = ((i + 0.65) / (count + 0.3)) * height;
    const amp = (24 + r('amp') * 36) * scale;
    const freq = 1.1 + r('freq') * 1.4;
    const p1 = r('p1') * TAU;
    const amp2 = (8 + r('amp2') * 16) * scale;
    const freq2 = 2.4 + r('freq2') * 1.8;
    const p2 = r('p2') * TAU;
    const breath = 1 + 0.24 * Math.sin(phase * TAU + r('bp') * TAU);
    const bob = (8 + r('bob') * 10) * scale * Math.sin(phase * TAU + r('bobp') * TAU);

    let d = '';
    for (let s = 0; s <= segments; s += 1) {
      const u = s / segments;
      const y =
        baseY +
        bob +
        amp * breath * Math.sin(u * freq * TAU + p1) +
        amp2 * Math.sin(u * freq2 * TAU + p2);
      d += `${s === 0 ? 'M' : 'L'} ${(u * width).toFixed(1)} ${y.toFixed(1)} `;
    }

    const indexLine = i % 3 === 0;
    const accent = i === accentIdx;
    const dash =
      mode === 'faceted'
        ? i % 3 === 1
          ? `${Math.round(12 * scale)} ${Math.round(6 * scale)}`
          : i % 3 === 2
            ? `${Math.round(4 * scale)} ${Math.round(5 * scale)}`
            : undefined
        : mode === 'bathymetry' && !indexLine && !accent
          ? `${Math.round(6 * scale)} ${Math.round(7 * scale)}`
          : undefined;
    const strokeWidth =
      mode === 'faceted'
        ? (indexLine ? 3.6 : i % 3 === 1 ? 2.2 : 1.5) * scale
        : (accent ? 2.8 : indexLine ? 2.3 : 1.5) * scale;
    const baseOpacity =
      mode === 'faceted' ? (indexLine ? 0.52 : 0.36) : accent ? 0.62 : indexLine ? 0.44 : 0.28;

    paths.push({
      d: d.trim(),
      closed: false,
      accent,
      indexLine,
      strokeWidth,
      opacity: baseOpacity * k,
      dash,
    });
  }
  return paths;
};

const buildPeakContours = (
  width: number,
  height: number,
  scale: number,
  phase: number,
  seed: number,
  k: number,
): { paths: ContourPath[]; ticks: SummitTick[] } => {
  const peakCount = 3;
  const levels = 6;
  const steps = 42;
  const baseAngle = seededUnit(seed, 'baseAng') * TAU;
  const paths: ContourPath[] = [];
  const ticks: SummitTick[] = [];

  for (let pi = 0; pi < peakCount; pi += 1) {
    const r = (key: string) => seededUnit(seed, `pk-${pi}-${key}`);
    const ang = baseAngle + (pi / peakCount) * TAU + (r('j') - 0.5) * 0.55;
    const px = width * 0.5 + Math.cos(ang) * width * (0.22 + r('d') * 0.12);
    const py = height * 0.5 + Math.sin(ang) * height * (0.2 + r('d2') * 0.12);
    const wx = 12 * scale * Math.sin(phase * TAU + r('wx') * TAU);
    const wy = 10 * scale * Math.cos(phase * TAU + r('wy') * TAU);
    const breathe = 1 + 0.08 * Math.sin(phase * TAU + r('br') * TAU);
    const maxR = Math.min(width, height) * (0.22 + r('rad') * 0.12);
    const w1 = 0.05 + r('w1') * 0.05;
    const n1 = 3 + Math.round(r('n1'));
    const p1 = r('p1') * TAU;

    ticks.push({ x: px + wx, y: py + wy, size: 9 * scale, opacity: 0.6 * k });

    for (let lv = 0; lv < levels; lv += 1) {
      const rr = maxR * ((lv + 1) / levels) * breathe;
      let d = '';
      for (let s = 0; s <= steps; s += 1) {
        const theta = (s / steps) * TAU;
        const rad = rr * (1 + w1 * Math.sin(theta * n1 + p1));
        d += `${s === 0 ? 'M' : 'L'} ${(px + wx + Math.cos(theta) * rad * 1.18).toFixed(1)} ${(py + wy + Math.sin(theta) * rad).toFixed(1)} `;
      }
      const accent = lv === 0;
      const indexLine = lv === 2 || lv === 5;
      paths.push({
        d: `${d.trim()} Z`,
        closed: true,
        accent,
        indexLine,
        strokeWidth: (accent ? 2.6 : indexLine ? 2.0 : 1.4) * scale,
        opacity: (accent ? 0.6 : indexLine ? 0.42 : 0.26) * k,
      });
    }
  }
  return { paths, ticks };
};

export const layoutContourLines = (input: BackdropLayoutInput): ContourLinesLayout => {
  const { width, height, scale } = frameScale(input.width, input.height);
  const phase = normalizePhase(input.phase);
  const k = clampIntensity(input.intensity);
  const seed = input.seed ?? 23;
  const pal = backdropPalette(input.theme);
  const mode: ContourMode = pal.isWire
    ? 'faceted'
    : pal.isLedger
      ? 'peaks'
      : pal.isNight
        ? 'bathymetry'
        : 'waves';

  if (mode === 'peaks') {
    return {
      width,
      height,
      scale,
      mode,
      ...buildPeakContours(width, height, scale, phase, seed, k),
    };
  }
  const paths = buildWaveContours(width, height, scale, phase, seed, k, mode);
  const ticks: SummitTick[] =
    mode === 'bathymetry'
      ? [0.24, 0.52, 0.78].map((u, idx) => ({
          x: width * u,
          y: height * (0.28 + idx * 0.22) + 8 * scale * Math.sin(phase * TAU + idx),
          size: 10 * scale,
          opacity: 0.56 * k,
        }))
      : [];
  return { width, height, scale, mode, paths, ticks };
};

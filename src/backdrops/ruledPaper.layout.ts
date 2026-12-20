import {
  TAU,
  backdropPalette,
  clampIntensity,
  frameScale,
  normalizePhase,
  type BackdropLayoutInput,
} from './shared';

export interface RuledLine {
  y: number;
  major: boolean;
  strokeWidth: number;
  opacity: number;
  dash?: string;
}

export interface VerticalRule {
  x: number;
  accent: boolean;
  strokeWidth: number;
  opacity: number;
  dash?: string;
}

export interface PunchTick {
  x: number;
  y: number;
  width: number;
  height: number;
  opacity: number;
}

export interface RuledPaperLayout {
  width: number;
  height: number;
  scale: number;
  pitch: number;
  majorEvery: number;
  columnCount: number;
  lines: RuledLine[];
  verticals: VerticalRule[];
  punches: PunchTick[];
  cursorY: number;
  cursorHeight: number;
  cursorOpacity: number;
}

export const layoutRuledPaper = (input: BackdropLayoutInput): RuledPaperLayout => {
  const { width, height, scale } = frameScale(input.width, input.height);
  const phase = normalizePhase(input.phase);
  const k = clampIntensity(input.intensity);
  const pal = backdropPalette(input.theme);

  const pitch = Math.round((pal.isWire ? 44 : pal.isLedger ? 36 : pal.isNight ? 48 : 40) * scale);
  const majorEvery = pal.isLedger ? 5 : 4;
  // Drift by one major-rule period so cadence aligns seamlessly at phase 0 and 1.
  const drift = phase * pitch * majorEvery;
  const endIdx = Math.ceil(height / pitch) + 1;

  const lines: RuledLine[] = [];
  for (let i = -majorEvery; i <= endIdx; i += 1) {
    const y = i * pitch + drift;
    if (y < -2 || y > height + 2) continue;
    const mod = ((i % majorEvery) + majorEvery) % majorEvery;
    const major = mod === 0;
    const mid = pal.isWire && mod === 2;
    lines.push({
      y,
      major,
      strokeWidth: (pal.isWire ? (major ? 3.2 : 1.5) : major ? 2.0 : 1.25) * scale,
      opacity: (pal.isWire ? (major ? 0.46 : 0.26) : major ? 0.42 : 0.28) * k,
      dash:
        pal.isNight && !major
          ? `${Math.round(5 * scale)} ${Math.round(8 * scale)}`
          : mid
            ? `${Math.round(10 * scale)} ${Math.round(6 * scale)}`
            : undefined,
    });
  }

  const columnCount = width > height ? 4 : height > width ? 2 : 3;
  const verticals: VerticalRule[] = [];
  const punches: PunchTick[] = [];

  if (pal.isLedger) {
    const marginX = Math.round(74 * scale);
    verticals.push(
      { x: marginX, accent: true, strokeWidth: 2.0 * scale, opacity: 0.58 * k },
      { x: marginX + 6 * scale, accent: true, strokeWidth: 1.3 * scale, opacity: 0.38 * k },
    );
    const colStart = width * 0.62;
    const colGap = (width - colStart - 40 * scale) / 3;
    for (let c = 0; c < 3; c += 1) {
      verticals.push({
        x: colStart + c * colGap,
        accent: false,
        strokeWidth: 1.3 * scale,
        opacity: 0.34 * k,
      });
    }
  } else if (pal.isBroadsheet) {
    const margin = Math.round(64 * scale);
    const span = width - margin * 2;
    for (let c = 1; c < columnCount; c += 1) {
      verticals.push({
        x: margin + (span * c) / columnCount,
        accent: false,
        strokeWidth: 1.5 * scale,
        opacity: 0.36 * k,
      });
    }
  } else if (pal.isWire) {
    const punchX = Math.round(28 * scale);
    const punchW = Math.round(16 * scale);
    const punchH = Math.round(8 * scale);
    for (const line of lines) {
      if (line.major)
        punches.push({
          x: punchX,
          y: line.y - punchH / 2,
          width: punchW,
          height: punchH,
          opacity: 0.48 * k,
        });
    }
    verticals.push({
      x: Math.round(60 * scale),
      accent: false,
      strokeWidth: 2.8 * scale,
      opacity: 0.42 * k,
    });
  } else {
    const margin = Math.round(56 * scale);
    const span = width - margin * 2;
    for (let c = 1; c < columnCount; c += 1) {
      verticals.push({
        x: margin + (span * c) / columnCount,
        accent: false,
        strokeWidth: 1.3 * scale,
        opacity: 0.36 * k,
        dash: `${Math.round(3 * scale)} ${Math.round(7 * scale)}`,
      });
    }
  }

  const cursorY = height * 0.14 + (0.5 - 0.5 * Math.cos(phase * TAU)) * height * 0.72;
  const cursorHeight = (pal.isWire ? 6 : pal.isLedger ? pitch : 2.8) * scale;
  const cursorOpacity = (pal.isLedger ? 0.18 : pal.isWire ? 0.48 : 0.56) * k;

  return {
    width,
    height,
    scale,
    pitch,
    majorEvery,
    columnCount,
    lines,
    verticals,
    punches,
    cursorY,
    cursorHeight,
    cursorOpacity,
  };
};

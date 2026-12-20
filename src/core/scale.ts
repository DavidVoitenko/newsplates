import type { Rect } from './types';

export const niceStep = (rawSpan: number, targetTicks = 5): number => {
  const divisions = Math.max(1, Math.round(targetTicks) - 1);
  const raw = Math.abs(rawSpan) / divisions;
  if (!Number.isFinite(raw) || raw <= 0) return 1;
  const power = 10 ** Math.floor(Math.log10(raw));
  const norm = raw / power;
  const factor = norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 2.5 ? 2.5 : norm <= 5 ? 5 : 10;
  return factor * power;
};

const normalizeZero = (value: number): number => (Math.abs(value) < 1e-12 ? 0 : value);

export interface DomainOptions {
  includeZero?: boolean;
  padding?: number;
  min?: number;
  max?: number;
  tickCount?: number;
}

export interface NumericDomain {
  min: number;
  max: number;
  step: number;
  ticks: number[];
}

export const computeDomain = (
  values: readonly number[],
  options: DomainOptions = {},
): NumericDomain => {
  const tickCount = Math.max(2, Math.min(8, Math.round(options.tickCount ?? 5)));
  const finite = values.filter((v) => Number.isFinite(v));
  const includeZero = options.includeZero ?? false;
  const padRatio = options.padding ?? 0;

  let rawMin = finite.length > 0 ? Math.min(...finite) : 0;
  let rawMax = finite.length > 0 ? Math.max(...finite) : 1;
  if (includeZero) {
    rawMin = Math.min(0, rawMin);
    rawMax = Math.max(0, rawMax);
  }
  if (options.min !== undefined && Number.isFinite(options.min)) rawMin = options.min;
  if (options.max !== undefined && Number.isFinite(options.max)) rawMax = options.max;

  if (rawMin === rawMax) {
    if (includeZero && rawMin === 0) {
      rawMin = 0;
      rawMax = 1;
    } else {
      const pad = Math.abs(rawMin) * 0.15 || 1;
      rawMin -= pad;
      rawMax += pad;
    }
  } else if (padRatio > 0) {
    const pad = (rawMax - rawMin) * padRatio;
    if (options.min === undefined && !(includeZero && rawMin === 0)) rawMin -= pad;
    if (options.max === undefined && !(includeZero && rawMax === 0)) rawMax += pad;
  }

  const step = niceStep(rawMax - rawMin, tickCount);
  const min = normalizeZero(
    options.min !== undefined ? options.min : Math.floor(rawMin / step) * step,
  );
  let max = normalizeZero(
    options.max !== undefined ? options.max : Math.ceil(rawMax / step) * step,
  );
  if (max <= min) max = normalizeZero(min + step);

  const ticks: number[] = [];
  const start = Math.ceil((min - step * 1e-6) / step) * step;
  for (let v = start; v <= max + step * 1e-6 && ticks.length < 16; v += step) {
    const clean = normalizeZero(Math.round(v / step) * step);
    if (clean >= min - step * 1e-6 && clean <= max + step * 1e-6) {
      ticks.push(clean);
    }
  }
  if (ticks.length < 2) return { min, max, step, ticks: [min, max] };
  return { min, max, step, ticks };
};

export const linearScale = (
  domain: readonly [number, number],
  range: readonly [number, number],
): ((value: number) => number) => {
  const [d0, d1] = domain;
  const [r0, r1] = range;
  const span = d1 - d0;
  if (!Number.isFinite(span) || span === 0) {
    return () => (r0 + r1) / 2;
  }
  return (value: number) => {
    const safe = Number.isFinite(value) ? value : d0;
    return r0 + ((safe - d0) / span) * (r1 - r0);
  };
};

export const rectsOverlap = (a: Rect, b: Rect, epsilon = 0.01): boolean =>
  !(
    a.x + a.width <= b.x + epsilon ||
    b.x + b.width <= a.x + epsilon ||
    a.y + a.height <= b.y + epsilon ||
    b.y + b.height <= a.y + epsilon
  );

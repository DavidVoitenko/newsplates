import { geoArea, type GeoPermissibleObjects } from 'd3-geo';
import type { Feature, FeatureCollection, Geometry, MultiLineString, Polygon } from 'geojson';
import { feature, mesh } from 'topojson-client';
import type { GeometryCollection, Topology } from 'topojson-specification';
import worldAtlasRaw from 'world-atlas/countries-110m.json';
import { rectsOverlap } from '../core/scale';
import { measureTextWidth, truncateText } from '../core/text';
import type { Rect, Theme } from '../core/types';

export type CountryProps = { name: string };
export type CountryFeature = Feature<Geometry, CountryProps>;

interface WorldAtlasObjects {
  [key: string]: GeometryCollection<CountryProps> | GeometryCollection;
  countries: GeometryCollection<CountryProps>;
  land: GeometryCollection;
}

const topology = worldAtlasRaw as unknown as Topology<WorldAtlasObjects>;

export const worldCountries: FeatureCollection<Geometry, CountryProps> = feature<CountryProps>(
  topology,
  topology.objects.countries,
);

export const worldCountriesInhabited: FeatureCollection<Geometry, CountryProps> = {
  type: 'FeatureCollection',
  features: worldCountries.features.filter((f) => String(f.id ?? '').padStart(3, '0') !== '010'),
};

export const worldLand: FeatureCollection<Geometry> = feature(topology, topology.objects.land);

export const worldBorders: MultiLineString = mesh(
  topology,
  topology.objects.countries,
  (a, b) => a !== b,
);

const normalizeName = (raw: string): string =>
  raw
    .normalize('NFKC')
    .trim()
    .toLowerCase()
    .replaceAll('.', '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

export const countryKeyForFeature = (f: CountryFeature): string =>
  f.id !== undefined && f.id !== null
    ? String(f.id).padStart(3, '0')
    : `name:${normalizeName(f.properties?.name ?? '')}`;

const ISO_TO_NUMERIC: Readonly<Record<string, string>> = {
  AE: '784',
  ARE: '784',
  AR: '032',
  ARG: '032',
  AT: '040',
  AUT: '040',
  AU: '036',
  AUS: '036',
  BD: '050',
  BGD: '050',
  BE: '056',
  BEL: '056',
  BR: '076',
  BRA: '076',
  CA: '124',
  CAN: '124',
  CD: '180',
  COD: '180',
  CH: '756',
  CHE: '756',
  CL: '152',
  CHL: '152',
  CN: '156',
  CHN: '156',
  CO: '170',
  COL: '170',
  CZ: '203',
  CZE: '203',
  DE: '276',
  DEU: '276',
  DK: '208',
  DNK: '208',
  DZ: '012',
  DZA: '012',
  EG: '818',
  EGY: '818',
  ES: '724',
  ESP: '724',
  ET: '231',
  ETH: '231',
  FI: '246',
  FIN: '246',
  FR: '250',
  FRA: '250',
  GB: '826',
  GBR: '826',
  UK: '826',
  GL: '304',
  GRL: '304',
  GR: '300',
  GRC: '300',
  HU: '348',
  HUN: '348',
  ID: '360',
  IDN: '360',
  IE: '372',
  IRL: '372',
  IL: '376',
  ISR: '376',
  IN: '356',
  IND: '356',
  IR: '364',
  IRN: '364',
  IS: '352',
  ISL: '352',
  IT: '380',
  ITA: '380',
  JP: '392',
  JPN: '392',
  KE: '404',
  KEN: '404',
  KR: '410',
  KOR: '410',
  KZ: '398',
  KAZ: '398',
  LY: '434',
  LBY: '434',
  MA: '504',
  MAR: '504',
  MN: '496',
  MNG: '496',
  MX: '484',
  MEX: '484',
  MY: '458',
  MYS: '458',
  NG: '566',
  NGA: '566',
  NL: '528',
  NLD: '528',
  NO: '578',
  NOR: '578',
  NZ: '554',
  NZL: '554',
  PA: '591',
  PAN: '591',
  PE: '604',
  PER: '604',
  PH: '608',
  PHL: '608',
  PK: '586',
  PAK: '586',
  PL: '616',
  POL: '616',
  PT: '620',
  PRT: '620',
  RO: '642',
  ROU: '642',
  RU: '643',
  RUS: '643',
  SA: '682',
  SAU: '682',
  SD: '729',
  SDN: '729',
  SE: '752',
  SWE: '752',
  TD: '148',
  TCD: '148',
  TH: '764',
  THA: '764',
  TR: '792',
  TUR: '792',
  TW: '158',
  TWN: '158',
  UA: '804',
  UKR: '804',
  US: '840',
  USA: '840',
  VN: '704',
  VNM: '704',
  ZA: '710',
  ZAF: '710',
};

const NAME_ALIASES: Readonly<Record<string, string>> = {
  'united states': '840',
  'united states of america': '840',
  'czech republic': '203',
  'dr congo': '180',
  drc: '180',
  'ivory coast': '384',
  uae: '784',
};

const FEATURE_NAMES = new Map<string, string>();
const NAME_TO_KEY = new Map<string, string>();
for (const f of worldCountries.features) {
  const key = countryKeyForFeature(f);
  const name = f.properties?.name ?? key;
  FEATURE_NAMES.set(key, name);
  NAME_TO_KEY.set(normalizeName(name), key);
}

export const resolveCountryKey = (raw: string): string | null => {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (/^\d{1,3}$/.test(trimmed)) {
    const padded = trimmed.padStart(3, '0');
    return FEATURE_NAMES.has(padded) ? padded : null;
  }
  const upper = trimmed.toUpperCase();
  if (ISO_TO_NUMERIC[upper] && FEATURE_NAMES.has(ISO_TO_NUMERIC[upper])) {
    return ISO_TO_NUMERIC[upper];
  }
  const norm = normalizeName(trimmed);
  if (NAME_ALIASES[norm] && FEATURE_NAMES.has(NAME_ALIASES[norm])) return NAME_ALIASES[norm];
  return NAME_TO_KEY.get(norm) ?? null;
};

export const countryNameForKey = (key: string): string => FEATURE_NAMES.get(key) ?? key;

/** Picks the largest polygon ring so multi-polygon countries center on their mainland. */
export const primaryPolygon = (f: CountryFeature): GeoPermissibleObjects => {
  if (f.geometry.type !== 'MultiPolygon' || f.geometry.coordinates.length <= 1) return f;
  let best: Polygon = { type: 'Polygon', coordinates: f.geometry.coordinates[0] };
  let bestArea = geoArea(best);
  for (let i = 1; i < f.geometry.coordinates.length; i += 1) {
    const candidate: Polygon = { type: 'Polygon', coordinates: f.geometry.coordinates[i] };
    const area = geoArea(candidate);
    if (area > bestArea) {
      bestArea = area;
      best = candidate;
    }
  }
  return best;
};

export interface GeoPoint {
  lat: number;
  lon: number;
}

const EPS = 1e-9;
const EARTH_RADIUS_KM = 6371.0088;
const DEG = Math.PI / 180;

const posMod = (v: number, m: number): number => ((v % m) + m) % m;
const cleanZero = (v: number): number => (Math.abs(v) < 1e-12 ? 0 : v);

export const clampLat = (lat: number): number =>
  Number.isFinite(lat) ? cleanZero(Math.max(-90, Math.min(90, lat))) : 0;

export const normalizeLon = (lon: number): number =>
  Number.isFinite(lon) ? cleanZero(posMod(lon + 180, 360) - 180) : 0;

export const shortestLonDelta = (from: number, to: number): number => normalizeLon(to - from);

export const interpolateLon = (from: number, to: number, t: number): number => {
  const u = Math.max(0, Math.min(1, Number.isFinite(t) ? t : 0));
  return normalizeLon(normalizeLon(from) + shortestLonDelta(from, to) * u);
};

export interface LonInterval {
  west: number;
  east: number;
  span: number;
  center: number;
  wrapped: boolean;
}

export const minimumLonInterval = (longitudes: readonly number[]): LonInterval => {
  const sorted = [...new Set(longitudes.filter(Number.isFinite).map((l) => posMod(l, 360)))].sort(
    (a, b) => a - b,
  );
  if (sorted.length === 0) return { west: 0, east: 0, span: 0, center: 0, wrapped: false };
  if (sorted.length === 1) {
    const lon = normalizeLon(sorted[0]);
    return { west: lon, east: lon, span: 0, center: lon, wrapped: false };
  }
  let maxGap = -1;
  let start360 = sorted[0];
  for (let i = 0; i < sorted.length; i += 1) {
    const cur = sorted[i];
    const next = i === sorted.length - 1 ? sorted[0] + 360 : sorted[i + 1];
    const gap = next - cur;
    const cand = posMod(next, 360);
    if (gap > maxGap + EPS || (Math.abs(gap - maxGap) <= EPS && cand < start360)) {
      maxGap = gap;
      start360 = cand;
    }
  }
  const span = Math.max(0, Math.min(360 - EPS, 360 - maxGap));
  const west = normalizeLon(start360);
  return {
    west,
    east: normalizeLon(west + span),
    span,
    center: normalizeLon(west + span / 2),
    wrapped: span > EPS && west + span > 180 + EPS,
  };
};

type Vec3 = readonly [number, number, number];

const toVec = (p: GeoPoint): Vec3 => {
  const lat = clampLat(p.lat) * DEG;
  const lon = normalizeLon(p.lon) * DEG;
  const cl = Math.cos(lat);
  return [cl * Math.cos(lon), cl * Math.sin(lon), Math.sin(lat)];
};

const dot3 = (a: Vec3, b: Vec3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

export const horizonDot = (point: GeoPoint, center: GeoPoint): number =>
  dot3(toVec(point), toVec(center));

export const greatCircleRadians = (a: GeoPoint, b: GeoPoint): number =>
  Math.acos(Math.max(-1, Math.min(1, dot3(toVec(a), toVec(b)))));

export const greatCircleDistanceKm = (a: GeoPoint, b: GeoPoint): number =>
  greatCircleRadians(a, b) * EARTH_RADIUS_KM;

export const interpolateGreatCircle = (a: GeoPoint, b: GeoPoint, t: number): GeoPoint => {
  const u = Math.max(0, Math.min(1, Number.isFinite(t) ? t : 0));
  const start = { lat: clampLat(a.lat), lon: normalizeLon(a.lon) };
  const end = { lat: clampLat(b.lat), lon: normalizeLon(b.lon) };
  if (u <= 0) return start;
  if (u >= 1) return end;
  const v0 = toVec(start);
  const v1 = toVec(end);
  const cos = Math.max(-1, Math.min(1, dot3(v0, v1)));
  if (cos > 1 - EPS) {
    return {
      lat: start.lat + (end.lat - start.lat) * u,
      lon: interpolateLon(start.lon, end.lon, u),
    };
  }
  const angle = Math.acos(cos);
  const sin = Math.sin(angle);
  if (sin < EPS) {
    // Antipodal endpoints: pick a deterministic orthogonal meridian.
    const axis: Vec3 = Math.abs(v0[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0];
    const perpRaw: Vec3 = [
      v0[1] * axis[2] - v0[2] * axis[1],
      v0[2] * axis[0] - v0[0] * axis[2],
      v0[0] * axis[1] - v0[1] * axis[0],
    ];
    const len = Math.hypot(perpRaw[0], perpRaw[1], perpRaw[2]) || 1;
    const c = Math.cos(Math.PI * u);
    const s = Math.sin(Math.PI * u);
    const vx = v0[0] * c + (perpRaw[0] / len) * s;
    const vy = v0[1] * c + (perpRaw[1] / len) * s;
    const vz = v0[2] * c + (perpRaw[2] / len) * s;
    return {
      lat: cleanZero(Math.asin(Math.max(-1, Math.min(1, vz))) / DEG),
      lon: normalizeLon(Math.atan2(vy, vx) / DEG),
    };
  }
  const w0 = Math.sin((1 - u) * angle) / sin;
  const w1 = Math.sin(u * angle) / sin;
  const vx = v0[0] * w0 + v1[0] * w1;
  const vy = v0[1] * w0 + v1[1] * w1;
  const vz = v0[2] * w0 + v1[2] * w1;
  const len = Math.hypot(vx, vy, vz) || 1;
  return {
    lat: cleanZero(Math.asin(Math.max(-1, Math.min(1, vz / len))) / DEG),
    lon: normalizeLon(Math.atan2(vy / len, vx / len) / DEG),
  };
};

export const sampleGreatCircle = (a: GeoPoint, b: GeoPoint, segments = 48): GeoPoint[] => {
  const count = Math.max(1, Math.min(256, Math.floor(segments)));
  return Array.from({ length: count + 1 }, (_, i) => interpolateGreatCircle(a, b, i / count));
};

export const splitAntimeridian = (points: readonly GeoPoint[]): GeoPoint[][] => {
  const out: GeoPoint[][] = [];
  let seg: GeoPoint[] = [];
  for (const raw of points) {
    const p = { lat: clampLat(raw.lat), lon: normalizeLon(raw.lon) };
    if (seg.length === 0) {
      seg.push(p);
      continue;
    }
    const prev = seg[seg.length - 1];
    const dLon = p.lon - prev.lon;
    if (Math.abs(dLon) <= 180 + EPS) {
      seg.push(p);
      continue;
    }
    const short = dLon > 180 ? dLon - 360 : dLon + 360;
    const seamLon = short > 0 ? 180 : -180;
    const frac = Math.max(0, Math.min(1, (seamLon - prev.lon) / short));
    const seamLat = prev.lat + (p.lat - prev.lat) * frac;
    seg.push({ lat: seamLat, lon: seamLon });
    out.push(seg);
    seg = [{ lat: seamLat, lon: -seamLon }, p];
  }
  if (seg.length > 0) out.push(seg);
  return out;
};

const parseRgb = (hex: string): [number, number, number] => {
  const clean = hex.trim().replace(/^#/, '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  if (!/^[0-9a-fA-F]{6}$/.test(full)) return [0, 0, 0];
  return [
    parseInt(full.slice(0, 2), 16),
    parseInt(full.slice(2, 4), 16),
    parseInt(full.slice(4, 6), 16),
  ];
};

const toLinear = (c: number): number => {
  const s = c / 255;
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
};

export const relativeLuminance = (hex: string): number => {
  const [r, g, b] = parseRgb(hex);
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
};

export const contrastRatio = (hexA: string, hexB: string): number => {
  const l1 = relativeLuminance(hexA);
  const l2 = relativeLuminance(hexB);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
};

export const labelPlateColors = (
  theme: Theme,
  emphasized = false,
): { bg: string; fg: string; border: string; valueFg: string } => {
  if (theme.frame === 'block') {
    return { bg: theme.ink, fg: theme.paper, border: theme.ink, valueFg: theme.paper };
  }
  if (theme.frame === 'hairline') {
    return {
      bg: theme.paper,
      fg: theme.ink,
      border: emphasized ? theme.accent : theme.rule,
      valueFg: theme.accent,
    };
  }
  if (theme.frame === 'ruled') {
    return {
      bg: theme.paper,
      fg: theme.ink,
      border: emphasized ? theme.accent : theme.ink,
      valueFg: emphasized ? theme.accent : theme.ink,
    };
  }
  return {
    bg: theme.paper,
    fg: theme.ink,
    border: emphasized ? theme.accent : theme.ink,
    valueFg: theme.ink,
  };
};

export interface MapLabelRequest {
  id: string;
  text: string;
  shortText?: string;
  subtext?: string;
  x: number;
  y: number;
  priority: number;
}

export interface PlacedMapLabel {
  id: string;
  text: string;
  subtext?: string;
  anchorX: number;
  anchorY: number;
  box: Rect;
  leaderPath: string | null;
}

const DIRECTIONS: readonly { dx: number; dy: number }[] = [
  { dx: 1, dy: -0.75 },
  { dx: 1, dy: 0.75 },
  { dx: -1, dy: -0.75 },
  { dx: -1, dy: 0.75 },
  { dx: 0, dy: -1.15 },
  { dx: 0, dy: 1.15 },
  { dx: 1.25, dy: 0 },
  { dx: -1.25, dy: 0 },
];

/** Deterministic multi-ring greedy placer that guarantees zero box or marker collisions. */
export const placeMapLabels = ({
  items,
  bounds,
  fontSize,
  subtextSize,
  markerRadius,
  paddingX,
  paddingY,
  gap,
  reserved = [],
  markerPoints = [],
}: {
  items: readonly MapLabelRequest[];
  bounds: Rect;
  fontSize: number;
  subtextSize?: number;
  markerRadius: number;
  paddingX: number;
  paddingY: number;
  gap: number;
  reserved?: readonly Rect[];
  markerPoints?: readonly { id: string; x: number; y: number }[];
}): PlacedMapLabel[] => {
  const ranked = items
    .map((item, idx) => ({ item, idx }))
    .sort((a, b) => b.item.priority - a.item.priority || a.idx - b.idx);
  const placed: PlacedMapLabel[] = [];
  const margin = Math.max(4, Math.round(gap * 0.5));
  const maxBoxW = Math.max(80, Math.min(bounds.width * 0.42, fontSize * 12));
  const subFs = subtextSize ?? Math.round(fontSize * 0.92);
  const markerBoxes = markerPoints.map((m) => ({
    id: m.id,
    box: {
      x: m.x - markerRadius - 3,
      y: m.y - markerRadius - 3,
      width: (markerRadius + 3) * 2,
      height: (markerRadius + 3) * 2,
    },
  }));

  const expand = (r: Rect, pad: number): Rect => ({
    x: r.x - pad,
    y: r.y - pad,
    width: r.width + pad * 2,
    height: r.height + pad * 2,
  });

  const fits = (box: Rect, id: string): boolean => {
    if (
      box.x < bounds.x + margin ||
      box.y < bounds.y + margin ||
      box.x + box.width > bounds.x + bounds.width - margin ||
      box.y + box.height > bounds.y + bounds.height - margin
    ) {
      return false;
    }
    const padded = expand(box, gap * 0.5);
    if (placed.some((p) => rectsOverlap(padded, expand(p.box, gap * 0.5)))) return false;
    if (reserved.some((r) => rectsOverlap(padded, r))) return false;
    if (markerBoxes.some((m) => m.id !== id && rectsOverlap(box, m.box))) return false;
    return true;
  };

  for (const { item } of ranked) {
    const fullText = truncateText(item.text, maxBoxW - paddingX * 2, fontSize, 'text');
    const variants: string[] = [fullText];
    if (item.shortText && item.shortText.trim() && item.shortText.trim() !== fullText) {
      variants.push(truncateText(item.shortText.trim(), maxBoxW - paddingX * 2, fontSize, 'text'));
    }
    let chosen: PlacedMapLabel | null = null;
    const baseR = markerRadius + gap + 6;
    const rings = [1, 2.2, 3.6, 5.2, 7.0];

    for (const text of variants) {
      const textW = measureTextWidth(text, fontSize, 'text');
      const subW = item.subtext ? measureTextWidth(item.subtext, subFs, 'figures') : 0;
      const boxW = Math.ceil(Math.max(textW, subW) + paddingX * 2);
      const boxH = Math.ceil(
        (item.subtext ? fontSize * 1.15 + subFs * 1.15 : fontSize * 1.2) + paddingY * 2,
      );
      for (const mult of rings) {
        const dist = baseR * mult;
        for (const dir of DIRECTIONS) {
          const x =
            dir.dx > 0
              ? item.x + dist * dir.dx
              : dir.dx < 0
                ? item.x + dist * dir.dx - boxW
                : item.x - boxW / 2;
          const y =
            dir.dy > 0
              ? item.y + dist * dir.dy
              : dir.dy < 0
                ? item.y + dist * dir.dy - boxH
                : item.y - boxH / 2;
          const box: Rect = { x, y, width: boxW, height: boxH };
          if (!fits(box, item.id)) continue;
          const cx = Math.max(box.x, Math.min(box.x + box.width, item.x));
          const cy = Math.max(box.y, Math.min(box.y + box.height, item.y));
          const d = Math.hypot(cx - item.x, cy - item.y);
          chosen = {
            id: item.id,
            text,
            subtext: item.subtext,
            anchorX: item.x,
            anchorY: item.y,
            box,
            leaderPath:
              d > markerRadius + 4
                ? `M ${item.x.toFixed(1)} ${item.y.toFixed(1)} L ${cx.toFixed(1)} ${cy.toFixed(1)}`
                : null,
          };
          break;
        }
        if (chosen) break;
      }
      if (chosen) break;
    }
    if (chosen) placed.push(chosen);
  }
  return placed;
};

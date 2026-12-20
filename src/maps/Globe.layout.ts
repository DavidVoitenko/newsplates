import { geoGraticule, geoOrthographic, geoPath } from 'd3-geo';
import type { LineString } from 'geojson';
import { fitText, truncateText } from '../core/text';
import type { FrameStyle, Point, Rect } from '../core/types';
import {
  clampLat,
  countryKeyForFeature,
  horizonDot,
  interpolateLon,
  normalizeLon,
  placeMapLabels,
  resolveCountryKey,
  worldBorders,
  worldCountries,
  worldLand,
  type GeoPoint,
} from './atlas';

export interface GlobeTarget {
  lat: number;
  lon: number;
  label?: string;
  detail?: string;
}

export interface GlobeMarker {
  id?: string;
  label: string;
  lat: number;
  lon: number;
  highlight?: boolean;
}

export interface GlobeMarkerLayout {
  id: string;
  label: string;
  isTarget: boolean;
  highlighted: boolean;
  point: Point;
  visibility: number;
}

export interface GlobeLabelLayout {
  id: string;
  text: string;
  isTarget: boolean;
  anchor: Point;
  box: Rect;
  leaderPath: string | null;
  visibility: number;
}

export interface GlobeDossier {
  rect: Rect;
  headingLines: string[];
  headingFontSize: number;
  latText: string;
  lonText: string;
  detailLines: string[];
  detailFontSize: number;
}

export interface GlobeLayout {
  width: number;
  height: number;
  center: GeoPoint;
  cx: number;
  cy: number;
  radius: number;
  spherePath: string;
  graticulePath: string;
  landPath: string;
  bordersPath: string;
  highlightPaths: string[];
  crosshairPaths: string[];
  markers: GlobeMarkerLayout[];
  labels: GlobeLabelLayout[];
  dossier: GlobeDossier;
  labelFontSize: number;
}

export interface LayoutGlobeInput {
  target: GlobeTarget;
  start?: GeoPoint;
  markers?: readonly GlobeMarker[];
  highlightCountries?: readonly string[];
  graticuleStep?: number;
  tilt?: number;
  progress: number;
  width: number;
  height: number;
  scale?: number;
  frameStyle?: FrameStyle;
}

export const defaultGlobeStart = (target: GeoPoint): GeoPoint => ({
  lat: clampLat(target.lat + (target.lat > 20 ? -18 : 18)),
  lon: normalizeLon(target.lon - 68),
});

export const interpolateGlobeCenter = (
  start: GeoPoint,
  target: GeoPoint,
  progress: number,
): GeoPoint => {
  const t = Math.max(0, Math.min(1, Number.isFinite(progress) ? progress : 0));
  const sLat = clampLat(start.lat);
  const eLat = clampLat(target.lat);
  return {
    lat: Math.max(-85, Math.min(85, sLat + (eLat - sLat) * t)),
    lon: interpolateLon(start.lon, target.lon, t),
  };
};

export const formatCoordinate = (
  value: number,
  posHemisphere: string,
  negHemisphere: string,
): string => {
  const safe = Number.isFinite(value) ? value : 0;
  return `${Math.abs(safe).toFixed(2)}° ${safe >= 0 ? posHemisphere : negHemisphere}`;
};

const meridianLine = (lon: number): LineString => ({
  type: 'LineString',
  coordinates: Array.from({ length: 37 }, (_, i) => [lon, -90 + i * 5]),
});

const parallelLine = (lat: number): LineString => ({
  type: 'LineString',
  coordinates: Array.from({ length: 73 }, (_, i) => [-180 + i * 5, lat]),
});

export const layoutGlobe = (input: LayoutGlobeInput): GlobeLayout => {
  const s = input.scale ?? 1;
  const width = Math.max(240, input.width);
  const height = Math.max(180, input.height);
  const landscape = width / height >= 1.2;
  const labelFontSize = Math.round(26 * s);
  const gap = Math.round(28 * s);

  const safeTarget: GlobeTarget = {
    ...input.target,
    lat: clampLat(input.target.lat),
    lon: normalizeLon(input.target.lon),
  };
  const safeStart = input.start
    ? { lat: clampLat(input.start.lat), lon: normalizeLon(input.start.lon) }
    : defaultGlobeStart(safeTarget);
  const center = interpolateGlobeCenter(safeStart, safeTarget, input.progress);

  let globeBox: Rect;
  let dossierRect: Rect;
  if (landscape) {
    const dossierW = Math.round(Math.max(360 * s, Math.min(480 * s, width * 0.33)));
    globeBox = { x: 0, y: 0, width: Math.max(160, width - dossierW - gap), height };
    dossierRect = {
      x: globeBox.width + gap,
      y: Math.round(height * 0.14),
      width: dossierW,
      height: Math.round(height * 0.72),
    };
  } else {
    const dossierH = Math.round(Math.max(190 * s, Math.min(300 * s, height * 0.28)));
    globeBox = { x: 0, y: 0, width, height: Math.max(160, height - dossierH - gap) };
    dossierRect = { x: 0, y: globeBox.height + gap, width, height: dossierH };
  }

  const rimPad = Math.round(
    (input.frameStyle === 'block' || input.frameStyle === 'ruled' ? 22 : 12) * s,
  );
  const radius = Math.max(40, Math.min(globeBox.width, globeBox.height) / 2 - rimPad);
  const cx = globeBox.x + globeBox.width / 2;
  const cy = globeBox.y + globeBox.height / 2;
  const step = Math.max(10, Math.min(45, Math.round(input.graticuleStep ?? 20)));

  const projection = geoOrthographic()
    .rotate([-center.lon, -center.lat, input.tilt ?? 0])
    .clipAngle(90)
    .translate([cx, cy])
    .scale(radius);
  const pathGen = geoPath(projection);
  const hlKeys = new Set(
    (input.highlightCountries ?? []).map(resolveCountryKey).filter((k): k is string => k !== null),
  );

  const combined = [
    {
      id: '__target__',
      label: safeTarget.label ?? 'Target',
      lat: safeTarget.lat,
      lon: safeTarget.lon,
      isTarget: true,
      highlighted: true,
    },
    ...(input.markers ?? []).map((m, i) => ({
      id: m.id ?? `marker-${i}`,
      label: m.label,
      lat: clampLat(m.lat),
      lon: normalizeLon(m.lon),
      isTarget: false,
      highlighted: Boolean(m.highlight),
    })),
  ];

  const markers: GlobeMarkerLayout[] = [];
  for (const m of combined) {
    const dot = horizonDot({ lat: m.lat, lon: m.lon }, center);
    if (dot <= 0.04) continue;
    const xy = projection([m.lon, m.lat]);
    if (!xy || !Number.isFinite(xy[0]) || !Number.isFinite(xy[1])) continue;
    markers.push({
      id: m.id,
      label: truncateText(m.label, Math.round(210 * s), labelFontSize, 'text'),
      isTarget: m.isTarget,
      highlighted: m.highlighted,
      point: { x: xy[0], y: xy[1] },
      visibility: Math.min(1, (dot - 0.04) / 0.16),
    });
  }

  const placed = placeMapLabels({
    items: markers
      .filter((m) => m.label.trim().length > 0)
      .map((m, idx) => ({
        id: m.id,
        text: m.label,
        x: m.point.x,
        y: m.point.y,
        priority: m.isTarget ? 100 : 50 - idx,
      })),
    bounds: globeBox,
    fontSize: labelFontSize,
    markerRadius: Math.round(9 * s),
    paddingX: Math.round(12 * s),
    paddingY: Math.round(6 * s),
    gap: Math.round(10 * s),
    reserved: [dossierRect],
    markerPoints: markers.map((m) => ({ id: m.id, x: m.point.x, y: m.point.y })),
  });

  const markerById = new Map(markers.map((m) => [m.id, m]));
  const labels: GlobeLabelLayout[] = placed.map((p) => {
    const m = markerById.get(p.id)!;
    return {
      id: p.id,
      text: p.text,
      isTarget: m.isTarget,
      anchor: { x: p.anchorX, y: p.anchorY },
      box: p.box,
      leaderPath: p.leaderPath,
      visibility: m.visibility,
    };
  });

  const dossierInnerW = Math.max(120, dossierRect.width - 28 * s);
  const headingFit = fitText(safeTarget.label ?? 'Target', {
    maxWidth: dossierInnerW,
    preferredSize: Math.round(42 * s),
    minSize: Math.round(28 * s),
    maxLines: 2,
    profile: 'display',
  });
  const detailFit = safeTarget.detail
    ? fitText(safeTarget.detail, {
        maxWidth: dossierInnerW,
        preferredSize: Math.round(28 * s),
        minSize: Math.round(26 * s),
        maxLines: 2,
        profile: 'text',
      })
    : { fontSize: Math.round(26 * s), lines: [] };

  return {
    width,
    height,
    center,
    cx,
    cy,
    radius,
    spherePath: pathGen({ type: 'Sphere' }) ?? '',
    graticulePath: pathGen(geoGraticule().step([step, step])()) ?? '',
    landPath: pathGen(worldLand) ?? '',
    bordersPath: pathGen(worldBorders) ?? '',
    highlightPaths:
      hlKeys.size > 0
        ? worldCountries.features
            .filter((f) => hlKeys.has(countryKeyForFeature(f)))
            .map((f) => pathGen(f) ?? '')
            .filter(Boolean)
        : [],
    crosshairPaths: [
      pathGen(meridianLine(safeTarget.lon)) ?? '',
      pathGen(parallelLine(safeTarget.lat)) ?? '',
    ].filter(Boolean),
    markers,
    labels,
    dossier: {
      rect: dossierRect,
      headingLines: headingFit.lines,
      headingFontSize: headingFit.fontSize,
      latText: formatCoordinate(safeTarget.lat, 'N', 'S'),
      lonText: formatCoordinate(safeTarget.lon, 'E', 'W'),
      detailLines: detailFit.lines.map((line) =>
        truncateText(line, dossierInnerW, detailFit.fontSize, 'text'),
      ),
      detailFontSize: detailFit.fontSize,
    },
    labelFontSize,
  };
};

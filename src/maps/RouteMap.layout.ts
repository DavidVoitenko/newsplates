import { geoGraticule, geoNaturalEarth1, geoPath } from 'd3-geo';
import type { MultiPoint } from 'geojson';
import { formatNumber } from '../core/format';
import { measureTextWidth, truncateText } from '../core/text';
import type { FrameStyle, Point, Rect } from '../core/types';
import {
  clampLat,
  greatCircleDistanceKm,
  minimumLonInterval,
  normalizeLon,
  placeMapLabels,
  sampleGreatCircle,
  splitAntimeridian,
  worldBorders,
  worldCountriesInhabited,
  worldLand,
} from './atlas';

export interface RouteStop {
  id: string;
  label: string;
  code?: string;
  lat: number;
  lon: number;
}

export interface RouteLeg {
  from: string;
  to: string;
  label?: string;
  series?: string;
  highlight?: boolean;
}

export interface RouteStrokeStyle {
  strokeWidth: number;
  dashArray?: string;
  markerShape: 'circle' | 'square' | 'diamond';
}

export interface RouteStopLayout {
  id: string;
  label: string;
  code: string;
  lat: number;
  lon: number;
  point: Point;
  arrivalLegIndex: number;
}

export interface RouteLegLayout {
  index: number;
  fromId: string;
  toId: string;
  label: string;
  seriesIndex: number;
  highlighted: boolean;
  distanceKm: number;
  distanceText: string;
  projectedSegments: Point[][];
  fullPaths: string[];
  wireStyle: RouteStrokeStyle;
}

export interface RouteLabelLayout {
  stopId: string;
  text: string;
  anchor: Point;
  box: Rect;
  leaderPath: string | null;
  arrivalLegIndex: number;
}

export interface RouteManifestRow {
  index: number;
  label: string;
  distanceText: string;
  ratio: number;
  highlighted: boolean;
  seriesIndex: number;
  rect: Rect;
}

export interface RouteMapLayout {
  width: number;
  height: number;
  mapRect: Rect;
  panelRect: Rect | null;
  resolvedView: 'world' | 'fitted';
  landPath: string;
  bordersPath: string;
  graticulePath: string;
  spherePath: string;
  stops: RouteStopLayout[];
  legs: RouteLegLayout[];
  labels: RouteLabelLayout[];
  manifestRows: RouteManifestRow[];
  /** Total line under the list of legs in portrait frames. */
  totalRect: Rect | null;
  totalDistanceKm: number;
  totalDistanceText: string;
  labelFontSize: number;
  markerRadius: number;
}

export interface LayoutRouteMapInput {
  stops: readonly RouteStop[];
  legs?: readonly RouteLeg[];
  width: number;
  height: number;
  scale?: number;
  frameStyle?: FrameStyle;
  view?: 'auto' | 'world' | 'fitted';
  showDistance?: boolean;
}

export interface RouteTravelerSample {
  point: Point;
  angleDeg: number;
  drawnPaths: string[];
}

const WIRE_STYLES: readonly RouteStrokeStyle[] = [
  { strokeWidth: 5.5, dashArray: undefined, markerShape: 'square' },
  { strokeWidth: 3.6, dashArray: '14 8', markerShape: 'diamond' },
  { strokeWidth: 3.6, dashArray: '4 7', markerShape: 'circle' },
  { strokeWidth: 3.0, dashArray: '16 6 4 6', markerShape: 'square' },
];

const segmentLength = (pts: readonly Point[]): number => {
  let total = 0;
  for (let i = 1; i < pts.length; i += 1) {
    total += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
  }
  return total;
};

const pointsToPath = (pts: readonly Point[]): string => {
  if (pts.length < 2) return '';
  return pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
};

/** Evaluates progressive SVG paths and exact traveler point/heading at t in [0, 1]. */
export const sampleLegAt = (
  segments: readonly (readonly Point[])[],
  t: number,
): RouteTravelerSample | null => {
  const valid = segments.filter((seg) => seg.length >= 2);
  if (valid.length === 0) return null;
  const clamped = Math.max(0, Math.min(1, Number.isFinite(t) ? t : 0));
  const lengths = valid.map(segmentLength);
  const totalLen = lengths.reduce((sum, l) => sum + l, 0);
  const target = totalLen * clamped;

  const drawnPaths: string[] = [];
  let traversed = 0;
  let head: Point = valid[0][0];
  let angleDeg = 0;

  for (let sIdx = 0; sIdx < valid.length; sIdx += 1) {
    const seg = valid[sIdx];
    const segLen = lengths[sIdx];
    if (traversed + segLen <= target || clamped >= 1) {
      drawnPaths.push(pointsToPath(seg));
      traversed += segLen;
      const last = seg[seg.length - 1];
      const prev = seg[seg.length - 2];
      head = last;
      angleDeg = (Math.atan2(last.y - prev.y, last.x - prev.x) * 180) / Math.PI;
      continue;
    }
    const partial: Point[] = [seg[0]];
    let local = traversed;
    for (let i = 1; i < seg.length; i += 1) {
      const a = seg[i - 1];
      const b = seg[i];
      const d = Math.hypot(b.x - a.x, b.y - a.y);
      if (local + d < target) {
        partial.push(b);
        local += d;
      } else {
        const frac = d > 1e-6 ? (target - local) / d : 0;
        head = { x: a.x + (b.x - a.x) * frac, y: a.y + (b.y - a.y) * frac };
        angleDeg = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
        partial.push(head);
        break;
      }
    }
    if (partial.length >= 2) drawnPaths.push(pointsToPath(partial));
    break;
  }
  return { point: head, angleDeg, drawnPaths };
};

const projectGeoSegments = (
  geoSegments: readonly (readonly { lat: number; lon: number }[])[],
  project: (coord: [number, number]) => [number, number] | null,
  maxJumpPx: number,
): Point[][] => {
  const out: Point[][] = [];
  for (const geoSeg of geoSegments) {
    let cur: Point[] = [];
    for (const gp of geoSeg) {
      const xy = project([gp.lon, gp.lat]);
      if (!xy || !Number.isFinite(xy[0]) || !Number.isFinite(xy[1])) {
        if (cur.length >= 2) out.push(cur);
        cur = [];
        continue;
      }
      const pt = { x: xy[0], y: xy[1] };
      if (cur.length > 0) {
        const prev = cur[cur.length - 1];
        if (Math.hypot(pt.x - prev.x, pt.y - prev.y) > maxJumpPx) {
          if (cur.length >= 2) out.push(cur);
          cur = [pt];
          continue;
        }
      }
      cur.push(pt);
    }
    if (cur.length >= 2) out.push(cur);
  }
  return out;
};

export const layoutRouteMap = (input: LayoutRouteMapInput): RouteMapLayout => {
  const s = input.scale ?? 1;
  const width = Math.max(240, input.width);
  const height = Math.max(180, input.height);
  const frameStyle = input.frameStyle ?? 'top-rule';
  const showDistance = input.showDistance ?? true;
  const landscape = width / height >= 1.25;
  const portrait = height > width;
  const labelFontSize = Math.round((portrait ? 30 : 26) * s);
  const markerRadius = Math.round(7.5 * s);
  const gap = Math.round(20 * s);

  const ledgerSide = frameStyle === 'ruled' && showDistance && landscape;
  const portraitList = showDistance && portrait;
  const ledgerBottom = frameStyle === 'ruled' && showDistance && !landscape && !portrait;
  const stripH =
    showDistance && !ledgerSide && !ledgerBottom && !portraitList ? Math.round(62 * s) : 0;

  let mapRect: Rect;
  let panelRect: Rect | null = null;
  let totalRect: Rect | null = null;
  if (portraitList) {
    // Full-width world map with the remaining height given to the list of legs.
    const mapH = Math.round(Math.min(height * 0.44, Math.max(height * 0.34, width * 0.56)));
    const totalH = Math.round(76 * s);
    const listY = mapH + gap * 2;
    mapRect = { x: 0, y: 0, width, height: mapH };
    panelRect = { x: 0, y: listY, width, height: Math.max(160, height - listY - totalH - gap) };
    totalRect = { x: 0, y: height - totalH, width, height: totalH };
  } else if (ledgerSide) {
    const panelW = Math.round(Math.max(340 * s, Math.min(460 * s, width * 0.31)));
    mapRect = { x: 0, y: 0, width: Math.max(160, width - panelW - gap), height };
    panelRect = { x: mapRect.width + gap, y: 0, width: panelW, height };
  } else if (ledgerBottom) {
    const panelH = Math.round(Math.max(180 * s, Math.min(320 * s, height * 0.3)));
    mapRect = { x: 0, y: 0, width, height: Math.max(120, height - panelH - gap) };
    panelRect = { x: 0, y: mapRect.height + gap, width, height: panelH };
  } else if (stripH > 0) {
    mapRect = { x: 0, y: 0, width, height: Math.max(120, height - stripH - gap) };
    panelRect = { x: 0, y: mapRect.height + gap, width, height: stripH };
  } else {
    mapRect = { x: 0, y: 0, width, height };
  }

  const cleanStops = input.stops.map((st) => ({
    ...st,
    lat: clampLat(st.lat),
    lon: normalizeLon(st.lon),
    code: st.code?.trim() || st.label.slice(0, 3).toUpperCase(),
  }));
  const stopById = new Map(cleanStops.map((st) => [st.id, st]));

  const rawLegs: readonly RouteLeg[] =
    input.legs && input.legs.length > 0
      ? input.legs
      : cleanStops.slice(1).map((st, i) => ({ from: cleanStops[i].id, to: st.id }));

  const lonInterval = minimumLonInterval(cleanStops.map((st) => st.lon));
  const lats = cleanStops.map((st) => st.lat);
  const latSpan = lats.length > 0 ? Math.max(...lats) - Math.min(...lats) : 0;
  const resolvedView: 'world' | 'fitted' =
    input.view === 'world'
      ? 'world'
      : input.view === 'fitted'
        ? 'fitted'
        : cleanStops.length < 2 || lonInterval.span >= 140 || latSpan >= 85
          ? 'world'
          : 'fitted';

  const inset = Math.round((frameStyle === 'block' ? 16 : 8) * s);
  const projection = geoNaturalEarth1();
  if (resolvedView === 'fitted' && cleanStops.length > 0) {
    projection.rotate([-lonInterval.center, 0]);
    const padLon = Math.max(12, lonInterval.span * 0.25);
    const padLat = Math.max(8, latSpan * 0.28);
    const minLat = Math.max(-80, Math.min(...lats) - padLat);
    const maxLat = Math.min(80, Math.max(...lats) + padLat);
    const coords: [number, number][] = [
      ...cleanStops.map((st): [number, number] => [st.lon, st.lat]),
      [normalizeLon(lonInterval.west - padLon), minLat],
      [normalizeLon(lonInterval.east + padLon), maxLat],
      [normalizeLon(lonInterval.west - padLon), maxLat],
      [normalizeLon(lonInterval.east + padLon), minLat],
    ];
    const boundsObj: MultiPoint = { type: 'MultiPoint', coordinates: coords };
    projection.fitExtent(
      [
        [mapRect.x + inset, mapRect.y + inset],
        [mapRect.x + mapRect.width - inset, mapRect.y + mapRect.height - inset],
      ],
      boundsObj,
    );
  } else {
    projection.fitExtent(
      [
        [mapRect.x + inset, mapRect.y + inset],
        [mapRect.x + mapRect.width - inset, mapRect.y + mapRect.height - inset],
      ],
      worldCountriesInhabited,
    );
  }

  const pathGen = geoPath(projection);
  const landPath = pathGen(worldLand) ?? '';
  const bordersPath = pathGen(worldBorders) ?? '';
  const graticulePath = pathGen(geoGraticule().step([30, 30])()) ?? '';
  const spherePath = pathGen({ type: 'Sphere' }) ?? '';

  const seriesNames: string[] = [];
  const arrivalByStop = new Map<string, number>();
  const legs: RouteLegLayout[] = [];
  let totalDistanceKm = 0;

  rawLegs.forEach((leg, index) => {
    const from = stopById.get(leg.from);
    const to = stopById.get(leg.to);
    if (!from || !to) return;
    const sKey = leg.series ?? `leg-${index}`;
    let seriesIndex = seriesNames.indexOf(sKey);
    if (seriesIndex < 0) {
      seriesIndex = seriesNames.length;
      seriesNames.push(sKey);
    }
    if (!arrivalByStop.has(from.id)) arrivalByStop.set(from.id, index === 0 ? -1 : index - 1);
    if (!arrivalByStop.has(to.id)) arrivalByStop.set(to.id, index);

    const sampled = sampleGreatCircle(from, to, 56);
    const split = resolvedView === 'world' ? splitAntimeridian(sampled) : [sampled];
    const projectedSegments = projectGeoSegments(split, projection, mapRect.width * 0.42);
    const dist = greatCircleDistanceKm(from, to);
    totalDistanceKm += dist;

    legs.push({
      index: legs.length,
      fromId: from.id,
      toId: to.id,
      label: leg.label ?? `${from.code} → ${to.code}`,
      seriesIndex,
      highlighted: Boolean(leg.highlight),
      distanceKm: dist,
      distanceText: `${formatNumber(Math.round(dist))} km`,
      projectedSegments,
      fullPaths: projectedSegments.map(pointsToPath).filter(Boolean),
      wireStyle: WIRE_STYLES[seriesIndex % WIRE_STYLES.length],
    });
  });

  const stops: RouteStopLayout[] = cleanStops
    .map((st) => {
      const xy = projection([st.lon, st.lat]);
      if (!xy || !Number.isFinite(xy[0]) || !Number.isFinite(xy[1])) return null;
      return {
        id: st.id,
        label: st.label,
        code: st.code,
        lat: st.lat,
        lon: st.lon,
        point: { x: xy[0], y: xy[1] },
        arrivalLegIndex: arrivalByStop.get(st.id) ?? -1,
      };
    })
    .filter((st): st is RouteStopLayout => st !== null);

  const placed = placeMapLabels({
    items: stops.map((st, idx) => ({
      id: st.id,
      text: st.label,
      shortText: st.code,
      x: st.point.x,
      y: st.point.y,
      priority: stops.length - idx + (idx === 0 || idx === stops.length - 1 ? 20 : 0),
    })),
    bounds: mapRect,
    fontSize: labelFontSize,
    markerRadius,
    paddingX: Math.round(11 * s),
    paddingY: Math.round(6 * s),
    gap: Math.round(8 * s),
    markerPoints: stops.map((st) => ({ id: st.id, x: st.point.x, y: st.point.y })),
  });

  const stopLookup = new Map(stops.map((st) => [st.id, st]));
  const labels: RouteLabelLayout[] = placed.map((p) => ({
    stopId: p.id,
    text: p.text,
    anchor: { x: p.anchorX, y: p.anchorY },
    box: p.box,
    leaderPath: p.leaderPath,
    arrivalLegIndex: stopLookup.get(p.id)?.arrivalLegIndex ?? -1,
  }));

  const manifestRows: RouteManifestRow[] = [];
  if (panelRect && legs.length > 0 && (ledgerSide || ledgerBottom || portraitList)) {
    const maxDist = Math.max(1, ...legs.map((l) => l.distanceKm));
    const cols = ledgerSide || portraitList ? 1 : 2;
    const rowsPerCol = Math.ceil(legs.length / cols);
    const colGap = Math.round(18 * s);
    const colW = (panelRect.width - colGap * (cols - 1)) / cols;
    const rowH = Math.min(
      Math.round((portraitList ? 140 : 78) * s),
      panelRect.height / Math.max(1, rowsPerCol),
    );
    legs.forEach((leg, i) => {
      const col = Math.floor(i / rowsPerCol);
      const row = i % rowsPerCol;
      const dW = measureTextWidth(leg.distanceText, labelFontSize, 'figures');
      const label = truncateText(
        leg.label,
        Math.max(60, colW - dW - 16 * s),
        labelFontSize,
        'text',
      );
      manifestRows.push({
        index: leg.index,
        label,
        distanceText: leg.distanceText,
        ratio: leg.distanceKm / maxDist,
        highlighted: leg.highlighted,
        seriesIndex: leg.seriesIndex,
        rect: {
          x: panelRect.x + col * (colW + colGap),
          y: panelRect.y + row * rowH,
          width: colW,
          height: rowH,
        },
      });
    });
  }

  return {
    width,
    height,
    mapRect,
    panelRect,
    resolvedView,
    landPath,
    bordersPath,
    graticulePath,
    spherePath,
    stops,
    legs,
    labels,
    manifestRows,
    totalRect,
    totalDistanceKm,
    totalDistanceText: `${formatNumber(Math.round(totalDistanceKm))} km`,
    labelFontSize,
    markerRadius,
  };
};

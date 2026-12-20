import { geoGraticule, geoNaturalEarth1, geoPath } from 'd3-geo';
import { formatNumber, formatTick } from '../core/format';
import { computeDomain, linearScale } from '../core/scale';
import { fitLabel, measureTextWidth } from '../core/text';
import type { FrameStyle, Point, Rect, Theme, Tick } from '../core/types';
import {
  countryKeyForFeature,
  countryNameForKey,
  placeMapLabels,
  primaryPolygon,
  resolveCountryKey,
  worldCountries,
  worldCountriesInhabited,
} from './atlas';

export interface ChoroplethDatum {
  id: string;
  value: number;
  label?: string;
  highlight?: boolean;
}
export interface ChoroplethBin {
  index: number;
  min: number;
  max: number;
  rect: Rect;
}
export interface ChoroplethFeatureLayout {
  key: string;
  name: string;
  path: string;
  value: number | null;
  binIndex: number | null;
  revealIndex: number;
  highlighted: boolean;
  centroid: Point | null;
}
export interface ChoroplethCallout {
  key: string;
  name: string;
  valueText: string;
  highlighted: boolean;
  anchor: Point;
  box: Rect;
  leaderPath: string | null;
  revealIndex: number;
}
export interface ChoroplethRankRow {
  key: string;
  label: string;
  value: number;
  valueText: string;
  ratio: number;
  highlighted: boolean;
  rect: Rect;
  revealIndex: number;
}
export interface ChoroplethLayout {
  width: number;
  height: number;
  mapRect: Rect;
  scaleRect: Rect;
  tableRect: Rect | null;
  graticulePath: string;
  spherePath: string;
  domain: { min: number; max: number; step: number };
  bins: ChoroplethBin[];
  ticks: Tick[];
  tickFontSize: number;
  labelFontSize: number;
  features: ChoroplethFeatureLayout[];
  callouts: ChoroplethCallout[];
  rankRows: ChoroplethRankRow[];
}
export interface LayoutChoroplethInput {
  data: readonly ChoroplethDatum[];
  width: number;
  height: number;
  scale?: number;
  frameStyle?: FrameStyle;
  steps?: number;
  domain?: readonly [number, number];
  highlight?: string;
  callouts?: readonly string[];
  showCallouts?: boolean;
  includeAntarctica?: boolean;
  prefix?: string;
  suffix?: string;
  decimals?: number;
  compact?: boolean;
  formatValue?: (value: number) => string;
}

export type WirePatternKey = 'hatch-0' | 'hatch-1' | 'hatch-2' | 'hatch-3' | 'solid';
export const WIRE_PATTERNS: readonly WirePatternKey[] = [
  'hatch-0',
  'hatch-1',
  'hatch-2',
  'hatch-3',
  'solid',
];

const THEME_RAMPS: Record<Exclude<FrameStyle, 'block'>, readonly string[]> = {
  'top-rule': ['#DDD0CB', '#DC9991', '#DA6258', '#D7261E', '#8A1510'],
  ruled: ['#C5D7E2', '#92B0C4', '#5C82A0', '#2D4E70', '#14213D'],
  hairline: ['#28362F', '#4E5436', '#836E38', '#BA8A3B', '#E8A33D'],
};

export const choroplethBinColor = (binIndex: number, totalBins: number, theme: Theme): string => {
  if (theme.frame === 'block') return theme.ink;
  const ramp = THEME_RAMPS[theme.frame];
  const idx =
    totalBins <= 1
      ? ramp.length - 1
      : Math.round(
          (Math.max(0, Math.min(totalBins - 1, binIndex)) / (totalBins - 1)) * (ramp.length - 1),
        );
  return ramp[idx] ?? theme.accent;
};

export const choroplethEmptyFill = (theme: Theme): string =>
  theme.frame === 'block'
    ? theme.paper
    : theme.frame === 'ruled'
      ? '#D6E1E7'
      : theme.frame === 'hairline'
        ? '#18211D'
        : '#D5D7D1';

export const choroplethWirePattern = (binIndex: number, totalBins: number): WirePatternKey => {
  if (totalBins <= 1) return 'solid';
  const mapped = Math.round(
    (Math.max(0, Math.min(totalBins - 1, binIndex)) / (totalBins - 1)) * (WIRE_PATTERNS.length - 1),
  );
  return WIRE_PATTERNS[mapped] ?? 'solid';
};

const selectNonOverlappingTicks = (
  rawTicks: readonly Tick[],
  fontSize: number,
  gap: number,
): Tick[] => {
  if (rawTicks.length <= 2) return [...rawTicks];
  const wOf = (t: Tick) => measureTextWidth(t.label, fontSize, 'figures');
  const first = rawTicks[0];
  const last = rawTicks[rawTicks.length - 1];
  if (first.position + wOf(first) + gap > last.position - wOf(last)) return [first];
  const kept: Tick[] = [first];
  for (let i = 1; i < rawTicks.length - 1; i += 1) {
    const cur = rawTicks[i];
    const prev = kept[kept.length - 1];
    const prevRight = prev === first ? prev.position + wOf(prev) : prev.position + wOf(prev) / 2;
    if (
      cur.position - wOf(cur) / 2 >= prevRight + gap &&
      cur.position + wOf(cur) / 2 + gap <= last.position - wOf(last)
    )
      kept.push(cur);
  }
  kept.push(last);
  return kept;
};

export const layoutChoropleth = (input: LayoutChoroplethInput): ChoroplethLayout => {
  const s = input.scale ?? 1;
  const width = Math.max(240, input.width);
  const height = Math.max(180, input.height);
  const frameStyle = input.frameStyle ?? 'top-rule';
  const steps = Math.max(3, Math.min(6, Math.round(input.steps ?? 5)));
  const portrait = height > width;
  const landscape = width / height >= 1.25;
  const tickFontSize = Math.round(26 * s);
  const labelFontSize = Math.round((portrait ? 30 : 26) * s);
  const showTable = frameStyle === 'ruled' || portrait;
  const scaleH = Math.round(74 * s);
  const gap = Math.round((portrait ? 26 : 20) * s);

  let mapRect: Rect;
  let scaleRect: Rect;
  let tableRect: Rect | null = null;

  if (portrait) {
    // Full-width world map proportional to NaturalEarth1, with remaining vertical space for top-5 list.
    const mapH = Math.round(Math.min(height * 0.44, Math.max(height * 0.34, width * 0.56)));
    mapRect = { x: 0, y: 0, width, height: mapH };
    scaleRect = { x: 0, y: mapH + gap, width, height: scaleH };
    const tableY = scaleRect.y + scaleH + gap;
    tableRect = { x: 0, y: tableY, width, height: Math.max(160, height - tableY) };
  } else if (showTable && landscape) {
    const tableW = Math.round(Math.max(340 * s, Math.min(460 * s, width * 0.31)));
    const mapW = Math.max(160, width - tableW - gap);
    mapRect = { x: 0, y: 0, width: mapW, height: Math.max(100, height - scaleH - gap) };
    scaleRect = { x: 0, y: mapRect.height + gap, width: mapW, height: scaleH };
    tableRect = { x: mapW + gap, y: 0, width: tableW, height };
  } else if (showTable) {
    const tableH = Math.round(Math.max(180 * s, Math.min(340 * s, height * 0.3)));
    mapRect = { x: 0, y: 0, width, height: Math.max(100, height - scaleH - tableH - gap * 2) };
    scaleRect = { x: 0, y: mapRect.height + gap, width, height: scaleH };
    tableRect = { x: 0, y: scaleRect.y + scaleH + gap, width, height: tableH };
  } else {
    mapRect = { x: 0, y: 0, width, height: Math.max(100, height - scaleH - gap) };
    scaleRect = { x: 0, y: mapRect.height + gap, width, height: scaleH };
  }

  const hlKey = input.highlight ? resolveCountryKey(input.highlight) : null;
  const resolved = input.data
    .map((d) => ({ key: resolveCountryKey(d.id), datum: d }))
    .filter(
      (entry): entry is { key: string; datum: ChoroplethDatum } =>
        entry.key !== null && Number.isFinite(entry.datum.value),
    );
  const ranked = [...resolved].sort((a, b) => b.datum.value - a.datum.value);
  const byKey = new Map(
    ranked.map((entry, revealIndex) => [
      entry.key,
      {
        value: entry.datum.value,
        label: entry.datum.label ?? countryNameForKey(entry.key),
        highlighted: Boolean(entry.datum.highlight) || entry.key === hlKey,
        revealIndex,
      },
    ]),
  );

  const values = ranked.map((r) => r.datum.value);
  const rawMin = values.length > 0 ? Math.min(...values) : 0;
  const rawMax = values.length > 0 ? Math.max(...values) : 1;
  const domain = computeDomain(values, {
    includeZero: input.domain === undefined && rawMin >= 0 && rawMin <= rawMax * 0.25,
    min: input.domain?.[0],
    max: input.domain?.[1],
    tickCount: 5,
  });

  const barW = Math.min(
    scaleRect.width,
    landscape ? Math.round(scaleRect.width * 0.72) : scaleRect.width,
  );
  const barH = Math.round(24 * s);
  const barRect: Rect = {
    x: scaleRect.x,
    y: scaleRect.y + Math.round(6 * s),
    width: barW,
    height: barH,
  };
  const xScale = linearScale([domain.min, domain.max], [barRect.x, barRect.x + barRect.width]);
  const binSpan = (domain.max - domain.min) / steps;
  const bins: ChoroplethBin[] = Array.from({ length: steps }, (_, index) => {
    const bMin = domain.min + index * binSpan;
    const bMax = index === steps - 1 ? domain.max : domain.min + (index + 1) * binSpan;
    const x0 = xScale(bMin);
    return {
      index,
      min: bMin,
      max: bMax,
      rect: { x: x0, y: barRect.y, width: Math.max(1, xScale(bMax) - x0), height: barH },
    };
  });
  const ticks = selectNonOverlappingTicks(
    domain.ticks.map((v) => ({
      value: v,
      position: xScale(v),
      label: formatTick(v, domain.step, {
        prefix: input.prefix,
        suffix: input.suffix,
        compact: input.compact,
      }),
    })),
    tickFontSize,
    Math.round(16 * s),
  );

  const fc = input.includeAntarctica ? worldCountries : worldCountriesInhabited;
  const inset = portrait ? 0 : Math.round((frameStyle === 'block' ? 14 : 6) * s);
  const projection = geoNaturalEarth1().fitExtent(
    [
      [mapRect.x + inset, mapRect.y + inset],
      [mapRect.x + mapRect.width - inset, mapRect.y + mapRect.height - inset],
    ],
    fc,
  );
  const pathGen = geoPath(projection);
  const graticulePath = pathGen(geoGraticule().step([30, 30])()) ?? '';
  const spherePath = pathGen({ type: 'Sphere' }) ?? '';

  const binFor = (v: number): number => {
    const span = domain.max - domain.min;
    return span <= 0
      ? steps - 1
      : Math.max(0, Math.min(steps - 1, Math.floor(((v - domain.min) / span) * steps)));
  };

  const features: ChoroplethFeatureLayout[] = fc.features.map((f) => {
    const key = countryKeyForFeature(f);
    const match = byKey.get(key);
    const c = pathGen.centroid(primaryPolygon(f));
    return {
      key,
      name: match?.label ?? f.properties?.name ?? key,
      path: pathGen(f) ?? '',
      value: match ? match.value : null,
      binIndex: match ? binFor(match.value) : null,
      revealIndex: match ? match.revealIndex : -1,
      highlighted: match?.highlighted ?? false,
      centroid: Number.isFinite(c[0]) && Number.isFinite(c[1]) ? { x: c[0], y: c[1] } : null,
    };
  });

  const fmtVal = (v: number): string =>
    input.formatValue
      ? input.formatValue(v)
      : formatNumber(v, {
          decimals: input.decimals,
          prefix: input.prefix,
          suffix: input.suffix,
          compact: input.compact,
        });

  const byKeyFeature = new Map(features.map((f) => [f.key, f]));
  const calloutKeys: string[] = [];
  if (input.showCallouts !== false) {
    if (input.callouts && input.callouts.length > 0) {
      for (const id of input.callouts) {
        const k = resolveCountryKey(id);
        if (k && byKey.has(k) && !calloutKeys.includes(k)) calloutKeys.push(k);
      }
    } else {
      const limit = showTable ? 1 : 3;
      const ordered = [...ranked].sort(
        (a, b) =>
          Number(byKey.get(b.key)?.highlighted ?? false) -
            Number(byKey.get(a.key)?.highlighted ?? false) || b.datum.value - a.datum.value,
      );
      for (const item of ordered) {
        if (calloutKeys.length >= limit) break;
        if (!calloutKeys.includes(item.key)) calloutKeys.push(item.key);
      }
    }
  }

  const calloutReqs = calloutKeys
    .map((key, i) => {
      const feat = byKeyFeature.get(key);
      const info = byKey.get(key);
      if (!feat || !feat.centroid || !info) return null;
      return {
        id: key,
        text: feat.name,
        subtext: fmtVal(info.value),
        x: feat.centroid.x,
        y: feat.centroid.y,
        priority: (info.highlighted ? 100 : 50) - i,
      };
    })
    .filter((r): r is NonNullable<typeof r> => r !== null);

  const calloutFs = Math.round(26 * s);
  const callouts: ChoroplethCallout[] = placeMapLabels({
    items: calloutReqs,
    bounds: mapRect,
    fontSize: calloutFs,
    subtextSize: calloutFs,
    markerRadius: Math.round(5 * s),
    paddingX: Math.round(12 * s),
    paddingY: Math.round(7 * s),
    gap: Math.round(10 * s),
    markerPoints: calloutReqs.map((r) => ({ id: r.id, x: r.x, y: r.y })),
  }).map((p) => {
    const info = byKey.get(p.id)!;
    return {
      key: p.id,
      name: p.text,
      valueText: p.subtext ?? '',
      highlighted: info.highlighted,
      anchor: { x: p.anchorX, y: p.anchorY },
      box: p.box,
      leaderPath: p.leaderPath,
      revealIndex: info.revealIndex,
    };
  });

  const rankRows: ChoroplethRankRow[] = [];
  if (tableRect && ranked.length > 0) {
    const maxRows = portrait
      ? Math.min(5, ranked.length)
      : landscape
        ? Math.min(8, ranked.length)
        : Math.min(4, ranked.length);
    const cols = portrait || landscape ? 1 : 2;
    const rowsPerCol = Math.ceil(maxRows / cols);
    const colGap = Math.round(18 * s);
    const colW = (tableRect.width - colGap * (cols - 1)) / cols;
    const maxRowH = Math.round((portrait ? 140 : 72) * s);
    const rowH = Math.min(maxRowH, tableRect.height / Math.max(1, rowsPerCol));
    const maxAbs = Math.max(1e-9, ...ranked.slice(0, maxRows).map((r) => Math.abs(r.datum.value)));
    for (let i = 0; i < maxRows; i += 1) {
      const item = ranked[i];
      const info = byKey.get(item.key)!;
      const col = Math.floor(i / rowsPerCol);
      const row = i % rowsPerCol;
      const valueText = fmtVal(info.value);
      const valW = measureTextWidth(valueText, labelFontSize, 'figures');
      const labFit = fitLabel(info.label, {
        maxWidth: Math.max(60, colW - valW - 18 * s),
        preferredSize: labelFontSize,
        minSize: Math.round(26 * s),
        maxLines: 1,
        profile: 'text',
      });
      rankRows.push({
        key: item.key,
        label: labFit.lines[0] ?? info.label,
        value: info.value,
        valueText,
        ratio: Math.abs(info.value) / maxAbs,
        highlighted: info.highlighted,
        rect: {
          x: tableRect.x + col * (colW + colGap),
          y: tableRect.y + row * rowH,
          width: colW,
          height: rowH,
        },
        revealIndex: info.revealIndex,
      });
    }
  }

  return {
    width,
    height,
    mapRect,
    scaleRect,
    tableRect,
    graticulePath,
    spherePath,
    domain: { min: domain.min, max: domain.max, step: domain.step },
    bins,
    ticks,
    tickFontSize,
    labelFontSize,
    features,
    callouts,
    rankRows,
  };
};

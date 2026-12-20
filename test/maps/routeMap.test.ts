import { describe, expect, it } from 'vitest';
import { rectsOverlap } from '../../src/core/scale';
import { greatCircleDistanceKm, sampleGreatCircle, splitAntimeridian } from '../../src/maps/atlas';
import { layoutRouteMap, sampleLegAt } from '../../src/maps/RouteMap.layout';

describe('RouteMap geometry and layout', () => {
  it('computes accurate great-circle distances and splits antimeridian crossings cleanly', () => {
    const nyc = { lat: 40.71, lon: -74.01 };
    const lon = { lat: 51.51, lon: -0.13 };
    const dist = greatCircleDistanceKm(nyc, lon);
    expect(dist).toBeGreaterThan(5500);
    expect(dist).toBeLessThan(5650);

    const tyo = { lat: 35.68, lon: 139.65 };
    const sfo = { lat: 37.77, lon: -122.42 };
    const arc = sampleGreatCircle(tyo, sfo, 48);
    // Northern Pacific great circle arcs well north of both endpoints.
    expect(Math.max(...arc.map((p) => p.lat))).toBeGreaterThan(45);
    const segments = splitAntimeridian(arc);
    expect(segments.length).toBe(2);
    for (const seg of segments) {
      for (let i = 1; i < seg.length; i += 1) {
        expect(Math.abs(seg[i].lon - seg[i - 1].lon)).toBeLessThanOrEqual(180);
      }
    }
  });

  it('advances the moving traveler deterministically from start to end of each leg', () => {
    const layout = layoutRouteMap({
      width: 1776,
      height: 760,
      scale: 1,
      view: 'world',
      stops: [
        { id: 'tyo', label: 'Tokyo', code: 'TYO', lat: 35.68, lon: 139.65 },
        { id: 'sfo', label: 'San Francisco', code: 'SFO', lat: 37.77, lon: -122.42 },
      ],
    });
    expect(layout.legs).toHaveLength(1);
    const leg = layout.legs[0];
    expect(leg.projectedSegments.length).toBe(2);
    const start = sampleLegAt(leg.projectedSegments, 0)!;
    const mid = sampleLegAt(leg.projectedSegments, 0.5)!;
    const end = sampleLegAt(leg.projectedSegments, 1)!;
    expect(start.point.x).toBeCloseTo(layout.stops[0].point.x, 1);
    expect(end.point.x).toBeCloseTo(layout.stops[1].point.x, 1);
    expect(Number.isFinite(mid.point.x) && Number.isFinite(mid.point.y)).toBe(true);
    expect(sampleLegAt(leg.projectedSegments, 0.5)).toEqual(mid);
  });

  it('places dense city labels without overlap and differentiates wire leg strokes', () => {
    for (const [width, height] of [
      [1776, 760],
      [976, 1520],
      [936, 760],
    ]) {
      const layout = layoutRouteMap({
        width,
        height,
        scale: 1,
        frameStyle: 'block',
        view: 'world',
        stops: [
          { id: 'lon', label: 'London', code: 'LON', lat: 51.51, lon: -0.13 },
          { id: 'par', label: 'Paris', code: 'PAR', lat: 48.86, lon: 2.35 },
          { id: 'bru', label: 'Brussels', code: 'BRU', lat: 50.85, lon: 4.35 },
          { id: 'ams', label: 'Amsterdam', code: 'AMS', lat: 52.37, lon: 4.9 },
        ],
        legs: [
          { from: 'lon', to: 'par', series: 'a' },
          { from: 'par', to: 'bru', series: 'b' },
          { from: 'bru', to: 'ams', series: 'c' },
        ],
      });
      expect(layout.labelFontSize).toBeGreaterThanOrEqual(26);
      expect(layout.labels.length).toBe(4);
      for (let i = 0; i < layout.labels.length; i += 1) {
        const a = layout.labels[i].box;
        expect(a.x).toBeGreaterThanOrEqual(layout.mapRect.x);
        expect(a.x + a.width).toBeLessThanOrEqual(layout.mapRect.x + layout.mapRect.width + 0.5);
        for (let j = i + 1; j < layout.labels.length; j += 1) {
          expect(rectsOverlap(a, layout.labels[j].box)).toBe(false);
        }
      }
      const styles = new Set(
        layout.legs.map((l) => `${l.wireStyle.strokeWidth}:${l.wireStyle.dashArray ?? 'solid'}`),
      );
      expect(styles.size).toBe(3);
    }
  });
});

import { describe, expect, it } from 'vitest';
import { rectsOverlap } from '../../src/core/scale';
import { horizonDot } from '../../src/maps/atlas';
import { formatCoordinate, interpolateGlobeCenter, layoutGlobe } from '../../src/maps/Globe.layout';

describe('Globe projection and layout', () => {
  it('rotates along the shortest longitude arc across the antimeridian', () => {
    const mid = interpolateGlobeCenter({ lat: 10, lon: 170 }, { lat: 30, lon: -170 }, 0.5);
    expect(Math.abs(mid.lon)).toBeCloseTo(180, 4);
    expect(mid.lat).toBeCloseTo(20, 5);
    expect(formatCoordinate(-12.05, 'N', 'S')).toBe('12.05° S');
    expect(formatCoordinate(79.68, 'E', 'W')).toBe('79.68° E');
  });

  it('hides back-hemisphere markers and reveals front-hemisphere land and graticule', () => {
    const target = { lat: 9.08, lon: -79.68, label: 'Panama Canal' };
    const farSide = { lat: -9.08, lon: 100.32, label: 'Antipode' };
    expect(horizonDot(target, target)).toBeCloseTo(1, 6);
    expect(horizonDot(farSide, target)).toBeCloseTo(-1, 6);

    const settled = layoutGlobe({
      width: 1776,
      height: 760,
      scale: 1,
      progress: 1,
      start: { lat: 26, lon: -16 },
      target,
      markers: [
        { id: 'nyc', label: 'New York', lat: 40.71, lon: -74.01 },
        { id: 'far', label: 'Sumatra', lat: -9.08, lon: 100.32 },
      ],
    });
    expect(settled.landPath.length).toBeGreaterThan(100);
    expect(settled.graticulePath.length).toBeGreaterThan(100);
    expect(settled.markers.some((m) => m.id === '__target__')).toBe(true);
    expect(settled.markers.some((m) => m.id === 'nyc')).toBe(true);
    expect(settled.markers.some((m) => m.id === 'far')).toBe(false);
    expect(settled.center.lon).toBeCloseTo(target.lon, 5);
    expect(settled.center.lat).toBeCloseTo(target.lat, 5);
  });

  it('separates globe, dossier, and marker labels cleanly in 16:9, 9:16, and 1:1', () => {
    for (const [width, height] of [
      [1776, 760],
      [976, 1520],
      [936, 760],
    ]) {
      const layout = layoutGlobe({
        width,
        height,
        scale: 1,
        progress: 1,
        target: { lat: 9.08, lon: -79.68, label: 'Panama Canal', detail: '82 km lock waterway' },
        markers: [
          { id: 'nyc', label: 'New York', lat: 40.71, lon: -74.01 },
          { id: 'mia', label: 'Miami', lat: 25.76, lon: -80.19 },
          { id: 'lim', label: 'Lima', lat: -12.05, lon: -77.04 },
        ],
      });
      expect(layout.labelFontSize).toBeGreaterThanOrEqual(26);
      const globeRect = {
        x: layout.cx - layout.radius,
        y: layout.cy - layout.radius,
        width: layout.radius * 2,
        height: layout.radius * 2,
      };
      expect(rectsOverlap(globeRect, layout.dossier.rect)).toBe(false);
      for (let i = 0; i < layout.labels.length; i += 1) {
        expect(rectsOverlap(layout.labels[i].box, layout.dossier.rect)).toBe(false);
        for (let j = i + 1; j < layout.labels.length; j += 1) {
          expect(rectsOverlap(layout.labels[i].box, layout.labels[j].box)).toBe(false);
        }
      }
    }
  });
});

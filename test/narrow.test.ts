import { describe, expect, it } from 'vitest';
import { fitLabel, wrapWords } from '../src/core/text';
import { layoutChoropleth } from '../src/maps/Choropleth.layout';
import { layoutRouteMap } from '../src/maps/RouteMap.layout';

const words = (lines: readonly string[]): string => lines.join(' ');

describe('narrow frames', () => {
  it('wraps labels between words and never cuts them', () => {
    for (const text of ['Northern Hemisphere', 'Absorbed heat', 'Traction power']) {
      for (const maxWidth of [400, 160, 90, 20]) {
        const label = fitLabel(text, { maxWidth, preferredSize: 32, minSize: 26, maxLines: 2 });
        expect(words(label.lines)).toBe(text);
        expect(label.fontSize).toBeGreaterThanOrEqual(26);
        if (label.fits) expect(label.width).toBeLessThanOrEqual(maxWidth);
      }
    }
    expect(words(wrapWords('one two three four', 80, 26, 3).lines)).toBe('one two three four');
  });

  it('gives a portrait route map the full width and lists every leg', () => {
    const stops = [
      { id: 'a', label: 'San Francisco', lat: 37.6, lon: -122.4 },
      { id: 'b', label: 'London', lat: 51.5, lon: -0.5 },
      { id: 'c', label: 'Tokyo', lat: 35.8, lon: 140.4 },
    ];
    const layout = layoutRouteMap({ stops, width: 980, height: 1500 });
    expect(layout.mapRect.width).toBe(980);
    expect(layout.manifestRows).toHaveLength(2);
    expect(layout.totalRect).not.toBeNull();
    const last = layout.manifestRows[1].rect;
    expect(last.y + last.height).toBeLessThanOrEqual(layout.totalRect!.y);
    expect(layout.manifestRows[0].rect.y).toBeGreaterThan(layout.mapRect.height);
    expect(layoutRouteMap({ stops, width: 1700, height: 760 }).totalRect).toBeNull();
  });

  it('lists the largest countries under a portrait world map', () => {
    const data = ['RUS', 'CAN', 'USA', 'CHN', 'BRA', 'AUS'].map((id, i) => ({ id, value: 17 - i }));
    const layout = layoutChoropleth({ data, width: 980, height: 1500 });
    expect(layout.rankRows.length).toBe(5);
    for (const row of layout.rankRows) {
      expect(row.label).not.toContain('…');
      expect(row.rect.y + row.rect.height).toBeLessThanOrEqual(1500);
    }
  });
});

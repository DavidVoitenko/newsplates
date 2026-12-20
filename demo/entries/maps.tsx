import { Choropleth } from '../../src/maps/Choropleth';
import { Globe } from '../../src/maps/Globe';
import { RouteMap } from '../../src/maps/RouteMap';
import type { DemoEntry } from '../types';

export const entries: DemoEntry[] = [
  {
    name: 'Choropleth',
    render: (theme) => (
      <Choropleth
        theme={theme}
        title="Largest countries by total area"
        subtitle="Total surface area including inland waters, million km²"
        source="Source: UN Statistics Division Demographic Yearbook"
        suffix="M km²"
        decimals={1}
        highlight="BR"
        callouts={['RU', 'CA', 'BR', 'AU']}
        data={[
          { id: 'RU', value: 17.1 },
          { id: 'CA', value: 9.98 },
          { id: 'US', value: 9.63 },
          { id: 'CN', value: 9.6 },
          { id: 'BR', value: 8.51 },
          { id: 'AU', value: 7.69 },
          { id: 'IN', value: 3.29 },
          { id: 'AR', value: 2.78 },
          { id: 'KZ', value: 2.72 },
          { id: 'DZ', value: 2.38 },
          { id: 'CD', value: 2.34 },
          { id: 'SA', value: 2.15 },
          { id: 'MX', value: 1.96 },
          { id: 'ID', value: 1.9 },
          { id: 'SD', value: 1.86 },
          { id: 'LY', value: 1.76 },
          { id: 'IR', value: 1.65 },
          { id: 'MN', value: 1.56 },
          { id: 'PE', value: 1.29 },
          { id: 'TD', value: 1.28 },
          { id: 'ZA', value: 1.22 },
          { id: 'EG', value: 1.0 },
          { id: 'FR', value: 0.55 },
          { id: 'ES', value: 0.51 },
          { id: 'SE', value: 0.45 },
          { id: 'NO', value: 0.39 },
          { id: 'JP', value: 0.38 },
          { id: 'DE', value: 0.36 },
          { id: 'GB', value: 0.24 },
        ]}
      />
    ),
  },
  {
    name: 'RouteMap',
    render: (theme) => (
      <RouteMap
        theme={theme}
        title="Great-circle air routes"
        subtitle="Shortest spherical paths connecting major intercontinental hubs"
        source="Source: WGS84 coordinates; spherical great-circle geometry"
        view="world"
        stops={[
          { id: 'nyc', label: 'New York', code: 'NYC', lat: 40.71, lon: -74.01 },
          { id: 'lon', label: 'London', code: 'LON', lat: 51.51, lon: -0.13 },
          { id: 'dxb', label: 'Dubai', code: 'DXB', lat: 25.2, lon: 55.27 },
          { id: 'sin', label: 'Singapore', code: 'SIN', lat: 1.35, lon: 103.82 },
          { id: 'tyo', label: 'Tokyo', code: 'TYO', lat: 35.68, lon: 139.65 },
          { id: 'sfo', label: 'San Francisco', code: 'SFO', lat: 37.77, lon: -122.42 },
        ]}
        legs={[
          { from: 'nyc', to: 'lon', series: 'atlantic' },
          { from: 'lon', to: 'dxb', series: 'eurasia' },
          { from: 'dxb', to: 'sin', series: 'indian' },
          { from: 'sin', to: 'tyo', series: 'pacific' },
          { from: 'tyo', to: 'sfo', series: 'transpacific', highlight: true },
        ]}
      />
    ),
  },
  {
    name: 'Globe',
    render: (theme) => (
      <Globe
        theme={theme}
        title="Panama Canal"
        subtitle="Isthmus maritime chokepoint"
        source="Source: Panama Canal Authority; Natural Earth"
        start={{ lat: 26, lon: -16 }}
        target={{
          lat: 9.08,
          lon: -79.68,
          label: 'Panama Canal',
          detail: '82 km Atlantic–Pacific lock waterway.',
        }}
        highlightCountries={['PA']}
        markers={[
          { label: 'New York', lat: 40.71, lon: -74.01 },
          { label: 'Lima', lat: -12.05, lon: -77.04 },
          { label: 'Lisbon', lat: 38.72, lon: -9.14 },
        ]}
      />
    ),
  },
];

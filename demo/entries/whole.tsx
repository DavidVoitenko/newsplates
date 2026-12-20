import React from 'react';
import { Sankey } from '../../src/charts/Sankey';
import { StackedArea } from '../../src/charts/StackedArea';
import { Treemap } from '../../src/charts/Treemap';
import { Waffle } from '../../src/charts/Waffle';
import type { DemoEntry } from '../types';

export const entries: DemoEntry[] = [
  {
    name: 'Treemap',
    render: (theme) => (
      <Treemap
        theme={theme}
        title="Earth's land area by continent"
        subtitle="Total land surface area, million km²"
        source="Source: UN Statistics Division / World Atlas"
        suffix="M km²"
        decimals={1}
        highlight="Asia"
        data={[
          { label: 'Asia', value: 44.6 },
          { label: 'Africa', value: 30.4 },
          { label: 'North America', value: 24.7 },
          { label: 'South America', value: 17.8 },
          { label: 'Antarctica', value: 14.2 },
          { label: 'Europe', value: 10.2 },
          { label: 'Oceania', value: 8.5 },
        ]}
      />
    ),
  },
  {
    name: 'Sankey',
    render: (theme) => (
      <Sankey
        theme={theme}
        title="Earth's incoming solar energy budget"
        subtitle="Global mean top-of-atmosphere solar flux, W/m²"
        source="Source: NASA Earth Observatory"
        suffix=" W/m²"
        decimals={0}
        highlight="surface"
        nodes={[
          { id: 'solar', label: 'Solar input', column: 0 },
          { id: 'atmos', label: 'Clouds & air', column: 1 },
          { id: 'surface', label: 'Earth surface', column: 1 },
          { id: 'reflected', label: 'Reflected', column: 2 },
          { id: 'absorbed', label: 'Absorbed heat', column: 2 },
        ]}
        links={[
          { source: 'solar', target: 'atmos', value: 154 },
          { source: 'solar', target: 'surface', value: 186 },
          { source: 'atmos', target: 'reflected', value: 77 },
          { source: 'atmos', target: 'absorbed', value: 77 },
          { source: 'surface', target: 'reflected', value: 23 },
          { source: 'surface', target: 'absorbed', value: 163 },
        ]}
      />
    ),
  },
  {
    name: 'Waffle',
    render: (theme) => (
      <Waffle
        theme={theme}
        title="Elements in Earth's continental crust"
        subtitle="Share of crustal mass by chemical element, % (100 cells)"
        source="Source: USGS / CRC Handbook of Chemistry and Physics"
        highlight="Oxygen"
        data={[
          { label: 'Oxygen', value: 46.6 },
          { label: 'Silicon', value: 27.7 },
          { label: 'Aluminum', value: 8.1 },
          { label: 'Iron', value: 5.0 },
          { label: 'Calcium', value: 3.6 },
          { label: 'Other elements', value: 9.0 },
        ]}
      />
    ),
  },
  {
    name: 'StackedArea',
    render: (theme) => (
      <StackedArea
        theme={theme}
        title="Clean electricity output by source"
        subtitle="Annual regional generation, TWh (illustrative)"
        source="Sample data"
        suffix=" TWh"
        decimals={0}
        highlight="Wind"
        labels={['2019', '2020', '2021', '2022', '2023', '2024']}
        series={[
          { label: 'Hydro', values: [42, 43, 44, 43, 45, 46] },
          { label: 'Wind', values: [18, 22, 28, 34, 40, 48] },
          { label: 'Solar', values: [8, 11, 15, 21, 29, 38] },
          { label: 'Geothermal', values: [4, 4, 5, 5, 6, 6] },
        ]}
      />
    ),
  },
];

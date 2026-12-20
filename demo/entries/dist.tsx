import React from 'react';
import { Beeswarm } from '../../src/charts/Beeswarm';
import { BoxPlot } from '../../src/charts/BoxPlot';
import { Heatmap } from '../../src/charts/Heatmap';
import { Histogram } from '../../src/charts/Histogram';
import gistempData from '../data/gistemp.json';
import type { DemoEntry } from '../types';

const gistempValues = gistempData.map((row) => row.global);

const gistempByDecade = () => {
  const decades = [1950, 1960, 1970, 1980, 1990, 2000, 2010, 2020];
  const byYear = new Map(gistempData.map((row) => [row.year, row.global]));
  return decades.map((start) => ({
    label: `${start}s`,
    values: Array.from({ length: 10 }, (_, offset) => byYear.get(start + offset) ?? null),
  }));
};

const solarSystemDensities = [
  { label: 'Earth', value: 5.51, group: 'Rocky planets', highlight: true },
  { label: 'Mercury', value: 5.43, group: 'Rocky planets' },
  { label: 'Venus', value: 5.24, group: 'Rocky planets' },
  { label: 'Mars', value: 3.93, group: 'Rocky planets' },
  { label: 'Io', value: 3.53, group: 'Moons & dwarfs' },
  { label: 'Moon', value: 3.34, group: 'Moons & dwarfs' },
  { label: 'Europa', value: 3.01, group: 'Moons & dwarfs' },
  { label: 'Ceres', value: 2.16, group: 'Moons & dwarfs' },
  { label: 'Triton', value: 2.06, group: 'Moons & dwarfs' },
  { label: 'Ganymede', value: 1.94, group: 'Moons & dwarfs' },
  { label: 'Titan', value: 1.88, group: 'Moons & dwarfs' },
  { label: 'Pluto', value: 1.85, group: 'Moons & dwarfs' },
  { label: 'Callisto', value: 1.83, group: 'Moons & dwarfs' },
  { label: 'Neptune', value: 1.64, group: 'Giant planets' },
  { label: 'Jupiter', value: 1.33, group: 'Giant planets' },
  { label: 'Uranus', value: 1.27, group: 'Giant planets' },
  { label: 'Saturn', value: 0.69, group: 'Giant planets', highlight: true },
];

export const entries: DemoEntry[] = [
  {
    name: 'Histogram',
    render: (theme) => (
      <Histogram
        theme={theme}
        title="Distribution of annual global temperature anomalies"
        subtitle="145 yearly departures from the 1951–1980 mean, 1880–2024 (°C)"
        source="Source: NASA GISS Surface Temperature Analysis (GISTEMP v4)"
        values={gistempValues}
        binCount={10}
        referenceValue={0}
        referenceLabel="1951–80 mean"
        xSuffix="°"
        xDecimals={1}
        ySuffix=" yr"
      />
    ),
  },
  {
    name: 'BoxPlot',
    render: (theme) => (
      <BoxPlot
        theme={theme}
        title="Regional API response latency"
        subtitle="Whiskers span 1.5x IQR; circles mark slow tail outliers (ms)"
        source="Sample data"
        suffix=" ms"
        decimals={0}
        highlight="Tokyo"
        groups={[
          {
            label: 'Frankfurt',
            low: 18,
            q1: 28,
            median: 36,
            q3: 48,
            high: 66,
            outliers: [92, 108],
          },
          { label: 'Virginia', low: 22, q1: 34, median: 44, q3: 58, high: 78, outliers: [115] },
          { label: 'Tokyo', low: 15, q1: 24, median: 31, q3: 41, high: 56, outliers: [84] },
          { label: 'Sydney', low: 32, q1: 48, median: 62, q3: 82, high: 110, outliers: [148] },
          {
            label: 'São Paulo',
            low: 40,
            q1: 58,
            median: 76,
            q3: 98,
            high: 132,
            outliers: [168, 184],
          },
        ]}
      />
    ),
  },
  {
    name: 'Beeswarm',
    render: (theme) => (
      <Beeswarm
        theme={theme}
        title="Bulk density across Solar System worlds"
        subtitle="Mean density by class; vertical rule marks each group median (g/cm³)"
        source="Source: NASA Planetary Fact Sheet & JPL Solar System Dynamics"
        data={solarSystemDensities}
        groups={['Rocky planets', 'Moons & dwarfs', 'Giant planets']}
        includeZero
        suffix=" g/cm³"
        decimals={2}
      />
    ),
  },
  {
    name: 'Heatmap',
    render: (theme) => (
      <Heatmap
        theme={theme}
        title="Warming by decade and year"
        subtitle="Annual global surface temperature anomaly vs 1951–1980 mean (°C)"
        source="Source: NASA GISS Surface Temperature Analysis (GISTEMP v4)"
        columns={['+0', '+1', '+2', '+3', '+4', '+5', '+6', '+7', '+8', '+9']}
        rows={gistempByDecade()}
        decimals={1}
        signed
      />
    ),
  },
];

import React from 'react';
import { Composition } from 'remotion';
import { BarChart, LineChart, THEME_NAMES, type ThemeName } from '../src';
import gistempRaw from './data/gistemp.json';
import { entries as backEntries } from './entries/back';
import { entries as cardsEntries } from './entries/cards';
import { entries as distEntries } from './entries/dist';
import { entries as mapsEntries } from './entries/maps';
import { entries as marketEntries } from './entries/market';
import { entries as rankEntries } from './entries/rank';
import { entries as wholeEntries } from './entries/whole';
import type { DemoEntry } from './types';

export type { DemoEntry } from './types';

interface GistempRow {
  year: number;
  global: number | null;
  north: number | null;
}

const gistemp = gistempRaw as readonly GistempRow[];

const barChartDemo: DemoEntry = {
  name: 'BarChart',
  render: (theme) => (
    <BarChart
      theme={theme}
      title="Surface gravity across the Solar System"
      subtitle="Equatorial gravitational acceleration at surface or 1-bar level, m/s²"
      source="Source: NASA Planetary Fact Sheet"
      suffix=" m/s²"
      decimals={1}
      highlight="Earth"
      data={[
        { label: 'Jupiter', value: 23.1 },
        { label: 'Neptune', value: 11.0 },
        { label: 'Earth', value: 9.8 },
        { label: 'Saturn', value: 9.0 },
        { label: 'Venus', value: 8.9 },
        { label: 'Uranus', value: 8.7 },
        { label: 'Mars', value: 3.7 },
      ]}
    />
  ),
};

const lineChartDemo: DemoEntry = {
  name: 'LineChart',
  render: (theme) => (
    <LineChart
      theme={theme}
      title="Global surface temperature anomaly"
      subtitle="Annual departure from 1951–1980 reference mean, 1880–2024 (°C)"
      source="Source: NASA GISS Surface Temperature Analysis (GISTEMP v4)"
      suffix="°C"
      decimals={2}
      highlight="Northern Hemisphere"
      labels={gistemp.map((row) => row.year)}
      band={{ from: 1951, to: 1980, label: '1951–1980 baseline' }}
      series={[
        { label: 'Northern Hemisphere', values: gistemp.map((row) => row.north) },
        { label: 'Global mean', values: gistemp.map((row) => row.global) },
      ]}
    />
  ),
};

export const demos: readonly DemoEntry[] = [
  barChartDemo,
  lineChartDemo,
  ...rankEntries,
  ...distEntries,
  ...wholeEntries,
  ...mapsEntries,
  ...marketEntries,
  ...cardsEntries,
  ...backEntries,
];

type DemoSceneProps = {
  demoName: string;
  theme: ThemeName;
};

const DemoScene: React.FC<DemoSceneProps> = ({ demoName, theme }) => {
  const entry = demos.find((item) => item.name === demoName);
  return entry ? <>{entry.render(theme)}</> : null;
};

export const RemotionRoot: React.FC = () => (
  <>
    {demos.flatMap((entry) =>
      THEME_NAMES.map((theme) => (
        <Composition
          key={`${entry.name}-${theme}`}
          id={`${entry.name}-${theme}`}
          component={DemoScene}
          durationInFrames={entry.durationInFrames ?? 150}
          fps={entry.fps ?? 30}
          width={entry.width ?? 1920}
          height={entry.height ?? 1080}
          defaultProps={{ demoName: entry.name, theme }}
        />
      )),
    )}
  </>
);

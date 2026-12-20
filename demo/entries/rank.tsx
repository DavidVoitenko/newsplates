import React from 'react';
import { BarRace } from '../../src/charts/BarRace';
import { DotRange } from '../../src/charts/DotRange';
import { SlopeChart } from '../../src/charts/SlopeChart';
import { Waterfall } from '../../src/charts/Waterfall';
import type { DemoEntry } from '../types';

export const entries: DemoEntry[] = [
  {
    name: 'BarRace',
    durationInFrames: 210,
    render: (theme) => (
      <BarRace
        theme={theme}
        title="Grid battery storage by regional corridor"
        subtitle="Installed utility-scale capacity, gigawatt-hours"
        source="Sample data"
        suffix=" GWh"
        decimals={1}
        highlight="Coastal West"
        steps={[
          {
            period: '2021',
            entries: [
              { label: 'Northern Plain', value: 8.4 },
              { label: 'Central Belt', value: 6.9 },
              { label: 'Coastal West', value: 5.2 },
              { label: 'Southern Basin', value: 4.1 },
              { label: 'Eastern Rail', value: 3.0 },
            ],
          },
          {
            period: '2022',
            entries: [
              { label: 'Northern Plain', value: 11.2 },
              { label: 'Coastal West', value: 10.6 },
              { label: 'Central Belt', value: 9.1 },
              { label: 'Southern Basin', value: 6.4 },
              { label: 'Eastern Rail', value: 4.8 },
            ],
          },
          {
            period: '2023',
            entries: [
              { label: 'Coastal West', value: 18.4 },
              { label: 'Northern Plain', value: 14.5 },
              { label: 'Southern Basin', value: 12.1 },
              { label: 'Central Belt', value: 10.8 },
              { label: 'Eastern Rail', value: 7.3 },
            ],
          },
          {
            period: '2024',
            entries: [
              { label: 'Coastal West', value: 26.8 },
              { label: 'Southern Basin', value: 19.6 },
              { label: 'Northern Plain', value: 17.2 },
              { label: 'Central Belt', value: 12.9 },
              { label: 'Eastern Rail', value: 10.4 },
            ],
          },
        ]}
      />
    ),
  },
  {
    name: 'SlopeChart',
    durationInFrames: 150,
    render: (theme) => (
      <SlopeChart
        theme={theme}
        title="Rail share of weekday commuter trips"
        subtitle="Share of metro work journeys by rail, percent"
        source="Sample data"
        leftLabel="2015"
        rightLabel="2025"
        suffix="%"
        highlight="Riverbend"
        data={[
          { label: 'Northport', start: 34, end: 31 },
          { label: 'Riverbend', start: 19, end: 38 },
          { label: 'Westgate', start: 28, end: 24 },
          { label: 'Ashford', start: 15, end: 27 },
          { label: 'Crestview', start: 22, end: 16 },
          { label: 'Bayshore', start: 11, end: 14 },
        ]}
      />
    ),
  },
  {
    name: 'DotRange',
    durationInFrames: 150,
    render: (theme) => (
      <DotRange
        theme={theme}
        title="Liquid temperature range at standard pressure"
        subtitle="Freezing point to boiling point at 1 atm, °C"
        source="Source: CRC Handbook of Chemistry and Physics (1 atm)"
        startLabel="Freezing point"
        endLabel="Boiling point"
        suffix="°C"
        highlight="Water"
        data={[
          { label: 'Acetic acid', start: 17, end: 118 },
          { label: 'Water', start: 0, end: 100 },
          { label: 'Ethanol', start: -114, end: 78 },
          { label: 'Methanol', start: -98, end: 65 },
          { label: 'Acetone', start: -95, end: 56 },
          { label: 'Pentane', start: -130, end: 36 },
        ]}
      />
    ),
  },
  {
    name: 'Waterfall',
    durationInFrames: 165,
    render: (theme) => (
      <Waterfall
        theme={theme}
        title="Annual municipal transit operating balance"
        subtitle="Starting reserve, revenue additions, cost shifts, and closing balance, $M"
        source="Sample data"
        prefix="$"
        suffix="M"
        steps={[
          { label: 'Opening reserve', value: 420, kind: 'total' },
          { label: 'Farebox growth', value: 85 },
          { label: 'Transit grant', value: 60 },
          { label: 'Fleet upkeep', value: -110 },
          { label: 'Traction power', value: -45 },
          { label: 'Signal renewal', value: -70 },
          { label: 'Closing balance', kind: 'total' },
        ]}
      />
    ),
  },
];

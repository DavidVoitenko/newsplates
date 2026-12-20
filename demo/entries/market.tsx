import React from 'react';
import { Candles } from '../../src/market/Candles';
import { OrderBook } from '../../src/market/OrderBook';
import { RangeGauge } from '../../src/market/RangeGauge';
import { TickerTape } from '../../src/market/TickerTape';
import { VolatilityCone } from '../../src/market/VolatilityCone';
import type { DemoEntry } from '../types';

export const entries: DemoEntry[] = [
  {
    name: 'Candles',
    render: (theme) => (
      <Candles
        theme={theme}
        title="Equities benchmark intraday session"
        subtitle="30-minute OHLC bars with volume and last trade, USD"
        source="Sample data — illustrative session"
        prefix="$"
        decimals={2}
        candles={[
          { label: '09:30', open: 512.4, high: 516.8, low: 510.9, close: 515.6, volume: 420 },
          { label: '10:00', open: 515.6, high: 518.2, low: 513.8, close: 514.2, volume: 310 },
          { label: '10:30', open: 514.2, high: 515.4, low: 509.6, close: 510.8, volume: 485 },
          { label: '11:00', open: 510.8, high: 514.0, low: 509.1, close: 513.4, volume: 290 },
          { label: '11:30', open: 513.4, high: 517.9, low: 512.6, close: 517.1, volume: 360 },
          { label: '12:00', open: 517.1, high: 519.5, low: 515.8, close: 518.8, volume: 275 },
          { label: '12:30', open: 518.8, high: 521.4, low: 517.2, close: 517.6, volume: 340 },
          { label: '13:00', open: 517.6, high: 522.8, low: 516.9, close: 522.1, volume: 510 },
          { label: '13:30', open: 522.1, high: 525.0, low: 520.4, close: 524.3, volume: 465 },
          { label: '14:00', open: 524.3, high: 526.2, low: 521.0, close: 521.8, volume: 390 },
          { label: '14:30', open: 521.8, high: 527.4, low: 521.5, close: 526.9, volume: 540 },
          { label: '15:00', open: 526.9, high: 529.1, low: 524.8, close: 528.4, volume: 615 },
        ]}
      />
    ),
  },
  {
    name: 'OrderBook',
    render: (theme) => (
      <OrderBook
        theme={theme}
        title="Treasury futures order book depth"
        subtitle="Cumulative resting size across top six price levels, contracts"
        source="Sample data — illustrative depth snapshot"
        pricePrefix="$"
        priceDecimals={2}
        unit="lots"
        bids={[
          { price: 112.48, size: 420 },
          { price: 112.46, size: 610 },
          { price: 112.44, size: 880 },
          { price: 112.42, size: 740 },
          { price: 112.4, size: 950 },
          { price: 112.38, size: 1120 },
        ]}
        asks={[
          { price: 112.5, size: 360 },
          { price: 112.52, size: 490 },
          { price: 112.54, size: 530 },
          { price: 112.56, size: 620 },
          { price: 112.58, size: 580 },
          { price: 112.6, size: 690 },
        ]}
      />
    ),
  },
  {
    name: 'VolatilityCone',
    render: (theme) => (
      <VolatilityCone
        theme={theme}
        title="Realized volatility term cone"
        subtitle="Annualized historical min–max, interquartile band, and current reading"
        source="Sample data — illustrative volatility surface"
        suffix="%"
        decimals={1}
        horizons={[
          { label: '10D', min: 8.4, p25: 12.0, median: 16.2, p75: 22.8, max: 34.5, current: 21.4 },
          { label: '20D', min: 9.2, p25: 12.6, median: 16.6, p75: 21.9, max: 31.8, current: 19.8 },
          { label: '30D', min: 9.8, p25: 13.0, median: 16.8, p75: 21.4, max: 29.6, current: 18.9 },
          { label: '60D', min: 10.6, p25: 13.6, median: 17.0, p75: 20.8, max: 27.4, current: 17.6 },
          { label: '90D', min: 11.1, p25: 14.0, median: 17.1, p75: 20.4, max: 25.8, current: 16.9 },
          {
            label: '180D',
            min: 11.8,
            p25: 14.4,
            median: 17.2,
            p75: 19.9,
            max: 24.1,
            current: 16.4,
          },
        ]}
      />
    ),
  },
  {
    name: 'TickerTape',
    render: (theme) => (
      <TickerTape
        theme={theme}
        title="Cross-asset market tape"
        subtitle="Lead benchmark with intraday curve and peer session deltas"
        source="Sample data — illustrative market feed"
        featured="SPX"
        items={[
          {
            symbol: 'SPX',
            name: 'Large-Cap Index',
            price: 5842.6,
            changePct: 1.14,
            decimals: 2,
            history: [5772, 5785, 5780, 5804, 5818, 5812, 5831, 5842.6],
          },
          {
            symbol: 'NDX',
            price: 20418.2,
            changePct: 1.62,
            decimals: 1,
            history: [20090, 20150, 20210, 20295, 20360, 20418.2],
          },
          {
            symbol: 'US10Y',
            price: 4.18,
            changePct: -0.95,
            suffix: '%',
            decimals: 2,
            history: [4.23, 4.22, 4.21, 4.19, 4.2, 4.18],
          },
          {
            symbol: 'GOLD',
            price: 2648.5,
            changePct: 0.48,
            prefix: '$',
            decimals: 1,
            history: [2634, 2638, 2642, 2640, 2646, 2648.5],
          },
          {
            symbol: 'WTI',
            price: 71.4,
            changePct: -1.32,
            prefix: '$',
            decimals: 2,
            history: [72.5, 72.3, 72.0, 71.8, 71.6, 71.4],
          },
        ]}
      />
    ),
  },
  {
    name: 'RangeGauge',
    render: (theme) => (
      <RangeGauge
        theme={theme}
        title="52-week trading corridors"
        subtitle="Current price position within each instrument's trailing annual range"
        source="Sample data — illustrative range summary"
        items={[
          {
            label: 'Large-Cap Index',
            low: 4920,
            high: 5910,
            current: 5765,
            reference: 5540,
            decimals: 0,
          },
          {
            label: 'Spot Gold (oz)',
            low: 2140,
            high: 2790,
            current: 2648,
            reference: 2490,
            prefix: '$',
            decimals: 0,
          },
          {
            label: 'Crude Benchmark (bbl)',
            low: 64.2,
            high: 86.8,
            current: 71.4,
            reference: 75.0,
            prefix: '$',
            decimals: 1,
          },
          {
            label: '10Y Treasury Yield',
            low: 3.62,
            high: 4.74,
            current: 4.18,
            reference: 4.35,
            suffix: '%',
            decimals: 2,
          },
        ]}
      />
    ),
  },
];

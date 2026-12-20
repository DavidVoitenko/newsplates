import { StrictMode, type ComponentType, isValidElement } from 'react';
import { createRoot } from 'react-dom/client';
import { demos } from '../demo/Root';
import { ContourLines } from '../src/backdrops/ContourLines';
import { DotMatrix } from '../src/backdrops/DotMatrix';
import { FoldedMap } from '../src/backdrops/FoldedMap';
import { Halftone } from '../src/backdrops/Halftone';
import { Hatching } from '../src/backdrops/Hatching';
import { PressSheet } from '../src/backdrops/PressSheet';
import { RuledPaper } from '../src/backdrops/RuledPaper';
import { TileGrid } from '../src/backdrops/TileGrid';
import { BigNumber } from '../src/cards/BigNumber';
import { KeyPoints } from '../src/cards/KeyPoints';
import { Quote } from '../src/cards/Quote';
import { Timeline } from '../src/cards/Timeline';
import { Versus } from '../src/cards/Versus';
import { BarChart } from '../src/charts/BarChart';
import { BarRace } from '../src/charts/BarRace';
import { Beeswarm } from '../src/charts/Beeswarm';
import { BoxPlot } from '../src/charts/BoxPlot';
import { DotRange } from '../src/charts/DotRange';
import { Heatmap } from '../src/charts/Heatmap';
import { Histogram } from '../src/charts/Histogram';
import { LineChart } from '../src/charts/LineChart';
import { Sankey } from '../src/charts/Sankey';
import { SlopeChart } from '../src/charts/SlopeChart';
import { StackedArea } from '../src/charts/StackedArea';
import { Treemap } from '../src/charts/Treemap';
import { Waffle } from '../src/charts/Waffle';
import { Waterfall } from '../src/charts/Waterfall';
import { Choropleth } from '../src/maps/Choropleth';
import { Globe } from '../src/maps/Globe';
import { RouteMap } from '../src/maps/RouteMap';
import { Candles } from '../src/market/Candles';
import { OrderBook } from '../src/market/OrderBook';
import { RangeGauge } from '../src/market/RangeGauge';
import { TickerTape } from '../src/market/TickerTape';
import { VolatilityCone } from '../src/market/VolatilityCone';
import { App, type PlateEntry, type PlateSection } from './App';

/** The demo entries are the only copy of the sample data. */
function demoProps(name: string): Record<string, unknown> {
  const element = demos.find((entry) => entry.name === name)?.render('broadsheet');
  if (!isValidElement<Record<string, unknown>>(element)) {
    throw new Error(`No demo entry called ${name}`);
  }
  const { theme: _theme, ...props } = element.props;
  return props;
}

function definePlate<P extends object>(spec: {
  readonly name: string;
  readonly section: PlateSection;
  readonly caption: string;
  readonly durationInFrames?: number;
  readonly restFrame?: number;
  readonly requiredKeys: readonly string[];
  readonly component: ComponentType<P>;
  readonly defaultProps: Record<string, unknown>;
}): PlateEntry {
  const durationInFrames = spec.durationInFrames ?? 150;
  const restFrame = spec.restFrame ?? Math.round(durationInFrames * 0.74);
  const PlateComponent = spec.component;
  return {
    name: spec.name,
    section: spec.section,
    caption: spec.caption,
    durationInFrames,
    restFrame,
    defaultProps: spec.defaultProps,
    requiredKeys: spec.requiredKeys,
    render: (props, theme) => {
      const merged = { ...props, theme } as unknown as P;
      return <PlateComponent {...merged} />;
    },
  };
}

const CATALOG: readonly PlateEntry[] = [
  definePlate({
    name: 'BarChart',
    section: 'Charts',
    caption: 'Ranked horizontal bars with direct value labels.',
    requiredKeys: ['title', 'data'],
    component: BarChart,
    defaultProps: demoProps('BarChart'),
  }),
  definePlate({
    name: 'LineChart',
    section: 'Charts',
    caption: 'Multi-series trajectories with baseline band and end labels.',
    requiredKeys: ['title', 'labels', 'series'],
    component: LineChart,
    defaultProps: demoProps('LineChart'),
  }),
  definePlate({
    name: 'BarRace',
    section: 'Charts',
    caption: 'Period-by-period rank shifts with interpolated leaders.',
    durationInFrames: 210,
    restFrame: 185,
    requiredKeys: ['title', 'steps'],
    component: BarRace,
    defaultProps: demoProps('BarRace'),
  }),
  definePlate({
    name: 'SlopeChart',
    section: 'Charts',
    caption: 'Two-point comparison across periods with rank crossings.',
    requiredKeys: ['title', 'leftLabel', 'rightLabel', 'data'],
    component: SlopeChart,
    defaultProps: demoProps('SlopeChart'),
  }),
  definePlate({
    name: 'DotRange',
    section: 'Charts',
    caption: 'Dumbbell spans between lower and upper thresholds.',
    requiredKeys: ['title', 'data'],
    component: DotRange,
    defaultProps: demoProps('DotRange'),
  }),
  definePlate({
    name: 'Waterfall',
    section: 'Charts',
    caption: 'Cumulative bridge from opening reserve to closing total.',
    durationInFrames: 165,
    restFrame: 125,
    requiredKeys: ['title', 'steps'],
    component: Waterfall,
    defaultProps: demoProps('Waterfall'),
  }),
  definePlate({
    name: 'Histogram',
    section: 'Charts',
    caption: 'Binned frequency distribution with an optional density curve and a reference line.',
    requiredKeys: ['title'],
    component: Histogram,
    defaultProps: demoProps('Histogram'),
  }),
  definePlate({
    name: 'BoxPlot',
    section: 'Charts',
    caption: 'Quartile boxes, whiskers, medians, and tail outliers.',
    requiredKeys: ['title', 'groups'],
    component: BoxPlot,
    defaultProps: demoProps('BoxPlot'),
  }),
  definePlate({
    name: 'Beeswarm',
    section: 'Charts',
    caption: 'Collision-free grouped dot distribution with group medians.',
    requiredKeys: ['title', 'data'],
    component: Beeswarm,
    defaultProps: demoProps('Beeswarm'),
  }),
  definePlate({
    name: 'Heatmap',
    section: 'Charts',
    caption: 'Diverging decade-by-year matrix with direct cell values.',
    requiredKeys: ['title', 'columns', 'rows'],
    component: Heatmap,
    defaultProps: demoProps('Heatmap'),
  }),
  definePlate({
    name: 'Treemap',
    section: 'Charts',
    caption: 'Squarified part-to-whole tiles sized by share.',
    requiredKeys: ['title', 'data'],
    component: Treemap,
    defaultProps: demoProps('Treemap'),
  }),
  definePlate({
    name: 'Sankey',
    section: 'Charts',
    caption: 'Multi-stage energy and budget flow ribbons.',
    requiredKeys: ['title', 'nodes', 'links'],
    component: Sankey,
    defaultProps: demoProps('Sankey'),
  }),
  definePlate({
    name: 'Waffle',
    section: 'Charts',
    caption: '100-cell proportional grid for crisp percentage breakdowns.',
    requiredKeys: ['title', 'data'],
    component: Waffle,
    defaultProps: demoProps('Waffle'),
  }),
  definePlate({
    name: 'StackedArea',
    section: 'Charts',
    caption: 'Layered composition over time with direct series labels.',
    requiredKeys: ['title', 'labels', 'series'],
    component: StackedArea,
    defaultProps: demoProps('StackedArea'),
  }),
  definePlate({
    name: 'Choropleth',
    section: 'Maps',
    caption: 'Natural Earth world map shaded by value with callouts.',
    requiredKeys: ['title', 'data'],
    component: Choropleth,
    defaultProps: demoProps('Choropleth'),
  }),
  definePlate({
    name: 'RouteMap',
    section: 'Maps',
    caption: 'Great-circle corridors drawn sequentially between hubs.',
    requiredKeys: ['title', 'stops'],
    component: RouteMap,
    defaultProps: demoProps('RouteMap'),
  }),
  definePlate({
    name: 'Globe',
    section: 'Maps',
    caption: 'Orthographic globe rotating cleanly onto a target coordinate.',
    requiredKeys: ['title', 'target'],
    component: Globe,
    defaultProps: demoProps('Globe'),
  }),
  definePlate({
    name: 'Candles',
    section: 'Market',
    caption: 'OHLC candlestick session with volume bars and last trade.',
    requiredKeys: ['title', 'candles'],
    component: Candles,
    defaultProps: demoProps('Candles'),
  }),
  definePlate({
    name: 'OrderBook',
    section: 'Market',
    caption: 'Cumulative bid and ask liquidity depth across price levels.',
    requiredKeys: ['title', 'bids', 'asks'],
    component: OrderBook,
    defaultProps: demoProps('OrderBook'),
  }),
  definePlate({
    name: 'VolatilityCone',
    section: 'Market',
    caption: 'Term-structure min-max, interquartile band, and spot curve.',
    requiredKeys: ['title', 'horizons'],
    component: VolatilityCone,
    defaultProps: demoProps('VolatilityCone'),
  }),
  definePlate({
    name: 'TickerTape',
    section: 'Market',
    caption: 'Lead benchmark sparkline paired with cross-asset session deltas.',
    requiredKeys: ['title', 'items'],
    component: TickerTape,
    defaultProps: demoProps('TickerTape'),
  }),
  definePlate({
    name: 'RangeGauge',
    section: 'Market',
    caption: '52-week trading corridors with current spot and reference tick.',
    requiredKeys: ['title', 'items'],
    component: RangeGauge,
    defaultProps: demoProps('RangeGauge'),
  }),
  definePlate({
    name: 'BigNumber',
    section: 'Cards',
    caption: 'Monumental KPI counter with delta badge and trend sparkline.',
    requiredKeys: ['title', 'value'],
    component: BigNumber,
    defaultProps: demoProps('BigNumber'),
  }),
  definePlate({
    name: 'Quote',
    section: 'Cards',
    caption: 'Pull-quote card with highlighted phrases and attribution.',
    requiredKeys: ['title', 'quote'],
    component: Quote,
    defaultProps: demoProps('Quote'),
  }),
  definePlate({
    name: 'Timeline',
    section: 'Cards',
    caption: 'Chronological milestone track positioned by date.',
    requiredKeys: ['title', 'events'],
    component: Timeline,
    defaultProps: demoProps('Timeline'),
  }),
  definePlate({
    name: 'Versus',
    section: 'Cards',
    caption: 'Head-to-head specification table with proportional bars.',
    requiredKeys: ['title', 'left', 'right', 'rows'],
    component: Versus,
    defaultProps: demoProps('Versus'),
  }),
  definePlate({
    name: 'KeyPoints',
    section: 'Cards',
    caption: 'Numbered editorial takeaways paired with summary metrics.',
    requiredKeys: ['title', 'points'],
    component: KeyPoints,
    defaultProps: demoProps('KeyPoints'),
  }),
  definePlate({
    name: 'Halftone',
    section: 'Backdrops',
    caption: 'Looping press halftone screen.',
    durationInFrames: 180,
    restFrame: 45,
    requiredKeys: [],
    component: Halftone,
    defaultProps: demoProps('Halftone'),
  }),
  definePlate({
    name: 'RuledPaper',
    section: 'Backdrops',
    caption: 'Ledger rules and margin lines.',
    durationInFrames: 180,
    restFrame: 45,
    requiredKeys: [],
    component: RuledPaper,
    defaultProps: demoProps('RuledPaper'),
  }),
  definePlate({
    name: 'ContourLines',
    section: 'Backdrops',
    caption: 'Drifting topographic elevation contours.',
    durationInFrames: 180,
    restFrame: 45,
    requiredKeys: [],
    component: ContourLines,
    defaultProps: demoProps('ContourLines'),
  }),
  definePlate({
    name: 'PressSheet',
    section: 'Backdrops',
    caption: 'Registration marks and print crop guides.',
    durationInFrames: 180,
    restFrame: 45,
    requiredKeys: [],
    component: PressSheet,
    defaultProps: demoProps('PressSheet'),
  }),
  definePlate({
    name: 'TileGrid',
    section: 'Backdrops',
    caption: 'Modular broadsheet column grid.',
    durationInFrames: 180,
    restFrame: 45,
    requiredKeys: [],
    component: TileGrid,
    defaultProps: demoProps('TileGrid'),
  }),
  definePlate({
    name: 'Hatching',
    section: 'Backdrops',
    caption: 'Engraved diagonal cross-hatch texture.',
    durationInFrames: 180,
    restFrame: 45,
    requiredKeys: [],
    component: Hatching,
    defaultProps: demoProps('Hatching'),
  }),
  definePlate({
    name: 'DotMatrix',
    section: 'Backdrops',
    caption: 'Deterministic dot-matrix field.',
    durationInFrames: 180,
    restFrame: 45,
    requiredKeys: [],
    component: DotMatrix,
    defaultProps: demoProps('DotMatrix'),
  }),
  definePlate({
    name: 'FoldedMap',
    section: 'Backdrops',
    caption: 'Creased atlas sheet with subtle fold lighting.',
    durationInFrames: 180,
    restFrame: 45,
    requiredKeys: [],
    component: FoldedMap,
    defaultProps: demoProps('FoldedMap'),
  }),
];

const rootEl = document.getElementById('root');
if (rootEl) {
  createRoot(rootEl).render(
    <StrictMode>
      <App catalog={CATALOG} />
    </StrictMode>,
  );
}

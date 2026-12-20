<p align="center"><a href="https://davidvoitenko.github.io/newsplates/"><img src="docs/hero.gif" width="880" alt="A bar chart, a globe and a candlestick chart in four newspaper styles"></a></p>

# newsplates

Charts, maps and market graphics for [Remotion](https://www.remotion.dev) that look like a newsroom made them.

**[Try them with your own data](https://davidvoitenko.github.io/newsplates/)**

```tsx
import { BarChart } from 'newsplates';

<BarChart
  theme="broadsheet"
  title="Surface gravity across the Solar System"
  source="NASA Planetary Fact Sheet"
  highlight="Earth"
  data={[
    { label: 'Jupiter', value: 23.1 },
    { label: 'Earth', value: 9.8 },
    { label: 'Mars', value: 3.7 },
  ]}
/>;
```

Labels sit on the marks, so there is rarely a legend to decode. One thing is highlighted. Years on an axis are spaced like years. After the entrance everything stands still and can be read.

## Install

```bash
npm install --allow-git=root github:DavidVoitenko/newsplates
```

npm 12 blocks installs from git unless you ask for them, hence the flag.

You need `react` and `remotion` in your project.

## Four themes

They change the structure of the page as well as its colours.

| `broadsheet` | `wire` | `ledger` | `night` |
| --- | --- | --- | --- |
| ![](docs/theme-broadsheet.png) | ![](docs/theme-wire.png) | ![](docs/theme-ledger.png) | ![](docs/theme-night.png) |

You can also pass your own `Theme` object.

## What is inside

<!-- components -->
35 components.

**Charts**

- `BarChart`: ranked horizontal bars with direct value labels.
- `LineChart`: multi-series trajectories with baseline band and end labels.
- `BarRace`: period-by-period rank shifts with interpolated leaders.
- `SlopeChart`: two-point comparison across periods with rank crossings.
- `DotRange`: dumbbell spans between lower and upper thresholds.
- `Waterfall`: cumulative bridge from opening reserve to closing total.
- `Histogram`: binned frequency distribution with an optional density curve and a reference line.
- `BoxPlot`: quartile boxes, whiskers, medians, and tail outliers.
- `Beeswarm`: collision-free grouped dot distribution with group medians.
- `Heatmap`: diverging decade-by-year matrix with direct cell values.
- `Treemap`: squarified part-to-whole tiles sized by share.
- `Sankey`: multi-stage energy and budget flow ribbons.
- `Waffle`: 100-cell proportional grid for crisp percentage breakdowns.
- `StackedArea`: layered composition over time with direct series labels.

**Maps**

- `Choropleth`: natural Earth world map shaded by value with callouts.
- `RouteMap`: great-circle corridors drawn sequentially between hubs.
- `Globe`: orthographic globe rotating cleanly onto a target coordinate.

**Market**

- `Candles`: oHLC candlestick session with volume bars and last trade.
- `OrderBook`: cumulative bid and ask liquidity depth across price levels.
- `VolatilityCone`: term-structure min-max, interquartile band, and spot curve.
- `TickerTape`: lead benchmark sparkline paired with cross-asset session deltas.
- `RangeGauge`: 52-week trading corridors with current spot and reference tick.

**Cards**

- `BigNumber`: monumental KPI counter with delta badge and trend sparkline.
- `Quote`: pull-quote card with highlighted phrases and attribution.
- `Timeline`: chronological milestone track positioned by date.
- `Versus`: head-to-head specification table with proportional bars.
- `KeyPoints`: numbered editorial takeaways paired with summary metrics.

**Backdrops**

- `Halftone`: looping press halftone screen.
- `RuledPaper`: ledger rules and margin lines.
- `ContourLines`: drifting topographic elevation contours.
- `PressSheet`: registration marks and print crop guides.
- `TileGrid`: modular broadsheet column grid.
- `Hatching`: engraved diagonal cross-hatch texture.
- `DotMatrix`: deterministic dot-matrix field.
- `FoldedMap`: creased atlas sheet with subtle fold lighting.

<!-- /components -->

Every component measures its frame, so 16:9, 9:16 and 1:1 all work. The layout functions are exported too, in case you want the maths without the look.

## Fonts

Themes name their fonts and fall back to system ones. For the intended look load Archivo Narrow and IBM Plex Mono, for example with `@remotion/google-fonts`.

## License

Apache-2.0. Country shapes come from Natural Earth through `world-atlas`. Remotion has [its own license](https://www.remotion.dev/docs/license), free for individuals and companies of up to three people.

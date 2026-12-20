export type {
  ChartBase,
  FontWeightProfile,
  FrameStyle,
  Point,
  Rect,
  Theme,
  ThemeName,
  Tick,
} from './core/types';
export { THEME_NAMES, contrastInk, neutralBarFill, resolveTheme, themes } from './core/theme';
export { ThemeContext, ThemeProvider, useTheme } from './core/ThemeContext';
export type { ThemeProviderProps } from './core/ThemeContext';
export {
  clamp01,
  easeEditorial,
  easeLinear,
  envelopeOpacity,
  revealProgress,
  staggerProgress,
  timelineBudget,
} from './core/motion';
export type { StaggerOptions, TimelineBudget } from './core/motion';
export {
  fitText,
  measureTextWidth,
  resolveVerticalLabels,
  truncateText,
  wrapText,
} from './core/text';
export type {
  FitTextOptions,
  FittedText,
  LabelSlotInput,
  LabelSlotPlacement,
  WrappedText,
} from './core/text';
export { computeDomain, linearScale, niceStep, rectsOverlap } from './core/scale';
export type { DomainOptions, NumericDomain } from './core/scale';
export { formatNumber, formatTick } from './core/format';
export type { FormatNumberOptions } from './core/format';

export { Frame, computeFrameLayout } from './frame/Frame';
export type { FrameLayout, FrameLayoutInput, FrameProps } from './frame/Frame';
export { Headline, measureHeadline } from './frame/Headline';
export type { HeadlineMetrics, HeadlineProps } from './frame/Headline';
export { Source } from './frame/Source';
export type { SourceProps } from './frame/Source';
export { Axis } from './frame/Axis';
export type { AxisProps } from './frame/Axis';
export { Label } from './frame/Label';
export type { LabelProps } from './frame/Label';

// Charts
export { BarChart } from './charts/BarChart';
export type { BarChartProps } from './charts/BarChart';
export { layoutBarChart } from './charts/BarChart.layout';
export type {
  BarChartLayout,
  BarDatum,
  BarLayoutRow,
  LayoutBarChartInput,
} from './charts/BarChart.layout';
export { LineChart } from './charts/LineChart';
export type { LineChartProps } from './charts/LineChart';
export { layoutLineChart } from './charts/LineChart.layout';
export type {
  LayoutLineChartInput,
  LineBand,
  LineBandLayout,
  LineChartLayout,
  LineChromeColors,
  LineEndLabel,
  LineEvent,
  LineEventLayout,
  LineSeries,
  LineSeriesLayout,
  LineSeriesStyle,
  LineXTick,
} from './charts/LineChart.layout';
export { BarRace } from './charts/BarRace';
export type { BarRaceProps } from './charts/BarRace';
export { layoutBarRace, resolveBarRaceTiming } from './charts/BarRace.layout';
export type {
  BarRaceEntry,
  BarRaceLayout,
  BarRaceRow,
  BarRaceStep,
  BarRaceTiming,
  BarRaceTimingInput,
  LayoutBarRaceInput,
} from './charts/BarRace.layout';
export { SlopeChart } from './charts/SlopeChart';
export type { SlopeChartProps } from './charts/SlopeChart';
export { layoutSlopeChart } from './charts/SlopeChart.layout';
export type {
  LayoutSlopeChartInput,
  SlopeChartLayout,
  SlopeDatum,
  SlopeLabelLayout,
  SlopeRowLayout,
} from './charts/SlopeChart.layout';
export { DotRange } from './charts/DotRange';
export type { DotRangeProps } from './charts/DotRange';
export { layoutDotRange } from './charts/DotRange.layout';
export type {
  DotRangeDatum,
  DotRangeLayout,
  DotRangeRow,
  LayoutDotRangeInput,
} from './charts/DotRange.layout';
export { Waterfall } from './charts/Waterfall';
export type { WaterfallProps } from './charts/Waterfall';
export { layoutWaterfall } from './charts/Waterfall.layout';
export type {
  LayoutWaterfallInput,
  WaterfallBar,
  WaterfallConnector,
  WaterfallLayout,
  WaterfallStep,
  WaterfallStepKind,
} from './charts/Waterfall.layout';
export { Histogram } from './charts/Histogram';
export type { HistogramProps } from './charts/Histogram';
export { binValues, layoutHistogram } from './charts/histogram.layout';
export type {
  HistogramBin,
  HistogramBinLayout,
  HistogramLayout,
  HistogramReferenceLayout,
  HistogramXTick,
  LayoutHistogramInput,
} from './charts/histogram.layout';
export { BoxPlot } from './charts/BoxPlot';
export type { BoxPlotProps } from './charts/BoxPlot';
export { layoutBoxPlot, summarizeBoxValues } from './charts/boxplot.layout';
export type {
  BoxPlotGroup,
  BoxPlotLayout,
  BoxPlotRowLayout,
  BoxPlotTick,
  LayoutBoxPlotInput,
} from './charts/boxplot.layout';
export { Beeswarm } from './charts/Beeswarm';
export type { BeeswarmProps } from './charts/Beeswarm';
export { layoutBeeswarm } from './charts/beeswarm.layout';
export type {
  BeeswarmCallout,
  BeeswarmDatum,
  BeeswarmLaneLayout,
  BeeswarmLayout,
  BeeswarmPointLayout,
  BeeswarmXTick,
  LayoutBeeswarmInput,
} from './charts/beeswarm.layout';
export { Heatmap } from './charts/Heatmap';
export type { HeatmapProps } from './charts/Heatmap';
export { layoutHeatmap, mapValueToBucket, resolveHeatmapPalette } from './charts/heatmap.layout';
export type {
  HeatmapCellLayout,
  HeatmapHeaderLayout,
  HeatmapLayout,
  HeatmapLegendTick,
  HeatmapPattern,
  HeatmapRow,
  HeatmapSwatch,
  LayoutHeatmapInput,
} from './charts/heatmap.layout';
export { Treemap } from './charts/Treemap';
export type { TreemapProps } from './charts/Treemap';
export { layoutTreemap } from './charts/Treemap.layout';
export type {
  LayoutTreemapInput,
  TreemapCallout,
  TreemapItem,
  TreemapLayout,
  TreemapTile,
} from './charts/Treemap.layout';
export { Sankey } from './charts/Sankey';
export type { SankeyProps } from './charts/Sankey';
export { layoutSankey } from './charts/Sankey.layout';
export type {
  LayoutSankeyInput,
  SankeyLayout,
  SankeyLinkInput,
  SankeyLinkLayout,
  SankeyNodeInput,
  SankeyNodeLayout,
} from './charts/Sankey.layout';
export { Waffle } from './charts/Waffle';
export type { WaffleProps } from './charts/Waffle';
export { layoutWaffle, resolveWaffleGroupStyles } from './charts/Waffle.layout';
export type {
  LayoutWaffleInput,
  WaffleCell,
  WaffleGroupLayout,
  WaffleGroupStyle,
  WaffleItem,
  WaffleLayout,
} from './charts/Waffle.layout';
export { StackedArea } from './charts/StackedArea';
export type { StackedAreaProps } from './charts/StackedArea';
export { layoutStackedArea } from './charts/StackedArea.layout';
export type {
  LayoutStackedAreaInput,
  StackedAreaBand,
  StackedAreaLabel,
  StackedAreaLayout,
  StackedAreaSeries,
  StackedAreaXTick,
  StackedBandPoint,
} from './charts/StackedArea.layout';

// Maps
export { greatCircleDistanceKm, resolveCountryKey } from './maps/atlas';
export type { GeoPoint } from './maps/atlas';
export { Choropleth } from './maps/Choropleth';
export type { ChoroplethProps } from './maps/Choropleth';
export { layoutChoropleth } from './maps/Choropleth.layout';
export type {
  ChoroplethBin,
  ChoroplethCallout,
  ChoroplethDatum,
  ChoroplethFeatureLayout,
  ChoroplethLayout,
  ChoroplethRankRow,
  LayoutChoroplethInput,
  WirePatternKey,
} from './maps/Choropleth.layout';
export { RouteMap } from './maps/RouteMap';
export type { RouteMapProps } from './maps/RouteMap';
export { layoutRouteMap, sampleLegAt } from './maps/RouteMap.layout';
export type {
  LayoutRouteMapInput,
  RouteLabelLayout,
  RouteLeg,
  RouteLegLayout,
  RouteManifestRow,
  RouteMapLayout,
  RouteStop,
  RouteStopLayout,
  RouteStrokeStyle,
  RouteTravelerSample,
} from './maps/RouteMap.layout';
export { Globe } from './maps/Globe';
export type { GlobeProps } from './maps/Globe';
export {
  defaultGlobeStart,
  formatCoordinate,
  interpolateGlobeCenter,
  layoutGlobe,
} from './maps/Globe.layout';
export type {
  GlobeDossier,
  GlobeLabelLayout,
  GlobeLayout,
  GlobeMarker,
  GlobeMarkerLayout,
  GlobeTarget,
  LayoutGlobeInput,
} from './maps/Globe.layout';

// Market
export { Candles } from './market/Candles';
export type { CandlesProps } from './market/Candles';
export { layoutCandles } from './market/candles.layout';
export type {
  CandleBarLayout,
  CandleDatum,
  CandleLastPrice,
  CandlesLayout,
  CandleXTick,
  LayoutCandlesInput,
} from './market/candles.layout';
export { OrderBook } from './market/OrderBook';
export type { OrderBookProps } from './market/OrderBook';
export { layoutOrderBook } from './market/orderBook.layout';
export type {
  LayoutOrderBookInput,
  OrderBookLayout,
  OrderBookLevel,
  OrderBookRowLayout,
} from './market/orderBook.layout';
export { VolatilityCone } from './market/VolatilityCone';
export type { VolatilityConeProps } from './market/VolatilityCone';
export { layoutVolatilityCone } from './market/volatilityCone.layout';
export type {
  ConeEndLabel,
  ConeXTick,
  LayoutVolatilityConeInput,
  VolatilityConeLayout,
  VolatilityHorizon,
} from './market/volatilityCone.layout';
export { TickerTape } from './market/TickerTape';
export type { TickerTapeProps } from './market/TickerTape';
export { layoutTickerTape } from './market/tickerTape.layout';
export type {
  LayoutTickerTapeInput,
  TickerCellLayout,
  TickerItem,
  TickerLeadLayout,
  TickerTapeLayout,
} from './market/tickerTape.layout';
export { RangeGauge } from './market/RangeGauge';
export type { RangeGaugeProps } from './market/RangeGauge';
export { layoutRangeGauge } from './market/rangeGauge.layout';
export type {
  LayoutRangeGaugeInput,
  RangeBandItem,
  RangeGaugeLayout,
  RangeRowLayout,
} from './market/rangeGauge.layout';

// Cards
export { BigNumber } from './cards/BigNumber';
export type { BigNumberProps } from './cards/BigNumber';
export {
  formatBigNumberValue,
  interpolateCountValue,
  layoutBigNumber,
  resolveCountDecimals,
} from './cards/bigNumber.layout';
export type {
  BigNumberDelta,
  BigNumberLayout,
  BigNumberSparklineLayout,
  LayoutBigNumberInput,
} from './cards/bigNumber.layout';
export { Quote } from './cards/Quote';
export type { QuoteProps } from './cards/Quote';
export { layoutQuote, splitQuoteHighlights } from './cards/quote.layout';
export type {
  LayoutQuoteInput,
  QuoteLayout,
  QuoteLineLayout,
  QuoteSegment,
} from './cards/quote.layout';
export { Timeline } from './cards/Timeline';
export type { TimelineProps } from './cards/Timeline';
export { layoutTimeline } from './cards/timeline.layout';
export type {
  LayoutTimelineInput,
  TimelineAxisTick,
  TimelineEvent,
  TimelineEventLayout,
  TimelineLayout,
} from './cards/timeline.layout';
export { Versus } from './cards/Versus';
export type { VersusProps } from './cards/Versus';
export { layoutVersus, resolveVersusWinner } from './cards/versus.layout';
export type {
  LayoutVersusInput,
  VersusLayout,
  VersusRow,
  VersusRowLayout,
  VersusSide,
  VersusSideHeaderLayout,
} from './cards/versus.layout';
export { KeyPoints } from './cards/KeyPoints';
export type { KeyPointsProps } from './cards/KeyPoints';
export { layoutKeyPoints } from './cards/keyPoints.layout';
export type {
  KeyPointItem,
  KeyPointRowLayout,
  KeyPointsLayout,
  LayoutKeyPointsInput,
} from './cards/keyPoints.layout';

// Backdrops
export { cyclePhase, normalizePhase } from './backdrops/shared';
export type { BackdropBase, BackdropLayoutInput, BackdropPalette } from './backdrops/shared';
export { Halftone } from './backdrops/Halftone';
export type { HalftoneProps } from './backdrops/Halftone';
export { layoutHalftone } from './backdrops/halftone.layout';
export type {
  HalftoneDot,
  HalftoneLayout,
  HalftoneShape,
  LayoutHalftoneInput,
} from './backdrops/halftone.layout';
export { RuledPaper } from './backdrops/RuledPaper';
export type { RuledPaperProps } from './backdrops/RuledPaper';
export { layoutRuledPaper } from './backdrops/ruledPaper.layout';
export type {
  PunchTick,
  RuledLine,
  RuledPaperLayout,
  VerticalRule,
} from './backdrops/ruledPaper.layout';
export { ContourLines } from './backdrops/ContourLines';
export type { ContourLinesProps } from './backdrops/ContourLines';
export { layoutContourLines } from './backdrops/contourLines.layout';
export type {
  ContourLinesLayout,
  ContourMode,
  ContourPath,
  SummitTick,
} from './backdrops/contourLines.layout';
export { PressSheet } from './backdrops/PressSheet';
export type { PressSheetProps } from './backdrops/PressSheet';
export { layoutPressSheet } from './backdrops/pressSheet.layout';
export type {
  CropCorner,
  PressSheetLayout,
  PressSwatch,
  PressVariant,
  RegistrationTarget,
} from './backdrops/pressSheet.layout';
export { TileGrid } from './backdrops/TileGrid';
export type { TileGridProps } from './backdrops/TileGrid';
export { layoutTileGrid } from './backdrops/tileGrid.layout';
export type { TileCell, TileGeometry, TileGridLayout } from './backdrops/tileGrid.layout';
export { Hatching } from './backdrops/Hatching';
export type { HatchingProps } from './backdrops/Hatching';
export { layoutHatching } from './backdrops/hatching.layout';
export type { HatchLayer, HatchingLayout } from './backdrops/hatching.layout';
export { DotMatrix } from './backdrops/DotMatrix';
export type { DotMatrixProps } from './backdrops/DotMatrix';
export { layoutDotMatrix } from './backdrops/dotMatrix.layout';
export type { DotMatrixLayout, MatrixGlyph, MatrixPoint } from './backdrops/dotMatrix.layout';
export { FoldedMap } from './backdrops/FoldedMap';
export type { FoldedMapProps } from './backdrops/FoldedMap';
export { layoutFoldedMap } from './backdrops/foldedMap.layout';
export type {
  FoldedMapLayout,
  GraticuleCurve,
  MapCrease,
  MapPanel,
} from './backdrops/foldedMap.layout';

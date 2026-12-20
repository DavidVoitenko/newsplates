import React, { useId } from 'react';
import { useCurrentFrame, useVideoConfig } from 'remotion';
import { revealProgress, staggerProgress, timelineBudget } from '../core/motion';
import type { ChartBase, Theme } from '../core/types';
import { Axis } from '../frame/Axis';
import { Frame } from '../frame/Frame';
import {
  layoutLineChart,
  resolveLineChromeColors,
  resolveLineSeriesStyle,
  type LineBand,
  type LineBandLayout,
  type LineChromeColors,
  type LineEndLabel,
  type LineEvent,
  type LineEventLayout,
  type LineSeries,
  type LineSeriesStyle,
} from './LineChart.layout';

export interface LineChartProps extends ChartBase {
  labels: readonly (string | number)[];
  series: readonly LineSeries[];
  events?: readonly LineEvent[];
  band?: LineBand;
  highlight?: string | number;
  prefix?: string;
  suffix?: string;
  decimals?: number;
  compact?: boolean;
  includeZero?: boolean;
  showEndValues?: boolean;
  smooth?: boolean;
}

const renderBandFill = (
  band: LineBandLayout,
  chrome: LineChromeColors,
  isWire: boolean,
  opacity: number,
) => (
  <g opacity={opacity}>
    <rect
      x={band.x}
      y={band.y}
      width={band.width}
      height={band.height}
      fill={chrome.bandFill}
      fillOpacity={chrome.bandFillOpacity}
    />
    {[band.x, band.x + band.width].map((x, idx) => (
      <line
        key={idx}
        x1={x}
        y1={band.y}
        x2={x}
        y2={band.y + band.height}
        stroke={chrome.bandStroke}
        strokeWidth={isWire ? 1.5 : 1.25}
        strokeDasharray={isWire ? '4 4' : '5 5'}
        opacity={isWire ? 0.55 : 0.85}
      />
    ))}
  </g>
);

const renderBandHeader = (
  band: LineBandLayout,
  chrome: LineChromeColors,
  theme: Theme,
  opacity: number,
) => (
  <g opacity={opacity}>
    <line
      x1={band.x}
      y1={band.y}
      x2={band.x + band.width}
      y2={band.y}
      stroke={chrome.bandCapStroke}
      strokeWidth={theme.frame === 'block' ? 3.5 : 2.5}
    />
    {band.stemPath && (
      <path d={band.stemPath} fill="none" stroke={chrome.bandCapStroke} strokeWidth={1.75} />
    )}
    {band.labelBox && (
      <>
        {chrome.bandLabelBg && (
          <rect
            x={band.labelBox.x}
            y={band.labelBox.y}
            width={band.labelBox.width}
            height={band.labelBox.height}
            fill={chrome.bandLabelBg}
          />
        )}
        <text
          x={band.labelBox.x + band.labelBox.width / 2}
          y={band.labelBox.y + band.labelBox.height / 2}
          textAnchor="middle"
          dominantBaseline="middle"
          fill={chrome.bandLabelColor}
          fontFamily={theme.fonts.text}
          fontSize={band.labelFontSize}
          fontWeight={700}
        >
          {band.label}
        </text>
      </>
    )}
  </g>
);

const renderEventMarker = (
  ev: LineEventLayout,
  chartY: number,
  chartH: number,
  chrome: LineChromeColors,
  theme: Theme,
  opacity: number,
  key: number,
) => {
  const isWire = theme.frame === 'block';
  const stroke = isWire ? theme.ink : theme.accent;
  return (
    <g key={key} opacity={opacity}>
      <line
        x1={ev.x}
        y1={chartY}
        x2={ev.x}
        y2={chartY + chartH}
        stroke={stroke}
        strokeWidth={isWire ? 2.5 : 1.75}
        strokeDasharray={isWire ? undefined : '6 5'}
      />
      <path d={ev.stemPath} fill="none" stroke={stroke} strokeWidth={2} />
      {chrome.eventTagBg ? (
        <rect
          x={ev.box.x}
          y={ev.box.y}
          width={ev.box.width}
          height={ev.box.height}
          fill={chrome.eventTagBg}
        />
      ) : (
        <line
          x1={ev.box.x}
          y1={ev.box.y + ev.box.height}
          x2={ev.box.x + ev.box.width}
          y2={ev.box.y + ev.box.height}
          stroke={theme.accent}
          strokeWidth={2}
        />
      )}
      <text
        x={ev.box.x + ev.box.width / 2}
        y={ev.box.y + ev.box.height / 2}
        textAnchor="middle"
        dominantBaseline="middle"
        fill={chrome.eventLabelColor}
        fontFamily={theme.fonts.text}
        fontSize={ev.fontSize}
        fontWeight={700}
      >
        {ev.label}
      </text>
    </g>
  );
};

const renderEndMarker = (
  end: LineEndLabel,
  style: LineSeriesStyle,
  hasHighlight: boolean,
  theme: Theme,
  scale: number,
) => {
  const isWire = theme.frame === 'block';
  const isPrimary = hasHighlight ? end.highlighted : end.seriesIndex === 0;
  if (isWire && !isPrimary) {
    const secRank = hasHighlight ? end.secondaryIndex : Math.max(0, end.seriesIndex - 1);
    if (secRank % 2 === 0) {
      return (
        <circle
          cx={end.anchorPoint.x}
          cy={end.anchorPoint.y}
          r={6 * scale}
          fill={theme.paper}
          stroke={style.stroke}
          strokeWidth={2.6 * scale}
        />
      );
    }
    const side = 10 * scale;
    return (
      <rect
        x={end.anchorPoint.x - side / 2}
        y={end.anchorPoint.y - side / 2}
        width={side}
        height={side}
        fill={style.stroke}
        stroke={theme.paper}
        strokeWidth={1.5 * scale}
      />
    );
  }
  return (
    <circle
      cx={end.anchorPoint.x}
      cy={end.anchorPoint.y}
      r={(end.highlighted ? 7.5 : 5.5) * scale}
      fill={style.stroke}
      stroke={theme.paper}
      strokeWidth={2 * scale}
    />
  );
};

export const LineChart: React.FC<LineChartProps> = ({
  labels,
  series,
  events,
  band,
  highlight,
  prefix,
  suffix,
  decimals,
  compact,
  includeZero = false,
  showEndValues = true,
  smooth = false,
  title,
  subtitle,
  source,
  theme,
  enter = 0,
  exit,
  style,
}) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const rawId = useId();
  const clipBase = `np-line-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const budget = timelineBudget(durationInFrames, fps, enter, exit);

  return (
    <Frame
      title={title}
      subtitle={subtitle}
      source={source}
      theme={theme}
      enter={enter}
      exit={exit}
      style={style}
    >
      {(frameLayout, activeTheme) => {
        const layout = layoutLineChart({
          labels,
          series,
          events,
          band,
          width: frameLayout.plot.width,
          height: frameLayout.plot.height,
          scale: frameLayout.scale,
          highlight,
          prefix,
          suffix,
          decimals,
          compact,
          includeZero,
          showEndValues,
          smooth,
        });
        const s = frameLayout.scale;
        const isWire = activeTheme.frame === 'block';
        const hasHighlight = layout.series.some((item) => item.highlighted);
        const chrome = resolveLineChromeColors(activeTheme);
        const axisProgress = revealProgress(
          frame,
          budget.enterFrame + Math.round(fps * 0.08),
          Math.round(fps * 0.3),
        );
        const drawStart = budget.enterFrame + Math.round(fps * 0.25);
        const drawDuration = Math.max(18, Math.round(fps * 1.15));
        const seriesStagger = Math.max(2, Math.round(fps * 0.12));
        const drawOrder = [...layout.series].sort(
          (a, b) => Number(a.highlighted) - Number(b.highlighted),
        );

        return (
          <svg
            width={layout.width}
            height={layout.height}
            viewBox={`0 0 ${layout.width} ${layout.height}`}
            style={{ display: 'block', overflow: 'visible' }}
          >
            <defs>
              {layout.series.map((item) => {
                const p = staggerProgress(frame, item.index, {
                  startFrame: drawStart,
                  staggerFrames: seriesStagger,
                  durationFrames: drawDuration,
                });
                return (
                  <clipPath key={item.id} id={`${clipBase}-${item.index}`}>
                    <rect
                      x={layout.chartRect.x - 12 * s}
                      y={layout.chartRect.y - 16 * s}
                      width={p <= 0 ? 0 : layout.chartRect.width * p + 24 * s}
                      height={layout.chartRect.height + 32 * s}
                    />
                  </clipPath>
                );
              })}
            </defs>
            {layout.band && renderBandFill(layout.band, chrome, isWire, axisProgress)}
            <Axis
              orientation="left"
              ticks={layout.yTicks}
              originX={layout.chartRect.x}
              originY={layout.chartRect.y}
              length={layout.chartRect.height}
              crossLength={layout.chartRect.width}
              zeroPosition={layout.zeroY ?? undefined}
              fontSize={layout.tickFontSize}
              theme={activeTheme}
              progress={axisProgress}
            />
            <g opacity={axisProgress}>
              <line
                x1={layout.chartRect.x}
                y1={layout.chartRect.y + layout.chartRect.height}
                x2={layout.chartRect.x + layout.chartRect.width}
                y2={layout.chartRect.y + layout.chartRect.height}
                stroke={isWire ? activeTheme.ink : activeTheme.rule}
                strokeWidth={isWire ? 2.5 : 1.5}
              />
              {layout.xTicks.map((tick) => (
                <g key={tick.index}>
                  <line
                    x1={tick.x}
                    y1={layout.chartRect.y + layout.chartRect.height}
                    x2={tick.x}
                    y2={layout.chartRect.y + layout.chartRect.height + 6 * s}
                    stroke={activeTheme.ink}
                    strokeWidth={isWire ? 2 : 1.5}
                  />
                  <text
                    x={tick.box.x + tick.box.width / 2}
                    y={tick.box.y + tick.box.height * 0.78}
                    textAnchor="middle"
                    fill={chrome.xTickColor}
                    fontFamily={activeTheme.fonts.figures}
                    fontSize={layout.tickFontSize}
                    fontWeight={isWire ? 700 : 500}
                    style={{ fontVariantNumeric: 'tabular-nums' }}
                  >
                    {tick.label}
                  </text>
                </g>
              ))}
            </g>
            {layout.band && renderBandHeader(layout.band, chrome, activeTheme, axisProgress)}
            {layout.events.map((ev, i) => {
              const ratio =
                layout.chartRect.width > 0
                  ? (ev.x - layout.chartRect.x) / layout.chartRect.width
                  : 0.5;
              const evP = revealProgress(
                frame,
                drawStart + Math.round(drawDuration * ratio),
                Math.round(fps * 0.25),
              );
              return renderEventMarker(
                ev,
                layout.chartRect.y,
                layout.chartRect.height,
                chrome,
                activeTheme,
                evP,
                i,
              );
            })}
            {drawOrder.map((item) => {
              const lineStyle = resolveLineSeriesStyle(item, hasHighlight, activeTheme, s);
              const p = staggerProgress(frame, item.index, {
                startFrame: drawStart,
                staggerFrames: seriesStagger,
                durationFrames: drawDuration,
              });
              return (
                <g
                  key={item.id}
                  clipPath={`url(#${clipBase}-${item.index})`}
                  opacity={lineStyle.lineOpacity}
                >
                  {item.paths.map((d, segIdx) =>
                    d ? (
                      <path
                        key={segIdx}
                        d={d}
                        fill="none"
                        stroke={lineStyle.stroke}
                        strokeWidth={lineStyle.strokeWidth}
                        strokeDasharray={lineStyle.strokeDasharray}
                        strokeLinecap="butt"
                        strokeLinejoin={isWire ? 'bevel' : 'round'}
                      />
                    ) : null,
                  )}
                  {item.segments
                    .filter((seg) => seg.length === 1)
                    .map((seg, segIdx) => (
                      <circle
                        key={`pt-${segIdx}`}
                        cx={seg[0].x}
                        cy={seg[0].y}
                        r={(item.highlighted ? 8 : 6.5) * s}
                        fill={lineStyle.stroke}
                        stroke={activeTheme.paper}
                        strokeWidth={2 * s}
                        opacity={p}
                      />
                    ))}
                </g>
              );
            })}
            {layout.endLabels.map((end) => {
              const lineFinish =
                drawStart + end.seriesIndex * seriesStagger + Math.round(drawDuration * 0.85);
              const endP = revealProgress(frame, lineFinish, Math.round(fps * 0.25));
              const lineStyle = resolveLineSeriesStyle(
                {
                  index: end.seriesIndex,
                  secondaryIndex: end.secondaryIndex,
                  highlighted: end.highlighted,
                  color: end.color,
                },
                hasHighlight,
                activeTheme,
                s,
              );
              const directStem =
                isWire && !end.leaderPath
                  ? `M ${(end.anchorPoint.x + 8 * s).toFixed(1)} ${end.anchorPoint.y.toFixed(1)} L ${(end.box.x - 6 * s).toFixed(1)} ${end.anchorPoint.y.toFixed(1)}`
                  : null;
              const connectorPath = end.leaderPath ?? directStem;
              const lineH = Math.round(end.fontSize * 1.12);
              const lines = end.nameLines.length > 0 ? end.nameLines : [end.nameText];

              return (
                <g key={end.seriesId} opacity={endP}>
                  {renderEndMarker(end, lineStyle, hasHighlight, activeTheme, s)}
                  {connectorPath && (
                    <path
                      d={connectorPath}
                      fill="none"
                      stroke={lineStyle.stroke}
                      strokeWidth={
                        isWire ? Math.max(1.8 * s, lineStyle.strokeWidth * 0.65) : 1.5 * s
                      }
                      strokeDasharray={isWire ? lineStyle.strokeDasharray : undefined}
                      opacity={isWire ? 1 : 0.75}
                    />
                  )}
                  {lines.map((ln, idx) => (
                    <text
                      key={idx}
                      x={end.box.x}
                      y={
                        end.valueText || lines.length > 1
                          ? end.box.y + end.fontSize * 0.85 + idx * lineH
                          : end.box.y + end.box.height / 2
                      }
                      dominantBaseline={end.valueText || lines.length > 1 ? 'auto' : 'middle'}
                      fill={lineStyle.nameColor}
                      fontFamily={activeTheme.fonts.text}
                      fontSize={end.fontSize}
                      fontWeight={end.highlighted || isWire ? 700 : 600}
                    >
                      {ln}
                    </text>
                  ))}
                  {end.valueText && (
                    <text
                      x={end.box.x}
                      y={end.box.y + end.box.height - end.valueFontSize * 0.1}
                      fill={lineStyle.valueColor}
                      fontFamily={activeTheme.fonts.figures}
                      fontSize={end.valueFontSize}
                      fontWeight={700}
                      style={{ fontVariantNumeric: 'tabular-nums' }}
                    >
                      {end.valueText}
                    </text>
                  )}
                </g>
              );
            })}
          </svg>
        );
      }}
    </Frame>
  );
};

import React from 'react';
import { useCurrentFrame, useVideoConfig } from 'remotion';
import { revealProgress, staggerProgress, timelineBudget } from '../core/motion';
import { contrastInk, neutralBarFill } from '../core/theme';
import type { ChartBase } from '../core/types';
import { Axis } from '../frame/Axis';
import { Frame } from '../frame/Frame';
import { layoutBarChart, type BarDatum } from './BarChart.layout';

export interface BarChartProps extends ChartBase {
  data: readonly BarDatum[];
  highlight?: string | number;
  sort?: 'none' | 'desc' | 'asc';
  prefix?: string;
  suffix?: string;
  decimals?: number;
  compact?: boolean;
  showAxis?: boolean;
  formatValue?: (value: number) => string;
}

export const BarChart: React.FC<BarChartProps> = ({
  data,
  highlight,
  sort = 'none',
  prefix,
  suffix,
  decimals,
  compact,
  showAxis = true,
  formatValue,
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
        const layout = layoutBarChart({
          data,
          width: frameLayout.plot.width,
          height: frameLayout.plot.height,
          scale: frameLayout.scale,
          highlight,
          sort,
          prefix,
          suffix,
          decimals,
          compact,
          showAxis,
          formatValue,
        });
        const isBlock = activeTheme.frame === 'block';
        const isHairline = activeTheme.frame === 'hairline';
        const axisProgress = revealProgress(
          frame,
          budget.enterFrame + Math.round(fps * 0.1),
          Math.round(fps * 0.3),
        );
        const barStart = budget.enterFrame + Math.round(fps * 0.22);
        const stagger = Math.max(
          2,
          Math.min(5, Math.round((fps * 0.65) / Math.max(1, layout.rows.length))),
        );
        const growFrames = Math.max(10, Math.round(fps * 0.6));

        return (
          <svg
            width={layout.width}
            height={layout.height}
            viewBox={`0 0 ${layout.width} ${layout.height}`}
            style={{ display: 'block', overflow: 'visible' }}
          >
            {showAxis && (
              <Axis
                orientation="top"
                ticks={layout.ticks}
                originX={layout.plotRect.x}
                originY={layout.axisY}
                length={layout.plotRect.width}
                crossLength={layout.height - layout.axisY}
                zeroPosition={layout.zeroX}
                fontSize={layout.tickFontSize}
                theme={activeTheme}
                progress={axisProgress}
              />
            )}
            {layout.rows.map((row) => {
              const p = staggerProgress(frame, row.index, {
                startFrame: barStart,
                staggerFrames: stagger,
                durationFrames: growFrames,
              });
              const labelOpacity = revealProgress(p, 0.28, 0.62);
              const curW = row.barRect.width * p;
              const curX = row.negative ? layout.zeroX - curW : layout.zeroX;
              const fill =
                row.color ?? (row.highlighted ? activeTheme.accent : neutralBarFill(activeTheme));
              const insideInk = contrastInk(fill, activeTheme);
              const labelColor = row.labelInside ? insideInk : activeTheme.ink;
              const valueColor = row.valueInside
                ? insideInk
                : row.highlighted
                  ? activeTheme.accent
                  : activeTheme.ink;
              const textY = row.barRect.y + row.barRect.height / 2;
              const labelX =
                row.labelAnchor === 'end' ? row.labelBox.x + row.labelBox.width : row.labelBox.x;
              const valueX =
                row.valueAnchor === 'end' ? row.valueBox.x + row.valueBox.width : row.valueBox.x;

              return (
                <g key={`${row.index}-${row.label}`}>
                  {row.barRect.width > 0.5 ? (
                    <rect
                      x={curX}
                      y={row.barRect.y}
                      width={curW}
                      height={row.barRect.height}
                      fill={fill}
                      stroke={
                        isBlock
                          ? activeTheme.ink
                          : isHairline && !row.highlighted
                            ? activeTheme.rule
                            : undefined
                      }
                      strokeWidth={isBlock ? 2.5 : isHairline && !row.highlighted ? 1 : 0}
                    />
                  ) : (
                    <rect
                      x={layout.zeroX - 2}
                      y={row.barRect.y}
                      width={4}
                      height={row.barRect.height}
                      fill={row.highlighted ? activeTheme.accent : activeTheme.ink}
                      opacity={p}
                    />
                  )}
                  <text
                    x={labelX}
                    y={textY}
                    textAnchor={row.labelAnchor}
                    dominantBaseline="middle"
                    fill={labelColor}
                    fontFamily={activeTheme.fonts.text}
                    fontSize={row.labelFontSize}
                    fontWeight={row.highlighted || isBlock ? 700 : 600}
                    opacity={labelOpacity}
                  >
                    {row.labelText}
                  </text>
                  <text
                    x={valueX}
                    y={textY}
                    textAnchor={row.valueAnchor}
                    dominantBaseline="middle"
                    fill={valueColor}
                    fontFamily={activeTheme.fonts.figures}
                    fontSize={row.valueFontSize}
                    fontWeight={700}
                    opacity={labelOpacity}
                    style={{ fontVariantNumeric: 'tabular-nums' }}
                  >
                    {row.valueText}
                  </text>
                </g>
              );
            })}
          </svg>
        );
      }}
    </Frame>
  );
};

import React, { useId } from 'react';
import { useCurrentFrame, useVideoConfig } from 'remotion';
import { revealProgress, staggerProgress, timelineBudget } from '../core/motion';
import { contrastInk, neutralBarFill } from '../core/theme';
import type { ChartBase } from '../core/types';
import { Frame } from '../frame/Frame';
import { layoutBoxPlot, type BoxPlotGroup } from './boxplot.layout';

export interface BoxPlotProps extends ChartBase {
  groups: readonly BoxPlotGroup[];
  scaleType?: 'linear' | 'log';
  highlight?: string | number;
  includeZero?: boolean;
  showMedianValues?: boolean;
  prefix?: string;
  suffix?: string;
  decimals?: number;
  compact?: boolean;
}

export const BoxPlot: React.FC<BoxPlotProps> = ({
  groups,
  scaleType = 'linear',
  highlight,
  includeZero = false,
  showMedianValues = true,
  prefix,
  suffix,
  decimals,
  compact,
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
  const uid = `np-box-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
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
        const layout = layoutBoxPlot({
          groups,
          width: frameLayout.plot.width,
          height: frameLayout.plot.height,
          scale: frameLayout.scale,
          scaleType,
          highlight,
          includeZero,
          showMedianValues,
          prefix,
          suffix,
          decimals,
          compact,
        });
        const s = frameLayout.scale;
        const isBlock = activeTheme.frame === 'block';
        const isRuled = activeTheme.frame === 'ruled';
        const isHairline = activeTheme.frame === 'hairline';
        const axisP = revealProgress(
          frame,
          budget.enterFrame + Math.round(fps * 0.08),
          Math.round(fps * 0.3),
        );
        const rowStart = budget.enterFrame + Math.round(fps * 0.22);
        const stagger = Math.max(
          2,
          Math.min(5, Math.round((fps * 0.6) / Math.max(1, layout.rows.length))),
        );
        const growFrames = Math.max(12, Math.round(fps * 0.55));

        return (
          <svg
            width={layout.width}
            height={layout.height}
            viewBox={`0 0 ${layout.width} ${layout.height}`}
            style={{ display: 'block', overflow: 'visible' }}
          >
            <defs>
              <pattern
                id={`${uid}-hatch`}
                width={9 * s}
                height={9 * s}
                patternUnits="userSpaceOnUse"
                patternTransform="rotate(45)"
              >
                <rect width={9 * s} height={9 * s} fill={activeTheme.paper} />
                <line
                  x1={0}
                  y1={0}
                  x2={0}
                  y2={9 * s}
                  stroke={activeTheme.ink}
                  strokeWidth={2.8 * s}
                />
              </pattern>
            </defs>

            {/* Vertical gridlines & bottom numeric axis */}
            <g opacity={axisP}>
              {layout.ticks.map((tick, idx) => (
                <g key={idx}>
                  <line
                    x1={tick.x}
                    y1={layout.plotRect.y}
                    x2={tick.x}
                    y2={layout.axisY}
                    stroke={activeTheme.rule}
                    strokeWidth={1}
                    strokeDasharray={isHairline ? `${4 * s} ${6 * s}` : undefined}
                    opacity={isBlock ? 0.28 : 0.72}
                  />
                  <line
                    x1={tick.x}
                    y1={layout.axisY}
                    x2={tick.x}
                    y2={layout.axisY + 7 * s}
                    stroke={activeTheme.ink}
                    strokeWidth={(isBlock ? 2.5 : 1.5) * s}
                  />
                  <text
                    x={tick.box.x + tick.box.width / 2}
                    y={tick.box.y + tick.box.height * 0.8}
                    textAnchor="middle"
                    fill={isBlock ? activeTheme.ink : activeTheme.muted}
                    fontFamily={activeTheme.fonts.figures}
                    fontSize={layout.tickFontSize}
                    fontWeight={isBlock ? 700 : 500}
                    style={{ fontVariantNumeric: 'tabular-nums' }}
                  >
                    {tick.label}
                  </text>
                </g>
              ))}
              {layout.zeroX !== null && (
                <line
                  x1={layout.zeroX}
                  y1={layout.plotRect.y}
                  x2={layout.zeroX}
                  y2={layout.axisY}
                  stroke={activeTheme.ink}
                  strokeWidth={(isBlock ? 3 : 2) * s}
                />
              )}
              <line
                x1={layout.plotRect.x}
                y1={layout.axisY}
                x2={layout.plotRect.x + layout.plotRect.width}
                y2={layout.axisY}
                stroke={isBlock ? activeTheme.ink : activeTheme.rule}
                strokeWidth={(isBlock ? 3 : 1.5) * s}
              />
              {isRuled && (
                <>
                  <line
                    x1={layout.plotRect.x}
                    y1={layout.axisY + 4 * s}
                    x2={layout.plotRect.x + layout.plotRect.width}
                    y2={layout.axisY + 4 * s}
                    stroke={activeTheme.rule}
                    strokeWidth={1}
                  />
                  {layout.valueColumnX !== null && (
                    <line
                      x1={layout.valueColumnX - 6 * s}
                      y1={layout.plotRect.y}
                      x2={layout.valueColumnX - 6 * s}
                      y2={layout.axisY}
                      stroke={activeTheme.rule}
                      strokeWidth={1.5}
                    />
                  )}
                </>
              )}
            </g>

            {layout.rows.map((row) => {
              const p = staggerProgress(frame, row.index, {
                startFrame: rowStart,
                staggerFrames: stagger,
                durationFrames: growFrames,
              });
              const detailP = revealProgress(p, 0.45, 0.55);
              const curLow = row.xMedian + (row.xLow - row.xMedian) * p;
              const curHigh = row.xMedian + (row.xHigh - row.xMedian) * p;
              const curQ1 = row.xMedian + (row.xQ1 - row.xMedian) * p;
              const curQ3 = row.xMedian + (row.xQ3 - row.xMedian) * p;
              const capH = row.boxRect.height * 0.62;
              const boxFill = row.color
                ? row.color
                : isBlock
                  ? row.highlighted
                    ? activeTheme.ink
                    : `url(#${uid}-hatch)`
                  : row.highlighted
                    ? activeTheme.accent
                    : neutralBarFill(activeTheme);
              const medianStroke = isBlock
                ? row.highlighted
                  ? activeTheme.paper
                  : activeTheme.ink
                : row.highlighted
                  ? contrastInk(activeTheme.accent, activeTheme)
                  : activeTheme.ink;
              const useBadge = row.highlighted && (isBlock || activeTheme.frame === 'top-rule');
              const badgeBg = isBlock ? activeTheme.ink : activeTheme.accent;

              return (
                <g key={`${row.index}-${row.label}`}>
                  {isRuled && row.index % 2 === 0 && (
                    <rect
                      x={row.rowRect.x}
                      y={row.rowRect.y}
                      width={row.rowRect.width}
                      height={row.rowRect.height}
                      fill={activeTheme.ink}
                      opacity={0.04}
                    />
                  )}
                  {row.index > 0 && (
                    <line
                      x1={0}
                      y1={row.rowRect.y}
                      x2={layout.width}
                      y2={row.rowRect.y}
                      stroke={isBlock ? activeTheme.ink : activeTheme.rule}
                      strokeWidth={isBlock ? 2 * s : 1}
                      opacity={isBlock ? 0.5 : 0.7}
                    />
                  )}

                  {/* Row label */}
                  <text
                    x={row.labelBox.x}
                    y={row.labelBox.y + row.labelBox.height / 2}
                    dominantBaseline="middle"
                    fill={activeTheme.ink}
                    fontFamily={activeTheme.fonts.text}
                    fontSize={row.labelFontSize}
                    fontWeight={row.highlighted || isBlock ? 700 : 600}
                    opacity={p}
                  >
                    {row.labelText}
                  </text>

                  {/* Whisker line & caps */}
                  <g opacity={p}>
                    <line
                      x1={curLow}
                      y1={row.centerY}
                      x2={curHigh}
                      y2={row.centerY}
                      stroke={activeTheme.ink}
                      strokeWidth={(isBlock ? 3 : 2) * s}
                    />
                    <line
                      x1={curLow}
                      y1={row.centerY - capH / 2}
                      x2={curLow}
                      y2={row.centerY + capH / 2}
                      stroke={activeTheme.ink}
                      strokeWidth={(isBlock ? 3 : 2) * s}
                    />
                    <line
                      x1={curHigh}
                      y1={row.centerY - capH / 2}
                      x2={curHigh}
                      y2={row.centerY + capH / 2}
                      stroke={activeTheme.ink}
                      strokeWidth={(isBlock ? 3 : 2) * s}
                    />
                  </g>

                  {/* IQR box */}
                  <rect
                    x={curQ1}
                    y={row.boxRect.y}
                    width={Math.max(2 * s, curQ3 - curQ1)}
                    height={row.boxRect.height}
                    fill={boxFill}
                    stroke={
                      isBlock
                        ? activeTheme.ink
                        : isHairline
                          ? row.highlighted
                            ? activeTheme.accent
                            : activeTheme.rule
                          : activeTheme.ink
                    }
                    strokeWidth={(isBlock ? 3 : 1.5) * s}
                    opacity={p}
                  />

                  {/* Median marker */}
                  {isBlock && !row.highlighted && (
                    <line
                      x1={row.xMedian}
                      y1={row.boxRect.y}
                      x2={row.xMedian}
                      y2={row.boxRect.y + row.boxRect.height}
                      stroke={activeTheme.paper}
                      strokeWidth={7 * s}
                      opacity={detailP}
                    />
                  )}
                  <line
                    x1={row.xMedian}
                    y1={row.boxRect.y - (isRuled ? 5 * s : 0)}
                    x2={row.xMedian}
                    y2={row.boxRect.y + row.boxRect.height + (isRuled ? 5 * s : 0)}
                    stroke={medianStroke}
                    strokeWidth={(isBlock ? 4 : 3.5) * s}
                    opacity={detailP}
                  />

                  {/* Outliers */}
                  {row.outlierXs.map((ox, oi) =>
                    isBlock ? (
                      <rect
                        key={oi}
                        x={ox - 5.5 * s}
                        y={row.centerY - 5.5 * s}
                        width={11 * s}
                        height={11 * s}
                        transform={`rotate(45 ${ox} ${row.centerY})`}
                        fill={activeTheme.ink}
                        stroke={activeTheme.paper}
                        strokeWidth={1.5 * s}
                        opacity={detailP}
                      />
                    ) : (
                      <circle
                        key={oi}
                        cx={ox}
                        cy={row.centerY}
                        r={5.5 * s}
                        fill={activeTheme.paper}
                        stroke={row.highlighted ? activeTheme.accent : activeTheme.ink}
                        strokeWidth={2.2 * s}
                        opacity={detailP}
                      />
                    ),
                  )}

                  {/* Median readout */}
                  {row.medianBox && (
                    <g opacity={detailP}>
                      {useBadge && (
                        <rect
                          x={row.medianBox.x - 6 * s}
                          y={row.medianBox.y - 3 * s}
                          width={row.medianBox.width + 12 * s}
                          height={row.medianBox.height + 6 * s}
                          fill={badgeBg}
                        />
                      )}
                      <text
                        x={row.medianBox.x + row.medianBox.width}
                        y={row.medianBox.y + row.medianBox.height / 2}
                        textAnchor="end"
                        dominantBaseline="middle"
                        fill={
                          useBadge
                            ? contrastInk(badgeBg, activeTheme)
                            : isHairline && row.highlighted
                              ? activeTheme.accent
                              : activeTheme.ink
                        }
                        fontFamily={activeTheme.fonts.figures}
                        fontSize={layout.valueFontSize}
                        fontWeight={700}
                        style={{ fontVariantNumeric: 'tabular-nums' }}
                      >
                        {row.medianText}
                      </text>
                    </g>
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

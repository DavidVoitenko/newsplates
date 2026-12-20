import React, { useId } from 'react';
import { useCurrentFrame, useVideoConfig } from 'remotion';
import { revealProgress, timelineBudget } from '../core/motion';
import type { ChartBase } from '../core/types';
import { Axis } from '../frame/Axis';
import { Frame } from '../frame/Frame';
import { HatchDefs, sanitizeId, toneTextColor } from './marketTheme';
import { layoutVolatilityCone, type VolatilityHorizon } from './volatilityCone.layout';

export interface VolatilityConeProps extends ChartBase {
  horizons: readonly VolatilityHorizon[];
  currentLabel?: string;
  suffix?: string;
  decimals?: number;
}

export const VolatilityCone: React.FC<VolatilityConeProps> = ({
  horizons,
  currentLabel,
  suffix = '%',
  decimals = 1,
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
  const clipId = `np-vc-${sanitizeId(useId())}`;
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
        const s = frameLayout.scale;
        const layout = layoutVolatilityCone({
          horizons,
          width: frameLayout.plot.width,
          height: frameLayout.plot.height,
          scale: s,
          currentLabel,
          suffix,
          decimals,
        });
        const isWire = activeTheme.frame === 'block';
        const isRuled = activeTheme.frame === 'ruled';
        const isNight = activeTheme.frame === 'hairline';
        const axisP = revealProgress(
          frame,
          budget.enterFrame + Math.round(fps * 0.08),
          Math.round(fps * 0.28),
        );
        const coneP = revealProgress(
          frame,
          budget.enterFrame + Math.round(fps * 0.2),
          Math.round(fps * 0.85),
        );
        const curP = revealProgress(
          frame,
          budget.enterFrame + Math.round(fps * 0.45),
          Math.round(fps * 0.75),
        );
        const labelP = revealProgress(
          frame,
          budget.enterFrame + Math.round(fps * 1.05),
          Math.round(fps * 0.28),
        );

        const outerFill = isWire
          ? `url(#${clipId}-hatch)`
          : (activeTheme.series[2] ?? activeTheme.muted);
        const innerFill = isWire
          ? `url(#${clipId}-dense)`
          : (activeTheme.series[1] ?? activeTheme.ink);
        const outerOp = isWire ? 1 : isNight ? 0.16 : 0.14;
        const innerOp = isWire ? 1 : isNight ? 0.24 : 0.18;
        const curStroke = isWire ? activeTheme.ink : activeTheme.accent;
        const medStroke = isWire
          ? activeTheme.ink
          : isNight
            ? activeTheme.positive
            : activeTheme.ink;

        return (
          <svg
            width={layout.width}
            height={layout.height}
            viewBox={`0 0 ${layout.width} ${layout.height}`}
            style={{ display: 'block', overflow: 'visible' }}
          >
            <defs>
              <HatchDefs id={clipId} ink={activeTheme.ink} paper={activeTheme.paper} scale={s} />
              <clipPath id={`${clipId}-cone`}>
                <rect
                  x={layout.chartRect.x - 4 * s}
                  y={layout.chartRect.y - 8 * s}
                  width={layout.chartRect.width * coneP + 8 * s}
                  height={layout.chartRect.height + 16 * s}
                />
              </clipPath>
              <clipPath id={`${clipId}-cur`}>
                <rect
                  x={layout.chartRect.x - 10 * s}
                  y={layout.chartRect.y - 12 * s}
                  width={layout.chartRect.width * curP + 20 * s}
                  height={layout.chartRect.height + 24 * s}
                />
              </clipPath>
            </defs>

            <Axis
              orientation="left"
              ticks={layout.yTicks}
              originX={layout.chartRect.x}
              originY={layout.chartRect.y}
              length={layout.chartRect.height}
              crossLength={layout.chartRect.width}
              fontSize={layout.tickFontSize}
              theme={activeTheme}
              progress={axisP}
            />

            {/* X-axis & vertical horizon slices */}
            <g opacity={axisP}>
              <line
                x1={layout.chartRect.x}
                y1={layout.chartRect.y + layout.chartRect.height}
                x2={layout.chartRect.x + layout.chartRect.width}
                y2={layout.chartRect.y + layout.chartRect.height}
                stroke={isWire ? activeTheme.ink : activeTheme.rule}
                strokeWidth={(isWire ? 2.5 : 1.5) * s}
              />
              {(isRuled || isNight) &&
                layout.sliceXs.map((x, idx) => (
                  <line
                    key={idx}
                    x1={x}
                    y1={layout.chartRect.y}
                    x2={x}
                    y2={layout.chartRect.y + layout.chartRect.height}
                    stroke={activeTheme.rule}
                    strokeWidth={1}
                    strokeDasharray={isNight ? `${4 * s} ${6 * s}` : undefined}
                    opacity={0.7}
                  />
                ))}
              {layout.xTicks.map((tick) => (
                <g key={tick.index}>
                  <line
                    x1={tick.x}
                    y1={layout.chartRect.y + layout.chartRect.height}
                    x2={tick.x}
                    y2={layout.chartRect.y + layout.chartRect.height + 6 * s}
                    stroke={activeTheme.ink}
                    strokeWidth={1.5 * s}
                  />
                  <text
                    x={tick.box.x + tick.box.width / 2}
                    y={tick.box.y + tick.box.height * 0.8}
                    textAnchor="middle"
                    fill={isWire ? activeTheme.ink : activeTheme.muted}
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

            {/* Cone envelopes & median */}
            <g clipPath={`url(#${clipId}-cone)`}>
              {layout.outerBandPath && (
                <path d={layout.outerBandPath} fill={outerFill} opacity={outerOp} />
              )}
              {layout.innerBandPath && (
                <path d={layout.innerBandPath} fill={innerFill} opacity={innerOp} />
              )}
              {layout.upperPath && (
                <path
                  d={layout.upperPath}
                  fill="none"
                  stroke={isWire ? activeTheme.ink : activeTheme.muted}
                  strokeWidth={(isWire ? 2.5 : 1.75) * s}
                  strokeDasharray={isWire ? `${8 * s} ${5 * s}` : undefined}
                />
              )}
              {layout.lowerPath && (
                <path
                  d={layout.lowerPath}
                  fill="none"
                  stroke={isWire ? activeTheme.ink : activeTheme.muted}
                  strokeWidth={(isWire ? 2.5 : 1.75) * s}
                  strokeDasharray={isWire ? `${8 * s} ${5 * s}` : undefined}
                />
              )}
              {layout.medianPath && (
                <path
                  d={layout.medianPath}
                  fill="none"
                  stroke={medStroke}
                  strokeWidth={(isWire ? 2.5 : 2) * s}
                  strokeDasharray={isWire ? `${3 * s} ${5 * s}` : `${6 * s} ${5 * s}`}
                />
              )}
            </g>

            {/* Current term structure curve */}
            <g clipPath={`url(#${clipId}-cur)`}>
              {layout.currentPath && (
                <path
                  d={layout.currentPath}
                  fill="none"
                  stroke={curStroke}
                  strokeWidth={(isWire ? 5.5 : 4.5) * s}
                  strokeLinecap="butt"
                  strokeLinejoin="miter"
                />
              )}
              {layout.currentPoints.map((pt, i) =>
                isWire ? (
                  <rect
                    key={i}
                    x={pt.x - 5.5 * s}
                    y={pt.y - 5.5 * s}
                    width={11 * s}
                    height={11 * s}
                    fill={activeTheme.ink}
                  />
                ) : (
                  <circle
                    key={i}
                    cx={pt.x}
                    cy={pt.y}
                    r={5.5 * s}
                    fill={curStroke}
                    stroke={activeTheme.paper}
                    strokeWidth={2 * s}
                  />
                ),
              )}
            </g>

            {/* Direct end labels */}
            {layout.endLabels.map((end) => {
              const isCur = end.id === 'current';
              const textFill = isCur
                ? isWire
                  ? activeTheme.paper
                  : toneTextColor(activeTheme, 'accent')
                : end.id === 'median'
                  ? activeTheme.ink
                  : isWire
                    ? activeTheme.ink
                    : activeTheme.muted;
              return (
                <g key={end.id} opacity={labelP}>
                  {end.leaderPath && (
                    <path
                      d={end.leaderPath}
                      fill="none"
                      stroke={isCur ? curStroke : activeTheme.rule}
                      strokeWidth={(isCur ? 2 : 1.25) * s}
                    />
                  )}
                  {isCur && isWire && (
                    <rect
                      x={end.box.x - 6 * s}
                      y={end.box.y}
                      width={end.box.width + 12 * s}
                      height={end.box.height}
                      fill={activeTheme.ink}
                    />
                  )}
                  <text
                    x={end.box.x}
                    y={end.box.y + end.box.height / 2}
                    dominantBaseline="middle"
                    fill={textFill}
                    fontFamily={activeTheme.fonts.figures}
                    fontSize={end.fontSize}
                    fontWeight={isCur || isWire ? 700 : 600}
                    style={{ fontVariantNumeric: 'tabular-nums' }}
                  >
                    {end.text}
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

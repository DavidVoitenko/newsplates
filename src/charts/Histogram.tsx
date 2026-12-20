import React, { useId } from 'react';
import { useCurrentFrame, useVideoConfig } from 'remotion';
import { revealProgress, staggerProgress, timelineBudget } from '../core/motion';
import { contrastInk, neutralBarFill } from '../core/theme';
import type { ChartBase } from '../core/types';
import { Axis } from '../frame/Axis';
import { Frame } from '../frame/Frame';
import { layoutHistogram, type HistogramBin } from './histogram.layout';

export interface HistogramProps extends ChartBase {
  bins?: readonly HistogramBin[];
  values?: readonly number[];
  binCount?: number;
  xScale?: 'linear' | 'log';
  highlight?: number | string;
  density?: boolean;
  showValues?: boolean;
  referenceValue?: number;
  referenceLabel?: string;
  xPrefix?: string;
  xSuffix?: string;
  xDecimals?: number;
  yPrefix?: string;
  ySuffix?: string;
  yDecimals?: number;
  compact?: boolean;
}

export const Histogram: React.FC<HistogramProps> = ({
  bins,
  values,
  binCount,
  xScale = 'linear',
  highlight,
  density = false,
  showValues = true,
  referenceValue,
  referenceLabel,
  xPrefix,
  xSuffix,
  xDecimals,
  yPrefix,
  ySuffix,
  yDecimals,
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
  const uid = `np-hist-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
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
        const layout = layoutHistogram({
          bins,
          values,
          binCount,
          width: frameLayout.plot.width,
          height: frameLayout.plot.height,
          scale: frameLayout.scale,
          xScale,
          highlight,
          density,
          showValues,
          referenceValue,
          referenceLabel,
          xPrefix,
          xSuffix,
          xDecimals,
          yPrefix,
          ySuffix,
          yDecimals,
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
        const barStart = budget.enterFrame + Math.round(fps * 0.2);
        const stagger = Math.max(
          1,
          Math.min(4, Math.round((fps * 0.55) / Math.max(1, layout.bins.length))),
        );
        const growFrames = Math.max(10, Math.round(fps * 0.5));
        const curveStart =
          barStart + Math.max(0, layout.bins.length - 1) * stagger + Math.round(growFrames * 0.35);
        const curveP = revealProgress(frame, curveStart, Math.round(fps * 0.65));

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
                width={10 * s}
                height={10 * s}
                patternUnits="userSpaceOnUse"
                patternTransform="rotate(45)"
              >
                <rect width={10 * s} height={10 * s} fill={activeTheme.paper} />
                <line
                  x1={0}
                  y1={0}
                  x2={0}
                  y2={10 * s}
                  stroke={activeTheme.ink}
                  strokeWidth={3.2 * s}
                />
              </pattern>
              <clipPath id={`${uid}-curve`}>
                <rect
                  x={layout.plotRect.x - 4 * s}
                  y={layout.plotRect.y - 12 * s}
                  width={layout.plotRect.width * curveP + 8 * s}
                  height={layout.plotRect.height + 24 * s}
                />
              </clipPath>
            </defs>

            <Axis
              orientation="left"
              ticks={layout.yTicks}
              originX={layout.plotRect.x}
              originY={layout.plotRect.y}
              length={layout.plotRect.height}
              crossLength={layout.plotRect.width}
              zeroPosition={layout.baselineY}
              fontSize={layout.tickFontSize}
              theme={activeTheme}
              progress={axisP}
            />

            {layout.bins.map((bin) => {
              const p = staggerProgress(frame, bin.index, {
                startFrame: barStart,
                staggerFrames: stagger,
                durationFrames: growFrames,
              });
              const curH = bin.barRect.height * p;
              const curY = layout.baselineY - curH;
              const fill = isBlock
                ? bin.highlighted
                  ? activeTheme.ink
                  : `url(#${uid}-hatch)`
                : bin.highlighted
                  ? activeTheme.accent
                  : neutralBarFill(activeTheme);
              const stroke =
                isBlock || isRuled
                  ? activeTheme.ink
                  : isHairline
                    ? bin.highlighted
                      ? activeTheme.accent
                      : activeTheme.rule
                    : activeTheme.paper;

              return (
                <g key={bin.index}>
                  {curH > 0.5 && (
                    <rect
                      x={bin.barRect.x}
                      y={curY}
                      width={bin.barRect.width}
                      height={curH}
                      fill={fill}
                      stroke={stroke}
                      strokeWidth={(isBlock ? 2.5 : 1.5) * s}
                    />
                  )}
                  {isHairline && bin.highlighted && curH > 2 && (
                    <line
                      x1={bin.barRect.x}
                      y1={curY}
                      x2={bin.barRect.x + bin.barRect.width}
                      y2={curY}
                      stroke={activeTheme.ink}
                      strokeWidth={2.5 * s}
                    />
                  )}
                </g>
              );
            })}

            {density && layout.curvePath && (
              <g clipPath={`url(#${uid}-curve)`}>
                {!isBlock && (
                  <path
                    d={layout.areaPath}
                    fill={activeTheme.accent}
                    opacity={isHairline ? 0.14 : 0.1}
                  />
                )}
                <path
                  d={layout.curvePath}
                  fill="none"
                  stroke={
                    isBlock || activeTheme.frame === 'top-rule'
                      ? activeTheme.ink
                      : activeTheme.accent
                  }
                  strokeWidth={(isBlock ? 4 : 3.2) * s}
                  strokeDasharray={
                    isBlock ? `${10 * s} ${6 * s}` : isRuled ? `${7 * s} ${5 * s}` : undefined
                  }
                />
                {isRuled &&
                  layout.bins.map((bin) => (
                    <circle
                      key={`pt-${bin.index}`}
                      cx={bin.centerX}
                      cy={bin.topY}
                      r={4.5 * s}
                      fill={activeTheme.paper}
                      stroke={activeTheme.ink}
                      strokeWidth={2 * s}
                    />
                  ))}
              </g>
            )}

            {layout.reference && (
              <g opacity={revealProgress(frame, curveStart - 6, Math.round(fps * 0.3))}>
                <line
                  x1={layout.reference.x}
                  y1={layout.reference.box.y + layout.reference.box.height}
                  x2={layout.reference.x}
                  y2={layout.baselineY}
                  stroke={isBlock ? activeTheme.ink : activeTheme.accent}
                  strokeWidth={(isBlock ? 3 : 2) * s}
                  strokeDasharray={isBlock ? undefined : `${7 * s} ${5 * s}`}
                />
                <rect
                  x={layout.reference.box.x}
                  y={layout.reference.box.y}
                  width={layout.reference.box.width}
                  height={layout.reference.box.height}
                  fill={
                    isBlock ? activeTheme.ink : isHairline ? activeTheme.paper : activeTheme.accent
                  }
                  stroke={isHairline ? activeTheme.accent : undefined}
                  strokeWidth={isHairline ? 1.5 * s : 0}
                />
                <text
                  x={layout.reference.box.x + layout.reference.box.width / 2}
                  y={layout.reference.box.y + layout.reference.box.height / 2}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  fill={
                    isHairline
                      ? activeTheme.accent
                      : contrastInk(isBlock ? activeTheme.ink : activeTheme.accent, activeTheme)
                  }
                  fontFamily={activeTheme.fonts.text}
                  fontSize={layout.tickFontSize}
                  fontWeight={700}
                >
                  {layout.reference.label}
                </text>
              </g>
            )}

            {layout.bins.map((bin) => {
              if (!bin.valueBox) return null;
              const p = staggerProgress(frame, bin.index, {
                startFrame: barStart,
                staggerFrames: stagger,
                durationFrames: growFrames,
              });
              const labelP = revealProgress(p, 0.45, 0.55);
              const useBadge = bin.highlighted && !isHairline;
              const plateFill = useBadge
                ? isBlock
                  ? activeTheme.ink
                  : activeTheme.accent
                : activeTheme.paper;
              const textFill = useBadge
                ? contrastInk(plateFill, activeTheme)
                : isHairline && bin.highlighted
                  ? activeTheme.accent
                  : activeTheme.ink;
              return (
                <g key={`val-${bin.index}`} opacity={labelP}>
                  <rect
                    x={bin.valueBox.x - 5 * s}
                    y={bin.valueBox.y - 2 * s}
                    width={bin.valueBox.width + 10 * s}
                    height={bin.valueBox.height + 4 * s}
                    fill={plateFill}
                    stroke={isHairline && bin.highlighted ? activeTheme.accent : undefined}
                    strokeWidth={isHairline && bin.highlighted ? 1.2 * s : 0}
                  />
                  <text
                    x={bin.valueBox.x + bin.valueBox.width / 2}
                    y={bin.valueBox.y + bin.valueBox.height / 2}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    fill={textFill}
                    fontFamily={activeTheme.fonts.figures}
                    fontSize={layout.valueFontSize}
                    fontWeight={bin.highlighted || isBlock ? 700 : 600}
                    style={{ fontVariantNumeric: 'tabular-nums' }}
                  >
                    {bin.valueText}
                  </text>
                </g>
              );
            })}

            <g opacity={axisP}>
              <line
                x1={layout.plotRect.x}
                y1={layout.baselineY}
                x2={layout.plotRect.x + layout.plotRect.width}
                y2={layout.baselineY}
                stroke={activeTheme.ink}
                strokeWidth={(isBlock ? 3 : 2) * s}
              />
              {isRuled && (
                <line
                  x1={layout.plotRect.x}
                  y1={layout.baselineY + 4 * s}
                  x2={layout.plotRect.x + layout.plotRect.width}
                  y2={layout.baselineY + 4 * s}
                  stroke={activeTheme.rule}
                  strokeWidth={1}
                />
              )}
              {layout.xTicks.map((tick, idx) => (
                <g key={idx}>
                  <line
                    x1={tick.x}
                    y1={layout.baselineY}
                    x2={tick.x}
                    y2={layout.baselineY + 7 * s}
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
            </g>
          </svg>
        );
      }}
    </Frame>
  );
};

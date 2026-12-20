import React, { useId } from 'react';
import { useCurrentFrame, useVideoConfig } from 'remotion';
import { revealProgress, timelineBudget } from '../core/motion';
import { contrastInk } from '../core/theme';
import type { ChartBase, Theme } from '../core/types';
import { Frame } from '../frame/Frame';
import { layoutBeeswarm, type BeeswarmDatum, type BeeswarmPointLayout } from './beeswarm.layout';

export interface BeeswarmProps extends ChartBase {
  data: readonly BeeswarmDatum[];
  groups?: readonly string[];
  highlight?: string | readonly string[];
  includeZero?: boolean;
  showMedian?: boolean;
  dotRadius?: number;
  prefix?: string;
  suffix?: string;
  decimals?: number;
  compact?: boolean;
}

const pickDotColor = (pt: BeeswarmPointLayout, hasHl: boolean, theme: Theme): string => {
  if (pt.color) return pt.color;
  if (pt.highlighted) return theme.accent;
  const palette = hasHl ? theme.series.filter((c) => c !== theme.accent) : theme.series;
  return palette[pt.groupIndex % Math.max(1, palette.length)] ?? theme.ink;
};

export const Beeswarm: React.FC<BeeswarmProps> = ({
  data,
  groups,
  highlight,
  includeZero = false,
  showMedian = true,
  dotRadius,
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
  const uid = `np-bee-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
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
        const layout = layoutBeeswarm({
          data,
          groups,
          width: frameLayout.plot.width,
          height: frameLayout.plot.height,
          scale: frameLayout.scale,
          highlight,
          includeZero,
          showMedian,
          dotRadius,
          prefix,
          suffix,
          decimals,
          compact,
        });
        const s = frameLayout.scale;
        const isBlock = activeTheme.frame === 'block';
        const isRuled = activeTheme.frame === 'ruled';
        const isHairline = activeTheme.frame === 'hairline';
        const hasHl = layout.points.some((p) => p.highlighted);
        const axisP = revealProgress(
          frame,
          budget.enterFrame + Math.round(fps * 0.08),
          Math.round(fps * 0.3),
        );
        const sweepStart = budget.enterFrame + Math.round(fps * 0.2);
        const sweepSpan = Math.max(12, Math.round(fps * 0.85));
        const dotDur = Math.max(8, Math.round(fps * 0.25));
        const calloutP = revealProgress(
          frame,
          sweepStart + sweepSpan - Math.round(fps * 0.1),
          Math.round(fps * 0.3),
        );
        const orderedPts = [...layout.points].sort(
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
              <pattern
                id={`${uid}-hatch`}
                width={7 * s}
                height={7 * s}
                patternUnits="userSpaceOnUse"
                patternTransform="rotate(45)"
              >
                <rect width={7 * s} height={7 * s} fill={activeTheme.paper} />
                <line
                  x1={0}
                  y1={0}
                  x2={0}
                  y2={7 * s}
                  stroke={activeTheme.ink}
                  strokeWidth={2.4 * s}
                />
              </pattern>
            </defs>

            {/* Gridlines & numeric X-axis */}
            <g opacity={axisP}>
              {layout.xTicks.map((tick, idx) => (
                <g key={idx}>
                  <line
                    x1={tick.x}
                    y1={layout.plotRect.y}
                    x2={tick.x}
                    y2={layout.axisY}
                    stroke={activeTheme.rule}
                    strokeWidth={1}
                    strokeDasharray={isHairline ? `${4 * s} ${6 * s}` : undefined}
                    opacity={isBlock ? 0.26 : 0.7}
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
            </g>

            {/* Lane baselines, group labels, and median markers */}
            {layout.lanes.map((lane) => (
              <g key={lane.index} opacity={axisP}>
                {isRuled && lane.index % 2 === 0 && (
                  <rect
                    x={0}
                    y={lane.bandTop}
                    width={layout.width}
                    height={lane.bandBottom - lane.bandTop}
                    fill={activeTheme.ink}
                    opacity={0.04}
                  />
                )}
                <line
                  x1={layout.plotRect.x}
                  y1={lane.centerY}
                  x2={layout.plotRect.x + layout.plotRect.width}
                  y2={lane.centerY}
                  stroke={isBlock ? activeTheme.ink : activeTheme.rule}
                  strokeWidth={(isBlock ? 2 : 1.2) * s}
                  opacity={isBlock ? 0.55 : 0.8}
                />
                {showMedian && lane.count > 0 && (
                  <line
                    x1={lane.medianX}
                    y1={lane.bandTop + (layout.portrait && lane.labelBox ? 38 * s : 10 * s)}
                    x2={lane.medianX}
                    y2={lane.bandBottom - 10 * s}
                    stroke={activeTheme.ink}
                    strokeWidth={(isBlock ? 3 : 2) * s}
                    strokeDasharray={isBlock ? `${6 * s} ${4 * s}` : undefined}
                    opacity={calloutP}
                  />
                )}
                {lane.labelBox && (
                  <text
                    x={lane.labelBox.x}
                    y={lane.labelBox.y + lane.labelBox.height / 2}
                    dominantBaseline="middle"
                    fill={activeTheme.ink}
                    fontFamily={activeTheme.fonts.text}
                    fontSize={lane.labelFontSize}
                    fontWeight={700}
                  >
                    {lane.labelText}
                  </text>
                )}
                {lane.medianBox && (
                  <text
                    x={lane.medianBox.x + lane.medianBox.width}
                    y={lane.medianBox.y + lane.medianBox.height / 2}
                    textAnchor="end"
                    dominantBaseline="middle"
                    fill={isBlock ? activeTheme.ink : activeTheme.muted}
                    fontFamily={activeTheme.fonts.figures}
                    fontSize={layout.tickFontSize}
                    fontWeight={700}
                    opacity={calloutP}
                    style={{ fontVariantNumeric: 'tabular-nums' }}
                  >
                    {lane.medianText}
                  </text>
                )}
              </g>
            ))}

            {/* Swarm marks: wire uses monochrome shape & pattern encoding, never yellow shades */}
            {orderedPts.map((pt) => {
              const ratio =
                layout.plotRect.width > 0
                  ? Math.max(0, Math.min(1, (pt.x - layout.plotRect.x) / layout.plotRect.width))
                  : 0;
              const p = revealProgress(frame, sweepStart + Math.round(ratio * sweepSpan), dotDur);
              const curR = pt.r * (0.25 + 0.75 * p);
              if (isBlock) {
                if (pt.highlighted) {
                  const side = curR * 1.85;
                  return (
                    <g key={pt.id} opacity={p}>
                      <rect
                        x={pt.x - side / 2}
                        y={pt.y - side / 2}
                        width={side}
                        height={side}
                        transform={`rotate(45 ${pt.x} ${pt.y})`}
                        fill={activeTheme.ink}
                        stroke={activeTheme.paper}
                        strokeWidth={1.8 * s}
                      />
                      <circle
                        cx={pt.x}
                        cy={pt.y}
                        r={Math.max(2, curR * 0.3)}
                        fill={activeTheme.paper}
                      />
                    </g>
                  );
                }
                const kind = pt.groupIndex % 3;
                if (kind === 1) {
                  return (
                    <g key={pt.id} opacity={p}>
                      <circle
                        cx={pt.x}
                        cy={pt.y}
                        r={curR}
                        fill={activeTheme.paper}
                        stroke={activeTheme.ink}
                        strokeWidth={2.6 * s}
                      />
                      <circle
                        cx={pt.x}
                        cy={pt.y}
                        r={Math.max(1.8, curR * 0.32)}
                        fill={activeTheme.ink}
                      />
                    </g>
                  );
                }
                if (kind === 2) {
                  return (
                    <circle
                      key={pt.id}
                      cx={pt.x}
                      cy={pt.y}
                      r={curR}
                      fill={`url(#${uid}-hatch)`}
                      stroke={activeTheme.ink}
                      strokeWidth={2.2 * s}
                      opacity={p}
                    />
                  );
                }
                return (
                  <circle
                    key={pt.id}
                    cx={pt.x}
                    cy={pt.y}
                    r={curR}
                    fill={activeTheme.ink}
                    stroke={activeTheme.paper}
                    strokeWidth={1.4 * s}
                    opacity={p}
                  />
                );
              }

              const color = pickDotColor(pt, hasHl, activeTheme);
              const fill = isRuled && !pt.highlighted ? activeTheme.paper : color;
              const stroke = isRuled && !pt.highlighted ? color : activeTheme.paper;
              const strokeW = isRuled && !pt.highlighted ? 2.2 * s : 1.5 * s;
              const opacity = p * (hasHl && !pt.highlighted ? 0.72 : 1);
              return (
                <circle
                  key={pt.id}
                  cx={pt.x}
                  cy={pt.y}
                  r={curR}
                  fill={fill}
                  stroke={stroke}
                  strokeWidth={strokeW}
                  opacity={opacity}
                />
              );
            })}

            {/* Direct non-overlapping callouts for highlighted points */}
            {layout.callouts.map((call) => {
              const useTag = isBlock || activeTheme.frame === 'top-rule';
              const tagBg = isBlock ? activeTheme.ink : activeTheme.accent;
              return (
                <g key={call.pointId} opacity={calloutP}>
                  <path
                    d={call.leaderPath}
                    fill="none"
                    stroke={isBlock ? activeTheme.ink : activeTheme.accent}
                    strokeWidth={(isBlock ? 2.2 : 1.7) * s}
                  />
                  {useTag ? (
                    <rect
                      x={call.box.x}
                      y={call.box.y}
                      width={call.box.width}
                      height={call.box.height}
                      fill={tagBg}
                    />
                  ) : (
                    <line
                      x1={call.box.x}
                      y1={call.box.y + call.box.height}
                      x2={call.box.x + call.box.width}
                      y2={call.box.y + call.box.height}
                      stroke={activeTheme.accent}
                      strokeWidth={2 * s}
                    />
                  )}
                  <text
                    x={call.box.x + call.box.width / 2}
                    y={call.box.y + call.box.height / 2}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    fill={
                      useTag
                        ? contrastInk(tagBg, activeTheme)
                        : isHairline
                          ? activeTheme.accent
                          : activeTheme.ink
                    }
                    fontFamily={activeTheme.fonts.text}
                    fontSize={layout.tickFontSize}
                    fontWeight={700}
                  >
                    {call.label}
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

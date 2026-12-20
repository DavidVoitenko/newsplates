import React, { useId } from 'react';
import { useCurrentFrame, useVideoConfig } from 'remotion';
import { revealProgress, staggerProgress, timelineBudget } from '../core/motion';
import { neutralBarFill } from '../core/theme';
import type { ChartBase, Theme } from '../core/types';
import { Axis } from '../frame/Axis';
import { Frame } from '../frame/Frame';
import {
  layoutWaterfall,
  type WaterfallBar,
  type WaterfallStep,
  type WaterfallStepKind,
} from './Waterfall.layout';

export interface WaterfallProps extends ChartBase {
  steps: readonly WaterfallStep[];
  prefix?: string;
  suffix?: string;
  decimals?: number;
  compact?: boolean;
  formatValue?: (value: number, kind: WaterfallStepKind) => string;
}

const barStyleFor = (
  bar: WaterfallBar,
  isLastTotal: boolean,
  theme: Theme,
  hatchId: string,
): { fill: string; stroke?: string; textColor: string } => {
  if (theme.frame === 'block') {
    if (bar.kind === 'total') return { fill: theme.ink, stroke: theme.ink, textColor: theme.ink };
    if (bar.value < 0) return { fill: `url(#${hatchId})`, stroke: theme.ink, textColor: theme.ink };
    return { fill: theme.paper, stroke: theme.ink, textColor: theme.ink };
  }
  if (bar.kind === 'total') {
    const fill = isLastTotal || bar.highlighted ? theme.accent : neutralBarFill(theme);
    return {
      fill,
      stroke: theme.frame === 'hairline' ? (isLastTotal ? theme.accent : theme.rule) : undefined,
      textColor: theme.ink,
    };
  }
  if (bar.value < 0) {
    // Broadsheet #D7261E text on #E8E9E6 paper is 4.1:1; deepen negative ink for >= 4.5:1 legibility.
    const negInk = theme.frame === 'top-rule' ? '#A61B15' : theme.negative;
    return { fill: theme.negative, textColor: negInk };
  }
  return { fill: theme.positive, textColor: theme.positive };
};

export const Waterfall: React.FC<WaterfallProps> = ({
  steps,
  prefix,
  suffix,
  decimals,
  compact,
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
  const rawId = useId();
  const hatchId = `np-wf-hatch-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`;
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
        const layout = layoutWaterfall({
          steps,
          width: frameLayout.plot.width,
          height: frameLayout.plot.height,
          scale: frameLayout.scale,
          prefix,
          suffix,
          decimals,
          compact,
          formatValue,
        });
        const s = frameLayout.scale;
        const isBlock = activeTheme.frame === 'block';
        const isRuled = activeTheme.frame === 'ruled';
        const isHairline = activeTheme.frame === 'hairline';
        const axisProgress = revealProgress(
          frame,
          budget.enterFrame + Math.round(fps * 0.08),
          Math.round(fps * 0.28),
        );
        const barStart = budget.enterFrame + Math.round(fps * 0.22);
        const stagger = Math.max(
          2,
          Math.min(6, Math.round((fps * 0.65) / Math.max(1, layout.bars.length))),
        );
        const growFrames = Math.max(12, Math.round(fps * 0.55));
        const lastIndex = layout.bars.length - 1;

        return (
          <svg
            width={layout.width}
            height={layout.height}
            viewBox={`0 0 ${layout.width} ${layout.height}`}
            style={{ display: 'block', overflow: 'visible' }}
          >
            {isBlock && (
              <defs>
                <pattern
                  id={hatchId}
                  width={12 * s}
                  height={12 * s}
                  patternUnits="userSpaceOnUse"
                  patternTransform="rotate(45)"
                >
                  <rect width={12 * s} height={12 * s} fill={activeTheme.paper} />
                  <line
                    x1={0}
                    y1={0}
                    x2={0}
                    y2={12 * s}
                    stroke={activeTheme.ink}
                    strokeWidth={4 * s}
                  />
                </pattern>
              </defs>
            )}

            <Axis
              orientation="left"
              ticks={layout.ticks}
              originX={layout.chartRect.x}
              originY={layout.chartRect.y}
              length={layout.chartRect.height}
              crossLength={layout.chartRect.width}
              zeroPosition={layout.zeroY}
              fontSize={layout.tickFontSize}
              theme={activeTheme}
              progress={axisProgress}
            />

            {isRuled && (
              <line
                x1={layout.chartRect.x}
                y1={layout.zeroY + 4 * s}
                x2={layout.chartRect.x + layout.chartRect.width}
                y2={layout.zeroY + 4 * s}
                stroke={activeTheme.ink}
                strokeWidth={1}
                opacity={axisProgress}
              />
            )}

            {/* Step-to-step bridge connectors */}
            {layout.connectors.map((conn) => {
              const cp = revealProgress(
                frame,
                barStart + conn.fromIndex * stagger + Math.round(growFrames * 0.65),
                Math.round(fps * 0.2),
              );
              return (
                <line
                  key={`c-${conn.fromIndex}`}
                  x1={conn.x1}
                  y1={conn.y}
                  x2={conn.x1 + (conn.x2 - conn.x1) * cp}
                  y2={conn.y}
                  stroke={isBlock ? activeTheme.ink : activeTheme.muted}
                  strokeWidth={(isBlock ? 2.5 : 1.5) * s}
                  strokeDasharray={isBlock ? undefined : '5 4'}
                  opacity={cp * (isBlock ? 1 : 0.8)}
                />
              );
            })}

            {layout.bars.map((bar) => {
              const p = staggerProgress(frame, bar.index, {
                startFrame: barStart,
                staggerFrames: stagger,
                durationFrames: growFrames,
              });
              const valOp = revealProgress(p, 0.3, 0.65);
              const catOp = revealProgress(
                frame,
                barStart + bar.index * stagger,
                Math.round(fps * 0.22),
              );
              const curTopY = bar.baseY + (bar.topY - bar.baseY) * p;
              const curY = Math.min(bar.baseY, curTopY);
              const curH = Math.abs(curTopY - bar.baseY);
              const isLastTotal = bar.kind === 'total' && bar.index === lastIndex;
              const vis = barStyleFor(bar, isLastTotal, activeTheme, hatchId);
              const centerX = bar.barRect.x + bar.barRect.width / 2;

              return (
                <g key={`${bar.index}-${bar.label}`}>
                  {bar.barRect.height > 0.5 ? (
                    <rect
                      x={bar.barRect.x}
                      y={curY}
                      width={bar.barRect.width}
                      height={curH}
                      fill={vis.fill}
                      stroke={vis.stroke}
                      strokeWidth={isBlock ? 3 * s : isHairline ? 1.2 * s : 0}
                    />
                  ) : (
                    <line
                      x1={bar.barRect.x}
                      y1={bar.baseY}
                      x2={bar.barRect.x + bar.barRect.width}
                      y2={bar.baseY}
                      stroke={activeTheme.ink}
                      strokeWidth={3 * s}
                      opacity={p}
                    />
                  )}

                  {/* Accounting double-rule cap beneath final total in ledger theme */}
                  {isRuled && isLastTotal && (
                    <g opacity={valOp}>
                      <line
                        x1={bar.barRect.x}
                        y1={layout.chartRect.y + layout.chartRect.height + 5 * s}
                        x2={bar.barRect.x + bar.barRect.width}
                        y2={layout.chartRect.y + layout.chartRect.height + 5 * s}
                        stroke={activeTheme.ink}
                        strokeWidth={2 * s}
                      />
                      <line
                        x1={bar.barRect.x}
                        y1={layout.chartRect.y + layout.chartRect.height + 9 * s}
                        x2={bar.barRect.x + bar.barRect.width}
                        y2={layout.chartRect.y + layout.chartRect.height + 9 * s}
                        stroke={activeTheme.ink}
                        strokeWidth={1.2 * s}
                      />
                    </g>
                  )}

                  <text
                    x={bar.valueBox.x + bar.valueBox.width / 2}
                    y={bar.valueBox.y + bar.valueBox.height / 2}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    fill={vis.textColor}
                    fontFamily={activeTheme.fonts.figures}
                    fontSize={bar.valueFontSize}
                    fontWeight={700}
                    opacity={valOp}
                    style={{ fontVariantNumeric: 'tabular-nums' }}
                  >
                    {bar.valueText}
                  </text>

                  <g opacity={catOp}>
                    {bar.categoryLines.map((line, lineIdx) => (
                      <text
                        key={lineIdx}
                        x={centerX}
                        y={bar.categoryBox.y + (lineIdx + 0.5) * (bar.categoryFontSize * 1.18)}
                        textAnchor="middle"
                        dominantBaseline="middle"
                        fill={activeTheme.ink}
                        fontFamily={activeTheme.fonts.text}
                        fontSize={bar.categoryFontSize}
                        fontWeight={bar.kind === 'total' || isBlock ? 700 : 500}
                      >
                        {line}
                      </text>
                    ))}
                  </g>
                </g>
              );
            })}
          </svg>
        );
      }}
    </Frame>
  );
};

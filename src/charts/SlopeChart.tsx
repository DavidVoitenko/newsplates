import React, { useId } from 'react';
import { useCurrentFrame, useVideoConfig } from 'remotion';
import { revealProgress, staggerProgress, timelineBudget } from '../core/motion';
import type { ChartBase, Theme } from '../core/types';
import { Frame } from '../frame/Frame';
import { layoutSlopeChart, type SlopeDatum, type SlopeRowLayout } from './SlopeChart.layout';

export interface SlopeChartProps extends ChartBase {
  data: readonly SlopeDatum[];
  leftLabel: string;
  rightLabel: string;
  highlight?: string | number;
  prefix?: string;
  suffix?: string;
  decimals?: number;
  compact?: boolean;
  includeZero?: boolean;
  showDelta?: boolean;
  formatValue?: (value: number) => string;
}

const WIRE_DASHES: readonly (string | undefined)[] = [undefined, '14 6', '5 5', '14 5 3 5'];

const pickSlopeStroke = (
  row: SlopeRowLayout,
  hasHighlight: boolean,
  theme: Theme,
  scale: number,
): { color: string; width: number; dash?: string; opacity: number } => {
  if (theme.frame === 'block') {
    const dash = row.highlighted ? undefined : WIRE_DASHES[row.index % WIRE_DASHES.length];
    const width =
      (row.highlighted ? 5.5 : hasHighlight ? 2.8 : row.index % 2 === 0 ? 4.2 : 2.8) * scale;
    return { color: theme.ink, width, dash, opacity: 1 };
  }
  const color =
    row.color ??
    (row.highlighted
      ? theme.accent
      : hasHighlight
        ? theme.muted
        : (theme.series[row.index % theme.series.length] ?? theme.ink));
  const width = (row.highlighted ? 5.2 : hasHighlight ? 2.8 : 3.8) * scale;
  const opacity = hasHighlight && !row.highlighted ? 0.65 : 1;
  return { color, width, opacity };
};

const renderWireMarker = (
  cx: number,
  cy: number,
  r: number,
  variant: number,
  theme: Theme,
  strokeW: number,
): React.ReactNode => {
  if (variant === 0) {
    return <rect x={cx - r} y={cy - r} width={r * 2} height={r * 2} fill={theme.ink} />;
  }
  if (variant === 1) {
    return (
      <rect
        x={cx - r}
        y={cy - r}
        width={r * 2}
        height={r * 2}
        fill={theme.paper}
        stroke={theme.ink}
        strokeWidth={strokeW}
      />
    );
  }
  if (variant === 2) {
    const d = `M ${cx} ${cy - r * 1.2} L ${cx + r * 1.2} ${cy} L ${cx} ${cy + r * 1.2} L ${cx - r * 1.2} ${cy} Z`;
    return <path d={d} fill={theme.ink} />;
  }
  return (
    <circle cx={cx} cy={cy} r={r} fill={theme.paper} stroke={theme.ink} strokeWidth={strokeW} />
  );
};

export const SlopeChart: React.FC<SlopeChartProps> = ({
  data,
  leftLabel,
  rightLabel,
  highlight,
  prefix,
  suffix,
  decimals,
  compact,
  includeZero = false,
  showDelta = false,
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
  const clipId = `np-slope-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`;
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
        const layout = layoutSlopeChart({
          data,
          leftLabel,
          rightLabel,
          width: frameLayout.plot.width,
          height: frameLayout.plot.height,
          scale: frameLayout.scale,
          highlight,
          prefix,
          suffix,
          decimals,
          compact,
          includeZero,
          showDelta,
          formatValue,
        });
        const s = frameLayout.scale;
        const isBlock = activeTheme.frame === 'block';
        const isRuled = activeTheme.frame === 'ruled';
        const isHairline = activeTheme.frame === 'hairline';
        const hasHighlight = layout.rows.some((r) => r.highlighted);
        const poleProgress = revealProgress(
          frame,
          budget.enterFrame + Math.round(fps * 0.08),
          Math.round(fps * 0.28),
        );
        const drawStart = budget.enterFrame + Math.round(fps * 0.24);
        const stagger = Math.max(2, Math.round(fps * 0.1));
        const sweepFrames = Math.max(14, Math.round(fps * 0.65));
        const drawOrder = [...layout.rows].sort(
          (a, b) => Number(a.highlighted) - Number(b.highlighted),
        );
        const spanX = Math.max(1, layout.rightX - layout.leftX);

        return (
          <svg
            width={layout.width}
            height={layout.height}
            viewBox={`0 0 ${layout.width} ${layout.height}`}
            style={{ display: 'block', overflow: 'visible' }}
          >
            <defs>
              {layout.rows.map((row) => {
                const p = staggerProgress(frame, row.index, {
                  startFrame: drawStart,
                  staggerFrames: stagger,
                  durationFrames: sweepFrames,
                });
                return (
                  <clipPath key={row.id} id={`${clipId}-${row.index}`}>
                    <rect
                      x={layout.leftX - 16 * s}
                      y={layout.plotTop - 24 * s}
                      width={spanX * p + 32 * s}
                      height={layout.plotBottom - layout.plotTop + 48 * s}
                    />
                  </clipPath>
                );
              })}
            </defs>

            {/* Horizontal reference ticks in ledger and night themes */}
            {(isRuled || isHairline) && (
              <g opacity={poleProgress * (isHairline ? 0.65 : 0.7)}>
                {layout.ticks.map((tick, idx) => (
                  <line
                    key={idx}
                    x1={layout.leftX}
                    y1={tick.position}
                    x2={layout.rightX}
                    y2={tick.position}
                    stroke={activeTheme.rule}
                    strokeWidth={1}
                    strokeDasharray={isHairline ? '4 6' : undefined}
                  />
                ))}
              </g>
            )}

            {/* Left and right column poles and headers */}
            <g opacity={poleProgress}>
              {[
                { x: layout.leftX, text: layout.leftHeaderText, box: layout.leftHeaderBox },
                { x: layout.rightX, text: layout.rightHeaderText, box: layout.rightHeaderBox },
              ].map((col, idx) => (
                <g key={idx}>
                  <line
                    x1={col.x}
                    y1={layout.plotTop - 10 * s}
                    x2={col.x}
                    y2={layout.plotBottom + 10 * s}
                    stroke={isBlock ? activeTheme.ink : activeTheme.rule}
                    strokeWidth={(isBlock ? 3 : 1.75) * s}
                    strokeDasharray={isHairline ? '4 6' : undefined}
                  />
                  {isBlock && (
                    <rect
                      x={col.box.x - 10 * s}
                      y={col.box.y + 4 * s}
                      width={col.box.width + 20 * s}
                      height={col.box.height - 8 * s}
                      fill={activeTheme.ink}
                    />
                  )}
                  {isRuled && (
                    <>
                      <line
                        x1={col.box.x}
                        y1={col.box.y + col.box.height - 4 * s}
                        x2={col.box.x + col.box.width}
                        y2={col.box.y + col.box.height - 4 * s}
                        stroke={activeTheme.ink}
                        strokeWidth={2 * s}
                      />
                      <line
                        x1={col.box.x}
                        y1={col.box.y + col.box.height}
                        x2={col.box.x + col.box.width}
                        y2={col.box.y + col.box.height}
                        stroke={activeTheme.rule}
                        strokeWidth={1}
                      />
                    </>
                  )}
                  <text
                    x={col.box.x + col.box.width / 2}
                    y={col.box.y + col.box.height / 2}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    fill={isBlock ? activeTheme.paper : activeTheme.ink}
                    fontFamily={activeTheme.fonts.display}
                    fontSize={layout.headerFontSize}
                    fontWeight={700}
                    style={{ textTransform: isBlock ? 'uppercase' : 'none' }}
                  >
                    {col.text}
                  </text>
                </g>
              ))}
            </g>

            {/* Slope lines, dots, leaders, and direct labels */}
            {drawOrder.map((row) => {
              const lineP = staggerProgress(frame, row.index, {
                startFrame: drawStart,
                staggerFrames: stagger,
                durationFrames: sweepFrames,
              });
              const leftP = revealProgress(
                frame,
                drawStart + row.index * stagger - 4,
                Math.round(fps * 0.22),
              );
              const rightP = revealProgress(
                frame,
                drawStart + row.index * stagger + Math.round(sweepFrames * 0.72),
                Math.round(fps * 0.24),
              );
              const stroke = pickSlopeStroke(row, hasHighlight, activeTheme, s);
              const dotR = (row.highlighted ? 8 : 6.5) * s;
              const variant = row.highlighted ? 0 : row.index % 4;

              return (
                <g key={row.id}>
                  <g clipPath={`url(#${clipId}-${row.index})`} opacity={stroke.opacity}>
                    <line
                      x1={row.startPoint.x}
                      y1={row.startPoint.y}
                      x2={row.endPoint.x}
                      y2={row.endPoint.y}
                      stroke={stroke.color}
                      strokeWidth={stroke.width}
                      strokeDasharray={stroke.dash}
                      strokeLinecap="butt"
                    />
                  </g>

                  <g opacity={leftP}>
                    {row.leftLabel.leaderPath && (
                      <path
                        d={row.leftLabel.leaderPath}
                        fill="none"
                        stroke={isBlock ? activeTheme.ink : activeTheme.rule}
                        strokeWidth={1.5 * s}
                      />
                    )}
                    {isBlock ? (
                      renderWireMarker(
                        row.startPoint.x,
                        row.startPoint.y,
                        dotR,
                        variant,
                        activeTheme,
                        2.5 * s,
                      )
                    ) : (
                      <circle
                        cx={row.startPoint.x}
                        cy={row.startPoint.y}
                        r={dotR}
                        fill={isRuled ? activeTheme.paper : stroke.color}
                        stroke={isRuled ? stroke.color : activeTheme.paper}
                        strokeWidth={(isRuled ? 3 : 2) * s}
                      />
                    )}
                    <text
                      x={row.leftLabel.box.x + row.leftLabel.box.width}
                      y={row.leftLabel.box.y + row.leftLabel.box.height / 2}
                      textAnchor="end"
                      dominantBaseline="middle"
                      fill={activeTheme.ink}
                      fontFamily={
                        layout.compactLeft ? activeTheme.fonts.figures : activeTheme.fonts.text
                      }
                      fontSize={row.leftLabel.fontSize}
                      fontWeight={row.highlighted || isBlock ? 700 : 500}
                      style={{ fontVariantNumeric: 'tabular-nums' }}
                    >
                      {row.leftLabel.text}
                    </text>
                  </g>

                  <g opacity={rightP * (lineP > 0.01 ? 1 : 0)}>
                    {row.rightLabel.leaderPath && (
                      <path
                        d={row.rightLabel.leaderPath}
                        fill="none"
                        stroke={isBlock ? activeTheme.ink : activeTheme.rule}
                        strokeWidth={1.5 * s}
                      />
                    )}
                    {isBlock ? (
                      renderWireMarker(
                        row.endPoint.x,
                        row.endPoint.y,
                        dotR,
                        variant,
                        activeTheme,
                        2.5 * s,
                      )
                    ) : (
                      <circle
                        cx={row.endPoint.x}
                        cy={row.endPoint.y}
                        r={dotR}
                        fill={stroke.color}
                        stroke={activeTheme.paper}
                        strokeWidth={2 * s}
                      />
                    )}
                    <text
                      x={row.rightLabel.box.x}
                      y={row.rightLabel.box.y + row.rightLabel.box.height / 2}
                      textAnchor="start"
                      dominantBaseline="middle"
                      fill={activeTheme.ink}
                      fontFamily={activeTheme.fonts.text}
                      fontSize={row.rightLabel.fontSize}
                      fontWeight={row.highlighted || isBlock ? 700 : 500}
                      style={{ fontVariantNumeric: 'tabular-nums' }}
                    >
                      {row.rightLabel.text}
                    </text>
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

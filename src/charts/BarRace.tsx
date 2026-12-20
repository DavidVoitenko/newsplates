import React, { useId } from 'react';
import { useCurrentFrame, useVideoConfig } from 'remotion';
import { revealProgress, timelineBudget } from '../core/motion';
import { neutralBarFill } from '../core/theme';
import type { ChartBase, Theme } from '../core/types';
import { Axis } from '../frame/Axis';
import { Frame } from '../frame/Frame';
import { layoutBarRace, type BarRaceRow, type BarRaceStep } from './BarRace.layout';

export interface BarRaceProps extends ChartBase {
  steps: readonly BarRaceStep[];
  highlight?: string;
  maxBars?: number;
  prefix?: string;
  suffix?: string;
  decimals?: number;
  compact?: boolean;
  formatValue?: (value: number) => string;
}

const hexLuminance = (hex: string): number | null => {
  const clean = hex.trim().replace(/^#/, '');
  const full = clean.length === 3 ? clean.replace(/./g, (c) => c + c) : clean;
  if (!/^[0-9a-fA-F]{6}$/.test(full)) return null;
  const ch = (i: number) => {
    const v = parseInt(full.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * ch(0) + 0.7152 * ch(2) + 0.0722 * ch(4);
};

const pickInsideInk = (fillHex: string, theme: Theme): string => {
  const bg = hexLuminance(fillHex);
  const dark = theme.frame === 'hairline' ? theme.paper : theme.ink;
  const light = theme.frame === 'block' ? theme.paper : '#F8F8F5';
  const ld = hexLuminance(dark);
  const ll = hexLuminance(light);
  if (bg === null || ld === null || ll === null) return dark;
  const crD = (Math.max(bg, ld) + 0.05) / (Math.min(bg, ld) + 0.05);
  const crL = (Math.max(bg, ll) + 0.05) / (Math.min(bg, ll) + 0.05);
  return crD >= crL ? dark : light;
};

const wireBarAppearance = (
  row: BarRaceRow,
  patternBase: string,
  theme: Theme,
): { fill: string; hatched: boolean } => {
  if (row.isLeader || row.highlighted) return { fill: theme.ink, hatched: false };
  const variant = row.entityIndex % 3;
  if (variant === 0) return { fill: `url(#${patternBase}-diag)`, hatched: true };
  if (variant === 1) return { fill: theme.paper, hatched: false };
  return { fill: `url(#${patternBase}-vert)`, hatched: true };
};

export const BarRace: React.FC<BarRaceProps> = ({
  steps,
  highlight,
  maxBars,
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
  const patBase = `np-race-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`;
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
        const layout = layoutBarRace({
          steps,
          frame,
          durationInFrames,
          fps,
          width: frameLayout.plot.width,
          height: frameLayout.plot.height,
          scale: frameLayout.scale,
          enter,
          exit,
          highlight,
          maxBars,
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
          Math.round(fps * 0.25),
        );
        const shownPeriod =
          layout.periodProgress >= 0.5 ? layout.nextPeriodLabel : layout.periodLabel;
        const sortedRows = [...layout.rows].sort((a, b) => Number(a.isLeader) - Number(b.isLeader));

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
                  id={`${patBase}-diag`}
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
                <pattern
                  id={`${patBase}-vert`}
                  width={10 * s}
                  height={10 * s}
                  patternUnits="userSpaceOnUse"
                >
                  <rect width={10 * s} height={10 * s} fill={activeTheme.paper} />
                  <line
                    x1={0}
                    y1={0}
                    x2={0}
                    y2={10 * s}
                    stroke={activeTheme.ink}
                    strokeWidth={3 * s}
                  />
                </pattern>
              </defs>
            )}
            {shownPeriod && (
              <g opacity={axisProgress}>
                {isBlock && (
                  <rect
                    x={layout.periodBox.x}
                    y={layout.periodBox.y}
                    width={layout.periodBox.width}
                    height={layout.periodBox.height}
                    fill={activeTheme.ink}
                  />
                )}
                {isRuled && (
                  <rect
                    x={layout.periodBox.x}
                    y={layout.periodBox.y}
                    width={layout.periodBox.width}
                    height={layout.periodBox.height}
                    fill="none"
                    stroke={activeTheme.ink}
                    strokeWidth={1.5 * s}
                  />
                )}
                {!isBlock && !isRuled && (
                  <line
                    x1={layout.periodBox.x}
                    y1={layout.periodBox.y + layout.periodBox.height}
                    x2={layout.periodBox.x + layout.periodBox.width}
                    y2={layout.periodBox.y + layout.periodBox.height}
                    stroke={activeTheme.accent}
                    strokeWidth={(isHairline ? 2 : 3.5) * s}
                  />
                )}
                <text
                  x={isBlock || isRuled ? layout.periodBox.x + 14 * s : layout.periodBox.x}
                  y={layout.periodBox.y + layout.periodBox.height * 0.56}
                  dominantBaseline="middle"
                  fill={isBlock ? activeTheme.paper : activeTheme.ink}
                  fontFamily={activeTheme.fonts.figures}
                  fontSize={layout.periodFontSize}
                  fontWeight={700}
                  style={{ fontVariantNumeric: 'tabular-nums' }}
                >
                  {shownPeriod}
                </text>
              </g>
            )}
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
            {isRuled && (
              <line
                x1={layout.plotRect.x}
                y1={layout.axisY + 4 * s}
                x2={layout.plotRect.x + layout.plotRect.width}
                y2={layout.axisY + 4 * s}
                stroke={activeTheme.rule}
                strokeWidth={1}
                opacity={axisProgress}
              />
            )}
            {sortedRows.map((row) => {
              const rowOpacity = revealProgress(row.buildProgress, 0.05, 0.35);
              const emphasis = row.isLeader || row.highlighted;
              const solidFill =
                row.color ?? (emphasis ? activeTheme.accent : neutralBarFill(activeTheme));
              const wire = isBlock ? wireBarAppearance(row, patBase, activeTheme) : null;
              const fill = wire ? wire.fill : solidFill;
              const textY = row.barRect.y + row.barRect.height / 2;
              const valueColor = row.valueInside
                ? wire?.hatched
                  ? activeTheme.ink
                  : pickInsideInk(fill, activeTheme)
                : activeTheme.ink;
              const rankText = String(Math.round(row.rank) + 1).padStart(isRuled ? 2 : 1, '0');
              const lines = row.labelLines.length > 0 ? row.labelLines : [row.labelText];
              const lineH = row.labelFontSize * 1.12;

              return (
                <g key={row.id} opacity={rowOpacity}>
                  {isRuled && (
                    <line
                      x1={0}
                      y1={row.barRect.y + row.barRect.height + 5 * s}
                      x2={layout.width}
                      y2={row.barRect.y + row.barRect.height + 5 * s}
                      stroke={activeTheme.rule}
                      strokeWidth={1}
                      opacity={0.55}
                    />
                  )}
                  <text
                    x={0}
                    y={textY}
                    dominantBaseline="middle"
                    fill={isBlock ? activeTheme.ink : activeTheme.muted}
                    fontFamily={activeTheme.fonts.figures}
                    fontSize={Math.round(26 * s)}
                    fontWeight={emphasis || isBlock ? 700 : 500}
                    style={{ fontVariantNumeric: 'tabular-nums' }}
                  >
                    {rankText}
                  </text>
                  {lines.map((ln, idx) => (
                    <text
                      key={idx}
                      x={row.labelBox.x + row.labelBox.width}
                      y={row.labelBox.y + (idx + 0.5) * lineH}
                      textAnchor="end"
                      dominantBaseline="middle"
                      fill={activeTheme.ink}
                      fontFamily={activeTheme.fonts.text}
                      fontSize={row.labelFontSize}
                      fontWeight={emphasis || isBlock ? 700 : 500}
                    >
                      {ln}
                    </text>
                  ))}
                  <rect
                    x={row.barRect.x}
                    y={row.barRect.y}
                    width={Math.max(2 * s, row.barRect.width)}
                    height={row.barRect.height}
                    fill={fill}
                    stroke={
                      isBlock
                        ? activeTheme.ink
                        : isHairline
                          ? emphasis
                            ? activeTheme.accent
                            : activeTheme.rule
                          : undefined
                    }
                    strokeWidth={isBlock ? 2.5 * s : isHairline ? 1.2 * s : 0}
                  />
                  {row.valueInside && wire?.hatched && (
                    <rect
                      x={row.valueBox.x - 6 * s}
                      y={row.valueBox.y - 2 * s}
                      width={row.valueBox.width + 12 * s}
                      height={row.valueBox.height + 4 * s}
                      fill={activeTheme.paper}
                    />
                  )}
                  <text
                    x={row.valueBox.x}
                    y={textY}
                    dominantBaseline="middle"
                    fill={valueColor}
                    fontFamily={activeTheme.fonts.figures}
                    fontSize={row.valueFontSize}
                    fontWeight={700}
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

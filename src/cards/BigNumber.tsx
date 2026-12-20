import React, { useId } from 'react';
import { useCurrentFrame, useVideoConfig } from 'remotion';
import { easeEditorial, revealProgress, timelineBudget } from '../core/motion';
import { contrastInk } from '../core/theme';
import type { ChartBase, Theme } from '../core/types';
import { Frame } from '../frame/Frame';
import {
  formatBigNumberValue,
  interpolateCountValue,
  layoutBigNumber,
  type BigNumberDelta,
} from './bigNumber.layout';

export interface BigNumberProps extends ChartBase {
  value: number;
  from?: number;
  unit?: string;
  label?: string;
  context?: string;
  delta?: BigNumberDelta;
  sparkline?: readonly number[];
  sparklineLabels?: readonly [string, string];
  prefix?: string;
  suffix?: string;
  decimals?: number;
  compact?: boolean;
  signed?: boolean;
  formatValue?: (value: number) => string;
}

const deltaFillColor = (direction: 'up' | 'down' | 'flat', theme: Theme): string => {
  if (direction === 'up') return theme.positive;
  if (direction === 'down') return theme.negative;
  return theme.ink;
};

export const BigNumber: React.FC<BigNumberProps> = ({
  value,
  from = 0,
  unit,
  label,
  context,
  delta,
  sparkline,
  sparklineLabels,
  prefix,
  suffix,
  decimals,
  compact,
  signed,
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
  const uid = `np-big-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`;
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
        const layout = layoutBigNumber({
          value,
          from,
          unit,
          label,
          context,
          delta,
          sparkline,
          sparklineLabels,
          prefix,
          suffix,
          decimals,
          compact,
          signed,
          formatValue,
          width: frameLayout.plot.width,
          height: frameLayout.plot.height,
          scale: s,
        });
        const isBlock = activeTheme.frame === 'block';
        const isTopRule = activeTheme.frame === 'top-rule';
        const isRuled = activeTheme.frame === 'ruled';
        const isHairline = activeTheme.frame === 'hairline';

        const countStart = budget.enterFrame + Math.round(fps * 0.16);
        const countDur = Math.max(16, Math.round(fps * 1.05));
        const countP = revealProgress(frame, countStart, countDur, easeEditorial);
        const currentVal = interpolateCountValue(from, value, countP);
        const displayValue = formatBigNumberValue(currentVal, {
          prefix,
          suffix,
          decimals: layout.decimals,
          compact,
          signed,
          formatValue,
        });

        const metaP = revealProgress(
          frame,
          countStart + Math.round(fps * 0.15),
          Math.round(fps * 0.4),
        );
        const sparkP = revealProgress(
          frame,
          countStart + Math.round(fps * 0.25),
          Math.round(fps * 0.85),
        );
        const heroOpacity = revealProgress(frame, countStart - 2, Math.round(fps * 0.25));

        const slabX = layout.heroZone.x;
        const dBg = deltaFillColor(layout.deltaDirection, activeTheme);
        const dFg = contrastInk(dBg, activeTheme);
        const arrow =
          layout.deltaDirection === 'up' ? '▲ ' : layout.deltaDirection === 'down' ? '▼ ' : '';

        return (
          <div style={{ position: 'relative', width: layout.width, height: layout.height }}>
            {/* Structural theme chrome for hero column */}
            {isTopRule && (
              <div
                style={{
                  position: 'absolute',
                  left: slabX,
                  top: layout.valueBox.y,
                  width: Math.max(6, Math.round(9 * s)),
                  height: Math.round(layout.valueBox.height * heroOpacity),
                  backgroundColor: activeTheme.accent,
                }}
              />
            )}
            {isHairline && (
              <div
                style={{
                  position: 'absolute',
                  left: slabX,
                  top: layout.valueBox.y,
                  width: Math.round(14 * s),
                  height: layout.valueBox.height,
                  borderLeft: `2px solid ${activeTheme.accent}`,
                  borderTop: `2px solid ${activeTheme.accent}`,
                  borderBottom: `2px solid ${activeTheme.accent}`,
                  opacity: heroOpacity,
                }}
              />
            )}
            {layout.sideBySide && (isRuled || isHairline || isTopRule) && (
              <div
                style={{
                  position: 'absolute',
                  left: layout.heroZone.width + Math.round(24 * s),
                  top: Math.round(12 * s),
                  bottom: Math.round(12 * s),
                  width: isRuled ? 2 : 1,
                  backgroundColor: activeTheme.rule,
                  opacity: metaP,
                }}
              />
            )}

            {/* Delta tag */}
            {layout.deltaBox && layout.deltaText && (
              <div
                style={{
                  position: 'absolute',
                  left: layout.deltaBox.x,
                  top: layout.deltaBox.y,
                  height: layout.deltaBox.height,
                  padding: `0 ${Math.round(16 * s)}px`,
                  display: 'inline-flex',
                  alignItems: 'center',
                  backgroundColor: isBlock ? activeTheme.paper : isRuled ? 'transparent' : dBg,
                  color: isBlock ? activeTheme.ink : isRuled ? dBg : dFg,
                  border: isBlock
                    ? `${Math.max(2, Math.round(3 * s))}px solid ${activeTheme.ink}`
                    : isRuled
                      ? `2px solid ${dBg}`
                      : undefined,
                  fontFamily: activeTheme.fonts.figures,
                  fontSize: layout.deltaFontSize,
                  fontWeight: 700,
                  fontVariantNumeric: 'tabular-nums',
                  opacity: metaP,
                }}
              >
                {arrow}
                {layout.deltaText}
              </div>
            )}

            {/* Hero counting figure */}
            <div
              style={{
                position: 'absolute',
                left: isBlock ? slabX : layout.valueBox.x,
                top: layout.valueBox.y,
                width: isBlock ? layout.heroZone.width : layout.valueBox.width,
                height: layout.valueBox.height,
                padding: isBlock ? `0 ${Math.round(24 * s)}px` : 0,
                boxSizing: 'border-box',
                display: 'flex',
                alignItems: 'center',
                backgroundColor: isBlock ? activeTheme.ink : 'transparent',
                color: isBlock ? activeTheme.paper : activeTheme.ink,
                fontFamily: activeTheme.fonts.figures,
                fontSize: layout.valueFontSize,
                fontWeight: 700,
                lineHeight: 1.05,
                letterSpacing: '-0.02em',
                fontVariantNumeric: 'tabular-nums',
                whiteSpace: 'nowrap',
                opacity: heroOpacity,
              }}
            >
              {displayValue}
            </div>
            {isRuled && (
              <div
                style={{
                  position: 'absolute',
                  left: layout.valueBox.x,
                  top: layout.valueBox.y + layout.valueBox.height + Math.round(2 * s),
                  width: layout.valueBox.width,
                  opacity: heroOpacity,
                }}
              >
                <div style={{ height: 2, backgroundColor: activeTheme.ink }} />
                <div style={{ height: 3 }} />
                <div style={{ height: 1, backgroundColor: activeTheme.rule }} />
              </div>
            )}

            {layout.unitBox && layout.unitText && (
              <div
                style={{
                  position: 'absolute',
                  left: layout.unitBox.x,
                  top: layout.unitBox.y,
                  width: layout.unitBox.width,
                  color: isBlock ? activeTheme.ink : activeTheme.muted,
                  fontFamily: isRuled ? activeTheme.fonts.figures : activeTheme.fonts.text,
                  fontSize: layout.unitFontSize,
                  fontWeight: 600,
                  opacity: metaP,
                }}
              >
                {layout.unitText}
              </div>
            )}

            {layout.labelBox && layout.labelLines.length > 0 && (
              <div
                style={{
                  position: 'absolute',
                  left: layout.labelBox.x,
                  top: layout.labelBox.y,
                  width: layout.labelBox.width,
                  color: activeTheme.ink,
                  fontFamily: activeTheme.fonts.display,
                  fontSize: layout.labelFontSize,
                  fontWeight: 700,
                  lineHeight: 1.15,
                  opacity: metaP,
                }}
              >
                {layout.labelLines.map((line, i) => (
                  <div key={i}>{line}</div>
                ))}
              </div>
            )}

            {layout.contextBox && layout.contextLines.length > 0 && (
              <div
                style={{
                  position: 'absolute',
                  left: layout.contextBox.x,
                  top: layout.contextBox.y,
                  width: layout.contextBox.width,
                  color: isBlock ? activeTheme.ink : activeTheme.muted,
                  fontFamily: activeTheme.fonts.text,
                  fontSize: layout.contextFontSize,
                  lineHeight: 1.32,
                  opacity: metaP,
                }}
              >
                {layout.contextLines.map((line, i) => (
                  <div key={i}>{line}</div>
                ))}
              </div>
            )}

            {/* Proportional sparkline */}
            {layout.sparkline && (
              <svg
                width={layout.width}
                height={layout.height}
                viewBox={`0 0 ${layout.width} ${layout.height}`}
                style={{
                  position: 'absolute',
                  inset: 0,
                  pointerEvents: 'none',
                  overflow: 'visible',
                }}
              >
                <defs>
                  <clipPath id={`${uid}-clip`}>
                    <rect
                      x={layout.sparkline.plotRect.x - 8 * s}
                      y={layout.sparkline.plotRect.y - 12 * s}
                      width={layout.sparkline.plotRect.width * sparkP + 16 * s}
                      height={layout.sparkline.plotRect.height + 24 * s}
                    />
                  </clipPath>
                  {isBlock && (
                    <pattern
                      id={`${uid}-hatch`}
                      width={10}
                      height={10}
                      patternUnits="userSpaceOnUse"
                      patternTransform="rotate(45)"
                    >
                      <line
                        x1={0}
                        y1={0}
                        x2={0}
                        y2={10}
                        stroke={activeTheme.ink}
                        strokeWidth={2.5}
                      />
                    </pattern>
                  )}
                </defs>
                {isBlock && (
                  <rect
                    x={layout.sparkline.zone.x}
                    y={layout.sparkline.zone.y}
                    width={layout.sparkline.zone.width}
                    height={layout.sparkline.zone.height}
                    fill="none"
                    stroke={activeTheme.ink}
                    strokeWidth={3}
                    opacity={metaP}
                  />
                )}
                {layout.sparkline.yTicks.map((tick, i) => (
                  <g key={i} opacity={metaP}>
                    <line
                      x1={layout.sparkline!.plotRect.x}
                      y1={tick.position}
                      x2={layout.sparkline!.plotRect.x + layout.sparkline!.plotRect.width}
                      y2={tick.position}
                      stroke={activeTheme.rule}
                      strokeWidth={isBlock ? 1.5 : 1}
                      strokeDasharray={isHairline ? '4 6' : undefined}
                      opacity={isBlock ? 0.45 : 0.75}
                    />
                    <text
                      x={layout.sparkline!.plotRect.x - Math.round(10 * s)}
                      y={tick.position}
                      textAnchor="end"
                      dominantBaseline="middle"
                      fill={isBlock ? activeTheme.ink : activeTheme.muted}
                      fontFamily={activeTheme.fonts.figures}
                      fontSize={layout.sparkline!.tickFontSize}
                      fontWeight={isBlock ? 700 : 500}
                      style={{ fontVariantNumeric: 'tabular-nums' }}
                    >
                      {tick.label}
                    </text>
                  </g>
                ))}
                <g clipPath={`url(#${uid}-clip)`}>
                  {isBlock && (
                    <path
                      d={layout.sparkline.areaPath}
                      fill={`url(#${uid}-hatch)`}
                      opacity={0.35}
                    />
                  )}
                  <path
                    d={layout.sparkline.path}
                    fill="none"
                    stroke={isBlock ? activeTheme.ink : activeTheme.accent}
                    strokeWidth={(isBlock ? 5 : 4) * s}
                    strokeLinecap="butt"
                    strokeLinejoin="miter"
                  />
                </g>
                {layout.sparkline.points.length > 0 &&
                  (() => {
                    const last = layout.sparkline!.points[layout.sparkline!.points.length - 1];
                    const dotP = revealProgress(sparkP, 0.75, 0.25);
                    return isBlock ? (
                      <rect
                        x={last.x - 7 * s}
                        y={last.y - 7 * s}
                        width={14 * s}
                        height={14 * s}
                        fill={activeTheme.ink}
                        opacity={dotP}
                      />
                    ) : (
                      <circle
                        cx={last.x}
                        cy={last.y}
                        r={7 * s}
                        fill={isHairline ? activeTheme.paper : activeTheme.accent}
                        stroke={isHairline ? activeTheme.accent : activeTheme.paper}
                        strokeWidth={3 * s}
                        opacity={dotP}
                      />
                    );
                  })()}
                {layout.sparkline.startLabel && (
                  <text
                    x={layout.sparkline.plotRect.x}
                    y={
                      layout.sparkline.plotRect.y +
                      layout.sparkline.plotRect.height +
                      Math.round(30 * s)
                    }
                    fill={isBlock ? activeTheme.ink : activeTheme.muted}
                    fontFamily={activeTheme.fonts.figures}
                    fontSize={layout.sparkline.tickFontSize}
                    fontWeight={isBlock ? 700 : 500}
                    opacity={metaP}
                  >
                    {layout.sparkline.startLabel}
                  </text>
                )}
                {layout.sparkline.endLabel && (
                  <text
                    x={layout.sparkline.plotRect.x + layout.sparkline.plotRect.width}
                    y={
                      layout.sparkline.plotRect.y +
                      layout.sparkline.plotRect.height +
                      Math.round(30 * s)
                    }
                    textAnchor="end"
                    fill={isBlock ? activeTheme.ink : activeTheme.muted}
                    fontFamily={activeTheme.fonts.figures}
                    fontSize={layout.sparkline.tickFontSize}
                    fontWeight={isBlock ? 700 : 500}
                    opacity={metaP}
                  >
                    {layout.sparkline.endLabel}
                  </text>
                )}
              </svg>
            )}
          </div>
        );
      }}
    </Frame>
  );
};

import React, { useId } from 'react';
import { useCurrentFrame, useVideoConfig } from 'remotion';
import { revealProgress, staggerProgress, timelineBudget } from '../core/motion';
import type { ChartBase } from '../core/types';
import { Axis } from '../frame/Axis';
import { Frame } from '../frame/Frame';
import { HatchDefs, sanitizeId, toneTextColor } from './marketTheme';
import { layoutRangeGauge, type RangeBandItem } from './rangeGauge.layout';

export interface RangeGaugeProps extends ChartBase {
  items: readonly RangeBandItem[];
  sharedScale?: boolean;
  prefix?: string;
  suffix?: string;
  decimals?: number;
  showPercentile?: boolean;
}

export const RangeGauge: React.FC<RangeGaugeProps> = ({
  items,
  sharedScale,
  prefix,
  suffix,
  decimals,
  showPercentile = true,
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
  const patId = `np-rg-${sanitizeId(useId())}`;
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
        const layout = layoutRangeGauge({
          items,
          width: frameLayout.plot.width,
          height: frameLayout.plot.height,
          scale: s,
          sharedScale,
          prefix,
          suffix,
          decimals,
          showPercentile,
        });
        const isWire = activeTheme.frame === 'block';
        const isRuled = activeTheme.frame === 'ruled';
        const isNight = activeTheme.frame === 'hairline';
        const axisP = revealProgress(
          frame,
          budget.enterFrame + Math.round(fps * 0.1),
          Math.round(fps * 0.3),
        );
        const rowStart = budget.enterFrame + Math.round(fps * 0.24);
        const stagger = Math.max(3, Math.round(fps * 0.12));
        const grow = Math.max(12, Math.round(fps * 0.55));

        return (
          <svg
            width={layout.width}
            height={layout.height}
            viewBox={`0 0 ${layout.width} ${layout.height}`}
            style={{ display: 'block', overflow: 'visible' }}
          >
            <defs>
              <HatchDefs id={patId} ink={activeTheme.ink} paper={activeTheme.paper} scale={s} />
            </defs>

            {layout.heroBox && (
              <g opacity={axisP}>
                {isWire && (
                  <rect
                    x={0}
                    y={0}
                    width={Math.min(
                      layout.width * 0.68,
                      layout.heroValueText.length * layout.heroFontSize * 0.68 + 24 * s,
                    )}
                    height={layout.heroBox.height}
                    fill={activeTheme.ink}
                  />
                )}
                <text
                  x={isWire ? 14 * s : 0}
                  y={layout.heroBox.y + layout.heroBox.height * 0.78}
                  fill={isWire ? activeTheme.paper : activeTheme.ink}
                  fontFamily={activeTheme.fonts.figures}
                  fontSize={layout.heroFontSize}
                  fontWeight={700}
                  style={{ fontVariantNumeric: 'tabular-nums' }}
                >
                  {layout.heroValueText}
                </text>
                {layout.heroPctText && (
                  <text
                    x={layout.width}
                    y={layout.heroBox.y + layout.heroBox.height * 0.72}
                    textAnchor="end"
                    fill={toneTextColor(activeTheme, 'accent')}
                    fontFamily={activeTheme.fonts.figures}
                    fontSize={Math.round(30 * s)}
                    fontWeight={700}
                    style={{ fontVariantNumeric: 'tabular-nums' }}
                  >
                    {layout.heroPctText}
                  </text>
                )}
              </g>
            )}

            <Axis
              orientation="top"
              ticks={layout.axisTicks}
              originX={0}
              originY={layout.axisY}
              length={layout.width}
              crossLength={layout.height - layout.axisY}
              fontSize={layout.tickFontSize}
              theme={activeTheme}
              progress={axisP}
            />

            {layout.rows.map((row) => {
              const p = staggerProgress(frame, row.index, {
                startFrame: rowStart,
                staggerFrames: stagger,
                durationFrames: grow,
              });
              const curX = row.bandStartX + (row.currentX - row.bandStartX) * p;
              const bandW = Math.max(2 * s, row.bandEndX - row.bandStartX);
              const activeW = Math.max(0, curX - row.bandStartX);
              const midY = row.trackRect.y + row.trackRect.height / 2;
              const labelOp = revealProgress(p, 0.2, 0.6);

              return (
                <g key={row.index}>
                  <text
                    x={row.labelBox.x}
                    y={row.labelBox.y + row.labelBox.height * 0.78}
                    fill={activeTheme.ink}
                    fontFamily={activeTheme.fonts.text}
                    fontSize={row.fontSize}
                    fontWeight={700}
                    opacity={axisP}
                  >
                    {row.labelText}
                  </text>
                  {row.currentText && (
                    <text
                      x={row.currentBox.x + row.currentBox.width}
                      y={row.currentBox.y + row.currentBox.height * 0.78}
                      textAnchor="end"
                      fill={toneTextColor(activeTheme, 'accent')}
                      fontFamily={activeTheme.fonts.figures}
                      fontSize={layout.tickFontSize}
                      fontWeight={700}
                      opacity={labelOp}
                      style={{ fontVariantNumeric: 'tabular-nums' }}
                    >
                      {row.currentText}
                    </text>
                  )}

                  {/* Full range corridor */}
                  <rect
                    x={row.bandStartX}
                    y={row.trackRect.y}
                    width={bandW}
                    height={row.trackRect.height}
                    fill={isWire ? `url(#${patId}-hatch)` : isNight ? '#1D2723' : '#D5D8D4'}
                    stroke={isWire ? activeTheme.ink : activeTheme.rule}
                    strokeWidth={(isWire ? 2.5 : 1.5) * s}
                    opacity={axisP}
                  />
                  {/* Filled progress from low to current */}
                  <rect
                    x={row.bandStartX}
                    y={row.trackRect.y}
                    width={Math.min(bandW, activeW)}
                    height={row.trackRect.height}
                    fill={isWire ? activeTheme.ink : activeTheme.accent}
                    opacity={isWire ? 1 : isRuled ? 0.8 : 0.88}
                  />
                  {isRuled && (
                    <line
                      x1={row.bandStartX}
                      y1={row.trackRect.y + row.trackRect.height + 4 * s}
                      x2={row.bandEndX}
                      y2={row.trackRect.y + row.trackRect.height + 4 * s}
                      stroke={activeTheme.rule}
                      strokeWidth={1}
                    />
                  )}

                  {/* Reference marker (open / prior close) */}
                  {row.referenceX !== null && (
                    <line
                      x1={row.referenceX}
                      y1={row.trackRect.y - 6 * s}
                      x2={row.referenceX}
                      y2={row.trackRect.y + row.trackRect.height + 6 * s}
                      stroke={activeTheme.ink}
                      strokeWidth={(isWire ? 3 : 2) * s}
                      strokeDasharray={`${5 * s} ${4 * s}`}
                      opacity={axisP}
                    />
                  )}

                  {/* Current position pointer */}
                  <line
                    x1={curX}
                    y1={row.trackRect.y - 8 * s}
                    x2={curX}
                    y2={row.trackRect.y + row.trackRect.height + 8 * s}
                    stroke={isNight ? activeTheme.accent : activeTheme.ink}
                    strokeWidth={(isWire ? 4 : 3) * s}
                  />
                  <polygon
                    points={`${curX},${row.trackRect.y - 3 * s} ${curX - 9 * s},${row.trackRect.y - 14 * s} ${curX + 9 * s},${row.trackRect.y - 14 * s}`}
                    fill={isWire ? activeTheme.ink : activeTheme.accent}
                  />
                  {isNight && (
                    <circle
                      cx={curX}
                      cy={midY}
                      r={5 * s}
                      fill={activeTheme.paper}
                      stroke={activeTheme.accent}
                      strokeWidth={2 * s}
                    />
                  )}

                  {row.lowBox && (
                    <text
                      x={row.lowBox.x}
                      y={row.lowBox.y + row.lowBox.height * 0.78}
                      fill={isWire ? activeTheme.ink : activeTheme.muted}
                      fontFamily={activeTheme.fonts.figures}
                      fontSize={layout.tickFontSize}
                      fontWeight={isWire ? 700 : 500}
                      opacity={axisP}
                      style={{ fontVariantNumeric: 'tabular-nums' }}
                    >
                      {row.lowText}
                    </text>
                  )}
                  {row.highBox && (
                    <text
                      x={row.highBox.x + row.highBox.width}
                      y={row.highBox.y + row.highBox.height * 0.78}
                      textAnchor="end"
                      fill={isWire ? activeTheme.ink : activeTheme.muted}
                      fontFamily={activeTheme.fonts.figures}
                      fontSize={layout.tickFontSize}
                      fontWeight={isWire ? 700 : 500}
                      opacity={axisP}
                      style={{ fontVariantNumeric: 'tabular-nums' }}
                    >
                      {row.highText}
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

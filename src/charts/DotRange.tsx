import React, { useId } from 'react';
import { useCurrentFrame, useVideoConfig } from 'remotion';
import { revealProgress, staggerProgress, timelineBudget } from '../core/motion';
import { measureTextWidth } from '../core/text';
import type { ChartBase } from '../core/types';
import { Axis } from '../frame/Axis';
import { Frame } from '../frame/Frame';
import { layoutDotRange, type DotRangeDatum } from './DotRange.layout';

export interface DotRangeProps extends ChartBase {
  data: readonly DotRangeDatum[];
  startLabel?: string;
  endLabel?: string;
  highlight?: string | number;
  sort?: 'none' | 'span' | 'start' | 'end';
  prefix?: string;
  suffix?: string;
  decimals?: number;
  compact?: boolean;
  includeZero?: boolean;
  formatValue?: (value: number) => string;
}

export const DotRange: React.FC<DotRangeProps> = ({
  data,
  startLabel,
  endLabel,
  highlight,
  sort = 'none',
  prefix,
  suffix,
  decimals,
  compact,
  includeZero = false,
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
  const patId = `np-range-hatch-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`;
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
        const layout = layoutDotRange({
          data,
          width: frameLayout.plot.width,
          height: frameLayout.plot.height,
          scale: frameLayout.scale,
          startLabel,
          endLabel,
          highlight,
          sort,
          prefix,
          suffix,
          decimals,
          compact,
          includeZero,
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
        const rowStart = budget.enterFrame + Math.round(fps * 0.22);
        const stagger = Math.max(
          2,
          Math.min(5, Math.round((fps * 0.55) / Math.max(1, layout.rows.length))),
        );
        const growFrames = Math.max(12, Math.round(fps * 0.55));
        const keyFont = Math.round(26 * s);
        const startKeyW = startLabel ? measureTextWidth(startLabel, keyFont, 'text') : 0;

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
                  id={patId}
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
                    strokeWidth={3.5 * s}
                  />
                </pattern>
              </defs>
            )}

            {/* Inline endpoint key aligned with the numeric track */}
            {(startLabel || endLabel) && (
              <g opacity={axisProgress}>
                {startLabel && (
                  <g>
                    {isBlock ? (
                      <rect
                        x={layout.plotRect.x}
                        y={layout.keyY - 8 * s}
                        width={16 * s}
                        height={16 * s}
                        fill={activeTheme.paper}
                        stroke={activeTheme.ink}
                        strokeWidth={2.5 * s}
                      />
                    ) : (
                      <circle
                        cx={layout.plotRect.x + 8 * s}
                        cy={layout.keyY}
                        r={8 * s}
                        fill={activeTheme.paper}
                        stroke={activeTheme.ink}
                        strokeWidth={3 * s}
                      />
                    )}
                    <text
                      x={layout.plotRect.x + 26 * s}
                      y={layout.keyY}
                      dominantBaseline="middle"
                      fill={activeTheme.ink}
                      fontFamily={activeTheme.fonts.text}
                      fontSize={keyFont}
                      fontWeight={isBlock ? 700 : 600}
                    >
                      {startLabel}
                    </text>
                  </g>
                )}
                {endLabel && (
                  <g>
                    {(() => {
                      const ex = layout.plotRect.x + (startLabel ? startKeyW + 58 * s : 0);
                      return (
                        <>
                          {isBlock ? (
                            <rect
                              x={ex}
                              y={layout.keyY - 8 * s}
                              width={16 * s}
                              height={16 * s}
                              fill={activeTheme.ink}
                            />
                          ) : (
                            <circle
                              cx={ex + 8 * s}
                              cy={layout.keyY}
                              r={8 * s}
                              fill={activeTheme.accent}
                            />
                          )}
                          <text
                            x={ex + 26 * s}
                            y={layout.keyY}
                            dominantBaseline="middle"
                            fill={activeTheme.ink}
                            fontFamily={activeTheme.fonts.text}
                            fontSize={keyFont}
                            fontWeight={isBlock ? 700 : 600}
                          >
                            {endLabel}
                          </text>
                        </>
                      );
                    })()}
                  </g>
                )}
              </g>
            )}

            <Axis
              orientation="top"
              ticks={layout.ticks}
              originX={layout.trackLeft}
              originY={layout.axisY}
              length={layout.trackRight - layout.trackLeft}
              crossLength={layout.height - layout.axisY}
              zeroPosition={layout.zeroX ?? undefined}
              fontSize={layout.tickFontSize}
              theme={activeTheme}
              progress={axisProgress}
            />

            {isRuled && (
              <line
                x1={layout.trackLeft}
                y1={layout.axisY + 4 * s}
                x2={layout.trackRight}
                y2={layout.axisY + 4 * s}
                stroke={activeTheme.rule}
                strokeWidth={1}
                opacity={axisProgress}
              />
            )}

            {layout.rows.map((row) => {
              const p = staggerProgress(frame, row.index, {
                startFrame: rowStart,
                staggerFrames: stagger,
                durationFrames: growFrames,
              });
              const startOp = revealProgress(p, 0.02, 0.25);
              const endOp = revealProgress(p, 0.45, 0.5);
              const curEndX = row.startX + (row.endX - row.startX) * p;
              const segX = Math.min(row.startX, curEndX);
              const segW = Math.abs(curEndX - row.startX);
              const accent = row.color ?? (row.highlighted ? activeTheme.accent : activeTheme.ink);
              const segColor = isBlock
                ? row.highlighted
                  ? activeTheme.ink
                  : `url(#${patId})`
                : row.highlighted
                  ? activeTheme.accent
                  : (activeTheme.series[1] ?? activeTheme.ink);
              const r = layout.dotRadius;
              const bandH = (isBlock ? 12 : row.highlighted ? 9 : 6) * s;

              return (
                <g key={row.id}>
                  {/* Subtle full-width guide track */}
                  <line
                    x1={layout.trackLeft}
                    y1={row.y}
                    x2={layout.trackRight}
                    y2={row.y}
                    stroke={activeTheme.rule}
                    strokeWidth={isRuled ? 1 : 1.2 * s}
                    strokeDasharray={isHairline ? '3 5' : undefined}
                    opacity={axisProgress * (isBlock ? 0.35 : 0.7)}
                  />

                  <text
                    x={layout.stacked ? row.labelBox.x : row.labelBox.x + row.labelBox.width}
                    y={row.labelBox.y + row.labelBox.height / 2}
                    textAnchor={layout.stacked ? 'start' : 'end'}
                    dominantBaseline="middle"
                    fill={activeTheme.ink}
                    fontFamily={activeTheme.fonts.text}
                    fontSize={row.labelFontSize}
                    fontWeight={row.highlighted || isBlock ? 700 : 500}
                    opacity={startOp}
                  >
                    {row.labelText}
                  </text>

                  {/* Range connector segment */}
                  {!row.merged && segW > 0.5 && (
                    <g opacity={startOp}>
                      <rect
                        x={segX}
                        y={row.y - bandH / 2}
                        width={segW}
                        height={bandH}
                        fill={segColor}
                        stroke={isBlock ? activeTheme.ink : undefined}
                        strokeWidth={isBlock ? 2 * s : 0}
                      />
                      {isRuled && (
                        <>
                          <line
                            x1={row.startX}
                            y1={row.y - r * 1.15}
                            x2={row.startX}
                            y2={row.y + r * 1.15}
                            stroke={accent}
                            strokeWidth={2 * s}
                          />
                          <line
                            x1={curEndX}
                            y1={row.y - r * 1.15}
                            x2={curEndX}
                            y2={row.y + r * 1.15}
                            stroke={accent}
                            strokeWidth={2 * s}
                          />
                        </>
                      )}
                    </g>
                  )}

                  {/* Start marker */}
                  <g opacity={startOp}>
                    {isBlock ? (
                      <rect
                        x={row.startX - r}
                        y={row.y - r}
                        width={r * 2}
                        height={r * 2}
                        fill={activeTheme.paper}
                        stroke={activeTheme.ink}
                        strokeWidth={3 * s}
                      />
                    ) : (
                      <circle
                        cx={row.startX}
                        cy={row.y}
                        r={r}
                        fill={activeTheme.paper}
                        stroke={accent}
                        strokeWidth={3.5 * s}
                      />
                    )}
                    <text
                      x={row.startValueBox.x}
                      y={row.y}
                      dominantBaseline="middle"
                      fill={activeTheme.ink}
                      fontFamily={activeTheme.fonts.figures}
                      fontSize={row.valueFontSize}
                      fontWeight={row.highlighted || isBlock ? 700 : 600}
                      style={{ fontVariantNumeric: 'tabular-nums' }}
                    >
                      {row.startValueText}
                    </text>
                  </g>

                  {/* End marker */}
                  {!row.merged && (
                    <g opacity={endOp}>
                      {isBlock ? (
                        <rect
                          x={curEndX - r}
                          y={row.y - r}
                          width={r * 2}
                          height={r * 2}
                          fill={activeTheme.ink}
                        />
                      ) : (
                        <circle
                          cx={curEndX}
                          cy={row.y}
                          r={r}
                          fill={row.highlighted ? activeTheme.accent : activeTheme.accent}
                          stroke={activeTheme.paper}
                          strokeWidth={2 * s}
                        />
                      )}
                      <text
                        x={row.endValueBox.x}
                        y={row.y}
                        dominantBaseline="middle"
                        fill={activeTheme.ink}
                        fontFamily={activeTheme.fonts.figures}
                        fontSize={row.valueFontSize}
                        fontWeight={700}
                        style={{ fontVariantNumeric: 'tabular-nums' }}
                      >
                        {row.endValueText}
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

import React, { useId } from 'react';
import { useCurrentFrame, useVideoConfig } from 'remotion';
import { revealProgress, staggerProgress, timelineBudget } from '../core/motion';
import type { ChartBase } from '../core/types';
import { Axis } from '../frame/Axis';
import { Frame } from '../frame/Frame';
import { layoutCandles, type CandleDatum } from './candles.layout';
import { HatchDefs, accessibleInk, sanitizeId, toneTextColor } from './marketTheme';

export interface CandlesProps extends ChartBase {
  candles: readonly CandleDatum[];
  prefix?: string;
  suffix?: string;
  decimals?: number;
  showVolume?: boolean;
  showTrend?: boolean;
}

export const Candles: React.FC<CandlesProps> = ({
  candles,
  prefix,
  suffix,
  decimals,
  showVolume = true,
  showTrend = false,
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
  const patId = `np-cdl-${sanitizeId(useId())}`;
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
        const layout = layoutCandles({
          candles,
          width: frameLayout.plot.width,
          height: frameLayout.plot.height,
          scale: s,
          prefix,
          suffix,
          decimals,
          showVolume,
        });
        const isWire = activeTheme.frame === 'block';
        const isRuled = activeTheme.frame === 'ruled';
        const isBroad = activeTheme.frame === 'top-rule';
        const axisP = revealProgress(
          frame,
          budget.enterFrame + Math.round(fps * 0.08),
          Math.round(fps * 0.28),
        );
        const start = budget.enterFrame + Math.round(fps * 0.2);
        const stagger = Math.max(
          1,
          Math.min(3, Math.round((fps * 0.85) / Math.max(1, layout.candles.length))),
        );
        const grow = Math.max(8, Math.round(fps * 0.32));
        const lastStart =
          start + Math.max(0, layout.candles.length - 1) * stagger + Math.round(grow * 0.55);
        const lastP = revealProgress(frame, lastStart, Math.round(fps * 0.28));
        const baseY = layout.volumeRect
          ? layout.volumeRect.y + layout.volumeRect.height
          : layout.priceRect.y + layout.priceRect.height;

        return (
          <svg
            width={layout.width}
            height={layout.height}
            viewBox={`0 0 ${layout.width} ${layout.height}`}
            style={{ display: 'block', overflow: 'visible' }}
          >
            <defs>
              <HatchDefs id={patId} ink={activeTheme.ink} paper={activeTheme.paper} scale={s} />
              <clipPath id={`${patId}-trend`}>
                <rect
                  x={layout.priceRect.x}
                  y={layout.priceRect.y - 6 * s}
                  width={layout.priceRect.width * lastP}
                  height={layout.priceRect.height + 12 * s}
                />
              </clipPath>
            </defs>

            <Axis
              orientation="left"
              ticks={layout.yTicks}
              originX={layout.priceRect.x}
              originY={layout.priceRect.y}
              length={layout.priceRect.height}
              crossLength={layout.priceRect.width}
              fontSize={layout.tickFontSize}
              theme={activeTheme}
              progress={axisP}
            />

            {isWire && (
              <rect
                x={layout.priceRect.x}
                y={layout.priceRect.y}
                width={layout.priceRect.width}
                height={layout.priceRect.height}
                fill="none"
                stroke={activeTheme.ink}
                strokeWidth={2.5 * s}
                opacity={axisP}
              />
            )}

            {layout.volumeRect && (
              <g opacity={axisP}>
                <line
                  x1={layout.volumeRect.x}
                  y1={layout.volumeRect.y - 6 * s}
                  x2={layout.volumeRect.x + layout.volumeRect.width}
                  y2={layout.volumeRect.y - 6 * s}
                  stroke={isWire ? activeTheme.ink : activeTheme.rule}
                  strokeWidth={isWire ? 2.5 * s : 1.5 * s}
                />
                {isRuled && (
                  <line
                    x1={layout.volumeRect.x}
                    y1={layout.volumeRect.y - 2 * s}
                    x2={layout.volumeRect.x + layout.volumeRect.width}
                    y2={layout.volumeRect.y - 2 * s}
                    stroke={activeTheme.rule}
                    strokeWidth={1 * s}
                  />
                )}
              </g>
            )}

            <g opacity={axisP}>
              <line
                x1={layout.priceRect.x}
                y1={baseY}
                x2={layout.priceRect.x + layout.priceRect.width}
                y2={baseY}
                stroke={isWire ? activeTheme.ink : activeTheme.rule}
                strokeWidth={isWire ? 2.5 * s : 1.5 * s}
              />
              {layout.xTicks.map((tick) => (
                <g key={tick.index}>
                  <line
                    x1={tick.x}
                    y1={baseY}
                    x2={tick.x}
                    y2={baseY + 6 * s}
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

            {layout.candles.map((c) => {
              const p = staggerProgress(frame, c.index, {
                startFrame: start,
                staggerFrames: stagger,
                durationFrames: grow,
              });
              const tone = c.bullish ? activeTheme.positive : activeTheme.negative;
              const bodyFill = isWire
                ? c.bullish
                  ? activeTheme.paper
                  : activeTheme.ink
                : isBroad && c.bullish
                  ? activeTheme.paper
                  : tone;
              const bodyStroke = isWire ? activeTheme.ink : tone;
              const strokeW = (isWire ? 2.5 : isBroad && c.bullish ? 2.2 : 1) * s;
              const curH = c.bodyRect.height * p;
              const curY = c.openY + (c.bodyRect.y - c.openY) * p;
              const wickTop = c.openY + (c.wickTop - c.openY) * p;
              const wickBot = c.openY + (c.wickBottom - c.openY) * p;
              const volH = c.volumeRect ? c.volumeRect.height * p : 0;
              const volY = c.volumeRect ? c.volumeRect.y + c.volumeRect.height - volH : 0;

              return (
                <g key={c.index}>
                  {c.volumeRect && volH > 0.5 && (
                    <rect
                      x={c.volumeRect.x}
                      y={volY}
                      width={c.volumeRect.width}
                      height={volH}
                      fill={isWire ? (c.bullish ? `url(#${patId}-hatch)` : activeTheme.ink) : tone}
                      stroke={isWire ? activeTheme.ink : undefined}
                      strokeWidth={isWire ? 1.5 * s : 0}
                      opacity={isWire ? 1 : 0.42}
                    />
                  )}
                  <line
                    x1={c.wickX}
                    y1={wickTop}
                    x2={c.wickX}
                    y2={wickBot}
                    stroke={bodyStroke}
                    strokeWidth={(isWire ? 2.5 : 2) * s}
                  />
                  <rect
                    x={c.bodyRect.x}
                    y={curY}
                    width={c.bodyRect.width}
                    height={Math.max(1.5 * s, curH)}
                    fill={bodyFill}
                    stroke={bodyStroke}
                    strokeWidth={strokeW}
                  />
                </g>
              );
            })}

            {showTrend && layout.trendPath && (
              <path
                d={layout.trendPath}
                fill="none"
                stroke={isWire ? activeTheme.ink : activeTheme.accent}
                strokeWidth={(isWire ? 3 : 2.2) * s}
                strokeDasharray={`${8 * s} ${5 * s}`}
                clipPath={`url(#${patId}-trend)`}
              />
            )}

            {layout.lastPrice && (
              <g opacity={lastP}>
                <line
                  x1={layout.priceRect.x}
                  y1={layout.lastPrice.y}
                  x2={layout.priceRect.x + layout.priceRect.width}
                  y2={layout.lastPrice.y}
                  stroke={isWire ? activeTheme.ink : activeTheme.accent}
                  strokeWidth={(isWire ? 2.5 : 1.75) * s}
                  strokeDasharray={`${7 * s} ${5 * s}`}
                />
                {(() => {
                  const lp = layout.lastPrice;
                  const bg = isWire
                    ? activeTheme.ink
                    : isBroad
                      ? lp.bullish
                        ? activeTheme.positive
                        : activeTheme.negative
                      : activeTheme.paper;
                  const fg = isWire || isBroad ? accessibleInk(bg, activeTheme) : activeTheme.ink;
                  const subFg =
                    isWire || isBroad
                      ? fg
                      : toneTextColor(activeTheme, lp.bullish ? 'positive' : 'negative');
                  return (
                    <g>
                      <rect
                        x={lp.box.x}
                        y={lp.box.y}
                        width={lp.box.width}
                        height={lp.box.height}
                        fill={bg}
                        stroke={
                          isWire ? activeTheme.ink : isRuled ? activeTheme.ink : activeTheme.accent
                        }
                        strokeWidth={(isWire ? 2.5 : 1.5) * s}
                      />
                      {lp.inHeader ? (
                        <text
                          x={lp.box.x + lp.box.width / 2}
                          y={lp.box.y + lp.box.height / 2}
                          textAnchor="middle"
                          dominantBaseline="middle"
                          fill={fg}
                          fontFamily={activeTheme.fonts.figures}
                          fontSize={lp.fontSize}
                          fontWeight={700}
                          style={{ fontVariantNumeric: 'tabular-nums' }}
                        >
                          {`${lp.priceText}  ${lp.changeText}`}
                        </text>
                      ) : (
                        <>
                          <text
                            x={lp.box.x + 12 * s}
                            y={lp.box.y + lp.fontSize * 0.95}
                            fill={fg}
                            fontFamily={activeTheme.fonts.figures}
                            fontSize={lp.fontSize}
                            fontWeight={700}
                            style={{ fontVariantNumeric: 'tabular-nums' }}
                          >
                            {lp.priceText}
                          </text>
                          <text
                            x={lp.box.x + 12 * s}
                            y={lp.box.y + lp.box.height - 10 * s}
                            fill={subFg}
                            fontFamily={activeTheme.fonts.figures}
                            fontSize={lp.subFontSize}
                            fontWeight={700}
                            style={{ fontVariantNumeric: 'tabular-nums' }}
                          >
                            {lp.changeText}
                          </text>
                        </>
                      )}
                    </g>
                  );
                })()}
              </g>
            )}
          </svg>
        );
      }}
    </Frame>
  );
};

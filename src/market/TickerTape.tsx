import React, { useId } from 'react';
import { useCurrentFrame, useVideoConfig } from 'remotion';
import { revealProgress, staggerProgress, timelineBudget } from '../core/motion';
import type { ChartBase } from '../core/types';
import { Axis } from '../frame/Axis';
import { Frame } from '../frame/Frame';
import { accessibleInk, sanitizeId, toneTextColor } from './marketTheme';
import { layoutTickerTape, type TickerItem } from './tickerTape.layout';

export interface TickerTapeProps extends ChartBase {
  items: readonly TickerItem[];
  featured?: string | number;
}

export const TickerTape: React.FC<TickerTapeProps> = ({
  items,
  featured,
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
  const clipId = `np-tt-${sanitizeId(useId())}`;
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
        const layout = layoutTickerTape({
          items,
          featured,
          width: frameLayout.plot.width,
          height: frameLayout.plot.height,
          scale: s,
        });
        const isWire = activeTheme.frame === 'block';
        const isRuled = activeTheme.frame === 'ruled';
        const isBroad = activeTheme.frame === 'top-rule';
        const leadP = revealProgress(
          frame,
          budget.enterFrame + Math.round(fps * 0.1),
          Math.round(fps * 0.35),
        );
        const sparkP = revealProgress(
          frame,
          budget.enterFrame + Math.round(fps * 0.25),
          Math.round(fps * 0.75),
        );
        const cellStart = budget.enterFrame + Math.round(fps * 0.38);
        const stagger = Math.max(2, Math.round(fps * 0.1));
        const cellDur = Math.max(10, Math.round(fps * 0.35));

        const lead = layout.lead;
        const leadTone = lead?.positive ? activeTheme.positive : activeTheme.negative;

        return (
          <svg
            width={layout.width}
            height={layout.height}
            viewBox={`0 0 ${layout.width} ${layout.height}`}
            style={{ display: 'block', overflow: 'visible' }}
          >
            {lead?.sparkRect && (
              <defs>
                <clipPath id={`${clipId}-lead`}>
                  <rect
                    x={lead.sparkRect.x - 8 * s}
                    y={lead.sparkRect.y - 12 * s}
                    width={lead.sparkRect.width * sparkP + 16 * s}
                    height={lead.sparkRect.height + 24 * s}
                  />
                </clipPath>
              </defs>
            )}

            {lead && (
              <g opacity={leadP}>
                {isBroad && (
                  <rect x={0} y={0} width={lead.rect.width} height={4 * s} fill={activeTheme.ink} />
                )}
                <text
                  x={lead.symbolBox.x}
                  y={lead.symbolBox.y + lead.symbolBox.height * 0.78}
                  fill={isWire ? activeTheme.ink : activeTheme.muted}
                  fontFamily={activeTheme.fonts.display}
                  fontSize={lead.symbolFontSize}
                  fontWeight={700}
                >
                  {lead.name}
                </text>

                {isWire && (
                  <rect
                    x={lead.priceBox.x}
                    y={lead.priceBox.y}
                    width={lead.priceBox.width + 24 * s}
                    height={lead.priceBox.height}
                    fill={activeTheme.ink}
                  />
                )}
                <text
                  x={lead.priceBox.x + (isWire ? 12 * s : 0)}
                  y={lead.priceBox.y + lead.priceBox.height * 0.8}
                  fill={isWire ? activeTheme.paper : activeTheme.ink}
                  fontFamily={activeTheme.fonts.figures}
                  fontSize={lead.priceFontSize}
                  fontWeight={700}
                  style={{ fontVariantNumeric: 'tabular-nums' }}
                >
                  {lead.priceText}
                </text>

                {/* Delta badge: in wire, up = solid black slab, down = outlined dashed box */}
                <rect
                  x={lead.deltaBox.x}
                  y={lead.deltaBox.y}
                  width={lead.deltaBox.width}
                  height={lead.deltaBox.height}
                  fill={isWire ? (lead.positive ? activeTheme.ink : activeTheme.paper) : leadTone}
                  stroke={isWire ? activeTheme.ink : undefined}
                  strokeWidth={isWire ? 3 * s : 0}
                  strokeDasharray={isWire && !lead.positive ? `${8 * s} ${4 * s}` : undefined}
                />
                <text
                  x={lead.deltaBox.x + lead.deltaBox.width / 2}
                  y={lead.deltaBox.y + lead.deltaBox.height / 2}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  fill={
                    isWire
                      ? lead.positive
                        ? activeTheme.paper
                        : activeTheme.ink
                      : accessibleInk(leadTone, activeTheme)
                  }
                  fontFamily={activeTheme.fonts.figures}
                  fontSize={lead.deltaFontSize}
                  fontWeight={700}
                  style={{ fontVariantNumeric: 'tabular-nums' }}
                >
                  {lead.deltaText}
                </text>

                {lead.sparkRect && (
                  <g>
                    <Axis
                      orientation="left"
                      ticks={lead.sparkTicks}
                      originX={lead.sparkRect.x}
                      originY={lead.sparkRect.y}
                      length={lead.sparkRect.height}
                      crossLength={lead.sparkRect.width}
                      fontSize={layout.tickFontSize}
                      theme={activeTheme}
                      progress={leadP}
                    />
                    <g clipPath={`url(#${clipId}-lead)`}>
                      <path
                        d={lead.sparkPath}
                        fill="none"
                        stroke={isWire ? activeTheme.ink : activeTheme.accent}
                        strokeWidth={(isWire ? 4.5 : 3.8) * s}
                        strokeLinecap="butt"
                      />
                      {lead.sparkEnd && (
                        <circle
                          cx={lead.sparkEnd.x}
                          cy={lead.sparkEnd.y}
                          r={6 * s}
                          fill={isWire ? activeTheme.ink : activeTheme.accent}
                          stroke={activeTheme.paper}
                          strokeWidth={2 * s}
                        />
                      )}
                    </g>
                  </g>
                )}

                {layout.cells.length > 0 && (
                  <g>
                    <line
                      x1={0}
                      y1={lead.rect.height + 10 * s}
                      x2={layout.width}
                      y2={lead.rect.height + 10 * s}
                      stroke={isWire ? activeTheme.ink : activeTheme.rule}
                      strokeWidth={(isWire ? 3 : 1.5) * s}
                    />
                    {isRuled && (
                      <line
                        x1={0}
                        y1={lead.rect.height + 15 * s}
                        x2={layout.width}
                        y2={lead.rect.height + 15 * s}
                        stroke={activeTheme.rule}
                        strokeWidth={1}
                      />
                    )}
                  </g>
                )}
              </g>
            )}

            {layout.cells.map((cell) => {
              const p = staggerProgress(frame, cell.index, {
                startFrame: cellStart,
                staggerFrames: stagger,
                durationFrames: cellDur,
              });
              const tone = toneTextColor(activeTheme, cell.positive ? 'positive' : 'negative');
              const shift = (1 - p) * 10 * s;

              return (
                <g key={cell.symbol} opacity={p} transform={`translate(0, ${shift.toFixed(1)})`}>
                  <rect
                    x={cell.rect.x}
                    y={cell.rect.y}
                    width={cell.rect.width}
                    height={cell.rect.height}
                    fill="none"
                    stroke={isWire ? activeTheme.ink : activeTheme.rule}
                    strokeWidth={(isWire ? 2.5 : 1.25) * s}
                  />
                  <text
                    x={cell.symbolBox.x}
                    y={cell.symbolBox.y + cell.symbolBox.height / 2}
                    dominantBaseline="middle"
                    fill={activeTheme.ink}
                    fontFamily={activeTheme.fonts.display}
                    fontSize={cell.fontSize}
                    fontWeight={700}
                  >
                    {cell.symbol}
                  </text>
                  {isWire && (
                    <rect
                      x={cell.deltaBox.x}
                      y={cell.deltaBox.y}
                      width={cell.deltaBox.width}
                      height={cell.deltaBox.height}
                      fill={cell.positive ? activeTheme.ink : activeTheme.paper}
                      stroke={activeTheme.ink}
                      strokeWidth={2 * s}
                      strokeDasharray={cell.positive ? undefined : `${5 * s} ${3 * s}`}
                    />
                  )}
                  <text
                    x={
                      isWire
                        ? cell.deltaBox.x + cell.deltaBox.width / 2
                        : cell.deltaBox.x + cell.deltaBox.width
                    }
                    y={cell.deltaBox.y + cell.deltaBox.height / 2}
                    textAnchor={isWire ? 'middle' : 'end'}
                    dominantBaseline="middle"
                    fill={isWire ? (cell.positive ? activeTheme.paper : activeTheme.ink) : tone}
                    fontFamily={activeTheme.fonts.figures}
                    fontSize={cell.fontSize}
                    fontWeight={700}
                    style={{ fontVariantNumeric: 'tabular-nums' }}
                  >
                    {cell.deltaText}
                  </text>
                  <text
                    x={cell.priceBox.x}
                    y={cell.priceBox.y + cell.priceBox.height / 2}
                    dominantBaseline="middle"
                    fill={activeTheme.ink}
                    fontFamily={activeTheme.fonts.figures}
                    fontSize={cell.fontSize}
                    fontWeight={700}
                    style={{ fontVariantNumeric: 'tabular-nums' }}
                  >
                    {cell.priceText}
                  </text>
                  {cell.sparkRect && cell.sparkPath && (
                    <path
                      d={cell.sparkPath}
                      fill="none"
                      stroke={
                        isWire
                          ? activeTheme.ink
                          : cell.positive
                            ? activeTheme.positive
                            : activeTheme.negative
                      }
                      strokeWidth={(isWire ? 2.8 : 2.2) * s}
                      strokeDasharray={isWire && !cell.positive ? `${6 * s} ${4 * s}` : undefined}
                    />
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

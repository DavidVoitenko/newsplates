import React, { useId } from 'react';
import { useCurrentFrame, useVideoConfig } from 'remotion';
import { revealProgress, staggerProgress, timelineBudget } from '../core/motion';
import type { ChartBase } from '../core/types';
import { Frame } from '../frame/Frame';
import { HatchDefs, accessibleInk, sanitizeId, toneTextColor } from './marketTheme';
import { layoutOrderBook, type OrderBookLevel } from './orderBook.layout';

export interface OrderBookProps extends ChartBase {
  bids: readonly OrderBookLevel[];
  asks: readonly OrderBookLevel[];
  pricePrefix?: string;
  priceDecimals?: number;
  sizeDecimals?: number;
  compactSize?: boolean;
  unit?: string;
}

export const OrderBook: React.FC<OrderBookProps> = ({
  bids,
  asks,
  pricePrefix,
  priceDecimals,
  sizeDecimals,
  compactSize,
  unit,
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
  const patId = `np-ob-${sanitizeId(useId())}`;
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
        const layout = layoutOrderBook({
          bids,
          asks,
          width: frameLayout.plot.width,
          height: frameLayout.plot.height,
          scale: s,
          pricePrefix,
          priceDecimals,
          sizeDecimals,
          compactSize,
          unit,
        });
        const isWire = activeTheme.frame === 'block';
        const isRuled = activeTheme.frame === 'ruled';
        const isNight = activeTheme.frame === 'hairline';
        const headP = revealProgress(
          frame,
          budget.enterFrame + Math.round(fps * 0.1),
          Math.round(fps * 0.35),
        );
        const rowStart = budget.enterFrame + Math.round(fps * 0.25);
        const stagger = Math.max(2, Math.round(fps * 0.08));
        const grow = Math.max(10, Math.round(fps * 0.45));

        const bidFill = isWire ? activeTheme.ink : activeTheme.positive;
        const askFill = isWire ? `url(#${patId}-hatch)` : activeTheme.negative;
        const bidWing = layout.bidWingWidth * headP;
        const askWing = (layout.pressureBar.width - layout.bidWingWidth) * headP;
        const balanceX = layout.pressureBar.x + layout.bidWingWidth * headP;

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

            {/* Pressure summary strip */}
            <g opacity={headP}>
              <text
                x={layout.bidHeaderBox.x}
                y={layout.bidHeaderBox.y + layout.bidHeaderBox.height * 0.78}
                fill={toneTextColor(activeTheme, 'positive')}
                fontFamily={activeTheme.fonts.figures}
                fontSize={layout.fontSize}
                fontWeight={700}
                style={{ fontVariantNumeric: 'tabular-nums' }}
              >
                {layout.bidHeaderText}
              </text>
              <text
                x={layout.askHeaderBox.x + layout.askHeaderBox.width}
                y={layout.askHeaderBox.y + layout.askHeaderBox.height * 0.78}
                textAnchor="end"
                fill={toneTextColor(activeTheme, 'negative')}
                fontFamily={activeTheme.fonts.figures}
                fontSize={layout.fontSize}
                fontWeight={700}
                style={{ fontVariantNumeric: 'tabular-nums' }}
              >
                {layout.askHeaderText}
              </text>
              {!layout.dividerRect && (
                <text
                  x={layout.spreadBox.x + layout.spreadBox.width / 2}
                  y={layout.spreadBox.y + layout.spreadBox.height * 0.78}
                  textAnchor="middle"
                  fill={isWire ? activeTheme.ink : activeTheme.muted}
                  fontFamily={activeTheme.fonts.figures}
                  fontSize={layout.fontSize}
                  fontWeight={isWire ? 700 : 600}
                  style={{ fontVariantNumeric: 'tabular-nums' }}
                >
                  {layout.spreadText}
                </text>
              )}

              <rect
                x={layout.pressureBar.x}
                y={layout.pressureBar.y}
                width={bidWing}
                height={layout.pressureBar.height}
                fill={bidFill}
              />
              <rect
                x={layout.pressureBar.x + layout.pressureBar.width - askWing}
                y={layout.pressureBar.y}
                width={askWing}
                height={layout.pressureBar.height}
                fill={askFill}
              />
              <rect
                x={layout.pressureBar.x}
                y={layout.pressureBar.y}
                width={layout.pressureBar.width}
                height={layout.pressureBar.height}
                fill="none"
                stroke={isWire ? activeTheme.ink : activeTheme.rule}
                strokeWidth={(isWire ? 3 : 1.5) * s}
              />
              {/* 50% midpoint notch & actual balance marker */}
              <line
                x1={layout.pressureBar.x + layout.pressureBar.width / 2}
                y1={layout.pressureBar.y - 5 * s}
                x2={layout.pressureBar.x + layout.pressureBar.width / 2}
                y2={layout.pressureBar.y + layout.pressureBar.height + 5 * s}
                stroke={activeTheme.ink}
                strokeWidth={1.5 * s}
                strokeDasharray={`${4 * s} ${3 * s}`}
              />
              <polygon
                points={`${balanceX},${layout.pressureBar.y - 2 * s} ${balanceX - 8 * s},${layout.pressureBar.y - 12 * s} ${balanceX + 8 * s},${layout.pressureBar.y - 12 * s}`}
                fill={isNight ? activeTheme.accent : activeTheme.ink}
              />
            </g>

            {/* Center seam in mirrored mode or spread divider in stacked mode */}
            {layout.mirrored ? (
              <line
                x1={layout.seamX}
                y1={layout.pressureBar.y + layout.pressureBar.height + 16 * s}
                x2={layout.seamX}
                y2={layout.height}
                stroke={isWire ? activeTheme.ink : activeTheme.rule}
                strokeWidth={(isWire ? 4 : isRuled ? 2 : 1.5) * s}
                opacity={headP}
              />
            ) : (
              layout.dividerRect && (
                <g opacity={headP}>
                  <rect
                    x={layout.dividerRect.x}
                    y={layout.dividerRect.y}
                    width={layout.dividerRect.width}
                    height={layout.dividerRect.height}
                    fill={isWire ? activeTheme.ink : 'none'}
                    stroke={isWire ? activeTheme.ink : activeTheme.rule}
                    strokeWidth={(isWire ? 2.5 : 1.5) * s}
                  />
                  <text
                    x={layout.dividerRect.x + layout.dividerRect.width / 2}
                    y={layout.dividerRect.y + layout.dividerRect.height / 2}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    fill={isWire ? activeTheme.paper : activeTheme.ink}
                    fontFamily={activeTheme.fonts.figures}
                    fontSize={layout.fontSize}
                    fontWeight={700}
                    style={{ fontVariantNumeric: 'tabular-nums' }}
                  >
                    {layout.spreadText}
                  </text>
                </g>
              )
            )}

            {/* Depth ladder rows */}
            {layout.rows.map((row) => {
              const p = staggerProgress(frame, row.index, {
                startFrame: rowStart,
                staggerFrames: stagger,
                durationFrames: grow,
              });
              const curW = row.barRect.width * p;
              const curX =
                layout.mirrored && row.side === 'bid'
                  ? row.barRect.x + row.barRect.width - curW
                  : row.barRect.x;
              const solidColor = row.side === 'bid' ? activeTheme.positive : activeTheme.negative;
              const fill = isWire
                ? row.side === 'bid'
                  ? activeTheme.ink
                  : `url(#${patId}-hatch)`
                : solidColor;
              const sizeInk = row.sizeInside
                ? isWire
                  ? row.side === 'bid'
                    ? activeTheme.paper
                    : activeTheme.ink
                  : accessibleInk(solidColor, activeTheme)
                : activeTheme.ink;
              const textY = row.barRect.y + row.barRect.height / 2;
              const priceX =
                row.priceAnchor === 'end' ? row.priceBox.x + row.priceBox.width : row.priceBox.x;
              const sizeX =
                row.sizeAnchor === 'end' ? row.sizeBox.x + row.sizeBox.width : row.sizeBox.x;
              const labelOp = revealProgress(p, 0.25, 0.6);

              return (
                <g key={`${row.side}-${row.index}`}>
                  {isRuled && (
                    <line
                      x1={0}
                      y1={row.barRect.y + row.barRect.height + 3 * s}
                      x2={layout.width}
                      y2={row.barRect.y + row.barRect.height + 3 * s}
                      stroke={activeTheme.rule}
                      strokeWidth={1}
                      opacity={0.55 * headP}
                    />
                  )}
                  <rect
                    x={curX}
                    y={row.barRect.y}
                    width={curW}
                    height={row.barRect.height}
                    fill={fill}
                    stroke={isWire ? activeTheme.ink : isNight ? activeTheme.rule : undefined}
                    strokeWidth={isWire ? 2 * s : isNight ? 1 : 0}
                    opacity={isWire ? 1 : 0.85}
                  />
                  {isWire && row.sizeInside && row.side === 'ask' && (
                    <rect
                      x={row.sizeBox.x - 4 * s}
                      y={row.sizeBox.y}
                      width={row.sizeBox.width + 8 * s}
                      height={row.sizeBox.height}
                      fill={activeTheme.paper}
                      opacity={labelOp}
                    />
                  )}
                  <text
                    x={priceX}
                    y={textY}
                    textAnchor={row.priceAnchor}
                    dominantBaseline="middle"
                    fill={toneTextColor(activeTheme, row.side === 'bid' ? 'positive' : 'negative')}
                    fontFamily={activeTheme.fonts.figures}
                    fontSize={layout.fontSize}
                    fontWeight={700}
                    opacity={labelOp}
                    style={{ fontVariantNumeric: 'tabular-nums' }}
                  >
                    {row.priceText}
                  </text>
                  <text
                    x={sizeX}
                    y={textY}
                    textAnchor={row.sizeAnchor}
                    dominantBaseline="middle"
                    fill={sizeInk}
                    fontFamily={activeTheme.fonts.figures}
                    fontSize={layout.fontSize}
                    fontWeight={700}
                    opacity={labelOp}
                    style={{ fontVariantNumeric: 'tabular-nums' }}
                  >
                    {row.sizeText}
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

import React, { useId } from 'react';
import { useCurrentFrame, useVideoConfig } from 'remotion';
import { revealProgress, staggerProgress, timelineBudget } from '../core/motion';
import type { ChartBase } from '../core/types';
import { Frame } from '../frame/Frame';
import { WirePatternDefs, pickTextOnPaper } from './palette';
import { layoutWaffle, resolveWaffleGroupStyles, type WaffleItem } from './Waffle.layout';

export interface WaffleProps extends ChartBase {
  data: readonly WaffleItem[];
  columns?: number;
  rows?: number;
  highlight?: string | number;
  prefix?: string;
  suffix?: string;
  decimals?: number;
  compact?: boolean;
  showCount?: boolean;
  formatValue?: (value: number) => string;
}

export const Waffle: React.FC<WaffleProps> = ({
  data,
  columns = 10,
  rows = 10,
  highlight,
  prefix,
  suffix,
  decimals,
  compact,
  showCount = false,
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
  const idBase = `np-waffle-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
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
        const layout = layoutWaffle({
          data,
          width: frameLayout.plot.width,
          height: frameLayout.plot.height,
          scale: frameLayout.scale,
          columns,
          rows,
          highlight,
          prefix,
          suffix,
          decimals,
          compact,
          showCount,
          formatValue,
        });
        const s = frameLayout.scale;
        const isBlock = activeTheme.frame === 'block';
        const isRuled = activeTheme.frame === 'ruled';
        const isHairline = activeTheme.frame === 'hairline';
        const start = budget.enterFrame + Math.round(fps * 0.14);
        const cellStep = Math.max(16, Math.round(fps * 0.95)) / Math.max(1, layout.cells.length);
        const cellDur = Math.max(4, Math.round(fps * 0.18));
        const groupStyles = resolveWaffleGroupStyles(layout.groups, activeTheme, idBase);
        const cellStroke =
          isBlock || isRuled ? activeTheme.ink : isHairline ? activeTheme.paper : undefined;

        return (
          <svg
            width={layout.width}
            height={layout.height}
            viewBox={`0 0 ${layout.width} ${layout.height}`}
            style={{ display: 'block', overflow: 'visible' }}
          >
            <defs>
              <WirePatternDefs prefix={idBase} theme={activeTheme} scale={s} />
            </defs>

            {(isBlock || isHairline || isRuled) && layout.cells.length > 0 && (
              <rect
                x={layout.gridRect.x - 6 * s}
                y={layout.gridRect.y - 6 * s}
                width={layout.gridRect.width + 12 * s}
                height={layout.gridRect.height + 12 * s}
                fill="none"
                stroke={isBlock || isRuled ? activeTheme.ink : activeTheme.rule}
                strokeWidth={isBlock ? 3.5 * s : isRuled ? 1.5 * s : 1}
              />
            )}

            {layout.cells.map((cell) => {
              const p = revealProgress(frame, start + cell.index * cellStep, cellDur);
              const gs = groupStyles[cell.groupIndex];
              const curH = cell.rect.height * p;
              return (
                <rect
                  key={cell.index}
                  x={cell.rect.x}
                  y={cell.rect.y + cell.rect.height - curH}
                  width={cell.rect.width}
                  height={curH}
                  fill={gs.fill}
                  stroke={cellStroke}
                  strokeWidth={isBlock ? 2 * s : isRuled || isHairline ? 1 : 0}
                />
              );
            })}

            {layout.groups.map((g, gi) => {
              const p = staggerProgress(frame, gi, {
                startFrame: start + Math.round(fps * 0.25),
                staggerFrames: Math.max(3, Math.round(fps * 0.1)),
                durationFrames: Math.round(fps * 0.3),
              });
              const gs = groupStyles[gi];
              const cy = g.box.y + g.box.height / 2;
              const sw = Math.round(20 * s);
              const figColor = pickTextOnPaper(
                g.neutral ? activeTheme.muted : g.highlighted ? activeTheme.accent : gs.rawColor,
                activeTheme,
              );
              const textX = g.box.x + (isBlock || isRuled ? sw + 12 * s : 16 * s);

              return (
                <g key={`${g.index}-${g.label}`} opacity={p}>
                  {!layout.stacked && (
                    <line
                      x1={layout.gridRect.x + layout.gridRect.width + 8 * s}
                      y1={g.anchorY}
                      x2={g.box.x - 10 * s}
                      y2={cy}
                      stroke={isBlock ? activeTheme.ink : activeTheme.rule}
                      strokeWidth={(isBlock ? 2 : 1.2) * s}
                      strokeDasharray={isHairline ? '3 4' : undefined}
                    />
                  )}
                  {isBlock || isRuled ? (
                    <rect
                      x={g.box.x}
                      y={cy - sw / 2}
                      width={sw}
                      height={sw}
                      fill={gs.swatchFill}
                      stroke={activeTheme.ink}
                      strokeWidth={(isBlock ? 2.2 : 1.2) * s}
                    />
                  ) : (
                    <rect
                      x={g.box.x}
                      y={g.box.y + 4 * s}
                      width={Math.max(4, 6 * s)}
                      height={Math.max(16, g.box.height - 8 * s)}
                      fill={gs.fill}
                    />
                  )}
                  <text
                    x={textX}
                    y={cy}
                    dominantBaseline="middle"
                    fill={activeTheme.ink}
                    fontFamily={activeTheme.fonts.text}
                    fontSize={g.labelFontSize}
                    fontWeight={g.highlighted || isBlock ? 700 : 600}
                  >
                    {g.labelText}
                  </text>
                  <text
                    x={g.box.x + g.box.width}
                    y={cy}
                    textAnchor="end"
                    dominantBaseline="middle"
                    fill={figColor}
                    fontFamily={activeTheme.fonts.figures}
                    fontSize={g.figureFontSize}
                    fontWeight={700}
                    style={{ fontVariantNumeric: 'tabular-nums' }}
                  >
                    {g.figureText}
                  </text>
                  {(isRuled || isBlock) && (
                    <line
                      x1={g.box.x}
                      y1={g.box.y + g.box.height}
                      x2={g.box.x + g.box.width}
                      y2={g.box.y + g.box.height}
                      stroke={isBlock ? activeTheme.ink : activeTheme.rule}
                      strokeWidth={isBlock ? 2 * s : 1}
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

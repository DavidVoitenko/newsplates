import React, { useId } from 'react';
import { useCurrentFrame, useVideoConfig } from 'remotion';
import { revealProgress, staggerProgress, timelineBudget } from '../core/motion';
import { measureTextWidth } from '../core/text';
import type { ChartBase } from '../core/types';
import { Frame } from '../frame/Frame';
import { WirePatternDefs, pickTextOnPaper, resolveSeriesStyle } from './palette';
import { layoutTreemap, type TreemapItem } from './Treemap.layout';

export interface TreemapProps extends ChartBase {
  data: readonly TreemapItem[];
  highlight?: string | number;
  prefix?: string;
  suffix?: string;
  decimals?: number;
  compact?: boolean;
  showPercent?: boolean;
  formatValue?: (value: number) => string;
}

export const Treemap: React.FC<TreemapProps> = ({
  data,
  highlight,
  prefix,
  suffix,
  decimals,
  compact,
  showPercent = false,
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
  const prefixId = `np-tree-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`;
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
        const layout = layoutTreemap({
          data,
          width: frameLayout.plot.width,
          height: frameLayout.plot.height,
          scale: frameLayout.scale,
          highlight,
          prefix,
          suffix,
          decimals,
          compact,
          showPercent,
          formatValue,
        });
        const s = frameLayout.scale;
        const isBlock = activeTheme.frame === 'block';
        const isRuled = activeTheme.frame === 'ruled';
        const isHairline = activeTheme.frame === 'hairline';
        const hasHighlight = layout.tiles.some((t) => t.highlighted);
        const start = budget.enterFrame + Math.round(fps * 0.16);
        const stagger = Math.max(
          2,
          Math.min(5, Math.round((fps * 0.65) / Math.max(1, layout.tiles.length))),
        );
        const grow = Math.max(10, Math.round(fps * 0.45));
        const styleByIndex = new Map(
          layout.tiles.map((t, order) => [
            t.index,
            resolveSeriesStyle(order, t.highlighted, hasHighlight, t.color, activeTheme, prefixId),
          ]),
        );

        return (
          <svg
            width={layout.width}
            height={layout.height}
            viewBox={`0 0 ${layout.width} ${layout.height}`}
            style={{ display: 'block', overflow: 'visible' }}
          >
            <defs>
              <WirePatternDefs prefix={prefixId} theme={activeTheme} scale={s} />
            </defs>

            {layout.tiles.map((tile, order) => {
              const p = staggerProgress(frame, order, {
                startFrame: start,
                staggerFrames: stagger,
                durationFrames: grow,
              });
              const textOpacity = revealProgress(p, 0.3, 0.65);
              const tileStyle = styleByIndex.get(tile.index)!;
              const seam = isBlock ? 3.5 * s : isRuled ? 2 * s : isHairline ? 1.5 * s : 3 * s;
              const strokeCol = isBlock
                ? activeTheme.ink
                : isRuled
                  ? activeTheme.ink
                  : isHairline
                    ? activeTheme.rule
                    : activeTheme.paper;
              const curH = tile.rect.height * p;
              const curY = tile.rect.y + tile.rect.height - curH;
              const padX = Math.round(14 * s);
              const padY = Math.round(12 * s);
              const tx = tile.rect.x + padX;
              const ty = tile.rect.y + padY;
              const lineH = tile.labelFontSize * 1.12;
              const valY = isRuled
                ? tile.rect.y + tile.rect.height - padY - tile.valueFontSize * 0.15
                : ty +
                  tile.labelLines.length * lineH +
                  Math.round(6 * s) +
                  tile.valueFontSize * 0.85;
              const labelW = tile.labelLines.reduce(
                (m, l) => Math.max(m, measureTextWidth(l, tile.labelFontSize, 'text')),
                0,
              );
              const valW =
                tile.labelMode === 'full'
                  ? measureTextWidth(tile.valueText, tile.valueFontSize, 'figures')
                  : 0;
              const plateW = Math.min(
                tile.rect.width - padX * 1.4,
                Math.max(labelW, valW) + Math.round(16 * s),
              );
              const plateH = Math.min(
                tile.rect.height - padY * 1.4,
                tile.labelLines.length * lineH +
                  (tile.labelMode === 'full' ? tile.valueFontSize * 1.15 + 8 * s : 0) +
                  Math.round(12 * s),
              );

              return (
                <g key={`${tile.index}-${tile.label}`}>
                  <rect
                    x={tile.rect.x}
                    y={curY}
                    width={tile.rect.width}
                    height={curH}
                    fill={tileStyle.fill}
                    stroke={strokeCol}
                    strokeWidth={seam}
                  />
                  {isHairline && curH > 6 * s && (
                    <rect
                      x={tile.rect.x + seam}
                      y={curY + seam}
                      width={Math.max(0, tile.rect.width - seam * 2)}
                      height={Math.max(2, 3 * s)}
                      fill={tileStyle.rawColor}
                    />
                  )}
                  {tile.labelMode !== 'callout' && (
                    <g opacity={textOpacity}>
                      {isBlock && tileStyle.isPattern && (
                        <rect
                          x={tx - Math.round(6 * s)}
                          y={ty - Math.round(4 * s)}
                          width={plateW}
                          height={plateH}
                          fill={activeTheme.paper}
                          stroke={activeTheme.ink}
                          strokeWidth={Math.max(2, 2.5 * s)}
                        />
                      )}
                      {tile.labelLines.map((line, li) => (
                        <text
                          key={li}
                          x={tx}
                          y={ty + (li + 0.85) * lineH}
                          fill={tileStyle.ink}
                          fontFamily={activeTheme.fonts.text}
                          fontSize={tile.labelFontSize}
                          fontWeight={tile.highlighted || isBlock ? 700 : 600}
                        >
                          {line}
                        </text>
                      ))}
                      {tile.labelMode === 'full' && (
                        <>
                          {isRuled && tile.rect.height > 120 * s && (
                            <line
                              x1={tx}
                              y1={valY - tile.valueFontSize * 1.1}
                              x2={tile.rect.x + tile.rect.width - padX}
                              y2={valY - tile.valueFontSize * 1.1}
                              stroke={tileStyle.ink}
                              strokeWidth={1}
                              opacity={0.45}
                            />
                          )}
                          <text
                            x={isRuled ? tile.rect.x + tile.rect.width - padX : tx}
                            y={valY}
                            textAnchor={isRuled ? 'end' : 'start'}
                            fill={tileStyle.ink}
                            fontFamily={activeTheme.fonts.figures}
                            fontSize={tile.valueFontSize}
                            fontWeight={700}
                            style={{ fontVariantNumeric: 'tabular-nums' }}
                          >
                            {tile.valueText}
                          </text>
                        </>
                      )}
                    </g>
                  )}
                </g>
              );
            })}

            {isRuled && layout.tiles.length > 0 && (
              <rect
                x={layout.mapRect.x}
                y={layout.mapRect.y}
                width={layout.mapRect.width}
                height={layout.mapRect.height}
                fill="none"
                stroke={activeTheme.ink}
                strokeWidth={Math.max(2, 2.5 * s)}
              />
            )}

            {layout.callouts.map((c) => {
              const tileStyle = styleByIndex.get(c.tileIndex);
              const callP = revealProgress(
                frame,
                start + Math.round(fps * 0.45),
                Math.round(fps * 0.3),
              );
              const sw = Math.round(16 * s);
              return (
                <g key={c.tileIndex} opacity={callP}>
                  <rect
                    x={c.box.x}
                    y={c.box.y + (c.box.height - sw) / 2}
                    width={sw}
                    height={sw}
                    fill={tileStyle?.swatchFill ?? activeTheme.ink}
                    stroke={isBlock ? activeTheme.ink : undefined}
                    strokeWidth={isBlock ? 2 : 0}
                  />
                  <text
                    x={c.box.x + sw + Math.round(8 * s)}
                    y={c.box.y + c.box.height / 2}
                    dominantBaseline="middle"
                    fill={pickTextOnPaper(activeTheme.ink, activeTheme)}
                    fontFamily={activeTheme.fonts.text}
                    fontSize={c.fontSize}
                    fontWeight={isBlock ? 700 : 500}
                  >
                    {`${c.label} ${c.valueText}`}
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

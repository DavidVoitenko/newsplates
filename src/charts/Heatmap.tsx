import React, { useId } from 'react';
import { useCurrentFrame, useVideoConfig } from 'remotion';
import { revealProgress, staggerProgress, timelineBudget } from '../core/motion';
import type { ChartBase } from '../core/types';
import { Frame } from '../frame/Frame';
import { layoutHeatmap, type HeatmapPattern, type HeatmapRow } from './heatmap.layout';

export interface HeatmapProps extends ChartBase {
  columns: readonly string[];
  rows: readonly HeatmapRow[];
  mode?: 'auto' | 'sequential' | 'diverging';
  showValues?: boolean;
  prefix?: string;
  suffix?: string;
  decimals?: number;
  signed?: boolean;
  compact?: boolean;
}

const patternFill = (uid: string, pattern: HeatmapPattern, fallback: string): string => {
  if (pattern === 'none' || pattern === 'solid') return fallback;
  return `url(#${uid}-${pattern})`;
};

export const Heatmap: React.FC<HeatmapProps> = ({
  columns,
  rows,
  mode = 'auto',
  showValues = true,
  prefix,
  suffix,
  decimals,
  signed,
  compact,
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
  const uid = `np-heat-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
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
        const layout = layoutHeatmap({
          columns,
          rows,
          width: frameLayout.plot.width,
          height: frameLayout.plot.height,
          scale: frameLayout.scale,
          theme: activeTheme,
          mode,
          showValues,
          prefix,
          suffix,
          decimals,
          signed,
          compact,
        });
        const s = frameLayout.scale;
        const isBlock = activeTheme.frame === 'block';
        const isRuled = activeTheme.frame === 'ruled';
        const isHairline = activeTheme.frame === 'hairline';
        const headP = revealProgress(
          frame,
          budget.enterFrame + Math.round(fps * 0.08),
          Math.round(fps * 0.28),
        );
        const cellStart = budget.enterFrame + Math.round(fps * 0.2);
        const maxDiag = Math.max(1, rows.length + columns.length - 2);
        const diagStagger = Math.max(1, Math.min(3, Math.round((fps * 0.7) / maxDiag)));
        const cellDur = Math.max(8, Math.round(fps * 0.3));
        const swatchW = layout.legendRect.width / Math.max(1, layout.swatches.length);

        return (
          <svg
            width={layout.width}
            height={layout.height}
            viewBox={`0 0 ${layout.width} ${layout.height}`}
            style={{ display: 'block', overflow: 'visible' }}
          >
            <defs>
              <pattern
                id={`${uid}-dots`}
                width={9 * s}
                height={9 * s}
                patternUnits="userSpaceOnUse"
              >
                <rect width={9 * s} height={9 * s} fill={activeTheme.paper} />
                <circle cx={4.5 * s} cy={4.5 * s} r={1.8 * s} fill={activeTheme.ink} />
              </pattern>
              <pattern
                id={`${uid}-hatch-pos`}
                width={9 * s}
                height={9 * s}
                patternUnits="userSpaceOnUse"
                patternTransform="rotate(45)"
              >
                <rect width={9 * s} height={9 * s} fill={activeTheme.paper} />
                <line
                  x1={0}
                  y1={0}
                  x2={0}
                  y2={9 * s}
                  stroke={activeTheme.ink}
                  strokeWidth={2.8 * s}
                />
              </pattern>
              <pattern
                id={`${uid}-hatch-neg`}
                width={9 * s}
                height={9 * s}
                patternUnits="userSpaceOnUse"
                patternTransform="rotate(-45)"
              >
                <rect width={9 * s} height={9 * s} fill={activeTheme.paper} />
                <line
                  x1={0}
                  y1={0}
                  x2={0}
                  y2={9 * s}
                  stroke={activeTheme.ink}
                  strokeWidth={2.8 * s}
                />
              </pattern>
              <pattern
                id={`${uid}-crosshatch`}
                width={9 * s}
                height={9 * s}
                patternUnits="userSpaceOnUse"
              >
                <rect width={9 * s} height={9 * s} fill={activeTheme.paper} />
                <path
                  d={`M 0 0 L ${9 * s} ${9 * s} M ${9 * s} 0 L 0 ${9 * s}`}
                  stroke={activeTheme.ink}
                  strokeWidth={2.2 * s}
                />
              </pattern>
            </defs>

            {/* Stepped proportional scale legend */}
            <g opacity={headP}>
              {layout.swatches.map((sw, idx) => (
                <rect
                  key={idx}
                  x={layout.legendRect.x + idx * swatchW}
                  y={layout.legendRect.y}
                  width={swatchW}
                  height={layout.legendRect.height}
                  fill={patternFill(uid, sw.pattern, sw.fill)}
                  stroke={isBlock ? activeTheme.ink : activeTheme.rule}
                  strokeWidth={isBlock ? 2 * s : 1}
                />
              ))}
              {layout.legendTicks.map((tick, idx) => (
                <text
                  key={idx}
                  x={
                    idx === 0
                      ? tick.box.x
                      : idx === layout.legendTicks.length - 1
                        ? tick.box.x + tick.box.width
                        : tick.box.x + tick.box.width / 2
                  }
                  y={tick.box.y + tick.box.height * 0.78}
                  textAnchor={
                    idx === 0 ? 'start' : idx === layout.legendTicks.length - 1 ? 'end' : 'middle'
                  }
                  fill={isBlock ? activeTheme.ink : activeTheme.muted}
                  fontFamily={activeTheme.fonts.figures}
                  fontSize={layout.headerFontSize}
                  fontWeight={isBlock ? 700 : 500}
                  style={{ fontVariantNumeric: 'tabular-nums' }}
                >
                  {tick.label}
                </text>
              ))}
            </g>

            {/* Column headers (solid banner in wire, ruled header in broadsheet/ledger) */}
            <g opacity={headP}>
              {isBlock && (
                <rect
                  x={layout.gridRect.x}
                  y={layout.gridRect.y - Math.round(40 * s)}
                  width={layout.gridRect.width}
                  height={Math.round(40 * s)}
                  fill={activeTheme.ink}
                />
              )}
              {!isBlock && (
                <line
                  x1={0}
                  y1={layout.gridRect.y - 3 * s}
                  x2={layout.width}
                  y2={layout.gridRect.y - 3 * s}
                  stroke={activeTheme.ink}
                  strokeWidth={(isHairline ? 1 : 2) * s}
                />
              )}
              {layout.colHeaders.map((hdr) => (
                <text
                  key={hdr.index}
                  x={hdr.box.x + hdr.box.width / 2}
                  y={hdr.box.y + hdr.box.height * 0.56}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  fill={isBlock ? activeTheme.paper : activeTheme.ink}
                  fontFamily={activeTheme.fonts.figures}
                  fontSize={layout.headerFontSize}
                  fontWeight={700}
                  style={{ fontVariantNumeric: 'tabular-nums' }}
                >
                  {hdr.label}
                </text>
              ))}
            </g>

            {/* Row labels & ledger divider */}
            <g opacity={headP}>
              {isRuled && layout.gridRect.x > 8 * s && (
                <>
                  <line
                    x1={layout.gridRect.x - 8 * s}
                    y1={layout.gridRect.y}
                    x2={layout.gridRect.x - 8 * s}
                    y2={layout.gridRect.y + layout.gridRect.height}
                    stroke={activeTheme.ink}
                    strokeWidth={1.5}
                  />
                  <line
                    x1={layout.gridRect.x - 4 * s}
                    y1={layout.gridRect.y}
                    x2={layout.gridRect.x - 4 * s}
                    y2={layout.gridRect.y + layout.gridRect.height}
                    stroke={activeTheme.rule}
                    strokeWidth={1}
                  />
                </>
              )}
              {layout.rowHeaders.map((hdr) => (
                <text
                  key={hdr.index}
                  x={hdr.box.x + hdr.box.width - 8 * s}
                  y={hdr.box.y + hdr.box.height / 2}
                  textAnchor="end"
                  dominantBaseline="middle"
                  fill={activeTheme.ink}
                  fontFamily={isRuled ? activeTheme.fonts.figures : activeTheme.fonts.text}
                  fontSize={layout.headerFontSize}
                  fontWeight={700}
                >
                  {hdr.label}
                </text>
              ))}
            </g>

            {/* Matrix cells */}
            {layout.cells.map((cell) => {
              const p = staggerProgress(frame, cell.rowIndex + cell.colIndex, {
                startFrame: cellStart,
                staggerFrames: diagStagger,
                durationFrames: cellDur,
              });
              const fill = patternFill(uid, cell.swatch.pattern, cell.swatch.fill);
              const stroke = isBlock
                ? activeTheme.ink
                : isHairline
                  ? activeTheme.rule
                  : isRuled
                    ? activeTheme.rule
                    : undefined;
              const strokeW = isBlock ? 2.5 * s : isHairline || isRuled ? 1 : 0;
              const badgePadX = Math.round(6 * s);
              const badgeW = Math.min(
                cell.rect.width - 6 * s,
                cell.text.length * layout.cellFontSize * 0.66 + badgePadX * 2,
              );
              const badgeH = Math.min(cell.rect.height - 6 * s, layout.cellFontSize * 1.15);

              return (
                <g key={`${cell.rowIndex}-${cell.colIndex}`} opacity={p}>
                  <rect
                    x={cell.rect.x}
                    y={cell.rect.y}
                    width={cell.rect.width}
                    height={cell.rect.height}
                    fill={fill}
                    stroke={stroke}
                    strokeWidth={strokeW}
                  />
                  {isBlock && cell.swatch.insetBorder && cell.value !== null && (
                    <rect
                      x={cell.rect.x + 4 * s}
                      y={cell.rect.y + 4 * s}
                      width={Math.max(2, cell.rect.width - 8 * s)}
                      height={Math.max(2, cell.rect.height - 8 * s)}
                      fill="none"
                      stroke={cell.swatch.pattern === 'solid' ? activeTheme.paper : activeTheme.ink}
                      strokeWidth={1.6 * s}
                      strokeDasharray={`${4 * s} ${3 * s}`}
                    />
                  )}
                  {cell.showText && (
                    <>
                      {cell.swatch.badgeFill && (
                        <rect
                          x={cell.rect.x + (cell.rect.width - badgeW) / 2}
                          y={cell.rect.y + (cell.rect.height - badgeH) / 2}
                          width={badgeW}
                          height={badgeH}
                          fill={cell.swatch.badgeFill}
                        />
                      )}
                      <text
                        x={cell.rect.x + cell.rect.width / 2}
                        y={cell.rect.y + cell.rect.height / 2}
                        textAnchor="middle"
                        dominantBaseline="middle"
                        fill={cell.swatch.textColor}
                        fontFamily={activeTheme.fonts.figures}
                        fontSize={layout.cellFontSize}
                        fontWeight={700}
                        style={{ fontVariantNumeric: 'tabular-nums' }}
                      >
                        {cell.text}
                      </text>
                    </>
                  )}
                </g>
              );
            })}

            {activeTheme.frame === 'top-rule' && (
              <line
                x1={0}
                y1={layout.gridRect.y + layout.gridRect.height + 4 * s}
                x2={layout.width}
                y2={layout.gridRect.y + layout.gridRect.height + 4 * s}
                stroke={activeTheme.ink}
                strokeWidth={2 * s}
                opacity={headP}
              />
            )}
          </svg>
        );
      }}
    </Frame>
  );
};

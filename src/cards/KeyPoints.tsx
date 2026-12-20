import React, { useId } from 'react';
import { useCurrentFrame, useVideoConfig } from 'remotion';
import { staggerProgress, timelineBudget } from '../core/motion';
import { contrastInk } from '../core/theme';
import type { ChartBase } from '../core/types';
import { Frame } from '../frame/Frame';
import { layoutKeyPoints, type KeyPointItem } from './keyPoints.layout';

export interface KeyPointsProps extends ChartBase {
  points: readonly KeyPointItem[];
  highlight?: number;
}

export const KeyPoints: React.FC<KeyPointsProps> = ({
  points,
  highlight,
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
  const uid = `np-kp-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`;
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
        const layout = layoutKeyPoints({
          points,
          width: frameLayout.plot.width,
          height: frameLayout.plot.height,
          scale: s,
          highlight,
        });
        const isBlock = activeTheme.frame === 'block';
        const isTopRule = activeTheme.frame === 'top-rule';
        const isRuled = activeTheme.frame === 'ruled';
        const isHairline = activeTheme.frame === 'hairline';

        const startFrame = budget.enterFrame + Math.round(fps * 0.14);
        const stagger = Math.max(3, Math.round((fps * 0.65) / Math.max(1, layout.rows.length)));
        const dur = Math.max(10, Math.round(fps * 0.36));

        return (
          <div style={{ position: 'relative', width: layout.width, height: layout.height }}>
            {/* SVG chrome for wire hatch accents & structural rules */}
            <svg
              width={layout.width}
              height={layout.height}
              viewBox={`0 0 ${layout.width} ${layout.height}`}
              style={{ position: 'absolute', inset: 0, pointerEvents: 'none', overflow: 'visible' }}
            >
              <defs>
                {isBlock && (
                  <pattern
                    id={`${uid}-hatch`}
                    width={9}
                    height={9}
                    patternUnits="userSpaceOnUse"
                    patternTransform="rotate(45)"
                  >
                    <line x1={0} y1={0} x2={0} y2={9} stroke={activeTheme.ink} strokeWidth={2.5} />
                  </pattern>
                )}
              </defs>
              {layout.rows.map((row) => {
                const p = staggerProgress(frame, row.index, {
                  startFrame,
                  staggerFrames: stagger,
                  durationFrames: dur,
                });
                const dividerX = row.indexBox.x + row.indexBox.width + Math.round(10 * s);
                return (
                  <g key={row.index} opacity={p}>
                    <line
                      x1={row.rowBox.x}
                      y1={row.rowBox.y}
                      x2={row.rowBox.x + row.rowBox.width * p}
                      y2={row.rowBox.y}
                      stroke={isBlock ? activeTheme.ink : activeTheme.rule}
                      strokeWidth={isBlock ? 3 : 1}
                    />
                    {isHairline && (
                      <line
                        x1={row.rowBox.x}
                        y1={row.rowBox.y}
                        x2={row.rowBox.x + Math.round((row.highlighted ? 96 : 36) * s) * p}
                        y2={row.rowBox.y}
                        stroke={activeTheme.accent}
                        strokeWidth={2.5 * s}
                      />
                    )}
                    {isTopRule && (
                      <rect
                        x={dividerX}
                        y={row.rowBox.y + Math.round(12 * s)}
                        width={
                          row.highlighted
                            ? Math.max(4, Math.round(6 * s))
                            : Math.max(1.5, Math.round(2 * s))
                        }
                        height={Math.max(10, row.rowBox.height - Math.round(24 * s))}
                        fill={row.highlighted ? activeTheme.accent : activeTheme.rule}
                      />
                    )}
                    {isRuled && (
                      <line
                        x1={dividerX}
                        y1={row.rowBox.y}
                        x2={dividerX}
                        y2={row.rowBox.y + row.rowBox.height}
                        stroke={row.highlighted ? activeTheme.accent : activeTheme.rule}
                        strokeWidth={row.highlighted ? 2.5 : 1}
                      />
                    )}
                    {isBlock && row.highlighted && (
                      <rect
                        x={row.indexBox.x}
                        y={row.rowBox.y + 3}
                        width={row.indexBox.width}
                        height={Math.max(0, row.indexBox.y - row.rowBox.y - 3)}
                        fill={`url(#${uid}-hatch)`}
                      />
                    )}
                  </g>
                );
              })}
            </svg>

            {layout.rows.map((row) => {
              const p = staggerProgress(frame, row.index, {
                startFrame,
                staggerFrames: stagger,
                durationFrames: dur,
              });
              const shift = (1 - p) * 14 * s;
              const indexBg = isBlock
                ? activeTheme.ink
                : isTopRule && row.highlighted
                  ? activeTheme.accent
                  : 'transparent';
              const indexFg =
                indexBg !== 'transparent'
                  ? contrastInk(indexBg, activeTheme)
                  : isRuled || isHairline
                    ? row.highlighted
                      ? activeTheme.accent
                      : activeTheme.ink
                    : activeTheme.ink;
              const metricBg = isBlock
                ? row.highlighted
                  ? activeTheme.ink
                  : activeTheme.paper
                : isTopRule && row.highlighted
                  ? activeTheme.accent
                  : 'transparent';
              const metricFg =
                metricBg === activeTheme.ink || metricBg === activeTheme.accent
                  ? contrastInk(metricBg, activeTheme)
                  : activeTheme.ink;

              return (
                <div
                  key={row.index}
                  style={{
                    position: 'absolute',
                    left: 0,
                    top: 0,
                    width: layout.width,
                    height: layout.height,
                    pointerEvents: 'none',
                    opacity: p,
                    transform: `translateX(${shift.toFixed(2)}px)`,
                  }}
                >
                  <div
                    style={{
                      position: 'absolute',
                      left: row.indexBox.x,
                      top: row.indexBox.y,
                      width: row.indexBox.width,
                      height: row.indexBox.height,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: indexBg,
                      color: indexFg,
                      fontFamily: activeTheme.fonts.figures,
                      fontSize: row.indexFontSize,
                      fontWeight: 700,
                      fontVariantNumeric: 'tabular-nums',
                    }}
                  >
                    {isRuled ? `${row.indexText}.` : row.indexText}
                  </div>

                  <div
                    style={{
                      position: 'absolute',
                      left: row.labelBox.x,
                      top: row.labelBox.y,
                      width: row.labelBox.width,
                      color: activeTheme.ink,
                      fontFamily: activeTheme.fonts.display,
                      fontSize: row.labelFontSize,
                      fontWeight: 700,
                      lineHeight: 1.18,
                    }}
                  >
                    {row.labelLines.map((line, idx) => (
                      <div key={idx}>{line}</div>
                    ))}
                  </div>

                  {row.noteBox && row.noteLines.length > 0 && (
                    <div
                      style={{
                        position: 'absolute',
                        left: row.noteBox.x,
                        top: row.noteBox.y,
                        width: row.noteBox.width,
                        color: isBlock ? activeTheme.ink : activeTheme.muted,
                        fontFamily: activeTheme.fonts.text,
                        fontSize: row.noteFontSize,
                        lineHeight: 1.28,
                      }}
                    >
                      {row.noteLines.map((line, idx) => (
                        <div key={idx}>{line}</div>
                      ))}
                    </div>
                  )}

                  {row.metricBox && row.metricText && (
                    <div
                      style={{
                        position: 'absolute',
                        left: row.metricBox.x,
                        top: row.metricBox.y,
                        width: row.metricBox.width,
                        height: row.metricBox.height,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        backgroundColor: metricBg,
                        color: metricFg,
                        border: isBlock
                          ? `${Math.max(2, Math.round(2.5 * s))}px solid ${activeTheme.ink}`
                          : isRuled || isHairline
                            ? `1px solid ${row.highlighted ? activeTheme.accent : activeTheme.rule}`
                            : undefined,
                        fontFamily: activeTheme.fonts.figures,
                        fontSize: row.metricFontSize,
                        fontWeight: 700,
                        fontVariantNumeric: 'tabular-nums',
                      }}
                    >
                      {row.metricText}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        );
      }}
    </Frame>
  );
};

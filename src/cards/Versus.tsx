import React, { useId } from 'react';
import { useCurrentFrame, useVideoConfig } from 'remotion';
import { revealProgress, staggerProgress, timelineBudget } from '../core/motion';
import { contrastInk } from '../core/theme';
import type { ChartBase } from '../core/types';
import { Frame } from '../frame/Frame';
import { layoutVersus, type VersusRow, type VersusSide } from './versus.layout';

export interface VersusProps extends ChartBase {
  left: VersusSide;
  right: VersusSide;
  rows: readonly VersusRow[];
  vsLabel?: string;
}

export const Versus: React.FC<VersusProps> = ({
  left,
  right,
  rows,
  vsLabel = 'VS',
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
  const uid = `np-vs-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`;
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
        const layout = layoutVersus({
          left,
          right,
          rows,
          vsLabel,
          width: frameLayout.plot.width,
          height: frameLayout.plot.height,
          scale: s,
        });
        const isBlock = activeTheme.frame === 'block';
        const isTopRule = activeTheme.frame === 'top-rule';
        const isRuled = activeTheme.frame === 'ruled';
        const isHairline = activeTheme.frame === 'hairline';

        const leftColor = left.color ?? activeTheme.series[0] ?? activeTheme.accent;
        const rightColor = right.color ?? activeTheme.series[1] ?? activeTheme.ink;
        const headP = revealProgress(
          frame,
          budget.enterFrame + Math.round(fps * 0.1),
          Math.round(fps * 0.35),
        );
        const vsP = revealProgress(
          frame,
          budget.enterFrame + Math.round(fps * 0.24),
          Math.round(fps * 0.25),
        );
        const rowStart = budget.enterFrame + Math.round(fps * 0.34);
        const rowStagger = Math.max(3, Math.round((fps * 0.55) / Math.max(1, layout.rows.length)));
        const rowDur = Math.max(12, Math.round(fps * 0.45));
        const slide = (1 - headP) * 14 * s;

        const renderHeader = (side: 'left' | 'right') => {
          const h = side === 'left' ? layout.leftHeader : layout.rightHeader;
          const accent = side === 'left' ? leftColor : rightColor;
          const isSolidBlock = isBlock && side === 'left';
          const bg = isSolidBlock ? activeTheme.ink : 'transparent';
          const fg = isSolidBlock ? activeTheme.paper : activeTheme.ink;
          const subFg = isSolidBlock
            ? activeTheme.paper
            : isBlock
              ? activeTheme.ink
              : activeTheme.muted;

          return (
            <div
              style={{
                position: 'absolute',
                left: h.box.x,
                top: h.box.y,
                width: h.box.width,
                height: h.box.height,
                boxSizing: 'border-box',
                padding: `${Math.round(14 * s)}px ${Math.round(16 * s)}px`,
                backgroundColor: bg,
                border: isBlock
                  ? `${Math.max(2, Math.round(3 * s))}px solid ${activeTheme.ink}`
                  : isHairline
                    ? `1px solid ${activeTheme.rule}`
                    : undefined,
                borderTop: isTopRule
                  ? `${Math.max(5, Math.round(8 * s))}px solid ${accent}`
                  : isRuled
                    ? `${Math.max(3, Math.round(4 * s))}px solid ${accent}`
                    : isBlock
                      ? `${Math.max(2, Math.round(3 * s))}px solid ${activeTheme.ink}`
                      : `2px solid ${accent}`,
                borderBottom: isRuled ? `1px solid ${activeTheme.rule}` : undefined,
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'center',
                alignItems: side === 'left' ? 'flex-end' : 'flex-start',
                textAlign: side === 'left' ? 'right' : 'left',
                gap: Math.round(6 * s),
                opacity: headP,
                transform: `translateX(${(side === 'left' ? -slide : slide).toFixed(2)}px)`,
              }}
            >
              <div
                style={{
                  color: fg,
                  fontFamily: activeTheme.fonts.display,
                  fontSize: h.nameFontSize,
                  fontWeight: 700,
                  lineHeight: 1.08,
                  textTransform: isBlock ? 'uppercase' : 'none',
                }}
              >
                {h.nameText}
              </div>
              {h.subtitleText && (
                <div
                  style={{
                    color: subFg,
                    fontFamily: isRuled ? activeTheme.fonts.figures : activeTheme.fonts.text,
                    fontSize: h.subtitleFontSize,
                    fontWeight: isBlock ? 600 : 400,
                  }}
                >
                  {h.subtitleText}
                </div>
              )}
            </div>
          );
        };

        return (
          <div style={{ position: 'relative', width: layout.width, height: layout.height }}>
            {renderHeader('left')}
            {renderHeader('right')}

            {/* Center VS emblem */}
            <div
              style={{
                position: 'absolute',
                left: layout.vsBox.x,
                top: layout.vsBox.y,
                width: layout.vsBox.width,
                height: layout.vsBox.height,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: isBlock || isTopRule ? activeTheme.ink : 'transparent',
                color:
                  isBlock || isTopRule
                    ? contrastInk(activeTheme.ink, activeTheme)
                    : activeTheme.ink,
                border: isRuled || isHairline ? `2px solid ${activeTheme.rule}` : undefined,
                fontFamily: activeTheme.fonts.display,
                fontSize: layout.vsFontSize,
                fontWeight: 700,
                opacity: vsP,
              }}
            >
              {layout.vsLabel}
            </div>

            {/* SVG layer for wire hatch patterns, dividers, and proportional comparison bars */}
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

              {isBlock && (
                <rect
                  x={layout.rightHeader.box.x + 3}
                  y={layout.rightHeader.box.y + 3}
                  width={layout.rightHeader.box.width - 6}
                  height={Math.round(12 * s)}
                  fill={`url(#${uid}-hatch)`}
                  opacity={headP}
                />
              )}

              {layout.rows.map((row) => {
                const p = staggerProgress(frame, row.index, {
                  startFrame: rowStart,
                  staggerFrames: rowStagger,
                  durationFrames: rowDur,
                });
                const lineY = row.rowBox.y;
                const lBar = row.leftBarRect;
                const rBar = row.rightBarRect;
                const lW = lBar ? lBar.width * p : 0;
                const rW = rBar ? rBar.width * p : 0;

                return (
                  <g key={row.index} opacity={revealProgress(p, 0, 0.35)}>
                    <line
                      x1={0}
                      y1={lineY}
                      x2={layout.width}
                      y2={lineY}
                      stroke={isBlock ? activeTheme.ink : activeTheme.rule}
                      strokeWidth={isBlock ? 2.5 : 1}
                    />
                    {isRuled && !layout.portrait && (
                      <>
                        <line
                          x1={row.labelBox.x - Math.round(9 * s)}
                          y1={row.rowBox.y}
                          x2={row.labelBox.x - Math.round(9 * s)}
                          y2={row.rowBox.y + row.rowBox.height}
                          stroke={activeTheme.rule}
                          strokeWidth={1}
                        />
                        <line
                          x1={row.labelBox.x + row.labelBox.width + Math.round(9 * s)}
                          y1={row.rowBox.y}
                          x2={row.labelBox.x + row.labelBox.width + Math.round(9 * s)}
                          y2={row.rowBox.y + row.rowBox.height}
                          stroke={activeTheme.rule}
                          strokeWidth={1}
                        />
                      </>
                    )}
                    {lBar && (
                      <rect
                        x={lBar.x + lBar.width - lW}
                        y={lBar.y}
                        width={lW}
                        height={lBar.height}
                        fill={isBlock ? activeTheme.ink : leftColor}
                        stroke={isBlock ? activeTheme.ink : undefined}
                        strokeWidth={isBlock ? 2 : 0}
                        opacity={row.winner === 'right' && !isBlock ? 0.42 : 1}
                      />
                    )}
                    {rBar && (
                      <rect
                        x={rBar.x}
                        y={rBar.y}
                        width={rW}
                        height={rBar.height}
                        fill={isBlock ? `url(#${uid}-hatch)` : rightColor}
                        stroke={isBlock ? activeTheme.ink : undefined}
                        strokeWidth={isBlock ? 2.5 : 0}
                        opacity={row.winner === 'left' && !isBlock ? 0.42 : 1}
                      />
                    )}
                  </g>
                );
              })}
            </svg>

            {/* Row text values & metric labels */}
            {layout.rows.map((row) => {
              const p = staggerProgress(frame, row.index, {
                startFrame: rowStart,
                staggerFrames: rowStagger,
                durationFrames: rowDur,
              });
              const lWin = row.winner === 'left';
              const rWin = row.winner === 'right';
              const lColor = lWin ? activeTheme.ink : isBlock ? activeTheme.ink : activeTheme.muted;
              const rColor = rWin ? activeTheme.ink : isBlock ? activeTheme.ink : activeTheme.muted;

              return (
                <React.Fragment key={row.index}>
                  <div
                    style={{
                      position: 'absolute',
                      left: row.leftValueBox.x,
                      top: row.leftValueBox.y,
                      width: row.leftValueBox.width,
                      height: row.leftValueBox.height,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'flex-end',
                      gap: Math.round(8 * s),
                      color:
                        row.winner === 'none' || row.winner === 'tie' ? activeTheme.ink : lColor,
                      fontFamily: activeTheme.fonts.figures,
                      fontSize: row.leftFontSize,
                      fontWeight: lWin || isBlock ? 700 : 500,
                      fontVariantNumeric: 'tabular-nums',
                      opacity: p,
                    }}
                  >
                    <span>{row.leftText}</span>
                    {lWin && (
                      <span style={{ color: isBlock ? activeTheme.ink : leftColor }} aria-hidden>
                        ◀
                      </span>
                    )}
                  </div>

                  <div
                    style={{
                      position: 'absolute',
                      left: row.labelBox.x,
                      top: row.labelBox.y,
                      width: row.labelBox.width,
                      height: row.labelBox.height,
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'center',
                      textAlign: 'center',
                      color: isBlock ? activeTheme.ink : activeTheme.muted,
                      fontFamily: activeTheme.fonts.text,
                      fontSize: row.labelFontSize,
                      fontWeight: 700,
                      textTransform: 'uppercase',
                      letterSpacing: '0.06em',
                      opacity: p,
                    }}
                  >
                    {row.labelLines.map((line, idx) => (
                      <div key={idx}>{line}</div>
                    ))}
                  </div>

                  <div
                    style={{
                      position: 'absolute',
                      left: row.rightValueBox.x,
                      top: row.rightValueBox.y,
                      width: row.rightValueBox.width,
                      height: row.rightValueBox.height,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'flex-start',
                      gap: Math.round(8 * s),
                      color:
                        row.winner === 'none' || row.winner === 'tie' ? activeTheme.ink : rColor,
                      fontFamily: activeTheme.fonts.figures,
                      fontSize: row.rightFontSize,
                      fontWeight: rWin || isBlock ? 700 : 500,
                      fontVariantNumeric: 'tabular-nums',
                      opacity: p,
                    }}
                  >
                    {rWin && (
                      <span style={{ color: isBlock ? activeTheme.ink : rightColor }} aria-hidden>
                        ▶
                      </span>
                    )}
                    <span>{row.rightText}</span>
                  </div>
                </React.Fragment>
              );
            })}
          </div>
        );
      }}
    </Frame>
  );
};

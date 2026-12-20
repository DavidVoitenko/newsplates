import React, { useId } from 'react';
import { useCurrentFrame, useVideoConfig } from 'remotion';
import { revealProgress, staggerProgress, timelineBudget } from '../core/motion';
import { contrastInk } from '../core/theme';
import type { ChartBase } from '../core/types';
import { Frame } from '../frame/Frame';
import { layoutTimeline, type TimelineEvent } from './timeline.layout';

export interface TimelineProps extends ChartBase {
  events: readonly TimelineEvent[];
  highlight?: number;
}

export const Timeline: React.FC<TimelineProps> = ({
  events,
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
  const uid = `np-tl-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`;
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
        const layout = layoutTimeline({
          events,
          width: frameLayout.plot.width,
          height: frameLayout.plot.height,
          scale: s,
          highlight,
        });
        const isBlock = activeTheme.frame === 'block';
        const isTopRule = activeTheme.frame === 'top-rule';
        const isRuled = activeTheme.frame === 'ruled';
        const isHairline = activeTheme.frame === 'hairline';
        const isHoriz = layout.orientation === 'horizontal';

        const axisStartFrame = budget.enterFrame + Math.round(fps * 0.12);
        const axisDur = Math.max(14, Math.round(fps * 0.85));
        const axisP = revealProgress(frame, axisStartFrame, axisDur);
        const curEndX = layout.axisStart.x + (layout.axisEnd.x - layout.axisStart.x) * axisP;
        const curEndY = layout.axisStart.y + (layout.axisEnd.y - layout.axisStart.y) * axisP;
        const stagger = Math.max(3, Math.round((fps * 0.75) / Math.max(1, layout.events.length)));
        const cardDur = Math.max(10, Math.round(fps * 0.35));

        return (
          <div style={{ position: 'relative', width: layout.width, height: layout.height }}>
            <svg
              width={layout.width}
              height={layout.height}
              viewBox={`0 0 ${layout.width} ${layout.height}`}
              style={{ position: 'absolute', inset: 0, overflow: 'visible' }}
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

              {/* Axis track & animated progress spine */}
              <line
                x1={layout.axisStart.x}
                y1={layout.axisStart.y}
                x2={layout.axisEnd.x}
                y2={layout.axisEnd.y}
                stroke={activeTheme.rule}
                strokeWidth={(isBlock ? 5 : isRuled ? 3 : 2) * s}
                opacity={isBlock ? 0.35 : 0.75}
              />
              {isRuled && (
                <line
                  x1={layout.axisStart.x + (isHoriz ? 0 : 5 * s)}
                  y1={layout.axisStart.y + (isHoriz ? 5 * s : 0)}
                  x2={layout.axisEnd.x + (isHoriz ? 0 : 5 * s)}
                  y2={layout.axisEnd.y + (isHoriz ? 5 * s : 0)}
                  stroke={activeTheme.rule}
                  strokeWidth={1}
                />
              )}
              <line
                x1={layout.axisStart.x}
                y1={layout.axisStart.y}
                x2={curEndX}
                y2={curEndY}
                stroke={isHairline ? activeTheme.accent : activeTheme.ink}
                strokeWidth={(isBlock ? 5 : 3) * s}
              />

              {/* Proportional scale ticks along horizontal axis */}
              {isHoriz &&
                layout.axisTicks.map((tick, idx) => (
                  <line
                    key={idx}
                    x1={tick.position}
                    y1={layout.axisStart.y - 7 * s}
                    x2={tick.position}
                    y2={layout.axisStart.y + 7 * s}
                    stroke={activeTheme.ink}
                    strokeWidth={1.5 * s}
                    opacity={axisP * 0.6}
                  />
                ))}

              {/* Stems and node markers */}
              {layout.events.map((ev) => {
                const p = staggerProgress(frame, ev.index, {
                  startFrame: axisStartFrame + Math.round(fps * 0.14),
                  staggerFrames: stagger,
                  durationFrames: cardDur,
                });
                const nodeFill = ev.highlighted
                  ? isBlock
                    ? activeTheme.ink
                    : activeTheme.accent
                  : isBlock || isHairline
                    ? activeTheme.paper
                    : activeTheme.ink;
                const nodeStroke = ev.highlighted
                  ? isBlock
                    ? activeTheme.ink
                    : activeTheme.paper
                  : activeTheme.ink;
                const r = (ev.highlighted ? 9 : 6.5) * s;

                return (
                  <g key={ev.index} opacity={p}>
                    <path
                      d={ev.stemPath}
                      fill="none"
                      stroke={ev.highlighted && !isBlock ? activeTheme.accent : activeTheme.ink}
                      strokeWidth={(isBlock ? 2.5 : 1.5) * s}
                      strokeDasharray={isHairline && !ev.highlighted ? '4 5' : undefined}
                    />
                    {isBlock || isRuled ? (
                      <rect
                        x={ev.dot.x - r}
                        y={ev.dot.y - r}
                        width={r * 2}
                        height={r * 2}
                        fill={nodeFill}
                        stroke={isBlock ? activeTheme.ink : nodeStroke}
                        strokeWidth={2.5 * s}
                      />
                    ) : (
                      <circle
                        cx={ev.dot.x}
                        cy={ev.dot.y}
                        r={r}
                        fill={nodeFill}
                        stroke={isHairline ? activeTheme.accent : nodeStroke}
                        strokeWidth={2.5 * s}
                      />
                    )}
                    {isBlock && ev.highlighted && (
                      <rect
                        x={ev.cardBox.x}
                        y={ev.cardBox.y}
                        width={ev.cardBox.width}
                        height={Math.round(10 * s)}
                        fill={`url(#${uid}-hatch)`}
                      />
                    )}
                  </g>
                );
              })}
            </svg>

            {/* Event cards & dates */}
            {layout.events.map((ev) => {
              const p = staggerProgress(frame, ev.index, {
                startFrame: axisStartFrame + Math.round(fps * 0.16),
                staggerFrames: stagger,
                durationFrames: cardDur,
              });
              const shift = (1 - p) * 10 * s;
              const dateBg = isBlock
                ? activeTheme.ink
                : isTopRule && ev.highlighted
                  ? activeTheme.accent
                  : 'transparent';
              const dateFg =
                dateBg !== 'transparent'
                  ? contrastInk(dateBg, activeTheme)
                  : isRuled || isHairline
                    ? ev.highlighted
                      ? activeTheme.accent
                      : activeTheme.ink
                    : activeTheme.ink;
              const padX = Math.round((isHoriz ? 14 : 16) * s);
              const padTop = Math.round((isBlock && ev.highlighted ? 16 : 10) * s);

              return (
                <React.Fragment key={ev.index}>
                  {!isHoriz && (
                    <div
                      style={{
                        position: 'absolute',
                        left: ev.dateBox.x,
                        top: ev.dateBox.y,
                        width: ev.dateBox.width,
                        height: ev.dateBox.height,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: isBlock ? 'center' : 'flex-end',
                        backgroundColor: dateBg,
                        color: dateFg,
                        fontFamily: activeTheme.fonts.figures,
                        fontSize: ev.dateFontSize,
                        fontWeight: 700,
                        fontVariantNumeric: 'tabular-nums',
                        opacity: p,
                      }}
                    >
                      {ev.dateText}
                    </div>
                  )}
                  <div
                    style={{
                      position: 'absolute',
                      left: ev.cardBox.x,
                      top: ev.cardBox.y,
                      width: ev.cardBox.width,
                      height: ev.cardBox.height,
                      boxSizing: 'border-box',
                      padding: `${padTop}px ${padX}px ${Math.round(8 * s)}px`,
                      borderTop: isTopRule
                        ? `${Math.max(2, Math.round((ev.highlighted ? 5 : 2) * s))}px solid ${ev.highlighted ? activeTheme.accent : activeTheme.ink}`
                        : isRuled
                          ? `1px solid ${activeTheme.rule}`
                          : undefined,
                      border: isBlock
                        ? `${Math.max(2, Math.round(3 * s))}px solid ${activeTheme.ink}`
                        : isHairline
                          ? `1px solid ${ev.highlighted ? activeTheme.accent : activeTheme.rule}`
                          : undefined,
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: isHoriz ? 'flex-start' : 'center',
                      gap: Math.round(6 * s),
                      overflow: 'hidden',
                      opacity: p,
                      transform: isHoriz
                        ? `translateY(${(ev.side === 'top' ? -shift : shift).toFixed(2)}px)`
                        : `translateX(${shift.toFixed(2)}px)`,
                    }}
                  >
                    {isHoriz && (
                      <div
                        style={{
                          alignSelf: 'flex-start',
                          padding:
                            dateBg !== 'transparent'
                              ? `${Math.round(2 * s)}px ${Math.round(8 * s)}px`
                              : 0,
                          backgroundColor: dateBg,
                          color: dateFg,
                          fontFamily: activeTheme.fonts.figures,
                          fontSize: ev.dateFontSize,
                          fontWeight: 700,
                          fontVariantNumeric: 'tabular-nums',
                        }}
                      >
                        {ev.dateText}
                      </div>
                    )}
                    <div
                      style={{
                        color: activeTheme.ink,
                        fontFamily: activeTheme.fonts.display,
                        fontSize: ev.labelFontSize,
                        fontWeight: 700,
                        lineHeight: 1.14,
                      }}
                    >
                      {ev.labelLines.map((line, idx) => (
                        <div key={idx}>{line}</div>
                      ))}
                    </div>
                    {ev.noteLines.length > 0 && (
                      <div
                        style={{
                          color: isBlock ? activeTheme.ink : activeTheme.muted,
                          fontFamily: activeTheme.fonts.text,
                          fontSize: ev.noteFontSize,
                          lineHeight: 1.26,
                        }}
                      >
                        {ev.noteLines.map((line, idx) => (
                          <div key={idx}>{line}</div>
                        ))}
                      </div>
                    )}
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

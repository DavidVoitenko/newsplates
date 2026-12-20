import React from 'react';
import { useCurrentFrame, useVideoConfig } from 'remotion';
import { revealProgress, staggerProgress, timelineBudget } from '../core/motion';
import type { ChartBase } from '../core/types';
import { Frame } from '../frame/Frame';
import { layoutQuote } from './quote.layout';

export interface QuoteProps extends ChartBase {
  quote: string;
  highlight?: readonly string[];
  author?: string;
  role?: string;
  date?: string;
}

export const Quote: React.FC<QuoteProps> = ({
  quote,
  highlight,
  author,
  role,
  date,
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
        const layout = layoutQuote({
          quote,
          highlight,
          author,
          role,
          date,
          width: frameLayout.plot.width,
          height: frameLayout.plot.height,
          scale: s,
        });
        const isBlock = activeTheme.frame === 'block';
        const isTopRule = activeTheme.frame === 'top-rule';
        const isRuled = activeTheme.frame === 'ruled';
        const isHairline = activeTheme.frame === 'hairline';

        const lineStart = budget.enterFrame + Math.round(fps * 0.16);
        const lineStagger = Math.max(2, Math.round(fps * 0.08));
        const lineDur = Math.max(10, Math.round(fps * 0.35));
        const chromeP = revealProgress(
          frame,
          budget.enterFrame + Math.round(fps * 0.08),
          Math.round(fps * 0.35),
        );
        const attrStart = lineStart + layout.lines.length * lineStagger + Math.round(fps * 0.12);
        const attrP = revealProgress(frame, attrStart, Math.round(fps * 0.35));

        const blockPad = Math.round(16 * s);

        return (
          <div style={{ position: 'relative', width: layout.width, height: layout.height }}>
            {/* Theme structural frame around the pull-quote */}
            {isTopRule && !layout.portrait && (
              <div
                style={{
                  position: 'absolute',
                  left: layout.quoteBox.x - Math.round(28 * s),
                  top: layout.quoteBox.y,
                  width: Math.max(5, Math.round(7 * s)),
                  height: Math.round(layout.quoteBox.height * chromeP),
                  backgroundColor: activeTheme.accent,
                }}
              />
            )}
            {isBlock && (
              <div
                style={{
                  position: 'absolute',
                  left: Math.max(0, layout.quoteBox.x - blockPad),
                  top: Math.max(0, layout.quoteBox.y - blockPad),
                  width: Math.min(layout.width, layout.quoteBox.width + blockPad * 2),
                  height: layout.quoteBox.height + blockPad * 2,
                  border: `${Math.max(3, Math.round(4 * s))}px solid ${activeTheme.ink}`,
                  boxSizing: 'border-box',
                  opacity: chromeP,
                }}
              />
            )}
            {isRuled && (
              <>
                <div
                  style={{
                    position: 'absolute',
                    left: layout.quoteBox.x,
                    top: Math.max(0, layout.quoteBox.y - Math.round(16 * s)),
                    width: layout.quoteBox.width * chromeP,
                    height: 2,
                    backgroundColor: activeTheme.ink,
                  }}
                />
                <div
                  style={{
                    position: 'absolute',
                    left: layout.quoteBox.x,
                    top: Math.max(0, layout.quoteBox.y - Math.round(11 * s)),
                    width: layout.quoteBox.width * chromeP,
                    height: 1,
                    backgroundColor: activeTheme.rule,
                  }}
                />
              </>
            )}
            {isHairline && (
              <div
                style={{
                  position: 'absolute',
                  left: layout.quoteBox.x - Math.round(22 * s),
                  top: layout.quoteBox.y,
                  width: Math.round(18 * s),
                  height: Math.round(layout.quoteBox.height * chromeP),
                  borderLeft: `1px solid ${activeTheme.rule}`,
                  borderTop: `2px solid ${activeTheme.accent}`,
                }}
              />
            )}

            {/* Editorial opening quotation mark */}
            <div
              aria-hidden
              style={{
                position: 'absolute',
                left: layout.markBox.x,
                top: layout.markBox.y,
                width: layout.markBox.width,
                height: layout.markBox.height,
                display: 'flex',
                alignItems: 'center',
                justifyContent: layout.portrait ? 'flex-start' : 'center',
                backgroundColor: isBlock ? activeTheme.ink : 'transparent',
                color: isBlock
                  ? activeTheme.paper
                  : isTopRule
                    ? activeTheme.ink
                    : activeTheme.accent,
                fontFamily: activeTheme.fonts.display,
                fontSize: Math.round(layout.markBox.height * (isBlock ? 0.95 : 1.15)),
                fontWeight: 700,
                lineHeight: 0.85,
                opacity: chromeP,
              }}
            >
              “
            </div>

            {/* Wrapped quote lines with highlight treatment */}
            {layout.lines.map((line, i) => {
              const p = staggerProgress(frame, i, {
                startFrame: lineStart,
                staggerFrames: lineStagger,
                durationFrames: lineDur,
              });
              const shift = (1 - p) * 12 * s;
              return (
                <div
                  key={i}
                  style={{
                    position: 'absolute',
                    left: layout.quoteBox.x,
                    top: line.box.y,
                    width: layout.quoteBox.width,
                    height: line.box.height,
                    fontFamily: activeTheme.fonts.display,
                    fontSize: layout.quoteFontSize,
                    fontWeight: 700,
                    lineHeight: `${layout.lineHeight}px`,
                    color: activeTheme.ink,
                    whiteSpace: 'nowrap',
                    opacity: p,
                    transform: `translateY(${shift.toFixed(2)}px)`,
                  }}
                >
                  {line.segments.map((seg, segIdx) => {
                    if (!seg.highlighted) return <span key={segIdx}>{seg.text}</span>;
                    if (isBlock) {
                      return (
                        <span
                          key={segIdx}
                          style={{
                            backgroundColor: activeTheme.ink,
                            color: activeTheme.paper,
                            padding: `0 ${Math.round(4 * s)}px`,
                          }}
                        >
                          {seg.text}
                        </span>
                      );
                    }
                    if (isTopRule) {
                      return (
                        <span
                          key={segIdx}
                          style={{
                            borderBottom: `${Math.max(3, Math.round(5 * s))}px solid ${activeTheme.accent}`,
                            paddingBottom: Math.round(2 * s),
                          }}
                        >
                          {seg.text}
                        </span>
                      );
                    }
                    return (
                      <span key={segIdx} style={{ color: activeTheme.accent }}>
                        {seg.text}
                      </span>
                    );
                  })}
                </div>
              );
            })}

            {/* Attribution rule & speaker details */}
            {(layout.authorBox || layout.roleBox || layout.dateBox) && (
              <>
                <div
                  style={{
                    position: 'absolute',
                    left: layout.ruleRect.x,
                    top: layout.ruleRect.y,
                    width: Math.round(layout.ruleRect.width * attrP),
                    height: layout.ruleRect.height,
                    backgroundColor: isBlock ? activeTheme.ink : activeTheme.accent,
                  }}
                />
                {layout.authorBox && layout.authorText && (
                  <div
                    style={{
                      position: 'absolute',
                      left: layout.authorBox.x,
                      top: layout.authorBox.y,
                      width: layout.authorBox.width,
                      display: 'inline-block',
                      color: activeTheme.ink,
                      fontFamily: activeTheme.fonts.display,
                      fontSize: layout.authorFontSize,
                      fontWeight: 700,
                      textTransform: isBlock ? 'uppercase' : 'none',
                      opacity: attrP,
                    }}
                  >
                    {layout.authorText}
                  </div>
                )}
                {layout.roleBox && layout.roleText && (
                  <div
                    style={{
                      position: 'absolute',
                      left: layout.roleBox.x,
                      top: layout.roleBox.y,
                      width: layout.roleBox.width,
                      color: isBlock ? activeTheme.ink : activeTheme.muted,
                      fontFamily: activeTheme.fonts.text,
                      fontSize: layout.roleFontSize,
                      fontWeight: isBlock ? 600 : 400,
                      opacity: attrP,
                    }}
                  >
                    {layout.roleText}
                  </div>
                )}
                {layout.dateBox && layout.dateText && (
                  <div
                    style={{
                      position: 'absolute',
                      left: layout.dateBox.x,
                      top: layout.dateBox.y,
                      width: layout.dateBox.width,
                      color: isBlock
                        ? activeTheme.ink
                        : isRuled || isHairline
                          ? activeTheme.accent
                          : activeTheme.muted,
                      fontFamily: activeTheme.fonts.figures,
                      fontSize: layout.dateFontSize,
                      fontWeight: 600,
                      fontVariantNumeric: 'tabular-nums',
                      opacity: attrP,
                    }}
                  >
                    {layout.dateText}
                  </div>
                )}
              </>
            )}
          </div>
        );
      }}
    </Frame>
  );
};

import React, { useId } from 'react';
import { useCurrentFrame, useVideoConfig } from 'remotion';
import { revealProgress, staggerProgress, timelineBudget } from '../core/motion';
import type { ChartBase } from '../core/types';
import { Frame } from '../frame/Frame';
import { WirePatternDefs, pickTextOnPaper, resolveSeriesStyle } from './palette';
import { layoutSankey, type SankeyLinkInput, type SankeyNodeInput } from './Sankey.layout';

export interface SankeyProps extends ChartBase {
  nodes: readonly SankeyNodeInput[];
  links: readonly SankeyLinkInput[];
  highlight?: string;
  prefix?: string;
  suffix?: string;
  decimals?: number;
  compact?: boolean;
  formatValue?: (value: number) => string;
}

export const Sankey: React.FC<SankeyProps> = ({
  nodes,
  links,
  highlight,
  prefix,
  suffix,
  decimals,
  compact,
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
  const idBase = `np-sankey-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`;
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
        const layout = layoutSankey({
          nodes,
          links,
          width: frameLayout.plot.width,
          height: frameLayout.plot.height,
          scale: frameLayout.scale,
          highlight,
          prefix,
          suffix,
          decimals,
          compact,
          formatValue,
        });
        const s = frameLayout.scale;
        const isBlock = activeTheme.frame === 'block';
        const isRuled = activeTheme.frame === 'ruled';
        const isHairline = activeTheme.frame === 'hairline';
        const hasHighlight =
          layout.nodes.some((n) => n.highlighted) || layout.links.some((l) => l.highlighted);
        const start = budget.enterFrame + Math.round(fps * 0.14);
        const sweepP = revealProgress(frame, start + Math.round(fps * 0.2), Math.round(fps * 0.95));
        const nodeStyle = new Map(
          layout.nodes.map((node, i) => [
            node.id,
            resolveSeriesStyle(i, node.highlighted, hasHighlight, node.color, activeTheme, idBase),
          ]),
        );
        const colXs = [...new Set(layout.nodes.map((n) => n.rect.x))];

        return (
          <svg
            width={layout.width}
            height={layout.height}
            viewBox={`0 0 ${layout.width} ${layout.height}`}
            style={{ display: 'block', overflow: 'visible' }}
          >
            <defs>
              <WirePatternDefs prefix={idBase} theme={activeTheme} scale={s} />
              <clipPath id={`${idBase}-sweep`}>
                <rect
                  x={layout.stageRect.x}
                  y={0}
                  width={layout.stageRect.width * sweepP}
                  height={layout.height}
                />
              </clipPath>
            </defs>
            {isRuled &&
              colXs.map((cx, i) => (
                <line
                  key={i}
                  x1={cx + 9 * s}
                  y1={layout.stageRect.y}
                  x2={cx + 9 * s}
                  y2={layout.stageRect.y + layout.stageRect.height}
                  stroke={activeTheme.rule}
                  strokeWidth={1}
                  strokeDasharray="4 5"
                  opacity={0.7}
                />
              ))}
            <g clipPath={`url(#${idBase}-sweep)`}>
              {layout.links.map((link) => {
                const srcStyle = nodeStyle.get(link.sourceId)!;
                const fillOp = isBlock
                  ? 1
                  : hasHighlight
                    ? link.highlighted
                      ? 0.72
                      : 0.22
                    : isRuled
                      ? 0.34
                      : isHairline
                        ? 0.42
                        : 0.48;
                const edgeW = Math.max(1.2, (isBlock ? 2.6 : 1.4) * s * srcStyle.strokeMult);
                return (
                  <g key={link.index}>
                    <path
                      d={link.path}
                      fill={srcStyle.fill}
                      fillOpacity={fillOp}
                      stroke={isBlock ? activeTheme.ink : activeTheme.paper}
                      strokeWidth={isBlock ? edgeW : Math.max(1, 1.5 * s)}
                    />
                    {isBlock && srcStyle.dash && (
                      <path
                        d={link.centerPath}
                        fill="none"
                        stroke={activeTheme.ink}
                        strokeWidth={Math.max(1.5, 2.2 * s * srcStyle.strokeMult)}
                        strokeDasharray={srcStyle.dash}
                      />
                    )}
                    {(isRuled || isHairline) && (
                      <>
                        <path
                          d={link.topPath}
                          fill="none"
                          stroke={isRuled ? activeTheme.ink : srcStyle.rawColor}
                          strokeWidth={isRuled ? 1.2 * s : 1.5 * s}
                          opacity={hasHighlight && !link.highlighted ? 0.35 : 0.85}
                        />
                        {isRuled && (
                          <path
                            d={link.bottomPath}
                            fill="none"
                            stroke={activeTheme.ink}
                            strokeWidth={1.2 * s}
                            opacity={hasHighlight && !link.highlighted ? 0.35 : 0.65}
                          />
                        )}
                      </>
                    )}
                  </g>
                );
              })}
            </g>
            {layout.nodes.map((node, idx) => {
              const p = staggerProgress(frame, idx % 4, {
                startFrame: start + node.column * Math.round(fps * 0.22),
                staggerFrames: 2,
                durationFrames: Math.round(fps * 0.35),
              });
              const st = nodeStyle.get(node.id)!;
              const isMid = node.column > 0 && node.column < layout.columnCount - 1;
              const textX =
                node.labelAnchor === 'end'
                  ? node.labelBox.x + node.labelBox.width
                  : node.labelBox.x;
              const valColor = pickTextOnPaper(
                node.highlighted ? activeTheme.accent : st.rawColor,
                activeTheme,
              );
              const lines = node.labelLines.length > 0 ? node.labelLines : [node.labelText];
              const lineH = Math.round(node.fontSize * 1.12);

              return (
                <g key={node.id}>
                  <rect
                    x={node.rect.x}
                    y={node.rect.y}
                    width={node.rect.width}
                    height={node.rect.height * p}
                    fill={isBlock ? activeTheme.ink : st.fill}
                    stroke={
                      isBlock ? activeTheme.ink : isHairline ? activeTheme.rule : activeTheme.paper
                    }
                    strokeWidth={isBlock ? 2.5 * s : 1.5 * s}
                  />
                  <g opacity={p}>
                    {node.leaderPath && (
                      <path
                        d={node.leaderPath}
                        fill="none"
                        stroke={isBlock ? activeTheme.ink : activeTheme.rule}
                        strokeWidth={Math.max(1, 1.5 * s)}
                      />
                    )}
                    {isMid && (
                      <rect
                        x={node.labelBox.x - 6 * s}
                        y={node.labelBox.y - 3 * s}
                        width={node.labelBox.width + 12 * s}
                        height={node.labelBox.height + 6 * s}
                        fill={activeTheme.paper}
                        fillOpacity={isBlock ? 1 : 0.92}
                        stroke={isBlock ? activeTheme.ink : isRuled ? activeTheme.rule : undefined}
                        strokeWidth={isBlock ? 2 * s : isRuled ? 1 : 0}
                      />
                    )}
                    {lines.map((ln, lIdx) => (
                      <text
                        key={lIdx}
                        x={textX}
                        y={node.labelBox.y + node.fontSize * 0.88 + lIdx * lineH}
                        textAnchor={node.labelAnchor}
                        fill={activeTheme.ink}
                        fontFamily={activeTheme.fonts.text}
                        fontSize={node.fontSize}
                        fontWeight={node.highlighted || isBlock ? 700 : 600}
                      >
                        {ln}
                      </text>
                    ))}
                    <text
                      x={textX}
                      y={node.labelBox.y + node.labelBox.height - node.valueFontSize * 0.12}
                      textAnchor={node.labelAnchor}
                      fill={valColor}
                      fontFamily={activeTheme.fonts.figures}
                      fontSize={node.valueFontSize}
                      fontWeight={700}
                      style={{ fontVariantNumeric: 'tabular-nums' }}
                    >
                      {node.valueText}
                    </text>
                    {isRuled && !isMid && (
                      <line
                        x1={node.labelBox.x}
                        y1={node.labelBox.y + node.labelBox.height + 3 * s}
                        x2={node.labelBox.x + node.labelBox.width}
                        y2={node.labelBox.y + node.labelBox.height + 3 * s}
                        stroke={activeTheme.rule}
                        strokeWidth={1}
                      />
                    )}
                  </g>
                </g>
              );
            })}
          </svg>
        );
      }}
    </Frame>
  );
};

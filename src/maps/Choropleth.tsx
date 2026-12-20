import React, { useId } from 'react';
import { useCurrentFrame, useVideoConfig } from 'remotion';
import { revealProgress, staggerProgress, timelineBudget } from '../core/motion';
import type { ChartBase } from '../core/types';
import { Frame } from '../frame/Frame';
import { labelPlateColors } from './atlas';
import {
  choroplethBinColor,
  choroplethEmptyFill,
  choroplethWirePattern,
  layoutChoropleth,
  type ChoroplethDatum,
} from './Choropleth.layout';

export interface ChoroplethProps extends ChartBase {
  data: readonly ChoroplethDatum[];
  steps?: number;
  domain?: readonly [number, number];
  highlight?: string;
  callouts?: readonly string[];
  showCallouts?: boolean;
  includeAntarctica?: boolean;
  prefix?: string;
  suffix?: string;
  decimals?: number;
  compact?: boolean;
  formatValue?: (value: number) => string;
}

export const Choropleth: React.FC<ChoroplethProps> = ({
  data,
  steps = 5,
  domain,
  highlight,
  callouts,
  showCallouts = true,
  includeAntarctica = false,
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
  const uid = `np-choro-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`;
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
        const layout = layoutChoropleth({
          data,
          width: frameLayout.plot.width,
          height: frameLayout.plot.height,
          scale: frameLayout.scale,
          frameStyle: activeTheme.frame,
          steps,
          domain,
          highlight,
          callouts,
          showCallouts,
          includeAntarctica,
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
        const baseP = revealProgress(frame, budget.enterFrame, Math.round(fps * 0.35));
        const fillStart = budget.enterFrame + Math.round(fps * 0.25);
        const matchedCount = Math.max(1, layout.features.filter((f) => f.binIndex !== null).length);
        const stagger = Math.max(1, Math.min(3, Math.round((fps * 0.65) / matchedCount)));
        const fillDur = Math.max(10, Math.round(fps * 0.4));
        const calloutStart = fillStart + Math.round(fps * 0.55);
        const emptyFill = choroplethEmptyFill(activeTheme);
        const binFill = (binIndex: number): string => {
          if (!isBlock) return choroplethBinColor(binIndex, layout.bins.length, activeTheme);
          const pat = choroplethWirePattern(binIndex, layout.bins.length);
          return pat === 'solid' ? activeTheme.ink : `url(#${uid}-${pat})`;
        };

        return (
          <svg
            width={layout.width}
            height={layout.height}
            viewBox={`0 0 ${layout.width} ${layout.height}`}
            style={{ display: 'block', overflow: 'visible' }}
          >
            {isBlock && (
              <defs>
                <pattern
                  id={`${uid}-hatch-0`}
                  width={14 * s}
                  height={14 * s}
                  patternUnits="userSpaceOnUse"
                >
                  <rect width={14 * s} height={14 * s} fill={activeTheme.paper} />
                  <circle cx={4 * s} cy={4 * s} r={1.8 * s} fill={activeTheme.ink} />
                  <circle cx={11 * s} cy={11 * s} r={1.8 * s} fill={activeTheme.ink} />
                </pattern>
                <pattern
                  id={`${uid}-hatch-1`}
                  width={11 * s}
                  height={11 * s}
                  patternUnits="userSpaceOnUse"
                  patternTransform="rotate(45)"
                >
                  <rect width={11 * s} height={11 * s} fill={activeTheme.paper} />
                  <line
                    x1={0}
                    y1={0}
                    x2={0}
                    y2={11 * s}
                    stroke={activeTheme.ink}
                    strokeWidth={2.2 * s}
                  />
                </pattern>
                <pattern
                  id={`${uid}-hatch-2`}
                  width={6.5 * s}
                  height={6.5 * s}
                  patternUnits="userSpaceOnUse"
                  patternTransform="rotate(45)"
                >
                  <rect width={6.5 * s} height={6.5 * s} fill={activeTheme.paper} />
                  <line
                    x1={0}
                    y1={0}
                    x2={0}
                    y2={6.5 * s}
                    stroke={activeTheme.ink}
                    strokeWidth={2.4 * s}
                  />
                </pattern>
                <pattern
                  id={`${uid}-hatch-3`}
                  width={7 * s}
                  height={7 * s}
                  patternUnits="userSpaceOnUse"
                  patternTransform="rotate(45)"
                >
                  <rect width={7 * s} height={7 * s} fill={activeTheme.paper} />
                  <line
                    x1={0}
                    y1={0}
                    x2={0}
                    y2={7 * s}
                    stroke={activeTheme.ink}
                    strokeWidth={2.1 * s}
                  />
                  <line
                    x1={0}
                    y1={0}
                    x2={7 * s}
                    y2={0}
                    stroke={activeTheme.ink}
                    strokeWidth={2.1 * s}
                  />
                </pattern>
              </defs>
            )}

            {/* Map plate framing */}
            <g opacity={baseP}>
              {isBlock && (
                <rect
                  x={layout.mapRect.x}
                  y={layout.mapRect.y}
                  width={layout.mapRect.width}
                  height={layout.mapRect.height}
                  fill="none"
                  stroke={activeTheme.ink}
                  strokeWidth={2.5 * s}
                />
              )}
              {(isHairline || isRuled) && layout.spherePath && (
                <path
                  d={layout.spherePath}
                  fill="none"
                  stroke={activeTheme.rule}
                  strokeWidth={1.2 * s}
                />
              )}
              {(isHairline || isRuled) && layout.graticulePath && (
                <path
                  d={layout.graticulePath}
                  fill="none"
                  stroke={activeTheme.rule}
                  strokeWidth={0.8 * s}
                  strokeDasharray={isHairline ? '3 5' : undefined}
                  opacity={isHairline ? 0.55 : 0.65}
                />
              )}
            </g>

            {/* Base countries and value-shaded polygons */}
            <g opacity={baseP}>
              {layout.features.map((feat) => {
                const matched = feat.binIndex !== null;
                const p = matched
                  ? staggerProgress(frame, feat.revealIndex, {
                      startFrame: fillStart,
                      staggerFrames: stagger,
                      durationFrames: fillDur,
                    })
                  : 0;
                const borderColor = isBlock ? activeTheme.ink : activeTheme.paper;
                return (
                  <g key={feat.key}>
                    <path
                      d={feat.path}
                      fill={emptyFill}
                      stroke={borderColor}
                      strokeWidth={(isBlock ? 1.1 : 0.85) * s}
                    />
                    {matched && feat.binIndex !== null && p > 0.001 && (
                      <path
                        d={feat.path}
                        fill={binFill(feat.binIndex)}
                        stroke={feat.highlighted ? activeTheme.ink : borderColor}
                        strokeWidth={(feat.highlighted ? 2.6 : isBlock ? 1.2 : 0.9) * s}
                        opacity={p}
                      />
                    )}
                  </g>
                );
              })}
            </g>

            {/* Proportional stepped numeric scale */}
            <g opacity={revealProgress(frame, fillStart, Math.round(fps * 0.35))}>
              {layout.bins.map((bin) => (
                <rect
                  key={bin.index}
                  x={bin.rect.x}
                  y={bin.rect.y}
                  width={bin.rect.width}
                  height={bin.rect.height}
                  fill={binFill(bin.index)}
                  stroke={isBlock ? activeTheme.ink : activeTheme.paper}
                  strokeWidth={(isBlock ? 2 : 1.5) * s}
                />
              ))}
              {layout.ticks.map((tick, idx) => {
                const anchor =
                  idx === 0 ? 'start' : idx === layout.ticks.length - 1 ? 'end' : 'middle';
                const tickY = layout.bins[0]
                  ? layout.bins[0].rect.y + layout.bins[0].rect.height
                  : layout.scaleRect.y;
                return (
                  <g key={idx}>
                    <line
                      x1={tick.position}
                      y1={tickY}
                      x2={tick.position}
                      y2={tickY + 7 * s}
                      stroke={activeTheme.ink}
                      strokeWidth={(isBlock ? 2 : 1.5) * s}
                    />
                    <text
                      x={tick.position}
                      y={tickY + layout.tickFontSize + 9 * s}
                      textAnchor={anchor}
                      fill={isBlock ? activeTheme.ink : activeTheme.muted}
                      fontFamily={activeTheme.fonts.figures}
                      fontSize={layout.tickFontSize}
                      fontWeight={isBlock ? 700 : 600}
                      style={{ fontVariantNumeric: 'tabular-nums' }}
                    >
                      {tick.label}
                    </text>
                  </g>
                );
              })}
            </g>

            {/* Direct map callouts */}
            {layout.callouts.map((c, i) => {
              const cp = staggerProgress(frame, i, {
                startFrame: calloutStart,
                staggerFrames: Math.max(2, Math.round(fps * 0.08)),
                durationFrames: Math.max(8, Math.round(fps * 0.25)),
              });
              const plate = labelPlateColors(activeTheme, c.highlighted);
              return (
                <g key={c.key} opacity={cp}>
                  {c.leaderPath && (
                    <path
                      d={c.leaderPath}
                      fill="none"
                      stroke={c.highlighted && !isBlock ? activeTheme.accent : activeTheme.ink}
                      strokeWidth={(isBlock ? 2.2 : 1.6) * s}
                    />
                  )}
                  <circle
                    cx={c.anchor.x}
                    cy={c.anchor.y}
                    r={4.5 * s}
                    fill={c.highlighted ? activeTheme.accent : activeTheme.ink}
                    stroke={activeTheme.paper}
                    strokeWidth={1.8 * s}
                  />
                  <rect
                    x={c.box.x}
                    y={c.box.y}
                    width={c.box.width}
                    height={c.box.height}
                    fill={plate.bg}
                    stroke={plate.border}
                    strokeWidth={(isBlock ? 2.2 : 1.5) * s}
                  />
                  {!isBlock && c.highlighted && (
                    <rect
                      x={c.box.x}
                      y={c.box.y}
                      width={4 * s}
                      height={c.box.height}
                      fill={activeTheme.accent}
                    />
                  )}
                  <text
                    x={c.box.x + 12 * s}
                    y={c.box.y + layout.labelFontSize * 1.05}
                    fill={plate.fg}
                    fontFamily={activeTheme.fonts.text}
                    fontSize={layout.labelFontSize}
                    fontWeight={700}
                  >
                    {c.name}
                  </text>
                  <text
                    x={c.box.x + 12 * s}
                    y={c.box.y + c.box.height - 9 * s}
                    fill={plate.valueFg}
                    fontFamily={activeTheme.fonts.figures}
                    fontSize={layout.labelFontSize}
                    fontWeight={700}
                    style={{ fontVariantNumeric: 'tabular-nums' }}
                  >
                    {c.valueText}
                  </text>
                </g>
              );
            })}

            {/* Ledger-theme ranked analytical table */}
            {layout.tableRect && layout.rankRows.length > 0 && (
              <g>
                {layout.rankRows.map((row, idx) => {
                  const rp = staggerProgress(frame, idx, {
                    startFrame: fillStart,
                    staggerFrames: Math.max(2, Math.round(fps * 0.06)),
                    durationFrames: Math.max(10, Math.round(fps * 0.35)),
                  });
                  const barY = Math.min(
                    row.rect.y + row.rect.height - 14 * s,
                    row.rect.y + layout.labelFontSize * 1.55,
                  );
                  const barW = Math.max(0, row.rect.width * row.ratio * rp);
                  return (
                    <g key={row.key} opacity={rp}>
                      <line
                        x1={row.rect.x}
                        y1={row.rect.y + row.rect.height - 1}
                        x2={row.rect.x + row.rect.width}
                        y2={row.rect.y + row.rect.height - 1}
                        stroke={activeTheme.rule}
                        strokeWidth={1}
                      />
                      <text
                        x={row.rect.x}
                        y={row.rect.y + layout.labelFontSize * 1.05}
                        fill={activeTheme.ink}
                        fontFamily={activeTheme.fonts.text}
                        fontSize={layout.labelFontSize}
                        fontWeight={row.highlighted ? 700 : 500}
                      >
                        {row.label}
                      </text>
                      <text
                        x={row.rect.x + row.rect.width}
                        y={row.rect.y + layout.labelFontSize * 1.05}
                        textAnchor="end"
                        fill={row.highlighted ? activeTheme.accent : activeTheme.ink}
                        fontFamily={activeTheme.fonts.figures}
                        fontSize={layout.labelFontSize}
                        fontWeight={700}
                        style={{ fontVariantNumeric: 'tabular-nums' }}
                      >
                        {row.valueText}
                      </text>
                      <rect
                        x={row.rect.x}
                        y={barY}
                        width={row.rect.width}
                        height={6 * s}
                        fill={activeTheme.rule}
                        opacity={0.45}
                      />
                      <rect
                        x={row.rect.x}
                        y={barY}
                        width={barW}
                        height={6 * s}
                        fill={row.highlighted ? activeTheme.accent : activeTheme.ink}
                      />
                    </g>
                  );
                })}
              </g>
            )}
          </svg>
        );
      }}
    </Frame>
  );
};

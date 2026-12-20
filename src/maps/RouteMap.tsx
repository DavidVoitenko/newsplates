import React, { useId } from 'react';
import { useCurrentFrame, useVideoConfig } from 'remotion';
import { revealProgress, timelineBudget } from '../core/motion';
import type { ChartBase, Theme } from '../core/types';
import { Frame } from '../frame/Frame';
import { labelPlateColors } from './atlas';
import { layoutRouteMap, sampleLegAt, type RouteLeg, type RouteStop } from './RouteMap.layout';

export interface RouteMapProps extends ChartBase {
  stops: readonly RouteStop[];
  legs?: readonly RouteLeg[];
  view?: 'auto' | 'world' | 'fitted';
  showDistance?: boolean;
}

const legColor = (
  seriesIndex: number,
  highlighted: boolean,
  hasHighlight: boolean,
  theme: Theme,
): string => {
  if (theme.frame === 'block') return theme.ink;
  if (highlighted) return theme.accent;
  if (hasHighlight) {
    const rest = theme.series.filter((c) => c !== theme.accent);
    return rest[seriesIndex % Math.max(1, rest.length)] ?? theme.ink;
  }
  return theme.series[seriesIndex % theme.series.length] ?? theme.accent;
};

export const RouteMap: React.FC<RouteMapProps> = ({
  stops,
  legs,
  view = 'auto',
  showDistance = true,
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
  const uid = `np-route-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`;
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
        const layout = layoutRouteMap({
          stops,
          legs,
          width: frameLayout.plot.width,
          height: frameLayout.plot.height,
          scale: frameLayout.scale,
          frameStyle: activeTheme.frame,
          view,
          showDistance,
        });
        const s = frameLayout.scale;
        const isBlock = activeTheme.frame === 'block';
        const isRuled = activeTheme.frame === 'ruled';
        const isHairline = activeTheme.frame === 'hairline';
        const baseP = revealProgress(frame, budget.enterFrame, Math.round(fps * 0.35));

        const legCount = Math.max(1, layout.legs.length);
        const motionStart = budget.enterFrame + Math.round(fps * 0.3);
        const motionBudget = Math.max(
          24,
          Math.min(Math.round(fps * 3.0), Math.round(budget.availableFrames * 0.65)),
        );
        const legDur = Math.max(10, Math.round(motionBudget / legCount));
        const legProgress = (index: number): number =>
          revealProgress(frame, motionStart + index * legDur, legDur);
        const hasHighlight = layout.legs.some((l) => l.highlighted);

        const landFill = isBlock
          ? `url(#${uid}-land-hatch)`
          : isHairline
            ? '#1C2622'
            : isRuled
              ? '#CFDBE2'
              : '#D4D6D0';
        const borderStroke = isBlock ? activeTheme.ink : isHairline ? '#33433C' : activeTheme.paper;

        return (
          <svg
            width={layout.width}
            height={layout.height}
            viewBox={`0 0 ${layout.width} ${layout.height}`}
            style={{ display: 'block', overflow: 'visible' }}
          >
            <defs>
              <clipPath id={`${uid}-map-clip`}>
                <rect
                  x={layout.mapRect.x}
                  y={layout.mapRect.y}
                  width={layout.mapRect.width}
                  height={layout.mapRect.height}
                />
              </clipPath>
              {isBlock && (
                <pattern
                  id={`${uid}-land-hatch`}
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
                    strokeWidth={1.3 * s}
                    opacity={0.45}
                  />
                </pattern>
              )}
            </defs>

            {/* Clipped geography layer */}
            <g clipPath={`url(#${uid}-map-clip)`} opacity={baseP}>
              {layout.graticulePath && (
                <path
                  d={layout.graticulePath}
                  fill="none"
                  stroke={isBlock ? activeTheme.ink : activeTheme.rule}
                  strokeWidth={(isBlock ? 0.9 : 0.85) * s}
                  strokeDasharray={isHairline || isBlock ? '3 6' : undefined}
                  opacity={isBlock ? 0.35 : isHairline ? 0.6 : 0.7}
                />
              )}
              {layout.landPath && (
                <path
                  d={layout.landPath}
                  fill={landFill}
                  stroke={isBlock ? activeTheme.ink : isHairline ? '#3B4D45' : activeTheme.rule}
                  strokeWidth={(isBlock ? 1.5 : 1.0) * s}
                />
              )}
              {layout.bordersPath && !isBlock && (
                <path
                  d={layout.bordersPath}
                  fill="none"
                  stroke={borderStroke}
                  strokeWidth={0.75 * s}
                  opacity={0.7}
                />
              )}
              {layout.resolvedView === 'world' && layout.spherePath && (
                <path
                  d={layout.spherePath}
                  fill="none"
                  stroke={isBlock ? activeTheme.ink : activeTheme.rule}
                  strokeWidth={(isBlock ? 2 : 1.2) * s}
                />
              )}
            </g>

            {isBlock && (
              <rect
                x={layout.mapRect.x}
                y={layout.mapRect.y}
                width={layout.mapRect.width}
                height={layout.mapRect.height}
                fill="none"
                stroke={activeTheme.ink}
                strokeWidth={2.5 * s}
                opacity={baseP}
              />
            )}

            {/* Great-circle arcs and moving traveler marker */}
            <g clipPath={`url(#${uid}-map-clip)`}>
              {layout.legs.map((leg) => {
                const p = legProgress(leg.index);
                if (p <= 0.001) return null;
                const sample = sampleLegAt(leg.projectedSegments, p);
                if (!sample) return null;
                const color = legColor(leg.seriesIndex, leg.highlighted, hasHighlight, activeTheme);
                const sw = isBlock
                  ? leg.wireStyle.strokeWidth * s
                  : (leg.highlighted ? 4.8 : 3.6) * s;
                const dash = isBlock ? leg.wireStyle.dashArray : undefined;
                const active = p > 0.01 && p < 0.995;

                return (
                  <g key={leg.index}>
                    {sample.drawnPaths.map((d, segIdx) => (
                      <path
                        key={segIdx}
                        d={d}
                        fill="none"
                        stroke={color}
                        strokeWidth={sw}
                        strokeDasharray={dash}
                        strokeLinecap="butt"
                      />
                    ))}
                    {active && (
                      <g
                        transform={`translate(${sample.point.x.toFixed(1)}, ${sample.point.y.toFixed(1)})`}
                      >
                        <circle
                          r={13 * s}
                          fill="none"
                          stroke={color}
                          strokeWidth={2 * s}
                          opacity={0.75}
                        />
                        <circle
                          r={6.5 * s}
                          fill={isBlock ? activeTheme.paper : color}
                          stroke={isBlock ? activeTheme.ink : activeTheme.paper}
                          strokeWidth={2.5 * s}
                        />
                      </g>
                    )}
                  </g>
                );
              })}
            </g>

            {/* Stop markers */}
            {layout.stops.map((stop) => {
              const p =
                stop.arrivalLegIndex < 0
                  ? baseP
                  : revealProgress(
                      frame,
                      motionStart + (stop.arrivalLegIndex + 1) * legDur - Math.round(fps * 0.1),
                      Math.round(fps * 0.2),
                    );
              const r = layout.markerRadius;
              return (
                <g key={stop.id} opacity={p}>
                  {isBlock ? (
                    <rect
                      x={stop.point.x - r}
                      y={stop.point.y - r}
                      width={r * 2}
                      height={r * 2}
                      fill={activeTheme.ink}
                      stroke={activeTheme.paper}
                      strokeWidth={2 * s}
                    />
                  ) : (
                    <circle
                      cx={stop.point.x}
                      cy={stop.point.y}
                      r={r}
                      fill={activeTheme.accent}
                      stroke={activeTheme.paper}
                      strokeWidth={2.4 * s}
                    />
                  )}
                </g>
              );
            })}

            {/* Collision-free stop labels */}
            {layout.labels.map((lab) => {
              const p =
                lab.arrivalLegIndex < 0
                  ? baseP
                  : revealProgress(
                      frame,
                      motionStart + (lab.arrivalLegIndex + 1) * legDur - Math.round(fps * 0.08),
                      Math.round(fps * 0.22),
                    );
              const plate = labelPlateColors(activeTheme, false);
              return (
                <g key={lab.stopId} opacity={p}>
                  {lab.leaderPath && (
                    <path
                      d={lab.leaderPath}
                      fill="none"
                      stroke={activeTheme.ink}
                      strokeWidth={(isBlock ? 2 : 1.4) * s}
                    />
                  )}
                  <rect
                    x={lab.box.x}
                    y={lab.box.y}
                    width={lab.box.width}
                    height={lab.box.height}
                    fill={plate.bg}
                    stroke={plate.border}
                    strokeWidth={(isBlock ? 2 : 1.4) * s}
                  />
                  <text
                    x={lab.box.x + lab.box.width / 2}
                    y={lab.box.y + lab.box.height / 2}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    fill={plate.fg}
                    fontFamily={activeTheme.fonts.text}
                    fontSize={layout.labelFontSize}
                    fontWeight={700}
                  >
                    {lab.text}
                  </text>
                </g>
              );
            })}

            {/* Ledger itinerary panel or bottom distance summary strip */}
            {layout.panelRect && layout.manifestRows.length > 0 && (
              <g>
                {layout.manifestRows.map((row) => {
                  const rp = legProgress(row.index);
                  const barY = Math.min(
                    row.rect.y + row.rect.height - 14 * s,
                    row.rect.y + layout.labelFontSize * 1.55,
                  );
                  return (
                    <g key={row.index} opacity={0.35 + 0.65 * rp}>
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
                        y={row.rect.y + layout.labelFontSize * 1.08}
                        fill={activeTheme.ink}
                        fontFamily={activeTheme.fonts.text}
                        fontSize={layout.labelFontSize}
                        fontWeight={row.highlighted ? 700 : 600}
                      >
                        {row.label}
                      </text>
                      <text
                        x={row.rect.x + row.rect.width}
                        y={row.rect.y + layout.labelFontSize * 1.08}
                        textAnchor="end"
                        fill={row.highlighted ? activeTheme.accent : activeTheme.ink}
                        fontFamily={activeTheme.fonts.figures}
                        fontSize={layout.labelFontSize}
                        fontWeight={700}
                        style={{ fontVariantNumeric: 'tabular-nums' }}
                      >
                        {row.distanceText}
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
                        width={row.rect.width * row.ratio * rp}
                        height={6 * s}
                        fill={row.highlighted ? activeTheme.accent : activeTheme.ink}
                      />
                    </g>
                  );
                })}
              </g>
            )}

            {layout.totalRect && layout.manifestRows.length > 0 && (
              <g opacity={baseP}>
                <line
                  x1={layout.totalRect.x}
                  y1={layout.totalRect.y}
                  x2={layout.totalRect.x + layout.totalRect.width}
                  y2={layout.totalRect.y}
                  stroke={activeTheme.ink}
                  strokeWidth={2.5 * s}
                />
                <text
                  x={layout.totalRect.x}
                  y={layout.totalRect.y + layout.totalRect.height * 0.68}
                  fill={activeTheme.ink}
                  fontFamily={activeTheme.fonts.text}
                  fontSize={layout.labelFontSize}
                  fontWeight={700}
                >
                  Total
                </text>
                <text
                  x={layout.totalRect.x + layout.totalRect.width}
                  y={layout.totalRect.y + layout.totalRect.height * 0.68}
                  textAnchor="end"
                  fill={activeTheme.ink}
                  fontFamily={activeTheme.fonts.figures}
                  fontSize={Math.round(36 * s)}
                  fontWeight={700}
                  style={{ fontVariantNumeric: 'tabular-nums' }}
                >
                  {layout.totalDistanceText}
                </text>
              </g>
            )}

            {layout.panelRect && layout.manifestRows.length === 0 && (
              <g opacity={baseP}>
                <line
                  x1={layout.panelRect.x}
                  y1={layout.panelRect.y}
                  x2={layout.panelRect.x + layout.panelRect.width}
                  y2={layout.panelRect.y}
                  stroke={isBlock ? activeTheme.ink : activeTheme.rule}
                  strokeWidth={(isBlock ? 2.5 : 1.5) * s}
                />
                <text
                  x={layout.panelRect.x}
                  y={layout.panelRect.y + layout.panelRect.height * 0.65}
                  fill={isBlock ? activeTheme.ink : activeTheme.muted}
                  fontFamily={activeTheme.fonts.text}
                  fontSize={layout.labelFontSize}
                  fontWeight={isBlock ? 700 : 600}
                >
                  {`${layout.legs.length} great-circle ${layout.legs.length === 1 ? 'leg' : 'legs'} · ${layout.stops.length} stops`}
                </text>
                <text
                  x={layout.panelRect.x + layout.panelRect.width}
                  y={layout.panelRect.y + layout.panelRect.height * 0.65}
                  textAnchor="end"
                  fill={activeTheme.ink}
                  fontFamily={activeTheme.fonts.figures}
                  fontSize={Math.round(30 * s)}
                  fontWeight={700}
                  style={{ fontVariantNumeric: 'tabular-nums' }}
                >
                  {`Total ${layout.totalDistanceText}`}
                </text>
              </g>
            )}
          </svg>
        );
      }}
    </Frame>
  );
};

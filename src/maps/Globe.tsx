import React, { useId } from 'react';
import { useCurrentFrame, useVideoConfig } from 'remotion';
import { revealProgress, timelineBudget } from '../core/motion';
import type { ChartBase } from '../core/types';
import { Frame } from '../frame/Frame';
import { labelPlateColors, type GeoPoint } from './atlas';
import { layoutGlobe, type GlobeMarker, type GlobeTarget } from './Globe.layout';

export interface GlobeProps extends ChartBase {
  target: GlobeTarget;
  start?: GeoPoint;
  markers?: readonly GlobeMarker[];
  highlightCountries?: readonly string[];
  graticuleStep?: number;
  tilt?: number;
}

export const Globe: React.FC<GlobeProps> = ({
  target,
  start,
  markers,
  highlightCountries,
  graticuleStep = 20,
  tilt = 0,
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
  const uid = `np-globe-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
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
        const baseP = revealProgress(frame, budget.enterFrame, Math.round(fps * 0.3));
        const rotStart = budget.enterFrame + Math.round(fps * 0.15);
        const rotDur = Math.max(
          24,
          Math.min(Math.round(fps * 1.85), Math.round(budget.availableFrames * 0.55)),
        );
        const rotP = revealProgress(frame, rotStart, rotDur);
        const dossierP = revealProgress(
          frame,
          rotStart + Math.round(rotDur * 0.45),
          Math.round(fps * 0.4),
        );

        const layout = layoutGlobe({
          target,
          start,
          markers,
          highlightCountries,
          graticuleStep,
          tilt,
          progress: rotP,
          width: frameLayout.plot.width,
          height: frameLayout.plot.height,
          scale: s,
          frameStyle: activeTheme.frame,
        });

        const isBlock = activeTheme.frame === 'block';
        const isRuled = activeTheme.frame === 'ruled';
        const isHairline = activeTheme.frame === 'hairline';
        const oceanFill = isBlock
          ? activeTheme.paper
          : isHairline
            ? '#0B100E'
            : isRuled
              ? '#DCE5EB'
              : '#DCDBD5';
        const landFill = isBlock
          ? `url(#${uid}-land-hatch)`
          : isHairline
            ? '#202E28'
            : isRuled
              ? '#BACCD8'
              : '#BCBFB7';
        const rimTicks = isBlock || isRuled ? Array.from({ length: 24 }, (_, i) => i * 15) : [];
        const d = layout.dossier;
        const coordFont = Math.round(30 * s);
        const padX = Math.round((isBlock ? 20 : 12) * s);
        const coordY =
          d.rect.y + (isBlock ? 64 : 58) * s + d.headingLines.length * d.headingFontSize * 1.1;
        const detailY = coordY + coordFont * 1.45;

        return (
          <svg
            width={layout.width}
            height={layout.height}
            viewBox={`0 0 ${layout.width} ${layout.height}`}
            style={{ display: 'block', overflow: 'visible' }}
          >
            <defs>
              <clipPath id={`${uid}-sphere-clip`}>
                <circle cx={layout.cx} cy={layout.cy} r={layout.radius} />
              </clipPath>
              {isBlock && (
                <pattern
                  id={`${uid}-land-hatch`}
                  width={8 * s}
                  height={8 * s}
                  patternUnits="userSpaceOnUse"
                  patternTransform="rotate(45)"
                >
                  <rect width={8 * s} height={8 * s} fill={activeTheme.paper} />
                  <line
                    x1={0}
                    y1={0}
                    x2={0}
                    y2={8 * s}
                    stroke={activeTheme.ink}
                    strokeWidth={2.2 * s}
                  />
                </pattern>
              )}
            </defs>

            <g opacity={baseP}>
              <circle cx={layout.cx} cy={layout.cy} r={layout.radius} fill={oceanFill} />
              <g clipPath={`url(#${uid}-sphere-clip)`}>
                {layout.graticulePath && (
                  <path
                    d={layout.graticulePath}
                    fill="none"
                    stroke={isBlock ? activeTheme.ink : activeTheme.rule}
                    strokeWidth={(isBlock ? 1.1 : 0.9) * s}
                    strokeDasharray={isHairline || isBlock ? '3 5' : undefined}
                    opacity={isBlock ? 0.55 : isHairline ? 0.7 : 0.8}
                  />
                )}
                {layout.landPath && (
                  <path
                    d={layout.landPath}
                    fill={landFill}
                    stroke={isBlock ? activeTheme.ink : isHairline ? '#4B6056' : activeTheme.ink}
                    strokeWidth={(isBlock ? 1.6 : 0.9) * s}
                    opacity={isBlock ? 1 : 0.95}
                  />
                )}
                {layout.bordersPath && !isBlock && (
                  <path
                    d={layout.bordersPath}
                    fill="none"
                    stroke={oceanFill}
                    strokeWidth={0.75 * s}
                    opacity={0.75}
                  />
                )}
                {layout.highlightPaths.map((hp, i) => (
                  <path
                    key={i}
                    d={hp}
                    fill={isBlock ? activeTheme.ink : activeTheme.accent}
                    stroke={isBlock ? activeTheme.paper : activeTheme.ink}
                    strokeWidth={1.4 * s}
                  />
                ))}
                {layout.crosshairPaths.map((cp, i) => (
                  <path
                    key={i}
                    d={cp}
                    fill="none"
                    stroke={isBlock ? activeTheme.ink : activeTheme.accent}
                    strokeWidth={(isBlock ? 2.4 : 1.6) * s}
                    strokeDasharray={isBlock ? '10 6' : '6 5'}
                    opacity={0.45 + 0.55 * rotP}
                  />
                ))}
              </g>
              <circle
                cx={layout.cx}
                cy={layout.cy}
                r={layout.radius}
                fill="none"
                stroke={isHairline ? activeTheme.rule : activeTheme.ink}
                strokeWidth={(isBlock ? 4 : isHairline ? 1.5 : 2.5) * s}
              />
              {rimTicks.map((deg) => {
                const rad = (deg * Math.PI) / 180;
                const major = deg % 90 === 0;
                const r0 = layout.radius + (isBlock ? 2 : 1) * s;
                const r1 = r0 + (major ? 12 : 6) * s;
                return (
                  <line
                    key={deg}
                    x1={layout.cx + Math.cos(rad) * r0}
                    y1={layout.cy + Math.sin(rad) * r0}
                    x2={layout.cx + Math.cos(rad) * r1}
                    y2={layout.cy + Math.sin(rad) * r1}
                    stroke={activeTheme.ink}
                    strokeWidth={(major ? 2.4 : 1.3) * s}
                  />
                );
              })}
            </g>

            {layout.markers.map((m) => (
              <g key={m.id} opacity={baseP * m.visibility}>
                {m.isTarget && (
                  <circle
                    cx={m.point.x}
                    cy={m.point.y}
                    r={(11 + (1 - rotP) * 6) * s}
                    fill="none"
                    stroke={isBlock ? activeTheme.ink : activeTheme.accent}
                    strokeWidth={(isBlock ? 2.6 : 2) * s}
                  />
                )}
                <circle
                  cx={m.point.x}
                  cy={m.point.y}
                  r={(m.isTarget ? 7 : 5.5) * s}
                  fill={m.isTarget || m.highlighted ? activeTheme.accent : activeTheme.ink}
                  stroke={activeTheme.paper}
                  strokeWidth={2 * s}
                />
              </g>
            ))}

            {layout.labels.map((lab) => {
              const plate = labelPlateColors(activeTheme, lab.isTarget);
              return (
                <g key={lab.id} opacity={baseP * lab.visibility}>
                  {lab.leaderPath && (
                    <path
                      d={lab.leaderPath}
                      fill="none"
                      stroke={lab.isTarget && !isBlock ? activeTheme.accent : activeTheme.ink}
                      strokeWidth={(isBlock ? 2.2 : 1.5) * s}
                    />
                  )}
                  <rect
                    x={lab.box.x}
                    y={lab.box.y}
                    width={lab.box.width}
                    height={lab.box.height}
                    fill={plate.bg}
                    stroke={plate.border}
                    strokeWidth={(isBlock ? 2.2 : 1.4) * s}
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

            <g opacity={dossierP}>
              {isBlock ? (
                <rect
                  x={d.rect.x}
                  y={d.rect.y}
                  width={d.rect.width}
                  height={d.rect.height}
                  fill={activeTheme.ink}
                />
              ) : (
                <line
                  x1={d.rect.x}
                  y1={d.rect.y}
                  x2={d.rect.x + d.rect.width}
                  y2={d.rect.y}
                  stroke={isRuled ? activeTheme.ink : activeTheme.accent}
                  strokeWidth={(isHairline ? 2 : 3.5) * s}
                />
              )}
              {d.headingLines.map((line, i) => (
                <text
                  key={i}
                  x={d.rect.x + padX}
                  y={d.rect.y + (isBlock ? 46 : 42) * s + i * d.headingFontSize * 1.1}
                  fill={isBlock ? activeTheme.paper : activeTheme.ink}
                  fontFamily={activeTheme.fonts.display}
                  fontSize={d.headingFontSize}
                  fontWeight={700}
                >
                  {line}
                </text>
              ))}
              <text
                x={d.rect.x + padX}
                y={coordY}
                fill={
                  isBlock ? activeTheme.paper : isHairline ? activeTheme.accent : activeTheme.ink
                }
                fontFamily={activeTheme.fonts.figures}
                fontSize={coordFont}
                fontWeight={700}
                style={{ fontVariantNumeric: 'tabular-nums' }}
              >
                {`${d.latText} · ${d.lonText}`}
              </text>
              {d.detailLines.map((line, i) => (
                <text
                  key={i}
                  x={d.rect.x + padX}
                  y={detailY + i * d.detailFontSize * 1.3}
                  fill={isBlock ? activeTheme.paper : activeTheme.ink}
                  fontFamily={activeTheme.fonts.text}
                  fontSize={d.detailFontSize}
                  fontWeight={400}
                >
                  {line}
                </text>
              ))}
            </g>
          </svg>
        );
      }}
    </Frame>
  );
};

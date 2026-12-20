import React, { useId } from 'react';
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from 'remotion';
import { useTheme } from '../core/ThemeContext';
import { layoutFoldedMap } from './foldedMap.layout';
import { backdropPalette, cyclePhase, safeSvgId, type BackdropBase } from './shared';

export type FoldedMapProps = BackdropBase;

export const FoldedMap: React.FC<FoldedMapProps> = ({
  theme: themeProp,
  seed = 79,
  loop = 8,
  intensity = 1,
  paper = true,
  style,
  children,
}) => {
  const frame = useCurrentFrame();
  const { width, height, fps } = useVideoConfig();
  const activeTheme = useTheme(themeProp);
  const uid = safeSvgId(useId(), 'np-map');
  const phase = cyclePhase(frame, fps, loop);
  const layout = layoutFoldedMap({ width, height, phase, theme: activeTheme, seed, intensity });
  const pal = backdropPalette(activeTheme);
  const sw = layout.scale;
  const shadowColor = pal.isNight ? '#000000' : pal.ink;
  const ridgeColor = pal.isNight ? activeTheme.ink : '#FFFFFF';

  return (
    <AbsoluteFill
      style={{
        backgroundColor: paper ? activeTheme.paper : 'transparent',
        overflow: 'hidden',
        ...style,
      }}
    >
      <svg
        width={layout.width}
        height={layout.height}
        viewBox={`0 0 ${layout.width} ${layout.height}`}
        style={{ position: 'absolute', inset: 0, display: 'block', pointerEvents: 'none' }}
      >
        <defs>
          <pattern
            id={`${uid}-hatch`}
            width={12 * sw}
            height={12 * sw}
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(45)"
          >
            <line x1={0} y1={0} x2={0} y2={12 * sw} stroke={pal.ink} strokeWidth={1.8 * sw} />
          </pattern>
          <linearGradient id={`${uid}-sr`} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor={shadowColor} stopOpacity={1} />
            <stop offset="100%" stopColor={shadowColor} stopOpacity={0} />
          </linearGradient>
          <linearGradient id={`${uid}-sl`} x1="100%" y1="0%" x2="0%" y2="0%">
            <stop offset="0%" stopColor={shadowColor} stopOpacity={1} />
            <stop offset="100%" stopColor={shadowColor} stopOpacity={0} />
          </linearGradient>
          <linearGradient id={`${uid}-sd`} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor={shadowColor} stopOpacity={1} />
            <stop offset="100%" stopColor={shadowColor} stopOpacity={0} />
          </linearGradient>
          <linearGradient id={`${uid}-su`} x1="0%" y1="100%" x2="0%" y2="0%">
            <stop offset="0%" stopColor={shadowColor} stopOpacity={1} />
            <stop offset="100%" stopColor={shadowColor} stopOpacity={0} />
          </linearGradient>
        </defs>

        {layout.panels.map((panel, idx) =>
          panel.shaded || panel.hatched ? (
            <rect
              key={`p-${idx}`}
              x={panel.rect.x}
              y={panel.rect.y}
              width={panel.rect.width}
              height={panel.rect.height}
              fill={panel.hatched ? `url(#${uid}-hatch)` : shadowColor}
              fillOpacity={panel.opacity}
            />
          ) : null,
        )}

        {layout.graticule.map((g, idx) => (
          <path
            key={`g-${idx}`}
            d={g.d}
            fill="none"
            stroke={pal.rule}
            strokeOpacity={g.opacity}
            strokeWidth={1.3 * sw}
            strokeDasharray={g.dash}
          />
        ))}

        <path
          d={layout.routePath}
          fill="none"
          stroke={pal.accent}
          strokeOpacity={layout.routeOpacity}
          strokeWidth={(pal.isWire ? 3.2 : 2.3) * sw}
          strokeDasharray={pal.isNight ? `${Math.round(8 * sw)} ${Math.round(6 * sw)}` : undefined}
        />

        {layout.creases.map((c, idx) => {
          const isVert = c.orientation === 'vertical';
          const backW = c.shadowWidth * 0.45;
          return (
            <g key={`c-${idx}`}>
              {pal.isWire ? (
                <rect
                  x={isVert ? c.x1 : 0}
                  y={isVert ? 0 : c.y1}
                  width={isVert ? c.shadowWidth : layout.width}
                  height={isVert ? layout.height : c.shadowWidth}
                  fill={`url(#${uid}-hatch)`}
                  fillOpacity={c.shadowOpacity}
                />
              ) : (
                <>
                  <rect
                    x={isVert ? c.x1 : 0}
                    y={isVert ? 0 : c.y1}
                    width={isVert ? c.shadowWidth : layout.width}
                    height={isVert ? layout.height : c.shadowWidth}
                    fill={`url(#${uid}-${isVert ? 'sr' : 'sd'})`}
                    fillOpacity={c.shadowOpacity}
                  />
                  {c.valley && (
                    <rect
                      x={isVert ? c.x1 - backW : 0}
                      y={isVert ? 0 : c.y1 - backW}
                      width={isVert ? backW : layout.width}
                      height={isVert ? layout.height : backW}
                      fill={`url(#${uid}-${isVert ? 'sl' : 'su'})`}
                      fillOpacity={c.shadowOpacity * 0.45}
                    />
                  )}
                  <line
                    x1={isVert ? c.x1 - 2 * sw : 0}
                    y1={isVert ? 0 : c.y1 - 2 * sw}
                    x2={isVert ? c.x2 - 2 * sw : layout.width}
                    y2={isVert ? layout.height : c.y2 - 2 * sw}
                    stroke={ridgeColor}
                    strokeOpacity={c.highlightOpacity}
                    strokeWidth={2 * sw}
                  />
                </>
              )}
              <line
                x1={c.x1}
                y1={c.y1}
                x2={c.x2}
                y2={c.y2}
                stroke={c.valley ? pal.ink : pal.muted}
                strokeOpacity={c.opacity}
                strokeWidth={c.strokeWidth}
                strokeDasharray={c.dash}
              />
            </g>
          );
        })}

        {layout.neatline && (
          <rect
            x={layout.neatline.x}
            y={layout.neatline.y}
            width={layout.neatline.width}
            height={layout.neatline.height}
            fill="none"
            stroke={pal.ink}
            strokeOpacity={0.42 * (intensity ?? 1)}
            strokeWidth={1.8 * sw}
          />
        )}
      </svg>
      {children}
    </AbsoluteFill>
  );
};

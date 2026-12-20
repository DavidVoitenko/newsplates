import React from 'react';
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from 'remotion';
import { useTheme } from '../core/ThemeContext';
import { layoutDotMatrix } from './dotMatrix.layout';
import { backdropPalette, cyclePhase, type BackdropBase } from './shared';

export type DotMatrixProps = BackdropBase;

export const DotMatrix: React.FC<DotMatrixProps> = ({
  theme: themeProp,
  seed = 67,
  loop = 8,
  intensity = 1,
  paper = true,
  style,
  children,
}) => {
  const frame = useCurrentFrame();
  const { width, height, fps } = useVideoConfig();
  const activeTheme = useTheme(themeProp);
  const phase = cyclePhase(frame, fps, loop);
  const layout = layoutDotMatrix({ width, height, phase, theme: activeTheme, seed, intensity });
  const pal = backdropPalette(activeTheme);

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
        {layout.points.map((pt, idx) => {
          const color = pt.accent ? pal.accent : pal.ink;
          if (layout.glyph === 'punch') {
            const w = pt.size * 1.9;
            const h = pt.size * 1.1;
            return (
              <rect
                key={idx}
                x={pt.x - w / 2}
                y={pt.y - h / 2}
                width={w}
                height={h}
                fill={pt.hollow ? 'none' : color}
                fillOpacity={pt.hollow ? 0 : pt.opacity}
                stroke={pt.hollow ? color : 'none'}
                strokeOpacity={pt.hollow ? pt.opacity : 0}
                strokeWidth={layout.strokeWidth}
              />
            );
          }
          if (layout.glyph === 'cross') {
            return (
              <g
                key={idx}
                stroke={color}
                strokeOpacity={pt.opacity}
                strokeWidth={layout.strokeWidth}
              >
                <line x1={pt.x - pt.size} y1={pt.y} x2={pt.x + pt.size} y2={pt.y} />
                <line x1={pt.x} y1={pt.y - pt.size} x2={pt.x} y2={pt.y + pt.size} />
              </g>
            );
          }
          if (layout.glyph === 'reticle') {
            if (pt.accent) {
              const r = pt.size * 1.35;
              const pts = `${pt.x.toFixed(1)},${(pt.y - r).toFixed(1)} ${(pt.x + r).toFixed(1)},${pt.y.toFixed(1)} ${pt.x.toFixed(1)},${(pt.y + r).toFixed(1)} ${(pt.x - r).toFixed(1)},${pt.y.toFixed(1)}`;
              return (
                <polygon
                  key={idx}
                  points={pts}
                  fill="none"
                  stroke={color}
                  strokeOpacity={pt.opacity}
                  strokeWidth={layout.strokeWidth}
                />
              );
            }
            return (
              <circle
                key={idx}
                cx={pt.x}
                cy={pt.y}
                r={pt.size * 0.48}
                fill={color}
                fillOpacity={pt.opacity}
              />
            );
          }
          return (
            <circle
              key={idx}
              cx={pt.x}
              cy={pt.y}
              r={pt.size * 0.58}
              fill={color}
              fillOpacity={pt.opacity}
            />
          );
        })}
      </svg>
      {children}
    </AbsoluteFill>
  );
};

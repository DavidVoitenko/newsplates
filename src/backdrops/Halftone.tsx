import React from 'react';
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from 'remotion';
import { useTheme } from '../core/ThemeContext';
import { layoutHalftone } from './halftone.layout';
import { backdropPalette, cyclePhase, type BackdropBase } from './shared';

export interface HalftoneProps extends BackdropBase {
  /** Multiplier for halftone screen frequency (0.5..2). Defaults to 1. */
  density?: number;
}

export const Halftone: React.FC<HalftoneProps> = ({
  theme: themeProp,
  seed = 11,
  loop = 8,
  intensity = 1,
  paper = true,
  density = 1,
  style,
  children,
}) => {
  const frame = useCurrentFrame();
  const { width, height, fps } = useVideoConfig();
  const activeTheme = useTheme(themeProp);
  const phase = cyclePhase(frame, fps, loop);
  const layout = layoutHalftone({
    width,
    height,
    phase,
    theme: activeTheme,
    seed,
    intensity,
    density,
  });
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
        {layout.dots.map((dot, idx) => {
          const color = dot.accent ? pal.accent : pal.ink;
          if (layout.shape === 'square') {
            const side = dot.radius * 1.75;
            return (
              <rect
                key={idx}
                x={dot.x - side / 2}
                y={dot.y - side / 2}
                width={side}
                height={side}
                fill={dot.hollow ? 'none' : color}
                fillOpacity={dot.hollow ? 0 : dot.opacity}
                stroke={dot.hollow ? color : 'none'}
                strokeOpacity={dot.hollow ? dot.opacity : 0}
                strokeWidth={layout.strokeWidth}
              />
            );
          }
          if (layout.shape === 'diamond') {
            const r = dot.radius * 1.25;
            const pts = `${dot.x.toFixed(1)},${(dot.y - r).toFixed(1)} ${(dot.x + r).toFixed(1)},${dot.y.toFixed(1)} ${dot.x.toFixed(1)},${(dot.y + r).toFixed(1)} ${(dot.x - r).toFixed(1)},${dot.y.toFixed(1)}`;
            return <polygon key={idx} points={pts} fill={color} fillOpacity={dot.opacity} />;
          }
          return (
            <circle
              key={idx}
              cx={dot.x}
              cy={dot.y}
              r={dot.radius}
              fill={dot.hollow ? 'none' : color}
              fillOpacity={dot.hollow ? 0 : dot.opacity}
              stroke={dot.hollow ? color : 'none'}
              strokeOpacity={dot.hollow ? dot.opacity : 0}
              strokeWidth={layout.strokeWidth}
            />
          );
        })}
      </svg>
      {children}
    </AbsoluteFill>
  );
};

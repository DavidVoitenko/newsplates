import React from 'react';
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from 'remotion';
import { useTheme } from '../core/ThemeContext';
import { layoutContourLines } from './contourLines.layout';
import { backdropPalette, cyclePhase, type BackdropBase } from './shared';

export type ContourLinesProps = BackdropBase;

export const ContourLines: React.FC<ContourLinesProps> = ({
  theme: themeProp,
  seed = 23,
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
  const layout = layoutContourLines({ width, height, phase, theme: activeTheme, seed, intensity });
  const pal = backdropPalette(activeTheme);
  const lineJoin = layout.mode === 'faceted' ? 'miter' : 'round';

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
        {layout.paths.map((item, idx) => (
          <path
            key={idx}
            d={item.d}
            fill="none"
            stroke={item.accent ? pal.accent : item.indexLine ? pal.ink : pal.muted}
            strokeOpacity={item.opacity}
            strokeWidth={item.strokeWidth}
            strokeDasharray={item.dash}
            strokeLinejoin={lineJoin}
            strokeLinecap="butt"
          />
        ))}
        {layout.ticks.map((tick, idx) => (
          <g
            key={`t-${idx}`}
            stroke={pal.accent}
            strokeOpacity={tick.opacity}
            strokeWidth={1.3 * layout.scale}
          >
            <line x1={tick.x - tick.size} y1={tick.y} x2={tick.x + tick.size} y2={tick.y} />
            <line x1={tick.x} y1={tick.y - tick.size} x2={tick.x} y2={tick.y + tick.size} />
          </g>
        ))}
      </svg>
      {children}
    </AbsoluteFill>
  );
};

import React, { useId } from 'react';
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from 'remotion';
import { useTheme } from '../core/ThemeContext';
import { backdropPalette, cyclePhase, safeSvgId, type BackdropBase } from './shared';
import { layoutTileGrid } from './tileGrid.layout';

export type TileGridProps = BackdropBase;

export const TileGrid: React.FC<TileGridProps> = ({
  theme: themeProp,
  seed = 41,
  loop = 8,
  intensity = 1,
  paper = true,
  style,
  children,
}) => {
  const frame = useCurrentFrame();
  const { width, height, fps } = useVideoConfig();
  const activeTheme = useTheme(themeProp);
  const rawId = useId();
  const hatchId = safeSvgId(rawId, 'np-tile-hatch');
  const phase = cyclePhase(frame, fps, loop);
  const layout = layoutTileGrid({ width, height, phase, theme: activeTheme, seed, intensity });
  const pal = backdropPalette(activeTheme);
  const sw = layout.scale;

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
            id={hatchId}
            width={10 * sw}
            height={10 * sw}
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(-45)"
          >
            <line x1={0} y1={0} x2={0} y2={10 * sw} stroke={pal.ink} strokeWidth={1.8 * sw} />
          </pattern>
        </defs>
        {layout.cells.map((cell, idx) => (
          <g key={idx}>
            <path
              d={cell.path}
              fill={cell.hatched ? `url(#${hatchId})` : 'none'}
              fillOpacity={cell.hatched ? cell.opacity : 0}
              stroke={cell.active ? pal.accent : pal.rule}
              strokeOpacity={cell.opacity}
              strokeWidth={cell.strokeWidth}
              strokeDasharray={cell.dash}
            />
            {layout.geometry === 'square' && cell.active && (
              <polygon
                points={`${cell.cx.toFixed(1)},${(cell.cy - cell.height * 0.2).toFixed(1)} ${(cell.cx + cell.width * 0.2).toFixed(1)},${cell.cy.toFixed(1)} ${cell.cx.toFixed(1)},${(cell.cy + cell.height * 0.2).toFixed(1)} ${(cell.cx - cell.width * 0.2).toFixed(1)},${cell.cy.toFixed(1)}`}
                fill="none"
                stroke={pal.accent}
                strokeOpacity={cell.opacity * 0.9}
                strokeWidth={1.2 * sw}
              />
            )}
            {layout.geometry === 'brackets' && cell.active && (
              <g stroke={pal.accent} strokeOpacity={cell.opacity * 1.15} strokeWidth={1.2 * sw}>
                <line x1={cell.cx - 6 * sw} y1={cell.cy} x2={cell.cx + 6 * sw} y2={cell.cy} />
                <line x1={cell.cx} y1={cell.cy - 6 * sw} x2={cell.cx} y2={cell.cy + 6 * sw} />
              </g>
            )}
          </g>
        ))}
      </svg>
      {children}
    </AbsoluteFill>
  );
};

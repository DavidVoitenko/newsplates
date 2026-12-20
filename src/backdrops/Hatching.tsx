import React, { useId } from 'react';
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from 'remotion';
import { useTheme } from '../core/ThemeContext';
import { layoutHatching } from './hatching.layout';
import { backdropPalette, cyclePhase, safeSvgId, type BackdropBase } from './shared';

export type HatchingProps = BackdropBase;

export const Hatching: React.FC<HatchingProps> = ({
  theme: themeProp,
  seed = 53,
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
  const idA = safeSvgId(rawId, 'np-hatch-a');
  const idB = safeSvgId(rawId, 'np-hatch-b');
  const phase = cyclePhase(frame, fps, loop);
  const layout = layoutHatching({ width, height, phase, theme: activeTheme, seed, intensity });
  const pal = backdropPalette(activeTheme);
  const ids = [idA, idB] as const;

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
          {layout.layers.map((layer, idx) => (
            <pattern
              key={ids[idx]}
              id={ids[idx]}
              width={layer.tileWidth}
              height={layer.spacing}
              patternUnits="userSpaceOnUse"
              patternTransform={`rotate(${layer.angleDeg.toFixed(3)} ${(layout.width / 2).toFixed(1)} ${(layout.height / 2).toFixed(1)}) translate(0 ${layer.shift.toFixed(2)})`}
            >
              <line
                x1={0}
                y1={layer.spacing / 2}
                x2={layer.tileWidth}
                y2={layer.spacing / 2}
                stroke={layer.accent ? pal.accent : idx === 0 ? pal.ink : pal.muted}
                strokeOpacity={layer.opacity}
                strokeWidth={layer.strokeWidth}
                strokeDasharray={layer.dash}
              />
            </pattern>
          ))}
        </defs>
        <rect x={0} y={0} width={layout.width} height={layout.height} fill={`url(#${idA})`} />
        <rect x={0} y={0} width={layout.width} height={layout.height} fill={`url(#${idB})`} />
        {layout.datumRule && (
          <line
            x1={layout.datumRule.x1}
            y1={layout.datumRule.y1}
            x2={layout.datumRule.x2}
            y2={layout.datumRule.y2}
            stroke={pal.accent}
            strokeOpacity={layout.datumRule.opacity}
            strokeWidth={1.6 * layout.scale}
          />
        )}
      </svg>
      {children}
    </AbsoluteFill>
  );
};

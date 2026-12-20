import React from 'react';
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from 'remotion';
import { useTheme } from '../core/ThemeContext';
import { layoutRuledPaper } from './ruledPaper.layout';
import { backdropPalette, cyclePhase, type BackdropBase } from './shared';

export type RuledPaperProps = BackdropBase;

export const RuledPaper: React.FC<RuledPaperProps> = ({
  theme: themeProp,
  seed = 17,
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
  const layout = layoutRuledPaper({ width, height, phase, theme: activeTheme, seed, intensity });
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
        {pal.isLedger ? (
          <rect
            x={0}
            y={layout.cursorY}
            width={layout.width}
            height={layout.cursorHeight}
            fill={pal.accent}
            fillOpacity={layout.cursorOpacity}
          />
        ) : (
          <line
            x1={0}
            y1={layout.cursorY}
            x2={layout.width}
            y2={layout.cursorY}
            stroke={pal.accent}
            strokeOpacity={layout.cursorOpacity}
            strokeWidth={layout.cursorHeight}
          />
        )}
        {layout.lines.map((line, i) => (
          <line
            key={`h-${i}`}
            x1={0}
            y1={line.y}
            x2={layout.width}
            y2={line.y}
            stroke={line.major ? pal.ink : pal.rule}
            strokeOpacity={line.opacity}
            strokeWidth={line.strokeWidth}
            strokeDasharray={line.dash}
          />
        ))}
        {layout.verticals.map((v, i) => (
          <line
            key={`v-${i}`}
            x1={v.x}
            y1={0}
            x2={v.x}
            y2={layout.height}
            stroke={v.accent ? pal.accent : pal.rule}
            strokeOpacity={v.opacity}
            strokeWidth={v.strokeWidth}
            strokeDasharray={v.dash}
          />
        ))}
        {layout.punches.map((p, i) => (
          <rect
            key={`p-${i}`}
            x={p.x}
            y={p.y}
            width={p.width}
            height={p.height}
            fill={pal.ink}
            fillOpacity={p.opacity}
          />
        ))}
      </svg>
      {children}
    </AbsoluteFill>
  );
};

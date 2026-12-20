import React, { useId } from 'react';
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from 'remotion';
import { useTheme } from '../core/ThemeContext';
import { layoutPressSheet } from './pressSheet.layout';
import { backdropPalette, cyclePhase, safeSvgId, type BackdropBase } from './shared';

export type PressSheetProps = BackdropBase;

export const PressSheet: React.FC<PressSheetProps> = ({
  theme: themeProp,
  seed = 31,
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
  const stripId = safeSvgId(rawId, 'np-press-strip');
  const hatchId = safeSvgId(rawId, 'np-press-hatch');
  const phase = cyclePhase(frame, fps, loop);
  const layout = layoutPressSheet({ width, height, phase, theme: activeTheme, seed, intensity });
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
            width={8 * sw}
            height={8 * sw}
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(45)"
          >
            <line x1={0} y1={0} x2={0} y2={8 * sw} stroke={pal.ink} strokeWidth={2 * sw} />
          </pattern>
          <pattern
            id={stripId}
            width={layout.stripTile}
            height={layout.stripHeight}
            patternUnits="userSpaceOnUse"
            patternTransform={`translate(${layout.stripShift.toFixed(2)} 0)`}
          >
            {layout.swatches.map((s, idx) => (
              <rect
                key={idx}
                x={s.x}
                y={0}
                width={s.width}
                height={layout.stripHeight}
                fill={
                  s.kind === 'hollow'
                    ? 'none'
                    : s.kind === 'hatched'
                      ? `url(#${hatchId})`
                      : s.kind === 'accent'
                        ? pal.accent
                        : pal.ink
                }
                fillOpacity={s.kind === 'hollow' ? 0 : s.opacity}
                stroke={s.kind === 'hollow' ? pal.ink : 'none'}
                strokeOpacity={s.kind === 'hollow' ? s.opacity : 0}
                strokeWidth={1.4 * sw}
              />
            ))}
          </pattern>
        </defs>

        <rect
          x={layout.trimRect.x}
          y={layout.stripY}
          width={layout.trimRect.width}
          height={layout.stripHeight}
          fill={`url(#${stripId})`}
        />
        <rect
          x={layout.trimRect.x}
          y={layout.trimRect.y}
          width={layout.trimRect.width}
          height={layout.trimRect.height}
          fill="none"
          stroke={pal.rule}
          strokeOpacity={layout.markOpacity}
          strokeWidth={layout.trimStrokeWidth}
          strokeDasharray={layout.trimDash}
        />
        {layout.innerTrimRect && (
          <rect
            x={layout.innerTrimRect.x}
            y={layout.innerTrimRect.y}
            width={layout.innerTrimRect.width}
            height={layout.innerTrimRect.height}
            fill="none"
            stroke={pal.isNight ? pal.accent : pal.rule}
            strokeOpacity={layout.markOpacity * 0.7}
            strokeWidth={1 * sw}
            strokeDasharray={layout.trimDash}
          />
        )}
        {layout.spineFold && (
          <line
            x1={layout.spineFold.x1}
            y1={layout.spineFold.y1}
            x2={layout.spineFold.x2}
            y2={layout.spineFold.y2}
            stroke={pal.accent}
            strokeOpacity={layout.markOpacity * 1.15}
            strokeWidth={1.4 * sw}
            strokeDasharray={`${Math.round(8 * sw)} ${Math.round(8 * sw)}`}
          />
        )}
        {layout.corners.map((c, idx) => (
          <g
            key={`c-${idx}`}
            stroke={pal.ink}
            strokeOpacity={layout.markOpacity * 1.35}
            strokeWidth={layout.trimStrokeWidth}
          >
            <line x1={c.x} y1={c.y} x2={c.x + c.dx * c.arm} y2={c.y} />
            <line x1={c.x} y1={c.y} x2={c.x} y2={c.y + c.dy * c.arm} />
          </g>
        ))}
        {layout.targets.map((t, idx) => (
          <g
            key={`t-${idx}`}
            stroke={idx === 0 || layout.variant === 'negative' ? pal.accent : pal.ink}
            strokeOpacity={t.opacity}
            strokeWidth={1.4 * sw}
          >
            <circle cx={t.cx} cy={t.cy} r={t.radius} fill="none" />
            <line x1={t.cx - t.cross} y1={t.cy} x2={t.cx + t.cross} y2={t.cy} />
            <line x1={t.cx} y1={t.cy - t.cross} x2={t.cx} y2={t.cy + t.cross} />
          </g>
        ))}
      </svg>
      {children}
    </AbsoluteFill>
  );
};

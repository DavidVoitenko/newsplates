import React from 'react';
import type { Theme, Tick } from '../core/types';

export interface AxisProps {
  orientation: 'top' | 'bottom' | 'left';
  ticks: readonly Tick[];
  originX?: number;
  originY?: number;
  length: number;
  crossLength: number;
  zeroPosition?: number;
  showGrid?: boolean;
  fontSize: number;
  theme: Theme;
  progress?: number;
}

export const Axis: React.FC<AxisProps> = ({
  orientation,
  ticks,
  originX = 0,
  originY = 0,
  length,
  crossLength,
  zeroPosition,
  showGrid = true,
  fontSize,
  theme,
  progress = 1,
}) => {
  const isBlock = theme.frame === 'block';
  const isHairline = theme.frame === 'hairline';
  const gridOpacity = isBlock ? 0.24 : isHairline ? 0.75 : 0.7;
  const gridDash = isHairline ? '4 6' : undefined;
  const tickColor = isBlock ? theme.ink : theme.muted;

  if (orientation === 'left') {
    return (
      <g opacity={progress}>
        {ticks.map((tick, idx) => {
          const isZero = Math.abs(tick.value) < 1e-9;
          return (
            <g key={idx}>
              {showGrid && (
                <line
                  x1={originX}
                  y1={tick.position}
                  x2={originX + crossLength}
                  y2={tick.position}
                  stroke={isZero ? theme.ink : theme.rule}
                  strokeWidth={isZero ? (isBlock ? 3 : 2) : 1}
                  strokeDasharray={isZero ? undefined : gridDash}
                  opacity={isZero ? 1 : gridOpacity}
                />
              )}
              <text
                x={originX - Math.round(fontSize * 0.45)}
                y={tick.position}
                textAnchor="end"
                dominantBaseline="middle"
                fill={isZero ? theme.ink : tickColor}
                fontFamily={theme.fonts.figures}
                fontSize={fontSize}
                fontWeight={isBlock || isZero ? 700 : 500}
                style={{ fontVariantNumeric: 'tabular-nums' }}
              >
                {tick.label}
              </text>
            </g>
          );
        })}
        {zeroPosition !== undefined && (
          <line
            x1={originX}
            y1={zeroPosition}
            x2={originX + crossLength}
            y2={zeroPosition}
            stroke={theme.ink}
            strokeWidth={isBlock ? 3 : 2}
          />
        )}
      </g>
    );
  }

  const isTop = orientation === 'top';
  const gridY1 = isTop ? originY : originY - crossLength;
  const gridY2 = isTop ? originY + crossLength : originY;
  const labelY = isTop
    ? originY - Math.round(fontSize * 0.48)
    : originY + Math.round(fontSize * 1.15);

  return (
    <g opacity={progress}>
      <line
        x1={originX}
        y1={originY}
        x2={originX + length}
        y2={originY}
        stroke={isBlock ? theme.ink : theme.rule}
        strokeWidth={isBlock ? 2.5 : 1.5}
      />
      {ticks.map((tick, idx) => {
        const isZero = Math.abs(tick.value) < 1e-9;
        const nearStart = tick.position - originX < fontSize * 1.2;
        const nearEnd = originX + length - tick.position < fontSize * 1.2;
        const anchor = nearStart ? 'start' : nearEnd ? 'end' : 'middle';
        return (
          <g key={idx}>
            {showGrid && (
              <line
                x1={tick.position}
                y1={gridY1}
                x2={tick.position}
                y2={gridY2}
                stroke={isZero ? theme.ink : theme.rule}
                strokeWidth={isZero ? (isBlock ? 3 : 2) : 1}
                strokeDasharray={isZero ? undefined : gridDash}
                opacity={isZero ? 1 : gridOpacity}
              />
            )}
            <line
              x1={tick.position}
              y1={originY}
              x2={tick.position}
              y2={isTop ? originY - 6 : originY + 6}
              stroke={theme.ink}
              strokeWidth={isBlock ? 2 : 1.5}
            />
            <text
              x={tick.position}
              y={labelY}
              textAnchor={anchor}
              dominantBaseline={isTop ? 'auto' : 'alphabetic'}
              fill={isZero ? theme.ink : tickColor}
              fontFamily={theme.fonts.figures}
              fontSize={fontSize}
              fontWeight={isBlock || isZero ? 700 : 500}
              style={{ fontVariantNumeric: 'tabular-nums' }}
            >
              {tick.label}
            </text>
          </g>
        );
      })}
      {zeroPosition !== undefined && (
        <line
          x1={zeroPosition}
          y1={gridY1}
          x2={zeroPosition}
          y2={gridY2}
          stroke={theme.ink}
          strokeWidth={isBlock ? 3 : 2.5}
        />
      )}
    </g>
  );
};

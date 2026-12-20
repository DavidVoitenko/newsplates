import React from 'react';
import { measureTextWidth } from '../core/text';
import type { FontWeightProfile, Theme } from '../core/types';

export interface LabelProps {
  x: number;
  y: number;
  text: string;
  subtext?: string;
  fontSize: number;
  subtextSize?: number;
  color?: string;
  subtextColor?: string;
  background?: string;
  borderColor?: string;
  anchor?: 'start' | 'middle' | 'end';
  font?: FontWeightProfile;
  bold?: boolean;
  paddingX?: number;
  paddingY?: number;
  progress?: number;
  theme: Theme;
}

export const Label: React.FC<LabelProps> = ({
  x,
  y,
  text,
  subtext,
  fontSize,
  subtextSize,
  color,
  subtextColor,
  background,
  borderColor,
  anchor = 'start',
  font = 'text',
  bold = false,
  paddingX = 10,
  paddingY = 5,
  progress = 1,
  theme,
}) => {
  const family = theme.fonts[font];
  const subSize = subtextSize ?? Math.round(fontSize * 0.9);
  const w1 = measureTextWidth(text, fontSize, font);
  const w2 = subtext ? measureTextWidth(subtext, subSize, 'figures') : 0;
  const boxW = Math.max(w1, w2) + paddingX * 2;
  const boxH = (subtext ? fontSize + subSize * 1.15 : fontSize) + paddingY * 2;
  const boxX = anchor === 'start' ? x : anchor === 'end' ? x - boxW : x - boxW / 2;
  const boxY = y - boxH / 2;
  const textX =
    anchor === 'start' ? boxX + paddingX : anchor === 'end' ? boxX + boxW - paddingX : x;

  return (
    <g opacity={progress}>
      {background && (
        <rect
          x={boxX}
          y={boxY}
          width={boxW}
          height={boxH}
          fill={background}
          stroke={borderColor}
          strokeWidth={borderColor ? 2 : 0}
        />
      )}
      <text
        x={background ? textX : x}
        y={subtext ? y - subSize * 0.42 : y}
        textAnchor={anchor}
        dominantBaseline="middle"
        fill={color ?? theme.ink}
        fontFamily={family}
        fontSize={fontSize}
        fontWeight={bold ? 700 : 500}
        style={font === 'figures' ? { fontVariantNumeric: 'tabular-nums' } : undefined}
      >
        {text}
      </text>
      {subtext && (
        <text
          x={background ? textX : x}
          y={y + fontSize * 0.62}
          textAnchor={anchor}
          dominantBaseline="middle"
          fill={subtextColor ?? color ?? theme.muted}
          fontFamily={theme.fonts.figures}
          fontSize={subSize}
          fontWeight={700}
          style={{ fontVariantNumeric: 'tabular-nums' }}
        >
          {subtext}
        </text>
      )}
    </g>
  );
};

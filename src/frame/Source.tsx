import React from 'react';
import { truncateText } from '../core/text';
import type { Theme } from '../core/types';

export interface SourceProps {
  source?: string;
  note?: string;
  width: number;
  scale: number;
  theme: Theme;
  progress: number;
}

export const Source: React.FC<SourceProps> = ({ source, note, width, scale, theme, progress }) => {
  if (!source && !note) return null;
  const fontSize = Math.round(26 * scale);
  const profile = theme.frame === 'ruled' || theme.frame === 'hairline' ? 'figures' : 'text';
  const noteText = note ? truncateText(note, width * 0.35, fontSize, profile) : '';
  const sourceBudget = noteText ? width * 0.62 : width;
  const sourceText = source ? truncateText(source, sourceBudget, fontSize, profile) : '';
  const isBlock = theme.frame === 'block';
  const isRuled = theme.frame === 'ruled';

  return (
    <div style={{ opacity: progress }}>
      {isRuled ? (
        <div style={{ marginBottom: Math.round(10 * scale) }}>
          <div style={{ height: 1, backgroundColor: theme.rule }} />
          <div style={{ height: 3 }} />
          <div style={{ height: 1, backgroundColor: theme.rule }} />
        </div>
      ) : (
        <div
          style={{
            height: isBlock
              ? Math.max(2, Math.round(3 * scale))
              : Math.max(1, Math.round(1.5 * scale)),
            backgroundColor: isBlock ? theme.ink : theme.rule,
            marginBottom: Math.round(10 * scale),
          }}
        />
      )}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'baseline',
          fontFamily: profile === 'figures' ? theme.fonts.figures : theme.fonts.text,
          fontSize,
          fontWeight: isBlock ? 700 : 400,
          lineHeight: 1.2,
          color: isBlock ? theme.ink : theme.muted,
          letterSpacing: isRuled ? '-0.01em' : 0,
        }}
      >
        <span style={{ display: 'flex', alignItems: 'center', gap: Math.round(10 * scale) }}>
          {isBlock && (
            <span
              style={{
                display: 'inline-block',
                width: Math.round(10 * scale),
                height: Math.round(10 * scale),
                backgroundColor: theme.ink,
              }}
            />
          )}
          {sourceText}
        </span>
        {noteText && <span>{noteText}</span>}
      </div>
    </div>
  );
};

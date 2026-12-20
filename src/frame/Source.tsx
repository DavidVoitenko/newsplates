import React from 'react';
import { wrapWords } from '../core/text';
import type { FontWeightProfile, Theme } from '../core/types';

export interface SourceMetrics {
  height: number;
  fontSize: number;
  profile: FontWeightProfile;
  sourceLines: string[];
  noteLines: string[];
}

export const measureSource = (
  source: string | undefined,
  note: string | undefined,
  width: number,
  scale: number,
  theme: Theme,
): SourceMetrics => {
  const fontSize = Math.round(26 * scale);
  const profile: FontWeightProfile =
    theme.frame === 'ruled' || theme.frame === 'hairline' ? 'figures' : 'text';
  const noteLines = note ? wrapWords(note, width * 0.35, fontSize, 2, profile).lines : [];
  const blockBadge = theme.frame === 'block' ? Math.round(20 * scale) : 0;
  const sourceBudget = Math.max(80, (noteLines.length > 0 ? width * 0.62 : width) - blockBadge);
  let sourceLines: string[] = [];
  if (source) {
    const two = wrapWords(source, sourceBudget, fontSize, 2, profile);
    sourceLines = two.fits
      ? two.lines
      : wrapWords(source, sourceBudget, fontSize, 3, profile).lines;
  }
  const lineCount = Math.max(sourceLines.length, noteLines.length);
  const height =
    lineCount === 0
      ? 0
      : Math.round(46 * scale) + Math.max(0, lineCount - 1) * Math.round(fontSize * 1.2);
  return { height, fontSize, profile, sourceLines, noteLines };
};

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
  const metrics = measureSource(source, note, width, scale, theme);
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
          alignItems: 'flex-start',
          fontFamily: metrics.profile === 'figures' ? theme.fonts.figures : theme.fonts.text,
          fontSize: metrics.fontSize,
          fontWeight: isBlock ? 700 : 400,
          lineHeight: 1.2,
          color: isBlock ? theme.ink : theme.muted,
          letterSpacing: isRuled ? '-0.01em' : 0,
        }}
      >
        <span style={{ display: 'flex', alignItems: 'flex-start', gap: Math.round(10 * scale) }}>
          {isBlock && (
            <span
              style={{
                display: 'inline-block',
                flexShrink: 0,
                marginTop: Math.round(metrics.fontSize * 0.35),
                width: Math.round(10 * scale),
                height: Math.round(10 * scale),
                backgroundColor: theme.ink,
              }}
            />
          )}
          <span>
            {metrics.sourceLines.map((line, i) => (
              <div key={i}>{line}</div>
            ))}
          </span>
        </span>
        {metrics.noteLines.length > 0 && (
          <span style={{ textAlign: 'right' }}>
            {metrics.noteLines.map((line, i) => (
              <div key={i}>{line}</div>
            ))}
          </span>
        )}
      </div>
    </div>
  );
};

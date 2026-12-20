import React from 'react';
import { fitText } from '../core/text';
import type { Theme } from '../core/types';

export interface HeadlineMetrics {
  height: number;
  titleFontSize: number;
  titleLines: string[];
  subtitleFontSize: number;
  subtitleLines: string[];
}

export const measureHeadline = (
  title: string,
  subtitle: string | undefined,
  width: number,
  scale: number,
  theme: Theme,
): HeadlineMetrics => {
  const isBlock = theme.frame === 'block';
  const padX = isBlock ? Math.round(28 * scale) : 0;
  const usable = Math.max(120, width - padX * 2);
  const preferredTitle = Math.round((isBlock ? 78 : 74) * scale);
  const minTitle = Math.round(42 * scale);
  const titleFit = fitText(title, {
    maxWidth: usable,
    preferredSize: preferredTitle,
    minSize: minTitle,
    maxLines: 2,
    profile: 'display',
  });
  const titleLineH = Math.round(titleFit.fontSize * 1.04);
  const titleBlockH = titleFit.lines.length * titleLineH + (isBlock ? Math.round(28 * scale) : 0);

  const subSize = Math.round(30 * scale);
  const subFit = subtitle
    ? fitText(subtitle, {
        maxWidth: width,
        preferredSize: subSize,
        minSize: Math.round(26 * scale),
        maxLines: 2,
        profile: 'text',
      })
    : null;
  const subLineH = subFit ? Math.round(subFit.fontSize * 1.24) : 0;
  const subBlockH = subFit ? subFit.lines.length * subLineH + Math.round(12 * scale) : 0;

  const chromeTop =
    theme.frame === 'top-rule'
      ? Math.round(24 * scale)
      : theme.frame === 'hairline'
        ? Math.round(16 * scale)
        : 0;
  const chromeBottom = Math.round(18 * scale);

  return {
    height: chromeTop + titleBlockH + subBlockH + chromeBottom,
    titleFontSize: titleFit.fontSize,
    titleLines: titleFit.lines,
    subtitleFontSize: subFit?.fontSize ?? subSize,
    subtitleLines: subFit?.lines ?? [],
  };
};

export interface HeadlineProps {
  title: string;
  subtitle?: string;
  metrics: HeadlineMetrics;
  scale: number;
  theme: Theme;
  progress: number;
}

export const Headline: React.FC<HeadlineProps> = ({
  subtitle,
  metrics,
  scale,
  theme,
  progress,
}) => {
  const shift = (1 - progress) * 10 * scale;
  const isBlock = theme.frame === 'block';
  const isTopRule = theme.frame === 'top-rule';
  const isRuled = theme.frame === 'ruled';
  const isHairline = theme.frame === 'hairline';

  return (
    <div style={{ opacity: progress, transform: `translateY(${shift.toFixed(2)}px)` }}>
      {isTopRule && (
        <div
          style={{
            display: 'flex',
            height: Math.max(4, Math.round(9 * scale)),
            marginBottom: Math.round(15 * scale),
            backgroundColor: theme.ink,
          }}
        >
          <div style={{ width: '18%', height: '100%', backgroundColor: theme.accent }} />
        </div>
      )}
      {isHairline && (
        <div
          style={{
            width: '14%',
            height: Math.max(2, Math.round(3 * scale)),
            marginBottom: Math.round(13 * scale),
            backgroundColor: theme.accent,
          }}
        />
      )}
      <div
        style={{
          backgroundColor: isBlock ? theme.ink : 'transparent',
          color: isBlock ? theme.paper : theme.ink,
          padding: isBlock ? `${Math.round(14 * scale)}px ${Math.round(28 * scale)}px` : 0,
          fontFamily: theme.fonts.display,
          fontSize: metrics.titleFontSize,
          fontWeight: 700,
          lineHeight: 1.04,
          letterSpacing: isBlock ? '0.01em' : '-0.012em',
          textTransform: isBlock ? 'uppercase' : 'none',
        }}
      >
        {metrics.titleLines.map((line, i) => (
          <div key={i}>{line}</div>
        ))}
      </div>
      {subtitle && metrics.subtitleLines.length > 0 && (
        <div
          style={{
            marginTop: Math.round(12 * scale),
            color: isBlock ? theme.ink : theme.muted,
            fontFamily: isRuled ? theme.fonts.figures : theme.fonts.text,
            fontSize: metrics.subtitleFontSize,
            fontWeight: isBlock ? 600 : 400,
            lineHeight: 1.24,
          }}
        >
          {metrics.subtitleLines.map((line, i) => (
            <div key={i}>{line}</div>
          ))}
        </div>
      )}
      <div style={{ marginTop: Math.round(14 * scale) }}>
        {isRuled ? (
          <>
            <div
              style={{ height: Math.max(2, Math.round(3 * scale)), backgroundColor: theme.ink }}
            />
            <div style={{ height: Math.max(2, Math.round(3 * scale)) }} />
            <div style={{ height: 1, backgroundColor: theme.rule }} />
          </>
        ) : (
          <div
            style={{
              height: isBlock
                ? Math.max(2, Math.round(3 * scale))
                : Math.max(1, Math.round(1.5 * scale)),
              backgroundColor: isBlock ? theme.ink : theme.rule,
            }}
          />
        )}
      </div>
    </div>
  );
};

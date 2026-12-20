import React from 'react';
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from 'remotion';
import { envelopeOpacity, revealProgress, timelineBudget } from '../core/motion';
import { resolveTheme } from '../core/theme';
import { ThemeProvider } from '../core/ThemeContext';
import type { ChartBase, Rect, Theme } from '../core/types';
import { Headline, measureHeadline, type HeadlineMetrics } from './Headline';
import { Source, measureSource } from './Source';

export interface FrameLayout {
  width: number;
  height: number;
  scale: number;
  header: Rect;
  plot: Rect;
  footer: Rect;
  headline: HeadlineMetrics;
  sourceLines: string[];
}

export interface FrameLayoutInput {
  width: number;
  height: number;
  title: string;
  subtitle?: string;
  source?: string;
  note?: string;
  theme: Theme;
}

export const computeFrameLayout = ({
  width,
  height,
  title,
  subtitle,
  source,
  note,
  theme,
}: FrameLayoutInput): FrameLayout => {
  const safeW = Math.max(320, width);
  const safeH = Math.max(240, height);
  const scale = Math.min(safeW, safeH) / 1080;
  const padX = Math.round((safeH > safeW ? 52 : 72) * scale);
  const padTop = Math.round(48 * scale);
  const padBottom = Math.round(42 * scale);
  const innerW = Math.max(160, safeW - padX * 2);

  const headline = measureHeadline(title, subtitle, innerW, scale, theme);
  const srcMetrics = measureSource(source, note, innerW, scale, theme);
  const footerH = srcMetrics.height;
  const gapTop = Math.round(22 * scale);
  const gapBottom = footerH > 0 ? Math.round(18 * scale) : 0;
  const plotY = padTop + headline.height + gapTop;
  const plotH = Math.max(120, safeH - plotY - padBottom - footerH - gapBottom);

  return {
    width: safeW,
    height: safeH,
    scale,
    header: { x: padX, y: padTop, width: innerW, height: headline.height },
    plot: { x: padX, y: plotY, width: innerW, height: plotH },
    footer: { x: padX, y: safeH - padBottom - footerH, width: innerW, height: footerH },
    headline,
    sourceLines: srcMetrics.sourceLines,
  };
};

export interface FrameProps extends ChartBase {
  note?: string;
  children: React.ReactNode | ((layout: FrameLayout, theme: Theme) => React.ReactNode);
}

export const Frame: React.FC<FrameProps> = ({
  title,
  subtitle,
  source,
  note,
  theme: themeProp,
  enter = 0,
  exit,
  style,
  children,
}) => {
  const frame = useCurrentFrame();
  const { width, height, fps, durationInFrames } = useVideoConfig();
  const theme = resolveTheme(themeProp);
  const layout = computeFrameLayout({ width, height, title, subtitle, source, note, theme });
  const budget = timelineBudget(durationInFrames, fps, enter, exit);
  const opacity = envelopeOpacity(frame, fps, durationInFrames, enter, exit);
  const headerProgress = revealProgress(frame, budget.enterFrame, Math.round(fps * 0.35));
  const footerProgress = revealProgress(
    frame,
    budget.enterFrame + Math.round(fps * 0.25),
    Math.round(fps * 0.35),
  );
  const s = layout.scale;
  const ruledBg =
    theme.frame === 'ruled'
      ? `repeating-linear-gradient(to bottom, transparent 0px, transparent ${Math.round(35 * s)}px, rgba(20, 33, 61, 0.07) ${Math.round(35 * s)}px, rgba(20, 33, 61, 0.07) ${Math.round(36 * s)}px)`
      : undefined;

  return (
    <ThemeProvider theme={theme}>
      <AbsoluteFill
        style={{
          backgroundColor: theme.paper,
          backgroundImage: ruledBg,
          color: theme.ink,
          fontFamily: theme.fonts.text,
          overflow: 'hidden',
          opacity,
          ...style,
        }}
      >
        {theme.frame === 'block' && (
          <div
            style={{
              position: 'absolute',
              inset: Math.round(18 * s),
              border: `${Math.max(3, Math.round(6 * s))}px solid ${theme.ink}`,
              pointerEvents: 'none',
            }}
          />
        )}
        {theme.frame === 'ruled' && (
          <div
            style={{
              position: 'absolute',
              top: 0,
              bottom: 0,
              left: Math.round(34 * s),
              width: 1,
              backgroundColor: 'rgba(181, 68, 43, 0.28)',
              pointerEvents: 'none',
            }}
          />
        )}
        {theme.frame === 'hairline' && (
          <div
            style={{
              position: 'absolute',
              inset: Math.round(20 * s),
              border: `1px solid ${theme.rule}`,
              pointerEvents: 'none',
            }}
          />
        )}
        <div
          style={{
            position: 'absolute',
            left: layout.header.x,
            top: layout.header.y,
            width: layout.header.width,
          }}
        >
          <Headline
            title={title}
            subtitle={subtitle}
            metrics={layout.headline}
            scale={s}
            theme={theme}
            progress={headerProgress}
          />
        </div>
        <div
          style={{
            position: 'absolute',
            left: layout.plot.x,
            top: layout.plot.y,
            width: layout.plot.width,
            height: layout.plot.height,
          }}
        >
          {typeof children === 'function' ? children(layout, theme) : children}
        </div>
        {(source || note) && (
          <div
            style={{
              position: 'absolute',
              left: layout.footer.x,
              top: layout.footer.y,
              width: layout.footer.width,
            }}
          >
            <Source
              source={source}
              note={note}
              width={layout.footer.width}
              scale={s}
              theme={theme}
              progress={footerProgress}
            />
          </div>
        )}
      </AbsoluteFill>
    </ThemeProvider>
  );
};

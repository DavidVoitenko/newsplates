import React, { useId } from 'react';
import { useCurrentFrame, useVideoConfig } from 'remotion';
import { revealProgress, staggerProgress, timelineBudget } from '../core/motion';
import type { ChartBase } from '../core/types';
import { Axis } from '../frame/Axis';
import { Frame } from '../frame/Frame';
import { WirePatternDefs, pickTextOnPaper, resolveSeriesStyle } from './palette';
import { layoutStackedArea, type StackedAreaSeries } from './StackedArea.layout';

export interface StackedAreaProps extends ChartBase {
  labels: readonly string[];
  series: readonly StackedAreaSeries[];
  mode?: 'raw' | 'percent';
  highlight?: string | number;
  prefix?: string;
  suffix?: string;
  decimals?: number;
  compact?: boolean;
  smooth?: boolean;
  labelPlacement?: 'auto' | 'rail';
}

export const StackedArea: React.FC<StackedAreaProps> = ({
  labels,
  series,
  mode = 'raw',
  highlight,
  prefix,
  suffix,
  decimals,
  compact,
  smooth = false,
  labelPlacement = 'auto',
  title,
  subtitle,
  source,
  theme,
  enter = 0,
  exit,
  style,
}) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const rawId = useId();
  const idBase = `np-area-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const budget = timelineBudget(durationInFrames, fps, enter, exit);

  return (
    <Frame
      title={title}
      subtitle={subtitle}
      source={source}
      theme={theme}
      enter={enter}
      exit={exit}
      style={style}
    >
      {(frameLayout, activeTheme) => {
        const layout = layoutStackedArea({
          labels,
          series,
          width: frameLayout.plot.width,
          height: frameLayout.plot.height,
          scale: frameLayout.scale,
          mode,
          highlight,
          prefix,
          suffix,
          decimals,
          compact,
          smooth,
          labelPlacement,
        });
        const s = frameLayout.scale;
        const isBlock = activeTheme.frame === 'block';
        const isRuled = activeTheme.frame === 'ruled';
        const isHairline = activeTheme.frame === 'hairline';
        const hasHighlight = layout.bands.some((b) => b.highlighted);
        const axisP = revealProgress(
          frame,
          budget.enterFrame + Math.round(fps * 0.08),
          Math.round(fps * 0.28),
        );
        const drawStart = budget.enterFrame + Math.round(fps * 0.22);
        const drawDur = Math.max(18, Math.round(fps * 1.05));
        const bandStagger = Math.max(2, Math.round(fps * 0.08));

        const bandStyles = layout.bands.map((b) =>
          resolveSeriesStyle(b.index, b.highlighted, hasHighlight, b.color, activeTheme, idBase),
        );

        return (
          <svg
            width={layout.width}
            height={layout.height}
            viewBox={`0 0 ${layout.width} ${layout.height}`}
            style={{ display: 'block', overflow: 'visible' }}
          >
            <defs>
              <WirePatternDefs prefix={idBase} theme={activeTheme} scale={s} />
              {layout.bands.map((band) => {
                const p = staggerProgress(frame, band.index, {
                  startFrame: drawStart,
                  staggerFrames: bandStagger,
                  durationFrames: drawDur,
                });
                return (
                  <clipPath key={band.id} id={`${idBase}-clip-${band.index}`}>
                    <rect
                      x={layout.chartRect.x - 4 * s}
                      y={layout.chartRect.y - 8 * s}
                      width={layout.chartRect.width * p + 8 * s}
                      height={layout.chartRect.height + 16 * s}
                    />
                  </clipPath>
                );
              })}
            </defs>

            <Axis
              orientation="left"
              ticks={layout.yTicks}
              originX={layout.chartRect.x}
              originY={layout.chartRect.y}
              length={layout.chartRect.height}
              crossLength={layout.chartRect.width}
              zeroPosition={layout.chartRect.y + layout.chartRect.height}
              fontSize={layout.tickFontSize}
              theme={activeTheme}
              progress={axisP}
            />

            {layout.bands.map((band) => {
              const st = bandStyles[band.index];
              const fillOp = isBlock
                ? 1
                : hasHighlight && !band.highlighted
                  ? 0.52
                  : isRuled
                    ? 0.78
                    : isHairline
                      ? 0.84
                      : 0.92;
              const ridgeW = Math.max(1.5, (isBlock ? 3.2 : 2.2) * s * st.strokeMult);
              return (
                <g key={band.id} clipPath={`url(#${idBase}-clip-${band.index})`}>
                  {band.areaPaths.map((d, ri) =>
                    d ? <path key={ri} d={d} fill={st.fill} fillOpacity={fillOp} /> : null,
                  )}
                  {band.topPaths.map((d, ri) =>
                    d ? (
                      <path
                        key={`top-${ri}`}
                        d={d}
                        fill="none"
                        stroke={
                          isBlock
                            ? activeTheme.ink
                            : isRuled
                              ? activeTheme.ink
                              : isHairline
                                ? st.rawColor
                                : activeTheme.paper
                        }
                        strokeWidth={ridgeW}
                        strokeDasharray={isBlock ? st.dash : undefined}
                      />
                    ) : null,
                  )}
                </g>
              );
            })}

            <g opacity={axisP}>
              <line
                x1={layout.chartRect.x}
                y1={layout.chartRect.y + layout.chartRect.height}
                x2={layout.chartRect.x + layout.chartRect.width}
                y2={layout.chartRect.y + layout.chartRect.height}
                stroke={activeTheme.ink}
                strokeWidth={isBlock ? 3 * s : isRuled ? 2.5 * s : 1.8 * s}
              />
              {layout.xTicks.map((tick) => (
                <g key={tick.index}>
                  <line
                    x1={tick.x}
                    y1={layout.chartRect.y + layout.chartRect.height}
                    x2={tick.x}
                    y2={layout.chartRect.y + layout.chartRect.height + 6 * s}
                    stroke={activeTheme.ink}
                    strokeWidth={isBlock ? 2 : 1.5}
                  />
                  <text
                    x={tick.box.x + tick.box.width / 2}
                    y={tick.box.y + tick.box.height * 0.78}
                    textAnchor="middle"
                    fill={isBlock ? activeTheme.ink : activeTheme.muted}
                    fontFamily={activeTheme.fonts.figures}
                    fontSize={layout.tickFontSize}
                    fontWeight={isBlock ? 700 : 500}
                    style={{ fontVariantNumeric: 'tabular-nums' }}
                  >
                    {tick.label}
                  </text>
                </g>
              ))}
            </g>

            {layout.directLabels.map((lbl) => {
              const st = bandStyles[lbl.seriesIndex];
              const ratio =
                lbl.placement === 'inside' && layout.chartRect.width > 0
                  ? (lbl.box.x + lbl.box.width - layout.chartRect.x) / layout.chartRect.width
                  : 0.92;
              const startF =
                drawStart +
                lbl.seriesIndex * bandStagger +
                Math.round(drawDur * Math.min(1, ratio));
              const lp = revealProgress(frame, startF, Math.round(fps * 0.25));

              if (lbl.placement === 'inside') {
                const cx = lbl.box.x + lbl.box.width / 2;
                const needsPlate = isBlock && st.isPattern;
                const textInk = needsPlate ? activeTheme.ink : st.ink;
                return (
                  <g key={lbl.seriesId} opacity={lp}>
                    {needsPlate && (
                      <rect
                        x={lbl.box.x}
                        y={lbl.box.y}
                        width={lbl.box.width}
                        height={lbl.box.height}
                        fill={activeTheme.paper}
                        stroke={activeTheme.ink}
                        strokeWidth={Math.max(2, 2.5 * s)}
                      />
                    )}
                    <text
                      x={cx}
                      y={lbl.box.y + lbl.fontSize * 0.92}
                      textAnchor="middle"
                      fill={textInk}
                      fontFamily={activeTheme.fonts.text}
                      fontSize={lbl.fontSize}
                      fontWeight={700}
                    >
                      {lbl.nameText}
                    </text>
                    <text
                      x={cx}
                      y={lbl.box.y + lbl.box.height - lbl.valueFontSize * 0.14}
                      textAnchor="middle"
                      fill={textInk}
                      fontFamily={activeTheme.fonts.figures}
                      fontSize={lbl.valueFontSize}
                      fontWeight={700}
                      style={{ fontVariantNumeric: 'tabular-nums' }}
                    >
                      {lbl.valueText}
                    </text>
                  </g>
                );
              }

              const railValColor = pickTextOnPaper(
                lbl.highlighted ? activeTheme.accent : st.rawColor,
                activeTheme,
              );
              return (
                <g key={lbl.seriesId} opacity={lp}>
                  {lbl.anchorPoint && (
                    <rect
                      x={lbl.anchorPoint.x - 4 * s}
                      y={lbl.anchorPoint.y - 4 * s}
                      width={8 * s}
                      height={8 * s}
                      fill={isBlock ? activeTheme.ink : st.fill}
                      stroke={activeTheme.paper}
                      strokeWidth={1.5 * s}
                    />
                  )}
                  {lbl.leaderPath && (
                    <path
                      d={lbl.leaderPath}
                      fill="none"
                      stroke={isBlock ? activeTheme.ink : st.rawColor}
                      strokeWidth={Math.max(1.2, 1.8 * s)}
                      strokeDasharray={isBlock ? st.dash : undefined}
                    />
                  )}
                  <text
                    x={lbl.box.x}
                    y={lbl.box.y + lbl.fontSize * 0.88}
                    fill={activeTheme.ink}
                    fontFamily={activeTheme.fonts.text}
                    fontSize={lbl.fontSize}
                    fontWeight={lbl.highlighted || isBlock ? 700 : 600}
                  >
                    {lbl.nameText}
                  </text>
                  <text
                    x={lbl.box.x}
                    y={lbl.box.y + lbl.box.height - lbl.valueFontSize * 0.1}
                    fill={railValColor}
                    fontFamily={activeTheme.fonts.figures}
                    fontSize={lbl.valueFontSize}
                    fontWeight={700}
                    style={{ fontVariantNumeric: 'tabular-nums' }}
                  >
                    {lbl.valueText}
                  </text>
                </g>
              );
            })}
          </svg>
        );
      }}
    </Frame>
  );
};

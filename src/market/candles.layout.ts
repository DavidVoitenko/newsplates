import { formatNumber, formatTick } from '../core/format';
import { computeDomain, linearScale } from '../core/scale';
import { fitText, measureTextWidth, truncateText } from '../core/text';
import type { Rect, Tick } from '../core/types';

export interface CandleDatum {
  label: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume?: number;
}

export interface CandleBarLayout {
  index: number;
  label: string;
  bullish: boolean;
  wickX: number;
  wickTop: number;
  wickBottom: number;
  bodyRect: Rect;
  openY: number;
  closeY: number;
  volumeRect: Rect | null;
}

export interface CandleXTick {
  index: number;
  x: number;
  label: string;
  box: Rect;
}

export interface CandleLastPrice {
  value: number;
  y: number;
  priceText: string;
  changeText: string;
  bullish: boolean;
  fontSize: number;
  subFontSize: number;
  box: Rect;
  inHeader: boolean;
}

export interface CandlesLayout {
  width: number;
  height: number;
  priceRect: Rect;
  volumeRect: Rect | null;
  yTicks: Tick[];
  xTicks: CandleXTick[];
  tickFontSize: number;
  candles: CandleBarLayout[];
  trendPath: string;
  lastPrice: CandleLastPrice | null;
}

export interface LayoutCandlesInput {
  candles: readonly CandleDatum[];
  width: number;
  height: number;
  scale?: number;
  prefix?: string;
  suffix?: string;
  decimals?: number;
  showVolume?: boolean;
}

const pickXTicks = (
  candles: readonly CandleDatum[],
  centerAt: (i: number) => number,
  xMin: number,
  xMax: number,
  y: number,
  fontSize: number,
  scale: number,
): CandleXTick[] => {
  if (candles.length === 0) return [];
  const gap = Math.round(20 * scale);
  const h = Math.round(fontSize * 1.2);
  const make = (index: number): CandleXTick => {
    const label = truncateText(
      candles[index].label,
      Math.min((xMax - xMin) * 0.4, 180 * scale),
      fontSize,
      'figures',
    );
    const w = measureTextWidth(label, fontSize, 'figures');
    const x = centerAt(index);
    const left = Math.min(xMax - w, Math.max(xMin, x - w / 2));
    return { index, x, label, box: { x: left, y, width: w, height: h } };
  };
  if (candles.length === 1) return [make(0)];
  const first = make(0);
  const last = make(candles.length - 1);
  if (first.box.x + first.box.width + gap > last.box.x) return [first];
  const out: CandleXTick[] = [first];
  for (let i = 1; i < candles.length - 1; i += 1) {
    const cand = make(i);
    const prev = out[out.length - 1];
    if (
      cand.box.x >= prev.box.x + prev.box.width + gap &&
      cand.box.x + cand.box.width + gap <= last.box.x
    ) {
      out.push(cand);
    }
  }
  out.push(last);
  return out;
};

export const layoutCandles = (input: LayoutCandlesInput): CandlesLayout => {
  const scale = input.scale ?? 1;
  const width = Math.max(200, input.width);
  const height = Math.max(160, input.height);
  const tickFontSize = Math.round(26 * scale);
  const compactRail = width < 1100 * scale;

  const clean = input.candles.map((c) => {
    const open = Number.isFinite(c.open) ? c.open : 0;
    const close = Number.isFinite(c.close) ? c.close : open;
    const high = Math.max(Number.isFinite(c.high) ? c.high : open, open, close);
    const low = Math.min(Number.isFinite(c.low) ? c.low : open, open, close);
    const volume =
      c.volume !== undefined && Number.isFinite(c.volume) ? Math.max(0, c.volume) : undefined;
    return { label: c.label, open, high, low, close, volume };
  });

  const hasVolume =
    (input.showVolume ?? true) && clean.some((c) => c.volume !== undefined && c.volume > 0);
  const domain = computeDomain(
    clean.flatMap((c) => [c.low, c.high]),
    { padding: 0.08, tickCount: height > 900 * scale ? 6 : 5 },
  );
  const tickLabels = domain.ticks.map((v) =>
    formatTick(v, domain.step, { prefix: input.prefix, suffix: input.suffix }),
  );
  const widestY = tickLabels.reduce(
    (m, s) => Math.max(m, measureTextWidth(s, tickFontSize, 'figures')),
    0,
  );
  const leftGutter = Math.min(width * 0.24, Math.ceil(widestY + 20 * scale));
  const rightRailW = compactRail || clean.length === 0 ? 0 : Math.round(196 * scale);
  const topBand = compactRail && clean.length > 0 ? Math.round(62 * scale) : Math.round(12 * scale);
  const bottomBand = Math.round(48 * scale);
  const availH = Math.max(80, height - topBand - bottomBand);
  const volGap = hasVolume ? Math.round(18 * scale) : 0;
  const volH = hasVolume ? Math.max(Math.round(52 * scale), Math.round(availH * 0.22)) : 0;

  const priceRect: Rect = {
    x: leftGutter,
    y: topBand,
    width: Math.max(80, width - leftGutter - rightRailW),
    height: Math.max(60, availH - volH - volGap),
  };
  const volumeRect: Rect | null = hasVolume
    ? {
        x: priceRect.x,
        y: priceRect.y + priceRect.height + volGap,
        width: priceRect.width,
        height: volH,
      }
    : null;

  const yPrice = linearScale(
    [domain.min, domain.max],
    [priceRect.y + priceRect.height, priceRect.y],
  );
  const yTicks: Tick[] = domain.ticks.map((v, i) => ({
    value: v,
    position: yPrice(v),
    label: tickLabels[i],
  }));

  if (clean.length === 0) {
    return {
      width,
      height,
      priceRect,
      volumeRect,
      yTicks,
      xTicks: [],
      tickFontSize,
      candles: [],
      trendPath: '',
      lastPrice: null,
    };
  }

  const volMax = hasVolume ? Math.max(...clean.map((c) => c.volume ?? 0), 1) : 1;
  const volDomain = computeDomain([0, volMax], { includeZero: true, tickCount: 2 });
  const yVol = volumeRect
    ? linearScale([0, volDomain.max], [volumeRect.y + volumeRect.height, volumeRect.y])
    : null;

  const slotW = priceRect.width / clean.length;
  const bodyW = Math.max(4 * scale, Math.min(44 * scale, slotW * 0.58));
  const centerAt = (i: number) => priceRect.x + (i + 0.5) * slotW;

  const candles: CandleBarLayout[] = clean.map((c, index) => {
    const wickX = centerAt(index);
    const openY = yPrice(c.open);
    const closeY = yPrice(c.close);
    const bodyTop = Math.min(openY, closeY);
    const bodyH = Math.max(2.5 * scale, Math.abs(closeY - openY));
    const vTop = volumeRect && yVol && c.volume !== undefined ? yVol(c.volume) : null;
    const volumeBar: Rect | null =
      volumeRect && vTop !== null
        ? {
            x: wickX - bodyW / 2,
            y: vTop,
            width: bodyW,
            height: Math.max(0, volumeRect.y + volumeRect.height - vTop),
          }
        : null;
    return {
      index,
      label: c.label,
      bullish: c.close >= c.open,
      wickX,
      wickTop: yPrice(c.high),
      wickBottom: yPrice(c.low),
      bodyRect: { x: wickX - bodyW / 2, y: bodyTop, width: bodyW, height: bodyH },
      openY,
      closeY,
      volumeRect: volumeBar,
    };
  });

  const trendPath = candles
    .map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.wickX.toFixed(1)} ${c.closeY.toFixed(1)}`)
    .join(' ');

  const xBaseY =
    (volumeRect ? volumeRect.y + volumeRect.height : priceRect.y + priceRect.height) +
    Math.round(10 * scale);
  const xTicks = pickXTicks(
    clean,
    centerAt,
    priceRect.x,
    priceRect.x + priceRect.width,
    xBaseY,
    tickFontSize,
    scale,
  );

  const first = clean[0];
  const last = clean[clean.length - 1];
  const pct = first.open !== 0 ? ((last.close - first.open) / Math.abs(first.open)) * 100 : 0;
  const priceText = formatNumber(last.close, {
    decimals: input.decimals,
    prefix: input.prefix,
    suffix: input.suffix,
  });
  const changeText = formatNumber(pct, { decimals: 1, suffix: '%', signed: true });
  const lastY = yPrice(last.close);

  let lastPrice: CandleLastPrice;
  if (compactRail) {
    const combined = `${priceText}  ${changeText}`;
    const fit = fitText(combined, {
      maxWidth: width - leftGutter,
      preferredSize: Math.round(30 * scale),
      minSize: tickFontSize,
      maxLines: 1,
      profile: 'figures',
    });
    const boxW = Math.min(width, fit.width + Math.round(28 * scale));
    const boxH = Math.round(48 * scale);
    lastPrice = {
      value: last.close,
      y: lastY,
      priceText,
      changeText,
      bullish: pct >= 0,
      fontSize: fit.fontSize,
      subFontSize: tickFontSize,
      box: { x: width - boxW, y: 0, width: boxW, height: boxH },
      inHeader: true,
    };
  } else {
    const railX = priceRect.x + priceRect.width + Math.round(12 * scale);
    const railW = width - railX;
    const fit = fitText(priceText, {
      maxWidth: railW - Math.round(18 * scale),
      preferredSize: Math.round(30 * scale),
      minSize: tickFontSize,
      maxLines: 1,
      profile: 'figures',
    });
    const boxH = Math.round(fit.fontSize * 1.15 + tickFontSize * 1.2 + 16 * scale);
    const boxY = Math.min(
      priceRect.y + priceRect.height - boxH,
      Math.max(priceRect.y, lastY - boxH / 2),
    );
    lastPrice = {
      value: last.close,
      y: lastY,
      priceText: fit.lines[0] ?? priceText,
      changeText,
      bullish: pct >= 0,
      fontSize: fit.fontSize,
      subFontSize: tickFontSize,
      box: { x: railX, y: boxY, width: railW, height: boxH },
      inHeader: false,
    };
  }

  return {
    width,
    height,
    priceRect,
    volumeRect,
    yTicks,
    xTicks,
    tickFontSize,
    candles,
    trendPath,
    lastPrice,
  };
};

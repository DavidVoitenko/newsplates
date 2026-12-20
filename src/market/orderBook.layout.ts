import { formatNumber } from '../core/format';
import { clamp01 } from '../core/motion';
import { computeDomain, linearScale } from '../core/scale';
import { measureTextWidth, truncateText } from '../core/text';
import type { Rect } from '../core/types';

export interface OrderBookLevel {
  price: number;
  size: number;
}

export interface OrderBookRowLayout {
  side: 'bid' | 'ask';
  index: number;
  price: number;
  size: number;
  cumulative: number;
  priceText: string;
  sizeText: string;
  barRect: Rect;
  priceBox: Rect;
  sizeBox: Rect;
  sizeInside: boolean;
  priceAnchor: 'start' | 'end';
  sizeAnchor: 'start' | 'end';
}

export interface OrderBookLayout {
  width: number;
  height: number;
  mirrored: boolean;
  fontSize: number;
  bidTotal: number;
  askTotal: number;
  bidShare: number;
  askShare: number;
  spreadText: string;
  bidHeaderText: string;
  askHeaderText: string;
  bidHeaderBox: Rect;
  askHeaderBox: Rect;
  spreadBox: Rect;
  pressureBar: Rect;
  bidWingWidth: number;
  seamX: number;
  dividerRect: Rect | null;
  maxCumulative: number;
  rows: OrderBookRowLayout[];
}

export interface LayoutOrderBookInput {
  bids: readonly OrderBookLevel[];
  asks: readonly OrderBookLevel[];
  width: number;
  height: number;
  scale?: number;
  pricePrefix?: string;
  priceDecimals?: number;
  sizeDecimals?: number;
  compactSize?: boolean;
  unit?: string;
}

const cleanLevels = (levels: readonly OrderBookLevel[], desc: boolean): OrderBookLevel[] =>
  levels
    .filter((l) => Number.isFinite(l.price) && Number.isFinite(l.size) && l.size >= 0)
    .map((l) => ({ price: l.price, size: l.size }))
    .sort((a, b) => (desc ? b.price - a.price : a.price - b.price));

export const layoutOrderBook = (input: LayoutOrderBookInput): OrderBookLayout => {
  const scale = input.scale ?? 1;
  const width = Math.max(240, input.width);
  const height = Math.max(200, input.height);
  const fontSize = Math.round(26 * scale);
  const mirrored = width >= 1100 * scale;

  const bids = cleanLevels(input.bids, true);
  const asks = cleanLevels(input.asks, false);
  const bidTotal = bids.reduce((s, l) => s + l.size, 0);
  const askTotal = asks.reduce((s, l) => s + l.size, 0);
  const total = bidTotal + askTotal;
  const bidShare = total > 0 ? clamp01(bidTotal / total) : 0.5;
  const askShare = 1 - bidShare;

  const bestBid = bids[0]?.price;
  const bestAsk = asks[0]?.price;
  const spread =
    bestBid !== undefined && bestAsk !== undefined ? Math.max(0, bestAsk - bestBid) : 0;
  const spreadText =
    bestBid !== undefined && bestAsk !== undefined
      ? `Spread ${formatNumber(spread, { prefix: input.pricePrefix, decimals: input.priceDecimals ?? 2 })}`
      : 'Spread —';
  const unitSuffix = input.unit ? ` ${input.unit}` : '';
  const fmtSize = (v: number) =>
    `${formatNumber(v, { decimals: input.sizeDecimals, compact: input.compactSize ?? true })}${unitSuffix}`;
  const fmtPrice = (v: number) =>
    formatNumber(v, { prefix: input.pricePrefix, decimals: input.priceDecimals ?? 2 });

  const bidHeaderText = `Bids ${formatNumber(bidShare * 100, { decimals: 1, suffix: '%' })}`;
  const askHeaderText = `Asks ${formatNumber(askShare * 100, { decimals: 1, suffix: '%' })}`;
  const headerH = Math.round(fontSize * 1.25);
  const bidW = measureTextWidth(bidHeaderText, fontSize, 'figures');
  const askW = measureTextWidth(askHeaderText, fontSize, 'figures');
  const spreadW = measureTextWidth(spreadText, fontSize, 'figures');
  const bidHeaderBox: Rect = { x: 0, y: 0, width: Math.min(width * 0.45, bidW), height: headerH };
  const askHeaderBox: Rect = {
    x: width - Math.min(width * 0.45, askW),
    y: 0,
    width: Math.min(width * 0.45, askW),
    height: headerH,
  };
  const pressureBar: Rect = {
    x: 0,
    y: headerH + Math.round(10 * scale),
    width,
    height: Math.round(34 * scale),
  };
  const bidWingWidth = pressureBar.width * bidShare;

  const centerSpreadFits =
    mirrored &&
    bidHeaderBox.x + bidHeaderBox.width + 24 * scale < (width - spreadW) / 2 &&
    (width + spreadW) / 2 + 24 * scale < askHeaderBox.x;
  let spreadBox: Rect = {
    x: (width - spreadW) / 2,
    y: centerSpreadFits ? 0 : pressureBar.y + pressureBar.height + Math.round(10 * scale),
    width: Math.min(width, spreadW),
    height: headerH,
  };

  const ladderTop = centerSpreadFits
    ? pressureBar.y + pressureBar.height + Math.round(28 * scale)
    : spreadBox.y + spreadBox.height + Math.round(16 * scale);
  const ladderH = Math.max(80, height - ladderTop);

  const depthDomain = computeDomain([0, Math.max(bidTotal, askTotal, 1)], {
    includeZero: true,
    tickCount: 3,
  });
  const maxCum = depthDomain.max;
  const rows: OrderBookRowLayout[] = [];
  const seamX = width / 2;
  let dividerRect: Rect | null = null;

  if (mirrored) {
    const maxLevels = Math.max(
      1,
      Math.min(Math.max(bids.length, asks.length), Math.floor(ladderH / (38 * scale))),
    );
    const pitch = ladderH / maxLevels;
    const gap = Math.max(6 * scale, Math.round(pitch * 0.16));
    const rowH = Math.max(26 * scale, Math.min(64 * scale, pitch - gap));
    const priceColW = Math.round(156 * scale);
    const bidOriginX = seamX - priceColW - Math.round(12 * scale);
    const askOriginX = seamX + priceColW + Math.round(12 * scale);
    const wingW = Math.max(60, Math.min(bidOriginX, width - askOriginX));
    const barScale = linearScale([0, maxCum], [0, wingW]);

    let cumBid = 0;
    for (let i = 0; i < Math.min(bids.length, maxLevels); i += 1) {
      cumBid += bids[i].size;
      const y = ladderTop + i * (rowH + gap);
      const bw = barScale(cumBid);
      const sizeText = truncateText(fmtSize(cumBid), wingW * 0.65, fontSize, 'figures');
      const sw = measureTextWidth(sizeText, fontSize, 'figures');
      const inside = bw >= sw + 18 * scale;
      const barX = bidOriginX - bw;
      const sizeX = inside ? barX + 10 * scale : Math.max(0, barX - 10 * scale - sw);
      const pText = truncateText(
        fmtPrice(bids[i].price),
        priceColW - 10 * scale,
        fontSize,
        'figures',
      );
      const pw = measureTextWidth(pText, fontSize, 'figures');
      rows.push({
        side: 'bid',
        index: i,
        price: bids[i].price,
        size: bids[i].size,
        cumulative: cumBid,
        priceText: pText,
        sizeText,
        barRect: { x: barX, y, width: bw, height: rowH },
        priceBox: {
          x: seamX - 10 * scale - pw,
          y: y + (rowH - headerH) / 2,
          width: pw,
          height: headerH,
        },
        sizeBox: { x: sizeX, y: y + (rowH - headerH) / 2, width: sw, height: headerH },
        sizeInside: inside,
        priceAnchor: 'end',
        sizeAnchor: inside ? 'start' : 'end',
      });
    }

    let cumAsk = 0;
    for (let i = 0; i < Math.min(asks.length, maxLevels); i += 1) {
      cumAsk += asks[i].size;
      const y = ladderTop + i * (rowH + gap);
      const bw = barScale(cumAsk);
      const sizeText = truncateText(fmtSize(cumAsk), wingW * 0.65, fontSize, 'figures');
      const sw = measureTextWidth(sizeText, fontSize, 'figures');
      const inside = bw >= sw + 18 * scale;
      const sizeX = inside
        ? askOriginX + bw - 10 * scale - sw
        : Math.min(width - sw, askOriginX + bw + 10 * scale);
      const pText = truncateText(
        fmtPrice(asks[i].price),
        priceColW - 10 * scale,
        fontSize,
        'figures',
      );
      const pw = measureTextWidth(pText, fontSize, 'figures');
      rows.push({
        side: 'ask',
        index: i,
        price: asks[i].price,
        size: asks[i].size,
        cumulative: cumAsk,
        priceText: pText,
        sizeText,
        barRect: { x: askOriginX, y, width: bw, height: rowH },
        priceBox: {
          x: seamX + 10 * scale,
          y: y + (rowH - headerH) / 2,
          width: pw,
          height: headerH,
        },
        sizeBox: { x: sizeX, y: y + (rowH - headerH) / 2, width: sw, height: headerH },
        sizeInside: inside,
        priceAnchor: 'start',
        sizeAnchor: inside ? 'end' : 'start',
      });
    }
  } else {
    const divH = Math.round(40 * scale);
    const halfH = Math.max(40, (ladderH - divH - 16 * scale) / 2);
    const perSide = Math.max(
      1,
      Math.min(Math.max(bids.length, asks.length, 1), Math.floor(halfH / (36 * scale))),
    );
    const pitch = halfH / perSide;
    const gap = Math.max(5 * scale, Math.round(pitch * 0.16));
    const rowH = Math.max(26 * scale, Math.min(54 * scale, pitch - gap));
    const priceColW = Math.round(156 * scale);
    const sizeColW = Math.round(156 * scale);
    const trackX = priceColW + Math.round(12 * scale);
    const trackW = Math.max(60, width - trackX - sizeColW - Math.round(12 * scale));
    const barScale = linearScale([0, maxCum], [0, trackW]);

    const askSlice = asks.slice(0, perSide);
    const askCums: number[] = [];
    let running = 0;
    for (const l of askSlice) {
      running += l.size;
      askCums.push(running);
    }
    const revAsks = askSlice.map((l, idx) => ({ ...l, cum: askCums[idx] })).reverse();
    revAsks.forEach((l, i) => {
      const y = ladderTop + i * (rowH + gap);
      const bw = barScale(l.cum);
      const pText = truncateText(fmtPrice(l.price), priceColW, fontSize, 'figures');
      const sText = truncateText(fmtSize(l.cum), sizeColW, fontSize, 'figures');
      const pw = measureTextWidth(pText, fontSize, 'figures');
      const sw = measureTextWidth(sText, fontSize, 'figures');
      rows.push({
        side: 'ask',
        index: i,
        price: l.price,
        size: l.size,
        cumulative: l.cum,
        priceText: pText,
        sizeText: sText,
        barRect: { x: trackX, y, width: bw, height: rowH },
        priceBox: { x: priceColW - pw, y: y + (rowH - headerH) / 2, width: pw, height: headerH },
        sizeBox: { x: width - sw, y: y + (rowH - headerH) / 2, width: sw, height: headerH },
        sizeInside: false,
        priceAnchor: 'end',
        sizeAnchor: 'end',
      });
    });

    const divY = ladderTop + halfH + Math.round(8 * scale);
    dividerRect = { x: 0, y: divY, width, height: divH };
    spreadBox = {
      x: (width - spreadW) / 2,
      y: divY + (divH - headerH) / 2,
      width: Math.min(width, spreadW),
      height: headerH,
    };

    let cumBid = 0;
    const bidStartY = divY + divH + Math.round(8 * scale);
    for (let i = 0; i < Math.min(bids.length, perSide); i += 1) {
      cumBid += bids[i].size;
      const y = bidStartY + i * (rowH + gap);
      const bw = barScale(cumBid);
      const pText = truncateText(fmtPrice(bids[i].price), priceColW, fontSize, 'figures');
      const sText = truncateText(fmtSize(cumBid), sizeColW, fontSize, 'figures');
      const pw = measureTextWidth(pText, fontSize, 'figures');
      const sw = measureTextWidth(sText, fontSize, 'figures');
      rows.push({
        side: 'bid',
        index: i,
        price: bids[i].price,
        size: bids[i].size,
        cumulative: cumBid,
        priceText: pText,
        sizeText: sText,
        barRect: { x: trackX, y, width: bw, height: rowH },
        priceBox: { x: priceColW - pw, y: y + (rowH - headerH) / 2, width: pw, height: headerH },
        sizeBox: { x: width - sw, y: y + (rowH - headerH) / 2, width: sw, height: headerH },
        sizeInside: false,
        priceAnchor: 'end',
        sizeAnchor: 'end',
      });
    }
  }

  return {
    width,
    height,
    mirrored,
    fontSize,
    bidTotal,
    askTotal,
    bidShare,
    askShare,
    spreadText,
    bidHeaderText,
    askHeaderText,
    bidHeaderBox,
    askHeaderBox,
    spreadBox,
    pressureBar,
    bidWingWidth,
    seamX,
    dividerRect,
    maxCumulative: maxCum,
    rows,
  };
};

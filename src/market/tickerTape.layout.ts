import { formatNumber, formatTick } from '../core/format';
import { computeDomain, linearScale } from '../core/scale';
import { fitText, measureTextWidth, truncateText } from '../core/text';
import type { Point, Rect, Tick } from '../core/types';

export interface TickerItem {
  symbol: string;
  name?: string;
  price: number;
  changePct: number;
  prefix?: string;
  suffix?: string;
  decimals?: number;
  history?: readonly number[];
}

export interface TickerLeadLayout {
  symbol: string;
  name: string;
  priceText: string;
  deltaText: string;
  positive: boolean;
  priceFontSize: number;
  symbolFontSize: number;
  deltaFontSize: number;
  rect: Rect;
  symbolBox: Rect;
  priceBox: Rect;
  deltaBox: Rect;
  sparkRect: Rect | null;
  sparkTicks: Tick[];
  sparkPath: string;
  sparkEnd: Point | null;
}

export interface TickerCellLayout {
  index: number;
  symbol: string;
  priceText: string;
  deltaText: string;
  positive: boolean;
  fontSize: number;
  rect: Rect;
  symbolBox: Rect;
  priceBox: Rect;
  deltaBox: Rect;
  sparkRect: Rect | null;
  sparkPath: string;
}

export interface TickerTapeLayout {
  width: number;
  height: number;
  tickFontSize: number;
  portrait: boolean;
  lead: TickerLeadLayout | null;
  cells: TickerCellLayout[];
}

export interface LayoutTickerTapeInput {
  items: readonly TickerItem[];
  featured?: string | number;
  width: number;
  height: number;
  scale?: number;
}

const buildSparkPath = (
  values: readonly number[],
  rect: Rect,
): { path: string; end: Point | null } => {
  const finite = values.filter((v) => Number.isFinite(v));
  if (finite.length < 2) return { path: '', end: null };
  const domain = computeDomain(finite, { padding: 0.08, tickCount: 3 });
  const yAt = linearScale([domain.min, domain.max], [rect.y + rect.height, rect.y]);
  const xAt = (i: number) => rect.x + (i / (finite.length - 1)) * rect.width;
  const pts = finite.map((v, i) => ({ x: xAt(i), y: yAt(v) }));
  const path = pts
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ');
  return { path, end: pts[pts.length - 1] };
};

const formatItem = (item: TickerItem) => {
  const price = Number.isFinite(item.price) ? item.price : 0;
  const chg = Number.isFinite(item.changePct) ? item.changePct : 0;
  const priceText = formatNumber(price, {
    decimals: item.decimals ?? (Math.abs(price) >= 100 ? 2 : 3),
    prefix: item.prefix,
    suffix: item.suffix,
  });
  const arrow = chg >= 0 ? '▲' : '▼';
  const deltaText = `${arrow} ${formatNumber(chg, { decimals: 2, suffix: '%', signed: true })}`;
  return { priceText, deltaText, positive: chg >= 0 };
};

export const layoutTickerTape = (input: LayoutTickerTapeInput): TickerTapeLayout => {
  const scale = input.scale ?? 1;
  const width = Math.max(240, input.width);
  const height = Math.max(200, input.height);
  const tickFontSize = Math.round(26 * scale);
  const portrait = height > width;
  const items = input.items;

  if (items.length === 0) {
    return { width, height, tickFontSize, portrait, lead: null, cells: [] };
  }

  let featIdx = 0;
  if (typeof input.featured === 'number' && input.featured >= 0 && input.featured < items.length) {
    featIdx = input.featured;
  } else if (typeof input.featured === 'string') {
    const found = items.findIndex((it) => it.symbol === input.featured);
    if (found >= 0) featIdx = found;
  }

  const leadItem = items[featIdx];
  const rest = items.filter((_, i) => i !== featIdx);
  const hasRest = rest.length > 0;
  const gapY = hasRest ? Math.round(26 * scale) : 0;
  const leadH = hasRest
    ? Math.round(height * (portrait ? 0.34 : width >= 1100 * scale ? 0.48 : 0.46))
    : height;
  const leadRect: Rect = { x: 0, y: 0, width, height: leadH };

  const leadFmt = formatItem(leadItem);
  const compactLead = width < 1100 * scale;
  const leadHistory = (leadItem.history ?? []).filter((v) => Number.isFinite(v));
  const hasLeadSpark = leadHistory.length >= 2;
  const infoW = compactLead || !hasLeadSpark ? width : Math.round(width * 0.42);
  const symFit = fitText(
    leadItem.name ? `${leadItem.symbol} · ${leadItem.name}` : leadItem.symbol,
    {
      maxWidth: compactLead ? width * 0.58 : infoW,
      preferredSize: Math.round(30 * scale),
      minSize: tickFontSize,
      maxLines: 1,
      profile: 'text',
    },
  );
  const deltaW =
    measureTextWidth(leadFmt.deltaText, Math.round(30 * scale), 'figures') + Math.round(24 * scale);
  const priceBudget = compactLead ? Math.max(120, width - deltaW - Math.round(20 * scale)) : infoW;
  const priceFit = fitText(leadFmt.priceText, {
    maxWidth: priceBudget,
    preferredSize: Math.round((compactLead ? 68 : 84) * scale),
    minSize: Math.round(38 * scale),
    maxLines: 1,
    profile: 'figures',
  });

  const symbolBox: Rect = {
    x: 0,
    y: Math.round(8 * scale),
    width: symFit.width,
    height: Math.round(symFit.fontSize * 1.25),
  };
  const priceY = symbolBox.y + symbolBox.height + Math.round(10 * scale);
  const priceBox: Rect = {
    x: 0,
    y: priceY,
    width: priceFit.width,
    height: Math.round(priceFit.fontSize * 1.15),
  };
  const deltaH = Math.round(46 * scale);
  const deltaBox: Rect = compactLead
    ? {
        x: width - deltaW,
        y: priceY + Math.max(0, (priceBox.height - deltaH) / 2),
        width: deltaW,
        height: deltaH,
      }
    : {
        x: 0,
        y: priceBox.y + priceBox.height + Math.round(14 * scale),
        width: Math.min(infoW, deltaW),
        height: deltaH,
      };

  let sparkRect: Rect | null = null;
  let sparkTicks: Tick[] = [];
  let sparkPath = '';
  let sparkEnd: Point | null = null;
  if (hasLeadSpark) {
    const dom = computeDomain(leadHistory, { padding: 0.1, tickCount: 3 });
    const labels = dom.ticks.map((v) =>
      formatTick(v, dom.step, { prefix: leadItem.prefix, suffix: leadItem.suffix }),
    );
    const widest = labels.reduce(
      (m, s) => Math.max(m, measureTextWidth(s, tickFontSize, 'figures')),
      0,
    );
    const gutter = Math.ceil(widest + 18 * scale);
    const sx = compactLead ? gutter : infoW + Math.round(28 * scale) + gutter;
    const sy = compactLead
      ? Math.max(priceBox.y + priceBox.height, deltaBox.y + deltaBox.height) +
        Math.round(18 * scale)
      : Math.round(14 * scale);
    const sh = Math.max(52 * scale, leadRect.height - sy - Math.round(14 * scale));
    const sw = Math.max(80, width - sx - Math.round(10 * scale));
    sparkRect = { x: sx, y: sy, width: sw, height: sh };
    const yAt = linearScale([dom.min, dom.max], [sy + sh, sy]);
    sparkTicks = dom.ticks.map((v, i) => ({ value: v, position: yAt(v), label: labels[i] }));
    const built = buildSparkPath(leadHistory, sparkRect);
    sparkPath = built.path;
    sparkEnd = built.end;
  }

  const lead: TickerLeadLayout = {
    symbol: leadItem.symbol,
    name: symFit.lines[0] ?? leadItem.symbol,
    priceText: priceFit.lines[0] ?? leadFmt.priceText,
    deltaText: leadFmt.deltaText,
    positive: leadFmt.positive,
    priceFontSize: priceFit.fontSize,
    symbolFontSize: symFit.fontSize,
    deltaFontSize: Math.round(30 * scale),
    rect: leadRect,
    symbolBox,
    priceBox,
    deltaBox,
    sparkRect,
    sparkTicks,
    sparkPath,
    sparkEnd,
  };

  const stripY = leadH + gapY;
  const stripH = Math.max(80, height - stripY);
  const cols = !hasRest
    ? 1
    : portrait
      ? 1
      : width >= 1300 * scale
        ? Math.min(4, rest.length)
        : Math.min(2, rest.length);
  const rowCount = Math.max(1, Math.ceil(rest.length / cols));
  const cellGap = Math.round(16 * scale);
  const cellW = (width - cellGap * (cols - 1)) / cols;
  const cellH = Math.max(76 * scale, (stripH - cellGap * (rowCount - 1)) / rowCount);
  const pad = Math.round(16 * scale);
  const lineH = Math.round(tickFontSize * 1.25);

  const cells: TickerCellLayout[] = rest.map((item, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    const rx = col * (cellW + cellGap);
    const ry = stripY + row * (cellH + cellGap);
    const fmt = formatItem(item);
    const innerW = Math.max(80, cellW - pad * 2);
    const dW = Math.min(
      innerW * 0.55,
      measureTextWidth(fmt.deltaText, tickFontSize, 'figures') + 16 * scale,
    );
    const sText = truncateText(
      item.symbol,
      Math.max(40, innerW - dW - 12 * scale),
      tickFontSize,
      'display',
    );
    const sW = measureTextWidth(sText, tickFontSize, 'display');
    const pText = truncateText(
      fmt.priceText,
      innerW * (portrait ? 0.34 : 0.62),
      tickFontSize,
      'figures',
    );
    const pW = measureTextWidth(pText, tickFontSize, 'figures');

    if (portrait) {
      const midY = ry + (cellH - lineH) / 2;
      const symbolBoxC: Rect = { x: rx + pad, y: midY, width: sW, height: lineH };
      const deltaBoxC: Rect = { x: rx + cellW - pad - dW, y: midY, width: dW, height: lineH };
      const priceBoxC: Rect = {
        x: deltaBoxC.x - 16 * scale - pW,
        y: midY,
        width: pW,
        height: lineH,
      };
      const spLeft = symbolBoxC.x + symbolBoxC.width + 18 * scale;
      const spRight = priceBoxC.x - 18 * scale;
      const cSpark: Rect | null =
        (item.history?.length ?? 0) >= 2 && spRight - spLeft >= 70 * scale
          ? {
              x: spLeft,
              y: ry + Math.round(cellH * 0.22),
              width: spRight - spLeft,
              height: Math.round(cellH * 0.56),
            }
          : null;
      return {
        index: idx,
        symbol: sText,
        priceText: pText,
        deltaText: fmt.deltaText,
        positive: fmt.positive,
        fontSize: tickFontSize,
        rect: { x: rx, y: ry, width: cellW, height: cellH },
        symbolBox: symbolBoxC,
        priceBox: priceBoxC,
        deltaBox: deltaBoxC,
        sparkRect: cSpark,
        sparkPath: cSpark && item.history ? buildSparkPath(item.history, cSpark).path : '',
      };
    }

    const topY = ry + pad;
    const botY = ry + cellH - pad - lineH;
    const symbolBoxC: Rect = { x: rx + pad, y: topY, width: sW, height: lineH };
    const deltaBoxC: Rect = { x: rx + cellW - pad - dW, y: topY, width: dW, height: lineH };
    const priceBoxC: Rect = { x: rx + pad, y: botY, width: pW, height: lineH };
    const spLeft = priceBoxC.x + priceBoxC.width + 16 * scale;
    const spRight = rx + cellW - pad;
    const cSpark: Rect | null =
      (item.history?.length ?? 0) >= 2 &&
      spRight - spLeft >= 64 * scale &&
      botY > topY + lineH + 6 * scale
        ? { x: spLeft, y: botY - 4 * scale, width: spRight - spLeft, height: lineH + 4 * scale }
        : null;
    return {
      index: idx,
      symbol: sText,
      priceText: pText,
      deltaText: fmt.deltaText,
      positive: fmt.positive,
      fontSize: tickFontSize,
      rect: { x: rx, y: ry, width: cellW, height: cellH },
      symbolBox: symbolBoxC,
      priceBox: priceBoxC,
      deltaBox: deltaBoxC,
      sparkRect: cSpark,
      sparkPath: cSpark && item.history ? buildSparkPath(item.history, cSpark).path : '',
    };
  });

  return { width, height, tickFontSize, portrait, lead, cells };
};

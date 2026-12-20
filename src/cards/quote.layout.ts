import { fitText, measureTextWidth } from '../core/text';
import type { Rect } from '../core/types';

export interface QuoteSegment {
  text: string;
  highlighted: boolean;
}

export interface QuoteLineLayout {
  text: string;
  segments: QuoteSegment[];
  box: Rect;
}

export interface QuoteLayout {
  width: number;
  height: number;
  portrait: boolean;
  quoteFontSize: number;
  lineHeight: number;
  markBox: Rect;
  quoteBox: Rect;
  lines: QuoteLineLayout[];
  ruleRect: Rect;
  authorText: string | null;
  authorFontSize: number;
  authorBox: Rect | null;
  roleText: string | null;
  roleFontSize: number;
  roleBox: Rect | null;
  dateText: string | null;
  dateFontSize: number;
  dateBox: Rect | null;
}

export interface LayoutQuoteInput {
  quote: string;
  highlight?: readonly string[];
  author?: string;
  role?: string;
  date?: string;
  width: number;
  height: number;
  scale?: number;
}

const buildHighlightMask = (text: string, highlights: readonly string[]): boolean[] => {
  const mask = new Array<boolean>(text.length).fill(false);
  const lower = text.toLowerCase();
  for (const raw of highlights) {
    const needle = raw.trim().toLowerCase();
    if (!needle) continue;
    let pos = lower.indexOf(needle);
    while (pos >= 0) {
      for (let i = pos; i < pos + needle.length; i += 1) mask[i] = true;
      pos = lower.indexOf(needle, pos + needle.length);
    }
  }
  return mask;
};

const segmentsFromMask = (text: string, mask: readonly boolean[]): QuoteSegment[] => {
  if (!text) return [];
  const result: QuoteSegment[] = [];
  let start = 0;
  let active = mask[0] ?? false;
  for (let i = 1; i <= text.length; i += 1) {
    const next = i < text.length ? (mask[i] ?? false) : !active;
    if (i === text.length || next !== active) {
      result.push({ text: text.slice(start, i), highlighted: active });
      start = i;
      active = next;
    }
  }
  return result;
};

export const splitQuoteHighlights = (text: string, highlights: readonly string[]): QuoteSegment[] =>
  segmentsFromMask(text, buildHighlightMask(text, highlights));

export const layoutQuote = (input: LayoutQuoteInput): QuoteLayout => {
  const scale = input.scale ?? 1;
  const width = Math.max(240, input.width);
  const height = Math.max(180, input.height);
  const portrait = height > width;
  const wide = width >= 1200 * scale;

  const markSize = Math.round((portrait ? 74 : wide ? 96 : 76) * scale);
  const gutterX = portrait ? Math.round(16 * scale) : Math.round((wide ? 116 : 82) * scale);
  const padRight = Math.round((portrait ? 16 : 44) * scale);
  const quoteW = Math.max(160, width - gutterX - padRight);

  const authorFit = input.author
    ? fitText(input.author, {
        maxWidth: quoteW,
        preferredSize: Math.round(32 * scale),
        minSize: Math.round(26 * scale),
        maxLines: 1,
        profile: 'display',
      })
    : null;
  const roleFit = input.role
    ? fitText(input.role, {
        maxWidth: quoteW,
        preferredSize: Math.round(27 * scale),
        minSize: Math.round(26 * scale),
        maxLines: 1,
        profile: 'text',
      })
    : null;
  const dateFit = input.date
    ? fitText(input.date, {
        maxWidth: quoteW,
        preferredSize: Math.round(26 * scale),
        minSize: Math.round(26 * scale),
        maxLines: 1,
        profile: 'figures',
      })
    : null;

  const attrGap = Math.round(8 * scale);
  const ruleGap = Math.round(26 * scale);
  const authorH = authorFit ? Math.round(authorFit.fontSize * 1.2) : 0;
  const roleH = roleFit ? Math.round(roleFit.fontSize * 1.25) : 0;
  const dateH = dateFit ? Math.round(dateFit.fontSize * 1.2) : 0;
  const hasAttr = Boolean(authorFit || roleFit || dateFit);
  const attrTotalH = hasAttr
    ? ruleGap +
      Math.round(16 * scale) +
      authorH +
      (roleH ? roleH + attrGap : 0) +
      (dateH ? dateH + attrGap : 0)
    : 0;
  const topMarkH = portrait ? markSize + Math.round(14 * scale) : 0;
  const availQuoteH = Math.max(
    Math.round(90 * scale),
    height - topMarkH - attrTotalH - Math.round(24 * scale),
  );

  const maxLines = portrait ? 9 : wide ? 5 : 6;
  const preferredSize = Math.round((portrait ? 50 : wide ? 58 : 48) * scale);
  const minSize = Math.round(26 * scale);
  let fitted = fitText(input.quote.trim(), {
    maxWidth: quoteW,
    preferredSize,
    minSize,
    maxLines,
    profile: 'display',
  });
  let lineHeight = Math.round(fitted.fontSize * 1.26);
  if (fitted.lines.length * lineHeight > availQuoteH && fitted.lines.length > 0) {
    const capped = Math.max(minSize, Math.floor(availQuoteH / (fitted.lines.length * 1.26)));
    fitted = fitText(input.quote.trim(), {
      maxWidth: quoteW,
      preferredSize: capped,
      minSize,
      maxLines,
      profile: 'display',
    });
    lineHeight = Math.round(fitted.fontSize * 1.26);
  }

  const quoteH = Math.max(lineHeight, fitted.lines.length * lineHeight);
  const totalH = topMarkH + quoteH + attrTotalH;
  const startY = Math.max(0, Math.round((height - totalH) / 2));

  const markBox: Rect = portrait
    ? { x: gutterX, y: startY, width: markSize, height: markSize }
    : {
        x: Math.round(8 * scale),
        y: startY,
        width: gutterX - Math.round(24 * scale),
        height: markSize,
      };

  const quoteY = startY + topMarkH;
  const joined = fitted.lines.join(' ');
  const fullMask = buildHighlightMask(joined, input.highlight ?? []);
  let offset = 0;
  const lines: QuoteLineLayout[] = fitted.lines.map((line, i) => {
    const slice = fullMask.slice(offset, offset + line.length);
    offset += line.length + 1;
    const w = Math.min(quoteW, measureTextWidth(line, fitted.fontSize, 'display'));
    return {
      text: line,
      segments: segmentsFromMask(line, slice),
      box: { x: gutterX, y: quoteY + i * lineHeight, width: w, height: lineHeight },
    };
  });

  const quoteBox: Rect = { x: gutterX, y: quoteY, width: quoteW, height: quoteH };
  const ruleY = quoteY + quoteH + ruleGap;
  const ruleRect: Rect = {
    x: gutterX,
    y: ruleY,
    width: Math.min(quoteW, Math.round((wide ? 220 : 180) * scale)),
    height: Math.max(3, Math.round(5 * scale)),
  };

  let attrY = ruleY + Math.round(16 * scale);
  let authorBox: Rect | null = null;
  if (authorFit) {
    authorBox = { x: gutterX, y: attrY, width: quoteW, height: authorH };
    attrY += authorH + attrGap;
  }
  let roleBox: Rect | null = null;
  if (roleFit) {
    roleBox = { x: gutterX, y: attrY, width: quoteW, height: roleH };
    attrY += roleH + attrGap;
  }
  let dateBox: Rect | null = null;
  if (dateFit) {
    dateBox = { x: gutterX, y: attrY, width: quoteW, height: dateH };
  }

  return {
    width,
    height,
    portrait,
    quoteFontSize: fitted.fontSize,
    lineHeight,
    markBox,
    quoteBox,
    lines,
    ruleRect,
    authorText: authorFit?.lines[0] ?? null,
    authorFontSize: authorFit?.fontSize ?? Math.round(30 * scale),
    authorBox,
    roleText: roleFit?.lines[0] ?? null,
    roleFontSize: roleFit?.fontSize ?? Math.round(26 * scale),
    roleBox,
    dateText: dateFit?.lines[0] ?? null,
    dateFontSize: dateFit?.fontSize ?? Math.round(26 * scale),
    dateBox,
  };
};

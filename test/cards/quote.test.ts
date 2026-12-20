import { describe, expect, it } from 'vitest';
import { computeFrameLayout, measureTextWidth, rectsOverlap, themes } from '../../src';
import { layoutQuote, splitQuoteHighlights } from '../../src/cards/quote.layout';

describe('Quote layout & highlights', () => {
  it('splits case-insensitive highlight phrases including across wrapped lines', () => {
    const segs = splitQuoteHighlights('Nature cannot be fooled by slogans.', ['nature cannot']);
    expect(segs).toEqual([
      { text: 'Nature cannot', highlighted: true },
      { text: ' be fooled by slogans.', highlighted: false },
    ]);

    const layout = layoutQuote({
      quote: 'For a successful technology, reality must take precedence over public relations.',
      highlight: ['reality must take precedence'],
      width: 900,
      height: 700,
    });
    const highlightedText = layout.lines
      .flatMap((line) => line.segments.filter((s) => s.highlighted).map((s) => s.text))
      .join(' ');
    expect(highlightedText).toBe('reality must take precedence');
  });

  it('fits quote lines and attribution without overlap across 16:9, 9:16, 1:1', () => {
    for (const [w, h] of [
      [1920, 1080],
      [1080, 1920],
      [1080, 1080],
    ]) {
      const frame = computeFrameLayout({
        width: w,
        height: h,
        title: 'On engineering discipline',
        source: 'Source: Rogers Commission Report',
        theme: themes.wire,
      });
      const layout = layoutQuote({
        quote:
          'For a successful technology, reality must take precedence over public relations, for Nature cannot be fooled.',
        highlight: ['Nature cannot be fooled'],
        author: 'Richard P. Feynman',
        role: 'Appendix F, Personal Observations',
        date: 'June 1986',
        width: frame.plot.width,
        height: frame.plot.height,
        scale: frame.scale,
      });
      expect(layout.quoteFontSize).toBeGreaterThanOrEqual(26);
      expect(layout.authorFontSize).toBeGreaterThanOrEqual(26);
      expect(layout.roleFontSize).toBeGreaterThanOrEqual(26);
      expect(rectsOverlap(layout.quoteBox, layout.authorBox!)).toBe(false);
      expect(rectsOverlap(layout.authorBox!, layout.roleBox!)).toBe(false);
      for (const line of layout.lines) {
        expect(measureTextWidth(line.text, layout.quoteFontSize, 'display')).toBeLessThanOrEqual(
          layout.quoteBox.width + 1,
        );
      }
    }
  });
});

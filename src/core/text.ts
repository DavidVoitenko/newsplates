import type { FontWeightProfile } from './types';

const PROFILE_SCALE: Record<FontWeightProfile, number> = {
  display: 0.56,
  text: 0.61,
  figures: 0.63,
};

const SAFETY_MARGIN = 1.06;

const charUnits = (ch: string, profile: FontWeightProfile): number => {
  if (profile === 'figures' && /[0-9−+\-.,]/.test(ch)) return 1.0;
  if (/\s/.test(ch)) return 0.34;
  if (/[ilI1.,:;|!'`\-]/.test(ch)) return 0.44;
  if (/[MW@#%&]/.test(ch)) return 1.38;
  if (/[A-Z]/.test(ch)) return 1.08;
  if (/[0-9]/.test(ch)) return 0.96;
  if (/[\u3000-\u9fff\uac00-\ud7af]/.test(ch)) return 1.62;
  return 0.94;
};

export const measureTextWidth = (
  text: string,
  fontSize: number,
  profile: FontWeightProfile = 'text',
): number => {
  if (!text || !(fontSize > 0)) return 0;
  const base = PROFILE_SCALE[profile] * fontSize * SAFETY_MARGIN;
  let units = 0;
  for (const ch of Array.from(text)) units += charUnits(ch, profile);
  return units * base;
};

export const truncateText = (
  text: string,
  maxWidth: number,
  fontSize: number,
  profile: FontWeightProfile = 'text',
): string => {
  if (!text || !(maxWidth > 0)) return '';
  if (measureTextWidth(text, fontSize, profile) <= maxWidth) return text;
  const ellipsis = '…';
  const chars = Array.from(text);
  let low = 0;
  let high = chars.length;
  while (low < high) {
    const mid = Math.ceil((low + high) / 2);
    const candidate = `${chars.slice(0, mid).join('').trimEnd()}${ellipsis}`;
    if (measureTextWidth(candidate, fontSize, profile) <= maxWidth) low = mid;
    else high = mid - 1;
  }
  const clipped = chars.slice(0, low).join('').trimEnd();
  const result = clipped ? `${clipped}${ellipsis}` : ellipsis;
  return measureTextWidth(result, fontSize, profile) <= maxWidth ? result : '';
};

const splitOverlongWord = (
  word: string,
  maxWidth: number,
  fontSize: number,
  profile: FontWeightProfile,
): string[] => {
  const parts: string[] = [];
  let current = '';
  for (const ch of Array.from(word)) {
    const next = current + ch;
    if (current && measureTextWidth(next, fontSize, profile) > maxWidth) {
      parts.push(current);
      current = ch;
    } else {
      current = next;
    }
  }
  if (current) parts.push(current);
  return parts;
};

export interface WrappedText {
  lines: string[];
  truncated: boolean;
}

export const wrapText = (
  text: string,
  maxWidth: number,
  fontSize: number,
  maxLines = 4,
  profile: FontWeightProfile = 'text',
): WrappedText => {
  const limit = Math.max(1, Math.floor(maxLines));
  const clean = text.trim();
  if (!clean || !(maxWidth > 0)) return { lines: [], truncated: false };
  const tokens = clean
    .split(/\s+/)
    .flatMap((word) =>
      measureTextWidth(word, fontSize, profile) <= maxWidth
        ? [word]
        : splitOverlongWord(word, maxWidth, fontSize, profile),
    );
  const lines: string[] = [];
  let current = '';
  let truncated = false;
  for (let i = 0; i < tokens.length; i += 1) {
    const token = tokens[i];
    const joined = current ? `${current} ${token}` : token;
    if (!current || measureTextWidth(joined, fontSize, profile) <= maxWidth) {
      current = joined;
      continue;
    }
    if (lines.length === limit - 1) {
      const rest = [current, ...tokens.slice(i)].join(' ');
      lines.push(truncateText(rest, maxWidth, fontSize, profile));
      truncated = true;
      current = '';
      break;
    }
    lines.push(current);
    current = token;
  }
  if (current) lines.push(current);
  return { lines, truncated };
};

export interface WordWrappedText {
  lines: string[];
  width: number;
  fits: boolean;
}

/** Wraps text strictly at word boundaries without splitting words or adding ellipsis. */
export const wrapWords = (
  text: string,
  maxWidth: number,
  fontSize: number,
  maxLines = 2,
  profile: FontWeightProfile = 'text',
): WordWrappedText => {
  const clean = text.trim().replace(/\s+/g, ' ');
  if (!clean) return { lines: [], width: 0, fits: true };
  const limit = Math.max(1, Math.floor(maxLines));
  const singleW = measureTextWidth(clean, fontSize, profile);
  if (singleW <= maxWidth) return { lines: [clean], width: singleW, fits: true };
  const words = clean.split(' ');
  if (limit === 1 || words.length <= 1) return { lines: [clean], width: singleW, fits: false };
  if (limit === 2) {
    let bestLines = [words[0], words.slice(1).join(' ')];
    let bestMax = Infinity;
    let bestDiff = Infinity;
    for (let k = 1; k < words.length; k += 1) {
      const l1 = words.slice(0, k).join(' ');
      const l2 = words.slice(k).join(' ');
      const w1 = measureTextWidth(l1, fontSize, profile);
      const w2 = measureTextWidth(l2, fontSize, profile);
      const mx = Math.max(w1, w2);
      const diff = Math.abs(w1 - w2);
      if (mx < bestMax - 1e-6 || (Math.abs(mx - bestMax) <= 1e-6 && diff < bestDiff)) {
        bestMax = mx;
        bestDiff = diff;
        bestLines = [l1, l2];
      }
    }
    return { lines: bestLines, width: bestMax, fits: bestMax <= maxWidth };
  }
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const joined = current ? `${current} ${word}` : word;
    if (!current || measureTextWidth(joined, fontSize, profile) <= maxWidth) {
      current = joined;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  const width = lines.reduce((m, l) => Math.max(m, measureTextWidth(l, fontSize, profile)), 0);
  return { lines, width, fits: lines.length <= limit && width <= maxWidth };
};

export interface FitTextOptions {
  maxWidth: number;
  preferredSize: number;
  minSize: number;
  maxLines?: number;
  profile?: FontWeightProfile;
}

export interface FittedText {
  fontSize: number;
  lines: string[];
  width: number;
  truncated: boolean;
}

export interface FittedLabel extends FittedText {
  fits: boolean;
}

const fitsWithoutBreakingWords = (
  text: string,
  maxWidth: number,
  fontSize: number,
  maxLines: number,
  profile: FontWeightProfile,
): boolean => {
  const words = text.trim().split(/\s+/).filter(Boolean);
  for (const word of words) {
    if (measureTextWidth(word, fontSize, profile) > maxWidth) return false;
  }
  const wrapped = wrapText(text, maxWidth, fontSize, maxLines, profile);
  return !wrapped.truncated && wrapped.lines.length <= maxLines;
};

export const fitText = (text: string, options: FitTextOptions): FittedText => {
  const profile = options.profile ?? 'text';
  const maxLines = Math.max(1, Math.floor(options.maxLines ?? 1));
  const preferred = Math.max(1, options.preferredSize);
  const floor = Math.min(preferred, Math.max(1, options.minSize));
  let fontSize = floor;
  if (fitsWithoutBreakingWords(text, options.maxWidth, preferred, maxLines, profile)) {
    fontSize = preferred;
  } else if (fitsWithoutBreakingWords(text, options.maxWidth, floor, maxLines, profile)) {
    let low = floor;
    let high = preferred;
    for (let step = 0; step < 18; step += 1) {
      const mid = (low + high) / 2;
      if (fitsWithoutBreakingWords(text, options.maxWidth, mid, maxLines, profile)) low = mid;
      else high = mid;
    }
    fontSize = Math.floor(low * 2) / 2;
  }
  const wrapped =
    maxLines === 1
      ? {
          lines: [truncateText(text.trim(), options.maxWidth, fontSize, profile)],
          truncated: measureTextWidth(text.trim(), fontSize, profile) > options.maxWidth,
        }
      : wrapText(text, options.maxWidth, fontSize, maxLines, profile);
  const width = wrapped.lines.reduce(
    (max, line) => Math.max(max, measureTextWidth(line, fontSize, profile)),
    0,
  );
  return { fontSize, lines: wrapped.lines, width, truncated: wrapped.truncated };
};

/**
 * Fits a label without breaking words or adding ellipsis: word-wraps up to maxLines
 * at preferredSize, then shrinks down to minSize, returning the required width when
 * the container itself needs to widen.
 */
export const fitLabel = (text: string, options: FitTextOptions): FittedLabel => {
  const profile = options.profile ?? 'text';
  const maxLines = Math.max(1, Math.floor(options.maxLines ?? 2));
  const preferred = Math.max(1, options.preferredSize);
  const floor = Math.min(preferred, Math.max(1, options.minSize));
  const pref = wrapWords(text, options.maxWidth, preferred, maxLines, profile);
  if (pref.fits) {
    return {
      fontSize: preferred,
      lines: pref.lines,
      width: pref.width,
      truncated: false,
      fits: true,
    };
  }
  const minAttempt = wrapWords(text, options.maxWidth, floor, maxLines, profile);
  if (!minAttempt.fits) {
    return {
      fontSize: floor,
      lines: minAttempt.lines,
      width: minAttempt.width,
      truncated: false,
      fits: false,
    };
  }
  let low = floor;
  let high = preferred;
  for (let step = 0; step < 16; step += 1) {
    const mid = (low + high) / 2;
    if (wrapWords(text, options.maxWidth, mid, maxLines, profile).fits) low = mid;
    else high = mid;
  }
  const fontSize = Math.floor(low * 2) / 2;
  const best = wrapWords(text, options.maxWidth, fontSize, maxLines, profile);
  return { fontSize, lines: best.lines, width: best.width, truncated: false, fits: best.fits };
};

export interface LabelSlotInput {
  id: string;
  target: number;
  size: number;
}

export interface LabelSlotPlacement {
  id: string;
  target: number;
  start: number;
  size: number;
  center: number;
}

/**
 * Deterministic 1D collision solver: orders slots by target, then enforces
 * non-overlapping separation inside [min, max] via forward/backward clamping.
 */
export const resolveVerticalLabels = (
  items: readonly LabelSlotInput[],
  min: number,
  max: number,
  gap: number,
): LabelSlotPlacement[] => {
  if (items.length === 0) return [];
  const span = Math.max(1, max - min);
  const ordered = items
    .map((item, index) => ({ ...item, size: Math.max(1, item.size), index }))
    .sort((a, b) => a.target - b.target || a.index - b.index);
  const rawTotal = ordered.reduce((sum, item) => sum + item.size, 0);
  const scaleSize = rawTotal > span ? span / rawTotal : 1;
  const sized = ordered.map((item) => ({ ...item, size: item.size * scaleSize }));
  const totalSize = sized.reduce((sum, item) => sum + item.size, 0);
  const effGap =
    sized.length <= 1 ? 0 : Math.max(0, Math.min(gap, (span - totalSize) / (sized.length - 1)));
  const starts = sized.map((item) =>
    Math.min(max - item.size, Math.max(min, item.target - item.size / 2)),
  );
  for (let i = 1; i < sized.length; i += 1) {
    starts[i] = Math.max(starts[i], starts[i - 1] + sized[i - 1].size + effGap);
  }
  starts[sized.length - 1] = Math.min(starts[sized.length - 1], max - sized[sized.length - 1].size);
  for (let i = sized.length - 2; i >= 0; i -= 1) {
    starts[i] = Math.min(starts[i], starts[i + 1] - effGap - sized[i].size);
  }
  return sized.map((item, i) => ({
    id: item.id,
    target: item.target,
    start: starts[i],
    size: item.size,
    center: starts[i] + item.size / 2,
  }));
};

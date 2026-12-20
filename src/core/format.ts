export interface FormatNumberOptions {
  decimals?: number;
  prefix?: string;
  suffix?: string;
  compact?: boolean;
  signed?: boolean;
}

const COMPACT_TIERS: readonly { limit: number; suffix: string }[] = [
  { limit: 1e12, suffix: 'T' },
  { limit: 1e9, suffix: 'B' },
  { limit: 1e6, suffix: 'M' },
  { limit: 1e3, suffix: 'K' },
];

const trimTrailingZeros = (formatted: string): string =>
  formatted.includes('.') ? formatted.replace(/\.?0+$/, '') : formatted;

const addCommas = (intPart: string): string => intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',');

const fixedWithCommas = (absValue: number, decimals: number, trim: boolean): string => {
  const raw = absValue.toFixed(decimals);
  const [intPart, fracPart] = raw.split('.');
  const joined = fracPart !== undefined ? `${addCommas(intPart)}.${fracPart}` : addCommas(intPart);
  return trim ? trimTrailingZeros(joined) : joined;
};

export const formatNumber = (value: number, options: FormatNumberOptions = {}): string => {
  if (!Number.isFinite(value)) return '—';
  const normalized = Math.abs(value) < 1e-12 ? 0 : value;
  const sign = normalized < 0 ? '−' : options.signed && normalized > 0 ? '+' : '';
  const abs = Math.abs(normalized);
  const prefix = options.prefix ?? '';
  const suffix = options.suffix ?? '';

  if (options.compact) {
    for (const tier of COMPACT_TIERS) {
      if (abs >= tier.limit) {
        const dec = options.decimals ?? (abs / tier.limit >= 100 ? 0 : 1);
        const body = fixedWithCommas(abs / tier.limit, dec, options.decimals === undefined);
        return `${sign}${prefix}${body}${tier.suffix}${suffix}`;
      }
    }
  }
  const dec = options.decimals ?? (Number.isInteger(abs) ? 0 : abs >= 100 ? 0 : abs >= 10 ? 1 : 2);
  const body = fixedWithCommas(abs, Math.max(0, Math.min(4, dec)), options.decimals === undefined);
  return `${sign}${prefix}${body}${suffix}`;
};

export const formatTick = (
  value: number,
  step: number,
  options: Omit<FormatNumberOptions, 'decimals'> = {},
): string => {
  const absStep = Math.abs(step);
  const decimals = absStep >= 1 || absStep === 0 ? 0 : Math.min(3, Math.ceil(-Math.log10(absStep)));
  return formatNumber(value, { ...options, decimals: options.compact ? undefined : decimals });
};

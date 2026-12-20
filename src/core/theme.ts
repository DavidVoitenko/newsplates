import type { Theme, ThemeName } from './types';

export const THEME_NAMES: readonly ThemeName[] = ['broadsheet', 'wire', 'ledger', 'night'] as const;

export const themes: Record<ThemeName, Theme> = {
  broadsheet: {
    name: 'broadsheet',
    paper: '#E8E9E6',
    ink: '#111111',
    muted: '#575A56',
    rule: '#B7BAB4',
    accent: '#D7261E',
    positive: '#1D6B44',
    negative: '#D7261E',
    series: ['#D7261E', '#111111', '#315A7D', '#6C7068', '#9A5B13'],
    fonts: {
      display: '"Archivo Narrow", "Arial Narrow", "Helvetica Neue", sans-serif',
      text: '"IBM Plex Sans", "Helvetica Neue", Arial, sans-serif',
      figures: '"Archivo Narrow", "IBM Plex Sans", sans-serif',
    },
    frame: 'top-rule',
  },
  wire: {
    name: 'wire',
    paper: '#FFD21F',
    ink: '#0E0E0E',
    muted: '#4A3F08',
    rule: '#0E0E0E',
    accent: '#0E0E0E',
    positive: '#0E0E0E',
    negative: '#9B1C1C',
    series: ['#0E0E0E', '#574A08', '#856E00', '#2D2912', '#6E5A00'],
    fonts: {
      display: '"Archivo Narrow", "Arial Narrow", Impact, sans-serif',
      text: '"IBM Plex Sans", "Helvetica Neue", Arial, sans-serif',
      figures: '"Archivo Narrow", "Arial Narrow", sans-serif',
    },
    frame: 'block',
  },
  ledger: {
    name: 'ledger',
    paper: '#E6ECEF',
    ink: '#14213D',
    muted: '#4E6075',
    rule: '#B3C4D0',
    accent: '#B5442B',
    positive: '#1D6A52',
    negative: '#B5442B',
    series: ['#B5442B', '#14213D', '#2A6B7C', '#627689', '#8A5B2C'],
    fonts: {
      display: '"IBM Plex Sans", "Helvetica Neue", Arial, sans-serif',
      text: '"IBM Plex Sans", "Helvetica Neue", Arial, sans-serif',
      figures: '"IBM Plex Mono", "SF Mono", Menlo, ui-monospace, monospace',
    },
    frame: 'ruled',
  },
  night: {
    name: 'night',
    paper: '#101513',
    ink: '#E9E6DA',
    muted: '#949E98',
    rule: '#2C3732',
    accent: '#E8A33D',
    positive: '#56B881',
    negative: '#E06055',
    series: ['#E8A33D', '#76B7A0', '#C98A63', '#8CA3BA', '#B7AA8A'],
    fonts: {
      display: '"Archivo Narrow", "Helvetica Neue", Arial, sans-serif',
      text: '"IBM Plex Sans", "Helvetica Neue", Arial, sans-serif',
      figures: '"IBM Plex Mono", "SF Mono", Menlo, ui-monospace, monospace',
    },
    frame: 'hairline',
  },
};

export const resolveTheme = (theme?: ThemeName | Theme): Theme => {
  if (!theme) return themes.broadsheet;
  return typeof theme === 'string' ? themes[theme] : theme;
};

const channelToLinear = (channel: number): number => {
  const s = channel / 255;
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
};

const hexLuminance = (hex: string): number | null => {
  const clean = hex.trim().replace(/^#/, '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  if (!/^[0-9a-fA-F]{6}$/.test(full)) return null;
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  return 0.2126 * channelToLinear(r) + 0.7152 * channelToLinear(g) + 0.0722 * channelToLinear(b);
};

/** Pick legible ink on a filled mark using WCAG relative luminance. */
export const contrastInk = (fillHex: string, theme: Theme): string => {
  const lum = hexLuminance(fillHex);
  if (lum === null) return theme.ink;
  const light = theme.frame === 'block' ? theme.paper : '#F8F8F5';
  const dark = theme.frame === 'hairline' ? theme.paper : theme.ink;
  return lum > 0.36 ? dark : light;
};

export const neutralBarFill = (theme: Theme): string => {
  if (theme.frame === 'block') return '#E2B70B';
  if (theme.frame === 'ruled') return '#C2D2DC';
  if (theme.frame === 'hairline') return '#232E29';
  return '#C6C9C2';
};

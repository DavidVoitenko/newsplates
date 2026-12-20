import type React from 'react';

export type ThemeName = 'broadsheet' | 'wire' | 'ledger' | 'night';

export type FrameStyle = 'top-rule' | 'block' | 'ruled' | 'hairline';

export type FontWeightProfile = 'display' | 'text' | 'figures';

export interface Theme {
  name: string;
  paper: string;
  ink: string;
  muted: string;
  rule: string;
  accent: string;
  positive: string;
  negative: string;
  series: string[];
  fonts: {
    display: string;
    text: string;
    figures: string;
  };
  frame: FrameStyle;
}

export interface ChartBase {
  title: string;
  subtitle?: string;
  source?: string;
  theme?: ThemeName | Theme;
  /** Seconds from composition start when the graphic begins entering. */
  enter?: number;
  /** Seconds from composition start when the graphic begins exiting. */
  exit?: number;
  style?: React.CSSProperties;
}

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface Point {
  x: number;
  y: number;
}

export interface Tick {
  value: number;
  position: number;
  label: string;
}

import type { ReactNode } from 'react';
import type { ThemeName } from '../src';

export interface DemoEntry {
  name: string;
  render: (theme: ThemeName) => ReactNode;
  durationInFrames?: number;
  width?: number;
  height?: number;
  fps?: number;
}

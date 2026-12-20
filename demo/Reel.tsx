import { AbsoluteFill, Series } from 'remotion';
import type { ThemeName } from '../src';
import { demos } from './Root';

const SHOTS: readonly (readonly [name: string, theme: ThemeName, frames: number])[] = [
  ['BarChart', 'wire', 66],
  ['LineChart', 'broadsheet', 72],
  ['Globe', 'night', 72],
  ['Treemap', 'broadsheet', 60],
  ['Candles', 'ledger', 66],
  ['Sankey', 'wire', 66],
  ['Waffle', 'night', 66],
];

export const REEL_FRAMES = SHOTS.reduce((sum, [, , frames]) => sum + frames, 0);

/** The clip at the top of the README. */
export const Reel = () => (
  <AbsoluteFill>
    <Series>
      {SHOTS.map(([name, theme, frames]) => (
        <Series.Sequence key={name} durationInFrames={frames}>
          {demos.find((entry) => entry.name === name)?.render(theme)}
        </Series.Sequence>
      ))}
    </Series>
  </AbsoluteFill>
);

import { ContourLines } from '../../src/backdrops/ContourLines';
import { DotMatrix } from '../../src/backdrops/DotMatrix';
import { FoldedMap } from '../../src/backdrops/FoldedMap';
import { Halftone } from '../../src/backdrops/Halftone';
import { Hatching } from '../../src/backdrops/Hatching';
import { PressSheet } from '../../src/backdrops/PressSheet';
import { RuledPaper } from '../../src/backdrops/RuledPaper';
import { TileGrid } from '../../src/backdrops/TileGrid';
import type { DemoEntry } from '../types';

export const entries: DemoEntry[] = [
  {
    name: 'Halftone',
    durationInFrames: 180,
    render: (theme) => <Halftone theme={theme} loop={6} seed={11} />,
  },
  {
    name: 'RuledPaper',
    durationInFrames: 180,
    render: (theme) => <RuledPaper theme={theme} loop={6} seed={17} />,
  },
  {
    name: 'ContourLines',
    durationInFrames: 180,
    render: (theme) => <ContourLines theme={theme} loop={6} seed={23} />,
  },
  {
    name: 'PressSheet',
    durationInFrames: 180,
    render: (theme) => <PressSheet theme={theme} loop={6} seed={31} />,
  },
  {
    name: 'TileGrid',
    durationInFrames: 180,
    render: (theme) => <TileGrid theme={theme} loop={6} seed={41} />,
  },
  {
    name: 'Hatching',
    durationInFrames: 180,
    render: (theme) => <Hatching theme={theme} loop={6} seed={53} />,
  },
  {
    name: 'DotMatrix',
    durationInFrames: 180,
    render: (theme) => <DotMatrix theme={theme} loop={6} seed={67} />,
  },
  {
    name: 'FoldedMap',
    durationInFrames: 180,
    render: (theme) => <FoldedMap theme={theme} loop={6} seed={79} />,
  },
];

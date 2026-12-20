import { Composition, registerRoot } from 'remotion';
import { REEL_FRAMES, Reel } from './Reel';

registerRoot(() => (
  <Composition
    id="Reel"
    component={Reel}
    durationInFrames={REEL_FRAMES}
    fps={30}
    width={1920}
    height={1080}
  />
));

// The frame's own clocks run for a second at the slowest video look's speed, for
// `npm run videoloop` (PLAN 59-19): what the loop is handed, and what it was
// handed when it read the look's clock instead.
import { makeTick } from '../src/engine/frame/tick.ts';
import { beginFixedClock, endFixedClock, tickFixedClock } from '../src/lib/showClock.ts';
import { DEFAULT_SETTINGS } from '../src/types.ts';
import { PRESETS } from '../src/presets.ts';
import { VIDEO_LOOKS } from '../src/presetsVideo.ts';
import { BeatClock } from '../src/lib/beatClock.ts';
import { SoundLearn } from '../src/lib/soundLearn.ts';
import { SongShape } from '../src/lib/songShape.ts';
import { BarGrid } from '../src/lib/barGrid.ts';
import { HitSource } from '../src/lib/hitSource.ts';
import { MelodyWalk, melodyLine } from '../src/lib/melodyWalk.ts';
import { Modulators } from '../src/lib/modulators.ts';
import { Phrasing } from '../src/lib/phrasing.ts';
import { PACE_NEUTRAL } from '../src/lib/scenePacing.ts';

const FPS = 60;
/** The LFOs' and the phrase's dice, unread here. */
const dice = () => 0.5;

export function slowSecond(): { id: string; seconds: number; look: number } {
  const look = PRESETS.filter((p) => VIDEO_LOOKS.some((v) => v.id === p.id)).sort((a, b) => (a.settings.globalSpeed ?? 1) - (b.settings.globalSpeed ?? 1))[0];
  const settings = { ...DEFAULT_SETTINGS, ...look.settings };
  const box = <T>(v: T) => ({ current: v });
  const refs = {
    c01: (v: number) => Math.max(0, Math.min(1, v)), fluidsRef: box([]), isAutomatedRef: box(false), isActiveRef: box(true),
    evolveLoudRef: box(0), kickRef: box({ kick: false, predicted: false }), beatClockRef: box(new BeatClock()),
    songShapeRef: box(new SongShape()), melodyQueueRef: box([]), melodyLineRef: box(melodyLine(null)), songClockRef: box(0),
    barGridRef: box(new BarGrid()), phraseRef: box({ drive: 1, gust: 0, drift: 0.5 }), paceNowRef: box({ ...PACE_NEUTRAL }),
    simMsRef: box(2), modRef: box(new Modulators(dice)), soundLearnRef: box(new SoundLearn()), hitSourceRef: box(new HitSource()),
    soundBindingsRef: box([]), tempoMulRef: box(1), tempoRef: undefined, drawGate: { lastDraw: 0 }, governorRef: box(null),
    stepClockRef: box(null), lastStampRef: box(0), lastTimeRef: box(0), stepsPerSecRef: box(FPS), catchUpRef: box(0),
    stepFramesRef: box([0, 0, 0, 0]), lateStepFramesRef: box(0), frameBubblesRef: box(0), paceTargetRef: box({ ...PACE_NEUTRAL }),
    simulationTimeRef: box(0), wanderClockRef: box(0), loudnessRef: box(0), kickCountRef: box(0),
    heardKicksRef: box({ n: 0, lastAt: null }), melodyWalkRef: box(new MelodyWalk()), songEventsRef: box([]), songSeqRef: box(0),
    emit: () => {}, phrasingRef: box(new Phrasing(dice)),
  };
  // Plain stand-ins, as `npm run learn` hands them: only the clocks are read here.
  const tick = makeTick(refs as unknown as Parameters<typeof makeTick>[0]);
  const rendering = { fps: FPS, stepRate: FPS, frame: 0 };
  beginFixedClock(FPS);
  try {
    for (let f = 0; f < FPS; f++) { tickFixedClock(); rendering.frame = f; tick(rendering, 1 / FPS, null, settings); }
  } finally { endFixedClock(); }
  return { id: look.id, seconds: refs.wanderClockRef.current, look: refs.simulationTimeRef.current };
}

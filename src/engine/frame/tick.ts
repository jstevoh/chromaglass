/**
 * The frame's clocks and its step count (PLAN 50c-7d-4): the stage of
 * `renderFrame` that runs right after the fold and before the drain, moved
 * here from `components/LiquidVisualizer.tsx` as it was written.
 *
 * What it does, in the order the frame has always done it. It takes the
 * frame's length, `realDt`: a render's is exactly 1/fps, the live show's is
 * the refresh interval the draw gate let through when that agrees with the
 * wall clock, else the wall clock (lib/stepClock.ts says why). Then the beat:
 * the ear's kick onset and the beat clock's verdict on whether this frame is
 * a kick, the song's shape, the bar grid, the hits, the melody's armed drops
 * and sound learn's triggers, all on the same clock so they land together.
 * Then the music's pace (loudness and the tempo multiplier), the phrase and
 * the LFOs, the per-plate values the solver reads off each layer (its
 * phrase, the step's length in seconds, the pace), the look's own simulation
 * clock and the wander clock. Last, how many solver steps this frame owes,
 * from the step clock with its catch-up cap (a render counts its steps in
 * integers instead), what that is in sixtieths of a second, and the steps a
 * second actually produced.
 *
 * Why this stage next. Every stage that leaves the component is a step on
 * the road to the engine on a thread of its own (50d) and to one engine with
 * two hosts, the page's worker and the Mac app's Dawn helper (13-native-6b);
 * this one needs no Mac. It reads no GPU state: only refs, the draw gate's
 * last stamp and the frame's four values the fold and the frame's head made
 * (the render in progress, the step's length, the reading and the folded
 * settings), which come in as arguments. It hands five back to the rest of
 * the frame (`now`, `realDt`, `time`, `simSteps`, `sixtieths`) in one object
 * made once here and refilled each frame, as the fold does, because a fresh
 * object a frame would be garbage the loop did not make before the move.
 *
 * The lines are the frame's, four spaces to the left: they were eight in
 * under `renderFrame`'s `if` and are four in as this arrow's body. Nothing was
 * renamed, copied or reordered. Two lines stayed in the component:
 * `frameS = realDt;` and `stepsThisFrame = simSteps;` write two `let`s of
 * `renderFrame` itself that only the governor's sample at the frame's end
 * reads, so the component sets them from what this returns, right after the
 * call, instead of this module taking a setter a frame. The arrow's
 * signature, `out` and the six lines that fill and return it are the only
 * new ones.
 */
import type { Box } from '../types';
import type { Emit } from '../inbox';
import type { BarGrid } from '../../lib/barGrid';
import { tellBar } from '../../lib/barGrid';
import { followBar } from '../../lib/beatFollow';
import type { DrawGate } from '../../lib/drawGate';
import { lookTarget as dyeLookTarget, sparseDark as isSparseDark } from '../../lib/dyeTarget';
import type { QualityGovernor } from '../../lib/governor';
import { beatAt } from '../../lib/hitSource';
import type { MelodyWalk } from '../../lib/melodyWalk';
import type { Phrasing } from '../../lib/phrasing';
import { approachPace, type PaceSample } from '../../lib/scenePacing';
import { clockIsFixed, showEpochS, showNow } from '../../lib/showClock';
import type { SongEvent } from '../../lib/songShape';
import { StepClock } from '../../lib/stepClock';
import type { SoundBinding } from '../../lib/midi';
import type { ClockView } from '../../lib/soundLearn';
import type { TempoSource } from '../../lib/tempo';
import { lookSpeed, musicPace, tempoMultiplier } from '../../lib/tempoPace';
import { queueMelodyDrops } from '../../sim/noteVoicesStep';
import { SIM_MAX_CATCHUP, LOCKSTEP } from '../../sim/stepping';
import { wallInterval, laidFresh, catchUpCap } from './stepsOwed';
import type { VisualizerSettings } from '../../types';
import type { FoldRefs, Folded } from './fold';
import type { StepRefs } from './stepRefs';

/**
 * What the clocks read and write of the component, each under its own name
 * there: the ones the steps or the fold already name, by their shapes, and
 * the rest beside them.
 */
export type TickRefs = Pick<StepRefs, 'c01' | 'fluidsRef' | 'isAutomatedRef' | 'isActiveRef' | 'evolveLoudRef'
  | 'kickRef' | 'beatClockRef' | 'songShapeRef' | 'melodyQueueRef' | 'melodyLineRef' | 'songClockRef' | 'barGridRef'
  | 'phraseRef' | 'paceNowRef' | 'simMsRef'>
  & Pick<FoldRefs, 'modRef' | 'soundLearnRef' | 'hitSourceRef' | 'soundBindingsRef' | 'tempoMulRef'> & {
  /** Link, a desk's clock, taps or a typed bpm: the component's optional prop, a ref the app fills. */
  tempoRef: Box<TempoSource | null> | undefined;
  /** The draw gate: only the refresh stamp of the last frame it let through is read. */
  drawGate: Pick<DrawGate, 'lastDraw'>;
  governorRef: Box<QualityGovernor | null>;
  stepClockRef: Box<StepClock | null>;
  lastStampRef: Box<number>;
  lastTimeRef: Box<number>;
  stepsPerSecRef: Box<number>;
  catchUpRef: Box<number>;
  stepFramesRef: Box<number[]>;
  lateStepFramesRef: Box<number>;
  frameBubblesRef: Box<number>;
  paceTargetRef: Box<PaceSample>;
  simulationTimeRef: Box<number>;
  wanderClockRef: Box<number>;
  loudnessRef: Box<number>;
  kickCountRef: Box<number>;
  heardKicksRef: Box<{ n: number; lastAt: number | null }>;
  melodyWalkRef: Box<MelodyWalk>;
  songEventsRef: Box<(SongEvent & { seq: number })[]>;
  songSeqRef: Box<number>;
  /** The engine's voice back to its host (`inbox.ts`): a trigger due on the beat is a `soundTrigger` event, by the binding's id. */
  emit: Emit;
  phrasingRef: Box<Phrasing>;
};

/** The render in progress, by the part read here: its rate, its steps a second and which frame it is. */
export interface TickRendering { fps: number; stepRate: number; frame: number }

/** What the rest of the frame reads of the clocks, under the names it had there. */
export interface Ticked {
  /** The show's clock in seconds this frame (`showEpochS()`), read once. */
  now: number;
  /** The frame's length in seconds. */
  realDt: number;
  /** The look's own simulation clock (`simulationTimeRef`), after this frame's advance. */
  time: number;
  /** The solver steps this frame owes. */
  simSteps: number;
  /** The same elapsed time in sixtieths of a second (H2b). */
  sixtieths: number;
}

/**
 * The clocks: made once per effect run beside the fold, called once a frame
 * where the block stood, inside the frame's "there is a plate to draw" test.
 * `rendering` is the render in progress or null on the live show;
 * `simStepS` is what one step stands for in seconds, read once at the
 * frame's head; the reading and the settings are the fold's.
 */
export function makeTick(refs: TickRefs) {
  const {
    c01, fluidsRef, isAutomatedRef, isActiveRef, evolveLoudRef, kickRef, beatClockRef, songShapeRef, melodyQueueRef,
    melodyLineRef, songClockRef, barGridRef, phraseRef, paceNowRef, simMsRef, modRef, soundLearnRef, hitSourceRef,
    soundBindingsRef, tempoMulRef, tempoRef, drawGate, governorRef, stepClockRef, lastStampRef, lastTimeRef,
    stepsPerSecRef, catchUpRef, stepFramesRef, lateStepFramesRef, frameBubblesRef, paceTargetRef, simulationTimeRef,
    wanderClockRef, loudnessRef, kickCountRef, heardKicksRef, melodyWalkRef, songEventsRef, songSeqRef,
    emit, phrasingRef,
  } = refs;
  // Refilled every frame in the same order, so it keeps one shape after the first.
  const out = {} as Ticked;
  /*
    Sound learn's view of the beat clock, made once and refilled on each
    frame with a learned binding (PLAN 50c-7d-4a): it was a literal in the
    call, an object a frame for as long as a trigger was learned.
  */
  const learnView: ClockView = {
    period: 0, nextBeat: 0, locked: false, leadMs: 0,
    barBeatAt: null, barPeriod: 0, barPlace: null, barBeats: 4,
  };
  /** The lead plate's solver as the last frame saw it, to tell the frame after a fresh lay (19ak-66i). */
  let seenGpu: unknown = null;
  return (rendering: TickRendering | null, simStepS: number, currentAudioData: Folded['currentAudioData'],
    currentSettings: VisualizerSettings): Ticked => {
    const now = showEpochS();
    // A render's frame is exactly 1/fps: the clock's own difference of two
    // large doubles is that to within a last bit, which would still be a
    // different last bit in every uniform downstream.
    /*
      Live, the interval is the refresh's, from the stamps the draw gate
      let through, when that agrees with the wall clock to within 20 ms
      (lib/stepClock.ts): the browser's refresh timestamp is the display's
      own clock, where `Date.now()` here counts whole milliseconds read
      part way into the frame, and that scatter is what made the step
      count stutter. Everything downstream that integrates over the
      frame (the wheel, the camera, the chemistry) gets the steadier
      number too. A frame with no believable stamp, after a pause, or a
      window whose frames come from a timer, keeps the wall clock.
    */
    const stamp = drawGate.lastDraw;
    /*
      The first frame has no interval: nothing ran before it to be late
      against. Before 2026-12-21 the last-frame stamp started when the
      engine's state was made, so the first frame's interval was the
      page's whole load, 15.8 s in a cloud session's software WebGPU, and
      the step clock owed it at its cap: four solver steps queued in the
      very frame the plate was laid, before one of them had run. On a GPU
      that takes 4.5 s a step at that grid, that was 18 s of work queued
      at once, and a page reload waits for the GPU queue to drain before it
      can leave (Chromium's DetachImpl waiting on the command buffer, 26.7
      s in the trace), which is how reloads in the recording check reached
      50 s (19ak-66i). Zero here takes no step and moves no clock: the
      plate laid this frame is drawn as laid, and the next frame owes only
      the time since this one.
    */
    const wallDt = wallInterval(now, lastTimeRef.current);
    const refreshDt = (stamp - lastStampRef.current) / 1000;
    lastStampRef.current = stamp;
    const realDt = rendering ? 1 / rendering.fps
      : LOCKSTEP ? simStepS
      : refreshDt > 0 && Math.abs(refreshDt - wallDt) < 0.02 ? refreshDt : wallDt;
    lastTimeRef.current = now;
    // One verdict per frame on whether this is a kick: from the beat
    // clock when it is locked (ahead of the microphone), else from the
    // onset as heard. Every reaction below reads this instead of its own
    // threshold crossing, so they all land together.
    {
      const nowMs = showNow();
      /*
        The kick the ear heard since the last frame, and when: the
        analyser's own kick onset (lib/audioFeatures.ts, spectral flux on
        30–120 Hz), not the smoothed bass level crossing a line, which the
        chorus of the show's own band held over the line from kick to kick
        and so never crossed (`npm run kicks`: 59 of 160 chorus kicks heard
        at 20 fps, 156 now).

        Read from the onset's time, `at`, which a reading carries until
        the next kick, and not from `hit`, which is true on the one
        reading the kick landed on. The ear and this loop do not tick
        together and React hands the loop the latest reading, not every
        one: on a busy page (the cloud's, drawing a dozen frames a
        second) the loop saw 1 hit in 30 s of the band while the ear
        fired on its kicks. `at` changing is a kick however many readings
        went by between two frames. Live, the reading's time is the
        page's clock, the same as `nowMs`, so the clock is told when the
        kick landed, not when this frame got round to it; a render's
        readings keep song time, and there the frame is the time it was
        heard.
      */
      const earReading = currentAudioData?.features ?? null;
      const kickAt = beatAt(earReading);
      let heardAt: number | null = null;
      if (kickAt !== null && kickAt !== heardKicksRef.current.lastAt) {
        heardKicksRef.current.lastAt = kickAt;
        heardKicksRef.current.n++;
        heardAt = clockIsFixed() ? nowMs : Math.min(nowMs, kickAt * 1000);
      }
      const trust = isActiveRef.current && currentAudioData ? c01(currentSettings.beatPrediction ?? 0) : 0;
      // Link, a desk's clock, taps or a typed bpm, every frame (its seq
      // tells a new beat from a held one).
      const tempoNow = clockIsFixed() ? null : tempoRef?.current?.read(nowMs) ?? null;
      beatClockRef.current.setExternal(nowMs, tempoNow);
      const drum = kickAt === earReading?.onsets?.kick?.at;
      kickRef.current = beatClockRef.current.update(nowMs, heardAt, trust, Math.max(0, currentSettings.beatLead ?? 0), drum);
      if (kickRef.current.kick) kickCountRef.current++;
      /*
        Sound learn's triggers, right after the clock has decided this
        frame's beat, so a trigger on the kick and the plate's own kick
        reactions are promised the same beat by the same clock
        (`soundLearn.ts`). Paused, the show hears nothing: the engine is
        handed no reading and forgets its patterns, so nothing fires until
        the music is back and has been heard again.
      */
      /*
        The song's shape, on the reading's own clock (the page's seconds
        live, the song's in a render), and on from the last reading by the
        frame's length while there is none, so its quiet timer runs.
        Paused, it hears nothing, as sound learn does.
      */
      const heard = isActiveRef.current ? currentAudioData?.features ?? null : null;
      songClockRef.current = heard ? heard.time : songClockRef.current + realDt;
      const songEvents = songShapeRef.current.update(heard, songClockRef.current);
      barGridRef.current.update(heard, songClockRef.current);
      tellBar(barGridRef.current, tempoNow, nowMs, songClockRef.current);
      // And where the grid is sure of the beat, next frame's clock keeps to it.
      followBar(beatClockRef.current, barGridRef.current, heard, currentAudioData?.passage, trust, nowMs, clockIsFixed() ? nowMs - songClockRef.current * 1000 : 0);
      hitSourceRef.current.update(heard, songClockRef.current, barGridRef.current);
      /*
        The melody hears every reading whatever the setting, so turning
        Melody Walk up mid-song finds its armed note as it is; it queues drops only while the dial is up, and only a few (a
        plate that stalls for a second does not catch up with a flood).
      */
      queueMelodyDrops(melodyWalkRef.current.update(heard, melodyLineRef.current), (currentSettings.melodyWalk ?? 0) > 0, melodyQueueRef.current);
      for (let i = 0; i < songEvents.length; i++) {
        songEventsRef.current.push({ ...songEvents[i], seq: ++songSeqRef.current });
        if (songEventsRef.current.length > 16) songEventsRef.current.shift();
      }
      const learned = soundBindingsRef.current;
      if (learned && learned.length > 0) {
        const clock = beatClockRef.current;
        /*
          A render's readings keep song time (seconds from 0) while `nowMs`
          under a fixed clock starts at `RENDER_ORIGIN_MS` (about 17 minutes),
          so handing `nowMs` to `SoundLearn.step` made every heard onset
          (`at * 1000`) look older than its `STALE_MS` (250 ms) and dropped
          it, leaving only the clock's predicted beats (PLAN 50c-7d-4c). Where
          the clock is fixed, sound learn and the clock's next beat go on the
          reading's own clock (`songClockRef.current * 1000`), the one the
          song's shape, bar grid and hits above already run on; the beat's
          distance ahead is the clock's, carried across unchanged. Live, the
          readings are on the page's clock and both stay on `nowMs`. The
          hand-over between the two resets sound learn (`clocks.ts`), so the
          song clock starting again at zero is never read as time going back.
        */
        const fixed = clockIsFixed();
        const learnNow = fixed ? songClockRef.current * 1000 : nowMs;
        const bar = barGridRef.current.now;
        learnView.period = clock.period;
        learnView.nextBeat = fixed && clock.nextBeat > 0 ? learnNow + (clock.nextBeat - nowMs) : clock.nextBeat;
        learnView.locked = clock.isLocked(nowMs, trust);
        learnView.leadMs = Math.max(0, currentSettings.beatLead ?? 0);
        learnView.barBeatAt = bar.beatAt !== null ? learnNow + (bar.beatAt - songClockRef.current) * 1000 : null;
        learnView.barPeriod = bar.period * 1000;
        learnView.barPlace = bar.place;
        learnView.barBeats = bar.beats;
        const fired = soundLearnRef.current.step(learnNow, heard, learnView, learned, songEvents);
        for (let i = 0; i < fired.length; i++) emit({ type: 'event', at: performance.now(), event: { event: 'soundTrigger', bindingId: fired[i].binding.id } });
      }
    }

    // Dynamic speed — settings only, never audio energy (38u-6: prevents clock-driven jumps)
    let dynamicSpeed = 0.05;
    let speedMultiplier = currentSettings.globalSpeed / 0.05;
    if (speedMultiplier < 1.0) speedMultiplier *= speedMultiplier;
    dynamicSpeed *= speedMultiplier;
    // Tempo Sync paces the music's cords (setMasters above) rather than scaling the solver clock.
    {
      const clock = beatClockRef.current;
      const heard = clock.period > 0 && clock.confidence >= 0.5 ? 60000 / clock.period : 0;
      const bpm = (clockIsFixed() ? 0 : tempoRef?.current?.bpm) || heard;
      const energy = currentAudioData ? Math.min(1, currentAudioData.energy) : 0;
      const evolving = isAutomatedRef.current;
      loudnessRef.current += (energy - loudnessRef.current) * (1 - Math.exp(-realDt / (evolving ? 30 : 8)));
      evolveLoudRef.current += (energy - evolveLoudRef.current) * (1 - Math.exp(-realDt / 30));
      const playing = isActiveRef.current && !!currentAudioData && loudnessRef.current > 0.01;
      const want = tempoMultiplier(lookSpeed(currentSettings), musicPace(bpm, loudnessRef.current, playing),
        currentSettings.tempoSync ?? 0.5, evolving);
      tempoMulRef.current += (want - tempoMulRef.current) * (1 - Math.exp(-realDt / (evolving ? 20 : 3)));
    }
    const timeMultiplier = dynamicSpeed * 20.0;

    /*
      The phrase, once a frame, before anything reads it.

      On wall-clock seconds rather than solver steps, because it is about
      how the show feels over the seconds a person watches rather than
      about how far the liquid has been pushed. Paused, it holds where it
      is instead of running on in the dark and coming back somewhere else.
    */
    // Followed while paused too, so a sequence stopped in the dark still
    // brings the light back up on a paused plate.
    paceNowRef.current = approachPace(paceNowRef.current, paceTargetRef.current, realDt);
    frameBubblesRef.current = Math.max(currentSettings.bubbles ?? 0, currentSettings.bubbleFizz ?? 0);
    if (isActiveRef.current) {
      // The LFOs, on the bar rather than on the second: see `modulators.ts`.
      modRef.current.step(realDt, clockIsFixed() ? 0 : tempoRef?.current?.bpm ?? 0, currentSettings, currentAudioData?.features);
      phraseRef.current = phrasingRef.current.step(
        realDt,
        currentSettings.surge ?? 0,
        currentAudioData ? Math.min(1, currentAudioData.energy) : 0,
      );
      const fluids = fluidsRef.current;
      for (let i = 0; i < fluids.length; i++) {
        const f = fluids[i];
        if (!f) continue;
        f.phrase = phraseRef.current; f.dtSeconds = simStepS;
        f.sparseDarkLook = isSparseDark(currentSettings.lampGround, dyeLookTarget(f.seedMean, currentSettings.dyeBudget ?? 0.85, f.seedBudget));
        f.paceMul = paceNowRef.current.activity;
        f.dropHeight = currentSettings.dropHeight ?? 0;
        f.dropFingering = currentSettings.fingering ?? 0;
      }
    }

    if (isActiveRef.current) {
      simulationTimeRef.current += realDt * timeMultiplier;
      wanderClockRef.current += realDt;
    }
    const time = simulationTimeRef.current;

    // How many solver steps this frame owes, from wall-clock time. When a
    // step is already most of a frame, catching up would only turn one
    // slow frame into a run of them — better to let the show run a little
    // slow than to stutter.
    //
    // On the GPU path a step's JavaScript cost is only its submission, well
    // under a millisecond, so that measure never saw the GPU falling behind:
    // every slow frame owed the full four steps per layer, which made the
    // next frame slower still. Measured on an M4 with two layers at 512²:
    // 28 fps, running two steps a frame. The frame interval is what says
    // the GPU is behind, so it caps the catch-up too — except under ?warp,
    // where running ahead of the clock is the point. It reads `paceMs`, not
    // `frameMs`: the governor restarts the latter at 16.7 ms after each of
    // its moves, which read here as a GPU keeping up and owed four steps on
    // the next frame however slow the frames had just been (19ak-66i).
    const frameMsNow = governorRef.current?.paceMs ?? 16.7;
    /*
      A stepped film (the fixed clock without a render, PLAN 13-native-film-1)
      owes every step its clock owes, as a render does: its frames are paced
      by the encoder, not the display, so a slow frame there is the film
      waiting for the encoder and not the GPU falling behind. The governor
      stops reading frames while the clock is fixed (loop.ts), so its pace is
      the live show's from before the film; capped by that, a 30 fps film
      begun after a slow live stretch took one step a frame instead of two,
      and its liquid ran at half speed in the take (`npm run helperstep`, the
      film begun mid-show on the cloud's software GPU: 20 steps over 20
      frames before this, 40 after, the bar).
    */
    const catchUp = clockIsFixed() ? SIM_MAX_CATCHUP : catchUpCap(frameMsNow, simMsRef.current, SIM_MAX_CATCHUP);
    catchUpRef.current = catchUp;
    // Counted by the refresh where the display's rate is a whole ratio of
    // the step's, by the accumulator elsewhere (`npm run cadence`).
    const stepClock = stepClockRef.current ??= new StepClock();
    /*
      The frame after a plate is laid from nothing owes no steps.

      The grid stage lays a new solver after this clock has run, so the
      frame that lays it took no step for it, and the next frame's
      interval is mostly the lay itself: building the solver, its
      pipelines and its first fields. Measured on the cloud's software GPU
      (19ak-66i), that was 179 ms, which the accumulator turned into ten
      steps owed and the catch-up cap into four, queued at once on a plate
      still at rest. The governor has heard no frame yet, so nothing told
      the cap the GPU was slow; at 4.5 s a step there, those four were 18
      s of work in the queue, and a reload waits for all of it before the
      page can leave. On a Mac it is the same four steps, a stutter on the
      first frames of every show for time in which there was no liquid to
      move.

      The liquid did not exist during that time, so there is nothing to
      catch up: the plate starts at rest when the lay ends, and the frame
      after owes nothing. The clock is reset too, so what it had heard of
      the cadence before is not counted against the new plate. A solver
      that opened on a carry (the governor's rebuild, which hands the old
      plate's liquid across) is left to the accumulator as before: that
      liquid was moving, and the frames it missed are owed like any other.
      Only the lead plate is read, the one the grid stage lays first.
    */
    const leadGpu = fluidsRef.current[0]?.gpu ?? null;
    const freshLay = laidFresh(leadGpu, seenGpu, !!fluidsRef.current[0]?.openedOnCarry);
    seenGpu = leadGpu;
    if (freshLay && !rendering) stepClock.reset();
    let simSteps = rendering || freshLay ? 0 : stepClock.steps(realDt, simStepS, catchUp);
    if (rendering) {
      /*
        A render's steps are counted, not measured: frame i is owed the
        steps between floor(i·rate/fps) and floor((i+1)·rate/fps), in
        integers. The accumulator above works in floating seconds, where
        1/60 + 1/60 can floor to one step and then three, a judder a film
        would keep; and its catch-up cap is set from how busy the machine
        is, which a render must never depend on.
      */
      const i = rendering.frame;
      simSteps = Math.floor(((i + 1) * rendering.stepRate) / rendering.fps) - Math.floor((i * rendering.stepRate) / rendering.fps);
    }
    if (!rendering) {
      stepFramesRef.current[Math.min(simSteps, 3)]++;
      // Two steps after an interval past one and a half refreshes is a
      // refresh missed and caught up (the governor's to prevent); after an
      // on-time interval it is the step count's own (the clock, 14aa).
      if (simSteps >= 2 && realDt > 0.025) lateStepFramesRef.current++;
    }
    /*
      The same elapsed time, counted in sixtieths of a second (H2b).

      A handful of things downstream were written when a step was always
      1/60 s and so count steps where they mean time: the drain's
      progress, and the chemistry's growth rate and deposit. Left alone
      they change pace the moment the governor lowers the rate — the
      drain finishing a third faster, the reaction growing two thirds as
      quickly — which is a look changing because a machine got busy.

      This is `simSteps` exactly while the loop runs at sixty, so at the
      default nothing downstream sees any difference at all.
    */
    const sixtieths = simSteps * simStepS * 60;

    // How many steps a second that is actually producing.
    //
    // The cap above is the one thing in the loop that trades the show's
    // speed for a smooth frame, and it does it silently: when a step costs
    // more than a frame's budget the plate advances less than a second of
    // liquid per second of wall clock, and every frame still arrives on
    // time. A frame rate cannot show that — 15 fps with four steps a frame
    // and 15 fps with one are the same number and a quarter of the motion.
    // So measure the rate directly and report it next to the frame rate.
    if (realDt > 0) {
      const k = 1 - Math.exp(-realDt / 1.5);
      stepsPerSecRef.current += (simSteps / realDt - stepsPerSecRef.current) * k;
    }
    out.now = now;
    out.realDt = realDt;
    out.time = time;
    out.simSteps = simSteps;
    out.sixtieths = sixtieths;
    return out;
  };
}

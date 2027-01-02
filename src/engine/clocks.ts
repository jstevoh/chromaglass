/**
 * The render's stamps and the plate's clocks: what a song render resets so
 * that a film is a function of (seed, look, settings, song) and not of the
 * evening before it (PLAN 50c, 19ai-10: the frame loop's fifth piece out of
 * React; `VisualizerRender` in sim/frameTypes.ts and lib/render.ts for the
 * contract).
 *
 * Moved verbatim from the frame loop's `useEffect` in
 * `components/LiquidVisualizer.tsx` (the block that began "A song render's
 * hold on the plate" and ran to the end of `resetPlateClocks`, just before
 * `renderApiRef.current = {`). The refs it wrote as the effect's closure it
 * now writes through `refs`, destructured under the same names, and the two
 * functions come back under their own names, bound at the block's old place,
 * so the render's `begin` and `end` (which call them) did not change.
 *
 * Nothing here is the effect's own `let`: every value the block resets is a
 * component ref (a `Box`) or `clocks`, the stage's turning clocks, which the
 * component holds in `useState` as one object for its life and passes as the
 * value it is. So there is no getter and no setter. Two refs are typed here by
 * the part the block touches, because their full types live where the engine
 * may not import from: `audioDataRef` (its `AudioData` is the audio hook's;
 * the block reads only `features`, as `beatAt` takes it) and `handoffRef`
 * (its `Handoff` was `components/`'s, `engine/paletteRecolour.ts`'s since
 * 50d-5d; the block only lets go of it, `= null`). The component passes its own refs, of the wider types.
 *
 * Frame-path cost: none. Both run when a render begins and ends, never in a
 * frame; the refs object is built once per effect run.
 */
import type { Box } from './types';
import type { Emit } from './inbox';
import type { FluidSimulation } from '../sim/fluidSimulation';
import { type DropLaid, type RemoteHoldMap, freshLaid } from '../sim/tools';
import type { VisualizerSettings } from '../types';
import type { Accent, BarGrid } from '../lib/barGrid';
import type { AirAt, AreaHands } from '../lib/areaCords';
import type { AudioReading } from '../lib/audioFeatures';
import type { BackLook } from '../lib/backLook';
import type { BeadField } from '../lib/beads';
import { BeatClock } from '../lib/beatClock';
import type { FlashGuard } from '../lib/flashGuard';
import { levelHandTilt } from '../lib/handTilt';
import { type HitSource, beatAt } from '../lib/hitSource';
import { type InkTitleRun, newInkTitleRun } from '../lib/inkTitleRun';
import type { MacroCamera, MacroShot } from '../lib/macroCamera';
import type { MelodyDrop, MelodyWalk } from '../lib/melodyWalk';
import type { Modulators } from '../lib/modulators';
import { type NoteVoices, type VoiceDrop, resetNoteVoices } from '../lib/noteVoices';
import type { Phrase, Phrasing } from '../lib/phrasing';
import { type CoverGlass, type RockHand, restingHand } from '../lib/plateRock';
import { setLamps } from '../lib/projectorBank';
import { showEpochS } from '../lib/showClock';
import type { SongEvent, SongShape } from '../lib/songShape';
import type { SoundLearn } from '../lib/soundLearn';
import type { StageClocks } from '../lib/stageClocks';
import { layFire } from '../lib/fireLamp';
import { layEdge } from '../lib/edgeLamp';
import type { StepClock } from '../lib/stepClock';

/** The boxes the two resets write, each the component's ref of the same name, and the stage's clocks. */
export interface ClockRefs {
  lastTimeRef: Box<number>;
  lastStampRef: Box<number>;
  lastThinRef: Box<number>;
  lastFloodRef: Box<number>;
  musicDropsRef: Box<{ x: number; y: number }[]>;
  musicAirRef: Box<AirAt>;
  bzSeedAtRef: Box<number>;
  liesSeedAtRef: Box<number>;
  magnetWalkAtRef: Box<number>;
  magnetHandRef: Box<{ x: number; y: number; at: number } | null>;
  remoteHoldsRef: Box<RemoteHoldMap>;
  handoffRef: Box<unknown>;
  handFadeRef: Box<unknown>;
  backLookRef: Box<BackLook>;
  backDyesRef: Box<{ id: string; contract: number[] | null; harmony: number[]; styles: string[]; liquids: string[] } | null>;
  backHandoffRef: Box<{ start: number; dur: number; last: number; poured: number; seed: Float32Array[] | null } | null>;
  /** The engine's voice back to its host (`inbox.ts`): the back look let go is a `backLookCleared` event. */
  emit: Emit;
  externalTiltRef: Box<{ x: number; y: number; at: number }>;
  handTiltRef: Box<Float64Array>;
  inkTitleRef: Box<InkTitleRun>;
  journeyRef: Box<{ lead: number; lastAt: number }>;
  flashRef: Box<FlashGuard>;
  flashGainRef: Box<number>;
  fluidsRef: Box<FluidSimulation[]>;
  beatClockRef: Box<BeatClock>;
  heardKicksRef: Box<{ n: number; lastAt: number | null }>;
  audioDataRef: Box<{ features?: AudioReading | null } | null>;
  soundLearnRef: Box<SoundLearn>;
  songShapeRef: Box<SongShape>;
  hitSourceRef: Box<HitSource>;
  melodyWalkRef: Box<MelodyWalk>;
  melodyQueueRef: Box<MelodyDrop[]>;
  barGridRef: Box<BarGrid>;
  accentRef: Box<Accent>;
  noteVoicesRef: Box<NoteVoices>;
  voiceDropsRef: Box<VoiceDrop[]>;
  songEventsRef: Box<(SongEvent & { seq: number })[]>;
  simulationTimeRef: Box<number>;
  stepClockRef: Box<StepClock | null>;
  wanderClockRef: Box<number>;
  loudnessRef: Box<number>;
  evolveLoudRef: Box<number>;
  tempoMulRef: Box<number>;
  kickRef: Box<{ kick: boolean; predicted: boolean }>;
  kickCountRef: Box<number>;
  magnetWalkRef: Box<number>;
  phrasingRef: Box<Phrasing>;
  phraseRef: Box<Phrase>;
  modRef: Box<Modulators>;
  beadsRef: Box<BeadField>;
  fxFrameRef: Box<number>;
  dropClockRef: Box<number>;
  dropLaidRef: Box<DropLaid>;
  beadFrameRef: Box<number>;
  gestureFrameRef: Box<number>;
  areaHandsRef: Box<AreaHands>;
  rockRef: Box<RockHand & { lastBass: number }>;
  coverRef: Box<CoverGlass>;
  lampRef: Box<{ x: number; y: number; x2: number; y2: number }>;
  kaleidoPhaseRef: Box<number>;
  filmLevelRef: Box<number>;
  filmGainRef: Box<number>;
  macroShotRef: Box<MacroShot>;
  macroCamRef: Box<MacroCamera>;
  lastMacroOnRef: Box<boolean>;
  camBassRef: Box<number>;
  autoStrokeRef: Box<{ x: number; y: number; dx: number; dy: number; left: number } | null>;
  magnetLookRef: Box<{ x: number; y: number } | null>;
  lastMagnetRef: Box<{ x: number; y: number; strength: number; height: number; radius: number; held: boolean; field: number } | null>;
  phaseAmountRef: Box<number>;
  settingsRef: Box<VisualizerSettings>;
  /** The stage's turning clocks (gel, moiré, shutters, rack), the component's `useState` object. */
  clocks: StageClocks;
}

export interface Clocks {
  /** Forget every stamp on the clock being left (the live show's or the film's). */
  resetStamps: () => void;
  /** `resetStamps`, and everything else the frame integrates from one frame to the next, at its starting value. */
  resetPlateClocks: () => void;
}

export function makeClocks(refs: ClockRefs): Clocks {
  const {
    lastTimeRef, lastStampRef, lastThinRef, lastFloodRef, musicDropsRef, musicAirRef, bzSeedAtRef, liesSeedAtRef,
    magnetWalkAtRef, magnetHandRef, remoteHoldsRef, handoffRef, handFadeRef, backLookRef,
    backDyesRef, backHandoffRef, emit, externalTiltRef, handTiltRef, inkTitleRef, journeyRef,
    flashRef, flashGainRef, fluidsRef, beatClockRef, heardKicksRef, audioDataRef, soundLearnRef,
    songShapeRef, hitSourceRef, melodyWalkRef, melodyQueueRef, barGridRef, accentRef,
    noteVoicesRef, voiceDropsRef, songEventsRef, simulationTimeRef, stepClockRef, wanderClockRef,
    loudnessRef, evolveLoudRef, tempoMulRef, kickRef, kickCountRef, magnetWalkRef, phrasingRef,
    phraseRef, modRef, beadsRef, fxFrameRef, dropClockRef, dropLaidRef, beadFrameRef,
    gestureFrameRef, areaHandsRef, rockRef, coverRef, lampRef, kaleidoPhaseRef, filmLevelRef,
    filmGainRef, macroShotRef, macroCamRef, lastMacroOnRef, camBassRef, autoStrokeRef,
    magnetLookRef, lastMagnetRef, phaseAmountRef, settingsRef, clocks,
  } = refs;

  /*
    A song render's hold on the plate (see `VisualizerRender` for the
    contract, lib/render.ts for the other half).

    Everything the plate keeps from one frame to the next that is not the
    glass itself starts from zero here, because a render has to be a
    function of (seed, look, settings, song) and not of the evening before
    it: the time stamps the timers compare against (they held the browser's
    clock, and the show clock has just been handed to the render), the
    phrase, the modulators, the beat clock, the frame counters the beads,
    the drops and the effects count by, the flash guard's memory. The
    solvers are rebuilt rather than cleared, because a solver keeps state
    no clear reaches (its particles' frame count, its grain), and the
    readback rings are told to forget the live plate (gpu/kit.ts).

    Not reset, and so still able to differ between two renders in one
    page: anything a person set (the settings, a locked palette, the layer
    count), and the bead carpet's own dice (cleared, but drawn from its
    stream before the look restarts it, which is the same draw every time).

    That list was longer than it said. The same seed rendered twice in one
    page on CI's Mac came out different on every frame, the first included
    (`npm run render-app`, "the same seed twice draws the same frames: 240
    of 240 frames differ"), and reading every value the frame reads found
    these still carrying the evening into the film, each now reset below
    with the reason where it is done: the plate's rock (a spring, kicked
    live, that tilts the liquid and moves the lamp from the first step),
    the gel wheel's and the kaleidoscope's phases, the film exposure's slew,
    the closeup's last shot, Evolve's stamps and its finger stroke in
    flight, the magnet's memory of where the look put it, each plate's own
    history (FluidSimulation.forgetHistory), the flash probe's last reading
    and the post chain's ring of past frames (rebuilt in `begin`), and the
    grid, which followed the governor's rung of the moment.
  */
  const resetStamps = () => {
    lastTimeRef.current = showEpochS();
    lastStampRef.current = Number.NaN;
    /*
      Evolve's own stamps, on the show clock like the rest of these: a thin
      and a flood are each held back for a few seconds after the last
      (`now - lastThinRef > 9`). Carried into a render, a live stamp (the
      epoch, some 1.8e9 s) held every thin back for the whole film, and
      carried out of one, a film stamp (2^20 ms in, about 1049 s) is simply
      long ago; so an Evolve render's thins depended on whether the live
      show had thinned before it, and the second of two Evolve renders was
      held back by the first one's last thin.
    */
    lastThinRef.current = -1e9;
    lastFloodRef.current = -1e9;
    musicDropsRef.current.length = 0;
    musicAirRef.current.drive = 0;
    musicAirRef.current.fired = false;
    bzSeedAtRef.current = 0;
    liesSeedAtRef.current = 0;
    magnetWalkAtRef.current = 0;
    magnetHandRef.current = null;
    remoteHoldsRef.current.clear();
    handoffRef.current = null;
    handFadeRef.current = null;
    /*
      The back plate's own look (§16a), let go of. A render lays its look on
      every plate, as the look says, from its seed: a back plate on a look of
      the evening's is not something a render can reproduce, and its fade and
      handover are stamped on the live clock, which the film's clock (2^20 ms
      in) would put either all at once or twenty minutes in the future. On the
      way out the plate is the film's last frame, which is the front's look
      on both plates, so the back plate follows the front from there too.
    */
    if (backLookRef.current.active || backDyesRef.current) {
      backLookRef.current.clear();
      backDyesRef.current = null;
      backHandoffRef.current = null;
      emit({ type: 'event', at: performance.now(), event: { event: 'backLookCleared' } });
    }
    externalTiltRef.current = { x: 0, y: 0, at: -1e9 };
    levelHandTilt(handTiltRef.current);
    // An ink title, melted logo or Logo Reveal in flight belongs to the run being left:
    // neither a live show's nor an earlier render's may wash over the next film or leak back (PLAN 37x-11a).
    inkTitleRef.current = newInkTitleRun();
    journeyRef.current.lastAt = -1;
    flashRef.current.reset();
    flashGainRef.current = 1;
    for (const f of fluidsRef.current) f.forgetPress();
    /*
      The beat clock too, both ways: its onsets and its lock are stamped
      in show milliseconds, which in a render start at 2^20 and live are
      the page's age. Kept across the hand-back, a young page's live clock
      read the render's stamps as in the future and held a lock on a beat
      nobody was playing. Sound learn's pattern is stamped on the same
      clock (the beat it last decided on, the recent levels), so it forgets
      with the clock: kept, the render's first beats would sit before the
      live show's last decided one and no trigger would fire until the
      render's clock had caught up with the page's age.
    */
    beatClockRef.current = new BeatClock();
    /*
      And the kick the loop last handed it is taken as heard: the onset's
      time on the reading now is on the clock being left (song seconds out
      of a render, the page's back into the live show), so the first
      reading on the other clock always differs from it. Forgotten, that
      difference read as a kick, and the fresh clock pressed the plate
      once on the hand-back with nothing playing.
    */
    heardKicksRef.current.lastAt = beatAt(audioDataRef.current?.features);
    soundLearnRef.current.reset();
    // The song's shape is timed on the readings' clock, which a render
    // starts again at zero: its history and references belong to the song
    // before, so it starts fresh with the song it is about to hear.
    songShapeRef.current.reset();
    hitSourceRef.current.reset();
    melodyWalkRef.current.reset();
    melodyQueueRef.current.length = 0;
    // The bar too, for the same reason: its beats are on the old clock.
    barGridRef.current.reset();
    accentRef.current.reset();
    resetNoteVoices(noteVoicesRef.current);
    voiceDropsRef.current.length = 0;
    // And the events it heard go with it: they are stamped on the old clock,
    // and a poll after a render would otherwise read the film's drops as
    // the song's.
    songEventsRef.current = [];
  };
  const resetPlateClocks = () => {
    resetStamps();
    simulationTimeRef.current = 0;
    stepClockRef.current?.reset();
    wanderClockRef.current = 0;
    loudnessRef.current = 0;
    evolveLoudRef.current = 0;
    tempoMulRef.current = 1;
    kickRef.current = { kick: false, predicted: false };
    kickCountRef.current = 0;
    magnetWalkRef.current = 0;
    phrasingRef.current.reset();
    phraseRef.current = { drive: 1, gust: 0, drift: 0.5 };
    modRef.current.reset();
    beadsRef.current.clear();
    fxFrameRef.current = 0;
    dropClockRef.current = 0;
    dropLaidRef.current = freshLaid();
    beadFrameRef.current = 0;
    gestureFrameRef.current = 0;
    // The music's hands, gates and bottle walk too (AreaHands.forget says why).
    areaHandsRef.current.forget();
    /*
      The rest of what the frame integrates from one frame to the next, at
      the values they are made with. The rock is a damped spring the beat
      kicks (Plate Rock is on by default, 0.45), and its displacement
      tilts every plate and moves the lamp from the render's first step, so
      a render began mid-sway wherever the live show's last kick had left
      it; its phase decides which way the next kick throws it. The gel
      wheel and the kaleidoscope turn by accumulating, the film exposure
      and the closeup slew toward what they read, and a finger stroke
      Evolve had begun would have carried on into the film.
    */
    rockRef.current = { ...restingHand(), lastBass: 0 };
    /*
      And the cover glass the rock slides (PLAN 27a-1), which carries its
      own swing from frame to frame: left where the live show had swung it,
      the same seed rendered twice began with the glass in two places and
      drew different frames (main's deploy of 10-10, `npm run render-app`).
    */
    coverRef.current = { x: 0, y: 0, vx: 0, vy: 0 };
    lampRef.current = { x: 0.5, y: 0.5, x2: 0.5, y2: 0.5 };
    clocks.gel = clocks.moire = clocks.cut = clocks.lumia = 0;
    clocks.cutPace = -1;
    layFire(clocks.fire);
    layEdge(clocks.edge);
    setLamps(clocks.lamps, settingsRef.current);
    kaleidoPhaseRef.current = 0;
    filmLevelRef.current = 0.3;
    filmGainRef.current = 4.5;
    macroShotRef.current = { cx: 0.5, cy: 0.5, zoom: 1, whip: 0 };
    // The camera behind the shot, clock and all (see MacroCamera.forget):
    // `reset` alone keeps its clock, which the tremor and breathing are
    // drawn from.
    macroCamRef.current.forget();
    lastMacroOnRef.current = false;
    camBassRef.current = 0;
    autoStrokeRef.current = null;
    magnetLookRef.current = null;
    lastMagnetRef.current = null;
    // As if the look had just been laid with the amount it has, which it
    // is about to be: the "turned up on a bare plate" pour below reads it.
    phaseAmountRef.current = settingsRef.current.phaseAmount ?? 0;
  };

  return { resetStamps, resetPlateClocks };
}

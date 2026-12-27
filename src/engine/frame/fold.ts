/**
 * The frame's sound, the faders' ride and the patch bay's fold (PLAN 50c-7d):
 * the stage of `renderFrame` that runs before anything is stepped, moved here
 * from `components/LiquidVisualizer.tsx` as it was written.
 *
 * Three things, in the order the frame has always done them. The live show
 * asks the ear for this frame's reading (a render sets its own, frame by
 * frame, so it is left alone) and counts, for `npm run renders`, whether the
 * reading was new and taken on this very frame. Then the hands on the faders
 * are laid over what React last rendered (PLAN.md §14f), so every reader
 * below sees the ride of this frame and not of a tenth of a second ago. Then
 * the patch bay folds the room, the film, the sound, the LFOs, the hits, the
 * note voices, sound learn's mappings and the back plate's own look into one
 * settings object per plate, and the cords' masters are set again on the
 * folded settings so a cord aimed at Sound Drive or Kick Bloom reaches the
 * music's hands.
 *
 * Why this stage first. It reads no GPU state and nothing the steps leave
 * behind, only refs and the frame's `rendering`, so it moves without a getter
 * or a setter; and everything after it reads what it makes. The frame reads
 * five of its values: the reading, the patch bay, its context and clock (the
 * music's cords read those per step) and the folded settings. They come back
 * in one object made once here and refilled each frame, because a fresh
 * object a frame is garbage the loop did not make before the move (the
 * engine's "no ceremony in the frame"). The patch bay's context is one
 * object too, made once and written again each frame (PLAN 50c-7d-1).
 *
 * The lines are the frame's, two spaces to the left: they were six in under
 * `renderFrame` and are four in as this arrow's body. Nothing was renamed,
 * copied or reordered; the arrow's signature, `out` and the six lines that
 * fill and return it are the only new ones.
 */
import type { Box } from '../types';
import type { BackLook } from '../../lib/backLook';
import type { HitSource } from '../../lib/hitSource';
import type { SoundBinding } from '../../lib/midi';
import type { Modulators } from '../../lib/modulators';
import { setMasters } from '../../lib/musicCords';
import { readNoteFeature, type NoteVoices } from '../../lib/noteVoices';
import type { PatchBay, PatchContext } from '../../lib/sceneMap';
import type { SceneReading } from '../../lib/sceneSense';
import { clockIsFixed, showNow } from '../../lib/showClock';
import type { SoundLearn } from '../../lib/soundLearn';
import type { CordMaster, VisualizerSettings } from '../../types';

/**
 * The audio hook's `AudioData`, named through the patch bay's context that
 * carries it: the engine may not import from hooks/, and the fold hands the
 * reading on whole (to the context and the cords' masters), so the part-read
 * shape the steps use (`{ bass }`) would not do here.
 */
type Heard = PatchContext['sound'];

/** What the fold reads and writes of the component, each under its own name there. */
export interface FoldRefs {
  /** The room camera's and the film's readings: the component's optional props, refs the app fills. */
  sceneRef: Box<SceneReading | null> | undefined;
  filmSenseRef: Box<SceneReading | null> | undefined;
  backLookRef: Box<BackLook>;
  platesScratchRef: Box<(VisualizerSettings | null)[]>;
  modRef: Box<Modulators>;
  patchRef: Box<PatchBay | null>;
  cordMastersRef: Box<Partial<Record<CordMaster, number>>>;
  audioDataRef: Box<Heard>;
  /** The ear asked directly, else the prop (the component's `liveHeard`). */
  liveHeard: () => Heard;
  hearingRef: Box<{ frames: number; fresh: number; ownFrame: number; last: Heard }>;
  ridingRef: Box<{ frames: number; laid: number; drawn: VisualizerSettings }>;
  plateTsRef: Box<number | null>;
  settingsPropRef: Box<VisualizerSettings>;
  settingsRef: Box<VisualizerSettings>;
  rideRef: Box<((base: VisualizerSettings) => VisualizerSettings) | undefined>;
  tempoMulRef: Box<number>;
  soundLearnRef: Box<SoundLearn>;
  hitSourceRef: Box<HitSource>;
  noteVoicesRef: Box<NoteVoices>;
  soundBindingsRef: Box<readonly SoundBinding[] | undefined>;
  /** Takes up a change to the look's hand-picked parts (engine/build.ts `watch`). */
  watchBuild: () => void;
}

/** What the rest of the frame reads of the fold, under the names it had there. */
export interface Folded {
  currentAudioData: Heard;
  patch: PatchBay;
  patchCtx: PatchContext;
  patchNow: number;
  currentSettings: VisualizerSettings;
}

/**
 * The fold: made once per effect run beside the steps' `makeStep`, called
 * once a frame where the block stood. `rendering` is the render in progress
 * (`renderingRef.current`) or null on the live show; only whether there is
 * one is read here.
 */
export function makeFold(refs: FoldRefs) {
  const {
    sceneRef, filmSenseRef, backLookRef, platesScratchRef, modRef, patchRef, cordMastersRef, audioDataRef,
    liveHeard, hearingRef, ridingRef, plateTsRef, settingsPropRef, settingsRef, rideRef, tempoMulRef,
    soundLearnRef, hitSourceRef, noteVoicesRef, soundBindingsRef, watchBuild,
  } = refs;
  // Refilled every frame in the same order, so it keeps one shape after the first.
  const out = {} as Folded;
  /*
    The patch bay's context, made once with every field it will ever carry
    and written again each frame (PLAN 50c-7d-1). It was a literal in the
    frame's body, and so was its `notes`, with the arrow that reads the
    voices: three objects sixty to a hundred and twenty times a second for a
    show that runs for hours, the only garbage the fold still made of its
    own (about 400 B a frame, `npm run eargc`). Nothing keeps the context
    past its frame: the patch bay reads it inside `fold`, and the music's
    step (`stepMusic.ts`) holds it in `curPatchCtx` only for the steps of the
    frame that handed it over, then the next frame's replaces it. `notes`
    never changed between frames at all: its arrow reads the voices' ref
    when it is called, so one arrow reads this frame's voices as the fresh
    one did. Every key is present from the start, in the literal's order,
    so the object keeps the one shape V8 gave it.
  */
  const patchCtx: PatchContext = {
    room: null,
    film: null,
    sound: null,
    shape: null,
    hits: null,
    notes: { value: (f) => readNoteFeature(noteVoicesRef.current, f) },
    roomImpact: 0,
    filmImpact: 0,
    soundImpact: 1,
    shapeImpact: 1,
    masters: undefined,
    bassBoost: undefined,
  };
  return (rendering: object | null): Folded => {
    // A render sets the frame's reading itself (`step`); the live show asks.
    if (!rendering) {
      audioDataRef.current = liveHeard();
      const h = hearingRef.current;
      h.frames++;
      if (audioDataRef.current !== h.last) { h.fresh++; h.last = audioDataRef.current; }
      // Taken on this very frame, not the one before (the order of two loops).
      if (plateTsRef.current !== null && audioDataRef.current?.frameTs === plateTsRef.current) h.ownFrame++;
    }
    const currentAudioData = audioDataRef.current;
    /*
      And the hands on the faders, this frame (PLAN.md §14f): React hears
      about a ride ten times a second, the plate on every frame. Put where
      every reader in the loop reads, so none of them is a tenth of a second
      behind the rest (the fold below reads the Impacts from it, the magnet
      its size, the ferrofluid its amount). A render's settings are its own:
      it steps on the fixed clock, and a live fader is not part of the film.
    */
    if (!rendering) {
      const lay = rideRef.current;
      settingsRef.current = lay ? lay(settingsPropRef.current) : settingsPropRef.current;
      ridingRef.current.frames++;
      ridingRef.current.drawn = settingsRef.current;
      if (settingsRef.current !== settingsPropRef.current) ridingRef.current.laid++;
      // A look's dyes, pours, liquids, areas or opening picture turned by hand (engine/build.ts).
      watchBuild();
    }
    // ── The room, on the settings ─────────────────────────────
    // A scene mapping is a feature, a setting and a depth, the same shape
    // the music has used all along. Applied here, once, so everything
    // downstream reads a settings object that already has the room in it and
    // nothing has to learn about the camera.
    //
    // One object, reused: a copy per frame of a hundred-key settings object
    // is sixty allocations a second for a show that runs for hours.
    const patch = patchRef.current!;
    // Kept for the area cords (lib/areaCords.ts), which read the same sources the same way below.
    const cordGains = setMasters(cordMastersRef.current, settingsRef.current, currentAudioData, hitSourceRef.current);
    if (currentAudioData) cordGains.audioImpact = (cordGains.audioImpact ?? 0) * tempoMulRef.current;
    // The same context every frame, its fields written again in the order it was made in (50c-7d-1).
    patchCtx.room = clockIsFixed() ? null : sceneRef?.current ?? null;
    patchCtx.film = clockIsFixed() ? null : filmSenseRef?.current ?? null;
    patchCtx.sound = currentAudioData;
    patchCtx.shape = modRef.current;
    patchCtx.hits = hitSourceRef.current;
    patchCtx.roomImpact = settingsRef.current.sceneImpact ?? 0;
    patchCtx.filmImpact = settingsRef.current.filmImpact ?? 0;
    patchCtx.soundImpact = settingsRef.current.soundImpact ?? 1;
    patchCtx.shapeImpact = settingsRef.current.shapeImpact ?? 1;
    // One object, reused (CORD_MASTERS in lib/areaCords.ts).
    patchCtx.masters = cordGains;
    patchCtx.bassBoost = settingsRef.current.bassBoost;
    const patchNow = showNow();
    patch.fold(settingsRef.current, patchCtx, settingsRef.current.layerCount ?? 1, patchNow,
    // Sound learn's mappings: the rig's, not the look's, folded the same way.
    soundLearnRef.current.patchesOf(soundBindingsRef.current),
    // The back plate's own look, when it has one (§16a): its base, which
    // the patches then ride. Null, which is every show that never sends it
    // one, leaves the fold exactly as it was.
    (platesScratchRef.current[1] = backLookRef.current.base(settingsRef.current, showNow()), platesScratchRef.current));
    // The picture. Everything aimed at one plate reaches it through
    // `patch.layer(i)` where the solver is stepped, and nowhere else: a
    // setting the render pass reads is global whatever it was aimed at,
    // which is why the panel will not let you aim one at a layer.
    const currentSettings = patch.global;
    // Again on the folded settings: an LFO or a sound cord on Sound Drive or
    // Kick Bloom reaches the music's hands, and Tempo Sync paces those cords (38u-6).
    {
      const g = setMasters(cordMastersRef.current, currentSettings, currentAudioData, hitSourceRef.current);
      if (currentAudioData) g.audioImpact = (g.audioImpact ?? 0) * tempoMulRef.current;
    }
    out.currentAudioData = currentAudioData;
    out.patch = patch;
    out.patchCtx = patchCtx;
    out.patchNow = patchNow;
    out.currentSettings = currentSettings;
    return out;
  };
}

import React, { useRef, useEffect, useLayoutEffect, useState, forwardRef, useImperativeHandle } from 'react';
import { makeEngineState } from '../engine/state';
import { usePlateInbox } from './plateInbox';
import { hearDevice, pageHost } from './plateHost';
import { mountEngine } from '../engine/mount';
import { makePlate } from '../engine/plate';
import { makeActs } from '../engine/acts';
import { keptFilm, pageFilm, type FilmKeep } from './plateFilm';
import { engineInWorker, makeWorkerPlate } from './plateWorker';
import { onPlateTakenBack } from './plateMac';
import { fitLayers } from '../engine/layers';
import type { Emit } from '../engine/inbox';
import { AudioData } from '../hooks/useAudioAnalyzer';
import type { EarPortMaker } from '../lib/tapClock';
import { VisualizerSettings, LiquidType } from '../types';
import { PRESET_CONTRACTS, LAYS_BACK } from '../presetPlate';
import { type GpuFailure } from '../gpu/device';
import type { TempoSource } from '../lib/tempo';
import { DEFAULT_OUTPUT, type OutputConfig } from '../lib/outputConfig';
import { type EngineStatus } from '../lib/platform';
import { type SceneReading } from '../lib/sceneSense';
import { PatchBay } from '../lib/sceneMap';
import { type SoundBinding } from '../lib/midi';
import { adoptIntro, introOut } from '../lib/intro';
import { FluidSimulation } from '../sim/fluidSimulation';
import { GRID_SIZE } from '../sim/constants';
import { RECOVERY_TRIES } from '../sim/stepping';
import { doseLiquid, type HandTool } from '../sim/tools';
import { DICE } from '../sim/dice';

interface LiquidVisualizerProps {
  /** The sound as a prop; the app's own plates are handed null (46f). */
  audioData: AudioData | null;
  /**
   * The sound now, asked for at the top of each frame (PLAN.md §14f): the
   * room's ear makes a reading every frame and renders nothing for it. A
   * plate without one (the cast receiver, whose sound arrives as messages)
   * reads `audioData`.
   */
  hear?: () => AudioData | null;
  /** The ear's `news`: a call when there is a new reading to `hear`, ten a second, or at every reading for a worker's plate, which cannot ask (PLAN.md 46f, 50d-5e-6b). */
  heardNews?: (fn: () => void, every?: boolean) => () => void;
  /** The ear on the audio clock's port lending (`useAudioAnalyzer`'s `earPorts`): a worker's plate hears the hits on a port of its own (PLAN 50d-5e-6). */
  earPorts?: (make: EarPortMaker) => () => void;
  settings: VisualizerSettings;
  /**
   * The settings now, with a MIDI fader's moves that React has not rendered
   * yet laid over them, asked for at the top of each frame (PLAN.md §14f).
   * React is told about a ride ten times a second, for the desk's number, so a
   * plate that drew only `settings` would step under a fader. Returns what it
   * is given whenever nothing is riding, which is almost every frame. A plate
   * without one (the cast receiver, whose settings arrive as messages) draws
   * `settings`.
   */
  ride?: (base: VisualizerSettings) => VisualizerSettings;
  seedCount?: number;
  /**
   * A flick of one plate: spin it up and let it coast down.
   *
   * A counter and a layer rather than a speed, the way `seedCount` is a
   * counter: it is a momentary thing, and two flicks in a row have to both
   * land. The strength is `spinImpulse`, so a pad and the screen button hit
   * exactly as hard as each other.
   */
  spinFlick?: { seq: number; layer: number };
  selectedLiquid?: LiquidType;
  /**
   * Where the plate is drawn on this screen, in CSS pixels.
   *
   * The desk needs the plate to be a preview in the corner of a control
   * surface rather than the whole window, and the canvas cannot simply be
   * moved to a different place in the tree to achieve that — a remount takes
   * the GPU context with it and the show restarts. So the canvas stays
   * exactly where it is and this moves the box it is painted in.
   *
   * It does not change what is rendered. With a projector attached the render
   * size comes from the projector (see `resize`), and with none it comes from
   * the window — neither is this box. Shrinking the preview costs the audience
   * nothing, which is the whole reason the desk is affordable.
   */
  frame?: { top: number; left: number; width: number; height: number } | null;
  /**
   * The desk's own copy of the plate, for Preview (PLAN.md 8b).
   *
   * Preview used to be a label: the plate being built was the plate on the
   * wall, so every slider tried while choosing the next song's look was on
   * the wall as it was tried. With a wall up, Preview now mounts a second
   * visualizer, this one, for the desk to build on, and the first carries on
   * drawing the wall with the look it had. It is a whole engine (its own
   * device, solvers and passes) rather than a third plate inside the first,
   * because everything in the frame loop walks every plate it holds: a draft
   * plate there would be tilted, stirred, poured on and drawn into the wall
   * with the live ones.
   *
   * What a draft leaves alone is what belongs to the one show in the window:
   * it never paints the projector window (`__chromaglassMirror`), never
   * answers the projector's frame asks (`__chromaglassFrame`), keeps out of
   * the debug hooks and the crash log's providers and heartbeat, and its
   * canvas is not `#liquid-canvas`, which the recorder records.
   */
  draft?: boolean;
  /**
   * Drawn but not shown: the wall's engine while a draft has the desk's
   * preview. It keeps rendering (the projector window is painted from its
   * frames), but takes no space, no pointer and no eye.
   */
  hidden?: boolean;
  activeLayer?: number;
  clearTrigger?: number;
  drainTrigger?: number;
  /*
    The tools a hand can hold, one list (HandTool, sim/tools.ts) for the
    desk, the phone and this: a copy here once lacked `press`, and every
    `tool === 'press'` below compared two things this type said could
    never be equal, unseen because the prop arrived through JSX as `any`.
  */
  activeTool?: HandTool;
  isAutomated?: boolean;
  isActive?: boolean;
  /**
   * What the room camera is seeing, or null when nothing is watching. A ref
   * rather than a prop value: the reading changes twenty times a second and
   * only the render loop reads it, so putting it in state would re-render the
   * app around it for nothing.
   */
  sceneRef?: React.MutableRefObject<SceneReading | null>;
  /**
   * What the film projector's own picture is doing, when anything is reading
   * it. The same shape as the room's reading, because it is the same analysis
   * over a different video — see `useFilmSense`.
   */
  filmSenseRef?: React.MutableRefObject<SceneReading | null>;
  /** Called (throttled) while the user paints — feeds performance recording. */
  onManualGesture?: (g: { tool: string; x: number; y: number; dx?: number; dy?: number; color?: string; clear?: boolean }) => void;
  /**
   * A hand on the closeup camera: Alt-drag on the plate pans it, Alt-click
   * fixes it on the spot under the pointer. Plate uv (0-1), where the camera
   * should now be aimed.
   */
  onAim?: (x: number, y: number) => void;
  /**
   * Two fingers on the closeup move the camera rather than paint (the phone).
   *
   * Given, and only while the closeup is in: a pinch sets the magnification
   * through this, and the two fingers moving together pan the aim through
   * `onAim`. Left out, every finger is a hand on the plate, as it is with the
   * closeup out: two fingers lay two drops.
   */
  onPinchZoom?: (zoom: number) => void;
  /**
   * How much the tool in hand does, 1 being what it always did: the dye it
   * lays, the pressure of a press, the wind of a blow, the drag of a finger,
   * the pull of the magnet (lib/toolAmount.ts). Kept per tool by the app.
   */
  toolAmount?: number;
  /** Reports which solver is running, at what resolution, and how the governor is doing. */
  onEngineStatus?: (status: EngineStatus) => void;
  /**
   * The back plate's own look was let go of without anyone pressing Follow
   * the front: a render began or ended (see `resetStamps`). So the desk, the
   * phone and the Mixer stop saying the back plate is on a look it is not on.
   */
  onBackLookCleared?: () => void;
  /**
   * Where the tempo comes from when it is not the microphone: a MIDI clock,
   * a tapped tempo, a typed one. A ref for the same reason the room's reading
   * is one — it is read once a frame by the render loop and by nothing else,
   * so putting it in state would re-render the app around it for nothing.
   */
  tempoRef?: React.MutableRefObject<TempoSource | null>;
  /**
   * What the music is bound to (sound learn, PLAN §5; the MIDI map's
   * `sound`). Mappings are folded with the look's own patches, triggers are
   * stepped against the beat clock here, where the clock is, and handed back
   * through `onSoundTrigger` to run as the action, preset or dye they name.
   */
  soundBindings?: readonly SoundBinding[];
  onSoundTrigger?: (binding: SoundBinding) => void;
  /**
   * A hand is holding a magnet under a look that has none of its own
   * (magnetStrength 0), or no ferrofluid drawn (phaseAmount 0): the app gives
   * the look the magnet's strength, so that once let go it stays under the
   * glass where the hand set it down, and, when there is ferrofluid in the
   * solver (`ferrofluid`), turns Ferrofluid up so what is there is drawn
   * (magnetFor). Never ferrofluid of its own: a magnet brings none. Asked a
   * few times a second while held, until the settings say both.
   */
  onMagnetInHand?: (ferrofluid: boolean) => void;
  /**
   * The hand has poured ferrofluid from the bottle and it is in the solver,
   * but the look draws none (phaseAmount 0): the app turns Ferrofluid up so
   * the pour shows. Picking the bottle no longer does (App's
   * ferrofluidPoured says why): only ferrofluid that is there turns it up.
   * Asked a few times a second while the hand pours, until the settings say so.
   */
  onFerrofluidPoured?: () => void;
  /**
   * The projector's geometry and grade: flip, corner pin, edge blanking and
   * output grade. A property of the room rather than of the look, so it
   * arrives as its own prop instead of riding in `settings` where a preset
   * file would pick it up and carry someone else's keystone across the
   * country. Omitted, or identity, and the pass is never built.
   */
  output?: OutputConfig;
}

import type { LiquidVisualizerHandle, PlateSnapshot } from '../engine/handle';
import { NeedsWebGpu } from './NeedsWebGpu';

export type { LiquidVisualizerHandle, PlateSnapshot };

function formatRecoveryLeft(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  return s >= 60 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : `${s} s`;
}


// ─── React Component ────────────────────────────────────────


/*
  The plate, wrapped so that its engine can change under a page that stays
  (PLAN 13-native-6b-14i). Which engine a plate plays on is decided once, at
  its first render (`engineInWorker`, then `makeWorkerPlate` or `mountEngine`
  in the one long effect), and every ref, worker and frame loop below is
  built for that one engine. When the Mac app takes the plate back from its
  Dawn helper (a helper that ended or froze, 13-native-6b-14e), the page has
  to draw its own plate again. It used to be reloaded for that, which lost
  the set's place and an open desk; now the app tells the page
  (`onPlateTakenBack`, `plateMac.ts`), the door reads as shut from then on,
  and this wrapper gives the plate a new key. React unmounts the old plate
  (its close goes through the door, to an app that no longer listens) and
  mounts a fresh one with a fresh canvas, whose first render finds no door
  and mounts the page's own engine with the props of the moment. Everything
  the set's place and the desks are made of lives in App() and its hooks,
  above this, and is not touched.

  Why a remount and not a swap inside the plate: the plate's engine state is
  made by its first render and its canvas may have been handed away
  (`transferControlToOffscreen` on the worker's path), and a canvas cannot
  be taken back once handed; a fresh element is the only canvas the page
  can draw on again. The new key costs what a GPU loss's rebuild costs.
*/
export const LiquidVisualizer = forwardRef<LiquidVisualizerHandle, LiquidVisualizerProps>((props, ref) => {
  const [engine, setEngine] = useState(0);
  const draft = !!props.draft;
  useEffect(() => onPlateTakenBack(draft, () => setEngine((n) => n + 1)), [draft]);
  /*
    The film is this wrapper's, not one plate's (13-native-6b-14i-2, the
    long reason is at `keptFilm` in plateFilm.ts): each plate's state
    carries the boxes kept here, so a film playing at the take-back
    plays on in the plate mounted in its place, and it is stopped here, when
    the visualizer itself goes away (a Preview closed, the page torn down),
    which is when the plate's own unmount used to stop it.
  */
  const filmKeep = useState<FilmKeep>(() => ({ boxes: null }))[0];
  useEffect(() => () => { if (filmKeep.boxes) pageFilm(filmKeep.boxes).stop(); }, [filmKeep]);
  return <LiquidPlate key={engine} ref={ref} {...props} filmKeep={filmKeep} />;
});

// Exported for `npm run enginestate`, which measures what one re-render of
// the plate itself makes: the wrapper above holds one number and makes almost
// nothing, so a check that rendered it would read a floor and pass on any plate.
export const LiquidPlate = forwardRef<LiquidVisualizerHandle, LiquidVisualizerProps & { /** The wrapper's film, kept across a remount (13-native-6b-14i-2); a plate rendered alone has none and owns its film. */ filmKeep?: FilmKeep }>(({
  audioData, hear, heardNews, earPorts, settings, ride, seedCount = 0, spinFlick, selectedLiquid, frame = null, draft = false, hidden = false, onAim, onPinchZoom, toolAmount = 1,
  activeLayer = 0, clearTrigger = 0, drainTrigger = 0, activeTool = 'dropper',
  isAutomated = false, isActive = true, sceneRef, filmSenseRef, onManualGesture, onEngineStatus, onBackLookCleared,
  output = DEFAULT_OUTPUT, tempoRef, soundBindings, onSoundTrigger, onMagnetInHand, onFerrofluidPoured, filmKeep,
}, ref) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  /** Raised to put a new canvas element on the page, for a worker whose own the browser stopped with the GPU (PLAN 54r-4g). */
  const [canvasKey, setCanvasKey] = useState(0);
  /** Fixed for the engine's life (App keys the draft), read by the frame loop's one long effect. */
  const isDraftRef = useRef(draft);
  /** Where the intro goes once the plate is on the page: just above the canvas, under everything else in the frame. */
  const introSlotRef = useRef<HTMLDivElement>(null);
  /*
    The plate's own state: the boxes the frame loop reads and writes that no
    prop fills, made once by `makeEngineState` (src/engine/state.ts, where
    each one's comment now lives) on the first render. They were `useRef`s
    here, whose arguments React evaluated on every render and dropped, about
    0.8 MB a render (50d-5a); a host without React (the worker, the Mac
    helper) makes the same state with the same call.
  */
  const state = useState(makeEngineState)[0];
  const {
    fluidsRef, handedRef, drainFrameRef, kaleidoPhaseRef, harmonyRef, turingClockRef,
    turingDriftRef, harmonyLockRef, presetContractRef, paletteWindowRef, journeyRef, backLookRef,
    backDyesRef, backHandoffRef, platesScratchRef, bubblesRef, bubbleDebugRef, beadsRef, rockRef,
    coverRef, lampRef, postForceRef, postTestRef, fxFrameRef, fxSeedRef, fxHoldRef, flashRef,
    flashGainRef, layer1ViewRef, externalTiltRef, handTiltRef, chemRef, roomStirRef, filmStirRef,
    lastHandsAtRef, modRef, patchRef, areaHandsRef, areaSinksRef, platesAreaRef, cordMastersRef,
    markRef, videoPourRef, inkTitleRef, videoFlowCtxRef, videoFlowRef,
    videoPourReadsRef, injectStyleRef, plateLiquidsRef, areasRef, areaBottlesRef, areaKicksRef,
    wanderClockRef, rotationAnglesRef, spinVelRef, lastFlickRef, dishSpinRef, liquidSpinRef,
    dishAngleRef, autoSpinRef, spinHandsRef, glLostRef, livePresetRef, recoveryTriesRef,
    selfHealsRef, plateKeptRef, gridCapRef, plateTsRef, aimDragRef, aimProbeRef, isMouseDownRef,
    mousePosRef, lastMousePosRef, strokeLastRef, blowDirRef, blowStepsRef, remoteHandsRef,
    extraHandsRef, primaryTouchRef, pinchRef, simulationTimeRef, lastTimeRef, beatClockRef,
    tempoMulRef, bzSeedAtRef, musicDropsRef, liesSeedAtRef, loudnessRef, evolveLoudRef, kickRef,
    kickCountRef, heardKicksRef, musicBubblesRef, soundLearnRef, songShapeRef, hitSourceRef,
    melodyWalkRef, melodyQueueRef, melodyLineRef, noteVoicesRef, voiceDropsRef, songEventsRef,
    songSeqRef, songClockRef, barGridRef, accentRef, phrasingRef, phraseRef, lastFloodRef,
    frameBubblesRef, paceTargetRef, paceNowRef, lastThinRef, autoEventsRef, autoStrokeRef,
    camBassRef, gestureFrameRef, beadFrameRef, dropClockRef, dropLaidRef, macroCamRef,
    macroShotRef, filmHistRef, stepClockRef, lastStampRef, simMsRef, stepsPerSecRef,
    framesDrawnRef, catchUpRef, stepFramesRef, lateStepFramesRef, gpuSupportedRef, engineStatusRef,
    engineStatusAtRef, governorRef, dprRef, stageRef, resizeRef, reladderRef, renderingRef,
    renderApiRef, lastMacroOnRef, filmLevelRef, filmGainRef, drawnRectRef, plateAtRef,
    wallPointRef, phasePendingRef, magnetHandRef, remoteHoldsRef, magnetLookRef, magnetWalkRef,
    magnetWalkAtRef, magnetStepRef, lastMagnetRef, phaseSolverRef, phaseAmountRef, laidPresetRef,
    phaseByHandRef, phaseLaysRef, magnetToldRef, ferroPouredAtRef, ferroToldRef, handoffRef, hearingRef,
  } = state;
  /*
    The engine's inputs that were props (PLAN 50d-5b): made by the engine from
    what it opens with and written only by `inbox.take` (`engine/inbox.ts`);
    `usePlateInbox` posts each prop that changes as the message a worker will
    be sent, and turns the engine's status and events back into the callbacks.
  */
  /*
    The engine in a web worker (PLAN 50d-5e), behind `?engine=worker`: the
    same messages go to the worker's port instead of this page's inbox, the
    canvas is handed over at mount, and the handle is the worker's
    (`plateWorker.ts`). Decided once, at the first render: a canvas handed
    to a worker cannot be taken back.
  */
  const inWorker = useState(() => engineInWorker(draft))[0];
  const emitBox = useRef<Emit | null>(null);
  // The props the worker's page side reads when it needs them (kept only with a worker: a render on the page makes nothing more).
  const propsRef = useRef<Pick<LiquidVisualizerProps, 'settings' | 'ride' | 'sceneRef' | 'filmSenseRef' | 'tempoRef' | 'onAim' | 'onPinchZoom' | 'earPorts'> | null>(null);
  if (inWorker) propsRef.current = { settings, ride, sceneRef, filmSenseRef, tempoRef, onAim, onPinchZoom, earPorts };
  // The film's page parts: its `<video>`, the captures and the stop (components/plateFilm.ts, PLAN 50d-5d-1); a worker's plate is sent its frames (50d-5e-2).
  const film = useState(() => pageFilm(keptFilm(state, filmKeep)))[0];
  const stopFilm = film.stop;
  const workerPlate = useState(() => inWorker ? makeWorkerPlate({
    settings: () => propsRef.current!.settings,
    ride: () => propsRef.current!.ride,
    scene: () => propsRef.current!.sceneRef?.current,
    film: () => propsRef.current!.filmSenseRef?.current,
    tempo: () => propsRef.current!.tempoRef?.current,
    earPorts: () => propsRef.current!.earPorts,
  }, {
    emit: (m) => emitBox.current?.(m),
    device: (word) => onDevice(word),
    aim: () => propsRef.current!.onAim,
    pinch: () => propsRef.current!.onPinchZoom,
    canvas: () => setCanvasKey((k) => k + 1),
  }, { acts: film.acts, boxes: state }, draft) : null)[0];
  const { inbox, emit, liveHeard, staged } = usePlateInbox({ spinVelRef, renderingRef, handedRef, lastFlickRef }, {
    audioData, hear, heardNews, settings, seedCount, clearTrigger, drainTrigger, spinFlick, activeLayer, selectedLiquid, activeTool, toolAmount,
    isActive, isAutomated, output, soundBindings, onEngineStatus, onBackLookCleared, onMagnetInHand, onFerrofluidPoured,
    onManualGesture, onSoundTrigger, everyReading: inWorker,
  }, workerPlate?.send);
  emitBox.current = emit;
  const {
    settingsPropRef, settingsRef, rideRef, selectedLiquidRef, activeLayerRef, activeToolRef, toolAmountRef,
    isAutomatedRef, isActiveRef, outputCfgRef, soundBindingsRef, seedCountRef, clearTriggerRef, drainTriggerRef,
    lastSeedCount, lastClearTrigger, lastDrainTrigger, flickSpin,
  } = inbox;
  /*
    The plate's own helpers (PLAN 50d-5d): the palette walk, the gestures, the
    lays and the film's read-back, made once beside the stages that call them
    (`engine/palette.ts`, `engine/gesture.ts`, `engine/lay.ts`, `engine/plate.ts`)
    from the state and the inbox, as a worker or the Mac helper will make them.
    They were closures this component made again on every render; what is
    named here is what its effects still call (its handle's acts take the
    whole plate, `engine/acts.ts`).
  */
  const plate = useState(() => makePlate(state, inbox))[0];
  const { noise2D } = plate;
  if (!patchRef.current) patchRef.current = new PatchBay(settings);

  /*
    What the plate holds as its pour and its film, under `?debug`, so
    `npm run myvideo` can ask whether the video it watched play is the one the
    plate reads, not only that some video played. Set apart from
    `chromaglassDebug` (which waits for the GPU) because the hand-over is the
    same with or without one.
  */
  /*
    The film stops when the plate goes away, not when it is rebuilt. It was
    stopped in the GL effect's cleanup, which also runs on a rebuild (a lost
    device, a resolution change: `glEpoch`), so a loop, the camera or a
    window went dark on the projector while the panel still said it was
    playing. Found by the cartoons check on software WebGPU (PW_WEBGPU=1):
    a second and a half after Film the projector held no film and the video
    had been reset; with the stop moved here, it plays on (16/16).

    A plate under the visualizer's wrapper leaves the stop to the wrapper
    (`filmKeep`, 13-native-6b-14i-2): at a take-back this plate goes and
    another is mounted in its place around the same film, which must play
    on. Only a plate rendered alone still stops its own.
  */
  useEffect(() => () => { if (!filmKeep) stopFilm(); }, []);
  useEffect(() => {
    if (isDraftRef.current || !new URLSearchParams(window.location.search).has('debug')) return;
    (window as unknown as { __cgVideo?: unknown }).__cgVideo = () => ({
      pour: videoPourRef.current, film: state.filmRef.current.video, filmKind: state.filmRef.current.kind, pourReads: videoPourReadsRef.current,
    });
  }, []);

  /** Why there is no GPU to draw with, for the "needs WebGPU" screen. */
  const [gpuFailure, setGpuFailure] = useState<GpuFailure | null>(null);
  // The intro over the plate (lib/intro.ts): taken into the plate's frame as
  // soon as there is one, and gone the moment there is a reason to say why
  // there will be no plate, which it would otherwise cover.
  useLayoutEffect(() => { adoptIntro(introSlotRef.current); }, []);
  const [lostState, setLostState] = useState<{ lost: boolean; until: number | null }>({ lost: false, until: null });
  const glLost = lostState.lost;
  const setGlLost = useState(() => (lost: boolean, leftMs?: number) => {
    setLostState(lost ? { lost: true, until: leftMs !== undefined ? Date.now() + leftMs : null } : { lost: false, until: null });
  })[0];
  const [lostLeftS, setLostLeftS] = useState<number | null>(null);
  useEffect(() => { if (gpuFailure || glLost) introOut('failure'); }, [gpuFailure, glLost]);
  useEffect(() => {
    if (!glLost || lostState.until === null) { setLostLeftS(null); return; }
    const until = lostState.until;
    const tick = () => {
      const s = Math.max(0, Math.ceil((until - Date.now()) / 1000));
      setLostLeftS((prev) => (prev === s ? prev : s));
    };
    tick();
    const id = setInterval(tick, 500);
    return () => clearInterval(id);
  }, [glLost, lostState.until]);
  const shownLeftS = lostLeftS ?? (lostState.until !== null ? Math.max(0, Math.ceil((lostState.until - Date.now()) / 1000)) : null);
  const [glEpoch, setGlEpoch] = useState(0);
  /** What the engine says of its device, the page's or the worker's, back into the three above (PLAN 50d-5c-1). */
  const onDevice = useState(() => hearDevice({ setFailure: setGpuFailure, setLost: setGlLost, setEpoch: setGlEpoch }))[0];

  // Refs for reactive data (avoids useEffect thrashing). The sound is the page inbox's (`plateInbox.ts`, PLAN 50d-5d-2).
  /**
   * For `npm run renders`: live frames, how many drew a fader's move React had
   * not rendered yet, and what the last one drew (PLAN.md §14f). `drawn` is
   * the object itself, not a copy, so keeping it costs nothing: the check
   * reads a value out of it on every frame, so it can tell a plate that
   * really moved with the fader from one handed a copy that never changed.
   */
  const ridingRef = useRef({ frames: 0, laid: 0, drawn: settings as VisualizerSettings });
  // The fader's ride stays a function the frame calls (engine/inbox.ts says why, until 50d-5e).
  rideRef.current = ride;
  const onAimRef = useRef(onAim);
  onAimRef.current = onAim;
  const onPinchZoomRef = useRef(onPinchZoom);
  onPinchZoomRef.current = onPinchZoom;
  /** The desk's preview hole, for the handlers that run outside the render. */
  const frameRef = useRef(frame);
  frameRef.current = frame;


  /*
    The handle's acts (PLAN 50d-5d-1): made once beside the stages
    (`engine/acts.ts`) from the state, the inbox and the plate's helpers, with
    the page's two parts (the engine's voice, the film). They were this
    handle's own closures, made again on every render.
  */
  const acts = useState(() => makeActs(state, inbox, plate, { emit, film: film.acts }))[0];
  useImperativeHandle(ref, () => workerPlate?.handle ?? acts, [acts]);


  useEffect(() => {
    const onLicenseChanged = () => {
      reladderRef.current();
      resizeRef.current();
    };
    window.addEventListener('chromaglass:license-changed', onLicenseChanged);
    window.addEventListener('cg-license-changed', onLicenseChanged);
    return () => {
      window.removeEventListener('chromaglass:license-changed', onLicenseChanged);
      window.removeEventListener('cg-license-changed', onLicenseChanged);
    };
  }, []);

  // The plate's layers fitted to the look's count (engine/layers.ts, PLAN 50d-5e): a worker fits its own.
  useEffect(() => { if (!inWorker) fitLayers(state, noise2D, settings); }, [settings.layerCount]);

  /*
    A device, lost and given back.

    WebGL had an event for both halves, and this effect owned the listeners so
    it outlived the rebuild it triggered. WebGPU has neither: a lost device is
    a promise that settles, and there is no restore — the stage asks for a new
    device instead, which it does in the setup effect where the old one lived
    (see `s.lost.then` there). What is left of this is the two refs that tell
    the rest of the app the plate is being rebuilt, which the loss handler
    sets and the new stage clears.
  */

  // The worker's own copies of the desk's preview hole and of which closeup callbacks the page takes.
  useEffect(() => { workerPlate?.frame(frame); }, [frame?.top, frame?.left, frame?.width, frame?.height]);
  useEffect(() => { workerPlate?.calls(!!onAim, !!onPinchZoom); }, [!!onAim, !!onPinchZoom]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (workerPlate) {
      // The props as the page's inbox opened with them; what changed since is in the messages held for the worker.
      return workerPlate.open(canvas, {
        settings: inbox.settingsPropRef.current,
        desk: {
          activeLayer: inbox.activeLayerRef.current, selectedLiquid: inbox.selectedLiquidRef.current as LiquidType,
          activeTool: inbox.activeToolRef.current, toolAmount: inbox.toolAmountRef.current, isActive: inbox.isActiveRef.current,
          isAutomated: inbox.isAutomatedRef.current, output: inbox.outputCfgRef.current, soundBindings: inbox.soundBindingsRef.current as SoundBinding[],
        },
        counts: { seeds: inbox.seedCountRef.current, clears: inbox.clearTriggerRef.current, drains: inbox.drainTriggerRef.current },
        frame, aim: !!onAim, pinch: !!onPinchZoom,
      });
    }
    // The engine on this canvas, mounted as the effect's body was (src/engine/mount.ts, PLAN 50d-5c): the GPU
    // state, every stage's make, the device's start and the run, with the page's own parts (the window's resize,
    // the frame ask, the pointer, the debug report) behind the page's host. Its unmount is this effect's cleanup.
    return mountEngine(canvas, state, inbox, plate, {
      sceneRef, filmSenseRef, tempoRef, isDraftRef,
      ridingRef, onAimRef, onPinchZoomRef, frameRef,
    }, pageHost(emit, liveHeard, onDevice));
    /*
      What legitimately rebuilds the GL context, and nothing else.

      `noise2D` never changes, and `glEpoch` is a context loss or a resolution
      change — both of which really do mean building everything again. A
      control that merely tells the loop something belongs in a ref, and every
      one of them now is.
    */
  }, [noise2D, glEpoch]);

  const plateFrameRef = useRef<HTMLDivElement>(null);
  const [inFullscreen, setInFullscreen] = useState(false);
  useEffect(() => {
    const syncFs = () => setInFullscreen(document.fullscreenElement === plateFrameRef.current && plateFrameRef.current !== null);
    document.addEventListener('fullscreenchange', syncFs);
    return () => document.removeEventListener('fullscreenchange', syncFs);
  }, []);

  // The new element goes to the same worker (PLAN 54r-4g): not through the mount above, which would close it, and its
  // liquid with it, to open another.
  useLayoutEffect(() => { if (canvasKey) workerPlate?.renew(canvasRef.current); }, [canvasKey, workerPlate]);

  const framed = !!frame && !inFullscreen;

  return (
    <div
      ref={plateFrameRef}
      // No transition on the box.
      //
      // It used to glide over 300ms when the plate became a preview, and the
      // glide does not always run: measured headless, the plate sat at
      // 0,0,1440,900 — the whole window, over the desk — while its own inline
      // style already said 288,104,824,708, and turning the transition off
      // snapped it to the right place instantly. Whatever stalls it, the
      // failure mode is the entire control surface covered by the plate, and
      // that is a bad trade for a third of a second of decoration.
      //
      // z-20 while framed, because the desk is `fixed z-10` and the preview is
      // a transparent hole in it: without this the plate shows through but the
      // desk is still the topmost element there, so every mousedown lands on
      // the hole and the canvas's own listeners never fire. The plate looked
      // painted on and was not — the bottles, the dyes and all seven tools did
      // nothing on either desk, and what the eye read as "my red came out
      // blue" was the preset's own automation carrying on untouched.
      //
      // Raising it is safe precisely because a framed plate is clipped to the
      // hole it was measured into: it covers the preview and nothing else, and
      // stays under the sheets (z-50) and the palette (z-80). Unframed it is
      // the whole window with no desk above it, so it stays where it was.
      className={`fixed bg-black overflow-hidden ${framed ? 'z-20 rounded-xl border border-white/10' : 'inset-0 w-full h-full'}`}
      // Hidden, the wall's engine still draws at its own size: `visibility`
      // rather than `display: none`, which would measure the box as nothing
      // and resize the canvas to it (PLAN.md 8b).
      style={{ ...(framed && frame ? { top: frame.top, left: frame.left, width: frame.width, height: frame.height } : {}), ...(hidden ? { visibility: 'hidden', pointerEvents: 'none' } : {}) }}
      data-testid={draft ? 'plate-frame-draft' : 'plate-frame'}
      data-hidden={hidden ? 'true' : undefined}
    >
      <canvas
        key={canvasKey}
        ref={canvasRef}
        // No browser gestures on the glass. A finger on the plate is a hand
        // in the liquid; left to the browser, two of them zoomed the page, a
        // drag down pulled the phone's refresh, and a still finger raised the
        // copy-image callout over the show.
        className="w-full h-full cursor-crosshair touch-none select-none [-webkit-touch-callout:none]"
        // Letterboxed whenever the box it is shown in is not the shape it was
        // rendered at — with a projector attached, and in the desk's preview.
        style={staged || frame ? { objectFit: 'contain', objectPosition: 'center' } : undefined}
        id={draft ? 'liquid-canvas-draft' : 'liquid-canvas'}
      />
      {/* The intro's place (lib/intro.ts); empty, and so not there at all, once it has gone. */}
      <div ref={introSlotRef} className="absolute inset-0 pointer-events-none empty:hidden" data-testid="intro-slot" />
      {/*
        A caption rather than a black rectangle. The recovery is automatic and
        usually takes well under a second, but a projector that goes dark with
        no explanation is the worst thing that can happen to an operator in
        front of a room: this says the machine knows, and is coming back.
      */}
      {/* What is missing and where it works, or on Android, Chrome or the remote (NeedsWebGpu.tsx). */}
      {gpuFailure && (
        <NeedsWebGpu
          failure={gpuFailure.failure}
          onRetry={() => {
            // A worker's plate is built again in the worker, which asks for a new canvas to build it on (PLAN 50d-5e, 54r-4g).
            if (workerPlate) { setGlLost(true); setGpuFailure(null); workerPlate.retry(); return; }
            // One direct try: the performer already waited out the ladder to reach
            // "The GPU stopped", so a dead GPU brings the page straight back instead
            // of hiding it behind another two minutes (PLAN 55-20a).
            recoveryTriesRef.current = RECOVERY_TRIES;
            gpuSupportedRef.current = null;
            glLostRef.current = true;
            setGlLost(true);
            setGpuFailure(null);
            setGlEpoch((n) => n + 1);
          }}
        />
      )}
      {glLost && !gpuFailure && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center px-5 text-center" data-testid="gl-lost">
          <span className="max-w-sm rounded-full bg-black/70 px-3 py-1 font-mono text-[12px] tracking-wide text-white/75">
            {shownLeftS !== null
              ? `The GPU dropped out — trying again (${formatRecoveryLeft(shownLeftS)} left)`
              : 'The GPU dropped out — trying again…'}
          </span>
        </div>
      )}
    </div>
  );
});

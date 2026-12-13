import React, { useRef, useEffect, useLayoutEffect, useState, forwardRef, useImperativeHandle } from 'react';
import { makeEngineState } from '../engine/state';
import { usePlateInbox } from './plateInbox';
import { pageHost } from './plateHost';
import { mountEngine } from '../engine/mount';
import { makePlate } from '../engine/plate';
import { c01 } from '../engine/gesture';
import { AudioData } from '../hooks/useAudioAnalyzer';
import { VisualizerSettings, LiquidType } from '../types';
import { dyeRoomOf, lookTarget as dyeLookTarget } from '../lib/dyeTarget';
import { PRESET_CONTRACTS, PRESET_INJECT_STYLES, PRESET_LIQUIDS, LIQUIDS_BY_ID, WORKING_DYES, LAYS_BACK } from '../presetPlate';
import { plateAreas, type PlateArea } from '../lib/plateAreas';
import { PALETTE_RGB, pickHarmony, harmonyColor } from '../constants';
import { type GpuFailure } from '../gpu/device';
import type { TempoSource } from '../lib/tempo';
import { DEFAULT_OUTPUT, type OutputConfig } from '../lib/outputConfig';
import { rackDeck, rackStage } from '../lib/stageClocks';
import { type EngineStatus } from '../lib/platform';
import { type SceneReading } from '../lib/sceneSense';
import { PatchBay } from '../lib/sceneMap';
import { type SoundBinding } from '../lib/midi';
import { melodyLine, type MelodyLine } from '../lib/melodyWalk';
import { captureFilmCamera, captureFilmWindow } from '../lib/filmCapture';
import { clockIsFixed, showNow } from '../lib/showClock';
import { adoptIntro, introOut } from '../lib/intro';
import { queueInkTitle } from '../lib/inkTitleRun';
import { FluidSimulation } from '../sim/fluidSimulation';
import { macroAmountOf, GRID_SIZE, GRID_SCALE } from '../sim/constants';
import { doseLiquid, type HandTool } from '../sim/tools';
import { PALETTE_COUNT, DICE, harmonyWithin, windowOf } from '../sim/dice';
import { handleNoteVoiceEvent } from '../sim/noteVoicesStep';
import { type VisualizerRender } from '../sim/frameTypes';
import { buildPlateSnapshot, applyPlateSnapshot, type PlateSnapshotData } from '../sim/plateSnapshot';
import type { PlateSnapshot } from './visualizerHandle';
import { recolourHandoff } from '../engine/paletteRecolour';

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
  /** The ear's view's `subscribe`: a call at each reading it publishes (PLAN.md 46f). */
  heardNews?: (fn: () => void) => () => void;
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

import type { LiquidVisualizerHandle } from './visualizerHandle';
import { rgbToHex } from './layerSwatch';
import { NeedsWebGpu } from './NeedsWebGpu';

export type { LiquidVisualizerHandle };


// ─── React Component ────────────────────────────────────────


export const LiquidVisualizer = forwardRef<LiquidVisualizerHandle, LiquidVisualizerProps>(({
  audioData, hear, heardNews, settings, ride, seedCount = 0, spinFlick, selectedLiquid, frame = null, draft = false, hidden = false, onAim, onPinchZoom, toolAmount = 1,
  activeLayer = 0, clearTrigger = 0, drainTrigger = 0, activeTool = 'dropper',
  isAutomated = false, isActive = true, sceneRef, filmSenseRef, onManualGesture, onEngineStatus, onBackLookCleared,
  output = DEFAULT_OUTPUT, tempoRef, soundBindings, onSoundTrigger, onMagnetInHand, onFerrofluidPoured,
}, ref) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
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
    markRef, videoPourRef, inkTitleRef, videoFlowCtxRef, videoFlowRef, filmRef, filmEndedRef,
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
  const { inbox, emit } = usePlateInbox({ spinVelRef, handedRef, lastFlickRef }, {
    settings, seedCount, clearTrigger, drainTrigger, spinFlick, activeLayer, selectedLiquid, activeTool, toolAmount,
    isActive, isAutomated, output, soundBindings, onEngineStatus, onBackLookCleared, onMagnetInHand, onFerrofluidPoured,
    onManualGesture, onSoundTrigger,
  });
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
    named here is what its handle and its effects still call.
  */
  const plate = useState(() => makePlate(state, inbox))[0];
  const { noise2D, harmonyOf, harmonyFromContract, floodPour, performGestureBanked, layPlateRef, clocks } = plate;
  if (!patchRef.current) patchRef.current = new PatchBay(settings);

  const filmVideo = () => {
    const f = filmRef.current;
    if (!f.video) {
      const v = document.createElement('video');
      v.muted = true; v.loop = true; v.playsInline = true; v.autoplay = true;
      f.video = v;
    }
    return f.video;
  };
  const stopFilm = () => {
    const f = filmRef.current;
    // Drop the listener before stopping the tracks. `stop()` does not fire
    // `ended` by specification, but a stream taken away underneath us and one
    // we put down deliberately must not run the same callback: the second
    // would tell the panel a source had failed when it had merely been
    // switched off.
    filmEndedRef.current = null;
    if (f.stream) { f.stream.getTracks().forEach(t => t.stop()); f.stream = null; }
    if (f.url) { URL.revokeObjectURL(f.url); f.url = null; }
    if (f.video) { f.video.pause(); f.video.removeAttribute('src'); f.video.srcObject = null; }
    f.kind = 'none';
  };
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
  */
  useEffect(() => () => stopFilm(), []);
  useEffect(() => {
    if (isDraftRef.current || !new URLSearchParams(window.location.search).has('debug')) return;
    (window as unknown as { __cgVideo?: unknown }).__cgVideo = () => ({
      pour: videoPourRef.current, film: filmRef.current.video, filmKind: filmRef.current.kind, pourReads: videoPourReadsRef.current,
    });
  }, []);

  /** Why there is no GPU to draw with, for the "needs WebGPU" screen. */
  const [gpuFailure, setGpuFailure] = useState<GpuFailure | null>(null);
  // The intro over the plate (lib/intro.ts): taken into the plate's frame as
  // soon as there is one, and gone the moment there is a reason to say why
  // there will be no plate, which it would otherwise cover.
  useLayoutEffect(() => { adoptIntro(introSlotRef.current); }, []);
  useEffect(() => { if (gpuFailure) introOut('failure'); }, [gpuFailure]);
  const [glLost, setGlLost] = useState(false);
  const [glEpoch, setGlEpoch] = useState(0);

  // Refs for reactive data (avoids useEffect thrashing).
  const audioDataRef = useRef(audioData);
  /** The sound the app is handing over, for a render to give back to when it ends. */
  const audioDataPropRef = useRef(audioData);
  audioDataPropRef.current = audioData;
  const hearRef = useRef(hear);
  hearRef.current = hear;
  /*
    The sound the live show hears now: the app's ear asked directly, else the
    prop. Asked at the top of the frame it is this frame's reading; copied
    from the prop by an effect it was a frame late.
  */
  const liveHeard = () => (hearRef.current ? hearRef.current() : audioDataPropRef.current);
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
  const [staged, setStaged] = useState(false);


  useImperativeHandle(ref, () => ({
    render: () => renderApiRef.current,
    governor: () => governorRef.current,
    drawnRect: () => drawnRectRef.current?.() ?? null,
    /*
      Numbers, not a photograph.

      `npm run shelf`'s sibling instrument reads this several times a second,
      and a readback of the plate at that rate would cost more than the show
      it is supposed to accompany. The solver already keeps a mean and a mean
      colour; the only new work is sampling the density it has already read
      back at a few fixed places, so four voices can be lit by four different
      parts of the glass instead of all by the same average.
    */
    plateReading: (voices: number) => {
      const fluid = fluidsRef.current[0];
      if (!fluid) return null;
      const d = fluid.readDensity;
      if (!d || !d.length) return null;
      const cells: number[] = [];
      const n = Math.max(1, voices);
      for (let i = 0; i < n; i++) {
        // A ring inside the dish, turning slowly, so the voices are lit by
        // different weather rather than by one spot that may never get wet.
        const a = (i / n) * Math.PI * 2 + showNow() * 0.00002;
        const rr = 0.28 * GRID_SIZE;
        const x = Math.round(GRID_SIZE / 2 + Math.cos(a) * rr);
        const y = Math.round(GRID_SIZE / 2 + Math.sin(a) * rr);
        const idx = Math.max(0, Math.min(d.length - 1, x + y * GRID_SIZE));
        cells.push(Number.isFinite(d[idx]) ? d[idx] : 0);
      }
      /*
        And how the plate is moving: its mean speed and its mean turn, from
        the flow already read back, every eighth cell each way. The
        instrument's pulse and its air follow these, so a stirred plate
        sounds busier than a still one.
      */
      const vx = fluid.readVx, vy = fluid.readVy;
      let speed = 0, curl = 0, m = 0;
      if (vx?.length && vy?.length) {
        for (let j = 8; j < GRID_SIZE - 8; j += 8) {
          for (let i = 8; i < GRID_SIZE - 8; i += 8) {
            const k = i + j * GRID_SIZE;
            const u = vx[k], v = vy[k];
            if (!Number.isFinite(u) || !Number.isFinite(v)) continue;
            speed += Math.hypot(u, v);
            // Turn about the middle: r × v, normalised by r.
            const rx = i - GRID_SIZE / 2, ry = j - GRID_SIZE / 2;
            curl += (rx * v - ry * u) / Math.max(1, Math.hypot(rx, ry));
            m++;
          }
        }
      }
      const c = fluid.meanColor;
      return {
        wetness: Number.isFinite(fluid.meanDensity) ? fluid.meanDensity : 0,
        colour: [c?.[0] ?? 0, c?.[1] ?? 0, c?.[2] ?? 0] as [number, number, number],
        cells,
        flow: m ? speed / m : 0,
        swirl: m ? curl / m : 0,
      };
    },
    injectImage: (imageData: ImageData) => {
      const fluid = fluidsRef.current[activeLayerRef.current];
      if (fluid) fluid.injectImage(imageData);
    },
    /*
      PLAN 14ab-1: the pour paused and played its video on every frame. The
      app called this once a frame with the same element, and this paused
      whatever was pouring before taking the new one, so the one video was
      paused and played sixty times a second: a stutter on Chrome, and on
      Safari a play() promise refused every frame. The frame loop reads the
      video itself (below, "Video Pour"), so this is now a hand-over, called
      once: the same element again only makes sure it is playing.
    */
    pourVideo: (video: HTMLVideoElement) => {
      if (videoPourRef.current === video) {
        if (video.paused) video.play().catch(() => { /* plays on the next gesture */ });
        return;
      }
      videoPourRef.current?.pause();
      videoPourRef.current = video;
      videoFlowRef.current.source = null;   // the last video's frame is no reference for this one's motion
      video.play().catch(() => { /* plays on the next gesture */ });
    },
    stopPourVideo: () => {
      if (videoPourRef.current) {
        videoPourRef.current.pause();
        videoPourRef.current = null;
      }
    },
    // A title as ink at the solver's grid, swept away by the wash (PLAN 37x-10, lib/inkTitleRun.ts).
    pourText: (rows, opts) => queueInkTitle(inkTitleRef.current, rows, opts),
    kicks: () => kickCountRef.current,
    songShape: () => ({ now: { ...songShapeRef.current.now }, bar: { ...barGridRef.current.now }, events: songEventsRef.current.slice() }),
    // Off the closeup the camera is not running, and the centre it last had is
    // from some earlier closeup: an aim written from it would move the aim the
    // owner set to a place nobody is looking at.
    macroCentre: () => (lastMacroOnRef.current ? macroCamRef.current.centre : null),
    pace: (sample) => { paceTargetRef.current = { activity: sample.activity, dim: sample.dim }; },
    pour: (gust = 0.8) => {
      const energy = Math.min(1, audioDataRef.current?.energy ?? 0);
      floodPour(c01(gust), energy, frameBubblesRef.current, DICE.pour, DICE.pour);
    },
    stepDyes: () => {
      const w = paletteWindowRef.current;
      const n = presetContractRef.current?.length ?? 0;
      paletteWindowRef.current = { size: w.size ?? Math.max(1, Math.min(3, n > 1 ? n - 1 : 1)), lead: w.lead + 1 };
      if (harmonyLockRef.current) return;
      const contract = presetContractRef.current;
      if (contract) harmonyRef.current = harmonyFromContract(contract, (settingsRef.current.hueJourney ?? 0) > 0);
    },
    applyPreset: (presetId: string, extras, phase) => {
      // A user's preset carries its own dyes and injection styles; register
      // them under its id so seeding and adoption find them like a built-in.
      if (extras?.contract && extras.contract.length) PRESET_CONTRACTS[presetId] = extras.contract;
      else if (extras && !extras.contract) delete PRESET_CONTRACTS[presetId];
      if (extras?.injectStyles && extras.injectStyles.length) PRESET_INJECT_STYLES[presetId] = extras.injectStyles;
      if (extras?.liquids) PRESET_LIQUIDS[presetId] = extras.liquids;
      layPlateRef.current(presetId, false, phase);
    },
    /*
      What is on each layer.

      A layer was "Layer 1" and "Layer 2" and nothing else: no way to tell an
      empty one from a full one, which dyes were on it, or whether it was
      contributing anything to what you can see. So switching between them was
      blind, and anything that happened to change at the same time looked like
      the switch having done it — which is exactly the confusion this is here
      to remove.

      Both numbers come from sums the solver already keeps, so this costs a
      read of two fields per layer and nothing per frame.
    */
    layerReport: () => fluidsRef.current.slice(0, Math.max(1, Math.round(settingsRef.current.layerCount ?? 1))).map((f, i) => ({
      index: i,
      // How full it is. The scale is generous: a plate reads as busy long
      // before its mean density approaches one.
      fill: Math.max(0, Math.min(1, (f?.meanDensity ?? 0) / 0.35)),
      colour: f ? rgbToHex(f.meanColor[0], f.meanColor[1], f.meanColor[2]) : '#000000',
    })),
    /*
      The same target the regulator holds the plate to (`stepDecay`), without
      the hand bank, read against the plate's mean density: a few reads a
      second from the picked bottle, nothing per frame.
    */
    dyeRoom: () => {
      const f = fluidsRef.current[activeLayerRef.current];
      if (!f) return 1;
      const st = settingsRef.current;
      const budget = dyeLookTarget(f.seedMean, st.dyeBudget ?? 0.85, f.seedBudget);
      return dyeRoomOf(f.meanDensity, budget + (0.28 - budget) * macroAmountOf(st));
    },
    describePlate: () => ({
      contract: presetContractRef.current ? [...presetContractRef.current] : null,
      injectStyles: [...injectStyleRef.current],
      liquids: [...plateLiquidsRef.current],
    }),
    adoptPreset: (presetId: string, extras) => {
      // The sequencer changing stage: the plate keeps what is on it, and the
      // new dyes and injection style take over from here. It is still the look
      // that is live, so a rebuild after a lost context puts this one back and
      // not the one that was clear-seeded three songs ago.
      livePresetRef.current = presetId;
      if (extras?.contract && extras.contract.length) PRESET_CONTRACTS[presetId] = extras.contract;
      if (extras?.injectStyles && extras.injectStyles.length) PRESET_INJECT_STYLES[presetId] = extras.injectStyles;
      if (extras?.liquids) PRESET_LIQUIDS[presetId] = extras.liquids;
      presetContractRef.current = PRESET_CONTRACTS[presetId] ?? null;
      journeyRef.current = { lead: 0, lastAt: -1 };
      injectStyleRef.current = PRESET_INJECT_STYLES[presetId] || ['drop'];
      // The plate keeps what is already dissolved in it; from here the new
      // preset's liquids are what gets poured, and into its areas if it has any.
      plateLiquidsRef.current = PRESET_LIQUIDS[presetId] ?? [];
      areasRef.current = plateAreas(presetId);
      melodyLineRef.current = melodyLine(presetId);
      areaBottlesRef.current = true;
      if (!harmonyLockRef.current) {
        const contract = presetContractRef.current;
        harmonyRef.current = contract ? harmonyFromContract(contract, (settingsRef.current.hueJourney ?? 0) > 0) : pickHarmony();
      }
    },
    handoff: (seconds: number, phase) => {
      if (!(seconds > 0)) { handoffRef.current = null; return; }
      const now = showNow();
      handoffRef.current = { start: now, dur: seconds * 1000, last: now, poured: 0, dosed: 0, seeds: null, phase };
    },
    rack: (seconds, back, two) => rackStage(clocks, seconds, !!back, !backDyesRef.current, !!two),
    deck: (seconds, to) => rackDeck(clocks, seconds, to),
    pinBack: (id, name) => {
      if (stageRef.current || backLookRef.current.active) return false;
      backDyesRef.current = { id, contract: presetContractRef.current, harmony: harmonyRef.current.slice(), styles: injectStyleRef.current, liquids: plateLiquidsRef.current };
      backLookRef.current.send({ ...settingsRef.current }, settingsRef.current, showNow(), 0, id, name);
      return true;
    },
    sendBack: (presetId, look, seconds, name = null, extras) => {
      // Not while a render owns both plates (see `resetStamps`).
      if (stageRef.current) { emit({ type: 'event', at: performance.now(), event: { event: 'backLookCleared' } }); return; }
      const now = showNow();
      if (presetId === null || !look) {
        // Following the front again: its settings fade back to the front's and
        // it pours the front's dyes; what is on it stays, taken over, not wiped.
        backLookRef.current.send(null, settingsRef.current, now, seconds);
        backDyesRef.current = null;
        backHandoffRef.current = null;
        return;
      }
      // A user preset's dyes, registered as `adoptPreset` does, without
      // touching the front's refs.
      if (extras?.contract && extras.contract.length) PRESET_CONTRACTS[presetId] = extras.contract;
      if (extras?.injectStyles && extras.injectStyles.length) PRESET_INJECT_STYLES[presetId] = extras.injectStyles;
      if (extras?.liquids) PRESET_LIQUIDS[presetId] = extras.liquids;
      const contract = PRESET_CONTRACTS[presetId] ?? null;
      backDyesRef.current = {
        id: presetId,
        contract,
        // The front's sequencer windows and hue journey are the front's; the
        // back plate takes its look's dyes whole, as a look laid fresh does.
        // A look with no dyes of its own takes what its seed lays (below).
        harmony: contract ? (contract.length <= WORKING_DYES ? windowOf(contract, null, 0) : harmonyWithin(contract)) : harmonyRef.current,
        styles: PRESET_INJECT_STYLES[presetId] || ['drop'],
        liquids: PRESET_LIQUIDS[presetId] ?? [],
      };
      backLookRef.current.send(look, settingsRef.current, now, seconds, presetId, name);
      // A Go's handover, at least a second: a cut onto a full plate reads as a glitch.
      backHandoffRef.current = { start: now, dur: Math.max(1, seconds) * 1000, last: now, poured: 0, seed: null };
    },
    setPaletteWindow: (size: number | null, lead: number) => {
      paletteWindowRef.current = { size: size === null ? null : Math.max(1, Math.round(size)), lead: Math.round(lead) };
      if (harmonyLockRef.current) return;
      const contract = presetContractRef.current;
      if (contract) harmonyRef.current = harmonyFromContract(contract, (settingsRef.current.hueJourney ?? 0) > 0);
    },
    setInjectStyle: (styles: string[]) => {
      injectStyleRef.current = styles;
    },
    setPlateLiquids: (ids: string[]) => {
      plateLiquidsRef.current = ids.filter(id => LIQUIDS_BY_ID.has(id));
      areaBottlesRef.current = false;
    },
    setHarmony: (indices: number[]) => {
      // Music-driven harmony never overrides an explicit user palette lock
      if (harmonyLockRef.current) return;
      if (indices.length > 0 && indices.every(i => i >= 0 && i < PALETTE_COUNT)) {
        // A song's identity colours the show, but inside the preset's dyes.
        const contract = presetContractRef.current;
        if (!contract) { harmonyRef.current = indices; return; }
        const inside = indices.filter(i => contract.includes(i));
        harmonyRef.current = inside.length >= 2 ? inside : harmonyWithin(contract);
      }
    },
    setExternalTilt: (x: number, y: number) => {
      // A phone's tilt is the room's hand, not the song's: a render hears
      // only its song (see `VisualizerRender`), so it is not taken while the
      // show clock is the film's.
      if (clockIsFixed()) return;
      const t = externalTiltRef.current;
      t.x = Math.max(-1, Math.min(1, x));
      t.y = Math.max(-1, Math.min(1, y));
      t.at = showNow() * 0.001;
    },
    setStage: (size) => {
      stageRef.current = size && size.width > 0 && size.height > 0 ? { width: Math.round(size.width), height: Math.round(size.height) } : null;
      setStaged(stageRef.current !== null);
      reladderRef.current();
      resizeRef.current();
    },
    loadFilmFile: async (file: File) => {
      stopFilm();
      const f = filmRef.current;
      const v = filmVideo();
      f.url = URL.createObjectURL(file);
      v.src = f.url;
      f.kind = 'file';
      try { await v.play(); } catch { /* autoplay policy: plays on the next gesture */ }
    },
    loadFilmUrl: async (url: string) => {
      stopFilm();
      const v = filmVideo();
      // Not kept in `f.url`: that is for an object URL `stopFilm` revokes.
      v.src = url;
      filmRef.current.kind = 'file';
      try { await v.play(); } catch { /* autoplay policy: plays on the next gesture */ }
    },
    /*
      Film from a window.

      The same projector, fed by whatever else is on this machine: a browser
      tab playing a film off the Internet Archive, a media player, a slide
      deck, another copy of this app. The frames arrive through the browser's
      own capture, which is why this reaches things a URL cannot — a
      cross-origin video can be played in a page but not read back into a
      texture on the GPU, and almost nothing on the web sends the header that would
      allow it. A window has no origin.

      Nothing is requested until the button is pressed, and the browser's
      picker, not this app, decides what is shared.
    */
    startFilmWindow: (onEnded?: () => void, onBlank?: () => void) =>
      captureFilmWindow({ film: filmRef.current, video: filmVideo, stop: stopFilm, setEnded: cb => { filmEndedRef.current = cb; }, getEnded: () => filmEndedRef.current }, onEnded, onBlank),
    startFilmCamera: (deviceId = '', onEnded) =>
      captureFilmCamera({ film: filmRef.current, video: filmVideo, stop: stopFilm, setEnded: cb => { filmEndedRef.current = cb; }, getEnded: () => filmEndedRef.current }, deviceId, onEnded),
    clearFilm: () => stopFilm(),
    loadMark: (source, width, height) => {
      markRef.current = { source, aspect: width > 0 && height > 0 ? width / height : 1, dirty: true };
    },
    clearMark: () => { markRef.current = null; },
    fireEnvelopes: (velocity = 1, source) => modRef.current.strike(velocity, source),
    noteVoice: (e, target) => handleNoteVoiceEvent(noteVoicesRef.current, voiceDropsRef.current, e, target, melodyLineRef.current, showNow() * 0.001),
    filmVideoEl: () => (filmRef.current.kind === 'none' ? null : filmRef.current.video),
    setHarmonyLock: (indices: number[] | null, recolourSeconds = 0) => {
      harmonyLockRef.current = indices;
      if (indices) harmonyRef.current = indices;
      handoffRef.current = recolourHandoff(handoffRef.current, showNow(), recolourSeconds);
    },
    evolvePalette: () => {
      if (harmonyLockRef.current || (settingsRef.current.hueJourney ?? 0) > 0) return;
      harmonyRef.current = presetContractRef.current ? harmonyFromContract(presetContractRef.current, false) : pickHarmony();
      autoEventsRef.current.palettes = (autoEventsRef.current.palettes ?? 0) + 1;
    },
    triggerTheme: (theme: string, energy = 0.6) => {
      const af = fluidsRef.current[activeLayerRef.current];
      if (!af || drainFrameRef.current > 0) return;
      const S = GRID_SIZE;
      const rx = () => Math.floor(S * 0.2 + DICE.hands.float() * S * 0.6);
      const pick = (idxs: number[]) => PALETTE_RGB[DICE.hands.pick(idxs)];
      const amt = 4 + energy * 8;

      switch (theme) {
        case 'fire': { // warm palette, low placement, heat drives it upward
          const c = pick([0, 1, 3]);
          const x = rx(), y = Math.floor(S * 0.75);
          af.autoInject('splatter', x, y, amt, c.r, c.g, c.b, energy);
          af.addTemp(x, y, 3 + energy * 4);
          break;
        }
        case 'water': { // cool palette pours downward from the top
          const c = pick([7, 8, 9]);
          const x = rx(), y = Math.floor(S * 0.2);
          af.autoInject('pour', x, y, amt, c.r, c.g, c.b, energy);
          for (let d = 0; d < 10; d++) af.addVelocity(x, Math.min(S - 2, y + d), 0, 0.08);
          break;
        }
        case 'sky': { // icy blue + white mist high in the frame
          const c = pick([7, 15]);
          af.autoInject('spray', rx(), Math.floor(S * 0.25), amt, c.r, c.g, c.b, energy);
          break;
        }
        case 'earth': { // heavy warm browns settle low
          const c = pick([12, 13, 1]);
          af.autoInject('pour', rx(), Math.floor(S * 0.8), amt, c.r, c.g, c.b, energy * 0.6);
          break;
        }
        case 'love': { // pink bloom from the center
          const c = pick([2, 11]);
          af.autoInject('drop', Math.floor(S / 2), Math.floor(S / 2), amt * 1.2, c.r, c.g, c.b, energy);
          af.addTemp(Math.floor(S / 2), Math.floor(S / 2), 1.5);
          break;
        }
        case 'dark': { // ink splatter
          const c = pick([14, 4]);
          af.autoInject('splatter', rx(), rx(), amt, c.r * 0.4, c.g * 0.4, c.b * 0.4, energy);
          break;
        }
        case 'light': { // white-gold radial burst
          const c = pick([15, 0]);
          const x = Math.floor(S / 2), y = Math.floor(S / 2);
          af.autoInject('drop', x, y, amt, c.r, c.g, c.b, energy);
          af.applySquish(x, y, 22 * GRID_SCALE, 0.002 * (0.5 + energy), af.dropFingering, !af.thinGap, af.thinGap ? 'press' : 'splash');
          af.addTemp(x, y, 2 + energy * 2);
          break;
        }
        case 'motion': { // fast streaks in the current harmony
          const c = harmonyColor(harmonyOf(activeLayerRef.current));
          af.autoInject('streak', rx(), rx(), amt, c.r, c.g, c.b, Math.min(1, energy + 0.3));
          break;
        }
        default: {
          const c = harmonyColor(harmonyOf(activeLayerRef.current));
          af.autoInject('drop', rx(), rx(), amt, c.r, c.g, c.b, energy);
        }
      }
    },
    applyGesture: (g) => performGestureBanked(g),
    wallToPlate: (u, v, layer, turned = true, reach) => wallPointRef.current?.(u, v, layer ?? activeLayerRef.current, turned, reach) ?? { x: u, y: v },
    takeSnapshot: () => buildPlateSnapshot(fluidsRef.current, bubblesRef.current, beadsRef.current, {
      livePreset: livePresetRef.current, laidPreset: laidPresetRef.current, harmony: harmonyRef.current,
      harmonyLock: harmonyLockRef.current, contract: presetContractRef.current, paletteWindow: paletteWindowRef.current,
      journey: journeyRef.current, injectStyle: injectStyleRef.current, plateLiquids: plateLiquidsRef.current,
      areas: areasRef.current, melodyLine: melodyLineRef.current, rotationAngles: rotationAnglesRef.current,
      spinVel: spinVelRef.current, dishSpin: dishSpinRef.current, liquidSpin: liquidSpinRef.current, backDyes: backDyesRef.current,
    }) as PlateSnapshot,
    restoreSnapshot: (raw) => {
      const r = applyPlateSnapshot(fluidsRef.current, bubblesRef.current, beadsRef.current, raw as PlateSnapshotData);
      livePresetRef.current = r.livePreset; laidPresetRef.current = r.laidPreset; harmonyRef.current = r.harmony;
      harmonyLockRef.current = r.harmonyLock; presetContractRef.current = r.contract; paletteWindowRef.current = r.paletteWindow;
      journeyRef.current = r.journey; injectStyleRef.current = r.injectStyle; plateLiquidsRef.current = r.plateLiquids;
      areasRef.current = r.areas as PlateArea[] | null; melodyLineRef.current = r.melodyLine as MelodyLine;
      rotationAnglesRef.current = r.rotationAngles; spinVelRef.current = r.spinVel; dishSpinRef.current = r.dishSpin;
      liquidSpinRef.current = r.liquidSpin; backDyesRef.current = r.backDyes; drainFrameRef.current = 0; handoffRef.current = null;
      lastClearTrigger.current = clearTriggerRef.current; lastDrainTrigger.current = drainTriggerRef.current; lastSeedCount.current = seedCountRef.current;
    },
  }));

  // Between frames too (the opening, a covered window, a harness's `pour`): at each reading
  // the ear publishes, with no render (`npm run ears` reads this copy), and at each new prop.
  useEffect(() => {
    const take = () => { if (!renderingRef.current) audioDataRef.current = liveHeard(); };
    take();
    return heardNews?.(take);
  }, [audioData, heardNews]);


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

  useEffect(() => {
    const currentCount = fluidsRef.current.length;
    // Whole layers only, whatever arrives (a fade, a fader, a saved show): a
    // fractional count here builds a solver on one change and drops it on the next.
    const targetCount = Math.max(1, Math.min(2, Math.round(settings.layerCount ?? 1)));

    if (currentCount < targetCount) {
      for (let i = currentCount; i < targetCount; i++) {
        const fluid = new FluidSimulation(GRID_SIZE, settings.diffusionRate, 0.0001, 0.01);
        fluid.layerIndex = i;
        if (i === 0) {
          // Seed initial preset pattern
          harmonyRef.current = fluid.seedPreset('classic', noise2D, harmonyLockRef.current);
          presetContractRef.current = PRESET_CONTRACTS['classic'];
          for (let d = 0; d < 15; d++) {
            doseLiquid(fluid, plateLiquidsRef.current,
              10 + DICE.lay.float() * (GRID_SIZE - 20), 10 + DICE.lay.float() * (GRID_SIZE - 20), 1.2);
          }
        }
        // A back plate for a look of its own is built by a Go to Back Plate on
        // a one-plate look (App keeps it staged while it has the look), whose
        // handover lays it; one a look lays itself (47b-11) is laid here.
        else if (LAYS_BACK.has(laidPresetRef.current ?? '')) fluid.seedPreset(laidPresetRef.current!, noise2D, harmonyLockRef.current);
        fluidsRef.current.push(fluid);
        rotationAnglesRef.current.push(DICE.lay.angle());
        spinVelRef.current.push(0);
        // A plate added is a dish at rest with still liquid, not the speeds a
        // plate dropped from this index left behind (the picture turns with
        // the liquid, so a stale one turned a fresh plate).
        dishSpinRef.current[i] = 0;
        liquidSpinRef.current[i] = 0;

      }
    } else if (currentCount > targetCount) {
      for (const dropped of fluidsRef.current.slice(targetCount)) { dropped.dropGpu(); dropped.forgetCarry(); }
      fluidsRef.current = fluidsRef.current.slice(0, targetCount);
      rotationAnglesRef.current = rotationAnglesRef.current.slice(0, targetCount);
      spinVelRef.current = spinVelRef.current.slice(0, targetCount);
    }
    handedRef.current.layers.push(targetCount);
    handedRef.current.total.layers++;
    if (handedRef.current.layers.length > 40) handedRef.current.layers.shift();
    if (handedRef.current.clears.length > 40) handedRef.current.clears.shift();
  }, [settings.layerCount]);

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

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    // The engine on this canvas, mounted as the effect's body was (src/engine/mount.ts, PLAN 50d-5c): the GPU
    // state, every stage's make, the device's start and the run, with the page's own parts (the window's resize,
    // the frame ask, the pointer, the debug report) behind the page's host. Its unmount is this effect's cleanup.
    return mountEngine(canvas, state, inbox, plate, {
      sceneRef, filmSenseRef, tempoRef, setGpuFailure, setGlLost, setGlEpoch, setStaged, isDraftRef, audioDataRef,
      liveHeard, ridingRef, onAimRef, onPinchZoomRef, frameRef,
    }, pageHost(emit));
    /*
      What legitimately rebuilds the GL context, and nothing else.

      `noise2D` never changes, and `glEpoch` is a context loss or a resolution
      change — both of which really do mean building everything again. A
      control that merely tells the loop something belongs in a ref, and every
      one of them now is.
    */
  }, [noise2D, glEpoch]);

  return (
    <div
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
      className={`fixed bg-black overflow-hidden ${frame ? 'z-20 rounded-xl border border-white/10' : 'inset-0 w-full h-full'}`}
      // Hidden, the wall's engine still draws at its own size: `visibility`
      // rather than `display: none`, which would measure the box as nothing
      // and resize the canvas to it (PLAN.md 8b).
      style={{ ...(frame ? { top: frame.top, left: frame.left, width: frame.width, height: frame.height } : {}), ...(hidden ? { visibility: 'hidden', pointerEvents: 'none' } : {}) }}
      data-testid={draft ? 'plate-frame-draft' : 'plate-frame'}
      data-hidden={hidden ? 'true' : undefined}
    >
      <canvas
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
            recoveryTriesRef.current = 0;
            gpuSupportedRef.current = null;
            glLostRef.current = true;
            setGlLost(true);
            setGpuFailure(null);
            setGlEpoch((n) => n + 1);
          }}
        />
      )}
      {glLost && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center" data-testid="gl-lost">
          <span className="font-mono text-[12px] tracking-widest text-dim">rebuilding the plate…</span>
        </div>
      )}
    </div>
  );
});

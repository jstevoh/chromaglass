import React, { useRef, useEffect, useLayoutEffect, useMemo, useState, useCallback, forwardRef, useImperativeHandle } from 'react';
import { makeEngineState } from '../engine/state';
import { usePlateInbox } from './plateInbox';
import { pageHost } from './plateHost';
import { mountEngine } from '../engine/mount';
import { BLOW_LEASH } from '../lib/blowAim';
import { holdRemoteBlow, clearRemoteBlow, holdRemoteFinger } from '../lib/remoteHands';
import { BLOW_STRENGTH, remoteBlowRadius } from '../lib/handCarry';
import { createNoise2D } from 'simplex-noise';
import { AudioData } from '../hooks/useAudioAnalyzer';
import { VisualizerSettings, LiquidType } from '../types';
import { dyeRoomOf, lookTarget as dyeLookTarget, sparseDark as isSparseDark } from '../lib/dyeTarget';
import { PRESET_CONTRACTS, PRESET_INJECT_STYLES, PRESET_LIQUIDS, phasePourShape, LIQUIDS_BY_ID, WORKING_DYES, dyesOnPlate, LAYS_BACK } from '../presetPlate';
import { plateAreas, areaDye, areaFamily, layAngle, pointInArea, pickArea, type PlateArea } from '../lib/plateAreas';
import { phasePour } from '../lib/phasePour';
import { PALETTE_RGB, hexToRgb, pickHarmony, harmonyColor, harmonyCycle } from '../constants';
import { type GpuFailure } from '../gpu/device';
import type { TempoSource } from '../lib/tempo';
import { DEFAULT_OUTPUT, type OutputConfig } from '../lib/outputConfig';
import { SpinHand } from '../lib/turntable';
import { rackDeck, rackStage, stageClocks } from '../lib/stageClocks';
import { type EngineStatus } from '../lib/platform';
import { type SceneReading } from '../lib/sceneSense';
import { PatchBay } from '../lib/sceneMap';
import { AreaHands, musicDyeIn, type AreaSink, type LayOptions } from '../lib/areaCords';
import { type SoundBinding } from '../lib/midi';
import { melodyLine, type MelodyDrop, type MelodyLine } from '../lib/melodyWalk';
import { type VoiceTool } from '../lib/noteVoices';
import { captureFilmCamera, captureFilmWindow } from '../lib/filmCapture';
import { makeRng, restartStreams, showSeed, type Rng } from '../lib/rng';
import { clockIsFixed, showNow } from '../lib/showClock';
import { adoptIntro, introOut } from '../lib/intro';
import { queueInkTitle } from '../lib/inkTitleRun';
import { FluidSimulation } from '../sim/fluidSimulation';
import { macroAmountOf, GRID_SIZE, GRID_SCALE } from '../sim/constants';
import { dropBottle } from '../sim/dropSplash';
import { laySpray, laySplatter, layStreak, layPour } from '../sim/spraySplatter';
import { keepFullState } from '../sim/keepFull';
import { LAYING_TOOLS, bottleDye, doseLiquid, pourLiquid, recordRemoteHold, type HandTool } from '../sim/tools';
import { layRing } from '../sim/ringsLay';
import { PALETTE_COUNT, DICE, harmonyWithin, windowOf } from '../sim/dice';
import { handleNoteVoiceEvent } from '../sim/noteVoicesStep';
import { type LookPhase, type VisualizerRender } from '../sim/frameTypes';
import { buildPlateSnapshot, applyPlateSnapshot, type PlateSnapshotData } from '../sim/plateSnapshot';
import type { PlateSnapshot } from './visualizerHandle';
import { recolourHandoff, type Handoff } from './paletteRecolour';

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

import type { LiquidVisualizerHandle, PlateGesture } from './visualizerHandle';
import { rgbToHex } from './layerSwatch';
import { NeedsWebGpu } from './NeedsWebGpu';

/** Held to 0..1 (a score of the frame loop's dials). */
const c01 = (v: number) => Math.max(0, Math.min(1, v));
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
    phaseByHandRef, phaseLaysRef, magnetToldRef, ferroPouredAtRef, ferroToldRef,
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
    The noise a look is laid with and the CPU turbulence stirs by.

    `createNoise2D()` with no argument builds its permutation table from
    `Math.random`, so the "timbre-shifter" wash and every noise-driven stir
    was a different field on every page load, and no seed could reach it.
    Now the table is made from the show's seed — a generator of its own
    (`makeRng`), not a stream, because the field is a function of the seed
    alone and laying a look should not rebuild it — and made again when the
    seed changes (`setShowSeed`), behind the same function, so everything
    that was handed `noise2D` keeps the one it was handed.
  */
  const noise2D = useMemo(() => {
    let keyedOn = -1;
    let field: (x: number, y: number) => number = () => 0;
    return (x: number, y: number): number => {
      if (keyedOn !== showSeed()) { keyedOn = showSeed(); field = createNoise2D(makeRng(keyedOn, 'plate.noise').float); }
      return field(x, y);
    };
  }, []);
  /** The palette plate `layer` pours from. A palette the user pinned wins on every plate. */
  const harmonyOf = (layer: number): number[] => {
    const own = layer >= 1 ? backDyesRef.current : null;
    return own ? (harmonyLockRef.current ?? own.harmony) : harmonyRef.current;
  };
  const stylesOf = (layer: number): string[] => (layer >= 1 && backDyesRef.current ? backDyesRef.current.styles : injectStyleRef.current);
  const liquidsOf = (layer: number): string[] => (layer >= 1 && backDyesRef.current ? backDyesRef.current.liquids : plateLiquidsRef.current);
  /** A layer's areas of the dish: a back plate with a look of its own takes that look's. */
  const areasOf = (layer: number): PlateArea[] | null => (layer >= 1 && backDyesRef.current ? plateAreas(backDyesRef.current.id) : areasRef.current);
  /**
   * An area's dye (areaDye): from a palette lock if there is one, else from the
   * look's whole set, turned on by the journey's and the sequencer's steps.
   * Not from the working harmony, which a hue journey narrows by one dye, so
   * two of three areas would share a colour.
   */
  const areaDyeOf = (layer: number, a: PlateArea, shift = 0, k = 0): number => {
    const own = layer >= 1 ? backDyesRef.current : null;
    const lock = harmonyLockRef.current;
    if (own) return areaDye(a, lock ?? own.contract ?? own.harmony, shift, k);
    const lead = lock ? 0 : paletteWindowRef.current.lead + journeyRef.current.lead;
    return areaDye(a, lock ?? presetContractRef.current ?? harmonyRef.current, lead + shift, k);
  };
  /*
    The bottle an area's Bottle cord holds it to (PLAN 25h, AreaHands.picked),
    on the plate the area cords work, or null: then the music's hands and the
    automation's pours there draw on the family as they did. Read here so a
    Bottle cord changes what is laid in its area whatever lays it, not only
    its own area's pours (which have it from AreaHands.bottle).
  */
  const heldBottle = (layer: number, a: PlateArea): number | null => {
    if (layer !== activeLayerRef.current) return null;
    const i = areasOf(layer)?.indexOf(a) ?? -1;
    return i < 0 ? null : areaHandsRef.current.picked(i, a);
  };
  const areaColor = (layer: number, a: PlateArea) => PALETTE_RGB[areaDyeOf(layer, a, 0, heldBottle(layer, a) ?? 0)];
  /**
   * The music's colour in an area: the Color route's cycle (colFor's), run
   * between the area's own dye and the next one, as its laid pool has them.
   * So the route still moves the colour on an area look, and a kick's ring
   * still shows as a colour against its pool, without the area taking on the
   * whole palette and becoming every other area.
   */
  /*
    Within the area's own family (PLAN 25h). An area with none set has the
    family its dye and the next, which is the pair this cycled before.
  */
  const areaCycle = (layer: number, a: PlateArea, t: number) => {
    const held = heldBottle(layer, a);
    if (held !== null) return PALETTE_RGB[areaDyeOf(layer, a, 0, held)];
    return harmonyCycle(areaFamily(a).map((_, k) => areaDyeOf(layer, a, 0, k)), t);
  };
  /** An area look's liquids, poured into its areas: `per` doses each, where it lays its pools. */
  const layAreaLiquids = (fluid: FluidSimulation, layer: number, areas: readonly PlateArea[], per: number) => {
    for (const a of areas) for (let i = 0; i < per; i++) {
      const p = pointInArea(a, GRID_SIZE, DICE.lay, 0.8);
      doseArea(fluid, layer, a, p.x, p.y, 1.2);
    }
  };
  /** One of a hand-off's palette pours on an area look: into an area, in its dye, with its liquid. */
  const pourIntoArea = (fluid: FluidSimulation, layer: number, areas: readonly PlateArea[], styles: string[]) => {
    const area = pickArea(areas, DICE.lay);
    const at = pointInArea(area, GRID_SIZE, DICE.lay, 0.7);
    const rx = Math.floor(at.x), ry = Math.floor(at.y);
    const color = areaColor(layer, area);
    fluid.autoInject(DICE.lay.pick(styles) ?? 'drop', rx, ry, 8.0, color.r, color.g, color.b, 0.5, false, musicDyeIn(area));
    fluid.addTemp(rx, ry, 1.2);
    doseArea(fluid, layer, area, rx, ry, 0.8);
  };
  /**
   * One note of the melody, let go as a drop (lib/melodyWalk.ts, PLAN
   * 24.3-place): a real dropper drop of the look's dye at the place its pitch
   * names, with a dose of the look's liquid (or the line's own, Oil and Water's
   * oil) where it lands, so neighbours merge or hold apart as the liquids do.
   * `gain` is Melody Walk; a harder note is a bigger drop. The dye is held
   * under the look's fill as every music pour is (`room`, the regulator of
   * PLAN 28d-A); the liquid has its own headroom (pourLiquid).
   */
  const layMelodyDrop = (fluid: FluidSimulation, layer: number, d: MelodyDrop, line: MelodyLine, gain: number, room: number, liquid?: string, tool?: VoiceTool) => {
    const x = Math.max(1, Math.min(GRID_SIZE - 2, Math.round(d.x * GRID_SIZE)));
    const y = Math.max(1, Math.min(GRID_SIZE - 2, Math.round(d.y * GRID_SIZE)));
    const vol = gain * (0.3 + 0.7 * d.strength * d.strength);
    // The pitch walks the line's dyes, low to high; a line with none walks the look's working set.
    const dyes = line.dyes && line.dyes.length > 0 ? line.dyes : harmonyOf(layer);
    const c = harmonyCycle(dyes, d.along * (dyes.length - 1));
    if (room > 0.001) {
      if (!tool || tool === 'dropper') fluid.autoInject('drop', x, y, 4.5 * vol * room, c.r, c.g, c.b, 0.5);
      else fluid.autoInject(tool, x, y, 4.5 * vol * room, c.r, c.g, c.b, 0.5);
    }
    fluid.addTemp(x, y, 0.5 * vol);
    if (liquid) pourLiquid(fluid, liquid, x, y, vol);
    else if (line.liquid) pourLiquid(fluid, line.liquid, x, y, vol);
    else doseLiquid(fluid, liquidsOf(layer), x, y, vol);
  };
  /** Pour into an area: its own liquid while the bottles are the look's, else one of the bottles picked. */
  const doseArea = (fluid: FluidSimulation, layer: number, a: PlateArea, x: number, y: number, strength: number) => {
    if (areaBottlesRef.current || (layer >= 1 && backDyesRef.current)) pourLiquid(fluid, a.liquid, x, y, strength);
    else doseLiquid(fluid, liquidsOf(layer), x, y, strength);
  };
  // Keep Full's hand (PLAN 18a-22, sim/keepFull.ts): built once, as everything it reads is a ref.
  const keepFullRef = useRef(keepFullState({ areasOf, areaColor, harmonyOf, liquidsOf }));
  /**
   * The working harmony for the current contract: the sequencer's window if
   * it set one, else the hue journey's window (one dye short of the contract,
   * so the walk is visible, and at most WORKING_DYES), else the whole set.
   */
  const harmonyFromContract = (contract: number[], journeyOn: boolean): number[] => {
    const pw = paletteWindowRef.current;
    const lead = pw.lead + journeyRef.current.lead;
    if (pw.size !== null) return windowOf(contract, pw.size, lead);
    if (journeyOn && contract.length >= 3) return windowOf(contract, dyesOnPlate(contract.length, true), lead);
    return contract.length <= WORKING_DYES ? windowOf(contract, null, lead) : harmonyWithin(contract);
  };
  /** A slug's scatter, drawn from the plate's music stream as the kick's bloom was. */
  const musicDice = useCallback(() => DICE.music.float(), []);
  /** The hands' lay options, refilled each step (no object a frame). */
  const layOptsRef = useRef<LayOptions>({ dice: musicDice, plate: null });
  /*
    A plate's sink for the music's cords (PLAN 38v-1): the area cords' own
    (sim/tools.ts areaSink) with a dropper and a dose. A dropper's drop is laid
    as every colour drop is (FluidSimulation.autoInject), in the look's own
    pour style while it pours and as a drop when a hit lets one go; on the
    sparse dark looks a held pour lays drops, not a spray's mist (28d-A, as the
    music's stream always did), and on a clear carrier's phase layer
    (Ferro Maze) it lays no dye at all. A slug's dose pours the bottle's own
    liquid: the area's, or one of the look's bench on the whole plate.
  */
  const musicSink = (af: FluidSimulation, base: AreaSink): AreaSink => ({
    ...base,
    drop: (x, y, amount, c, slug) => {
      const st = settingsRef.current;
      if (af.seedMean === 0 && (st.phaseAmount ?? 0) > 0.002) return;
      const layer = activeLayerRef.current;
      let style = slug ? 'drop' : (DICE.music.pick(stylesOf(layer)) ?? 'drop');
      if (!slug && (style === 'spray' || style === 'splatter')
        && isSparseDark(st.lampGround, dyeLookTarget(af.seedMean, st.dyeBudget ?? 0.85, af.seedBudget))) style = 'drop';
      af.autoInject(style, Math.round(x), Math.round(y), amount, c.r, c.g, c.b, Math.min(1, amount / 5));
      if (slug) musicDropsRef.current.push({ x, y });
    },
    dose: (x, y, strength, area) => {
      const layer = activeLayerRef.current;
      if (area) doseArea(af, layer, area, x, y, strength);
      else doseLiquid(af, liquidsOf(layer), x, y, strength);
    },
  });
  if (!patchRef.current) patchRef.current = new PatchBay(settings);
  const [clocks] = useState(stageClocks);

  /** The frame drawn at the grid's size and read back, for a solver with no pass of its own; null when it cannot be read (another origin's video). */
  const readVideoFrame = (v: CanvasImageSource, S: number): Uint8ClampedArray | null => {
    if (!videoFlowCtxRef.current) {
      const c = document.createElement('canvas');
      c.width = S; c.height = S;
      videoFlowCtxRef.current = c.getContext('2d', { willReadFrequently: true });
    }
    const ctx = videoFlowCtxRef.current;
    if (!ctx) return null;
    try {
      ctx.drawImage(v, 0, 0, S, S);
      return ctx.getImageData(0, 0, S, S).data;
    } catch { return null; }
  };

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
  const spinHandOf = (layer: number): SpinHand => (spinHandsRef.current[layer] ??= new SpinHand());

  /** Why there is no GPU to draw with, for the "needs WebGPU" screen. */
  const [gpuFailure, setGpuFailure] = useState<GpuFailure | null>(null);
  // The intro over the plate (lib/intro.ts): taken into the plate's frame as
  // soon as there is one, and gone the moment there is a reason to say why
  // there will be no plate, which it would otherwise cover.
  useLayoutEffect(() => { adoptIntro(introSlotRef.current); }, []);
  useEffect(() => { if (gpuFailure) introOut('failure'); }, [gpuFailure]);
  const [glLost, setGlLost] = useState(false);
  const [glEpoch, setGlEpoch] = useState(0);
  /** A look handing over to the next, or a recolour (paletteRecolour.ts says why). */
  const handoffRef = useRef<Handoff | null>(null);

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
   * The live frames, and how many of them heard a reading the frame before
   * had not, for `npm run renders`: with the ear reading once a frame, nearly
   * every frame should. A plate stepping on ten readings a second (the ear's
   * React state) would hear a new one on about one frame in six.
   */
  const hearingRef = useRef({ frames: 0, fresh: 0, ownFrame: 0, last: null as AudioData | null });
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
  /**
   * A flood: a wide, soft pour across a good share of the lead plate in one of
   * the working dyes, pushing the plate out of the way as it lands. `gust`
   * (0..1) is its size and force.
   *
   * Written once for two callers. It was the peak of an evolve gust (off now,
   * `EVOLVE_FLOODS`), and it is the moment a paced scene opens most swells
   * with (`lib/scenePacing.ts`), which is where a pour this big belongs: once
   * or twice a scene, with the light coming up on it, rather than whenever a
   * gust peaked.
   */
  const floodPour = (gust: number, energy: number, bubbles: number, dice: Rng, colourDice?: Rng) => {
    const af = fluidsRef.current[0];
    if (!af) return;
    // Evolve's flood leaves the colour to the palette's stream, as it always
    // did; a paced pour hands its own, so it cannot move the draws the
    // automation's palette picks read.
    const color = harmonyColor(harmonyRef.current, colourDice);
    const cx = GRID_SIZE * (0.25 + dice.float() * 0.5);
    const cy = GRID_SIZE * (0.25 + dice.float() * 0.5);
    // A third of the plate across, falling off to nothing, so it
    // is a pour arriving rather than a rectangle being filled.
    const R = GRID_SIZE * (0.18 + 0.16 * gust);
    const strength = (28 + energy * 40) * (0.5 + gust);
    for (let j = Math.max(1, Math.floor(cy - R)); j < Math.min(GRID_SIZE - 1, cy + R); j++) {
      for (let i = Math.max(1, Math.floor(cx - R)); i < Math.min(GRID_SIZE - 1, cx + R); i++) {
        const d = Math.hypot(i - cx, j - cy) / R;
        if (d >= 1) continue;
        const fall = (1 - d) * (1 - d);
        af.addDensity(i, j, strength * fall * 0.06, color.r, color.g, color.b);
      }
    }
    // And it lands: a pour pushes the plate out of the way.
    af.blowAir(Math.floor(cx), Math.floor(cy), Math.floor(R * 0.45), 0.22 + energy * 0.25, true);
    // A pocket the pour lands on is taken into it (PLAN 38b); the rest move
    // only as far as the blow above moves the liquid round them.
    if (bubbles > 0) bubblesRef.current.engulf(Math.floor(cx), Math.floor(cy), R * 0.6);
  };
  /** The desk's preview hole, for the handlers that run outside the render. */
  const frameRef = useRef(frame);
  frameRef.current = frame;
  const [staged, setStaged] = useState(false);

  /**
   * A gesture from any hand, applied to the plate.
   *
   * The mouse, the pen, the phone pad, the gamepad, OSC, a replayed
   * performance and — since the room camera — a person standing in front of
   * the lens all arrive here. Keeping it one function is what lets a new kind
   * of hand be added without teaching it about bubbles, beads or the squeeze
   * film all over again.
   */
  const performGesture = (g: PlateGesture) => {
    // The magnet moves no fluid itself: it is held where the gesture is, and
    // the next solver step pulls the ferrofluid toward it. Ahead of the drain
    // gate, since holding it over an emptying plate is harmless.
    switch (g.tool) {
      case 'magnet':
        magnetHandRef.current = { x: c01(g.x), y: c01(g.y), at: showNow() };
        return;
      /*
        A hand on the dish from anywhere but this screen's pointer: the
        remote's pad, a pen, OSC. Its point is the plate as the audience sees
        it (normalised, y up), so its angle round the middle is the hand's
        own. It moves no liquid: the dish turns under it (the frame's
        flywheel reads the hand), and a hand not heard from for a quarter of
        a second has let go (forgetQuiet there), since a pad's lift is not
        sent. Ahead of the drain gate, as the magnet is: a dish can be
        turned while it empties.
      */
      case 'spin': {
        const layer = Math.max(0, Math.floor(g.layer ?? activeLayerRef.current));
        // Each finger its own hand: two on one pad, or two remotes on one
        // plate, sharing one would read the jump between them as a whirl.
        const id = `gesture:${Number.isFinite(g.id) ? g.id : 0}`;
        if (Number.isFinite(g.x) && Number.isFinite(g.y)) spinHandOf(layer).move(id, g.x - 0.5, g.y - 0.5, showNow());
        return;
      }
    }
    const layer = g.layer ?? activeLayerRef.current;
    const af = fluidsRef.current[layer];
    if (!af || drainFrameRef.current > 0) return;
    recordRemoteHold(remoteHoldsRef.current, layer, g.id, g.x, g.y);
    const S = GRID_SIZE;
    const kToolRaw = toolAmountRef.current;
    // A MIDI pad brings its own tool's size and its own liquid (PlateGesture).
    const kTool = g.gain ?? kToolRaw * kToolRaw;
    const liqH = g.liquid ?? selectedLiquidRef.current;
    const kSoftTool = Math.sqrt(kTool);
    // Liquid laid on a pocket takes it (PLAN 38b). Nothing else here touches
    // the bubbles or the beads: they move because the hand moves the liquid
    // they sit in (PLAN 15g-17), through the forcing each tool does below.
    if (layer === 0 && (settingsRef.current.bubbles ?? 0) > 0 && LAYING_TOOLS.has(g.tool)) {
      bubblesRef.current.engulf(g.x * GRID_SIZE, g.y * GRID_SIZE, 3 * kSoftTool * GRID_SCALE);
    }
    const x = Math.max(1, Math.min(S - 2, Math.round(g.x * S)));
    const y = Math.max(1, Math.min(S - 2, Math.round(g.y * S)));
    /*
      A colour the gesture carries is the colour that was laid, the bottle's
      own through its dye (laidColour, lib/liquidColour.ts: a take records
      it, the phone's and the remote's Drop send it), so it lands as it
      comes; `clear` is a clear liquid that laid none. With neither it is
      the harmony's.
    */
    const poured = { dose: g.clear ? 0 : 1 };
    const rgb = g.color ? hexToRgb(g.color) : harmonyColor(harmonyOf(layer));
    const dyeOf = (liq: LiquidType | undefined) => bottleDye(liq) * poured.dose;
    // 0.5 is the mouse; a pen pressed hard or a trigger pulled all the way is 1.
    // And the amount set for this tool, on top of how hard this hand pressed.
    const amt = Math.max(0.05, Math.min(1, g.amount ?? 0.5)) * 2 * kTool;
    if (LAYING_TOOLS.has(g.tool) && (liqH?.behaviour?.magnetic ?? 0) > 0) handPoursFerro(af);

    switch (g.tool) {
      case 'rings': layRing(af, x, y, g.dx ?? 0, g.dy ?? 0, kTool, rgb, dyeOf(liqH)); break;
      case 'blow':
        // The wind is the mouse's: air on the film on a thin gap, held
        // between this hand's messages (blowWind, PLAN.md 15g-5), and the
        // carries off one. A puff with no direction keeps the carries (15g-2).
        if (g.dx !== undefined && g.dy !== undefined && (g.dx !== 0 || g.dy !== 0)) {
          clearRemoteBlow(remoteHandsRef.current, layer, g.id);
          af.blowWind(x, y, remoteBlowRadius(amt, true), BLOW_STRENGTH * amt, g.dx, g.dy, true);
          af.blowPhase(x, y, remoteBlowRadius(amt, true), BLOW_STRENGTH * amt, g.dx, g.dy);
        } else {
          holdRemoteBlow(remoteHandsRef.current, layer, g.id, x, y, amt, BLOW_LEASH * GRID_SCALE);
          af.blowWind(x, y, remoteBlowRadius(amt, false), BLOW_STRENGTH * amt, 0, 0);
          af.blowPhase(x, y, remoteBlowRadius(amt, false), BLOW_STRENGTH * amt, 0, 0);
        }
        // It lays no bubbles, as the mouse's wind lays none (lib/breath.ts).
        break;
      case 'drop': {
        const liq = liqH;
        dropBottle(af, x, y, 5 * amt * bottleDye(liq), rgb.r, rgb.g, rgb.b, poured.dose, liq?.behaviour, Math.max(2, (liq?.injectRadius ?? 3) * GRID_SCALE), amt);
        af.addTemp(x, y, 0.6 * amt);
        break;
      }
      case 'streak': {
        const dx = g.dx ?? 1, dy = g.dy ?? 0;
        const liq = liqH;
        layStreak(af, x, y, dx, dy, 8 * GRID_SCALE, 0.6 * kTool, dyeOf(liq), rgb.r, rgb.g, rgb.b, true, liq?.behaviour, 2 * GRID_SCALE, kTool, kTool);
        break;
      }
      case 'press': {
        // Pressed harder, the film thins over a wider palm.
        const a = 0.002 + 0.004 * amt;
        const fg = settingsRef.current.fingering ?? 0;
        af.applySquish(x, y, 20 + 12 * amt, a, fg, true);
        af.applySquish(x, y, 12 + 6 * amt, a, fg);
        af.applySquish(x, y, 6, a, fg);
        af.squeezeOut(x, y, (20 + 12 * amt) * GRID_SCALE, a);
        break;
      }
      case 'finger': {
        // Remote finger at mouse strength, smoothed across steps between messages (lib/remoteHands.ts).
        if (g.dx !== undefined && g.dy !== undefined && (g.dx !== 0 || g.dy !== 0)) {
          holdRemoteFinger(remoteHandsRef.current, af, layer, g.id, x, y, S, g.dx, g.dy, amt, af.dtSeconds);
        }
        break;
      }
      /*
        The laying tools from any other hand lay the bottle as the mouse's
        do (layBottle): a replayed take records the tool the hand held
        ('dropper', 'pour', ...), not 'drop', and every one of these fell
        through to colour alone, so a take played back with Oil or
        Ferrofluid in the bottle laid dye where the take had laid liquid.
        The bottle is the one picked now, which is what 'drop' has always
        read too: a take does not record which bottle it poured. So its dye
        follows the bottle as well (bottleDye): a take recorded with Water
        and played back with Ferrofluid picked lays the ferrofluid's whisper
        of dye, not the take's colour at full.
      */
      case 'spray': {
        const liq = liqH;
        laySpray(af, x, y, 10 * GRID_SCALE, 5 * kTool * 0.2, dyeOf(liq), rgb.r, rgb.g, rgb.b, 12, () => DICE.hands.float(), true, liq?.behaviour, 6 * GRID_SCALE, kTool * 0.5, kTool);
        break;
      }
      case 'splatter': {
        const liq = liqH;
        laySplatter(af, x, y, Math.max(2, Math.round(5 * kTool)), 2, 11, 4 * kTool * 0.25, dyeOf(liq), rgb.r, rgb.g, rgb.b, () => DICE.hands.float(), true, liq?.behaviour, 3 * GRID_SCALE, kTool, kTool);
        break;
      }
      case 'pour': {
        const liq = liqH;
        layPour(af, x, y, liq?.injectRadius, liq?.injectAmount, dyeOf(liq) / 0.8, rgb.r, rgb.g, rgb.b, 0, liq?.behaviour, kTool, settingsRef.current.dropHeight ?? 0, g.dx ?? 0, g.dy ?? 0, undefined, false, true);
        break;
      }
      default: { // dropper
        const liq = liqH;
        dropBottle(af, x, y, 4 * kTool * bottleDye(liq), rgb.r, rgb.g, rgb.b, poured.dose, liq?.behaviour, Math.max(2, (liq?.injectRadius ?? 3) * GRID_SCALE), kTool, af.dtSeconds);
      }
    }
  };
  /**
   * `performGesture` with the dye it laid banked for the regulator
   * (`FluidSimulation.bankHand`): the remote's pad, OSC, a replayed
   * performance and the room camera pour as a hand does. A separate function
   * so `npm run panel` still reads `performGesture`'s own switch for the tools
   * the engine acts on.
   */
  const performGestureBanked = (g: Parameters<typeof performGesture>[0]) => {
    for (const f of fluidsRef.current) f?.markHand();
    performGesture(g);
    for (const f of fluidsRef.current) f?.bankHand();
  };

  const layPlate = (presetId: string, layBack = false, phase?: LookPhase) => {
    /*
      The plate's dice start again, from (seed, stream, this look), before
      anything below draws, so the numbers this look is laid with do not
      depend on how many were drawn before it. That is the dice, not the
      whole glass: the bead carpet survives a look change (only the beads
      dial at 0 clears it) and the phrasing, modulators and closeup camera
      keep their state, as they did before seeding. What it does buy: a
      render from a cue in the middle of a set, or the gallery shooting
      presets in any order, draws the same numbers for the same look. Why
      this and not one sequence running all night: lib/rng.ts, "Restarting,
      rather than continuing". Only `plate.` streams: Lucky and
      the wander are a person's and the set's, not the look's.
    */
    restartStreams(`look:${presetId}`, 'plate.');
    laidPresetRef.current = presetId;
    /*
      A back plate with a look of its own (§16a) is not the front's to lay: a
      cut on the front (the preset strip, a MIDI preset step, a user look)
      leaves it, its angle and its spin exactly as they were, as a Go on the
      front does. Only a plate that has to be laid again whatever it held
      (the device lost with nothing carried across, `layBack`) lays it too,
      from its own look.
    */
    const keepBack = !!backDyesRef.current && !layBack;
    const laid = keepBack ? fluidsRef.current.slice(0, 1) : fluidsRef.current;
    for (const fluid of laid) fluid.clearAll();
    bubblesRef.current.clear();
    fluidsRef.current[0]?.gpu?.clearChemistry?.();
    rotationAnglesRef.current = rotationAnglesRef.current.map((a, i) => (i < laid.length ? layAngle(presetId, DICE.lay.angle()) : a));
    spinVelRef.current = spinVelRef.current.map((v, i) => (i < laid.length ? 0 : v));
    // The turntable likewise: a kept back plate keeps its dish turning.
    dishSpinRef.current = dishSpinRef.current.map((v, i) => (i < laid.length ? 0 : v));
    liquidSpinRef.current = liquidSpinRef.current.map((v, i) => (i < laid.length ? 0 : v));
    autoSpinRef.current.forEach((a, i) => { if (i < laid.length) a?.release(); });
    presetContractRef.current = PRESET_CONTRACTS[presetId] ?? null;
    journeyRef.current = { lead: 0, lastAt: -1 };
    const fluid = fluidsRef.current[0];
    if (fluid) {
      // In the pinned palette's dyes when there is one (43d-6, FluidSimulation.seedPreset).
      const seeded = fluid.seedPreset(presetId, noise2D, harmonyLockRef.current);
      const contract = presetContractRef.current;
      harmonyRef.current = harmonyLockRef.current ?? (contract && paletteWindowRef.current.size !== null ? harmonyFromContract(contract, false) : seeded);
    }
    /*
      The second phase, laid with the dye rather than waited for (H7).

      A few domains rather than one: the shapes this is for — labyrinths,
      chains, a lattice — need more than one body to be shapes at all, and a
      single blob under a magnet is just a blob. How many, and how big, comes
      from `phaseScale`: beads at one end, hands at the other.
    */
    {
      /*
        A look that says nothing about ferrofluid leaves it alone. This
        cleared the field and then poured, so laying any look (every shipped
        look asks for none) binned what was on the plate: wrong for an
        instrument, where what a hand poured stays when the look changes, and
        it made the field unmeasurable (a harness pouring by hand raced a seed
        that wiped it, which read as a physics fault). So the phase is touched
        only when a look asks for some.
      */
      // A look laid before the GPU solver exists (the opening look, laid on
      // mount) owes its phase to the solver when it attaches: laid here it
      // went nowhere, and Magnet Garden opened as a bare gold pool.
      /*
        By the amount this look asks for (`phase`, from the app), not the
        settings': the app calls this before its settings reach the plate,
        so they held the last look's amount (or the 0.6 the Ferrofluid
        bottle set), and a look with no ferrofluid cleared the hand's pour
        and laid its own ring: a big black chunk from pressing Go (the
        owner's "deposits a huge chunk", 2026-10-04).
      */
      const asked = phase?.phaseAmount ?? settingsRef.current.phaseAmount ?? 0;
      phasePendingRef.current = asked > 0.002 && !fluidsRef.current[0]?.gpu?.addPhase;
      layPhaseRef.current(presetId, asked, phase?.phaseScale);
    }
    for (const later of laid.slice(1)) {
      // Laid again with a look of its own: from that look, and its handover,
      // if running, is over (the plate it rose into is gone).
      const own = backDyesRef.current;
      if (own) {
        backHandoffRef.current = null;
        const seeded = later.seedPreset(own.id, noise2D, harmonyLockRef.current);
        if (!own.contract && !harmonyLockRef.current && seeded.length > 0) own.harmony = seeded;
        const ownAreas = plateAreas(own.id);
        if (ownAreas) layAreaLiquids(later, 1, ownAreas, 6);
        else for (let i = 0; i < 15; i++) doseLiquid(later, own.liquids, 10 + DICE.lay.float() * (GRID_SIZE - 20), 10 + DICE.lay.float() * (GRID_SIZE - 20), 1.2);
      } else if (LAYS_BACK.has(presetId)) later.seedPreset(presetId, noise2D, harmonyLockRef.current);
    }
    injectStyleRef.current = PRESET_INJECT_STYLES[presetId] || ['drop'];
    plateLiquidsRef.current = PRESET_LIQUIDS[presetId] ?? [];
    areasRef.current = plateAreas(presetId);
    melodyLineRef.current = melodyLine(presetId);
    areaBottlesRef.current = true;
    areaKicksRef.current = 0;
    // The plate is laid with its liquids as well as its dye, rather than
    // waiting a minute for the automation to dose its way there. Because
    // `doseLiquid` picks uniformly from the list, the inert entries thin
    // this out on their own: a plate of `['water', 'water', 'soap']` gets
    // about five spots of soap, one of `['soap', 'silicone']` gets fifteen.
    // A look built on areas pours each area's liquid into it instead, six
    // doses apiece, under the pool its seed laid there: the liquid is what
    // makes that part of the plate behave unlike the rest.
    const areas = areasRef.current;
    if (fluid && areas) layAreaLiquids(fluid, 0, areas, 6);
    else if (fluid) for (let i = 0; i < 15; i++) {
      doseLiquid(fluid, plateLiquidsRef.current,
        10 + DICE.lay.float() * (GRID_SIZE - 20), 10 + DICE.lay.float() * (GRID_SIZE - 20), 1.2);
    }
    drainFrameRef.current = 0;
    macroCamRef.current.reset();
    livePresetRef.current = presetId;
  };
  /**
   * The second phase for the look being laid, if it asks for some and the GPU
   * solver is there to take it. Poured in the look's own shape (phasePour):
   * the id is passed while a look is being laid, because livePresetRef only
   * becomes that look at the end of layPlate.
   */
  const layPhase = (presetId: string = livePresetRef.current, amt: number = settingsRef.current.phaseAmount ?? 0, scale: number = settingsRef.current.phaseScale ?? 0.4) => {
    const lead = fluidsRef.current[0]?.gpu;
    if (amt > 0.002 && lead?.addPhase) {
      phaseLaysRef.current++;
      phaseByHandRef.current = false;
      lead.clearPhase?.();
      for (const d of phasePour(phasePourShape(presetId), scale)) lead.addPhase(d.x, d.y, d.r, d.amount);
    }
  };
  const layPhaseRef = useRef(layPhase);
  layPhaseRef.current = layPhase;
  /** Through a ref, because the context-loss listener is installed once, above this. */
  const layPlateRef = useRef(layPlate);
  layPlateRef.current = layPlate;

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

  /*
    A hand laying from the Ferrofluid bottle onto `af`, this step.

    A pour that starts while the plate draws no ferrofluid (Ferrofluid at 0)
    clears what is in the solver unseen first. A cut to a look with none
    leaves the last look's ring there, hidden by the amount at 0 (a look that
    asks for no ferrofluid leaves the field alone), and turning the amount up
    for this pour would have brought the whole ring back with one drop.
    Nothing visible goes: at 0 none of it is drawn. Only at the start of a
    pour (nothing laid from the bottle for a second), so the pour's own first
    drops are not cleared while the app's answer is a render away.
  */
  const handPoursFerro = (af: FluidSimulation) => {
    const now = showNow();
    if (now - ferroPouredAtRef.current > 1000 && (settingsRef.current.phaseAmount ?? 0) <= 0.002) af.gpu?.clearPhase?.();
    ferroPouredAtRef.current = now;
    if (af === fluidsRef.current[0]) phaseByHandRef.current = true;
  };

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
    return mountEngine(canvas, state, inbox, {
      sceneRef, filmSenseRef, tempoRef, clocks, setGpuFailure, setGlLost, setGlEpoch, setStaged, handPoursFerro, c01,
      isDraftRef, noise2D, harmonyOf, stylesOf, liquidsOf, areasOf, areaDyeOf, areaColor, layAreaLiquids,
      pourIntoArea, layMelodyDrop, doseArea, keepFullRef, harmonyFromContract, layOptsRef, musicSink, readVideoFrame,
      spinHandOf, handoffRef, audioDataRef, liveHeard, hearingRef, ridingRef, onAimRef, onPinchZoomRef, floodPour,
      frameRef, performGesture, performGestureBanked, layPhaseRef, layPlateRef,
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

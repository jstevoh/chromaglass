/**
 * The plate's own state, made once (PLAN 50d-5a).
 *
 * Until this move the component held these as `useRef`s: the fields' hands,
 * the clocks, the music's memories, the camera, the bubbles and beads and the
 * chemistry, the governor and the rest of what the frame loop reads and
 * writes between frames and that no prop or component helper fills. They are
 * the same boxes, in the same order, under the same names, with the comments
 * that say why each is there; each `useRef(…)` became `box(…)` and nothing
 * else changed. The component takes them from one `makeEngineState()` it
 * makes on its first render (`useState(makeEngineState)`), and passes them to
 * the stages as before.
 *
 * Why here, and why now. A host with no React cannot run the loop: the page's
 * worker (50d-5) and the Mac app's Dawn helper (13-native-6b-5) both need the
 * state the loop runs on, and while it was a list of hooks only a mounted
 * component could make it. Now either calls `makeEngineState()`.
 *
 * Found on the way, and the reason this is more than tidying: a `useRef`'s
 * argument is evaluated on every render and thrown away after the first. The
 * component rendered with `useRef(new ChemistryField(GRID_SIZE))`,
 * `useRef(new BubbleField(GRID_SIZE))`, two `RoomStir` lattices, the sound
 * learner and some twenty more, so every render of the plate's component
 * built about 0.8 MB of fields and objects only to drop them. The component
 * renders when React tells it a setting changed: ten times a second while a
 * fader rides (App.tsx's `RIDE_VIEW_MS`) and once per change of a desk knob,
 * so a performer's hand on the desk was several megabytes a second of garbage
 * on the thread that draws the plate, the collections that take a frame and
 * push the governor down a rung. `useState`'s initializer runs once.
 * `npm run enginestate` measures it (bytes a render, old against new).
 *
 * What stays in the component, for later slices: the boxes that mirror a
 * prop (settings, the desk's tool and liquid, the callbacks: 50d-5b turns
 * them into `EngineIn` messages) and the two bound to its DOM (the canvas and
 * the intro's slot). Six more waited here for their helpers and types and
 * have left (50d-5d): `keepFullRef`, `layOptsRef`, `layPhaseRef` and
 * `layPlateRef` are made with the helpers they hold (`engine/palette.ts`,
 * `engine/lay.ts`), and `handoffRef` and `hearingRef` are the last two boxes
 * below, now that `Handoff` is the engine's (`paletteRecolour.ts`) and
 * `AudioData` is `lib/`'s.
 *
 * Nothing here imports React, `components/`, `hooks/` or `app/` (the
 * engine's contract, README); `npm run enginestate` bundles this file alone
 * and fails if any of them is in it.
 */
import type { Box } from './types';
import { type BlowDir } from '../lib/blowAim';
import { createRemoteHands } from '../lib/remoteHands';
import type { StepClock } from '../lib/stepClock';
import { VisualizerSettings } from '../types';
import { PRESET_CONTRACTS, PRESET_LIQUIDS } from '../presetPlate';
import { type PlateArea } from '../lib/plateAreas';
import { pickHarmony } from '../constants';
import { type PostTest } from '../gpu/post';
import { FlashGuard } from '../lib/flashGuard';
import { BeatClock } from '../lib/beatClock';
import { AutoSpin, SpinHand } from '../lib/turntable';
import { MacroCamera, type MacroShot } from '../lib/macroCamera';
import { makeHandTilt } from '../lib/handTilt';
import { restingHand, type RockHand, type CoverGlass } from '../lib/plateRock';
import type { DropMoveState } from '../lib/dropMoves';
import { type EngineStatus } from '../lib/platform';
import { QualityGovernor } from '../lib/governor';
import { BubbleField } from '../lib/bubbles';
import { BeadField } from '../lib/beads';
import { ChemistryField } from '../lib/chemistry';
import { SCENE_LATTICE } from '../lib/sceneSense';
import { PatchBay } from '../lib/sceneMap';
import { AreaHands, type AirAt, type AreaSink, type MasterGains } from '../lib/areaCords';
import { BackLook } from '../lib/backLook';
import { SoundLearn } from '../lib/soundLearn';
import { SongShape, type SongEvent } from '../lib/songShape';
import { HitSource } from '../lib/hitSource';
import { MelodyWalk, melodyLine, type MelodyDrop, type MelodyLine } from '../lib/melodyWalk';
import { makeNoteVoices, type VoiceDrop } from '../lib/noteVoices';
import { BarGrid, Accent } from '../lib/barGrid';
import { RoomStir } from '../lib/roomStir';
import type { Handoff } from './paletteRecolour';
import type { HandFade } from './handBlend';
import type { AudioData } from '../lib/audioData';
import { Phrasing, type Phrase } from '../lib/phrasing';
import { PACE_NEUTRAL, type PaceSample } from '../lib/scenePacing';
import { Modulators } from '../lib/modulators';
import { makeRng, showSeed } from '../lib/rng';
import { showEpochS } from '../lib/showClock';
import { type VideoPourState } from '../lib/videoFlow';
import { newInkTitleRun } from '../lib/inkTitleRun';
import { FluidSimulation } from '../sim/fluidSimulation';
import { makeLiquidRing } from '../engine/liquidRing';
import { GRID_SIZE, FILM_BINS } from '../sim/constants';
import { type DropLaid, freshLaid, type RemoteHoldMap } from '../sim/tools';
import { type FrameDigest, type SentFrame, type FilmFrame, type VisualizerRender } from '../sim/frameTypes';
import type { LogoArt } from '../lib/logoMelt';

/**
 * A box with its first value: `useRef` without React, with its overloads, so
 * a `box<T>(null)` is a `Box<T | null>` as `useRef<T>(null)` was a ref to
 * `T | null`, and the stages that took the component's refs take these.
 * Exported since 50d-5d: the helpers' own boxes (`palette.ts`, `lay.ts`) are
 * made with it too.
 */
export function box<T>(current: T): Box<T>;
export function box<T>(current: T | null): Box<T | null>;
export function box<T>(current: T | undefined): Box<T | undefined>;
export function box<T>(current: T): Box<T> { return { current }; }

export function makeEngineState() {
  const fluidsRef = box<FluidSimulation[]>([]);
  /*
    Every plate count and clear count this engine was handed, in order (the
    last forty of each), for the debug hook. A harness reading the current
    value misses a value handed for one render and taken back in the next,
    which is when it does its damage: the plate-count effect drops or lays a
    plate on it (`npm run draftwall`, PLAN.md 8b).
  */
  const handedRef = box<{ layers: number[]; clears: number[]; total: { layers: number; clears: number } }>({ layers: [], clears: [], total: { layers: 0, clears: 0 } });
  const drainFrameRef = box(0); // >0 means drain animation is running
  /**
   * Where the mirror rig has turned to, in radians.
   *
   * Integrated rather than derived from elapsed time: a rate multiplied by
   * elapsed time moves the whole history, so every nudge of the speed used to
   * jump the pattern. In turns per second, which is why the 2π.
   */
  const kaleidoPhaseRef = box(0);
  // The opening palette from a generator of its own, keyed on the seed: this
  // line runs on every render, and a draw from the palette stream here would
  // move every colour after it by however many times React rendered.
  const harmonyRef = box(pickHarmony(makeRng(showSeed(), 'plate.palette', 'opening')));
  // Seconds of the plate's own time the print's feed/kill map has drifted through (turingDrift, 26d-6).
  const turingClockRef = box(0);
  /** The Drift the solver is handed: the setting's, moved toward by TURING_DRIFT_PER_SECOND. */
  const turingDriftRef = box(0);
  const harmonyLockRef = box<number[] | null>(null); // user-pinned palette
  const presetContractRef = box<number[] | null>(PRESET_CONTRACTS['classic']); // the preset's allowed dyes
  /** The sequencer's window onto the contract (size null = whatever the journey allows), and the hue journey's own lead. */
  const paletteWindowRef = box<{ size: number | null; lead: number }>({ size: null, lead: 0 });
  const journeyRef = box({ lead: 0, lastAt: -1 });
  /*
    The back plate's own look (PLAN.md §16a, lib/backLook.ts). How it moves
    is `backLookRef`, the patch bay's base for layer 1, so every patch still
    rides it. What it pours is `backDyesRef` (dyes, pour styles, liquids),
    read by every pour aimed at plate 1 through `harmonyOf` and its siblings.
    Null follows the front, as every show does until a Go to Back Plate or
    a deck Go (51c-2, which pins what the back shows: `pinBack`). With dyes
    of its own, a front Go's handoff lays plate 0 only (thinning both wiped
    a back plate just given a look), and a focus dissolve racks A alone.
  */
  const backLookRef = box(new BackLook());
  const backDyesRef = box<{ id: string; contract: number[] | null; harmony: number[]; styles: string[]; liquids: string[] } | null>(null);
  const backHandoffRef = box<{ start: number; dur: number; last: number; poured: number; seed: Float32Array[] | null } | null>(null);
  /** The fold's per-plate bases, one array reused: [front (always its own fold), back]. */
  const platesScratchRef = box<(VisualizerSettings | null)[]>([null, null]);
  const bubblesRef = box(new BubbleField(GRID_SIZE));
  /** The last values handed to the bubble uniforms, for the harness. */
  const bubbleDebugRef = box({ count: 0, strength: 0, amount: 0 });
  const beadsRef = box(new BeadField(GRID_SIZE));
  /** The plate's tilt: a damped spring kicked by the beat, plus a slow ambient sway. */
  const rockRef = box<RockHand & { lastBass: number }>({ ...restingHand(), lastBass: 0 });
  const coverRef = box<CoverGlass>({ x: 0, y: 0, vx: 0, vy: 0 });
  const dropMoveRef = box<DropMoveState[]>([]);
  /** Where the projector lamp sits under the plate (fluid uv), and the second one. */
  const lampRef = box({ x: 0.5, y: 0.5, x2: 0.5, y2: 0.5 });
  /** The camera pass, built the first time a frame asks for it. */
  /** The output pass: the projector's geometry and grade. Built only if it would change a pixel. */
  /**
   * The post chain (lib/postChain.ts): built the first frame an effect is on,
   * dropped when none is, so with every effect off the plate still finishes
   * the frame itself and nothing else is allocated.
   */
  /** The harness's switches: run the chain with no effect on, and its test effect. */
  const postForceRef = box(false);
  const postTestRef = box<PostTest | null>(null);
  /**
   * The effects' clock and dice: a frame count and a seed, never the wall
   * clock or Math.random, so the same seed makes the same film twice.
   */
  const fxFrameRef = box(0);
  const fxSeedRef = box(1);
  /** The harness's hold on the effects' clock: while set, every frame is this frame. */
  const fxHoldRef = box<number | null>(null);
  /**
   * Three flashes a second, and no more.
   *
   * The probe reads back what actually reached the screen; the guard counts
   * the flashes in it and, only once there are too many, hands back a gain
   * that rides the master dimmer. Nothing in this app was built to strobe, but
   * any audio band can be mapped onto any setting including `dimmer`, and a
   * bass-driven master brightness at 150 bpm is a 2.5 Hz full-field flash that
   * nobody chose. See `lib/flashGuard.ts`.
   */
  const flashRef = box(new FlashGuard());
  /** The gain the guard asked for last frame, applied to this one's dimmer. */
  const flashGainRef = box(1);
  /** How the second layer is currently viewed (zoom about the centre plus drift), for brush mapping. */
  const layer1ViewRef = box({ zoom: 1, dx: 0, dy: 0 });
  const externalTiltRef = box({ x: 0, y: 0, at: -1e9 });
  const handTiltRef = box(makeHandTilt());
  const chemRef = box(new ChemistryField(GRID_SIZE));
  /**
   * The steady part of the room's flow, learned and subtracted. Two floats a
   * lattice cell, and the reason a camera that can see the projection screen
   * does not turn the plate into an oscillator.
   */
  const roomStirRef = box(new RoomStir(SCENE_LATTICE));
  /**
   * The film's own stir, with its own learned baseline.
   *
   * Not the room's instance. `RoomStir` learns the steady part of the field it
   * is given and subtracts it, and a locked-off shot and a room with a fan in
   * the corner have nothing to say to each other — sharing one would have each
   * source cancelling the other's background.
   */
  const filmStirRef = box(new RoomStir(SCENE_LATTICE));
  /** The reading the room's hands last acted on, so each one acts once. */
  const lastHandsAtRef = box(-1);
  /** The settings with the room's mappings folded in, rewritten each frame. */
  /**
   * The patch bay, and the scratch it folds into.
   *
   * One per visualizer, built once: folding makes a settings object for the
   * picture and one per plate, and allocating those sixty times a second to
   * throw them away shows up as a stutter long before it shows up as a bug.
   */
  /**
   * The LFOs and envelopes, stepped here because this is where the frame is.
   *
   * Handed out on the visualizer's handle so a note, a pad or a phone tap can
   * fire the envelopes without any of them needing to know what one is.
   */
  const modRef = box(new Modulators());
  const patchRef = box<PatchBay | null>(null);
  /** The area cords' gates and paddles (PLAN 25h), stepped with the solver. */
  const areaHandsRef = box(new AreaHands());
  /** Where they lay, one sink per plate, made once (lib/areaCords.ts fluidSink: the lab lays through it too). */
  const areaSinksRef = box(new WeakMap<FluidSimulation, AreaSink>());
  /** The whole plate as an area, one per count of dyes (lib/areaCords.ts plateArea, PLAN 38v-1). */
  const platesAreaRef = box<PlateArea[]>([]);
  /** The masters' worth this frame, refilled in place (lib/areaCords.ts CORD_MASTERS). */
  const cordMastersRef = box<MasterGains>({});
  /** The mark: a still over the finished frame, uploaded once and then left alone. */
  const markRef = box<(LogoArt & { dirty: boolean }) | null>(null);
  const videoPourRef = box<HTMLVideoElement | null>(null);
  /** The poured video's last frame as the page sent it, in an engine with no `<video>` (a worker's, PLAN 50d-5e-2). */
  const pourFrameRef = box<SentFrame | null>(null);
  const inkTitleRef = box(newInkTitleRun());
  const videoFlowCtxRef = box<CanvasRenderingContext2D | null>(null);
  /** The video the pour's last frame was of, and that frame for the CPU's loop (lib/videoFlow.ts). */
  const videoFlowRef = box<VideoPourState>({ source: null, prev: null });
  /**
   * The film. On the page its `video` is the page's own; an engine in a
   * worker has no `<video>`, and the page sends it the film's frames instead,
   * the last one kept here as `frame` (PLAN 50d-5e-2, `engine/workerPictures.ts`).
   * `named` is the file a film from a file was, by name and size, which the
   * Mac app opens again in its own decoder (13-native-6b-3b, `macFilm.ts`).
   */
  const filmRef = box<{ video: HTMLVideoElement | null; kind: 'none' | 'file' | 'camera' | 'window'; stream: MediaStream | null; url: string | null; frame?: FilmFrame | null; named?: { name: string; size: number } | null }>({ video: null, kind: 'none', stream: null, url: null, frame: null });
  /** Told when a captured window is taken away from the browser's side. */
  const filmEndedRef = box<(() => void) | null>(null);
  /** Frames the plate's loop found a poured video ready to read, for `npm run myvideo`. */
  const videoPourReadsRef = box(0);
  const injectStyleRef = box<string[]>(['drop']);
  const plateLiquidsRef = box<string[]>(PRESET_LIQUIDS['classic']);   // the dish, as the contract ref is the dyes
  /**
   * The live look's areas of the dish (lib/plateAreas.ts), or null for a look
   * built the old way: where its liquids, its automation's drops and its
   * music's hands land. Set with the liquids, wherever a look takes the plate.
   */
  const areasRef = box<PlateArea[] | null>(null);
  /**
   * Whether the bottles poured are still the look's own. An area pours its own
   * liquid while they are; once a hand picks the plate's bottles
   * (setPlateLiquids), the areas keep their places and colours and pour what
   * was picked.
   */
  const areaBottlesRef = box(true);
  /** Kicks landed on an area look, so successive kicks take its bass areas in turn (areaForBand). */
  const areaKicksRef = box(0);
  /** Seconds of wall clock, for gestures that should not slow with the look. */
  const wanderClockRef = box(0);
  const rotationAnglesRef = box<number[]>([]);
  /*
    The plate's angular velocity, in radians a second, one per layer.

    Rotation used to be a speed and nothing else: the angle took
    `rotationSpeed * dt` every frame and the plate turned at exactly what the
    slider said. A plate is a thing with mass resting on something, so this
    carries the speed as *state* — a flick adds to it, the bed it rests on
    takes it away, and the slider becomes a motor the flywheel relaxes toward
    rather than a position it is teleported to.
  */
  const spinVelRef = box<number[]>([]);
  const lastFlickRef = box(0);
  /*
    The turntable (PLAN.md §22, lib/turntable.ts), one per layer, beside the
    look's own flywheel above: the dish's speed (Auto Spin and the Spin
    tool), the liquid's bulk speed following it (added to the picture's
    turn), the dish's angle (for Tempo's lock), Auto Spin's motor, and the
    hands on the Spin tool.
  */
  const dishSpinRef = box<number[]>([]);
  const liquidSpinRef = box<number[]>([]);
  const dishAngleRef = box<number[]>([]);
  const autoSpinRef = box<AutoSpin[]>([]);
  const spinHandsRef = box<SpinHand[]>([]);
  /**
   * The GL context, lost and got back.
   *
   * A projector plugged into a running laptop, a Mac switching between its
   * integrated and discrete GPU, a driver that resets under load: the browser
   * takes the context away and every texture, buffer and program with it. The
   * default behaviour is that the canvas stays black for good and only a
   * reload brings it back — which mid-set also loses the plate, the cue list
   * and the sequencer's place. So the loss is caught instead: the GPU half of
   * the solver is dropped without a readback (`dropGpu`, which exists for
   * exactly this), and because the dye field lives in the CPU arrays as well,
   * the plate survives. `glEpoch` then rebuilds every GL object against the
   * new context and the show carries on where it was.
   */
  const glLostRef = box(false);
  /** The look that is on the plate, so a rebuild can put the same one back. */
  const livePresetRef = box('classic');
  /**
   * Asking again for a device that did not come back. After a loss the
   * adapter is often not there on the first ask — the GPU process is still
   * restarting, or the driver is mid-reset — and giving up on that first
   * answer is what left the plate black until a reload. Reset on a success.
   */
  const recoveryTriesRef = box(0);
  /** When the stage was last rebuilt because frames kept throwing (ms), for the three-a-minute limit. */
  const selfHealsRef = box<number[]>([]);
  /** Whether the loss just handled kept the plate, so the recovery does not lay the look over it (S1). */
  const plateKeptRef = box(false);
  /** The liquid kept every few seconds against a lost device, and laid on the next one (PLAN 54r-4, engine/liquidRing.ts). */
  const liquidRingRef = box(makeLiquidRing());
  /**
   * The largest grid this GPU has shown it can hold, learned the hard way.
   * A rebuild makes a new governor, which starts at the ladder's usual rung;
   * without this it would climb straight back into the grid that ran out of
   * memory and lose the plate again, round and round.
   */
  const gridCapRef = box(Number.POSITIVE_INFINITY);
  /** The animation frame the plate is drawing (its timestamp), null for a frame the wall asked for. */
  const plateTsRef = box<number | null>(null);
  /** An Alt-drag on the closeup camera: where it started, and the aim it moves. */
  const aimDragRef = box<{ x0: number; y0: number; moved: number; aimX: number; aimY: number; sent: number } | null>(null);
  /** What the plate's pointer saw of Alt, for the harness (chromaglassDebug().aimProbe). */
  const aimProbeRef = box({ downs: 0, altDowns: 0, aims: 0, zoom: 0, hasAim: false });
  const isMouseDownRef = box(false);
  const mousePosRef = box({ x: 0, y: 0 });
  const lastMousePosRef = box<{ x: number; y: number } | null>(null);
  /**
   * Where the finger and the streak last acted, consumed each step.
   *
   * They took their direction from the pointer's move between the last two
   * mouse events, and the plate steps several times a frame with no event
   * while the pointer is still: so the last move was applied again every
   * step for as long as the button was held, and a finger that had stopped
   * went on pushing the liquid. This is the move since the tool last acted.
   */
  const strokeLastRef = box<{ x: number; y: number } | null>(null);
  // The pointer's Blow's last way of travel (BlowDir), kept like its stroke.
  const blowDirRef = box<BlowDir | undefined>(undefined);
  /**
   * The pointer's Blow steps, straw and wind, and the colour the wind carried: read by `npm run tools`.
   * `directed` counts the wind steps that had a way to go (a move within BLOW_DIR_HOLD_MS) and
   * `carries` the ones whose carry ran (a fresh dye reading), so a stroke that pushed little says
   * whether the wind lost its direction or waited on readings.
   */
  const blowStepsRef = box({ straw: 0, wind: 0, carried: 0, strawFirst: 0, directed: 0, carries: 0, aired: 0 });
  const remoteHandsRef = box(createRemoteHands());
  /**
   * Every finger on the glass after the first (the phone).
   *
   * The first finger is the pointer, as it always was: `mousePosRef`, the
   * button, the stroke and the drop clock above, the magnet, the performance
   * recorder. Before this a second finger did nothing and moving it moved
   * nothing; now each one is a hand of its own, with its own place, its own
   * stroke (so a finger dragged left and one dragged right each streak their
   * own way) and its own drop clock (so each lays its first drop as it lands).
   * Keyed by the touch's identifier; emptied when the fingers leave.
   */
  const extraHandsRef = box(new Map<number, { x: number; y: number; stroke: { x: number; y: number } | null; clock: number; laid: DropLaid; magnetAt?: number; blowDir?: BlowDir }>());
  /** Which touch is the pointer, while one is. */
  const primaryTouchRef = box<number | null>(null);
  /**
   * Two fingers on the closeup, moving the camera: where they started, and
   * the zoom and aim they started from. Held until every finger is up, so
   * lifting one of the pair does not turn the other into a brush mid-pinch.
   */
  const pinchRef = box<{
    d0: number; mx0: number; my0: number; zoom0: number; aimX: number; aimY: number; sent: number;
    /** The latest span, sent on lift if the frame's throttle held it back. */
    last: { d: number; mx: number; my: number } | null;
    /** Whether the pair has moved together far enough to be a pan, not only a pinch. */
    panned: boolean;
  } | null>(null);
  const simulationTimeRef = box(0);
  /*
    When the frame before this one ran, on the show clock; NaN until the
    first frame has (frame/tick.ts reads that as "no interval yet").

    It used to start at the moment this state was made, which is before
    the page has a GPU device, compiled its pipelines or laid a plate, so
    the first frame's interval was the whole load: 15.8 s measured in a
    cloud session's software WebGPU on 2026-12-21. The step clock owed
    that as catch-up, four steps at its cap, on a plate laid in that same
    frame, and the chemistry, the wheel and the show's own clock each
    moved by 15.8 s of a show nobody saw.
  */
  const lastTimeRef = box(Number.NaN);
  /** The beat clock: kicks from the tempo, ahead of the microphone, once it has locked. */
  const beatClockRef = box(new BeatClock());
  /** The music's pace on the plate's clock (lib/tempoPace.ts), slewed, and the loudness it is taken from. */
  const tempoMulRef = box(1);
  /** When the reactions were last seeded (see the reactions' note in the loop). */
  const bzSeedAtRef = box(0);
  /** Drop sites poured by music cords this step, for Oguz-Prosperetti air entrainment (38u-13). */
  const musicDropsRef = box<{ x: number; y: number }[]>([]);
  /** The strongest air cord opening this step, handed from stepMusic to stepDish (PLAN 38x-1). */
  const musicAirRef = box<AirAt>({ drive: 0, fired: false, x: 0, y: 0, r: 0 });
  const liesSeedAtRef = box(0);
  const loudnessRef = box(0);
  /** The music's level over the last half minute, for Evolve's hands (lib/slowEvolve.ts). */
  const evolveLoudRef = box(0);
  const kickRef = box<{ kick: boolean; predicted: boolean }>({ kick: false, predicted: false });
  /** Every kick since the plate started, for a show that acts on every Nth one. */
  const kickCountRef = box(0);
  /**
   * Every kick onset the ear handed the clock, once each (`npm run kicks`,
   * and the Mac's checks, compare it with the kicks the clock fired and the
   * kicks the band played).
   */
  const heardKicksRef = box({ n: 0, lastAt: null as number | null });
  /**
   * What the music did with its chances to release air, for
   * `chromaglassDebug().musicBubbles()` (`npm run kickbubbles`): the kicks
   * that reached the decision with room on the plate, the ones that released
   * air, the releases on a held bass note, and the Audio Impact, drive and
   * Bubbles the frame itself last used (the plate's settings, which a song's
   * chorus can lift above the App's).
   */
  const musicBubblesRef = box({ chances: 0, kicks: 0, held: 0, impact: NaN, drive: NaN, amount: NaN });
  /*
    Sound learn, read by the loop through refs like every other live prop: the
    bindings change when the map does, the trigger handler on every render of
    the app, and neither is a reason to rebuild the loop.
  */
  const soundLearnRef = box(new SoundLearn());
  /*
    The song's shape, heard live (lib/songShape.ts). Fed every frame, whether
    or not anything is bound to it, so the section is known the moment a
    sequence or a binding asks. Its events go to sound learn's triggers on the
    frame they are heard, and are kept, numbered, for the app to poll.
  */
  const songShapeRef = box(new SongShape());
  /*
    The hits and the note, as something a patch can listen to
    (lib/hitSource.ts): each drum's last hit, held and let fall over a
    quarter second. Fed with the shape, read by the patch bay's fold on the
    next frame.
  */
  const hitSourceRef = box(new HitSource());
  /**
   * The melody (lib/melodyWalk.ts, PLAN 24.3-place): the walk hears every
   * reading, the drops it lets go of wait here for the next running step that
   * lays them (with the area cords'), and the line is the look's.
   */
  const melodyWalkRef = box(new MelodyWalk());
  const melodyQueueRef = box<MelodyDrop[]>([]);
  const melodyLineRef = box<MelodyLine>(melodyLine(null));
  const noteVoicesRef = box(makeNoteVoices());
  const voiceDropsRef = box<VoiceDrop[]>([]);
  const songEventsRef = box<(SongEvent & { seq: number })[]>([]);
  const songSeqRef = box(0);
  const songClockRef = box(0);
  /*
    The bar (lib/barGrid.ts): where the beats fall and which is the one,
    heard on the song shape's clock (or told by Link), so Accent the One
    weighs each kick's press by its place in the bar.
  */
  const barGridRef = box(new BarGrid());
  const accentRef = box(new Accent());
  /**
   * The plate's phrasing: what it should be doing this second.
   *
   * Stepped once a frame and read by the automation and by every solver, so
   * both plates surge together rather than each breathing to its own weather.
   */
  const phrasingRef = box(new Phrasing());
  const phraseRef = box<Phrase>({ drive: 1, gust: 0, drift: 0.5 });
  /** When the last flood pour landed, so gusts cannot stack into a wash. */
  const lastFloodRef = box(-1e9);
  /** The frame's Bubbles, patches and modulators folded in, for a pour that lands between frames. */
  const frameBubblesRef = box(0);
  /*
    The scene a running sequence is playing (`lib/scenePacing.ts`): where the
    sequencer says it should be, and where the plate has got to on its way
    there, stepped a frame at a time by `approachPace`. The activity scales the
    plate's clock (after the phrase's 2.5 s lean, not through it: see
    `paceMul`) and how often the automation acts; the dim scales the light, on
    top of the dimmer and the flash guard. Both 1 unless a sequence is pacing.
  */
  const paceTargetRef = box<PaceSample>({ ...PACE_NEUTRAL });
  const paceNowRef = box<PaceSample>({ ...PACE_NEUTRAL });
  const lastThinRef = box(-1e9);
  /*
    What the automation has actually done, for `npm run evolving`.

    Counting rather than inferring: a harness can watch the plate change and
    still not know *which* of the automation's hands changed it, and this
    repository has spent a day on checks that could not tell one cause from
    another. Two integers make the difference between "the plate moved" and
    "evolving thinned it twice and drew a finger through it once".
  */
  const autoEventsRef = box({ thinned: 0, stroked: 0, poured: 0, palettes: 0, kept: 0, rested: 0 });
  /*
    A finger the automation is drawing, over frames rather than in one.

    A gesture applied in a single frame is a stamp; the finger only reads as a
    hand because it keeps moving, which is also the only reason it moves
    liquid at all (bubbles-plan.md §H: a drag leaves a shear, a push leaves a
    gradient the projection removes). So a stroke is a small piece of state
    that advances a step a frame and then stops.
  */
  const autoStrokeRef = box<{ x: number; y: number; dx: number; dy: number; left: number } | null>(null);
  const camBassRef = box(0);     // the camera's own onset memory, per frame
  const gestureFrameRef = box(0); // throttles gesture recording to ~15 Hz
  const beadFrameRef = box(0);    // the beads' own frame clock (see the populate call)
  const dropClockRef = box(0);    // solver steps since the dropper was pressed (Drop Height lets go of drops on it)
  const dropLaidRef = box<DropLaid>(freshLaid());  // what the pointer's Drop has laid since it was pressed (DropLaid)
  const macroCamRef = box(new MacroCamera());
  const macroShotRef = box<MacroShot>({ cx: 0.5, cy: 0.5, zoom: 1, whip: 0 });
  const filmHistRef = box(new Uint32Array(FILM_BINS));
  /** Live steps a frame, counted by the refresh where the refresh allows (lib/stepClock.ts); made on the first frame. */
  const stepClockRef = box<StepClock | null>(null);
  /** The refresh stamp the last frame drew at (ms, `drawGate.lastDraw`), for the interval the step clock is given. */
  const lastStampRef = box(Number.NaN);
  /** Milliseconds the last frame spent in the solver: the catch-up cap adapts to it. */
  const simMsRef = box(0);
  /** Solver steps a second, smoothed — 60 when the show is keeping wall-clock time. */
  const stepsPerSecRef = box(60);
  /**
   * Frames the loop has been through, live or rendered: how `npm run render-app`
   * tells that the live loop is drawing again once a render hands the plate back.
   */
  const framesDrawnRef = box(0);
  /** What the catch-up rule allowed last frame, for the debug readout. */
  const catchUpRef = box(4);
  /**
   * Live frames by the steps they took: none, one, two, three or more. A
   * frame of two at sixty steps a second is the liquid stopping and then
   * jumping, the stutter `npm run stutter` counts (PLAN.md 14aa-3).
   */
  const stepFramesRef = box([0, 0, 0, 0]);
  /** Of the frames of two steps or more, those after a missed refresh (an interval over 25 ms). */
  const lateStepFramesRef = box(0);
  const gpuSupportedRef = box<boolean | null>(null);   // null = not probed yet
  const engineStatusRef = box<EngineStatus | null>(null);
  const engineStatusAtRef = box(0);
  const governorRef = box<QualityGovernor | null>(null);
  const dprRef = box(1);
  /** The mirrored display's pixel size, when one is attached. */
  const stageRef = box<{ width: number; height: number } | null>(null);
  const resizeRef = box<() => void>(() => {});
  /** Build the governor's ladder again for the stage now attached, or none (PLAN.md §14c). */
  const reladderRef = box<() => void>(() => {});
  /**
   * A song render in progress: its rate, the steps a second it holds the
   * solver to, the frame it is on, the film's size and grid. Null live, and
   * every branch that reads it leaves the live show exactly as it was.
   */
  const renderingRef = box<{
    fps: number; stepRate: number; frame: number; width: number; height: number; grid: number;
    /** Whether the checks asked for a digest of every frame (see `FrameDigest`), and the last frame's. */
    digestOn: boolean; digest: FrameDigest | null;
  } | null>(null);
  const renderApiRef = box<VisualizerRender | null>(null);
  const lastMacroOnRef = box(false);
  const filmLevelRef = box(0.3);
  const filmGainRef = box(4.5);
  const drawnRectRef = box<(() => DOMRect) | null>(null);
  /** A window point on the lead plate, in plate units, as a hand there would land (`chromaglassDebug().plateAt`). */
  const plateAtRef = box<((clientX: number, clientY: number) => { x: number; y: number }) | null>(null);
  const wallPointRef = box<((u: number, v: number, layer: number, turned: boolean, reach?: boolean) => { x: number; y: number }) | null>(null);
  /**
   * Clear the plate and lay a preset's look on it: its dye, its liquids, its
   * palette.
   *
   * Pulled out of `applyPreset` because a lost GL context needs exactly this
   * and nothing else. The registration of a user preset's dyes belongs to
   * `applyPreset` (it is what the caller is telling us); laying the plate is
   * the part that has to be repeatable from inside.
   */
  /*
    The second plate, laid the way the look lays it.

    A look that brings a second layer usually arrives with it: the settings
    that add the layer and the call that lays the plate come in the same breath,
    and the layer is only built once React has taken the new count, a moment
    after the plate was laid. Laid only when it already existed, the second
    plate came out empty whenever the look before had one layer, and stayed
    empty: the music pours into the lead plate. Fillmore after Lumia had one
    dish and an empty ring, Fillmore after Classic had two. So the layer is laid
    here and again the moment it is built.
  */
  /** The opening look was laid before the GPU solver existed and still owes it its phase. */
  const phasePendingRef = box(false);
  /**
   * The magnet, when a hand has it: where on the plate (0–1) and when it was
   * last there. The Magnet tool, the phone pad and a replay all set it; the
   * solver steps read it, and keep the magnet there after the hand lets go.
   */
  const magnetHandRef = box<{ x: number; y: number; at: number } | null>(null);
  const remoteHoldsRef = box<RemoteHoldMap>(new Map());
  /** Where the lead plate's look put its magnet last frame, to see it moved (see magnetFor). */
  const magnetLookRef = box<{ x: number; y: number } | null>(null);
  /** The magnet's own slow walk when nobody is holding it: where along its path. */
  const magnetWalkRef = box(0);
  const magnetWalkAtRef = box(0);
  /** The settings handed to the lead plate's step, with the magnet where it is now. */
  const magnetStepRef = box<Record<string, unknown>>({});
  /** What the lead plate's magnet was last given, for the harness: where, how strong, and whether a hand held it. */
  const lastMagnetRef = box<{ x: number; y: number; strength: number; height: number; radius: number; held: boolean; field: number } | null>(null);
  /** The lead solver the phase was last laid on, so a rebuilt one gets it too. */
  const phaseSolverRef = box<unknown>(null);
  /** Last frame's ferrofluid amount, to catch it being turned up mid-show. */
  const phaseAmountRef = box(0);
  const laidPresetRef = box<string | null>(null);
  /**
   * Whether the ferrofluid on the lead plate was last put there by a hand (the
   * bottle) rather than laid as the look's (layPhase). A new solver lays the
   * look's again only over the look's own: over a hand's pour it would put the
   * ring where the hand never poured (PLAN 15i). Carrying the pour across is 9w.
   */
  const phaseByHandRef = box(false);
  /** How many times the ferrofluid has been laid afresh (layPhase), for the harness: a lay clears what was there. */
  const phaseLaysRef = box(0);
  /** When a hold last told the app it brought a magnet (onMagnetInHand), on the show's clock. */
  const magnetToldRef = box(-Infinity);
  /** When a hand last laid from a magnetic bottle, and when the app was last asked to draw it, on the show's clock. */
  const ferroPouredAtRef = box(-Infinity);
  const ferroToldRef = box(-Infinity);
  /** A look handing over to the next, or a recolour (`paletteRecolour.ts` says why). */
  const handoffRef = box<Handoff | null>(null);
  /** A look being faded in by hand (`handBlend.ts`, PLAN 10-go-t). */
  const handFadeRef = box<HandFade | null>(null);
  /**
   * The live frames, and how many of them heard a reading the frame before
   * had not, for `npm run renders`: with the ear reading once a frame, nearly
   * every frame should. A plate stepping on ten readings a second (the ear's
   * React state) would hear a new one on about one frame in six.
   */
  const hearingRef = box({ frames: 0, fresh: 0, ownFrame: 0, last: null as AudioData | null });

  return {
    fluidsRef, handedRef, drainFrameRef, kaleidoPhaseRef, harmonyRef, turingClockRef,
    turingDriftRef, harmonyLockRef, presetContractRef, paletteWindowRef, journeyRef, backLookRef,
    backDyesRef, backHandoffRef, platesScratchRef, bubblesRef, bubbleDebugRef, beadsRef, rockRef,
    coverRef, dropMoveRef, lampRef, postForceRef, postTestRef, fxFrameRef, fxSeedRef, fxHoldRef, flashRef,
    flashGainRef, layer1ViewRef, externalTiltRef, handTiltRef, chemRef, roomStirRef, filmStirRef,
    lastHandsAtRef, modRef, patchRef, areaHandsRef, areaSinksRef, platesAreaRef, cordMastersRef,
    markRef, videoPourRef, pourFrameRef, inkTitleRef, videoFlowCtxRef, videoFlowRef, filmRef, filmEndedRef,
    videoPourReadsRef, injectStyleRef, plateLiquidsRef, areasRef, areaBottlesRef, areaKicksRef,
    wanderClockRef, rotationAnglesRef, spinVelRef, lastFlickRef, dishSpinRef, liquidSpinRef,
    dishAngleRef, autoSpinRef, spinHandsRef, glLostRef, livePresetRef, recoveryTriesRef,
    selfHealsRef, plateKeptRef, liquidRingRef, gridCapRef, plateTsRef, aimDragRef, aimProbeRef, isMouseDownRef,
    mousePosRef, lastMousePosRef, strokeLastRef, blowDirRef, blowStepsRef, remoteHandsRef,
    extraHandsRef, primaryTouchRef, pinchRef, simulationTimeRef, lastTimeRef, beatClockRef,
    tempoMulRef, bzSeedAtRef, musicDropsRef, musicAirRef, liesSeedAtRef, loudnessRef, evolveLoudRef, kickRef,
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
    phaseByHandRef, phaseLaysRef, magnetToldRef, ferroPouredAtRef, ferroToldRef, handoffRef, handFadeRef, hearingRef,
  };
}

/** One plate's own state, as `makeEngineState` makes it. */
export type EngineState = ReturnType<typeof makeEngineState>;

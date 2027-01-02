/**
 * What the solver's steps read and call from the component (PLAN 50c-7b),
 * in a module of its own since the step loop was split by part (50c-7c).
 *
 * `step.ts` makes the loop and each of its parts (`stepHands.ts`,
 * `stepEvolve.ts`, `stepHandover.ts`, `stepMusic.ts`, `stepDish.ts`) from the
 * one `refs` object the component hands `makeStep`, and each destructures
 * the names it reads. If the shape stayed in `step.ts` the parts would import
 * the module that imports them, so it is here, as it was written there:
 * every ref and helper under the component's own name, typed by the part
 * used where the engine may not import the owner's type (a look's handover
 * is `StepHandoff`, because `Handoff` was `components/`'s; it is
 * `engine/paletteRecolour.ts`'s since 50d-5d, and this narrower shape stays until a change, not a move, joins them).
 * One shape for all of them and not a narrower one per part: a part that
 * comes to read another ref adds it to its own destructuring and nothing
 * else changes, and the component keeps handing over one object, once per
 * effect run, as it did.
 */
import type { StageClocks } from '../../lib/stageClocks';
import type { HandTool } from '../../sim/tools';
import type { Box } from '../types';
import type { Emit } from '../inbox';
import type { HandFade } from '../handBlend';
import type { AirAt, AreaHands, AreaSink, LayOptions } from '../../lib/areaCords';
import type { BarGrid, Accent } from '../../lib/barGrid';
import type { BeadField } from '../../lib/beads';
import type { BlowDir } from '../../lib/blowAim';
import type { BubbleField } from '../../lib/bubbles';
import type { InkTitleRun } from '../../lib/inkTitleRun';
import type { MacroCamera } from '../../lib/macroCamera';
import type { MelodyDrop, MelodyLine } from '../../lib/melodyWalk';
import type { NoteVoices, VoiceDrop, VoiceTool } from '../../lib/noteVoices';
import type { Phrase } from '../../lib/phrasing';
import type { PlateArea } from '../../lib/plateAreas';
import type { RockHand, CoverGlass } from '../../lib/plateRock';
import type { DropMoveState } from '../../lib/dropMoves';
import type { RemoteHandsState } from '../../lib/remoteHands';
import type { Rng } from '../../lib/rng';
import type { RoomStir } from '../../lib/roomStir';
import type { PaceSample } from '../../lib/scenePacing';
import type { BeatClock } from '../../lib/beatClock';
import type { SongEvent, SongShape } from '../../lib/songShape';
import type { FluidSimulation } from '../../sim/fluidSimulation';
import type { LookPhase } from '../../sim/frameTypes';
import type { KeepFullState } from '../../sim/keepFull';
import type { DropLaid, RemoteHoldMap } from '../../sim/tools';
import type { VisualizerSettings, LiquidType, CordMaster } from '../../types';
import type { LogoArt } from '../../lib/logoMelt';

/** What the steps read of a look's handover (`engine/paletteRecolour.ts`'s `Handoff`, by the part used: it was components/', which the engine may not import from). */
interface StepHandoff {
  start: number; dur: number; last: number; poured: number; dosed: number;
  seeds: (Float32Array[] | null)[] | null; plates?: number; phase?: LookPhase; dyeOnly?: boolean; opened?: boolean;
}

/** What the steps read and call from the component, each under its own name there. */
export interface StepRefs {
  c01: (v: number) => number;
  fluidsRef: Box<FluidSimulation[]>;
  noise2D: (x: number, y: number) => number;
  lastSeedCount: Box<number>;
  seedCountRef: Box<number>;
  drainFrameRef: Box<number>;
  harmonyRef: Box<number[]>;
  harmonyLockRef: Box<number[] | null>;
  presetContractRef: Box<number[] | null>;
  journeyRef: Box<{ lead: number; lastAt: number; }>;
  backDyesRef: Box<{ id: string; contract: number[] | null; harmony: number[]; styles: string[]; liquids: string[]; } | null>;
  backHandoffRef: Box<{ start: number; dur: number; last: number; poured: number; seed: Float32Array[] | null; } | null>;
  platesScratchRef: Box<(VisualizerSettings | null)[]>;
  harmonyOf: (layer: number) => number[];
  stylesOf: (layer: number) => string[];
  liquidsOf: (layer: number) => string[];
  areasOf: (layer: number) => PlateArea[] | null;
  areaDyeOf: (layer: number, a: PlateArea, shift?: number, k?: number) => number;
  areaColor: (layer: number, a: PlateArea) => { r: number; g: number; b: number; };
  layAreaLiquids: (fluid: FluidSimulation, layer: number, areas: readonly PlateArea[], per: number) => void;
  pourIntoArea: (fluid: FluidSimulation, layer: number, areas: readonly PlateArea[], styles: string[]) => void;
  layMelodyDrop: (fluid: FluidSimulation, layer: number, d: MelodyDrop, line: MelodyLine, gain: number, room: number, liquid?: string | undefined, tool?: VoiceTool | undefined) => void;
  doseArea: (fluid: FluidSimulation, layer: number, a: PlateArea, x: number, y: number, strength: number) => void;
  keepFullRef: Box<KeepFullState>;
  harmonyFromContract: (contract: number[], journeyOn: boolean) => number[];
  bubblesRef: Box<BubbleField>;
  beadsRef: Box<BeadField>;
  rockRef: Box<RockHand & { lastBass: number; }>;
  coverRef: Box<CoverGlass>;
  dropMoveRef: Box<DropMoveState[]>;
  externalTiltRef: Box<{ x: number; y: number; at: number; }>;
  handTiltRef: Box<Float64Array>;
  roomStirRef: Box<RoomStir>;
  filmStirRef: Box<RoomStir>;
  areaHandsRef: Box<AreaHands>;
  areaSinksRef: Box<WeakMap<FluidSimulation, AreaSink>>;
  platesAreaRef: Box<PlateArea[]>;
  cordMastersRef: Box<Partial<Record<CordMaster, number>>>;
  layOptsRef: Box<LayOptions>;
  musicSink: (af: FluidSimulation, base: AreaSink) => AreaSink;
  inkTitleRef: Box<InkTitleRun>;
  /** The loaded logo (the Mixer's mark, Settings → Logo & Titles): what the Logo Reveal pours (PLAN 37x-12). */
  markRef: Box<(LogoArt & { dirty: boolean }) | null>;
  injectStyleRef: Box<string[]>;
  plateLiquidsRef: Box<string[]>;
  areasRef: Box<PlateArea[] | null>;
  areaKicksRef: Box<number>;
  rotationAnglesRef: Box<number[]>;
  livePresetRef: Box<string>;
  handoffRef: Box<StepHandoff | null>;
  handFadeRef: Box<HandFade | null>;
  settingsRef: Box<VisualizerSettings>;
  selectedLiquidRef: Box<LiquidType | undefined>;
  activeLayerRef: Box<number>;
  activeToolRef: Box<HandTool>;
  toolAmountRef: Box<number>;
  isAutomatedRef: Box<boolean>;
  isActiveRef: Box<boolean>;
  isMouseDownRef: Box<boolean>;
  mousePosRef: Box<{ x: number; y: number; }>;
  lastMousePosRef: Box<{ x: number; y: number; } | null>;
  strokeLastRef: Box<{ x: number; y: number; } | null>;
  blowDirRef: Box<BlowDir | undefined>;
  blowStepsRef: Box<{ straw: number; wind: number; carried: number; strawFirst: number; directed: number; carries: number; aired: number; }>;
  remoteHandsRef: Box<RemoteHandsState>;
  extraHandsRef: Box<Map<number, { x: number; y: number; stroke: { x: number; y: number; } | null; clock: number; laid: DropLaid; magnetAt?: number | undefined; blowDir?: BlowDir | undefined; }>>;
  evolveLoudRef: Box<number>;
  kickRef: Box<{ kick: boolean; predicted: boolean; }>;
  /** The beat clock, for the kick it holds for the plate's next step (`plate`, lib/plateKick.ts, PLAN 30a-3). */
  beatClockRef: Box<BeatClock>;
  musicBubblesRef: Box<{ chances: number; kicks: number; held: number; impact: number; drive: number; amount: number; }>;
  musicDropsRef: Box<{ x: number; y: number; }[]>;
  musicAirRef: Box<AirAt>;
  songShapeRef: Box<SongShape>;
  songEventsRef: Box<(SongEvent & { seq: number })[]>;
  melodyQueueRef: Box<MelodyDrop[]>;
  melodyLineRef: Box<MelodyLine>;
  noteVoicesRef: Box<NoteVoices>;
  voiceDropsRef: Box<VoiceDrop[]>;
  songClockRef: Box<number>;
  barGridRef: Box<BarGrid>;
  accentRef: Box<Accent>;
  phraseRef: Box<Phrase>;
  lastFloodRef: Box<number>;
  floodPour: (gust: number, energy: number, bubbles: number, dice: Rng, colourDice?: Rng | undefined) => void;
  paceNowRef: Box<PaceSample>;
  lastThinRef: Box<number>;
  autoEventsRef: Box<{ thinned: number; stroked: number; poured: number; palettes: number; kept: number; rested: number; }>;
  autoStrokeRef: Box<{ x: number; y: number; dx: number; dy: number; left: number; } | null>;
  /** The engine's voice back to its host (`inbox.ts`): a painting hand is a `manualGesture` event, for the performance recorder. */
  emit: Emit;
  gestureFrameRef: Box<number>;
  beadFrameRef: Box<number>;
  dropClockRef: Box<number>;
  dropLaidRef: Box<DropLaid>;
  macroCamRef: Box<MacroCamera>;
  simMsRef: Box<number>;
  magnetHandRef: Box<{ x: number; y: number; at: number; } | null>;
  remoteHoldsRef: Box<RemoteHoldMap>;
  layPhaseRef: Box<(presetId?: string, amt?: number, scale?: number) => void>;
  handPoursFerro: (af: FluidSimulation) => void;
  /** The stage clocks: the fire under the dish is walked there and warms the liquid here (`firelight.ts`). */
  clocks: StageClocks;
}

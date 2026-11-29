/**
 * The steps: everything the frame does to the fields between reading the
 * frame's inputs and drawing what the solver left (PLAN 50c-7b, the frame's
 * second stage into the engine, and the first out of React).
 *
 * Moved verbatim from `components/LiquidVisualizer.tsx`, where it was the
 * `for (let simStep = 0; simStep < simSteps; simStep++)` loop in the middle
 * of `renderFrame`: a thousand lines run once per solver step, so one to
 * three times a frame at sixty steps a second and more at a hundred and
 * twenty. Each pass is the ink title's wash, the room's and the film's stirs,
 * a look's handover, the tools in the hand (the dropper and its drops, the
 * straw, the spray, the press, the magnet, the spin), the remote and extra
 * hands, the music's hands (its pours, kicks, bubbles, melody and voices),
 * Evolve's floods, the rock and the cover glass, the beads and the bubbles,
 * the regulator that keeps the plate full, and then each layer's own
 * `step`. It goes before the rest of the frame because the per-step amounts
 * the loop owes (46e-7: what a tool lays and what the dice draw, per second
 * and not per step, now that a step can be a hundred-and-twentieth) are
 * written here, and that change should be made to a module that holds the
 * loop and nothing else, not to a 300 KB component.
 *
 * The text changes, and only these: the loop is eight spaces in from
 * `renderFrame`'s body there and four here, so each line moved four to the
 * left; it is now the body of the arrow `makeStep` returns. Nothing inside
 * it was renamed, copied or reordered. What it read from the component
 * comes in `refs` under the component's own names (89 refs and helpers, and
 * `c01`), destructured once when the step is made; what it read from
 * `renderFrame` (the frame's settings, sound, patch bay, step rate, the
 * room's and the film's readings, the magnet's walk and the clocks) comes in
 * as the arrow's fifteen arguments, in the order they are listed. The loop
 * wrote none of `renderFrame`'s own `let`s and has no `return`, `break` or
 * `continue` that leaves it, which is what let it move as a function with
 * nothing handed back. Two types are written by the part used, because the
 * engine may not import from `components/` or `hooks/`: a look's handover
 * (`StepHandoff`) and the frame's sound (`{ bass }`).
 *
 * Frame-path cost: one call a frame with fifteen arguments, no object. The
 * refs are destructured where `makeStep` is called, once per effect run, so
 * inside the loop each is the same local it was in the effect's closure. A
 * per-frame object of the arguments was the obvious shape and is what was
 * not done: it would be sixty allocations a second for a show that runs for
 * hours (`.claude/rules/gpu.md`, no ceremony in the frame).
 */
import type { Box } from '../types';
import { harmonyColor, pickHarmony, PALETTE_RGB } from '../../constants';
import { thinGapViscosity, THIN_GAP_THICKNESS } from '../../gpu/fluid';
import { musicDyeIn, plateArea, type AreaHands, type AreaSink, type LayOptions } from '../../lib/areaCords';
import type { BarGrid, Accent } from '../../lib/barGrid';
import type { BeadField } from '../../lib/beads';
import { type BlowDir, blowStep, BLOW_LEASH, blowAim, blowGoing, blowHeld } from '../../lib/blowAim';
import { strawFlow } from '../../lib/breath';
import type { BubbleField } from '../../lib/bubbles';
import { lookTarget as dyeLookTarget } from '../../lib/dyeTarget';
import { BLOW_RADIUS, BLOW_STRENGTH } from '../../lib/handCarry';
import { stepHandTilt, tipPlate } from '../../lib/handTilt';
import { stepInkTitle, type InkTitleRun } from '../../lib/inkTitleRun';
import { pourTint, laidColour } from '../../lib/liquidColour';
import type { MacroCamera } from '../../lib/macroCamera';
import type { MelodyDrop, MelodyLine } from '../../lib/melodyWalk';
import type { NoteVoices, VoiceDrop, VoiceTool } from '../../lib/noteVoices';
import type { Phrase } from '../../lib/phrasing';
import { pickArea, pointInArea, plateAreas, areaForBand, type PlateArea } from '../../lib/plateAreas';
import { kickRock, stepRock, rockSwing, swayAt, rockPast, HOLD_TILT, stepCover, plateSin, coverDrag, coverRoom, type RockHand, type CoverGlass } from '../../lib/plateRock';
import { smoothPointerFinger, stepRemoteHands, type RemoteHandsState } from '../../lib/remoteHands';
import type { Rng } from '../../lib/rng';
import type { RoomStir } from '../../lib/roomStir';
import { cordReading, type PatchBay, type PatchContext } from '../../lib/sceneMap';
import type { PaceSample } from '../../lib/scenePacing';
import type { SceneReading } from '../../lib/sceneSense';
import { showNow } from '../../lib/showClock';
import type { SongShape } from '../../lib/songShape';
import { kickPress, kickDepth } from '../../lib/squish';
import { stepPlateBeads } from '../../sim/beadStep';
import { GRID_SIZE, GRID_SCALE } from '../../sim/constants';
import { DICE } from '../../sim/dice';
import { dropBottle, layStream } from '../../sim/dropSplash';
import type { FluidSimulation } from '../../sim/fluidSimulation';
import type { LookPhase } from '../../sim/frameTypes';
import { hueJourneyTurns } from '../../sim/hueJourney';
import { stepKeepFull, type KeepFullState } from '../../sim/keepFull';
import { stepMelodyAndVoices } from '../../sim/noteVoicesStep';
import { stepPump } from '../../sim/pump';
import { handPress } from '../../sim/pressLay';
import { stepPlateBubbles, syncBubblesGpu } from '../../sim/speciesPoll';
import { EVOLVE_FLOODS, HANDOFF_KEEP, HANDOFF_POURS } from '../../sim/stepping';
import { freshLaid, type DropLaid, syncBoilHolds, LAYING_TOOLS, bottleDye, layBottle, bottleReach, DROP_EVERY, doseLiquid, areaSink, kickCenter, type RemoteHoldMap } from '../../sim/tools';
import type { VisualizerSettings, LiquidType, CordMaster } from '../../types';

/** What the steps read of a look's handover (`components/paletteRecolour.ts`'s `Handoff`, by the part used: the engine may not import from components/). */
interface StepHandoff {
  start: number; dur: number; last: number; poured: number; dosed: number;
  seeds: (Float32Array[] | null)[] | null; plates?: number; phase?: LookPhase; dyeOnly?: boolean;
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
  injectStyleRef: Box<string[]>;
  plateLiquidsRef: Box<string[]>;
  areasRef: Box<PlateArea[] | null>;
  areaKicksRef: Box<number>;
  rotationAnglesRef: Box<number[]>;
  livePresetRef: Box<string>;
  handoffRef: Box<StepHandoff | null>;
  settingsRef: Box<VisualizerSettings>;
  selectedLiquidRef: Box<LiquidType | undefined>;
  activeLayerRef: Box<number>;
  activeToolRef: Box<"dropper" | "blow" | "spray" | "splatter" | "pour" | "streak" | "press" | "finger" | "magnet" | "spin">;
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
  musicBubblesRef: Box<{ chances: number; kicks: number; held: number; impact: number; drive: number; amount: number; }>;
  songShapeRef: Box<SongShape>;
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
  autoEventsRef: Box<{ thinned: number; stroked: number; poured: number; palettes: number; kept: number; }>;
  autoStrokeRef: Box<{ x: number; y: number; dx: number; dy: number; left: number; } | null>;
  onManualGestureRef: Box<((g: { tool: string; x: number; y: number; dx?: number | undefined; dy?: number | undefined; color?: string | undefined; clear?: boolean | undefined; }) => void) | undefined>;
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
}

/**
 * The solver's steps for one frame: made once per effect run, called every
 * frame where the loop was, with the frame's own values as its arguments.
 */
export function makeStep(refs: StepRefs) {
  const {
    c01, fluidsRef, noise2D, lastSeedCount, seedCountRef, drainFrameRef, harmonyRef,
    harmonyLockRef, presetContractRef, journeyRef, backDyesRef, backHandoffRef, harmonyOf,
    stylesOf, liquidsOf, areasOf, areaDyeOf, areaColor, layAreaLiquids, pourIntoArea,
    layMelodyDrop, doseArea, keepFullRef, harmonyFromContract, bubblesRef, beadsRef, rockRef,
    coverRef, externalTiltRef, handTiltRef, roomStirRef, filmStirRef, areaHandsRef, areaSinksRef,
    platesAreaRef, cordMastersRef, layOptsRef, musicSink, inkTitleRef, injectStyleRef,
    plateLiquidsRef, areasRef, areaKicksRef, rotationAnglesRef, livePresetRef, handoffRef,
    settingsRef, selectedLiquidRef, activeLayerRef, activeToolRef, toolAmountRef, isAutomatedRef,
    isActiveRef, isMouseDownRef, mousePosRef, lastMousePosRef, strokeLastRef, blowDirRef,
    blowStepsRef, remoteHandsRef, extraHandsRef, evolveLoudRef, kickRef, musicBubblesRef,
    songShapeRef, melodyQueueRef, melodyLineRef, noteVoicesRef, voiceDropsRef, songClockRef,
    barGridRef, accentRef, phraseRef, lastFloodRef, floodPour, paceNowRef, lastThinRef,
    autoEventsRef, autoStrokeRef, onManualGestureRef, gestureFrameRef, beadFrameRef, dropClockRef,
    dropLaidRef, macroCamRef, simMsRef, magnetHandRef, remoteHoldsRef, layPhaseRef, handPoursFerro
  } = refs;
  return (
    simSteps: number, simStepS: number, stepRate: number, time: number, now: number,
    currentSettings: VisualizerSettings,
    // The audio hook's `AudioData`, by the part the steps read (the engine may not import from hooks/).
    currentAudioData: { bass: number } | null,
    patch: PatchBay, patchCtx: PatchContext, patchNow: number,
    magnetFor: <T extends Partial<VisualizerSettings>>(look: T) => T,
    roomDrive: number, roomReading: SceneReading | null, filmDrive: number, filmReading: SceneReading | null,
  ): void => {
    for (let simStep = 0; simStep < simSteps; simStep++) {
      // A title poured as ink, then its wash, on the lead plate (PLAN 37x-10).
      stepInkTitle(inkTitleRef.current, fluidsRef.current[0], currentSettings, simStepS, presetContractRef.current ?? harmonyRef.current, rotationAnglesRef.current[0] ?? 0);
      // The room stirs the lead plate: it is ambient, not a tool, so it
      // goes where the show is rather than onto whichever layer happens to
      // be selected.
      if (roomReading || filmReading) {
        const lead = fluidsRef.current[0];
        if (lead) {
          // Both, if both are asked for. They are separate fields with
          // separate baselines and the per-cell cap is per stir, so two
          // sources can add more than one — which is the point of turning
          // the second one up.
          if (roomReading) roomStirRef.current.apply(lead.vx, lead.vy, GRID_SIZE, roomReading, roomDrive, simStepS);
          if (filmReading) filmStirRef.current.apply(lead.vx, lead.vy, GRID_SIZE, filmReading, filmDrive, simStepS);
          lead.markDirty();
        }
      }

      // ── Manual injection ───────────────────────────────────
      /*
        The dropper's clock: the steps a hand has held it, 0 on the step
        it lands (so every press lets go of a drop at once) and counted up
        after each step it is held, below.

        It was counted up here, before the hands, and only "if this is not
        a frame's first step, or the clock has already started", so that
        a press's first step read 0. But a frame that runs one step has no
        other step, so a clock still at 0 stayed at 0 for as long as the
        frames ran one step each, which is every frame of a plate stepping
        at the display's own rate: a held Drop with Drop Height up let go
        of a splashing drop on every step instead of every tenth, until the
        first frame that happened to owe two. Counted after use, the first
        step is 0 and the next is 1 whatever the frames do.
      */
      if (!isMouseDownRef.current) {
        dropClockRef.current = 0; strokeLastRef.current = null; blowDirRef.current = undefined;
        if (dropLaidRef.current.steps > 0) dropLaidRef.current = freshLaid();
      }
      /*
        Every hand on the glass: the pointer, then each other finger on a
        touch screen (extraHandsRef). The same tool at the same Amount for
        all of them, each at its own place with its own stroke and its own
        drop clock, which is what three fingers on a real dish do. The
        pointer's stroke is written back to its ref for the next step; the
        other fingers' live in their own entries.
      */
      type Hand = { x: number; y: number; stroke: { x: number; y: number } | null; clock: number; laid: DropLaid; magnetAt?: number; blowDir?: BlowDir };
      const hands: { hand: Hand; primary: boolean }[] = [];
      if (isMouseDownRef.current) hands.push({ hand: { ...mousePosRef.current, stroke: strokeLastRef.current, clock: dropClockRef.current, laid: dropLaidRef.current, blowDir: blowDirRef.current }, primary: true });
      for (const h of extraHandsRef.current.values()) hands.push({ hand: h, primary: false });
      syncBoilHolds(fluidsRef.current, activeLayerRef.current, drainFrameRef.current, hands, remoteHoldsRef.current);
      for (const f of fluidsRef.current) f?.markHand();
      for (const { hand, primary } of hands) {
        /*
          Nothing is laid while the plate drains. But a magnet lays
          nothing: it is where the hand holds it, and the drain does not
          take it out of the hand. Breaking before it, a hold during the
          drain never reached magnetFor (below), so the look was never
          given its magnet and let go of there was none (PLAN.md 9s, left
          open by #227).
        */
        if (drainFrameRef.current !== 0) {
          // On the plate only, as below, and each finger as below too.
          const on = hand.x > 0 && hand.x < GRID_SIZE - 1 && hand.y > 0 && hand.y < GRID_SIZE - 1;
          if (!on || activeToolRef.current !== 'magnet' || !fluidsRef.current[activeLayerRef.current]) continue;
          if (primary) magnetHandRef.current = { x: hand.x / GRID_SIZE, y: hand.y / GRID_SIZE, at: showNow() };
          else hand.magnetAt = showNow();
          continue;
        }
        const { x, y } = hand;
        const af = fluidsRef.current[activeLayerRef.current];
        if (af && x > 0 && x < GRID_SIZE - 1 && y > 0 && y < GRID_SIZE - 1) {
          const tool = activeToolRef.current;
          // The Spin tool turns the dish (the pointer handlers and the
          // frame's flywheel); it lays, presses and stirs nothing.
          if (tool === 'spin') continue;
          const liq = selectedLiquidRef.current;
          if (LAYING_TOOLS.has(tool) && (liq?.behaviour?.magnetic ?? 0) > 0) handPoursFerro(af);
          const strokeFrom = hand.stroke ?? { x, y };
          const strokeDx = x - strokeFrom.x, strokeDy = y - strokeFrom.y;
          hand.stroke = { x, y };
          // The liquid's own colour through any dye in it; a clear liquid with none lays no colour (lib/liquidColour.ts).
          const poured = pourTint(liq);
          const rgb = poured.rgb;
          const heat = liq?.heatAmount ?? 0.05;
          // The Amount set for this tool (1 is what it always did).
          const kRaw = toolAmountRef.current;
          const k = kRaw * kRaw;
          // Its square root for a push and a reach: twice the dye is not twice the shove, and a drop with twice the dye in it covers twice the area.
          const kSoft = Math.sqrt(k);
          /*
            Liquid laid on the lead plate takes the pocket it lands on
            (PLAN 38b): a drop falling on a bubble fills it. That is all
            the hand does to the bubbles and the beads directly.

            It used to shove them as well: every bubble within a few cells
            of the pointer got a kick of velocity of its own (40 for a blow
            or a press, 22 for dye), and the beads under any tool were
            pushed out from the pointer every third frame, whatever the
            liquid round them was doing. On a real plate nothing touches a
            bead but the liquid it sits in, so a bead that moved while the
            liquid stood still was the hand reaching through the glass.
            Now each tool forces the liquid (the press closes the gap, the
            finger drags the film, the blow is wind on the surface, a pour
            brings volume) and the bubbles and beads ride that flow in
            their own `step`, at the speed a drop or a pocket really moves
            in a Hele-Shaw cell (PLAN 15g-17).
          */
          if (activeLayerRef.current === 0 && (currentSettings.bubbles ?? 0) > 0 && LAYING_TOOLS.has(tool)) {
            bubblesRef.current.engulf(x, y, (tool === 'spray' ? 6 : 3) * kSoft * GRID_SCALE);
          }

          // Feed the performance recorder (~15 Hz while painting)
          if (primary && onManualGestureRef.current && gestureFrameRef.current++ % 4 === 0) {
            const gmx = mousePosRef.current.x - (lastMousePosRef.current?.x ?? x);
            const gmy = mousePosRef.current.y - (lastMousePosRef.current?.y ?? y);
            const gLen = Math.sqrt(gmx * gmx + gmy * gmy) || 1;
            onManualGestureRef.current({
              tool,
              x: x / GRID_SIZE,
              y: y / GRID_SIZE,
              dx: gmx / gLen,
              dy: gmy / gLen,
              // What was laid, not the bottle's dye (laidColour), so a take plays back as performed.
              ...(tool === 'blow' || tool === 'press' ? {} : laidColour(liq)),
            });
          }

          if (tool === 'magnet') {
            /*
              Nothing is laid: the magnet goes where the hand is. On a
              touch screen every finger holds one (up to four), which is
              what a hand does with a few small magnets under a dish:
              each stands its own hedgehog of spikes and the pool between
              them is pulled apart into fingers. The first finger's is the
              magnet the rest of the show knows (magnetFor, the harness);
              the others are noted on their own hands and go to the solver
              with it.
            */
            if (primary) magnetHandRef.current = { x: x / GRID_SIZE, y: y / GRID_SIZE, at: showNow() };
            else hand.magnetAt = showNow();
          } else if (tool === 'press') {
            // A hand on the top glass, its rate laid as this step's share (PLAN 18a-5).
            handPress(af, x, y, k, currentSettings.fingering ?? 0, simStepS, GRID_SCALE);

            /*
              That is the whole press. It used to add a twist on top: a
              ring of rotational velocity across the 30-cell disc, 40 x
              the press a cell at its middle, "the Photoscope's slides
              turned against each other". But a palm pressed straight down
              does not turn the glass, and on a thin gap a press closing
              the gap can only drive the liquid outward (the squish above
              and the solver's own pressure): the swirl was most of what a
              press did to the plate, and it made a squeeze look like a
              stir (PLAN 15g-18). A turned slide is a gesture of its own,
              and if it comes back it comes back as a tool that turns.
            */
          } else if (tool === 'blow') {
            /*
              A press held and never moved, on the lead plate, is a
              straw: one round bubble on the end of it, growing while
              the breath goes on (bubbles.ts, blow). A hand that has
              moved is the wind, a jet along the surface the way the
              hand has come (lib/blowAim.ts; lib/breath.ts),
              for as long as it is down. One straw (bubbles.ts keeps a
              single straw bubble), so the first finger blows it.
            */
            const now = performance.now();
            const dir = hand.blowDir = blowStep(hand.blowDir, x, y, strokeDx, strokeDy, now, simStep === 0, BLOW_LEASH * GRID_SCALE);
            const aim = blowAim(dir, now, af.thinGap);
            // The ferrofluid, straw or wind (PLAN.md §9n): along the hand's way while the wind has one (and for the hold's moment after, off a thin gap), a hole under a breath with none.
            const way = aim || blowGoing(dir, now);
            af.blowPhase(x, y, BLOW_RADIUS, BLOW_STRENGTH * k, way ? dir.x : 0, way ? dir.y : 0);
            if (activeLayerRef.current === 0 && primary && blowHeld(dir, now)) {
              // A volume a second through the straw, as the breath's speed (lib/breath.ts, strawFlow), not its stress.
              bubblesRef.current.blow(x, y, simStepS, strawFlow(k));
              blowStepsRef.current.straw++;
              // Before the hand's first move: a press held (tools.mjs).
              blowStepsRef.current.strawFirst++;
            } else {
              /*
                The wind. On a thin gap it is the breath's air on the
                film, whose flow takes the colour, the oil and the
                ferrofluid (PLAN.md §15g), and it lays no bubbles: air
                over a film this thin pushes it aside and folds none in
                (lib/breath.ts). With no way to blow (a press not yet
                the straw, a second finger held still) it is a puff,
                which on a thin gap waits on the jet's dimple (15g-2).
              */
              const carried = aim || !af.thinGap ? af.blowWind(x, y, BLOW_RADIUS, BLOW_STRENGTH * k, aim ? dir.x : 0, aim ? dir.y : 0) : 0;
              blowStepsRef.current.carried += carried;
              blowStepsRef.current.wind++;
              if (aim) blowStepsRef.current.directed++;
              if (carried > 0) blowStepsRef.current.carries++;
              if (af.lastBlowAired) blowStepsRef.current.aired++;
            }

          } else if (tool === 'finger') {
            // Moving pointer finger carried smoothly between events (lib/remoteHands.ts).
            smoothPointerFinger(remoteHandsRef.current, af, primary ? mousePosRef : hand, x, y, k, strokeDx, strokeDy, simStepS);

          } else if (tool === 'spray') {
            // Wide cone of fine mist — many small random particles in a radius
            const sprayR = 10 * GRID_SCALE * kSoft;
            const tint = bottleDye(liq) * poured.dose;
            for (let p = 0; p < 12; p++) {
              const angle = DICE.hands.angle();
              const dist = DICE.hands.float() * sprayR;
              const px = Math.floor(x + Math.cos(angle) * dist);
              const py = Math.floor(y + Math.sin(angle) * dist);
              if (px < 1 || px >= GRID_SIZE - 1 || py < 1 || py >= GRID_SIZE - 1) continue;
              const w = (1 - dist / sprayR) * 0.4 * k;
              af.addDensity(px, py, w * tint, rgb.r, rgb.g, rgb.b);
              if (heat > 0) af.addTemp(px, py, heat * w * 0.3);
              // The liquid too, at the first point of the mist a step: one
              // deposit a step, as a held Dropper makes (see layBottle).
              if (p === 0) layBottle(af, px, py, bottleReach(liq, 1.5 * GRID_SCALE), liq, 1 - dist / sprayR);
            }

          } else if (tool === 'splatter') {
            // Fling droplets outward from cursor — random sizes, random directions
            // More droplets, not bigger ones, for a heavier hand.
            const flings = Math.max(1, Math.round(5 * k));
            const tint = bottleDye(liq) * poured.dose;
            for (let p = 0; p < flings; p++) {
              const angle = DICE.hands.angle();
              const flingDist = (3 + DICE.hands.float() * 15) * GRID_SCALE;
              const px = Math.floor(x + Math.cos(angle) * flingDist);
              const py = Math.floor(y + Math.sin(angle) * flingDist);
              if (px < 2 || px >= GRID_SIZE - 2 || py < 2 || py >= GRID_SIZE - 2) continue;
              const dropR = Math.round((1 + DICE.hands.int(3)) * GRID_SCALE);
              const amt = 1.0 + DICE.hands.float() * 1.5;
              for (let ddy = -dropR; ddy <= dropR; ddy++) {
                for (let ddx = -dropR; ddx <= dropR; ddx++) {
                  const dd = Math.sqrt(ddx * ddx + ddy * ddy);
                  if (dd > dropR) continue;
                  const nx = px + ddx, ny = py + ddy;
                  if (nx < 1 || nx >= GRID_SIZE - 1 || ny < 1 || ny >= GRID_SIZE - 1) continue;
                  const w = (1 - dd / dropR);
                  af.addDensity(nx, ny, amt * w * tint, rgb.r, rgb.g, rgb.b);
                }
              }
              // The first droplet a step is the liquid as well as its colour.
              if (p === 0) layBottle(af, px, py, bottleReach(liq, dropR), liq, k);
              // Fling velocity outward
              af.addVelocity(px, py, Math.cos(angle) * 0.5 * kSoft, Math.sin(angle) * 0.5 * kSoft);
            }

          } else if (tool === 'pour') {
            // Heavy thick stream — wide, dense, with downward velocity
            const pourR = Math.max(1, Math.round(4 * GRID_SCALE * kSoft));
            const amt = 2.0 * k * bottleDye(liq) * poured.dose;
            for (let ddy = -pourR; ddy <= pourR; ddy++) {
              for (let ddx = -pourR; ddx <= pourR; ddx++) {
                const dd = Math.sqrt(ddx * ddx + ddy * ddy);
                if (dd > pourR) continue;
                const nx = x + ddx, ny = y + ddy;
                if (nx < 1 || nx >= GRID_SIZE - 1 || ny < 1 || ny >= GRID_SIZE - 1) continue;
                const w = (1 - dd / pourR) ** 1.5;
                af.addDensity(nx, ny, amt * w, rgb.r, rgb.g, rgb.b);
                /*
                  Spreading from where it lands. This pushed toward the
                  plate's +y as "downward gravity", but the camera looks
                  straight down: a stream poured from above lands and
                  runs outward, and any downhill is Gravity's, not the
                  pour's.
                */
                if (dd > 0) af.addVelocity(nx, ny, ddx / dd * 0.12 * w * kSoft, ddy / dd * 0.12 * w * kSoft);
                if (heat > 0) af.addTemp(nx, ny, heat * w);
              }
            }
            // The stream is the liquid, on the disc it lands on, as a held Dropper's is.
            layBottle(af, x, y, bottleReach(liq, pourR), liq, k);

          } else if (tool === 'streak') {
            // Thin high-velocity smear along mouse movement direction
            const mvx = strokeDx, mvy = strokeDy;
            const mvLen = Math.sqrt(mvx * mvx + mvy * mvy) || 1;
            const streakLen = Math.min(12 * GRID_SCALE, Math.max(3, mvLen * 2));
            const nx_dir = mvx / mvLen, ny_dir = mvy / mvLen;
            const tint = bottleDye(liq) * poured.dose;
            for (let t = -streakLen; t <= streakLen; t += 0.8) {
              const sx = Math.floor(x + nx_dir * t);
              const sy = Math.floor(y + ny_dir * t);
              if (sx < 1 || sx >= GRID_SIZE - 1 || sy < 1 || sy >= GRID_SIZE - 1) continue;
              const w = 1.0 - Math.abs(t) / streakLen;
              af.addDensity(sx, sy, 0.6 * w * k * tint, rgb.r, rgb.g, rgb.b);
              af.addVelocity(sx, sy, nx_dir * 0.3 * w * kSoft, ny_dir * 0.3 * w * kSoft);
            }
            // The liquid under the middle of the smear: the hand moves every
            // step, so the discs it leaves are the stroke.
            layBottle(af, x, y, bottleReach(liq, 2 * GRID_SCALE), liq, k);

          } else if ((currentSettings.dropHeight ?? 0) > 0.02) {
            // Held above the plate the dropper lets go of drops, not a
            // stream: one as the press lands, then one every DROP_EVERY
            // steps, each with the dye the stream would have laid, landing
            // from the height (sim/dropSplash.ts).
            hand.laid.steps++;
            if (hand.clock % DROP_EVERY === 0) {
              const amt = (liq?.injectAmount ?? 0.8) * DROP_EVERY * k;
              hand.laid.drops++;
              hand.laid.dye += amt * poured.dose;
              dropBottle(af, x, y, amt, rgb.r, rgb.g, rgb.b, poured.dose, liq?.behaviour, Math.round((liq?.injectRadius ?? 3) * GRID_SCALE), k, DROP_EVERY * af.dtSeconds);
              if (heat > 0) af.addTemp(x, y, heat * 2);
            }
          } else {
            // dropper (default). Wider as well as denser: a held drop fills
            // to the plate's density ceiling in its middle, so a drop with
            // more in it spreads further. On a thin gap its colour comes
            // in with its volume (sim/dropSplash.ts, layStream), and the
            // properties of soap, milk or glycerine on the same disc.
            const r = Math.max(1, Math.round((liq?.injectRadius ?? 3) * GRID_SCALE * kSoft));
            const amt = (liq?.injectAmount ?? 0.8) * k * poured.dose;
            hand.laid.steps++;
            hand.laid.dye += layStream(af, x, y, r, amt, poured.dose * (liq?.injectAmount ?? 0.8) / 0.8, rgb.r, rgb.g, rgb.b, heat, liq?.behaviour, k);
          }
        }
        // Counted after the step it was read on (see the clock above).
        hand.clock++;
        if (primary) { strokeLastRef.current = hand.stroke; blowDirRef.current = hand.blowDir; dropClockRef.current = hand.clock; }
      }
      fluidsRef.current.forEach((f, li) => {
        if (!f) return;
        stepRemoteHands(remoteHandsRef.current, li, simStepS, f, li === 0 ? bubblesRef.current : null, simStep === 0, GRID_SCALE);
        f.bankHand();
      });

      // ── Automation logic ───────────────────────────────────
      if (isAutomatedRef.current && isActiveRef.current && drainFrameRef.current === 0) {
        const rate = Math.max(0, Math.min(3, currentSettings.automateRate ?? 0.12));
        /*
          What the hands hear: the song over the last half minute, and its
          section. Not the frame's energy, treble and spectral centroid,
          which they used to read for every drop: the size of a drop, the
          heat under it and whether it was a drop or a puff of air all
          followed the moment, and the owner saw Evolve "directly reacting
          to frequency and bouncing around" (2026-10-11). The kick and the
          bands still reach the plate through the look's own sound
          settings; Evolve is the slow hand, and now it is only that.

          A build reaches for the air more (a riser is a held breath) and a
          little more often; a breakdown leaves the dish alone more.
        */
        const energy = evolveLoudRef.current;
        const section = songShapeRef.current.now.section;
        const sectionRate = section === 'breakdown' ? 0.5 : section === 'build' ? 1.25 : 1;
        const airShare = section === 'build' ? 0.45 : 0.25;

        /*
          The rate scales everything: at the default it is one small drop
          or a soft breath every seven seconds or so, quickening a little
          with the music; at full, about one a second. Evolve is a
          slow drift by design — it used to be a drop or a blow every
          second at the default and a frenzy at full, with floods and the
          music's reactions doubled, and it read as fast, massive changes.

          The phrase is what gives it shape. Without it this is a Poisson
          process at a fixed rate, which means impulses arrive
          independently and the amount of them over any minute is the same
          as over any other — the plate is equally busy for as long as it
          is on. The phrase's drive bunches them into gusts with quiet
          between, which is what a dish being worked on actually looks
          like: a pour, then twenty seconds of watching it spread, then a
          press. At surge 0 the drive is 1 and this is the old behaviour
          exactly.
        */
        const ph = phraseRef.current;

        /*
          A gust does something, rather than doing more of the same.

          The first version of the phrasing only scaled the trickle — how
          often a drop lands and how big it is — and measured as changing
          nothing at all: the same frame-to-frame motion as with it
          switched off, at every lag from one second to fourteen. The
          reason is in `phrasing.ts`: a plate already covered in churning
          dye has a motion floor that swamps any modulation of small events
          on top of it. Filmed liquid gets its dynamics from whole-frame
          events, and from a dish that is often mostly still.

          So the peak of a gust pours. A wide, soft flood across a good
          share of the plate in one colour, which is the one thing here
          that changes the whole frame at once — and it is rare, because
          the rest between them is half of what makes it read.
        */
        // 0.45, not 0.82: the gust handed over here is already scaled by
        // surge, so a threshold near the top made the pour fire only above
        // surge 0.82 — nothing at the default of 0.55, and the feature was
        // a switch disguised as a dial. At 0.45 a quiet look still never
        // pours (its gust cannot reach it), the middle pours now and then,
        // and a loud one pours often, which is what the dial was for. The
        // size and the force still ride the gust, so a bigger surge is
        // also a bigger pour.
        /*
          Evolve is subtle now (the owner's call, after watching it: "fast
          changes that are massive on the screen"). A flood a third of the
          plate across is the opposite of subtle, so evolve no longer pours
          one; the plate is left to change the way a dish left on the
          projector does — slowly, in small places. `EVOLVE_FLOODS` brings
          it back.
        */
        if (EVOLVE_FLOODS && ph.gust > 0.45 && now - lastFloodRef.current > 4.5 && DICE.evolve.float() < 0.06) {
          lastFloodRef.current = now;
          autoEventsRef.current.poured++;
          floodPour(ph.gust, energy, currentSettings.bubbles ?? 0, DICE.evolve);
        }

        // About one small event every seven seconds at the default rate,
        // about one a second at full — against two or three a
        // second before, each of them large.
        // A paced scene's rests are rests for the automation's hands too.
        if (DICE.evolve.float() < rate * (0.012 + energy * 0.03) * sectionRate * ph.drive * paceNowRef.current.activity) {
          const af = DICE.evolve.pick(fluidsRef.current);
          if (af) {
            // A look built on areas tends them: the drop lands in one of
            // its areas (the bigger the area, the more often), in that
            // area's dye, with that area's liquid. Otherwise anywhere.
            const evolveAreas = areasOf(fluidsRef.current.indexOf(af));
            const area = evolveAreas ? pickArea(evolveAreas, DICE.evolve) : null;
            const at = area ? pointInArea(area, GRID_SIZE, DICE.evolve) : null;
            const rx = at ? Math.floor(at.x) : DICE.evolve.int(GRID_SIZE - 20) + 10;
            const ry = at ? Math.floor(at.y) : DICE.evolve.int(GRID_SIZE - 20) + 10;
            const isBlow = DICE.evolve.float() < airShare;
            if (!isBlow && af === fluidsRef.current[0] && (currentSettings.bubbles ?? 0) > 0) {
              bubblesRef.current.engulf(rx, ry, 4 * GRID_SCALE);
            }
            if (isBlow) {
              af.blowAir(rx, ry, 2 + Math.floor(energy * 2), 0.03 + energy * 0.05, true);
              if (af === fluidsRef.current[0] && (currentSettings.bubbles ?? 0) > 0 && DICE.evolve.float() < 0.12 + (currentSettings.bubbles ?? 0) * 0.25
                  && bubblesRef.current.bubbles.length < 3 + Math.round(14 * (currentSettings.bubbles ?? 0))) {
                bubblesRef.current.spawn(rx, ry, (1.0 + energy * 1.5) * GRID_SCALE, 2 + DICE.evolve.int(3), 4 * GRID_SCALE);
              }
            } else {
              const li = fluidsRef.current.indexOf(af);
              const color = area ? areaColor(li, area) : harmonyColor(harmonyOf(li));
              const styles = stylesOf(li);
              const style = DICE.evolve.pick(styles);
              const clearPhase = af.seedMean === 0 && (currentSettings.phaseAmount ?? 0) > 0.002;
              const lookTarget = dyeLookTarget(af.seedMean, currentSettings.dyeBudget ?? 0.85, af.seedBudget);
              const evolveRoom = clearPhase ? 0 : Math.max(0, Math.min(1, (1.0 - af.meanDensity / Math.max(0.06, lookTarget)) * 2.5));
              const evolveDt = Math.min(1, Math.max(0.08, af.dt / 0.05)) * evolveRoom;
              // A gust is a bigger pour, not just a more frequent one:
              // an even scatter of identical drops is the flatness this
              // is here to break.
              if (evolveDt > 0.001) {
                af.autoInject(style, rx, ry, (1.5 + energy * 4) * evolveDt, color.r, color.g, color.b, energy, false, musicDyeIn(area));
              }
              af.addTemp(rx, ry, 0.3 + energy * 1.5);
              // A hand reaching for the dropper reaches for whatever is on
              // the bench, and half the bottles there are not just colour.
              // At an area, the bottle is the one kept there.
              if (area) doseArea(af, li, area, rx, ry, 0.25 + energy * 0.25);
              else doseLiquid(af, liquidsOf(li), rx, ry, 0.25 + energy * 0.25);
            }
          }
        }

        // The palette turns at the song's drops and breakdowns now, or every
        // few minutes with no music, from App (lib/slowEvolve.ts, and
        // `evolvePalette` on the handle): it used to be a one-in-ten-thousand
        // roll every frame, so how often it came depended on the frame rate
        // and when had nothing to do with the song.

        /*
          And dye leaves, which nothing here used to do.

          Everything above adds: a drop, a blow, a flood. The only thing
          that ever took dye away was the global budget thinning the whole
          plate at once when it went over, so an evolving plate filled up
          and the only variety left was which colour came next. A patch
          going pale is what a dish does where the lamp is hottest, and it
          makes room for the next pour instead of painting over the last.

          Rarer than a pour and gentler: a fifth off the middle of a patch
          at most, softened to nothing at its rim.
        */
        if (now - lastThinRef.current > 9 && DICE.evolve.float() < rate * 0.004) {
          lastThinRef.current = now;
          autoEventsRef.current.thinned++;
          const af = DICE.evolve.pick(fluidsRef.current);
          if (af) {
            af.thinPatch(
              GRID_SIZE * (0.2 + DICE.evolve.float() * 0.6),
              GRID_SIZE * (0.2 + DICE.evolve.float() * 0.6),
              GRID_SIZE * (0.10 + DICE.evolve.float() * 0.12),
              0.80 + DICE.evolve.float() * 0.12,
            );
          }
        }

        /*
          And a finger goes through it now and then.

          The blow and the drop are the only gestures the automation had,
          and both of them arrive from outside the liquid. A finger is the
          one that works *what is already there* — it carries dye along its
          track and averages the chemistry under it, so two bottles that
          refuse each other come out briefly mixed. That is the gesture a
          person reaches for when a plate has gone static, which is exactly
          when this should be reaching for it.
        */
        if (!autoStrokeRef.current && DICE.evolve.float() < rate * 0.003) {
          autoEventsRef.current.stroked++;
          const a = DICE.evolve.angle();
          autoStrokeRef.current = {
            x: GRID_SIZE * (0.3 + DICE.evolve.float() * 0.4),
            y: GRID_SIZE * (0.3 + DICE.evolve.float() * 0.4),
            dx: Math.cos(a), dy: Math.sin(a),
            left: 18 + DICE.evolve.int(14),
          };
        }
        const stroke = autoStrokeRef.current;
        if (stroke) {
          const af = fluidsRef.current[0];
          if (af) {
            af.fingerDrag(stroke.x, stroke.y, 7, 0.07, stroke.dx * 3, stroke.dy * 3, false, { x: stroke.dx * 1.6, y: stroke.dy * 1.6 });
          }
          stroke.x += stroke.dx * 1.6;
          stroke.y += stroke.dy * 1.6;
          // Off the plate, or done: the hand lifts.
          if (--stroke.left <= 0 || stroke.x < 8 || stroke.y < 8 ||
              stroke.x > GRID_SIZE - 8 || stroke.y > GRID_SIZE - 8) {
            autoStrokeRef.current = null;
          }
        }

      }

      // The hue journey: a set drifts its colours over minutes (sim/hueJourney.ts). And Keep Full (sim/keepFull.ts, PLAN 18a-22).
      if (isActiveRef.current && drainFrameRef.current === 0) {
        if (!harmonyLockRef.current && hueJourneyTurns(journeyRef.current, currentSettings.hueJourney ?? 0, showNow() * 0.001)) {
          const contract = presetContractRef.current;
          harmonyRef.current = contract ? harmonyFromContract(contract, true) : pickHarmony();
        }
        if (currentSettings.keepFull) autoEventsRef.current.kept += stepKeepFull(keepFullRef.current, fluidsRef.current, now, currentSettings);
        // A look grown by a syringe pump pumps on its lead plate whether or not Evolve is on: the pump is the look's apparatus, as its lamp is (sim/pump.ts, PLAN 48t-5).
        if (fluidsRef.current[0]) stepPump(fluidsRef.current[0], livePresetRef.current, harmonyOf(0), simStepS);
      }

      // ── A pressed look change handing over (see `handoffRef`) ──
      {
        const h = handoffRef.current;
        if (h && isActiveRef.current && drainFrameRef.current === 0) {
          const nowMs = showNow();
          const p = Math.min(1, (nowMs - h.start) / h.dur);
          const dtMs = Math.max(0, Math.min(100, nowMs - h.last));
          h.last = nowMs;
          // Everything on the plate thins, a little each frame, to
          // HANDOFF_KEEP of itself by the end; the new look is laid back
          // in at the rate it thins, so what is left of the old look at
          // the end is HANDOFF_KEEP and the new look is all the rest.
          const lambda = -Math.log(HANDOFF_KEEP);
          // The plates this Go is for: all of them, or only the front
          // while the back plate has a look of its own (see backDyesRef).
          // Decided on the handover's first frame and kept: a Follow the
          // front pressed half way through must not start thinning plate
          // 1 with no seed of this look to rise into it.
          h.plates ??= backDyesRef.current ? 1 : fluidsRef.current.length;
          const handed = fluidsRef.current.slice(0, h.plates);
          for (const fluid of handed) fluid.thinDye(Math.exp(-lambda * dtMs / h.dur));
          const id = livePresetRef.current;
          const lead = fluidsRef.current[0];
          /*
            The incoming look, laid once and risen into.

            At the start its seed is worked out once per plate and kept
            (captureSeed), the old look's chemistry and liquids cleared;
            every frame after, the same share of that one picture goes in
            as the plate thins, so what arrives is the new look coming up
            in place. Laid in eight separate doses it flashed: the seeding
            is random, so each dose put its blobs somewhere new, and a look
            with no palette of its own picked a new palette for each.
            The share balances the thinning (λ a fade), so by the end the
            new look is all but HANDOFF_KEEP of the plate.
          */
          if (!h.seeds) {
            if (!h.dyeOnly && h.dosed === 0) {
              for (const fluid of handed) { fluid.clearChemistry(); fluid.liquid.clear(); }
              fluidsRef.current[0]?.gpu?.clearChemistry?.();
            }
            h.seeds = handed.map((fluid, i) => {
              if (!id) return null;
              if (i === 0) {
                let seeded: number[] = [];
                const seed = fluid.captureSeed(() => { seeded = fluid.seedPreset(id, noise2D, harmonyLockRef.current); });
                if (!harmonyLockRef.current && !presetContractRef.current) harmonyRef.current = seeded;
                return seed;
              }
              return null;
            });
            h.dosed = Math.max(h.dosed, 1);
          }
          const share = Math.min(1, lambda * dtMs / h.dur);
          h.seeds.forEach((seed, i) => { if (seed && i < handed.length) fluidsRef.current[i]?.addSeedShare(seed, share); });
          // The second phase, once, half way: it is a body, not a wash.
          if (h.dosed === 1 && p >= 0.5) {
            h.dosed = 2;
            /*
              By what the incoming look asks for (h.phase, from the app),
              not the settings: half way through the fade they are half
              way between the looks, so from a plate with Ferrofluid up
              (the bottle's pour) to a look with none they read 0.3 here,
              and the incoming look's ring was laid over the pour, a black
              chunk fading out over the second half (PLAN 15i).
            */
            const asked = h.phase?.phaseAmount ?? settingsRef.current.phaseAmount ?? 0;
            if (asked > 0.002) layPhaseRef.current(livePresetRef.current, asked, h.phase?.phaseScale);
            else lead?.gpu?.clearPhase?.();
            const handedAreas = areasRef.current;
            // An area look's liquids go into its areas, as laying it pours them.
            if (lead && handedAreas) layAreaLiquids(lead, 0, handedAreas, 2);
            else if (lead) {
              for (let i = 0; i < 4; i++) {
                doseLiquid(lead, plateLiquidsRef.current, 10 + DICE.lay.float() * (GRID_SIZE - 20), 10 + DICE.lay.float() * (GRID_SIZE - 20), 1.2);
              }
            }
          }
          // And its palette, poured through the second half.
          const due = Math.floor(Math.max(0, Math.min(1, (p - 0.4) / 0.5)) * HANDOFF_POURS + 1e-6);
          while (h.poured < Math.min(due, HANDOFF_POURS)) {
            h.poured++;
            const fluid = handed[h.poured % Math.max(1, handed.length)];
            if (!fluid) break;
            // An area look's palette is poured into its areas, each its own dye.
            const handedAreas = areasRef.current;
            if (handedAreas) { pourIntoArea(fluid, 0, handedAreas, injectStyleRef.current); continue; }
            const rx = Math.floor(GRID_SIZE * (0.18 + DICE.lay.float() * 0.64));
            const ry = Math.floor(GRID_SIZE * (0.18 + DICE.lay.float() * 0.64));
            const color = harmonyColor(harmonyRef.current);
            const styles = injectStyleRef.current;
            fluid.autoInject(DICE.lay.pick(styles) ?? 'drop', rx, ry, 8.0, color.r, color.g, color.b, 0.5);
            if (h.dyeOnly) continue;
            fluid.addTemp(rx, ry, 1.2);
            doseLiquid(fluid, plateLiquidsRef.current, rx, ry, 0.8);
          }
          if (p >= 1) handoffRef.current = null;
        }
      }

      // ── The back plate taking a look of its own (§16a) ──
      /*
        The front's handover above, for plate 1 alone: its dye thins to
        HANDOFF_KEEP over the fade while the look's seed rises into it,
        then the look's palette is poured through the second half. Its
        chemistry and liquids are cleared at the start, as the front's
        are, and the room's chemistry field is left alone because it is
        the front's. Waits, rather than running out, while plate 1 is
        still being built: App raises the plate count on the same press.
      */
      {
        const h = backHandoffRef.current;
        const dyes = backDyesRef.current;
        const fluid = fluidsRef.current[1];
        if (h && dyes && isActiveRef.current && drainFrameRef.current === 0) {
          const nowMs = showNow();
          if (!fluid) { h.start = nowMs; h.last = nowMs; }
          else {
            const p = Math.min(1, (nowMs - h.start) / h.dur);
            const dtMs = Math.max(0, Math.min(100, nowMs - h.last));
            h.last = nowMs;
            const lambda = -Math.log(HANDOFF_KEEP);
            fluid.thinDye(Math.exp(-lambda * dtMs / h.dur));
            if (!h.seed) {
              fluid.clearChemistry();
              fluid.liquid.clear();
              let seeded: number[] = [];
              h.seed = fluid.captureSeed(() => { seeded = fluid.seedPreset(dyes.id, noise2D, harmonyLockRef.current); });
              if (!dyes.contract && !harmonyLockRef.current && seeded.length > 0) dyes.harmony = seeded;
              const backAreas = plateAreas(dyes.id);
              if (backAreas) layAreaLiquids(fluid, 1, backAreas, 2);
              else for (let i = 0; i < 4; i++) {
                doseLiquid(fluid, dyes.liquids, 10 + DICE.lay.float() * (GRID_SIZE - 20), 10 + DICE.lay.float() * (GRID_SIZE - 20), 1.2);
              }
            }
            fluid.addSeedShare(h.seed, Math.min(1, lambda * dtMs / h.dur));
            const due = Math.floor(Math.max(0, Math.min(1, (p - 0.4) / 0.5)) * HANDOFF_POURS + 1e-6);
            while (h.poured < Math.min(due, HANDOFF_POURS)) {
              h.poured++;
              const backAreas = plateAreas(dyes.id);
              if (backAreas) { pourIntoArea(fluid, 1, backAreas, dyes.styles); continue; }
              const rx = Math.floor(GRID_SIZE * (0.18 + DICE.lay.float() * 0.64));
              const ry = Math.floor(GRID_SIZE * (0.18 + DICE.lay.float() * 0.64));
              const color = harmonyColor(harmonyOf(1));
              fluid.autoInject(DICE.lay.pick(dyes.styles) ?? 'drop', rx, ry, 8.0, color.r, color.g, color.b, 0.5);
              fluid.addTemp(rx, ry, 1.2);
              doseLiquid(fluid, dyes.liquids, rx, ry, 0.8);
            }
            if (p >= 1) backHandoffRef.current = null;
          }
        }
      }

      // ── Seed trigger ───────────────────────────────────────
      if (seedCountRef.current > lastSeedCount.current && drainFrameRef.current === 0) {
        lastSeedCount.current = seedCountRef.current;
        macroCamRef.current.reset();
        harmonyRef.current = harmonyLockRef.current ?? pickHarmony();
        fluidsRef.current.forEach((fluid, li) => {
          // Each plate from its own look's dyes (§16a); the front's for a
          // back plate that follows it.
          const styles = stylesOf(li);
          for (let i = 0; i < 8; i++) {
            const rx = DICE.lay.int(GRID_SIZE - 20) + 10;
            const ry = DICE.lay.int(GRID_SIZE - 20) + 10;
            const color = harmonyColor(harmonyOf(li));
            const style = DICE.lay.pick(styles);
            fluid.autoInject(style, rx, ry, 10.0, color.r, color.g, color.b, 0.5, false, 1, false);
            fluid.addTemp(rx, ry, 2.0);
            // A fresh plate is laid with its liquids, not dosed into them.
            doseLiquid(fluid, liquidsOf(li), rx, ry, 1.4);
          }
        });
      }

      if (isActiveRef.current && drainFrameRef.current === 0) {
        /*
          There used to be "ambient seeding" here: three Lissajous orbits
          that laid 0.05 of dye and 0.02 of heat a frame each, every frame
          on every look, a quarter to a third of the plate out from its
          middle. No real plate has a hidden hand pouring into it, and it
          meant a quiet passage never settled: the plate's colour grew 6%
          in three seconds with nothing touching it (the tools check,
          2026-10), and every check that read where a hand's colour went
          had to switch it off first. A plate left alone now keeps what is
          on it and lets it spread, diffuse and drain the way the liquids
          do (PLAN 18c-14). The one seed left is the emergency seed below,
          which wakes a plate that is entirely empty.
        */
        /*
          The music's own hands are gone from here (PLAN 38v-1). This was
          a block of its own: a pulse of dye and heat at the middle on the
          Density route, the glass pressed on the Velocity route, a bloom
          of droplets and a dose on every kick, a stream on the mids,
          sparks on the treble and a swell on the energy, all under Sound
          Drive, on 33 of the built-in looks and on no patch bay, so the
          plate answered the music with every cord pulled out. Each is a
          cord now (lib/musicCords.ts), laid on every look and played by
          the hands below with every other cord, riding Sound Drive as its
          master; the sparks went with it. What stays here is the kick
          moving the bass on to its next area, which Beat Squeeze's press
          lands in.
        */
        if (currentAudioData && kickRef.current.kick && simStep === 0 && areasOf(activeLayerRef.current)) areaKicksRef.current++;
        // Where the music's Press cords hold the glass this step (lib/areaCords.ts, the hands below); null lets it up.
        let bassPressAt: { x: number; y: number; r: number; depth: number } | null = null;
        /*
          The area cords (PLAN 25h, lib/areaCords.ts): a cord aimed at one
          area of the dish is a hand there, warming it, stirring it with a
          paddle, pouring its bottles or picking which bottle pours. On the
          plate the music plays, in its areas, every running step, read
          from the same sources the patch bay folds this frame. Apart from
          the music's hands above because a cord need not be on the sound
          at all (the room, a film, an LFO). The regulator on its pours
          is AreaHands.lay's, by how full the plate is (28d-A).
        */
        if (isActiveRef.current && drainFrameRef.current === 0) {
          const hands = areaHandsRef.current;
          /*
            Not on a back plate with a look of its own (PLAN 25h-3): the
            front look's cords name the front look's areas, and that look's
            areas are others, which index alone would match them to.
          */
          const own = activeLayerRef.current >= 1 && backDyesRef.current;
          /*
            The whole plate as an area (PLAN 38v-1): a hand with no area
            works it, its bottles the look's working dyes. One per count of
            dyes, made once, so a frame makes none.
          */
          const plateDyes = harmonyOf(activeLayerRef.current);
          const plate = platesAreaRef.current[plateDyes.length] ??= plateArea(plateDyes.length);
          const acts = hands.step(currentSettings.sceneMappings, own ? null : areasOf(activeLayerRef.current), (m, band) => cordReading(patchCtx, m, patchNow, band), simStepS, plate, cordMastersRef.current);
          const af = fluidsRef.current[activeLayerRef.current];
          if (af && acts.length > 0) {
            const fill = af.meanDensity / Math.max(0.06, dyeLookTarget(af.seedMean, currentSettings.dyeBudget ?? 0.85, af.seedBudget));
            let sink = areaSinksRef.current.get(af);
            if (!sink) { sink = musicSink(af, areaSink(af)); areaSinksRef.current.set(af, sink); }
            /*
              The plate's pace at sixty steps a second, which a dropper's
              pour is held by (lib/areaCords.ts LayOptions): the music's
              hands always poured by `dt / 0.05`, so a gel pours slower,
              and read at the sixty-a-second step whatever the governor
              has the rate at, so a slower rate pours the same a second.
            */
            const opts = layOptsRef.current;
            opts.pace = Math.min(1, Math.max(0.04, af.dt * stepRate / 60 / 0.05));
            opts.plate = plate;
            hands.lay(sink, GRID_SIZE, simStepS, (a, k) => (a === plate
              ? PALETTE_RGB[plateDyes[k % plateDyes.length] ?? 0]
              : PALETTE_RGB[areaDyeOf(activeLayerRef.current, a, 0, k)]), fill, opts);
            bassPressAt = hands.pressAt;
          }
        }
        stepMelodyAndVoices(
          fluidsRef.current[activeLayerRef.current], currentSettings,
          isActiveRef.current && drainFrameRef.current === 0,
          melodyQueueRef.current, noteVoicesRef.current, voiceDropsRef.current,
          showNow() * 0.001, simStepS,
          (mf, d, gain, room, liq, tool) => layMelodyDrop(mf, activeLayerRef.current, d, melodyLineRef.current, gain, room, liq, tool),
        );
        /*
          The bass's hand on the glass, on the plate the music plays (the
          active one), every running step: let up on every other plate,
          and on this one when the music is quiet, off or Sound Drive is
          0, so nothing is left pressed when the bass stops. Stopped or
          draining, the plate does not step, so a held press moves
          nothing; the first running step after lets it up if the music
          has gone, and a drain's clear forgets it.
        */
        fluidsRef.current.forEach((pl, li) => {
          if (!pl) return;
          const on = bassPressAt && li === activeLayerRef.current;
          pl.pressBass(on ? bassPressAt!.x : 0, on ? bassPressAt!.y : 0, on ? bassPressAt!.r : 1, on ? bassPressAt!.depth : 0);
        });
      }


      // ── Rock the plate ─────────────────────────────────────
      // A hand on the clock face: on the one and on three it tips the
      // dish to its other side, and the colour runs downhill through the
      // clear liquid each way (lib/plateRock.ts, PLAN 27f-2). Between
      // leans a small sway keeps it alive.
      {
        const rock = rockRef.current;
        const R = Math.max(0, Math.min(3, currentSettings.plateRock ?? 0));
        const bass01 = currentAudioData ? Math.min(1, currentAudioData.bass / 70) : 0;
        const kickStep = kickRef.current.kick && simStep === 0;
        /*
          Accent the One (lib/barGrid.ts): this kick's weight by where it
          falls in the bar, the one pressed hardest, two and four let go.
          Asked of every kick, whatever the setting, so the one after a
          fill is known when the setting comes up; at 0 it is exactly 1,
          and so are kicks the bar grid is unsure of. A *predicted* kick
          fires beatLead ahead of what is heard, so the beat it means is
          that far on along the readings' clock the grid keeps; a kick
          fired from a heard onset (all of them with Beat Prediction at 0,
          and those before the clock locks or after it loses the lock)
          fires as it is heard and means the beat now. Shifting those too
          put them 80 ms past their beat at the default lead: at 140 bpm
          103 of 109 kicks fell off the beat and weighed 0 at full accent,
          so turning Accent up in detection-only mode all but stopped the
          squeeze (measured with the real grid on the club songs).
        */
        const accentAt = songClockRef.current + (kickRef.current.predicted ? Math.max(0, currentSettings.beatLead ?? 0) / 1000 : 0);
        const accent = kickStep ? accentRef.current.kick(barGridRef.current, accentAt, currentSettings.beatAccent ?? 0) : 1;
        /*
          The hand's lean and sway, the slider applied once (lib/plateRock.ts,
          PLAN 27a). The hand leans on the strong beats only, so it is told
          where in the bar this kick fell, at the same beat the accent means,
          and the grid's tempo for when the grid is unsure (27f-2).
        */
        if (R > 0 && kickStep) kickRock(rock, bass01, accent, barGridRef.current.placeAt(accentAt), barGridRef.current.now.period);
        // The rhythm plate: on a kick the projectionist presses the top
        // glass and the dye spreads out in a ring, then relaxes back.
        const squeezeAmt = c01(currentSettings.beatSqueeze ?? 0);
        if (squeezeAmt > 0 && kickStep && accent > 0 && isActiveRef.current && drainFrameRef.current === 0) {
          const leadPlate = fluidsRef.current[0];
          if (leadPlate) {
            // On an area look, the press lands on the kick's bass area.
            const sqAreas = areasOf(0);
            const sqArea = sqAreas ? areaForBand(sqAreas, 'bass', areaKicksRef.current) : null;
            /*
              The press is the rhythm sheet's dent, as wide as the sheet bends
              over this liquid, or the whole glass (lib/squish.ts kickPress,
              PLAN 27f-3, 38w-28). The dent lands anywhere in the middle
              half, a finger finding the glass where it falls; the glass
              about the middle.
            */
            const nu = thinGapViscosity(currentSettings.gapThickness ?? THIN_GAP_THICKNESS);
            const press = kickPress(nu, currentSettings.frameSway ?? 0, leadPlate.gpu?.coverMetres, currentSettings.kickGlass);
            const sheet = press.radii.length === 1;
            const { x: cx, y: cy } = kickCenter(sqArea, sheet, DICE.music);
            // Twice what it was: at full it showed on 6 looks of 24 with the band playing.
            // (Whatever showed then was not the press, which never landed
            // until the centre was rounded, PLAN §10 step 4.) Pressed and
            // let go: `pressKick`.
            /*
              And across the dish (KICK_RADII), deeper, and less at the
              mercy of the bass reading (PLAN 27b). Measured in the lab on
              a thin gap (`npm run rides`), a ring of colour 30 cells out
              from a kick's centre: the old kick at the default squeeze and
              the bass a kick usually reads (0.5, about 0.7) went out 1.7
              cells and back, a hundredth of the plate, which nobody sees.
              Now 5.7, and 11 at full. The glass closes as the film's own
              resistance lets it (0.0192 at the middle for 0.0024 a disc,
              0.0140 for 0.006), so deeper is not linear and never reaches
              the floor. The bass reading is already in the kick that
              fired this, and on top of it a soft kick pressed a third as
              deep as a hard one; now two thirds (kickDepth).
            */
            const a = kickDepth(squeezeAmt, bass01, accent);
            leadPlate.pressKick(cx, cy, a * press.share, currentSettings.fingering ?? 0, press.radii, nu, Math.max(-1, Math.min(1, currentSettings.plateCurve ?? 0)));
          }
        }
        stepRock(rock, simStepS);
        const [swingX, swingY] = rockSwing(rock, R, ...swayAt(noise2D, time));
        /*
          The plate takes the swing itself (±1–2 at full), scaled by the
          slider, and a hand's tip joins it: the phone's and the Tilt
          knobs' (lib/handTilt.ts). On a thin gap that is the plate
          tipped (× CUR_ROCK, sinθ), PLAN 27a.
        */
        const hand = handTiltRef.current;
        stepHandTilt(hand, externalTiltRef.current, showNow() * 0.001, currentSettings.plateTiltX, currentSettings.plateTiltY, simStepS);
        for (const fluid of fluidsRef.current) { tipPlate(fluid, hand, swingX, swingY); fluid.rockGain = rockPast(R); fluid.swingX = swingX; fluid.swingY = swingY; }
        // The lead plate's, for the cover, the beads and the bubbles.
        const lead = fluidsRef.current[0];
        const tiltX = lead ? lead.tiltX : swingX * HOLD_TILT, tiltY = lead ? lead.tiltY : swingY * HOLD_TILT;
        const rockX = lead ? lead.rockX : swingX, rockY = lead ? lead.rockY : swingY;
        /*
          And the cover glass slides on its film as the pair tips, and
          drags the liquid with it (lib/plateRock.ts, PLAN 27a-1), so a
          rock shows on a look whose colour is spread evenly. Its drag is
          the look's liquid's: it swings on light oil, creeps on glycerine.
          Tipped as the solver's plate is (plateSin, as rockX below).

          Only as far as Frame Sway lets it: the glass drags the whole
          picture, which is the frame moving rather than the liquid, and
          by default it sits seated in the rim and drags nothing
          (coverRoom, lib/plateRock.ts; `npm run framesway`).
        */
        const cover = coverRef.current;
        stepCover(cover, plateSin(tiltX, rockX), plateSin(tiltY, rockY),
          coverDrag(currentSettings.gapThickness ?? THIN_GAP_THICKNESS, 1000, currentSettings.coverWeight, fluidsRef.current[0]?.gpu?.coverMetres), simStepS,
          coverRoom(currentSettings.frameSway));
        for (const fluid of fluidsRef.current) { fluid.coverX = cover.vx; fluid.coverY = cover.vy; }

        // ── Oil beads ───────────────────────────────────────
        if (stepPlateBeads(
          beadsRef.current,
          fluidsRef.current[0],
          currentSettings,
          harmonyRef.current,
          PALETTE_RGB,
          simStep,
          beadFrameRef.current,
          isActiveRef.current && drainFrameRef.current === 0,
          simStepS,
          plateSin(tiltX, rockX),
          plateSin(tiltY, rockY),
        )) beadFrameRef.current++;

        // ── Bubbles ─────────────────────────────────────────
        const bubbleAmt = c01(currentSettings.bubbles ?? 0);
        const bubbles = bubblesRef.current;
        // A look with no bubbles of its own keeps the ones blown by hand.
        if (bubbleAmt <= 0) {
          if (bubbles.anyBlown) bubbles.clearLooks();
          else if (bubbles.bubbles.length) bubbles.clear();
        }
        if ((bubbleAmt > 0 || bubbles.anyBlown) && isActiveRef.current && drainFrameRef.current === 0) {
          // A few bubbles at a time, not a foam: one on a kick (usually),
          // the odd extra under sustained bass, and none once the plate
          // already carries as many as the setting allows.
          // Air lives in the oil: a kick releases a few small bubbles into
          // the densest dye near the ring, where they gather into the packed
          // fields the references show, rather than one lens on bare glass.
          // Fewer than it used to be, on purpose. A field of forty reads as
          // foam on a shower door; three or four reading as air trapped in
          // the oil is the thing the references actually show.
          const room = bubbles.bubbles.length < 3 + Math.round(14 * bubbleAmt);
          const onset = kickStep;
          /*
            And only as hard as Sound Drive lets the music reach the
            plate. Every other reaction to the music (the centre pulse,
            the bursts, the ring of dye on a kick, the liquids it doses)
            sits behind Audio Impact; these did not, so at 0, with every
            other reaction still, a fresh browser's first click started
            the built-in band and its kicks went on dropping air near the
            middle (found by the mirror check: 29 kicks over four drops,
            four bubbles near the middle, and the middle of the preview
            moving by itself from the second drop on). The odds follow
            the dye ring's own scale, impact over 0.45, up to 0.45 and no
            further: from 0.45 up (the defaults are 0.6, Classic's 0.55) a
            kick is as likely to release air as it always was, and the
            draws are the same draws in the same order, so a render there
            is the same render; below it the air thins with the fader, and
            at 0 the music releases none. The look's Bubbles setting still
            says how many the plate may carry, and the straw still blows
            its own.
          */
          const impactNow = currentSettings.audioImpact ?? 0.45;
          const drive = Math.min(1, Math.max(0, impactNow) / 0.45);
          const mb = musicBubblesRef.current;
          mb.impact = impactNow; mb.drive = drive; mb.amount = bubbleAmt;
          if (currentAudioData && room && onset) mb.chances++;
          const kickAir = !!currentAudioData && room && onset && DICE.music.float() < 0.45 * bubbleAmt * drive;
          const heldAir = !kickAir && !!currentAudioData && room && bass01 > 0.5 && DICE.music.float() < 0.003 * bubbleAmt * drive;
          if (kickAir || heldAir) {
            if (kickAir) mb.kicks++; else mb.held++;
            const dens = fluidsRef.current[0]?.readDensity;
            let bx = GRID_SIZE / 2, by = GRID_SIZE / 2, best = -1;
            for (let t = 0; t < 6; t++) {
              const a = DICE.music.angle(), rr = (6 + DICE.music.float() * 40) * GRID_SCALE;
              const px = Math.round(GRID_SIZE / 2 + Math.cos(a) * rr), py = Math.round(GRID_SIZE / 2 + Math.sin(a) * rr);
              const d = dens ? dens[Math.max(0, Math.min(GRID_SIZE - 1, px)) + Math.max(0, Math.min(GRID_SIZE - 1, py)) * GRID_SIZE] : 0;
              if (d > best) { best = d; bx = px; by = py; }
            }
            bubbles.spawn(bx, by, (0.9 + bass01 * 1.2) * GRID_SCALE, 2 + DICE.music.int(3), 3 * GRID_SCALE);
          }
          stepPlateBubbles(bubbles, fluidsRef.current[0], currentSettings, simStepS, tiltX, tiltY);
        }
        rock.lastBass = bass01;
      }

      // ── Advance the solver ───────────────────────────────
      if (isActiveRef.current && drainFrameRef.current === 0) {
        const t0 = performance.now();
        // What liquid is where acts first, so the forces it adds are in
        // the deltas the step is about to take. Costs nothing on a plate
        // with none of the four liquids on it, which is every preset that
        // does not ask for them.
        // At the dye's own rate: the solver's dt, not the wall-clock step,
        // which is five or six times larger. With the phase riding the flow
        // the dye rides (see readVx), the wall-clock rate carried the soap
        // across the plate ahead of the dye it is meant to be thinning.
        const adv = currentSettings.advection ?? 0.45;
        for (const fluid of fluidsRef.current) fluid.stepLiquid(simStepS, fluid.dt * adv * (GRID_SIZE - 2));
        syncBubblesGpu(fluidsRef.current[0], bubblesRef.current);
        // Each plate takes its own fold: a patch aimed at layer 1 changes
        // how layer 1 moves and leaves the others exactly as they were.
        for (let li = 0; li < fluidsRef.current.length; li++) {
          fluidsRef.current[li].step(li === 0 ? magnetFor(patch.layer(li)) : patch.layer(li), time, noise2D);
        }
        const ms = performance.now() - t0;
        simMsRef.current += (ms - simMsRef.current) * 0.3;
      } else {
        /*
          Frozen or draining, the solver is not stepped, and magnetFor was
          only ever asked from the step. But it is also where a hold is
          read: where it tells the app the hand brought a magnet
          (onMagnetInHand) and where a let-go is noted as set down. So a
          hold while the show was frozen or draining gave the look no
          magnet, and a hold after Start did (PLAN.md 9s). Asked here for
          that alone, with the step's settings thrown away: a frozen plate
          does not move, so a magnet under it pulls nothing until it is
          thawed, as a real dish set down would not flow either, and then
          the magnet is where the hand left it with the strength it was
          given. Only with a hand on it, so a look's own magnet is left as it
          was through a drain (but for the one call that finds the look
          has moved its magnet since the hand let go, which forgets the
          hand and walks one step, as the solver's step would).
        */
        if (magnetHandRef.current) magnetFor(patch.layer(0));
      }
    }
  };
}

/**
 * Laying a look on the plate (PLAN 50d-5d).
 *
 * `layPlate` clears the plate and lays a look: its dice started again from
 * the look, its angle, its dyes and their contract, its second phase, its
 * liquids and its areas, and a back plate with a look of its own left alone.
 * `layPhase` pours a look's ferrofluid in the look's own shape. The device's
 * start lays the look again through `layPlateRef` when a new device carries
 * nothing across (`start.ts`), the grid's stage lays the phase through
 * `layPhaseRef` when a new solver arrives (`frame/grid.ts`), and the handle's
 * Go lays through `layPlateRef`.
 *
 * They were closures in `components/LiquidVisualizer.tsx` and read nothing of
 * React's: boxes of the engine's state, the inbox's settings, and the
 * palette's noise, area liquids and harmony. So they move here word for word,
 * at the component's own indent, made once per plate (`plate.ts`
 * `makePlate`). The two refs were `useRef(fn)` that the component wrote
 * again on every render with that render's new closure; made once, the
 * closure never changes, so each is `box(fn)` and the rewrite is gone.
 * They stay boxes because the stages that call them take a box.
 */
import { endLogoReveal } from '../lib/logoReveal';
import { dropMoveReset } from '../lib/dropMoves';
import { clearPourMap } from '../lib/pourMapBridge';
import { melodyLine } from '../lib/melodyWalk';
import { phasePour, phasePourLevel } from '../lib/phasePour';
import { plateAreas, layAngle, OWN_SEED_AREAS } from '../lib/plateAreas';
import { SOLVER_OIL_LOOKS } from '../sim/solverLay';
import { lookOpening, lookOrigin } from '../lib/lookOrigin';
import { restartStreams } from '../lib/rng';
import { PRESET_CONTRACTS, phasePourShape, LAYS_BACK } from '../presetPlate';
import { GRID_SIZE } from '../sim/constants';
import { DICE } from '../sim/dice';
import { openLook } from '../lib/openingSame';
import type { LookPhase } from '../sim/frameTypes';
import { doseLiquid } from '../sim/tools';
import type { Build } from './build';
import type { EngineInbox } from './mount';
import type { Palette } from './palette';
import { box, type EngineState } from './state';

/** The plate's lays, made once per plate from its state, its inbox and its palette. */
export function makeLay(state: EngineState, inbox: EngineInbox, palette: Pick<Palette, 'noise2D' | 'layAreaLiquids' | 'harmonyFromContract'>, build: Build) {
  const {
    drainFrameRef, fluidsRef, harmonyRef, harmonyLockRef, journeyRef, paletteWindowRef, presetContractRef, backDyesRef,
    backHandoffRef, bubblesRef, areaBottlesRef, areaKicksRef, areasRef, injectStyleRef, plateLiquidsRef, dishSpinRef,
    liquidSpinRef, rotationAnglesRef, spinVelRef, autoSpinRef, dropMoveRef, livePresetRef, melodyLineRef, macroCamRef,
    phasePendingRef, laidPresetRef, phaseByHandRef, phaseLaysRef, inkTitleRef,
  } = state;
  const { settingsRef } = inbox;
  const { noise2D, layAreaLiquids, harmonyFromContract } = palette;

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
    // The parts of the look picked by hand, recorded before anything below asks
    // for them by id: its areas and the opening picture it names (engine/build.ts).
    const made = build.take(presetId, build.partsOf(phase));
    // The origin's dice, so a saved copy lays the look's own places and angle (PLAN 59-53);
    // the named picture's, when the look names one (PLAN 59-54).
    const origin = lookOpening(presetId);
    restartStreams(`look:${origin}`, 'plate.');
    /*
      The look's opening (PLAN 59-55): kept the same every night when the look
      asks (lib/openingSame.ts), and set down through a map of its own when it
      has a variety (sim/openingPicture.ts). Read from the look's own words
      when they came with it: `settingsRef` is the last look's until the
      page's patch lands, which is after this.
    */
    const variety = phase?.openingVariety ?? settingsRef.current.openingVariety ?? 0;
    openLook(`look:${origin}`, !!(phase?.openingSame ?? settingsRef.current.openingSame));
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
    for (let i = 0; i < laid.length; i++) if (dropMoveRef.current[i]) dropMoveReset(dropMoveRef.current[i]);
    // A Logo Reveal held on the lead plate went with what was on it: end it without rods, which would only stir the new look (lib/logoReveal.ts, endLogoReveal).
    endLogoReveal(inkTitleRef.current.reveal);
    clearPourMap();
    bubblesRef.current.clear();
    fluidsRef.current[0]?.gpu?.clearChemistry?.();
    rotationAnglesRef.current = rotationAnglesRef.current.map((a, i) => (i < laid.length ? layAngle(presetId, DICE.lay.angle()) : a));
    spinVelRef.current = spinVelRef.current.map((v, i) => (i < laid.length ? 0 : v));
    // The turntable likewise: a kept back plate keeps its dish turning.
    dishSpinRef.current = dishSpinRef.current.map((v, i) => (i < laid.length ? 0 : v));
    liquidSpinRef.current = liquidSpinRef.current.map((v, i) => (i < laid.length ? 0 : v));
    autoSpinRef.current.forEach((a, i) => { if (i < laid.length) a?.release(); });
    presetContractRef.current = made.dyes ?? PRESET_CONTRACTS[presetId] ?? null;
    journeyRef.current = { lead: 0, lastAt: -1 };
    const fluid = fluidsRef.current[0];
    if (fluid) {
      // In the pinned palette's dyes when there is one (43d-6, FluidSimulation.seedPreset).
      const seeded = fluid.seedPreset(presetId, noise2D, harmonyLockRef.current, variety);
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
        // Its own look's dyes, not the front's palette lock (see `harmonyOf`).
        const seeded = later.seedPreset(own.id, noise2D, null);
        if (!own.contract && seeded.length > 0) own.harmony = seeded;
        const ownAreas = plateAreas(own.id);
        if (ownAreas) layAreaLiquids(later, 1, ownAreas, 6);
        else for (let i = 0; i < 15; i++) doseLiquid(later, own.liquids, 10 + DICE.lay.float() * (GRID_SIZE - 20), 10 + DICE.lay.float() * (GRID_SIZE - 20), 1.2);
      } else if (LAYS_BACK.has(origin)) later.seedPreset(presetId, noise2D, harmonyLockRef.current, variety);
    }
    build.fill(presetId, made);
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
    // Not where the look's own lay has poured that liquid already, as Tide
    // Pool's bodies are oil from the start: six more doses, clear ones, would
    // only thin its washes to holes.
    if (fluid && areas) {
      if (!(OWN_SEED_AREAS.has(origin) && SOLVER_OIL_LOOKS.has(origin))) layAreaLiquids(fluid, 0, areas, 6);
    } else if (fluid) for (let i = 0; i < 15; i++) {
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
      const drops = phasePour(phasePourShape(lookOrigin(presetId)), scale);
      for (const d of drops) lead.addPhase(d.x, d.y, d.r, d.amount);
      // Then sorted into ferrofluid and clear liquid: soft drops alone leave a
      // film over a third of the plate that never drains (phasePourLevel).
      lead.settlePhase?.(phasePourLevel(drops));
    }
  };
  const layPhaseRef = box(layPhase);
  /** Through a ref, because the context-loss listener is installed once, above this. */
  const layPlateRef = box(layPlate);

  return { layPlate, layPhase, layPlateRef, layPhaseRef };
}

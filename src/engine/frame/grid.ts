/**
 * The grid and the governor's rung (PLAN 50c-7d-6): the stage of
 * `renderFrame` that runs right after the drain and the clear and before the
 * chemistry, the block under "Solver engine", moved here from
 * `components/LiquidVisualizer.tsx` as it was written.
 *
 * What it does, in the order the frame has always done it. It reads the
 * quality governor's rung: the pixel ratio the plate is drawn at (resizing
 * the renderer when that moved) and the grid the solver steps on, which is
 * the render's own grid in a render, else the setting, else the rung when
 * the setting is Auto. Each layer is handed that grid (`attachSolver`, which
 * builds a new solver beside the old one and carries the plate across when
 * the grid moved, PLAN 47p-7c-2t), and a device that cannot hold one marks
 * the GPU path unsupported. Then what a new solver is owed: the look's
 * ferrofluid when the lead plate's solver opened on nothing it could carry,
 * the reactions' self-starting seeds (a broken BZ wave, Liesegang's
 * reservoir), the ferrofluid poured when its slider is raised over a bare
 * plate, and the word to the app that the bottle's pour has landed. Last,
 * the engine's status (the grid, whether the governor chose it, the step
 * rate) is published for the panels and the checks.
 *
 * Why this stage next. Every stage that leaves the component is a step on
 * the road to the engine on a thread of its own (50d) and to one engine with
 * two hosts, the page's worker and the Mac app's Dawn helper (13-native-6b).
 * The rung pick in particular is what the owner watches most closely on the
 * MacBook Pro (the plate staying at its top grid), and the Mac host has to
 * run it without the component: here it reads only boxes the component
 * already owns, the effect's `gpu`, the status publisher, and the frame's
 * four values (the render in progress, the folded settings, the step rate
 * read at the frame's head and the clocks' `now`), which come in as
 * arguments. It hands back the one thing the rest of the frame reads of it,
 * the lead plate's solver, under the name it had there.
 *
 * This is a move, not a change of behaviour: the lines are the frame's,
 * four spaces to the left (they were eight in under `renderFrame`'s `if` and
 * are four in as this arrow's body), with nothing renamed, copied or
 * reordered. The arrow's signature and its `return leadGpu;` are the only
 * new lines.
 */
import { ladderTopDpr, renderScale } from '../../lib/platform';
import { showNow } from '../../lib/showClock';
import { DICE } from '../../sim/dice';
import type { FluidSimulation } from '../../sim/fluidSimulation';
import { resolveSimResolution } from '../../sim/stepping';
import type { VisualizerSettings } from '../../types';
import type { StatusRefs } from '../debug';
import type { GpuState } from '../gpuState';
import type { Box } from '../types';
import type { Emit } from '../inbox';
import type { StepRefs } from './stepRefs';

/** The render in progress, by the part read here: the grid it was asked at. */
export interface GridRendering { grid: number }

/**
 * What the grid stage reads and writes of the component, each under its own
 * name there: the boxes the steps and the status publisher already name, by
 * their shapes, and the ones of its own beside them.
 */
export type GridRefs = Pick<StepRefs, 'fluidsRef' | 'settingsRef' | 'selectedLiquidRef' | 'layPhaseRef'>
  & Pick<StatusRefs, 'governorRef' | 'dprRef' | 'gpuSupportedRef'> & {
  /** The effect run's GPU objects (src/engine/gpuState.ts): the renderer is the one read here. */
  gpu: GpuState;
  /** The engine's status, published once a frame (src/engine/debug.ts makeStatusPublisher). */
  publishStatus: (wantRes: number, governed: boolean, stepRate: number, now: number) => void;
  /** The lead plate's solver the look's ferrofluid was last looked at for. */
  phaseSolverRef: Box<unknown>;
  /** A look was laid before its solver existed: its ferrofluid is owed to the first one. */
  phasePendingRef: Box<boolean>;
  /** The ferrofluid on the lead plate was poured by a hand, not the look. */
  phaseByHandRef: Box<boolean>;
  /** The Ferrofluid amount as the last frame saw it. */
  phaseAmountRef: Box<number>;
  /** When a BZ wave was last broken to start a spiral (show clock, ms). */
  bzSeedAtRef: Box<number>;
  /** When Liesegang's reservoir was last topped up (show clock, ms). */
  liesSeedAtRef: Box<number>;
  /** When a hand last laid from the Ferrofluid bottle (show clock, ms). */
  ferroPouredAtRef: Box<number>;
  /** When the app was last told the bottle's pour landed (show clock, ms). */
  ferroToldRef: Box<number>;
  /** The `onFerrofluidPoured` prop as it is now. */
  /** The engine's voice back to its host (`inbox.ts`): a pour the look draws none of is a `ferrofluidPoured` event. */
  emit: Emit;
};

/**
 * The grid and the rung: made once per effect run beside the drain, called
 * once a frame where the block stood, right after it, inside the frame's
 * "there is a plate to draw" test. Returns the lead plate's solver
 * (`leadGpu`), which the chemistry after it reads.
 */
export function makeGrid(refs: GridRefs) {
  const {
    fluidsRef, settingsRef, selectedLiquidRef, layPhaseRef, governorRef, dprRef, gpuSupportedRef, gpu,
    publishStatus, phaseSolverRef, phasePendingRef, phaseByHandRef, phaseAmountRef, bzSeedAtRef, liesSeedAtRef,
    ferroPouredAtRef, ferroToldRef, emit,
  } = refs;
  return (rendering: GridRendering | null, currentSettings: VisualizerSettings, stepRate: number,
    now: number): FluidSimulation['gpu'] | null => {
    // ── Solver engine ─────────────────────────────
    // The GPU solver runs the same scheme at 2-4x the grid; the CPU solver
    // stays as the fallback for contexts without float render targets.
    const governor = governorRef.current!;
    const governed = currentSettings.simResolution === undefined || currentSettings.simResolution === 'auto';
    // `renderScale()` is the `?dpr=` diagnostic override and 1 on every
    // real visit. It multiplies the rung rather than replacing it so the
    // governor keeps choosing, and keeps reporting what it chose.
    //
    // A fixed grid draws at the ladder's finest pixels, not at 1. It was 1,
    // which on a stage is the whole wall but on a Retina laptop is half the
    // pixels each way: the owner ran a show on the MacBook Pro with the
    // Fluid Grid set by hand and saw a plate "really damn blurry", 1512×826
    // stretched over a 3024×1652 screen. Choosing the solver's grid is not
    // choosing to lose three pixels in four (`ladderTopDpr` says why the
    // ladder's top rather than the display's own ratio).
    const wantDpr = (governed ? governor.rung.dpr : ladderTopDpr(governor.rungs)) * renderScale();
    if (wantDpr !== dprRef.current) {
      dprRef.current = wantDpr;
      gpu.renderer?.resize();
    }
    const wantRes = gpu.renderer ? (rendering?.grid ?? resolveSimResolution(currentSettings.simResolution, governor, gpu.renderer.maxTexture)) : 0;
    for (const fluid of fluidsRef.current) {
      if (gpu.renderer && !gpu.renderer.attachSolver(fluid, gpuSupportedRef.current === false ? 0 : wantRes)) {
        gpuSupportedRef.current = false;
      }
    }
    /*
      The look's ferrofluid, laid on a new solver only when the plate's
      own could not come with it.

      The governor rebuilds the solver a few seconds into a show when it
      moves the grid. The dye was carried across that and the phase was
      not (Magnet Garden had its ferrofluid at 8 s and a bare gold pool
      by 20), so every new solver got the look's ring again while
      Ferrofluid was up. That put back the wrong ferrofluid: a pool
      dragged into a shape came back as the ring, and ferrofluid poured
      from the bottle on a look with none (Classic) came back as a ring
      nobody poured, a different amount in a different place.

      Now the old solver hands its ferrofluid to the new one, resampled
      by area so the amount is the same (handOver and takeOver in
      gpu/fluid.ts, PLAN 9w), and a solver that opened on that carry is
      left alone, ferrofluid or none: a plate that had none had none
      poured, and a new grid lays nothing on it (which `npm run magnet`
      asks). The look's pour is for a solver that opened on nothing it
      could take: the first one, for a look laid before it existed
      (phasePending), or one after the device was lost, whose plate
      comes back from the CPU's copy and whose ferrofluid never had one.
    */
    const lead = fluidsRef.current[0];
    const leadGpu = lead?.gpu ?? null;
    if (leadGpu !== phaseSolverRef.current) {
      phaseSolverRef.current = leadGpu;
      // Not over a hand's pour (phaseByHand): the look's ring would land where nobody poured (PLAN 15i).
      if (leadGpu?.addPhase && (phasePendingRef.current
        || ((settingsRef.current.phaseAmount ?? 0) > 0.002 && !lead?.openedOnCarry && !phaseByHandRef.current))) {
        phasePendingRef.current = false;
        layPhaseRef.current();
      }
    }
    /*
      The reactions start themselves (docs/physics-plan.md).

      BZ: a broken wave, which is how every spiral in a dish of it
      begins. A disc of activator with a wake of oxidised catalyst on one
      side cannot spread into its own wake, so its two free ends curl
      round and keep turning. A new one every half minute or so, where
      the dish has gone quiet, as a stray bubble or speck does in a real
      one. Liesegang: the outer electrolyte poured at the plate's centre
      and kept topped up, a reservoir the rings grow out from.
    */
    {
      const g = leadGpu;
      const s = settingsRef.current;
      const nowMs = showNow();
      const live = g?.chemistryLive;
      if (g?.addRxn && (s.bzReaction ?? 0) > 0.001 && (!live?.rxn || nowMs - bzSeedAtRef.current > 30000)) {
        bzSeedAtRef.current = nowMs;
        for (let k = 0; k < (live?.rxn ? 1 : 3); k++) {
          const x = 0.2 + DICE.chem.float() * 0.6, y = 0.2 + DICE.chem.float() * 0.6, a = DICE.chem.angle();
          g.addRxn(x, y, 0.035, { bz: 0.9 });
          g.addRxn(x + Math.cos(a) * 0.03, y + Math.sin(a) * 0.03, 0.035, { bzWake: 0.9 });
        }
      }
      if (g?.addLiesegang && (s.liesegang ?? 0) > 0.001 && nowMs - liesSeedAtRef.current > 1000) {
        liesSeedAtRef.current = nowMs;
        g.addLiesegang(0.5, 0.5, 0.06, 4);
      }
    }
    /*
      Ferrofluid turned up on a plate that has none: pour it. The phase
      was only ever laid with a look, so the Ferrofluid slider raised
      mid-show changed the setting and left the plate bare.
    */
    {
      const amt = settingsRef.current.phaseAmount ?? 0;
      // Not with the Ferrofluid bottle in the hand: that one goes where
      // it is dropped, not over the whole plate. It turns the amount up
      // only once it is poured (below), so the lead plate is bare then
      // only when the hand poured on the back plate. (The Magnet needs
      // no exception: neither picking nor holding it turns the amount up
      // unless there is ferrofluid in the solver already: phaseIsLive.)
      const pouringOwn = (selectedLiquidRef.current?.behaviour?.magnetic ?? 0) > 0;
      if (amt > 0.002 && phaseAmountRef.current <= 0.002 && leadGpu?.addPhase
          && !(leadGpu as { phaseIsLive?: boolean }).phaseIsLive && !pouringOwn) {
        layPhaseRef.current();
      }
      phaseAmountRef.current = amt;
      /*
        And the bottle's ferrofluid drawn once it is poured. Picking the
        Ferrofluid bottle turned the amount up, and with it up a new
        solver or the next look laid the look's ring with nothing poured
        (App's ferrofluidPoured). Now the amount rises when a hand has
        laid from the bottle in the last second and the phase is in the
        solver (phaseIsLive, on whichever plate it went to), so it never
        rises over a bare plate and the pour above cannot fire for it.
      */
      const nowMs = showNow();
      if (amt <= 0.002 && nowMs - ferroPouredAtRef.current < 1000 && nowMs - ferroToldRef.current > 250
          && fluidsRef.current.some((f) => (f?.gpu as { phaseIsLive?: boolean } | undefined)?.phaseIsLive)) {
        ferroToldRef.current = nowMs;
        emit({ type: 'event', at: performance.now(), event: { event: 'ferrofluidPoured' } });
      }
    }
    publishStatus(wantRes, governed, stepRate, now);
    return leadGpu;
  };
}

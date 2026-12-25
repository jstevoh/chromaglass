/**
 * Whether the plate is a thin gap now (PLAN §18a), for everything a step lays
 * ahead of the solver's own step: a hand lays only the glass on a thin gap,
 * a kick presses the clock glass whole (kickLay.ts), a held glass or sheet
 * is followed rather than forgotten (FluidSimulation.liftStep).
 *
 * The solver's own flag (`thinGapLive`) says what its last step solved, and a
 * solver just attached (the opening's, a new grid's, a new device's) has not
 * stepped: it read false until its first step, though the look it steps is as
 * thin as it was a step before. So on that first step a kick pressed the old
 * plate's discs into a thin gap and a held glass was let go. Bass Drop's
 * rhythm plate counted one disc kick on every Mac run since the glass was
 * pressed whole (38w-28, #1044; `npm run squeeze` "every kick's gap given
 * back", PLAN 19ak-32b), and the cloud's software plate, whose device is lost
 * and rebuilt every few seconds, laid most of its kicks as discs (5 of 7, and
 * 2 of 8 after this, the two left being steps the new device really ran on the
 * old plate while its thin pipelines built, 19ak-32f). Until the attached
 * solver has stepped it is answered with what the look asks of it: the thin
 * gap is a property of the dish, not of which solver happens to hold it.
 *
 * Which solvers have stepped is kept here by identity, so a new solver is
 * unstepped without anyone having to remember to say so when it is attached.
 */
import type { VisualizerSettings } from '../types';
import type { GpuStepParams } from '../gpu/solverTypes';
import { THIN_GAP_THICKNESS } from '../gpu/fluid';

const ran = new WeakSet<object>();

/** The solver ran a step: its own flag is its answer from now on. */
export function stepped(solver: object): void { ran.add(solver); }

/** Whether the plate is a thin gap now, where a hand lays only the glass (the header says why not the solver's flag alone). */
export function thinNow(solver: { readonly thinGapLive?: boolean } | null, settings: VisualizerSettings | null): boolean {
  if (!solver || solver.thinGapLive === undefined) return false;   // no solver, or one with no thin gap at all
  if (solver.thinGapLive || ran.has(solver)) return solver.thinGapLive;
  /*
    As deriveStep hands Thin Gap to the solver, its default (1) included. The
    settings are the last ones the simulation stepped with, and none before its
    first step or after forgetHistory: a kick is laid before the layers step
    (engine/frame/stepDish.ts), so the opening's very first kick asks here with
    none, and the one disc kick a Mac run counted was likely that one. Every
    look opens on a thin gap (the owner, 2026-10-03), so with no settings yet
    it is one.
  */
  return (settings?.thinGap ?? 1) > 0.5;
}

const c01 = (v: number) => Math.max(0, Math.min(1, v));

/**
 * The gap liquid's law, as a step is told it: how thick the liquid is at rest
 * (Thickness, PLAN 18a) and how much it thins where it is sheared (Shear
 * Thinning, PLAN 53-17; 0 is the Newtonian plate, and the solver then skips
 * the thinning whole, `gpu/wgsl/thinShear.ts`). The two are one liquid's
 * rheology, the rest viscosity and Carreau's index, so they are handed over
 * together, each held to 0..1.
 *
 * The solver's class reads the two settings itself and hands them here as
 * numbers, and that is on purpose. `npm run panel` reads the class's own
 * source for every setting a plate may hold of its own ("every per-plate
 * setting is one the solver actually reads"), so a read moved out of the class
 * reads there as a setting nobody looks at; the first cut of this took the
 * whole settings and the panel went red on both names. What is here is the
 * arithmetic, which fluidSimulation.ts has no room for: it is over its size
 * budget and may not grow (`npm run sizes`), and the call is shorter than the
 * Thickness line it replaced. It lives beside `thinNow` because both answer
 * what the thin gap is for a step, ahead of the solver, and a module of its
 * own would cost the class an import line it has not the bytes for.
 */
export function gapLaw(p: GpuStepParams, thickness: number | undefined, thinning: number | undefined): void {
  p.gapThickness = c01(thickness ?? THIN_GAP_THICKNESS);
  p.shearThinning = c01(thinning ?? 0);
}

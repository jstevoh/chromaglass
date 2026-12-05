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

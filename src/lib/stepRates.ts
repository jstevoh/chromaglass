// What a solver step costs at each step rate, relative to the others, learnt
// from the steps the plate has run (PLAN.md 53-2b, 14aa-4). The governor
// (governor.ts) keeps one measured step cost per grid, and until this module
// it did not say which rate that cost was read at.
//
// What was reported: the governor's cost model "still believes 30 steps a
// second halves the work" (53-2b). A step at thirty covers twice the time of a
// step at sixty, and the solver does more inside it: the carries take more
// substeps, the pressure solve needs more passes for the larger divergence a
// longer step leaves, and the surface levels twice (`levelSubs`). On the
// owner's laptop a step at thirty was measured near twice sixty's. With one
// cost per grid and no rate beside it, three things followed, each replayed on
// the real governor in scripts/rungs-rates.mjs:
//
//  - after a drop to thirty the dearer step read as a different plate (more
//    than `MEMO_DRIFT` from the kept cost for `MEMO_DRIFT_S`), so every kept
//    cost, every rung left for cost and the rung held were thrown away; and
//    again on the return to sixty, when the step was cheap again;
//  - the climb back to sixty was priced with thirty's step, so on a plate
//    whose step at sixty fits the frame and whose step at thirty does not,
//    sixty never came back (3.2 ms at sixty with 6 ms of draw is 9.2 of 11 ms;
//    at 1.6 times that the same frame is priced 11.12 and refused for good);
//  - a rung the plate had left for cost could be climbed to again after a rate
//    change, because the record that it was left went with the rest.
//
// What this keeps instead: the governor's kept costs stay in the units of the
// rate the plate is stepping at, and this table holds the ratio between rates.
// When the rate changes, the first settled reading at the new rate is compared
// with the kept cost at the same grid; that ratio rescales every kept grid, so
// nothing reads as drift and nothing is forgotten, and it is remembered so a
// price at another rate is the step's cost there (`over`).
//
// Why a ratio read from the plate and not a count of passes: the counts live
// in the solver (`src/gpu`), and the governor, in `src/lib`, is fed only
// times. A prediction for a rate the plate has never run would need those
// counts passed across two domains, which is an export to ask the owner about
// and a Mac's readings to set it by; until a rate has been visited its ratio
// is one, which is what the governor assumed everywhere before.
//
// Why the reading is bounded: a step that covers `span` times the time does
// at least the work of one shorter step and at most the work of `span` of
// them, because the worst it can do is repeat every pass for every shorter
// step it replaces. A reading outside one to `span` by more than `RATE_DRIFT`
// is not the rate's doing (a pour landed, a tool went down, the look changed
// under the move), so it is not learnt: the kept costs are rescaled by what
// was known before, and the governor's own drift test then judges the plate,
// as it always has.
//
// Its own module because governor.ts is at the size limit (`npm run sizes`),
// and keyed by the rate in steps a second so it needs nothing from the
// governor and the governor's `STEP_RATES` can change without it.

/** How far past the bound of one to `span` a reading may be and still be the rate's doing; the governor's `MEMO_DRIFT`. */
const RATE_DRIFT = 0.35;

export class StepRates {
  /** The rate, in steps a second, the governor's kept costs are in; 0 until the first settled reading. */
  private kept = 0;
  /** Each visited rate's step cost relative to the others: only ratios of two entries mean anything. */
  private readonly rel = new Map<number, number>();

  /**
   * A memo was loaded, its costs in `rate`'s units; 0 when it holds none, and then what is kept stays
   * as it was, there being nothing for it to be wrong about (PLAN 53-2b-4).
   *
   * The ratios learnt so far are kept, though a load is a change of look and they were the last look's.
   * The first settled reading replaces them wherever this look has a cost to compare it with, and where
   * it has none they are the only word there is on what sixty costs. Cleared, a look brought in while
   * the plate was at thirty priced sixty with thirty's step and stayed at thirty for the rest of the
   * show (`npm run ratememo`, the look line: back at 153.6 s with them, still at thirty at 300 s without).
   */
  load(rate: number): void {
    if (rate > 0 && Number.isFinite(rate)) this.kept = rate;
  }

  /**
   * Carry the kept rate and learnt ratios across a ladder rebuild, keeping them
   * matched to `GovernorMemo.copyFrom` so a wall coming or going does not drop
   * the rate `stepAt` is expressed in (PLAN 53-2b-4).
   */
  copyFrom(from: StepRates): void {
    this.kept = from.kept;
    this.rel.clear();
    for (const [rate, rel] of from.rel) this.rel.set(rate, rel);
  }

  /**
   * The plate has settled at `rate` and a step on `grid` now costs `step` ms: if the kept costs
   * (`stepAt`, grid to ms) are in another rate's units, bring them to this one's and learn the ratio.
   * Returns true when `stepAt` is now known to be in `rate`'s units (rescaled, or a reading within
   * `RATE_DRIFT` confirmed it); false when `from` already matched, no prior rate was known, or a
   * reading outside `RATE_DRIFT` left `stepAt` unscaled for the memo's drift test to judge.
   */
  settle(stepAt: Map<number, number>, rate: number, grid: number, step: number): boolean {
    const from = this.kept;
    if (from === rate) return false;
    this.kept = rate;
    if (!(from > 0)) return false;
    // A step at `rate` covers `span` of a step at `from`: 2 on the way down to thirty, a half on the way back.
    const span = from / rate;
    const was = stepAt.get(grid);
    let k = this.over(from, rate);
    let believed = k !== 1;
    if (was !== undefined && was > 0 && step > 0) {
      const read = step / was;
      const fit = Math.min(Math.max(read, Math.min(1, span)), Math.max(1, span));
      if (Math.abs(read / fit - 1) <= RATE_DRIFT) {
        k = fit;
        believed = true;
        const a = this.rel.get(from);
        const b = this.rel.get(rate);
        if (a !== undefined) this.rel.set(rate, a * k);
        else if (b !== undefined) this.rel.set(from, b / k);
        else { this.rel.set(from, 1); this.rel.set(rate, k); }
      }
    }
    if (k !== 1) for (const [g, ms] of stepAt) stepAt.set(g, ms * k);
    return believed;
  }

  /** A step at `to` steps a second as a multiple of the same step at `from`; 1 until both rates have been run. */
  over(from: number, to: number): number {
    const a = this.rel.get(from);
    const b = this.rel.get(to);
    return a !== undefined && b !== undefined ? b / a : 1;
  }
}

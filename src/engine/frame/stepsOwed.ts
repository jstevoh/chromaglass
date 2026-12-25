/**
 * How many steps a frame may owe, and at the end where in the frame a step
 * goes. The first three are the decisions in the frame's clocks (`tick.ts`)
 * that 19ak-66i found each owing work for time in which there was nothing to
 * catch up, written here as plain functions over numbers so `npm run cadence`
 * can hold them in node without a GPU or a page.
 *
 * What was reported: in the cloud's recording check a page reload took 50
 * to 59 s, long enough to time the check out. A reload waits for the GPU's
 * queue to drain before the page can leave, and on the cloud's software GPU
 * a step at the check's grid costs about 4.5 s, so every step queued at
 * once is seconds of waiting. Three places queued four at a time where
 * none, or one, was owed: the first frame (its interval measured from the
 * page's clock origin, the whole load), the frame after a plate is laid
 * (its interval the lay itself), and the frame after each governor move
 * (whose frame average the move restarts at 16.7 ms, read here as a GPU
 * keeping up). On a Mac the same four steps are a stutter at the opening
 * of every show and after every rung change.
 *
 * Plain functions, no objects: they run once a frame (`.claude/rules/gpu.md`).
 */

/**
 * The frame's interval (s) on the wall clock. The first frame has no frame
 * before it (`last` is NaN), so it is owed nothing: measuring from zero,
 * as the clock's first value did, owed it the whole page load.
 */
export function wallInterval(now: number, last: number): number {
  return Number.isFinite(last) ? now - last : 0;
}

/**
 * Whether the lead plate was laid from nothing since the last frame: its
 * solver is not the one the last frame saw, and it did not open on a carry
 * (the governor's rebuild hands the old plate's moving liquid across, and
 * the frames it missed are owed like any others).
 */
export function laidFresh(lead: unknown, seen: unknown, openedOnCarry: boolean): boolean {
  return lead !== null && lead !== seen && !openedOnCarry;
}

/**
 * The most steps one frame may take to catch up. `paceMs` is the governor's
 * frame interval average that a move does not restart (`QualityGovernor.paceMs`),
 * `simMs` the solver's measured CPU cost a step, `maxCatchUp` the build's
 * cap (`SIM_MAX_CATCHUP`; above four it is `?warp`, where running ahead of
 * the clock is the point, so the frame interval does not cap it).
 */
export function catchUpCap(paceMs: number, simMs: number, maxCatchUp: number): number {
  const behind = maxCatchUp > 4 ? maxCatchUp : paceMs > 40 ? 1 : paceMs > 24 ? 2 : maxCatchUp;
  return Math.min(behind, simMs > 10 ? 1 : simMs > 6 ? Math.min(2, maxCatchUp) : maxCatchUp);
}

/**
 * Where a step's drawing stops fitting beside it, as shares of the refresh:
 * past the first the step goes after the drawing, and it comes back in front
 * under the second. Below one, because the cost reads low by half a drawing
 * where the plate's picture is kept (a pass that runs every other frame reads
 * as its average, `src/lib/gpuPasses.ts`): 9 ms of step and 8.5 of drawing,
 * which is late, reads as 13.25. At 0.7 every overrun is caught whose drawing
 * is up to three fifths of the refresh; the 0.8 this opened at missed that
 * one and ones like it. What it costs is a look at 12 to 16 ms in truth, on
 * time today, whose picture comes a refresh later. And apart, because a
 * reading wavers a few percent and each turn moves one picture by a refresh.
 */
const SPLIT_OVER = 0.7;
const SPLIT_UNDER = 0.6;

/**
 * Whether this frame's step goes to the GPU after its drawing instead of
 * before it (PLAN 47p-7c-2g-4).
 *
 * What was measured: at thirty steps a second on a 60 Hz screen the backup
 * laptop's GPU spent about 14 ms on a step and 8.5 ms on the drawing that
 * follows it, both in the same refresh, and 0.6 ms in the refresh after,
 * which only lays the kept picture again (47p-7c-2g-3). 22 ms does not fit
 * 16.7, so every stepped picture came a refresh late or not evenly, while
 * the GPU stood idle through most of the other refresh. Three passes at
 * making the step and the drawing cheaper left it there.
 *
 * So the two take a refresh each: the stepping frame lays the kept picture
 * and then steps, and the frame after, which owes no step, draws what the
 * step made. Nothing is computed that was not before and nothing is left
 * out: the same steps in the same order, each drawn once. The picture lands
 * on the refresh it was already landing on when the GPU ran over.
 *
 * Only then, though. Where step and drawing fit one refresh the picture is
 * on time today, and moving the step would show every sound a refresh later
 * for nothing. So it asks for one step owed, at least a refresh and a half
 * between steps (a second refresh to use), a judged screen, and a GPU that
 * says what it costs. `gpuMs` is a frame with one step in it, `was` this
 * function's last answer; a frame owing no step has nothing to place and
 * hands that answer on. `asked` is `?stepafter=`: it answers for the cost,
 * and for nothing else.
 */
export function stepAfterDraw(simSteps: number, stepS: number, refreshS: number, gpuMs: number, was: boolean, asked: boolean | null = null): boolean {
  if (simSteps === 0) return was;
  if (simSteps !== 1 || !(refreshS > 0) || stepS < 1.5 * refreshS) return false;
  if (asked !== null) return asked;
  return gpuMs > (was ? SPLIT_UNDER : SPLIT_OVER) * refreshS * 1000;
}

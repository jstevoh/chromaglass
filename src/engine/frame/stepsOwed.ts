/**
 * How many steps a frame may owe: the three decisions in the frame's clocks
 * (`tick.ts`) that 19ak-66i found each owing work for time in which there
 * was nothing to catch up, written here as plain functions over numbers so
 * `npm run cadence` can hold them in node without a GPU or a page.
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

/**
 * What the governor hears from the carries (PLAN 53-2): whether a step's
 * colour kept up with its liquid, and whether a rung or a step rate it might
 * move to would let it.
 *
 * What was wrong. The thin gap's carries move colour, heat, oil and the
 * ferrofluid in substeps, each carrying at most `CARRY_COURANT` (0.4) of a
 * cell across a face, as many as the step's fastest face needs, up to
 * `CARRY_SUBSTEPS` (33): 13.2 cells a step (`src/gpu/fluid/constants.ts`).
 * Since the whole-glass press (38w-28) Lava Pop's press asks 33 at 768², and
 * past the cap each substep carries more than its share until the flux
 * step's own clamp (0.45 of a cell) holds the colour back: it went 30 to 90%
 * as far as its liquid (PLAN 53, stage A). The governor never knew. It read
 * only frame times, and the move it makes first when frames are slow,
 * halving the step rate, doubles every step's length and so doubles the
 * cells a step the carries must cover: the one move that makes a capped
 * carry worse.
 *
 * What it does now. The solver counts the capped and clamped steps on the
 * GPU and reads the counts back a frame late (`carryHeard`,
 * src/gpu/fluid/reads.ts), with the fastest face's speed in grids a second.
 * A face's cells a step are that speed times the grid over the step rate, so
 * the governor can ask of any rung and rate what the carries there would
 * need, before it moves:
 *
 * - a capped step is overload: the grid steps down (fewer cells a step for
 *   the same liquid), never the rate;
 * - the rate is not halved where the carries would cap at half the rate;
 *   the grid goes instead;
 * - a rung is not climbed to where the carries would cap at its grid.
 *
 * And the cap is a distance on the plate (PLAN 47p-7c-2w-d), and a length
 * of time (PLAN 46e-7e-3, `capRate`): a step at thirty has twice sixty's.
 * Before the second, the same liquid capped at thirty where it fitted at
 * sixty, which is what made halving the rate the wrong move under a press;
 * with it, halving the rate asks the carries nothing more a second.
 *
 * The first: the solver's
 * most substeps grow with its grid above 384² (`carrySubstepsAt`), as the
 * Courant condition says the substeps a liquid needs do, so a press that
 * fits on 384² fits on 768². Before, the cap was 13.2 cells on every grid,
 * and a press that fitted at 384² capped at 768² for being measured in
 * smaller cells: on the owner's MacBook Pro that alone held four oil looks
 * off their top grid.
 *
 * Why the speed is held as a peak that fades, and not the last step's: a
 * press lasts a few steps a beat, and the frames between presses read a
 * still plate. A climb judged on a quiet frame would climb into the next
 * press and cap again. So the peak is the fastest face heard, fading by half
 * every `PEAK_HALF_S` with no press as fast: a show that stops pressing for
 * about a minute may climb again; one that keeps pressing does not.
 *
 * Plain fields and functions over numbers, made once per governor: nothing
 * here allocates in the frame.
 */

/** What the renderer hands the governor each frame: every layer's carries, summed. */
export interface CarryReading {
  /** The fastest face of the last step heard, in grids a second (cells a step over the grid and the step's seconds); the largest of the layers. */
  speed: number;
  /** Steps since each layer's solver was made whose carries hit the substeps' cap, summed over the layers (a fall is a layer gone). */
  capped: number;
  /** And those where even the cap's substeps were clamped: colour left behind its liquid. */
  clamped: number;
  /** The cells a step the cap's substeps carry at their Courant number on `capGrid` and every grid below it (13.2). */
  cap: number;
  /**
   * The grid above which the cap grows in proportion to the grid (384,
   * `CARRY_GRID` in src/gpu/fluid/constants.ts, PLAN 47p-7c-2w-d): the
   * solver's most substeps are a distance on the plate there, not a count
   * of cells, so the same liquid fits on every finer grid as it fits on
   * that one. Left out, the cap is the same count of cells on every grid,
   * as it was before.
   */
  capGrid?: number;
  /**
   * The step rate the cap is a step at (60, `CARRY_RATE`, PLAN 46e-7e-3):
   * the solver's most substeps are a length of time, a sixtieth's times the
   * step's share of one, so a step at thirty, two sixtieths, has twice the
   * cap, and the same liquid fits at thirty as at sixty. Above it a step
   * keeps the rate's own cap (a share of one, never less), and below
   * thirty twice it (`carryShareOf`). Left out, the cap is the same a step
   * at every rate, as it was before: halving the rate then doubles the
   * cells a step against the same cap.
   */
  capRate?: number;
  /** The fastest face the layers' solvers have carried, and where (PLAN 47p-7c-2w-d-3); absent where a renderer does not say. */
  where?: CarryPlace | null;
}

/**
 * Where the carries' fastest face was (PLAN 47p-7c-2w-d-3): the face (its
 * west or south cell and axis on a grid of `grid`, `r` its distance from the
 * plate's middle in radii), its Courant number in cells a step, and what lay
 * there that step: the narrower of its gaps over the rest gap, that gap's
 * rate (the squeeze's, gap over the step's dt, below zero closing) and how many of the 25 cells round
 * it are past the rim or the air edge.
 */
export interface CarryPlace {
  x: number; y: number; axis: 'east' | 'north'; r: number; courant: number; gap: number; rate: number; edge: number; grid: number;
  /** Its parts (PLAN 47p-7c-2w-d-3b, CarryPeak in src/gpu/fluid/reads.ts): the solver's step, the face as carried, the solve's, u*, the oil's share. */
  step?: number; carried?: number; solve?: number; star?: number; oil?: [number, number];
  p?: [number, number]; mob?: [number, number]; out?: [number[], number[]];
}

/** The peak speed halves in this many seconds without a face as fast (see above). */
export const PEAK_HALF_S = 30;
/**
 * A rung or a rate is taken only if the peak's cells a step there are under
 * this share of the cap. The read sees one step a frame, not every step's
 * fastest face, so the true peak can sit a little above it; a tenth of room
 * was enough for every press of `npm run carrycap`'s replay.
 */
export const CARRY_FIT = 0.9;

export class CarryWatch {
  /** The fastest face heard, grids a second, fading (`PEAK_HALF_S`). */
  peak = 0;
  /** The fastest face heard on any solver since the page opened, by the share of the plate it crossed in a step; for the debug surface (`npm run toprung`). */
  where: CarryPlace | null = null;
  /** Capped and clamped steps heard so far, for the debug surface and the checks. */
  capped = 0;
  clamped = 0;
  /** Capped steps heard since the governor last asked (`takeCapped`). */
  private fresh = 0;
  private cap = Number.POSITIVE_INFINITY;
  private capGrid = Number.POSITIVE_INFINITY;
  private capRate = 0;
  private seenCapped = 0;
  private seenClamped = 0;
  private heardAt: number | null = null;

  /**
   * Fold in one frame's reading; `now` in seconds. A missing reading (no
   * thin gap, WebGL) is a plate with no substepped carries, which nothing can
   * cap: the peak goes with it, so a look without Thin Gap after a pressed
   * one is governed exactly as before 53-2.
   */
  hear(r: CarryReading | null | undefined, now: number): void {
    if (!r) { this.peak = 0; this.heardAt = now; return; }
    if (this.heardAt !== null && now > this.heardAt) this.peak *= Math.pow(0.5, (now - this.heardAt) / PEAK_HALF_S);
    this.heardAt = now;
    if (Number.isFinite(r.speed) && r.speed > this.peak) this.peak = r.speed;
    if (r.where && (!this.where || r.where.courant / r.where.grid > this.where.courant / this.where.grid)) this.where = { ...r.where };
    if (r.cap > 0) { this.cap = r.cap; this.capGrid = r.capGrid && r.capGrid > 0 ? r.capGrid : Number.POSITIVE_INFINITY; this.capRate = r.capRate && r.capRate > 0 ? r.capRate : 0; }
    /*
      A fall in the sum is a layer gone (removed, its Thin Gap off, or a
      solver made again at a new grid): nothing new was capped, so the new
      sum is only the new baseline. Read as a start from nothing it would
      count every other layer's old capped steps as fresh ones.
    */
    if (r.capped < this.seenCapped || r.clamped < this.seenClamped) { this.seenCapped = r.capped; this.seenClamped = r.clamped; }
    const capped = r.capped - this.seenCapped, clamped = r.clamped - this.seenClamped;
    this.seenCapped = r.capped;
    this.seenClamped = r.clamped;
    this.capped += capped;
    this.clamped += clamped;
    this.fresh += capped;
  }

  /** Everything heard, from a governor rebuilt for a new ladder (`QualityGovernor.carry`): the plate did not change. */
  copyFrom(o: CarryWatch): void {
    this.peak = o.peak; this.where = o.where; this.capped = o.capped; this.clamped = o.clamped; this.cap = o.cap; this.capGrid = o.capGrid; this.capRate = o.capRate;
    this.seenCapped = o.seenCapped; this.seenClamped = o.seenClamped; this.heardAt = o.heardAt;
  }

  /** Capped steps heard since the last call, and forget them: what a judgement acts on once. */
  takeCapped(): number {
    const n = this.fresh;
    this.fresh = 0;
    return n;
  }

  /** The fastest face's cells a step on `grid` at `rate` steps a second, from the peak. */
  cellsAt(grid: number, rate: number): number {
    return rate > 0 ? this.peak * grid / rate : Number.POSITIVE_INFINITY;
  }

  /**
   * The cells a step the most substeps carry on `grid` (PLAN 47p-7c-2w-d):
   * the cap heard on `capGrid` and below, in proportion to the grid above
   * it; and at `rate`, where the reading says the cap is a length of time
   * (`capRate`, PLAN 46e-7e-3), times the step's share of the cap's step,
   * held to [1, 2] as the solver holds it (`carryShareOf`). The solver
   * rounds its count up to odd, so this is at or a little under what it
   * carries: a rung is never taken on room it does not have.
   */
  capAt(grid: number, rate?: number): number {
    const share = this.capRate > 0 && rate !== undefined && rate > 0 ? Math.min(2, Math.max(1, this.capRate / rate)) : 1;
    return this.cap * Math.max(1, grid / this.capGrid) * share;
  }

  /** Whether the carries would keep up on `grid` at `rate`: the peak's cells a step there under `CARRY_FIT` of that grid's cap at that rate. */
  fits(grid: number, rate: number): boolean {
    return this.cellsAt(grid, rate) <= CARRY_FIT * this.capAt(grid, rate);
  }
}

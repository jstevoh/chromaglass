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
 * - a rung is not climbed to where the carries would cap at its grid;
 * - and the rate is not halved under what an oil edge on the plate holds at
 *   (`holds`, PLAN 53-16r): the grid goes instead, and a plate already at
 *   thirty when oil is poured goes back to sixty a rung down.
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
  /**
   * The slowest step rate the oil's edge holds at (60, `CAP_PACE_RATE` in
   * src/gpu/wgsl/fluid/capFace.ts; PLAN 53-16r, 38h-16cy-6d), while any
   * layer's last step laid the edge's pull round oil that is on the plate;
   * 0 or left out with none. The pull is one semi-implicit step a solver
   * step, spread at sixty's width at every rate, and a step longer than a
   * sixtieth at that width is past its stability bound: the oil breaks
   * into mist. The solver says it with no readback (`edgeLaid`, set by
   * `capFaces` in src/gpu/fluid/passes.ts, handed on by the reads'
   * `carryHeard.edge`). See `holds`; the readings are in lib/governor.ts,
   * where a plate found at thirty is taken back to sixty.
   */
  edgeRate?: number;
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
/**
 * How long after the last step that laid an oil edge's pull the rate is
 * still held at the edge's (`holds`, PLAN 53-16r), in seconds. The pull is
 * laid on every step while oil is on the plate and Oil Tension is up, so
 * the reading only stops when the look goes or the dial reaches nothing; a
 * cord from the bass to Oil Tension takes it to nothing for a part of a
 * beat and back. Without a hold, a quiet half second would let the rate
 * halve (a second and a half of slow frames is all that asks) and the next
 * beat would find the oil at thirty. Five seconds is longer than any gap
 * between beats and than the governor's own verdicts (a second and a half,
 * then two and a half to settle), and short enough that a look with no oil
 * is governed as it always was by the time its first verdict could come.
 */
export const EDGE_HOLD_S = 5;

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
  /** The rate the oil's edge holds at, as last heard (`edgeRate`), and when; null before any and off a thin gap. */
  private edgeRate = 0;
  private edgeAt: number | null = null;

  /**
   * Fold in one frame's reading; `now` in seconds. A missing reading (no
   * thin gap, WebGL) is a plate with no substepped carries, which nothing can
   * cap: the peak goes with it, so a look without Thin Gap after a pressed
   * one is governed exactly as before 53-2.
   */
  hear(r: CarryReading | null | undefined, now: number): void {
    if (!r) { this.peak = 0; this.heardAt = now; this.edgeAt = null; return; }
    if (this.heardAt !== null && now > this.heardAt) this.peak *= Math.pow(0.5, (now - this.heardAt) / PEAK_HALF_S);
    this.heardAt = now;
    if (Number.isFinite(r.speed) && r.speed > this.peak) this.peak = r.speed;
    if (r.where && (!this.where || r.where.courant / r.where.grid > this.where.courant / this.where.grid)) this.where = { ...r.where };
    if (r.edgeRate !== undefined && r.edgeRate > 0) { this.edgeRate = r.edgeRate; this.edgeAt = now; }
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
    this.edgeRate = o.edgeRate; this.edgeAt = o.edgeAt;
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

  /**
   * Whether the oil's edge holds at `rate` steps a second (PLAN 53-16r,
   * 38h-16cy-6d): true with no edge's pull heard in the last `EDGE_HOLD_S`,
   * and at the edge's rate and above with one.
   *
   * What it is for. Halving the step rate was the governor's free move:
   * the same liquid, in steps twice as long. With oil on a thin gap it is
   * neither free nor safe. The edge's pull is stepped once a solver step
   * and its step is cut for a sixtieth (`edgeRate`), so at thirty the
   * poured oil breaks into mist; and the mist costs more than the halving
   * saved, so the plate at thirty computed fewer liquid seconds a second
   * than at sixty (the Air, Oil and Water at 512², 0.13 to 0.15 against
   * 0.21). So where the edge would not hold, the governor gives up a grid
   * instead, as it does where half the rate would cap the carries
   * (`fits`): a smaller grid is the same liquid drawn less sharply, and the
   * oil stays whole. What that costs the picture is in the plan's log for
   * 53-16r.
   *
   * Why the governor and not the step. No one step a frame passes both
   * `joinpace` and `filmrate` at thirty: each edge cell taking the share of
   * a step its worst wave can stand, the leak scaled by the rate, and the
   * spread at thirty's own width were all built and measured, and each
   * fails one or the other. What is still owed is the edge stepped twice
   * inside a thirty step, the only form in which thirty could be taken
   * again with oil on the plate; until then this is what keeps it whole.
   */
  holds(rate: number): boolean {
    if (this.edgeAt === null || this.heardAt === null || this.heardAt - this.edgeAt > EDGE_HOLD_S) return true;
    return rate >= this.edgeRate;
  }
}

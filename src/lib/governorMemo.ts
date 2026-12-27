import type { QualityRung } from './platform';

/**
 * Per-grid GPU step and pixel-drawing measurements (`StepMemo`, PLAN 47p-7c-2r,
 * 47p-7c-2s, 47p-7c-2w-e) and ladder-scoped failure memory carried across
 * `QualityGovernor.carry` rebuilds (PLAN 14c-governor).
 *
 * Moved out of `src/lib/governor.ts` as a pure move (PLAN 47p-7c-2s-a): no
 * behaviour changed, and `governor.ts` re-exports `StepMemo` so nothing
 * outside `src/lib` changes its imports.
 */

/**
 * A step measured on another plate is not this one's. A look's layers are
 * the step, so when the step on the grid the plate is on stays more than
 * `MEMO_DRIFT` from what was kept for it for `MEMO_DRIFT_S`, the plate has
 * changed (a new look, a layer on, a GPU gone hot) and every grid's
 * measurement is let go: Lava's 768² step is about 7.8 ms and the Clock's
 * 4.0, so a change of look is seen. Held for seconds, because the average
 * is noisy: on one plate the Mac's read 3.6 to 5.0 ms at 512² over a minute
 * (up to 17% from its mean), and one hitch of 25 ms in the GPU's timing
 * moves it 25% for a few frames (the check-skeptic: a jump of one frame
 * cleared the memory, and the Clock went back to a 1024² it had measured
 * over). Five seconds, not three: starting the recorder on the Mac slows
 * every pass for about three (long frames of 100 to 140 ms, 12-08 run2).
 */
const MEMO_DRIFT = 0.35;
const MEMO_DRIFT_S = 5;

/**
 * A rung's drawing, measured, instead of guessed from its pixels (PLAN
 * 47p-7c-2w-e, `drawAt`, `rungKey`).
 *
 * What was reported: on the owner's 120 Hz MacBook Pro Galaxy never drew at
 * two pixels to the point (`npm run toprung`, 12-12: 0% of its time, every
 * way), and the owner's eye reads one pixel on a Retina panel as "pixelated
 * and shitty". The governor priced the two-pixel rung as the one-pixel
 * drawing times its pixels, four: Galaxy's 2.8 ms at 512² and one pixel came
 * to 11.2, with a 3.4 ms step 14.6 against 11, and the rung was never tried.
 * What the Mac measured, pinned on each (`npm run framecost -- --display
 * native --query rung=1|2`, 12-12, origin/main 31c021e): the drawing 2.75 ms
 * at one pixel and 4.98 at two, 1.8 times for four times the pixels, the
 * whole frame 8.4 ms of GPU work and not one refresh of 120.5 Hz missed in
 * 24 s. The plate pass went 1.96 → 4.16 (2.1 times), and the particle splat
 * (0.8 ms) is drawn on the solver's grid at any pixels. So the four is a
 * ceiling, not an estimate: some of a drawing is the grid's and some is the
 * pass's own starting, as the step is mostly the cost of starting its passes
 * at 512² on that GPU (`stepAt`).
 *
 * So the drawing is kept per rung, grid and pixels, as the step is per grid,
 * and a rung that has been drawn on is priced at what it cost. The one rung
 * above the opening one that only adds pixels is tried by the same rules as
 * an untried grid (`EXPLORE_UNDER`, `EXPLORE_OVER`): Galaxy's opening rung
 * prices 6.1 of 11 and its pixels by four 14.6, under 22, so it goes, holds
 * at 8.4 and stays. A look whose drawing really is four times goes, settles
 * over `LEAVE_OVER` and comes back, its measured drawing then pricing it out
 * for as long as the look plays; and its grid is not counted left
 * (`leftAt`), since the grid held: only pixels went (`pixelsLeftAt`). One
 * left more than `SUSPECT_OVER` over is tried again as untried when its
 * retry clock runs out, as a grid is: a recorder starting, or another app
 * taking the GPU for a few seconds, is not what the pixels cost.
 */
export const rungKey = (r: QualityRung): string => `${r.grid}@${r.dpr}`;

/**
 * How long the plate must hold one rung, with no move of any kind, before
 * that rung is kept as the one this GPU and look settle on (`held` in
 * `StepMemo`, PLAN 47p-7c-2s), the rung the next launch opens on.
 *
 * Why a hold and not the last rung measured: the memo outlives the session,
 * and the session can end anywhere. Chemical Clock on the Air tries 1024²
 * for under five seconds before it gives it back (`npm run rungs`, the
 * 47p-7c-2r lines), and retries it every 90 s and more; a launch that
 * opened on whatever rung the app was closed on would open on 1024² about
 * one close in twenty, and spend the first seconds of a show on a grid the
 * GPU cannot hold. Thirty seconds is six of those tries long and four
 * `UP_AFTER_S` windows: a climb that is going to be undone is undone well
 * inside it, and a show that has held its rung that long has found it.
 * Shorter than `FORGIVE_AFTER_S`'s ten minutes on purpose: that clock
 * forgives failures, which is a stronger claim than naming a rung to open on,
 * and a launch that is closed after five minutes should still teach the next.
 */
export const HELD_AFTER_S = 30;

/** Step rate (steps a second) assumed for a persisted `StepMemo` saved before `rate` was kept (PLAN 53-2b-4). */
export const DEFAULT_MEMO_RATE = 60;

/** Per-grid GPU step measurements kept across sessions for one GPU, look and solver build (PLAN 47p-7c-2s). */
export interface StepMemo {
  /** Grid size → measured solver step time (ms). */
  stepAt: Record<number, number>;
  /** Grid size → work/budget ratio when a climb to it was undone (`over` or `LAG_BEHIND`). */
  leftAt: Record<number, number>;
  /**
   * The rung the plate last held for `HELD_AFTER_S` with no move: what the
   * next launch on this GPU and look opens on (`openOnHeld`). Absent until a
   * rung has been held that long; dropped with the steps when they drift.
   */
  held?: { grid: number; dpr: number };
  /**
   * The step rate (steps a second) `stepAt` was measured in (PLAN 53-2b-4).
   * Absent in memos saved before it, which are read as sixty's (`DEFAULT_MEMO_RATE`).
   */
  rate?: number;
}

/** Timed rung failures remembered per ladder across `carry` rebuilds when a wall comes and goes (14c-governor). */
export interface CarriedLadder {
  failed: Map<number, number>;
  counts: Map<number, number>;
  steps: number;
  steppedDownStart?: number;
}

/** Ladder-scoped failure memory carried across `QualityGovernor.carry` rebuilds (PLAN 14c-governor). */
export class CarriedLadders {
  readonly ladders = new Map<string, CarriedLadder>();
  /** Grids that could not be built (`failRung`, `Infinity`), remembered by grid across ladders (14c-governor). */
  readonly failedGrids = new Set<number>();
}

const ladderKey = (rs: QualityRung[]): string => rs.map((x) => `${x.grid}@${x.dpr}`).join(' ');

/**
 * Copy and merge ladder-scoped rung failures, counts and `steps` from `from`
 * onto `next` across a wall coming or going (PLAN 14c-governor).
 */
export function carryLadderMemory(
  from: {
    carried: CarriedLadders;
    rungs: QualityRung[];
    failed: Map<number, number>;
    failCountsRung: Map<number, number>;
    steps: number;
    everSteppedDown: boolean;
    start: number;
  },
  next: {
    carried: CarriedLadders;
    rungs: QualityRung[];
    failed: Map<number, number>;
    failCountsRung: Map<number, number>;
    start: number;
    index: number;
    everSteppedDown: boolean;
    retryAfterRung: (at: number) => number;
  },
  now: number,
  pin: boolean,
): { start: number; index: number; steps: number; everSteppedDown: boolean } {
  for (const [k, v] of from.carried.ladders) {
    next.carried.ladders.set(k, {
      failed: new Map(v.failed),
      counts: new Map(v.counts),
      steps: v.steps,
      steppedDownStart: v.steppedDownStart,
    });
  }
  for (const g of from.carried.failedGrids) next.carried.failedGrids.add(g);
  const fromKey = ladderKey(from.rungs);
  const fromMem = next.carried.ladders.get(fromKey) ?? {
    failed: new Map<number, number>(),
    counts: new Map<number, number>(),
    steps: from.steps,
    steppedDownStart: from.everSteppedDown ? from.start : undefined,
  };
  fromMem.steps = from.steps;
  if (from.everSteppedDown) {
    fromMem.steppedDownStart = fromMem.steppedDownStart !== undefined
      ? Math.min(fromMem.steppedDownStart, from.start)
      : from.start;
  }
  from.rungs.forEach((r, i) => {
    const failedAt = from.failed.get(i);
    const count = from.failCountsRung.get(i) ?? 0;
    if (failedAt === Number.POSITIVE_INFINITY) next.carried.failedGrids.add(r.grid);
    if (failedAt !== undefined) {
      const prev = fromMem.failed.get(i) ?? -Infinity;
      fromMem.failed.set(i, Math.max(failedAt, prev));
    }
    if (count > 0) {
      const prev = fromMem.counts.get(i) ?? 0;
      fromMem.counts.set(i, Math.max(count, prev));
    }
  });
  next.carried.ladders.set(fromKey, fromMem);

  let nextStart = next.start;
  let nextIndex = next.index;
  let everSteppedDown = next.everSteppedDown;

  const nextKey = ladderKey(next.rungs);
  const mem = next.carried.ladders.get(nextKey);
  if (mem) {
    for (const [i, t] of mem.failed) next.failed.set(i, t);
    for (const [i, c] of mem.counts) next.failCountsRung.set(i, c);
    if (mem.steppedDownStart !== undefined && mem.steppedDownStart < nextStart) {
      nextStart = mem.steppedDownStart;
      everSteppedDown = true;
    }
  }
  next.rungs.forEach((r, i) => {
    if (next.carried.failedGrids.has(r.grid)) next.failed.set(i, Number.POSITIVE_INFINITY);
  });
  if (!pin) {
    while (nextIndex < next.rungs.length - 1 && next.failed.get(nextIndex) === Number.POSITIVE_INFINITY) {
      nextIndex += 1;
      everSteppedDown = true;
    }
  }
  const ladderRungWaiting = mem !== undefined && [...mem.failed.entries()].some(
    ([i, t]) => Number.isFinite(t) && now - t < next.retryAfterRung(i),
  );
  const steps = ladderRungWaiting ? Math.max(from.steps, mem.steps) : from.steps;
  return { start: nextStart, index: nextIndex, steps, everSteppedDown };
}

/**
 * The governor's memo state: settled step and drawing costs, leave ratios,
 * held rung, crossfade handover guard, and drift clock.
 */
export class GovernorMemo {
  /** Each grid's step as measured once the plate had settled on it (ms, PLAN 47p-7c-2r, `MEMO_DRIFT`). */
  readonly stepAt = new Map<number, number>();
  /** Each rung's drawing as measured when its step was kept (ms, `rungKey`, PLAN 47p-7c-2w-e); this look's only. */
  readonly drawAt = new Map<string, number>();
  /** How far over the budget each pixel rung was when it was left (`rungKey`, `SUSPECT_OVER`): `leftAt`'s, for pixels. */
  readonly pixelsLeftAt = new Map<string, number>();
  /** Since when the step on this grid has been more than `MEMO_DRIFT` from the one kept for it. */
  driftSince: number | null = null;
  /** How far over the budget each grid was when a climb to it was undone (`SUSPECT_OVER`). */
  readonly leftAt = new Map<number, number>();
  /** The step rate (steps a second) `stepAt` is currently expressed in, or 0 before any cost is settled or loaded (PLAN 53-2b-4). */
  rate = 0;
  /** The rung held `HELD_AFTER_S` with no move, kept for the next launch (`StepMemo.held`, PLAN 47p-7c-2s). */
  held: { grid: number; dpr: number } | null = null;
  /** This governor opened on a held rung (`openOnHeld`) and has not moved since: the opening is still the memo's, not a verdict of its own. */
  openedOnHeld = false;
  /** True while a look crossfade is handing over, so partial transition steps do not clear the incoming look's memo. */
  handover = false;

  /**
   * Copy what belongs to the plate, not the ladder, across a `carry` rebuild
   * (PLAN 47p-7c-2r): a wall coming does not make a grid cheaper.
   */
  copyFrom(from: GovernorMemo): void {
    for (const [grid, ms] of from.stepAt) this.stepAt.set(grid, ms);
    for (const [grid, ratio] of from.leftAt) this.leftAt.set(grid, ratio);
    this.held = from.held;
    this.rate = from.rate;
    this.handover = from.handover;
  }

  /**
   * A climbed rung left for rung `toRung`, `work` over the budget: its grid
   * counted left (`leftAt`), or where only pixels go, the pixels
   * (`pixelsLeftAt`, PLAN 47p-7c-2w-e): the grid held.
   */
  leaving(rung: QualityRung, toRung: QualityRung | undefined, work: number, budgetMs: number): void {
    if (toRung?.grid === rung.grid) this.pixelsLeftAt.set(rungKey(rung), work / budgetMs);
    else this.leftAt.set(rung.grid, work / budgetMs);
  }

  /** Snapshot of the per-grid step measurements kept by this governor (PLAN 47p-7c-2s). */
  snapshot(): StepMemo {
    const stepAt: Record<number, number> = {};
    const leftAt: Record<number, number> = {};
    for (const [g, ms] of this.stepAt) if (Number.isFinite(ms) && ms > 0) stepAt[g] = ms;
    for (const [g, ratio] of this.leftAt) if (Number.isFinite(ratio) && ratio > 0) leftAt[g] = ratio;
    const out: StepMemo = this.held ? { stepAt, leftAt, held: { ...this.held } } : { stepAt, leftAt };
    if (this.rate > 0 && Number.isFinite(this.rate)) out.rate = this.rate;
    return out;
  }

  /** Replace per-grid measurements from a persisted memo for this GPU, look and solver build (PLAN 47p-7c-2s). */
  load(memo: StepMemo | null | undefined): void {
    this.stepAt.clear();
    this.leftAt.clear();
    this.drawAt.clear();
    this.pixelsLeftAt.clear();
    this.driftSince = null;
    this.held = null;
    this.rate = 0;
    if (!memo) return;
    for (const [k, v] of Object.entries(memo.stepAt ?? {})) {
      const g = Number(k);
      if (Number.isFinite(g) && g > 0 && typeof v === 'number' && Number.isFinite(v) && v > 0) this.stepAt.set(g, v);
    }
    for (const [k, v] of Object.entries(memo.leftAt ?? {})) {
      const g = Number(k);
      if (Number.isFinite(g) && g > 0 && typeof v === 'number' && Number.isFinite(v) && v > 0) this.leftAt.set(g, v);
    }
    const h = memo.held;
    if (h && typeof h.grid === 'number' && typeof h.dpr === 'number' && h.grid > 0 && h.dpr > 0 && Number.isFinite(h.grid) && Number.isFinite(h.dpr)) {
      this.held = { grid: h.grid, dpr: h.dpr };
    }
    // Entries saved before `rate` existed hold sixty's costs, so an absent or invalid rate reads as sixty's (PLAN 53-2b-4).
    if (this.stepAt.size > 0) {
      const r = memo.rate;
      this.rate = typeof r === 'number' && Number.isFinite(r) && r > 0 ? r : DEFAULT_MEMO_RATE;
    }
  }

  /**
   * Open on the rung this GPU and look last held (`StepMemo.held`, PLAN
   * 47p-7c-2s, 47p-7c-2x), in place of the ladder's opening rung, above or
   * below it. Returns the rung index to open on, or null when left alone.
   *
   * What was wrong: the steps of every grid were kept across launches, but a
   * launch still opened on the ladder's start (512² on a laptop). Above it,
   * Chemical Clock on the Air spent its first ten seconds climbing to 768²
   * every time. Below it, `openOnHeld` originally searched only
   * `i < this.start`, so on the 2026-12-18 Air reading (47p-7c-2x) a second
   * launch whose memo held 384² (Chemical Clock) or 256² (Lava Lamp) still
   * opened at 512² and spent eight seconds walking 512 → 384 → 256 (200/229
   * samples over 11 ms, worst 102 ms for Clock; 93/232, worst 182 ms for Lava
   * Lamp). A climb or step-down is how a governor learns what it does not
   * know; at launch, on a GPU and look it has watched for half a minute or
   * more on this solver build, it knows.
   *
   * Why the held rung and not the measured steps priced against the budget:
   * a price needs the drawing's cost, the step rate and the screen's
   * refresh, none of which a launch has measured yet (`drawAt` is this
   * look's only and not kept), and a price wrong by a tenth opens on a grid
   * one rung off. The held rung is the verdict all of those reached together
   * on this machine. A wrong one corrects itself either way: above start,
   * `LEAVE_OVER` and the slow/lag verdicts take it back within `DOWN_AFTER_S`
   * of the settling and count it in `leftAt`; below start, a faster launch
   * trips `MEMO_DRIFT` and climbs back to `start` once it clears.
   *
   * What it leaves alone: `start` stays the ladder's, so renders
   * (`openingRung`), ambient mode (which never sits above the opening rung)
   * and "stepped down" keep their meaning; a pinned or ambient governor, one
   * that has already moved, a rung that could not be built (`failRung`), and
   * a held rung equal to `start` are not opened on. An exact rung, grid and
   * pixels: the same grid at other pixels is another rung, priced by
   * `drawAt`, which a launch has not measured.
   */
  openOnHeld(
    rungs: QualityRung[],
    start: number,
    index: number,
    failed: Map<number, number>,
    pinned: boolean,
    ambient: boolean,
  ): number | null {
    if (pinned || ambient) return null;
    // A look that replaces the launch's first one within the window (the
    // engine's `LOOK_AT_LAUNCH_S`) re-opens. When the first look's held rung
    // was opened on and nothing has moved since, that opening was its memo's,
    // not this plate's verdict: undo it, so a look never held opens at the
    // ladder's start rather than on the last look's grid (a review found a
    // held 768² carried to a look this GPU had never played).
    const undo = this.openedOnHeld && index !== start;
    if (index !== start && !undo) return null;
    let next = start;
    this.openedOnHeld = false;
    if (this.held) {
      const { grid, dpr } = this.held;
      for (let i = 0; i < rungs.length; i++) {
        if (i === start) continue;
        const r = rungs[i];
        if (r.grid !== grid || r.dpr !== dpr) continue;
        if (failed.get(i) === Number.POSITIVE_INFINITY) break;
        next = i;
        this.openedOnHeld = true;
        break;
      }
    }
    return next;
  }

  /** Pause `MEMO_DRIFT` while a look crossfade is blending two looks so the outgoing look does not wipe the incoming look's memo. */
  setHandover(on: boolean): void {
    this.handover = on;
    if (on) this.driftSince = null;
  }

  /** Keep the rung the plate has held `HELD_AFTER_S` (`StepMemo.held`); returns true when changed so the governor emits. */
  keepHeld(rung: QualityRung, pinned: boolean, ambient: boolean): boolean {
    // Ambient holds the opening rung by rule, not because the GPU found it: no verdict on the next launch.
    if (this.handover || pinned || ambient) return false;
    if (this.held && this.held.grid === rung.grid && this.held.dpr === rung.dpr) return false;
    this.held = { grid: rung.grid, dpr: rung.dpr };
    return true;
  }

  /**
   * Keep the step of the grid the plate has settled on (`stepAt`, PLAN
   * 47p-7c-2r). Kept once a visit, when the settling ends, and again as it
   * leaves (`moved`), and not every frame: a value that followed the step
   * frame by frame could never be seen to change. Measured against it, a
   * step that has stayed more than `MEMO_DRIFT` away for `MEMO_DRIFT_S` is a
   * different plate, and every grid's measurement goes with the one that
   * changed. Leaving, the step is kept as it stands, with no verdict on it.
   * Returns true when the memo changed so the governor emits.
   */
  remember(
    now: number,
    rung: QualityRung,
    costRung: QualityRung,
    emaStep: number,
    emaDraw: number,
    leaving = false,
    stepRate = 0,
  ): boolean {
    // `costRung` is the rung the step was last measured on: the one being left, in `moved`, its index already changed.
    if (!(emaStep > 0) || (!leaving && (this.handover || costRung !== rung))) return false;
    const grid = costRung.grid;
    if (leaving) {
      this.stepAt.set(grid, emaStep);
      this.drawAt.set(rungKey(costRung), emaDraw);
      if (stepRate > 0) this.rate = stepRate;
      return true;
    }
    if (!this.drawAt.has(rungKey(costRung))) this.drawAt.set(rungKey(costRung), emaDraw);
    const kept = this.stepAt.get(grid);
    if (kept === undefined) {
      this.stepAt.set(grid, emaStep);
      if (stepRate > 0) this.rate = stepRate;
      return true;
    }
    if (Math.abs(emaStep / kept - 1) <= MEMO_DRIFT) { this.driftSince = null; return false; }
    this.driftSince ??= now;
    if (now - this.driftSince < MEMO_DRIFT_S) return false;
    this.stepAt.clear();
    this.leftAt.clear();
    this.drawAt.clear();
    this.pixelsLeftAt.clear();
    this.held = null;
    this.stepAt.set(grid, emaStep);
    this.drawAt.set(rungKey(costRung), emaDraw);
    if (stepRate > 0) this.rate = stepRate;
    this.driftSince = null;
    return true;
  }

  /** Clear transient drift and held-opening markers after a move. */
  onMoved(): void {
    this.driftSince = null;
    this.openedOnHeld = false;
  }
}

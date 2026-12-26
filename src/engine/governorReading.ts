/**
 * The quality governor's readings as plain data, for a page whose engine is
 * on another thread (PLAN 50d-5e-3b).
 *
 * What was wrong. The handle's `governor()` hands out the governor itself
 * (`lib/governor.ts`, `QualityGovernor`): an object with the frame clock's
 * rings, the step memo's callback and the ladder's own state in it, read
 * live by whoever holds it. That is fine while the engine and its reader
 * share a thread. Behind `?engine=worker` the governor lives in the worker,
 * and an object with methods and getters does not survive a `postMessage`:
 * a structured clone of it drops every getter (they are the prototype's),
 * so `rung`, `stepRate` and the rest would arrive undefined, which reads as
 * a broken governor rather than a missing one. So the worker's handle
 * answered null, and every reader of `window.chromaglassGovernor()` (the
 * soak's grid and step rate, the remote mix's ladder, the desktop check's
 * step rate) saw "the plate is not up" on a plate that was.
 *
 * What crosses instead is this reading: each value a reader asks the
 * governor for, copied out at one moment. The handle's type is the reading
 * too, so a caller is written against what both threads can give it. On the
 * page's own thread the handle still returns the live governor, which has
 * every one of these fields (the typecheck holds that: `QualityGovernor` is
 * assignable to `GovernorReading`), so nothing a check reads there changes;
 * in a worker the host copies a reading out ten times a second and pushes it
 * with the other answers a page reads on every move (`workerLane.ts`,
 * `WorkerReads`), since a reader calls `governor()` and uses the answer in
 * the same breath and cannot wait on an ask.
 *
 * What is left out, and why. The three logs (`moveLog`, `fedLog`, `trail`)
 * grow with the show, and a push ten times a second is no place for a list
 * that only gets longer; a check that wants the moves asks the debug
 * report, whose `governor` key carries the governor's own fields (the move
 * log among them) across by ask (`debug.ts`, the host's `cloneable`). The
 * carry watch and the memo callback are the governor's working parts, not
 * readings. The rung the ladder started on is private to the class and is
 * read off the live object by one Mac check (`scripts/macshell-ambient.mjs`);
 * it is not carried, and the plan log entry for this change says so, since
 * that check will need a public reading of it before the worker is the
 * default host (50d-5f).
 */
import type { QualityGovernor, PostLevel } from '../lib/governor';
import type { QualityRung } from '../lib/platform';

/** One moment of the governor: what its readers ask it for, as values. */
export interface GovernorReading {
  /** The ladder, best rung first. */
  readonly rungs: readonly QualityRung[];
  /** The rung in force (its `grid` is the GPU solver's edge). */
  readonly rung: QualityRung;
  readonly rungIndex: number;
  /** The rung the show opened on. */
  readonly openingRung: QualityRung;
  readonly ambient: boolean;
  /** How many rungs this device has failed to hold. */
  readonly failedCount: number;
  /** Solver steps a second. */
  readonly stepRate: number;
  readonly steppedDown: boolean;
  readonly postLevel: PostLevel;
  /** The frame clock's medians, in ms. */
  readonly frameMs: number;
  readonly paceMs: number;
  readonly workMs: number;
  readonly stepMs: number;
  readonly lagMs: number;
  readonly drawMs: number;
  /** Frames the governor has been fed. */
  readonly fedCount: number;
}

/** The governor's readings now, as a plain copy that survives a structured clone. */
export function governorReading(g: QualityGovernor): GovernorReading {
  return {
    rungs: g.rungs.map((r) => ({ ...r })),
    rung: { ...g.rung },
    rungIndex: g.rungIndex,
    openingRung: { ...g.openingRung },
    ambient: g.ambient,
    failedCount: g.failedCount,
    stepRate: g.stepRate,
    steppedDown: g.steppedDown,
    postLevel: g.postLevel,
    frameMs: g.frameMs,
    paceMs: g.paceMs,
    workMs: g.workMs,
    stepMs: g.stepMs,
    lagMs: g.lagMs,
    drawMs: g.drawMs,
    fedCount: g.fedCount,
  };
}

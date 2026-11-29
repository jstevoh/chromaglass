/**
 * The GPU's self-heal, out-of-memory and picture-upload guards (PLAN 50c-3,
 * 19ai-10: the frame loop's third piece out of React).
 *
 * Moved verbatim from the frame loop's `useEffect` in
 * `components/LiquidVisualizer.tsx` (`healStage`, `lastOutOfMemory` and
 * `outOfMemory`, and `uploadFailed` and `upload`). Every line below is main's
 * line less two spaces of indent, except the four lines that read the effect's
 * own `let`s (`stage`, `renderer`, `cancelled`), which come in as getters so a
 * guard called after a device starts or rebuilds sees the current stage and
 * renderer. `lastOutOfMemory` and `uploadFailed` move into `makeGuards`'s own
 * scope: both lived per effect run and nothing outside these functions reads or
 * writes them.
 *
 * `scopedFrame` (`SCOPE_EVERY`, `scopeCount`, `scopeSoon`) stays in the effect
 * for now (PLAN 50c-3a): five lines in `size` and `drawFrame` assign
 * `scopeSoon = 2` directly when canvas-sized targets are allocated, and
 * `scopedFrame` counts `scopeSoon--` down on the frame's path.
 */
import type { Box } from './types';
import type { PlateRenderer } from '../sim/frameTypes';
import type { QualityGovernor } from '../lib/governor';
import type { WebGPUStage } from '../gpu/stage';
import type { GpuFailure } from '../gpu/device';
import * as crashLog from '../lib/crashLog';

/**
 * The boxes and callbacks the guards read and call, each the component's own
 * ref or function of the same name.
 */
export interface GuardRefs {
  selfHealsRef: Box<number[]>;
  glLostRef: Box<boolean>;
  gridCapRef: Box<number>;
  governorRef: Box<QualityGovernor | null>;
  stageRef: Box<{ width: number; height: number } | null>;
  govern: (r: PlateRenderer, fresh: boolean) => void;
  setGpuFailure: (failure: GpuFailure | null) => void;
}

/**
 * The effect's own `let`s the guards read: `stage` for destroying a wedged
 * device, `renderer` and `cancelled` for rebuilding a projector's ladder after
 * running out of memory.
 */
export interface GuardGetters {
  getStage: () => WebGPUStage | null;
  getRenderer: () => PlateRenderer | null;
  getCancelled: () => boolean;
}

/**
 * Build the stage self-heal, out-of-memory step-down and picture-upload guards
 * for one run of the frame loop's effect.
 */
export function makeGuards(refs: GuardRefs, getters: GuardGetters) {
  const { selfHealsRef, glLostRef, gridCapRef, governorRef, stageRef, govern, setGpuFailure } = refs;
  const { getStage, getRenderer, getCancelled } = getters;
  /**
   * Rebuild the stage from nothing: destroy the device, and the loss
   * handler does the rest — a new device, every pass built again, the look
   * laid again. The one cure for GPU objects that have gone invalid, which
   * nothing else can repair. Three in a minute and it stops, because
   * whatever it is is not something a rebuild fixes.
   */
  const healStage = (why: string): boolean => {
    const now = performance.now();
    const heals = selfHealsRef.current.filter((t) => now - t < 60_000);
    selfHealsRef.current = heals;
    if (heals.length >= 3) {
      crashLog.record('fatal', 'heal', `${why} — and ${heals.length} rebuilds in the last minute did not cure it`);
      return false;
    }
    if (!getStage() || glLostRef.current) return false;
    heals.push(now);
    console.error(`ChromaGlass: ${why}; rebuilding the stage.`);
    getStage()!.device.destroy();
    return true;
  };

  /**
   * The GPU ran out of memory at this grid. Remember it across rebuilds,
   * and step down: in place when the governor has a rung to spare, by a
   * rebuild when it does not.
   */
  let lastOutOfMemory = -Infinity;
  const outOfMemory = (grid: number, detail: string) => {
    // One shortage reports once per object that failed — a dozen textures
    // in a solver — and it is one step down, not a dozen.
    const at = performance.now();
    if (at - lastOutOfMemory < 2000) return;
    lastOutOfMemory = at;
    gridCapRef.current = Math.min(gridCapRef.current, grid - 1);
    const governor = governorRef.current;
    console.warn(`ChromaGlass: out of GPU memory at ${grid}² (${detail}); capping the grid below it.`);
    /*
      On a projector the ladder is rebuilt under the cap instead: its rungs
      below the opening grid are all at half the stage, so stepping down
      from a grid that ran out of memory would give up the wall's pixels
      for good along with the grid (`stageLadder`). The new ladder opens
      at the largest grid that fits, on the whole stage.
    */
    if (governor && stageRef.current && getRenderer() && !getCancelled()) {
      govern(getRenderer()!, true);
      return;
    }
    if (governor && governor.failRung(performance.now() * 0.001)) return;
    if (!healStage(`out of GPU memory at the smallest grid (${grid}²)`)) {
      setGpuFailure({ failure: 'no-adapter', detail: `out of GPU memory even at ${grid}²` });
    }
  };

  /** A picture upload that may throw, logged once per kind rather than every frame. */
  const uploadFailed = new Set<string>();
  const upload = (what: string, fn: () => void) => {
    try {
      fn();
      uploadFailed.delete(what);
    } catch (err) {
      if (!uploadFailed.has(what)) console.warn(`ChromaGlass: the ${what} picture would not upload; leaving it out.`, err);
      uploadFailed.add(what);
    }
  };

  return { healStage, outOfMemory, upload };
}

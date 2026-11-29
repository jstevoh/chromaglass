/**
 * The GPU's guards: the self-heal that rebuilds the stage, the out-of-memory
 * step down, the error scopes on one frame in sixty, and the fence around a
 * picture's upload (PLAN 50c, 19ai-10: the frame loop's third piece out of
 * React; docs/stability-plan.md S2 for why each exists).
 *
 * Moved verbatim from the frame loop's `useEffect` in
 * `components/LiquidVisualizer.tsx` (the block that began "Rebuild the stage
 * from nothing" and ran to `upload`). The refs it read as the effect's closure
 * it now reads from `refs`, destructured under the same names, and the four
 * guards come back under the names the rest of the effect calls them by, bound
 * at the block's old place (after the debug report, before the governor), so
 * nothing that calls them changed.
 *
 * Their own counters moved with them and are nobody else's: `lastOutOfMemory`
 * (one shortage is one step down, however many textures report it),
 * `scopeCount` (which frame in sixty is scoped) and `uploadFailed` (which
 * picture has already said it would not upload). Each was grepped: nothing
 * outside the block read or wrote any of them.
 *
 * `scopeSoon` is the one that was not the block's alone. `scopedFrame` counts
 * it down every frame, so it is the guards' state and lives here, beside
 * `scopeCount`. But five places in the effect armed it after building
 * something at the canvas's size (`scopeSoon = 2`: the resize, the camera, the
 * post chain, the projector pass, a new picture source). A getter and a setter
 * for a counter the guard decrements every frame would be two calls in every
 * frame for a write that happens a handful of times a show (the ceremony
 * `.claude/rules/gpu.md` rules out), and state the loop counts on wants one
 * owner. So the guards own it and hand back `scopeNext(frames)`, and those
 * five lines read `scopeNext(2)` for `scopeSoon = 2`: the only text outside
 * the block that changed, each on a branch that runs when a pass is built,
 * never on a plain frame.
 *
 * The effect's own `let`s the block reads come in as getters, and those are
 * the only other changed lines: `stage` in `healStage`, `renderer` and
 * `cancelled` in `outOfMemory` (read once, into consts of the same names, just
 * before the one line that reads them, so that line is the same text), and
 * `camera`, `chain`, `projector` and `cancelled` in `scopedFrame` (read where
 * they were, on a scoped frame only, so the fifty-nine unscoped frames call no
 * getter; `cancelled` is read inside the popped scope's promise, after the
 * frame, as the closure read it then). `govern` is declared in the effect
 * after this block, so the component passes a function that calls it, as it
 * passes `outOfMemory` to the debug report.
 *
 * Frame-path cost: `scopedFrame` wraps every frame's draw, and its unscoped
 * path is the lines it was (one compare, one increment, one modulo). The refs
 * and getters are built once per effect run, never in a frame.
 */
import type { Box } from './types';
import type { FluidSimulation } from '../sim/fluidSimulation';
import type { PlateRenderer } from '../sim/frameTypes';
import type { QualityGovernor } from '../lib/governor';
import * as crashLog from '../lib/crashLog';
import type { WebGPUStage } from '../gpu/stage';
import type { WebGPUCamera } from '../gpu/camera';
import type { WebGPUOutput } from '../gpu/output';
import type { WebGPUPostChain } from '../gpu/post';
import type { GpuFailure } from '../gpu/device';

/** The boxes the guards read and write, each the component's ref of the same name, and the two calls they make out. */
export interface GuardRefs {
  selfHealsRef: Box<number[]>;
  glLostRef: Box<boolean>;
  gridCapRef: Box<number>;
  governorRef: Box<QualityGovernor | null>;
  stageRef: Box<{ width: number; height: number } | null>;
  fluidsRef: Box<FluidSimulation[]>;
  /** The component's state setter for the failure screen. */
  setGpuFailure: (failure: GpuFailure | null) => void;
  /** The governor's feed (`govern` in the effect): rebuild the ladder under the new cap. */
  govern: (r: PlateRenderer, fresh: boolean) => void;
}

/** The effect's own `let`s the guards read, as getters, so a guard called after a rebuild sees the new ones. */
export interface GuardLets {
  getStage: () => WebGPUStage | null;
  getRenderer: () => PlateRenderer | null;
  getCancelled: () => boolean;
  getCamera: () => WebGPUCamera | null;
  getChain: () => WebGPUPostChain | null;
  getProjector: () => WebGPUOutput | null;
}

export interface Guards {
  healStage: (why: string) => boolean;
  outOfMemory: (grid: number, detail: string) => void;
  scopedFrame: <T>(device: GPUDevice, draw: () => T) => T;
  upload: (what: string, fn: () => void) => void;
  /** Scope the next `frames` frames: called after anything that allocates at the canvas's size. */
  scopeNext: (frames: number) => void;
}

export function makeGuards(refs: GuardRefs, lets: GuardLets): Guards {
  const { selfHealsRef, glLostRef, gridCapRef, governorRef, stageRef, fluidsRef, setGpuFailure, govern } = refs;
  const { getStage, getRenderer, getCancelled, getCamera, getChain, getProjector } = lets;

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
    const stage = getStage();
    if (!stage || glLostRef.current) return false;
    heals.push(now);
    console.error(`ChromaGlass: ${why}; rebuilding the stage.`);
    stage.device.destroy();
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
    const renderer = getRenderer(), cancelled = getCancelled();
    if (governor && stageRef.current && renderer && !cancelled) {
      govern(renderer, true);
      return;
    }
    if (governor && governor.failRung(performance.now() * 0.001)) return;
    if (!healStage(`out of GPU memory at the smallest grid (${grid}²)`)) {
      setGpuFailure({ failure: 'no-adapter', detail: `out of GPU memory even at ${grid}²` });
    }
  };

  /*
    Error scopes on the frame (docs/stability-plan.md, S2).

    The uncaptured-error listener can count GPU errors but cannot say which
    frame, or which of the things built that frame, produced them. So one
    frame in sixty is drawn inside a validation scope and an out-of-memory
    scope, and so are the two frames after anything that allocates at the
    canvas's size — a resize, the camera, the post chain, the projector pass
    — which is where running out of memory happens that is not the solver's.
    A caught error is logged with the frame it came from and what had just
    been built, and out of memory steps the grid down like any other.
  */
  const SCOPE_EVERY = 60;
  let scopeCount = 0;
  let scopeSoon = 0;
  const scopedFrame = <T,>(device: GPUDevice, draw: () => T): T => {
    const soon = scopeSoon > 0;
    if (soon) scopeSoon--;
    const scoped = soon || ++scopeCount % SCOPE_EVERY === 0;
    if (!scoped) return draw();
    const built = [getCamera() && 'camera', getChain() && 'post chain', getProjector() && 'projector'].filter(Boolean).join(', ') || 'plate only';
    device.pushErrorScope('out-of-memory');
    device.pushErrorScope('validation');
    try {
      return draw();
    } finally {
      const where = `${soon ? 'the frame after a resize or a new pass' : 'a sampled frame'} (${built})`;
      void device.popErrorScope().then((err) => {
        if (err && !getCancelled()) console.error(`WebGPU validation error in ${where}: ${err.message.slice(0, 300)}`);
      }, () => { /* the device went; the loss handler has it */ });
      void device.popErrorScope().then((err) => {
        if (err && !getCancelled()) outOfMemory(fluidsRef.current[0]?.gpu?.N ?? governorRef.current?.rung.grid ?? 0, `${where}: ${err.message.slice(0, 200)}`);
      }, () => { /* as above */ });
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

  /** The one way in to `scopeSoon` from outside: the effect's old `scopeSoon = 2`. */
  const scopeNext = (frames: number) => { scopeSoon = frames; };

  return { healStage, outOfMemory, scopedFrame, upload, scopeNext };
}

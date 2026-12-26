/**
 * Pairs the rhythm sheet's Stefan suction with the GPU plate's actual gap
 * across asynchronous readback latency (PLAN 38l-3).
 *
 * Lives beside `fluidSimulation.ts` to keep that file under its size ceiling.
 * Each time the solver encodes a gap readback (`setGapIssueHook`), the sheet's
 * current `held` dent (gap units) and `plateCurve` are copied into a small
 * pre-allocated 4-slot ring keyed by the readback sequence. When that copy
 * lands one or two frames later, `stepSheet` hands `RhythmSheet.step` both
 * `plateGap` and its matching `gapHeld` snapshot, so `rest − plateGap − held`
 * recovers only the non-sheet closure (a hand press, bass press, or bubble)
 * and never mistakes frame latency for a phantom hand dent.
 */
import type { PlateSolver } from '../gpu/solverTypes';
import type { RhythmSheet } from '../lib/sheet';

const SNAP_SLOTS = 4;
const gapReaders = new WeakSet<PlateSolver>();

/**
 * Ask `SheetGapSync.sync` to keep `gpu.readGapAsync()` running while the rhythm
 * sheet is idle (so live bubbles' `pack()` reads grooves and presses from the
 * same non-blocking, rider-carried readback, PLAN 38h-16w). When the sheet is
 * live, `sync` still owns the call exclusively and never drops a matched read.
 */
export function requestGapRead(gpu: PlateSolver | null, wanted: boolean): void {
  if (!gpu) return;
  if (wanted) gapReaders.add(gpu);
  else gapReaders.delete(gpu);
}

export class SheetGapSync {
  private readonly heldSnaps: (Float32Array | null)[] = [null, null, null, null];
  private readonly snapSeqs = new Int32Array(SNAP_SLOTS).fill(-1);
  private readonly snapCurves = new Float64Array(SNAP_SLOTS);
  private hookedGpu: PlateSolver | null = null;
  private lastSheet: RhythmSheet | null = null;
  private lastSize = 0;
  private lastCurve = 0;
  private currentGap: Float32Array | null = null;
  private currentHeld: Float32Array | null = null;
  private currentCurve = 0;

  private readonly onIssue = (seq: number): void => {
    const sheet = this.lastSheet;
    const size = this.lastSize;
    if (!sheet || size <= 0) return;
    const k = seq & (SNAP_SLOTS - 1);
    let buf = this.heldSnaps[k];
    if (!buf || buf.length !== size * size) {
      buf = new Float32Array(size * size);
      this.heldSnaps[k] = buf;
    }
    if (!sheet.copyHeldInto(buf)) { this.snapSeqs[k] = -1; return; }
    this.snapSeqs[k] = seq;
    this.snapCurves[k] = this.lastCurve;
  };

  attach(gpu: PlateSolver | null): void {
    if (this.hookedGpu && this.hookedGpu !== gpu) this.hookedGpu.setGapIssueHook?.(null);
    this.hookedGpu = gpu;
    gpu?.setGapIssueHook?.(this.onIssue);
    this.reset();
  }

  detach(gpu: PlateSolver | null): void {
    if (gpu && gpu === this.hookedGpu) {
      gpu.setGapIssueHook?.(null);
      this.hookedGpu = null;
    }
    this.reset();
  }

  reset(): void {
    this.currentGap = null;
    this.currentHeld = null;
    this.snapSeqs.fill(-1);
  }

  /** Ask for / harvest the plate gap while the rhythm sheet is live. Returns true when a matched read lands. */
  sync(gpu: PlateSolver | null, sheet: RhythmSheet, size: number, curve: number): boolean {
    this.lastSheet = sheet;
    this.lastSize = size;
    this.lastCurve = curve;
    if (!gpu?.readGapAsync) return false;
    if (!sheet.live) {
      if (this.currentGap) this.reset();
      if (gapReaders.has(gpu)) gpu.readGapAsync();
      return false;
    }
    if (this.hookedGpu !== gpu) this.attach(gpu);
    if (!gpu.readGapAsync()) return false;
    const view = gpu.rbGapView;
    const seq = gpu.rbGapLanded ?? -1;
    if (!view || seq < 0) return false;
    const k = seq & (SNAP_SLOTS - 1);
    if (this.snapSeqs[k] !== seq) return false;
    this.currentGap = view;
    this.currentHeld = this.heldSnaps[k];
    this.currentCurve = this.snapCurves[k];
    return true;
  }

  /** Step the rhythm sheet using the matched plate gap when valid for this grid and dome curve. */
  stepSheet(
    sheet: RhythmSheet,
    L: number,
    dtSeconds: number,
    spring: number,
    out: Float32Array,
    curve: number,
  ): number {
    const valid = this.currentGap && this.currentHeld
      && this.currentGap.length === L * L
      && this.currentHeld.length === L * L
      && this.currentCurve === curve;
    const cells = sheet.step(L, dtSeconds, spring, out, curve, valid ? this.currentGap : null, valid ? this.currentHeld : null);
    if (!sheet.live) this.reset();
    return cells;
  }
}

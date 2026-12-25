/**
 * Lab entry for `npm run sheetgap` (PLAN 38l-3): extends `lab-entry.ts` with
 * direct access to a RhythmSheet stepped against the solver's real plate gap,
 * and exercises `WebGPUFluid.readGapAsync()` and `SheetGapSync` when present.
 */
import './lab-entry';
import { RhythmSheet, stampedVolume, kickRoom, plateRest, STEFAN_FILM, GAP_FLOOR } from '../src/lib/sheet';
import { kickPress, KICK_HOLD } from '../src/lib/squish';
import { SheetGapSync } from '../src/sim/sheetGapSync';

type LabWindow = typeof window & {
  lab: Record<string, unknown> & {
    create(n: number, l?: number): Promise<void>;
    solver(): {
      N: number;
      L: number;
      device: GPUDevice;
      readGapAsync?: () => boolean;
      rbGapView?: Float32Array;
      rbGapIssued?: number;
      rbGapLanded?: number;
      setGapIssueHook?: (fn: ((seq: number) => void) | null) => void;
      readSqueeze(): Promise<{ n: number; gap: Float32Array; rate: Float32Array } | null>;
      applyDeltas(
        dyeAdd: Float32Array, velAdd: Float32Array, dyeMul: Float32Array, dt: number,
        hands?: Float32Array | null, breath?: Float32Array | null, sheet?: Float32Array | null,
      ): void;
      step(p: Record<string, unknown>, deltasApplied: boolean): void;
    };
    squeeze(): Promise<{ n: number; gap: number[]; rate: number[] } | null>;
    squish(x: number, y: number, r: number, amount: number, fingering?: number, stroke?: string, pile?: number, thin?: boolean): void;
    flush(dt?: number): void;
    step(n: number, over?: Record<string, unknown>, deltasApplied?: boolean): Promise<void>;
  };
  sheetgapLab: Record<string, unknown>;
};

const w = window as LabWindow;

function centreIndex(L: number): number {
  return Math.floor(L / 2) + Math.floor(L / 2) * L;
}

function makeSheet(nu: number, x: number, y: number, amount: number, hold: number, curve: number): RhythmSheet {
  const s = new RhythmSheet();
  s.setLiquid(nu);
  const R = kickPress(nu, 0).radii[0] / 128;
  s.pressVolume(x, y, stampedVolume(amount, R), R, hold, kickRoom(x, y, curve));
  return s;
}

w.sheetgapLab = {
  /** Verify `solver.readGapAsync()` matches `readSqueeze().gap` on a hand-pressed plate. */
  async checkAsyncReadback(N = 128, L = 128) {
    await w.lab.create(N, L);
    const over = { thinGap: 1, gapThickness: 0.45, gapMemory: 0, plateCurve: 0, dt: 0.003, advection: 0.45, gapSpring: 0 };
    w.lab.flush(over.dt);
    await w.lab.step(2, over);
    // Hand press in the middle so the gap field is non-uniform.
    for (let k = 0; k < 20; k++) {
      w.lab.squish(L / 2, L / 2, 22, 0.004, 0, 'press', 0, true);
      w.lab.flush(over.dt);
      await w.lab.step(1, over, true);
    }
    const solver = w.lab.solver();
    if (typeof solver.readGapAsync !== 'function') return { supported: false };
    const exact = await solver.readSqueeze();
    if (!exact) return { supported: true, ok: false, reason: 'no squeeze' };
    let landed = false;
    for (let i = 0; i < 40 && !landed; i++) {
      if (solver.readGapAsync()) landed = true;
      await solver.device.queue.onSubmittedWorkDone();
      if (!landed) await new Promise((r) => setTimeout(r, 8));
    }
    const view = solver.rbGapView;
    if (!landed || !view) return { supported: true, ok: false, reason: `landed=${landed} view=${!!view}` };
    let worst = 0, minG = 1, maxG = 0;
    for (let q = 0; q < L * L; q++) {
      const g = view[q];
      worst = Math.max(worst, Math.abs(g - exact.gap[q]));
      minG = Math.min(minG, g);
      maxG = Math.max(maxG, g);
    }
    return { supported: true, ok: true, worst, minG, maxG };
  },

  /**
   * Press a hand to one of two target gaps at `(0.5, 0.5)` on a real GPU plate,
   * lay a kick on the rhythm sheet over the same cells, let it go, then take one
   * sprung step reading the GPU's real `squeeze.read.r` against a springless twin.
   */
  async measureAtGap({ targetGap, nu = 1e-4, sp = 0.01, amount = 0.004, N = 128, L = 128 }: { targetGap: number; nu?: number; sp?: number; amount?: number; N?: number; L?: number }) {
    await w.lab.create(N, L);
    const over = { thinGap: 1, gapThickness: 0.45, gapMemory: 0, plateCurve: 0, dt: 0.003, advection: 0.45, gapSpring: 0 };
    w.lab.flush(over.dt);
    await w.lab.step(2, over);

    // Lay the kick first and let it go with no spring, recording the dent it puts down.
    const a = makeSheet(nu, 0.5, 0.5, amount, KICK_HOLD, 0);
    const b = makeSheet(nu, 0.5, 0.5, amount, KICK_HOLD, 0);
    const sheetBuf = new Float32Array(L * L);
    a.step(L, KICK_HOLD, 0, sheetBuf, 0);
    b.step(L, KICK_HOLD, 0, new Float32Array(L * L), 0);
    const solver = w.lab.solver();
    const zerosDye = new Float32Array(L * L * 4);
    const zerosVel = new Float32Array(L * L * 4);
    const onesMul = new Float32Array(L * L).fill(1);
    solver.applyDeltas(zerosDye, zerosVel, onesMul, over.dt, null, null, sheetBuf);
    await w.lab.step(1, over, true);

    const cIdx = centreIndex(L);
    const dentBefore = a.heldNow()![cIdx];
    const rest = plateRest((Math.floor(L / 2) + 0.5) / L, (Math.floor(L / 2) + 0.5) / L, 0);

    // Press the hand on the exact same cells until the centre gap reaches `targetGap`.
    for (let k = 0; k < 200; k++) {
      const sqNow = await solver.readSqueeze();
      if (!sqNow || sqNow.gap[cIdx] <= targetGap) break;
      w.lab.squish(L / 2, L / 2, 24, 0.003, 0, 'press', 0, true);
      w.lab.flush(over.dt);
      await w.lab.step(1, over, true);
    }

    const sq = await solver.readSqueeze();
    if (!sq) throw new Error('readSqueeze returned null');
    const plateGap = new Float32Array(sq.gap);
    const gapBefore = plateGap[cIdx];

    // One sprung step on `a` given the real GPU plateGap, vs springless twin `b`.
    const outA = new Float32Array(L * L);
    const outB = new Float32Array(L * L);
    // Cast to any so this entry also builds and runs on `main` before the 6th arg exists.
    (a.step as (L: number, dt: number, sp: number, out: Float32Array, curve: number, plateGap?: Float32Array | null) => number)(L, 1 / 60, sp, outA, 0, plateGap);
    b.step(L, 1 / 60, 0, outB, 0);

    const heldA = a.heldNow()![cIdx];
    const heldB = b.heldNow()![cIdx];
    const gapAt = Math.max(GAP_FLOOR, gapBefore - (heldB - dentBefore));
    const k = -Math.log(1 - sp);
    const xPlate = Math.min(2, gapAt / rest) / STEFAN_FILM;
    const xShortcut = Math.min(2, Math.max(GAP_FLOOR, rest - heldB) / rest) / STEFAN_FILM;
    const rateHeld = -Math.log(heldA / heldB);
    const lawPlate = k * xPlate * xPlate * xPlate;
    const lawShortcut = k * xShortcut * xShortcut * xShortcut;

    // Sheet's own centre node (n/4, n/4) = (32, 32) on n=128 (plate fraction 0.5, 0.5).
    const n = a.n, q = n / 4 + (n / 4) * n;
    const wA = (a as unknown as { toSpace(): Float64Array }).toSpace()[q] / a.gapMetres;
    const wB = (b as unknown as { toSpace(): Float64Array }).toSpace()[q] / b.gapMetres;
    const rateNode = -Math.log(wA / wB);

    // Lay `b`'s change (unsprung) so the GPU reaches `gapAt`, then run one sprung step (`deltasApplied=false`) with `gapSpring = sp`.
    const sprung = { ...over, gapSpring: sp };
    solver.applyDeltas(zerosDye, zerosVel, onesMul, over.dt, null, null, outB);
    await w.lab.step(1, sprung, false);
    const sqAfter = await solver.readSqueeze();
    const gapAfter = sqAfter!.gap[cIdx];
    const gpuRate = -Math.log((rest - gapAfter) / (rest - gapAt));

    return {
      targetGap, gapBefore, gapAt, rest, dentBefore, heldB,
      rateHeld, rateNode, gpuRate, lawPlate, lawShortcut,
    };
  },

  /**
   * Verify `SheetGapSync` pairs a lagged GPU readback with the matching `held`
   * snapshot so a lone sheet sees zero phantom hand dent across frame latency.
   */
  async checkLaggedSync({ nu = 1e-4, sp = 0.01, amount = 0.004, N = 128, L = 128 }: { nu?: number; sp?: number; amount?: number; N?: number; L?: number }) {
    await w.lab.create(N, L);
    const solver = w.lab.solver();
    if (typeof solver.readGapAsync !== 'function' || typeof SheetGapSync !== 'function') {
      return { supported: false };
    }
    const over = { thinGap: 1, gapThickness: 0.45, gapMemory: 0, plateCurve: 0, dt: 0.003, advection: 0.45, gapSpring: sp };
    w.lab.flush(over.dt);
    await w.lab.step(2, over);

    const sync = new SheetGapSync();
    const s = makeSheet(nu, 0.5, 0.5, amount, KICK_HOLD, 0);
    const ref = makeSheet(nu, 0.5, 0.5, amount, KICK_HOLD, 0);
    const buf = new Float32Array(L * L);
    // Use `sp` on both sheet and GPU (since `step(2, over)` already set `S.gapSpring = sp` for `applyDeltas`).
    s.step(L, KICK_HOLD, sp, buf, 0);
    ref.step(L, KICK_HOLD, sp, new Float32Array(L * L), 0);
    const zerosDye = new Float32Array(L * L * 4);
    const zerosVel = new Float32Array(L * L * 4);
    const onesMul = new Float32Array(L * L).fill(1);
    solver.applyDeltas(zerosDye, zerosVel, onesMul, over.dt, null, null, buf);
    await w.lab.step(1, over, true);

    // Issue readback at frame 0 (matching `s.held` right after KICK_HOLD).
    sync.sync(solver as never, s, L, 0);
    // Advance the sheet 3 steps BEFORE the readback lands (simulating frame latency).
    for (let k = 0; k < 3; k++) {
      buf.fill(0);
      const cells = sync.stepSheet(s, L, 1 / 60, sp, buf, 0);
      ref.step(L, 1 / 60, sp, new Float32Array(L * L), 0);
      if (cells > 0) {
        solver.applyDeltas(zerosDye, zerosVel, onesMul, over.dt, null, null, buf);
        await w.lab.step(1, over, true);
      }
    }
    // Wait for frame 0's readback to land and sync it (now stale by 3 steps).
    let landed = false;
    for (let i = 0; i < 40 && !landed; i++) {
      await solver.device.queue.onSubmittedWorkDone();
      if (sync.sync(solver as never, s, L, 0)) landed = true;
      else await new Promise((r) => setTimeout(r, 8));
    }
    // Take one more step with the lagged readback: a lone sheet must match `ref` (zero phantom hand dent).
    buf.fill(0);
    sync.stepSheet(s, L, 1 / 60, sp, buf, 0);
    ref.step(L, 1 / 60, sp, new Float32Array(L * L), 0);
    const hs = s.heldNow()!, hr = ref.heldNow()!;
    let worst = 0;
    for (let q = 0; q < L * L; q++) worst = Math.max(worst, Math.abs(hs[q] - hr[q]));
    return { supported: true, landed, worst, peak: Math.max(...hr) };
  },
};

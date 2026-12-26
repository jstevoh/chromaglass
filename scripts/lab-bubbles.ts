/**
 * The lab, with what `npm run bubblewobble` needs beside it (PLAN 38h-16ax,
 * 38h-16ay): the plate's own `BubbleField` stepped at the show's 1/60 s and
 * handed to the solver by the app's own functions, not by copies of them:
 * `stepPlateBubbles` steps it and says whose pops the plate piles,
 * `syncBubblesGpu` stamps it, `layGaps` lays the piles. A copy here would go
 * on passing after the app had stopped handing over the shape or the pops.
 * The flow beside the pocket is read back after every step. Its own entry so
 * that the lab every other check opens is not changed by it.
 */
import '../scripts/lab-entry';
import type { WebGPUFluid } from '../src/gpu/fluid';
import type { GpuStepParams } from '../src/gpu/solverTypes';
import { BubbleField, MAX_BUBBLES } from '../src/lib/bubbles';
import { PopPiles } from '../src/lib/bubbleClose';
import { GlassPress } from '../src/lib/glassPress';
import { stepDisplacement } from '../src/lib/detailFlow';
import { makeRng } from '../src/lib/rng';
import { plateRest, RhythmSheet } from '../src/lib/sheet';
import { DISH_GAP_FIELD_METRES } from '../src/lib/turntable';
import type { FluidSimulation } from '../src/sim/fluidSimulation';
import { layGaps, type GapPlate } from '../src/sim/gapLays';
import { SheetGapSync } from '../src/sim/sheetGapSync';
import { stepPlateBubbles, syncBubblesGpu } from '../src/sim/speciesPoll';
import type { VisualizerSettings } from '../src/types';

const lab = (window as unknown as { lab: {
  solver: () => WebGPUFluid;
  create: (N: number) => Promise<unknown>;
  dyeDisc: (x: number, y: number, r: number, c: number[], a: number) => void;
  flush: (dt?: number) => void;
  step: (n: number, over: Partial<GpuStepParams>, flushed?: boolean, wait?: boolean) => Promise<unknown>;
} }).lab;

const N = 192, DT = 0.003, ADVECTION = 0.45;
/** The thin gap at the app's own step and spring (`npm run sheet`'s app step), in the liquid the look opens on. */
const OVER = { thinGap: 1, gapThickness: 0.45, dt: DT, advection: ADVECTION, gapSpring: 0.00048, meanDensity: 0, maxCurrent: 0.75 / (DT * ADVECTION * (N - 2)), currentDamp: 0.99 } as Partial<GpuStepParams>;
/** What the plate the bubbles belong to is, to the three functions above: the names of `FluidSimulation` they read. */
type Lead = { -readonly [K in keyof GapPlate]: GapPlate[K] } & { speciesPoll: { latest: null } };
const plate = (s: WebGPUFluid): Lead => ({
  size: s.L, gpu: s, thinGap: true, dtSeconds: 1 / 60, lastStep: { ...OVER, plateCurve: s.restCurve } as GpuStepParams,
  glassPress: new GlassPress(), popPiles: new PopPiles(), popsFrom: null, sheet: new RhythmSheet(),
  pressedCells: {} as GapPlate['pressedCells'], pressedDepth: {} as GapPlate['pressedDepth'], speciesPoll: { latest: null },
});
/** The pair that joins lies along no axis of the grid: the stamp turns the field's y over, and a pair along x reads the same either way. */
const TILT = -Math.PI / 6;

interface Row { ring: number; out: number; near: number; fast: number; s: number; r: number; holes: number; pile: number }

(window as unknown as { bubbleLab: unknown }).bubbleLab = {
  /**
   * One event at Bubble Wobble `wobble`, `steps` of the show's 1/60 s.
   *
   * 'merge': two pockets of 3 cells pressed together until they join (on the
   * CPU, where the film between them takes seconds to drain), the plate
   * settled with the two of them as they were one step before.
   * 'pop': one pocket of 3 cells settled, then taken in by liquid.
   * 'hold': the same pocket left alone, for what the reading makes of a still
   * plate.
   *
   * Each step gives, in mm/s, on a ring `at` cells about the pocket's middle:
   * the outward flow's four-lobed part along the pocket's long axis (`ring`)
   * its even part (`out`) and its fastest (`near`); and the fastest cell of
   * the whole plate, the pocket's own rim with it (`fast`).
   */
  async run(kind: 'merge' | 'pop' | 'hold', wobble: number, { steps = 40, at = 6, settle = 24 } = {}) {
    await lab.create(N);
    lab.dyeDisc(0.5, 0.5, 0.45, [1.2, 0.3, 0.8], 1.3);
    lab.flush(DT);
    const f = new BubbleField(N, makeRng(7, 'bubbles')), s = lab.solver(), lead = plate(s), sync = new SheetGapSync();
    const sim = lead as unknown as FluidSimulation;
    const set = { thinGap: 1, gapThickness: 0.45, viscosity: 'thick', bubbleWobble: wobble } as VisualizerSettings;
    const step = () => stepPlateBubbles(f, sim, set, 1 / 60, 0, 0);
    const push = () => syncBubblesGpu(sim, f);
    f.gapMetres = s.coverMetres; f.dishMetres = s.dishMetres; f.gapCurve = s.restCurve;
    f.liquid(set);
    let cx = 96, cy = 96, phi = 0;
    let before: (() => void) | null = null;
    if (kind === 'merge') {
      const ux = Math.cos(TILT), uy = Math.sin(TILT);
      for (const d of [-3, 3]) { const x = 96 + d * ux, y = 96 + d * uy; f.spawn(x, y, 3, 1, 0); const b = f.bubbles[f.bubbles.length - 1]; b.x = x; b.y = y; b.r = 3; b.inject = 0; }
      let joined = false;
      for (let t = 0; t < 1200 && !joined; t++) {
        const n = Math.min(f.pack(), MAX_BUBBLES), p = f.packed.slice(), g = f.packedFinger.slice(), h = f.packedShape.slice();
        before = () => s.setBubbles(p, n, 0.25, g, h);
        f.step(1 / 60, (x: number, y: number) => { const v = (x - 96) * ux + (y - 96) * uy < 0 ? 0.003 : -0.003; return [v * ux, v * uy]; }, 0, 0);
        joined = f.events.some((e) => e.kind === 'merge');
      }
      if (!joined || f.bubbles.length !== 1) throw new Error('the pair did not merge');
      const b = f.bubbles[0];
      cx = b.x; cy = b.y; phi = Math.atan2(b.sy, b.sx);
    } else {
      f.spawn(96, 96, 3, 1, 0);
      const b = f.bubbles[0];
      b.x = b.y = 96; b.r = 3; b.inject = 0;
      for (let k = 0; k < 24; k++) step();
      cx = b.x; cy = b.y;
      before = push;
    }
    before!();
    await lab.step(settle, OVER);
    if (kind === 'pop') f.engulf(cx, cy, 1);

    const L = s.L, zero4 = new Float32Array(L * L * 4), ones = new Float32Array(L * L).fill(1);
    const mm = s.dishMetres * 1000, cell = mm / N, carry = stepDisplacement(DT, ADVECTION, N) * mm;
    const M = 64;
    const rows: Row[] = [];
    for (let k = 0; k < steps; k++) {
      if (k > 0 || kind !== 'merge') step();
      push();
      let gap: Float32Array | null = null;
      const laid = layGaps(lead, sync, () => gap ??= new Float32Array(L * L));
      if (laid) s.applyDeltas(zero4, zero4, ones, DT, null, null, gap, null, null);
      await lab.step(1, OVER, laid);
      const v = await s.readField('vel') as Float32Array;
      const n = Math.round(Math.sqrt(v.length / 4));
      const read = (x: number, y: number, c: number) => {
        const X = x / N * n - 0.5, Y = y / N * n - 0.5, i = Math.floor(X), j = Math.floor(Y), a = X - i, b = Y - j;
        const q = (ii: number, jj: number) => v[(ii + jj * n) * 4 + c];
        return (q(i, j) * (1 - a) + q(i + 1, j) * a) * (1 - b) + (q(i, j + 1) * (1 - a) + q(i + 1, j + 1) * a) * b;
      };
      let ring = 0, out = 0, near = 0, fast = 0;
      for (let i = 0; i < v.length; i += 4) fast = Math.max(fast, Math.hypot(v[i], v[i + 1]) * carry * 60);
      for (let m = 0; m < M; m++) {
        const th = m / M * 2 * Math.PI, c = Math.cos(th), d = Math.sin(th);
        const u = read(cx + at * c, cy + at * d, 0), w = read(cx + at * c, cy + at * d, 1);
        const o = (u * c + w * d) * carry * 60;
        near = Math.max(near, Math.hypot(u, w) * carry * 60);
        if (!Number.isFinite(o)) throw new Error(`the flow is not a number at step ${k}`);
        ring += 2 * o * Math.cos(2 * (th - phi)) / M; out += o / M;
      }
      const b = f.bubbles[0];
      rows.push({ ring, out, near, fast, s: b ? Math.hypot(b.sx, b.sy) * Math.cos(2 * (Math.atan2(b.sy, b.sx) - phi)) : 0, r: b?.r ?? 0, holes: f.closing.length, pile: lead.popPiles.highest });
    }
    return { rows, cell, gap: plateRest(cx / N, cy / N, s.restCurve) * DISH_GAP_FIELD_METRES * 1000 };
  },
};

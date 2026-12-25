/**
 * The lab, with what `npm run bubblewobble` needs beside it (PLAN 38h-16av,
 * 38h-16aw): the plate's own `BubbleField` stepped at the show's 1/60 s and
 * handed to the solver as the app hands it (sim/speciesPoll.ts
 * `syncBubblesGpu`, and the piles through the sheet's channel as
 * sim/fluidSimulation.ts `liftStep` lays them), with the flow beside the
 * pocket read back after every step. Its own entry so that the lab every
 * other check opens is not changed by it.
 */
import '../scripts/lab-entry';
import type { WebGPUFluid } from '../src/gpu/fluid';
import type { GpuStepParams } from '../src/gpu/solverTypes';
import { BubbleField, MAX_BUBBLES } from '../src/lib/bubbles';
import { PopPiles } from '../src/lib/bubbleClose';
import { stepDisplacement } from '../src/lib/detailFlow';
import { makeRng } from '../src/lib/rng';
import { plateRest } from '../src/lib/sheet';
import { DISH_GAP_FIELD_METRES } from '../src/lib/turntable';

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
const still = () => [0, 0] as [number, number];

/** A pocket field on the plate's own gap and size, at a Bubble Wobble. */
function field(wobble: number): BubbleField {
  const s = lab.solver(), f = new BubbleField(N, makeRng(7, 'bubbles'));
  f.gapMetres = s.coverMetres; f.dishMetres = s.dishMetres; f.gapCurve = s.restCurve;
  f.liquid({ thinGap: 1, gapThickness: 0.45, viscosity: 'thick', bubbleWobble: wobble });
  return f;
}

interface Row { ring: number; out: number; fast: number; s: number; r: number; holes: number; pile: number }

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
   * Each step gives, on a ring `at` cells about the pocket's middle, in mm/s:
   * the outward flow's four-lobed part along the pocket's long axis (`ring`),
   * its even part (`out`), and the fastest cell of the ring and beyond it
   * (`fast`). `farthest` is how far the liquid was carried, in mm: tracers
   * started on the ring and moved by the flow each step, the length of the
   * farthest one's excursion from where it started.
   */
  async run(kind: 'merge' | 'pop' | 'hold', wobble: number, { steps = 40, at = 6, settle = 24 } = {}) {
    await lab.create(N);
    lab.dyeDisc(0.5, 0.5, 0.45, [1.2, 0.3, 0.8], 1.3);
    lab.flush(DT);
    const f = field(wobble), piles = new PopPiles(), s = lab.solver();
    const push = () => s.setBubbles(f.packed, Math.min(f.pack(), MAX_BUBBLES), 0.25, f.packedFinger, f.packedShape);
    let cx = 96, cy = 96, phi = 0;
    let before: (() => void) | null = null;
    if (kind === 'merge') {
      for (const x of [93, 99]) { f.spawn(x, 96, 3, 1, 0); const b = f.bubbles[f.bubbles.length - 1]; b.x = x; b.y = 96; b.r = 3; b.inject = 0; }
      let joined = false;
      for (let t = 0; t < 1200 && !joined; t++) {
        const n = Math.min(f.pack(), MAX_BUBBLES), p = f.packed.slice(), g = f.packedFinger.slice(), h = f.packedShape.slice();
        before = () => s.setBubbles(p, n, 0.25, g, h);
        f.step(1 / 60, (x: number) => [x < 96 ? 0.003 : -0.003, 0], 0, 0);
        joined = f.events.some((e) => e.kind === 'merge');
      }
      if (!joined || f.bubbles.length !== 1) throw new Error('the pair did not merge');
      const b = f.bubbles[0];
      cx = b.x; cy = b.y; phi = Math.atan2(b.sy, b.sx);
    } else {
      f.spawn(96, 96, 3, 1, 0);
      const b = f.bubbles[0];
      b.x = b.y = 96; b.r = 3; b.inject = 0;
      for (let k = 0; k < 24; k++) f.step(1 / 60, still, 0, 0);
      cx = b.x; cy = b.y;
      before = push;
    }
    before!();
    await lab.step(settle, OVER);
    if (kind === 'pop') f.engulf(cx, cy, 1);

    const L = s.L, zero4 = new Float32Array(L * L * 4), ones = new Float32Array(L * L).fill(1);
    const mm = s.dishMetres * 1000, cell = mm / N, carry = stepDisplacement(DT, ADVECTION, N) * mm;
    const M = 64, tx = new Float64Array(M), ty = new Float64Array(M);
    for (let m = 0; m < M; m++) { tx[m] = cx + at * Math.cos(m / M * 2 * Math.PI); ty[m] = cy + at * Math.sin(m / M * 2 * Math.PI); }
    const x0 = tx.slice(), y0 = ty.slice();
    const rows: Row[] = [];
    let farthest = 0;
    for (let k = 0; k < steps; k++) {
      if (k > 0 || kind !== 'merge') f.step(1 / 60, still, 0, 0);
      push();
      const gap = new Float32Array(L * L);
      const laid = piles.live || f.closing.length > 0 ? piles.step(L, f, OVER.gapSpring!, true, s.restCurve, gap) : 0;
      if (laid > 0) s.applyDeltas(zero4, zero4, ones, DT, null, null, gap, null, null);
      await lab.step(1, OVER, laid > 0);
      const v = await s.readField('vel') as Float32Array;
      const n = Math.round(Math.sqrt(v.length / 4));
      const read = (x: number, y: number, c: number) => {
        const X = x / N * n - 0.5, Y = y / N * n - 0.5, i = Math.floor(X), j = Math.floor(Y), a = X - i, b = Y - j;
        const q = (ii: number, jj: number) => v[(ii + jj * n) * 4 + c];
        return (q(i, j) * (1 - a) + q(i + 1, j) * a) * (1 - b) + (q(i, j + 1) * (1 - a) + q(i + 1, j + 1) * a) * b;
      };
      let ring = 0, out = 0, fast = 0;
      for (let m = 0; m < M; m++) {
        const th = m / M * 2 * Math.PI, c = Math.cos(th), d = Math.sin(th);
        const u = read(cx + at * c, cy + at * d, 0), w = read(cx + at * c, cy + at * d, 1);
        const o = (u * c + w * d) * carry * 60;
        if (!Number.isFinite(o)) throw new Error(`the flow is not a number at step ${k}`);
        ring += 2 * o * Math.cos(2 * (th - phi)) / M; out += o / M; fast = Math.max(fast, Math.hypot(u, w) * carry * 60);
        const tu = read(tx[m], ty[m], 0), tw = read(tx[m], ty[m], 1);
        tx[m] += tu * carry / cell; ty[m] += tw * carry / cell;
        farthest = Math.max(farthest, Math.hypot(tx[m] - x0[m], ty[m] - y0[m]) * cell);
      }
      const b = f.bubbles[0];
      rows.push({ ring, out, fast, s: b ? Math.hypot(b.sx, b.sy) * Math.cos(2 * (Math.atan2(b.sy, b.sx) - phi)) : 0, r: b?.r ?? 0, holes: f.closing.length, pile: piles.highest });
    }
    return { rows, farthest, cell, gap: plateRest(cx / N, cy / N, s.restCurve) * DISH_GAP_FIELD_METRES * 1000 };
  },
};

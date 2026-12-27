/**
 * The momentum carry's own solve on the closed dish (PLAN 62-2f): what
 * `carryMomentum` (cover.ts) runs to turn the change a step's carry would
 * have made, δ, into the part of it a dish that lets nothing out can hold.
 *
 * Why it has a solve of its own, which finishes. It had shared the stir's
 * (PLAN 19ak-40c): the same eight sweeps a step, warm from the step before,
 * on the reasoning that a scale the sweeps do not reach lags a few steps and
 * never turns. That holds while the flow is slow. What was found on film is
 * what happens when it is not: in Embers, about 40 seconds into a loud
 * passage, with Turbulence held up by the song, the plate's rms speed went
 * from 4 to 130 cells a second and stayed there, the dye was washed out, the
 * light fell from 12% to 2.5%, and the liquid was covered in a comb of the
 * grid. Every other suspect (the heat, the puffs, the rock, the stir itself)
 * was taken out in turn and changed nothing; only the carry laid open, with
 * no solve in it, let the speed fall back.
 *
 * The reason is where the energy comes from. δ is the difference between
 * the flow traced back along itself and the flow as it is, and a trace only
 * averages, so u + δ never has more energy than u. The closed part of δ is
 * its projection on the flows that stay in the dish, and u is already one of
 * those, so u + Pδ has no more energy than u + δ: a carry closed exactly
 * cannot speed anything up. But eight sweeps from the last step's answer do
 * not give Pδ. They give a mixture of this step's change and those of the
 * steps before, laid on a flow that has moved on, and once the flow crosses
 * several cells a step the old part no longer opposes anything: it pushes.
 * In the lab, six whirls of peak speed 300 on a 256 grid at Embers' numbers
 * should run down against the glass's drag: with the lagging solve they
 * were still going at 83 rms after 150 steps and climbing; carried open,
 * 0.51; with 400 sweeps a step, 0.51 as well.
 *
 * So the solve begins from nothing each step, and is a multigrid, which
 * reaches the whole dish in a cycle where a sweep reaches a cell. Two cycles
 * (CARRY_CYCLES) leave 6% or less of the flow's error in energy on every
 * shape tried, from whirls across the dish to noise cell by cell, and what is
 * left is short of the change, never past it. Beginning from nothing is part
 * of the cure and not only tidiness: with no memory there is nothing old in
 * it to push with, however fast the flow.
 *
 * What it costs is about 40 dispatches over the lift's grid (256 at most, whatever
 * the plate's) on a step with Turbulence up and the liquid deep enough to
 * carry, in place of a second channel on the stir's sweeps.
 */

import { CARRY_TAIL_N } from '../wgsl/fluid/carryClose';
import { list3 } from './lists';
import type { Disposer } from '../kit';

/** V-cycles a step; the header says what two leave. */
export const CARRY_CYCLES = 2;

/** How a dispatch is made: the solver's `hsRun`, whose pipelines and bind groups are cached by what they are given. */
export type CarryRun = (pass: GPUComputePassEncoder, name: string, args: GPUBuffer, resources: (GPUBuffer | GPUTexture)[], count?: number) => void;

interface Stage { readonly name: string; readonly args: GPUBuffer; readonly count: number }

/**
 * The grids, buffers and dispatches of one lift grid's solve, all made once:
 * the arguments never change, so a step writes nothing and allocates nothing.
 */
export class CarryClose {
  private readonly phi: GPUBuffer;
  private readonly rhs: GPUBuffer;
  private readonly whole: GPUBuffer;
  private readonly cycle: readonly Stage[];
  private readonly pair: GPUBuffer[];

  constructor(device: GPUDevice, disposer: Disposer, private readonly m: number) {
    const grids: { n: number; o: number; w: number }[] = [];
    let cells = 0;
    for (let n = m, w = 1 / m; ; n = Math.ceil(n / 2), w *= 2) {
      grids.push({ n, o: cells, w });
      cells += n * n;
      if (n <= 4) break;
    }
    const buf = (label: string) => disposer.track(device.createBuffer({ label, size: cells * 4, usage: GPUBufferUsage.STORAGE }));
    this.phi = buf('carry phi');
    this.rhs = buf('carry source');
    this.pair = [this.phi, this.rhs];
    const args = (...v: number[]): GPUBuffer => {
      const b = disposer.track(device.createBuffer({ label: 'carry solve args', size: 32, usage: GPUBufferUsage.UNIFORM, mappedAtCreation: true }));
      new Float32Array(b.getMappedRange()).set(v);
      b.unmap();
      return b;
    };
    this.whole = args(m);

    // One cycle: down the grids too big for the tail, the tail, and back up through them.
    const tail = grids.findIndex((g) => g.n <= CARRY_TAIL_N);
    const down: Stage[] = [], up: Stage[] = [];
    for (let l = 0; l < tail; l++) {
      const g = grids[l], c = grids[l + 1];
      const stage = (phase: number, count: number): Stage => ({ name: 'carryLevel', args: args(g.n, g.o, g.w, l === 0 ? 1 : 0, c.n, c.o, m, phase), count });
      const red = stage(0, g.n * Math.ceil(g.n / 2)), black = stage(1, g.n * Math.ceil(g.n / 2));
      down.push(red, black, stage(2, c.n * c.n));
      up.unshift(stage(3, g.n * g.n), black, red);
    }
    const t = grids[tail];
    const small: Stage = { name: 'carryTail', args: args(t.n, t.o, t.w, tail === 0 ? 1 : 0, grids.length - tail, 0, m, 0), count: 1 };
    this.cycle = [...down, small, ...up];
  }

  /** The closed part of `change` added to `from`, written to `to`. */
  run(pass: GPUComputePassEncoder, run: CarryRun, change: GPUTexture, from: GPUTexture, to: GPUTexture): void {
    run(pass, 'carrySource', this.whole, list3(change, this.phi, this.rhs), this.m * this.m);
    for (let k = 0; k < CARRY_CYCLES; k++) {
      for (const s of this.cycle) run(pass, s.name, s.args, this.pair, s.count);
    }
    run(pass, 'carryFlow', this.whole, list3(from, this.phi, to));
  }
}

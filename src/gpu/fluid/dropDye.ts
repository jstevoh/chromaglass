/**
 * Solver-side drop height state for PLAN §29b (dye carried over and shed from
 * a ferrofluid drop). Lives in its own module so `gpu/fluid.ts` and
 * `gpu/fluid/passes.ts` stay under their size budgets.
 */

import { Disposer, PingPong } from '../kit';
import { R32 } from './constants';

export type DropDyeRunner = {
  run(pass: GPUComputePassEncoder, name: string, dst: GPUTexture, reads: GPUTexture[], args: GPUBuffer, size?: number): void;
  arg(name: string, v: number[]): GPUBuffer;
  fill(pass: GPUComputePassEncoder, dst: GPUTexture, value: [number, number, number, number], size: number): void;
};

/** Even sweep count so the relaxed height always ends in `h.read`. */
function sweepsFor(n: number, warm: boolean): number {
  if (warm) return 16;
  const scaled = Math.ceil(64 * (n / 256) ** 2);
  return Math.max(48, Math.min(200, Math.ceil(scaled / 2) * 2));
}

export class DropDye {
  private h: PingPong | null = null;
  private warm = false;

  constructor(
    private readonly device: GPUDevice,
    private readonly disposer: Disposer,
    private readonly n: number,
    private readonly runner: DropDyeRunner,
  ) {}

  /** Mark the warm-started height stale (on clear or when phase leaves the plate). */
  cool(): void {
    this.warm = false;
  }

  /** Relax the sessile drop height on the solver grid and return its texture. */
  solve(pass: GPUComputePassEncoder, phase: GPUTexture, sq: GPUTexture): GPUTexture {
    if (!this.h) this.h = new PingPong(this.device, this.disposer, [this.n, this.n], R32, 'drop dye h');
    if (!this.warm) {
      this.runner.fill(pass, this.h.read, [0, 0, 0, 0], this.n);
    }
    const args = this.runner.arg('drop height relax', [0, 0, 0, 0]);
    const sweeps = sweepsFor(this.n, this.warm);
    for (let k = 0; k < sweeps; k++) {
      this.runner.run(pass, 'dropHeightRelax', this.h.write, [phase, sq, this.h.read], args);
      this.h.swap();
    }
    this.warm = true;
    return this.h.read;
  }
}

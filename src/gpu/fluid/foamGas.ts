/**
 * A foam growing old (PLAN 53-21): the step's passing of gas through the
 * films, from the cells at higher pressure to the cells at lower. The
 * physics and why it is this and not the obvious things are written at
 * length in `wgsl/fluid/foamGas.ts`, with the kernels.
 *
 * Kept in a layer of its own between `FluidFilmDrain` and `FluidAlcohol` so
 * `gpu/fluid.ts` stays under its 100 KB ceiling (`npm run sizes`), as the
 * film drain's and the alcohol's are.
 *
 * The setting is Foam Coarsening (`foamCoarsen`), 0 to 1: how fast the gas
 * passes, as a share of FOAM_GAS_RATE. At 0 nothing here runs and nothing is
 * made, and every look that leaves it at 0 is the plate it was. It needs the
 * plate's thin gap (the pressure is the Hele-Shaw solve's) and an oil that
 * holds its edge (Oil Tension up), as the foam itself does.
 */

import type { GpuStepParams } from '../solverTypes';
import { PingPong, bindGroup } from '../kit';
import { R32, RGBA32 } from './constants';
import { FluidFilmDrain } from './filmDrain';
import { FOAM_GAS_FACE_MAX, FOAM_GAS_PIN, FOAM_GAS_SCALE, FOAM_GAS_SHUT, FOAM_GAS_SPREAD } from '../wgsl/fluid/foamGas';

/**
 * The rate at the dial's top: the share of a grid cell's oil a face passes
 * in a sixtieth of a second, per unit of dissolved-gas difference across
 * it, on a 256² grid. The step's own rate is this times the dial, the
 * step's seconds over a sixtieth and N / 256: a film is laid a fixed number
 * of grid cells thick (FOAM_FILM), so a finer grid's film is thinner in
 * metres and a wall moved one grid cell has gone a shorter way; the two
 * together leave a wall's speed across the plate what it was on any grid.
 *
 * Set by measurement (`npm run foamage`, PLAN 53-21, a 384² plate, 12-25
 * on the tree that has main's one-tension edge and the films' gas rising in
 * step with their cells): at the dial's 1 a cell's area changes by 13.5
 * grid cells² a second for each side it has over or under the law's zero,
 * read in the first five seconds while 35 of the 38 laid cells still stand,
 * and by 21.5 over twenty seconds, when the cells left are larger and
 * their films longer. On the 0.2 m dish a grid cell is 0.52 mm, so the
 * first is 3.7 mm² a second a side. A soap froth between plates does
 * 1.20 mm² an hour a side (Roth, Jones and Durian, "Bubble statistics and
 * coarsening dynamics for quasi-two-dimensional foams with increasing
 * liquid content", Phys. Rev. E 87, 042304, 2013, the dry limit), so the
 * top of the dial is about eleven thousand times nature's and a real
 * froth's own pace is a dial of 0.0001: the dial is for a show to watch a
 * foam age, and that it runs so far past the real thing is PLAN 53-21b.
 * That the rate follows the dial in proportion was read before main's
 * one-tension edge (5.2 at the dial's 0.5 against 10.9 at its 1) and has
 * not been read again since (PLAN 53-21k). In twenty seconds at the top
 * the laid foam's 38 cells become 26, where with the dial at 0 its own
 * films breaking leave 31.
 */
export const FOAM_GAS_RATE = 120;
/** Sweeps of the dissolved gas a step: a film FOAM_FILM cells wide settles in about four steps. */
export const FOAM_GAS_SWEEPS = 4;

export class FluidFoamGas extends FluidFilmDrain {
  static foamGasBuilds(): [string, GPUTextureFormat[], boolean][] {
    // Behind the show: nothing runs them until a look with Foam Coarsening up.
    return [
      ['foamGasField', [R32], false],
      ['foamGasPass', [R32], false],
      ['foamGasApply', [RGBA32], false],
    ];
  }

  /** The dissolved gas (wgsl/fluid/foamGas.ts), made at the first step with the dial up; zero until the cells' pressure is heard. */
  private foamGas: PingPong | null = null;
  /** Fixed-point oil-volume deltas accumulated by `foamGasPass` and cleared by `foamGasApply` via `atomicExchange`. */
  private foamGasDelta: GPUBuffer | null = null;
  private foamGasDeltaN = 0;
  /** Whether the field holds anything: it is emptied when the dial comes down, so the next foam starts from nothing. */
  private foamGasLive = false;
  private foamGasCleared = -1;

  private ensureFoamGasDelta(): GPUBuffer {
    if (!this.foamGasDelta || this.foamGasDeltaN !== this.N) {
      if (this.foamGasDelta) this.disposer.release(this.foamGasDelta);
      this.foamGasDelta = this.disposer.track(this.device.createBuffer({
        label: 'foam gas delta',
        size: this.N * this.N * 4,
        usage: GPUBufferUsage.STORAGE,
      }));
      this.foamGasDeltaN = this.N;
    }
    return this.foamGasDelta;
  }

  private ensureFoamGas(pass: GPUComputePassEncoder): PingPong {
    if (!this.foamGas || this.foamGas.read.width !== this.N) {
      this.foamGas?.read.destroy();
      this.foamGas?.write.destroy();
      this.foamGas = new PingPong(this.device, this.disposer, [this.N, this.N], R32, 'foam gas');
      this.foamGasCleared = -1;
    }
    if (this.foamGasCleared !== this.speciesClears || !this.foamGasLive) {
      for (const t of [this.foamGas.a, this.foamGas.b]) this.fill(pass, t, [0, 0, 0, 0], this.N);
      this.foamGasCleared = this.speciesClears;
    }
    return this.foamGas;
  }

  /**
   * The dissolved gas the last step left, N×N, or null before Foam Coarsening
   * has run: for checks (`npm run foamage`). Water that is shut to the gas (a
   * border, a pocket, the open plate) reads 0, as it holds none.
   */
  async readFoamGas(): Promise<Float32Array | null> {
    if (!this.foamGas || !this.foamGasLive) return null;
    const n = this.N;
    const row = Math.ceil((n * 4) / 256) * 256;
    const buf = this.device.createBuffer({ label: 'read foam gas', size: row * n, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
    const enc = this.device.createCommandEncoder({ label: 'read foam gas' });
    enc.copyTextureToBuffer({ texture: this.foamGas.read }, { buffer: buf, bytesPerRow: row }, [n, n]);
    this.submitRead(enc);
    await buf.mapAsync(GPUMapMode.READ);
    const all = new Float32Array(buf.getMappedRange().slice(0));
    buf.unmap();
    buf.destroy();
    const out = new Float32Array(n * n);
    for (let y = 0; y < n; y++) out.set(all.subarray(y * (row / 4), y * (row / 4) + n), y * n);
    for (let q = 0; q < out.length; q++) if (out[q] >= FOAM_GAS_SHUT / 2) out[q] = 0;
    return out;
  }

  /**
   * The step's gas through the films (above): FOAM_GAS_SWEEPS sweeps of the
   * dissolved gas, then the pass. `m` is the oil's field, `sq` the gap its
   * shares are shares of. The kernels read the Hele-Shaw pressure from the
   * `thin gap faces` buffer, which `run` cannot bind, so the bind groups are
   * made here and kept (the two orders of each ping-pong).
   */
  protected override stepFoamGas(pass: GPUComputePassEncoder, p: GpuStepParams, m: PingPong, sq: GPUTexture, thin: boolean): void {
    const dial = Math.max(0, Math.min(1, p.foamCoarsen ?? 0));
    const oil = Math.max(0, p.oilTension ?? 0);
    if (!(dial > 0.001) || !thin || !(oil > 0.001) || !this.hsFlow || !this.mixLive) {
      this.foamGasLive = false;
      return;
    }
    const field = this.pipeline('foamGasField', R32);
    const move = this.pipeline('foamGasPass', R32);
    const apply = this.pipeline('foamGasApply', m.format);
    if (!field || !move || !apply) return;
    const g = this.ensureFoamGas(pass);
    const delta = this.ensureFoamGasDelta();
    this.foamGasLive = true;
    const groups = Math.ceil(this.N / 8);
    // The first sweep of a step asks which water is a film (the shader's filmAt) and takes the whole step's
    // pin, in the cells and in their films at once; the rest keep its answer and only spread.
    const first = this.arg('foam gas field first', [FOAM_GAS_SPREAD, FOAM_GAS_PIN * FOAM_GAS_SWEEPS, 1, 0]);
    const later = this.arg('foam gas field', [FOAM_GAS_SPREAD, 0, 0, 0]);
    pass.setPipeline(field);
    for (let k = 0; k < FOAM_GAS_SWEEPS; k++) {
      const sweep = k === 0 ? first : later;
      let at = this.groupAt(this.groupAt(this.groupAt(this.groupRoot, field), g.write), sweep);
      at = this.groupAt(this.groupAt(this.groupAt(at, g.read), m.read), sq);
      at.group ??= bindGroup(this.device, field, [this.sim, sweep, g.read, m.read, sq, g.write, this.hsFlow]);
      pass.setBindGroup(0, at.group);
      pass.dispatchWorkgroups(groups, groups);
      g.swap();
    }
    const seconds = Math.max(0, Math.min(0.1, p.magnetSeconds ?? 1 / 60));
    const rate = dial * FOAM_GAS_RATE * seconds * 60 * (this.N / 256);
    const passArgs = this.arg('foam gas pass', [rate, FOAM_GAS_FACE_MAX, FOAM_GAS_SCALE, 0]);
    let tp = this.groupAt(this.groupAt(this.groupAt(this.groupRoot, move), g.read), passArgs);
    tp = this.groupAt(this.groupAt(this.groupAt(tp, m.read), sq), delta);
    tp.group ??= bindGroup(this.device, move, [this.sim, passArgs, g.read, m.read, sq, delta]);
    pass.setPipeline(move);
    pass.setBindGroup(0, tp.group);
    pass.dispatchWorkgroups(groups, groups);

    const applyArgs = this.arg('foam gas apply', [FOAM_GAS_SCALE, 0, 0, 0]);
    let ta = this.groupAt(this.groupAt(this.groupAt(this.groupRoot, apply), m.write), applyArgs);
    ta = this.groupAt(this.groupAt(this.groupAt(ta, m.read), sq), delta);
    ta.group ??= bindGroup(this.device, apply, [this.sim, applyArgs, m.read, sq, m.write, delta]);
    pass.setPipeline(apply);
    pass.setBindGroup(0, ta.group);
    pass.dispatchWorkgroups(groups, groups);
    m.swap();
  }
}

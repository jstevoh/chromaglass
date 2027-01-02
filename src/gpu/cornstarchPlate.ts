/**
 * The dish on a shaker with cornstarch in it (PLAN 34a-22d): the layer's own
 * height, stepped in metres and seconds over the dish. What it is, why a poke
 * stays open and where the numbers come from is lib/cornstarch.ts; the sum is
 * gpu/wgsl/cornstarch.ts.
 *
 * It stands in the water's place (gpu/faraday.ts) and hands the plate the same
 * three things under the same names, so the surface, the traced light, the
 * lens and the colour's carry read it with no new binding: `field.eta` is the
 * height over the level it rests at, `meanFlow.zu` the speed it moves at.
 * The water's standing waves are not in it: a mix this thick damps a ripple
 * of a centimetre within one shake, and the dish holds one liquid.
 *
 * Made only while Shear Thickening is up and the Shaker on, so no other look
 * has the buffers or the passes.
 */
import { PipelineCache, bindGroup, Disposer, type Prep } from './kit';
import { FARADAY_KERNELS } from './wgsl/faraday';
import { CORN_KERNELS, type CornKernel } from './wgsl/cornstarch';
import { faradayHzOf, type FaradayField } from './faraday';
import { VEL } from './fluid/constants';
import {
  CORN_DEPTH, CORN_ETA, CORN_FILM, CORN_N, CORN_RHO, CORN_SIGMA, CORN_STRESS_HI, CORN_STRESS_LO, CORN_TABLE,
  cornPhi, cornShake, cornTable,
} from '../lib/cornstarch';
import { FARADAY_G } from '../lib/faraday';
import type { Opening } from './opening';

/** The longest substep, seconds: four a frame at 60. A longer one leaves the small shapes further behind (wgsl, cornSettle). */
export const CORN_SUBSTEP = 1 / 240;
/** At most this many a step, as the water's: a slow frame steps longer substeps. */
export const CORN_SUBSTEPS = 8;
/**
 * The share of the stiffest ripple each substep answers for. From a half up
 * no ripple can grow by the step alone; under it the flat layer roughens by
 * itself (measured: a flat layer stays within a micrometre at a half).
 */
export const CORN_EASE = 0.5;

let made = 0;

/** The layer on its way from one solver to the next when the grid moves. */
export interface CornCarry { readonly h: GPUBuffer }

interface Pass { pipe: GPUComputePipeline; group: GPUBindGroup; x: number; y: number }

export class CornstarchPlate {
  readonly field: FaradayField;
  readonly meanFlow: { readonly zu: GPUBuffer; readonly n: number; readonly id: string };
  /** The layer's height over the glass, metres. */
  readonly depth: GPUBuffer;
  private readonly disposer = new Disposer();
  private readonly ease: GPUBuffer;
  private readonly ledger: GPUBuffer;
  private readonly flux: GPUBuffer;
  private readonly bend: GPUBuffer;
  private readonly uni: GPUBuffer;
  private readonly still: GPUTexture;
  private readonly args = new Float32Array(32);
  private readonly pipes = new Map<CornKernel, GPUComputePipeline>();
  private readonly passes: Pass[];
  private readonly fluxAt: number;
  /** What pushed on it since the last step: x, y, radius (dishes) and share, four a push. */
  private readonly pokes: number[] = [];
  private readonly poked: GPUBindGroup;
  private vel: GPUTexture | null = null;
  private thick = -1;
  private rested = false;

  /** The kernels, for the show to build before it opens: waited for when the look opens with cornstarch in the dish. */
  static prepare(device: GPUDevice, open: Opening): Prep[] {
    const cache = PipelineCache.for(device, 'faraday');
    const later = !open.cornstarch;
    return [cache.computePrep('faradayFft', FARADAY_KERNELS.faradayFft, later),
      ...(Object.keys(CORN_KERNELS) as CornKernel[]).map((k) => cache.computePrep(k, CORN_KERNELS[k], later))];
  }

  constructor(private readonly device: GPUDevice, private readonly dishMetres: number) {
    const n = CORN_N, cells = n * n;
    const store = (label: string, size: number) => this.disposer.track(device.createBuffer({ label, size, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST | GPUBufferUsage.COPY_SRC }));
    const uniform = (label: string, size: number) => this.disposer.track(device.createBuffer({ label, size, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST }));
    this.depth = store('cornstarch depth', cells * 4);
    this.bend = store('cornstarch curvature', cells * 4);
    this.flux = store('cornstarch flux', cells * 16);
    const z = store('cornstarch work', cells * 8);
    const zu = store('cornstarch speed', cells * 8);
    const eta = store('cornstarch surface', cells * 4);
    this.ease = store('cornstarch ease', CORN_TABLE * 4);
    this.ledger = store('cornstarch ledger', 16);
    this.uni = uniform('cornstarch args', 128);
    this.still = this.disposer.track(device.createTexture({ label: 'cornstarch still', size: [1, 1], format: VEL, usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST }));
    // `h` is the water's wave as the glow reads it, its strain by the drive's frequency: this layer has no wave.
    this.field = { h: null, eta, n };
    this.meanFlow = { zu, n, id: `corn${++made}` };
    const cache = PipelineCache.for(device, 'faraday');
    const need = (name: string, code: string) => {
      const p = cache.computePipeline(name, code);
      if (!p) throw new Error(`cornstarch pipeline ${name} failed to build`);
      return p;
    };
    for (const k of Object.keys(CORN_KERNELS) as CornKernel[]) this.pipes.set(k, need(k, CORN_KERNELS[k]));
    const fft = need('faradayFft', FARADAY_KERNELS.faradayFft);
    const line = (axis: number, sign: number): Pass => {
      const t = uniform(`cornstarch fft ${axis} ${sign}`, 16);
      device.queue.writeBuffer(t, 0, new Float32Array([axis, sign, 0, 0]));
      return { pipe: fft, group: bindGroup(device, fft, [this.uni, t, z]), x: n, y: 1 };
    };
    const at = (k: CornKernel, res: (GPUBuffer | GPUTexture)[]): Pass => {
      const pipe = this.pipes.get(k)!;
      return { pipe, group: bindGroup(device, pipe, [this.uni, ...res]), x: n / 8, y: n / 8 };
    };
    this.passes = [
      at('cornCurve', [this.depth, this.bend, this.ledger]),
      this.fluxPass(this.still),
      at('cornAsk', [this.flux, z, this.depth, this.bend]), // the curvature has been read: its room holds what the flow brings till the layer rises
      line(0, -1), line(1, -1),
      at('cornSettle', [z, this.ledger]),
      line(0, 1), line(1, 1),
      at('cornRise', [this.depth, z, this.flux, eta, zu, this.ledger, this.bend]),
    ];
    this.fluxAt = 1;
    this.poked = at('cornPoke', [this.depth]).group;
  }

  private fluxPass(vel: GPUTexture): Pass {
    const pipe = this.pipes.get('cornFlux')!;
    return { pipe, group: bindGroup(this.device, pipe, [this.uni, this.depth, this.bend, this.ease, this.flux, this.ledger, vel]), x: CORN_N / 8, y: CORN_N / 8 };
  }

  /** A level layer. Written once, before the first step. */
  private rest(): void {
    const q = this.device.queue, level = new Float32Array(CORN_N * CORN_N);
    q.writeBuffer(this.field.eta, 0, level);
    q.writeBuffer(this.ledger, 0, new Uint32Array(4));
    q.writeBuffer(this.depth, 0, level.fill(CORN_DEPTH));
    this.pokes.length = 0;
    this.rested = true;
  }

  /**
   * One step: `seconds` of the dish's time at the Shake dial `dial` and the
   * Shaker's `hz`, with Shear Thickening at `thick`. `vel` is the plate's own
   * flow, which moves it `vel * travel` plate widths and carries the layer
   * along.
   */
  step(enc: GPUCommandEncoder, seconds: number, dial: number, hz: number, thick: number, vel: GPUTexture | null = null, travel = 0): void {
    const total = Number.isFinite(seconds) ? Math.max(0, Math.min(0.1, seconds)) : 0;
    if (!(total > 0)) return;
    if (!this.rested) this.rest();
    if (thick !== this.thick) {
      this.thick = thick;
      this.device.queue.writeBuffer(this.ease, 0, cornTable(cornPhi(thick)));
    }
    if (vel !== this.vel) {
      this.vel = vel;
      this.passes[this.fluxAt] = this.fluxPass(vel ?? this.still);
    }
    const subs = Math.max(1, Math.min(CORN_SUBSTEPS, Math.ceil(total / CORN_SUBSTEP - 1e-6)));
    const a = this.args;
    a[0] = CORN_N; a[1] = this.dishMetres; a[2] = total / subs; a[3] = Math.log2(CORN_N);
    a[4] = cornShake(dial); a[5] = faradayHzOf(hz); a[6] = CORN_ETA; a[7] = CORN_DEPTH;
    a[8] = FARADAY_G; a[9] = CORN_RHO; a[10] = CORN_SIGMA; a[11] = CORN_EASE;
    a[12] = CORN_FILM; a[13] = (CORN_TABLE - 1) / Math.log(CORN_STRESS_HI / CORN_STRESS_LO);
    a[14] = vel && Number.isFinite(travel) && travel > 0 ? (travel * this.dishMetres) / total : 0;
    const push = this.pokes.splice(0, 16);
    a.fill(0, 15);
    a.set(push, 16);
    this.device.queue.writeBuffer(this.uni, 0, a);
    const pass = enc.beginComputePass({ label: 'cornstarch' });
    if (push.length) {
      pass.setPipeline(this.pipes.get('cornPoke')!);
      pass.setBindGroup(0, this.poked);
      pass.dispatchWorkgroups(CORN_N / 8, CORN_N / 8);
    }
    for (let s = 0; s < subs; s++) {
      for (const p of this.passes) {
        pass.setPipeline(p.pipe);
        pass.setBindGroup(0, p.group);
        pass.dispatchWorkgroups(p.x, p.y);
      }
    }
    pass.end();
  }

  /**
   * Push down on it at (x, y), 0 to 1 across the dish, over `radius` of the
   * same, taking `share` of its depth at the middle. Felt at the next step;
   * a crowd of them waits its turn, four a step, and past sixteen is not heard.
   */
  poke(x: number, y: number, radius: number, share: number): void {
    if (!(share > 0) || !(radius > 0) || !Number.isFinite(x + y + radius + share) || this.pokes.length >= 64) return;
    this.pokes.push(x, y, radius, Math.min(0.95, share));
  }

  /** A level dish again (the plate's wipe). */
  reset(): void {
    if (this.rested) this.rest();
  }

  /** The layer as it stands, copied for the solver that takes the plate over when the grid moves: the holes stay where they are. */
  keep(enc: GPUCommandEncoder): CornCarry | null {
    if (!this.rested) return null;
    const copy = (from: GPUBuffer, label: string) => {
      const to = this.device.createBuffer({ label, size: from.size, usage: GPUBufferUsage.COPY_SRC | GPUBufferUsage.COPY_DST });
      enc.copyBufferToBuffer(from, 0, to, 0, from.size);
      return to;
    };
    return { h: copy(this.depth, 'carried cornstarch') };
  }

  /** Start from a layer `keep` copied. */
  take(enc: GPUCommandEncoder, c: CornCarry): void {
    this.rest();
    enc.copyBufferToBuffer(c.h, 0, this.depth, 0, c.h.size);
  }

  dispose(): void { this.disposer.dispose(); }
}

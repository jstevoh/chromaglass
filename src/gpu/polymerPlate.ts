/**
 * The elastic liquid's stress, carried beside the plate (PLAN 34a-22-polymer).
 *
 * Made by `FluidCover.stepBeside` the first step a look shows Physics Lens 2
 * (Polymer) and dropped the step it does not, so every other look pays no
 * pass, no memory and no line of a dispatch for it, and its liquid moves as
 * it always did (`npm run polymerstress` holds both). The model and the
 * measured liquid are in lib/polymer.ts, the kernels in wgsl/polymer.ts.
 *
 * `field` is what the lens reads: (Cxx, Cxy, Cyy, other), the stretch of the
 * threads, 1 along each axis at rest. `flow` is what the solver takes: the
 * speed, in metres a second, that the stress would hold the liquid to
 * against the glass at the rest gap, which goes in through the same kernel
 * as the shaken dish's mean flow (`addFaraday`, fluid/inputs.ts).
 */
import { Disposer, type PassTiming, PingPong, PipelineCache, bindGroup, type Prep } from './kit';
import type { Opening } from './opening';
import { POLYMER_KERNELS, POLYMER_SWEEPS, polymerOmega, type PolymerKernel } from './wgsl/polymer';
import { POLYMER_LAMBDA, POLYMER_LENS_TYPE, POLYMER_N } from '../lib/polymer';

const FORMAT: GPUTextureFormat = 'rgba32float';
let made = 0;
/** The step's bind groups by the textures they are made over, so a frame makes none it has made before and a texture let go takes its own with it. */
type Over<T> = WeakMap<GPUTexture, T>;
const under = <T extends object>(map: Over<T>, key: GPUTexture, make: () => T): T => {
  let v = map.get(key);
  if (!v) map.set(key, v = make());
  return v;
};

/** A copy of the threads' stretch on its way from one solver to the next. */
export interface PolymerCarry { readonly plane: GPUTexture; readonly glass: GPUTexture }

export class PolymerPlate {
  /** The speed the stress holds the liquid to, and which plate's it is (for the solver's kept bind groups). */
  readonly flow: { readonly zu: GPUBuffer; readonly n: number; readonly id: string };
  private readonly disposer = new Disposer();
  private readonly plane: PingPong;
  private readonly glass: PingPong;
  private readonly args: GPUBuffer;
  private readonly nums = new Float32Array(4);
  private readonly stepPipe: GPUComputePipeline | null;
  private readonly pushPipe: GPUComputePipeline | null;
  private readonly settlePipe: GPUComputePipeline | null;
  private readonly pushGroups: GPUBindGroup[] = [];
  private readonly settleGroups: GPUBindGroup[] = [];
  /** The step's groups, one each way round, by the gap, the ferrofluid and the oil they were made over (each is a pair too). */
  private readonly stepGroups: Over<Over<Over<[GPUBindGroup, GPUBindGroup]>>> = new WeakMap();
  private vel: GPUTexture | null = null;
  private rested = false;

  /** The kernels: waited for when the show opens on this lens, built behind it when it does not (prepare.ts). */
  static prepare(device: GPUDevice, open: Opening): Prep[] {
    const cache = PipelineCache.for(device, 'polymer');
    return (Object.keys(POLYMER_KERNELS) as PolymerKernel[]).map((k) => cache.computePrep(k, POLYMER_KERNELS[k], open.physicsLens !== POLYMER_LENS_TYPE));
  }

  constructor(private readonly device: GPUDevice, private readonly dishMetres: number) {
    const cache = PipelineCache.for(device, 'polymer');
    const pipe = (k: PolymerKernel) => cache.computePipeline(k, POLYMER_KERNELS[k]);
    this.stepPipe = pipe('polymerStep');
    this.pushPipe = pipe('polymerPush');
    this.settlePipe = pipe('polymerSettle');
    const size: [number, number] = [POLYMER_N, POLYMER_N];
    this.plane = new PingPong(device, this.disposer, size, FORMAT, 'polymer plane');
    this.glass = new PingPong(device, this.disposer, size, FORMAT, 'polymer glass');
    const uniform = (label: string) => this.disposer.track(device.createBuffer({ label, size: 16, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST }));
    const store = (label: string, bytes: number) => this.disposer.track(device.createBuffer({ label, size: bytes, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC | GPUBufferUsage.COPY_DST }));
    this.args = uniform('polymer args');
    const push = store('polymer push', POLYMER_N * POLYMER_N * 16);
    const speed = store('polymer speed', POLYMER_N * POLYMER_N * 8);
    this.flow = { zu: speed, n: POLYMER_N, id: `polymer${++made}` };
    if (this.pushPipe && this.settlePipe) {
      // After a step the texture written is the one read next, so the push's group follows the pair as it stands then.
      for (const [c, g] of [[this.plane.a, this.glass.a], [this.plane.b, this.glass.b]]) this.pushGroups.push(bindGroup(device, this.pushPipe, [this.args, c, push, g]));
      const omega = polymerOmega();
      for (let i = 0; i < POLYMER_SWEEPS * 2; i++) {
        const half = uniform(`polymer half sweep ${i}`);
        device.queue.writeBuffer(half, 0, new Float32Array([i & 1, omega[i], 0, 0]));
        this.settleGroups.push(bindGroup(device, this.settlePipe, [this.args, push, speed, half]));
      }
    }
  }

  /** The threads' stretch in the dish's plane, and the share of each cell that is ferrofluid or oil and holds none: (Cxx, Cxy, Cyy, other). */
  get field(): GPUTexture { return this.plane.read; }
  /** Their stretch through the depth, (Cxz, Cyz, Czz): for the check. */
  get lean(): GPUTexture { return this.glass.read; }

  /** Let the liquid go: the next step starts with every thread at rest (a cleared plate). */
  reset(): void { this.rested = false; }

  /**
   * The stretch as it stands, copied for the solver that takes the plate over
   * when the grid moves (`FluidCover.handOver`). Left behind, every thread
   * started again from rest, and the picture went black and took the two
   * seconds the liquid remembers to come back. The field is its own 192
   * cells on any grid, so it is a copy and not a resample.
   */
  keep(enc: GPUCommandEncoder): PolymerCarry | null {
    if (!this.rested) return null;
    const copy = (from: GPUTexture, label: string) => {
      const t = this.device.createTexture({ label, size: [POLYMER_N, POLYMER_N], format: FORMAT, usage: GPUTextureUsage.COPY_SRC | GPUTextureUsage.COPY_DST });
      enc.copyTextureToTexture({ texture: from }, { texture: t }, [POLYMER_N, POLYMER_N]);
      return t;
    };
    return { plane: copy(this.plane.read, 'carried polymer plane'), glass: copy(this.glass.read, 'carried polymer glass') };
  }

  /** Start from a stretch `keep` copied. The speed it asks for is worked out again by the first step. */
  take(enc: GPUCommandEncoder, c: PolymerCarry): void {
    this.rest();
    enc.copyTextureToTexture({ texture: c.plane }, { texture: this.plane.read }, [POLYMER_N, POLYMER_N]);
    enc.copyTextureToTexture({ texture: c.glass }, { texture: this.glass.read }, [POLYMER_N, POLYMER_N]);
  }

  /** Every thread at rest. Written once, before the first step. */
  private rest(): void {
    const cells = new Float32Array(POLYMER_N * POLYMER_N * 4);
    for (let i = 0; i < cells.length; i += 4) { cells[i] = 1; cells[i + 2] = 1; }
    this.device.queue.writeTexture({ texture: this.plane.read }, cells, { bytesPerRow: POLYMER_N * 16 }, [POLYMER_N, POLYMER_N]);
    this.device.queue.writeTexture({ texture: this.glass.read }, cells.map((_, i) => (i % 4 === 2 ? 1 : 0)), { bytesPerRow: POLYMER_N * 16 }, [POLYMER_N, POLYMER_N]);
    this.device.queue.writeBuffer(this.flow.zu, 0, cells.fill(0), 0, POLYMER_N * POLYMER_N * 2);
    this.rested = true;
  }

  private groupsOver(gap: GPUTexture, ferro: GPUTexture, oil: GPUTexture): [GPUBindGroup, GPUBindGroup] {
    const byFerro = under(this.stepGroups, gap, () => new WeakMap() as Over<Over<[GPUBindGroup, GPUBindGroup]>>);
    const byOil = under(byFerro, ferro, () => new WeakMap() as Over<[GPUBindGroup, GPUBindGroup]>);
    return under(byOil, oil, () => {
      const { plane, glass } = this;
      const over = (c: GPUTexture, g: GPUTexture, c2: GPUTexture, g2: GPUTexture) => bindGroup(this.device, this.stepPipe!, [this.args, c, g, this.vel!, gap, c2, g2, ferro, oil]);
      return [over(plane.a, glass.a, plane.b, glass.b), over(plane.b, glass.b, plane.a, glass.a)];
    });
  }

  /**
   * One step: `seconds` of the liquid's time, in which the flow `vel` moves it
   * `vel * travel` plate widths, over the gap field `gap`. `ferro` and `oil`
   * are how much of each place is ferrofluid and how much is oil (their first
   * channel, a blank where the plate has none): neither holds any threads.
   */
  step(enc: GPUCommandEncoder, seconds: number, travel: number, vel: GPUTexture, gap: GPUTexture, ferro: GPUTexture, oil: GPUTexture, timing?: PassTiming): void {
    if (!this.stepPipe || !this.pushPipe || !this.settlePipe) return;
    if (!this.rested) this.rest();
    // The solver keeps one texture for its forced velocity for as long as it lives; the groups above count on it.
    this.vel ??= vel;
    const dt = Number.isFinite(seconds) ? Math.max(0, Math.min(0.1, seconds)) : 0;
    this.nums[0] = Number.isFinite(travel) ? travel : 0;
    this.nums[1] = Math.exp(-dt / POLYMER_LAMBDA);
    this.nums[2] = dt;
    this.nums[3] = this.dishMetres;
    this.device.queue.writeBuffer(this.args, 0, this.nums);
    const w = POLYMER_N / 8;
    const pass = enc.beginComputePass({ label: 'polymer step', timestampWrites: timing?.('polymer step') });
    pass.setPipeline(this.stepPipe);
    pass.setBindGroup(0, this.groupsOver(gap, ferro, oil)[this.plane.parity]);
    pass.dispatchWorkgroups(w, w);
    this.plane.swap();
    this.glass.swap();
    pass.setPipeline(this.pushPipe);
    pass.setBindGroup(0, this.pushGroups[this.plane.parity]);
    pass.dispatchWorkgroups(w, w);
    pass.setPipeline(this.settlePipe);
    for (let i = 0; i < this.settleGroups.length; i++) {
      pass.setBindGroup(0, this.settleGroups[i]);
      pass.dispatchWorkgroups(w, w);
    }
    pass.end();
  }

  dispose(): void { this.disposer.dispose(); }
}

/**
 * Walking drops on the shaken dish (PLAN 34a-22-pilotwave), for Physics Lens
 * 6: 48 drops of the bath's own oil, stepped inside the Faraday solver
 * (gpu/faraday.ts), which is the wave they make and are pushed by. The
 * physics is in src/lib/walkers.ts, the kernels in wgsl/walkers.ts.
 *
 * Two passes a substep, both between the wave's nonlinear sum and its step
 * forward: the drops move on the wave as it stands, then lay their dents in
 * its spectrum, and the wave's own step pumps, damps and spreads them with
 * everything else. Nothing here hears the music: a cord on Shake or Shaker
 * reaches the drops through the dish, as it does on a table.
 *
 * Made with the lens and let go with it. Every look without the lens runs the
 * dish it always ran, on water, pass for pass.
 */
import { PipelineCache, bindGroup, Disposer, type Prep } from './kit';
import { WALKER_DENT_GROUPS, WALKER_KERNELS } from './wgsl/walkers';
import { WALKERS, WALKER_BATH, WALKER_RIM, walkerAir, walkerLanding, walkerPlaces, walkerRadius, walkerSkid, walkerSpring } from '../lib/walkers';
import { faradayDamping } from '../lib/faraday';

/** What a walker plate borrows from the dish it stands on (gpu/faraday.ts). */
export interface WalkerDish {
  readonly uni: readonly GPUBuffer[];
  readonly uv: GPUBuffer;
  readonly z: GPUBuffer;
  readonly zu: GPUBuffer;
  readonly still: GPUTexture;
  readonly n: number;
  readonly metres: number;
}

export class WalkerPlate {
  private readonly disposer = new Disposer();
  private readonly args: GPUBuffer;
  private readonly a = new Float32Array(12);
  private readonly head = new Float32Array(4);
  private readonly stepPipe: GPUComputePipeline;
  private readonly dentPipe: GPUComputePipeline;
  private readonly dents: GPUBindGroup[];
  private steps: GPUBindGroup[] = [];
  private vel: GPUTexture | null | undefined = undefined;
  private hz = -1;
  private accel = -1;
  /** (radius, how many, the dish's width, 1), then (x, y, vx, vy) a drop, metres and metres a second: what the lens draws. */
  readonly drops: GPUBuffer;

  static prepare(device: GPUDevice, later: boolean): Prep[] {
    const cache = PipelineCache.for(device, 'faraday');
    return Object.entries(WALKER_KERNELS).map(([k, code]) => cache.computePrep(k, code, later));
  }

  constructor(private readonly device: GPUDevice, private readonly dish: WalkerDish) {
    const cache = PipelineCache.for(device, 'faraday');
    const pipe = (k: keyof typeof WALKER_KERNELS): GPUComputePipeline => {
      const p = cache.computePipeline(k, WALKER_KERNELS[k]);
      if (!p) throw new Error(`walkers pipeline ${k} failed to build`);
      return p;
    };
    this.stepPipe = pipe('walkerStep');
    this.dentPipe = pipe('walkerDent');
    this.args = this.disposer.track(device.createBuffer({ label: 'walkers args', size: 48, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST }));
    this.drops = this.disposer.track(device.createBuffer({
      label: 'walkers', size: 16 * (WALKERS + 1), usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST | GPUBufferUsage.COPY_SRC,
    }));
    this.dents = dish.uni.map((uni) => bindGroup(device, this.dentPipe, [uni, this.args, this.drops, dish.z]));
    this.lay();
  }

  /** The drops at rest in their first places (made, and the plate's wipe). */
  lay(): void {
    const at = walkerPlaces(this.dish.metres);
    const d = new Float32Array(4 * WALKERS);
    for (let i = 0; i < WALKERS; i++) { d[4 * i] = at[2 * i]; d[4 * i + 1] = at[2 * i + 1]; }
    this.device.queue.writeBuffer(this.drops, 16, d);
  }

  /**
   * What the shaking's pitch and strength (`accel`, m/s²) set, worked out again
   * only when one changes, and the liquid's flow they are carried by. `k` and
   * `depth` are the dish's own shaken wave and liquid.
   */
  ready(hz: number, accel: number, k: number, depth: number, vel: GPUTexture | null): void {
    const a = this.a, tuned = hz !== this.hz;
    if (tuned || accel !== this.accel) {
      this.accel = accel;
      walkerLanding(a, 8, hz, accel, k, faradayDamping(k, depth, WALKER_BATH.nu, WALKER_BATH.surface), depth);
      if (!tuned) this.device.queue.writeBuffer(this.args, 0, a);
    }
    if (tuned) {
      this.hz = hz;
      const R = walkerRadius(hz), m = this.dish.metres;
      a[0] = WALKERS; a[1] = R; a[2] = Math.max(R, (0.9 * m) / this.dish.n); a[3] = walkerSkid(R);
      a[4] = walkerAir(R); a[5] = walkerSpring(R); a[6] = ((4 * Math.PI) / 3) * R ** 3; a[7] = WALKER_RIM * m;
      this.device.queue.writeBuffer(this.args, 0, a);
      this.head[0] = R; this.head[1] = WALKERS; this.head[2] = m; this.head[3] = 1;
      this.device.queue.writeBuffer(this.drops, 0, this.head);
    }
    if (vel !== this.vel) {
      this.vel = vel;
      const d = this.dish;
      this.steps = d.uni.map((uni) => bindGroup(this.device, this.stepPipe, [uni, this.args, this.drops, d.uv, d.zu, vel ?? d.still]));
    }
  }

  /** Substep `s`'s two passes, into the dish's own. */
  run(pass: GPUComputePassEncoder, s: number): void {
    pass.setPipeline(this.stepPipe);
    pass.setBindGroup(0, this.steps[s]);
    pass.dispatchWorkgroups(1);
    pass.setPipeline(this.dentPipe);
    pass.setBindGroup(0, this.dents[s]);
    pass.dispatchWorkgroups(WALKER_DENT_GROUPS);
  }

  dispose(): void { this.disposer.dispose(); }
}

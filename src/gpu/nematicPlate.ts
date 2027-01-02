/**
 * The active liquid crystal beside the plate (PLAN 34a-18, rebuilt as
 * 34a-22-nematics; the model is wgsl/nematic.ts's header).
 *
 * Made only on the front plate, and only while Active Nematic is up or the
 * nematic lens is on (`stepBeside`, fluid/cover.ts): every other look makes no
 * texture, compiles no kernel and runs no pass for it, which `npm run
 * lensnematics` counts.
 *
 * Two moments of a step are its own. `step` runs beside the solver, before the
 * step's pass: the rods take the flow the last step left, and their stress's
 * flow is solved from them. `drive` lays that flow into the plate's velocity
 * ahead of its solve. With the dial at 0 there is no stress, so neither the
 * solve nor the drive runs: the lens then shows a still liquid crystal that
 * the hands, the oil and the plate's own currents turn.
 *
 * `field` (`rgba32float`, 128 by 128) is (Qxx, Qxy, S, charge), handed to the
 * lens pass as binding 13 (`fields.nematicQ`, `leadFields.nematicQ`).
 */
import { Disposer, type PassTiming, PingPong, PipelineCache, bindGroup } from './kit';
import { NEMATIC_KERNELS, NEMATIC_N, type NematicKernel } from './wgsl/nematic';
import { NEMATIC_FLOW_SWEEPS, nematicActivity } from '../lib/nematic';

const Q_FORMAT: GPUTextureFormat = 'rgba32float';
const U_FORMAT: GPUTextureFormat = 'rgba16float';
const WG = Math.ceil(NEMATIC_N / 8);
// Even, so the flow always ends in the texture it began in and one bind group serves the drive.
const SWEEPS = 2 * Math.ceil(NEMATIC_FLOW_SWEEPS / 2);

/** Bind groups by the two textures they are made on, so a frame makes none it has made before and a texture let go takes its own with it. */
type Groups = WeakMap<GPUTexture, WeakMap<GPUTexture, GPUBindGroup>>;

export class NematicPlate {
  private readonly disposer = new Disposer();
  private readonly q: PingPong;
  private readonly u: PingPong;
  private readonly uni: GPUBuffer;
  private readonly blank: GPUTexture;
  private readonly args = new Float32Array(8);
  private readonly pipes: Record<NematicKernel, GPUComputePipeline | null>;
  private readonly stepGroups: [Groups, Groups] = [new WeakMap(), new WeakMap()];
  private readonly driveGroups: Groups = new WeakMap();
  /** The flow's sweeps by which Q is read and which way the flow goes. */
  private readonly flowGroups: (GPUBindGroup | null)[] = [null, null, null, null];
  private seeded = false;
  private seed = 1;
  private driving = false;

  constructor(private readonly device: GPUDevice) {
    const cache = PipelineCache.for(device, 'nematic');
    const pipe = (k: NematicKernel) => cache.computePipeline(k, NEMATIC_KERNELS[k]);
    this.pipes = { nematicInit: pipe('nematicInit'), nematicStep: pipe('nematicStep'), nematicFlow: pipe('nematicFlow'), nematicDrive: pipe('nematicDrive') };
    this.q = new PingPong(device, this.disposer, [NEMATIC_N, NEMATIC_N], Q_FORMAT, 'nematic Q');
    this.u = new PingPong(device, this.disposer, [NEMATIC_N, NEMATIC_N], U_FORMAT, 'nematic flow');
    this.uni = this.disposer.track(device.createBuffer({
      label: 'nematic args',
      size: 32,
      usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
    }));
    // Never written: WebGPU hands a new texture over cleared.
    this.blank = this.disposer.track(device.createTexture({ label: 'nematic blank', size: [1, 1], format: Q_FORMAT, usage: GPUTextureUsage.TEXTURE_BINDING }));
  }

  /** Live `(Qxx, Qxy, S, charge)`. */
  get field(): GPUTexture {
    return this.q.read;
  }

  /** The speed the rods' stress drives the liquid to, in cells a second (rg), for the checks. */
  get flow(): GPUTexture {
    return this.u.read;
  }

  /** Start again on the next step, as a cleared plate does. */
  reset(): void {
    this.seeded = false;
    this.seed = (this.seed + 1) % 997;
  }

  private group(into: Groups, a: GPUTexture, b: GPUTexture, pipe: GPUComputePipeline, list: () => (GPUBuffer | GPUTexture)[]): GPUBindGroup {
    let row = into.get(a);
    if (!row) into.set(a, row = new WeakMap());
    let g = row.get(b);
    if (!g) row.set(b, g = bindGroup(this.device, pipe, list()));
    return g;
  }

  /**
   * The rods over `seconds`, in the flow the plate's last step left, and the
   * flow their stress makes. `travel` is the plate uv a unit of that velocity
   * moves the liquid in the step (lib/detailFlow.ts stepDisplacement).
   */
  step(enc: GPUCommandEncoder, seconds: number, vel: GPUTexture, oilMix: GPUTexture | null, dial: number, travel: number, timing?: PassTiming): void {
    const { nematicInit, nematicStep, nematicFlow } = this.pipes;
    this.driving = false;
    if (!nematicInit || !nematicStep || !nematicFlow) return;
    const dt = Number.isFinite(seconds) ? Math.max(0, Math.min(1 / 30, seconds)) : 1 / 60;
    const way = Number.isFinite(travel) ? travel : 0;
    const a = this.args;
    a[0] = NEMATIC_N;
    a[1] = dt;
    a[2] = nematicActivity(dial);
    a[3] = way;
    a[4] = this.seed;
    a[5] = oilMix ? 1 : 0;
    // A cell a second in the solver's velocity: what moves the liquid 1/n of the plate in a second.
    a[6] = way > 1e-9 ? dt / (way * NEMATIC_N) : 0;
    this.device.queue.writeBuffer(this.uni, 0, a.buffer, a.byteOffset, a.byteLength);

    if (!this.seeded) {
      const init = enc.beginComputePass({ label: 'nematic init', timestampWrites: timing?.('nematic init') });
      init.setPipeline(nematicInit);
      init.setBindGroup(0, bindGroup(this.device, nematicInit, [this.uni, this.q.write]));
      init.dispatchWorkgroups(WG, WG);
      init.end();
      this.q.swap();
      this.seeded = true;
    }
    const oil = oilMix ?? this.blank;
    const pass = enc.beginComputePass({ label: 'nematic step', timestampWrites: timing?.('nematic step') });
    pass.setPipeline(nematicStep);
    pass.setBindGroup(0, this.group(this.stepGroups[this.q.parity], vel, oil, nematicStep, () => [this.uni, this.q.read, vel, oil, this.q.write]));
    pass.dispatchWorkgroups(WG, WG);
    this.q.swap();
    if (a[2] > 0) {
      pass.setPipeline(nematicFlow);
      for (let i = 0; i < SWEEPS; i++) {
        const k = 2 * this.q.parity + this.u.parity;
        pass.setBindGroup(0, this.flowGroups[k] ??= bindGroup(this.device, nematicFlow, [this.uni, this.q.read, this.u.read, this.u.write]));
        pass.dispatchWorkgroups(WG, WG);
        this.u.swap();
      }
      this.driving = a[6] > 0;
    }
    pass.end();
  }

  /** Whether this step's rods push the liquid: no pass is opened for a push of nothing. */
  get pushes(): boolean {
    return this.driving && !!this.pipes.nematicDrive;
  }

  /** The rods' push on the plate's liquid, from `src` to `dst`; false when they push nothing, and then `dst` is not written. */
  drive(pass: GPUComputePassEncoder, src: GPUTexture, dst: GPUTexture): boolean {
    const pipe = this.pipes.nematicDrive;
    if (!this.driving || !pipe) return false;
    pass.setPipeline(pipe);
    pass.setBindGroup(0, this.group(this.driveGroups, src, dst, pipe, () => [this.uni, this.u.read, src, dst]));
    pass.dispatchWorkgroups(Math.ceil(src.width / 8), Math.ceil(src.height / 8));
    return true;
  }

  dispose(): void {
    this.disposer.dispose();
  }
}

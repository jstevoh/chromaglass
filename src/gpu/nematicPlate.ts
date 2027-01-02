/**
 * Lazy 2D Beris–Edwards Q-tensor active nematics GPU solver (PLAN 34a-18).
 *
 * Allocated ONLY when `activeNematic > 0.001` on Layer 0 (`FluidCover.stepBeside`)
 * and disposed immediately when turned back to 0: default ChromaGlass frames pay
 * zero passes, zero VRAM, and zero allocations.
 *
 * Output `field` (`rgba32float`, 128×128): `(Q_xx, Q_xy, orderS, defectCharge)`
 * exposed read-only via `fields.nematicQ` → `WebGPUPlate.leadFields.nematicQ` →
 * `WebGPUCartridgePass` `@binding(13) nematicQTex`.
 */
import { Disposer, type PassTiming, PingPong, PipelineCache, bindGroup } from './kit';
import { NEMATIC_KERNELS, NEMATIC_N } from './wgsl/nematic';
import { nematicActivity } from '../lib/nematic';

const Q_FORMAT: GPUTextureFormat = 'rgba32float';

export class NematicPlate {
  private readonly disposer = new Disposer();
  private readonly q: PingPong;
  private readonly uni: GPUBuffer;
  private readonly blank: GPUTexture;
  private readonly args = new Float32Array(8);
  private readonly initPipe: GPUComputePipeline | null;
  private readonly stepPipe: GPUComputePipeline | null;
  private seeded = false;
  private seed = 1;

  constructor(private readonly device: GPUDevice) {
    const cache = PipelineCache.for(device, 'nematic');
    this.initPipe = cache.computePipeline('nematicInit', NEMATIC_KERNELS.nematicInit);
    this.stepPipe = cache.computePipeline('nematicStep', NEMATIC_KERNELS.nematicStep);
    this.q = new PingPong(device, this.disposer, [NEMATIC_N, NEMATIC_N], Q_FORMAT, 'nematic Q');
    this.uni = this.disposer.track(device.createBuffer({
      label: 'nematic args',
      size: 32,
      usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
    }));
    this.blank = this.disposer.track(device.createTexture({
      label: 'nematic blank',
      size: [1, 1],
      format: Q_FORMAT,
      usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST,
    }));
    device.queue.writeTexture(
      { texture: this.blank },
      new Float32Array([0, 0, 0, 0]).buffer,
      { bytesPerRow: 16, rowsPerImage: 1 },
      [1, 1],
    );
  }

  /** Live `rgba32float` Q-tensor field `(Q_xx, Q_xy, orderS, defectCharge)` for cartridges. */
  get field(): GPUTexture {
    return this.q.read;
  }

  /** Mark the field to re-seed cleanly on the next step (called on plate clear). */
  reset(): void {
    this.seeded = false;
    this.seed = (this.seed + 1) % 997;
  }

  /** Advance the Q-tensor solver by `seconds` coupled to Layer-0 `vel` and optional `oilMix`. */
  step(
    enc: GPUCommandEncoder,
    seconds: number,
    vel: GPUTexture | null,
    oilMix: GPUTexture | null,
    dial: number,
    travel: number,
    timing?: PassTiming,
  ): void {
    const n = NEMATIC_N;
    const wg = Math.ceil(n / 8);
    const dt = Math.max(0.002, Math.min(0.033, Number.isFinite(seconds) ? seconds : 1 / 60));
    const zeta = nematicActivity(dial);
    const hasOil = oilMix ? 1 : 0;

    this.args[0] = n;
    this.args[1] = dt;
    this.args[2] = zeta;
    this.args[3] = Number.isFinite(travel) ? travel : 0;
    this.args[4] = this.seed;
    this.args[5] = hasOil;
    this.args[6] = 0;
    this.args[7] = 0;
    this.device.queue.writeBuffer(this.uni, 0, this.args.buffer, this.args.byteOffset, this.args.byteLength);

    if (!this.seeded && this.initPipe) {
      const pass = enc.beginComputePass({ label: 'nematic init', timestampWrites: timing?.('nematic init') });
      pass.setPipeline(this.initPipe);
      pass.setBindGroup(0, bindGroup(this.device, this.initPipe, [this.uni, this.q.read]));
      pass.dispatchWorkgroups(wg, wg);
      pass.end();
      this.seeded = true;
    }

    if (!this.stepPipe) return;
    // Timed into the solver's own profiler, as every other stage of a step is (kit.ts `PassTiming`): this runs once a step, so the governor's cost of a step was short by it on every look with the nematic field on.
    const pass = enc.beginComputePass({ label: 'nematic step', timestampWrites: timing?.('nematic step') });
    pass.setPipeline(this.stepPipe);
    pass.setBindGroup(0, bindGroup(this.device, this.stepPipe, [
      this.uni,
      this.q.read,
      vel ?? this.blank,
      oilMix ?? this.blank,
      this.q.write,
    ]));
    pass.dispatchWorkgroups(wg, wg);
    pass.end();
    this.q.swap();
  }

  dispose(): void {
    this.disposer.dispose();
  }
}

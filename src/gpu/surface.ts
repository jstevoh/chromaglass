/**
 * Each layer's one real surface, written once a frame under Light = Physical
 * (PLAN 52-4; the shader and the reasons are wgsl/plateSurface.ts).
 *
 * One compute pass a layer after the derive pass (whose path it reads for
 * the column's index), into one buffer that holds:
 *   [0 .. 4 + 8*n^2 - 1]  the surface header and both layers (4 u32 a cell)
 *   [4 + 8*n^2 .. end]    the caustic trace's light under Physical (PLAN 52-4d)
 *
 * Classic encodes nothing and returns null, so the display binds its 16-byte
 * stand-in (or Classic's own caustic buffer) and draws today's picture to the byte.
 */
import { Disposer, PipelineCache, type Prep } from './kit';
import { groupOf } from './groupCache';
import { causticMeshSide } from './caustic';
import { SURFACE_GROUP, SURFACE_KERNEL, SURFACE_WORDS } from './wgsl/plateSurface';

/** What one layer's surface is written from: each a 1x1 or 16-byte stand-in where the look has none. */
export interface SurfaceSources {
  derived: GPUTexture;
  view: GPUTexture;
  height: GPUTexture;
  air: GPUTexture;
  eta: GPUBuffer;
  soap: GPUBuffer;
  airGeo: GPUBuffer;
  beadArgs: GPUBuffer;
  beadList: GPUBuffer;
  beadTiles: GPUBuffer;
  beadTex: GPUTexture;
  layer: GPUTexture;
}

export class PlateSurface {
  private readonly args: GPUBuffer[] = [];
  private readonly argData = new ArrayBuffer(32);
  private readonly argU32 = new Uint32Array(this.argData);
  private readonly argF32 = new Float32Array(this.argData);
  private n = 0;
  private buf: GPUBuffer | null = null;

  /** Each layer's sources, filled in place by the plate every Physical frame (no objects made in the frame). */
  readonly sources: SurfaceSources[];

  constructor(private readonly device: GPUDevice, private readonly pipelines: PipelineCache, private readonly disposer: Disposer, blank: SurfaceSources) {
    this.sources = [{ ...blank }, { ...blank }];
  }

  /** Built behind the show: no look opens with Physical light. */
  static prepare(cache: PipelineCache): Prep[] {
    return [cache.computePrep('surfaceWrite', SURFACE_KERNEL, true)];
  }

  /** The buffer the display reads, or null before a Physical frame. */
  get buffer(): GPUBuffer | null { return this.buf; }

  private size(n: number): GPUBuffer {
    if (this.buf && this.n === n) return this.buf;
    if (this.buf) this.disposer.release(this.buf);
    const m = causticMeshSide(n);
    // Surface header + 2 layers, then caustic header + 2 wall layers (52-4d); COPY_SRC for npm run surface.
    // COPY_DST because the plate clears the caustic header at the tail with clearBuffer on a
    // Physical frame that traces no light (Focus on the liquid, a camera up, or the trace's
    // pipelines still building; WebGPUPlate.draw). Without it that one clear is a validation
    // error, and WebGPU drops the whole frame's command buffer, not just the clear: every
    // Physical frame that traced nothing drew black (PLAN 19ak-53, from #1533; `npm run
    // lampzero` read cyberpunk, crowd-plate, milk-marble and soapy-mess at a mean level of 0).
    const words = (1 + 2 * n * n) * SURFACE_WORDS + 4 + 2 * m * m;
    this.buf = this.disposer.track(this.device.createBuffer({
      label: 'plate surface', size: words * 4, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC | GPUBufferUsage.COPY_DST,
    }));
    this.n = n;
    return this.buf;
  }

  /** Free the buffer on a frame that writes no surface: one Physical frame must not hold 2 to 32 MB for the rest of the session. */
  drop(): void {
    if (!this.buf) return;
    this.disposer.release(this.buf);
    this.buf = null;
    this.n = 0;
  }

  private argsFor(layer: number, n: number, beads: number, bubbles: number, layerDepthM: number): GPUBuffer {
    while (this.args.length <= layer) {
      this.args.push(this.disposer.track(this.device.createBuffer({
        label: `plate surface args ${this.args.length}`, size: 32, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
      })));
    }
    this.argU32[0] = n;
    this.argU32[1] = layer;
    this.argF32[2] = layer === 0 ? beads : 0;
    this.argF32[3] = layer === 0 ? bubbles : 0;
    this.argF32[4] = layer === 0 ? layerDepthM : 0;
    this.argF32[5] = 0;
    this.argF32[6] = 0;
    this.argF32[7] = 0;
    this.device.queue.writeBuffer(this.args[layer], 0, this.argData);
    return this.args[layer];
  }

  /**
   * Write the first `count` layers' surfaces (at most two) from `sources`,
   * at the lead layer's derived side, into `encoder` after the derive pass.
   * Null when the pipeline is not built yet: the display then finds no
   * surface tag at binding 27 and draws Classic's geometry.
   */
  write(encoder: GPUCommandEncoder, count: number, beads = 0, bubbles = 0, layerDepthM = 0): GPUBuffer | null {
    if (count < 1) return null;
    const layers = this.sources;
    const pipe = this.pipelines.computePipeline('surfaceWrite', SURFACE_KERNEL);
    if (!pipe) return null;
    const n = layers[0].derived.width;
    const out = this.size(n);
    const pass = encoder.beginComputePass({ label: 'plate surface' });
    pass.setPipeline(pipe);
    for (let i = 0; i < Math.min(2, count); i++) {
      const s = layers[i];
      pass.setBindGroup(0, groupOf(this.device, pipe, [
        this.argsFor(i, n, beads, bubbles, layerDepthM), s.derived, s.view, s.height, s.air, s.eta, s.soap, out,
        s.airGeo, s.beadArgs, s.beadList, s.beadTiles, s.beadTex, s.layer,
      ]));
      pass.dispatchWorkgroups(Math.ceil(n / SURFACE_GROUP), Math.ceil(n / SURFACE_GROUP));
    }
    pass.end();
    return out;
  }
}

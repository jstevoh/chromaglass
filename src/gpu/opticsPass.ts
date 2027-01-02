/**
 * Lazy WebGPU Real-Physics Optics Pass (`src/gpu/opticsPass.ts`, PLAN 34a-20).
 *
 * Runs inside `WebGPUPostChain` right before `stock` and `finish`. Allocated ONLY
 * when `ssfrDroplets > 0`, `photonCaustics > 0`, or `subsurfaceGlow > 0`, and
 * disposed immediately when all three return to 0.
 *
 * Executes four physical GPU passes per active frame:
 *   1. Depth / optical thickness / turbidity extraction from Layer-0 solver fields.
 *   2. 3× bilateral mean-curvature-flow iterations for Laplace–Young 3D droplets.
 *   3. 65,536-ray energy-conserving forward chromatic photon splatting (when caustics on).
 *   4. Full-screen HDR composite (SSFR + Dipole SSS + Caustics + Spatial Falloff).
 */
import { Disposer, PipelineCache, type PassTiming, type Prep, type RenderRecipe, layoutFromWgsl } from './kit';
import { groupOf, viewOf } from './groupCache';
import type { PlateFluidFields } from './cartridgePass';
import {
  OPTICS_GRID,
  OPTICS_DEPTH_EXTRACT_WGSL,
  OPTICS_CURVATURE_FLOW_WGSL,
  OPTICS_PHOTON_CLEAR_WGSL,
  OPTICS_PHOTON_SPLAT_WGSL,
  OPTICS_PHOTON_RESOLVE_WGSL,
  OPTICS_COMPOSITE_WGSL,
} from './wgsl/opticsFX';

/** Per-frame optical parameters written into a reused scratch object by `engine/frame/draw.ts`. */
export interface OpticsFrameInput {
  time: number;
  wavePhase: number;
  ssfrDroplets: number;
  ssfrGloss: number;
  photonCaustics: number;
  causticDispersion: number;
  subsurfaceGlow: number;
  falloffMode: number;
  falloffRadius: number;
  falloffSoftness: number;
  audioBass: number;
  audioLevel: number;
  physical: boolean;
}

const UNIFORM_FLOATS = 20;
/**
 * The two curvature-flow passes' labels, written out: they were built from a
 * template each frame, a new string twice a frame for a name that never
 * changes, and the profiler keys its times by the label it is handed.
 */
const CURVATURE_LABELS = ['opticsFX curvature 0', 'opticsFX curvature 1'] as const;

/**
 * The pass's compute kernels by the name the cache keeps them under, and the
 * composite's recipe: read by `prepare` (ahead) and by the constructor (on
 * the frame), so the two cannot name or describe a pipeline differently.
 */
const OPTICS_KERNELS: readonly (readonly [string, string])[] = [
  ['opticsExtract', OPTICS_DEPTH_EXTRACT_WGSL],
  ['opticsCurvatureFlow', OPTICS_CURVATURE_FLOW_WGSL],
  ['opticsPhotonClear', OPTICS_PHOTON_CLEAR_WGSL],
  ['opticsPhotonSplat', OPTICS_PHOTON_SPLAT_WGSL],
  ['opticsPhotonResolve', OPTICS_PHOTON_RESOLVE_WGSL],
];

function compRecipe(device: GPUDevice, pictureFormat: GPUTextureFormat): RenderRecipe {
  return (mod) => ({
    layout: device.createPipelineLayout({
      bindGroupLayouts: [layoutFromWgsl(device, OPTICS_COMPOSITE_WGSL, 'opticsComp', GPUShaderStage.FRAGMENT)],
    }),
    vertex: { module: mod(OPTICS_COMPOSITE_WGSL), entryPoint: 'vs', constants: { FLIP_Y: -1 } },
    fragment: { module: mod(OPTICS_COMPOSITE_WGSL), entryPoint: 'fs', targets: [{ format: pictureFormat }] },
    primitive: { topology: 'triangle-list' as GPUPrimitiveTopology },
  });
}

export class WebGPUOpticsPass {
  private readonly disposer = new Disposer();
  private readonly ubo: GPUBuffer;
  private readonly uScratch = new Float32Array(UNIFORM_FLOATS);
  private readonly samp: GPUSampler;
  private readonly depthA: GPUTexture;
  private readonly depthB: GPUTexture;
  private readonly causticTex: GPUTexture;
  private readonly blankTex: GPUTexture;
  private readonly photonBuf: GPUBuffer;

  private readonly extractPipe: GPUComputePipeline | null;
  private readonly flowPipe: GPUComputePipeline | null;
  private readonly clearPipe: GPUComputePipeline | null;
  private readonly splatPipe: GPUComputePipeline | null;
  private readonly resolvePipe: GPUComputePipeline | null;
  private readonly compPipe: GPURenderPipeline | null;

  /**
   * Every pipeline the pass draws with, built before it is first needed
   * (`WebGPUPostChain.prepare`, `gpu/prepare.ts`): waited for when the look
   * the show opens on has the optics up (`now`), behind the show otherwise.
   * `livingMatterPass.ts` says what was measured: six of the seventeen
   * pipelines the Mac's `npm run startup` found built on a frame on
   * 2027-01-01 were this pass's, built in its constructor on its first frame.
   */
  static prepare(device: GPUDevice, picture: GPUTextureFormat, now: boolean): Prep[] {
    const cache = PipelineCache.for(device, 'opticsFX');
    return [
      ...OPTICS_KERNELS.map(([name, code]) => cache.computePrep(name, code, !now)),
      cache.renderPrep(`opticsComp ${picture}`, compRecipe(device, picture), !now),
    ];
  }

  constructor(private readonly device: GPUDevice, pictureFormat: GPUTextureFormat) {
    const cache = PipelineCache.for(device, 'opticsFX');
    // By name from the one list `prepare` builds from, so what was built ahead is what is found here.
    const kernel = (name: string) => cache.computePipeline(name, OPTICS_KERNELS.find(([n]) => n === name)![1]);
    this.extractPipe = kernel('opticsExtract');
    this.flowPipe = kernel('opticsCurvatureFlow');
    this.clearPipe = kernel('opticsPhotonClear');
    this.splatPipe = kernel('opticsPhotonSplat');
    this.resolvePipe = kernel('opticsPhotonResolve');
    this.compPipe = cache.renderPipeline(`opticsComp ${pictureFormat}`, compRecipe(device, pictureFormat));

    this.ubo = this.disposer.track(device.createBuffer({
      label: 'opticsFX uniforms',
      size: UNIFORM_FLOATS * 4,
      usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
    }));
    this.samp = device.createSampler({
      magFilter: 'linear', minFilter: 'linear',
      addressModeU: 'clamp-to-edge', addressModeV: 'clamp-to-edge',
    });

    const depthDesc: GPUTextureDescriptor = {
      label: 'opticsFX depth',
      size: [OPTICS_GRID, OPTICS_GRID],
      format: 'rgba16float',
      usage: GPUTextureUsage.STORAGE_BINDING | GPUTextureUsage.TEXTURE_BINDING,
    };
    this.depthA = this.disposer.track(device.createTexture({ ...depthDesc, label: 'opticsFX depth A' }));
    this.depthB = this.disposer.track(device.createTexture({ ...depthDesc, label: 'opticsFX depth B' }));
    this.causticTex = this.disposer.track(device.createTexture({ ...depthDesc, label: 'opticsFX caustics' }));

    this.blankTex = this.disposer.track(device.createTexture({
      label: 'opticsFX blank',
      size: [1, 1],
      format: 'rgba16float',
      usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST,
    }));
    device.queue.writeTexture(
      { texture: this.blankTex },
      new Uint16Array(4),
      { bytesPerRow: 8, rowsPerImage: 1 },
      [1, 1],
    );

    this.photonBuf = this.disposer.track(device.createBuffer({
      label: 'opticsFX photon irradiance',
      size: OPTICS_GRID * OPTICS_GRID * 3 * 4,
      usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST,
    }));
  }

  /** Run active optical physics passes and return the new current ping-pong target index. */
  draw(
    encoder: GPUCommandEncoder,
    targets: GPUTexture[],
    cur: number,
    fields: PlateFluidFields | null,
    frame: OpticsFrameInput,
    timing?: PassTiming,
  ): number {
    if (!this.compPipe || !this.extractPipe || !this.flowPipe || targets.length !== 2) return cur;
    const srcTex = targets[cur];
    const out = 1 - cur;
    const dstTex = targets[out];

    const hasMix = fields?.mix ? 1 : 0;
    const hasSurf = fields?.surfaceHeight ? 2 : 0;
    const u = this.uScratch;
    u[0] = srcTex.width;
    u[1] = srcTex.height;
    u[2] = frame.time;
    u[3] = frame.wavePhase;
    u[4] = frame.ssfrDroplets;
    u[5] = frame.ssfrGloss;
    u[6] = frame.photonCaustics;
    u[7] = frame.causticDispersion;
    u[8] = frame.subsurfaceGlow;
    u[9] = frame.falloffMode;
    u[10] = frame.falloffRadius;
    u[11] = frame.falloffSoftness;
    u[12] = frame.audioBass;
    u[13] = frame.audioLevel;
    u[14] = hasMix | hasSurf;
    u[15] = OPTICS_GRID;
    u[16] = 0.65 + frame.time * 0.08;
    u[17] = frame.physical ? 1 : 0;
    u[18] = 0;
    u[19] = 0;
    this.device.queue.writeBuffer(this.ubo, 0, u.buffer, u.byteOffset, u.byteLength);

    const wg = Math.ceil(OPTICS_GRID / 8);
    const derived = fields?.derived ?? this.blankTex;
    const dye = fields?.dye ?? this.blankTex;
    const vel = fields?.vel ?? this.blankTex;
    const mix = fields?.mix ?? this.blankTex;
    const surf = fields?.surfaceHeight ?? this.blankTex;

    // Each pass below asks `timing` for its place in the stage's profiler (kit.ts `PassTiming`): up to six compute passes and the composite the governor could not see.
    // 1. Extract physical height, thickness, turbidity & meniscus edge onto 256×256 grid.
    {
      const pass = encoder.beginComputePass({ label: 'opticsFX extract', timestampWrites: timing?.('opticsFX extract') });
      pass.setPipeline(this.extractPipe);
      pass.setBindGroup(0, groupOf(this.device, this.extractPipe, [
        this.ubo, this.samp, derived, dye, mix, surf, this.depthA,
      ]));
      pass.dispatchWorkgroups(wg, wg);
      pass.end();
    }

    // 2. Bilateral mean-curvature flow only when SSFR droplets or photon caustics need smoothed dome normals.
    let smoothDepth = this.depthA;
    if (frame.ssfrDroplets > 0.001 || frame.photonCaustics > 0.001) {
      for (let iter = 0; iter < 2; iter++) {
        const fromTex = (iter % 2 === 0) ? this.depthA : this.depthB;
        const toTex = (iter % 2 === 0) ? this.depthB : this.depthA;
        const pass = encoder.beginComputePass({ label: CURVATURE_LABELS[iter], timestampWrites: timing?.(CURVATURE_LABELS[iter]) });
        pass.setPipeline(this.flowPipe);
        pass.setBindGroup(0, groupOf(this.device, this.flowPipe, [this.ubo, fromTex, toTex]));
        pass.dispatchWorkgroups(wg, wg);
        pass.end();
        smoothDepth = toTex;
      }
    }

    // 3. Forward chromatic photon-splatted caustics -> hardware-filtered causticTex (only when photonCaustics > 0).
    let causticSrc = this.blankTex;
    if (frame.photonCaustics > 0.001 && this.clearPipe && this.splatPipe && this.resolvePipe) {
      const clearPass = encoder.beginComputePass({ label: 'opticsFX photon clear', timestampWrites: timing?.('opticsFX photon clear') });
      clearPass.setPipeline(this.clearPipe);
      clearPass.setBindGroup(0, groupOf(this.device, this.clearPipe, [this.photonBuf]));
      clearPass.dispatchWorkgroups(Math.ceil((OPTICS_GRID * OPTICS_GRID * 3) / 64));
      clearPass.end();

      const splatPass = encoder.beginComputePass({ label: 'opticsFX photon splat', timestampWrites: timing?.('opticsFX photon splat') });
      splatPass.setPipeline(this.splatPipe);
      splatPass.setBindGroup(0, groupOf(this.device, this.splatPipe, [
        this.ubo, this.samp, smoothDepth, derived, dye, this.photonBuf,
      ]));
      splatPass.dispatchWorkgroups(wg, wg);
      splatPass.end();

      const resolvePass = encoder.beginComputePass({ label: 'opticsFX photon resolve', timestampWrites: timing?.('opticsFX photon resolve') });
      resolvePass.setPipeline(this.resolvePipe);
      resolvePass.setBindGroup(0, groupOf(this.device, this.resolvePipe, [this.photonBuf, this.causticTex]));
      resolvePass.dispatchWorkgroups(wg, wg);
      resolvePass.end();
      causticSrc = this.causticTex;
    }

    // 4. Full-screen HDR composite (SSFR + Dipole SSS + Caustics + Spatial Falloff).
    {
      const pass = encoder.beginRenderPass({
        label: 'opticsFX composite',
        timestampWrites: timing?.('opticsFX composite'),
        colorAttachments: [{
          view: viewOf(dstTex),
          loadOp: 'clear',
          storeOp: 'store',
          clearValue: { r: 0, g: 0, b: 0, a: 1 },
        }],
      });
      pass.setPipeline(this.compPipe);
      pass.setBindGroup(0, groupOf(this.device, this.compPipe, [
        this.ubo, this.samp, srcTex, smoothDepth, vel, dye, causticSrc,
      ]));
      pass.draw(6);
      pass.end();
    }

    return out;
  }

  dispose(): void {
    this.disposer.dispose();
  }
}

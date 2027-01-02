/**
 * Lazy WebGPU Real-Physics Living Matter Pass (`src/gpu/livingMatterPass.ts`, PLAN 34a-21).
 *
 * Runs inside `WebGPUPostChain` right before `optics`, `stock`, and `finish`. Allocated
 * lazily ONLY when `particleTracers > 0`, `physarum > 0`, or `dlaGrowth > 0`, and disposed
 * immediately when all three return to 0.
 *
 * Persistent GPU state:
 *   - 65,536 Lagrangian RK2 particle tracers + ping-pong silk trail (`256×256 rgba16float`)
 *   - 32,768 Physarum polycephalum chemotaxis agents + ping-pong PDE trail (`256×256 rgba16float`)
 *   - 32,768 Witten–Sander DLA crystal walkers + ping-pong crystal lattice (`256×256 rgba16float`)
 */
import { Disposer, PipelineCache, type PassTiming, layoutFromWgsl } from './kit';
import { groupOf, viewOf } from './groupCache';
import type { PlateFluidFields } from './cartridgePass';
import {
  LIVING_GRID,
  TRACER_COUNT,
  PHYSARUM_COUNT,
  DLA_COUNT,
  LIVING_INIT_WGSL,
  LIVING_CLEAR_BUF_WGSL,
  LIVING_TRACER_STEP_WGSL,
  LIVING_TRACER_RESOLVE_WGSL,
  LIVING_PHYSARUM_STEP_WGSL,
  LIVING_PHYSARUM_DIFFUSE_WGSL,
  LIVING_DLA_WALK_WGSL,
  LIVING_DLA_EVOLVE_WGSL,
  LIVING_COMPOSITE_WGSL,
} from './wgsl/livingMatter';

/** Per-frame Living Matter parameters written into a reused scratch object by `engine/frame/draw.ts`. */
export interface LivingMatterFrameInput {
  time: number;
  dt: number;
  particleTracers: number;
  tracerShimmer: number;
  physarum: number;
  physarumSense: number;
  dlaGrowth: number;
  dlaBranching: number;
  audioBass: number;
  audioLevel: number;
  falloffMode: number;
  falloffRadius: number;
  falloffSoftness: number;
  physical: boolean;
}

const UNIFORM_FLOATS = 20;

export class WebGPULivingMatterPass {
  private readonly disposer = new Disposer();
  private readonly ubo: GPUBuffer;
  private readonly uScratch = new Float32Array(UNIFORM_FLOATS);
  private readonly samp: GPUSampler;
  private readonly blankTex: GPUTexture;

  private readonly tracerBuf: GPUBuffer;
  private readonly physarumBuf: GPUBuffer;
  private readonly dlaWalkerBuf: GPUBuffer;

  private readonly tracerSplatBuf: GPUBuffer;
  private readonly physarumDepBuf: GPUBuffer;
  private readonly dlaDepBuf: GPUBuffer;

  private readonly tracerTex: [GPUTexture, GPUTexture];
  private readonly physarumTex: [GPUTexture, GPUTexture];
  private readonly dlaTex: [GPUTexture, GPUTexture];
  private pingTracer = 0;
  private pingPhysarum = 0;
  private pingDla = 0;
  private frameCount = 0;
  private initialized = false;

  private readonly initPipe: GPUComputePipeline | null;
  private readonly clearPipe: GPUComputePipeline | null;
  private readonly tracerStepPipe: GPUComputePipeline | null;
  private readonly tracerResolvePipe: GPUComputePipeline | null;
  private readonly physarumStepPipe: GPUComputePipeline | null;
  private readonly physarumDiffPipe: GPUComputePipeline | null;
  private readonly dlaWalkPipe: GPUComputePipeline | null;
  private readonly dlaEvolvePipe: GPUComputePipeline | null;
  private readonly compPipe: GPURenderPipeline | null;

  constructor(private readonly device: GPUDevice, pictureFormat: GPUTextureFormat) {
    const cache = PipelineCache.for(device, 'livingMatter');
    this.initPipe = cache.computePipeline('livingInit', LIVING_INIT_WGSL);
    this.clearPipe = cache.computePipeline('livingClearBuf', LIVING_CLEAR_BUF_WGSL);
    this.tracerStepPipe = cache.computePipeline('livingTracerStep', LIVING_TRACER_STEP_WGSL);
    this.tracerResolvePipe = cache.computePipeline('livingTracerResolve', LIVING_TRACER_RESOLVE_WGSL);
    this.physarumStepPipe = cache.computePipeline('livingPhysarumStep', LIVING_PHYSARUM_STEP_WGSL);
    this.physarumDiffPipe = cache.computePipeline('livingPhysarumDiffuse', LIVING_PHYSARUM_DIFFUSE_WGSL);
    this.dlaWalkPipe = cache.computePipeline('livingDlaWalk', LIVING_DLA_WALK_WGSL);
    this.dlaEvolvePipe = cache.computePipeline('livingDlaEvolve', LIVING_DLA_EVOLVE_WGSL);
    this.compPipe = cache.renderPipeline(`livingComp ${pictureFormat}`, (mod) => ({
      layout: device.createPipelineLayout({
        bindGroupLayouts: [layoutFromWgsl(device, LIVING_COMPOSITE_WGSL, 'livingComp', GPUShaderStage.FRAGMENT)],
      }),
      vertex: { module: mod(LIVING_COMPOSITE_WGSL), entryPoint: 'vs', constants: { FLIP_Y: -1 } },
      fragment: { module: mod(LIVING_COMPOSITE_WGSL), entryPoint: 'fs', targets: [{ format: pictureFormat }] },
      primitive: { topology: 'triangle-list' as GPUPrimitiveTopology },
    }));

    this.ubo = this.disposer.track(device.createBuffer({
      label: 'livingMatter uniforms',
      size: UNIFORM_FLOATS * 4,
      usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
    }));
    this.samp = device.createSampler({
      magFilter: 'linear', minFilter: 'linear',
      addressModeU: 'clamp-to-edge', addressModeV: 'clamp-to-edge',
    });

    this.blankTex = this.disposer.track(device.createTexture({
      label: 'livingMatter blank',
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

    const makeStorage = (label: string, bytes: number) =>
      this.disposer.track(device.createBuffer({
        label,
        size: bytes,
        usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST,
      }));

    this.tracerBuf = makeStorage('living tracers', TRACER_COUNT * 16);
    this.physarumBuf = makeStorage('living physarum agents', PHYSARUM_COUNT * 16);
    this.dlaWalkerBuf = makeStorage('living dla walkers', DLA_COUNT * 16);

    const cells = LIVING_GRID * LIVING_GRID;
    this.tracerSplatBuf = makeStorage('living tracer splat', cells * 4 * 4);
    this.physarumDepBuf = makeStorage('living physarum deposit', cells * 4);
    this.dlaDepBuf = makeStorage('living dla deposit', cells * 4);

    const makePair = (label: string): [GPUTexture, GPUTexture] => {
      const desc: GPUTextureDescriptor = {
        label,
        size: [LIVING_GRID, LIVING_GRID],
        format: 'rgba16float',
        usage: GPUTextureUsage.STORAGE_BINDING | GPUTextureUsage.TEXTURE_BINDING,
      };
      return [
        this.disposer.track(device.createTexture({ ...desc, label: `${label} A` })),
        this.disposer.track(device.createTexture({ ...desc, label: `${label} B` })),
      ];
    };
    this.tracerTex = makePair('living tracer trail');
    this.physarumTex = makePair('living physarum trail');
    this.dlaTex = makePair('living dla lattice');
  }

  /** Step active Living Matter GPU solvers and composite onto `targets`; returns new `cur`. */
  draw(
    encoder: GPUCommandEncoder,
    targets: GPUTexture[],
    cur: number,
    fields: PlateFluidFields | null,
    frame: LivingMatterFrameInput,
    timing?: PassTiming,
  ): number {
    if (!this.compPipe || targets.length !== 2) return cur;
    const srcTex = targets[cur];
    const out = 1 - cur;
    const dstTex = targets[out];

    const hasMix = fields?.mix ? 1 : 0;
    const u = this.uScratch;
    u[0] = srcTex.width;
    u[1] = srcTex.height;
    u[2] = frame.time;
    u[3] = Math.max(0.004, Math.min(0.05, frame.dt));
    u[4] = frame.particleTracers;
    u[5] = frame.tracerShimmer;
    u[6] = frame.physarum;
    u[7] = frame.physarumSense;
    u[8] = frame.dlaGrowth;
    u[9] = frame.dlaBranching;
    u[10] = frame.audioBass;
    u[11] = frame.audioLevel;
    u[12] = frame.falloffMode;
    u[13] = frame.falloffRadius;
    u[14] = frame.falloffSoftness;
    u[15] = hasMix;
    u[16] = this.frameCount;
    u[17] = LIVING_GRID;
    u[18] = 0.72 + frame.time * 0.10;
    u[19] = frame.physical ? 1 : 0;
    this.device.queue.writeBuffer(this.ubo, 0, u.buffer, u.byteOffset, u.byteLength);

    /*
      Every pass below asks `timing` for its place in the stage's profiler by its
      own label (kit.ts `PassTiming`). These are up to ten compute passes over
      65,536 tracers and two sets of 32,768 agents before the composite, none of
      which the governor could see: on the looks that carry them it read the
      frame as the plate and the finish alone. The labels are fixed strings, so
      asking makes nothing per frame.
    */
    if (!this.initialized && this.initPipe) {
      const initPass = encoder.beginComputePass({ label: 'livingMatter init', timestampWrites: timing?.('livingMatter init') });
      initPass.setPipeline(this.initPipe);
      initPass.setBindGroup(0, groupOf(this.device, this.initPipe, [
        this.ubo, this.tracerBuf, this.physarumBuf, this.dlaWalkerBuf,
      ]));
      initPass.dispatchWorkgroups(Math.ceil(TRACER_COUNT / 64));
      initPass.end();
      this.initialized = true;
    }

    const vel = fields?.vel ?? this.blankTex;
    const dye = fields?.dye ?? this.blankTex;
    const derived = fields?.derived ?? this.blankTex;
    const mix = fields?.mix ?? this.blankTex;
    const gridWg = Math.ceil(LIVING_GRID / 8);
    const cells = LIVING_GRID * LIVING_GRID;

    // 1. 65,536 GPU Lagrangian Particle Tracers
    if (frame.particleTracers > 0.001 && this.clearPipe && this.tracerStepPipe && this.tracerResolvePipe) {
      const clearPass = encoder.beginComputePass({ label: 'living tracer clear', timestampWrites: timing?.('living tracer clear') });
      clearPass.setPipeline(this.clearPipe);
      clearPass.setBindGroup(0, groupOf(this.device, this.clearPipe, [this.tracerSplatBuf]));
      clearPass.dispatchWorkgroups(Math.ceil((cells * 4) / 64));
      clearPass.end();

      const stepPass = encoder.beginComputePass({ label: 'living tracer step', timestampWrites: timing?.('living tracer step') });
      stepPass.setPipeline(this.tracerStepPipe);
      stepPass.setBindGroup(0, groupOf(this.device, this.tracerStepPipe, [
        this.ubo, this.samp, vel, dye, this.tracerBuf, this.tracerSplatBuf,
      ]));
      stepPass.dispatchWorkgroups(Math.ceil(TRACER_COUNT / 64));
      stepPass.end();

      const nextT = 1 - this.pingTracer;
      const resolvePass = encoder.beginComputePass({ label: 'living tracer resolve', timestampWrites: timing?.('living tracer resolve') });
      resolvePass.setPipeline(this.tracerResolvePipe);
      resolvePass.setBindGroup(0, groupOf(this.device, this.tracerResolvePipe, [
        this.ubo, this.samp, this.tracerTex[this.pingTracer], vel, this.tracerSplatBuf, this.tracerTex[nextT],
      ]));
      resolvePass.dispatchWorkgroups(gridWg, gridWg);
      resolvePass.end();
      this.pingTracer = nextT;
    }

    // 2. 32,768 GPU Physarum Polycephalum Chemotaxis Agents
    if (frame.physarum > 0.001 && this.clearPipe && this.physarumStepPipe && this.physarumDiffPipe) {
      const clearPass = encoder.beginComputePass({ label: 'living physarum clear', timestampWrites: timing?.('living physarum clear') });
      clearPass.setPipeline(this.clearPipe);
      clearPass.setBindGroup(0, groupOf(this.device, this.clearPipe, [this.physarumDepBuf]));
      clearPass.dispatchWorkgroups(Math.ceil(cells / 64));
      clearPass.end();

      const stepPass = encoder.beginComputePass({ label: 'living physarum step', timestampWrites: timing?.('living physarum step') });
      stepPass.setPipeline(this.physarumStepPipe);
      stepPass.setBindGroup(0, groupOf(this.device, this.physarumStepPipe, [
        this.ubo, this.samp, this.physarumTex[this.pingPhysarum], vel, derived, mix,
        this.physarumBuf, this.physarumDepBuf,
      ]));
      stepPass.dispatchWorkgroups(Math.ceil(PHYSARUM_COUNT / 64));
      stepPass.end();

      const nextP = 1 - this.pingPhysarum;
      const diffPass = encoder.beginComputePass({ label: 'living physarum diffuse', timestampWrites: timing?.('living physarum diffuse') });
      diffPass.setPipeline(this.physarumDiffPipe);
      diffPass.setBindGroup(0, groupOf(this.device, this.physarumDiffPipe, [
        this.ubo, this.samp, this.physarumTex[this.pingPhysarum], vel, this.physarumDepBuf, this.physarumTex[nextP],
      ]));
      diffPass.dispatchWorkgroups(gridWg, gridWg);
      diffPass.end();
      this.pingPhysarum = nextP;
    }

    // 3. 32,768 GPU Diffusion-Limited Aggregation (DLA) Crystal Walkers
    if (frame.dlaGrowth > 0.001 && this.clearPipe && this.dlaWalkPipe && this.dlaEvolvePipe) {
      const clearPass = encoder.beginComputePass({ label: 'living dla clear', timestampWrites: timing?.('living dla clear') });
      clearPass.setPipeline(this.clearPipe);
      clearPass.setBindGroup(0, groupOf(this.device, this.clearPipe, [this.dlaDepBuf]));
      clearPass.dispatchWorkgroups(Math.ceil(cells / 64));
      clearPass.end();

      const walkPass = encoder.beginComputePass({ label: 'living dla walk', timestampWrites: timing?.('living dla walk') });
      walkPass.setPipeline(this.dlaWalkPipe);
      walkPass.setBindGroup(0, groupOf(this.device, this.dlaWalkPipe, [
        this.ubo, this.samp, this.dlaTex[this.pingDla], vel, this.dlaWalkerBuf, this.dlaDepBuf,
      ]));
      walkPass.dispatchWorkgroups(Math.ceil(DLA_COUNT / 64));
      walkPass.end();

      const nextD = 1 - this.pingDla;
      const evolvePass = encoder.beginComputePass({ label: 'living dla evolve', timestampWrites: timing?.('living dla evolve') });
      evolvePass.setPipeline(this.dlaEvolvePipe);
      evolvePass.setBindGroup(0, groupOf(this.device, this.dlaEvolvePipe, [
        this.ubo, this.samp, this.dlaTex[this.pingDla], vel, derived, mix, this.dlaDepBuf, this.dlaTex[nextD],
      ]));
      evolvePass.dispatchWorkgroups(gridWg, gridWg);
      evolvePass.end();
      this.pingDla = nextD;
    }

    // 4. Full-screen HDR Living Matter Composite
    {
      const pass = encoder.beginRenderPass({
        label: 'livingMatter composite',
        timestampWrites: timing?.('livingMatter composite'),
        colorAttachments: [{
          view: viewOf(dstTex),
          loadOp: 'clear',
          storeOp: 'store',
          clearValue: { r: 0, g: 0, b: 0, a: 1 },
        }],
      });
      pass.setPipeline(this.compPipe);
      pass.setBindGroup(0, groupOf(this.device, this.compPipe, [
        this.ubo, this.samp, srcTex,
        this.tracerTex[this.pingTracer],
        this.physarumTex[this.pingPhysarum],
        this.dlaTex[this.pingDla],
        dye, vel,
      ]));
      pass.draw(6);
      pass.end();
    }

    this.frameCount++;
    return out;
  }

  dispose(): void {
    this.disposer.dispose();
  }
}

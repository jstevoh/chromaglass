/**
 * Lazy WebGPU High-Resolution Pour Map Pass (`src/gpu/pourMapPass.ts`).
 *
 * Runs inside `WebGPUPostChain` right after the plate draws (before Cut Gels,
 * Film Stock, and Finish) ONLY while a poured image or Logo Reveal is active.
 * Allocates nothing until an image/logo is poured, and disposes itself cleanly
 * once cleared or fully dissolved into the physical fluid dye.
 */
import { Disposer, PipelineCache, type PassTiming, type Prep, type RenderRecipe } from './kit';
import { groupOf, viewOf } from './groupCache';
import { copyPicture } from './pixels';
import { logoPicture } from '../lib/logoMelt';
import { shrinkPixels } from '../lib/pixelBox';
import { CELL_CLOCK_WRAP, CELL_TRAVEL } from '../lib/detailFlow';
import { pictureSize } from './plate';
import {
  retirePourMap,
  type PourMapSeed,
  type PourMapState,
} from '../lib/pourMapBridge';
import type { PlateFluidFields } from './cartridgePass';
import {
  POUR_MAP_GRID,
  POUR_MAP_INIT_WGSL,
  POUR_MAP_ADVECT_WGSL,
  POUR_MAP_COMPOSITE_WGSL,
} from './wgsl/pourMap';

/** Per-frame view & clock state handed in from `engine/frame/draw.ts` (reused scratch object). */
export interface PourMapFrameInput {
  resX: number;
  resY: number;
  camCenterX: number;
  camCenterY: number;
  camZoom: number;
  rotation0: number;
  kaleido: number;
  kaleidoPhase: number;
  kaleidoZoom: number;
  cellClock: number;
  flowRate: number;
  seconds: number;
  physical: boolean;
}

const UNIFORM_FLOATS = 24;
/** Maximum source texture dimension on the GPU. */
const MAX_SRC_DIM = 2048;
/** Total active life (seconds outside hold) before full handoff to physical fluid dye. */
const IMAGE_LIFE_S = 42;
const LOGO_LIFE_S = 26;

/**
 * How the pass that lays the poured picture over the plate is made, in one
 * place so that `prepare` and the constructor cannot come to differ. The
 * cache knows a render pipeline by its name alone, so a second recipe under
 * the same name would not be built at all: the pass would draw, without a
 * word, with whichever of the two was asked for first.
 */
function compRecipe(device: GPUDevice, pictureFormat: GPUTextureFormat): RenderRecipe {
  return (mod) => ({
    layout: device.createPipelineLayout({
      bindGroupLayouts: [device.createBindGroupLayout({
        label: 'pourMapComp',
        entries: [
          { binding: 0, visibility: GPUShaderStage.FRAGMENT, buffer: { type: 'uniform' } },
          { binding: 1, visibility: GPUShaderStage.FRAGMENT, sampler: { type: 'filtering' } },
          { binding: 2, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'float' } },
          { binding: 3, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'unfilterable-float' } },
          { binding: 4, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'float' } },
        ],
      })],
    }),
    vertex: { module: mod(POUR_MAP_COMPOSITE_WGSL), entryPoint: 'vs', constants: { FLIP_Y: -1 } },
    fragment: { module: mod(POUR_MAP_COMPOSITE_WGSL), entryPoint: 'fs', targets: [{ format: pictureFormat }] },
    primitive: { topology: 'triangle-list' as GPUPrimitiveTopology },
  });
}

export class WebGPUPourMapPass {
  private readonly disposer = new Disposer();
  private readonly ubo: GPUBuffer;
  private readonly uScratch = new Float32Array(UNIFORM_FLOATS);
  private readonly samp: GPUSampler;
  private readonly refTex: [GPUTexture, GPUTexture];
  private ping = 0;

  private sourceTex: GPUTexture | null = null;
  private activeSeq = 0;
  private activeMode: 'image' | 'logo' = 'image';
  private activeFlipY = false;
  private activePourAngle = 0;
  private activeBoxMin: [number, number] = [0.2, 0.2];
  private activeBoxSize: [number, number] = [0.6, 0.6];
  private needsInit = false;

  private ageS = 0;
  private lastSeconds = -1;
  private lastCellClock = -1;

  private readonly initPipe: GPUComputePipeline | null;
  private readonly advectPipe: GPUComputePipeline | null;
  private readonly compPipe: GPURenderPipeline | null;

  /**
   * What the pass draws with, for the show to build behind itself (PLAN
   * 19ak-30e). The chain makes this pass on the frame a poured picture or a
   * Logo Reveal begins, and the constructor below asked for its three
   * pipelines there, so that frame waited for three compiles: the picture
   * stopped at the moment the logo comes up, which is the moment an audience
   * is asked to look. Nothing opens on a pour (one begins from an act at the
   * desk, and laying a look only clears it), so all three are built behind
   * the show and none is waited for.
   */
  static prepare(device: GPUDevice, picture: GPUTextureFormat): Prep[] {
    const cache = PipelineCache.for(device, 'pourMap');
    return [
      cache.computePrep('pourMapInit', POUR_MAP_INIT_WGSL, true),
      cache.computePrep('pourMapAdvect', POUR_MAP_ADVECT_WGSL, true),
      cache.renderPrep(`pourMapComp ${picture}`, compRecipe(device, picture), true),
    ];
  }

  constructor(private readonly device: GPUDevice, pictureFormat: GPUTextureFormat) {
    const cache = PipelineCache.for(device, 'pourMap');
    this.initPipe = cache.computePipeline('pourMapInit', POUR_MAP_INIT_WGSL);
    this.advectPipe = cache.computePipeline('pourMapAdvect', POUR_MAP_ADVECT_WGSL);
    this.compPipe = cache.renderPipeline(`pourMapComp ${pictureFormat}`, compRecipe(device, pictureFormat));

    this.ubo = this.disposer.track(device.createBuffer({
      label: 'pourMap uniforms',
      size: UNIFORM_FLOATS * 4,
      usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
    }));
    this.samp = device.createSampler({
      magFilter: 'linear',
      minFilter: 'linear',
      addressModeU: 'clamp-to-edge',
      addressModeV: 'clamp-to-edge',
    });

    const makeRef = (i: number) => this.disposer.track(device.createTexture({
      label: `pourMap ref ${i}`,
      size: [POUR_MAP_GRID, POUR_MAP_GRID],
      format: 'rgba32float',
      usage: GPUTextureUsage.STORAGE_BINDING | GPUTextureUsage.TEXTURE_BINDING,
    }));
    this.refTex = [makeRef(0), makeRef(1)];
  }

  /** Upload the full-resolution source picture into `sourceTex`. */
  private uploadSeed(seed: PourMapSeed): boolean {
    let w = 0;
    let h = 0;
    let bytes: Uint8Array | Uint8ClampedArray | null = null;
    let pic: ReturnType<typeof logoPicture> = null;

    if (seed.pixels) {
      w = seed.pixels.width;
      h = seed.pixels.height;
      bytes = seed.pixels.data;
    } else if (seed.logo) {
      pic = logoPicture(seed.logo);
      if (pic) {
        [w, h] = pictureSize(pic);
      } else if (seed.logo.pixels) {
        w = seed.logo.pixels.width;
        h = seed.logo.pixels.height;
        bytes = seed.logo.pixels.data;
      }
    }

    if (!(w > 0 && h > 0)) return false;
    // Downscale oversized raw images cleanly via alpha-weighted box filter so GPU limits are never exceeded.
    if (w > MAX_SRC_DIM || h > MAX_SRC_DIM) {
      if (bytes) {
        const shrunk = shrinkPixels({ width: w, height: h, data: bytes }, MAX_SRC_DIM * MAX_SRC_DIM * 0.75);
        w = shrunk.width;
        h = shrunk.height;
        bytes = shrunk.data;
      } else {
        w = Math.min(w, MAX_SRC_DIM);
        h = Math.min(h, MAX_SRC_DIM);
      }
    }

    if (!this.sourceTex || this.sourceTex.width !== w || this.sourceTex.height !== h) {
      if (this.sourceTex) this.disposer.release(this.sourceTex);
      this.sourceTex = this.disposer.track(this.device.createTexture({
        label: 'pourMap source',
        size: [w, h],
        format: 'rgba8unorm',
        usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST | GPUTextureUsage.RENDER_ATTACHMENT,
      }));
    }

    if (bytes) {
      this.device.queue.writeTexture(
        { texture: this.sourceTex },
        bytes as Uint8Array<ArrayBuffer>,
        { bytesPerRow: w * 4, rowsPerImage: h },
        [w, h],
      );
    } else if (pic) {
      copyPicture(this.device.queue, pic, this.sourceTex, w, h);
    } else {
      return false;
    }

    this.activeSeq = seed.seq;
    this.activeMode = seed.mode;
    this.activeFlipY = seed.flipY;
    this.activePourAngle = seed.angle;
    this.activeBoxMin = [seed.boxMin[0], seed.boxMin[1]];
    this.activeBoxSize = [seed.boxSize[0], seed.boxSize[1]];
    this.ageS = 0;
    this.ping = 0;
    this.needsInit = true;
    return true;
  }

  /** Step advection and composite the HD pour into the post ping-pong target. Returns new `cur`. */
  draw(
    encoder: GPUCommandEncoder,
    targets: GPUTexture[],
    cur: number,
    fields: PlateFluidFields | null,
    state: Readonly<PourMapState>,
    frame: PourMapFrameInput,
    timing?: PassTiming,
  ): number {
    if (!state.active || !state.seed || !fields) return cur;

    if (state.seed.seq !== this.activeSeq) {
      if (!this.uploadSeed(state.seed)) {
        retirePourMap(state.seed.seq);
        return cur;
      }
      this.lastSeconds = frame.seconds;
      this.lastCellClock = frame.cellClock;
    }
    if (!this.sourceTex) return cur;

    const dt = this.lastSeconds >= 0 && frame.seconds >= this.lastSeconds
      ? Math.min(0.05, Math.max(0, frame.seconds - this.lastSeconds))
      : 1 / 60;
    let dCell = 0;
    if (this.lastCellClock >= 0) {
      dCell = frame.cellClock - this.lastCellClock;
      if (dCell < -CELL_CLOCK_WRAP * 0.5) dCell += CELL_CLOCK_WRAP;
      dCell = Math.min(1.5, Math.max(0, dCell));
    }
    this.lastSeconds = frame.seconds;
    this.lastCellClock = frame.cellClock;

    if (!state.holding && !this.needsInit) {
      this.ageS += dt;
    }

    const life = this.activeMode === 'logo' ? LOGO_LIFE_S : IMAGE_LIFE_S;
    if (this.ageS >= life) {
      retirePourMap(this.activeSeq);
      return cur;
    }

    // Smooth global envelope: stays 1.0 for 70% of lifetime, then gently hands off to physical dye.
    const fadeStart = life * 0.68;
    const fade = this.ageS <= fadeStart
      ? 1.0
      : Math.max(0, 1 - (this.ageS - fadeStart) / Math.max(1, life - fadeStart));
    const smoothFade = fade * fade * (3 - 2 * fade);

    // Exact 1:1 physical dye displacement in plate UV per unit velocity (`dCell * CELL_TRAVEL`).
    const disp = Math.min(0.08, Math.max(0, dCell * CELL_TRAVEL));

    const u = this.uScratch;
    u[0] = frame.resX;
    u[1] = frame.resY;
    u[2] = this.activeBoxMin[0];
    u[3] = this.activeBoxMin[1];
    u[4] = this.activeBoxSize[0];
    u[5] = this.activeBoxSize[1];
    u[6] = frame.camCenterX;
    u[7] = frame.camCenterY;

    u[8] = frame.camZoom;
    u[9] = frame.rotation0;
    u[10] = this.activePourAngle;
    u[11] = disp;

    u[12] = dt;
    u[13] = this.ageS;
    u[14] = this.activeMode === 'logo' ? 1 : 0;
    u[15] = this.activeFlipY ? 1 : 0;

    u[16] = frame.kaleido;
    u[17] = frame.kaleidoPhase;
    u[18] = frame.kaleidoZoom;
    u[19] = state.holding ? 1 : 0;

    u[20] = frame.physical ? 1 : 0;
    u[21] = smoothFade;
    u[22] = 0;
    u[23] = 0;
    this.device.queue.writeBuffer(this.ubo, 0, u);

    const wg = Math.ceil(POUR_MAP_GRID / 8);

    // The map's compute pass and its composite each ask `timing` for a place in the stage's profiler (kit.ts `PassTiming`): a 512×512 advection every frame a picture is poured, which the governor could not see.
    if (this.needsInit && this.initPipe) {
      const cpass = encoder.beginComputePass({ label: 'pourMap init', timestampWrites: timing?.('pourMap init') });
      cpass.setPipeline(this.initPipe);
      cpass.setBindGroup(0, groupOf(this.device, this.initPipe, [this.ubo, this.refTex[this.ping]]));
      cpass.dispatchWorkgroups(wg, wg);
      cpass.end();
      this.needsInit = false;
    } else if (this.advectPipe && disp > 1e-6) {
      const next = 1 - this.ping;
      const cpass = encoder.beginComputePass({ label: 'pourMap advect', timestampWrites: timing?.('pourMap advect') });
      cpass.setPipeline(this.advectPipe);
      cpass.setBindGroup(0, groupOf(this.device, this.advectPipe, [
        this.ubo, this.samp, fields.vel, this.refTex[this.ping], this.refTex[next],
      ]));
      cpass.dispatchWorkgroups(wg, wg);
      cpass.end();
      this.ping = next;
    }

    if (!this.compPipe) return cur;
    const out = 1 - cur;
    const rpass = encoder.beginRenderPass({
      label: 'pourMap composite',
      timestampWrites: timing?.('pourMap composite'),
      colorAttachments: [{
        view: viewOf(targets[out]),
        loadOp: 'clear',
        storeOp: 'store',
        clearValue: { r: 0, g: 0, b: 0, a: 1 },
      }],
    });
    rpass.setPipeline(this.compPipe);
    rpass.setBindGroup(0, groupOf(this.device, this.compPipe, [
      this.ubo, this.samp, targets[cur], this.refTex[this.ping], this.sourceTex,
    ]));
    rpass.draw(6);
    rpass.end();
    return out;
  }

  dispose(): void {
    this.disposer.dispose();
    this.sourceTex = null;
    this.activeSeq = 0;
  }
}

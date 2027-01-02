/**
 * The post chain on WebGPU (docs/webgpu-plan.md, P3; docs/filters-plan.md,
 * F0), twin of `lib/postChain.ts`.
 *
 * With no effect on, none of this is built: the plate finishes the frame
 * itself and draws straight to the canvas, the projector or the camera. With
 * one on, the plate draws into the chain's picture unfinished, the effects run
 * over it, and the finish does the last three things — the dimmer, the mark,
 * the dither — on the way out.
 *
 *   plate → camera → effects → finish → projector → canvas
 *
 * The picture is a pair of half-float targets, ping-ponged, so an effect
 * always reads one and writes the other. The history ring is a stack of past
 * frames at half resolution, which is what a time-based effect reaches into;
 * it keeps the picture as it came in, before the frame's own effects.
 *
 * It was proved against a GLSL chain, pixel for pixel, by `npm run post`.
 * Both went with the WebGL renderer (P7); `npm run fx` covers this now.
 */

import { Disposer, type PassTiming, PipelineCache, type Prep, layoutFromWgsl, type RenderRecipe } from './kit';
import { groupOf, viewOf } from './groupCache';
import type { Opening } from './opening';
import { GelPass, prepareGels } from './gelPass';
import { type CutSettings, gelsOn, fillGels } from '../lib/cutGels';
import { UniformPack } from './uniforms';
import { copyPicture, type PictureSource } from './pixels';
import { VideoLoop, loopOn, type LoopSettings } from './videoLoop';
import type { SceneMapping } from '../types';
import { STOCK_TYPES } from '../types';
import { SlitCamera } from './slitScan';
import { type SlitSettings, slitOn } from '../lib/slitScan';
import { VideoSignal, corded, signalOn, type SignalSettings } from './videoSignal';
import { WebGPUCartridgePass, builtInLensKind, type CartridgeFrameInput, type PlateFluidFields } from './cartridgePass';
import { WebGPULivingMatterPass, type LivingMatterFrameInput } from './livingMatterPass';
import { WebGPUOpticsPass, type OpticsFrameInput } from './opticsPass';
import { WebGPUPourMapPass, type PourMapFrameInput } from './pourMapPass';
import type { PourMapState } from '../lib/pourMapBridge';
import { POST_LAYOUT } from './wgsl/postFields';
import { BLIT_WGSL, FINISH_PASS_WGSL, STOCK_PASS_WGSL, TEST_PASS_WGSL } from './wgsl/post';
/**
 * What the harness can ask the chain to do; never set by a look. It was
 * declared with the WebGL chain, which is gone (P7).
 */
export interface PostTest {
  /** 0 off, 1 seeded noise, 2 the picture from `delay` frames ago. */
  mode: 0 | 1 | 2;
  delay: number;
}

/**
 * The film stock a look is photographed on (F1, docs/filters-plan.md E6).
 *
 * `stock*` and not `film*`: the existing `film` settings drive the film
 * *projector*, the one that plays a video through the dye.
 */
export interface StockSettings {
  /** 0 = off. Nothing below is built while it is 0. */
  stock: number;
  /** 0 16mm reversal, 1 slide, 2 faded negative, 3 Super 8, 4 monochrome. */
  stockType: number;
  grain: number;
  grainSize: number;
  weave: number;
  gate: number;
  /** The film's own frame, so grain and weave move at the film's rate. */
  filmFrame: number;
}

/**
 * The stock's settings for a frame, from the look's (moved here from the
 * painter with PLAN 52-2, which had no room to grow in the visualizer).
 */
export function stockOf(s: { stock?: number; stockType?: number; stockGrain?: number; stockGrainSize?: number; stockWeave?: number; stockGate?: number }, fxFrame: number): StockSettings {
  return {
    stock: s.stock ?? 0,
    stockType: s.stockType ?? 0,
    grain: s.stockGrain ?? 0,
    grainSize: s.stockGrainSize ?? 2,
    weave: s.stockWeave ?? 0,
    gate: s.stockGate ?? 0,
    // The film's own rate, not the display's: at 60 fps a
    // 24 fps film holds each frame for two or three, which is
    // what makes grain crawl rather than fizz.
    filmFrame: Math.floor(fxFrame * (24 / 60)),
  };
}

/** As the GLSL's ring keeps: about half a second at sixty frames a second. */
const RING_FRAMES = 32;
/** The picture's own format. Storage and filterable on every WebGPU device. */
export const PICTURE_FORMAT: GPUTextureFormat = 'rgba16float';

/** What the finish is told, from the show's own frame. */
export interface FinishView {
  dimmer: number;
  /** Night's glass over the lens, the plate's own `nightLamp` (lib/nightLamp.ts). Left out, none. */
  nightLamp?: readonly [number, number, number];
  markOn: number;
  markRect: readonly [number, number, number, number];
  /** The mixer's grade on the mark (lib/mixer.ts): brightness, contrast, saturation, hue in radians. */
  markGrade: readonly [number, number, number, number];
  /** The mixer's blend on the mark (lib/mixer.ts, as the shader counts them). */
  markBlend: number;
  /** The screen the finish is for (PLAN 52-3, WebGPUStage.screenFor): its top as a multiple of its white, and 1 for Display P3. Left out, SDR. */
  screenTop?: number;
  screenGamut?: number;
}

/*
  A pass's pipeline as a recipe, apart from the class, so the frame and
  `WebGPUPostChain.prepare` cannot describe two pipelines under one name.
*/
function passName(name: string, format: GPUTextureFormat, toTexture: boolean): string {
  return `${name} ${format}${toTexture ? ' flipped' : ''}`;
}

function passRecipe(device: GPUDevice, name: string, code: string, format: GPUTextureFormat, toTexture: boolean, stages = GPUShaderStage.FRAGMENT): RenderRecipe {
  return (module) => ({
    layout: device.createPipelineLayout({
      bindGroupLayouts: [layoutFromWgsl(device, code, name, stages)],
    }),
    vertex: { module: module(code), entryPoint: 'vs', constants: toTexture ? { FLIP_Y: -1 } : undefined },
    fragment: { module: module(code), entryPoint: 'fs', targets: [{ format }] },
    primitive: { topology: 'triangle-list' as GPUPrimitiveTopology },
  });
}

export class WebGPUPostChain {
  private readonly disposer = new Disposer();
  private readonly pipelines: PipelineCache;
  private readonly sampler: GPUSampler;
  private readonly ubo: GPUBuffer;
  readonly pack: UniformPack;
  /** The pack as words, to compare with what the buffer last got (`writeUniforms`). */
  private readonly packWords: Uint32Array;
  /** What the buffer last got, word for word; `wrote` is false until the first write. */
  private readonly writtenWords: Uint32Array;
  private wrote = false;

  /** The two pictures, ping-ponged; `cur` is the one holding the frame so far. */
  private targets: GPUTexture[] = [];
  private size = [0, 0];
  private cur = 0;

  /** Cut Gels' pass (PLAN 59-20), made the first time a look has pieces on the glass. */
  private gelPass: GelPass | null = null;
  /** The slit-scan camera, while a look has it on. */
  private slit: SlitCamera | null = null;

  /** The ring, allocated the first time an effect asks for it. */
  private ring: GPUTexture | null = null;
  /** A view of each of the ring's layers, made with it. */
  private ringLayers: GPUTextureView[] = [];
  private ringSize = [0, 0];
  private ringNext = 0;
  private ringFilled = 0;
  /** The Light dial when it is past 0 (Physical, PLAN 52-2), else 0: the picture is unclipped light, the stock reads it as light and the finish takes the curve. Set each frame by the painter. */
  light = 0;
  /** Whether this frame's picture has been through the stock's curve, which on Physical leaves the finish only the encode. */
  private toned = false;
  /** Video feedback's loop (videoLoop.ts), while a look has one up. */
  private loop: VideoLoop | null = null;
  /** Analogue video's passes (videoSignal.ts), while a look has one up. */
  private signal: VideoSignal | null = null;
  /** Solver-driven WebGPU Cartridge pass (cartridgePass.ts, PLAN 34a-10), allocated lazily only while active. */
  private cartridgePass: WebGPUCartridgePass | null = null;
  /** Real-physics GPU Living Matter solver pass (livingMatterPass.ts, PLAN 34a-21), allocated lazily. */
  private livingMatterPass: WebGPULivingMatterPass | null = null;
  /** Real-physics 3D optics, photon caustics & dipole SSS pass (opticsPass.ts, PLAN 34a-20), allocated lazily. */
  private opticsPass: WebGPUOpticsPass | null = null;
  /** High-resolution Reference-Map pass for pixel-accurate poured images & Logo Reveals, allocated lazily. */
  private pourMapPass: WebGPUPourMapPass | null = null;
  /** The mark, when the show has one; the finish composites it over the frame. */
  private markTexture: GPUTexture | null = null;
  private readonly blankMark: GPUTexture;

  /**
   * What a look with film stock draws with, built before the show opens
   * (`gpu/prepare.ts`): the stock over the picture, the ring's copy, and the
   * finish onto the canvas or into the projector's picture. Not the test
   * effect, which is the harness's and in no look.
   */
  static prepare(device: GPUDevice, format: GPUTextureFormat, open: Opening): Prep[] {
    const cache = PipelineCache.for(device, 'post');
    const pass = (name: string, code: string, f: GPUTextureFormat, toTexture: boolean, now: boolean) =>
      cache.renderPrep(passName(name, f, toTexture), passRecipe(device, name, code, f, toTexture), !now);
    // A film look opens on the stock and the finish to the canvas; the ring
    // and the finish into a texture (a camera behind the film) come later.
    return [
      ...VideoLoop.prepare(device, PICTURE_FORMAT, open.videoLoop),
      ...VideoSignal.prepare(device, PICTURE_FORMAT, open.videoSignal),
      pass('stock', STOCK_PASS_WGSL, PICTURE_FORMAT, true, open.stock),
      pass('ring blit', BLIT_WGSL, PICTURE_FORMAT, true, false),
      pass('finish', FINISH_PASS_WGSL, format, false, open.stock || open.videoLoop || open.videoSignal || open.gels || open.slit || open.living || open.optics || open.physicsLens >= 0),
      ...prepareGels(device, cache, PICTURE_FORMAT, open.gels),
      ...SlitCamera.prepare(device, PICTURE_FORMAT, open.slit),
      pass('finish', FINISH_PASS_WGSL, format, true, false),
      // Living Matter and the optics, which the chain makes on the first frame a look wants them (see their `prepare`).
      ...WebGPULivingMatterPass.prepare(device, PICTURE_FORMAT, open.living),
      ...WebGPUOpticsPass.prepare(device, PICTURE_FORMAT, open.optics),
      ...WebGPUPourMapPass.prepare(device, PICTURE_FORMAT),
      // The built-in lenses, which the chain's lens pass draws with: the one the look opens on now, the rest behind the show (its `prepare`).
      ...WebGPUCartridgePass.prepare(device, PICTURE_FORMAT, open.physicsLens < 0 ? -1 : builtInLensKind(open.physicsLens)),
    ];
  }

  constructor(private readonly device: GPUDevice, private readonly format: GPUTextureFormat) {
    this.pipelines = PipelineCache.for(device, 'post');
    this.pack = new UniformPack(POST_LAYOUT);
    this.packWords = new Uint32Array(this.pack.bytes);
    this.writtenWords = new Uint32Array(POST_LAYOUT.size / 4);
    this.sampler = device.createSampler({
      magFilter: 'linear', minFilter: 'linear',
      addressModeU: 'clamp-to-edge', addressModeV: 'clamp-to-edge',
    });
    this.ubo = this.disposer.track(device.createBuffer({
      label: 'post uniforms', size: POST_LAYOUT.size,
      usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
    }));
    // A frame with no mark still binds one: a bind group's entries are all or
    // nothing, and one transparent texel is the picture of no mark.
    this.blankMark = this.disposer.track(device.createTexture({
      label: 'blank mark', size: [1, 1], format: 'rgba8unorm',
      usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST,
    }));
    device.queue.writeTexture({ texture: this.blankMark }, new Uint8Array(4), { bytesPerRow: 4 }, [1, 1]);
    // The effects' own fields, so the struct is whole from the first frame.
    this.pack.set('mode', 0).set('layer', 0).set('frame', 0).set('seed', 0).set('lightModel', 0);
  }

  /** Half floats here as in WebGL, so an effect has room above 1 to work in. */
  get float(): boolean { return PICTURE_FORMAT === 'rgba16float'; }

  /** What a pass drawing into the chain has to be built for. */
  get pictureFormat(): GPUTextureFormat { return PICTURE_FORMAT; }

  get historySize(): { width: number; height: number; frames: number; filled: number } {
    return { width: this.ringSize[0], height: this.ringSize[1], frames: this.ring ? RING_FRAMES : 0, filled: this.ringFilled };
  }

  private ensure(width: number, height: number): void {
    if (this.size[0] === width && this.size[1] === height && this.targets.length === 2) return;
    for (const t of this.targets) this.disposer.release(t);
    this.targets = [0, 1].map((i) => this.disposer.track(this.device.createTexture({
      label: `post picture ${i}`, size: [width, height], format: PICTURE_FORMAT,
      usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_SRC,
    })));
    this.size = [width, height];
    this.cur = 0;
  }

  /** Where the plate — or the camera, when one is on — draws the frame. */
  sceneView(width: number, height: number): GPUTextureView {
    this.ensure(width, height);
    return viewOf(this.targets[this.cur]);
  }

  /** The current mark texture (or 1x1 blank), shared with camera-side logo stencils. */
  get mark(): GPUTexture { return this.markTexture ?? this.blankMark; }

  /** The mark, uploaded when it arrives and then left alone. */
  setMark(image: PictureSource | null, width: number, height: number): void {
    if (!image || width <= 0 || height <= 0) {
      if (this.markTexture) { this.disposer.release(this.markTexture); this.markTexture = null; }
      return;
    }
    if (!this.markTexture || this.markTexture.width !== width || this.markTexture.height !== height) {
      if (this.markTexture) this.disposer.release(this.markTexture);
      this.markTexture = this.disposer.track(this.device.createTexture({
        label: 'post mark', size: [width, height], format: 'rgba8unorm',
        usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST | GPUTextureUsage.RENDER_ATTACHMENT,
      }));
    }
    copyPicture(this.device.queue, image, this.markTexture, width, height);
  }

  private ensureRing(): GPUTexture {
    const [w, h] = this.size;
    const scale = Math.max(w, h) > 2560 ? 4 : 2;
    const rw = Math.max(1, Math.floor(w / scale));
    const rh = Math.max(1, Math.floor(h / scale));
    if (this.ring && this.ringSize[0] === rw && this.ringSize[1] === rh) return this.ring;
    if (this.ring) this.disposer.release(this.ring);
    this.ring = this.disposer.track(this.device.createTexture({
      label: 'history ring', size: [rw, rh, RING_FRAMES], format: PICTURE_FORMAT,
      // COPY_SRC because the self-test reads layers back; without it the copy
      // is a validation error and every layer reads as zeros, which looks
      // exactly like a ring that kept nothing.
      usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_SRC,
    }));
    // One view a layer, made with the ring, for the push to draw into: the
    // ring is made again only when the picture's size changes (14ab-5).
    this.ringLayers = Array.from({ length: RING_FRAMES }, (_, i) => this.ring!.createView({ dimension: '2d', baseArrayLayer: i, arrayLayerCount: 1 }));
    this.ringSize = [rw, rh];
    this.ringNext = 0;
    this.ringFilled = 0;
    return this.ring;
  }

  /** The layer holding the picture from `delay` pushes ago (1 is the last one pushed). */
  private layerAt(delay: number): number {
    const d = Math.max(1, Math.min(Math.max(1, this.ringFilled), Math.round(delay)));
    return (this.ringNext - d + RING_FRAMES * 2) % RING_FRAMES;
  }

  private pipeline(name: string, code: string, format: GPUTextureFormat, toTexture: boolean, stages = GPUShaderStage.FRAGMENT): GPURenderPipeline | null {
    return this.pipelines.renderPipeline(passName(name, format, toTexture), passRecipe(this.device, name, code, format, toTexture, stages));
  }

  /**
   * The effects, in the plan's order (optics, time, matte, iris, film). None
   * exist yet; the harness's test effect stands in for them, and what it
   * proves is the shape they arrive into — a picture in, a picture out, and a
   * ring of past frames to reach into.
   */
  /**
   * The stock, over the picture.
   *
   * Its own pass rather than a branch inside the test one: the test effect is
   * the harness's and never in a look, and this is a look's and never the
   * harness's. They share the picture and nothing else.
   */
  stock(encoder: GPUCommandEncoder, seed: number, st: StockSettings): void {
    if (st.stock <= 0.001 || this.targets.length !== 2) return;
    const pipe = this.pipeline('stock', STOCK_PASS_WGSL, PICTURE_FORMAT, true);
    if (!pipe) return;
    const out = 1 - this.cur;
    // Negative, as the finish will pack it: the passes share one uniform buffer, which the finish writes once
    // for all of them (`writeUniforms`), so they read the same thing (the stock reads the dial's size, not its sign).
    this.pack.set('lightModel', -this.light);
    this.toned = true;
    this.pack.set('stock', st.stock);
    this.pack.set('stockType', Math.max(0, Math.min(STOCK_TYPES.length - 1, Math.round(st.stockType))));
    this.pack.set('stockGrain', st.grain);
    this.pack.set('stockGrainSize', Math.max(1, st.grainSize));
    this.pack.set('stockWeave', st.weave);
    this.pack.set('stockGate', st.gate);
    this.pack.set('stockFrame', st.filmFrame >>> 0);
    this.pack.set('seed', seed >>> 0);
    this.pack.set('resolution', this.size[0], this.size[1]);
    // No write here: the finish writes the buffer once for every pass of the frame (`writeUniforms`).

    const pass = encoder.beginRenderPass({
      label: 'film stock',
      colorAttachments: [{ view: viewOf(this.targets[out]), loadOp: 'clear', storeOp: 'store', clearValue: { r: 0, g: 0, b: 0, a: 1 } }],
    });
    pass.setPipeline(pipe);
    pass.setBindGroup(0, groupOf(this.device, pipe, [this.ubo, this.sampler, this.targets[this.cur], this.markTexture ?? this.blankMark]));
    pass.draw(6);
    pass.end();
    this.cur = out;
  }

  /**
   * High-resolution Reference-Map pass for pixel-accurate poured images & Logo
   * Reveals: runs right after the plate draws (before Cut Gels, Stock, Finish)
   * and allocates nothing while idle.
   *
   * `timing`, here and on `cartridge`, `livingMatter` and `optics`, is the
   * frame's way of giving each pass these begin a place in the stage's
   * profiler (kit.ts `PassTiming`). The chain hands it on untouched: which of
   * a file's passes run is decided in that file, so only it can ask for the
   * places it will really write.
   */
  pourMap(encoder: GPUCommandEncoder, fields: PlateFluidFields | null, state: Readonly<PourMapState> | null, frame: PourMapFrameInput | null, timing?: PassTiming): void {
    if (!state?.active || !frame) {
      if (this.pourMapPass) { this.pourMapPass.dispose(); this.pourMapPass = null; }
      return;
    }
    if (this.targets.length !== 2) return;
    this.pourMapPass ??= new WebGPUPourMapPass(this.device, PICTURE_FORMAT);
    this.cur = this.pourMapPass.draw(encoder, this.targets, this.cur, fields, state, frame, timing);
  }

  /**
   * The gels and card on the glass (PLAN 59-20, lib/cutGels.ts), `turn` their
   * clock in moves. First of the chain's passes: they lie on the stage with the
   * liquid, so every camera and the stock see both.
   */
  gels(encoder: GPUCommandEncoder, settings: Partial<CutSettings>, turn: number): void {
    if (!gelsOn(settings) || this.targets.length !== 2) return;
    const p = this.gelPass ??= new GelPass(this.device, this.pipelines, this.disposer, PICTURE_FORMAT);
    const count = fillGels(p.list, p.uniforms, settings, turn, this.size[0], this.size[1], this.light > 0);
    const out = 1 - this.cur;
    if (p.run(encoder, this.targets[this.cur], this.targets[out], count, this.markTexture ?? this.blankMark, this.sampler)) this.cur = out;
  }

  /**
   * The slit-scan camera (slitScan.ts, PLAN 59-20): the first camera on the
   * plate, so the feedback loop films its picture and the tape records it.
   * `seconds` as `videoLoop`'s.
   */
  slitScan(encoder: GPUCommandEncoder, s: Partial<SlitSettings>, seconds: number): void {
    if (!slitOn(s)) { if (this.slit) { this.slit.dispose(); this.slit = null; } return; }
    if (this.targets.length !== 2) return;
    this.slit ??= new SlitCamera(this.device, PICTURE_FORMAT);
    const out = 1 - this.cur;
    if (this.slit.draw(encoder, this.targets[this.cur], this.targets[out], s, seconds)) this.cur = out;
  }

  /**
   * Video feedback (videoLoop.ts, PLAN 59-19), after the camera and before the
   * stock: the loop films the plate as the lens left it, and the stock
   * photographs the wall with the loop on it (docs/filters-plan.md, the order).
   * `time` is the seconds the show has played (`FrameView.seconds`), never the
   * look's own slowed clock: a delay in seconds is one a hand can hear.
   */
  videoLoop(encoder: GPUCommandEncoder, s: LoopSettings & { sceneMappings?: SceneMapping[] }, time: number): void {
    if (!loopOn(s) && !corded(s, ['feedback'])) { if (this.loop) { this.loop.dispose(); this.loop = null; } return; }
    if (this.targets.length !== 2) return;
    this.loop ??= new VideoLoop(this.device, PICTURE_FORMAT);
    const out = 1 - this.cur;
    if (this.loop.draw(encoder, this.targets[this.cur], this.targets[out], s, time, this.light > 0)) this.cur = out;
  }

  /**
   * Analogue video (videoSignal.ts, PLAN 59-19b), after the loop, which it
   * plays back off a tape, and before the stock, which photographs the tube.
   */
  videoSignal(encoder: GPUCommandEncoder, s: SignalSettings, seconds: number): void {
    if (!signalOn(s)) { if (this.signal) { this.signal.dispose(); this.signal = null; } return; }
    if (this.targets.length !== 2) return;
    this.signal ??= new VideoSignal(this.device, PICTURE_FORMAT);
    this.cur = this.signal.draw(encoder, this.targets, this.cur, s, seconds, this.light > 0);
  }

  /**
   * Whether the built-in lens for `wgsl` will draw on this frame (already in
   * the device cache, or already held by the live pass for `revision`). Used
   * by the painter before skipping the hidden plate under Fractal Tunnel.
   */
  lensReady(revision: number, wgsl: string): boolean {
    return WebGPUCartridgePass.builtInReady(this.device, PICTURE_FORMAT, wgsl)
      || (this.cartridgePass?.hasDrawnRevision(revision) ?? false);
  }

  /**
   * Solver-driven WebGPU Cartridge pass (cartridgePass.ts, PLAN 34a-10),
   * reading the real fluid plate and Layer-0 velocity/dye/derived textures
   * right before `stock` and `finish`. Allocates nothing while inactive.
   */
  cartridge(encoder: GPUCommandEncoder, fields: PlateFluidFields | null, frame: CartridgeFrameInput | null, timing?: PassTiming): void {
    if (!frame) {
      if (this.cartridgePass) { this.cartridgePass.dispose(); this.cartridgePass = null; }
      return;
    }
    if (this.targets.length !== 2) return;
    this.cartridgePass ??= new WebGPUCartridgePass(this.device, PICTURE_FORMAT);
    this.cur = this.cartridgePass.draw(encoder, this.targets, this.cur, fields, frame, timing);
  }

  /**
   * Real-physics GPU Living Matter pass (livingMatterPass.ts, PLAN 34a-21):
   * 65,536 Lagrangian RK2 tracers + Jeffery mica glint, 32,768 Physarum chemotaxis
   * agents, and 32,768 DLA crystal walkers. Allocates nothing while inactive.
   */
  livingMatter(encoder: GPUCommandEncoder, fields: PlateFluidFields | null, frame: LivingMatterFrameInput | null, timing?: PassTiming): void {
    if (!frame) {
      if (this.livingMatterPass) { this.livingMatterPass.dispose(); this.livingMatterPass = null; }
      return;
    }
    if (this.targets.length !== 2) return;
    this.livingMatterPass ??= new WebGPULivingMatterPass(this.device, PICTURE_FORMAT);
    this.cur = this.livingMatterPass.draw(encoder, this.targets, this.cur, fields, frame, timing);
  }

  /**
   * Real-physics optical pass (opticsPass.ts, PLAN 34a-20): curvature-flow SSFR
   * 3D droplets, forward chromatic photon-splatted caustics, spectral dipole SSS,
   * and optical bench spatial falloffs. Allocates nothing while inactive.
   */
  optics(encoder: GPUCommandEncoder, fields: PlateFluidFields | null, frame: OpticsFrameInput | null, timing?: PassTiming): void {
    if (!frame) {
      if (this.opticsPass) { this.opticsPass.dispose(); this.opticsPass = null; }
      return;
    }
    if (this.targets.length !== 2) return;
    this.opticsPass ??= new WebGPUOpticsPass(this.device, PICTURE_FORMAT);
    this.cur = this.opticsPass.draw(encoder, this.targets, this.cur, fields, frame, timing);
  }

  effects(encoder: GPUCommandEncoder, frame: number, seed: number, test: PostTest | null): void {
    if (!test || test.mode === 0 || this.targets.length !== 2) return;
    const pipe = this.pipeline('test', TEST_PASS_WGSL, PICTURE_FORMAT, true);
    if (!pipe) return;
    const ring = this.ensureRing();
    const out = 1 - this.cur;

    this.pack.set('mode', test.mode);
    this.pack.set('layer', this.layerAt(test.delay));
    this.pack.set('frame', frame >>> 0);
    this.pack.set('seed', seed >>> 0);
    this.pack.set('resolution', this.size[0], this.size[1]);
    // No write here: the finish writes the buffer once for every pass of the frame (`writeUniforms`).

    const pass = encoder.beginRenderPass({
      label: 'post effects',
      colorAttachments: [{ view: viewOf(this.targets[out]), loadOp: 'clear', storeOp: 'store', clearValue: { r: 0, g: 0, b: 0, a: 1 } }],
    });
    pass.setPipeline(pipe);
    pass.setBindGroup(0, groupOf(this.device, pipe, [this.ubo, this.sampler, this.targets[this.cur], this.markTexture ?? this.blankMark, viewOf(ring, 'array')]));
    pass.draw(6);
    pass.end();

    // The ring keeps the picture as it came in, before this frame's effects.
    this.push(encoder, this.targets[this.cur]);
    this.cur = out;
  }

  /** One frame into the ring, scaled down on the way. */
  private push(encoder: GPUCommandEncoder, picture: GPUTexture): void {
    const pipe = this.pipeline('ring blit', BLIT_WGSL, PICTURE_FORMAT, true);
    if (!pipe) return;
    const ring = this.ensureRing();
    const pass = encoder.beginRenderPass({
      label: 'history push',
      colorAttachments: [{
        view: this.ringLayers[this.ringNext],
        loadOp: 'clear', storeOp: 'store', clearValue: { r: 0, g: 0, b: 0, a: 1 },
      }],
    });
    pass.setPipeline(pipe);
    pass.setBindGroup(0, groupOf(this.device, pipe, [this.sampler, picture]));
    pass.draw(6);
    pass.end();
    this.ringNext = (this.ringNext + 1) % RING_FRAMES;
    this.ringFilled = Math.min(RING_FRAMES, this.ringFilled + 1);
  }

  /**
   * The frame's one write of the uniform buffer, from the finish, for every pass.
   *
   * The effects, the stock and the finish each used to write the whole buffer
   * after packing their own fields: three `writeBuffer` calls on a frame with the test effect and a stock,
   * two on a stock frame, one on a plain one (53-13-3, measured by `npm run devicecalls`).
   * Only the last ever counted. `queue.writeBuffer` is staged and lands on the
   * queue before the next `submit`, and all three passes are encoded into one
   * encoder and go in one submit (`engine/frame/draw.ts`), so every pass read
   * the finish's bytes; the earlier writes were copies the GPU overwrote before
   * it looked. The pack is cumulative, so what the finish writes holds the
   * effects' and the stock's fields too, and the passes read what they read
   * before. The engine never runs the effects or the stock without the finish
   * after them in the same encoder; a caller that did would need to call this.
   *
   * And a plain frame (no effect, no stock, the dimmer and mark still) packs the
   * same bytes as the frame before, so it skips the write altogether: compared
   * word by word against a copy of the last write, so a NaN or a -0 is a
   * change of bits and never "equal" by float rules. Sixty-odd words, a
   * fraction of a microsecond; the write it saves is a staging copy and a queue
   * command each frame. A stock frame still writes, once: its seed and film
   * frame move every frame, as grain should.
   */
  private writeUniforms(): void {
    const now = this.packWords, last = this.writtenWords;
    if (this.wrote) {
      let same = true;
      for (let i = 0; i < now.length; i++) if (now[i] !== last[i]) { same = false; break; }
      if (same) return;
    }
    this.device.queue.writeBuffer(this.ubo, 0, this.pack.bytes);
    last.set(now);
    this.wrote = true;
  }

  /** The last three things, onto whatever comes next: the projector, or the canvas. */
  finish(
    encoder: GPUCommandEncoder,
    target: GPUTextureView,
    view: FinishView,
    timestamps?: GPURenderPassTimestampWrites,
    /** True when the finish goes into the projector's texture, not the canvas. */
    toTexture = false,
  ): void {
    if (this.targets.length !== 2) return;
    this.pack.set('lightModel', this.toned ? -this.light : this.light);
    this.toned = false;
    this.pack.set('dimmer', view.dimmer);
    this.pack.set('nightLamp', view.nightLamp?.[0] ?? 1, view.nightLamp?.[1] ?? 1, view.nightLamp?.[2] ?? 1);
    this.pack.set('markOn', view.markOn);
    this.pack.set('markRect', ...view.markRect);
    this.pack.set('markGrade', ...view.markGrade);
    this.pack.set('markBlend', view.markBlend);
    this.pack.set('screenTop', view.screenTop ?? 1);
    this.pack.set('screenGamut', view.screenGamut ?? 0);
    this.pack.set('resolution', this.size[0], this.size[1]);
    this.writeUniforms();

    const pipe = this.pipeline('finish', FINISH_PASS_WGSL, this.format, toTexture);
    if (!pipe) return;
    const pass = encoder.beginRenderPass({
      label: 'post finish',
      colorAttachments: [{ view: target, loadOp: 'clear', storeOp: 'store', clearValue: { r: 0, g: 0, b: 0, a: 1 } }],
      timestampWrites: timestamps,
    });
    pass.setPipeline(pipe);
    pass.setBindGroup(0, groupOf(this.device, pipe, [this.ubo, this.sampler, this.targets[this.cur], this.markTexture ?? this.blankMark]));
    pass.draw(6);
    pass.end();
    // Back to the first picture for the next frame, so a frame's effects
    // always start from the target the plate drew into.
    this.cur = 0;
  }

  /**
   * The ring, proved: five flat colours pushed through it, then read back at
   * three delays. It is the same check the WebGL chain offers under the same
   * name, because the harness asks it of whichever engine is running.
   *
   * A stall — it maps a buffer and waits — so it belongs to the harness and
   * never to a frame.
   */
  async ringSelfTest(): Promise<{ ok: boolean; detail: string }> {
    if (!this.size[0]) return { ok: false, detail: 'the chain has not drawn a frame yet' };
    const ring = this.ensureRing();
    const colours = [[255, 0, 0], [0, 255, 0], [0, 0, 255], [255, 255, 0], [0, 255, 255]];
    const scratch = this.targets[this.cur];
    const encoder = this.device.createCommandEncoder({ label: 'ring self-test' });
    for (const [r, g, b] of colours) {
      // A flat frame, then the same push a real frame takes.
      const paint = encoder.beginRenderPass({
        colorAttachments: [{
          view: scratch.createView(), loadOp: 'clear', storeOp: 'store',
          clearValue: { r: r / 255, g: g / 255, b: b / 255, a: 1 },
        }],
      });
      paint.end();
      this.push(encoder, scratch);
    }
    const [rw, rh] = this.ringSize;
    const row = Math.ceil((rw * 8) / 256) * 256;    // rgba16float: eight bytes a texel
    const reads = [1, 2, 5].map((delay) => ({ delay, layer: this.layerAt(delay), buf: this.device.createBuffer({
      size: row * rh, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ,
    }) }));
    for (const r of reads) {
      encoder.copyTextureToBuffer(
        { texture: ring, origin: [0, 0, r.layer] },
        { buffer: r.buf, bytesPerRow: row },
        [rw, rh, 1],
      );
    }
    this.device.queue.submit([encoder.finish()]);

    const bad: string[] = [];
    for (const r of reads) {
      await r.buf.mapAsync(GPUMapMode.READ);
      const half = new Uint16Array(r.buf.getMappedRange().slice(0));
      r.buf.unmap();
      r.buf.destroy();
      const want = colours[colours.length - r.delay];
      const at = ((rh >> 1) * (row / 2) + (rw >> 1) * 4);
      const got = [0, 1, 2].map((k) => Math.round(halfToFloat(half[at + k]) * 255));
      if (got.some((v, k) => Math.abs(v - want[k]) > 2)) {
        bad.push(`delay ${r.delay} read ${got.join(',')}, pushed ${want.join(',')}`);
      }
    }
    return { ok: bad.length === 0, detail: bad.join('; ') || `${rw}×${rh}, ${RING_FRAMES} frames` };
  }

  dispose(): void {
    this.loop?.dispose();
    this.loop = null;
    this.signal?.dispose();
    this.slit?.dispose();
    this.cartridgePass?.dispose();
    this.livingMatterPass?.dispose();
    this.opticsPass?.dispose();
    this.pourMapPass?.dispose();
    this.signal = null;
    this.cartridgePass = null;
    this.livingMatterPass = null;
    this.opticsPass = null;
    this.pourMapPass = null;
    this.disposer.dispose();
    this.targets = [];
    this.ring = null;
    this.markTexture = null;
    this.size = [0, 0];
    this.ringSize = [0, 0];
    this.ringNext = 0;
    this.ringFilled = 0;
  }
}

/** One half float, as a number: the ring is `rgba16float` and JavaScript has no such view. */
function halfToFloat(h: number): number {
  const sign = (h & 0x8000) ? -1 : 1;
  const exp = (h >> 10) & 0x1f;
  const frac = h & 0x3ff;
  if (exp === 0) return sign * 2 ** -14 * (frac / 1024);
  if (exp === 31) return frac ? NaN : sign * Infinity;
  return sign * 2 ** (exp - 15) * (1 + frac / 1024);
}

/**
 * The camera pass on WebGPU (docs/webgpu-plan.md, P3), twin of
 * `lib/cameraPass.ts`.
 *
 * When it is on, the plate is drawn into a texture of this pass's own rather
 * than onto the canvas, and this looks at that texture the way a camera
 * would: refraction, depth of field, bloom, the sensor's roll-off, a vignette
 * and grain. All of it needs the finished picture to sample from, which is
 * why it cannot happen in the pass that draws the plate.
 *
 * It was proved against a GLSL twin, pixel for pixel, by a gate called
 * `npm run camera`. Both the twin and the gate went with the WebGL renderer
 * (docs/webgpu-plan.md, P7); what covers this pass now is `npm run webgpu`.
 */

import { Disposer, PipelineCache, type Prep, layoutFromWgsl, type RenderRecipe } from './kit';
import { groupOf, viewOf } from './groupCache';
import { GelPass, prepareGels } from './gelPass';
import { ShutterPass, type ShutterFrame, prepareShutter } from './shutterPass';
import { shutterMoves } from '../lib/shutter';
import { PICTURE_FORMAT } from './post';
import type { Opening } from './opening';
import { type CutSettings, fillGels, gelsOn } from '../lib/cutGels';
import { sceneFormat } from '../lib/lightModel';
import { UniformPack } from './uniforms';
import { CAMERA_LAYOUT } from './wgsl/cameraFields';
import {
  CAMERA_WGSL, GLARE_BLUR_WGSL, GLARE_CORE_R, GLARE_MAX_MIPS, GLARE_POWER, GLARE_SIGMA_STEP,
} from './wgsl/camera';
import { lensToCameraUniforms, type LensSpec, type LensTypeId } from '../lib/lens';

/** What the show's frame says about the lens. */
export interface CameraView {
  time: number;
  amount: number;
  refraction: number;
  chromatic: number;
  focus: number;
  aperture: number;
  /** 0 when the post chain will finish the frame: it dithers once, at the end. */
  dither: number;
  bloom: number;
  /** The Light dial when it is past 0 (Physical, PLAN 52-2): the scene is unclipped light in the chain's half floats, and so is what the camera hands on. */
  light?: number;
  /** Optional Lens Type and dial overrides (PLAN 31f-1); absent defaults to `'classic'`. */
  lensType?: LensTypeId;
  lensSpec?: Partial<LensSpec>;
  fNumber?: number;
  distortion?: number;
  vignette?: number;
  zoom?: number;
  tiltDeg?: number;
  tiltAxisDeg?: number;
}

/**
 * The uniforms, from the settings the show folded — worked out in one place
 * via the shared lens model (`lib/lens.ts`), so nothing downstream can be told
 * a different thing about the same lens.
 */
export function fillCameraUniforms(pack: UniformPack, view: CameraView, width: number, height: number): void {
  const u = lensToCameraUniforms(view, width, height);
  pack.set('resolution', u.resolution[0], u.resolution[1]);
  pack.set('time', u.time);
  pack.set('amount', u.amount);
  pack.set('refraction', u.refraction);
  pack.set('chromatic', u.chromatic);
  pack.set('focus', u.focus);
  pack.set('aperture', u.aperture);
  pack.set('axialMm', u.axialMm[0], u.axialMm[1]);
  pack.set('bloom', u.bloom);
  pack.set('filmic', u.filmic);
  pack.set('vignette', u.vignette);
  pack.set('grain', u.grain);
  pack.set('dither', u.dither);
  pack.set('lightModel', u.lightModel);
  pack.set('lensMode', u.lensMode);
  pack.set('mapping', u.mapping);
  pack.set('focalLengthMm', u.focalLengthMm);
  pack.set('sensorWidthMm', u.sensorWidthMm);
  pack.set('cocScale', u.cocScale);
  pack.set('k1', u.k1);
  pack.set('k2', u.k2);
  pack.set('abbeV', u.abbeV);
  pack.set('caScale', u.caScale);
  pack.set('pupilVignette', u.pupilVignette);
  pack.set('cos4Power', u.cos4Power);
  pack.set('sensorEdgeTan', u.sensorEdgeTan);
  pack.set('anamorphicSqueeze', u.anamorphicSqueeze);
  pack.set('petzvalScale', u.petzvalScale);
  pack.set('tiltRad', u.tiltRad);
  pack.set('tiltDir', u.tiltDir[0], u.tiltDir[1]);
  pack.set('scheimpflugSi', u.scheimpflugSi);
  pack.set('scheimpflugSo', u.scheimpflugSo);
  pack.set('scheimpflugM', u.scheimpflugM);
  pack.set('scheimpflugStop', u.scheimpflugStop);
  pack.set('bladeCount', u.bladeCount);
}

const GLARE_FORMAT: GPUTextureFormat = 'rgba16float';

function glareName(axis: 0 | 1, decode: boolean): string {
  return `camera glare ${axis === 0 ? 'h' : 'v'}${decode ? ' decode' : ''}`;
}

function glareRecipe(device: GPUDevice, axis: 0 | 1, decode: boolean): RenderRecipe {
  const label = glareName(axis, decode);
  return (module) => ({
    label,
    layout: device.createPipelineLayout({
      bindGroupLayouts: [layoutFromWgsl(device, GLARE_BLUR_WGSL, label, GPUShaderStage.FRAGMENT)],
    }),
    vertex: { module: module(GLARE_BLUR_WGSL), entryPoint: 'vs' },
    fragment: {
      module: module(GLARE_BLUR_WGSL),
      entryPoint: 'fs',
      constants: { AXIS: axis, DECODE: decode ? 1 : 0 },
      targets: [{ format: GLARE_FORMAT }],
    },
    primitive: { topology: 'triangle-list' as GPUPrimitiveTopology },
  });
}

function glareMipCount(width: number, height: number): number {
  let cw = width;
  let ch = height;
  let n = 0;
  while (cw >= 4 && ch >= 4 && n < GLARE_MAX_MIPS) {
    cw = Math.max(1, Math.floor(cw / 2));
    ch = Math.max(1, Math.floor(ch / 2));
    n++;
  }
  return n;
}

/**
 * Resolution-independent weights for the glare mip pyramid (PLAN 38q-1b).
 * Fits the ISO 9358 / measured-lens power-law GSF via its exact Student-t
 * Gaussian scale-mixture density over ln(sigma), assigning the unresolved
 * sub-mip core to `core` (applied to `lin`) and each resolved scale band to
 * its mip level so `core + sum(weights) === 1` on any frame size.
 */
function computeGlareWeights(width: number, height: number): { core: number; weights: number[] } {
  const sigmasUv: number[] = [];
  let cw = width;
  let ch = height;
  let sig2 = 0;
  while (cw >= 4 && ch >= 4 && sigmasUv.length < GLARE_MAX_MIPS) {
    sig2 += (GLARE_SIGMA_STEP * (height / ch)) ** 2;
    sigmasUv.push(Math.sqrt(sig2) / height);
    cw = Math.max(1, Math.floor(cw / 2));
    ch = Math.max(1, Math.floor(ch / 2));
  }
  if (sigmasUv.length === 0) return { core: 1, weights: [] };

  const lnS = sigmasUv.map((s) => Math.log(s));
  const ln2Half = 0.5 * Math.log(2);
  const edges = [lnS[0] - ln2Half];
  for (let m = 0; m < lnS.length - 1; m++) edges.push(0.5 * (lnS[m] + lnS[m + 1]));
  edges.push(lnS[lnS.length - 1] + ln2Half);

  const dens = (s: number) => Math.pow(s, 2 - GLARE_POWER) * Math.exp(-(GLARE_CORE_R * GLARE_CORE_R) / (2 * s * s));
  const quad = (a: number, b: number, n: number) => {
    let sum = 0;
    const step = (b - a) / n;
    for (let k = 0; k < n; k++) sum += dens(Math.exp(a + (k + 0.5) * step));
    return sum * step;
  };
  const coreLo = Math.min(edges[0], Math.log(GLARE_CORE_R * 0.02));
  const coreRaw = coreLo < edges[0] ? quad(coreLo, edges[0], 64) : 0;
  const raw = sigmasUv.map((_, m) => quad(edges[m], edges[m + 1], 16));
  const tot = coreRaw + raw.reduce((a, b) => a + b, 0);
  if (tot <= 0) return { core: 1, weights: sigmasUv.map(() => 0) };
  return { core: coreRaw / tot, weights: raw.map((v) => v / tot) };
}

/*
  The camera's pipeline as a recipe, apart from the class, so the frame and
  `WebGPUCamera.prepare` (which builds it before the show opens) cannot
  describe two pipelines under one name.
*/
function cameraName(format: GPUTextureFormat, toTexture: boolean): string {
  return `camera ${format}${toTexture ? ' flipped' : ''}`;
}

function cameraRecipe(device: GPUDevice, format: GPUTextureFormat, toTexture: boolean): RenderRecipe {
  return (module) => ({
    layout: device.createPipelineLayout({
      bindGroupLayouts: [layoutFromWgsl(device, CAMERA_WGSL, 'camera', GPUShaderStage.FRAGMENT)],
    }),
    vertex: { module: module(CAMERA_WGSL), entryPoint: 'vs', constants: toTexture ? { FLIP_Y: -1 } : undefined },
    fragment: { module: module(CAMERA_WGSL), entryPoint: 'fs', targets: [{ format }] },
    primitive: { topology: 'triangle-list' as GPUPrimitiveTopology },
  });
}

export class WebGPUCamera {
  private readonly disposer = new Disposer();
  private readonly pipelines: PipelineCache;
  private readonly sampler: GPUSampler;
  private readonly ubo: GPUBuffer;
  readonly pack: UniformPack;

  /** What the plate draws into while this pass is on. */
  private scene: GPUTexture | null = null;
  /** Second scene target, allocated lazily when Cut Gels or the shutter work on `scene` before `draw`. */
  private sceneAlt: GPUTexture | null = null;
  private gelPass: GelPass | null = null;
  private shutterPass: ShutterPass | null = null;
  private sceneSize = [0, 0];
  private readonly blankGlare: GPUTexture;
  private glare: GPUTexture | null = null;
  private glareTmp: GPUTexture | null = null;
  private glareMips: GPUTextureView[] = [];
  private glareTmpMips: GPUTextureView[] = [];
  private glareSize = [0, 0];
  private glareW: { core: number; weights: number[] } = { core: 1, weights: [] };

  /**
   * The camera onto the canvas, and into the projector's picture when one is
   * on, built before the show opens (`gpu/prepare.ts`): two of the looks open
   * with the camera on. Not into the post chain's half floats: no look has
   * both the camera and film stock, and `npm run startup` would say if one
   * did.
   */
  static prepare(device: GPUDevice, format: GPUTextureFormat, open: Opening): Prep[] {
    const cache = PipelineCache.for(device, 'camera');
    // Into a texture only when there is film behind it too, which no look opens on;
    // the glare pyramid builds behind the show.
    return [
      ...[false, true].map((toTexture) => cache.renderPrep(cameraName(format, toTexture), cameraRecipe(device, format, toTexture), toTexture || !open.camera)),
      ...(open.camera && open.gels ? prepareGels(device, cache, sceneFormat(open.physical, open.camera, format, PICTURE_FORMAT), true) : []),
      prepareShutter(device, cache, sceneFormat(open.physical, true, format, PICTURE_FORMAT)),
      cache.renderPrep(glareName(0, true), glareRecipe(device, 0, true), true),
      cache.renderPrep(glareName(0, false), glareRecipe(device, 0, false), true),
      cache.renderPrep(glareName(1, false), glareRecipe(device, 1, false), true),
    ];
  }

  constructor(private readonly device: GPUDevice, private readonly format: GPUTextureFormat) {
    this.pipelines = PipelineCache.for(device, 'camera');
    this.pack = new UniformPack(CAMERA_LAYOUT);
    this.sampler = device.createSampler({
      magFilter: 'linear', minFilter: 'linear',
      addressModeU: 'clamp-to-edge', addressModeV: 'clamp-to-edge',
    });
    this.ubo = this.disposer.track(device.createBuffer({
      label: 'camera uniforms', size: CAMERA_LAYOUT.size,
      usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
    }));
    this.blankGlare = this.disposer.track(device.createTexture({
      label: 'camera glare blank', size: [1, 1], format: GLARE_FORMAT,
      usage: GPUTextureUsage.TEXTURE_BINDING,
    }));
  }

  /**
   * Where the plate goes instead of the canvas. The texture carries the
   * canvas's own format, so the plate's pipeline is the same one either way;
   * on Physical it is given the chain's half floats instead (`format`), so a
   * highlight reaches the bloom at its real size (PLAN 52-2).
   */
  sceneView(width: number, height: number, format = this.format): GPUTextureView {
    if (!this.scene || this.sceneSize[0] !== width || this.sceneSize[1] !== height || this.scene.format !== format) {
      if (this.scene) this.disposer.release(this.scene);
      this.scene = this.disposer.track(this.device.createTexture({
        label: 'camera scene', size: [width, height], format,
        usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING,
      }));
      this.sceneSize = [width, height];
    }
    return viewOf(this.scene);
  }

  /**
   * Cut Gels and black card on the plate's own scene before `draw` (PLAN 59-20e):
   * laid here so the lens's blur, bloom, refraction, chromatic aberration and
   * grain act on the cut edges as they do on the liquid. With no gel on, nothing
   * is allocated or run.
   */
  gels(encoder: GPUCommandEncoder, settings: Partial<CutSettings>, turn: number, physical = false): void {
    if (!gelsOn(settings) || !this.scene) return;
    const [width, height] = this.sceneSize;
    const alt = this.spareScene(this.scene);
    const p = this.gelPass ??= new GelPass(this.device, this.pipelines, this.disposer, this.scene.format);
    const count = fillGels(p.list, p.uniforms, settings, turn, width, height, physical);
    if (p.run(encoder, this.scene, alt, count)) {
      this.sceneAlt = this.scene;
      this.scene = alt;
    }
  }

  /**
   * The shutter over the plate's scene (PLAN 52-9b), before the gels and the
   * lens. Called every frame the camera draws: with the shutter closed it makes
   * nothing and forgets the motion it had seen, and the scene is today's; with
   * it open on a plate that is not moving it draws nothing either.
   */
  shutter(encoder: GPUCommandEncoder, frame: ShutterFrame | null): void {
    if (!frame || !(frame.open > 0) || !this.scene) { this.shutterPass?.clock.reset(); return; }
    const p = this.shutterPass ??= new ShutterPass(this.device, this.pipelines, this.disposer, this.sampler);
    if (shutterMoves(p.clock.step(frame.view, frame.cellClock, frame.mirrors, frame.seconds))) p.run(encoder, this.scene, this.spareScene(this.scene), frame);
  }

  /** The second scene texture, the first's size and format. */
  private spareScene(scene: GPUTexture): GPUTexture {
    const { width, height, format } = scene;
    if (!this.sceneAlt || this.sceneAlt.width !== width || this.sceneAlt.height !== height || this.sceneAlt.format !== format) {
      if (this.sceneAlt) this.disposer.release(this.sceneAlt);
      this.sceneAlt = this.disposer.track(this.device.createTexture({
        label: 'camera scene', size: [width, height], format,
        usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING,
      }));
    }
    return this.sceneAlt;
  }

  private getGlarePipeline(axis: 0 | 1, decode: boolean): GPURenderPipeline | null {
    const name = glareName(axis, decode);
    if (this.pipelines.isBehind && !this.pipelines.hasRender(name)) return null;
    return this.pipelines.renderPipeline(name, glareRecipe(this.device, axis, decode));
  }

  private ensureGlare(width: number, height: number, levels: number): void {
    if (this.glare && this.glareSize[0] === width && this.glareSize[1] === height && this.glareMips.length === levels) return;
    if (this.glare) this.disposer.release(this.glare);
    if (this.glareTmp) this.disposer.release(this.glareTmp);
    const w1 = Math.max(1, Math.floor(width / 2));
    const h1 = Math.max(1, Math.floor(height / 2));
    this.glare = this.disposer.track(this.device.createTexture({
      label: 'camera glare pyramid', size: [w1, h1], mipLevelCount: levels, format: GLARE_FORMAT,
      usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING,
    }));
    this.glareTmp = this.disposer.track(this.device.createTexture({
      label: 'camera glare temp', size: [w1, height], mipLevelCount: levels, format: GLARE_FORMAT,
      usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING,
    }));
    this.glareMips = Array.from({ length: levels }, (_, m) => this.glare!.createView({ baseMipLevel: m, mipLevelCount: 1 }));
    this.glareTmpMips = Array.from({ length: levels }, (_, m) => this.glareTmp!.createView({ baseMipLevel: m, mipLevelCount: 1 }));
    this.glareSize = [width, height];
    this.glareW = computeGlareWeights(width, height);
  }

  /** The photograph: the scene and the plate's aux attachment, onto `target`. */
  draw(
    encoder: GPUCommandEncoder,
    target: GPUTextureView,
    aux: GPUTexture,
    timestamps?: GPURenderPassTimestampWrites,
    /** True when this frame goes into a texture another pass will sample. */
    toTexture = false,
    /** What it is drawing into: the chain's half floats, or the canvas. */
    format = this.format,
  ): void {
    if (!this.scene) return;
    const [w, h] = this.sceneSize;
    const wantGlare = (this.pack.scalar('lensMode') >= 0.5 || this.pack.scalar('lightModel') !== 0) && this.pack.scalar('bloom') > 0.001;
    const levels = wantGlare ? glareMipCount(w, h) : 0;
    const hDecode = levels > 0 ? this.getGlarePipeline(0, true) : null;
    const hBlur = levels > 0 ? this.getGlarePipeline(0, false) : null;
    const vBlur = levels > 0 ? this.getGlarePipeline(1, false) : null;
    const runGlare = !!(hDecode && hBlur && vBlur && levels > 0);
    if (runGlare) {
      this.ensureGlare(w, h, levels);
      const { core, weights } = this.glareW;
      const ws = (i: number) => weights[i] ?? 0;
      this.pack.set('glareCore', core);
      this.pack.set('glareLevels', levels);
      this.pack.set('glareW0', ws(0), ws(1), ws(2), ws(3));
      this.pack.set('glareW1', ws(4), ws(5), ws(6), ws(7));
      this.pack.set('glareW2', ws(8), ws(9), ws(10), ws(11));
    } else {
      this.pack.set('glareCore', 1);
      this.pack.set('glareLevels', 0);
    }
    this.device.queue.writeBuffer(this.ubo, 0, this.pack.bytes);
    if (runGlare) {
      for (let m = 0; m < levels; m++) {
        const pipeH = m === 0 ? hDecode : hBlur;
        const srcH = m === 0 ? this.scene : this.glareMips[m - 1];
        const passH = encoder.beginRenderPass({
          label: `camera glare h ${m}`,
          colorAttachments: [{ view: this.glareTmpMips[m], loadOp: 'clear', storeOp: 'store', clearValue: { r: 0, g: 0, b: 0, a: 1 } }],
        });
        passH.setPipeline(pipeH);
        passH.setBindGroup(0, groupOf(this.device, pipeH, [this.ubo, srcH]));
        passH.draw(6);
        passH.end();

        const passV = encoder.beginRenderPass({
          label: `camera glare v ${m}`,
          colorAttachments: [{ view: this.glareMips[m], loadOp: 'clear', storeOp: 'store', clearValue: { r: 0, g: 0, b: 0, a: 1 } }],
        });
        passV.setPipeline(vBlur);
        passV.setBindGroup(0, groupOf(this.device, vBlur, [this.ubo, this.glareTmpMips[m]]));
        passV.draw(6);
        passV.end();
      }
    }
    const pipeline = this.pipelines.renderPipeline(cameraName(format, toTexture), cameraRecipe(this.device, format, toTexture));
    if (!pipeline) return;
    const pass = encoder.beginRenderPass({
      label: 'camera',
      colorAttachments: [{ view: target, loadOp: 'clear', storeOp: 'store', clearValue: { r: 0, g: 0, b: 0, a: 1 } }],
      timestampWrites: timestamps,
    });
    pass.setPipeline(pipeline);
    pass.setBindGroup(0, groupOf(this.device, pipeline, [this.ubo, this.sampler, this.scene, aux, this.glare ?? this.blankGlare]));
    pass.draw(6);
    pass.end();
  }

  dispose(): void {
    this.disposer.dispose();
    this.scene = null;
    this.sceneAlt = null;
    this.gelPass = null;
    this.shutterPass = null;
    this.sceneSize = [0, 0];
    this.glare = null;
    this.glareTmp = null;
    this.glareMips = [];
    this.glareTmpMips = [];
    this.glareSize = [0, 0];
  }
}

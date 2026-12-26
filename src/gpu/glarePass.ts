/**
 * The camera's veiling glare (PLAN 38q-1b, 38q-1d): what a real lens does with
 * a few hundredths of the light it is given, which is to spread it over the
 * whole picture by a power law of the distance from where it should have gone
 * (ISO 9358). The pass draws that law as a sum of Gaussians, each twice as
 * wide as the last, and `WebGPUCamera` mixes the sum into its picture.
 *
 * In two halves, because the frame has an edge.
 *
 *  - NEAR: mips of the frame, each blurred from the one before it
 *    (`GLARE_BLUR_WGSL`). A blur a few texels wide hardly reaches the edge, and
 *    a mip is the cheapest place to draw it.
 *  - FAR: grids that stay the same few texels across while each covers twice
 *    as much as the last (`wgsl/glare.ts`, which says at length why). The light
 *    a lamp throws past the edge of the frame needs somewhere to go; as mips
 *    it folded back in, and read up to 2.4 times the law near the edge.
 *
 * Then the far grids are summed into one small picture (the veil), and one
 * more pixel works out the exposure that makes good the light that left.
 *
 * It lives beside `camera.ts` like the gels and the shutter do, and shares the
 * camera's uniform buffer: `ready` writes the weights into its pack before the
 * camera uploads it, `draw` records the passes after.
 */
import { type Disposer, layoutFromWgsl, type PipelineCache, type Prep, type RenderRecipe } from './kit';
import { groupOf } from './groupCache';
import type { UniformPack } from './uniforms';
import { GLARE_BLUR_WGSL, GLARE_CORE_R, GLARE_MAX_MIPS, GLARE_POWER, GLARE_SIGMA_STEP } from './wgsl/camera';
import {
  GLARE_FAR_LEVELS, GLARE_FAR_ROWS, GLARE_FAR_WGSL, GLARE_GAIN_WGSL, GLARE_GUARD, GLARE_VEIL_WGSL,
} from './wgsl/glare';

const GLARE_FORMAT: GPUTextureFormat = 'rgba16float';
const BLACK: GPUColor = { r: 0, g: 0, b: 0, a: 1 };

function glareName(axis: 0 | 1, decode: boolean): string {
  return `camera glare ${axis === 0 ? 'h' : 'v'}${decode ? ' decode' : ''}`;
}

/** Any of the pass's pipelines: one WGSL, its constants, one half-float target. */
function recipe(device: GPUDevice, label: string, code: string, constants?: Record<string, number>): RenderRecipe {
  return (module) => ({
    label,
    layout: device.createPipelineLayout({
      bindGroupLayouts: [layoutFromWgsl(device, code, label, GPUShaderStage.FRAGMENT)],
    }),
    vertex: { module: module(code), entryPoint: 'vs' },
    fragment: { module: module(code), entryPoint: 'fs', constants, targets: [{ format: GLARE_FORMAT }] },
    primitive: { topology: 'triangle-list' as GPUPrimitiveTopology },
  });
}

/** Every pipeline the pass needs, by name, so the frame and `prepareGlare` cannot describe two under one. */
type GlareKind = 'nearDecode' | 'nearH' | 'nearV' | 'firstH' | 'firstV' | 'farH' | 'farV' | 'veil' | 'gain';
const KINDS: readonly GlareKind[] = ['nearDecode', 'nearH', 'nearV', 'firstH', 'firstV', 'farH', 'farV', 'veil', 'gain'];
const NAMES: Record<GlareKind, string> = {
  nearDecode: glareName(0, true),
  nearH: glareName(0, false),
  nearV: glareName(1, false),
  firstH: 'camera glare first far h',
  firstV: 'camera glare first far v',
  farH: 'camera glare far h',
  farV: 'camera glare far v',
  veil: 'camera glare veil',
  gain: 'camera glare gain',
};

function glareRecipe(device: GPUDevice, kind: GlareKind): RenderRecipe {
  const label = NAMES[kind];
  switch (kind) {
    case 'nearDecode': return recipe(device, label, GLARE_BLUR_WGSL, { AXIS: 0, DECODE: 1 });
    case 'nearH': return recipe(device, label, GLARE_BLUR_WGSL, { AXIS: 0, DECODE: 0 });
    case 'nearV': return recipe(device, label, GLARE_BLUR_WGSL, { AXIS: 1, DECODE: 0 });
    case 'firstH': return recipe(device, label, GLARE_FAR_WGSL, { AXIS: 0, FIRST: 1 });
    case 'firstV': return recipe(device, label, GLARE_FAR_WGSL, { AXIS: 1, FIRST: 1 });
    case 'farH': return recipe(device, label, GLARE_FAR_WGSL, { AXIS: 0, FIRST: 0 });
    case 'farV': return recipe(device, label, GLARE_FAR_WGSL, { AXIS: 1, FIRST: 0 });
    case 'veil': return recipe(device, label, GLARE_VEIL_WGSL);
    case 'gain': return recipe(device, label, GLARE_GAIN_WGSL);
  }
}

/** The glare's pipelines, built behind the show: until all of them are there the camera draws without glare. */
export function prepareGlare(device: GPUDevice, cache: PipelineCache): Prep[] {
  return KINDS.map((kind) => cache.renderPrep(NAMES[kind], glareRecipe(device, kind), true));
}

/** How the levels fall on a frame of this size. */
interface GlarePlan {
  /** Near mips: 0 is half the frame's size. */
  near: number;
  /** The far grids' size, texels. */
  grid: [number, number];
  /** The frame's own size on the first far grid, texels; it can end on a half. */
  frame: [number, number];
  core: number;
  weights: number[];
}

/** A mip's size: half the one before it, rounded down, and never nothing. */
const half = (v: number, times: number) => Math.max(1, v >> times);

/**
 * Near mips until the frame would stand no more than GLARE_FAR_ROWS high on
 * the next level down, then the far grids. On a very tall picture the near
 * half stops where the twelve weights run out instead, and the far grids are
 * then a little finer than they need to be. A frame under four pixels either
 * way has no glare to speak of, and gets none.
 */
function planGlare(width: number, height: number): GlarePlan | null {
  if (width < 4 || height < 4) return null;
  let near = 1;
  while (half(height, near + 1) > GLARE_FAR_ROWS && near < GLARE_MAX_MIPS - GLARE_FAR_LEVELS) near++;
  const frame: [number, number] = [half(width, near) / 2, half(height, near) / 2];
  const grid = frame.map((v) => 2 * Math.ceil(v / 2) + 2 * GLARE_GUARD) as [number, number];

  // How wide each level's Gaussian is once every blur under it is counted, in heights.
  const sigmas: number[] = [];
  let sig2 = 0;
  for (let m = 0; m < near; m++) {
    sig2 += (GLARE_SIGMA_STEP * (height / (m === 0 ? height : half(height, m)))) ** 2;
    sigmas.push(Math.sqrt(sig2) / height);
  }
  for (let j = 0; j < GLARE_FAR_LEVELS; j++) {
    sig2 += (GLARE_SIGMA_STEP * (height / half(height, near)) * 2 ** j) ** 2;
    sigmas.push(Math.sqrt(sig2) / height);
  }
  return { near, grid, frame, ...glareWeights(sigmas) };
}

/**
 * Resolution-independent weights for the glare's levels (PLAN 38q-1b).
 * Fits the ISO 9358 / measured-lens power-law GSF via its exact Student-t
 * Gaussian scale-mixture density over ln(sigma), assigning the unresolved
 * sub-mip core to `core` (applied to `lin`) and each resolved scale band to
 * its level so `core + sum(weights) === 1` on any frame size.
 */
function glareWeights(sigmasUv: number[]): { core: number; weights: number[] } {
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

/** One pass, described once when the textures are made: a frame records it and makes nothing. */
interface Step {
  kind: GlareKind;
  desc: GPURenderPassDescriptor;
  /** What it reads after the uniforms; null is the plate's own picture, which changes. */
  reads: (GPUTexture | GPUTextureView | GPUSampler)[] | null;
}

export class GlarePass {
  private readonly blank: GPUTexture;
  private textures: GPUTexture[] = [];
  private steps: Step[] = [];
  private size = [0, 0];
  private plan: GlarePlan | null = null;
  private readonly pipes: Partial<Record<GlareKind, GPURenderPipeline>> = {};

  /** What the camera reads: the near mips, the far grids added up, and the one-pixel exposure. */
  near: GPUTexture;
  veil: GPUTexture;
  gain: GPUTexture;

  constructor(
    private readonly device: GPUDevice,
    private readonly pipelines: PipelineCache,
    private readonly disposer: Disposer,
    private readonly sampler: GPUSampler,
  ) {
    this.blank = disposer.track(device.createTexture({
      label: 'camera glare blank', size: [1, 1], format: GLARE_FORMAT,
      usage: GPUTextureUsage.TEXTURE_BINDING,
    }));
    this.near = this.veil = this.gain = this.blank;
  }

  /**
   * Whether this frame can have its glare, with the levels' weights written
   * into the camera's uniforms if it can. False while a pipeline is still
   * being built behind the show, so the camera draws without glare for those
   * few frames instead of stopping the show for it.
   */
  ready(pack: UniformPack, width: number, height: number): boolean {
    if (width < 4 || height < 4) return false;
    for (const kind of KINDS) {
      if (this.pipelines.isBehind && !this.pipelines.hasRender(NAMES[kind])) return false;
      const pipe = this.pipelines.renderPipeline(NAMES[kind], glareRecipe(this.device, kind));
      if (!pipe) return false;
      this.pipes[kind] = pipe;
    }
    this.ensure(width, height);
    if (!this.plan) return false;
    const { near, grid, frame, core, weights } = this.plan;
    const ws = (i: number) => weights[i] ?? 0;
    pack.set('glareCore', core);
    pack.set('glareLevels', near);
    pack.set('glareFar', grid[0], grid[1], frame[0], frame[1]);
    pack.set('glareW0', ws(0), ws(1), ws(2), ws(3));
    pack.set('glareW1', ws(4), ws(5), ws(6), ws(7));
    pack.set('glareW2', ws(8), ws(9), ws(10), ws(11));
    return true;
  }

  private texture(label: string, size: number[], mipLevelCount = 1): GPUTexture {
    const t = this.disposer.track(this.device.createTexture({
      label, size, mipLevelCount, format: GLARE_FORMAT,
      usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING,
    }));
    this.textures.push(t);
    return t;
  }

  private ensure(width: number, height: number): void {
    if (this.plan && this.size[0] === width && this.size[1] === height) return;
    this.release();
    this.plan = planGlare(width, height);
    this.size = [width, height];
    if (!this.plan) return;
    const { near, grid } = this.plan;
    const mip = (t: GPUTexture, m: number) => t.createView({ baseMipLevel: m, mipLevelCount: 1 });
    const step = (kind: GlareKind, label: string, view: GPUTextureView, reads: Step['reads']) => {
      this.steps.push({
        kind, reads,
        desc: { label, colorAttachments: [{ view, loadOp: 'clear', storeOp: 'store', clearValue: BLACK }] },
      });
    };

    this.near = this.texture('camera glare pyramid', [half(width, 1), half(height, 1)], near);
    const nearTmp = this.texture('camera glare temp', [half(width, 1), height], near);
    const nearMips = Array.from({ length: near }, (_, m) => mip(this.near, m));
    for (let m = 0; m < near; m++) {
      const tmp = mip(nearTmp, m);
      step(m === 0 ? 'nearDecode' : 'nearH', `camera glare h ${m}`, tmp, m === 0 ? null : [nearMips[m - 1]]);
      step('nearV', `camera glare v ${m}`, nearMips[m], [tmp]);
    }

    const far = this.texture('camera glare far', [grid[0], grid[1], GLARE_FAR_LEVELS]);
    const layer = Array.from({ length: GLARE_FAR_LEVELS }, (_, j) => (
      far.createView({ dimension: '2d', baseArrayLayer: j, arrayLayerCount: 1 })
    ));
    // The first far level is blurred down from a near mip, taller than the grid; the rest from each other.
    const firstTmp = this.texture('camera glare far temp first', [grid[0], half(height, near)]).createView();
    const farTmp = this.texture('camera glare far temp', [grid[0], grid[1]]).createView();
    for (let j = 0; j < GLARE_FAR_LEVELS; j++) {
      const tmp = j === 0 ? firstTmp : farTmp;
      step(j === 0 ? 'firstH' : 'farH', `camera glare far h ${j}`, tmp, [j === 0 ? nearMips[near - 1] : layer[j - 1]]);
      step(j === 0 ? 'firstV' : 'farV', `camera glare far v ${j}`, layer[j], [tmp]);
    }

    this.veil = this.texture('camera glare veil', [grid[0], grid[1]]);
    this.gain = this.texture('camera glare gain', [1, 1]);
    step('veil', 'camera glare veil', this.veil.createView(), [this.sampler, far.createView({ dimension: '2d-array' })]);
    step('gain', 'camera glare gain', this.gain.createView(), [this.sampler, layer[0], this.veil]);
  }

  /** The passes, after the camera's uniforms are on their way to the GPU. */
  draw(encoder: GPUCommandEncoder, ubo: GPUBuffer, scene: GPUTexture): void {
    for (const { kind, desc, reads } of this.steps) {
      const pipe = this.pipes[kind];
      if (!pipe) return;
      const pass = encoder.beginRenderPass(desc);
      pass.setPipeline(pipe);
      pass.setBindGroup(0, groupOf(this.device, pipe, reads ? [ubo, ...reads] : [ubo, scene]));
      // The near passes draw a quad, the rest one triangle that covers the target.
      pass.draw(kind.startsWith('near') ? 6 : 3);
      pass.end();
    }
  }

  private release(): void {
    for (const t of this.textures) this.disposer.release(t);
    this.textures = [];
    this.steps = [];
    this.plan = null;
    this.near = this.veil = this.gain = this.blank;
  }

  dispose(): void {
    this.release();
  }
}

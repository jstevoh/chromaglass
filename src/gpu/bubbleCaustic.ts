/**
 * The lamp's light as each bubble bends it, landed where the lens is focused (PLAN.md 38h-16ap).
 *
 * Reported by the owner about the bubbles as they stood: still not exciting. Measured before
 * this: racking Projector Focus changed nothing at a bubble, not its rim and not the plate beside
 * it, because the plate shader draws a bubble as if the lens were always focused on the middle of
 * the liquid. In that one plane a bent ray has bent but not yet moved, so all a bubble can do is
 * lose light: a dark ring. A millimetre past it, or short of it, the same rays have moved by about
 * their own ring's width, and where they gather is the bright edge that makes a real bubble look
 * lit.
 *
 * The caustic pass (caustic.ts) cannot carry it. Its mesh is at most 512 cells across a 200 mm
 * dish, 0.4 mm each, and a bubble's whole meniscus is one millimetre wide. A bubble is a known
 * shape, though: a flat window with a half round wall. So each one is drawn as rings of rays, a
 * few hundred triangles, whose inner and outer radii are moved by the angle Snell's law gives them
 * and whose light is the area they left over the area they land on. Light is kept to the triangle,
 * which is what a conserved pass is worth having for.
 *
 * What it costs is per bubble and not per pixel, and nothing at all with the focus at rest: no
 * target is held, and the plate reads the one texel it has always been given for "nothing here".
 *
 * Written down as shortcuts, each a plan item's worth (38h-16ap): the wall bends a ray once, at the
 * gap's middle plane, along the radius of the outline and not its true normal; green's index stands
 * for all three colours; two bubbles that touch each throw a whole rim; a neighbour's wall is not
 * in the way of the light.
 */
import { Disposer, PipelineCache, type Prep, layoutEntries, type RenderRecipe } from './kit';
import { groupOf, viewOf } from './groupCache';
import { DISH_METRES } from '../lib/turntable';
import { BUBBLE_CAUSTIC_WGSL } from './wgsl/bubbleCaustic';
import { BUBBLE_SHADE_WGSL, BULB_SPREAD } from './wgsl/bubbleShade';
import { AIR_GEO_NBR_VEC4S, AIR_GEO_VEC4S } from './wgsl/bubbleShape';

/** The target's side, texels. The most is 0.1 mm to a texel, ten across a meniscus. */
const SIDE_LEAST = 512;
const SIDE_MOST = 2048;
/** Pieces of the outline, and rings of the wall in each: past these the picture stops changing (scripts/bubblecaustic.mjs). */
const SECTORS = 48;
const RINGS = 20;
/** Throws shorter than this draw nothing, metres: every ray lands within a twentieth of a texel of where it left. */
const THROW_LEAST = 5e-6;
const ARGS_BYTES = 32;

/** What the pass keeps between frames: held only while a throw is on and a bubble is in the plate. */
export interface BubbleCausticHold {
  tex: GPUTexture | null;
  /** The share of the lamp the bubbles hide from each point of the focus plane (wgsl/bubbleShade.ts). */
  shade: GPUTexture | null;
  /** The bubbles' list with the landed light laid inside it, as the plate reads both (landedLayout). */
  lit: GPUBuffer | null;
  args: GPUBuffer | null;
  side: number;
  key: string;
}

export const emptyBubbleCaustic = (): BubbleCausticHold => ({ tex: null, shade: null, lit: null, args: null, side: 0, key: '' });

const recipe = (device: GPUDevice): RenderRecipe => (module) => ({
  layout: device.createPipelineLayout({
    bindGroupLayouts: [device.createBindGroupLayout({
      label: 'bubble caustic',
      entries: layoutEntries(BUBBLE_CAUSTIC_WGSL, GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT),
    })],
  }),
  vertex: { module: module(BUBBLE_CAUSTIC_WGSL), entryPoint: 'vs' },
  fragment: {
    module: module(BUBBLE_CAUSTIC_WGSL),
    entryPoint: 'fs',
    targets: [{
      format: 'rg16float',
      blend: {
        color: { operation: 'add', srcFactor: 'one', dstFactor: 'one' },
        alpha: { operation: 'add', srcFactor: 'one', dstFactor: 'one' },
      },
    }],
  },
  // No culling: a ring whose rays have crossed lands turned over, and it is light too.
  primitive: { topology: 'triangle-list', cullMode: 'none' },
});

const shadeRecipe = (device: GPUDevice): RenderRecipe => (module) => ({
  layout: device.createPipelineLayout({
    bindGroupLayouts: [device.createBindGroupLayout({
      label: 'bubble shade',
      entries: layoutEntries(BUBBLE_SHADE_WGSL, GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT),
    })],
  }),
  vertex: { module: module(BUBBLE_SHADE_WGSL), entryPoint: 'vs' },
  fragment: {
    module: module(BUBBLE_SHADE_WGSL),
    entryPoint: 'fs',
    targets: [{
      format: 'r16float',
      blend: {
        color: { operation: 'add', srcFactor: 'one', dstFactor: 'one' },
        alpha: { operation: 'add', srcFactor: 'one', dstFactor: 'one' },
      },
    }],
  },
  primitive: { topology: 'triangle-list', cullMode: 'none' },
});

/** Built behind the show: no look opens with it, since the dial rests at none. */
export function prepareBubbleCaustic(device: GPUDevice, cache: PipelineCache): Prep[] {
  return [cache.renderPrep('bubbleCaustic', recipe(device), true), cache.renderPrep('bubbleShade', shadeRecipe(device), true)];
}

function release(disposer: Disposer, hold: BubbleCausticHold): void {
  if (hold.tex) disposer.release(hold.tex);
  if (hold.shade) disposer.release(hold.shade);
  if (hold.lit) disposer.release(hold.lit);
  if (hold.args) disposer.release(hold.args);
  hold.tex = null;
  hold.shade = null;
  hold.lit = null;
  hold.args = null;
  hold.side = 0;
  hold.key = '';
}

/** The target's side for a throw: finer than a third of the lamp's disc buys nothing, since the disc has blurred it. */
export function bubbleCausticSide(throwMetres: number): number {
  const texel = Math.max(DISH_METRES / SIDE_MOST, Math.abs(throwMetres) * BULB_SPREAD / 3);
  let side = SIDE_LEAST;
  while (side < SIDE_MOST && DISH_METRES / side > texel * 1.01) side *= 2;
  return side;
}

const VEC4 = 16;
/**
 * How many bubbles the joined list claims room for, so the light fits in it.
 *
 * The plate's shader already reads all sixteen textures and all eight storage
 * buffers a stage may, so the landed light cannot have a slot of its own: a
 * seventeenth texture is refused and the plate draws black. It rides in the
 * bubbles' own list instead. That list is the discs and rims, two vec4s a
 * bubble, then every bubble's neighbours, then its stretch, and its readers
 * find the last two from the list's length. So the joined list is laid out as a longer one: the
 * real discs and their rings of dye (wgsl/filmRing.ts) first, the light where the discs of bubbles nobody has would be,
 * and the neighbours and stretches where that longer list keeps them. Its readers need no
 * change, and the light's side comes back out of the length
 * (wgsl/plate/bubbleLit.ts).
 *
 * The shade (wgsl/bubbleShade.ts) rides in the same list and makes it no longer.
 * The longer list keeps two vec4s of neighbours for each of its bubbles, and those
 * nobody has leave exactly as many bytes free as the light took. The shade is half
 * that, and starts where the real bubbles' neighbours end.
 */
export function landedRoom(cap: number, side: number): number {
  return cap + (side * side) / 8;
}

/**
 * Draw the bubbles' light at `throwMetres` past the liquid's middle through a lens of aperture `na`,
 * into `hold.tex`. Null, and nothing held, when there is no throw or no bubble.
 */
export function holdBubbleCaustic(
  device: GPUDevice,
  disposer: Disposer,
  pipelines: PipelineCache,
  encoder: GPUCommandEncoder,
  hold: BubbleCausticHold,
  geo: { readonly data: GPUBuffer; readonly count: number } | null | undefined,
  view: GPUTexture | null | undefined,
  throwMetres: number,
  na: number,
  /**
   * The stage profiler's timestamp allocator (PLAN 38h-16bs), called once for each of the two
   * passes under its own label so neither overwrites the other in `GpuProfiler.ms`.
   */
  timing?: (label: string) => GPURenderPassTimestampWrites | undefined,
): GPUBuffer | null {
  if (!geo || !view || geo.count === 0 || Math.abs(throwMetres) < THROW_LEAST) {
    release(disposer, hold);
    return null;
  }
  const pipe = pipelines.renderPipeline('bubbleCaustic', recipe(device));
  const shader = pipelines.renderPipeline('bubbleShade', shadeRecipe(device));
  if (!pipe || !shader) return null;
  const side = bubbleCausticSide(throwMetres);
  const cap = geo.data.size / (VEC4 * AIR_GEO_VEC4S);
  const roomy = landedRoom(cap, side);
  if (hold.side !== side || !hold.tex || !hold.shade || !hold.args || !hold.lit) {
    release(disposer, hold);
    hold.tex = disposer.track(device.createTexture({
      label: 'bubble caustic',
      size: [side, side],
      format: 'rg16float',
      usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_SRC,
    }));
    hold.shade = disposer.track(device.createTexture({
      label: 'bubble shade',
      size: [side, side],
      format: 'r16float',
      usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_SRC,
    }));
    hold.lit = disposer.track(device.createBuffer({
      label: 'bubbles and their light',
      size: roomy * AIR_GEO_VEC4S * VEC4,
      usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST,
    }));
    hold.args = disposer.track(device.createBuffer({
      label: 'bubble caustic args',
      size: ARGS_BYTES,
      usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
    }));
    hold.side = side;
  }
  const key = `${throwMetres} ${na} ${side}`;
  if (hold.key !== key) {
    const args = new ArrayBuffer(ARGS_BYTES);
    new Float32Array(args, 0, 3).set([throwMetres / DISH_METRES, na, 1 / side]);
    new Uint32Array(args, 16, 2).set([SECTORS, RINGS]);
    device.queue.writeBuffer(hold.args, 0, args);
    hold.key = key;
  }
  const pass = encoder.beginRenderPass({
    label: 'bubble caustic',
    colorAttachments: [{ view: viewOf(hold.tex), loadOp: 'clear', storeOp: 'store', clearValue: { r: 0, g: 0, b: 0, a: 0 } }],
    timestampWrites: timing?.('bubble caustic'),
  });
  pass.setPipeline(pipe);
  pass.setBindGroup(0, groupOf(device, pipe, [hold.args, geo.data, view]));
  pass.draw(SECTORS * RINGS * 6, geo.count);
  pass.end();
  const dark = encoder.beginRenderPass({
    label: 'bubble shade',
    colorAttachments: [{ view: viewOf(hold.shade), loadOp: 'clear', storeOp: 'store', clearValue: { r: 0, g: 0, b: 0, a: 0 } }],
    timestampWrites: timing?.('bubble shade'),
  });
  dark.setPipeline(shader);
  dark.setBindGroup(0, groupOf(device, shader, [hold.args, geo.data]));
  dark.draw(SECTORS * 3, geo.count);
  dark.end();
  const pairs = cap * 2 * VEC4;
  encoder.copyBufferToBuffer(geo.data, 0, hold.lit, 0, pairs);
  encoder.copyTextureToBuffer({ texture: hold.tex }, { buffer: hold.lit, offset: pairs, bytesPerRow: side * 4 }, [side, side]);
  encoder.copyBufferToBuffer(geo.data, pairs, hold.lit, roomy * 2 * VEC4, cap * AIR_GEO_NBR_VEC4S * VEC4);
  encoder.copyTextureToBuffer({ texture: hold.shade }, { buffer: hold.lit, offset: (roomy * 2 + cap * AIR_GEO_NBR_VEC4S) * VEC4, bytesPerRow: side * 2 }, [side, side]);
  // Each bubble's stretch is the list's last part (PLAN 38h-16ax), so it moves to the end of the longer one.
  const shapes = (AIR_GEO_VEC4S - 1) * VEC4;
  encoder.copyBufferToBuffer(geo.data, cap * shapes, hold.lit, roomy * shapes, cap * VEC4);
  return hold.lit;
}

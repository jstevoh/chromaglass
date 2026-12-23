/**
 * Drawn light on the frame (PLAN 59-20): the pass that lays lib/drawn.ts's
 * figure over the plate's picture, inside the post chain (`WebGPUPostChain.drawn`).
 *
 * Why in the chain and not into the plate's own target, as the Vortex Rings
 * are (gpu/ringDraw.ts). With no chain the plate finishes the frame itself:
 * the dimmer, the flash guard's gain, the logo and the screen's encode are
 * already in the picture when a pass after it runs, so whatever that pass adds
 * ignores the blackout and covers the logo. In the chain those come last,
 * over everything (`finish`), so the dimmer dims the figure, the flash guard
 * holds it and the logo lies on top. It is also where the liquid can be read
 * back, which is what the windows and the tunnel's walls are made of. A look
 * with a figure up is one of the things that builds the chain
 * (engine/frame/draw.ts); with the figure off none of this is made.
 */
import { Disposer, layoutFromWgsl, type PipelineCache, type Prep, type RenderRecipe } from './kit';
import { groupOf, viewOf } from './groupCache';
import { DRAWN_FLOATS, DRAWN_MAX, DRAWN_UNIFORMS } from '../lib/drawn';
import { DRAWN_GROUND_WGSL, DRAWN_PIECES_WGSL } from './wgsl/drawn';

function recipe(device: GPUDevice, name: string, code: string, format: GPUTextureFormat, blended: boolean): RenderRecipe {
  return (module) => ({
    layout: device.createPipelineLayout({ bindGroupLayouts: [layoutFromWgsl(device, code, name, GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT)] }),
    vertex: { module: module(code), entryPoint: 'vs' },
    fragment: {
      module: module(code), entryPoint: 'fs',
      targets: [blended
        ? { format, blend: { color: { srcFactor: 'one', dstFactor: 'one-minus-src-alpha', operation: 'add' }, alpha: { srcFactor: 'zero', dstFactor: 'one', operation: 'add' } } }
        : { format }],
    },
    primitive: { topology: 'triangle-list' as GPUPrimitiveTopology },
  });
}

/** The pass's two pipelines, for `prepareShow`: in the opening when the look opens on a figure, behind the show otherwise. */
export function prepareDrawn(device: GPUDevice, cache: PipelineCache, format: GPUTextureFormat, now: boolean): Prep[] {
  return [
    cache.renderPrep('drawn ground', recipe(device, 'drawn ground', DRAWN_GROUND_WGSL, format, false), !now),
    cache.renderPrep('drawn pieces', recipe(device, 'drawn pieces', DRAWN_PIECES_WGSL, format, true), !now),
  ];
}

export class DrawnPass {
  /** The frame's pieces and its ground, filled by `fillDrawn` before `run`. */
  readonly list = new Float32Array(DRAWN_MAX * DRAWN_FLOATS);
  readonly uniforms = new Float32Array(DRAWN_UNIFORMS);
  private readonly args: GPUBuffer;
  private readonly pieces: GPUBuffer;

  constructor(private readonly device: GPUDevice, private readonly pipelines: PipelineCache, disposer: Disposer, private readonly sampler: GPUSampler) {
    this.args = disposer.track(device.createBuffer({ label: 'drawn uniforms', size: DRAWN_UNIFORMS * 4, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST }));
    this.pieces = disposer.track(device.createBuffer({ label: 'drawn pieces', size: DRAWN_MAX * DRAWN_FLOATS * 4, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST }));
  }

  /** Lay `count` pieces over `from` into `to`; false when a pipeline is not there, and the frame stays as it was. */
  run(encoder: GPUCommandEncoder, from: GPUTexture, to: GPUTexture, count: number): boolean {
    const format = to.format;
    const ground = this.pipelines.renderPipeline('drawn ground', recipe(this.device, 'drawn ground', DRAWN_GROUND_WGSL, format, false));
    const pieces = this.pipelines.renderPipeline('drawn pieces', recipe(this.device, 'drawn pieces', DRAWN_PIECES_WGSL, format, true));
    if (!ground || !pieces) return false;
    this.device.queue.writeBuffer(this.args, 0, this.uniforms);
    if (count > 0) this.device.queue.writeBuffer(this.pieces, 0, this.list, 0, count * DRAWN_FLOATS);
    const pass = encoder.beginRenderPass({
      label: 'drawn light',
      colorAttachments: [{ view: viewOf(to), loadOp: 'clear', storeOp: 'store', clearValue: { r: 0, g: 0, b: 0, a: 1 } }],
    });
    pass.setPipeline(ground);
    pass.setBindGroup(0, groupOf(this.device, ground, [this.args, this.sampler, from]));
    pass.draw(3);
    if (count > 0) {
      pass.setPipeline(pieces);
      pass.setBindGroup(0, groupOf(this.device, pieces, [this.args, this.sampler, from, this.pieces]));
      pass.draw(6, count);
    }
    pass.end();
    return true;
  }
}

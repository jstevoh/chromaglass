/**
 * Cut gels on the glass (PLAN 59-20): the pass that lays lib/cutGels.ts's
 * pieces over the plate's picture, inside the post chain (`WebGPUPostChain.gels`).
 *
 * Why in the chain and not into the plate's own shader, as the moiré sheets
 * are. The sheets cover the whole stage and are two texture-free sums; these
 * are up to 1,000 separate pieces, which one shader would ask every pixel about,
 * and the plate's shader has no uniforms to spare. A gel only multiplies, so
 * multiplying the finished picture is the same light as multiplying the lamp
 * under it. And in the chain the dimmer, the flash guard's gain and the logo
 * come last, over everything (`finish`), so the dimmer dims the gels, the
 * guard holds them and the logo lies on top. A look with pieces up is one of
 * the things that builds the chain (engine/frame/draw.ts); with none, nothing
 * of this is made.
 */
import { Disposer, layoutFromWgsl, type PipelineCache, type Prep, type RenderRecipe } from './kit';
import { groupOf, viewOf } from './groupCache';
import { CUT_FLOATS, CUT_MAX, CUT_UNIFORMS } from '../lib/cutGels';
import { GEL_GLASS_WGSL, GEL_PIECES_WGSL } from './wgsl/cutGels';

const MULTIPLY: GPUBlendState = { color: { srcFactor: 'dst', dstFactor: 'zero', operation: 'add' }, alpha: { srcFactor: 'zero', dstFactor: 'one', operation: 'add' } };
const LAID_OVER: GPUBlendState = { color: { srcFactor: 'one', dstFactor: 'one-minus-src-alpha', operation: 'add' }, alpha: { srcFactor: 'zero', dstFactor: 'one', operation: 'add' } };

function recipe(device: GPUDevice, name: string, code: string, entryPoint: string, format: GPUTextureFormat, blend?: GPUBlendState): RenderRecipe {
  return (module) => ({
    layout: device.createPipelineLayout({ bindGroupLayouts: [layoutFromWgsl(device, code, name, GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT)] }),
    vertex: { module: module(code), entryPoint: 'vs' },
    fragment: { module: module(code), entryPoint, targets: [blend ? { format, blend } : { format }] },
    primitive: { topology: 'triangle-list' as GPUPrimitiveTopology },
  });
}
const recipes = (device: GPUDevice, format: GPUTextureFormat) => ({
  'gel glass': recipe(device, 'gel glass', GEL_GLASS_WGSL, 'fs', format),
  'gel pieces': recipe(device, 'gel pieces', GEL_PIECES_WGSL, 'gel', format, MULTIPLY),
  'card holes': recipe(device, 'card holes', GEL_PIECES_WGSL, 'hole', format, LAID_OVER),
});

/** The pass's three pipelines, for `prepareShow`: in the opening when the look opens with pieces on the glass, behind the show otherwise. */
export function prepareGels(device: GPUDevice, cache: PipelineCache, format: GPUTextureFormat, now: boolean): Prep[] {
  return Object.entries(recipes(device, format)).map(([name, r]) => cache.renderPrep(name, r, !now));
}

export class GelPass {
  /** The frame's pieces and their stage, filled by `fillGels` before `run`. */
  readonly list = new Float32Array(CUT_MAX * CUT_FLOATS);
  readonly uniforms = new Float32Array(CUT_UNIFORMS);
  private readonly args: GPUBuffer;
  private readonly pieces: GPUBuffer;
  private readonly made: ReturnType<typeof recipes>;

  constructor(private readonly device: GPUDevice, private readonly pipelines: PipelineCache, disposer: Disposer, format: GPUTextureFormat) {
    this.args = disposer.track(device.createBuffer({ label: 'gel uniforms', size: CUT_UNIFORMS * 4, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST }));
    this.pieces = disposer.track(device.createBuffer({ label: 'gel pieces', size: CUT_MAX * CUT_FLOATS * 4, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST }));
    this.made = recipes(device, format);
  }

  /** Lay `count` pieces over `from` into `to`; false when a pipeline is not there, and the frame stays as it was. */
  run(encoder: GPUCommandEncoder, from: GPUTexture, to: GPUTexture, count: number): boolean {
    const name = this.uniforms[6] > 0.5 ? 'card holes' : 'gel pieces';
    const glass = this.pipelines.renderPipeline('gel glass', this.made['gel glass']);
    const pieces = this.pipelines.renderPipeline(name, this.made[name]);
    if (!glass || !pieces) return false;
    this.device.queue.writeBuffer(this.args, 0, this.uniforms);
    if (count > 0) this.device.queue.writeBuffer(this.pieces, 0, this.list, 0, count * CUT_FLOATS);
    const pass = encoder.beginRenderPass({
      label: 'cut gels',
      colorAttachments: [{ view: viewOf(to), loadOp: 'clear', storeOp: 'store', clearValue: { r: 0, g: 0, b: 0, a: 1 } }],
    });
    pass.setPipeline(glass);
    pass.setBindGroup(0, groupOf(this.device, glass, [this.args, from]));
    pass.draw(3);
    if (count > 0) {
      pass.setPipeline(pieces);
      // A gel only multiplies what is there, so its shader never reads the picture; the layout names every binding the source does.
      pass.setBindGroup(0, groupOf(this.device, pieces, [this.args, from, this.pieces]));
      pass.draw(6, count);
    }
    pass.end();
    return true;
  }
}

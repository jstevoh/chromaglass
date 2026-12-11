/**
 * The projector lens pass (`PLAN 31f-2`): applies the chosen projector head
 * lens (`Fast`, `Dome fisheye`, `Vintage singlet`, `Prism attachment`) in
 * linear light after the plate display (and any `PlateFocus` / `PlateGlint`
 * pass) and before `WebGPUOutput`.
 *
 * When the lens is `'classic'` (the default), `wanted()` returns `false`,
 * nothing is allocated, and `WebGPUPlate.draw` executes its legacy path bit
 * for bit.
 */

import { Disposer, PipelineCache, type Prep, layoutFromWgsl, type RenderRecipe } from './kit';
import { groupOf, viewOf } from './groupCache';
import { UniformPack } from './uniforms';
import { PROJECTOR_LENS_LAYOUT } from './wgsl/projectorLensFields';
import { PROJECTOR_LENS_WGSL } from './wgsl/projectorLens';
import { emptyProjectorLensUniforms, type ProjectorLensUniforms } from '../lib/lens';

export const PROJECTOR_LENS_FORMAT: GPUTextureFormat = 'rgba16float';

const sidecar = new WeakMap<UniformPack, ProjectorLensUniforms>();

/** Store the resolved projector lens uniforms alongside a plate `UniformPack` (no per-frame allocation). */
export function projectorLensState(pack: UniformPack): ProjectorLensUniforms {
  let st = sidecar.get(pack);
  if (!st) {
    st = emptyProjectorLensUniforms();
    sidecar.set(pack, st);
  }
  return st;
}

function lensPassName(format: GPUTextureFormat, toTexture: boolean): string {
  return `projector lens ${format}${toTexture ? ' flipped' : ''}`;
}

function lensPassRecipe(device: GPUDevice, format: GPUTextureFormat, toTexture: boolean): RenderRecipe {
  return (module) => ({
    label: lensPassName(format, toTexture),
    layout: device.createPipelineLayout({
      bindGroupLayouts: [layoutFromWgsl(device, PROJECTOR_LENS_WGSL, 'projector lens', GPUShaderStage.FRAGMENT)],
    }),
    vertex: { module: module(PROJECTOR_LENS_WGSL), entryPoint: 'vs', constants: toTexture ? { FLIP_Y: -1 } : undefined },
    fragment: { module: module(PROJECTOR_LENS_WGSL), entryPoint: 'fs', targets: [{ format }] },
    primitive: { topology: 'triangle-list' as GPUPrimitiveTopology },
  });
}

export class PlateProjectorLens {
  readonly pack: UniformPack;
  private readonly ubo: GPUBuffer;
  private scene: GPUTexture | null = null;
  private size = [0, 0];

  /** Built behind the show (`later = true`): default `'classic'` never runs this pass. */
  static prepare(cache: PipelineCache, device: GPUDevice, format: GPUTextureFormat, picture: GPUTextureFormat): Prep[] {
    return [...new Set([format, picture])].flatMap((f) =>
      [false, true].map((t) => cache.renderPrep(lensPassName(f, t), lensPassRecipe(device, f, t), true)),
    );
  }

  /** Whether the frame wants the projector lens pass. */
  static wanted(platePack: UniformPack): boolean {
    const st = sidecar.get(platePack);
    return !!st && st.enabled > 0.5;
  }

  constructor(
    private readonly device: GPUDevice,
    private readonly pipelines: PipelineCache,
    private readonly disposer: Disposer,
  ) {
    this.pack = new UniformPack(PROJECTOR_LENS_LAYOUT);
    this.ubo = this.disposer.track(device.createBuffer({
      label: 'projector lens uniforms',
      size: PROJECTOR_LENS_LAYOUT.size,
      usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
    }));
  }

  get holding(): boolean { return !!this.scene; }

  /**
   * The pass's pipeline, if it can be had without compiling on this frame:
   * while the behind-the-show build still runs (PLAN 50e-2) a lens picked
   * early waits for its own pipeline there, and the plate draws through
   * Classic for those frames rather than stalling one on a compile.
   */
  ready(format: GPUTextureFormat, toTexture: boolean): boolean {
    const name = lensPassName(format, toTexture);
    if (this.pipelines.isBehind && !this.pipelines.hasRender(name)) return false;
    return !!this.pipelines.renderPipeline(name, lensPassRecipe(this.device, format, toTexture));
  }

  sceneView(width: number, height: number): GPUTextureView {
    if (!this.scene || this.size[0] !== width || this.size[1] !== height) {
      if (this.scene) this.disposer.release(this.scene);
      this.scene = this.disposer.track(this.device.createTexture({
        label: 'projector lens scene',
        size: [width, height],
        format: PROJECTOR_LENS_FORMAT,
        usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING,
      }));
      this.size = [width, height];
    }
    return viewOf(this.scene);
  }

  release(): void {
    if (!this.scene) return;
    this.disposer.release(this.scene);
    this.scene = null;
    this.size = [0, 0];
  }

  run(
    encoder: GPUCommandEncoder,
    target: GPUTextureView,
    toTexture: boolean,
    format: GPUTextureFormat,
    platePack: UniformPack,
    plateUniforms: GPUBuffer,
    sampler: GPUSampler,
    mark: GPUTexture,
    finishMode: number,
  ): void {
    if (!this.scene) return;
    const u = projectorLensState(platePack);
    this.pack
      .set('resolution', u.resolution[0], u.resolution[1])
      .set('caScale', u.caScale)
      .set('cos4Power', u.cos4Power)
      .set('focalLengthMm', u.focalLengthMm)
      .set('k1', u.k1)
      .set('k2', u.k2)
      .set('mapping', u.mapping)
      .set('petzvalCoeffPx', u.petzvalCoeffPx)
      .set('prismAngleRad', u.prismAngleRad)
      .set('prismBlurPx', u.prismBlurPx)
      .set('prismCenterWeight', u.prismCenterWeight)
      .set('prismFacets', u.prismFacets)
      .set('prismTanB', u.prismTanB)
      .set('prismTanG', u.prismTanG)
      .set('prismTanR', u.prismTanR)
      .set('pupilVignette', u.pupilVignette)
      .set('sensorEdgeTan', u.sensorEdgeTan)
      .set('sensorWidthMm', u.sensorWidthMm)
      .set('vignette', u.vignette)
      .set('finishMode', finishMode);
    this.device.queue.writeBuffer(this.ubo, 0, this.pack.bytes);

    const pipe = this.pipelines.renderPipeline(lensPassName(format, toTexture), lensPassRecipe(this.device, format, toTexture));
    if (!pipe) return;
    const pass = encoder.beginRenderPass({
      label: 'projector lens',
      colorAttachments: [{ view: target, loadOp: 'clear', storeOp: 'store', clearValue: { r: 0, g: 0, b: 0, a: 1 } }],
    });
    pass.setPipeline(pipe);
    pass.setBindGroup(0, groupOf(this.device, pipe, [plateUniforms, sampler, this.scene, mark, this.ubo]));
    pass.draw(6);
    pass.end();
  }
}

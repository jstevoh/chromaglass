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
import type { Opening } from './opening';
import { UniformPack } from './uniforms';
import { CAMERA_LAYOUT } from './wgsl/cameraFields';
import { CAMERA_WGSL } from './wgsl/camera';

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
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

/**
 * The uniforms, from the settings the show folded — worked out in one place, so nothing
 * downstream can be told a different thing about the same lens.
 */
export function fillCameraUniforms(pack: UniformPack, view: CameraView, width: number, height: number): void {
  pack.set('resolution', width, height);
  pack.set('time', view.time);
  pack.set('amount', clamp01(view.amount));
  pack.set('refraction', clamp01(view.refraction));
  pack.set('chromatic', clamp01(view.chromatic));
  pack.set('focus', clamp01(view.focus));
  pack.set('aperture', clamp01(view.aperture));
  pack.set('bloom', clamp01(view.bloom));
  // The sensor's roll-off always on, the vignette and the grain at fixed
  // strengths that no setting reaches.
  pack.set('filmic', 1);
  pack.set('vignette', 0.6);
  pack.set('grain', 0.6);
  pack.set('dither', view.dither);
  pack.set('lightModel', view.light ?? 0);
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
  private sceneSize = [0, 0];

  /**
   * The camera onto the canvas, and into the projector's picture when one is
   * on, built before the show opens (`gpu/prepare.ts`): two of the looks open
   * with the camera on. Not into the post chain's half floats: no look has
   * both the camera and film stock, and `npm run startup` would say if one
   * did.
   */
  static prepare(device: GPUDevice, format: GPUTextureFormat, open: Opening): Prep[] {
    const cache = PipelineCache.for(device, 'camera');
    // Into a texture only when there is film behind it too, which no look opens on.
    return [false, true].map((toTexture) => cache.renderPrep(cameraName(format, toTexture), cameraRecipe(device, format, toTexture), toTexture || !open.camera));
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
    this.device.queue.writeBuffer(this.ubo, 0, this.pack.bytes);
    const pipeline = this.pipelines.renderPipeline(cameraName(format, toTexture), cameraRecipe(this.device, format, toTexture));
    if (!pipeline) return;
    const pass = encoder.beginRenderPass({
      label: 'camera',
      colorAttachments: [{ view: target, loadOp: 'clear', storeOp: 'store', clearValue: { r: 0, g: 0, b: 0, a: 1 } }],
      timestampWrites: timestamps,
    });
    pass.setPipeline(pipeline);
    pass.setBindGroup(0, groupOf(this.device, pipeline, [this.ubo, this.sampler, this.scene, aux]));
    pass.draw(6);
    pass.end();
  }

  dispose(): void {
    this.disposer.dispose();
    this.scene = null;
    this.sceneSize = [0, 0];
  }
}

/**
 * The camera's shutter (PLAN 52-9b): the pass that lays the plate's motion
 * along the frame, run by the camera (`WebGPUCamera.shutter`) on the picture it
 * was handed, before the cut gels, which sit still on the glass, and before the
 * lens. A real camera's lens forms the image and its film adds that image up,
 * so blur first and lens after is the wrong way round by the letter; every lens
 * term here acts alike on each instant of the exposure and adding is linear, so
 * the two orders give the same light, and this one runs one lens and not n.
 *
 * Two draws of `SHUTTER_TAPS` reads each stand for their square along the path
 * (lib/shutter.ts, `shutterUniforms`), and they hand the picture to the camera's
 * second scene texture and back, so the shutter needs no texture of its own.
 */
import { Disposer, layoutFromWgsl, type PipelineCache, type Prep, type RenderRecipe } from './kit';
import { groupOf, viewOf } from './groupCache';
import { SHUTTER_FLOATS, ShutterClock, type ShutterMirrors, shutterUniforms } from '../lib/shutter';
import type { RayView } from '../lib/rays';
import { SHUTTER_WGSL } from './wgsl/shutter';

const shutterPipeName = (format: GPUTextureFormat) => `shutter ${format}`;

function shutterRecipe(device: GPUDevice, format: GPUTextureFormat): RenderRecipe {
  return (module) => ({
    layout: device.createPipelineLayout({ bindGroupLayouts: [layoutFromWgsl(device, SHUTTER_WGSL, shutterPipeName(format), GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT)] }),
    vertex: { module: module(SHUTTER_WGSL), entryPoint: 'vs' },
    fragment: { module: module(SHUTTER_WGSL), entryPoint: 'fs', targets: [{ format }] },
    primitive: { topology: 'triangle-list' as GPUPrimitiveTopology },
  });
}

/** The pass's pipeline for `prepareShow`, always behind the show: no look opens with the shutter open. */
export function prepareShutter(device: GPUDevice, cache: PipelineCache, format: GPUTextureFormat): Prep {
  return cache.renderPrep(shutterPipeName(format), shutterRecipe(device, format), true);
}

/** What one frame's exposure is made of, read from the numbers the plate was drawn with (engine/frame/shutter.ts). */
export interface ShutterFrame {
  /** How long the shutter is open, seconds; 0 is off. */
  open: number;
  view: RayView;
  mirrors: ShutterMirrors;
  /** The lead solver's velocity, its own units. */
  velocity: GPUTexture;
  /** How far its steps have carried the dye (`FluidSimulation.cellClock`). */
  cellClock: number;
  /** The show's own seconds, which stand still while it is stopped. */
  seconds: number;
  /** Dish Spread is setting the plate as a disc on a stage. */
  dish: boolean;
  /** The picture holds light, not display values. */
  physical: boolean;
}

export class ShutterPass {
  readonly clock = new ShutterClock();
  private readonly floats = new Float32Array(SHUTTER_FLOATS);
  private readonly args: GPUBuffer[];

  constructor(private readonly device: GPUDevice, private readonly pipelines: PipelineCache, disposer: Disposer, private readonly sampler: GPUSampler) {
    // One buffer a draw: both are written before the frame is submitted, and a queue write lands before all of it.
    this.args = [0, 1].map((i) => disposer.track(device.createBuffer({ label: `shutter uniforms ${i}`, size: SHUTTER_FLOATS * 4, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST })));
  }

  /** `from` with the frame's motion laid along it, back in `from`, by way of `spare`; false when the pipeline is not there, and the frame stays sharp. */
  run(encoder: GPUCommandEncoder, from: GPUTexture, spare: GPUTexture, f: ShutterFrame): boolean {
    const name = shutterPipeName(from.format);
    // A pipeline still being built behind the show is waited for, not built on the frame.
    if (this.pipelines.isBehind && !this.pipelines.hasRender(name)) return false;
    const pipeline = this.pipelines.renderPipeline(name, shutterRecipe(this.device, from.format));
    if (!pipeline) return false;
    for (const pass of [0, 1] as const) {
      const src = pass === 0 ? from : spare, dst = pass === 0 ? spare : from;
      shutterUniforms(this.floats, pass, f.open, f.view, this.clock.motion, f.mirrors, f.dish, from.width, from.height, f.physical);
      this.device.queue.writeBuffer(this.args[pass], 0, this.floats);
      const draw = encoder.beginRenderPass({
        label: 'shutter',
        colorAttachments: [{ view: viewOf(dst), loadOp: 'clear', storeOp: 'store', clearValue: { r: 0, g: 0, b: 0, a: 1 } }],
      });
      draw.setPipeline(pipeline);
      draw.setBindGroup(0, groupOf(this.device, pipeline, [this.args[pass], this.sampler, src, f.velocity]));
      draw.draw(3);
      draw.end();
    }
    return true;
  }
}

/**
 * Satellite bubbles on the plate (PLAN 47b-8): the specks' buffer and their
 * two pipelines. The laws are in `lib/satellites.ts`, the shaders in
 * `wgsl/satellites.ts`. The glitter's lens pass (`gpu/glint.ts`) owns this
 * and runs it inside its own: the specks ride the same flow by the same
 * displacement on the same frame clock as the flakes, and their light and
 * cover go into the same picture the lens lays over the plate. So nothing
 * of the plate's own draw changes, and at Satellites 0 nothing here runs or
 * is allocated.
 */

import { type PipelineCache, type Prep, layoutFromWgsl, type RenderRecipe, type Disposer } from './kit';
import { groupOf } from './groupCache';
import { SAT_SPLAT_WGSL, SAT_STEP_WGSL, SAT_STRIDE, SAT_VERTS } from './wgsl/satellites';
import { SATELLITE_MAX } from '../lib/satellites';

const GROUP = 256;
const ADD: GPUBlendState = {
  color: { srcFactor: 'one', dstFactor: 'one', operation: 'add' },
  alpha: { srcFactor: 'one', dstFactor: 'one', operation: 'add' },
};

function splatRecipe(device: GPUDevice, format: GPUTextureFormat): RenderRecipe {
  return (module) => ({
    label: 'satellite splat',
    layout: device.createPipelineLayout({
      bindGroupLayouts: [layoutFromWgsl(device, SAT_SPLAT_WGSL, 'satellite splat', GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT)],
    }),
    vertex: { module: module(SAT_SPLAT_WGSL), entryPoint: 'vs' },
    fragment: { module: module(SAT_SPLAT_WGSL), entryPoint: 'fs', targets: [{ format, blend: ADD }] },
    primitive: { topology: 'triangle-list' as GPUPrimitiveTopology },
  });
}

/** The satellites: see the file's header. */
export class PlateSatellites {
  /** Read back by the lab (`npm run satellites`), hence public and COPY_SRC. */
  specks: GPUBuffer | null = null;
  private count = 0;
  private readonly stepArgs: GPUBuffer;
  private readonly stepData = new Float32Array(4);

  static prepare(cache: PipelineCache, device: GPUDevice, format: GPUTextureFormat): Prep[] {
    return [
      cache.computePrep('satellite step', SAT_STEP_WGSL, true),
      cache.renderPrep('satellite splat', splatRecipe(device, format), true),
    ];
  }

  constructor(private readonly device: GPUDevice, private readonly pipelines: PipelineCache, private readonly disposer: Disposer, private readonly format: GPUTextureFormat) {
    this.stepArgs = disposer.track(device.createBuffer({ label: 'satellite step', size: 16, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST }));
  }

  ready(): boolean {
    if (this.pipelines.isBehind) {
      return this.pipelines.hasCompute('satellite step', SAT_STEP_WGSL) && this.pipelines.hasRender('satellite splat');
    }
    return !!this.pipelines.computePipeline('satellite step', SAT_STEP_WGSL)
      && !!this.pipelines.renderPipeline('satellite splat', splatRecipe(this.device, this.format));
  }

  release(): void {
    if (this.specks) { this.disposer.release(this.specks); this.specks = null; }
    this.count = 0;
  }

  /** Step `count` specks by the frame's displacement and seconds on the lead plate's flow, view and air (a pocket takes the specks it reaches, PLAN 38h-19). */
  step(encoder: GPUCommandEncoder, count: number, disp: number, dt: number, sampler: GPUSampler, vel: GPUTexture, view: GPUTexture, air: GPUTexture): void {
    if (!this.specks) {
      this.specks = this.disposer.track(this.device.createBuffer({ label: 'satellites', size: SATELLITE_MAX * SAT_STRIDE, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC }));
    }
    const pipe = this.pipelines.computePipeline('satellite step', SAT_STEP_WGSL);
    if (!pipe) return;
    this.count = Math.min(SATELLITE_MAX, Math.max(0, Math.floor(count)));
    this.stepData[0] = count;
    this.stepData[1] = disp;
    this.stepData[2] = dt;
    this.stepData[3] = 0x3b17;
    this.device.queue.writeBuffer(this.stepArgs, 0, this.stepData);
    const cp = encoder.beginComputePass({ label: 'satellite step' });
    cp.setPipeline(pipe);
    cp.setBindGroup(0, groupOf(this.device, pipe, [this.stepArgs, sampler, vel, view, this.specks, air]));
    cp.dispatchWorkgroups(Math.ceil(count / GROUP));
    cp.end();
  }

  /**
   * Read the stepped satellite specks buffer back (eight floats a speck: `Sat` in wgsl/satellites.ts),
   * or null when no specks are active. Used only by `raysFrame` on frames sent to the tracer (PLAN 52-13j).
   */
  async read(): Promise<Float32Array | null> {
    if (!this.specks || this.count <= 0) return null;
    const size = this.count * SAT_STRIDE;
    const buf = this.device.createBuffer({
      label: 'satellites read',
      size,
      usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ,
    });
    const enc = this.device.createCommandEncoder({ label: 'satellites read' });
    enc.copyBufferToBuffer(this.specks, 0, buf, 0, size);
    this.device.queue.submit([enc.finish()]);
    try {
      await buf.mapAsync(GPUMapMode.READ);
      return new Float32Array(buf.getMappedRange().slice(0));
    } finally {
      try { buf.unmap(); } catch { /* destroyed under it */ }
      buf.destroy();
    }
  }

  /** Splat them into an open render pass on the glints' picture. */
  splat(pass: GPURenderPassEncoder, count: number, uniforms: GPUBuffer, sampler: GPUSampler, scene: GPUTexture): void {
    const pipe = this.pipelines.renderPipeline('satellite splat', splatRecipe(this.device, this.format));
    if (!pipe || !this.specks) return;
    pass.setPipeline(pipe);
    pass.setBindGroup(0, groupOf(this.device, pipe, [uniforms, sampler, this.specks, scene]));
    pass.draw(SAT_VERTS, count);
  }
}

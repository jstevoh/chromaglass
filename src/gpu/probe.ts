/**
 * The flash guard's probe on WebGPU (docs/webgpu-plan.md, P4), twin of
 * `lib/frameProbe.ts`.
 *
 * The guard needs the *delivered* luminance — after the plate, the camera,
 * the projector's grade, the dimmer and the guard's own correction — because
 * anything measured earlier is a guess about what the audience sees, and a
 * guard fed its own uncorrected input would keep pulling against a flash it
 * had already flattened. So this reads the canvas's own texture, after the
 * frame is encoded, in the same task, which is the one moment it can be read
 * at all: a presented WebGPU canvas is no longer yours.
 *
 * The read is a frame or two behind, through the kit's readback ring, which
 * does not matter for a question about the last second — and is where the
 * WebGL probe already stood.
 */

import type { FlashGuardTiles } from '../lib/flashGuard';
import { Disposer, PipelineCache, type Prep, ReadbackRing, bindGroup } from './kit';
import { PROBE_GROUPS, PROBE_KERNELS, SOLID_WGSL } from './wgsl/probe';
import type { FrameRider } from './stage';

/** Four 32-bit floats per tile: linear R, G, B sums and the tile's pixel count. */
const RESULT_BYTES = 16;
/** `ProbeArgs` in `wgsl/probe.ts`: four u32s, then the top and three pads as f32s. */
const ARGS_BYTES = 32;

export class WebGPUFrameProbe implements FrameRider {
  private readonly disposer = new Disposer();
  private readonly pipelines: PipelineCache;
  private readonly args: GPUBuffer;
  private readonly result: GPUBuffer;
  private readonly ring: ReadbackRing;
  private lum: number | null = null;
  private hasTiles = false;
  /** The kernel's arguments as the buffer last got them: width, height, groups, gamut, then the top as a float. */
  private readonly argsBytes = new ArrayBuffer(ARGS_BYTES);
  private readonly argsU32 = new Uint32Array(this.argsBytes);
  private readonly argsF32 = new Float32Array(this.argsBytes);
  /** False until the arguments are first written: a fresh buffer is zeros, which no frame's arguments are. */
  private argsWritten = false;
  /** The readback's bytes as floats, made once for the ring's one buffer (`submitted`), and the copy last read from it. */
  private latestBytes: ArrayBuffer | null = null;
  private latestView: Float32Array | null = null;
  private unpackedLanded = -1;
  private readonly tileStore: FlashGuardTiles = {
    cols: 8,
    rows: 8,
    r: new Float32Array(PROBE_GROUPS),
    g: new Float32Array(PROBE_GROUPS),
    b: new Float32Array(PROBE_GROUPS),
    pixels: new Float32Array(PROBE_GROUPS),
  };

  /** The reduction every frame runs, built before the show opens (`gpu/prepare.ts`). */
  static prepare(device: GPUDevice): Prep[] {
    const cache = PipelineCache.for(device, 'probe');
    return (['probeTiles'] as const).map((name) => cache.computePrep(name, PROBE_KERNELS[name]));
  }

  constructor(private readonly device: GPUDevice) {
    this.pipelines = PipelineCache.for(device, 'probe');
    this.args = this.disposer.track(device.createBuffer({
      label: 'probe args', size: ARGS_BYTES,
      usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
    }));
    const bytes = PROBE_GROUPS * RESULT_BYTES;
    this.result = this.disposer.track(device.createBuffer({
      label: 'probe tiles', size: bytes,
      usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC,
    }));
    this.ring = new ReadbackRing(device, this.disposer, bytes, 3, 'probe');
  }

  /**
   * The tile reduction into `encoder`. `gamut` and `top` say how the frame
   * is shown (`WebGPUStage.screenGamut` and `screenTop`, 52-3): 1 for Display
   * P3, and the brightest value the screen shows, so the probe reads the
   * light the room gets on an HDR screen and not a copy clipped at SDR white.
   * `view` is the stage's own view of `frame` when the probe rides the frame
   * (`after`, 53-13-3c); `measure` and `measureNow` are given a texture alone
   * and make their own.
   */
  private encode(encoder: GPUCommandEncoder, frame: GPUTexture, gamut: number, top: number, view: GPUTextureView | null = null): void {
    /*
      Written only when they change (53-13-3). They are the frame's size,
      the screen's gamut and its top: the same for minutes at a time, and
      the buffer keeps what it was given, so a `writeBuffer` every frame was
      a staging copy and a queue command a frame that told the GPU nothing
      new. `npm run devicecalls` counts the writes: one on the first frame and
      one on each frame whose size, gamut or top moved, none on the rest.
      Compared as the buffer holds them (u32s, and the top rounded to f32),
      so a top that rounds to the same float is no change and a NaN is
      always one. Set by index rather than from an array literal: no new
      object in the frame.
    */
    const { width, height } = frame;
    const u = this.argsU32, f = this.argsF32;
    const g = gamut ? 1 : 0, t = Math.fround(Math.max(1, top));
    if (!this.argsWritten || u[0] !== width || u[1] !== height || u[2] !== PROBE_GROUPS || u[3] !== g || f[4] !== t) {
      u[0] = width; u[1] = height; u[2] = PROBE_GROUPS; u[3] = g; f[4] = t;
      this.device.queue.writeBuffer(this.args, 0, this.argsBytes);
      this.argsWritten = true;
    }

    const tiles = this.pipelines.computePipeline('probeTiles', PROBE_KERNELS.probeTiles);
    if (!tiles) return;

    const pass = encoder.beginComputePass({ label: 'probe' });
    pass.setPipeline(tiles);
    /*
      One bind group a frame, and it stays (53-13-3 asked): the frame is the
      canvas's `getCurrentTexture()`, a new texture every frame, so there is
      no last frame's group to reuse, and a cache keyed on the texture
      (`groupOf` in `groupCache.ts`) would miss every frame and add a WeakMap
      entry to the garbage besides. The view is not the probe's to make when
      it rides the frame: the stage made one to paint through and hands it
      to `after` (53-13-3c), so the frame has one view of the canvas, not
      two. A view of a texture is a description of how to read it, and the
      painter's (the whole texture, its own format, one level) is exactly
      the read the probe's kernel wants; `npm run devicecalls` counts none
      made here when the stage's is given.
    */
    pass.setBindGroup(0, bindGroup(this.device, tiles, [this.args, view ?? frame.createView(), this.result]));
    pass.dispatchWorkgroups(PROBE_GROUPS);
    pass.end();
  }

  /**
   * The whole wall's mean luminance from a readback of tiles, and the tiles
   * copied into `into` when it is given. Rec. 709's weights on linear
   * Rec. 709 light (the kernel has already taken a P3 canvas there), from
   * the pixel counts that came back with the sums rather than the newest
   * frame's size: a reading one rung of the pixel ratio late is divided by
   * the frame it was summed over. Not clamped at 1: on an HDR screen the
   * wall can be brighter than SDR white, and that is what was delivered.
   */
  private static unpack(view: Float32Array, into: FlashGuardTiles | null): number | null {
    let sumR = 0, sumG = 0, sumB = 0, total = 0;
    for (let i = 0; i < PROBE_GROUPS; i++) {
      const k = i * 4;
      if (into) { into.r[i] = view[k]; into.g[i] = view[k + 1]; into.b[i] = view[k + 2]; into.pixels[i] = view[k + 3]; }
      sumR += view[k]; sumG += view[k + 1]; sumB += view[k + 2]; total += view[k + 3];
    }
    return total > 0 ? Math.max(0, (0.2126 * sumR + 0.7152 * sumG + 0.0722 * sumB) / total) : null;
  }

  /**
   * Measure the frame just drawn. Its own encoder and submit: the picture is
   * already on its way, and what this queues behind it is one dispatch over
   * the frame's texels and 64 tiles' sums back, a kilobyte.
   */
  measure(frame: GPUTexture, gamut = 0, top = 1): void {
    const encoder = this.device.createCommandEncoder({ label: 'probe' });
    this.encode(encoder, frame, gamut, top);
    this.slot = this.ring.copyFrom(encoder, this.result);
    this.device.queue.submit([encoder.finish()]);
    this.submitted();
  }

  /*
    The same measure carried by the frame's own encoder and submit (PLAN
    46n), the stage calling `after` once the picture is encoded and
    `submitted` once it has gone: the probe was the frame's last submit of
    its own, one dispatch and a kilobyte's copy behind the picture's. `arm`
    says the next frame is to be measured, and how its screen shows it; a
    frame drawn unarmed (a harness's `grabFrame`) is not.
  */
  private armed = false;
  private gamut = 0;
  private top = 1;
  private slot: GPUBuffer | null = null;

  arm(gamut = 0, top = 1): void { this.armed = true; this.gamut = gamut; this.top = top; }

  // `view` optional for a harness that rides the probe on a texture of its own (framereads); the stage always gives it.
  after(encoder: GPUCommandEncoder, target: GPUTexture, view?: GPUTextureView): void {
    if (!this.armed) return;
    this.armed = false;
    this.encode(encoder, target, this.gamut, this.top, view ?? null);
    this.slot = this.ring.copyFrom(encoder, this.result);
  }

  submitted(): void {
    if (this.slot) { this.ring.collect(this.slot); this.slot = null; }
    /*
      Unpacked once per reading that lands, not once per frame. The ring
      hands back one ArrayBuffer for its life, overwritten in place as each
      copy lands, and `landed` rises with each; a frame whose copy is still
      in flight (most of them: a readback is a frame or two behind) has
      nothing new to read, and the old code made a Float32Array over the same
      bytes and summed the same 64 tiles again. The view is made once and
      remade only if the ring ever hands back another buffer.
    */
    const latest = this.ring.latest;
    if (latest) {
      const landed = this.ring.landed;
      if (latest !== this.latestBytes) { this.latestBytes = latest; this.latestView = new Float32Array(latest); this.unpackedLanded = -1; }
      if (landed !== this.unpackedLanded && this.latestView) {
        this.unpackedLanded = landed;
        const lum = WebGPUFrameProbe.unpack(this.latestView, this.tileStore);
        if (lum !== null) { this.lum = lum; this.hasTiles = true; }
      }
    }
  }

  /** The most recent delivered mean luminance, or null before the first read lands. */
  get luminance(): number | null { return this.lum; }

  /** The most recent delivered 8×8 tiles' linear sums and pixel counts, or null before the first read lands. */
  get tiles(): FlashGuardTiles | null { return this.hasTiles ? this.tileStore : null; }

  /**
   * The same measurement, waited for, and the tiles copied into `into` when
   * it is given. A stall: for the harness's check of the reduction, never
   * the render loop.
   */
  async measureNow(frame: GPUTexture, gamut = 0, top = 1, into: FlashGuardTiles | null = null): Promise<number> {
    const bytes = PROBE_GROUPS * RESULT_BYTES;
    const encoder = this.device.createCommandEncoder({ label: 'probe now' });
    this.encode(encoder, frame, gamut, top);
    const read = this.device.createBuffer({
      size: bytes, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ,
    });
    encoder.copyBufferToBuffer(this.result, 0, read, 0, bytes);
    this.device.queue.submit([encoder.finish()]);
    await read.mapAsync(GPUMapMode.READ);
    const lum = WebGPUFrameProbe.unpack(new Float32Array(read.getMappedRange()), into);
    read.unmap();
    read.destroy();
    return lum ?? 0;
  }

  /**
   * A painter for the self-test: white rectangles on black, whose mean the
   * caller knows by construction. Which way up a rectangle is put does not
   * matter to a mean over the whole frame, so the rectangles are taken in the
   * pixel coordinates the scissor uses — from the top — and the answer is the
   * same either way.
   */
  painter(format: GPUTextureFormat, rects: [number, number, number, number][]) {
    // Named by its format: the target is the caller's, and a painter asked
    // for a second format would otherwise draw with the first one's pipeline
    // — wrong even before the cache was shared, and now it outlives the probe.
    const pipeline = this.pipelines.renderPipeline(`solid ${format}`, (module) => ({
      layout: 'auto' as const,
      vertex: { module: module(SOLID_WGSL), entryPoint: 'vs' },
      fragment: { module: module(SOLID_WGSL), entryPoint: 'fs', targets: [{ format }] },
      primitive: { topology: 'triangle-list' as GPUPrimitiveTopology },
    }));
    return (encoder: GPUCommandEncoder, target: GPUTextureView): boolean => {
      if (!pipeline) return false;
      const pass = encoder.beginRenderPass({
        label: 'probe self-test',
        colorAttachments: [{ view: target, loadOp: 'clear', storeOp: 'store', clearValue: { r: 0, g: 0, b: 0, a: 1 } }],
      });
      pass.setPipeline(pipeline);
      for (const [x, y, w, h] of rects) {
        if (w <= 0 || h <= 0) continue;
        pass.setScissorRect(x, y, w, h);
        pass.draw(3);
      }
      pass.end();
      // It always paints: the clear is the picture when there are no rects.
      return true;
    };
  }

  dispose(): void {
    this.disposer.dispose();
    this.lum = null;
    this.hasTiles = false;
  }
}

/**
 * The air field (H6 · A, docs/bubbles-plan.md).
 *
 * `bubbles.ts` stays exactly as it is — it keeps the list, and does the
 * stretch, wobble, merge, split and pop. What changes is where that list
 * lands: it used to go to the compositor as forty uniforms and be drawn
 * *over* the plate, and now it is stamped into a field the solver carries,
 * so the dye can be taken out of where the air is.
 *
 * A render pass with instanced discs rather than a compute pass looping over
 * the list per cell, for the same reason the particle splat is one: the cost
 * is the area the discs cover rather than cells times bubbles. The forty-cap
 * exists because a per-pixel loop over forty was already as much as the
 * compositor could afford; this is what makes hundreds possible later.
 *
 * The blend is `max`, not `add`. Two overlapping bubbles do not make a cell
 * twice as empty — 1 already means no liquid at all — so the field saturates
 * the way the thing it describes does.
 */

import { hypot } from '../lib/hypot';
import { AIR_BOIL_WGSL, AIR_LOOK_SPAN, AIR_SPLAT_WGSL } from './wgsl/air';
import { AIR_GEO_NBR_VEC4S, AIR_GEO_VEC4S } from './wgsl/bubbleShape';
import { airListRoom } from './wgsl/filmRing';
import type { Opening } from './opening';
import { Disposer, PipelineCache, type Prep, layoutFromWgsl, type RenderRecipe } from './kit';
import { groupOf, viewOf } from './groupCache';

/** x, y, radius (all as a fraction of the grid) and opacity. */
const STRIDE = 4 * 4;
/** Floats and packed 10-bit neighbour slots per bubble in `airGeo`'s tail (PLAN 38g-2). */
const NBR_FLOATS = AIR_GEO_NBR_VEC4S * 4;
const MAX_NBRS = NBR_FLOATS * 2;
const NBR_PACK_BASE = 1024;

/** The bubbles as the field was last stamped from them (38h-15): interleaved disc (x, y, r, opacity) and rim (fingering, count, phase, film) pairs. `count` is how many it holds this frame. */
export type AirGeo = { readonly data: GPUBuffer; count: number };

/** The kept plate's own bubbles, copied out of the list for 8 s Undo (PLAN 38h-22c). */
export interface AirSnapshot {
  readonly count: number;
  readonly rho: number;
  readonly packed: Float32Array;
  readonly fingers: Float32Array;
  readonly shapes: Float32Array;
}

/**
 * The splat's pipeline, apart from the class so `WebGPUAir.prepare` builds
 * the very one the frame asks for (see the plate's recipes).
 */
function splatRecipe(device: GPUDevice): RenderRecipe {
  return (module) => ({
    label: 'air splat',
    layout: device.createPipelineLayout({
      label: 'air splat',
      /*
        Both stages: `layoutFromWgsl` gives every binding the one
        visibility it is handed, and the vertex shader reads the gap and
        the grid for the rim.

        (This was my first guess at why the field was empty, and it was
        wrong — the layout error in the console was a cascade from an
        invalid pipeline, not its cause. It is still the correct
        visibility, so it stays; the actual fault was the target format,
        see the field's texture in the constructor.)
      */
      bindGroupLayouts: [layoutFromWgsl(device, AIR_SPLAT_WGSL, 'air splat', GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT)],
    }),
    vertex: { module: module(AIR_SPLAT_WGSL), entryPoint: 'vs' },
    fragment: {
      module: module(AIR_SPLAT_WGSL),
      entryPoint: 'fs',
      targets: [{
        format: 'rgba16float' as GPUTextureFormat,
        blend: {
          color: { srcFactor: 'one', dstFactor: 'one', operation: 'max' },
          alpha: { srcFactor: 'one', dstFactor: 'one', operation: 'max' },
        },
      }],
    },
    primitive: { topology: 'triangle-strip' as GPUPrimitiveTopology },
  });
}

function boilRecipe(device: GPUDevice): RenderRecipe {
  return (module) => ({
    label: 'air boil',
    layout: device.createPipelineLayout({
      label: 'air boil',
      bindGroupLayouts: [device.createBindGroupLayout({
        label: 'air boil',
        entries: [{ binding: 0, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'unfilterable-float' } }],
      })],
    }),
    vertex: { module: module(AIR_BOIL_WGSL), entryPoint: 'vs' },
    fragment: {
      module: module(AIR_BOIL_WGSL),
      entryPoint: 'fs',
      targets: [{
        format: 'rgba16float' as GPUTextureFormat,
        blend: {
          color: { srcFactor: 'one', dstFactor: 'one', operation: 'max' },
          alpha: { srcFactor: 'one', dstFactor: 'one', operation: 'max' },
        },
      }],
    },
    primitive: { topology: 'triangle-list' as GPUPrimitiveTopology },
  });
}

export class WebGPUAir {
  private readonly disposer = new Disposer();
  private readonly pipelines: PipelineCache;
  private readonly buffer: GPUBuffer;
  /** Each disc's rim: fingering, finger count, finger phase, 0 (bubbles.ts, packedFinger). */
  private readonly fingers: GPUBuffer;
  /** Each disc's stretch: its long axis times how far past round it reaches, 0, 0 (bubbles.ts, packedShape). */
  private readonly shapes: GPUBuffer;
  private readonly uniform: GPUBuffer;
  /*
    Two fields, and the second is not a convenience.

    The liquid has to be pushed out of a bubble's way, and what does the
    pushing is how fast the air is *arriving* — a growing bubble displaces
    liquid, a popping one lets it back. That is a rate, so it needs the frame
    before this one to difference against. Kept here rather than derived,
    because the field is rebuilt from the list every frame and there is
    nowhere else the previous one survives.
  */
  private readonly fields: [GPUTexture, GPUTexture];
  /** The bubbles as the field was last stamped from them, for the plate. */
  readonly geo: AirGeo;
  private readonly cap: number;
  private readonly geoStaging: GPUBuffer;
  private readonly geoCpu: Float32Array;
  private readonly nbrIds: Int16Array;
  private readonly nbrOv: Float32Array;
  private readonly nbrCount: Uint8Array;
  private which = 0;
  private live = 0;
  /** The largest disc's radius in the list (its long half-axis if stretched), then in the field now and in the one before it (`widest`). */
  private wide = 0;
  private readonly wideIn = [0, 0];
  private clearLeft = 0;
  private boilTex: GPUTexture | null = null;
  /** The list as last handed over, for the coverage the source needs. */
  private packed = new Float32Array(0);
  private static readonly EMPTY_PACKED = new Float32Array(0);
  private readonly emptyFingers: Float32Array;
  private readonly uniformData = new ArrayBuffer(16);
  private readonly uniformU32 = new Uint32Array(this.uniformData, 0, 1);
  private readonly uniformF32 = new Float32Array(this.uniformData, 4, 3);
  private disposed = false;

  /**
   * Its splat built before the show opens where the look has bubbles in it,
   * and the boil's pass behind it always (Heat is 0 at opening). With Bubbles
   * at 0 the splat went unasked through Classic's first forty steps while the
   * opening waited for it (53-12d-4b); behind the show it is built long before
   * a hand brings Bubbles up, and a frame that finds it missing draws none.
   */
  static prepare(device: GPUDevice, open: Opening): Prep[] {
    const cache = PipelineCache.for(device, 'air');
    return [
      cache.renderPrep('air splat', splatRecipe(device), !open.bubbles),
      cache.renderPrep('air boil', boilRecipe(device), true),
    ];
  }

  constructor(private readonly device: GPUDevice, readonly grid: number, capacity: number) {
    this.emptyFingers = new Float32Array(Math.max(1, capacity) * 4);
    this.pipelines = PipelineCache.for(device, 'air');
    this.buffer = this.disposer.track(device.createBuffer({
      label: 'air discs',
      size: Math.max(1, capacity) * STRIDE,
      usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST | GPUBufferUsage.COPY_SRC,
    }));
    this.fingers = this.disposer.track(device.createBuffer({
      label: 'air fingers',
      size: Math.max(1, capacity) * STRIDE,
      usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST | GPUBufferUsage.COPY_SRC,
    }));
    this.shapes = this.disposer.track(device.createBuffer({
      label: 'air shapes',
      size: Math.max(1, capacity) * STRIDE,
      usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST | GPUBufferUsage.COPY_SRC,
    }));
    /*
      The list as the field was last stamped from it, for the plate to draw
      each bubble from its own disc (PLAN 38h-15, wgsl/bubbleShape.ts). A copy
      taken in the splat's own encoder, not the list as last handed over: a
      frame the solver does not step draws last step's field, and the list
      handed over since may have lost a bubble and moved every index after it.
    */
    if (capacity > AIR_LOOK_SPAN) throw new Error(`WebGPUAir: room for ${capacity} bubbles, and the field's index holds ${AIR_LOOK_SPAN}`);
    /*
      Room for more bubbles than there can be: the dye round each one (PLAN
      38h-16cf, wgsl/filmRing.ts) is laid by the plate where the discs of
      those would lie, and every reader finds the later parts from the length.
    */
    const cap = airListRoom(Math.max(1, capacity));
    this.cap = cap;
    // First 2 * cap vec4fs are interleaved [disc, rim] pairs; the tail holds
    // AIR_GEO_NBR_VEC4S * cap vec4fs of touching-neighbour indices (PLAN 38g-2)
    // and after them cap vec4fs of stretch (PLAN 38h-16ax),
    // so plateSurface.ts still indexes discs and rims untouched and the display
    // never loops over all 512 bubbles per pixel.
    this.geoCpu = new Float32Array(cap * AIR_GEO_VEC4S * 4);
    this.nbrIds = new Int16Array(cap * MAX_NBRS);
    this.nbrOv = new Float32Array(cap * MAX_NBRS);
    this.nbrCount = new Uint8Array(cap);
    this.geoStaging = this.disposer.track(device.createBuffer({
      label: 'air geo staging', size: cap * AIR_GEO_VEC4S * STRIDE,
      usage: GPUBufferUsage.COPY_SRC | GPUBufferUsage.COPY_DST,
    }));
    this.geo = {
      data: this.disposer.track(device.createBuffer({
        label: 'air geo stamped', size: cap * AIR_GEO_VEC4S * STRIDE,
        // Copied out of by bubbleCaustic.ts, which hands the plate the list and the bubbles' light as one buffer.
        usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST | GPUBufferUsage.COPY_SRC,
      })),
      count: 0,
    };
    this.uniform = this.disposer.track(device.createBuffer({
      label: 'air uniforms',
      size: 16,
      usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
    }));
    /*
      r16float, because **float32 is not blendable** and this pass blends.

      It was r32float first, on the reasoning that the exclusion multiplies
      the dye by `1 - a` so a coarse `a` would band in the thinnest dye. That
      reasoning was fine and the format was not available for it: WebGPU does
      not blend 32-bit float targets, and the whole pipeline was rejected —
      silently, as far as anything downstream could tell. Sixteen bits of
      float carry a 0-to-1 coverage with about three decimal places, which is
      finer than the dye it multiplies, and it costs half the memory.
    */
    /*
      And four channels of it: the coverage (r) the solver reads, and for the
      plate which bubble is there and where in it. Every bubble looked alike
      because the plate had only the coverage
      to draw from, and coverage is flat inside a bubble. Precisely: g and b
      are where in its bubble a texel is (weighted by the coverage), a its
      size, film age and number packed (see wgsl/air.ts).
    */
    const one = (n: string) => this.disposer.track(device.createTexture({
      label: n,
      size: [grid, grid],
      format: 'rgba16float',
      usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_SRC | GPUTextureUsage.COPY_DST,
    }));
    this.fields = [one('air a'), one('air b')];
  }

  /** The air as it is now. */
  get field(): GPUTexture { return this.fields[this.which]; }
  /** The air as it was last frame, for the rate the liquid is pushed at. */
  get prev(): GPUTexture { return this.fields[1 - this.which]; }

  /** Record `j` as a touching neighbour of `i`, replacing the shallowest overlap if full. */
  private addNbr(i: number, j: number, ov: number): void {
    const base = i * MAX_NBRS;
    const c = this.nbrCount[i];
    if (c < MAX_NBRS) {
      this.nbrIds[base + c] = j;
      this.nbrOv[base + c] = ov;
      this.nbrCount[i] = c + 1;
      return;
    }
    let minSlot = 0;
    let minOv = this.nbrOv[base];
    for (let s = 1; s < MAX_NBRS; s++) {
      if (this.nbrOv[base + s] < minOv) { minOv = this.nbrOv[base + s]; minSlot = s; }
    }
    if (ov > minOv) { this.nbrIds[base + minSlot] = j; this.nbrOv[base + minSlot] = ov; }
  }

  /**
   * The bubbles as the field should hold them, from `BubbleField.packed`
   * (x/N, y/N, r/N, share of its column). `count` is how many of them are
   * real, `rho` half the layer's gap as a fraction of the plate: what a pocket
   * packed as the whole column takes its shape from (pocketShare, wgsl/air.ts).
   */
  setBubbles(packed: Float32Array, count: number, rho: number, finger?: Float32Array, shape?: Float32Array): void {
    this.live = Math.max(0, Math.min(count, Math.floor(this.buffer.size / STRIDE)));
    this.packed = packed;
    this.wide = 0;
    for (let i = 0; i < this.live; i++) {
      const o = i * 4;
      if (packed[o + 3] <= 0) continue;
      // An ellipse reaches (1 + s) radii along its axis (stretchAt, wgsl/air.ts), and the donor solve has to reach as far.
      const long = shape && shape.length >= this.live * 4 ? 1 + hypot(shape[o], shape[o + 1]) : 1;
      this.wide = Math.max(this.wide, packed[o + 2] * long);
    }
    if (this.live > 0) {
      this.device.queue.writeBuffer(this.buffer, 0, packed, 0, this.live * 4);
      // Round when nobody says otherwise.
      const f = finger && finger.length >= this.live * 4 ? finger : this.emptyFingers;
      this.device.queue.writeBuffer(this.fingers, 0, f, 0, this.live * 4);
      const sh = shape && shape.length >= this.live * 4 ? shape : this.emptyFingers;
      this.device.queue.writeBuffer(this.shapes, 0, sh, 0, this.live * 4);
      // Find touching pairs (|R - Q| < D < R + Q) once on the CPU so the plate
      // shader reads only a bubble's neighbours instead of scanning the full list.
      this.nbrCount.fill(0, 0, this.live);
      for (let i = 0; i < this.live; i++) {
        const si = i * 4;
        const xi = packed[si], yi = packed[si + 1], ri = packed[si + 2], wi = packed[si + 3];
        if (ri <= 0 || wi <= 0) continue;
        for (let j = i + 1; j < this.live; j++) {
          const sj = j * 4;
          const rj = packed[sj + 2], wj = packed[sj + 3];
          if (rj <= 0 || wj <= 0) continue;
          const dx = packed[sj] - xi, dy = packed[sj + 1] - yi;
          const d2 = dx * dx + dy * dy;
          const sum = ri + rj, diff = Math.abs(ri - rj);
          if (d2 <= diff * diff || d2 >= sum * sum) continue;
          const ov = sum - Math.sqrt(d2);
          this.addNbr(i, j, ov);
          this.addNbr(j, i, ov);
        }
      }
      const nbrFloatBase = this.cap * 8;
      const shapeFloatBase = this.cap * (AIR_GEO_VEC4S - 1) * 4;
      for (let i = 0; i < this.live; i++) {
        const dst = i * 8, src = i * 4;
        this.geoCpu[dst] = packed[src]; this.geoCpu[dst + 1] = packed[src + 1];
        this.geoCpu[dst + 2] = packed[src + 2]; this.geoCpu[dst + 3] = packed[src + 3];
        this.geoCpu[dst + 4] = f[src]; this.geoCpu[dst + 5] = f[src + 1];
        this.geoCpu[dst + 6] = f[src + 2]; this.geoCpu[dst + 7] = f[src + 3];
        const sBase = shapeFloatBase + src;
        this.geoCpu[sBase] = sh[src]; this.geoCpu[sBase + 1] = sh[src + 1];
        const nBase = nbrFloatBase + i * NBR_FLOATS;
        const idBase = i * MAX_NBRS;
        const c = this.nbrCount[i];
        for (let w = 0; w < NBR_FLOATS; w++) {
          const s0 = w * 2, s1 = s0 + 1;
          const lo = s0 < c ? this.nbrIds[idBase + s0] + 1 : 0;
          const hi = s1 < c ? this.nbrIds[idBase + s1] + 1 : 0;
          this.geoCpu[nBase + w] = lo + hi * NBR_PACK_BASE;
        }
      }
      this.device.queue.writeBuffer(this.geoStaging, 0, this.geoCpu, 0, this.live * 8);
      this.device.queue.writeBuffer(this.geoStaging, this.cap * 2 * STRIDE, this.geoCpu, nbrFloatBase, this.live * NBR_FLOATS);
      this.device.queue.writeBuffer(this.geoStaging, shapeFloatBase * 4, this.geoCpu, shapeFloatBase, this.live * 4);
    }
    if (this.any) this.clearLeft = 2;
    this.uniformU32[0] = this.live;
    this.uniformF32[0] = rho;
    this.uniformF32[1] = this.grid;
    this.uniformF32[2] = 0;
    this.device.queue.writeBuffer(this.uniform, 0, this.uniformData);
  }

  /** Whether anything would be drawn — the caller skips the exclusion without it. */
  get any(): boolean { return this.live > 0 || this.boilTex !== null; }

  /**
   * Whether this step is the one the last of the air left on: nothing is
   * live, and `splat` has cleared the current field but not yet the one
   * before it. That step still has liquid to put back where the air was
   * (`airExclude`, wgsl/fluid/gap.ts), which `any` alone would skip: the
   * last bubble on the plate would pop and leave its hole empty. Read after
   * `splat`, as the solver's stages are.
   */
  get leaving(): boolean { return !this.any && this.clearLeft === 1; }

  /**
   * The largest bubble's radius (a fraction of the grid) in either air field,
   * this step's or the last one's: a bubble that has just popped is still in
   * the one before, and the liquid closing over it crosses its whole width.
   * The boil's vapour comes as a texture and has no radii to count.
   */
  get widest(): number { return Math.max(this.wideIn[0], this.wideIn[1]); }

  /** Whether `splat` must run this step (active air, or clearing both targets after the last bubble popped). */
  get needsSplat(): boolean { return this.any || this.clearLeft > 0; }

  /** Attach or clear the plate's boiling vapour fraction texture (`rg32float`, PLAN §36e-2). */
  setBoilAlpha(tex: GPUTexture | null): void {
    this.boilTex = tex;
    if (tex) this.clearLeft = 2;
  }

  /**
   * What fraction of the plate is air, from the list rather than the field.
   *
   * The source the projection solves has to average to zero over the plate,
   * or there is no solution to find — the same Neumann condition the pressure
   * self-test exists to keep. A sustained push inside every bubble is not
   * zero-mean on its own, so the mean is subtracted, and it is cheaper to add
   * up the discs here than to reduce the field on the GPU.
   */
  get coverage(): number {
    let a = 0;
    for (let i = 0; i < this.live; i++) {
      const r = this.packed[i * 4 + 2];
      a += Math.PI * r * r * this.packed[i * 4 + 3];
    }
    return Math.min(1, a);
  }

  /**
   * Stamp the list into the field.
   *
   * Always run, even with nothing live, because the load op is what clears
   * the field: skipping it would leave the last frame's air in place and the
   * dye would stay missing under a bubble that had popped.
   */
  splat(enc: GPUCommandEncoder, timing?: (label: string) => GPURenderPassTimestampWrites | undefined): void {
    const pipeline = this.pipelines.renderPipeline('air splat', splatRecipe(this.device));
    if (this.any) this.clearLeft = 2;
    else if (this.clearLeft > 0) this.clearLeft--;

    // Into the one that is not current, which then becomes current: what was
    // there is last frame's air, which is what the push differences against.
    this.which = 1 - this.which;
    this.wideIn[this.which] = this.wide;
    this.geo.count = this.live;
    if (this.live > 0) {
      enc.copyBufferToBuffer(this.geoStaging, 0, this.geo.data, 0, this.live * 2 * STRIDE);
      const nbrOff = this.cap * 2 * STRIDE;
      enc.copyBufferToBuffer(this.geoStaging, nbrOff, this.geo.data, nbrOff, this.live * AIR_GEO_NBR_VEC4S * STRIDE);
      const shapeOff = this.cap * (AIR_GEO_VEC4S - 1) * STRIDE;
      enc.copyBufferToBuffer(this.geoStaging, shapeOff, this.geo.data, shapeOff, this.live * STRIDE);
    }
    const pass = enc.beginRenderPass({
      label: 'air splat',
      colorAttachments: [{
        view: viewOf(this.field),
        loadOp: 'clear',
        storeOp: 'store',
        clearValue: { r: 0, g: 0, b: 0, a: 0 },
      }],
      timestampWrites: timing?.('air splat'),
    });
    if (this.live > 0 && pipeline) {
      pass.setPipeline(pipeline);
      pass.setBindGroup(0, groupOf(this.device, pipeline, [this.uniform, this.buffer, this.fingers, this.shapes]));
      pass.draw(4, this.live);
    }
    if (this.boilTex) {
      const boilPipe = this.pipelines.renderPipeline('air boil', boilRecipe(this.device));
      if (boilPipe) {
        pass.setPipeline(boilPipe);
        pass.setBindGroup(0, groupOf(this.device, boilPipe, [this.boilTex]));
        pass.draw(3);
      }
    }
    pass.end();
  }

  /**
   * Copy the plate's live bubble list for Undo (PLAN 38h-22c), or null when
   * no bubbles are stamped on the plate. Read from `geoCpu` only when a
   * snapshot is taken, so a frame with no undo does no extra work.
   */
  snapshot(): AirSnapshot | null {
    const count = this.live;
    if (this.disposed || count <= 0 || this.geo.count <= 0) return null;
    const packed = new Float32Array(count * 4);
    const fingers = new Float32Array(count * 4);
    const shapes = new Float32Array(count * 4);
    const shapeFloatBase = this.cap * (AIR_GEO_VEC4S - 1) * 4;
    for (let i = 0; i < count; i++) {
      const pair = i * 8;
      const dst = i * 4;
      packed[dst] = this.geoCpu[pair];
      packed[dst + 1] = this.geoCpu[pair + 1];
      packed[dst + 2] = this.geoCpu[pair + 2];
      packed[dst + 3] = this.geoCpu[pair + 3];
      fingers[dst] = this.geoCpu[pair + 4];
      fingers[dst + 1] = this.geoCpu[pair + 5];
      fingers[dst + 2] = this.geoCpu[pair + 6];
      fingers[dst + 3] = this.geoCpu[pair + 7];
      const sBase = shapeFloatBase + dst;
      shapes[dst] = this.geoCpu[sBase];
      shapes[dst + 1] = this.geoCpu[sBase + 1];
    }
    return { count, rho: this.uniformF32[0], packed, fingers, shapes };
  }

  /**
   * Lay a kept plate's own bubbles into both air fields and `geo` so the
   * first step after Undo sees them as standing rather than arriving (PLAN
   * 38h-22c). Copies `snap.packed` so later callers cannot share the
   * snapshot's backing array.
   */
  restore(enc: GPUCommandEncoder, snap: AirSnapshot): void {
    if (snap.count <= 0) { this.clear(enc); return; }
    this.setBubbles(new Float32Array(snap.packed), snap.count, snap.rho, snap.fingers, snap.shapes);
    this.splat(enc);
    enc.copyTextureToTexture({ texture: this.field }, { texture: this.prev }, [this.grid, this.grid]);
    this.wideIn[1 - this.which] = this.wide;
  }

  /** Forget any bubbles that stood on the undone plate, leaving `boilTex` as the caller set it. */
  clear(enc: GPUCommandEncoder): void {
    this.live = 0;
    this.wide = 0;
    this.wideIn[0] = 0;
    this.wideIn[1] = 0;
    this.geo.count = 0;
    this.packed = WebGPUAir.EMPTY_PACKED;
    this.clearLeft = this.boilTex ? 2 : 0;
    this.uniformU32[0] = 0;
    this.device.queue.writeBuffer(this.uniform, 0, this.uniformData);
    for (const tex of this.fields) {
      const pass = enc.beginRenderPass({
        label: 'air clear',
        colorAttachments: [{
          view: viewOf(tex),
          loadOp: 'clear',
          storeOp: 'store',
          clearValue: { r: 0, g: 0, b: 0, a: 0 },
        }],
      });
      pass.end();
    }
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.disposer.dispose();
  }
}

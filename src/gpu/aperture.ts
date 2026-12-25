/**
 * Aperture PSF runner owned by `PlateGlint` (PLAN 47d-2).
 *
 * Allocates the four half-float textures (`spec`, `workA`, `workB`, `accum`)
 * only while the lens pass runs and releases them as soon as it shuts off.
 * Each subpass gets its own tiny uniform buffer so writes queued before
 * `encoder.finish()` never clobber an earlier pass inside the same frame.
 */

import { Disposer, PipelineCache, type Prep, layoutFromWgsl, type RenderRecipe } from './kit';
import { groupOf, viewOf } from './groupCache';
import {
  APERTURE_DISC_STEP_WGSL,
  APERTURE_PREP_WGSL,
  APERTURE_SIDE_WGSL,
  APERTURE_STAR_STEP_WGSL,
} from './wgsl/aperture';
import {
  STAR_AXES,
  STAR_KSIG,
  STAR_LEVELS,
  STAR_STEPS,
  computeStarWeights,
} from '../lib/aperture';
import { IRIS_TURN } from '../lib/glint';

const FORMAT: GPUTextureFormat = 'rgba16float';
const ADD: GPUBlendState = {
  color: { srcFactor: 'one', dstFactor: 'one', operation: 'add' },
  alpha: { srcFactor: 'one', dstFactor: 'one', operation: 'add' },
};
const ADD_MAX_ALPHA: GPUBlendState = {
  color: { srcFactor: 'one', dstFactor: 'one', operation: 'add' },
  alpha: { srcFactor: 'one', dstFactor: 'one', operation: 'max' },
};

const SIDE_NAME = 'aperture side';
const PREP_NAME = 'aperture prep';
const STAR_NAME = 'aperture star';
const DISC_A_NAME = 'aperture disc A';
const DISC_B_NAME = 'aperture disc B';

function sideRecipe(device: GPUDevice): RenderRecipe {
  return (module) => ({
    label: SIDE_NAME,
    layout: device.createPipelineLayout({ bindGroupLayouts: [layoutFromWgsl(device, APERTURE_SIDE_WGSL, SIDE_NAME, GPUShaderStage.FRAGMENT)] }),
    vertex: { module: module(APERTURE_SIDE_WGSL), entryPoint: 'vs' },
    fragment: { module: module(APERTURE_SIDE_WGSL), entryPoint: 'fs', targets: [{ format: FORMAT, blend: ADD_MAX_ALPHA }] },
    primitive: { topology: 'triangle-list' as GPUPrimitiveTopology },
  });
}

function prepRecipe(device: GPUDevice): RenderRecipe {
  return (module) => ({
    label: PREP_NAME,
    layout: device.createPipelineLayout({ bindGroupLayouts: [layoutFromWgsl(device, APERTURE_PREP_WGSL, PREP_NAME, GPUShaderStage.FRAGMENT)] }),
    vertex: { module: module(APERTURE_PREP_WGSL), entryPoint: 'vs' },
    fragment: { module: module(APERTURE_PREP_WGSL), entryPoint: 'fs', targets: [{ format: FORMAT }] },
    primitive: { topology: 'triangle-list' as GPUPrimitiveTopology },
  });
}

function starRecipe(device: GPUDevice): RenderRecipe {
  return (module) => ({
    label: STAR_NAME,
    layout: device.createPipelineLayout({ bindGroupLayouts: [layoutFromWgsl(device, APERTURE_STAR_STEP_WGSL, STAR_NAME, GPUShaderStage.FRAGMENT)] }),
    vertex: { module: module(APERTURE_STAR_STEP_WGSL), entryPoint: 'vs' },
    fragment: {
      module: module(APERTURE_STAR_STEP_WGSL),
      entryPoint: 'fs',
      targets: [{ format: FORMAT }, { format: FORMAT, blend: ADD }],
    },
    primitive: { topology: 'triangle-list' as GPUPrimitiveTopology },
  });
}

function discRecipe(device: GPUDevice, add: boolean): RenderRecipe {
  const label = add ? DISC_B_NAME : DISC_A_NAME;
  return (module) => ({
    label,
    layout: device.createPipelineLayout({ bindGroupLayouts: [layoutFromWgsl(device, APERTURE_DISC_STEP_WGSL, label, GPUShaderStage.FRAGMENT)] }),
    vertex: { module: module(APERTURE_DISC_STEP_WGSL), entryPoint: 'vs' },
    fragment: { module: module(APERTURE_DISC_STEP_WGSL), entryPoint: 'fs', targets: [{ format: FORMAT, ...(add ? { blend: ADD } : {}) }] },
    primitive: { topology: 'triangle-list' as GPUPrimitiveTopology },
  });
}

/** Max subpasses that write their own uniform buffers: 3 axes * 7 levels = 21 star, 2 hex * 3 dirs * 2 subpasses = 12 disc. */
const MAX_STAR_SLOTS = STAR_AXES * STAR_LEVELS;
const MAX_DISC_SLOTS = 2 * 3 * 2;

export class PlateAperture {
  private spec: GPUTexture | null = null;
  private workA: GPUTexture | null = null;
  private workB: GPUTexture | null = null;
  private accum: GPUTexture | null = null;
  private size = [0, 0];

  private readonly prepBuf: GPUBuffer;
  private readonly prepData = new Float32Array(8);
  private readonly starBufs: GPUBuffer[] = [];
  private readonly starData = new Float32Array(12);
  private readonly discBufs: GPUBuffer[] = [];
  private readonly discData = new Float32Array(12);

  static prepare(cache: PipelineCache, device: GPUDevice): Prep[] {
    return [
      cache.renderPrep(SIDE_NAME, sideRecipe(device), true),
      cache.renderPrep(PREP_NAME, prepRecipe(device), true),
      cache.renderPrep(STAR_NAME, starRecipe(device), true),
      cache.renderPrep(DISC_A_NAME, discRecipe(device, false), true),
      cache.renderPrep(DISC_B_NAME, discRecipe(device, true), true),
    ];
  }

  constructor(private readonly device: GPUDevice, private readonly pipelines: PipelineCache, private readonly disposer: Disposer) {
    this.prepBuf = disposer.track(device.createBuffer({ label: 'aperture prep args', size: 32, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST }));
    for (let i = 0; i < MAX_STAR_SLOTS; i++) {
      this.starBufs.push(disposer.track(device.createBuffer({ label: 'aperture star args', size: 48, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST })));
    }
    for (let i = 0; i < MAX_DISC_SLOTS; i++) {
      this.discBufs.push(disposer.track(device.createBuffer({ label: 'aperture disc args', size: 48, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST })));
    }
  }

  ready(): boolean {
    if (this.pipelines.isBehind) {
      return this.pipelines.hasRender(SIDE_NAME)
        && this.pipelines.hasRender(PREP_NAME)
        && this.pipelines.hasRender(STAR_NAME)
        && this.pipelines.hasRender(DISC_A_NAME)
        && this.pipelines.hasRender(DISC_B_NAME);
    }
    return !!this.pipelines.renderPipeline(SIDE_NAME, sideRecipe(this.device))
      && !!this.pipelines.renderPipeline(PREP_NAME, prepRecipe(this.device))
      && !!this.pipelines.renderPipeline(STAR_NAME, starRecipe(this.device))
      && !!this.pipelines.renderPipeline(DISC_A_NAME, discRecipe(this.device, false))
      && !!this.pipelines.renderPipeline(DISC_B_NAME, discRecipe(this.device, true));
  }

  private alloc(label: string, width: number, height: number): GPUTexture {
    return this.disposer.track(this.device.createTexture({
      label, size: [width, height], format: FORMAT,
      usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING,
    }));
  }

  specView(width: number, height: number): GPUTextureView {
    if (!this.spec || this.size[0] !== width || this.size[1] !== height) {
      this.release();
      this.size = [width, height];
      this.spec = this.alloc('aperture spec', width, height);
    }
    return viewOf(this.spec);
  }

  private ensureWork(): boolean {
    if (!this.spec) return false;
    const [w, h] = this.size;
    this.workA ??= this.alloc('aperture work A', w, h);
    this.workB ??= this.alloc('aperture work B', w, h);
    this.accum ??= this.alloc('aperture accum', w, h);
    return true;
  }

  get holding(): boolean { return !!(this.spec || this.workA || this.workB || this.accum); }

  release(): void {
    for (const t of [this.spec, this.workA, this.workB, this.accum]) if (t) this.disposer.release(t);
    this.spec = null;
    this.workA = null;
    this.workB = null;
    this.accum = null;
    this.size = [0, 0];
  }

  /**
   * Convolve `spec` (plus the side lamp's specular wall reflection when
   * `sideLight > 0`) with the camera lens's real aperture disc and 6-blade
   * diffraction star. Returns `accum`, or null when unavailable.
   */
  run(
    encoder: GPUCommandEncoder,
    uniforms: GPUBuffer,
    sampler: GPUSampler,
    aux: GPUTexture,
    sideLight: number,
    projectorFocus: number,
    lensStop: number,
    zoom: number,
    width: number,
    height: number,
  ): GPUTexture | null {
    if (!this.ensureWork() || !this.spec || !this.workA || !this.workB || !this.accum) return null;
    const sidePipe = this.pipelines.renderPipeline(SIDE_NAME, sideRecipe(this.device));
    const prepPipe = this.pipelines.renderPipeline(PREP_NAME, prepRecipe(this.device));
    const starPipe = this.pipelines.renderPipeline(STAR_NAME, starRecipe(this.device));
    const discAPipe = this.pipelines.renderPipeline(DISC_A_NAME, discRecipe(this.device, false));
    const discBPipe = this.pipelines.renderPipeline(DISC_B_NAME, discRecipe(this.device, true));
    if (!sidePipe || !prepPipe || !starPipe || !discAPipe || !discBPipe) return null;

    if (sideLight > 0) {
      const rp = encoder.beginRenderPass({
        label: SIDE_NAME,
        colorAttachments: [{ view: viewOf(this.spec), loadOp: 'load', storeOp: 'store' }],
      });
      rp.setPipeline(sidePipe);
      rp.setBindGroup(0, groupOf(this.device, sidePipe, [uniforms, sampler, aux]));
      rp.draw(6);
      rp.end();
    }

    const maxRes = Math.max(width, height);
    const sw = computeStarWeights(projectorFocus, lensStop, zoom, maxRes);
    const runDisc = sw.discRadiusPx >= 0.5;

    this.prepData[0] = sw.core[0];
    this.prepData[1] = sw.core[1];
    this.prepData[2] = sw.core[2];
    this.prepData[3] = runDisc ? 1 : 0;
    this.prepData[4] = projectorFocus;
    this.prepData[5] = lensStop;
    this.prepData[6] = zoom;
    this.prepData[7] = maxRes;
    this.device.queue.writeBuffer(this.prepBuf, 0, this.prepData);
    {
      const rp = encoder.beginRenderPass({
        label: PREP_NAME,
        colorAttachments: [{ view: viewOf(this.accum), loadOp: 'clear', storeOp: 'store', clearValue: { r: 0, g: 0, b: 0, a: 0 } }],
      });
      rp.setPipeline(prepPipe);
      rp.setBindGroup(0, groupOf(this.device, prepPipe, [this.prepBuf, this.spec]));
      rp.draw(6);
      rp.end();
    }

    // 6-blade chromatic diffraction star: 3 opposite spike axes, 7-level 1D Cauchy cascade.
    let lastLevel = -1;
    for (let l = 0; l < STAR_LEVELS; l++) {
      const w = sw.levels[l];
      if (Math.max(w[0], w[1], w[2]) >= 1e-5) lastLevel = l;
    }
    let starSlot = 0;
    for (let axis = 0; axis < STAR_AXES && lastLevel >= 0; axis++) {
      const ang = IRIS_TURN + Math.PI / (STAR_AXES * 2) + axis * (Math.PI / STAR_AXES);
      const dx = Math.cos(ang);
      const dy = Math.sin(ang);
      let src: GPUTexture = this.spec;
      let dst: GPUTexture = this.workA;
      for (let l = 0; l <= lastLevel; l++) {
        const w = sw.levels[l];
        const step = l === 0 ? 1 : STAR_STEPS[l - 1];
        const ks = l === 0 ? 0.8 : STAR_KSIG[l - 1];
        const buf = this.starBufs[starSlot++];
        this.starData[0] = dx;
        this.starData[1] = dy;
        this.starData[2] = step;
        this.starData[3] = ks;
        this.starData[4] = w[0];
        this.starData[5] = w[1];
        this.starData[6] = w[2];
        this.starData[7] = l === 0 ? 1 : 0;
        this.starData[8] = projectorFocus;
        this.starData[9] = lensStop;
        this.starData[10] = zoom;
        this.starData[11] = maxRes;
        this.device.queue.writeBuffer(buf, 0, this.starData);

        const rp = encoder.beginRenderPass({
          label: `${STAR_NAME} ${axis}.${l}`,
          colorAttachments: [
            { view: viewOf(dst), loadOp: 'clear', storeOp: 'store', clearValue: { r: 0, g: 0, b: 0, a: 0 } },
            { view: viewOf(this.accum), loadOp: 'load', storeOp: 'store' },
          ],
        });
        rp.setPipeline(starPipe);
        rp.setBindGroup(0, groupOf(this.device, starPipe, [buf, sampler, src]));
        rp.draw(6);
        rp.end();

        src = dst;
        dst = src === this.workA ? this.workB : this.workA;
      }
    }

    // Flat hexagon bokeh disc (3-rhombi decomposition), blended with a 30°-rotated second hexagon wide open.
    if (runDisc) {
      const specTex = this.spec;
      const workATex = this.workA;
      const accumTex = this.accum;
      let discSlot = 0;
      const runHex = (turn: number, hexWeight: number) => {
        for (let k = 0; k < 3; k++) {
          const a0 = turn + k * ((2 * Math.PI) / 3);
          const a1 = turn + ((k + 1) % 3) * ((2 * Math.PI) / 3);
          const bufA = this.discBufs[discSlot++];
          this.discData[0] = Math.cos(a0);
          this.discData[1] = Math.sin(a0);
          this.discData[2] = sw.discRadiusPx;
          this.discData[3] = 1;
          this.discData[4] = 1;
          this.discData[8] = projectorFocus;
          this.discData[9] = lensStop;
          this.discData[10] = zoom;
          this.discData[11] = maxRes;
          this.device.queue.writeBuffer(bufA, 0, this.discData);
          {
            const rp = encoder.beginRenderPass({
              label: `${DISC_A_NAME} ${k}`,
              colorAttachments: [{ view: viewOf(workATex), loadOp: 'clear', storeOp: 'store', clearValue: { r: 0, g: 0, b: 0, a: 0 } }],
            });
            rp.setPipeline(discAPipe);
            rp.setBindGroup(0, groupOf(this.device, discAPipe, [bufA, sampler, specTex]));
            rp.draw(6);
            rp.end();
          }

          const bufB = this.discBufs[discSlot++];
          this.discData[0] = Math.cos(a1);
          this.discData[1] = Math.sin(a1);
          this.discData[2] = sw.discRadiusPx;
          this.discData[3] = hexWeight / 3;
          this.discData[4] = 0;
          this.discData[8] = projectorFocus;
          this.discData[9] = lensStop;
          this.discData[10] = zoom;
          this.discData[11] = maxRes;
          this.device.queue.writeBuffer(bufB, 0, this.discData);
          {
            const rp = encoder.beginRenderPass({
              label: `${DISC_B_NAME} ${k}`,
              colorAttachments: [{ view: viewOf(accumTex), loadOp: 'load', storeOp: 'store' }],
            });
            rp.setPipeline(discBPipe);
            rp.setBindGroup(0, groupOf(this.device, discBPipe, [bufB, sampler, workATex]));
            rp.draw(6);
            rp.end();
          }
        }
      };
      if (sw.blades >= 0.999) {
        runHex(IRIS_TURN, 1);
      } else {
        runHex(IRIS_TURN, 0.5 + 0.5 * sw.blades);
        runHex(IRIS_TURN + Math.PI / 6, 0.5 * (1 - sw.blades));
      }
    }

    return this.accum;
  }
}

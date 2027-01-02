/**
 * Full-resolution detail restore pass for half-size Physics Lenses (PLAN 34a-rev-5).
 *
 * When the picture is wider than 1920 pixels, a built-in Physics Lens is shaded
 * at half the width and height while keeping `U.res` at the full size and
 * keeping its own wet/dry mix and `prevFrame` at half size. Keeping the mix
 * inside the lens is required because lenses with feedback expect the plate
 * mixed into the frame they remember (Star in a Jar drifted 7.7 of 255 without
 * it, while it was still a formula with a frame of its own; the lenses rebuilt
 * on the liquid keep none). The cost is that the plate portion carried back from the half-size
 * lens has been softened once by bilinear sampling at half resolution.
 *
 * This pass puts the plate's fine detail back at full resolution:
 *
 *   out = lens + (1 - mix) * (plate - plateAsTheLensSawIt)
 *
 * Both `lens` and `plateAsTheLensSawIt` are reconstructed from the exact same
 * four half-size texel centres with the exact same bilinear weights, using
 * the lens pass's own clamp-to-edge linear sampler so `plateAsTheLensSawIt`
 * matches what the lens shader sampled when reading `plateTex` at each of
 * those four half-size pixels. Wherever the lens is constant across those
 * four pixels, the softened plate cancels out and the full-resolution plate
 * detail comes back intact (a one-pixel checkerboard keeps its contrast).
 *
 * For a rebuilt lens (`wgsl/lenses/`) drawn over a plate under Classic light,
 * the lens mixes in linear light (power 2.2 in, 1/2.2 out, as `oobleck.ts`
 * does); this pass performs the restore sum in the same light space so the
 * linear-light residual cancels cleanly. The sum is clamped at zero so fine
 * high-contrast differences never go negative.
 *
 * Separate label (`cartridge mix`) so `npm run lenspass` and the profiler see
 * the lens's own pass (`cartridge`) at half size and this composite separately.
 */
import { Disposer, PipelineCache, layoutFromWgsl, type PassTiming, type Prep, type RenderRecipe } from './kit';
import { groupOf, viewOf } from './groupCache';

const LENS_MIX_SCOPE = 'lensMix';

const LENS_MIX_WGSL = /* wgsl */ `
override FLIP_Y: f32 = 1.0;

struct LensMixUniforms {
  mixAmount: f32,
  inLight: f32,
  _pad0: f32,
  _pad1: f32,
};

@group(0) @binding(0) var<uniform> U: LensMixUniforms;
@group(0) @binding(1) var samp: sampler;
@group(0) @binding(2) var plateTex: texture_2d<f32>;
@group(0) @binding(3) var lensTex: texture_2d<f32>;

struct VsOut {
  @builtin(position) pos: vec4f,
  @location(0) uv: vec2f,
};

@vertex fn vs(@builtin(vertex_index) i: u32) -> VsOut {
  var pts = array<vec2f, 6>(
    vec2f(-1.0, -1.0), vec2f(1.0, -1.0), vec2f(-1.0, 1.0),
    vec2f(-1.0,  1.0), vec2f(1.0, -1.0), vec2f( 1.0, 1.0),
  );
  let p = pts[i];
  var out: VsOut;
  out.pos = vec4f(p.x, p.y * FLIP_Y, 0.0, 1.0);
  out.uv = vec2f(p.x * 0.5 + 0.5, p.y * 0.5 + 0.5);
  return out;
}

fn toLight(c: vec3f) -> vec3f {
  return pow(max(c, vec3f(0.0)), vec3f(2.2));
}

fn toDisplay(l: vec3f) -> vec3f {
  return pow(max(l, vec3f(0.0)), vec3f(1.0 / 2.2));
}

@fragment fn fs(in: VsOut) -> @location(0) vec4f {
  let halfDims = textureDimensions(lensTex);
  let halfF = vec2f(halfDims);
  let hi = vec2i(halfDims) - vec2i(1);

  // Locate the same four half-size texels and bilinear weights that linear
  // upsampling of lensTex uses, so lens and plateAsTheLensSawIt share the
  // exact same filter kernel.
  let p = in.uv * halfF - 0.5;
  let p0 = floor(p);
  let f = p - p0;
  let i0 = vec2i(p0);
  let c00 = clamp(i0, vec2i(0), hi);
  let c10 = clamp(i0 + vec2i(1, 0), vec2i(0), hi);
  let c01 = clamp(i0 + vec2i(0, 1), vec2i(0), hi);
  let c11 = clamp(i0 + vec2i(1, 1), vec2i(0), hi);

  let w00 = (1.0 - f.x) * (1.0 - f.y);
  let w10 = f.x * (1.0 - f.y);
  let w01 = (1.0 - f.x) * f.y;
  let w11 = f.x * f.y;

  let l00 = textureLoad(lensTex, c00, 0);
  let l10 = textureLoad(lensTex, c10, 0);
  let l01 = textureLoad(lensTex, c01, 0);
  let l11 = textureLoad(lensTex, c11, 0);
  let alpha = l00.a * w00 + l10.a * w10 + l01.a * w01 + l11.a * w11;

  // At full strength the lens keeps none of the plate directly; skipping the
  // five plate reads saves bandwidth and avoids reading a skipped plate pass.
  let keep = 1.0 - clamp(U.mixAmount, 0.0, 1.0);
  if (keep <= 0.0) {
    let lensUp = l00.rgb * w00 + l10.rgb * w10 + l01.rgb * w01 + l11.rgb * w11;
    return vec4f(max(lensUp, vec3f(0.0)), alpha);
  }

  let s00 = textureSampleLevel(plateTex, samp, (vec2f(c00) + 0.5) / halfF, 0.0).rgb;
  let s10 = textureSampleLevel(plateTex, samp, (vec2f(c10) + 0.5) / halfF, 0.0).rgb;
  let s01 = textureSampleLevel(plateTex, samp, (vec2f(c01) + 0.5) / halfF, 0.0).rgb;
  let s11 = textureSampleLevel(plateTex, samp, (vec2f(c11) + 0.5) / halfF, 0.0).rgb;

  let fullHi = vec2i(textureDimensions(plateTex)) - vec2i(1);
  let fullPx = clamp(vec2i(floor(in.pos.xy)), vec2i(0), fullHi);
  let plateC = textureLoad(plateTex, fullPx, 0).rgb;

  if (U.inLight > 0.5) {
    let lensL = toLight(l00.rgb) * w00 + toLight(l10.rgb) * w10 + toLight(l01.rgb) * w01 + toLight(l11.rgb) * w11;
    let seenL = toLight(s00) * w00 + toLight(s10) * w10 + toLight(s01) * w01 + toLight(s11) * w11;
    let sumL = max(lensL + keep * (toLight(plateC) - seenL), vec3f(0.0));
    return vec4f(toDisplay(sumL), alpha);
  }

  let lensUp = l00.rgb * w00 + l10.rgb * w10 + l01.rgb * w01 + l11.rgb * w11;
  let seenUp = s00 * w00 + s10 * w10 + s01 * w01 + s11 * w11;
  return vec4f(max(lensUp + keep * (plateC - seenUp), vec3f(0.0)), alpha);
}
`;

function lensMixRecipe(device: GPUDevice, picture: GPUTextureFormat): RenderRecipe {
  return (mod) => {
    const module = mod(LENS_MIX_WGSL);
    return {
      layout: device.createPipelineLayout({
        label: 'cartridge mix layout',
        bindGroupLayouts: [layoutFromWgsl(device, LENS_MIX_WGSL, 'cartridge mix', GPUShaderStage.FRAGMENT)],
      }),
      vertex: { module, entryPoint: 'vs', constants: { FLIP_Y: -1 } },
      fragment: { module, entryPoint: 'fs', targets: [{ format: picture }] },
      primitive: { topology: 'triangle-list' as GPUPrimitiveTopology },
    };
  };
}

export class WebGPULensMix {
  private readonly disposer = new Disposer();
  private readonly pipelines: PipelineCache;
  private readonly ubo: GPUBuffer;
  private readonly uniformScratch = new Float32Array(4);
  private lastMix = NaN;
  private lastInLight = -1;

  constructor(private readonly device: GPUDevice, private readonly pictureFormat: GPUTextureFormat) {
    this.pipelines = PipelineCache.for(device, LENS_MIX_SCOPE);
    this.ubo = this.disposer.track(device.createBuffer({
      label: 'cartridge mix uniforms',
      size: 16,
      usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
    }));
  }

  /**
   * Queue the detail-restore pipeline ahead of the show (called from
   * `WebGPUCartridgePass.prepare`) so a look opening on a built-in lens at 4K
   * does not compile this shader on its first frame.
   */
  static prepare(device: GPUDevice, picture: GPUTextureFormat, later: boolean): Prep[] {
    return [PipelineCache.for(device, LENS_MIX_SCOPE).renderPrep(`lensMix ${picture}`, lensMixRecipe(device, picture), later)];
  }

  private pipeline(): GPURenderPipeline | null {
    return this.pipelines.renderPipeline(`lensMix ${this.pictureFormat}`, lensMixRecipe(this.device, this.pictureFormat));
  }

  ready(): boolean {
    return !!this.pipeline();
  }

  draw(
    encoder: GPUCommandEncoder,
    samp: GPUSampler,
    plateTex: GPUTexture,
    lensTex: GPUTexture,
    dstTex: GPUTexture,
    mixAmount: number,
    inLight: boolean,
    timing?: PassTiming,
  ): boolean {
    const pipe = this.pipeline();
    if (!pipe) return false;
    const inLightFlag = inLight ? 1 : 0;
    if (mixAmount !== this.lastMix || inLightFlag !== this.lastInLight) {
      this.uniformScratch[0] = mixAmount;
      this.uniformScratch[1] = inLightFlag;
      this.device.queue.writeBuffer(this.ubo, 0, this.uniformScratch.buffer, this.uniformScratch.byteOffset, this.uniformScratch.byteLength);
      this.lastMix = mixAmount;
      this.lastInLight = inLightFlag;
    }
    const pass = encoder.beginRenderPass({
      label: 'cartridge mix',
      timestampWrites: timing?.('cartridge mix'),
      colorAttachments: [{
        view: viewOf(dstTex),
        loadOp: 'clear',
        storeOp: 'store',
        clearValue: { r: 0, g: 0, b: 0, a: 1 },
      }],
    });
    pass.setPipeline(pipe);
    pass.setBindGroup(0, groupOf(this.device, pipe, [this.ubo, samp, plateTex, lensTex]));
    pass.draw(6);
    pass.end();
    return true;
  }

  dispose(): void {
    this.disposer.dispose();
    this.lastMix = NaN;
    this.lastInLight = -1;
  }
}

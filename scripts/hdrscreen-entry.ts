// Bundled into a page by scripts/lab.mjs for `npm run hdrscreen` (PLAN 52-3):
// the finish's own text (FINISH_WGSL with PICTURE_OUT_WGSL, and the Physical
// path's functions) run in a small compute shader, so what the finish lays for
// an HDR, P3 screen can be read back exactly and held against the CPU's twin;
// and the stage itself, started on a canvas in this page, so the choice of
// canvas, its configuration and its read-back are the app's.
import './lab-entry';
import { PHYSICAL_WGSL, PHYSICAL_EXPOSURE, TONE_WHITE, toneCurve, toneCurveTo, toneKnee } from '../src/gpu/wgsl/physicalLight';
import { ditherHash } from '../src/gpu/wgsl/ditherHash';
import { FINISH_WGSL } from '../src/gpu/wgsl/plate';
import { WebGPUStage, halfPixels } from '../src/gpu/stage';
import { holdSdr, P3_FROM_SRGB, SCREEN_TOP_MAX } from '../src/lib/screenRange';

/*
  The struct stands in for a pass's uniforms: the fields the finish reads.
  The mark is off (markOn 0) and the dimmer at 1, so the finish is the curve,
  the screen's primaries and the dither, which the check takes off with the
  dither's CPU twin. tex2 reads the one texel of a blank mark.
*/
const KERNEL = /* wgsl */ `
struct Model { lightModel: f32, screenTop: f32, screenGamut: f32, dimmer: f32, markOn: f32, markBlend: f32, markRect: vec4f, markGrade: vec4f };
@group(0) @binding(0) var<storage, read> cases: array<vec4f>;
@group(0) @binding(1) var<storage, read_write> outs: array<vec4f>;
@group(0) @binding(2) var<uniform> U: Model;
@group(0) @binding(3) var markTex: texture_2d<f32>;
fn tex2(t: texture_2d<f32>, uv: vec2f) -> vec4f { return textureLoad(t, vec2i(0), 0); }
${PHYSICAL_WGSL}
${FINISH_WGSL}
@compute @workgroup_size(1)
fn main(@builtin(global_invocation_id) id: vec3u) {
  let i = id.x;
  let c = cases[i].xyz;
  let op = i32(cases[i].w + 0.5);
  // The pixel each case is finished at, so the dither is a known number.
  let fragGl = vec2f(f32(i % 64u) + 0.5, f32(i / 64u) + 0.5);
  var r = vec3f(0.0);
  if (op == 0) { r = toneCurveTo(c, U.screenTop); }
  if (op == 1) { r = shownOn(c, U.screenTop); }
  if (op == 2) { r = p3Display(c); }
  if (op == 3) { r = pictureOut(c, 1, vec2f(0.5), fragGl, markTex).rgb; }
  if (op == 4) { r = finishFrame(shownOf(c), vec2f(0.5), fragGl, markTex).rgb; }
  outs[i] = vec4f(r, 0.0);
}
`;

/** An 8x8 texture of `format` cleared to `colour`, read back as grabFrame reads a frame. */
async function readBack(device: GPUDevice, format: GPUTextureFormat, colour: [number, number, number]): Promise<number[]> {
  const half = format === 'rgba16float';
  const tex = device.createTexture({ size: [8, 8], format, usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_SRC });
  const row = 256;
  const buf = device.createBuffer({ size: row * 8, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
  const enc = device.createCommandEncoder();
  const pass = enc.beginRenderPass({ colorAttachments: [{ view: tex.createView(), loadOp: 'clear', storeOp: 'store', clearValue: { r: colour[0], g: colour[1], b: colour[2], a: 1 } }] });
  pass.end();
  enc.copyTextureToBuffer({ texture: tex }, { buffer: buf, bytesPerRow: row }, [8, 8]);
  device.queue.submit([enc.finish()]);
  await buf.mapAsync(GPUMapMode.READ);
  const padded = new Uint8Array(buf.getMappedRange().slice(0));
  buf.unmap(); buf.destroy(); tex.destroy();
  return Array.from((half ? halfPixels(padded, row, 8, 8) : padded).slice(0, 4));
}

let kernel: Promise<{ device: GPUDevice; pipeline: GPUComputePipeline; mark: GPUTexture }> | null = null;
const kernelOf = () => (kernel ??= (async () => {
  const adapter = await navigator.gpu.requestAdapter();
  const device = await adapter!.requestDevice();
  const module = device.createShaderModule({ code: KERNEL });
  const info = await module.getCompilationInfo();
  const errors = info.messages.filter((m) => m.type === 'error');
  if (errors.length) throw new Error(`kernel: ${errors.map((m) => `${m.lineNum}: ${m.message}`).join(' | ')}`);
  const mark = device.createTexture({ size: [1, 1], format: 'rgba8unorm', usage: GPUTextureUsage.TEXTURE_BINDING });
  return { device, pipeline: device.createComputePipeline({ layout: 'auto', compute: { module, entryPoint: 'main' } }), mark };
})());

(window as unknown as { screenFns: unknown }).screenFns = {
  constants: { TONE_WHITE, PHYSICAL_EXPOSURE, SCREEN_TOP_MAX, P3_FROM_SRGB },
  /** The CPU's twins, for the same cases: the curve toward a top at Light `light`, and the SDR curve. */
  twinTo(cases: number[][], light: number, top: number): number[][] { return cases.map((c) => toneCurveTo([c[0], c[1], c[2]], toneKnee(light), top)); },
  twin(cases: number[][], light: number): number[][] { return cases.map((c) => toneCurve([c[0], c[1], c[2]], toneKnee(light))); },
  /** The dither the finish adds at case i (the kernel's pixel), before the lit test: h(x, y) + h(x + 17, y + 6) - 1. */
  dither(n: number): number[] { return Array.from({ length: n }, (_, i) => ditherHash(i % 64, Math.floor(i / 64)) + ditherHash((i % 64) + 17, Math.floor(i / 64) + 6) - 1); },
  /** cases: [r, g, b, op] each, with the uniforms' lightModel, screenTop and screenGamut as given. Returns rgb each. */
  async run(cases: number[][], u: { lightModel: number; screenTop: number; screenGamut: number }): Promise<number[][]> {
    const { device, pipeline, mark } = await kernelOf();
    const n = cases.length;
    const data = new Float32Array(n * 4);
    cases.forEach((c, i) => data.set(c, i * 4));
    const inBuf = device.createBuffer({ size: data.byteLength, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST });
    device.queue.writeBuffer(inBuf, 0, data);
    const uBuf = device.createBuffer({ size: 64, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
    // lightModel, screenTop, screenGamut, dimmer 1, markOn 0, markBlend 0, then the mark's rect and grade (an identity grade).
    device.queue.writeBuffer(uBuf, 0, new Float32Array([u.lightModel, u.screenTop, u.screenGamut, 1, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 0]));
    const outBuf = device.createBuffer({ size: n * 16, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC });
    const read = device.createBuffer({ size: n * 16, usage: GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST });
    const bind = device.createBindGroup({ layout: pipeline.getBindGroupLayout(0), entries: [
      { binding: 0, resource: { buffer: inBuf } }, { binding: 1, resource: { buffer: outBuf } },
      { binding: 2, resource: { buffer: uBuf } }, { binding: 3, resource: mark.createView() },
    ] });
    const enc = device.createCommandEncoder();
    const pass = enc.beginComputePass();
    pass.setPipeline(pipeline); pass.setBindGroup(0, bind); pass.dispatchWorkgroups(n); pass.end();
    enc.copyBufferToBuffer(outBuf, 0, read, 0, n * 16);
    device.queue.submit([enc.finish()]);
    await read.mapAsync(GPUMapMode.READ);
    const f = new Float32Array(read.getMappedRange().slice(0));
    read.unmap();
    for (const b of [inBuf, uBuf, outBuf, read]) b.destroy();
    return cases.map((_, i) => [f[i * 4], f[i * 4 + 1], f[i * 4 + 2]]);
  },

  /**
   * The app's stage on a canvas in this page, with the page's address set to
   * `query` first (the probe reads `?screen=`), as the app starts it. Asked
   * how it would show a direct frame, a held one, one not direct and a
   * direct one again, each step saying what the canvas was configured as;
   * and a texture of its format cleared to `colour` read back through
   * grabFrame's conversion.
   */
  async stage(query: string, colour: [number, number, number]) {
    history.replaceState(null, '', `/${query}`);
    const canvas = document.createElement('canvas');
    canvas.width = 8; canvas.height = 8;
    document.body.appendChild(canvas);
    const s = await WebGPUStage.start(canvas);
    if (!('screen' in s)) return { failure: s };
    const conf = () => {
      const c = (s.context as GPUCanvasContext & { getConfiguration?: () => { format?: string; colorSpace?: string; toneMapping?: { mode?: string } } | null }).getConfiguration?.();
      return c ? { format: c.format, colorSpace: c.colorSpace, toneMapping: c.toneMapping?.mode ?? 'standard' } : null;
    };
    const steps: { asked: string; hdrNow: boolean; top: number; gamut: number; conf: unknown }[] = [];
    const ask = (asked: string, direct: boolean) => {
      s.screenFor(direct);
      steps.push({ asked, hdrNow: s.hdrNow, top: s.screenTop, gamut: s.screenGamut, conf: conf() });
    };
    const first = conf();
    ask('direct', true);
    /*
      The read-back of a texture of the stage's format cleared to `colour`,
      through grabFrame's own conversion, and no frame drawn into the canvas:
      a frame presented to a canvas in a headless SwiftShader takes the GPU's
      whole instance with it at the next map (any canvas, any format; the
      app's harnesses read theirs headed). So the conversion is held here,
      and the copy of the canvas itself on the Mac (docs/judging.md).
    */
    const pixel = await readBack((await kernelOf()).device, s.format, colour);
    holdSdr('hdrscreen', true);
    ask('direct, held by a copy', true);
    holdSdr('hdrscreen', false);
    ask('not direct', false);
    ask('direct again', true);
    const out = { screen: s.screen, format: s.format, first, steps, pixel };
    s.dispose();
    canvas.remove();
    history.replaceState(null, '', '/');
    return out;
  },
};

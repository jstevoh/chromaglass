// Bundled into a page by scripts/lab.mjs for `npm run hdr` (PLAN 52-2): the
// lab (window.lab, the real plate shader and the passes after it) plus the
// Physical path's own functions (wgsl/physicalLight.ts) run in a small
// compute shader, so what each returns can be read back exactly and held
// against the CPU's twin.
import './lab-entry';
import { PHYSICAL_WGSL, TONE_KNEE, TONE_WHITE, PHYSICAL_EXPOSURE, toneCurve, toneKnee, toneShoulder } from '../src/gpu/wgsl/physicalLight';
import { DITHER_HASH_WGSL, ditherHash } from '../src/gpu/wgsl/ditherHash';

/* Each case is 4 floats in (rgb, op) and 4 out. The struct stands in for a pass's uniforms: only lightModel is read. */
const KERNEL = /* wgsl */ `
struct Model { lightModel: f32 };
@group(0) @binding(0) var<storage, read> cases: array<vec4f>;
@group(0) @binding(1) var<storage, read_write> outs: array<vec4f>;
@group(0) @binding(2) var<uniform> U: Model;
${PHYSICAL_WGSL}
${DITHER_HASH_WGSL}
@compute @workgroup_size(1)
fn main(@builtin(global_invocation_id) id: vec3u) {
  let i = id.x;
  let c = cases[i].xyz;
  let op = i32(cases[i].w + 0.5);
  var r = vec3f(0.0);
  if (op == 0) { r = toneCurve(c); }
  if (op == 1) { r = shownOf(c); }
  if (op == 2) { r = lightOut(lightIn(c)); }
  if (op == 3) { r = sceneOf(c); }
  // The finish's dither, as ditherOut asks it: the pixel's own hash, and the second one it takes a little way off.
  if (op == 4) { r = vec3f(hashFinish(c.xy), hashFinish(c.xy + vec2f(17.31, 5.73)), 0.0); }
  outs[i] = vec4f(r, 0.0);
}
`;

/* One device and one pipeline for every call: the check asks some forty times, and a software adapter asked for forty devices on a busy machine is how a run gets lost. */
let kernel: Promise<{ device: GPUDevice; pipeline: GPUComputePipeline }> | null = null;
const kernelOf = () => (kernel ??= (async () => {
  const adapter = await navigator.gpu.requestAdapter();
  const device = await adapter!.requestDevice();
  return { device, pipeline: device.createComputePipeline({ layout: 'auto', compute: { module: device.createShaderModule({ code: KERNEL }), entryPoint: 'main' } }) };
})());

(window as unknown as { toneFns: unknown }).toneFns = {
  constants: { TONE_KNEE, TONE_WHITE, PHYSICAL_EXPOSURE },
  /** The CPU's twin of the curve at Light `light` (1 when not given), for the same cases. */
  twin(cases: number[][], light = 1): number[][] { return cases.map((c) => toneCurve([c[0], c[1], c[2]], toneKnee(light))); },
  shoulder(xs: number[], light = 1): number[] { return xs.map((x) => toneShoulder(x, toneKnee(light))); },
  knee(light: number): number { return toneKnee(light); },
  /** The CPU's twin of the dither's two hashes for the pixels at [column, row]: the pixel's own, and the one ditherOut takes 17 columns and 6 rows on. */
  dither(pixels: number[][]): number[][] { return pixels.map(([x, y]) => [ditherHash(x, y), ditherHash(x + 17, y + 6)]); },
  /**
   * cases: [r, g, b, op] each, run with the pass's `lightModel` at `model`:
   * 0 Classic, above it Physical at that much of the dial, below it Physical
   * with the curve already taken (what the finish is told after a film
   * stock). Returns rgb each.
   */
  async run(cases: number[][], model: number): Promise<number[][]> {
    const { device, pipeline } = await kernelOf();
    const n = cases.length;
    const data = new Float32Array(n * 4);
    cases.forEach((c, i) => data.set(c, i * 4));
    const inBuf = device.createBuffer({ size: data.byteLength, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST });
    device.queue.writeBuffer(inBuf, 0, data);
    const uBuf = device.createBuffer({ size: 16, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
    device.queue.writeBuffer(uBuf, 0, new Float32Array([model, 0, 0, 0]));
    const outBuf = device.createBuffer({ size: n * 16, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC });
    const read = device.createBuffer({ size: n * 16, usage: GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST });
    const bind = device.createBindGroup({ layout: pipeline.getBindGroupLayout(0), entries: [{ binding: 0, resource: { buffer: inBuf } }, { binding: 1, resource: { buffer: outBuf } }, { binding: 2, resource: { buffer: uBuf } }] });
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
};

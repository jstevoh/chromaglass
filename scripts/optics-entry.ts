// Bundled into a page by scripts/lab.mjs for `npm run optics` (PLAN 52-1):
// the shared optics (wgsl/optics.ts) run on their own in a compute shader,
// one case a thread, so each function's answer can be read back and held
// to its CPU twin (src/lib/optics.ts). `mutate` swaps a piece of the source
// before compiling, so the check can show it fails on a law written wrong.
import { opticsWgsl, type OpticsBands } from '../src/gpu/wgsl/optics';

const STRIDE = 32;
const kernel = (n: OpticsBands) => /* wgsl */ `
${opticsWgsl(n)}
@group(0) @binding(0) var<storage, read> cases: array<f32>;
@group(0) @binding(1) var<storage, read_write> outs: array<vec4f>;
fn at(b: u32, k: u32) -> f32 { return cases[b + k]; }
fn v3(b: u32, k: u32) -> vec3f { return vec3f(at(b, k), at(b, k + 1u), at(b, k + 2u)); }
fn light(b: u32, k: u32) -> OpticsLight {
  return OpticsLight(v3(b, k), at(b, k + 3u), v3(b, k + 4u), at(b, k + 7u), v3(b, k + 8u), at(b, k + 11u));
}
@compute @workgroup_size(1)
fn main(@builtin(global_invocation_id) id: vec3u) {
  let b = id.x * ${STRIDE}u;
  let op = u32(at(b, 0u) + 0.5);
  var r = vec4f(0.0);
  if (op == 0u) { r = vec4f(optFresnel(at(b, 1u), at(b, 2u), at(b, 3u))); }
  if (op == 1u) { r = optRefract(v3(b, 1u), v3(b, 4u), at(b, 7u), at(b, 8u)); }
  if (op == 2u) { r = vec4f(optFilmReflect(at(b, 1u), at(b, 2u), at(b, 3u), at(b, 4u), at(b, 5u), at(b, 6u), at(b, 7u))); }
  if (op == 3u) { r = vec4f(optFilmRgb(at(b, 1u), at(b, 2u), at(b, 3u), at(b, 4u), at(b, 5u)), 0.0); }
  if (op == 4u) { r = vec4f(optLightAlong(light(b, 1u), v3(b, 13u), v3(b, 16u), at(b, 19u)), 0.0); }
  if (op == 5u) {
    let S = OpticsSurface(v3(b, 1u), at(b, 4u), at(b, 5u), at(b, 6u), at(b, 7u), at(b, 8u));
    r = vec4f(optSpecular(S, v3(b, 9u), v3(b, 12u), light(b, 15u), at(b, 27u)), 0.0);
  }
  if (op == 6u) { r = vec4f(optCauchy(at(b, 1u), at(b, 2u), at(b, 3u))); }
  if (op == 7u) { let i = u32(at(b, 1u) + 0.5); r = vec4f(optBandRgb(i), optBandNm(i)); }
  if (op == 8u) { r = vec4f(optBeer(v3(b, 1u), at(b, 4u)), 0.0); }
  if (op == 9u) { r = vec4f(CAUCHY_WATER, CAUCHY_OIL); }
  if (op == 10u) { r = vec4f(CAUCHY_GLASS, f32(OPTICS_BANDS), OPTICS_BAND_WIDTH); }
  outs[id.x] = r;
}
`;

(window as unknown as { optics: unknown }).optics = {
  /** Each case is up to 32 floats, the first the function's number; returns 4 floats each. */
  async run(cases: number[][], n: OpticsBands, mutate?: [string, string]): Promise<number[][] | string> {
    const adapter = await navigator.gpu.requestAdapter();
    const device = await adapter!.requestDevice();
    let code = kernel(n);
    if (mutate) {
      if (!code.includes(mutate[0])) return `mutant's text not in the source: ${mutate[0]}`;
      code = code.replace(mutate[0], mutate[1]);
    }
    const module = device.createShaderModule({ code });
    const info = await module.getCompilationInfo();
    const errs = info.messages.filter((m) => m.type === 'error');
    if (errs.length) return errs.map((m) => `${m.lineNum}:${m.linePos} ${m.message}`).join('\n');
    const count = cases.length;
    const data = new Float32Array(count * STRIDE);
    cases.forEach((c, i) => data.set(c, i * STRIDE));
    const inBuf = device.createBuffer({ size: data.byteLength, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST });
    device.queue.writeBuffer(inBuf, 0, data);
    const outBuf = device.createBuffer({ size: count * 16, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC });
    const read = device.createBuffer({ size: count * 16, usage: GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST });
    const pipeline = device.createComputePipeline({ layout: 'auto', compute: { module, entryPoint: 'main' } });
    const bind = device.createBindGroup({ layout: pipeline.getBindGroupLayout(0), entries: [{ binding: 0, resource: { buffer: inBuf } }, { binding: 1, resource: { buffer: outBuf } }] });
    const enc = device.createCommandEncoder();
    const pass = enc.beginComputePass();
    pass.setPipeline(pipeline); pass.setBindGroup(0, bind); pass.dispatchWorkgroups(count); pass.end();
    enc.copyBufferToBuffer(outBuf, 0, read, 0, count * 16);
    device.queue.submit([enc.finish()]);
    await read.mapAsync(GPUMapMode.READ);
    const out = new Float32Array(read.getMappedRange().slice(0));
    read.unmap();
    device.destroy();
    return cases.map((_, i) => [out[i * 4], out[i * 4 + 1], out[i * 4 + 2], out[i * 4 + 3]]);
  },
};
(window as unknown as { labReady: boolean }).labReady = true;

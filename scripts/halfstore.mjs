/**
 * The half float a velocity is stored as, and what the thin gap's kernels
 * read back as stored, are one number (PLAN 46e-7e-5).
 *
 * The thin gap keeps its faces as the flow's state and stores each cell's
 * velocity, the mean of its two faces, as a half float (hsGradient). What a
 * later kernel reads as a cell's change (the forces' ask, FACE_STAR; the
 * ride laid on a face, THIN_FACE; the air edge's) is the cell's velocity
 * less that mean "as stored". Until 46e-7e-5 "as stored" was quantizeToF16,
 * which on the lab's SwiftShader flushes a velocity under the least normal
 * half (6.1e-5) to zero while every store keeps it as its nearest
 * subnormal: a slow cell nothing pushed asked its whole velocity again
 * every step, so a slow flow never came to rest, ran ahead of a fast one
 * for the same push, and ran faster a second at 120 than at sixty
 * (`npm run pushrate` line 1, 1.311). See src/gpu/wgsl/halfStore.ts.
 *
 *   1. On this adapter, a number halfStored has rounded survives a store to
 *      a half float and a load exactly, bit for bit, across the subnormals,
 *      their ties, the normals and both signs: so the store and the read-back
 *      agree on any adapter whose own conversion rounds some other way.
 *   2. hsGradient stores the cell's velocity through halfStored, and every
 *      kernel that asks what it stored works it out through halfStored, not
 *      quantizeToF16 (the kernels' own text, as `npm run substeps` reads it).
 *   3. The plate (64², a thin gap, Darcy's flow, which is linear in its
 *      push): a hand held twenty steps at 1e-5 a step and at 1e-2 moves the
 *      liquid the same share of its push (within 5 %), and twenty steps
 *      after it lets go both have come to rest (under a thousandth of the
 *      held flow). Control: main's pair (a plain store, quantizeToF16 as the
 *      read-back) built into the same lab, which this line must fail: there
 *      the slow push moved 3.7 times its share and still moved a third of it
 *      twenty steps after letting go (SwiftShader, 2026-12-15).
 *
 * No canvas, so it runs on any adapter that computes.
 */
import { build } from 'esbuild';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { openLab } from './lab.mjs';

const checks = [];
const check = (n, ok, d = '') => { checks.push(!!ok); console.log(` ${ok ? 'ok  ' : 'FAIL'} ${n}${d ? ' — ' + d : ''}`); };

// 2. The kernels' text.
const out = 'node_modules/.cache/halfstore-kernels.mjs';
await build({
  stdin: { contents: "export { KERNELS } from './src/gpu/wgsl/fluid'; export { halfStored } from './src/gpu/wgsl/halfStore';", resolveDir: process.cwd(), loader: 'ts' },
  bundle: true, platform: 'node', format: 'esm', outfile: out, logLevel: 'warning',
});
globalThis.GPUTextureUsage ??= { COPY_SRC: 1, COPY_DST: 2, TEXTURE_BINDING: 4, STORAGE_BINDING: 8, RENDER_ATTACHMENT: 16 };
globalThis.GPUBufferUsage ??= { MAP_READ: 1, MAP_WRITE: 2, COPY_SRC: 4, COPY_DST: 8, INDEX: 16, VERTEX: 32, UNIFORM: 64, STORAGE: 128, INDIRECT: 256, QUERY_RESOLVE: 512 };
const K = await import(pathToFileURL(`${process.cwd()}/${out}`).href);
const HALF_FN = K.halfStored('h');

const { page, close } = await openLab();
let plate = null;
try {
  // 1. The adapter: halfStored's number through a half float's store and load.
  const VALUES = [5.96e-8, 2.98e-8, 8.94e-8, 1.3e-5, -1.3e-5, 2.7e-7, 3.0e-5, 6.0e-5, 6.1035e-5, 6.2e-5, 1e-4, -3.3e-3, 0.37, 1.0, 1234.5];
  const adapter = await page.evaluate(async ({ VALUES, HALF_FN }) => {
    await lab.create(64, 64);
    const device = lab.solver()['device'];
    const W = VALUES.length;
    const fv = device.createBuffer({ size: W * 4, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST });
    device.queue.writeBuffer(fv, 0, new Float32Array(VALUES));
    const U = GPUTextureUsage;
    const half = device.createTexture({ size: [W, 1], format: 'rgba16float', usage: U.STORAGE_BINDING | U.TEXTURE_BINDING | U.COPY_SRC });
    const f32 = device.createTexture({ size: [W, 1], format: 'rgba32float', usage: U.STORAGE_BINDING | U.COPY_SRC });
    const run = async (code, entries) => {
      const pipe = device.createComputePipeline({ layout: 'auto', compute: { module: device.createShaderModule({ code }), entryPoint: 'main' } });
      const enc = device.createCommandEncoder();
      const pass = enc.beginComputePass(); pass.setPipeline(pipe);
      pass.setBindGroup(0, device.createBindGroup({ layout: pipe.getBindGroupLayout(0), entries })); pass.dispatchWorkgroups(W); pass.end();
      device.queue.submit([enc.finish()]);
      await device.queue.onSubmittedWorkDone();
    };
    // Each value as halfStored rounds it, stored to a half (x) and kept as a float (y); the plain store of the raw value (z) and quantizeToF16's (w) beside it, for the record.
    await run(`@group(0) @binding(0) var<storage, read> fv: array<f32>;
@group(0) @binding(1) var dst: texture_storage_2d<rgba16float, write>;
${HALF_FN}
@compute @workgroup_size(1) fn main(@builtin(global_invocation_id) id: vec3u) {
  let v = fv[id.x];
  textureStore(dst, vec2i(i32(id.x), 0), vec4f(h(v), v, quantizeToF16(v), 0.0));
}`, [{ binding: 0, resource: { buffer: fv } }, { binding: 1, resource: half.createView() }]);
    await run(`@group(0) @binding(0) var<storage, read> fv: array<f32>;
@group(0) @binding(1) var src: texture_2d<f32>;
@group(0) @binding(2) var dst: texture_storage_2d<rgba32float, write>;
${HALF_FN}
@compute @workgroup_size(1) fn main(@builtin(global_invocation_id) id: vec3u) {
  let p = vec2i(i32(id.x), 0);
  let s = textureLoad(src, p, 0);
  textureStore(dst, p, vec4f(s.x, h(fv[id.x]), s.y, s.z));
}`, [{ binding: 0, resource: { buffer: fv } }, { binding: 1, resource: half.createView() }, { binding: 2, resource: f32.createView() }]);
    const buf = device.createBuffer({ size: 256 * 1, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
    const enc = device.createCommandEncoder();
    enc.copyTextureToBuffer({ texture: f32 }, { buffer: buf, bytesPerRow: 256 }, [W, 1]);
    device.queue.submit([enc.finish()]);
    await buf.mapAsync(GPUMapMode.READ);
    const a = Array.from(new Float32Array(buf.getMappedRange().slice(0, W * 16)));
    buf.unmap();
    return VALUES.map((v, i) => ({ v, stored: a[i * 4], rounded: a[i * 4 + 1], plain: a[i * 4 + 2], quant: a[i * 4 + 3] }));
  }, { VALUES, HALF_FN });
  const bad = adapter.filter((r) => !Object.is(r.stored, r.rounded));
  const sub = adapter.filter((r) => Math.abs(r.v) < 6.103515625e-5 && r.rounded !== 0);
  const plainKeeps = adapter.filter((r) => Math.abs(r.v) < 6.103515625e-5 && r.plain !== 0).length;
  const quantFlushes = adapter.filter((r) => Math.abs(r.v) < 6.103515625e-5 && r.quant === 0 && r.plain !== 0).length;
  check('a velocity halfStored has rounded survives a store to a half float and its load exactly, subnormals, ties and both signs (halfStore.ts)',
    adapter.length === VALUES.length && !bad.length && sub.length >= 6,
    bad.length ? `differs at ${bad.map((r) => `${r.v}: stored ${r.stored}, rounded ${r.rounded}`).join('; ')}` : `${adapter.length} values bit for bit, ${sub.length} of them subnormal; on this adapter a plain store keeps ${plainKeeps} subnormals and quantizeToF16 flushes ${quantFlushes} of those`);

  // 3. The plate, then main's pair as the control.
  const plateRun = (pg) => pg.evaluate(async () => {
    const rows = {};
    for (const push of [1e-5, 1e-2]) {
      await lab.create(64, 64);
      const over = { dt: 0.02, damping: 0.985, currentDamp: 0.985, vorticity: 0, turbScale: 0, advection: 1, thinGap: 1 };
      let held = 0, rest = 0;
      for (let k = 0; k < 40; k++) {
        if (k < 20) { const a = k * 0.2; lab.vel(0.5 + 0.15 * Math.cos(a), 0.5 + 0.15 * Math.sin(a), 0.05, [-Math.sin(a) * push, Math.cos(a) * push, 0, 0]); lab.flush(over.dt, { add: true }); }
        await lab.step(1, over, k < 20);
        if (k === 19 || k === 39) {
          const v = await lab.field('vel'); let s = 0;
          for (let i = 0; i < v.length; i += 4) s += Math.hypot(v[i], v[i + 1]);
          if (k === 19) held = s / (v.length / 4) / push; else rest = s / (v.length / 4) / push;
        }
      }
      rows[push] = { held, rest };
    }
    return rows;
  });
  plate = await plateRun(page);
} finally {
  await close();
}
const old = await (async () => {
  const plugins = [{ name: 'main-half-pair', setup(b) {
    // Only halfStored goes back to the plain round: the file's other exports
    // (HEAT_ROUND_WGSL, 38f-3c) stay as they are, as the dye and splat kernels
    // import them. Swapping the whole file broke the build at #1991.
    b.onLoad({ filter: /wgsl[\\/]halfStore\.ts$/ }, (a) => {
      const src = readFileSync(a.path, 'utf8'), at = src.indexOf('export const halfStored'), end = src.indexOf('}`;', at);
      if (at < 0 || end < 0 || src.indexOf('export const halfStored', at + 1) >= 0) throw new Error('halfstore: halfStored not found once; name it here');
      return { loader: 'ts', contents: src.slice(0, at) + 'export const halfStored = (name: string): string => `fn ${name}(v: f32) -> f32 { return quantizeToF16(v); }`;' + src.slice(end + 3) };
    });
    b.onLoad({ filter: /wgsl[\\/]thinGap\.ts$/ }, (a) => {
      const src = readFileSync(a.path, 'utf8'), from = 'safeVel(vec4f(hgHalf(u.x), hgHalf(u.y), v.z, v.w))';
      if (src.split(from).length !== 2) throw new Error('halfstore: hsGradient\'s store not found once; name it here');
      return { loader: 'ts', contents: src.replace(from, 'safeVel(vec4f(u, v.z, v.w))') };
    });
  } }];
  const lab2 = await openLab({ plugins, tag: 'mainhalf' });
  try {
    return await lab2.page.evaluate(async () => {
      const rows = {};
      for (const push of [1e-5, 1e-2]) {
        await lab.create(64, 64);
        const over = { dt: 0.02, damping: 0.985, currentDamp: 0.985, vorticity: 0, turbScale: 0, advection: 1, thinGap: 1 };
        let held = 0, rest = 0;
        for (let k = 0; k < 40; k++) {
          if (k < 20) { const a = k * 0.2; lab.vel(0.5 + 0.15 * Math.cos(a), 0.5 + 0.15 * Math.sin(a), 0.05, [-Math.sin(a) * push, Math.cos(a) * push, 0, 0]); lab.flush(over.dt, { add: true }); }
          await lab.step(1, over, k < 20);
          if (k === 19 || k === 39) {
            const v = await lab.field('vel'); let s = 0;
            for (let i = 0; i < v.length; i += 4) s += Math.hypot(v[i], v[i + 1]);
            if (k === 19) held = s / (v.length / 4) / push; else rest = s / (v.length / 4) / push;
          }
        }
        rows[push] = { held, rest };
      }
      return rows;
    });
  } finally { await lab2.close(); }
})();
const settles = (p) => {
  const slow = p[1e-5], fast = p[1e-2];
  const share = slow.held / fast.held;
  return { ok: fast.held > 0 && Math.abs(share - 1) <= 0.05 && slow.rest <= 1e-3 * slow.held && fast.rest <= 1e-3 * fast.held, share, slowRest: slow.rest / slow.held, fastRest: fast.rest / fast.held };
};
const now = settles(plate), was = settles(old);
const say = (s) => `slow over fast push's share ${s.share.toFixed(3)}, left moving 20 steps after letting go ${s.slowRest.toExponential(1)} (slow) and ${s.fastRest.toExponential(1)} (fast) of the held flow`;
check('a slow flow on a thin gap moves the same share of its push as a fast one and comes to rest when let go, and with main\'s store and read-back (the control) it does not',
  now.ok && !was.ok, `${say(now)}; control: ${say(was)}`);

// 2, after the plate so its numbers print first: every kernel the solver builds, as `npm run substeps` reads them.
const gradient = K.KERNELS.hsGradient ?? '';
// The kernels that read back a cell's stored velocity: the forces' ask (fsAsk), the ride on a face (tfCell) and the air edge's (cellFromFlow).
const readers = Object.entries(K.KERNELS).filter(([, t]) => /fn (tfCell|fsAsk|cellFromFlow)\(/.test(t));
const other = readers.filter(([, t]) => /quantizeToF16\(0\.5 \*/.test(t) || !/(return|let left =) \w+Half\(0\.5 \* \(/.test(t)).map(([k]) => k);
check('hsGradient stores the cell\'s velocity through halfStored and every kernel that reads back what it stored rounds it the same way',
  /safeVel\(vec4f\(hgHalf\(u\.x\), hgHalf\(u\.y\), v\.z, v\.w\)\)/.test(gradient) && gradient.includes('fn hgHalf(') && readers.length >= 4 && !other.length,
  other.length ? `${other.join(', ')} read${other.length > 1 ? '' : 's'} it back another way` : `hsGradient's store and ${readers.length} kernels' read-back (${readers.map(([k]) => k).join(', ')})`);

const passed = checks.filter(Boolean).length;
console.log(`\n${passed}/${checks.length} checks passed`);
process.exit(passed === checks.length ? 0 : 1);

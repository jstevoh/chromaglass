#!/usr/bin/env node
/**
 * What the post chain and the flash guard's probe ask the device for on
 * every frame (PLAN.md 53-13-3).
 *
 *   npm run devicecalls      (node, no GPU: the real classes on a device that counts)
 *
 * Read in the code on 2026-12-17. After the solver and the plate, a frame
 * with a film look ran three passes of `WebGPUPostChain` (the harness's test
 * effect, the stock, the finish), and each packed its fields and then wrote
 * the chain's one uniform buffer whole: up to three `writeBuffer` calls a
 * frame into one buffer, every one of them read by no pass but overwritten
 * by the next, because a queue write lands before the submit that follows it
 * and all three passes are in that one submit. The stock already said so in
 * a comment (it told the finish's sign of the Light dial for that reason).
 * The probe wrote its 32 bytes of arguments on every frame, the canvas's size
 * and the screen's range, which change when the window does, and wrapped the
 * readback in a new `Float32Array` every frame to read 64 tiles back.
 *
 * So this runs the real `WebGPUPostChain` and `WebGPUFrameProbe`, bundled
 * from `src/gpu/`, on a device that keeps what is written to each buffer and
 * counts every `writeBuffer`, `createBindGroup` and `createView`, frame by
 * frame, in the order `engine/frame/draw.ts` calls them: the effects, the
 * stock, the finish, then the probe after the picture, then the submit. A
 * run of 60 frames: steady with no stock, then the stock on (its seed and
 * film frame move every frame, as on the wall), then steady again, with the
 * dimmer moved once, the screen's top moved once and the window resized once.
 *
 * The feature is "the GPU reads what it read before, from fewer calls":
 *   - at every submit the chain's buffer holds, byte for byte, the fields the
 *     chain packed for that frame, and they are the frame's own: the stock's
 *     amount, seed and film frame, the finish's dimmer and the Light dial's
 *     sign (negative after the stock's curve), so a chain that wrote nothing
 *     at all would be seen;
 *   - the chain writes its buffer at most once a frame, and not at all on a
 *     frame that packed what the buffer already holds;
 *   - at every submit the probe's arguments hold the frame's size, the tile
 *     count, the gamut and the top, and are written only on a frame where one
 *     of those moved;
 *   - the probe's luminance follows each reading as it lands (the cached view
 *     of the ring's buffer is a window, not a copy of the first);
 *   - the probe's view and bind group stay at one a frame: the canvas hands
 *     out a new texture every frame (`getCurrentTexture`), so a view of it
 *     and a group binding that view are the one thing a frame cannot keep.
 * And controls that say the measure can see what it is looking for:
 *   - the counter counts: the first frame writes both buffers;
 *   - a field packed and not written is seen by the byte comparison;
 *   - a moved dimmer, top and size each cost a write on their own frame.
 */
import { build } from 'esbuild';
import { pathToFileURL } from 'node:url';
import { rmSync } from 'node:fs';

const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ name, ok: !!ok });
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};

// ── A device that counts ──────────────────────────────────────────────
// Set through Object.assign, never `globalThis.X = …`: the typecheck reads JavaScript too (allowJs), and an
// assignment to globalThis.GPUTexture there declares a second global GPUTexture that every src/gpu file then
// fails against (four TS errors in kit.ts, groupCache.ts and lab-chain.ts, 2026-12-17).
Object.assign(globalThis, {
  GPUTextureUsage: { COPY_SRC: 1, COPY_DST: 2, TEXTURE_BINDING: 4, STORAGE_BINDING: 8, RENDER_ATTACHMENT: 16 },
  GPUBufferUsage: { MAP_READ: 1, MAP_WRITE: 2, COPY_SRC: 4, COPY_DST: 8, INDEX: 16, VERTEX: 32, UNIFORM: 64, STORAGE: 128, INDIRECT: 256, QUERY_RESOLVE: 512 },
  GPUMapMode: { READ: 1, WRITE: 2 },
  GPUShaderStage: { VERTEX: 1, FRAGMENT: 2, COMPUTE: 4 },
});

const count = { write: 0, group: 0, view: 0 };
const writesTo = new Map();      // buffer label → writes this frame

class GPUBuffer {
  constructor(d) { this.label = d.label ?? ''; this.size = d.size; this.bytes = new Uint8Array(d.size); }
  mapAsync() { return Promise.resolve(); }
  getMappedRange() { return this.bytes.buffer; }
  unmap() {}
  destroy() {}
}
class GPUTexture {
  constructor(d) {
    const s = Array.isArray(d.size) ? d.size : [d.size.width, d.size.height, d.size.depthOrArrayLayers];
    this.label = d.label ?? ''; this.width = s[0]; this.height = s[1] ?? 1; this.depthOrArrayLayers = s[2] ?? 1; this.format = d.format;
  }
  createView(desc) { count.view++; return { texture: this, desc }; }
  destroy() {}
}
class GPUSampler {}
Object.assign(globalThis, { GPUBuffer, GPUTexture, GPUSampler });

const pass = () => ({ setPipeline() {}, setBindGroup() {}, draw() {}, dispatchWorkgroups() {}, setScissorRect() {}, end() {} });
const pipeline = (d) => ({ label: d.label, getBindGroupLayout: () => ({}) });
const device = {
  features: new Set(),
  limits: { maxComputeWorkgroupSizeX: 256, maxComputeInvocationsPerWorkgroup: 256, maxStorageBufferBindingSize: 1 << 28 },
  createBuffer: (d) => new GPUBuffer(d),
  createTexture: (d) => new GPUTexture(d),
  createSampler: () => new GPUSampler(),
  createShaderModule: (d) => ({ label: d.label }),
  createPipelineLayout: () => ({}),
  createBindGroupLayout: () => ({}),
  createRenderPipeline: pipeline,
  createComputePipeline: pipeline,
  createBindGroup: (d) => { count.group++; return { entries: d.entries }; },
  createCommandEncoder: () => ({
    beginRenderPass: pass, beginComputePass: pass,
    copyBufferToBuffer(src, so, dst, dof, n) { dst.bytes.set(src.bytes.subarray(so, so + n), dof); },
    finish: () => ({}),
  }),
  pushErrorScope() {},
  popErrorScope: () => Promise.resolve(null),
  addEventListener() {},
  lost: new Promise(() => {}),
  queue: {
    writeBuffer(buf, at, data, from = 0, size) {
      count.write++;
      writesTo.set(buf.label, (writesTo.get(buf.label) ?? 0) + 1);
      const src = data instanceof ArrayBuffer ? new Uint8Array(data) : new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
      const n = size ?? src.byteLength - from;
      buf.bytes.set(src.subarray(from, from + n), at);
    },
    writeTexture() {},
    copyExternalImageToTexture() {},
    submit() {},
    onSubmittedWorkDone: () => Promise.resolve(),
  },
};

// ── The real classes ──────────────────────────────────────────────────
// Its own file per run: two runs at once (two sessions, a control beside the real one) must not import each other's bundle.
const out = `node_modules/.cache/devicecalls-${process.pid}.mjs`;
await build({
  stdin: {
    contents: "export { WebGPUPostChain, stockOf } from './src/gpu/post';\nexport { WebGPUFrameProbe } from './src/gpu/probe';\nexport { POST_LAYOUT } from './src/gpu/wgsl/postFields';\nexport { PROBE_GROUPS } from './src/gpu/wgsl/probe';",
    resolveDir: process.cwd(), loader: 'ts',
  },
  bundle: true, platform: 'node', format: 'esm', outfile: out, logLevel: 'warning',
});
const { WebGPUPostChain, stockOf, WebGPUFrameProbe, POST_LAYOUT, PROBE_GROUPS } = await import(pathToFileURL(`${process.cwd()}/${out}`).href);
rmSync(out, { force: true });
/** The harness's test effect (`PostTest`): a mode past 0 and a delay into the ring, so the effects pass runs and packs. */
const TEST = { mode: 1, delay: 1 };

/** A field of the post chain's buffer as the shader reads it, from the bytes the device holds. */
function field(bytes, name) {
  const f = POST_LAYOUT.byName.get(name);
  const dv = new DataView(bytes.buffer, bytes.byteOffset + f.offset, 4);
  return f.type === 'i32' ? dv.getInt32(0, true) : f.type === 'u32' ? dv.getUint32(0, true) : dv.getFloat32(0, true);
}
const f32 = (x) => Math.fround(x);

const post = new WebGPUPostChain(device, 'bgra8unorm');
const probe = new WebGPUFrameProbe(device);
const ubo = () => post.ubo;            // private in TypeScript, plain in the bundle
const args = () => probe.args;
const result = () => probe.result;

const FRAMES = 60;
const rows = [];
let size = [320, 200];
for (let k = 0; k < FRAMES; k++) {
  writesTo.clear();
  // The run's story: stock on for frames 15–34, the test effect on 25–29 (over the stock) and 38–40 (alone);
  // the dimmer moved at 45, the top at 50, the gamut at 52, the window at 55 and its height alone at 57.
  const stockOn = k >= 15 && k < 35;
  const testOn = (k >= 25 && k < 30) || (k >= 38 && k < 41);
  const dimmer = k >= 45 ? 0.7 : 1;
  const top = k >= 50 ? 4 : 1;
  const gamut = k >= 52 ? 0 : 1;
  if (k === 55) size = [400, 240];
  if (k === 57) size = [400, 300];
  post.light = 0.5;
  const fxFrame = k, fxSeed = 1000 + k;

  const encoder = device.createCommandEncoder();
  post.sceneView(size[0], size[1]);
  probe.arm(gamut, top);
  const c0 = { ...count };
  post.effects(encoder, fxFrame, fxSeed, testOn ? TEST : null);
  post.stock(encoder, fxSeed, stockOf({ stock: stockOn ? 0.8 : 0, stockType: 1, stockGrain: 0.3, stockGrainSize: 2, stockWeave: 0.2, stockGate: 0.4 }, fxFrame));
  const canvas = new GPUTexture({ label: 'canvas', size: size, format: 'bgra8unorm' });   // getCurrentTexture: a new one every frame
  post.finish(encoder, canvas.createView(), { dimmer, markOn: 0, markRect: [0.5, 0.5, 0.1, 0.1], markGrade: [1, 1, 1, 0], markBlend: 0, screenTop: top, screenGamut: gamut });
  count.view--;                        // the stage's own view of the canvas for the painter, not the chain's
  const c1 = { ...count };
  // The kernel's sums, as this frame's dispatch leaves them, in place before the probe encodes its copy
  // (the fake copies when the copy is encoded): every tile the same, a grey that moves each frame.
  const grey = 0.1 + 0.01 * k;
  const r = new Float32Array(result().bytes.buffer);
  for (let i = 0; i < PROBE_GROUPS; i++) r.set([grey, grey, grey, 1], i * 4);
  probe.after(encoder, canvas);
  const c2 = { ...count };
  device.queue.submit([encoder.finish()]);
  // At the submit: what each pass reads.
  const held = ubo().bytes;
  const packed = new Uint8Array(post.pack.bytes);
  const a = new DataView(args().bytes.buffer);
  rows.push({
    k, stockOn, testOn, dimmer, top, gamut, size: [...size], grey,
    postWrites: writesTo.get('post uniforms') ?? 0,
    probeWrites: writesTo.get('probe args') ?? 0,
    postGroups: c1.group - c0.group, postViews: c1.view - c0.view,
    probeGroups: c2.group - c1.group, probeViews: c2.view - c1.view,
    sameBytes: held.length === packed.length && held.every((b, i) => b === packed[i]),
    stock: field(held, 'stock'), seed: field(held, 'seed'), stockFrame: field(held, 'stockFrame'),
    dimmerHeld: field(held, 'dimmer'), lightModel: field(held, 'lightModel'), screenTop: field(held, 'screenTop'),
    screenGamut: field(held, 'screenGamut'), mode: field(held, 'mode'), frame: field(held, 'frame'), fxSeedHeld: field(held, 'seed'),
    wantFrame: stockOf({ stock: 0.8 }, fxFrame).filmFrame >>> 0, wantSeed: fxSeed,
    args: [a.getUint32(0, true), a.getUint32(4, true), a.getUint32(8, true), a.getUint32(12, true), a.getFloat32(16, true)],
  });
  probe.submitted();
  await new Promise((res) => setTimeout(res, 0));   // the ring's maps land between frames, as they do on a real queue
  rows.at(-1).lum = probe.luminance;
}

// ── What it measured ──────────────────────────────────────────────────
const sum = (key, from = 1) => rows.slice(from).reduce((n, r) => n + r[key], 0);
const MOVED = [15, 35, 41, 45, 50, 52, 55, 57];
const steady = rows.filter((r) => r.k > 0 && !r.stockOn && !r.testOn && !MOVED.includes(r.k));
// How many frames behind the newest reading lands, read off frame 10: every frame after must keep that lag exactly.
// The probe sums f32 tiles and weighs them in doubles, so a reading equals its grey to a float's precision, not
// bit for bit; 1e-5 is a hundredth of one frame's step in the grey (0.01), so a wrong frame can never pass.
const near = (lum, grey) => lum !== null && Math.abs(lum - grey) < 1e-5;
const lag = rows[10].lum === null ? -1 : 10 - rows.findIndex((q) => near(rows[10].lum, q.grey));
console.log(`post chain: ${sum('postWrites', 0)} uniform writes in ${FRAMES} frames (stock frames ${rows.filter((r) => r.stockOn).map((r) => r.postWrites).join('')}; steady frames ${steady.reduce((n, r) => n + r.postWrites, 0)}), ${sum('postGroups', 0)} groups, ${sum('postViews', 0)} views`);
console.log(`probe:      ${sum('probeWrites', 0)} argument writes in ${FRAMES} frames (steady frames ${steady.reduce((n, r) => n + r.probeWrites, 0)}), ${sum('probeGroups', 0)} groups, ${sum('probeViews', 0)} views`);

check('every submit: the post chain\'s buffer holds the bytes it packed for that frame',
  rows.every((r) => r.sameBytes), `frames off: ${rows.filter((r) => !r.sameBytes).map((r) => r.k).join(',') || 'none'}`);
check('every submit: the buffer holds the frame\'s own stock, seed, film frame, dimmer and the Light dial\'s sign',
  rows.every((r) => (r.stockOn
    ? r.stock === f32(0.8) && r.seed === r.wantSeed && r.stockFrame === r.wantFrame && r.lightModel === f32(-0.5)
    : r.lightModel === f32(0.5)) && r.dimmerHeld === f32(r.dimmer) && r.screenTop === f32(r.top) && r.screenGamut === f32(r.gamut)),
  `frame 20: stock ${rows[20].stock.toFixed(2)} seed ${rows[20].seed} film ${rows[20].stockFrame} light ${rows[20].lightModel}; frame 40: light ${rows[40].lightModel} dimmer ${rows[40].dimmerHeld}; frame 59: dimmer ${rows[59].dimmerHeld.toFixed(2)} top ${rows[59].screenTop}`);
check('every submit on a test-effect frame: the buffer holds the effect\'s mode, the frame\'s counter and seed',
  rows.filter((r) => r.testOn).length === 8 && rows.filter((r) => r.testOn).every((r) => r.mode === TEST.mode && r.frame === r.k && r.fxSeedHeld === r.wantSeed),
  `frames ${rows.filter((r) => r.testOn).map((r) => `${r.k}:${r.mode}/${r.frame}`).join(' ')}`);
check('the post chain writes its buffer at most once a frame',
  rows.every((r) => r.postWrites <= 1), `most in a frame: ${Math.max(...rows.map((r) => r.postWrites))}, on a test-and-stock frame ${Math.max(...rows.filter((r) => r.testOn && r.stockOn).map((r) => r.postWrites))}`);
check('a steady frame writes the post chain\'s buffer not at all',
  steady.length >= 25 && steady.every((r) => r.postWrites === 0), `${steady.length} steady frames; steady frames that wrote: ${steady.filter((r) => r.postWrites).map((r) => r.k).join(',') || 'none'}`);
check('every submit: the probe\'s arguments hold the frame\'s size, tile count, gamut and top',
  rows.every((r) => r.args[0] === r.size[0] && r.args[1] === r.size[1] && r.args[2] === PROBE_GROUPS && r.args[3] === r.gamut && r.args[4] === r.top),
  `frame 59: ${rows[59].args.join(', ')}`);
check('a steady frame writes the probe\'s arguments not at all',
  steady.length >= 25 && steady.every((r) => r.probeWrites === 0), `${steady.length} steady frames; steady frames that wrote: ${steady.filter((r) => r.probeWrites).map((r) => r.k).join(',') || 'none'}`);
check('the probe\'s luminance is the newest reading, at the same lag every frame',
  lag >= 0 && lag <= 2 && rows.slice(3).every((r) => near(r.lum, rows[r.k - lag].grey)),
  `frames 10, 30, 59 read ${[10, 30, 59].map((k) => rows[k].lum?.toFixed(3)).join(', ')} (written ${[10, 30, 59].map((k) => rows[k].grey.toFixed(3)).join(', ')}), ${lag} frame${lag === 1 ? '' : 's'} behind`);
check('the probe binds the canvas with one view and one group a frame, no more',
  rows.every((r) => r.probeViews <= 1 && r.probeGroups <= 1), `views ${sum('probeViews', 0)}, groups ${sum('probeGroups', 0)} in ${FRAMES} frames`);

check('control: the counter counts (the first frame writes both buffers)', rows[0].postWrites >= 1 && rows[0].probeWrites >= 1,
  `frame 0: post ${rows[0].postWrites}, probe ${rows[0].probeWrites}`);
check('control: a moved dimmer, top, gamut, size and height alone each cost a write on their own frame',
  rows[45].postWrites === 1 && [50, 52, 55, 57].every((k) => rows[k].postWrites === 1 && rows[k].probeWrites === 1),
  `dimmer@45 post ${rows[45].postWrites}; ${[50, 52, 55, 57].map((k) => `${({ 50: 'top', 52: 'gamut', 55: 'size', 57: 'height' })[k]}@${k} post ${rows[k].postWrites} probe ${rows[k].probeWrites}`).join('; ')}`);
{
  post.pack.set('dimmer', 0.25);       // packed, never written
  const held = ubo().bytes, packed = new Uint8Array(post.pack.bytes);
  check('control: a field packed and not written is seen by the byte comparison', !held.every((b, i) => b === packed[i]));
}

const failed = checks.filter((c) => !c.ok);
console.log(`\n${checks.length - failed.length}/${checks.length} checks passed`);
process.exit(failed.length ? 1 : 0);

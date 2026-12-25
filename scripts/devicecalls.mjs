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
 *   - the probe's bind group stays at one a frame: the canvas hands out a new
 *     texture every frame (`getCurrentTexture`), so a group binding it is the
 *     one thing a frame cannot keep;
 *   - one view of the canvas a frame (53-13-3c): the real `WebGPUStage.frame`
 *     makes it, the painter draws through it and the probe binds it, where
 *     the probe made a second view of the same texture every frame, and so
 *     did NDI Out's shrink (padGrab.ts), ridden here after the probe as
 *     draw.ts rides it. The groups are looked into, caught at the pass each
 *     was set on: the view each holds is the painter's. A frame with no
 *     painter clears through the same view and hands it on too.
 * And controls that say the measure can see what it is looking for:
 *   - the counter counts: the first frame writes both buffers;
 *   - a field packed and not written is seen by the byte comparison;
 *   - a moved dimmer, top and size each cost a write on their own frame;
 *   - the probe ridden without a view (as framereads does) makes its own,
 *     and the counter sees that view;
 *   - a rider that drops the stage's view inside a real frame leaves the
 *     probe making its own: two views of the canvas, the probe's unbound.
 *
 * The solver's own readback (53-13-3d, read 2026-12-18). `FluidReads.askRead`
 * takes each field's newest copy from its `ReadbackRing` and copies it into
 * `rbDye` and `rbVel`, the arrays the bead camera and the dye regulator read.
 * The ring's `latest` is one ArrayBuffer overwritten in place on every
 * landing (kit.ts), but askRead wrapped it in a new `Float32Array` on each
 * landing, and where the grid's rows are padded to 256 bytes it made a
 * `subarray` view per row besides: Antigravity measured 426 B a landing on a
 * 192 grid and 21 KB on a 100 grid (its rows padded from 400 floats to 448).
 * #1718 keeps one view per ring, made again only when the ring hands over
 * another ArrayBuffer, and copies padded rows by index. Its lines here run
 * the real `FluidReads` and `ReadGate` on two rings that are full (so askRead
 * asks for nothing and only lands, as on a frame whose read is in flight)
 * and whose `latest` is written in place before each landing:
 *   - a landing makes next to no garbage, padded rows or not (node
 *     --expose-gc, which `npm run devicecalls` passes, and a young
 *     generation big enough that no collection falls in the window);
 *   - rbDye and rbVel hold the ring's numbers exactly after every landing,
 *     padded rows without their padding, the second landing's numbers
 *     written in place into the same buffer included (a view kept is a
 *     window on the buffer, not a copy of the first landing), and rbDyeSeq
 *     is the dye ring's landed count;
 *   - a ring that hands over another ArrayBuffer is read from that one;
 *   - a call with nothing new landed copies nothing.
 * And a control: a reader made to drop its kept view before every landing
 * (the old way's one `new Float32Array` a landing) is measured making it.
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

const count = { write: 0, group: 0, view: 0, canvasView: 0 };   // canvasView: views of the canvas's texture alone
// What each pass was given, caught at the pass itself rather than as "the newest group": a rider after the
// probe (NDI Out) makes groups too, and the newest would then be its, not the probe's.
const boundBy = new Map();        // pass label → the group its setBindGroup was given this frame
let lastAttach = null;            // the view of the canvas the newest pass into it draws through (NDI Out's draws into its own)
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
  createView(desc) { count.view++; if (this.label === 'canvas') count.canvasView++; return { texture: this, desc }; }
  destroy() {}
}
class GPUSampler {}
Object.assign(globalThis, { GPUBuffer, GPUTexture, GPUSampler });

const pass = (d) => ({ setPipeline() {}, setBindGroup(i, g) { if (d?.label) boundBy.set(d.label, g); }, draw() {}, dispatchWorkgroups() {}, setScissorRect() {}, end() {} });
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
    beginRenderPass: (d) => { const v = d?.colorAttachments?.[0]?.view; if (v?.texture?.label === 'canvas') lastAttach = v; return pass(d); }, beginComputePass: pass,
    copyTextureToBuffer() {},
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
    contents: "export { WebGPUPostChain, stockOf } from './src/gpu/post';\nexport { WebGPUFrameProbe } from './src/gpu/probe';\nexport { WebGPUStage } from './src/gpu/stage';\nexport { WebGPUPadGrab } from './src/gpu/padGrab';\nexport { POST_LAYOUT } from './src/gpu/wgsl/postFields';\nexport { PROBE_GROUPS } from './src/gpu/wgsl/probe';\nexport { FluidReads } from './src/gpu/fluid/reads';\nexport { ReadGate } from './src/gpu/readGate';",
    resolveDir: process.cwd(), loader: 'ts',
  },
  bundle: true, platform: 'node', format: 'esm', outfile: out, logLevel: 'warning',
});
const { WebGPUPostChain, stockOf, WebGPUFrameProbe, WebGPUStage, WebGPUPadGrab, POST_LAYOUT, PROBE_GROUPS, FluidReads, ReadGate } = await import(pathToFileURL(`${process.cwd()}/${out}`).href);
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
/*
  The real `WebGPUStage.frame`, on a stage with no browser behind it (53-13-3c). Its constructor asks the
  screen and configures a canvas; `frame` needs only the device, the canvas's current texture, the riders and
  the profiler, so those are what this stage has. The view the painter draws through and the one the probe
  binds are then the stage's own doing, not this harness's, which is what the view count is about.
*/
let canvas = null;
const stage = Object.assign(Object.create(WebGPUStage.prototype), {
  gpu: { device }, context: { getCurrentTexture: () => canvas },
  riders: [], frames: 0, paintedFrames: 0, skipped: 0, painted: false,
  profiler: { pass: () => undefined, resolveInto() {}, afterSubmit() {} },
});
/*
  NDI Out as draw.ts rides it: after the probe, shrinking the canvas to the receiver's size (padGrab.ts's
  render path, which binds the picture; at the canvas's own size it would copy and bind nothing). Without it
  the view count would cover the painter and the probe only, and a second view made by the shrink, which
  the app makes whenever NDI Out is on, would be outside the count.
*/
const grab = new WebGPUPadGrab(device, { label: 'ndi frame', slots: 2 });
const NDI_W = 64, NDI_H = 40;
let grabStart = null, grabbed = false, cg = null;
const ndi = {
  after(encoder, target, view) { cg = { ...count }; grabStart = grab.encode(encoder, target, NDI_W, NDI_H, true, true, view); },
  submitted() { const go = grabStart; grabStart = null; grabbed = !!go; go?.(); },
};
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

  post.sceneView(size[0], size[1]);
  probe.arm(gamut, top);
  canvas = new GPUTexture({ label: 'canvas', size: size, format: 'bgra8unorm' });   // getCurrentTexture: a new one every frame
  const grey = 0.1 + 0.01 * k;
  let cp = null, c1 = null, paintView = null;
  // In draw.ts's order: the painter (effects, stock, finish), then the riders after the picture, then the submit.
  const paint = (encoder, view) => {
    cp = { ...count };
    paintView = view;
    post.effects(encoder, fxFrame, fxSeed, testOn ? TEST : null);
    post.stock(encoder, fxSeed, stockOf({ stock: stockOn ? 0.8 : 0, stockType: 1, stockGrain: 0.3, stockGrainSize: 2, stockWeave: 0.2, stockGate: 0.4 }, fxFrame));
    post.finish(encoder, view, { dimmer, markOn: 0, markRect: [0.5, 0.5, 0.1, 0.1], markGrade: [1, 1, 1, 0], markBlend: 0, screenTop: top, screenGamut: gamut });
    return true;
  };
  // The kernel's sums, as this frame's dispatch leaves them, in place before the probe encodes its copy
  // (the fake copies when the copy is encoded): every tile the same, a grey that moves each frame.
  const sums = {
    after() {
      c1 = { ...count };
      const r = new Float32Array(result().bytes.buffer);
      for (let i = 0; i < PROBE_GROUPS; i++) r.set([grey, grey, grey, 1], i * 4);
    },
  };
  stage.riders.length = 0;
  stage.riders.push(sums, probe, ndi);
  boundBy.clear(); grabbed = false; cg = null;
  const c0 = { ...count };
  const drawn = stage.frame(paint);   // the probe's `submitted` runs inside, after the submit, as on the wall
  const c2 = { ...count };
  // At the submit: what each pass reads.
  const held = ubo().bytes;
  const packed = new Uint8Array(post.pack.bytes);
  const a = new DataView(args().bytes.buffer);
  rows.push({
    k, stockOn, testOn, dimmer, top, gamut, size: [...size], grey,
    postWrites: writesTo.get('post uniforms') ?? 0,
    probeWrites: writesTo.get('probe args') ?? 0,
    stageViews: cp.view - c0.view, canvasViews: c2.canvasView - c0.canvasView, drawn: drawn === canvas,
    postGroups: c1.group - cp.group, postViews: c1.view - cp.view,
    probeGroups: cg.group - c1.group, probeViews: cg.view - c1.view,
    probeBound: !!boundBy.get('probe')?.entries.some((e) => e.resource === paintView),
    grabbed, grabViews: c2.view - cg.view, grabBound: !!boundBy.get('ndi frame')?.entries.some((e) => e.resource === paintView),
    painterView: !!paintView && paintView.texture === canvas,
    sameBytes: held.length === packed.length && held.every((b, i) => b === packed[i]),
    stock: field(held, 'stock'), seed: field(held, 'seed'), stockFrame: field(held, 'stockFrame'),
    dimmerHeld: field(held, 'dimmer'), lightModel: field(held, 'lightModel'), screenTop: field(held, 'screenTop'),
    screenGamut: field(held, 'screenGamut'), mode: field(held, 'mode'), frame: field(held, 'frame'), fxSeedHeld: field(held, 'seed'),
    wantFrame: stockOf({ stock: 0.8 }, fxFrame).filmFrame >>> 0, wantSeed: fxSeed,
    args: [a.getUint32(0, true), a.getUint32(4, true), a.getUint32(8, true), a.getUint32(12, true), a.getFloat32(16, true)],
  });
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
check('the probe binds the canvas with one group a frame, and through the stage\'s view, making none of its own (53-13-3c)',
  rows.every((r) => r.probeViews === 0 && r.probeGroups === 1 && r.probeBound), `views ${sum('probeViews', 0)}, groups ${sum('probeGroups', 0)} in ${FRAMES} frames; frames whose probe group held another view: ${rows.filter((r) => !r.probeBound).map((r) => r.k).join(',') || 'none'}`);
check('the stage makes one view of the canvas a frame, and paints through it',
  rows.every((r) => r.stageViews === 1 && r.canvasViews === 1 && r.painterView && r.drawn),
  `views of the canvas: ${sum('canvasViews', 0)} in ${FRAMES} frames (the stage's ${sum('stageViews', 0)}, the probe's ${sum('probeViews', 0)}, NDI Out's none)`);
check('NDI Out\'s shrink binds the stage\'s view every frame it reads (53-13-3c)',
  rows.every((r) => r.grabbed && r.grabBound), `frames read ${rows.filter((r) => r.grabbed).length} of ${FRAMES}; frames whose shrink bound another view: ${rows.filter((r) => !r.grabBound).map((r) => r.k).join(',') || 'none'}`);
{
  /*
    The two paths the story above does not take. A frame with no painter: the stage clears the canvas
    through the same view it hands the riders, so a second view made for the clear pass would show here
    and nowhere else. And the control for the hand-over itself: a rider that drops the view (as a rider
    written before 53-13-3c did) must make the probe make its own, counted and seen unbound.
  */
  const once = (riders, paint) => {
    canvas = new GPUTexture({ label: 'canvas', size: [320, 200], format: 'bgra8unorm' });
    boundBy.clear(); lastAttach = null;
    stage.riders.length = 0; stage.riders.push(...riders);
    probe.arm(1, 1);
    const c0 = { ...count };
    let painted = null;
    stage.frame(paint && ((e, v) => { painted = v; return paint(e, v); }));
    const held = boundBy.get('probe')?.entries.find((e) => e.resource?.texture === canvas)?.resource ?? null;
    return { views: count.canvasView - c0.canvasView, held, through: paint ? painted : lastAttach };
  };
  const bare = once([probe, ndi], null);
  check('a frame with no painter: the stage clears through its one view, and the probe binds that same view',
    bare.views === 1 && !!bare.through && bare.through.texture === canvas && bare.held === bare.through,
    `views of the canvas ${bare.views}; the probe bound the clear pass's view: ${bare.held === bare.through}`);
  const dropped = once([{ after: (e, t) => probe.after(e, t), submitted: () => probe.submitted() }], (e, v) => (post.finish(e, v, { dimmer: 1, markOn: 0, markRect: [0.5, 0.5, 0.1, 0.1], markGrade: [1, 1, 1, 0], markBlend: 0, screenTop: 1, screenGamut: 1 }), true));
  check('control: a rider that drops the stage\'s view leaves the probe making its own, counted and seen unbound',
    dropped.views === 2 && !!dropped.held && dropped.held !== dropped.through,
    `views of the canvas ${dropped.views}; the probe bound the painter's view: ${dropped.held === dropped.through}`);
}

check('control: the counter counts (the first frame writes both buffers)', rows[0].postWrites >= 1 && rows[0].probeWrites >= 1,
  `frame 0: post ${rows[0].postWrites}, probe ${rows[0].probeWrites}`);
check('control: a moved dimmer, top, gamut, size and height alone each cost a write on their own frame',
  rows[45].postWrites === 1 && [50, 52, 55, 57].every((k) => rows[k].postWrites === 1 && rows[k].probeWrites === 1),
  `dimmer@45 post ${rows[45].postWrites}; ${[50, 52, 55, 57].map((k) => `${({ 50: 'top', 52: 'gamut', 55: 'size', 57: 'height' })[k]}@${k} post ${rows[k].postWrites} probe ${rows[k].probeWrites}`).join('; ')}`);
{
  // The probe as a harness rides it, with the texture and no view (framereads): it must make its own, so a
  // view made where the stage's should have been used is a view the counter sees.
  const tex = new GPUTexture({ label: 'canvas', size: [64, 64], format: 'bgra8unorm' });
  const v0 = count.view;
  probe.arm(0, 1);
  probe.after(device.createCommandEncoder(), tex);
  probe.submitted();
  check('control: the probe given no view makes one, and the counter sees it', count.view - v0 === 1, `views ${count.view - v0}`);
}
{
  post.pack.set('dimmer', 0.25);       // packed, never written
  const held = ubo().bytes, packed = new Uint8Array(post.pack.bytes);
  check('control: a field packed and not written is seen by the byte comparison', !held.every((b, i) => b === packed[i]));
}

// ── The solver's readback landing (53-13-3d) ──────────────────────────
{
  /*
    A ring stand-in with the three things askRead reads of a ReadbackRing:
    `hasFree` false (both rings full, so ReadGate.wants says no and nothing is
    encoded: the landing path alone, which is what #1718 changed), `latest`
    (one ArrayBuffer, written in place as kit.ts's ring does) and `landed`.
  */
  const ringOf = (bytes) => ({ hasFree: false, latest: new ArrayBuffer(bytes), landed: 0 });
  const readerOf = (L) => {
    const rbRow = Math.ceil((L * 16) / 256) * 256;     // core.ts: rows padded to 256 bytes
    const rings = { dye: ringOf(rbRow * L), vel: ringOf(rbRow * L) };
    const r = Object.assign(Object.create(FluidReads.prototype), {
      device, L, rbRow, rbRings: rings, reads: new ReadGate(), readAsked: false, rideEpoch: -1,
      rbViews: { dye: null, vel: null }, rbDye: new Float32Array(L * L * 4), rbVel: new Float32Array(L * L * 4), rbDyeSeq: -1,
    });
    return { r, rings, rbRow };
  };
  // Each landing writes numbers that name the field, the landing and the place, padding included (as NaN, never copied).
  const fill = (ring, field, rbRow, L) => {
    const f = new Float32Array(ring.latest), row = rbRow / 4, used = L * 4;
    for (let y = 0; y < L; y++) for (let i = 0; i < row; i++) f[y * row + i] = i < used ? field * 1e6 + (ring.landed % 50) * 1e4 + y * 100 + (i % 100) : NaN;
  };
  const exact = (dst, ring, field, rbRow, L) => {
    const row = rbRow / 4, used = L * 4;
    for (let y = 0; y < L; y++) for (let i = 0; i < used; i++) {
      if (dst[y * used + i] !== Math.fround(field * 1e6 + (ring.landed % 50) * 1e4 + y * 100 + (i % 100))) return `row ${y} float ${i}: ${dst[y * used + i]}`;
    }
    return row >= used ? '' : 'rows shorter than the grid';
  };
  const land = ({ r, rings, rbRow }) => {
    for (const [k, ring] of [[1, rings.dye], [2, rings.vel]]) { ring.landed++; fill(ring, k, rbRow, r.L); }
    return r.readbackAsync();
  };

  // The numbers, padded and not, over three landings in place and one onto a new buffer.
  for (const L of [192, 100]) {
    const t = readerOf(L), { r, rings, rbRow } = t;
    const padded = rbRow / 4 > L * 4;
    const bad = [], kept = [];
    let views = null;
    for (let n = 0; n < 3; n++) {
      if (!land(t)) bad.push(`landing ${n} not fresh`);
      const e = exact(r.rbDye, rings.dye, 1, rbRow, L) || exact(r.rbVel, rings.vel, 2, rbRow, L);
      if (e) bad.push(`landing ${n}: ${e}`);
      if (r.rbDyeSeq !== rings.dye.landed) bad.push(`landing ${n}: rbDyeSeq ${r.rbDyeSeq} for ${rings.dye.landed}`);
      // The view askRead keeps (`rbViews`, private in TypeScript, plain in the bundle): the same object every landing onto one buffer.
      if (n === 0) views = { ...r.rbViews };
      else if (!views.dye || !views.vel || r.rbViews?.dye !== views.dye || r.rbViews?.vel !== views.vel) kept.push(`landing ${n}`);
    }
    const tag = padded ? 'padded' : 'unpadded';
    check(`53-13-3d: ${tag} rows (${L} grid): rbDye and rbVel hold each landing's numbers exactly, written in place into one buffer, and rbDyeSeq is the dye ring's landed count`,
      bad.length === 0, bad.slice(0, 3).join('; ') || `${rbRow / 4} floats a row for ${L * 4} used`);
    check(`53-13-3d: ${tag} rows: askRead keeps one view a ring across landings onto the same buffer`,
      kept.length === 0, kept.length ? `a new view (or none kept) at ${kept.join(', ')}` : 'the same two views all three landings');
    rings.dye.latest = new ArrayBuffer(rings.dye.latest.byteLength);
    land(t);
    const e = exact(r.rbDye, rings.dye, 1, rbRow, L);
    check(`53-13-3d: ${tag} rows: a ring that hands over another buffer is read from that one, through a view made again`,
      !e && r.rbViews?.dye?.buffer === rings.dye.latest && r.rbViews.dye !== views?.dye,
      e || (r.rbViews?.dye?.buffer === rings.dye.latest ? 'view made again on the new buffer' : 'no kept view of the new buffer'));
    // The ring's bytes change under it without a landing, so a copy made anyway would show: the
    // same numbers copied again would read as nothing copied (the skeptic's catch, 2026-12-18).
    const before = r.rbDye.slice();
    new Float32Array(rings.dye.latest).fill(-7);
    const fresh = r.readbackAsync();
    check(`53-13-3d: ${tag} rows: a call with nothing new landed copies nothing`,
      !fresh && r.rbDye.every((v, i) => v === before[i]), `fresh ${fresh}`);
  }

  // The garbage a landing makes, in a window no collection falls in (least of three fresh windows, as eargc does).
  const gc = globalThis.gc;
  if (!gc) {
    check('53-13-3d: run with node --expose-gc (npm run devicecalls does): a landing\'s garbage cannot be measured without it', false);
  } else {
    const { GCProfiler } = await import('node:v8');
    const tick = () => new Promise((res) => setImmediate(res));
    const CALLS = 400;
    // `drop` empties the kept views before each landing: the control, the old way's one new Float32Array a landing.
    const perLanding = async (L, drop) => {
      let best = null;
      for (let k = 0; k < 3; k++) {
        const t = readerOf(L);
        // Writes the landing's numbers once, outside the window: inside it each landing only counts, so the window holds askRead alone.
        for (const ring of [t.rings.dye, t.rings.vel]) fill(ring, 1, t.rbRow, L);
        const step = () => { t.rings.dye.landed++; t.rings.vel.landed++; if (drop) { t.r.rbViews.dye = null; t.r.rbViews.vel = null; } return t.r.readbackAsync(); };
        for (let i = 0; i < 3000; i++) step();                // warm: optimized before it is measured
        gc(); await tick();
        const prof = new GCProfiler();
        prof.start();
        const h0 = process.memoryUsage().heapUsed;
        let landed = 0;
        for (let i = 0; i < CALLS; i++) if (step()) landed++;
        const grew = process.memoryUsage().heapUsed - h0;
        const during = prof.stop().statistics.length;
        const r = { b: grew / CALLS, during, landed };
        if (!best || r.b < best.b) best = r;
      }
      return best;
    };
    for (const L of [192, 100]) {
      const m = await perLanding(L, false);
      check(`53-13-3d: a landing on a ${L} grid (${L === 100 ? 'padded' : 'unpadded'} rows) makes under 32 B of garbage (the code before #1718 read ${L === 100 ? '19,406 B' : '201 B'} here), and every call landed`,
        m.during === 0 && m.b < 32 && m.landed === CALLS, `${m.b.toFixed(1)} B a landing, ${m.during} collections in the window, ${m.landed}/${CALLS} landed`);
    }
    const c = await perLanding(192, true);
    check('control: a reader that drops its kept view before each landing is measured making it (over 100 B a landing)',
      c.during === 0 && c.b > 100 && c.landed === CALLS, `${c.b.toFixed(1)} B a landing, ${c.during} collections`);
  }
}

/*
  13-native-6b-17: a canvas with no texture to give. The Mac helper's canvas is a facade whose getCurrentTexture
  answers null while its device is lost and the engine is remounting; the stage used to call `.createView()` on
  that and throw once a lost device ("Cannot read properties of null (reading 'createView')", one a frame in the
  engine's log). It now skips the frame: nothing painted, nothing drawn into, `skipped` counted, and no rider
  or painter run on a target that is not there. The control is the same stage given a texture the next frame,
  which must draw again (a skip that stuck would read as a frozen plate).
*/
{
  const was = canvas;
  canvas = null;
  let painterRan = false, rode = false, threw = null, got;
  stage.riders.length = 0;
  stage.riders.push({ after() { rode = true; }, submitted() { rode = true; } });
  const skipped0 = stage.skipped;
  stage.painted = true;
  try { got = stage.frame(() => { painterRan = true; return true; }); } catch (e) { threw = e; }
  check('13-native-6b-17: a canvas with no texture skips the frame, not throws (the old stage threw reading createView of null)',
    threw === null && got === null && stage.skipped === skipped0 + 1 && stage.painted === false && !painterRan && !rode,
    threw ? String(threw.message) : `returned ${got}, skipped ${stage.skipped - skipped0}, painted ${stage.painted}, painter ran ${painterRan}, riders ran ${rode}`);
  canvas = new GPUTexture({ label: 'canvas', size: [320, 200], format: 'bgra8unorm' });
  painterRan = false; rode = false;
  const back = stage.frame(() => { painterRan = true; return true; });
  check('control: the next frame with a texture draws again (a skip does not stick, and a drawn frame is not counted skipped)',
    back === canvas && painterRan && rode && stage.painted === true && stage.skipped === skipped0 + 1,
    `drew ${back === canvas}, painter ran ${painterRan}, riders ran ${rode}, painted ${stage.painted}, skipped ${stage.skipped - skipped0}`);
  canvas = was;
}

/*
  55-20d: `frames` counts submits, so a painter that declines and a stage with no painter (which clears
  to black) both raise it. A check that asks whether the plate draws reads `paintedFrames`, which must
  move only when the painter says it drew.
*/
{
  stage.riders.length = 0;
  const kept = stage.paint;
  stage.paint = null;
  const rise = (paint) => {
    const f = stage.frames, p = stage.paintedFrames;
    stage.frame(paint);
    return `${stage.frames - f}/${stage.paintedFrames - p}`;
  };
  const drewIt = rise(() => true), declined = rise(() => false), none = rise(null);
  check('55-20d: a painted frame counts as painted, and a submit whose painter declined or was missing (a black plate) does not',
    drewIt === '1/1' && declined === '1/0' && none === '1/0', `frames/painted: drew ${drewIt}, declined ${declined}, no painter ${none}`);
  stage.paint = kept;
}

const failed = checks.filter((c) => !c.ok);
console.log(`\n${checks.length - failed.length}/${checks.length} checks passed`);
process.exit(failed.length ? 1 : 0);

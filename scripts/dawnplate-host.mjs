/*
 * The Mac app's plate helper (PLAN 13-native-6a): the engine's WGSL on Dawn in
 * a Node process, drawing into IOSurfaces the app shows on its own
 * CAMetalLayer.
 *
 *   node scripts/dawnplate-host.mjs <bundle.mjs>                       the helper: JSON lines on stdin and stdout
 *   node scripts/dawnplate-host.mjs <bundle.mjs> --offscreen [--frames 60 --N 256 --size 512 --png out.png]
 *
 * `scripts/dawnplate.mjs` builds the bundle (scripts/dawnplate-entry.ts) and
 * runs this; the app runs it as a child (mac/Sources/ChromaGlassNative/DawnPlate.swift).
 *
 * Which Dawn. `CG_DAWN_NODE` names a dawn.node built by mac/dawn/build.sh,
 * which is the npm `webgpu` package's own Dawn with one function added,
 * `importIOSurface`, and the device asking for Dawn's IOSurface features.
 * That build is needed because the published dawn.node hides Dawn's C API
 * (its only exported symbols are Node's module entry), so no second addon can
 * reach the device to import a surface into it. Without CG_DAWN_NODE the
 * helper takes the npm package as `scripts/dawnplate.mjs` installs it, which
 * can draw offscreen only: that is how the cloud and Linux prove the engine
 * runs here at all (on Mesa's software Vulkan).
 *
 * The talk with the app, a JSON object a line each way:
 *   app  {"open":{"N":512,"seed":5,"size":1024,"steps":1,"surfaces":[id,id,id]}}
 *   host {"ready":{"adapter":"…","features":[…]}}            or {"error":"…"}
 *   app  {"draw":i}           draw the next frame into surface i (the wall no longer reads it)
 *   host {"drawn":i,"frame":n,"encodeMs":…,"gpuGapMs":…,"at":…}  finished on the GPU; `at` is process.hrtime in ms
 *   app  {"quit":true}
 * The app asks for a frame only into a surface its wall has finished with
 * (CGMetalWall's `busy`), and the host says `drawn` only once the GPU has
 * finished the frame, so the two never touch one surface at once, with no
 * fence to pass between processes.
 *
 * More than one frame in flight (PLAN 13-native-6a-2). The host takes the
 * next `draw` as soon as this one is submitted, not when the GPU finishes
 * it: the frame's `drawn` is sent from its own completion, and the queue
 * finishes frames in the order they were submitted, so `drawn` lines arrive
 * in order. How many the app keeps asked for at once is the app's choice
 * (DawnPlate.swift's `--in-flight`); 1 is the first version's one frame at a
 * time, the control. `gpuGapMs` runs from when the GPU could start the frame
 * (the previous frame's completion or this one's submit, whichever came
 * later) to its completion: the GPU's own time a frame, which says whether a refresh's worth of time is the GPU's limit or
 * the round trip's. Dawn's shared fence would let the app's wall wait on the
 * GPU itself instead of on this line (13-native-6a-2b); what this wins is
 * the throughput, which the round trip had been capping.
 */
import { createRequire } from 'node:module';
import { createInterface } from 'node:readline';
import { writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { cpus } from 'node:os';
import { pathToFileURL } from 'node:url';

const args = process.argv.slice(2);
const bundle = args[0];
const opt = (name, d) => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : d; };
const require = createRequire(import.meta.url);
const say = (o) => process.stdout.write(`${JSON.stringify(o)}\n`);

const dawnPath = process.env.CG_DAWN_NODE || process.env.CG_DAWN_NPM;
if (!dawnPath) { say({ error: 'no Dawn: set CG_DAWN_NODE (mac/dawn/build.sh) or run through scripts/dawnplate.mjs' }); process.exit(2); }
const dawn = process.env.CG_DAWN_NODE ? require(dawnPath) : await import(pathToFileURL(dawnPath).href);
Object.assign(globalThis, dawn.globals);
/*
 * Dawn's own switches. `allow_unsafe_apis` lets the device take the
 * IOSurface features where this Dawn still counts them experimental; it
 * changes no validation the engine's own calls go through.
 */
const gpu = dawn.create(process.env.CG_DAWN_NODE ? ['enable-dawn-features=allow_unsafe_apis'] : []);
// Node has its own `navigator` (a getter); the page's code reads navigator.gpu.
Object.defineProperty(globalThis, 'navigator', { value: { gpu, userAgent: 'node', hardwareConcurrency: cpus().length, language: 'en' }, configurable: true });
globalThis.window = globalThis;
/*
 * What the engine's modules read of a page as they load: the query (the
 * page's switches, none here) and its storage (nothing kept). Only enough to
 * load; anything the plate draws from reads the settings it is handed.
 */
globalThis.location ??= new URL('http://localhost/');
globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
const plate = await import(pathToFileURL(bundle).href);

/** A PNG of RGBA rows, for the offscreen run's one picture. */
function png(rgba, w, h) {
  const crcT = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  const crc = (b) => { let c = 0xffffffff; for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const chunk = (type, data) => {
    const t = Buffer.from(type), len = Buffer.alloc(4), c = Buffer.alloc(4);
    len.writeUInt32BE(data.length); c.writeUInt32BE(crc(Buffer.concat([t, data])));
    return Buffer.concat([len, t, data, c]);
  };
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) { raw[y * (w * 4 + 1)] = 0; Buffer.from(rgba.slice(y * w * 4, (y + 1) * w * 4)).copy(raw, y * (w * 4 + 1) + 1); }
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

/** A texture's bytes, row by row (the channels' order does not matter to what reads them). */
async function readTexture(device, texture, n) {
  const row = Math.ceil(n * 4 / 256) * 256;
  const buf = device.createBuffer({ size: row * n, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
  const enc = device.createCommandEncoder();
  enc.copyTextureToBuffer({ texture }, { buffer: buf, bytesPerRow: row }, [n, n]);
  device.queue.submit([enc.finish()]);
  await buf.mapAsync(GPUMapMode.READ);
  const src = new Uint8Array(buf.getMappedRange()), out = new Array(n * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n * 4; x++) out[y * n * 4 + x] = src[y * row + x];
  buf.unmap(); buf.destroy();
  return out;
}

const ms = () => Number(process.hrtime.bigint()) / 1e6;
const median = (a) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[s.length >> 1] : 0; };

if (args.includes('--offscreen')) {
  /*
   * No app and no surface: frames drawn into a texture of the helper's own,
   * the last one read back. What the cloud can say about the helper: Dawn
   * outside a page builds every pipeline the look needs, steps, and draws a
   * picture that is a look and not a blank.
   */
  const N = Number(opt('N', 256)), size = Number(opt('size', 512)), frames = Number(opt('frames', 30));
  const run = await plate.openClassic(N, Number(opt('seed', 5)));
  const errors = [];
  run.device.addEventListener('uncapturederror', (e) => errors.push(e.error.message.slice(0, 300)));
  const texture = run.device.createTexture({ size: [size, size], format: 'bgra8unorm', usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_SRC });
  const times = [];
  for (let f = 0; f < frames; f++) times.push(await plate.drawFrame(run, size, () => ({ texture, format: 'bgra8unorm' })));
  /*
   * And the app's way since 13-native-6a-2: frames submitted back to back, two
   * in flight into two textures, each waited for only when its texture comes
   * round again. A step that read a field the previous frame's draw had not
   * finished with, or a pipeline the overlap broke, shows here as a GPU error
   * or as a frame that is not a look.
   */
  const ring = [texture, run.device.createTexture({ size: [size, size], format: 'bgra8unorm', usage: GPUTextureUsage.RENDER_ATTACHMENT })];
  const flying = [];
  for (let f = 0; f < frames; f++) {
    if (flying.length >= 2) await flying.shift();
    flying.push((await plate.submitFrame(run, size, () => ({ texture: ring[f % 2], format: 'bgra8unorm' }))).done);
  }
  await Promise.all(flying);
  // `--blank` is the check's control: the helper's texture read back with no frame drawn into it.
  const px = args.includes('--blank') ? await readTexture(run.device, texture, size) : await plate.readFrame(run, size);
  if (opt('png')) writeFileSync(opt('png'), png(px, size, size));
  // How much of the frame is lit, and by how many colours: a blank or one flat colour is not a look.
  let lit = 0; const hues = new Set();
  for (let i = 0; i < px.length; i += 4) {
    const r = px[i], g = px[i + 1], b = px[i + 2];
    if (r + g + b > 60) lit++;
    hues.add(`${r >> 5},${g >> 5},${b >> 5}`);
  }
  say({
    offscreen: true, N, size, frames, errors,
    adapter: (await gpu.requestAdapter())?.info?.description ?? '',
    stepMs: median(times.slice(Math.min(5, times.length >> 1)).map((t) => t.stepMs)), drawMs: median(times.slice(Math.min(5, times.length >> 1)).map((t) => t.drawMs)),
    lit: lit / (size * size), colours: hues.size,
  });
  process.exit(0);
}

let run = null;
const surfaces = [];
let size = 0, steps = 1, frame = 0, lastDone = 0;
const lines = createInterface({ input: process.stdin });
let chain = Promise.resolve();
lines.on('line', (line) => { chain = chain.then(() => handle(JSON.parse(line))).catch((e) => say({ error: String(e?.stack ?? e).slice(0, 600) })); });
lines.on('close', () => process.exit(0));

async function handle(m) {
  if (m.open) {
    if (typeof dawn.importIOSurface !== 'function') throw new Error('this dawn.node has no importIOSurface: build it with mac/dawn/build.sh');
    ({ size, steps = 1 } = m.open);
    run = await plate.openClassic(m.open.N ?? 512, m.open.seed ?? 5);
    run.device.addEventListener('uncapturederror', (e) => say({ gpuError: e.error.message.slice(0, 300) }));
    /*
     * One frame into a texture of the helper's own before `ready`, as the page's
     * side warms one before its clock starts: the plate's pipelines are built on
     * it, so the app's seconds count frames, not shader compiles.
     */
    const warm = run.device.createTexture({ size: [size, size], format: 'bgra8unorm', usage: GPUTextureUsage.RENDER_ATTACHMENT });
    await plate.drawFrame(run, size, () => ({ texture: warm, format: 'bgra8unorm' }), steps);
    warm.destroy();
    for (const id of m.open.surfaces) {
      const s = dawn.importIOSurface(run.device, id, size, size);
      surfaces.push({ ...s, used: false });
    }
    const adapter = await gpu.requestAdapter();
    say({ ready: { adapter: adapter?.info?.description ?? '', features: [...run.device.features], surfaces: surfaces.length } });
  } else if (m.draw !== undefined) {
    const s = surfaces[m.draw], i = m.draw, n = ++frame;
    // The surface's old contents are never read (the plate covers every pixel), so it begins uninitialised after its first frame too.
    s.begin(false);
    const t = await plate.submitFrame(run, size, () => ({ texture: s.texture, format: 'bgra8unorm' }), steps);
    s.end();
    // Not awaited: the next `draw` is taken while the GPU runs this one (see the top of this file).
    t.done.then((at) => {
      const gap = lastDone ? at - Math.max(lastDone, t.submitted) : at - t.submitted;
      lastDone = at;
      say({ drawn: i, frame: n, encodeMs: +t.encodeMs.toFixed(3), gpuGapMs: +gap.toFixed(3), at: +ms().toFixed(3) });
    });
  } else if (m.quit) {
    process.exit(0);
  }
}

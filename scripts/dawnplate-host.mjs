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
 *        (with the app's engine also `drew` and `display`, the display pipeline the plate drew with)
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
/*
 * Standard output is the pipe's protocol, one JSON line each, and the app's
 * engine (13-native-6b-6) logs through the console as it does in a page: a
 * console.log there (the engine's own notes, a library's warning) landed on
 * that pipe as a line the reader could not parse, and the reader threw. Every
 * console method writes to standard error here, where the Mac app and the
 * check pass it through as the helper's log.
 */
for (const k of ['log', 'info', 'debug', 'warn', 'trace']) console[k] = console.error;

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
 * What the engine's modules read of a page as they load: the query and its
 * storage (nothing kept). The query is the page's switches, read once as the
 * modules load (src/sim/stepping.ts reads `lockstep`, `steps` and `sim`
 * then), so it has to be in place before the bundle is imported: a check
 * passes `CG_HELPER_QUERY=?lockstep=1&debug` to step the engine once a frame
 * and read its debug report back (13-native-6b-6). The app passes none.
 */
globalThis.location ??= new URL(`http://localhost/${process.env.CG_HELPER_QUERY ?? ''}`);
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

/*
 * What a read-back frame is, for the checks: how much of it is lit, in how
 * many colours (a blank or one flat colour is not a look), a hash of every
 * pixel, and a 16×16 thumbnail of its mean red, green and blue per block, so a check can say how far two
 * helpers' frames differ without carrying the whole frame over the pipe.
 */
function frameStats(px, size) {
  let lit = 0, hash = 2166136261; const hues = new Set();
  const B = 16, thumb = new Array(B * B * 3).fill(0), per = new Array(B * B).fill(0);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    // The helper's own textures are bgra8unorm, read back as stored: blue first.
    const i = (y * size + x) * 4, b = px[i], g = px[i + 1], r = px[i + 2];
    hash = Math.imul(hash ^ ((r << 16) | (g << 8) | b), 16777619) >>> 0;
    if (r + g + b > 60) lit++;
    hues.add(`${r >> 5},${g >> 5},${b >> 5}`);
    const k = Math.floor(y * B / size) * B + Math.floor(x * B / size);
    thumb[k * 3] += r; thumb[k * 3 + 1] += g; thumb[k * 3 + 2] += b; per[k]++;
  }
  return { lit: lit / (size * size), colours: hues.size, hash, thumb: thumb.map((v, i) => +(v / Math.max(1, per[Math.floor(i / 3)])).toFixed(2)) };
}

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
/* The app's engine, mounted by the engine lane's `open` (13-native-6b-6); null on 6a's frame lane. */
let app = null;
const surfaces = [];
let size = 0, steps = 1, frame = 0, lastDone = 0;
const lines = createInterface({ input: process.stdin });
let chain = Promise.resolve();
lines.on('line', (line) => { chain = chain.then(() => handle(JSON.parse(line))).catch((e) => say({ error: String(e?.stack ?? e).slice(0, 600) })); });
lines.on('close', () => process.exit(0));

async function handle(m) {
  if (m.type !== undefined) return engineIn(m);
  if (m.read !== undefined) return readBack(m.read);
  if (m.open) {
    if (typeof dawn.importIOSurface !== 'function') throw new Error('this dawn.node has no importIOSurface: build it with mac/dawn/build.sh');
    ({ size, steps = 1 } = m.open);
    run = await plate.openClassic(m.open.N ?? 512, m.open.seed ?? 5);
    run.device.addEventListener('uncapturederror', (e) => say({ gpuError: e.error.message.slice(0, 300) }));
    await openSurfaces(m.open.surfaces);
    const adapter = await gpu.requestAdapter();
    say({ ready: { adapter: adapter?.info?.description ?? '', features: [...run.device.features], surfaces: surfaces.length } });
  } else if (m.draw !== undefined) {
    const s = surfaces[m.draw], i = m.draw, n = ++frame;
    // The surface's old contents are never read (the plate covers every pixel), so it begins uninitialised after its first frame too.
    s.begin(false);
    if (app) {
      /*
       * The engine lane (13-native-6b-6): the app's own frame runs, whole, on
       * this draw. Its time is this process's clock, as a page's rAF hands
       * the frame the vsync's time; the engine's pace (its catch-up, its
       * governor) reads it from there. A frame that threw is said as a fault
       * and the surface still goes back to the app, since a stale frame on
       * the wall is better than a held one. `drew` is whether the engine
       * drew into the surface at all: it may hold a frame (its draw gate),
       * and then the surface keeps its last one.
       */
      const f = app.frame(s.texture, performance.now());
      s.end();
      if (f.threw) say({ type: 'fault', kind: 'crash', message: f.threw.slice(0, 600) });
      const submitted = performance.now();
      app.device.queue.onSubmittedWorkDone().then(() => drawn(i, n, f.encodeMs, submitted, performance.now(), { drew: f.drew, display: f.display }));
      return;
    }
    // What the engine lane holds for the plate (the show held or running, a look laid), taken between frames (PLAN 13-native-6b-5).
    if (run.app) plate.takeLane(run, lane);
    const t = await plate.submitFrame(run, size, () => ({ texture: s.texture, format: 'bgra8unorm' }), steps);
    s.end();
    // Not awaited: the next `draw` is taken while the GPU runs this one (see the top of this file).
    t.done.then((at) => drawn(i, n, t.encodeMs, t.submitted, at, {}));
  } else if (m.quit) {
    process.exit(0);
  }
}

/*
 * A frame's answer, once the GPU has run it: the gap is the GPU's own time
 * on it, counted from when it was submitted or the last frame ended,
 * whichever is later, so a queue of frames is not counted twice.
 */
function drawn(i, n, encodeMs, submitted, at, more) {
  const gap = lastDone ? at - Math.max(lastDone, submitted) : at - submitted;
  lastDone = at;
  say({ drawn: i, frame: n, encodeMs: +encodeMs.toFixed(3), gpuGapMs: +gap.toFixed(3), at: +ms().toFixed(3), ...more });
}

/*
 * The plate's surfaces. One frame into a texture of the helper's own first,
 * as the page's side warms one before its clock starts: the plate's
 * pipelines are built on it, so the app's seconds count frames, not shader
 * compiles. Then the app's IOSurfaces, by id. With no ids (the engine lane's
 * `open` from a check, with no app to make surfaces) the helper draws into
 * two textures of its own, which `read` can read back: the same frame lane,
 * on a host with no screen.
 */
async function openSurfaces(device, ids) {
  // The app's engine warmed itself in openApp (two frames into its own texture); 6a's lab plate warms here.
  if (!app) {
    const warm = device.createTexture({ size: [size, size], format: 'bgra8unorm', usage: GPUTextureUsage.RENDER_ATTACHMENT });
    await plate.drawFrame(run, size, () => ({ texture: warm, format: 'bgra8unorm' }), steps);
    warm.destroy();
  }
  surfaces.length = 0;
  if (ids.length) {
    if (typeof dawn.importIOSurface !== 'function') throw new Error('this dawn.node has no importIOSurface: build it with mac/dawn/build.sh');
    for (const id of ids) surfaces.push({ ...dawn.importIOSurface(device, id, size, size), used: false });
  } else {
    /*
     * TEXTURE_BINDING as well as COPY_SRC: the app's engine configures its
     * canvas with all three (src/gpu/stage.ts), so its own textures stand in
     * for a canvas's whole. An imported IOSurface has no COPY_SRC
     * (mac/dawn/DawnIOSurface.cpp), so the engine's grabFrame cannot read
     * one back: the plan's Found list for 13-native-6b-6.
     */
    for (let k = 0; k < 2; k++) {
      const texture = device.createTexture({ size: [size, size], format: 'bgra8unorm', usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_SRC | GPUTextureUsage.TEXTURE_BINDING });
      surfaces.push({ texture, begin() {}, end() {}, used: false, own: true });
    }
  }
}

/*
 * The engine's messages (PLAN 13-native-6b-1, src/engine/messages.ts): a line
 * with a `type` is one of them, a line without is 6a's frame lane. The lane's
 * own logic (the stamps, the patches, what each setting reaches) is
 * scripts/dawnplate-engine.ts; what lives here is what needs the GPU: `open`
 * lays the plate and its surfaces, `close` ends the helper. Its answers are
 * the shape's too (`ready`, `fault`, `clockReply`), so the app reads one
 * vocabulary back whichever host drew.
 */
const lane = new plate.EngineLane(performance.timeOrigin);
/* The messages handed to the app's engine, by type, for the readback. */
const forwarded = {};
async function engineIn(raw) {
  /*
   * The worker's own words (PLAN 13-native-6b-7, src/engine/macWire.ts's
   * MAC_WORKER_WORDS): the page's plate, played on this helper, sends the
   * worker's lane, and three of its messages are the worker's and not the
   * engine shape's (the cover glass's press, the phone's tilt, the sheet's
   * retry). The app's engine serves them as a worker does, so they go to it;
   * the shape's reader would refuse them as unknown.
   */
  if (app && plate.MAC_WORKER_WORDS.includes(raw?.type)) {
    forwarded[raw.type] = (forwarded[raw.type] ?? 0) + 1;
    app.send(raw);
    return;
  }
  const m = plate.readEngineIn(raw);
  if (!m) { say({ type: 'fault', kind: 'crash', message: `no engine message of type ${JSON.stringify(raw.type)} in version ${plate.ENGINE_WIRE_VERSION}` }); return; }
  try {
    if (m.type === 'open') {
      if (m.target.kind !== 'surfaces') throw new Error(`the helper draws into IOSurfaces, not a ${m.target.kind}`);
      /*
       * The plate is square (the dish, drawn into a square frame), as 6a's
       * surfaces are: its side is the open's width, which the app makes equal
       * to its height.
       */
      size = m.width;
      if (app) throw new Error('a second open: the helper plays one engine, from its first open to close');
      /*
       * The app's own engine, frame loop and all (13-native-6b-6): what the
       * page's worker runs, mounted on a canvas facade whose frames are the
       * app's surfaces (scripts/dawnplate-app.ts). It lays the look, steps
       * it at the app's pace and plays everything the frame loop plays: the
       * cords, the hands, the bubbles, the music, the dish's turning, the
       * rings, evolve, the back layer and the phrase. 6b-5's openLook (the
       * app's FluidSimulation on the lab's solver) stepped a look and drew
       * nothing else.
       */
      app = await plate.openApp(m, say);
      // The lane keeps the look and desk and stamps each patch's lag; the engine plays them.
      lane.open(m, { settings: m.settings, over: null });
      await openSurfaces(app.device, m.target.ids);
      const adapter = await gpu.requestAdapter();
      say({ type: 'ready', adapter: adapter?.info?.description ?? '', features: [...app.device.features], grid: plate.gridOf(m.settings), stepRate: 60 });
    } else if (m.type === 'close') {
      process.exit(0);
    } else {
      /*
       * Every message the page sends goes to the engine, which serves the
       * whole shape. The lane sees the ones that carry what a check reads
       * back (a port's clock, a patch's lag, a look sent) first, and answers
       * the two the engine leaves to its host: `hello` (the shape's version)
       * and `clock`. Before `open` there is no engine, and the lane says so.
       */
      const sees = m.type === 'hello' || m.type === 'clock' || m.type === 'settings' || m.type === 'desk' || (m.type === 'command' && m.command.op === 'applyPreset');
      const outs = sees || !app ? lane.take(m, performance.now()) : [];
      for (const out of outs) say(out);
      lane.takeLooks();
      if (app && m.type !== 'hello' && m.type !== 'clock' && !outs.some((o) => o.type === 'fault')) {
        forwarded[m.type] = (forwarded[m.type] ?? 0) + 1;
        app.send(m);
      }
    }
  } catch (e) {
    say({ type: 'fault', kind: 'crash', message: String(e?.stack ?? e).slice(0, 600) });
  }
}

/*
 * `{"read":i}`: surface i read back (the last frame drawn into it), with what
 * the lane holds, for a check. Only the helper's own textures can be read:
 * an IOSurface is the app's to read (`--png` writes the wall's last one).
 */
async function readBack(i) {
  const s = surfaces[i];
  if (!s?.own) { say({ error: `surface ${i} is not the helper's own to read` }); return; }
  const px = await readTexture(app?.device ?? run.device, s.texture, size);
  const held = { settings: lane.settings ? Object.keys(lane.settings).length : 0, desk: lane.desk, lags: lane.lags, looks: lane.looksTaken };
  say({ read: i, size, ...frameStats(px, size), lane: app ? { ...held, forwarded, app: app.report() } : { ...held, unserved: lane.unserved, over: run.over, ...appOf(run) } });
}

/*
 * The app's own step as the plate last took it, for a check to see that a
 * setting the step derives reached it: the timestep, the stir's scale, the
 * carry, the look laid and the dyes its seedPreset laid, whether the show runs and its clock.
 */
function appOf(run) {
  const app = run.app;
  if (!app) return {};
  const p = app.sim.lastStep;
  return { look: app.look, laid: [...app.laid], active: app.active, time: +app.time.toFixed(4), step: p ? { dt: p.dt, turbScale: p.turbScale, advection: p.advection } : null };
}

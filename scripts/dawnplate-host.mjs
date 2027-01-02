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
 *        {"draw":i,"vsync":ms,"sent":ms}  the same, asked from the display link (13-native-7): the
 *                             refresh's target and the ask's own time on the app's clock
 *   host {"drawn":i,"frame":n,"encodeMs":…,"gpuGapMs":…,"at":…,"ts":…}  finished on the GPU; `at` is
 *        process.hrtime in ms, `ts` the frame time the frame was made with (scripts/dawnplate-clock.mjs)
 *        (with the app's engine also `drew` and `display`, the display pipeline the plate drew with,
 *        and `canvas`:[w,h], the engine's own canvas on that frame: a share of a large stage, so not
 *        always the surface's size, which the frame is drawn up to; 13-native-1h-2)
 *   app  {"resize":{"width":w,"height":h,"dpr":s,"surfaces":[id,…]}}   the canvas box changed: new surfaces, same engine (6b-14)
 *        {"resize":{…,"pixels":[w,h]}}   the same, with surfaces of that many pixels and not the box's
 *                             (13-native-1h-2: a projector's wall is up and the plate is drawn at its size)
 *        {"resize":{…,"pixels":[w,h],"rung":true}}   the same, with surfaces the size of a lowered rung the
 *                             engine's canvas has held, so the wall's scaler enlarges the frame and not the
 *                             plate's last pass (13-native-1h-2d); a canvas that has since climbed past them
 *                             is no fault, and a frame it would not fit is answered {"drawn":i,…,"kept":true,
 *                             "outgrew":true,"canvas":[w,h]}, the surface untouched, until larger ones arrive
 *   host {"resized":{"width":px,"height":px,"canvas":{…},…}}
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
 *
 * The engine lane's lines are the engine's own shape (src/engine/messages.ts),
 * a `type` on each; see `engineIn` below. Since 13-native-6b-13 the helper's
 * process outlives its engine: `close` ends the engine and keeps the surfaces,
 * a second `open` mounts a new engine on them, and only the end of standard
 * input (or `quit`) ends the process. Since 6b-11 a device the engine lost and
 * replaced gets the surfaces imported again on the new one before its next
 * frame.
 *
 * Three more on either lane, for checks, for the app's snapshot and for its
 * results file: `{"read":i}` reads the helper's own surface i back (never an
 * IOSurface) with what the lane holds, `{"lane":true}` answers `{"lane":{…}}`,
 * what the lane holds alone, on any surface (the fingers' and the ear's hops
 * and the tap's age among it, 54i-13f), and `{"grab":true}` (or a PNG's
 * path) answers `{"grab":{…}}`, the engine's own `grabFrame` of the plate
 * (13-native-6b-10). The engine lane's `open` names
 * its surfaces' format in `target.format`: `rgba16float` when the app's
 * screen has HDR headroom, `bgra8unorm` (or none) otherwise (6b-9), and
 * the wall's primaries in `target.gamut`: `p3` when the app tagged that
 * half-float layer Display P3, sRGB when left out (6b-19).
 *
 * A film (13-native-6b-3) comes on the engine lane as the page's would, a
 * `{"type":"film","kind":"file"}` and then a `picture` a frame, but each
 * picture names an IOSurface the app's AVFoundation decoded the frame into
 * (`{"kind":"surface","id":…,"width":…,"height":…}`), which the engine opens
 * here on its own device (scripts/dawnplate-film.mjs). `{"film":{"id":…,
 * "width":…,"height":…,"colour":[r,g,b]}}` makes a stand-in surface of one
 * colour under that id, for a check on a Dawn with no IOSurfaces; the read
 * and grab answers carry the film's counts (`film`).
 */
import { createRequire } from 'node:module';
import { createInterface } from 'node:readline';
import { writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { cpus } from 'node:os';
import { pathToFileURL } from 'node:url';
import { makeFrameClock } from './dawnplate-clock.mjs';
import { makeFilmSurfaces } from './dawnplate-film.mjs';
import { surfaceRoute, surfaceWord } from './dawnplate-surfaces.mjs';
import { wireLine } from './dawnplate-wire.mjs';

const args = process.argv.slice(2);
const bundle = args[0];
const opt = (name, d) => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : d; };
const require = createRequire(import.meta.url);
const say = (o) => process.stdout.write(wireLine(o));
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

/*
 * A PNG of RGBA rows, for the offscreen run's one picture and a page's still.
 * `p3` tags it as Display P3 (6b-19): on a P3 wall the engine draws in P3's
 * primaries, and an untagged PNG is read as sRGB by every viewer, so the
 * still would look washed beside the wall. The tag is cHRM (P3's primaries,
 * D65 white) and gAMA (1/2.2, the pure power the engine's P3 finish encodes
 * with, src/gpu/wgsl/physicalLight.ts), the two chunks every decoder of the
 * last twenty years honours; cICP is newer and not yet read everywhere.
 */
function png(rgba, w, h, p3 = false) {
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
  const tags = [];
  if (p3) {
    const chrm = Buffer.alloc(32);
    [31270, 32900, 68000, 32000, 26500, 69000, 15000, 6000].forEach((v, i) => chrm.writeUInt32BE(v, i * 4));
    const gama = Buffer.alloc(4); gama.writeUInt32BE(45455);
    tags.push(chunk('gAMA', gama), chunk('cHRM', chrm));
  }
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), ...tags, chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

/** One IEEE half float, from its 16 bits. */
function half(h) {
  const e = (h >> 10) & 31, f = h & 1023, s = h >> 15 ? -1 : 1;
  if (e === 0) return s * f * 2 ** -24;
  if (e === 31) return f ? NaN : s * Infinity;
  return s * (1 + f / 1024) * 2 ** (e - 15);
}

/*
 * A texture's bytes, row by row, four 8-bit channels a pixel stored blue
 * first as the helper's 8-bit textures are (frameStats reads that order). A
 * half-float texture (the app's surfaces on an HDR screen, 13-native-6b-9)
 * is read at eight bytes a pixel and brought to the same shape: each channel
 * clamped at 1 (SDR white; what is above it is the XDR's headroom, which an
 * 8-bit read cannot carry) and swapped from its stored red-first order.
 */
async function readTexture(device, texture, w, h = w, format = 'bgra8unorm') {
  const bpp = format === 'rgba16float' ? 8 : 4;
  const row = Math.ceil(w * bpp / 256) * 256;
  const buf = device.createBuffer({ size: row * h, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
  const enc = device.createCommandEncoder();
  enc.copyTextureToBuffer({ texture }, { buffer: buf, bytesPerRow: row }, [w, h]);
  device.queue.submit([enc.finish()]);
  await buf.mapAsync(GPUMapMode.READ);
  const src = new Uint8Array(buf.getMappedRange()), out = new Array(w * h * 4);
  if (bpp === 8) {
    const h16 = new Uint16Array(src.buffer, src.byteOffset, src.byteLength >> 1), to8 = (v) => Math.round(Math.min(1, Math.max(0, v || 0)) * 255);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const k = (y * row >> 1) + x * 4, o = (y * w + x) * 4;
      out[o] = to8(half(h16[k + 2])); out[o + 1] = to8(half(h16[k + 1])); out[o + 2] = to8(half(h16[k])); out[o + 3] = to8(half(h16[k + 3]));
    }
  } else {
    for (let y = 0; y < h; y++) for (let x = 0; x < w * 4; x++) out[y * w * 4 + x] = src[y * row + x];
  }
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
function frameStats(px, w, h = w, rgba = false) {
  let lit = 0, nonzero = 0, hash = 2166136261; const hues = new Set();
  const B = 16, thumb = new Array(B * B * 3).fill(0), per = new Array(B * B).fill(0);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    // The helper's own textures are read back blue first (readTexture); the engine's grab hands RGBA rows.
    const i = (y * w + x) * 4, b = px[i + (rgba ? 2 : 0)], g = px[i + 1], r = px[i + (rgba ? 0 : 2)];
    hash = Math.imul(hash ^ ((r << 16) | (g << 8) | b), 16777619) >>> 0;
    if (r + g + b > 60) lit++;
    if (r || g || b) nonzero++;
    hues.add(`${r >> 5},${g >> 5},${b >> 5}`);
    const k = Math.floor(y * B / h) * B + Math.floor(x * B / w);
    thumb[k * 3] += r; thumb[k * 3 + 1] += g; thumb[k * 3 + 2] += b; per[k]++;
  }
  return { lit: lit / (w * h), nonzero: nonzero / (w * h), colours: hues.size, hash, thumb: thumb.map((v, i) => +(v / Math.max(1, per[Math.floor(i / 3)])).toFixed(2)) };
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
/* The app's engine, mounted by the engine lane's `open` (13-native-6b-6); null on 6a's frame lane, and after a `close`. */
let app = null;
const surfaces = [];
/*
 * What the surfaces were made from and on, so they can be made again: the
 * app's ids (none: the helper's own two textures), the device they belong to,
 * and whether that device is gone. An IOSurface imported on one device is a
 * texture of that device only; a frame the engine draws on its next device
 * into it is a validation error, and no frame (13-native-6b-11).
 */
let surfaceIds = [], surfacesOn = null, surfacesW = 0, surfacesH = 0, surfacesLost = false, surfacesFormat = 'bgra8unorm';
/*
 * The last resize failed (13-native-6b-27b): the engine may have the new box
 * while the surfaces are the old ones or none, so nothing is drawn until
 * surfaces are laid again (openSurfaces clears it: a resize that works, or an
 * open).
 */
let unsized = false;
/* The engine's lifetimes, for the readback: opens, closes, resizes (6b-14), surfaces imported again on a new device, frames skipped while the device was gone. */
// The engine device the film's counts last heard of (see `film.down` in the draw).
let filmDevice = null;
const lives = { opens: 0, closes: 0, resizes: 0, reimports: 0, lostFrames: 0, idleFrames: 0, late: {} };
// The engines closed in this process: what reaches one after its close is counted in `lives.late` at a read.
const closedApps = [];
/*
 * `size` is 6a's classic plate, square; `width` and `height` are the
 * surfaces' pixels, which since 13-native-6b-14 are the page canvas's box at
 * the screen's scale and so seldom square (see `open` in engineIn).
 */
let size = 0, width = 0, height = 0, steps = 1, frame = 0, lastDone = 0;
const clock = makeFrameClock(); // 13-native-7: each draw's frame time (scripts/dawnplate-clock.mjs)
/*
 * A stepped film (PLAN 13-native-film-1): `{"stepped": fps}` puts the show's
 * clock on its fixed rate (src/lib/showClock.ts, the clock the Song films
 * already step in Chromium), `{"stepped": 0}` gives it back to the wall.
 * The app sends it before any `open`, because the engine reads the clock
 * from its first frame: an engine that began on the wall clock would see its
 * time leap back to the fixed clock's origin. While it is on, each frame the
 * engine draws is one step of show time after the last, whatever the wall
 * did meanwhile, and its time is the fixed clock's, not the display's: the
 * engine's tick (src/engine/frame/tick.ts) then measures one 1/fps interval
 * between frames both from the frame's time and from the clock, and steps
 * the solver by exactly that. The first frame takes no step (the clock has
 * not moved since the engine's warm frames read it), so it is not ticked;
 * every later frame the engine draws ticks it once, and a frame answered
 * undrawn (`kept`: no engine, or its device lost) does not, since the app
 * does not count it as a frame of the film either. The classic plate
 * (`open`) needs none of this: it steps a fixed number of solver steps a
 * frame already.
 */
const stepped = { fps: 0, frames: 0 };
const lines = createInterface({ input: process.stdin });
let chain = Promise.resolve();
lines.on('line', (line) => { chain = chain.then(() => handle(JSON.parse(line))).catch((e) => say({ error: String(e?.stack ?? e).slice(0, 600) })); });
lines.on('close', () => process.exit(0));

async function handle(m) {
  if (m.type !== undefined) return engineIn(m);
  if (m.read !== undefined) return readBack(m.read);
  if (m.lane !== undefined) { say({ lane: laneRead() }); return; }
  if (m.resize !== undefined) return resizeTo(m.resize);
  if (m.grab !== undefined) return grabBack(m.grab);
  if (m.film !== undefined) { say(film.standIn(m.film)); return; }
  if (m.stepped !== undefined) {
    const fps = Number(m.stepped) || 0;
    if (fps > 0) plate.beginFixedClock(fps);
    else if (stepped.fps > 0) plate.endFixedClock();
    stepped.fps = fps > 0 ? fps : 0;
    stepped.frames = 0;
    say({ stepped: stepped.fps });
    return;
  }
  if (m.open) {
    surfaceRoute(dawn); // throws, by name, if this dawn.node cannot import the way the app hands its surfaces (13-native-6a-1)
    ({ size, steps = 1 } = m.open);
    width = height = size;
    run = await plate.openClassic(m.open.N ?? 512, m.open.seed ?? 5);
    run.device.addEventListener('uncapturederror', (e) => say({ gpuError: e.error.message.slice(0, 300) }));
    await openSurfaces(run.device, m.open.surfaces, 'bgra8unorm'); // the classic plate draws 8-bit only (6b-9 is the engine's)
    const adapter = await gpu.requestAdapter();
    say({ ready: { adapter: adapter?.info?.description ?? '', features: [...run.device.features], surfaces: surfaces.length, by: surfaceRoute(dawn).by } });
  } else if (m.draw !== undefined) {
    const i = m.draw, n = ++frame;
    // The frame's time, on the display's clock when the app stamped the ask (13-native-7, scripts/dawnplate-clock.mjs).
    const ts = clock.time(m, performance.now());
    if (!app && !run) {
      /*
       * Between a `close` and the next `open` (6b-13) there is no engine: the
       * frame is answered undrawn, so the app's count of frames on their way
       * empties and its wall keeps the last one: `kept` says the surface was
       * not touched, so the app does not put it up again (it may hold a
       * frame older than the one on the wall).
       */
      lives.idleFrames++;
      drawn(i, n, 0, performance.now(), performance.now(), { drew: false, display: '', kept: true, ts });
      return;
    }
    if (app && filmDevice !== app.device) {
      /*
       * The film's counts are told when the engine's device is lost and when
       * its next arrives: a film frame let go in between was not a frame the
       * plate failed to keep up with (nothing could draw it), so it is not
       * counted as a drop (scripts/dawnplate-film.mjs, `down`).
       */
      const d = (filmDevice = app.device);
      film.down(false);
      d.lost.then(() => { if (filmDevice === d) film.down(true); });
    }
    if (app && unsized) {
      // The resize before this failed and was answered so: a frame here is not drawn and keeps the last, rather than a bare error that would leave the app's frame in flight.
      drawn(i, n, 0, performance.now(), performance.now(), { drew: false, display: '', kept: true, ts });
      return;
    }
    if (app && surfacesOn !== app.device) {
      // The engine replaced a lost device (6b-11): the surfaces again, on the new one, before it draws into them.
      await openSurfaces(app.device, surfaceIds);
      lives.reimports++;
    }
    if (app && surfacesLost) {
      /*
       * The engine's device is gone and its next is not here yet (the loss
       * handler asks for one a task later, or after a back-off when the device
       * died young: src/engine/start.ts). The surfaces belong to the dead
       * device, so the frame is not begun on them, and the engine's queue is
       * not run either: its stage is down, and the next mount asks afresh.
       */
      lives.lostFrames++;
      drawn(i, n, 0, performance.now(), performance.now(), { drew: false, display: '', kept: true, ts });
      return;
    }
    const s = surfaces[i];
    // The surface's old contents are never read (the plate covers every pixel), so it begins uninitialised after its first frame too.
    s.begin(false);
    if (app) {
      /*
       * The engine lane (13-native-6b-6): the app's own frame runs, whole, on
       * this draw. Its time is the refresh the app asked it for, mapped onto
       * this process's clock, as a page's rAF hands the frame the vsync's
       * time; the engine's pace (its catch-up, its governor, its draw gate)
       * reads it from there, so its gaps are whole refreshes (13-native-7). A frame that threw is said as a fault
       * and the surface still goes back to the app, since a stale frame on
       * the wall is better than a held one. `drew` is whether the engine
       * drew into the surface at all: it may hold a frame (its draw gate),
       * and then the surface keeps its last one.
       */
      let at = ts;
      if (stepped.fps > 0) {
        if (stepped.frames++ > 0) plate.tickFixedClock();
        at = plate.showNow();
      }
      const f = app.frame(s.texture, at);
      s.end();
      if (f.threw) say({ type: 'fault', kind: 'crash', message: f.threw.slice(0, 600) });
      const submitted = performance.now();
      // Either way: a device lost with this frame on it still owes the app its `drawn`, or the app's frames on their way never empty.
      // `dev`: which of the engine's devices the frame ran on (a check counts frames after a loss only on a new one).
      const dev = app.devices;
      // `outgrew` (13-native-1h-2d): the engine's canvas was larger than this surface, so the frame went to the helper's own texture and the surface is as it was. `kept` is the app's word not to show it, `canvas` its word for the size to make the next ones.
      const more = { drew: f.drew, display: f.display, canvas: f.canvas, dev, ts: at, ...(stepped.fps > 0 ? { stepped: stepped.frames } : {}), ...(f.outgrew ? { kept: true, outgrew: true } : {}) };
      const done = () => drawn(i, n, f.encodeMs, submitted, performance.now(), more);
      app.device.queue.onSubmittedWorkDone().then(done, done);
      return;
    }
    const t = await plate.submitFrame(run, size, () => ({ texture: s.texture, format: 'bgra8unorm' }), steps);
    s.end();
    // Not awaited: the next `draw` is taken while the GPU runs this one (see the top of this file).
    t.done.then((at) => drawn(i, n, t.encodeMs, t.submitted, at, { ts }));
  } else if (m.quit) {
    process.exit(0);
  } else if (m.lose) {
    /*
     * `{"lose":true}`: the engine's device destroyed from outside, as a GPU
     * reset or a driver's crash takes it (a check's way to lose a device on
     * purpose, 13-native-6b-11). The engine did not destroy it, so its loss
     * handler takes it as a real loss and mounts again on a fresh device.
     */
    if (!app) { say({ error: 'no engine to lose a device from' }); return; }
    app.device.destroy();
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
async function openSurfaces(device, ids, format = surfacesFormat) {
  surfaceIds = [...ids]; surfacesOn = device; surfacesW = width; surfacesH = height; surfacesLost = false; surfacesFormat = format; unsized = false;
  device.lost.then(() => { if (surfacesOn === device) surfacesLost = true; });
  // The app's engine warmed itself in openApp (two frames into its own texture); 6a's lab plate warms here.
  if (!app) {
    const warm = device.createTexture({ size: [size, size], format: 'bgra8unorm', usage: GPUTextureUsage.RENDER_ATTACHMENT });
    await plate.drawFrame(run, size, () => ({ texture: warm, format: 'bgra8unorm' }), steps);
    warm.destroy();
  }
  // The helper's own textures of an engine before go with it (an IOSurface is the app's, and only the import is dropped).
  for (const old of surfaces) if (old.own) old.texture.destroy();
  surfaces.length = 0;
  if (ids.length) {
    // By number, or by a mach port from the service the app named (13-native-6a-1, scripts/dawnplate-surfaces.mjs).
    const route = surfaceRoute(dawn);
    for (const id of ids) {
      /*
       * The format as a fifth argument (13-native-6b-9): a dawn.node built
       * before it takes four and imports BGRA whatever the surface is, which
       * on half-float surfaces would draw a garbled plate, so a texture not
       * in the asked format is refused here, by name.
       */
      const s = route.open(device, id, width, height, format);
      if (s.texture.format !== format) throw new Error(`the surface imported as ${s.texture.format}, not ${format}: rebuild dawn.node with mac/dawn/build.sh`);
      surfaces.push({ ...s, used: false });
    }
    console.error(surfaceWord(route, ids.length)); // to the app's own stderr: which way this run's surfaces came
  } else {
    /*
     * TEXTURE_BINDING as well as COPY_SRC: the app's engine configures its
     * canvas with all three (src/gpu/stage.ts), so its own textures stand in
     * for a canvas's whole. An imported IOSurface has no COPY_SRC
     * (mac/dawn/DawnIOSurface.cpp), so the engine's grabFrame reads through a
     * texture of the facade's own (13-native-6b-10, scripts/dawnplate-app.ts).
     * `CG_HELPER_SURFACES=import` makes these two as an import is, without
     * COPY_SRC, so a check with no Mac proves that path: the plate draws into
     * them and a grab still reads a frame. `read` refuses them, as it
     * refuses an IOSurface.
     */
    const likeImport = process.env.CG_HELPER_SURFACES === 'import';
    const usage = GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING | (likeImport ? 0 : GPUTextureUsage.COPY_SRC);
    for (let k = 0; k < 2; k++) {
      const texture = device.createTexture({ size: [width, height], format, usage });
      surfaces.push({ texture, begin() {}, end() {}, used: false, own: !likeImport });
    }
  }
}

/*
 * The surfaces' pixels for a canvas box of `w` by `h` points at a screen
 * scale of `dpr`: each side rounded to the nearest pixel, at least one. The
 * app makes its surfaces by the same rule (PlatePlace.surfacePixels in
 * mac/Sources/ChromaGlassShellCore), so the helper imports each at the size
 * it was made; the page's own canvas is sized by the same rounding
 * (canvasPixelsFor, src/lib/platform.ts).
 */
function surfacePixels(w, h, dpr) {
  const s = Number(dpr) > 0 ? Number(dpr) : 1;
  return { width: Math.max(1, Math.round(Number(w) * s)), height: Math.max(1, Math.round(Number(h) * s)) };
}

/*
 * `{"resize":{"width":w,"height":h,"dpr":s,"surfaces":[id,…]}}` (13-native-6b-14):
 * the page canvas's box changed (the window was resized, a desk opened its
 * preview hole), so the app made new surfaces of the new size and laid its
 * layer to the new box. The same engine goes on, as a page's does when its
 * window resizes: it is told the window's new size, as a worker is
 * (`resize`, then `rect` for the pointer's box: src/engine/workerHost.ts),
 * which sizes its canvas; then the new surfaces are imported on its device.
 * No `ids` (a check, with no app) makes the helper's own two textures again
 * at the new size. The app asks this only with no frame on its way (it stops
 * asking and waits for every `drawn`), so no frame is drawn into a surface
 * that is going.
 *
 * `pixels` (13-native-1h-2) names the surfaces' size when it is not the box's:
 * with a projector's wall up the app draws the plate at the wall's pixels
 * (3840 by 2160, say) while its box in the laptop's window stays 663 by 342
 * points. The box is still told, for the pointer; the engine's canvas takes
 * that size through its own stage rule (`setStage`, src/engine/acts.ts), and
 * the app sends the stage's line just before this one, so the canvas is
 * already the surfaces' size when it is checked against them here. Without
 * `pixels` the surfaces would be imported at the box's size and the check
 * would call the staged canvas past them.
 */
async function resizeTo(r) {
  if (!app) { say({ resized: null, error: 'no engine to resize' }); return; }
  const whole = (v) => Number.isInteger(v) && v > 0;
  const named = Array.isArray(r.pixels) && r.pixels.length === 2 && r.pixels.every(whole) ? { width: r.pixels[0], height: r.pixels[1] } : null;
  let canvas;
  try {
    ({ width, height } = named ?? surfacePixels(r.width, r.height, r.dpr));
    canvas = app.resize(Number(r.width), Number(r.height), Number(r.dpr) > 0 ? Number(r.dpr) : 1, named ?? undefined, r.rung === true);
    await openSurfaces(app.device, r.surfaces ?? surfaceIds);
  } catch (e) {
    /*
     * A failed resize is answered as a resize (13-native-6b-27b). The bare
     * `error` line the input chain says for a throw is not an answer the app
     * knows one by: its "a resize is on its way" mark came down at `resized`
     * alone, so it asked for no frame until a later resize worked.
     */
    unsized = true;
    say({ resized: null, error: String(e?.stack ?? e).slice(0, 600) });
    return;
  }
  lives.resizes++;
  say({ resized: { width, height, points: { width: Number(r.width), height: Number(r.height) }, dpr: r.dpr, canvas, surfaces: surfaces.length } });
}

/*
 * The engine's messages (PLAN 13-native-6b-1, src/engine/messages.ts): a line
 * with a `type` is one of them, a line without is 6a's frame lane. The lane's
 * own logic (the stamps, the patches, what each setting reaches) is
 * scripts/dawnplate-engine.ts; what lives here is what needs the GPU: `open`
 * mounts the engine and lays its surfaces, `close` ends the engine (not the
 * helper: 6b-13). Its answers are
 * the shape's too (`ready`, `fault`, `clockReply`), so the app reads one
 * vocabulary back whichever host drew.
 */
const lane = new plate.EngineLane(performance.timeOrigin);
/* The film's surfaces, opened on the engine's device as its pictures name them (6b-3). */
const film = makeFilmSurfaces(dawn);
/* The messages handed to the app's engine, by type, for the readback. */
const forwarded = {};
/*
 * The Mac app's fingers, straight from Swift (PLAN 13-native-6b-4,
 * src/engine/fingerLane.ts): Swift writes each batch here as well as to the
 * page, and a finger the page has claimed with its `down` moves the engine's
 * hand from here, one hop after Swift saw it, instead of four. The page's own
 * moves for that finger, later, are dropped by the same lane. The ear's
 * arrivals are timed beside them (6b-15): how long an `ear` line took from the
 * page's stamp to here, on the same machine's wall clock. And how old the
 * sound itself is when it lands (PLAN 54i-13a): a line from the Mac's ear
 * while the System audio tap is the source carries `heard`, when the Mac's tap
 * heard the sample the reading ends on (on the page's clock, as `at` is), so
 * `tapAge` is the whole road, tap to helper: the app's packing, the bridge,
 * the page's scheduling cushion, the ear's window and hop, the page's queue
 * and the lane. `earHop` is the last two of those, so the difference between
 * them is what 54i-13b's ear on the tap's own queue can take away.
 */
let fingerLane = plate.makeFingerLane();
let fingerMapLast = null;
const earHops = [];
const tapAges = [];
const fingerClock = () => ({ now: performance.now(), origin: performance.timeOrigin, pageOrigin: lane.origins.page ?? null });
const hopsRead = () => {
  const c = fingerLane.counts();
  const { swiftHops, pageHops, ...counts } = c;
  return { ...counts, swiftHop: plate.hopStats(swiftHops), pageHop: plate.hopStats(pageHops), earHop: plate.hopStats(earHops), tapAge: plate.hopStats(tapAges) };
};
async function engineIn(raw) {
  /*
   * Swift's own lines (6b-4), never the page's: a batch of fingers, and the
   * page's map of its picture (`fingerMap`, src/engine/macWire.ts's
   * MAC_HELPER_WORDS) that places them. Neither is the engine's or the
   * worker's, so neither reaches the engine as itself: the lane keeps the map
   * and turns the fingers into the engine's own `hands`.
   */
  if (raw?.type === 'fingers') {
    const out = fingerLane.swift(raw, app ? app.shot() : null, fingerClock());
    if (app && out.length) { forwarded.hands = (forwarded.hands ?? 0) + 1; app.send({ type: 'hands', samples: out }); }
    return;
  }
  if (plate.MAC_HELPER_WORDS.includes(raw?.type)) {
    forwarded[raw.type] = (forwarded[raw.type] ?? 0) + 1;
    if (raw.map) { fingerMapLast = raw.map; fingerLane.map(raw.map); }
    return;
  }
  /*
   * The worker's own words (PLAN 13-native-6b-7, src/engine/macWire.ts's
   * MAC_WORKER_WORDS): the page's plate, played on this helper, sends the
   * worker's lane, and two of its messages are the worker's and not the
   * engine shape's (the phone's tilt and the sheet's retry). The cover
   * glass's press was another until the shape took it as `cover`
   * (50d-5e-1b): the reader below reads it now, and it goes to the app's
   * engine with the rest the reader passes. The app's engine serves them as a worker does, so they go to it;
   * the shape's reader would refuse them as unknown.
   */
  if (app && plate.MAC_WORKER_WORDS.includes(raw?.type)) {
    forwarded[raw.type] = (forwarded[raw.type] ?? 0) + 1;
    app.send(raw);
    return;
  }
  // The film's kind (6b-3), in the app's own old form, whoever wrote it, the app or the page's wire: the command it is in the shape (50d-5e-2b, macWire.ts).
  if (app && raw?.type === plate.MAC_FILM_LINE) {
    forwarded.film = (forwarded.film ?? 0) + 1;
    app.send(plate.filmCommand(raw, performance.now()));
    return;
  }
  /*
   * The app's own word for the box its page's canvas lies in (13-native-6b-27i). While a
   * wall is fed, the laptop's window can change size without the surfaces changing (the
   * wall's pixels do not follow it), so no resize goes, and DawnPlate.swift tells the box
   * alone, as `resizePlate` in dawnplate-app.ts tells it after a resize. It is the worker
   * lane's word and not the shape's, so the reader below refused it: a crash fault to the
   * app for every step of the drag, and an engine that went on placing a press by the old
   * box. A box with no size would divide a press by nothing, so it is let go here.
   */
  if (raw?.type === 'rect') {
    const r = raw.rect ?? {};
    const box = { left: r.left, top: r.top, width: r.width, height: r.height };
    if (app && Object.values(box).every(Number.isFinite) && box.width > 0 && box.height > 0) {
      forwarded.rect = (forwarded.rect ?? 0) + 1;
      app.send({ type: 'rect', rect: box });
    }
    return;
  }
  let m = plate.readEngineIn(raw);
  // No word of a failed open here (13-native-6b-29, `openFailed` below): the reader looks at
  // the `type` only and `open` is a type it knows, so a line it drops is never an open.
  if (!m) { say({ type: 'fault', kind: 'crash', message: `no engine message of type ${JSON.stringify(raw.type)} in version ${plate.ENGINE_WIRE_VERSION}` }); return; }
  if (m.type === 'ear' && lane.origins.page !== undefined) {
    earHops.push(performance.timeOrigin + performance.now() - (lane.origins.page + m.at));
    if (earHops.length > 2000) earHops.splice(0, earHops.length - 2000);
    if (typeof m.heard === 'number') {
      tapAges.push(performance.timeOrigin + performance.now() - (lane.origins.page + m.heard));
      if (tapAges.length > 2000) tapAges.splice(0, tapAges.length - 2000);
    }
  }
  if (m.type === 'hands') {
    // The page's hands, less the moves of a finger Swift already moved (and plus a claimed finger's held point).
    const samples = fingerLane.page(m.samples, fingerClock());
    if (!samples.length) return;
    m = { ...m, samples };
  }
  /*
   * A new engine (the page's plate rebuilt, 6b-13: the process outlives it)
   * starts with no finger of the last one's held or claimed; the map is the
   * window's, not the engine's, so it carries until the page sends the next.
   */
  if (m.type === 'open') { fingerLane = plate.makeFingerLane(); if (fingerMapLast) fingerLane.map(fingerMapLast); earHops.length = 0; tapAges.length = 0; }
  try {
    if (m.type === 'open') {
      if (m.target.kind !== 'surfaces') throw new Error(`the helper draws into IOSurfaces, not a ${m.target.kind}`);
      /*
       * The surfaces are the page canvas's box at the screen's scale
       * (13-native-6b-14): the app lays its layer under the web view's
       * canvas, so the plate is that canvas's shape, as a page's own is. The
       * open carries the box in points and the scale as its dpr, the
       * worker's own open (src/components/plateWorker.ts); until 6b-14 the
       * app sent a square in pixels with a dpr of 1, which this reads the
       * same.
       */
      ({ width, height } = surfacePixels(m.width, m.height, m.dpr));
      /*
       * A second open (13-native-6b-13): the page rebuilt itself (a reload,
       * or its own remount after a GPU loss) and opens again. Until 6b-13 the
       * helper refused it and the window kept a dead engine's last frame; now
       * the engine there is closed first, as a worker's would be, and a new
       * one mounts on the same surfaces, imported again on its device below.
       */
      if (app) { app.close(); closedApps.push(app); app = null; lives.closes++; }
      lives.opens++;
      /*
       * The app's own engine, frame loop and all (13-native-6b-6): what the
       * page's worker runs, mounted on a canvas facade whose frames are the
       * app's surfaces (scripts/dawnplate-app.ts). It lays the look, steps
       * it at the app's pace and plays everything the frame loop plays: the
       * cords, the hands, the bubbles, the music, the dish's turning, the
       * rings, evolve, the back layer and the phrase.
       */
      // The film's opener (6b-3): the engine opens each surface a film picture names on its own device, through it.
      app = await plate.openApp(m, say, undefined, film.opener);
      // The lane keeps the look and desk and stamps each patch's lag; the engine plays them.
      lane.open(m, { settings: m.settings, over: null });
      // The surfaces, imported on this engine's device: on a second open that is a new device (the ids are the same: the Mac app re-targets every open to its window's own).
      // In the format the open names (the app made them so; the engine above refused to configure any other).
      await openSurfaces(app.device, m.target.ids, m.target.format ?? 'bgra8unorm');
      const adapter = await gpu.requestAdapter();
      say({ type: 'ready', adapter: adapter?.info?.description ?? '', features: [...app.device.features], grid: plate.gridOf(m.settings), stepRate: 60 });
    } else if (m.type === 'close') {
      /*
       * The engine ends; the helper and its surfaces stay, for the next open
       * (6b-13). Frames asked in between are answered undrawn (see `draw`).
       * The end of standard input, or `quit`, ends the process.
       */
      if (app) { app.close(); closedApps.push(app); app = null; lives.closes++; }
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
    // An engine `openApp` closed itself on the way out: its late posts are counted with the other closed engines'.
    if (e?.late) closedApps.push({ late: e.late });
    const message = String(e?.stack ?? e).slice(0, 600);
    say({ type: 'fault', kind: 'crash', message });
    if (m.type === 'open') { closeHalfOpen(); openFailed(message); }
  }
}

/*
 * An open this helper could not finish (13-native-6b-29), said to the app
 * in a word of the helper's own, after the fault the page gets.
 *
 * Reported 2026-12-24 from the native app with the plate under the page:
 * the stage stood on "Starting the graphics" for good. The open had thrown
 * in openSurfaces ("importIOSurface: no IOSurface 280") 1.90 s after launch,
 * the catch above said its `crash` fault, and the helper lived on, drawing
 * nothing. The app gives the page its plate back when the helper ends or
 * cannot start; it had no way to tell this fault from the ones that cost
 * nothing. `crash` is also what a message of an unknown type says, and a
 * look before any open, and a frame that threw; a lost device says a fault
 * and mounts again by itself; so neither the kind nor "before the first
 * `ready`" is the line (a page that rebuilt and opened again, 6b-13, can
 * fail the same way an hour in). The line is that an `open` came in and
 * will not be answered with `ready`, and only this function's one caller
 * knows it: the catch around the open. (The wire's reader cannot fail an
 * open: it reads the `type` alone, so an open with a field missing reaches
 * the catch like any other that throws.)
 *
 * So it is said here, once per failed open, as `{ "resized": null, … }` is
 * said for a resize: no `type`, so it is not the engine's wire (the page
 * never sees it, and the fault's shape, which the page and the worker share,
 * stays as it was). The app reads it in PlateFallback.openFailed and takes
 * the plate back as it does for a helper that ended (mac/README.md). An
 * engine the open mounted before it threw is closed first (`closeHalfOpen`,
 * below), so nothing is left running behind the word.
 * `npm run enginehelper -- --open-only` holds the word; `npm run macshell`
 * holds the app's reading of it.
 */
function openFailed(message) {
  say({ opened: null, error: message });
}

/*
 * An open can fail after its engine mounted: `openApp` answers, then a surface will not import
 * (13-native-6b-29d). That engine used to stay in `app`, so a helper that had just said it could
 * not open went on taking settings, drawing nothing anyone could see, and answered a resize as if
 * the plate were up. It is closed as a second open closes the first. (One that `openApp` itself
 * gave up on, after its engine started, never reaches `app`: `openApp` closes it before it rejects,
 * 13-native-6b-29k.) A close that throws may not cost the app the word it is waiting for.
 */
function closeHalfOpen() {
  if (!app) return;
  const half = app;
  app = null;
  closedApps.push(half);
  lives.closes++;
  try { half.close(); } catch (e) { say({ type: 'fault', kind: 'crash', message: `closing a failed open: ${String(e?.stack ?? e).slice(0, 500)}` }); }
}

/*
 * `{"read":i}`: surface i read back (the last frame drawn into it), with what
 * the lane holds, for a check. Only the helper's own textures can be read:
 * an IOSurface is the app's to read (`--png` writes the wall's last one).
 */
async function readBack(i) {
  const s = surfaces[i];
  if (!s?.own) { say({ error: `surface ${i} is not the helper's own to read` }); return; }
  const px = await readTexture(surfacesOn, s.texture, surfacesW, surfacesH, surfacesFormat);
  // The texture's own sides, not the host's surfacesW/H: a check that the wall was remade at
  // the new size (enginehelper-size) must see the surface itself, or a resize that changed
  // the numbers and not the textures would read back its own claim.
  say({ read: i, size: s.texture.width, width: s.texture.width, height: s.texture.height, ...frameStats(px, surfacesW, surfacesH), lane: laneRead() });
}

/*
 * What the lane holds, as a `read` reply says it under `lane` and as
 * `{"lane":true}` answers it alone (54i-13f): the settings and desk held, the
 * lines forwarded, the lives, the clock, the film, the hops (`fingers`: the
 * Swift and page fingers' hops, the ear's hop and the tap's age) and the
 * engine's own report; with no engine open, the frame lane's few.
 *
 * Why a word of its own. A `read` reads a surface's pixels back first, and
 * only the helper's own textures can be read, so in the Mac app, whose
 * surfaces are IOSurfaces, this never left the helper: the MacBook Pro's
 * readings of the tap's age (54i-13a, 54i-13e) each needed a print added to
 * this file by hand, in a clone the reading then had to keep apart from the
 * build it measured. The word reads no pixel, so it answers on any surface,
 * and the app asks it every five seconds (DawnPlate.swift, `askLane` and
 * `laneEvery`) and writes the latest answer in each results file with how
 * old it is and how many have come (`lane`, `laneAge`, `laneAnswers`), where
 * the reading now is: `lane.fingers.tapAge`. One function for both, so a
 * `read` in a check and the app's file cannot come to say different things;
 * `npm run enginehop` holds the two to the same fingers and keys, and asks
 * the word of a helper whose surfaces `read` refuses.
 *
 * What an ask costs. It is answered in the helper's one line of work, so a
 * frame asked for behind it waits. Each of the four lists of hops is sorted
 * for its median, and the ear's two hold two thousand readings at the most
 * (the cap where they are pushed). Measured on this harness with both full:
 * 0.57 ms at the median and 1.26 ms at the most of twenty asks, once in five
 * seconds, against a frame's 8.33 ms at 120 a second. `npm run enginehop`
 * holds the median under 2 ms with the lists full and each at exactly its
 * cap: with the cap taken off it read 2012 readings and went red, and with
 * a 3 ms wait added here it read 3.69 ms and went red.
 */
function laneRead() {
  const held = { settings: lane.settings ? Object.keys(lane.settings).length : 0, desk: lane.desk, lags: lane.lags, looks: lane.looksTaken };
  lives.late = {};
  for (const a of closedApps) for (const [k, v] of Object.entries(a.late)) lives.late[k] = (lives.late[k] ?? 0) + v;
  return app ? { ...held, forwarded, lives, clock: clock.state(), film: film.report(), fingers: hopsRead(), app: app.report() } : { ...held, lives, clock: clock.state(), unserved: lane.unserved, over: run?.over };
}

/*
 * `{"grab":true}` or `{"grab":"<file.png>"}`: the picture as the engine's own
 * `grabFrame` reads it (the crash report's frame, the snapshot; 13-native-6b-10),
 * which on the Mac reads through the facade's readable texture since the
 * app's IOSurfaces cannot be copied from. The answer is what a check needs
 * of it: its size, the surfaces' format, how much is lit and not black, in
 * how many colours, the colour space the engine configured (`space`, 6b-19),
 * whether the engine said it painted, how long the grab
 * took and how many frames the facade has drawn for grabs. With a file name
 * the picture is written there too (8-bit: a half-float frame is clamped at
 * white by the grab; tagged Display P3 when the engine drew in it).
 */
async function grabBack(to) {
  if (!app) { say({ grab: null, error: 'no engine to grab a frame from' }); return; }
  const t0 = performance.now();
  const g = await app.grab();
  if (!g) { say({ grab: null, error: 'the engine has no stage to grab' }); return; }
  if (typeof to === 'string') writeFileSync(to, png(g.pixels, g.width, g.height, app.colorSpace === 'display-p3'));
  const st = frameStats(g.pixels, g.width, g.height, true);
  say({ grab: { width: g.width, height: g.height, format: app.format, space: app.colorSpace, surfaces: surfacesFormat, painted: g.painted, lit: st.lit, nonzero: st.nonzero, colours: st.colours, hash: st.hash, thumb: st.thumb, ms: +(performance.now() - t0).toFixed(1), grabs: app.grabs }, film: film.report() });
}

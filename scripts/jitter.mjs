#!/usr/bin/env node
/**
 * The jitter run: the launch measure for "no jitter" (PLAN.md 47p-7c, launch
 * tier V1). Each look filmed through the app's own Record button and every
 * frame of the take read for repeated, skipped and missing frames with
 * reelreader's frame-cadence read (0.3.7, R-166).
 *
 *   npm run jitter                                 the six looks the soak covers, 60 s each, on the Mac
 *   npm run jitter -- --looks classic,ferro-paint --seconds 30
 *   npm run jitter -- --control                    the recorder's control alone: planted misses found (the check)
 *   npm run jitter -- --control --control-kind twin  the same in the take's twin (WebGPU, detail, sound)
 *   npm run jitter -- --out ~/cg-scratch/jitter-1  where the table and the takes go
 *   npm run jitter -- --no-build                   the looks on the dist/ already built
 *   npm run jitter -- --twin-beside                the twin recorded on each look's page too
 *   npm run jitter -- --capture submit             every take captured at the frame's submit, not on a timer
 *   npm run jitter -- --display native             the screen's own scale, fullscreen (Retina: 2 px; controls too)
 *   npm run jitter -- --screen external            fullscreen on the projector, at its own scale (controls too)
 *
 * On the Air, under the film lock (it holds the GPU for about two minutes a look):
 *
 *   node ~/cg-scratch/bin/maclock.mjs run --label jitter -- npm run jitter
 *
 * Why a new run, when `npm run smooth` and `npm run stutter` exist. Those read
 * the page's own clock (requestAnimationFrame stamps, the solver's two-step
 * frames): what the app thinks it drew. Nothing read what was seen. The
 * reelreader reads at 4 to 10 pictures a second could not see a 16 ms hitch
 * (the 0.3.5 findings, 2026-12-05), so "no jitter", the first launch need
 * (PLAN "Launch focus", V1), had no measure on the picture itself. This reads
 * the picture: the Record button's take (the plate alone, as the owner
 * records it, `scripts/recorder.mjs`), every frame, as a viewer gets it.
 *
 * What each row says (the sums and the bar are `scripts/jittermarks.mjs`, with
 * the reasons for each, and its known answers are `npm run jittermarks`):
 *
 *   hitches/min   the take's repeated, skipped and missing frames a minute,
 *                 after the recorder's first instant, a skip closing a gap
 *                 folded into it (one miss, one hitch);
 *   worst         the longest, in ms past one refresh, and where;
 *   clock         how even the take's frame clock is (interval CV);
 *   page missed   refreshes the page's own requestAnimationFrame missed in
 *                 the same seconds: when the take's hitches match these, the
 *                 page (the app or the browser) missed its refresh; when the
 *                 page is on time and the take still hitches, the picture
 *                 stepped unevenly (the step clock) or the recorder dropped it;
 *   two-step      frames the step clock gave two or more steps, and of those
 *                 the late ones (after a long frame), as `npm run stutter`
 *                 counts them, over the take;
 *   presents      new pictures the app put in its canvas a refresh, with the
 *                 refreshes given none and the extra ones (`presentsRead`);
 *   GPU done      how long after the frame's submit the GPU had finished it,
 *                 p50 and p90 in ms and the p90 in refreshes (`gpuDoneRead`);
 *   twin beside   with `--twin-beside`, the control's twin recorded on the
 *                 look's own page in the same seconds: its hitches a minute.
 *
 * Why the last three (PLAN 47p-7c-2i). The first table's Ferro Paint hitched
 * 313 times a minute with the page missing no refresh, and the page clock
 * alone could not say whose those were. 2b read it by hand on the Air: the app
 * presents once every refresh, but its frames finish on the GPU 74 ms (p50)
 * after their submit, and `captureStream(60)` copies the canvas on its own
 * timer, so it keeps finding the last picture still in the queue; the same
 * twin that records clean alone drops a third of its frames beside the look.
 * Those were three probes run once; they are now three columns of every run,
 * so a look's row says which of the page, the GPU's queue and the capture
 * holds its hitches, and the fix for each (47p-7c-2j, the capture) can be
 * read off the next table rather than a new probe. The twin beside is off by
 * default: two full-size WebGPU canvases on one page cost the look refreshes
 * of its own (2b: 184 to 323 missed), so it says what a look's GPU load does
 * to a capture, not how the look records.
 *
 * And `--capture submit`, the other capture (47p-7c-2i): the take's stream is
 * made with `captureStream(0)` and asked for a frame (`track.requestFrame()`)
 * right after each of the app's frames is submitted, so a frame is copied
 * once per picture the app made, never by a 60 Hz timer racing the queue. It
 * is the harness's, not the app's: an init script turns the Record button's
 * `captureStream(fps)` into that (`LOOK_HOOKS`), and the controls are recorded
 * the same way, so the floor is the same capture's. 2b tried it once by hand:
 * on a GPU-loaded twin it took 763 hitches a minute to 6, and on the looks it
 * recovered frames (Ferro 940 to 1430 of 1800) but left them hitching
 * (478 and 393 a minute) while their frames finished two to eight refreshes
 * late. Since 47p-7c-2w-e-5 the app's recorder does it itself
 * (lib/takeFrame.ts: `captureStream(0)`, a frame asked per image the plate
 * draws, held to the take's frame rate; `scripts/macshell-live.mjs` holds it
 * to `fps`), so in `timer` the looks are recorded the app's new way while the
 * controls still record at `captureStream(60)`: for a like-for-like floor run
 * `--capture submit` until the controls record as the app does (PLAN
 * 47p-7c-2w-e-5c).
 *
 * And the control. Before the looks, in the same browser, a canvas the size
 * of the take draws a moving band every refresh and is recorded the way the
 * app records (its MIME, bitrates and chunking; a WebGPU canvas with detail
 * and a sound track, the take's twin, see `controlTake`): its hitches a minute
 * are the browser's and the recorder's floor, which a look is held to plus the
 * bar. The full run records three more first, each one change short of the
 * twin, so the table says what the recorder drops frames for. A second twin
 * take leaves out three planted refreshes, at known times; the read must find
 * each, within three refreshes of where it was planted, or nothing the table
 * says can be trusted. `--control` runs only the first control, clean and
 * planted (or the kind `--control-kind` names), and is the check (`tools` shard, on the Mac), since a cloud box's Chromium has a
 * recorder but no real GPU, and CI's Linux shards have Chromium or ffmpeg,
 * never both.
 *
 * It measures and does not gate: like `npm run smooth`, a look over the bar is
 * a row marked over, never a red CI. Writes `<out>/jitter.md` and
 * `<out>/jitter.json`; the takes are kept beside them (`--no-keep` drops them).
 */
import { execSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { cadenceRead } from 'reelreader/scripts/watchcadence.mjs';
import { findFfmpeg } from 'reelreader/scripts/watch.mjs';
import { launchChromium, port } from './chromium.mjs';
import { contextOptions, displayOptions, fillScreen, launchOptions, openDisplayPage, placeWindow, readDisplay, readMacDisplays } from './display.mjs';
import { engineQuery } from './frame.mjs';
import { engineSide, onWorker, workerQuery } from './engineside.mjs';
import { AUTOPLAY, withBand, recordTake, untilRunning } from './recorder.mjs';
import { resolveChromium, startPreviewServer } from './stutter.mjs';
import { JITTER, dropsOf, gpuDoneRead, presentsRead, rafMisses, verdict } from './jittermarks.mjs';
import { barFor, barLine, whichMac } from './macbars.mjs';

/* The control's plant and its read, the Mac's own where it has them (PLAN 50h-5, scripts/macbars.mjs). */
const JC = barFor('jitterControl').value;

const argv = process.argv.slice(2);
const arg = (name, dflt) => { const i = argv.indexOf(`--${name}`); return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : dflt; };
const has = name => argv.includes(`--${name}`);
const CONTROL_ONLY = has('control');
const SECONDS = Number(arg('seconds', 60));
const CONTROL_SECONDS = Number(arg('control-seconds', CONTROL_ONLY ? 12 : 30));
const TWIN_BESIDE = has('twin-beside');
const CAPTURE = arg('capture', 'timer');
if (!['timer', 'submit'].includes(CAPTURE)) { console.error('--capture is timer (the Record button as the app records it, a frame asked per image since 47p-7c-2w-e-5; the controls at captureStream(60)) or submit (captureStream(0) and a frame asked for at each submit, looks and controls)'); process.exit(2); }
/*
  `--worker` (50c-2g) loads the show with its engine in the worker. The page
  keeps the Record button, so the take and its hitches are still read from
  the file, but LOOK_HOOKS wrap `GPUCanvasContext.getCurrentTexture` and
  `GPUQueue.submit` on the page, and on the worker path both run in the
  worker: the presents and GPU-done columns would come back empty and read
  as "no presents" (a wrong number, not a missing one), and `--capture submit`
  would never be asked for a frame. So `--capture submit` is refused there,
  and the two columns are left as a dash with a problem that says why
  (hooks in the worker are PLAN 50c-2k).
*/
const WORKER = onWorker();
if (WORKER && CAPTURE === 'submit') { console.error('--capture submit asks a frame at each submit, and the submit is in the worker under --worker (PLAN 50c-2k): run it without --worker'); process.exit(2); }
// Lava Lamp is on hold (src/lib/lavaHold.ts, PLAN 54r-1n-n): a show cannot reach it, and the app opened on it plays its stand-in, so the default no longer names it.
const LOOKS = arg('looks', 'classic,soap-film,oil-and-water,chemical-clock,ferro-paint').split(',').map(s => s.trim()).filter(Boolean);
/*
  The page, the controls' as well as the looks' so the twin stays the take's
  size: the old 1440×900 at one pixel, or (`--display native`, `--screen
  internal|external|<label words>`) the screen's own scale, fullscreen on the
  screen asked for, each row naming its display (scripts/display.mjs, PLAN
  47p-7c-2q).
*/
const DISPLAY = (() => { try { return displayOptions(argv); } catch (e) { console.error(e.message); process.exit(2); } })();
/*
  ffmpeg as reelreader finds it: $FFMPEG, the PATH, then the static build the
  imageio-ffmpeg wheel ships. GitHub's macOS image has no ffmpeg on the PATH,
  and the tools shard installs that wheel for this read and loopseam's
  (checks.yml, "ffmpeg, to watch a take"); a bare 'ffmpeg' here exited 2 on
  it in 0 s on every main deploy from #1279 on (PLAN 19ak-39a).
*/
const FF = findFfmpeg();
const sha = (() => { try { return execSync('git rev-parse --short HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch { return 'tree'; } })();
const OUT = path.resolve(arg('out', path.join(os.homedir(), 'chromaglass-films', 'jitter', `${new Date().toISOString().slice(0, 10)}-${sha}`)));
// Headed on the Mac: a headless Chromium paces requestAnimationFrame by its
// own timer, not the display's refresh, and the display is what is judged.
const HEADED = process.platform === 'darwin' ? !has('headless') : has('headed');
fs.mkdirSync(OUT, { recursive: true });

if (!FF) { console.error('no ffmpeg ($FFMPEG, the PATH or imageio-ffmpeg): the read decodes every frame with it'); process.exit(2); }

const n1 = v => (v == null || !Number.isFinite(v) ? '–' : v.toFixed(1));
const readTake = async file => {
  try { return await cadenceRead({ ff: FF, seek: ['-i', file] }); }
  catch (e) { return { error: String(e.message ?? e).split('\n')[0] }; }
};

/**
 * The control, made the way the app makes its take (PLAN 47p-7c-2a). The first
 * Air run (12-06) put Lava Lamp at 53 hitches a minute and Ferro Paint at 177
 * with the page missing no refresh at all, and Ferro with a gap every second at
 * x.955 s: hitches the page never had, so the recorder's, which a floor should
 * have excused. It could not, because the control was not the take. It was a
 * 2D canvas painting one flat band, recorded with no sound; the app records
 * its WebGPU canvas (`captureStream` straight from it, `src/hooks/useRecorder.ts`,
 * no proxy on a Pro or local tier) with the band's sound muxed in as Opus at
 * 320 kb/s, VP9 at 12 Mb/s, `rec.start(1000)`, and the picture is a fluid,
 * detailed in every frame, which costs a software VP9 encoder far more than
 * a smooth gradient. Each of those is a way a recorder can drop a frame that
 * the old control could never show.
 *
 * So the control is now each of them, on or off: the canvas a 2D one or a
 * WebGPU one presenting a render pass every refresh, `busy` a picture with
 * detail at every scale (value noise at 1, 3 and 9 px riding on the band),
 * `audio` an AudioContext's stream destination (the app's band is one, two
 * channels) muxed into the same stream, and the size the page's own: the
 * window times `devicePixelRatio`, which is the top of the governor's ladder
 * (`canvasPixelsFor` in `src/lib/platform.ts`). The MIME types, bitrates and
 * chunking are the app's. The full run records four clean controls, adding
 * one change at a time (the old control; WebGPU; with sound; with detail),
 * so the table says which of them the recorder drops frames for; the last is
 * the take's twin and is the floor, and the planted misses are left out of
 * it. Where there is no WebGPU adapter (GitHub's Mac VM may have none) the
 * twin falls back to the 2D canvas and says so on its row.
 *
 * The picture is the same in every kind: one tile (the band's gradient, times
 * the noise when busy) slid 2 px a refresh, repeating, never jumping (the
 * first control wrapped one bar every 8 s, which read as a 140 ms skip:
 * the review of #1279). The WebGPU canvas samples the tile as a repeating
 * texture at the same offset the 2D one paints its pattern at, so the two
 * differ only in how the frame reaches the recorder.
 */
const CONTROLS = [
  { name: 'old', label: '2D canvas, flat, silent (the first control)', canvas: '2d', busy: false, audio: false },
  { name: 'webgpu', label: 'WebGPU canvas, flat, silent', canvas: 'webgpu', busy: false, audio: false },
  { name: 'sound', label: 'WebGPU canvas, flat, with sound', canvas: 'webgpu', busy: false, audio: true },
  { name: 'twin', label: 'WebGPU canvas, detailed, with sound (the take\'s twin)', canvas: 'webgpu', busy: true, audio: true },
];
const TWIN = CONTROLS[CONTROLS.length - 1];
/*
  The floor, and the take the misses are planted in: the twin on a full run.
  `--control` alone (the check on GitHub's Mac VM, `tools`) keeps the first
  control unless `--control-kind` names another: that check proves the read
  finds a dropped frame, which a plain canvas proves as well as the twin, and
  a VM with no WebGPU adapter or a slow software encoder would turn the twin's
  own drops into a red that says nothing about the read.
*/
const FLOOR = CONTROLS.find(k => k.name === arg('control-kind', CONTROL_ONLY ? 'old' : TWIN.name));
if (!FLOOR) { console.error(`--control-kind is one of ${CONTROLS.map(k => k.name).join(', ')}`); process.exit(2); }

/**
 * The control's page side, run in the page by `page.evaluate`: a canvas of the
 * kind asked, drawn every refresh for `seconds` but at `plant`, recorded the
 * app's way, the take left on `window.__cgTakes[key]` for `pullTake`.
 * `beside` puts it under a look's own page instead of on an empty one (the
 * twin beside, fixed behind the plate, its context and canvas marked so the
 * look's hooks count none of its presents and leave its capture alone).
 * `capture` 'submit' asks the track for each frame after its paint, as
 * `LOOK_HOOKS` does for the app's take.
 */
async function controlPage({ seconds, plant, kind, capture, beside = false, key, perRefreshes = null, width = null, height = null }) {
  // Size the twin to the size asked (each look's canvas, 47p-7c-2q-d), or
  // beside a look to the look's own plate canvas, falling back to the window's
  // backing pixels when neither is given. Styled 100vw×100vh so a 1x canvas
  // fills a 2x window the way the app's plate canvas does.
  const plate = beside ? (document.getElementById('liquid-canvas') ?? [...document.querySelectorAll('canvas')].find(x => !x.dataset.cgTwin && x.width > 0 && x.height > 0)) : null;
  const w = width ?? (plate?.width || Math.round(innerWidth * devicePixelRatio));
  const h = height ?? (plate?.height || Math.round(innerHeight * devicePixelRatio));
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  c.dataset.cgTwin = '1';
  c.style.cssText = beside ? 'position:fixed;left:0;top:0;width:100vw;height:100vh;z-index:-1;pointer-events:none' : 'width:100vw;height:100vh;display:block';
  document.body.appendChild(c);
  // The tile: the band's gradient, a quarter of the width wide, times
  // noise at three scales when busy (256 rows of it, repeating down).
  const band = Math.round(w / 4), th = kind.busy ? 256 : 1;
  const tile = document.createElement('canvas'); tile.width = band; tile.height = th;
  const tg = tile.getContext('2d'), gr = tg.createLinearGradient(0, 0, band, 0);
  gr.addColorStop(0, '#f80'); gr.addColorStop(0.5, '#08f'); gr.addColorStop(1, '#f80');
  tg.fillStyle = gr; tg.fillRect(0, 0, band, th);
  if (kind.busy) {
    let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const layer = cell => { const cw = Math.ceil(band / cell) + 1, ch = Math.ceil(th / cell) + 1; const v = Float32Array.from({ length: cw * ch }, rnd); return (x, y) => { const i = Math.floor(x / cell), j = Math.floor(y / cell), fx = x / cell - i, fy = y / cell - j; const at = (a, b) => v[(b % ch) * cw + (a % cw)]; return (at(i, j) * (1 - fx) + at(i + 1, j) * fx) * (1 - fy) + (at(i, j + 1) * (1 - fx) + at(i + 1, j + 1) * fx) * fy; }; };
    const coarse = layer(9), mid = layer(3), fine = layer(1);
    const img = tg.getImageData(0, 0, band, th);
    for (let y = 0; y < th; y++) for (let x = 0; x < band; x++) {
      const k = 0.35 + 0.45 * coarse(x, y) + 0.35 * mid(x, y) + 0.25 * fine(x, y), o = (y * band + x) * 4;
      for (let ch = 0; ch < 3; ch++) img.data[o + ch] = Math.min(255, img.data[o + ch] * k);
    }
    tg.putImageData(img, 0, 0);
  }
  let used = kind.canvas, paint;
  if (kind.canvas === 'webgpu') {
    const adapter = await navigator.gpu?.requestAdapter().catch(() => null);
    if (!adapter) used = '2d (no WebGPU adapter here)';
    else {
      const device = await adapter.requestDevice();
      const ctx = c.getContext('webgpu'), format = navigator.gpu.getPreferredCanvasFormat();
      ctx.configure({ device, format, alphaMode: 'opaque' });
      window.__cgTwinCtx = ctx;
      const tex = device.createTexture({ size: [band, th], format: 'rgba8unorm', usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST | GPUTextureUsage.RENDER_ATTACHMENT });
      device.queue.copyExternalImageToTexture({ source: tile }, { texture: tex }, [band, th]);
      const ubuf = device.createBuffer({ size: 16, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
      const mod = device.createShaderModule({ code: `
        struct U { off: f32, band: f32, th: f32, pad: f32 };
        @group(0) @binding(0) var<uniform> u: U;
        @group(0) @binding(1) var s: sampler;
        @group(0) @binding(2) var t: texture_2d<f32>;
        @vertex fn vs(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f {
          var p = array(vec2f(-1.0, -1.0), vec2f(3.0, -1.0), vec2f(-1.0, 3.0));
          return vec4f(p[i], 0.0, 1.0);
        }
        @fragment fn fs(@builtin(position) p: vec4f) -> @location(0) vec4f {
          return textureSample(t, s, vec2f((p.x - u.off) / u.band, p.y / u.th));
        }` });
      const pipe = device.createRenderPipeline({ layout: 'auto', vertex: { module: mod, entryPoint: 'vs' }, fragment: { module: mod, entryPoint: 'fs', targets: [{ format }] }, primitive: { topology: 'triangle-list' } });
      const bind = device.createBindGroup({ layout: pipe.getBindGroupLayout(0), entries: [
        { binding: 0, resource: { buffer: ubuf } },
        { binding: 1, resource: device.createSampler({ addressModeU: 'repeat', addressModeV: 'repeat' }) },
        { binding: 2, resource: tex.createView() },
      ] });
      paint = x => {
        device.queue.writeBuffer(ubuf, 0, new Float32Array([x, band, th, 0]));
        const enc = device.createCommandEncoder();
        const pass = enc.beginRenderPass({ colorAttachments: [{ view: ctx.getCurrentTexture().createView(), loadOp: 'clear', storeOp: 'store', clearValue: [0, 0, 0, 1] }] });
        pass.setPipeline(pipe); pass.setBindGroup(0, bind); pass.draw(3); pass.end();
        device.queue.submit([enc.finish()]);
      };
    }
  }
  if (!paint) {
    const g = c.getContext('2d'), pattern = g.createPattern(tile, 'repeat');
    paint = x => { g.setTransform(1, 0, 0, 1, x - band, 0); g.fillStyle = pattern; g.fillRect(0, 0, w + band, h); g.setTransform(1, 0, 0, 1, 0, 0); };
  }
  // The app's choices: its MIME lists, its bitrates, its chunking.
  const mime = (kind.audio ? ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'] : ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm']).find(m => MediaRecorder.isTypeSupported(m));
  const stream = c.captureStream(capture === 'submit' ? 0 : 60), track = stream.getVideoTracks()[0];
  let ac = null;
  if (kind.audio) {
    ac = new AudioContext(); await ac.resume();
    const osc = ac.createOscillator(), amp = ac.createGain(), dest = ac.createMediaStreamDestination();
    osc.frequency.value = 110; amp.gain.value = 0.2; osc.connect(amp).connect(dest); osc.start();
    for (const t of dest.stream.getAudioTracks()) stream.addTrack(t);
  }
  const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 12e6, ...(kind.audio ? { audioBitsPerSecond: 320000 } : {}) });
  const chunks = []; rec.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
  /*
    A planted miss is one frame of the take, not one refresh of the screen
    (PLAN 47p-7c-2o). The take is captured at 60 a second (`captureStream(60)`,
    the app's), so on a 60 Hz screen one undrawn refresh is one missing frame;
    on the owner's 120 Hz screen it is half of one, and the capture copies the
    canvas a refresh older, which no read of a 60 fps file can see: the first
    run there found 0 of 3. So the page's refresh is read first (the median of
    thirty intervals), and a miss leaves undrawn as many refreshes as one
    captured frame spans (two at 120 Hz). Captured at each submit, every
    drawn refresh is a frame, and one refresh is one frame again. Rounded up
    (less a twentieth, for a 60 Hz median read a touch short), so at 144 Hz
    it is three refreshes, 20.8 ms, never less than a captured frame.
    A Mac with its own bar names the count (`perRefreshes`, PLAN 50h-5): on
    the 120 Hz MacBook Pro two were not enough, because the capture's own
    limiter already leaves three-refresh intervals in a clean take (see
    scripts/macbars.mjs), so a two-refresh hole could read as one of them.
  */
  const gaps = [];
  for (let prev = await new Promise(requestAnimationFrame); gaps.length < 30;) { const t = await new Promise(requestAnimationFrame); gaps.push(t - prev); prev = t; }
  const refreshMs = gaps.sort((a, b) => a - b)[gaps.length >> 1];
  const per = capture === 'submit' ? 1 : perRefreshes ?? Math.max(1, Math.ceil(1000 / 60 / refreshMs - 0.05));
  const planted = [], todo = [...plant];
  let first = null, skip = 0;
  const draw = now => {
    if (first === null) first = now;
    const t = (now - first) / 1000;
    if (todo.length && t >= todo[0]) { planted.push(t); todo.shift(); skip = per - 1; }
    else if (skip > 0) skip--;
    else { paint((t * 120) % band); if (capture === 'submit') track.requestFrame?.(); }
    if (t < seconds) requestAnimationFrame(draw); else rec.stop();
  };
  rec.start(1000); requestAnimationFrame(draw);
  await new Promise(r => { rec.onstop = r; });
  for (const t of stream.getTracks()) t.stop();
  await ac?.close();
  (window.__cgTakes ??= {})[key] = new Uint8Array(await new Blob(chunks).arrayBuffer());
  return { mime, planted, used, w, h, dpr: devicePixelRatio, hz: 1000 / refreshMs, per };
}

/*
  A take left in the page, brought out 8 MB at a time. A minute at 12 Mb/s is
  90 MB, 120 MB as one base64 string through the DevTools protocol, which the
  30 s controls got away with and a minute's twin beside a look need not.
*/
async function pullTake(page, key) {
  const parts = [];
  for (let at = 0; ; at += 8 << 20) {
    const b64 = await page.evaluate(({ key, at }) => {
      const buf = window.__cgTakes[key], end = Math.min(buf.length, at + (8 << 20));
      if (at >= buf.length) { delete window.__cgTakes[key]; return null; }
      let s = ''; for (let i = at; i < end; i += 0x8000) s += String.fromCharCode(...buf.subarray(i, Math.min(end, i + 0x8000)));
      return btoa(s);
    }, { key, at });
    if (b64 === null) return Buffer.concat(parts);
    parts.push(Buffer.from(b64, 'base64'));
  }
}

/**
 * One control take: the kind above, drawn every refresh but at `plant`
 * seconds, where one refresh is left undrawn. Resolves to the take's file,
 * where each miss was planted (seconds from the recorder's first frame), the
 * canvas it really used and its pixels.
 */
async function controlTake(openPage, kind, name, plant = [], size = null) {
  // A context like a look's, so the window, its pixel ratio and the flags are
  // the take's; on a localhost page, as the app is, since WebGPU wants a secure origin.
  const session = await openPage();
  const { context, page } = session;
  try {
    const placed = await placeWindow(context, page, 'http://localhost', DISPLAY);
    await page.route('http://localhost/jitter-control', r => r.fulfill({ contentType: 'text/html', body: '<!doctype html><body style="margin:0;background:#000;overflow:hidden"></body>' }));
    await page.goto('http://localhost/jitter-control');
    const unfilled = await fillScreen(context, page, DISPLAY);
    const display = await readDisplay(page, placed);
    const got = await page.evaluate(controlPage, { seconds: CONTROL_SECONDS, plant, kind, capture: CAPTURE, key: name, perRefreshes: plant.length ? JC.plantRefreshes : null, width: size?.w ?? null, height: size?.h ?? null });
    const bytes = await pullTake(page, name);
    const file = path.join(OUT, `control-${name}.webm`);
    fs.writeFileSync(file, bytes);
    return { file, mime: got.mime, planted: got.planted, canvas: got.used, pixels: `${got.w}×${got.h}`, dpr: got.dpr, hz: got.hz, per: got.per, display, placeProblem: placed?.problem ?? unfilled ?? null };
  } finally { await session.close(); }
}

/*
  The look page's hooks (PLAN 47p-7c-2i), put in before the app loads. The
  page's refresh stamps, as before. Each new texture the app's canvas hands
  out (`getCurrentTexture`, one per picture presented; a twin beside is left
  out by its context), under the stamp of the frame it came in. Each 'frame' command buffer's submit (the label
  stage.ts gives the picture's encoder, as `npm run framecost` tags them) and
  when the queue said it had done it. And with `capture` 'submit', the Record
  button's `captureStream(fps)` made `captureStream(0)`, its track asked for a
  frame right after each 'frame' submit: the capture 2b tried by hand, in the
  harness and not the app, so a run with and a run without read the same
  build. A canvas marked as the twin keeps the capture it asked for.
*/
function LOOK_HOOKS({ capture }) {
  window.__cgRafStamps = [];
  window.__cgPresents = [];
  window.__cgGpu = [];
  const raf = window.requestAnimationFrame.bind(window);
  const tick = t => { window.__cgRafStamps.push(t); raf(tick); };
  raf(tick);
  if (typeof GPUCanvasContext !== 'undefined') {
    const gct = GPUCanvasContext.prototype.getCurrentTexture;
    // The frame's own stamp, not the time: `tick` was asked first, so it runs
    // first in every frame, and the present is binned by the frame it was
    // drawn in however late in the callback it came (presentsRead).
    GPUCanvasContext.prototype.getCurrentTexture = function () { if (this !== window.__cgTwinCtx) window.__cgPresents.push(window.__cgRafStamps[window.__cgRafStamps.length - 1] ?? -1); return gct.call(this); };
  }
  if (typeof GPUQueue !== 'undefined') {
    const label = new WeakMap();
    const fin = GPUCommandEncoder.prototype.finish;
    GPUCommandEncoder.prototype.finish = function (d) { const cb = fin.call(this, d); label.set(cb, this.label); return cb; };
    const sub = GPUQueue.prototype.submit;
    GPUQueue.prototype.submit = function (cbs) {
      const r = sub.call(this, cbs);
      if ([...cbs].some(cb => label.get(cb) === 'frame')) {
        const row = { sub: performance.now(), done: null };
        window.__cgGpu.push(row);
        // Caught: under headless SwiftShader in a cloud box the promise
        // rejects ("A valid external Instance reference no longer exists"),
        // and an uncaught rejection is a page error on every frame of the look.
        this.onSubmittedWorkDone().then(() => { row.done = performance.now() - row.sub; }, () => { row.done = -1; });
        window.__cgCaptureTrack?.readyState === 'live' && window.__cgCaptureTrack.requestFrame?.();
      }
      return r;
    };
  }
  if (capture === 'submit') {
    const cs = HTMLCanvasElement.prototype.captureStream;
    HTMLCanvasElement.prototype.captureStream = function (fps) {
      if (this.dataset.cgTwin) return cs.call(this, fps);
      const stream = cs.call(this, 0);
      window.__cgCaptureTrack = stream.getVideoTracks()[0];
      window.__cgCaptured = { asked: fps ?? null, width: this.width, height: this.height };
      return stream;
    };
  }
}

/** A take's picture size, as ffmpeg reads its video stream ("1440×900"), or null. */
function pixelsOf(file) {
  const r = spawnSync(FF, ['-hide_banner', '-i', file], { encoding: 'utf8' });
  const m = /Video:.*?\b(\d{2,5})x(\d{2,5})\b/.exec(r.stderr ?? '');
  return m ? `${m[1]}×${m[2]}` : null;
}

const chromium = await resolveChromium();
if (!chromium) { console.error('playwright is not installed.'); process.exit(2); }
const launchOpts = { args: [AUTOPLAY], headless: !HEADED, ...launchOptions(DISPLAY) };
const browser = DISPLAY.display === 'native' && HEADED ? null : await launchChromium(chromium, launchOpts);
const openPage = (extraContext = {}) => openDisplayPage(browser, chromium, launchOpts, { ...contextOptions(DISPLAY), ...extraContext }, DISPLAY);
const report = { sha, at: new Date().toISOString(), headed: HEADED, platform: `${process.platform} ${os.arch()}`, display: DISPLAY, macDisplays: readMacDisplays(), bar: JITTER, seconds: SECONDS, capture: CAPTURE, twinBeside: TWIN_BESIDE, control: null, planted: null, looks: [] };
let failed = 0;
const line = (ok, what, got) => { if (!ok) failed++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}${got !== undefined ? ` (${got})` : ''}`); };

let stop = () => {};
try {
  // The controls, clean, one change at a time (the full run) or the floor's
  // kind alone (`--control`, the check): the twin is the floor on a full run.
  report.controls = [];
  let clean = null, cleanRead = null, floor = null;
  for (const kind of CONTROL_ONLY ? [FLOOR] : CONTROLS) {
    const take = await controlTake(openPage, kind, kind.name);
    const read = await readTake(take.file);
    const drops = dropsOf(read);
    report.controls.push({ name: kind.name, label: kind.label, canvas: take.canvas, pixels: take.pixels, dpr: take.dpr, mime: take.mime, drops, display: take.display?.name, placeProblem: take.placeProblem });
    console.log(`control ${kind.name}, ${CONTROL_SECONDS} s, ${kind.label}: ${take.canvas} canvas ${take.pixels} at ${take.dpr}x, ${take.mime}: ${drops ? `${n1(drops.perMin)} hitches/min, worst ${n1(drops.worstMs)} ms, clock ${n1((drops.intervalCV ?? NaN) * 100)}%` : `not read: ${read?.error}`}`);
    if (kind === FLOOR) { clean = take; cleanRead = read; floor = drops; }
    else if (has('no-keep')) fs.rmSync(take.file, { force: true });
  }
  report.control = { label: FLOOR.label, mime: clean.mime, canvas: clean.canvas, pixels: clean.pixels, read: cleanRead, drops: floor };
  // Cache twin floors by recorded pixel dimensions so a look whose governor
  // draws at another scale (e.g. 1x on a 2x screen, PLAN 47p-7c-2q-d) is
  // judged against a twin sized to that look's own canvas.
  const floors = new Map();
  if (clean.pixels) floors.set(clean.pixels, { take: clean, read: cleanRead, drops: floor });

  // The control with three refreshes left undrawn: each must be found.
  const at = [0.25, 0.5, 0.75].map(f => +(CONTROL_SECONDS * f).toFixed(2));
  const planted = await controlTake(openPage, FLOOR, 'planted', at);
  const plantedDrops = dropsOf(await readTake(planted.file));
  report.planted = { at: planted.planted, drops: plantedDrops };
  line(planted.planted.length === 3, `three captured frames were left undrawn in the control (${planted.per} refresh${planted.per > 1 ? 'es' : ''} each at ${n1(planted.hz)} Hz)`, planted.planted.map(t => `${t.toFixed(3)} s`).join(', '));
  // Found means the miss as the recorder writes it: a gap in the clock of
  // about one refresh (8 to 34 ms), within three refreshes of where it was
  // planted. Any hitch near the time would let a jump in the control's own
  // picture stand in for the read (the review of #1279 made the old control
  // pass with nothing planted).
  //
  // How long a gap must be to be a miss, and how long a clean take's gap may
  // be and still be the recorder's own wobble, are the Mac's (PLAN 50h-5):
  // 8 ms and nothing excused as it was set; on the 120 Hz MacBook Pro the
  // capture limiter's one-refresh wobble (8.3 to 9.7 ms) is excused and a
  // miss must be over a refresh and a half. scripts/macbars.mjs says why.
  console.log(barLine('jitterControl', whichMac()));
  const tol = 3 / 60;
  const isMiss = h => h.kind === 'gap' && h.ms >= JC.missMs && h.ms <= (JC.missMaxMs ?? JITTER.worstMs);
  // Only on the app's own capture (`timer`): captured at each submit, every
  // refresh is a frame and a real drop is one refresh, which the wobble
  // would excuse (the review of this PR).
  const wobbleMs = CAPTURE === 'timer' ? JC.wobbleMs : 0;
  const wobble = h => h.kind === 'gap' && h.ms < wobbleMs;
  for (const t of planted.planted) {
    const hit = plantedDrops?.hitches.find(h => Math.abs(h.t - t) <= tol && isMiss(h));
    line(!!hit, `the read finds the miss planted at ${t.toFixed(2)} s: a one-refresh gap within ${(tol * 1000).toFixed(0)} ms`, hit ? `${hit.kind} at ${hit.t.toFixed(3)} s, ${n1(hit.ms)} ms${hit.folded ? ', a skip folded in' : ''}` : `found ${plantedDrops?.hitches.map(h => `${h.kind} ${h.t.toFixed(3)}`).join(', ') || 'nothing'}`);
    const stray = floor?.hitches.find(h => Math.abs(h.t - t) <= tol && !wobble(h));
    line(floor && !stray, `and the clean take has nothing at ${t.toFixed(2)} s`, stray ? `${stray.kind} at ${stray.t.toFixed(3)} s` : floor ? 'nothing' : 'not read');
  }
  // The clean control must be clean before it serves as a floor: the floor
  // is what a look's rate is excused by (verdict caps the excuse at
  // JITTER.floorMax too, so a recorder that drops frames cannot pass looks).
  // Counted, not rated: in a 12 s control one dropped frame is 5 a minute, so
  // the clean take may drop one, or floorMax a minute over a longer take.
  // A Mac whose recorder wobbles by a refresh (its own bar) has those gaps
  // set aside and counted beside, never more than the read listed: a read
  // past its list (estimated) is held to its whole count.
  const allowed = floor ? Math.max(1, Math.floor(JITTER.floorMax * floor.seconds / 60)) : 0;
  // And no more of them than the Mac's row says a minute: a recorder whose
  // wobble grew past what was measured is not the one the bar was set on.
  const wobbles = floor && !floor.estimated ? floor.hitches.filter(wobble).length : 0;
  const counted = floor ? floor.count - wobbles : 0;
  const wobbleMax = wobbleMs && floor ? Math.floor(JC.wobblePerMin * floor.seconds / 60) : 0;
  line(!!floor && counted <= allowed && wobbles <= wobbleMax && floor.worstMs <= JITTER.worstMs,
    `the clean control is clean: at most ${allowed} hitch${allowed > 1 ? 'es' : ''} in its ${CONTROL_SECONDS} s${wobbleMs ? ` past the recorder's own wobble (at most ${wobbleMax} gaps under ${wobbleMs} ms set aside)` : ''}, none over ${JITTER.worstMs} ms (this machine's recorder can be trusted)`,
    floor ? `${counted}${wobbleMs ? ` (and ${wobbles} wobble${wobbles === 1 ? '' : 's'} set aside)` : ''} of ${floor.count} (${n1(floor.perMin)}/min), worst ${n1(floor.worstMs)} ms` : `not read: ${cleanRead?.error}`);
  if (CONTROL_ONLY) {
    if (!has('keep')) for (const f of [clean.file, planted.file]) fs.rmSync(f, { force: true });
  } else {
    // The looks play the built app, as `npm run smooth` does (its npm script builds first).
    if (!has('no-build')) execSync('npm run build', { stdio: 'inherit' });
    const PORT = port(4368, 'JITTER_PORT');
    ({ stop } = await startPreviewServer(PORT));
    for (const look of LOOKS) {
      const row = { look, problems: [] };
      report.looks.push(row);
      const take = path.join(OUT, `${look}.webm`);
      const session = await openPage({ acceptDownloads: true });
      const { context, page } = session;
      // Each page error once, with its count: a software plate that lost its
      // device threw the same line hundreds of times and drowned the row.
      const errors = new Map();
      try {
        page.on('pageerror', e => { const k = e.message.slice(0, 120); errors.set(k, (errors.get(k) ?? 0) + 1); });
        await withBand(page);
        const eng = engineSide(page);
        await page.addInitScript(LOOK_HOOKS, { capture: CAPTURE });
        const placed = await placeWindow(context, page, `http://localhost:${PORT}`, DISPLAY);
        if (placed?.problem) row.problems.push(placed.problem);
        await page.goto(`http://localhost:${PORT}/?debug&tier=local&look=${encodeURIComponent(look)}&seed=1${engineQuery()}${workerQuery()}`, { waitUntil: 'load' });
        const unfilled = await fillScreen(context, page, DISPLAY);
        if (unfilled) row.problems.push(unfilled);
        await page.waitForTimeout(9000);
        const running = await untilRunning(page);
        row.display = (await readDisplay(page, placed)).name;
        const gpu = await eng.evaluate(() => window.chromaglassDebug?.()?.webgpu ?? null);
        row.gpu = gpu?.label ?? null;
        if (!gpu || gpu.fallback || /swiftshader/i.test(gpu.label ?? '')) row.problems.push(`no hardware WebGPU (${gpu?.label ?? 'none'}): the numbers are a software plate's`);
        if (!running.ok) row.problems.push('the show never ran steadily');
        const counters = () => eng.evaluate(() => { const s = window.chromaglassDebug?.()?.solver?.(); return s ? { frames: [...s.stepFrames], late: s.lateStepFrames } : null; });
        const before = await counters();
        // The twin beside starts with the take and ends a second before it,
        // so its file is out before the Record button's download is waited on.
        const twin = TWIN_BESIDE ? page.evaluate(controlPage, { seconds: SECONDS - 1, plant: [], kind: TWIN, capture: CAPTURE, beside: true, key: 'beside' }).catch(e => ({ error: String(e.message).split('\n')[0] })) : null;
        const got = await recordTake(page, SECONDS, take);
        const after = await counters();
        if (twin) {
          const t = await twin;
          if (t.error) row.problems.push(`twin beside failed: ${t.error}`);
          else {
            const file = path.join(OUT, `${look}-twin-beside.webm`);
            fs.writeFileSync(file, await pullTake(page, 'beside'));
            row.beside = { canvas: t.used, pixels: `${t.w}×${t.h}`, drops: dropsOf(await readTake(file)) };
            if (has('no-keep')) fs.rmSync(file, { force: true });
          }
        }
        if (!got.ok) row.problems.push(got.reason);
        const origin = await page.evaluate(() => performance.timeOrigin);
        const hooked = await page.evaluate(() => ({ stamps: window.__cgRafStamps.splice(0), presents: window.__cgPresents.splice(0), gpu: window.__cgGpu.splice(0), captured: window.__cgCaptured ?? null }));
        const from = got.t0 - origin + JITTER.start * 1000, to = got.t0 - origin + SECONDS * 1000;
        row.page = rafMisses(hooked.stamps, from, to);
        if (WORKER) {
          row.presents = null; row.gpuDone = null;
          row.problems.push('presents and GPU done not measured: the engine runs in the worker, the hooks are on the page (50c-2k)');
        } else {
          row.presents = presentsRead(hooked.stamps, hooked.presents, from, to);
          row.gpuDone = gpuDoneRead(hooked.gpu, row.page ? 1000 / row.page.hz : 1000 / 60, from, to);
        }
        if (CAPTURE === 'submit' && !hooked.captured) row.problems.push('the Record button never called captureStream: the take is not the submit capture');
        if (before && after) {
          const d = after.frames.map((v, i) => v - (before.frames[i] ?? 0));
          row.steps = { frames: d, twoStep: (d[2] ?? 0) + (d[3] ?? 0), late: after.late - before.late };
        }
      } catch (e) {
        row.problems.push(`take failed: ${String(e.message).split('\n')[0]}`);
      } finally {
        for (const [k, n] of errors) row.problems.push(`page error${n > 1 ? ` ×${n}` : ''}: ${k}`);
        await session.close();
      }
      if (fs.existsSync(take)) {
        // The twin is only the take's twin at the take's size (PLAN 47p-7c-2q-d):
        // when a look draws at another scale (e.g. 1x on a 2x screen), record a
        // twin sized to that look's canvas and judge the take against it.
        row.pixels = pixelsOf(take);
        const [, cw, ch] = /^(\d+)×(\d+)$/.exec(row.pixels ?? '') ?? [];
        if (cw && ch && !floors.has(row.pixels)) {
          const name = `twin-${row.pixels}`;
          const t = await controlTake(openPage, FLOOR, name, [], { w: +cw, h: +ch });
          const r = await readTake(t.file);
          const d = dropsOf(r);
          floors.set(row.pixels, { take: t, read: r, drops: d });
          report.controls.push({ name, label: FLOOR.label, canvas: t.canvas, pixels: t.pixels, dpr: t.dpr, mime: t.mime, drops: d, display: t.display?.name, placeProblem: t.placeProblem });
          console.log(`control ${name}, ${CONTROL_SECONDS} s, ${FLOOR.label}: ${t.canvas} canvas ${t.pixels} at ${t.dpr}x, ${t.mime}: ${d ? `${n1(d.perMin)} hitches/min, worst ${n1(d.worstMs)} ms, clock ${n1((d.intervalCV ?? NaN) * 100)}%` : `not read: ${r?.error}`}`);
          if (has('no-keep')) fs.rmSync(t.file, { force: true });
        }
        const matched = (row.pixels && floors.get(row.pixels)) || { take: clean, read: cleanRead, drops: floor };
        row.controlPixels = matched.take?.pixels ?? null;
        if (row.pixels && row.controlPixels && row.pixels !== row.controlPixels) row.problems.push(`take ${row.pixels}, control ${row.controlPixels}: the floor is not this take's size`);
        row.read = await readTake(take);
        row.drops = dropsOf(row.read);
        row.verdict = verdict(row.drops, matched.drops);
        if (has('no-keep')) fs.rmSync(take, { force: true });
      }
      const d = row.drops;
      const floorNote = row.controlPixels && row.controlPixels !== report.control?.pixels ? `; floor ${row.controlPixels}` : '';
      const extra = `; presents ${presentsCell(row.presents)}; GPU done ${gpuCell(row.gpuDone)}${floorNote}${TWIN_BESIDE ? `; twin beside ${row.beside?.drops ? `${n1(row.beside.drops.perMin)}/min (${row.beside.pixels})` : '–'}` : ''}`;
      console.log(`${row.verdict?.pass ? 'ok  ' : 'over'} ${look}: ${d ? `${n1(d.perMin)} hitches/min${d.estimated ? ' (estimated)' : ''}, worst ${n1(d.worstMs)} ms${d.worst ? ` at ${d.worst.t.toFixed(2)} s (${d.worst.kind})` : ''}, clock ${n1((d.intervalCV ?? NaN) * 100)}%` : 'not read'}; page missed ${row.page ? `${row.page.missed} at ${n1(row.page.hz)} Hz` : '–'}; two-step ${row.steps ? `${row.steps.twoStep} (${row.steps.late} late)` : '–'}${extra}${row.problems.length ? ` — ${row.problems.join('; ')}` : ''}`);
      writeTable();
    }
  }
} finally {
  await browser?.close();
  stop();
  writeTable();
}

/** "1.00 (0 none, 2 extra)": presents a refresh, and the refreshes with none and the extra ones. */
function presentsCell(p) { return p ? `${p.perRefresh.toFixed(2)} (${p.none} none, ${p.extra} extra)` : '–'; }
/** "74.3 / 158.2 ms (9.5)": GPU done p50 / p90 after submit, and the p90 in refreshes. */
function gpuCell(g) { return g ? `${n1(g.p50)} / ${n1(g.p90)} ms (${g.behind.toFixed(1)})` : '–'; }

function writeTable() {
  const f = report.control?.drops;
  const rows = report.looks.map(r => {
    const d = r.drops;
    return `| ${r.look} | ${r.verdict ? (r.verdict.pass ? 'under' : '**over**') : '–'}${r.controlPixels && r.controlPixels !== report.control?.pixels ? ` (vs ${r.controlPixels})` : ''} | ${r.pixels ?? '–'} | ${d ? n1(d.perMin) : '–'} | ${d?.worst ? `${n1(d.worstMs)} ms at ${d.worst.t.toFixed(1)} s (${d.worst.kind})` : '–'} | ${d ? `${n1((d.intervalCV ?? NaN) * 100)}%` : '–'} | ${r.page ? `${r.page.missed} (${n1(r.page.hz)} Hz)` : '–'} | ${r.steps ? `${r.steps.twoStep} (${r.steps.late} late)` : '–'} | ${presentsCell(r.presents)} | ${gpuCell(r.gpuDone)} |${TWIN_BESIDE ? ` ${r.beside?.drops ? n1(r.beside.drops.perMin) : '–'} |` : ''} ${r.problems.join('; ')} |`;
  });
  const md = [
    `# Jitter, ${report.at.slice(0, 16).replace('T', ' ')} UTC, ${sha}`,
    '',
    `${report.platform}, Chromium ${report.headed ? 'headed' : 'headless'}, ${SECONDS} s a look through the Record button (${CAPTURE === 'submit' ? 'captured at each frame\'s submit, `captureStream(0)` and `requestFrame()`, controls too' : 'captured as the app does, a frame asked per image (lib/takeFrame.ts), the controls at `captureStream(60)`'}), read frame by frame with reelreader's frame cadence (\`scripts/jitter.mjs\`). Bar: at most ${JITTER.hitchesPerMin} hitch a minute above the control, none over ${JITTER.worstMs} ms, clock within ${JITTER.intervalCV * 100}% (\`scripts/jittermarks.mjs\`).`,
    '',
    `Controls, ${CONTROL_SECONDS} s each, drawn every refresh and recorded with the app's MIME, bitrates and chunking, one change at a time; the last, the take's twin, is the floor (\`controlTake\` in \`scripts/jitter.mjs\`):`,
    '',
    '| control | canvas | pixels | hitches/min | worst | clock |',
    '|---|---|---|---|---|---|',
    ...(report.controls ?? []).map(c => `| ${c.label} | ${c.canvas} | ${c.pixels} | ${c.drops ? n1(c.drops.perMin) : '–'} | ${c.drops?.worst ? `${n1(c.drops.worstMs)} ms at ${c.drops.worst.t.toFixed(1)} s (${c.drops.worst.kind})` : '–'} | ${c.drops ? `${n1((c.drops.intervalCV ?? NaN) * 100)}%` : '–'} |`),
    '',
    `Floor (${report.control?.label ?? '–'}): ${f ? `${n1(f.perMin)} hitches/min, worst ${n1(f.worstMs)} ms` : 'not read'}. Planted misses found in it: ${report.planted ? `${report.planted.at.filter(t => report.planted.drops?.hitches.some(h => Math.abs(h.t - t) <= 0.05)).length} of ${report.planted.at.length}` : '–'}.`,
    '',
    `| look | bar | pixels | hitches/min | worst | clock | page missed | two-step (late) | presents/refresh | GPU done p50 / p90 (refreshes) |${TWIN_BESIDE ? ' twin beside /min |' : ''} problems |`,
    `|---|---|---|---|---|---|---|---|---|---|${TWIN_BESIDE ? '---|' : ''}---|`,
    ...rows,
    '',
    'Displays (scripts/display.mjs; the page ' + (DISPLAY.display === 'native' ? `at the screen's own scale, fullscreen${DISPLAY.screen ? ` on "${DISPLAY.screen}"` : ''}` : 'at 1440×900, one pixel to the point') + '):',
    '',
    ...(report.macDisplays ?? []).map(d => `- macOS: ${d.name}${d.internal ? ' (built in)' : ''}${d.main ? ' (main)' : ''}, ${d.pixels ?? '?'} px, looks like ${d.looksLike ?? '?'}, ${d.hz ?? '?'} Hz${d.hdr ? `, HDR ${d.hdr}` : ''}`),
    ...(report.controls ?? []).filter(c => c.name === FLOOR.name || c.name.startsWith('twin-')).map(c => `- control ${c.name}: ${c.display ?? 'not read'}${c.placeProblem ? ` (${c.placeProblem})` : ''}`),
    ...report.looks.map(r => `- ${r.look}: ${r.display ?? 'not read'}`),
    '',
  ].join('\n');
  fs.writeFileSync(path.join(OUT, 'jitter.md'), md);
  fs.writeFileSync(path.join(OUT, 'jitter.json'), JSON.stringify(report, null, 1) + '\n');
}

console.log(`\n${path.join(OUT, 'jitter.md')}`);
if (failed) console.log(`${failed} FAILED: the read cannot be trusted on this machine's takes`);
process.exit(failed ? 1 : 0);

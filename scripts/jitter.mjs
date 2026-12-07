#!/usr/bin/env node
/**
 * The jitter run: the launch measure for "no jitter" (PLAN.md 47p-7c, launch
 * tier V1). Each look filmed through the app's own Record button and every
 * frame of the take read for repeated, skipped and missing frames with
 * reelreader's frame-cadence read (0.3.7, R-166).
 *
 *   npm run jitter                                 the six looks the soak covers, 60 s each, on the Mac
 *   npm run jitter -- --looks classic,lava-lamp --seconds 30
 *   npm run jitter -- --control                    the recorder's control alone: planted misses found (the check)
 *   npm run jitter -- --control --control-kind twin  the same in the take's twin (WebGPU, detail, sound)
 *   npm run jitter -- --out ~/cg-scratch/jitter-1  where the table and the takes go
 *   npm run jitter -- --no-build                   the looks on the dist/ already built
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
 *                 counts them, over the take.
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
import { engineQuery } from './frame.mjs';
import { AUTOPLAY, withBand, recordTake, untilRunning } from './recorder.mjs';
import { resolveChromium, startPreviewServer } from './stutter.mjs';
import { JITTER, dropsOf, rafMisses, verdict } from './jittermarks.mjs';

const argv = process.argv.slice(2);
const arg = (name, dflt) => { const i = argv.indexOf(`--${name}`); return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : dflt; };
const has = name => argv.includes(`--${name}`);
const CONTROL_ONLY = has('control');
const SECONDS = Number(arg('seconds', 60));
const CONTROL_SECONDS = Number(arg('control-seconds', CONTROL_ONLY ? 12 : 30));
const LOOKS = arg('looks', 'classic,soap-film,oil-and-water,chemical-clock,lava-lamp,ferro-paint').split(',').map(s => s.trim()).filter(Boolean);
const VIEW = { width: 1440, height: 900 };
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
 * One control take: the kind above, drawn every refresh but at `plant`
 * seconds, where one refresh is left undrawn. Resolves to the take's file,
 * where each miss was planted (seconds from the recorder's first frame), the
 * canvas it really used and its pixels.
 */
async function controlTake(browser, kind, name, plant = []) {
  // A context like a look's, so the window, its pixel ratio and the flags are
  // the take's; on a localhost page, as the app is, since WebGPU wants a secure origin.
  const context = await browser.newContext({ viewport: VIEW });
  try {
    const page = await context.newPage();
    await page.route('http://localhost/jitter-control', r => r.fulfill({ contentType: 'text/html', body: '<!doctype html><body style="margin:0;background:#000;overflow:hidden"></body>' }));
    await page.goto('http://localhost/jitter-control');
    const got = await page.evaluate(async ({ seconds, plant, kind }) => {
      const w = Math.round(innerWidth * devicePixelRatio), h = Math.round(innerHeight * devicePixelRatio);
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      c.style.cssText = 'width:100vw;height:100vh;display:block'; document.body.appendChild(c);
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
      const stream = c.captureStream(60);
      let ac = null;
      if (kind.audio) {
        ac = new AudioContext(); await ac.resume();
        const osc = ac.createOscillator(), amp = ac.createGain(), dest = ac.createMediaStreamDestination();
        osc.frequency.value = 110; amp.gain.value = 0.2; osc.connect(amp).connect(dest); osc.start();
        for (const t of dest.stream.getAudioTracks()) stream.addTrack(t);
      }
      const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 12e6, ...(kind.audio ? { audioBitsPerSecond: 320000 } : {}) });
      const chunks = []; rec.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
      const planted = [], todo = [...plant];
      let first = null;
      const draw = now => {
        if (first === null) first = now;
        const t = (now - first) / 1000;
        if (todo.length && t >= todo[0]) { planted.push(t); todo.shift(); }
        else paint((t * 120) % band);
        if (t < seconds) requestAnimationFrame(draw); else rec.stop();
      };
      rec.start(1000); requestAnimationFrame(draw);
      await new Promise(r => { rec.onstop = r; });
      for (const t of stream.getTracks()) t.stop();
      await ac?.close();
      const buf = new Uint8Array(await new Blob(chunks).arrayBuffer());
      let s = ''; for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode(...buf.subarray(i, i + 0x8000));
      return { b64: btoa(s), mime, planted, used, w, h, dpr: devicePixelRatio };
    }, { seconds: CONTROL_SECONDS, plant, kind });
    const file = path.join(OUT, `control-${name}.webm`);
    fs.writeFileSync(file, Buffer.from(got.b64, 'base64'));
    return { file, mime: got.mime, planted: got.planted, canvas: got.used, pixels: `${got.w}×${got.h}`, dpr: got.dpr };
  } finally { await context.close(); }
}

/** A take's picture size, as ffmpeg reads its video stream ("1440×900"), or null. */
function pixelsOf(file) {
  const r = spawnSync(FF, ['-hide_banner', '-i', file], { encoding: 'utf8' });
  const m = /Video:.*?\b(\d{2,5})x(\d{2,5})\b/.exec(r.stderr ?? '');
  return m ? `${m[1]}×${m[2]}` : null;
}

const chromium = await resolveChromium();
if (!chromium) { console.error('playwright is not installed.'); process.exit(2); }
const browser = await launchChromium(chromium, { args: [AUTOPLAY], headless: !HEADED });
const report = { sha, at: new Date().toISOString(), headed: HEADED, platform: `${process.platform} ${os.arch()}`, bar: JITTER, seconds: SECONDS, control: null, planted: null, looks: [] };
let failed = 0;
const line = (ok, what, got) => { if (!ok) failed++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}${got !== undefined ? ` (${got})` : ''}`); };

let stop = () => {};
try {
  // The controls, clean, one change at a time (the full run) or the floor's
  // kind alone (`--control`, the check): the twin is the floor on a full run.
  report.controls = [];
  let clean = null, cleanRead = null, floor = null;
  for (const kind of CONTROL_ONLY ? [FLOOR] : CONTROLS) {
    const take = await controlTake(browser, kind, kind.name);
    const read = await readTake(take.file);
    const drops = dropsOf(read);
    report.controls.push({ name: kind.name, label: kind.label, canvas: take.canvas, pixels: take.pixels, dpr: take.dpr, mime: take.mime, drops });
    console.log(`control ${kind.name}, ${CONTROL_SECONDS} s, ${kind.label}: ${take.canvas} canvas ${take.pixels} at ${take.dpr}x, ${take.mime}: ${drops ? `${n1(drops.perMin)} hitches/min, worst ${n1(drops.worstMs)} ms, clock ${n1((drops.intervalCV ?? NaN) * 100)}%` : `not read: ${read?.error}`}`);
    if (kind === FLOOR) { clean = take; cleanRead = read; floor = drops; }
    else if (has('no-keep')) fs.rmSync(take.file, { force: true });
  }
  report.control = { label: FLOOR.label, mime: clean.mime, canvas: clean.canvas, pixels: clean.pixels, read: cleanRead, drops: floor };

  // The control with three refreshes left undrawn: each must be found.
  const at = [0.25, 0.5, 0.75].map(f => +(CONTROL_SECONDS * f).toFixed(2));
  const planted = await controlTake(browser, FLOOR, 'planted', at);
  const plantedDrops = dropsOf(await readTake(planted.file));
  report.planted = { at: planted.planted, drops: plantedDrops };
  line(planted.planted.length === 3, 'three refreshes were left undrawn in the control', planted.planted.map(t => `${t.toFixed(3)} s`).join(', '));
  // Found means the miss as the recorder writes it: a gap in the clock of
  // about one refresh (8 to 34 ms), within three refreshes of where it was
  // planted. Any hitch near the time would let a jump in the control's own
  // picture stand in for the read (the review of #1279 made the old control
  // pass with nothing planted).
  const tol = 3 / 60;
  const isMiss = h => h.kind === 'gap' && h.ms >= 8 && h.ms <= JITTER.worstMs;
  for (const t of planted.planted) {
    const hit = plantedDrops?.hitches.find(h => Math.abs(h.t - t) <= tol && isMiss(h));
    line(!!hit, `the read finds the miss planted at ${t.toFixed(2)} s: a one-refresh gap within ${(tol * 1000).toFixed(0)} ms`, hit ? `${hit.kind} at ${hit.t.toFixed(3)} s, ${n1(hit.ms)} ms${hit.folded ? ', a skip folded in' : ''}` : `found ${plantedDrops?.hitches.map(h => `${h.kind} ${h.t.toFixed(3)}`).join(', ') || 'nothing'}`);
    const stray = floor?.hitches.find(h => Math.abs(h.t - t) <= tol);
    line(floor && !stray, `and the clean take has nothing at ${t.toFixed(2)} s`, stray ? `${stray.kind} at ${stray.t.toFixed(3)} s` : floor ? 'nothing' : 'not read');
  }
  // The clean control must be clean before it serves as a floor: the floor
  // is what a look's rate is excused by (verdict caps the excuse at
  // JITTER.floorMax too, so a recorder that drops frames cannot pass looks).
  // Counted, not rated: in a 12 s control one dropped frame is 5 a minute, so
  // the clean take may drop one, or floorMax a minute over a longer take.
  const allowed = floor ? Math.max(1, Math.floor(JITTER.floorMax * floor.seconds / 60)) : 0;
  line(!!floor && floor.count <= allowed && floor.worstMs <= JITTER.worstMs,
    `the clean control is clean: at most ${allowed} hitch${allowed > 1 ? 'es' : ''} in its ${CONTROL_SECONDS} s, none over ${JITTER.worstMs} ms (this machine's recorder can be trusted)`,
    floor ? `${floor.count} (${n1(floor.perMin)}/min), worst ${n1(floor.worstMs)} ms` : `not read: ${cleanRead?.error}`);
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
      const context = await browser.newContext({ viewport: VIEW, acceptDownloads: true });
      try {
        const page = await context.newPage();
        page.on('pageerror', e => row.problems.push(`page error: ${e.message.slice(0, 120)}`));
        await withBand(page);
        await page.addInitScript(() => {
          window.__cgRafStamps = [];
          const raf = window.requestAnimationFrame.bind(window);
          const tick = t => { window.__cgRafStamps.push(t); raf(tick); };
          raf(tick);
        });
        await page.goto(`http://localhost:${PORT}/?debug&tier=local&look=${encodeURIComponent(look)}&seed=1${engineQuery()}`, { waitUntil: 'load' });
        await page.waitForTimeout(9000);
        const running = await untilRunning(page);
        const gpu = await page.evaluate(() => window.chromaglassDebug?.()?.webgpu ?? null);
        row.gpu = gpu?.label ?? null;
        if (!gpu || gpu.fallback || /swiftshader/i.test(gpu.label ?? '')) row.problems.push(`no hardware WebGPU (${gpu?.label ?? 'none'}): the numbers are a software plate's`);
        if (!running.ok) row.problems.push('the show never ran steadily');
        const counters = () => page.evaluate(() => { const s = window.chromaglassDebug?.()?.solver?.(); return s ? { frames: [...s.stepFrames], late: s.lateStepFrames } : null; });
        const before = await counters();
        const got = await recordTake(page, SECONDS, take);
        const after = await counters();
        if (!got.ok) row.problems.push(got.reason);
        const origin = await page.evaluate(() => performance.timeOrigin);
        const stamps = await page.evaluate(() => window.__cgRafStamps.splice(0));
        row.page = rafMisses(stamps, got.t0 - origin + JITTER.start * 1000, got.t0 - origin + SECONDS * 1000);
        if (before && after) {
          const d = after.frames.map((v, i) => v - (before.frames[i] ?? 0));
          row.steps = { frames: d, twoStep: (d[2] ?? 0) + (d[3] ?? 0), late: after.late - before.late };
        }
      } catch (e) {
        row.problems.push(`take failed: ${String(e.message).split('\n')[0]}`);
      } finally { await context.close(); }
      if (fs.existsSync(take)) {
        // The twin is only the take's twin at the take's size: a look whose
        // take came out another size (the governor below its top rung, a
        // window not the one asked for) is said so on its row.
        row.pixels = pixelsOf(take);
        if (row.pixels && report.control?.pixels && row.pixels !== report.control.pixels) row.problems.push(`take ${row.pixels}, control ${report.control.pixels}: the floor is not this take's size`);
        row.read = await readTake(take);
        row.drops = dropsOf(row.read);
        row.verdict = verdict(row.drops, floor);
        if (has('no-keep')) fs.rmSync(take, { force: true });
      }
      const d = row.drops;
      console.log(`${row.verdict?.pass ? 'ok  ' : 'over'} ${look}: ${d ? `${n1(d.perMin)} hitches/min${d.estimated ? ' (estimated)' : ''}, worst ${n1(d.worstMs)} ms${d.worst ? ` at ${d.worst.t.toFixed(2)} s (${d.worst.kind})` : ''}, clock ${n1((d.intervalCV ?? NaN) * 100)}%` : 'not read'}; page missed ${row.page ? `${row.page.missed} at ${n1(row.page.hz)} Hz` : '–'}; two-step ${row.steps ? `${row.steps.twoStep} (${row.steps.late} late)` : '–'}${row.problems.length ? ` — ${row.problems.join('; ')}` : ''}`);
      writeTable();
    }
  }
} finally {
  await browser.close();
  stop();
  writeTable();
}

function writeTable() {
  const f = report.control?.drops;
  const rows = report.looks.map(r => {
    const d = r.drops;
    return `| ${r.look} | ${r.verdict ? (r.verdict.pass ? 'under' : '**over**') : '–'} | ${r.pixels ?? '–'} | ${d ? n1(d.perMin) : '–'} | ${d?.worst ? `${n1(d.worstMs)} ms at ${d.worst.t.toFixed(1)} s (${d.worst.kind})` : '–'} | ${d ? `${n1((d.intervalCV ?? NaN) * 100)}%` : '–'} | ${r.page ? `${r.page.missed} (${n1(r.page.hz)} Hz)` : '–'} | ${r.steps ? `${r.steps.twoStep} (${r.steps.late} late)` : '–'} | ${r.problems.join('; ')} |`;
  });
  const md = [
    `# Jitter, ${report.at.slice(0, 16).replace('T', ' ')} UTC, ${sha}`,
    '',
    `${report.platform}, Chromium ${report.headed ? 'headed' : 'headless'}, ${SECONDS} s a look through the Record button, read frame by frame with reelreader's frame cadence (\`scripts/jitter.mjs\`). Bar: at most ${JITTER.hitchesPerMin} hitch a minute above the control, none over ${JITTER.worstMs} ms, clock within ${JITTER.intervalCV * 100}% (\`scripts/jittermarks.mjs\`).`,
    '',
    `Controls, ${CONTROL_SECONDS} s each, drawn every refresh and recorded with the app's MIME, bitrates and chunking, one change at a time; the last, the take's twin, is the floor (\`controlTake\` in \`scripts/jitter.mjs\`):`,
    '',
    '| control | canvas | pixels | hitches/min | worst | clock |',
    '|---|---|---|---|---|---|',
    ...(report.controls ?? []).map(c => `| ${c.label} | ${c.canvas} | ${c.pixels} | ${c.drops ? n1(c.drops.perMin) : '–'} | ${c.drops?.worst ? `${n1(c.drops.worstMs)} ms at ${c.drops.worst.t.toFixed(1)} s (${c.drops.worst.kind})` : '–'} | ${c.drops ? `${n1((c.drops.intervalCV ?? NaN) * 100)}%` : '–'} |`),
    '',
    `Floor (${report.control?.label ?? '–'}): ${f ? `${n1(f.perMin)} hitches/min, worst ${n1(f.worstMs)} ms` : 'not read'}. Planted misses found in it: ${report.planted ? `${report.planted.at.filter(t => report.planted.drops?.hitches.some(h => Math.abs(h.t - t) <= 0.05)).length} of ${report.planted.at.length}` : '–'}.`,
    '',
    '| look | bar | pixels | hitches/min | worst | clock | page missed | two-step (late) | problems |',
    '|---|---|---|---|---|---|---|---|---|',
    ...rows,
    '',
  ].join('\n');
  fs.writeFileSync(path.join(OUT, 'jitter.md'), md);
  fs.writeFileSync(path.join(OUT, 'jitter.json'), JSON.stringify(report, null, 1) + '\n');
}

console.log(`\n${path.join(OUT, 'jitter.md')}`);
if (failed) console.log(`${failed} FAILED: the read cannot be trusted on this machine's takes`);
process.exit(failed ? 1 : 0);

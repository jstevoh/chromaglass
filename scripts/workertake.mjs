#!/usr/bin/env node
/**
 * A take recorded while the engine runs in its web worker asks for a picture
 * for the frames the worker draws, holds them, and carries its sound
 * (PLAN 50c-2m).
 *
 * What was reported. With `--worker`, every take of `npm run film` on the
 * owner's MacBook Pro came out "0.3 s of the 120 asked", one frame, silent
 * (all six looks, 2026-12-24), and on the Air a 30 s classic take held 30.9 s
 * of sound beside ONE video frame, where the same take with the engine on
 * the page held 1453. The worker is the road to Metal and every native film
 * rides on it, so a worker that cannot be filmed is a show that cannot be
 * recorded.
 *
 * What it was. In Chromium the Record button's take captures its canvas with
 * `captureStream(0)` and asks the track for each image from the frame task,
 * right after the frame is drawn (PLAN 47p-7c-2w-e-5, `src/lib/takeFrame.ts`:
 * a timed capture beat against a 120 Hz screen and cost a second draw of
 * every frame). The frame task is the engine's. With the engine in its
 * worker that task runs in the worker, where the take's holder is the
 * worker's own copy of the module and holds nothing, while the track lives
 * on the page: nobody asked, and the take kept the one frame a capture
 * starts with. `film` read that as "0.3 s and silent" because its length and
 * loudness ride the video's sampled rows; the sound track itself was whole.
 *
 * What this measures, and why this way. Three takes on the built app, each
 * started and stopped by the palette's Record command exactly as `film` and
 * `npm run record` do it: one with the engine on the page (the control, which
 * says what a good take reads on this machine), one with `engine=worker`, and
 * one with `engine=worker` as a portrait clip. Three things are read of each.
 *
 *   The asks. Before the app loads, the page's capture track is wrapped so
 *   every `requestFrame()` the take makes is counted. That is the fault
 *   itself, read where it happens: the worker take made none (0 asks for 4
 *   frames drawn in 41 s, software WebGPU, 2026-12-24) where the page's take
 *   made one a frame (7 for 7). It does not depend on how well the host's
 *   capture keeps up, so it holds on every host.
 *
 *   The frames. Counted where the engine is: the engine's own frame counter,
 *   read in the worker for the worker take, since the page's copy of it
 *   arrives twice a second (50c-2f). A take in which the engine drew fewer
 *   than MIN_DRAWN frames proves nothing either way and is red, said so.
 *
 *   The file. What arrives as the download is read by ffprobe and ffmpeg,
 *   not by the app: a video packet is one picture, the pictures' span is the
 *   length `film` would call the take, and the sound is decoded and its
 *   loudness taken second by second with film's own bar.
 *
 * The plate draws by its own frames, as a user's take does. An earlier draft
 * asked for a frame every 250 ms through the checks' hook so the software
 * plate would draw more: it flooded the software GPU's queue, an "8 s" take
 * took 130 s of wall time, and the PAGE's take saved one picture too. A
 * check whose control cannot make a film says nothing about the worker.
 *
 * Why not `npm run film -- --worker` itself. That is the reading this fix is
 * for, and it is a Mac's: two-minute takes of six looks behind a ten-minute
 * gate, judged on motion the software plate does not have. It is asked for
 * in `docs/plan/needs/`. This is the line a cloud session and every merge
 * can run, on the same Record button film presses.
 *
 * Where it runs, and what each host can hold. The bars are worked out in
 * scripts/workertake-bars.mjs, apart from the browser, so that `npm run rungs`
 * can hold them against takes with known answers on every pull request, where
 * this check itself runs only after a merge. On a real GPU (the Macs' show
 * shard) every bar: the asks between the floor and the ceiling of the take's
 * own rate rule, a file that holds KEPT_SHARE of the pictures asked for and
 * never fewer than two, pictures that are not black
 * and not one frame repeated (each is decoded to gray cells), that span the time the engine was
 * seen drawing within film's tolerance and leave no hole longer than the engine's own longest
 * stall allows, and the sound. On a GPU the check first waits as film does (9 s, then
 * `untilRunning`), and a take runs on past the length asked, to a cap, until the engine has
 * drawn enough frames to judge it by. No Mac had run this check when it was written: its
 * first run on the show shard is the first reading of those bars on a real
 * GPU. On software WebGPU (a cloud session with `PW_WEBGPU=1`, headed under
 * Xvfb) the plate draws a frame every few seconds and the canvas capture
 * keeps only some of what it is asked for (4 pictures of 7 asked, the last
 * at 17.7 s of a 41 s take, on the page), so a share or a length bar there
 * would be red in the control for a reason that is not the fault. Software
 * holds what separates asked from never asked: the asks, and more than the one picture a capture takes by itself, with pictures that are
 * not black and not one frame repeated. The length line is printed there as
 * a note, not a verdict. Each line prints the bar it was held to beside its
 * reading. The window stays 1280x720 on both: at 640x360 the software plate
 * drew faster before the take, but the take then held the page's plate to a
 * frame in ten seconds, no picture reached the recorder in 20 s, and the app
 * saved nothing at all (an empty recording has no download, PLAN
 * 47p-7c-2w-e-5d).
 *
 * The portrait take is the proxy's road (PLAN 50c-2n, 2026-12-25). A portrait
 * clip, and any plate video on the free tier, is not captured from the plate
 * but from a second canvas the take's ask paints the plate onto. With the
 * engine in the worker that paint runs when the worker's word arrives, and
 * copies the page's placeholder canvas: if the placeholder held nothing then,
 * the file would be a black film of the right length with every ask counted.
 * So this take is held to every bar the landscape one is, its pictures' detail
 * and movement among them, and to two more: the canvas captured is one that is
 * not in the document (only the proxy is not), and the file's pictures are
 * 9:16. (The other two takes are held to having captured the plate itself, so
 * the word "proxy" is known to come from a reading that can say something
 * else.) On software WebGPU one more: its pictures must span more than
 * OFF_FRAME_S, because the recorder also asks three times by the clock at the
 * start of a take, whether or not the engine drew (`askOffFrame` in
 * src/hooks/useRecorder.ts), and those alone would be the two pictures the
 * software bar wants. The clip is chosen the way a person's last choice comes back, from the
 * recorder's saved options, before the app loads.
 *
 * What it does not cover. The free tier's mark, painted by the same proxy;
 * WebKit, where a take is timed and nothing is asked; the native app's own
 * recorder; and how smooth the take is, which is jitter's.
 *
 *   npm run workertake                    (builds first)
 *   node scripts/workertake.mjs --seconds 20 --keep
 */
import { chromium } from 'playwright';
import { spawn, spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { extname, join } from 'node:path';
import { launchChromium, port, untilServing } from './chromium.mjs';
import { AUTOPLAY, untilRunning, viaPalette, withBand } from './recorder.mjs';
import {
  CELLS_H, CELLS_W, DREW_SHARE, GPU_DRAWN_PER_S, LOUD_DB, MIN_DETAIL, MIN_DRAWN, MIN_MOVED, SPAN_SLACK_S,
  enough, held, pictureMeasures,
} from './workertake-bars.mjs';

const PORT = port(4396);
const arg = (name, d) => { const i = process.argv.indexOf(`--${name}`); return i > 0 ? Number(process.argv[i + 1]) : d; };
const SOFTWARE = process.platform !== 'darwin' && !!process.env.PW_WEBGPU;
const SECONDS = arg('seconds', SOFTWARE ? 45 : 12);
// A take runs on past the length asked until the engine has drawn enough to judge it by, and no
// further than this: a host that never gets there is a red line with its own reason, not a hang.
const CAP_S = Math.max(SECONDS, SOFTWARE ? 150 : 40);
const KEEP = process.argv.includes('--keep');
// Software WebGPU takes minutes to compile the plate; a GPU that has not drawn in a minute and a
// half is not going to, and the shorter wait keeps the worst case of three takes inside the check's
// timeout in scripts/checks.json.
const BOOT_MS = SOFTWARE ? 240_000 : 90_000;
const SAVE_MS = SOFTWARE ? 120_000 : 30_000;
// How often the engine's frame count is read during a take. On a GPU four times a second, so the
// longest stretch with no new frame is known to a quarter of a second; on software, where a frame
// takes seconds and every read is work the plate is not doing, every two seconds.
const EVERY_MS = SOFTWARE ? 2000 : 250;
const QUERY = 'debug&gpu=mid&tier=local&look=classic&sim=128';
const PCM_RATE = 8000;
// Where the recorder keeps a person's last choice (src/hooks/useRecorder.ts, STORAGE_KEY).
const RECORDER_OPTIONS = 'chromaglass-recorder-options';
// A clip's sides are cut to even numbers of pixels, so its shape is 9:16 to within a pixel or two
// of a side some hundreds long.
const CLIP_SHAPE = 9 / 16;
const CLIP_SLACK = 0.01;
/** Seconds: past the last of the asks the recorder makes by the clock at a take's start (0.9 s), with room for a slow host. */
const OFF_FRAME_S = 2;

const results = [];
const line = (name, ok, detail) => { results.push(!!ok); console.log(`${ok ? 'ok  ' : 'FAIL'}  ${name}: ${detail}`); };
const note = (name, detail) => console.log(`note  ${name}: ${detail}`);

async function until(fn, ms, every = 1000) {
  const end = Date.now() + ms;
  for (;;) {
    const v = await fn();
    if (v) return v;
    if (Date.now() >= end) return null;
    await new Promise((r) => setTimeout(r, every));
  }
}

/**
 * Run ffprobe or ffmpeg and hand back what it printed. A tool that could not read the file must not
 * read as a take with nothing in it (no packets, no sound): that would turn a broken reader into a
 * verdict on the app. So a non-zero exit throws, with the tool's own first line of complaint.
 */
function tool(cmd, args, encoding) {
  const r = spawnSync(cmd, args, { encoding, maxBuffer: 256 << 20 });
  if (r.error) throw r.error;
  if (r.status !== 0) throw new Error(`${cmd} exited ${r.status}: ${String(r.stderr ?? '').split('\n')[0].slice(0, 200)}`);
  return r;
}

function packetTimes(file, stream) {
  const r = tool('ffprobe', ['-v', 'error', '-select_streams', stream, '-show_entries', 'packet=pts_time', '-of', 'csv=p=0', file], 'utf8');
  return r.stdout.split('\n').map((s) => parseFloat(s)).filter(Number.isFinite).sort((a, b) => a - b);
}

/** The width and height the file's pictures are, as its video track says them. */
function sizeOf(file) {
  const r = tool('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', file], 'utf8');
  const [width, height] = r.stdout.trim().split(',').map(Number);
  return { width: width || 0, height: height || 0 };
}

/**
 * The take's pictures, each read as CELLS_W by CELLS_H gray cells that average their area, the way
 * loopseam and tvloops read a film. A packet in the file is not a picture anyone saw: the review of
 * this check made a film of twelve black seconds whose 720 packets passed every bar that counted
 * packets. `passthrough` keeps one picture out for each one in, whatever the file says its rate is.
 */
function pixelsOf(file) {
  const r = tool('ffmpeg', ['-v', 'error', '-i', file, '-an', '-fps_mode', 'passthrough', '-vf', `scale=${CELLS_W}:${CELLS_H}:flags=area,format=gray`, '-f', 'rawvideo', '-'], 'buffer');
  return pictureMeasures(r.stdout ?? Buffer.alloc(0));
}

/** The take's sound, second by second, as film reads it. A take with no sound track is sound of no length, not a fault of ffmpeg's. */
function soundOf(file) {
  if (!packetTimes(file, 'a:0').length) return { seconds: 0, whole: 0, loud: 0 };
  const r = tool('ffmpeg', ['-v', 'error', '-i', file, '-vn', '-ac', '1', '-ar', String(PCM_RATE), '-f', 's16le', '-'], 'buffer');
  const pcm = r.stdout ?? Buffer.alloc(0);
  const samples = pcm.length >> 1;
  const whole = Math.floor(samples / PCM_RATE);
  let loud = 0;
  for (let s = 0; s < whole; s++) {
    let sum = 0;
    for (let i = 0; i < PCM_RATE; i++) { const x = pcm.readInt16LE((s * PCM_RATE + i) * 2) / 32768; sum += x * x; }
    if (10 * Math.log10(sum / PCM_RATE || 1e-12) > LOUD_DB) loud++;
  }
  return { seconds: samples / PCM_RATE, whole, loud };
}

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const pct = (x) => `${Math.round(100 * x)}%`;
const rate = (n, s) => (s > 0 ? (n / s).toFixed(1) : '0');
const boundsOf = (h) => (h.most === Infinity ? `at least ${Math.ceil(h.least)}` : `${Math.ceil(h.least)} to ${Math.floor(h.most)}`);
const asksOf = (t, h) => `${plural(t.asks, 'ask')} for ${plural(t.drawn, 'frame')} drawn in ${t.seconds.toFixed(1)} s (${rate(t.drawn, t.seconds)} frames a second; held to ${boundsOf(h)})`;
const picturesOf = (t, h) => `${plural(t.frames, 'picture')} in the file for ${plural(t.asks, 'ask')} (${rate(t.frames, t.seconds)} a second, ${pct(h.kept)} of what the take could hold; held to at least ${Math.ceil(h.fewest)}); `
  + `detail ${t.detail.toFixed(1)} (a black film reads 2.1; held to ${MIN_DETAIL}); moved ${t.moved.toFixed(2)} (one picture repeated reads 0.02; held to ${MIN_MOVED}); the second half by itself: detail ${t.lateDetail.toFixed(1)} (held to ${MIN_DETAIL}), moved ${t.lateMoved.toFixed(2)} (${SOFTWARE ? 'a reading only' : `held to ${MIN_MOVED}`})`;
const lengthOf = (t) => `pictures over ${t.span.toFixed(1)} s of a take of ${t.seconds.toFixed(1)} s whose engine was seen drawing over ${t.drew.toFixed(1)} s (held to ${Math.max(0, t.drew - SPAN_SLACK_S).toFixed(1)} s); `
  + `longest hole between two pictures ${t.gap.toFixed(1)} s, the engine's own longest stall ${t.still.toFixed(1)} s (held to ${(t.still + SPAN_SLACK_S).toFixed(1)} s)`;
const soundText = (t) => `sound ${t.sound.seconds.toFixed(1)} s, over ${LOUD_DB} dB in ${t.sound.loud} of ${t.sound.whole} seconds`;
const tooFew = (t) => (SOFTWARE
  ? `not judged: ${plural(t.drawn, 'frame')} drawn in ${t.seconds.toFixed(1)} s, and a take needs ${MIN_DRAWN}`
  : `not judged: ${plural(t.drawn, 'frame')} drawn over ${t.drew.toFixed(1)} s of a take of ${t.seconds.toFixed(1)} s, and a take needs ${Math.max(MIN_DRAWN, GPU_DRAWN_PER_S * t.asked)} frames over ${(DREW_SHARE * t.asked).toFixed(1)} s`);
/** What a line says: why the take never got as far as a reading, or why it cannot be judged, or the reading. */
const say = (t, h, text) => (t.reason ? t.reason : !h.judged ? `${tooFew(t)}; ${text}` : text);

/**
 * One take, the way a person makes one: the Record button's command, a wait, Stop, and the file the
 * app saves. `worker` loads the engine in its worker, `portrait` records the 9:16 clip. The asks are counted where the app makes them,
 * on the page's capture track; the frames where the engine draws them, on its own side.
 */
async function take(browser, { worker, portrait = false }, dir) {
  const who = `${worker ? 'worker' : 'page'}${portrait ? '-portrait' : ''}`;
  const errors = [];
  const engines = [];
  const out = {
    who, worker, errors, engines: 0, captured: null, width: 0, height: 0, asked: SECONDS, seconds: 0, drawn: 0, drew: 0, still: 0, asks: 0,
    file: null, frames: 0, packets: 0, span: 0, gap: 0, detail: 0, moved: 0, lateDetail: 0, lateMoved: 0, sound: { seconds: 0, whole: 0, loud: 0 }, running: null, reason: '',
  };
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, acceptDownloads: true });
  try {
    // Only a take asks a capture track for a frame (useRecorder, through lib/takeFrame), so a count
    // of the calls on the page is a count of the take's asks, whichever side draws the frames.
    await context.addInitScript(() => {
      window.__takeAsks = 0;
      const proto = globalThis.CanvasCaptureMediaStreamTrack?.prototype;
      if (!proto?.requestFrame) return;
      const real = proto.requestFrame;
      proto.requestFrame = function requestFrame() { window.__takeAsks += 1; return real.call(this); };
    });
    // Which canvas the take captured, for the portrait take: the proxy is a canvas the recorder made
    // and never put in the document, the plate is one that is.
    await context.addInitScript(() => {
      window.__takeCanvas = null;
      const proto = HTMLCanvasElement.prototype;
      const real = proto.captureStream;
      proto.captureStream = function captureStream(...args) {
        window.__takeCanvas = this.isConnected ? 'plate' : 'proxy';
        return real.apply(this, args);
      };
    });
    if (portrait) await context.addInitScript((key) => localStorage.setItem(key, JSON.stringify({ shape: 'portrait' })), RECORDER_OPTIONS);
    const page = await context.newPage();
    page.on('pageerror', (e) => errors.push(`${who}: ${String(e).slice(0, 200)}`));
    page.on('console', (m) => { if (m.type() === 'error' && /engine worker/.test(m.text())) errors.push(`${who}: ${m.text().slice(0, 200)}`); });
    page.on('worker', (w) => { if (/\/assets\/worker-[^/]*\.js$/.test(w.url())) engines.push(w); });
    await withBand(page);
    await page.goto(`http://localhost:${PORT}/?${QUERY}${worker ? '&engine=worker' : ''}`);

    // The engine's own count of frames drawn, read where the engine is. Before the plate is up the
    // report is not there yet and that is a wait; once a take is running a missing count is a fault
    // of the page or the worker, and it throws rather than read as "no frame drawn".
    const side = () => (worker ? engines[0] : page);
    const frames = async () => (await side()?.evaluate(() => globalThis.chromaglassDebug?.()?.frames ?? null)) ?? null;
    const count = async () => { const f = await frames(); if (f == null) throw new Error(`the engine's frame count went missing during the take (${who})`); return f; };
    const asks = () => page.evaluate(() => window.__takeAsks ?? 0);

    const booted = await until(async () => { const f = await frames().catch(() => null); return f >= 2 ? f : null; }, BOOT_MS, 2000);
    out.engines = engines.length;
    if (!booted) { out.reason = `the plate drew no frame in ${BOOT_MS / 1000} s`; return out; }

    if (SOFTWARE) await page.waitForTimeout(1500);
    else {
      // As film and moving wait: a fresh Mac runner froze for about 9 s starting about 4.5 s after
      // load, and film's first run lost 8.7 s of a take to it. So the same 9 s, then the recorder's
      // own wait for a plate that draws steadily. A plate that does not settle is printed, not
      // failed here: the take's own bars say what it cost, against when the engine drew.
      await page.waitForTimeout(9000);
      out.running = await untilRunning(page).catch((e) => ({ ok: false, waited: 0, gap: 0, why: String(e).slice(0, 120) }));
    }

    await viaPalette(page, 'Record: Plate video');
    const t0 = Date.now();
    const f0 = await count();
    const a0 = await asks();
    // When the engine drew, as the times its frame count rose. `drew` is from the first rise to the
    // last; `still` the longest stretch with no rise, the stretch from the take's start to the first
    // rise among them. The stretch after the last rise is left out: it ends when the check stops
    // the take, which is the check's doing.
    const rises = [];
    let last = f0;
    const drewOver = () => (rises.length > 1 ? rises[rises.length - 1] - rises[0] : 0);
    for (;;) {
      await page.waitForTimeout(EVERY_MS);
      const f = await count();
      const at = (Date.now() - t0) / 1000;
      if (f > last) { rises.push(at); last = f; }
      if (at >= CAP_S || (at >= SECONDS && enough({ asked: SECONDS, drawn: last - f0, drew: drewOver() }, SOFTWARE))) break;
    }
    const download = page.waitForEvent('download', { timeout: SAVE_MS }).catch(() => null);
    await viaPalette(page, 'Stop recording');
    out.seconds = (Date.now() - t0) / 1000;
    out.drawn = (await count()) - f0;
    out.asks = (await asks()) - a0;
    out.drew = drewOver();
    out.captured = await page.evaluate(() => window.__takeCanvas);
    out.still = rises.reduce((most, at, i) => Math.max(most, at - (i ? rises[i - 1] : 0)), 0);

    const got = await download;
    if (!got) { out.reason = `no download within ${SAVE_MS / 1000} s of Stop (an empty recording saves nothing); ${asksOf(out, held(out, SOFTWARE))}`; return out; }
    out.file = join(dir, `${who}${extname(got.suggestedFilename()) || '.webm'}`);
    await got.saveAs(out.file);
    const times = packetTimes(out.file, 'v:0');
    if (times.length) Object.assign(out, sizeOf(out.file));
    out.packets = times.length;
    out.span = times.length ? times[times.length - 1] - times[0] : 0;
    out.gap = times.reduce((most, t, i) => (i ? Math.max(most, t - times[i - 1]) : 0), 0);
    // The pictures the file decodes to, never more than its packets: a packet that decodes to nothing is not a picture.
    const px = times.length ? pixelsOf(out.file) : { pictures: 0, detail: 0, moved: 0, lateDetail: 0, lateMoved: 0 };
    out.frames = Math.min(times.length, px.pictures);
    out.detail = px.detail;
    out.moved = px.moved;
    out.lateDetail = px.lateDetail;
    out.lateMoved = px.lateMoved;
    out.sound = soundOf(out.file);
  } catch (e) {
    out.reason = `${who}: ${String(e).slice(0, 300)}`;
  } finally {
    await context.close().catch(() => {});
  }
  return out;
}

for (const cmd of ['ffprobe', 'ffmpeg']) {
  const r = spawnSync(cmd, ['-version'], { encoding: 'utf8' });
  if (r.error || r.status !== 0) {
    console.log(`FAIL  ${cmd} is needed to read the takes and is not here`);
    process.exit(1);
  }
}

const dir = mkdtempSync(join(tmpdir(), 'cg-workertake-'));
const server = spawn('./node_modules/.bin/vite', ['preview', '--port', String(PORT), '--strictPort'], { detached: true, stdio: 'ignore' });
const stopServer = () => { try { process.kill(-server.pid, 'SIGKILL'); } catch { /* gone */ } };
try {
  await untilServing(PORT, { child: server });
  const browser = await launchChromium(chromium, { present: true, args: [AUTOPLAY] });
  try {
    const c = await take(browser, { worker: false }, dir);
    const w = await take(browser, { worker: true }, dir);
    const p = await take(browser, { worker: true, portrait: true }, dir);
    const hc = held(c, SOFTWARE);
    const hw = held(w, SOFTWARE);
    const hp = held(p, SOFTWARE);
    const errors = [...c.errors, ...w.errors, ...p.errors];

    for (const t of [c, w, p]) {
      if (t.running) note(`the plate before the ${t.who} take`, t.running.ok ? `running steadily after ${t.running.waited.toFixed(1)} s (longest gap ${t.running.gap.toFixed(1)} s)` : `did not settle (${t.running.why ?? `waited ${t.running.waited.toFixed(1)} s, gap ${t.running.gap.toFixed(1)} s`}); the take's bars are held against when the engine drew`);
    }

    // The control: the same take with the engine on the page, where the frame task and the take
    // share one realm. If this is red the host cannot make a take at all, and the worker's lines
    // below say nothing about the worker.
    const parts = SOFTWARE ? ['judged', 'asks', 'pictures', 'sound'] : ['judged', 'asks', 'pictures', 'length', 'sound'];
    const missed = parts.filter((p) => !hc[p]);
    if (c.captured !== 'plate') missed.push('the plate itself');
    line('the control take, engine on the page, asks for its frames and is a film of them',
      c.engines === 0 && missed.length === 0,
      c.reason || `${asksOf(c, hc)}; ${picturesOf(c, hc)}; ${lengthOf(c)}; ${soundText(c)}; captured from the ${c.captured ?? 'canvas nobody captured'}; engine workers ${c.engines}${missed.length ? `; MISSED: ${missed.join(', ')}` : ''}`);

    line('a take from the worker asks for a picture for the frames the worker draws',
      w.engines === 1 && w.captured === 'plate' && hw.judged && hw.asks,
      `${say(w, hw, asksOf(w, hw))}; captured from the ${w.captured ?? 'canvas nobody captured'} (held to the plate); engine workers ${w.engines}`);
    line('the worker take holds a picture for the frames it drew',
      w.engines === 1 && hw.judged && hw.pictures,
      say(w, hw, `${picturesOf(w, hw)}; the page's take ${pct(hc.kept)}`));
    if (SOFTWARE) note('the worker take\'s picture runs the length of the take', `${say(w, hw, lengthOf(w))}; on software WebGPU the capture keeps only some of what it is asked for, so this is a reading, not a verdict`);
    else line('the worker take\'s picture runs the length of the take', w.engines === 1 && hw.judged && hw.length, say(w, hw, lengthOf(w)));
    line('the worker take has sound for its whole length', w.engines === 1 && hw.sound, w.reason || soundText(w));
    // The proxy's road (PLAN 50c-2n), every bar on one line as the control's are. The canvas and the
    // shape are what say this take went that way at all: a clip the app recorded as the plain plate
    // would pass the rest.
    const missedP = parts.filter((k) => !hp[k]);
    if (p.captured !== 'proxy') missedP.push('the proxy');
    if (!(p.height > 0 && Math.abs(p.width / p.height - CLIP_SHAPE) <= CLIP_SLACK)) missedP.push('the shape');
    if (SOFTWARE && !(p.span > OFF_FRAME_S)) missedP.push(`pictures over more than ${OFF_FRAME_S} s`);
    line('a portrait take from the worker, painted on the recorder\'s own canvas, is a film of its frames',
      p.engines === 1 && missedP.length === 0,
      p.reason || `${p.width}x${p.height} from the ${p.captured ?? 'canvas nobody captured'} (held to 9:16 from the proxy); ${asksOf(p, hp)}; ${picturesOf(p, hp)}; ${lengthOf(p)}${SOFTWARE ? `, a reading only here but for the first ${OFF_FRAME_S} s, which its pictures must outlast` : ''}; ${soundText(p)}; engine workers ${p.engines}${missedP.length ? `; MISSED: ${missedP.join(', ')}` : ''}`);
    // Takes that died before a file are not "no fault": the line holds only when all three ran to one.
    const noFile = [c, w, p].filter((t) => !t.file).map((t) => `the ${t.who} take`);
    line('every take ran to a saved file with no page error and no fault from the worker',
      noFile.length === 0 && errors.length === 0,
      errors.length ? errors.join(' | ') : noFile.length ? `no file from ${noFile.join(' and ')}` : 'none');
  } finally {
    await browser.close().catch(() => {});
  }
} finally {
  stopServer();
  if (KEEP) console.log(`the takes are in ${dir}`);
  else rmSync(dir, { recursive: true, force: true });
}

const failed = results.filter((ok) => !ok).length;
console.log(failed ? `${failed} of ${results.length} FAILED` : `all ${results.length} ok`);
process.exit(failed ? 1 : 0);

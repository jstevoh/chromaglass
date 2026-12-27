/**
 * The half-hour picture check (PLAN 12-tv-loops-5f): each launch look played
 * for half an hour, silent and to a song, and every minute of its picture held
 * to the look's own first minute after the warm-up.
 *
 *   npm run halfhour -- --controls             the marks on films made here with known answers (cloud, CI)
 *   npm run halfhour -- --known                the marks on the TV release's own films, whose verdicts the eye gave (network)
 *   npm run halfhour -- --read=<file|url>      one film read; --from=<s> where its warm-up ends (60),
 *                                              --keys to read its keyframes alone, --against=<file|url> a reference
 *   npm run halfhour                           render and read every launch look, both ways (a Mac, under maclock)
 *   npm run halfhour -- --looks=ferro-paint --modes=silent
 *
 * Why (the owner asked what to learn from the TV loop remakes, 2026-12-14):
 * four of the six TV looks went wrong only after minutes 2 to 10 of a half
 * hour, and every look check we had reads seconds to a few minutes. A show is
 * an hour. The soak (`npm run soak`, 54r-1a) plays three hours and reads frame
 * timing, memory and the ear, never the picture; this reads the picture.
 *
 * How a film is made: the app's own Song film (`chromaglassRender`, the
 * desk's Song film button), as `npm run tvloops` makes the TV's loops, so the
 * solver steps on the film's clock one frame at a time and a slow Mac takes
 * longer without showing anything different. The look opens on its seed, Evolve
 * is switched on as the desk's button does (the slow moves a look makes over a
 * show), and the film is 60 s of warm-up and 30 minutes after it, at 960x540
 * (the read is 128x72; a smaller film is a faster render and a tenth of the
 * disk). Silent is a WAV of silence; to music is `public/music/rainy-days.mp3`
 * (31 minutes, one song through, as a set's longest piece), so the music half
 * reads what the ear and the cords do to a look over a long song. The grid is
 * the app's own pick unless HALFHOUR_SIM pins it (768, what the MacBook Pro
 * holds live, 47p-7c-2r).
 *
 * How it is read: scripts/halfhourmarks.mjs, whose comment says what each
 * line is and why its bar is where it is. A film that fails keeps its render
 * (`--keep` keeps them all) and the run writes HALFHOUR_OUT/halfhour.json
 * and a strip of every look at minutes 0, 5, 10, 15, 20, 25 and 29 beside it.
 *
 * The launch looks: the six the jitter run holds (scripts/jitter.mjs, PLAN
 * 47p-7c-2) and the TV's six (src/lib/tvLoops.ts), ten in all. Twenty films
 * of thirty-one minutes; the TV's loops took 11 to 29 minutes a film on the
 * MacBook Pro at 768², so the whole run is an evening there. One job at a time
 * on a Mac: run it under maclock, with --timeout for the hours.
 */
import { spawn, spawnSync, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { port } from './ports.mjs';
import { readSamples, minutesOf, marks, describe, LINES, W, H } from './halfhourmarks.mjs';

const argv = process.argv.slice(2);
const opt = (name) => { const a = argv.find((x) => x === `--${name}` || x.startsWith(`--${name}=`)); return a === undefined ? undefined : a.includes('=') ? a.slice(a.indexOf('=') + 1) : true; };
const LAUNCH_LOOKS = ['classic', 'soap-film', 'oil-and-water', 'chemical-clock', 'lava-lamp', 'ferro-paint', 'clock-glass', 'aurora-borealis', 'jellyfish-bloom', 'velvet-underground'];
// Lava Lamp is on hold (src/lib/lavaHold.ts, PLAN 54r-1n-n): a show cannot reach it, and the app opened on it plays its stand-in, so the default no longer names it. It stays in LAUNCH_LOOKS so every other look keeps its seed (1201 + its place).
const LOOKS = typeof opt('looks') === 'string' ? opt('looks').split(',') : LAUNCH_LOOKS.filter((l) => l !== 'lava-lamp');
const MODES = typeof opt('modes') === 'string' ? opt('modes').split(',') : ['silent', 'music'];
const WARM_S = 60, READ_S = 30 * 60, FPS = 30, FW = 960, FH = 540;
const OUT = path.resolve(process.env.HALFHOUR_OUT ?? 'scratch/halfhour');
const SIM = Number(process.env.HALFHOUR_SIM) || null;
const SONG = 'public/music/rainy-days.mp3';
const RELEASE = 'https://github.com/jstevoh/chromaglass-releases/releases/download/tv-loops-1/';

let failed = 0, passed = 0;
const check = (name, ok, detail = '') => {
  if (ok) passed++; else failed++;
  console.log(`${ok ? ' ok ' : ' FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
};
const ffmpeg = [process.env.FFMPEG, 'ffmpeg'].filter(Boolean).find((t) => spawnSync(t, ['-version'], { stdio: 'ignore' }).status === 0);
if (!ffmpeg) { check('ffmpeg is here to make and read the films', false, 'none on the path and $FFMPEG unset'); process.exit(1); }
const ff = (args, input) => {
  const r = spawnSync(ffmpeg, ['-v', 'error', '-y', ...args], { input, maxBuffer: 1 << 30 });
  if (r.status !== 0) throw new Error(`ffmpeg ${args.slice(0, 6).join(' ')}…: ${r.stderr.toString().slice(0, 400)}`);
  return r;
};
const minuteRow = (m) => `minute ${String(m.minute).padStart(2)}: light ${m.light?.toFixed(3)}, colour ${m.colour?.toFixed(1)}, pattern ${m.pattern?.toFixed(3)}, motion ${m.motion?.toFixed(3)}, scale ${m.scale?.toFixed(1) ?? '–'}, forms ${m.forms ?? '–'}`;

/**
 * A film read and held: its minutes, its marks, and the text lines. `read` is
 * how it is sampled (readSamples: `{ keys: true }`, or pairs at the film's
 * fps), `need` the whole minutes due and `samples` the least a minute may have.
 */
function readFilm(src, { from, read = { fps: FPS }, against = null, need = 2, samples = 1, quiet = false }) {
  const minutes = minutesOf(readSamples(ffmpeg, src, read), { from });
  const ref = against ? minutesOf(readSamples(ffmpeg, against, read), { from }) : null;
  const m = marks(minutes, ref, { need, samples });
  if (!quiet) {
    for (const row of minutes) console.log(`   ${minuteRow(row)}`);
    if (m.own) for (const l of describe(m.own, 'its first minute')) console.log(`  ${l}`);
    if (m.against) for (const l of describe(m.against, `${path.basename(against)}'s median minute`)) console.log(`  ${l}`);
  }
  return { minutes, ...m };
}
const share = (h) => (h.why ? h.why : `${h.least.toFixed(2)} at minute ${h.at}`);
const worst = (r) => (r.own ? LINES.filter((k) => !r.own[k].ok).map((k) => `${k} ${share(r.own[k])}`).join(', ') : r.why);
const least = (r) => `least ${LINES.map((k) => `${k} ${r.own[k].least.toFixed(2)}`).join(', ')}`;

// ─── the controls ────────────────────────────────────────────────────────────

/**
 * A colour film of travelling waves in three hues at speeds with no common
 * period, five frames a second (the read takes a pair a fifth of a second
 * apart every two seconds), with `shade(t)` laid over: a gain (light), a pull
 * toward each pixel's own grey (colour), a pull toward the frame's mean colour
 * (pattern), and the clock's pace (motion). `texture` slides a smooth random
 * field instead, at `speed` pixels a second: a picture that changes wholly
 * within two seconds, where a frame difference stops growing with the pace.
 */
const CTL_FPS = 5;
function wavesFilm(minutes, shade, { texture = false } = {}) {
  const out = [];
  let clock = 0;
  const field = texture ? smoothField(4 * W, H + 8, 7) : null;
  const ch = [[0.21, 0.13, 0.055], [0.17, -0.19, -0.037 * Math.SQRT2], [0.09, 0.27, Math.PI / 120]];
  for (let f = 0; f < minutes * 60 * CTL_FPS; f++) {
    const { gain = 1, grey = 0, flat = 0, pace = 1, speed = 12 } = shade(f / CTL_FPS / 60);
    clock += pace / CTL_FPS;
    const raw = new Float32Array(W * H * 3), sum = [0, 0, 0];
    const shift = texture ? (clock * speed) % (3 * W) : 0, x0 = Math.floor(shift), fx = shift - x0;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) for (let c = 0; c < 3; c++) {
      let v;
      if (texture) {
        const row = (y + 3 * c) * 4 * W, a = field[row + x + x0], b = field[row + x + x0 + 1];
        v = 128 + 110 * ((1 - fx) * a + fx * b);
      } else {
        const [ka, kb, w] = ch[c];
        v = 128 + 100 * Math.sin(ka * x + kb * y + w * clock * 10 + c * 2.1);
      }
      raw[(y * W + x) * 3 + c] = v; sum[c] += v / (W * H);
    }
    const px = Buffer.alloc(W * H * 3);
    for (let p = 0; p < W * H; p++) {
      const l = 0.2126 * raw[p * 3] + 0.7152 * raw[p * 3 + 1] + 0.0722 * raw[p * 3 + 2];
      for (let c = 0; c < 3; c++) {
        let v = (1 - grey) * raw[p * 3 + c] + grey * l;
        v = (1 - flat) * v + flat * sum[c];
        px[p * 3 + c] = Math.max(0, Math.min(255, Math.round(gain * v)));
      }
    }
    out.push(px);
  }
  return out;
}
/** A smooth random field in -1..1, w×h, blurred to about `r` pixels; seeded so the controls are the same every run. */
function smoothField(w, h, r) {
  let seed = 12345;
  const rnd = () => ((seed = (seed * 1103515245 + 12345) >>> 0) / 2 ** 32) * 2 - 1;
  let f = Float32Array.from({ length: w * h }, rnd);
  for (let pass = 0; pass < 3; pass++) {
    const g = new Float32Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let s = 0, n = 0; for (let d = -r; d <= r; d++) { const xx = x + d; if (xx >= 0 && xx < w) { s += f[y * w + xx]; n++; } } g[y * w + x] = s / n; }
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let s = 0, n = 0; for (let d = -r; d <= r; d++) { const yy = y + d; if (yy >= 0 && yy < h) { s += g[yy * w + x]; n++; } } f[y * w + x] = s / n; }
  }
  let m = 0; for (const v of f) m = Math.max(m, Math.abs(v));
  return f.map((v) => v / m);
}

function controls() {
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'halfhour-'));
  process.on('exit', () => fs.rmSync(work, { recursive: true, force: true }));
  const MIN = 8, at3 = (t) => Math.min(1, Math.max(0, (t - 3) / 1)); // a change over minute 3, held to the end
  const make = (name, shade, o = {}) => {
    const file = path.join(work, `${name}.mp4`);
    ff(['-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', `${W}x${H}`, '-r', String(CTL_FPS), '-i', '-', '-c:v', 'libx264', '-threads', '1', '-pix_fmt', 'yuv444p', '-crf', '10', file], Buffer.concat(wavesFilm(o.minutes ?? MIN, shade, o)));
    return file;
  };
  const read = { fps: CTL_FPS }, need = MIN - 1, samples = 28;
  const all = (v) => ({ light: v, colour: v, pattern: v, motion: v });
  const steady = make('steady', () => ({}));
  // Every line asserted in every case: a fault must flip the lines it should and leave the others.
  const cases = [
    ['a steady look', steady, null, all(true)],
    ['a look that breathes (its light fullest in the first minute, 0.75 of it a minute and a half on, and back, every three minutes)', make('breathes', (t) => ({ gain: 0.875 + 0.125 * Math.cos((2 * Math.PI * (t - 1.5)) / 3) })), null, all(true)],
    ['faded to 0.4 of its light from minute 3 (5a, a dim haze; its colour and spread go with it)', make('fades', (t) => ({ gain: 1 - 0.6 * at3(t) })), null, { light: false, colour: false, pattern: false, motion: true }],
    ['its colour gone to grey from minute 3, light kept (5b, browning to one muddy colour)', make('greys', (t) => ({ grey: 0.8 * at3(t) })), null, { ...all(true), colour: false }],
    ['gone toward one flat patch from minute 3 (5c, 5d; the patch keeps a fifth of the colour spread)', make('flat', (t) => ({ flat: 0.8 * at3(t) })), null, { light: true, colour: false, pattern: false, motion: true }],
    ['slowed to a fifth from minute 3 (5d, a plate that nearly stops)', make('slows', (t) => ({ pace: 1 - 0.8 * at3(t) })), null, { ...all(true), motion: false }],
    ['a busy texture sliding 12 px/s, slowed to a fifth from minute 3 (a picture that changes wholly in two seconds)', make('slides', (t) => ({ pace: 1 - 0.8 * at3(t) }), { texture: true }), null, { ...all(true), motion: false }],
    ['the same texture at its pace throughout', make('slides-on', () => ({}), { texture: true }), null, all(true)],
    ['dim from its first minute on, held to itself (the blind spot of a film held only to itself)', make('dim', () => ({ gain: 0.4 })), null, all(true)],
    ['black from the start (nothing to hold is not a pass)', make('black', () => ({ gain: 0 })), null, { light: false, colour: false, pattern: false, motion: false }],
    ['grey from the start, moving (no colour to hold)', make('grey', () => ({ grey: 1 })), null, { ...all(true), colour: false }],
    ['a still picture from the start (no motion to hold)', make('still', () => ({ pace: 0 })), null, { ...all(true), motion: false }],
  ];
  console.log(`halfhour: the marks on ${MIN}-minute films made here, a pair a fifth of a second apart every 2 s, from minute 1 (the warm-up)`);
  for (const [name, file, against, want] of cases) {
    const r = readFilm(file, { from: 60, read, need, samples, quiet: true });
    for (const [k, v] of Object.entries(want)) check(`${name}: the ${k} line ${v ? 'passes' : 'fails'}`, r.own?.[k].ok === v, r.own ? share(r.own[k]) + ` (bar ${r.own[k].bar})` : r.why);
  }
  const dim = path.join(work, 'dim.mp4');
  const vs = readFilm(dim, { from: 60, read, need, samples, against: steady, quiet: true });
  check('the dim film against the steady one (a remake against the film it replaces) fails light, colour and pattern', ['light', 'colour', 'pattern'].every((k) => !vs.against[k].ok) && vs.against.motion.ok, LINES.map((k) => `${k} ${share(vs.against[k])}`).join(', '));
  const same = readFilm(steady, { from: 60, read, need, samples, against: steady, quiet: true });
  check('the steady film against itself passes', same.ok, LINES.map((k) => `${k} ${share(same.against[k])}`).join(', '));
  const short = make('short', () => ({}), { minutes: 3 });
  let threw = null;
  try { readFilm(steady, { from: 60, read, against: short, quiet: true }); } catch (e) { threw = e.message; }
  check('a reference of two whole minutes is refused, not read as a pass', !!threw, threw ?? 'it was read');
  const cut = readFilm(short, { from: 60, read, need, samples, quiet: true });
  check(`a film that ends at minute 3 where ${need} whole minutes were due fails`, !cut.ok && !cut.own, cut.why ?? 'it was held');
  const r = readFilm(steady, { from: 60, read, quiet: true });
  check('an eight-minute film read from minute 1 is seven whole minutes, thirty pairs each', r.minutes.length === 7 && r.minutes.every((m) => m.samples === 30), `${r.minutes.length} minutes, pairs ${r.minutes.map((m) => m.samples).join(' ')}`);
}

// ─── the release's own films, whose verdicts the eye gave ────────────────────

/**
 * The TV loops' release holds the November loops and the December remakes,
 * and the TV thread watched every one against the other across the half hour
 * (PLAN 12-tv-loops-5, 2026-12-14). Its four December failures must fail here
 * and the two it held up as good the whole way must pass. The loops are cut
 * after the warm-up and open on a 20 s crossfade of their tail over their
 * head, so the first minute read starts at 20 s; they are keyframed every two
 * seconds, so the keyframes are the samples, and a film reads over HTTP in
 * about twenty seconds. The other loops on the release are read and printed:
 * what the marks say of the files the TVs play today.
 */
const KNOWN = [
  ['chemical-clock-2026-12.mp4', false, '5a: greys to a dim blue haze after a minute'],
  ['clock-glass-2026-12.mp4', false, '5b: browns and breaks into small holes'],
  ['test-fail-jellyfish-bloom.mp4', false, '5c: goes flat'],
  ['test-fail-lava-lamp.mp4', false, '5d: nearly freezes into a bright patch'],
  ['velvet-underground.mp4', true, 'swapped in on 12-14: fuller, cleaner swirls all the way'],
  ['chemical-clock.mp4', true, 'November: vivid the whole half hour, against which 5a was seen'],
];
const SHOWN = ['aurora-borealis.mp4', 'aurora-borealis-2026-11.mp4', 'velvet-underground-2026-11.mp4', 'clock-glass.mp4', 'jellyfish-bloom.mp4', 'lava-lamp.mp4'];

/** A TV loop: keyframes, from the crossfade's end, all 29 whole minutes after it, each nearly whole. */
const LOOP_READ = { from: 20, read: { keys: true }, need: 29, samples: 25, quiet: true };
function known() {
  console.log(`halfhour: the TV release's loops, read over HTTP from ${RELEASE}`);
  for (const [name, good, why] of KNOWN) {
    const r = readFilm(RELEASE + name, LOOP_READ);
    check(`${name} ${good ? 'passes' : 'fails'} (${why})`, r.ok === good, `${r.ok ? least(r) : worst(r)}; its first minute: ${r.own ? LINES.map((k) => `${k} ${r.own[k].base.toFixed(3)}`).join(', ') : '–'}`);
  }
  console.log('\nThe files the TVs play today, read and not held:');
  for (const name of SHOWN) {
    const r = readFilm(RELEASE + name, LOOP_READ);
    console.log(`  ${name}: ${r.ok ? 'keeps its first minute' : worst(r)}`);
  }
}

// ─── the run (a Mac) ─────────────────────────────────────────────────────────

/**
 * The film's sound, at the render's length (silence, or the song from its
 * start, mono at 22 kHz), written into the built site so the page fetches it
 * from the preview server. Not through Playwright's route: a fulfilled body
 * crosses the protocol pipe as base64, and the music's 82 MB WAV (110 MB as
 * base64) closed the page as the first music film began on the MacBook Pro
 * (2026-12-14), as sitefilms' songs over 400 s did (77 MB WAVs, 2026-11-21).
 * The silent WAV at 8 kHz (30 MB) had passed only by being small.
 */
function soundFor(dist, mode, seconds) {
  const dir = path.join(dist, '__halfhour');
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, `${mode}.wav`);
  if (mode === 'silent') ff(['-f', 'lavfi', '-i', `anullsrc=r=8000:cl=mono`, '-t', String(seconds), '-c:a', 'pcm_s16le', file]);
  else ff(['-stream_loop', '-1', '-i', SONG, '-t', String(seconds), '-ac', '1', '-ar', '22050', '-c:a', 'pcm_s16le', file]);
  return `/__halfhour/${mode}.wav`;
}

async function run() {
  const { chromium } = await import('playwright');
  const { launchChromium } = await import('./chromium.mjs');
  const { AUTOPLAY, untilRunning } = await import('./recorder.mjs');
  const { untilFlowerFree } = await import('./flowergate.mjs');
  const { isGpuEngine } = await import('./frame.mjs');
  const { workerQuery } = await import('./engineside.mjs');
  fs.mkdirSync(OUT, { recursive: true });
  const DIST = path.join(OUT, 'dist'), PORT = port(4367, 'HALFHOUR_PORT');
  console.log('halfhour: building the site with no sign-in…');
  execFileSync('npx', ['vite', 'build', '--outDir', DIST, '--emptyOutDir'], {
    stdio: ['ignore', 'ignore', 'inherit'],
    env: { ...process.env, VITE_FIREBASE_API_KEY: '', VITE_FIREBASE_AUTH_DOMAIN: '', VITE_FIREBASE_PROJECT_ID: '', VITE_FIREBASE_APP_ID: '', VITE_FIREBASE_HOSTED_SITE: '' },
  });
  // The sounds go in after the build (which empties it) and before the server starts, so it serves them.
  const seconds = WARM_S + READ_S + 2;
  const sounds = Object.fromEntries(MODES.map((m) => [m, soundFor(DIST, m, seconds)]));
  const server = spawn('./node_modules/.bin/vite', ['preview', '--outDir', DIST, '--port', String(PORT), '--strictPort'], { detached: true, stdio: ['ignore', 'ignore', 'inherit'] });
  const stop = () => { try { process.kill(-server.pid, 'SIGKILL'); } catch { /* gone */ } };
  process.on('exit', stop);
  for (const sig of ['SIGTERM', 'SIGINT', 'SIGHUP']) process.on(sig, () => { stop(); process.exit(130); });
  await new Promise((r) => setTimeout(r, 2500));
  await untilFlowerFree({ dist: DIST });
  const browser = await launchChromium(chromium, { args: [AUTOPLAY] });
  const reportPath = path.join(OUT, 'halfhour.json');
  const report = fs.existsSync(reportPath) ? JSON.parse(fs.readFileSync(reportPath, 'utf8')) : {};
  const sha = spawnSync('git', ['rev-parse', '--short', 'HEAD'], { encoding: 'utf8' }).stdout.trim();

  for (const look of LOOKS) for (const mode of MODES) {
    const id = `${look}-${mode}`, film = path.join(OUT, `${id}.mp4`);
    const free = (() => { try { const f = fs.statfsSync(OUT); return f.bavail * f.bsize; } catch { return Infinity; } })();
    if (free < 3e9) throw new Error(`${id}: ${(free / 1e9).toFixed(1)} GB free here, and a film needs about 1 GB while it is made; stopping`);
    const t0 = Date.now();
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    page.on('pageerror', (e) => console.log('  [pageerror]', e.message.slice(0, 200)));
    // The save picker, stood in for: each positioned write lands in `film` (as scripts/tvloops.mjs).
    let fd = null, written = 0, closed = false;
    await page.exposeFunction('__hhOpen', () => { fd = fs.openSync(film, 'w'); written = 0; });
    await page.exposeFunction('__hhWrite', (position, b64) => { const b = Buffer.from(b64, 'base64'); fs.writeSync(fd, b, 0, b.length, position); written += b.length; });
    await page.exposeFunction('__hhClose', () => { fs.closeSync(fd); closed = true; });
    await page.exposeFunction('__hhAbort', () => { if (fd !== null && !closed) { fs.closeSync(fd); closed = true; } });
    await page.addInitScript(() => {
      const b64 = (u) => { let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000)); return btoa(s); };
      window.showSaveFilePicker = async (o) => {
        await window.__hhOpen();
        return {
          name: o?.suggestedName ?? 'film.mp4',
          remove: async () => window.__hhAbort(),
          createWritable: async () => ({
            write: async (p) => {
              const d = p.data instanceof Uint8Array ? p.data : new Uint8Array(p.data.buffer ?? p.data, p.data.byteOffset ?? 0, p.data.byteLength);
              await window.__hhWrite(p.position, b64(d));
            },
            close: async () => window.__hhClose(),
            abort: async () => window.__hhAbort(),
          }),
        };
      };
    });
    const seed = 1201 + LAUNCH_LOOKS.indexOf(look);
    await page.goto(`http://localhost:${PORT}/?debug&gpu=strong&tier=local&look=${look}&seed=${seed}${SIM ? `&sim=${SIM}` : ''}${workerQuery()}`, { waitUntil: 'load' });
    let engine = null;
    for (let i = 0; i < 60 && !isGpuEngine(engine); i++) { await page.waitForTimeout(1000); engine = await page.evaluate(() => window.chromaglassDebug?.().engine ?? null); }
    if (!isGpuEngine(engine)) throw new Error(`${id}: the GPU solver never came up (${engine ?? 'no debug hook'}); this needs a Mac`);
    if (!(await untilRunning(page)).ok) throw new Error(`${id}: the show's loop never ran steadily`);
    // Evolve on, as the desk's Evolve button: the look's slow moves over a show.
    const evolving = await page.evaluate(async () => {
      const on = () => !!window.chromaglassCastState?.().isAutomated;
      if (!on()) window.chromaglassAction?.('automate-toggle');
      for (let i = 0; i < 20 && !on(); i++) await new Promise((r) => setTimeout(r, 100));
      return on();
    });
    if (!evolving) throw new Error(`${id}: Evolve would not switch on`);
    const solver = await page.evaluate(() => { const d = window.chromaglassDebug?.(); return d ? `${d.engine}${d.rung ? ` · rung ${d.rung}` : ''}` : 'no debug hook'; });
    console.log(`halfhour: ${id}: rendering ${seconds} s at ${FW}x${FH}, ${FPS} fps, seed ${seed}, Evolve on, solver ${solver}${SIM ? ` (asked ${SIM}²)` : ''}…`);
    const tick = setInterval(() => console.log(`  ${id}: ${(written / 1e6).toFixed(0)} MB written, ${((Date.now() - t0) / 60000).toFixed(1)} min`), 120000);
    const r = await page.evaluate(async ({ w, h, fps, seed, url }) => {
      const res = await fetch(url);
      if (!res.ok) return { phase: 'error', message: `the sound ${url} answered ${res.status}` };
      const song = await res.arrayBuffer();
      const x = await window.chromaglassRender({ song, width: w, height: h, fps, seed, toDisk: true, hashFrames: false });
      return { phase: x.phase, message: x.message };
    }, { w: FW, h: FH, fps: FPS, seed, url: sounds[mode] });
    clearInterval(tick);
    await page.close();
    const renderMin = (Date.now() - t0) / 60000;
    if (r.phase !== 'done' || !closed) throw new Error(`${id}: the render ended ${r.phase}: ${r.message}`);

    console.log(`  ${id}: ${(written / 1e6).toFixed(0)} MB in ${renderMin.toFixed(1)} min; reading it`);
    // All thirty minutes after the warm-up, each with nearly its thirty pairs: a render cut short fails.
    const read = readFilm(film, { from: WARM_S, read: { fps: FPS }, need: READ_S / 60, samples: 25 });
    check(`${id}: every minute keeps the light, colour, pattern and motion of its first`, read.ok, read.ok ? least(read) : worst(read));
    // A strip for the judging page: minutes 0, 5, …, 25 and 29 after the warm-up, side by side.
    const strip = path.join(OUT, `${id}.jpg`), stills = [0, 5, 10, 15, 20, 25, 29].map((m) => WARM_S + 60 * m + 30);
    ff([...stills.flatMap((t) => ['-ss', String(t), '-i', film]), '-filter_complex', `${stills.map((_, i) => `[${i}:v]scale=320:180[s${i}]`).join(';')};${stills.map((_, i) => `[s${i}]`).join('')}hstack=${stills.length}`, '-frames:v', '1', '-q:v', '3', strip]);
    report[id] = { look, mode, seed, sim: SIM, solver, sha, at: new Date().toISOString(), renderMinutes: +renderMin.toFixed(1), ok: read.ok, own: read.own, minutes: read.minutes };
    fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));
    if (read.ok && !opt('keep')) fs.rmSync(film); else console.log(`  ${id}: the film is kept at ${film}`);
  }
  await browser.close();
  console.log(`halfhour: ${reportPath}`);
}

if (opt('controls')) controls();
else if (opt('known')) known();
else if (typeof opt('read') === 'string') {
  const r = readFilm(opt('read'), { from: Number(opt('from') ?? WARM_S), read: opt('keys') ? { keys: true } : { fps: Number(opt('fps') ?? FPS) }, against: typeof opt('against') === 'string' ? opt('against') : null });
  check(`${path.basename(opt('read'))}: every minute keeps its first${r.against ? ' and the reference' : ''}`, r.ok, r.ok ? least(r) : worst(r));
} else await run();
console.log(`\nhalfhour: ${passed} ok, ${failed} failed`);
process.exit(failed ? 1 : 0);

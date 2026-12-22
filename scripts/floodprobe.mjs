#!/usr/bin/env node
/**
 * What the plate holds, second by second, while a look plays a song in the
 * app's Song film (PLAN 34a-9g): the probe behind the floods the site's
 * music films showed (Splodascope going white after about 2:25 on every
 * song, Cyberpunk Neon going flat magenta inside a minute).
 *
 *   node scripts/floodprobe.mjs --look splodascope --song ~/x.wav --secs 200 \
 *     [--sim 384] [--seed 1] [--patch '{"heatDecay":0.9}'] [--strip areaHeat,bloom] [--silent] [--size 640x360] [--out dir]
 *
 * It renders the song (looped and cut to --secs) as the site's films are rendered
 * (window.chromaglassRender, 640 × 360 unless --size says, 30 fps) and, while it renders,
 * reads the plate every two seconds of the film's clock: each layer's mean
 * dye and colour (the solver's own readback), and from the same readback
 * the dye and the temperature (the velocity's z) in the dish's middle and
 * at its rim, the hottest cell, the bubbles. The film is kept, and its light
 * read a frame a second (share of near-white and near-magenta pixels), so
 * the numbers and the picture line up on one clock. `--silent` renders the
 * same length of silence: whether a flood is the music's or the clock's.
 *
 * Needs a GPU that reads the app's frames back (a Mac), and ffmpeg.
 */
import { chromium } from 'playwright';
import { spawn, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { launchChromium, port } from './chromium.mjs';
import { isGpuEngine } from './frame.mjs';
import { workerQuery } from './engineside.mjs';
import { AUTOPLAY, untilRunning } from './recorder.mjs';

const arg = (k, d = null) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : d; };
const LOOK = arg('look', 'splodascope'), SONG = arg('song'), SECS = Number(arg('secs', 200));
const SIM = arg('sim'), SEED = Number(arg('seed', 1)), PATCH = JSON.parse(arg('patch', '{}'));
const SILENT = process.argv.includes('--silent');
// Cords to pull out before the render, by setting or role (`--strip areaHeat,bloom`): which of the music's hands a flood needs.
const STRIP = (arg('strip', '') ?? '').split(',').map((x) => x.trim()).filter(Boolean);
const OUT = path.resolve(arg('out', `scratch/floodprobe/${LOOK}${SILENT ? '-silent' : ''}`));
const [W, H] = (arg('size', '640x360')).split('x').map(Number), FPS = 30;
const PORT = port(4363, 'FLOODPROBE_PORT');
const DIST = path.resolve('dist-floodprobe');
if (!SONG && !SILENT) { console.error('floodprobe: --song <file> or --silent'); process.exit(2); }
fs.mkdirSync(OUT, { recursive: true });
const run = (cmd, args) => execFileSync(cmd, args, { stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 256 << 20 });

const wav = path.join(OUT, 'song.wav');
if (SILENT) run('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'lavfi', '-i', 'anullsrc=r=48000:cl=stereo', '-t', String(SECS), '-c:a', 'pcm_s16le', wav]);
else run('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-stream_loop', '-1', '-i', SONG, '-t', String(SECS), '-ar', '48000', '-ac', '2', '-c:a', 'pcm_s16le', wav]);

if (!fs.existsSync(path.join(DIST, 'index.html')) || process.argv.includes('--build')) {
  console.log('floodprobe: building with no sign-in…');
  execFileSync('npx', ['vite', 'build', '--outDir', DIST, '--emptyOutDir'], {
    stdio: ['ignore', 'ignore', 'inherit'],
    env: { ...process.env, VITE_FIREBASE_API_KEY: '', VITE_FIREBASE_AUTH_DOMAIN: '', VITE_FIREBASE_PROJECT_ID: '', VITE_FIREBASE_APP_ID: '', VITE_FIREBASE_HOSTED_SITE: '' },
  });
}
const server = spawn('./node_modules/.bin/vite', ['preview', '--outDir', DIST, '--port', String(PORT), '--strictPort'], { detached: true, stdio: ['ignore', 'ignore', 'inherit'] });
const stop = () => { try { process.kill(-server.pid, 'SIGKILL'); } catch { /* gone */ } };
process.on('exit', stop);
await new Promise((r) => setTimeout(r, 2500));
const browser = await launchChromium(chromium, { args: [AUTOPLAY] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', (e) => console.log('  [pageerror]', e.message.slice(0, 200)));
await page.goto(`http://localhost:${PORT}/?debug&gpu=strong&tier=local&look=${LOOK}&seed=${SEED}${SIM ? `&sim=${SIM}` : ''}${workerQuery()}`, { waitUntil: 'load' });
let engine = null;
for (let i = 0; i < 60 && !isGpuEngine(engine); i++) { await page.waitForTimeout(1000); engine = await page.evaluate(() => window.chromaglassDebug?.().engine ?? null); }
if (!isGpuEngine(engine)) { console.error('floodprobe: no GPU solver (needs a Mac)'); process.exit(1); }
if (!(await untilRunning(page)).ok) { console.error('floodprobe: the loop never ran steadily'); process.exit(1); }
if (Object.keys(PATCH).length) await page.evaluate((p) => window.chromaglassSettings(p), PATCH);
if (STRIP.length) {
  const left = await page.evaluate((strip) => {
    const maps = window.chromaglassSettings().sceneMappings ?? [];
    const keep = maps.filter((m) => !strip.includes(m.setting) && !strip.includes(m.role));
    window.chromaglassSettings({ sceneMappings: keep });
    return `${maps.length - keep.length} of ${maps.length} cords pulled`;
  }, STRIP);
  console.log(`floodprobe: ${left} (${STRIP.join(', ')})`);
}

const bytes = fs.readFileSync(wav);
await page.evaluate((n) => { window.__probeSong = new Uint8Array(n); }, bytes.length);
for (let at = 0; at < bytes.length; at += 8 << 20) {
  await page.evaluate(({ at, b64 }) => { const s = atob(b64); for (let i = 0; i < s.length; i++) window.__probeSong[at + i] = s.charCodeAt(i); },
    { at, b64: bytes.subarray(at, at + (8 << 20)).toString('base64') });
}

/*
  The reader runs in the page beside the render: it waits on the frame
  counter and reads at every 60th film frame. The readback is the solver's
  own (one frame late), downsampled to the grid; the middle is the disc of a
  quarter of the dish's width, the rim the ring past 0.4.
*/
const result = await page.evaluate(async ({ w, h, fps, seed, secs }) => {
  const rows = [];
  const dbg = () => window.chromaglassDebug();
  const f0 = dbg().frames;
  const job = window.chromaglassRender({ song: window.__probeSong.buffer, width: w, height: h, fps, seed, raw: true });
  window.__probeSong = null;
  let done = false, next = 0;
  job.then(() => { done = true; });
  while (!done) {
    const t = (dbg().frames - f0) / fps;
    if (t >= next) {
      next += 2;
      const d = dbg();
      const fl = d.fluids?.[0];
      const g = fl?.gpu;
      const row = { t: +t.toFixed(1), plates: d.plateStats().map((p) => ({ mean: +p.mean.toFixed(4), colour: p.colour.map((c) => +c.toFixed(3)), nan: p.nan })), bubbles: d.bubbles?.bubbles?.length ?? null };
      if (g?.rbDyeView && g?.rbVelView) {
        const dye = g.rbDyeView, vel = g.rbVelView, S = Math.round(Math.sqrt(dye.length / 4));
        const acc = { mid: [0, 0, 0, 0, 0, 0], rim: [0, 0, 0, 0, 0, 0] };
        let tmax = -1e9, at = -1, hot = 0;
        for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
          const k = i + j * S, r = Math.hypot((i + 0.5) / S - 0.5, (j + 0.5) / S - 0.5);
          const zone = r < 0.125 ? acc.mid : r > 0.4 && r < 0.5 ? acc.rim : null;
          const tmp = vel[k * 4 + 2];
          if (Number.isFinite(tmp) && r < 0.5) { if (tmp > tmax) { tmax = tmp; at = k; } if (tmp > 20) hot++; }
          if (!zone) continue;
          zone[0] += dye[k * 4]; zone[1] += dye[k * 4 + 1]; zone[2] += dye[k * 4 + 2]; zone[3] += dye[k * 4 + 3]; zone[4] += tmp; zone[5]++;
        }
        // The dye's hue spread over the dish (PLAN 34a-9i, as neonmix reads it): circular, each dyed cell weighted by its saturation.
        let hc = 0, hs = 0, hw = 0;
        for (let k = 0; k < S * S; k++) {
          const i = k % S, j = (k - i) / S;
          if (Math.hypot((i + 0.5) / S - 0.5, (j + 0.5) / S - 0.5) >= 0.48 || !(dye[k * 4 + 3] > 0.1)) continue;
          const r = dye[k * 4], gg = dye[k * 4 + 1], b = dye[k * 4 + 2], mx = Math.max(r, gg, b), ch = mx - Math.min(r, gg, b);
          if (!(ch > 1e-4)) continue;
          const h = (mx === r ? ((gg - b) / ch) % 6 : mx === gg ? (b - r) / ch + 2 : (r - gg) / ch + 4) * Math.PI / 3, w = ch / mx;
          hc += w * Math.cos(h); hs += w * Math.sin(h); hw += w;
        }
        row.hueDeg = +(Math.sqrt(-2 * Math.log(Math.max(1e-9, hw > 0 ? Math.hypot(hc, hs) / hw : 1))) * 180 / Math.PI).toFixed(1);
        const avg = (z) => z.slice(0, 5).map((v) => +(v / Math.max(1, z[5])).toFixed(3));
        row.mid = avg(acc.mid); row.rim = avg(acc.rim); row.tmax = +tmax.toFixed(2); row.hot = hot;
        // Where the hottest cell is (its distance from the middle, a share of the dish's half-width) and the dye it holds.
        if (at >= 0) { const i = at % S, j = (at - i) / S; row.hotAt = { r: +(Math.hypot((i + 0.5) / S - 0.5, (j + 0.5) / S - 0.5) / 0.5).toFixed(2), a: +dye[at * 4 + 3].toFixed(3), nbrT: +((vel[((i + 1) % S + j * S) * 4 + 2] + vel[((i + S - 1) % S + j * S) * 4 + 2]) / 2).toFixed(2) }; }
      }
      rows.push(row);
    }
    await new Promise((r) => setTimeout(r, 30));
  }
  const r = await job;
  return { rows, phase: r.phase, message: r.message, length: window.chromaglassRenderBytes?.length ?? 0 };
}, { w: W, h: H, fps: FPS, seed: SEED, secs: SECS });
console.log(`floodprobe: render ${result.phase} (${result.message})`);

const parts = [];
for (let at = 0; at < result.length; at += 8 << 20) {
  parts.push(Buffer.from(await page.evaluate(({ at, n }) => {
    const part = window.chromaglassRenderBytes.subarray(at, at + n);
    let bin = ''; for (let i = 0; i < part.length; i += 0x8000) bin += String.fromCharCode(...part.subarray(i, i + 0x8000));
    return btoa(bin);
  }, { at, n: 8 << 20 }), 'base64'));
}
const film = path.join(OUT, 'film.mp4');
fs.writeFileSync(film, Buffer.concat(parts));
await browser.close();

// The film's light, a frame a second, read small (160 × 90): near white, near magenta.
const raw = run('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-i', film, '-vf', 'fps=1,scale=160:90', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-']);
const per = 160 * 90 * 3, light = [];
for (let s = 0; (s + 1) * per <= raw.length; s++) {
  let white = 0, magenta = 0;
  for (let i = s * per; i < (s + 1) * per; i += 3) {
    const r = raw[i], g = raw[i + 1], b = raw[i + 2];
    if (r > 220 && g > 220 && b > 220) white++;
    if (r > 180 && b > 150 && g < 90) magenta++;
  }
  light.push({ s, white: +(white / (160 * 90)).toFixed(3), magenta: +(magenta / (160 * 90)).toFixed(3) });
}
fs.writeFileSync(path.join(OUT, 'probe.json'), JSON.stringify({ look: LOOK, seed: SEED, sim: SIM, patch: PATCH, silent: SILENT, rows: result.rows, light }, null, 1));
console.log('t     white magenta | plate0 mean  colour            | mid rgb,a,T          | rim rgb,a,T          | tmax  bubbles  hot(>20K) hottest(r, dye, its row neighbours T)');
for (const row of result.rows) {
  const l = light[Math.floor(row.t)] ?? { white: '-', magenta: '-' };
  const p = row.plates[0] ?? { mean: '-', colour: [] };
  console.log(`${String(row.t).padStart(5)} ${String(l.white).padStart(5)} ${String(l.magenta).padStart(5)} | ${p.mean} ${JSON.stringify(p.colour)} | ${JSON.stringify(row.mid)} | ${JSON.stringify(row.rim)} | hue ${row.hueDeg ?? ""}° | ${row.tmax} ${row.bubbles} ${row.hot ?? ''} ${row.hotAt ? JSON.stringify(row.hotAt) : ''}`);
}
console.log(`floodprobe: wrote ${OUT}/probe.json and film.mp4`);
process.exit(0);

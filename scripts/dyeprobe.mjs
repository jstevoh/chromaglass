// `npm run dyeprobe -- --seconds=480 --sim=768 --evolve=1 --out=<dir> [--dist=<built dir>] [--mode=live]
//   [--set=key:value,...] [--patch='<json>'] [--look=clock-glass] [--seed=1102]`
//
// A probe, not a check: it prints numbers and judges nothing (PLAN 12-tv-loops-5s, 5t, 5u). On a Mac's
// Metal (the cloud's software WebGPU runs a minute of this in hours). Clock Glass rendered as `npm run
// tvloops` renders it (silent, seed 1102, Evolve as asked), small, or run live with --mode=live, with
// the solver read every 20 s of wall time: bodies, oil volume, carry Courant, Evolve's dials, and each
// liquid's colour (dye.so and dye.sw: the oil's and the water's absorbance summed per channel; dye.oil
// and dye.water: per cell, how dark (the least-absorbed channel's absorbance, median and 90th centile)
// and, for the oil, how many hues it still holds (1 = one hue everywhere)). From the moment the plate
// runs it tallies every colour a hand lays and in which liquid (dye.tally.water, .oil), every volume
// pour's species, and how often each method of the plate and its solver is called (a render replaces
// the solver: the new one is hooked at the next reading and counted as gpu1.*, gpu2.*, ...). --set and --patch apply settings once the plate
// runs and are read back at every reading (patched). Found with it, 2026-12-15: the water's
// blue-absorbing dye climbs nine times in eight minutes of a render with no hand laying any, and not
// on the live plate (5u).
import fs from 'node:fs';
import path from 'node:path';
import { spawn, execFileSync } from 'node:child_process';
const opt = (k, d) => { const a = process.argv.find((x) => x.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const SECONDS = Number(opt('seconds', 480)), SIM = Number(opt('sim', 768)), EVOLVE = opt('evolve', '1') === '1';
const OUT = path.resolve(opt('out', `scratch/cgprobe-${Date.now()}`)), PORT = Number(opt('port', 4377));
const LOOK = opt('look', 'clock-glass'), SEED = Number(opt('seed', 1102)), W = 640, H = 360, FPS = 30;
fs.mkdirSync(OUT, { recursive: true });
const log = fs.createWriteStream(path.join(OUT, 'probe.jsonl'));
const say = (o) => { const s = JSON.stringify(o); console.log(s); log.write(s + '\n'); };
let DIST = opt('dist');
if (!DIST) {
  DIST = path.join(OUT, 'dist');
  execFileSync('npx', ['vite', 'build', '--outDir', DIST, '--emptyOutDir'], { stdio: ['ignore', 'ignore', 'inherit'],
    env: { ...process.env, VITE_FIREBASE_API_KEY: '', VITE_FIREBASE_AUTH_DOMAIN: '', VITE_FIREBASE_PROJECT_ID: '', VITE_FIREBASE_APP_ID: '', VITE_FIREBASE_HOSTED_SITE: '' } });
}
const server = spawn('./node_modules/.bin/vite', ['preview', '--outDir', DIST, '--port', String(PORT), '--strictPort'], { detached: true, stdio: 'ignore' });
const stop = () => { try { process.kill(-server.pid, 'SIGKILL'); } catch { /* gone */ } };
process.on('exit', stop);
await new Promise((r) => setTimeout(r, 2500));
const { chromium } = await import('playwright');
const { launchChromium } = await import('./chromium.mjs');
const { AUTOPLAY, untilRunning } = await import('./recorder.mjs');
const browser = await launchChromium(chromium, { args: [AUTOPLAY] });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
page.on('pageerror', (e) => say({ pageerror: e.message.slice(0, 200) }));
const raw = path.join(OUT, 'film.mp4');
let fd = null, written = 0, closed = false;
await page.exposeFunction('__pOpen', () => { fd = fs.openSync(raw, 'w'); });
await page.exposeFunction('__pWrite', (p, b64) => { const b = Buffer.from(b64, 'base64'); fs.writeSync(fd, b, 0, b.length, p); written += b.length; });
await page.exposeFunction('__pClose', () => { fs.closeSync(fd); closed = true; });
await page.addInitScript(() => {
  const b64 = (u) => { let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000)); return btoa(s); };
  window.showSaveFilePicker = async (o) => { await window.__pOpen(); return { name: o?.suggestedName ?? 'f.mp4', remove: async () => {},
    createWritable: async () => ({ write: async (p) => { const d = p.data instanceof Uint8Array ? p.data : new Uint8Array(p.data.buffer ?? p.data, p.data.byteOffset ?? 0, p.data.byteLength); await window.__pWrite(p.position, b64(d)); },
      close: async () => window.__pClose(), abort: async () => window.__pClose() }) }; };
});
const silence = (() => { const n = 8000 * (SECONDS + 2), b = Buffer.alloc(44 + n * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(8000, 24); b.writeUInt32LE(16000, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40); return b; })();
await page.route('**/__probe/silence.wav', (r) => r.fulfill({ status: 200, contentType: 'audio/wav', body: silence }));
await page.goto(`http://localhost:${PORT}/?debug&gpu=strong&tier=local&look=${LOOK}&seed=${SEED}&sim=${SIM}${process.env.PW_WEBGPU ? '&dpr=0.25&steps=60&lockstep=1' : ''}`, { waitUntil: 'load' });
for (let i = 0; i < 60; i++) { await page.waitForTimeout(1000); const e = await page.evaluate(() => window.chromaglassDebug?.().engine ?? null); if (e && /gpu|webgpu/i.test(String(e))) break; }
await untilRunning(page);
if (EVOLVE) await page.evaluate(async () => { if (!window.chromaglassCastState?.().isAutomated) window.chromaglassAction?.('automate-toggle'); await new Promise((r) => setTimeout(r, 500)); });
// --set=key:value,key:value applies settings once the plate runs (live mode: a render may lay the look afresh).
const SET = Object.fromEntries((opt('set', '') || '').split(',').filter(Boolean).map((kv) => { const [k, v] = kv.split(':'); return [k, Number(v)]; }));
const PATCH = { ...SET, ...JSON.parse(opt('patch', '{}')) };
if (Object.keys(PATCH).length) await page.evaluate((p) => { window.__cgPatch = p; window.chromaglassSettings?.(p); }, PATCH);
say({ set: PATCH });
say({ start: true, look: LOOK, seed: SEED, sim: SIM, evolve: EVOLVE, seconds: SECONDS, engine: await page.evaluate(() => { const d = window.chromaglassDebug?.(); return d ? `${d.engine} rung ${d.rung}` : null; }) });

// Tally every colour a hand lays after the seed: which liquid it was laid as (addDensity = the water's
// unless the bottle's oil takes it, addOilDensity = the oil's own) and every volume pour's species.
await page.evaluate(() => {
  const d = window.chromaglassDebug?.(); const f = d?.fluids?.find?.((x) => x?.gpu);
  if (!f) return;
  const T = window.__cgTally = { water: {}, oil: {}, pours: {} };
  const key = (r, g, b) => [r, g, b].map((v) => (+v).toFixed(2)).join(',');
  let inOil = 0;
  const ad = f.addDensity.bind(f), ao = f.addOilDensity.bind(f);
  f.addOilDensity = (x, y, a, r = 1, g = 1, b = 1) => { inOil++; try { return ao(x, y, a, r, g, b); } finally { inOil--; } };
  f.addDensity = (x, y, a, r = 1, g = 1, b = 1) => { const t = inOil ? T.oil : T.water; const k = key(r, g, b); t[k] = +((t[k] ?? 0) + a).toFixed(3); return ad(x, y, a, r, g, b); };
  // A census of every method the plate and its solver are asked for (render against live).
  const C = T.calls = {};
  const wrapAll = (obj, tag) => {
    const seen = new Set();
    for (let pr = obj; pr && pr !== Object.prototype; pr = Object.getPrototypeOf(pr)) {
      for (const name of Object.getOwnPropertyNames(pr)) {
        if (seen.has(name) || name === 'constructor' || /^(read|addDensity|addOilDensity|pour)$/.test(name)) continue;
        seen.add(name);
        const d = Object.getOwnPropertyDescriptor(pr, name);
        if (!d || typeof d.value !== 'function') continue;
        const fn = d.value, key = `${tag}.${name}`;
        try { obj[name] = function (...a) { C[key] = (C[key] ?? 0) + 1; return fn.apply(this, a); }; } catch { /* frozen */ }
      }
    }
  };
  wrapAll(f, 'sim');
  // The solver object is not the plate's for life: a film render detaches it and attaches a fresh one
  // to the same FluidSimulation (mount.ts render begin, attachSolver), so a census hooked only once
  // goes blind the moment a render starts (12-tv-loops-5u: "no hand dye" in render was this blind
  // spot). Every reading calls this again, and a new solver gets its own tag (gpu, gpu1, gpu2, ...).
  let gen = -1;
  window.__cgHookGpu = () => {
    const gp = window.chromaglassDebug?.()?.fluids?.find?.((x) => x?.gpu)?.gpu;
    if (!gp || gp.__cgHooked) return;
    gp.__cgHooked = true; gen++;
    const tag = gen ? `gpu${gen}` : 'gpu';
    wrapAll(gp, tag);
    if (gp.pour) { const p = gp.pour.bind(gp); gp.pour = (...a) => { C[`${tag}.pour`] = (C[`${tag}.pour`] ?? 0) + 1; const sp = a[4]; const k = sp == null ? 'none' : (typeof sp === 'object' ? JSON.stringify(sp).slice(0, 60) : String(sp)); T.pours[k] = +((T.pours[k] ?? 0) + (+a[3] || 0)).toFixed(4); return p(...a); }; }
  };
  window.__cgHookGpu();
});
const KEYS = ['oilTension', 'oilBodies', 'filmHold', 'platePressure', 'plateCurve', 'turbulenceScale', 'globalSpeed', 'advection', 'surge', 'gooeyEffect', 'fingering', 'evaporationRate', 'buoyancy', 'centerGravity', 'rotationSpeed', 'dyeBudget', 'bubbles', 'airVelocity', 'depthDrag', 'damping', 'diffusionRate'];
const read = async () => page.evaluate(async (KEYS) => {
  window.__cgHookGpu?.();
  const d = window.chromaglassDebug?.(); const g = d?.fluids?.find?.((f) => f?.gpu)?.gpu;
  const s0 = window.chromaglassCastState?.().settings ?? {};
  const dials0 = Object.fromEntries(KEYS.map((k) => [k, typeof s0[k] === 'number' ? +s0[k].toFixed(4) : s0[k]]));
  const sv = d?.solver?.();
  if (!g) return { noGpu: true, engine: d?.engine, stepsPerSec: sv?.stepsPerSec, simMs: sv?.simMs, dials: dials0 };
  const m = await g.readChemistry('mix'); const n = m.n, c = m.data;
  let oil = 0, inside = 0, edge = 0;
  const lab = new Int32Array(n * n).fill(-1), sizes = [], st = [];
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = x + y * n, v = c[i * 4]; if (Math.hypot((x + 0.5) / n - 0.5, (y + 0.5) / n - 0.5) < 0.5) { inside++; oil += v; } if (v > 0.1 && v < 0.9) edge++; }
  for (let i = 0; i < n * n; i++) {
    if (lab[i] >= 0 || !(c[i * 4] > 0.5)) continue; const id = sizes.length; let k = 0; st.push(i); lab[i] = id;
    while (st.length) { const j = st.pop(); k++; const x = j % n, y = (j / n) | 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= n || Y >= n) continue; const q = X + Y * n; if (lab[q] < 0 && c[q * 4] > 0.5) { lab[q] = id; st.push(q); } } }
    sizes.push(k);
  }
  // Water pockets: cells under 0.5 not joined to the biggest water region (holes in the oil).
  sizes.sort((a, b) => b - a);
  // Each liquid's colour, summed per channel, and each found in the other liquid (Oil Bodies keeps them apart).
  let dye = null;
  try {
    const D = await g.readField('dye', 'gpu'), O = await g.readField('oilDye', 'gpu');
    const so = [0, 0, 0], sw = [0, 0, 0], wInOil = [0, 0, 0], oInWater = [0, 0, 0];
    for (let i = 0; i < n * n; i++) { const f = c[i * 4]; for (let ch = 0; ch < 3; ch++) { const t = Math.max(D[i * 4 + ch], 0), o = Math.min(Math.max(O[i * 4 + ch], 0), t), w = t - o; so[ch] += o; sw[ch] += w; if (f > 0.9) wInOil[ch] += w; if (f < 0.1) oInWater[ch] += o; } }
    const r = (a) => a.map((v) => +v.toFixed(0));
    // The oil's colour, cell by cell, as a concentration (its share over its oil): how dark it is (the
    // least-absorbed channel, the light that gets through), and how many hues it still holds (the mean
    // resultant length of the unit absorbance vectors, 1 = one hue everywhere). The water's alike.
    const oMin = [], wMin = [], oMean = [0, 0, 0], wMean = [0, 0, 0], Rv = [0, 0, 0];
    let on = 0, wn = 0;
    for (let i = 0; i < n * n; i++) {
      const f = c[i * 4], x = i % n, y = (i / n) | 0;
      if (Math.hypot((x + 0.5) / n - 0.5, (y + 0.5) / n - 0.5) > 0.45) continue;
      const t = [0, 1, 2].map((ch) => Math.max(D[i * 4 + ch], 0)), o = t.map((v, ch) => Math.min(Math.max(O[i * 4 + ch], 0), v));
      if (f > 0.9) { const a = o.map((v) => v / f), s = Math.hypot(...a); if (s > 0.05) { oMin.push(Math.min(...a)); a.forEach((v, ch) => { oMean[ch] += v; Rv[ch] += v / s; }); on++; } }
      else if (f < 0.1) { const a = t.map((v, ch) => (v - o[ch]) / (1 - f)); wMin.push(Math.min(...a)); a.forEach((v, ch) => { wMean[ch] += v; }); wn++; }
    }
    const pc = (arr, q) => { if (!arr.length) return null; arr.sort((x, y) => x - y); return +arr[Math.min(arr.length - 1, Math.floor(q * arr.length))].toFixed(3); };
    const oil = { cells: on, minAbs50: pc(oMin, 0.5), minAbs90: pc(oMin, 0.9), mean: oMean.map((v) => +(v / Math.max(1, on)).toFixed(3)), hues: +(Math.hypot(...Rv) / Math.max(1, on)).toFixed(3) };
    const water = { cells: wn, minAbs50: pc(wMin, 0.5), minAbs90: pc(wMin, 0.9), mean: wMean.map((v) => +(v / Math.max(1, wn)).toFixed(3)) };
    dye = { so: r(so), sw: r(sw), wInOil: r(wInOil), oInWater: r(oInWater), oil, water, tally: window.__cgTally ?? null };
  } catch (e) { dye = { err: String(e).slice(0, 120) }; }
  const car = await g.readCarry?.();
  const s = window.chromaglassCastState?.().settings ?? {};
  const patched = Object.fromEntries(Object.keys(window.__cgPatch ?? {}).map((k) => [k, s[k]]));
  const dials = Object.fromEntries(KEYS.map((k) => [k, typeof s[k] === 'number' ? +s[k].toFixed(4) : s[k]]));
  return { n, oil: +(oil / inside).toFixed(4), bodies: sizes.length, small: sizes.filter((v) => v < (n / 32) ** 2).length, tiny: sizes.filter((v) => v < (n / 96) ** 2).length,
    biggest: sizes.slice(0, 4), edge, courant: car && +car.courant.toFixed(2), capped: car?.capped, clamped: car?.clamped, rung: d.rung, patched, dye, stepsPerSec: d.solver?.()?.stepsPerSec, simMs: d.solver?.()?.simMs, dials };
}, KEYS);
const t0 = Date.now();
try { say({ wall: 0, ...(await read()) }); } catch (e) { say({ readErr: String(e).slice(0, 200) }); }
const ticker = setInterval(async () => { try { say({ wall: +((Date.now() - t0) / 60000).toFixed(2), mb: +(written / 1e6).toFixed(1), ...(await read()) }); } catch (e) { say({ readErr: String(e).slice(0, 200) }); } }, 20000);
let r = null;
if (opt('mode', 'render') === 'render') {
  r = await page.evaluate(async ({ w, h, fps, seed }) => {
    const song = await (await fetch('/__probe/silence.wav')).arrayBuffer();
    const x = await window.chromaglassRender({ song, width: w, height: h, fps, seed, toDisk: true, hashFrames: false });
    return { phase: x.phase, message: x.message };
  }, { w: W, h: H, fps: FPS, seed: SEED });
} else {
  // Live: the plate runs on its own clock as at a show; a picture a minute.
  for (let k = 0; k * 60 < SECONDS; k++) {
    await page.screenshot({ path: path.join(OUT, `min${String(k).padStart(2, '0')}.jpg`), quality: 70, type: 'jpeg' });
    await page.waitForTimeout(60000);
  }
  await page.screenshot({ path: path.join(OUT, `min${String(Math.ceil(SECONDS / 60)).padStart(2, '0')}.jpg`), quality: 70, type: 'jpeg' });
}
clearInterval(ticker);
say({ done: r ?? 'live', minutes: +((Date.now() - t0) / 60000).toFixed(1), mb: +(written / 1e6).toFixed(1), closed });
try { execFileSync('ffmpeg', ['-v', 'error', '-y', '-pattern_type', 'glob', '-i', path.join(OUT, 'min*.jpg'), '-vf', 'scale=320:-2,tile=5x2', '-frames:v', '1', path.join(OUT, 'sheet-live.jpg')]); } catch { /* no ffmpeg */ }
// One frame a minute of film, tiled, for the eye.
try { execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', raw, '-vf', `fps=1/60,scale=320:-2,tile=5x${Math.ceil(SECONDS / 300)}`, '-frames:v', '1', path.join(OUT, 'sheet.jpg')]); } catch { /* no ffmpeg */ }
await browser.close(); stop(); log.end(); process.exit(0);

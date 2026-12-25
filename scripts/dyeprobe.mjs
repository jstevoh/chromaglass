// `npm run dyeprobe -- --seconds=480 [--sim=<grid>] --evolve=1 --out=<dir> [--dist=<built dir>] [--mode=live] [--dry]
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
// runs and are read back at every reading (patched). With --worker it reads the engine in its worker
// (PLAN 50c-2d). The grid is the mode's own unless --sim says: 768 for a render, which waits for its
// plate, and 384 live, which does not (50c-2q, scripts/probepace.mjs has the numbers). Every reading
// says its pace (steps made over steps asked for), and a live run ends by saying whether it was in real
// time. --dry prints the mode, the grid and the address and stops. Found with it, 2026-12-15: the water's
// blue-absorbing dye climbs nine times in eight minutes of a render with no hand laying any, and not
// on the live plate (5u).
import fs from 'node:fs';
import path from 'node:path';
import { spawn, execFileSync } from 'node:child_process';
import { engineSide, workerQuery } from './engineside.mjs';
import { probeGrid, paceOf, paceVerdict } from './probepace.mjs';
const opt = (k, d) => { const a = process.argv.find((x) => x.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const RENDER = opt('mode', 'render') === 'render', SECONDS = Number(opt('seconds', 480)), SIM = probeGrid({ live: !RENDER, asked: opt('sim') }), EVOLVE = opt('evolve', '1') === '1';
const OUT = path.resolve(opt('out', `scratch/cgprobe-${Date.now()}`)), PORT = Number(opt('port', 4377));
const LOOK = opt('look', 'clock-glass'), SEED = Number(opt('seed', 1102)), W = 640, H = 360, FPS = 30;
const ADDRESS = `http://localhost:${PORT}/?debug&gpu=strong&tier=local&look=${LOOK}&seed=${SEED}&sim=${SIM}${process.env.PW_WEBGPU ? '&dpr=0.25&steps=60&lockstep=1' : ''}${workerQuery()}`;
if (process.argv.includes('--dry')) { console.log(JSON.stringify({ mode: RENDER ? 'render' : 'live', sim: SIM, url: ADDRESS })); process.exit(0); }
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
// Where the engine is (PLAN 50c-2d): with --worker the solver, its fluids and their GPU objects live in
// the engine's worker, and the page's chromaglassDebug is only the worker's last report as plain values,
// with none of the methods this probe hooks and reads. So every read of the engine below goes through
// `eng` (the page itself without --worker, the worker with it), and only what the page owns (the
// settings, Evolve, the render) stays on `page`. It must be asked before the page loads, to see the
// worker start.
const eng = engineSide(page);
await page.goto(ADDRESS, { waitUntil: 'load' });
for (let i = 0; i < 60; i++) { await page.waitForTimeout(1000); const e = await eng.evaluate(() => window.chromaglassDebug?.().engine ?? null).catch(() => null); if (e && /gpu|webgpu/i.test(String(e))) break; }
// untilRunning reads the engine's heartbeat where the engine is: the worker's own frame count, through `eng`,
// not the page's copy of it, which the worker hands over twice a second and which never rises on two polls running (50c-2f).
// A plate that never beat steadily is said, loudly: the readings below would carry no tally and no call
// census, and a finding written from them would be the blind spot 5u's "no hand dye" was. But this plate
// can be slow: at a grid of 768 the solver's step alone is 250 to 400 ms of the Air's GPU, on the page and
// in the worker alike, before any hook goes in (50c-2q). It drew 1.59 frames a second there, evenly, and
// the nine rising polls the filming harnesses want can never happen at that rate, so the warning said
// "blind" of readings that were whole (50c-2i, 12-tv-loops-5u-e). SLOWEST_BEAT_S is the longest time
// between two frames this probe still calls running: its longest gaps at 768 were 0.5 to 1.3 s. The
// rate goes in the ledger, so whoever reads it sees how fast the plate was drawn.
const SLOWEST_BEAT_S = 3;
{ const run = await untilRunning(eng, { slowest: SLOWEST_BEAT_S });
  say({ running: run.ok, waited: +run.waited.toFixed(1), longestGap: +run.gap.toFixed(1), secondsPerFrame: run.every && +run.every.toFixed(3) });
  if (!run.ok) console.error(`dyeprobe: the engine never beat steadily (waited ${run.waited.toFixed(0)} s, longest gap ${run.gap.toFixed(1)} s); the readings below may be blind`); }
if (EVOLVE) await page.evaluate(async () => { if (!window.chromaglassCastState?.().isAutomated) window.chromaglassAction?.('automate-toggle'); await new Promise((r) => setTimeout(r, 500)); });
// --set=key:value,key:value applies settings once the plate runs (live mode: a render may lay the look afresh).
const SET = Object.fromEntries((opt('set', '') || '').split(',').filter(Boolean).map((kv) => { const [k, v] = kv.split(':'); return [k, Number(v)]; }));
const PATCH = { ...SET, ...JSON.parse(opt('patch', '{}')) };
if (Object.keys(PATCH).length) await page.evaluate((p) => { window.__cgPatch = p; window.chromaglassSettings?.(p); }, PATCH);
say({ set: PATCH });
say({ start: true, mode: RENDER ? 'render' : 'live', look: LOOK, seed: SEED, sim: SIM, evolve: EVOLVE, seconds: SECONDS, engine: await eng.evaluate(() => { const d = window.chromaglassDebug?.(); return d ? `${d.engine} rung ${d.rung}` : null; }) });

// Tally every colour a hand lays after the seed: which liquid it was laid as (addDensity = the water's
// unless the bottle's oil takes it, addOilDensity = the oil's own) and every volume pour's species.
// --ledger=<every>[:<from>]: every <every>th solver step from step <from> (of each solver; a render's
// starts again at 0), the dye's sum before and after each pass that writes it (the dye, and the oil's
// share, od). Each sum is one more dispatch in the step's own compute pass, so its order is the step's.
// What it is for (5u): the water's blue climbs from about step 4,000 of a render, no hand laying any;
// which pass makes it? Every write is summed against the other texture of its pair, the field as it
// stood before the pass; the sums before and after the whole step check that every write was seen.
// Each row also carries its write's own sum (raw, after the seven deltas), since a scratch write's
// delta against its pair means nothing. Oil Bodies' disperse (bodyWater, dyeDisperse into od, then
// bodyJoin) can make dye in exactly three ways: the join fills a cell whose oil's share is more than
// its dye (max(oil - dye, 0)), bodyWater drops a negative dye (max(dye, 0)), and the join drops the
// spread water's negatives (max(spread, 0)). A `gap bodyWater` row sums the first two from the pass's
// inputs (the fill in r, g, b; the dye's negatives in the next three), and the `od dyeDisperse`
// row's raw negatives are the third (5u: which of them browns the water?).
const [LE, LF] = (opt('ledger', '0') + ':0').split(':').map(Number);
await eng.evaluate(({ every, from }) => {
  window.__cgLedgerOpt = every > 0 ? { every, from } : null;
  const d = window.chromaglassDebug?.(); const f = d?.fluids?.find?.((x) => x?.gpu);
  if (!f) { console.warn('dyeprobe: no GPU fluid to hook; the readings carry no tally'); return; }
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
  // The ledger (--ledger). Sums are partial per workgroup (64 of them, 8 numbers each: the positive
  // and the negative parts of r, g, b, all of a, and how many cells are not finite), added on the CPU.
  const L = window.__cgLedger = { steps: 0, over: 0, err: null, acc: {}, check: {}, nonfinite: 0 };
  window.__cgLedgerTake = () => {
    const r = (v) => +v.toFixed(3);
    const rows = Object.entries(L.acc).map(([k, a]) => [k, a.n, ...a.d.map((v) => r(v / Math.max(1, L.steps)))]);
    const raws = Object.fromEntries(Object.entries(L.acc).filter(([, a]) => a.raw).map(([k, a]) => [k, a.raw.map((v) => r(v / Math.max(1, L.steps)))]));
    const out = { steps: L.steps, over: L.over, err: L.err, nonfinite: L.nonfinite, perStep: rows, raw: raws,
      check: Object.fromEntries(Object.entries(L.check).map(([k, v]) => [k, v.map((x) => r(x / Math.max(1, L.steps)))])) };
    L.steps = 0; L.over = 0; L.acc = {}; L.check = {}; L.nonfinite = 0;
    return out;
  };
  const SUM = `@group(0) @binding(0) var src: texture_2d<f32>;
@group(0) @binding(1) var<storage, read_write> outv: array<f32>;
var<workgroup> acc: array<array<f32, 8>, 256>;
@compute @workgroup_size(256)
fn main(@builtin(local_invocation_index) li: u32, @builtin(workgroup_id) wg: vec3u) {
  let dm = textureDimensions(src); let n = dm.x * dm.y;
  var s: array<f32, 8>;
  for (var i = wg.x * 256u + li; i < n; i += 16384u) {
    let v = textureLoad(src, vec2u(i % dm.x, i / dm.x), 0);
    for (var c = 0u; c < 4u; c++) {
      let x = v[c];
      if (!(abs(x) <= 3.0e38)) { s[7] += 1.0; continue; }
      if (c == 3u) { s[6] += x; } else if (x > 0.0) { s[c] += x; } else { s[3u + c] += x; }
    }
  }
  acc[li] = s;
  workgroupBarrier();
  for (var k = 128u; k > 0u; k >>= 1u) {
    if (li < k) { for (var j = 0u; j < 8u; j++) { acc[li][j] += acc[li + k][j]; } }
    workgroupBarrier();
  }
  if (li == 0u) { for (var j = 0u; j < 8u; j++) { outv[wg.x * 8u + j] = acc[0][j]; } }
}`;
  const GAP = `@group(0) @binding(0) var dye: texture_2d<f32>;
@group(0) @binding(1) var<storage, read_write> outv: array<f32>;
@group(0) @binding(2) var oil: texture_2d<f32>;
var<workgroup> acc: array<array<f32, 8>, 256>;
@compute @workgroup_size(256)
fn main(@builtin(local_invocation_index) li: u32, @builtin(workgroup_id) wg: vec3u) {
  let dm = textureDimensions(dye); let n = dm.x * dm.y;
  var s: array<f32, 8>;
  for (var i = wg.x * 256u + li; i < n; i += 16384u) {
    let at = vec2u(i % dm.x, i / dm.x);
    let d = textureLoad(dye, at, 0); let o = textureLoad(oil, at, 0);
    for (var c = 0u; c < 3u; c++) {
      if (!(abs(d[c]) <= 3.0e38) || !(abs(o[c]) <= 3.0e38)) { s[7] += 1.0; continue; }
      s[c] += max(max(o[c], 0.0) - max(d[c], 0.0), 0.0);
      s[3u + c] += min(d[c], 0.0);
    }
  }
  acc[li] = s;
  workgroupBarrier();
  for (var k = 128u; k > 0u; k >>= 1u) {
    if (li < k) { for (var j = 0u; j < 8u; j++) { acc[li][j] += acc[li + k][j]; } }
    workgroupBarrier();
  }
  if (li == 0u) { for (var j = 0u; j < 8u; j++) { outv[wg.x * 8u + j] = acc[0][j]; } }
}`;
  const ledger = (gp) => {
    const LO = window.__cgLedgerOpt, dev = gp.device;
    if (!LO || !dev) return;
    const SLOT = 2048, MAX = 512;
    const bgl = dev.createBindGroupLayout({ entries: [{ binding: 0, visibility: GPUShaderStage.COMPUTE, texture: { sampleType: 'unfilterable-float' } }, { binding: 1, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'storage' } }] });
    const pipe = dev.createComputePipeline({ layout: dev.createPipelineLayout({ bindGroupLayouts: [bgl] }), compute: { module: dev.createShaderModule({ code: SUM }), entryPoint: 'main' } });
    const bgl2 = dev.createBindGroupLayout({ entries: [{ binding: 0, visibility: GPUShaderStage.COMPUTE, texture: { sampleType: 'unfilterable-float' } }, { binding: 1, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'storage' } }, { binding: 2, visibility: GPUShaderStage.COMPUTE, texture: { sampleType: 'unfilterable-float' } }] });
    const gapPipe = dev.createComputePipeline({ layout: dev.createPipelineLayout({ bindGroupLayouts: [bgl2] }), compute: { module: dev.createShaderModule({ code: GAP }), entryPoint: 'main' } });
    const out = dev.createBuffer({ size: SLOT * MAX, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC });
    const map = dev.createBuffer({ size: SLOT * MAX, usage: GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST });
    const views = new Map(), groups = new Map();
    const group = (t, s) => {
      const k = groups.get(t) ?? groups.set(t, []).get(t);
      if (!k[s]) { if (!views.has(t)) views.set(t, t.createView()); k[s] = dev.createBindGroup({ layout: bgl, entries: [{ binding: 0, resource: views.get(t) }, { binding: 1, resource: { buffer: out, offset: s * SLOT, size: SLOT } }] }); }
      return k[s];
    };
    let armed = null, busy = false, steps = 0, depth = 0;
    const sum = (A, pass, t) => { if (A.used >= MAX) { A.over = true; return -1; } const s = A.used++; pass.setPipeline(pipe); pass.setBindGroup(0, group(t, s)); pass.dispatchWorkgroups(64); return s; };
    const view = (t) => views.get(t) ?? views.set(t, t.createView()).get(t);
    const gap = (A, pass, d, o) => {
      if (A.used >= MAX) { A.over = true; return -1; } const s = A.used++;
      pass.setPipeline(gapPipe);
      pass.setBindGroup(0, dev.createBindGroup({ layout: bgl2, entries: [{ binding: 0, resource: view(d) }, { binding: 1, resource: { buffer: out, offset: s * SLOT, size: SLOT } }, { binding: 2, resource: view(o) }] }));
      pass.dispatchWorkgroups(64); return s;
    };
    const fieldOf = (t) => {
      const D = gp.dye, O = gp.oilDye;
      if (t === D.a) return ['dye', D.b]; if (t === D.b) return ['dye', D.a];
      if (O && t === O.a) return ['od', O.b]; if (O && t === O.b) return ['od', O.a];
      return null;
    };
    /*
      The gap's opening, pass by pass (12-tv-loops-5u): the fill round Oil Bodies' dispersion
      (bodyJoin) puts back, as the water's colour, every bit by which the oil's share outruns the
      dye in a cell. Measured, that fill was all the colour the disperse stage made, and more than
      decay's loss it could be undoing; so some pass leaves the share above the dye. Each pass
      that writes either field is a 'gapd' row: the gap (the newest dye against the newest share,
      whichever buffer each stands in, swapped or not) after the pass less before it. bodyWater
      and dyeDisperse write the water and its spread into the two fields' scratch buffers, which
      are not the fields: they are passed over, and bodyJoin's row is the whole stage's.

      The same holds for every split, not only the dispersion's (12-tv-loops-5u-c): between a
      bodyWater and its bodyJoin the dye holds the water alone, so a pass there (the slump's
      slumpApply, the carry's) read against the share would show the oil's whole colour leaving
      and the join's row bringing it back. The gap before the split is taken at bodyWater, while
      its inputs still stand (the scratch buffers inside may be the very ones the dye stood in),
      the passes inside write their field rows but no gapd row, and the join's gapd row is the
      split's whole opening against that.

      The fused share carry (bodyAdvectSplit in carrySubsteps, 12-tv-loops-5u-d) has the same
      hazard in the other direction: bodyAdvectSplitSub and bodyAdvectSplitOnSub run directly
      (not through run/runTo), swap oilDye, and overwrite both oilDye buffers before splitJoin
      runs. Without bracketing carrySubsteps, splitJoin compared the pre-carry dye against the
      overwritten second-to-last substep's oil share (a large fake pre-carry gap of +400 to
      +3,200 blue, reported as gapd splitJoin#1 -400 to -3,200) and left latest.od stale for
      airShedSplit (reporting about -1). Taking the pre-carry gap before carrySubsteps and
      updating latest.od to oilDye.read at splitJoin keeps both rows on the real buffers.
    */
    let latest = null, split = -1;
    const after = (pass, name, dsts) => {
      if (!armed || depth) return;
      for (const t of dsts) { const f = t && fieldOf(t); if (f) armed.rows.push([f[0], name, sum(armed, pass, t), sum(armed, pass, f[1])]); }
      // bodyWater writes dye.write; its inputs, dye.read and od.read, still stand as the pass read them.
      if (name === 'bodyWater' && gp.oilDye) { split = gap(armed, pass, gp.dye.read, gp.oilDye.read); armed.rows.push(['gap', name, split, -2]); }
      if (!gp.oilDye || name === 'bodyWater' || name === 'dyeDisperse') return;
      const fs = dsts.map((t) => t && fieldOf(t)).filter(Boolean);
      if (!fs.length || (split >= 0 && name !== 'bodyJoin' && name !== 'splitJoin')) return;
      if (!latest) latest = { dye: gp.dye.read, od: gp.oilDye.read };
      const was = split >= 0 ? split : gap(armed, pass, latest.dye, latest.od);
      split = -1;
      fs.forEach((f, i) => { latest[f[0]] = dsts.filter((t) => t && fieldOf(t))[i]; });
      // bodyJoin read the share from od.read and left it there (od.write holds the spread water);
      // splitJoin read the carried share from od.read after carrySubsteps' direct dispatches swapped it.
      if (name === 'bodyJoin' || name === 'splitJoin') latest.od = gp.oilDye.read;
      armed.rows.push(['gapd', name, gap(armed, pass, latest.dye, latest.od), was]);
    };
    const cs = gp.carrySubsteps;
    if (typeof cs === 'function') {
      gp.carrySubsteps = function (...a) {
        const mark = armed && !depth && a[1] === 'bodyAdvectSplit' && a[4] && gp.oilDye;
        if (mark) { split = gap(armed, a[0], gp.dye.read, gp.oilDye.read); armed.rows.push(['gap', 'bodyAdvectSplit', split, -2]); }
        try { return cs.apply(this, a); } finally { if (mark && split >= 0) split = -1; }
      };
    }
    for (const [m, dstsOf] of [['run', (a) => [a[2]]], ['runTo', (a) => a[2]], ['runPressed', (a) => [a[2]]], ['runPressed2', (a) => [a[2], a[3]]], ['runThinFaced', (a) => [a[2]]],
      // The slump's own dispatch (runSlump): only slumpApply writes a field, its textures' second (dye.write).
      ['runSlump', (a) => (a[1] === 'slumpApply' ? [a[3][1]] : [])]]) {
      const fn = gp[m]; if (typeof fn !== 'function') continue;
      gp[m] = function (...a) { depth++; try { return fn.apply(this, a); } finally { depth--; after(a[0], a[1], dstsOf(a)); } };
    }
    const both = (A, pass) => [sum(A, pass, gp.dye.read), gp.oilDye ? sum(A, pass, gp.oilDye.read) : -1];
    const tally = (A, F) => {
      const at = (s) => { const v = new Float64Array(8); if (s < 0) return v; for (let w = 0; w < 64; w++) for (let j = 0; j < 8; j++) v[j] += F[s * 512 + w * 8 + j]; return v; };
      const seen = {}, net = { dye: new Float64Array(7), od: new Float64Array(7) };
      for (const [fld, name, a, b] of A.rows) {
        if (a < 0 || (b < 0 && b !== -2)) continue;
        const k = `${fld} ${name}`; seen[k] = (seen[k] ?? 0) + 1;
        const key = `${k}#${seen[k]}`, va = at(a);
        const e = L.acc[key] ?? (L.acc[key] = { n: 0, d: new Array(7).fill(0), raw: b === -2 ? null : new Array(7).fill(0) }); e.n++;
        // A gap row is its own sums, not a change of the field: it stays out of the check.
        if (b === -2) { for (let j = 0; j < 7; j++) e.d[j] += va[j]; L.nonfinite = Math.max(L.nonfinite, va[7]); continue; }
        const vb = at(b);
        // A gap's opening is no field's change either.
        if (fld === 'gapd') { for (let j = 0; j < 7; j++) { e.d[j] += va[j] - vb[j]; e.raw[j] += va[j]; } continue; }
        for (let j = 0; j < 7; j++) { const dlt = va[j] - vb[j]; e.d[j] += dlt; e.raw[j] += va[j]; net[fld][j] += dlt; }
        L.nonfinite = Math.max(L.nonfinite, va[7]);
      }
      // check: the step's change (after - before) less what the passes seen account for; 0 = none missed.
      for (const [i, fld] of [[0, 'dye'], [1, 'od']]) {
        if (A.s0[i] < 0 || A.s1[i] < 0) continue;
        const v0 = at(A.s0[i]), v1 = at(A.s1[i]), c = L.check[fld] ?? (L.check[fld] = new Array(7).fill(0));
        for (let j = 0; j < 7; j++) c[j] += v1[j] - v0[j] - net[fld][j];
      }
      L.steps++; if (A.over) L.over++;
    };
    const step = gp.step;
    gp.step = function (...a) {
      steps++;
      if (!busy && steps >= LO.from && (steps - LO.from) % LO.every === 0) {
        const A = { used: 0, rows: [], over: false };
        const enc = dev.createCommandEncoder(), p = enc.beginComputePass();
        A.s0 = both(A, p); p.end(); dev.queue.submit([enc.finish()]);
        armed = A; latest = null; split = -1;
      }
      try { return step.apply(this, a); } finally {
        const A = armed; armed = null;
        if (A) {
          const enc = dev.createCommandEncoder(), p = enc.beginComputePass();
          A.s1 = both(A, p); p.end();
          const bytes = A.used * SLOT;
          enc.copyBufferToBuffer(out, 0, map, 0, bytes); dev.queue.submit([enc.finish()]); busy = true;
          map.mapAsync(GPUMapMode.READ, 0, bytes).then(() => { const F = new Float32Array(map.getMappedRange(0, bytes).slice(0)); map.unmap(); busy = false; tally(A, F); })
            .catch((e) => { busy = false; L.err = String(e).slice(0, 160); });
        }
      }
    };
  };
  const hook0 = window.__cgHookGpu;
  window.__cgHookGpu = () => {
    const gp = window.chromaglassDebug?.()?.fluids?.find?.((x) => x?.gpu)?.gpu;
    const fresh = gp && !gp.__cgHooked;
    hook0();
    if (fresh) { try { ledger(gp); } catch (e) { L.err = String(e).slice(0, 160); } }
  };
  window.__cgHookGpu();
}, { every: LE, from: LF });
const KEYS = ['oilTension', 'oilBodies', 'filmHold', 'platePressure', 'plateCurve', 'turbulenceScale', 'globalSpeed', 'advection', 'surge', 'gooeyEffect', 'fingering', 'evaporationRate', 'buoyancy', 'centerGravity', 'rotationSpeed', 'dyeBudget', 'bubbles', 'airVelocity', 'depthDrag', 'damping', 'diffusionRate'];
// A reading is two halves read where each lives (PLAN 50c-2d): the solver's fields, the hooks' tallies
// and the ledger from the engine (`eng`), Evolve's dials and the patched settings from the page, which
// owns the settings on either path. The dials are read after the fields, as they always were.
const readDials = () => page.evaluate((KEYS) => {
  const s = window.chromaglassCastState?.().settings ?? {};
  const patched = Object.fromEntries(Object.keys(window.__cgPatch ?? {}).map((k) => [k, s[k]]));
  const dials = Object.fromEntries(KEYS.map((k) => [k, typeof s[k] === 'number' ? +s[k].toFixed(4) : s[k]]));
  return { patched, dials };
}, KEYS);
const read = async () => {
  const r = await readEngine();
  const { patched, dials } = await readDials();
  return r.noGpu ? { ...r, dials } : { ...r, patched, dials };
};
const readEngine = () => eng.evaluate(async () => {
  window.__cgHookGpu?.();
  const d = window.chromaglassDebug?.(); const g = d?.fluids?.find?.((f) => f?.gpu)?.gpu;
  const sv = d?.solver?.();
  const ledger = window.__cgLedgerTake?.() ?? null;
  if (!g) return { noGpu: true, ledger, engine: d?.engine, stepsPerSec: sv?.stepsPerSec, stepRate: sv?.stepRate, simMs: sv?.simMs };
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
  return { n, oil: +(oil / inside).toFixed(4), bodies: sizes.length, small: sizes.filter((v) => v < (n / 32) ** 2).length, tiny: sizes.filter((v) => v < (n / 96) ** 2).length,
    biggest: sizes.slice(0, 4), edge, courant: car && +car.courant.toFixed(2), capped: car?.capped, clamped: car?.clamped, rung: d.rung, dye, ledger, stepsPerSec: d.solver?.()?.stepsPerSec, stepRate: d.solver?.()?.stepRate, simMs: d.solver?.()?.simMs };
});
const t0 = Date.now();
// Each reading's pace, kept for the run's last word on its own speed. Live only: a render steps its plate
// once per film frame, so its steps a second are how long the film takes to make and say nothing of the liquid.
const paces = [];
const paced = (x) => { if (RENDER) return x; const pace = paceOf(x); paces.push(pace); return { ...x, pace }; };
try { say({ wall: 0, ...paced(await read()) }); } catch (e) { say({ readErr: String(e).slice(0, 200) }); }
// `reading` is the reading under way. A reading of a slow plate takes seconds, and one still out when the
// probe closed its browser ended the ledger with "Target page, context or browser has been closed", which
// reads like a crash of the page and was the probe's own doing (50c-2i): the end waits for it.
let reading = Promise.resolve();
const readNow = async () => { try { say({ wall: +((Date.now() - t0) / 60000).toFixed(2), mb: +(written / 1e6).toFixed(1), ...paced(await read()) }); } catch (e) { say({ readErr: String(e).slice(0, 200) }); } };
const ticker = setInterval(() => { reading = Promise.all([reading, readNow()]); }, 20000);
// A picture the browser could not take in its thirty seconds (a plate drawing one frame in five on a software
// GPU) is a line in the ledger, not the end of the probe and of every reading after it.
const picture = async (k) => { try { await page.screenshot({ path: path.join(OUT, `min${String(k).padStart(2, '0')}.jpg`), quality: 70, type: 'jpeg' }); } catch (e) { say({ picture: k, why: String(e.message ?? e).split('\n')[0] }); } };
let r = null;
if (RENDER) {
  r = await page.evaluate(async ({ w, h, fps, seed }) => {
    const song = await (await fetch('/__probe/silence.wav')).arrayBuffer();
    const x = await window.chromaglassRender({ song, width: w, height: h, fps, seed, toDisk: true, hashFrames: false });
    return { phase: x.phase, message: x.message };
  }, { w: W, h: H, fps: FPS, seed: SEED });
} else {
  // Live: the plate runs on its own clock as at a show; a picture a minute.
  for (let k = 0; k * 60 < SECONDS; k++) {
    await picture(k);
    await page.waitForTimeout(60000);
  }
  await picture(Math.ceil(SECONDS / 60));
}
clearInterval(ticker);
await Promise.race([reading, new Promise((r) => setTimeout(r, 60000))]);
if (!RENDER) { const v = paceVerdict(paces, SIM); say({ pace: v.pace, slow: v.slow, why: v.word }); if (v.slow !== false) console.error(`dyeprobe: ${v.word}`); }
say({ done: r ?? 'live', minutes: +((Date.now() - t0) / 60000).toFixed(1), mb: +(written / 1e6).toFixed(1), closed });
// The contact sheet is of what this mode makes: a render's film, one frame a minute, or a live run's pictures,
// one a minute. Each mode used to try both and swallow both failures, so a live run was read as "no film.mp4"
// and a render as "no live contact sheet", faults that were neither (50c-2i, 12-tv-loops-5u-e). Now the
// ledger says which sheet it made, or that it has none and why.
const sheet = path.join(OUT, RENDER ? 'sheet.jpg' : 'sheet-live.jpg');
const made = RENDER ? closed && written > 0 : fs.readdirSync(OUT).some((f) => /^min\d+\.jpg$/.test(f));
if (!made) say({ sheet: null, why: RENDER ? `no film: the render ${closed ? 'wrote nothing' : 'never closed its file'}` : 'no pictures were taken' });
else {
  const input = RENDER ? ['-i', raw, '-vf', `fps=1/60,scale=320:-2,tile=5x${Math.ceil(SECONDS / 300)}`]
    : ['-pattern_type', 'glob', '-i', path.join(OUT, 'min*.jpg'), '-vf', 'scale=320:-2,tile=5x2'];
  try { execFileSync('ffmpeg', ['-v', 'error', '-y', ...input, '-frames:v', '1', sheet], { stdio: ['ignore', 'ignore', 'pipe'] }); say({ sheet: path.basename(sheet), of: RENDER ? 'the film, a frame a minute' : 'the live plate, a picture a minute' }); }
  catch (e) { say({ sheet: null, why: e.code === 'ENOENT' ? 'no ffmpeg' : String(e.stderr || e.message).trim().slice(0, 200) }); }
}
await browser.close(); stop(); log.end(); process.exit(0);

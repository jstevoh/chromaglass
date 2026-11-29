/**
 * Where on the plate the thin gap's carries are fastest (PLAN 46u).
 *
 * The carries' substeps are set by one number, the largest face Courant
 * number anywhere on the plate (carryCourant, carryPlan in
 * wgsl/fluid/carry.ts), and every carry then runs that many full-grid
 * substeps. On 2026-11-28 the Air read Classic at 768² asking 13-33 substeps
 * a step at 60 steps a second, where on 11-27 (#1035) the same plate at the
 * same dt asked 3. A maximum cannot say whether the whole liquid got faster
 * or a handful of cells did, and the two have opposite fixes, so this reads
 * every face.
 *
 * It runs the carryCourant face sum per cell, on the live plate's own
 * fields, with the solve's share and the cell's own share of each face kept
 * apart (thinFaceVel: the face is the thin solve's flow plus the cell
 * velocity's departure from the solve's), and prints the distribution, the
 * fastest cells and where they are.
 *
 *   npm run courantmap                         768², 60 steps a second
 *   npm run courantmap -- --grid 512 --steps 30
 */

import { chromium } from 'playwright';
import { launchChromium, port } from './chromium.mjs';
import { spawn } from 'node:child_process';
import net from 'node:net';

const PORT = port(4333);
const argOf = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
};
const GRID = Number(argOf('grid', 768)) || 768;
const STEPS = Number(argOf('steps', 60)) || 60;
const SECONDS = Number(argOf('seconds', 20)) || 20;
const READS = Number(argOf('reads', 5)) || 5;
const LOOK = argOf('look', 'classic');
/** `--set beatSqueeze=0;kickGlass=false` — the same plate with a setting changed. */
const SET = argOf('set', null);

{
  const held = await new Promise((resolve) => {
    const probe = net.createServer();
    probe.once('error', () => resolve(true));
    probe.once('listening', () => probe.close(() => resolve(false)));
    probe.listen(PORT, '127.0.0.1');
  });
  if (held) { console.error(`port ${PORT} is already in use.`); process.exit(2); }
}

const server = spawn('./node_modules/.bin/vite', ['preview', '--port', String(PORT), '--strictPort'], { detached: true, stdio: ['ignore', 'ignore', 'inherit'] });
const stop = () => { try { process.kill(-server.pid, 'SIGKILL'); } catch { /* gone */ } };
process.on('exit', stop);
for (const sig of ['SIGTERM', 'SIGINT', 'SIGHUP']) process.on(sig, () => { stop(); process.exit(130); });
await new Promise((r) => setTimeout(r, 2500));

const browser = await launchChromium(chromium);
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
await page.addInitScript(() => { try { sessionStorage['chromaglass-audio-source'] = 'simulated'; } catch { /* first run */ } });
await page.goto(`http://localhost:${PORT}/?debug&look=${LOOK}&tier=local&sim=${GRID}&steps=${STEPS}`, { waitUntil: 'load' });
await page.waitForFunction((g) => window.chromaglassDebug?.().status?.grid === g, GRID, { timeout: 60_000 });
if (SET) {
  const patch = Object.fromEntries(SET.split(';').map((kv) => {
    const [k, v] = kv.split('=');
    return [k, v === 'true' ? true : v === 'false' ? false : Number(v)];
  }));
  await page.evaluate((x) => window.chromaglassSettings(x), patch);
  console.log(`set ${JSON.stringify(patch)}`);
}
await page.waitForTimeout(SECONDS * 1000);

// The face sum is carryCourant's, with its parts kept: x the face Courant
// number (east or north, whichever is larger), y the solve's share of that
// face, z the cell velocities' share, w the gap there over the rest gap.
const WGSL = /* wgsl */ `
struct P { n: u32, disp: f32, rest: f32, pad: f32 }
@group(0) @binding(0) var<uniform> U: P;
@group(0) @binding(1) var vel: texture_2d<f32>;
@group(0) @binding(2) var<storage, read> flow: array<vec4f>;
@group(0) @binding(3) var sq: texture_2d<f32>;
@group(0) @binding(4) var<storage, read> mob: array<f32>;
@group(0) @binding(5) var<storage, read_write> outv: array<vec4f>;
fn tfIn(q: vec2i, n: i32) -> bool { return q.x >= 0 && q.y >= 0 && q.x < n && q.y < n; }
fn tfGap(q: vec2i) -> f32 { return max(textureLoad(sq, q, 0).r, 0.004) / U.rest; }
fn tfFlow(q: vec2i, ax: i32, n: i32) -> f32 {
  if (!tfIn(q, n)) { return 0.0; }
  let f = flow[q.x + q.y * n];
  return select(f.y, f.x, ax == 0);
}
fn tfCell(q: vec2i, ax: i32, n: i32) -> f32 {
  let back = select(vec2i(0, 1), vec2i(1, 0), ax == 0);
  return quantizeToF16(0.5 * (tfFlow(q, ax, n) + tfFlow(q - back, ax, n)));
}
fn face(a: vec2i, e: vec2i, n: i32) -> vec3f {
  let b = a + e;
  if (mob[a.x + a.y * n] <= 0.0 || mob[b.x + b.y * n] <= 0.0) { return vec3f(0.0); }
  let ax = select(1, 0, e.x != 0);
  let s = f32(e.x + e.y);
  let solve = s * tfFlow(select(a, b, s < 0.0), ax, n);
  let ha = tfGap(a);
  let hb = tfGap(b);
  let da = dot(textureLoad(vel, a, 0).xy, vec2f(e)) - s * tfCell(a, ax, n);
  let db = dot(textureLoad(vel, b, 0).xy, vec2f(e)) - s * tfCell(b, ax, n);
  let dev = (ha * da + hb * db) / (ha + hb);
  let k = U.disp * f32(n);
  return vec3f(abs(solve + dev) * k, abs(solve) * k, abs(dev) * k);
}
@compute @workgroup_size(8, 8) fn main(@builtin(global_invocation_id) id: vec3u) {
  let n = i32(U.n);
  if (i32(id.x) >= n || i32(id.y) >= n) { return; }
  let p = vec2i(id.xy);
  var best = vec3f(0.0);
  if (p.x + 1 < n) { let f = face(p, vec2i(1, 0), n); if (f.x > best.x) { best = f; } }
  if (p.y + 1 < n) { let f = face(p, vec2i(0, 1), n); if (f.x > best.x) { best = f; } }
  outv[p.x + p.y * n] = vec4f(best, tfGap(p));
}`;

const reads = [];
for (let r = 0; r < READS; r++) {
  reads.push(await page.evaluate(async ({ code }) => {
    const f = window.chromaglassDebug().fluids[0];
    const g = f.gpu;
    if (!g?.hsFlow || !g.hsMob) return { error: 'no thin gap on this plate' };
    const dev = g.device;
    const n = g.N;
    const last = f.lastStep;
    const disp = last.dt * last.advection * ((n - 2) / n);
    const uni = dev.createBuffer({ size: 16, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
    dev.queue.writeBuffer(uni, 0, new Float32Array([0, disp, 0.03, 0]));
    dev.queue.writeBuffer(uni, 0, new Uint32Array([n]));
    const out = dev.createBuffer({ size: n * n * 16, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC });
    const rb = dev.createBuffer({ size: n * n * 16, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
    const pipe = dev.createComputePipeline({ layout: 'auto', compute: { module: dev.createShaderModule({ code }), entryPoint: 'main' } });
    const ride = g.riding ? g.velRide : g.velForced;
    const bg = dev.createBindGroup({ layout: pipe.getBindGroupLayout(0), entries: [
      { binding: 0, resource: { buffer: uni } },
      { binding: 1, resource: ride.createView() },
      { binding: 2, resource: { buffer: g.hsFlow } },
      { binding: 3, resource: g.squeeze.read.createView() },
      { binding: 4, resource: { buffer: g.hsMob } },
      { binding: 5, resource: { buffer: out } },
    ] });
    const enc = dev.createCommandEncoder();
    const pass = enc.beginComputePass();
    pass.setPipeline(pipe); pass.setBindGroup(0, bg); pass.dispatchWorkgroups(Math.ceil(n / 8), Math.ceil(n / 8)); pass.end();
    enc.copyBufferToBuffer(out, 0, rb, 0, n * n * 16);
    dev.queue.submit([enc.finish()]);
    await rb.mapAsync(GPUMapMode.READ);
    const a = new Float32Array(rb.getMappedRange().slice(0));
    rb.unmap(); rb.destroy(); out.destroy(); uni.destroy();
    const carry = await g.readCarry();

    const cs = [];
    let gSum = 0, gMin = Infinity, gMax = 0;
    for (let i = 0; i < n * n; i++) if (a[4 * i] > 0) {
      cs.push(a[4 * i]);
      const gp = a[4 * i + 3];
      gSum += gp; gMin = Math.min(gMin, gp); gMax = Math.max(gMax, gp);
    }
    cs.sort((x, y) => x - y);
    const q = (p) => cs.length ? cs[Math.min(cs.length - 1, Math.floor(p * cs.length))] : 0;
    // The fastest cells, one per 8×8 block so one hot patch does not fill the list.
    const blocks = new Map();
    for (let i = 0; i < n * n; i++) {
      const c = a[4 * i];
      if (c <= 0) continue;
      const x = i % n, y = Math.floor(i / n);
      const k = (x >> 3) + 1000 * (y >> 3);
      const b = blocks.get(k);
      if (!b || c > b.c) blocks.set(k, { x, y, c, solve: a[4 * i + 1], dev: a[4 * i + 2], gap: a[4 * i + 3] });
    }
    const top = [...blocks.values()].sort((u, v) => v.c - u.c).slice(0, 12);
    const over = (t) => cs.filter((c) => c > t).length;
    // A coarse map: the largest Courant in each of 16×16 tiles.
    const T = 16, map = [];
    for (let ty = T - 1; ty >= 0; ty--) {
      let row = '';
      for (let tx = 0; tx < T; tx++) {
        let m = 0;
        for (let y = Math.floor(ty * n / T); y < Math.floor((ty + 1) * n / T); y++)
          for (let x = Math.floor(tx * n / T); x < Math.floor((tx + 1) * n / T); x++) m = Math.max(m, a[4 * (x + y * n)]);
        row += m === 0 ? ' .' : m < 0.4 ? ' -' : m < 1 ? ' o' : m < 4 ? ' O' : m < 10 ? ' #' : ' @';
      }
      map.push(row);
    }
    return {
      n, dt: last.dt, disp, carry, cells: cs.length, gap: [gMin, gSum / Math.max(1, cs.length), gMax],
      p50: q(0.5), p90: q(0.9), p99: q(0.99), p999: q(0.999), p9999: q(0.9999), max: cs[cs.length - 1] ?? 0,
      over04: over(0.4), over1: over(1), over4: over(4), over10: over(10), top, map,
    };
  }, { code: WGSL }));
  await page.waitForTimeout(1500);
}

for (const [i, r] of reads.entries()) {
  if (r.error) { console.log(r.error); continue; }
  console.log(`\nread ${i + 1}: ${r.n}², dt ${r.dt.toExponential(3)}, carries ${r.carry?.n} substeps at Courant ${r.carry?.courant?.toFixed(2)}`);
  console.log(`  face Courant over ${r.cells} dish cells: p50 ${r.p50.toFixed(3)}  p90 ${r.p90.toFixed(3)}  p99 ${r.p99.toFixed(3)}  p99.9 ${r.p999.toFixed(3)}  p99.99 ${r.p9999.toFixed(3)}  max ${r.max.toFixed(2)}`);
  console.log(`  gap/rest over the dish: min ${r.gap[0].toFixed(3)}  mean ${r.gap[1].toFixed(3)}  max ${r.gap[2].toFixed(3)}`);
  console.log(`  cells over 0.4: ${r.over04}  over 1: ${r.over1}  over 4: ${r.over4}  over 10: ${r.over10}`);
  console.log('  fastest (one per 8×8 block):  x    y   Courant   solve    cell  gap/rest');
  for (const t of r.top) console.log(`                              ${String(t.x).padStart(4)} ${String(t.y).padStart(4)} ${t.c.toFixed(2).padStart(8)} ${t.solve.toFixed(2).padStart(7)} ${t.dev.toFixed(2).padStart(7)} ${t.gap.toFixed(3).padStart(8)}`);
  console.log('  the largest in each of 16×16 tiles (north up): . none  - <0.4  o <1  O <4  # <10  @ ≥10');
  for (const row of r.map) console.log(`   ${row}`);
}

await browser.close();
stop();

#!/usr/bin/env node
/**
 * The lumia is light off bent metal, and the shader draws what the metal throws (PLAN 59-36).
 *
 *   npm run lumia        (Dawn in Node: a GPU, or Mesa's software Vulkan)
 *
 * The owner asked (2026-12-23) for physical objects and analogue camera effects
 * only, and the Lumia row was a noise field drawn as bands. It is now a lamp
 * thrown off turning sheets of bent metal (src/lib/lumia.ts). The shader works
 * backwards, from a place on the wall to the metal that lights it, by an
 * integral with two approximations in it (the sheet walked in straight pieces,
 * and the place along the sheet found in two steps). Rays need neither: each
 * leaves one spot of metal and lands where the mirror sends it. So this throws
 * them, a million and more a sheet, and asks whether the shader's wall is
 * the rays' wall:
 *
 *   1. at each of several times, along rows of each sheet, the shader's light
 *      is the rays', within TOL of the rows' own mean
 *   2. no light is made or lost: each row's total is the rays' within 3%
 *   3. it is a mirror's light: places lit by three stretches of metal at once
 *      are there (the folds), and the sheet never folds along its length, which
 *      the integral needs (1 + D h_vv above 0.3)
 *   4. it moves, slowly: the wall changes over ten seconds, and by less than a
 *      tenth of its light in a thirtieth of one
 *   5. the display draws that wall: the kernel's coarse grid, read back by the
 *      display's own function, is the light worked out at each place, within
 *      TOL, on a wide picture and a phone's upright one
 *   6. the metal turns by the show's seconds and not by the look's slowed clock,
 *      and by its own where Lumia Speed has run it ahead (PLAN 59-48; the clock
 *      itself is `npm run kindlooks` 10, which needs no GPU).
 *
 * Control: rays off a sheet whose bends are a tenth deeper are not the shader's.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { LUMIA_LAMP, LUMIA_LEVEL, LUMIA_RATE, LUMIA_SHEETS, lumiaRay } from '../src/lib/lumia.ts';
import { UniformPack } from '../src/gpu/uniforms.ts';
import { PLATE_LAYOUT } from '../src/gpu/wgsl/plateFields.ts';
import { DEFAULT_SETTINGS } from '../src/types.ts';
import { LUMIA_BYTES, LUMIA_COLUMNS, LUMIA_KERNEL, LUMIA_LAW, LUMIA_ROWS, LUMIA_WGSL } from '../src/gpu/wgsl/plate/lumia.ts';

let failed = 0;
const check = (name, ok, detail) => { if (!ok) failed++; console.log(`${ok ? ' ok ' : ' FAIL'}  ${name} — ${detail}`); };

const dir = join(process.cwd(), 'node_modules', '.cache', 'dawnplate', 'npm-0.6.2'), index = join(dir, 'node_modules', 'webgpu', 'index.js');
if (!existsSync(index)) {
  const r = spawnSync('npm', ['install', '--prefix', dir, '--no-save', '--no-audit', '--no-fund', 'webgpu@0.6.2'], { stdio: 'inherit' });
  if (r.status !== 0) throw new Error('npm could not install webgpu');
}
const { create, globals } = await import(pathToFileURL(index).href);
Object.assign(globalThis, globals);
// Held on the global: Dawn goes with this object, and one collected mid-run takes the process down.
const gpu = globalThis.dawnHeld = create([]);
const adapter = await gpu.requestAdapter();
if (!adapter) throw new Error('no GPU adapter: install a Vulkan driver (mesa-vulkan-drivers)');
const device = await adapter.requestDevice();

/** Places along a row, the rows of each sheet, and the times looked at. */
const W = 400, X0 = -1.2, X1 = 1.2, ROWS = [-0.45, -0.2, 0, 0.25, 0.45], TIMES = [0, 0.9, 3.1, 7.7];
/** The most the shader's light may stand from the rays', root mean square, as a share of the row's mean over the lit wall. */
const TOL = 0.08;

// The sheets' own functions, called in the sheet's axes: the turn is undone here so a row is a row of the sheet.
const code = `
@group(0) @binding(0) var<storage, read> ask: array<vec4f>;
@group(0) @binding(1) var<storage, read_write> out: array<f32>;
${LUMIA_LAW}
@compute @workgroup_size(64) fn main(@builtin(global_invocation_id) id: vec3u) {
  if (id.x >= arrayLength(&ask)) { return; }
  let a = ask[id.x];
  let which = i32(a.w);
  ${LUMIA_SHEETS.map((_, i) => `if (which == ${i}) { out[id.x] = lumiaSheet${i}(a.xy, a.z); }`).join('\n  ')}
}`;
const module = device.createShaderModule({ code });
const wrong = (await module.getCompilationInfo()).messages.filter((m) => m.type === 'error');
if (wrong.length) throw new Error(wrong.map((m) => `${m.lineNum}: ${m.message}`).join('\n'));
const pipeline = device.createComputePipeline({ layout: 'auto', compute: { module, entryPoint: 'main' } });

async function shade(asks) {
  const size = asks.length;
  const buf = (usage, bytes) => device.createBuffer({ size: bytes, usage });
  const a = buf(GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST, asks.byteLength);
  const o = buf(GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC, size), r = buf(GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST, size);
  device.queue.writeBuffer(a, 0, asks);
  const e = device.createCommandEncoder(), p = e.beginComputePass();
  p.setPipeline(pipeline);
  p.setBindGroup(0, device.createBindGroup({ layout: pipeline.getBindGroupLayout(0), entries: [a, o].map((b, binding) => ({ binding, resource: { buffer: b } })) }));
  p.dispatchWorkgroups(Math.ceil(asks.length / 4 / 64));
  p.end();
  e.copyBufferToBuffer(o, 0, r, 0, size);
  device.queue.submit([e.finish()]);
  await r.mapAsync(GPUMapMode.READ);
  const got = new Float32Array(r.getMappedRange().slice(0));
  for (const b of [a, o, r]) b.destroy();
  return got;
}

/** The place on the wall whose sheet axes are (x, y): the shader's own turn, undone. */
const place = (s, x, y, t) => { const a = s.turn + s.rate * t, c = Math.cos(a), n = Math.sin(a), X = x + s.at; return [X * c - y * n, X * n + y * c]; };
const step = (X1 - X0) / W, xs = Float64Array.from({ length: W }, (_, i) => X0 + (i + 0.5) * step);

/** Rays off a sheet, those that land within a hair of row y, their light laid as the lamp's image. `deeper` scales the bends (the control's). */
function rays(s, y, t, deeper = 1) {
  const sheet = deeper === 1 ? s : { ...s, bends: s.bends.map((b) => ({ ...b, a: b.a * deeper })) };
  const hair = 0.008, NU = 1600, NV = 1000, reach = 0.5, row = new Float64Array(W);
  const du = 2 * s.half / NU, dv = 2 * reach / NV;
  for (let i = 0; i < NU; i++) {
    const u = -s.half + (i + 0.5) * du;
    for (let j = 0; j < NV; j++) {
      const [x, Y] = lumiaRay(sheet, u, y - reach + (j + 0.5) * dv, t);
      // Counted by nearness, not in or out: a hard edge counts four rays or five, and that alone was 8% on a row.
      const near = 1 - Math.abs(Y - y) / hair;
      if (near <= 0) continue;
      const light = du * dv * near / hair;
      for (let k = Math.max(0, Math.floor((x - LUMIA_LAMP - X0) / step)); k < W && xs[k] < x + LUMIA_LAMP; k++) {
        const z = (xs[k] - x) / LUMIA_LAMP;
        if (Math.abs(z) < 1) row[k] += light * 0.75 / LUMIA_LAMP * (1 - z * z);
      }
    }
  }
  return row;
}
const sum = (a) => a.reduce((x, y) => x + y, 0);
/** Root mean square of the difference over the lit wall, over the rays' mean there. */
const apart = (got, want) => {
  let d = 0, n = 0, m = 0;
  for (let i = 0; i < W; i++) if (want[i] > 1e-3 || got[i] > 1e-3) { d += (got[i] - want[i]) ** 2; m += want[i]; n++; }
  return n ? Math.sqrt(d / n) / (m / n) : NaN;
};

let worst = 0, worstAt = '', lost = 0, control = Infinity, most = 0, least = Infinity, rows = 0;
for (const [i, s] of LUMIA_SHEETS.entries()) for (const t of TIMES) for (const y of ROWS) {
  const asks = new Float32Array(W * 4);
  xs.forEach((x, k) => { const [px, py] = place(s, x, y, t); asks.set([px, py, t, i], k * 4); });
  const got = await shade(asks), want = rays(s, y, t);
  const far = apart(got, want);
  rows++;
  if (!(far <= worst)) { worst = far; worstAt = `sheet ${i}, row ${y}, time ${t}`; }
  lost = Math.max(lost, Math.abs(sum(got) / sum(want) - 1));
  if (t === 0 && y === 0) control = Math.min(control, apart(got, rays(s, y, t, 1.1)));
  // How many stretches of metal light one place: crossings of X(u) = x along the row's own metal.
  const xsOf = [];
  for (let j = 0; j <= 400; j++) {
    const u = -s.half + 2 * s.half * j / 400;
    let v = y;
    for (let k = 0; k < 20; k++) v += y - lumiaRay(s, u, v, t)[1];
    const [x, , along] = lumiaRay(s, u, v, t);
    xsOf.push(x); least = Math.min(least, along);
  }
  for (const x of xs) { let n = 0; for (let j = 1; j < xsOf.length; j++) if ((xsOf[j - 1] - x) * (xsOf[j] - x) < 0) n++; most = Math.max(most, n); }
}
check('1. the shader\'s light is the rays\', row by row', worst <= TOL, `at worst ${(worst * 100).toFixed(1)}% of the row's mean (bar ${TOL * 100}%), ${worstAt}; ${rows} rows`);
check('1c. control: rays off metal bent a tenth deeper are not', control > 2 * TOL, `at least ${(control * 100).toFixed(1)}% apart (bar over ${200 * TOL}%)`);
check('2. no light is made or lost', lost < 0.03, `a row's total within ${(lost * 100).toFixed(2)}% of the rays' (bar 3%)`);
check('3. the wall is folded as a mirror folds it, across the sheet and never along it', most >= 3 && least > 0.3, `up to ${most} stretches of metal on one place (bar 3), 1 + D h_vv at least ${least.toFixed(2)} (bar 0.3)`);

{
  const at = async (secs) => {
    const all = [];
    for (let i = 0; i < LUMIA_SHEETS.length; i++) {
      const asks = new Float32Array(48 * 30 * 4);
      for (let k = 0; k < 48 * 30; k++) asks.set([(k % 48 - 23.5) / 30, (Math.floor(k / 48) - 14.5) / 30, secs * LUMIA_RATE, i], k * 4);
      all.push(...await shade(asks));
    }
    return all;
  };
  const a = await at(100), b = await at(100 + 1 / 30), c = await at(110);
  const change = (p, q) => sum(p.map((v, i) => Math.abs(v - q[i]))) / sum(p);
  check('4. it turns, and slowly', change(a, c) > 0.1 && change(a, b) < 0.1, `${(change(a, c) * 100).toFixed(0)}% of its light has moved in ten seconds (bar over 10%), ${(change(a, b) * 100).toFixed(2)}% in one frame at 30 (bar under 10%)`);
}
{
  // The kernel as gpu/lumia.ts runs it, then the display's lumiaLight at places between its cells, against the law there.
  const mk = (size, usage) => device.createBuffer({ size, usage });
  const kernel = device.createComputePipeline({ layout: 'auto', compute: { module: device.createShaderModule({ code: LUMIA_KERNEL }), entryPoint: 'main' } });
  const N = 4096, far = [];
  for (const aspect of [16 / 9, 9 / 19.5]) {
    const secs = 137, places = new Float32Array(N * 2);
    let seed = 59; const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    // In from the edge by a cell, where the spline has all its neighbours.
    for (let i = 0; i < N; i++) places.set([0.01 + 0.98 * rand(), 0.02 + 0.96 * rand()], i * 2);
    const read = device.createComputePipeline({ layout: 'auto', compute: { entryPoint: 'main', module: device.createShaderModule({ code: `
struct Uniforms { lumiaA: vec3f, lumiaB: vec3f, mixGrade: array<vec4f, 7> }
@group(0) @binding(0) var<storage, read> U: Uniforms;
@group(0) @binding(1) var<storage, read> places: array<vec2f>;
@group(0) @binding(2) var<storage, read_write> out: array<vec4f>;
fn gradeMix(c: vec3f, g: vec4f) -> vec3f { return c + g.xyz; }
${LUMIA_LAW}
${LUMIA_WGSL}
@compute @workgroup_size(64) fn main(@builtin(global_invocation_id) id: vec3u) {
  let uv = places[id.x];
  let direct = lumiaWall((uv - 0.5) * vec2f(${aspect}, 1.0), ${secs * LUMIA_RATE}) * ${LUMIA_LEVEL};
  out[id.x] = vec4f(lumiaLight(uv).xy, direct);
}` }) } });
    const S = GPUBufferUsage, args = mk(16, S.UNIFORM | S.COPY_DST), grid = mk(LUMIA_BYTES, S.STORAGE | S.UNIFORM);
    const u = mk(256, S.STORAGE | S.COPY_DST), at = mk(N * 8, S.STORAGE | S.COPY_DST), out = mk(N * 16, S.STORAGE | S.COPY_SRC), back = mk(N * 16, S.MAP_READ | S.COPY_DST);
    device.queue.writeBuffer(args, 0, new Float32Array([aspect, secs, 0, 0]));
    device.queue.writeBuffer(u, 0, new Float32Array([1, 0, 0, 0, 0, 1, 0, 0]));
    device.queue.writeBuffer(at, 0, places);
    const e = device.createCommandEncoder();
    for (const [pipe, binds, groups] of [[kernel, [[0, args], [1, grid]], LUMIA_COLUMNS * LUMIA_ROWS / 256], [read, [[0, u], [1, at], [2, out], [28, grid]], N / 64]]) {
      const p = e.beginComputePass();
      p.setPipeline(pipe);
      p.setBindGroup(0, device.createBindGroup({ layout: pipe.getBindGroupLayout(0), entries: binds.map(([binding, buffer]) => ({ binding, resource: { buffer } })) }));
      p.dispatchWorkgroups(groups);
      p.end();
    }
    e.copyBufferToBuffer(out, 0, back, 0, N * 16);
    device.queue.submit([e.finish()]);
    await back.mapAsync(GPUMapMode.READ);
    const got = new Float32Array(back.getMappedRange().slice(0));
    let d = 0, m = 0;
    for (let i = 0; i < N; i++) for (const c of [0, 1]) { d += (got[i * 4 + c] - got[i * 4 + 2 + c]) ** 2; m += got[i * 4 + 2 + c]; }
    far.push(Math.sqrt(d / (2 * N)) / (m / (2 * N)));
  }
  check('5. the display draws that wall, from the coarse grid', far.every((x) => x <= TOL), `${far.map((x) => `${(x * 100).toFixed(1)}%`).join(' wide and ')} upright of the mean light away from the law, root mean square (bar ${TOL * 100}%)`);
}
{
  /*
    The metal turns by the show's seconds. It was handed `time`, the look's own clock, and Drifting Light runs at
    a Speed of 0.008: the first films of it (2026-12-23) had the light handsome and stock still, ten frames alike
    over twenty seconds, with line 4 above green, since that one hands the law its seconds itself. So this
    asks the uniforms the plate is given, as the app fills them, ten seconds into a slow look.
  */
  // Read here and not at the top: its modules name the GPU's own constants, which Dawn has only just brought.
  const { fillPlateHarmonyPart } = await import('../src/gpu/plateUniformsParts.ts');
  const pack = new UniformPack(PLATE_LAYOUT), view = { time: 0.08, seconds: 10, harmony: [0, 1, 2, 3], gelAngle: 0 };
  fillPlateHarmonyPart(pack, DEFAULT_SETTINGS, view);
  const got = pack.scalar('lumiaSeconds'), plate = readFileSync('src/gpu/plate.ts', 'utf8');
  check('6. the metal turns by the show\'s seconds, however slow the look', got === 10 && /throwLumia\([^;]*scalar\('lumiaSeconds'\)\)/.test(plate), `${got} s where the look's own clock has run ${view.time}`);
  fillPlateHarmonyPart(pack, DEFAULT_SETTINGS, { ...view, lumiaSeconds: 30 });
  check('6b. and by its own seconds where Lumia Speed has run it ahead', pack.scalar('lumiaSeconds') === 30, `${pack.scalar('lumiaSeconds')} s with the show at ${view.seconds}`);
}
console.log(`\n${failed ? `FAIL  ${failed} failed` : 'ok  all passed'}`);
process.exit(failed ? 1 : 0);

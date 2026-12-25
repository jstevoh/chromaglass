#!/usr/bin/env node
/**
 * Lava Lamp's wax is lit as a cloudy body over a bulb (PLAN 59-37).
 *
 * Reported (the owner, rating round four, 2026-12-23): "Lava lamp honestly needs a big improvement. It's
 * pretty terrible." The plate drew the wax as clear oil on a bright ground, so it was the darkest thing in
 * the picture, where a real lamp's is the brightest. Wax Glow (src/gpu/wgsl/plate/wax.ts) lights it.
 *
 * This runs the display's own waxLamp on oil laid by hand, where the answer is known, and reads the light:
 *
 *   1. wax outshines the water beside it at every height; the control, the same oil drawn as the plate
 *      drew it (the ground through the dye), is darker than its water;
 *   2. a body is lit from below: the side that faces the bulb is the brighter;
 *   3. the light falls through wax by the law wax.ts states: from the bright side up a body's middle, the
 *      reading against the law worked out here from the same disc, within TOL;
 *   4. a body with another between it and the bulb is dimmer than one alone at the same place;
 *   5. deeper wax is deeper in colour: red over green is higher at the far side than at the near one;
 *   6. the edge is a curve and not the grid's stair: how far the half-lit line strays from the circle laid,
 *      against the same oil read cell by cell (the control, which strays over twice as far);
 *   7. the wax's own dye, crept into the water, does not darken it, and a hand's blue still colours it.
 *
 *   npm run waxglow          (a cloud session needs mesa-vulkan-drivers)
 */
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { WAX_BULB_Y, WAX_EXTINCTION, WAX_FACING, WAX_FALL, WAX_REACH, WAX_TURNED, WAX_WGSL } from '../src/gpu/wgsl/plate/wax.ts';

const TOL = 0.08;
const checks = [];
const check = (name, ok, detail = '') => { checks.push(ok); console.log(`${ok ? ' ok  ' : ' FAIL'} ${name}${detail ? ` — ${detail}` : ''}`); };

const dir = join(process.cwd(), 'node_modules', '.cache', 'dawnplate', 'npm-0.6.2'), index = join(dir, 'node_modules', 'webgpu', 'index.js');
if (!existsSync(index)) {
  const r = spawnSync('npm', ['install', '--prefix', dir, '--no-save', '--no-audit', '--no-fund', 'webgpu@0.6.2'], { stdio: 'inherit' });
  if (r.status !== 0) { console.log(' FAIL Dawn did not install'); process.exit(1); }
}
const { create, globals } = await import(pathToFileURL(index).href);
Object.assign(globalThis, globals);
// Held on the global: Dawn goes with this object, and one collected mid-run takes the process down.
const gpu = globalThis.dawnHeld = create([]);
const adapter = globalThis.dawnAdapter = await gpu.requestAdapter();
if (!adapter) { console.log(' FAIL no GPU adapter (a cloud session needs mesa-vulkan-drivers)'); process.exit(1); }
const device = await adapter.requestDevice();
const errors = [];
device.addEventListener?.('uncapturederror', (e) => errors.push(e.error.message));

const CELLS = 192, INK = [0.86, 0.2, 0.24], GROUND = [0.35, 0.1, 0.25];
/** Oil laid as discs with the solver's own few-cell edge, in the packed view's shape: the second half of the first word. */
function view(discs) {
  const px = new Uint32Array(CELLS * CELLS * 4), oil = new Float32Array(CELLS * CELLS);
  for (let j = 0; j < CELLS; j++) for (let i = 0; i < CELLS; i++) {
    let c = 0;
    for (const [x, y, r] of discs) c = Math.max(c, 0.5 + 0.5 * Math.tanh((r - Math.hypot((i + 0.5) / CELLS - x, (j + 0.5) / CELLS - y)) * CELLS / 1.2));
    oil[j * CELLS + i] = c;
    px[(j * CELLS + i) * 4] = (Math.round(c * 65535) << 16) >>> 0;
  }
  const tex = device.createTexture({ size: [CELLS, CELLS], format: 'rgba32uint', usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST });
  device.queue.writeTexture({ texture: tex }, px, { bytesPerRow: CELLS * 16 }, [CELLS, CELLS]);
  return { tex, oil };
}

const pipe = device.createComputePipeline({ layout: 'auto', compute: { entryPoint: 'main', module: device.createShaderModule({ code: `
struct Uniforms { lumiaA: vec3f, ground: vec3f }
@group(0) @binding(0) var<uniform> U: Uniforms;
@group(0) @binding(1) var view0: texture_2d<u32>;
@group(0) @binding(2) var<storage, read> places: array<vec2f>;
@group(0) @binding(3) var<storage, read_write> out: array<vec4f>;
${WAX_WGSL}
@compute @workgroup_size(64) fn main(@builtin(global_invocation_id) id: vec3u) {
  if (id.x >= arrayLength(&places)) { return; }
  let p = places[id.x];
  out[id.x] = vec4f(waxLamp(U.ground, vec3f(${GROUND.join(', ')}), p, 1.0), waxCell(vec2i(floor(p * ${CELLS}.0))));
}` }) } });

/** The light at each place, and the cell's own oil as a fourth number. */
async function light(discs, places, ground = GROUND) {
  const S = GPUBufferUsage, n = places.length, mk = (size, usage) => device.createBuffer({ size, usage });
  const u = mk(32, S.UNIFORM | S.COPY_DST), at = mk(n * 8, S.STORAGE | S.COPY_DST), out = mk(n * 16, S.STORAGE | S.COPY_SRC), back = mk(n * 16, S.MAP_READ | S.COPY_DST);
  device.queue.writeBuffer(u, 0, new Float32Array([...INK, 0, ...ground, 0]));
  device.queue.writeBuffer(at, 0, new Float32Array(places.flat()));
  const e = device.createCommandEncoder(), p = e.beginComputePass();
  p.setPipeline(pipe);
  p.setBindGroup(0, device.createBindGroup({ layout: pipe.getBindGroupLayout(0), entries: [{ binding: 0, resource: { buffer: u } }, { binding: 1, resource: view(discs).tex.createView() }, { binding: 2, resource: { buffer: at } }, { binding: 3, resource: { buffer: out } }] }));
  p.dispatchWorkgroups(Math.ceil(n / 64));
  p.end();
  e.copyBufferToBuffer(out, 0, back, 0, n * 16);
  device.queue.submit([e.finish()]);
  await back.mapAsync(GPUMapMode.READ);
  const f = new Float32Array(back.getMappedRange().slice(0));
  back.unmap();
  return places.map((_, i) => [...f.subarray(i * 4, i * 4 + 4)]);
}
const lum = (c) => 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2];
const R = 0.09, HEIGHTS = [0.3, 0.45, 0.6, 0.75];

// 1. Wax over water, and the plate as it drew it.
{
  let least = Infinity, was = 0;
  for (const y of HEIGHTS) {
    const [body, water] = await light([[0.5, y, R]], [[0.5, y], [0.5 + R * 1.6, y]]);
    least = Math.min(least, lum(body) / lum(water));
    was = Math.max(was, lum(GROUND.map((g, k) => g * INK[k])) / lum(GROUND));
  }
  check('1. the wax outshines the water beside it at every height', least >= 1.5, `at least ${least.toFixed(2)} times (bar 1.5)`);
  check('1c. control: drawn as clear oil on the lamp it is darker than its water', was < 1, `${was.toFixed(2)} times`);
}
// 2. Lit from below.
{
  const r = [];
  for (const y of HEIGHTS) { const [lo, hi] = await light([[0.5, y, R]], [[0.5, y - R * 0.7], [0.5, y + R * 0.7]]); r.push(lum(lo) / lum(hi)); }
  check('2. a body is lit from below', Math.min(...r) >= 1.3, `the side facing the bulb is ${r.map((x) => x.toFixed(2)).join(', ')} times the far side, bottom to top (bar 1.3)`);
}
// 3. The law, straight up a body over the bulb, where the wax between is the way from its floor.
{
  const y = 0.45, rows = [];
  for (let k = -6; k <= 7; k++) rows.push([0.5, y + k * 0.01]);
  const got = await light([[0.5, y, R]], rows), ink = INK.map((x) => -Math.log(x));
  let worst = 0;
  rows.forEach(([, py], i) => {
    const far = py - WAX_BULB_Y, depth = Math.min(py - (y - R), WAX_REACH);
    const lit = (WAX_TURNED + WAX_FACING * Math.exp(-depth * WAX_EXTINCTION)) / (1 + far * far * WAX_FALL);
    [1.6, 1.3, 0.85].forEach((w, c) => { const law = w * Math.exp(-ink[c] * (0.12 + depth * 2.2 + far * 0.35)) * lit; worst = Math.max(worst, Math.abs(got[i][c] / law - 1)); });
  });
  check('3. the light falls through the wax by the law', worst <= TOL, `at worst ${(worst * 100).toFixed(1)}% off, ${rows.length} places (bar ${TOL * 100}%)`);
}
// 3b. No bands: the same law a thousandth of the plate at a time, up a body deeper than the walk reaches.
{
  const y = 0.5, big = 0.2, rows = [];
  for (let k = 0; k < 180; k++) rows.push([0.5, y - big + 0.012 + k * 0.001]);
  const got = await light([[0.5, y, big]], rows), ink = INK.map((x) => -Math.log(x));
  let lo = Infinity, hi = 0;
  rows.forEach(([, py], i) => {
    const far = py - WAX_BULB_Y, depth = Math.min(py - (y - big), WAX_REACH);
    const lit = (WAX_TURNED + WAX_FACING * Math.exp(-depth * WAX_EXTINCTION)) / (1 + far * far * WAX_FALL);
    const q = lum(got[i]) / lum([1.6, 1.3, 0.85].map((w, c) => w * Math.exp(-ink[c] * (0.12 + depth * 2.2 + far * 0.35)) * lit));
    lo = Math.min(lo, q); hi = Math.max(hi, q);
  });
  check('3b. and evenly, with no bands: a thousandth of the plate at a time up a deep body, the light over the law stays within 1.5% of itself', hi / lo - 1 <= 0.015, `it ranges ${((hi / lo - 1) * 100).toFixed(1)}% over ${rows.length} places (bar 1.5%; 3.6% with the wax summed at the walk's steps alone)`);
}
// 4. One in the shade of another.
{
  const at = [[0.5, 0.6]];
  const [alone] = await light([[0.5, 0.6, 0.05]], at), [shaded] = await light([[0.5, 0.6, 0.05], [0.5, 0.47, 0.06]], at);
  check('4. a body over another stands in its shade', lum(shaded) <= 0.9 * lum(alone), `${(lum(shaded) / lum(alone)).toFixed(2)} of its light alone (bar 0.9)`);
}
// 5. Colour deepens with depth.
{
  const [near, far] = await light([[0.5, 0.45, R]], [[0.5, 0.45 - R * 0.8], [0.5, 0.45 + R * 0.8]]);
  check('5. deeper wax is deeper in colour', far[0] / far[1] >= 1.15 * (near[0] / near[1]), `red over green ${(near[0] / near[1]).toFixed(2)} at the near side, ${(far[0] / far[1]).toFixed(2)} at the far (bar 1.15 times)`);
}
// 6. The edge: along spokes, where the light is halfway from water to wax, against the circle; and the cells' own half-full line.
{
  const C = [0.503, 0.451], r0 = 0.035, SPOKES = 180, ALONG = 81, places = [];
  for (let a = 0; a < SPOKES; a++) for (let k = 0; k < ALONG; k++) {
    const t = a / SPOKES * 2 * Math.PI, r = r0 + (k / (ALONG - 1) - 0.5) * 6 / CELLS;
    places.push([C[0] + Math.cos(t) * r, C[1] + Math.sin(t) * r]);
  }
  const got = await light([[...C, r0]], places);
  const stray = (value) => {
    const out = [];
    for (let a = 0; a < SPOKES; a++) {
      const v = Array.from({ length: ALONG }, (_, k) => value(got[a * ALONG + k]));
      const mid = (v[10] + v[ALONG - 11]) / 2;
      let k = 10;
      while (k < ALONG - 11 && v[k] > mid) k++;
      // Between the two samples, or a stray under their spacing reads as none.
      const f = k > 10 ? (v[k - 1] - mid) / Math.max(1e-9, v[k - 1] - v[k]) : 0;
      out.push(((k - 1 + f) / (ALONG - 1) - 0.5) * 6);
    }
    const m = out.reduce((x, y) => x + y, 0) / out.length;
    return Math.sqrt(out.reduce((x, y) => x + (y - m) ** 2, 0) / out.length);
  };
  const lit = stray(lum), cells = stray((c) => c[3]);
  check("6. a small drop's edge is a curve and not the grid's stair", lit <= 0.15 && cells >= 2 * lit, `strays ${lit.toFixed(3)} of a cell from the circle (bar 0.15), cell by cell ${cells.toFixed(3)}`);
}
// 7. The wax's dye in the water is put back, and a hand's blue is not. The control is the water left as the plate had it.
{
  const at = [[0.2, 0.5]], through = (dye, k) => GROUND.map((g, c) => g * dye[c] ** k);
  const [clear] = await light([], at), [crept] = await light([], at, through(INK, 0.8)), [poured] = await light([], at, through([0.2, 0.4, 0.95], 0.8));
  const left = lum(crept) / lum(clear), asWas = lum(through(INK, 0.8)) / lum(GROUND), blue = (poured[0] / poured[2]) / (clear[0] / clear[2]);
  check("7. the wax's dye crept into the water does not darken it", left >= 0.95 && asWas <= 0.7, `${left.toFixed(2)} of clear water's light (bar 0.95), left alone ${asWas.toFixed(2)} (over 0.7 is no test)`);
  check('7b. a blue poured by hand still colours it', blue <= 0.6, `red over blue ${blue.toFixed(2)} of clear water's (bar 0.6)`);
}
check('no GPU validation errors', errors.length === 0, errors.slice(0, 2).join(' | '));
console.log(checks.every(Boolean) ? '\nok  all passed' : `\nFAIL ${checks.filter((x) => !x).length}`);
process.exit(checks.every(Boolean) ? 0 : 1);

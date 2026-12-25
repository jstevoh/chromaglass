#!/usr/bin/env node
/**
 * The kaleidoscope never draws the picture's edge out into bars (PLAN 59-42).
 *
 * The first films of the mandalas to a song had straight bars swinging in from the sides: a turned wedge reaches past
 * the frame it is folding, and every place past it was handed the nearest one on the edge. This runs the display's own
 * fold (mirrors.ts) on a wide picture for every look that wears the mirror, over the first minute of its turn:
 *
 *   1. no place on the screen is stuck to the edge while the one beside it is too, along the way out from the middle;
 *      the control, the clamp it had, sticks over a tenth of Pop Mandala's picture;
 *   2. inside the frame the fold is what it was, place for place;
 *   3. the picture is one piece: two neighbours on the screen look at neighbours under the mirrors, no further apart
 *      than the zoom takes them, so the new mirrors have no seam;
 *   4. every wedge is the same one: turning the screen by a wedge changes nothing.
 *
 *   npm run mirrors          (a cloud session needs mesa-vulkan-drivers)
 */
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { MIRRORS_WGSL } from '../src/gpu/wgsl/plate/mirrors.ts';
import { PRESETS } from '../src/presets.ts';
import { DEFAULT_SETTINGS } from '../src/types.ts';
import { KALEIDO_FOLD_OPTIONS, KALEIDO_MAX_FOLDS } from '../src/lib/kaleido.ts';
import { PIN_RANGE } from '../src/lib/deskPins.ts';
import { LEARNABLE_SETTINGS } from '../src/lib/midi.ts';
import { UniformPack } from '../src/gpu/uniforms.ts';
import { PLATE_LAYOUT } from '../src/gpu/wgsl/plateFields.ts';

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

const W = 480, H = 270, ASPECT = W / H, OLD = 'fn mirrorEdge(p: vec2f) -> vec2f { return clamp(p, vec2f(0.001), vec2f(0.999)); }';
const NOW = MIRRORS_WGSL.match(/fn mirrorEdge.*/)[0];
/** Where each pixel looks, under one fold, turn and zoom. */
async function looksAt(wgsl, folds, turn, zoom, spin = 0) {
  const S = GPUBufferUsage, size = W * H * 8;
  const pipe = device.createComputePipeline({ layout: 'auto', compute: { entryPoint: 'main', module: device.createShaderModule({ code: `
@group(0) @binding(0) var<uniform> P: vec4f;
@group(0) @binding(1) var<storage, read_write> out: array<vec2f>;
${wgsl}
@compute @workgroup_size(64) fn main(@builtin(global_invocation_id) id: vec3u) {
  let k = id.x + id.y * 64u * 64u;
  if (k >= ${W * H}u) { return; }
  let q = (vec2f(f32(k % ${W}u), f32(k / ${W}u)) + 0.5) / vec2f(${W}.0, ${H}.0) - 0.5;
  let c = q * vec2f(${ASPECT}, 1.0);
  let r = vec2f(c.x * cos(P.w) - c.y * sin(P.w), c.x * sin(P.w) + c.y * cos(P.w)) / vec2f(${ASPECT}, 1.0);
  out[k] = kaleidoUv(r + 0.5, ${ASPECT}, P.x, P.y, P.z);
}` }) } });
  const u = device.createBuffer({ size: 16, usage: S.UNIFORM | S.COPY_DST }), out = device.createBuffer({ size, usage: S.STORAGE | S.COPY_SRC }), back = device.createBuffer({ size, usage: S.MAP_READ | S.COPY_DST });
  device.queue.writeBuffer(u, 0, new Float32Array([folds, turn, zoom, spin]));
  const e = device.createCommandEncoder(), p = e.beginComputePass();
  p.setPipeline(pipe);
  p.setBindGroup(0, device.createBindGroup({ layout: pipe.getBindGroupLayout(0), entries: [{ binding: 0, resource: { buffer: u } }, { binding: 1, resource: { buffer: out } }] }));
  p.dispatchWorkgroups(64, Math.ceil(W * H / 4096));
  p.end();
  e.copyBufferToBuffer(out, 0, back, 0, size);
  device.queue.submit([e.finish()]);
  await back.mapAsync(GPUMapMode.READ);
  const f = new Float32Array(back.getMappedRange().slice(0));
  for (const b of [u, out, back]) b.destroy();
  return f;
}
/** The share of the picture stuck to an edge: on it, and its neighbour across or down on the same one. */
function stuck(f) {
  let n = 0;
  const on = (v) => v <= 0.00101 || v >= 0.99899;
  for (let y = 0; y < H - 1; y++) for (let x = 0; x < W - 1; x++) {
    const k = (x + y * W) * 2;
    for (const c of [0, 1]) if (on(f[k + c]) && f[k + c] === f[k + 2 + c] && f[k + c] === f[k + W * 2 + c]) { n++; break; }
  }
  return n / (W * H);
}
const looks = PRESETS.filter((p) => p.settings.kaleidoscope >= 2).map((p) => ({ id: p.id, folds: Math.round(p.settings.kaleidoscope), spin: p.settings.kaleidoSpin ?? 0, zoom: p.settings.kaleidoZoom ?? 0.72 }));
const TIMES = [0, 5, 10, 18, 30, 45, 60], was = MIRRORS_WGSL.replace(NOW, OLD);
let worst = 0, worstAt = '', moved = 0, inside = 0, jump = 0, jumpAt = '', apart = 0;
const old = {};
for (const l of looks) for (const t of TIMES) {
  const turn = l.spin * t * 2 * Math.PI, now = await looksAt(MIRRORS_WGSL, l.folds, turn, l.zoom), then = await looksAt(was, l.folds, turn, l.zoom);
  const s = stuck(now);
  if (s > worst) { worst = s; worstAt = `${l.id} at ${t} s`; }
  old[l.id] = Math.max(old[l.id] ?? 0, stuck(then));
  const wedge = await looksAt(MIRRORS_WGSL, l.folds, turn, l.zoom, 2 * Math.PI / l.folds);
  for (let k = 0; k < W * H; k++) {
    const a = [then[k * 2], then[k * 2 + 1]];
    if (a.every((v) => v > 0.0011 && v < 0.9989)) { inside++; moved = Math.max(moved, Math.abs(a[0] - now[k * 2]), Math.abs(a[1] - now[k * 2 + 1])); }
    apart = Math.max(apart, Math.abs(wedge[k * 2] - now[k * 2]), Math.abs(wedge[k * 2 + 1] - now[k * 2 + 1]));
    // Off the middle, where the wedges meet in a point.
    const x = k % W, y = (k - x) / W;
    if (x < W - 1 && Math.hypot(x - W / 2, y - H / 2) > 4) {
      const d = Math.hypot((now[k * 2 + 2] - now[k * 2]) * ASPECT, now[k * 2 + 3] - now[k * 2 + 1]) * H / l.zoom;
      if (d > jump) { jump = d; jumpAt = `${l.id} at ${t} s`; }
    }
  }
}
const pop = old['pop-mandala'] ?? 0;
check('1. nothing on the screen is stuck to the picture\'s edge', looks.length >= 4 && worst < 0.001, `${looks.length} looks over a minute, at most ${(worst * 100).toFixed(2)}% ${worstAt} (bar 0.1%)`);
check('1c. control: with the clamp it had, Pop Mandala\'s bars are seen', pop > 0.1, Object.entries(old).map(([id, v]) => `${id} ${(v * 100).toFixed(0)}%`).join(', '));
check('2. inside the frame the fold is what it was', inside > W * H && moved < 1e-5, `${inside} places, moved at most ${moved.toExponential(1)}`);
check('3. neighbours on the screen look at neighbours under the mirrors', jump <= 1.05, `at most ${jump.toFixed(3)} pixels of the picture for one of the screen, over the zoom ${jumpAt} (bar 1.05)`);
check('4. every wedge is the same one', apart < 2e-3, `at most ${apart.toExponential(1)} of the picture apart after a turn of one wedge`);
const { fillPlateMixerPart } = await import('../src/gpu/plateUniformsParts.ts');
const pack12 = new UniformPack(PLATE_LAYOUT);
fillPlateMixerPart(pack12, { ...DEFAULT_SETTINGS, kaleidoscope: KALEIDO_MAX_FOLDS }, { mark: null, kaleidoPhase: 0 }, W, H);
const packed12 = pack12.scalar('kaleido');
const pinMax = PIN_RANGE.get('kaleidoscope')?.max, midiMax = LEARNABLE_SETTINGS.find((m) => m.key === 'kaleidoscope')?.max;
let stuck12 = 0, jump12 = 0, apart12 = 0, apart8As12 = 0;
for (const t of TIMES) {
  const turn = -0.006 * t * 2 * Math.PI, now12 = await looksAt(MIRRORS_WGSL, packed12, turn, 0.9);
  const wedge12 = await looksAt(MIRRORS_WGSL, packed12, turn, 0.9, 2 * Math.PI / packed12);
  const as8 = await looksAt(MIRRORS_WGSL, 8, turn, 0.9), as8Turn = await looksAt(MIRRORS_WGSL, 8, turn, 0.9, 2 * Math.PI / 12);
  stuck12 = Math.max(stuck12, stuck(now12));
  for (let k = 0; k < W * H; k++) {
    apart12 = Math.max(apart12, Math.abs(wedge12[k * 2] - now12[k * 2]), Math.abs(wedge12[k * 2 + 1] - now12[k * 2 + 1]));
    apart8As12 = Math.max(apart8As12, Math.abs(as8Turn[k * 2] - as8[k * 2]), Math.abs(as8Turn[k * 2 + 1] - as8[k * 2 + 1]));
    const x = k % W, y = (k - x) / W;
    if (x < W - 1 && Math.hypot(x - W / 2, y - H / 2) > 4) {
      jump12 = Math.max(jump12, Math.hypot((now12[k * 2 + 2] - now12[k * 2]) * ASPECT, now12[k * 2 + 3] - now12[k * 2 + 1]) * H / 0.9);
    }
  }
}
check('5. 12 folds reaches the plate from the shared limit, MIDI and pins, with clean edges and 12-way symmetry',
  KALEIDO_MAX_FOLDS === 12 && KALEIDO_FOLD_OPTIONS.includes(12) && pinMax === 12 && midiMax === 12 && packed12 === 12
    && stuck12 < 0.001 && jump12 <= 1.05 && apart12 < 2e-3,
  `max ${KALEIDO_MAX_FOLDS}, pin ${pinMax}, midi ${midiMax}, uniform ${packed12}, edge ${(stuck12 * 100).toFixed(2)}%, jump ${jump12.toFixed(3)}, apart ${apart12.toExponential(1)}`);
check('5c. control: clamped to 8 folds, a 12-way wedge turn disagrees',
  apart8As12 > 0.05, `at most ${apart8As12.toFixed(3)} of the picture apart at 8 folds turned by a twelfth`);
check('no GPU validation errors', errors.length === 0, errors.slice(0, 2).join(' | '));
console.log(checks.every(Boolean) ? '\nok  all passed' : `\nFAIL ${checks.filter((x) => !x).length}`);
process.exit(checks.every(Boolean) ? 0 : 1);

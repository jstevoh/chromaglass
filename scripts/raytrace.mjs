#!/usr/bin/env node
/**
 * The ray tracer holds to the laws (PLAN 52-13c).
 *
 *   npm run raytrace              everything (a Mac with ray tracing; under the Mac lock on the owner's)
 *   npm run raytrace -- --core    line 0 only, what a machine with no Metal can hold
 *   npm run raytrace -- --bench   also print each tier's milliseconds on this Mac (a report, not a bar)
 *
 * The native Mac app's ray tracer (mac/Sources/ChromaGlassRay) draws bubbles and
 * drops as real shapes and follows light through them. A ray tracer is easy to get
 * plausibly wrong: a normal flipped, a medium not handed on at a surface, a share of
 * the light counted twice, and the picture is still a pretty bubble. So each line
 * asks the finished picture for a number the physics fixes, worked out here on the
 * CPU from src/lib/optics.ts by code that shares nothing with the tracer but the
 * laws themselves:
 *
 *   0. Resources/optics.msl is the shared optics' own text (scripts/opticsmsl.mjs),
 *      not a copy that has drifted.
 *   1. Metal returns the CPU's answer for every shared law, case for case, to 1e-4:
 *      the bar `npm run optics` holds the WGSL twin to.
 *   2. Still water over the lamp passes what Fresnel leaves after three faces (air
 *      to water, water to glass, glass to air), band by band: the tracer's
 *      bookkeeping of light, with nothing bent to hide behind.
 *   3. An air bubble under water is a diverging lens, so over a small lamp it is
 *      dark but for a bright core where the bend is still inside the lamp's cone.
 *      The core's radius is geometry: found here by walking one ray through a sphere
 *      with the CPU's Snell, found in the picture as where the brightness falls to
 *      half. And the wall outside the core is dark, and the water beside the bubble
 *      is as bright as line 2's.
 *   4. Colours part: blue bends more, so the core is smaller in blue than in red, by
 *      what Cauchy's index says. A tracer with one index for all light draws the
 *      same bubble and fails here.
 *   5. A bubble's dome mirrors a lamp in the colour Airy's sum gives its film: the
 *      picture's brightest patch against the CPU's filmRgb at that angle, at two
 *      thicknesses of different colours.
 *   6. The denoiser earns its milliseconds: one path a pixel through MetalFX is
 *      nearer the long-averaged reference than one path a pixel alone, by half.
 *      Not run, and said so, on a Mac whose GPU has no denoiser.
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { build } from 'esbuild';
import { cases, mslSource, MSL_PATH } from './opticsmsl.mjs';

const checks = [];
const check = (name, ok, detail = '') => { checks.push({ name, ok: !!ok }); console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`); };
const done = () => { const bad = checks.filter((c) => !c.ok).length; console.log(bad ? `\n${bad} of ${checks.length} FAILED` : `\nall ${checks.length} ok`); process.exit(bad ? 1 : 0); };
const p3 = (v) => v.toPrecision(3);

check('0. optics.msl is the shared optics, rewritten and not retyped', readFileSync(MSL_PATH, 'utf8') === await mslSource(), MSL_PATH);
if (process.argv.includes('--core') || process.platform !== 'darwin') {
  console.log(' note lines 1 to 6 need Metal ray tracing: run `npm run raytrace` on a Mac');
  done();
}

const cpu = 'node_modules/.cache/raytrace-cpu.mjs';
await build({ stdin: { contents: "export * from './src/lib/optics.ts';", resolveDir: '.', loader: 'ts' }, bundle: true, format: 'esm', platform: 'node', outfile: cpu, logLevel: 'warning' });
const O = await import(`../${cpu}`);
const B = O.bands(16);
const nOf = (c, nm) => O.cauchy(c.a, c.b, nm);

const tmp = 'node_modules/.cache/raytrace'; mkdirSync(tmp, { recursive: true });
execFileSync('swift', ['build', '--product', 'cgray-probe'], { cwd: 'mac', stdio: ['ignore', 'ignore', 'inherit'] });
const probe = (...a) => {
  const r = spawnSync('mac/.build/debug/cgray-probe', a, { encoding: 'utf8', maxBuffer: 1 << 28 });
  if (r.status !== 0) { check(`the probe ran (${a[0]})`, false, (r.stderr || '').slice(0, 600)); done(); }
  return JSON.parse(r.stdout);
};
/** Draw a scene on the reference tier, many frames averaged, and hand back its linear pixels. */
const picture = (name, scene, { tier = 'reference', frames = 48, size = [640, 400], mean = true } = {}) => {
  writeFileSync(`${tmp}/${name}.json`, JSON.stringify(scene));
  const info = probe('render', `${tmp}/${name}.json`, '--tier', tier, '--frames', String(frames), '--size', size.join('x'), '--f32', `${tmp}/${name}.f32`, '--png', `${tmp}/${name}.png`, ...(mean ? ['--mean'] : []));
  const b = readFileSync(`${tmp}/${name}.f32`);
  return { ...info, w: info.width, h: info.height, px: new Float32Array(b.buffer, b.byteOffset, b.length / 4) };
};
const WATER = [O.CAUCHY_WATER.a, O.CAUCHY_WATER.b, 1];
const base = { plate: [0.02, 0.02], media: [[1, 0, 0], WATER], up: [0, 1, 0], aperture: 0, lightBlur: 1e-5 };
const lampBelow = (r, x = 0) => [x, 0, -0.1, 0, 0, 0, 1, 0, 1, 1, 1, r];

// 1. the laws, on Metal
{
  const FN = ['fresnel', 'refract', 'cauchy', 'filmReflect', 'filmRgb', 'bandRgb', 'bandNm', 'lightAlong'];
  const cs = await cases();
  const flat = new Float32Array(cs.length * 24);
  cs.forEach((c, i) => { flat[i * 24] = FN.indexOf(c.fn); c.args.forEach((a, j) => { flat[i * 24 + 1 + j] = a; }); });
  writeFileSync(`${tmp}/cases.f32`, Buffer.from(flat.buffer));
  const got = probe('optics', `${tmp}/cases.f32`);
  let worst = 0, at = '';
  cs.forEach((c, i) => c.want.forEach((w, j) => { const e = Math.abs(got.out[i * 4 + j] - w) / Math.max(1, Math.abs(w)); if (!(e <= worst)) { worst = e; at = `${c.fn}(${c.args.map(p3).join(', ')})`; } }));
  check(`1. Metal's answers are the CPU's for all ${cs.length} cases of the shared laws`, worst < 1e-4, `worst ${worst.toExponential(1)} at ${at}, on ${got.device}`);
}

// 2. still water over the lamp
const through = B.nm.map((nm) => {
  const nw = nOf(O.CAUCHY_WATER, nm), ng = nOf(O.CAUCHY_GLASS, nm);
  return (1 - O.fresnel(1, 1, nw)) * (1 - O.fresnel(1, nw, ng)) * (1 - O.fresnel(1, ng, 1));
});
const flatWant = O.bandsToRgb(B, through);
const meanOf = (im, x0, x1, y0, y1) => { const s = [0, 0, 0]; let n = 0; for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { for (let c = 0; c < 3; c++) s[c] += im.px[(y * im.w + x) * 4 + c]; n++; } return s.map((v) => v / n); };
{
  const im = picture('flat', { ...base, layers: [{ flat: 0.003, above: 0, below: 1 }], lights: [lampBelow(0.05)], eye: [0, 0, 1], target: [0, 0, 0], fovY: 0.004 });
  const got = meanOf(im, im.w / 4, im.w * 3 / 4, im.h / 4, im.h * 3 / 4);
  const err = Math.max(...got.map((v, c) => Math.abs(v - flatWant[c])));
  check('2. still water passes what Fresnel leaves after its three faces', err < 0.004, `picture ${got.map(p3)} against ${flatWant.map(p3)} (worst ${err.toExponential(1)}, bar 4e-3)`);
}

// 3 and 4. the bubble's bright core
const R = 0.001, CZ = 0.0015, DEPTH = 0.003, LAMP_R = 0.01, LAMP_Z = -0.1;
/** Where a ray straight down at distance b from the bubble's axis lands on the lamp's plane, by the CPU's Snell. Null if it never arrives. */
function landing(b, nm) {
  const nw = nOf(O.CAUCHY_WATER, nm);
  let o = [b, 0, CZ + Math.sqrt(R * R - b * b)], d = [0, 0, -1];
  const nrm = (p) => [p[0] / R, 0, (p[2] - CZ) / R];
  d = O.refract(d, nrm(o), nw, 1); if (!d) return null;
  const oc = [o[0], 0, o[2] - CZ], t = -2 * (oc[0] * d[0] + oc[2] * d[2]);
  o = [o[0] + t * d[0], 0, o[2] + t * d[2]];
  d = O.refract(d, nrm(o), 1, nw); if (!d || d[2] >= 0) return null;
  const tf = -o[2] / d[2]; o = [o[0] + tf * d[0], 0, 0];
  d = O.refract(d, [0, 0, 1], nw, 1); if (!d) return null;
  return o[0] + (LAMP_Z / d[2]) * d[0];
}
const coreAt = (nm) => { let lo = 0, hi = R * 0.74; for (let i = 0; i < 50; i++) { const m = (lo + hi) / 2, x = landing(m, nm); if (x !== null && Math.abs(x) < LAMP_R) lo = m; else hi = m; } return lo; };
{
  const fov = 0.004, eyeZ = 1;
  const im = picture('bubble', { ...base, layers: [{ flat: DEPTH, above: 0, below: 1 }], spheres: [[0, 0, CZ, R, 100, 100, 1.33, 0]], lights: [lampBelow(LAMP_R)], eye: [0, 0, eyeZ], target: [0, 0, 0], fovY: fov }, { frames: 96 });
  // a pixel's distance from the axis, in metres at the bubble (the camera is a metre up and the view four milliradians: its rays are parallel to one part in 500)
  const mPerPx = 2 * Math.tan(fov / 2) * (eyeZ - CZ) / im.h, bins = 400, sum = Array.from({ length: bins }, () => [0, 0, 0, 0]);
  for (let y = 0; y < im.h; y++) for (let x = 0; x < im.w; x++) {
    const r = Math.hypot(x + 0.5 - im.w / 2, y + 0.5 - im.h / 2) * mPerPx, k = Math.floor(r / (1.5 * R) * bins);
    if (k < bins) { for (let c = 0; c < 3; c++) sum[k][c] += im.px[(y * im.w + x) * 4 + c]; sum[k][3]++; }
  }
  const prof = (c) => sum.map((s) => (s[3] ? s[c] / s[3] : 0));
  const half = (c, want) => { const p = prof(c), top = (p[2] + p[3] + p[4]) / 3; for (let k = 5; k < bins; k++) if (p[k] < top / 2) { const f = (p[k - 1] - top / 2) / Math.max(1e-9, p[k - 1] - p[k]); return (k - 0.5 + f) * 1.5 * R / bins; } return NaN; };
  // The picture's channel is a sum over bands; its half-height is where the bands that still pass carry half the channel's weight.
  const wantHalf = (c) => { const cores = B.nm.map(coreAt), total = B.rgb.reduce((a, w) => a + w[c], 0); let lo = 0, hi = R; for (let i = 0; i < 50; i++) { const m = (lo + hi) / 2, pass = B.rgb.reduce((a, w, j) => a + (cores[j] > m ? w[c] : 0), 0); if (pass > total / 2) lo = m; else hi = m; } return lo; };
  const got = [0, 1, 2].map((c) => half(c)), want = [0, 1, 2].map(wantHalf);
  const off = Math.abs(got[1] - want[1]) / R;
  check("3. a bubble's bright core ends where Snell says the bend leaves the lamp", off < 0.015, `green core ${p3(got[1] / R)} R in the picture, ${p3(want[1] / R)} R by one ray on the CPU (apart ${p3(off)} R, bar 0.015)`);
  const g = prof(1), ring = (a, b) => { let s = 0, n = 0; for (let k = Math.floor(a / 1.5 * bins); k < b / 1.5 * bins; k++) { s += g[k]; n++; } return s / n; };
  const wall = ring(want[1] / R + 0.08, 0.92), beside = ring(1.15, 1.45);
  check("3. the bubble's wall is dark and the water beside it is line 2's", wall < 0.03 && Math.abs(beside - flatWant[1]) < 0.01, `wall ${p3(wall)} (bar 0.03), beside ${p3(beside)} against ${p3(flatWant[1])}`);
  const split = (got[0] - got[2]) / R, wantSplit = (want[0] - want[2]) / R;
  check('4. blue bends more: the core is smaller in blue than in red, by Cauchy', wantSplit > 0.002 && split > wantSplit * 0.5 && split < wantSplit * 1.5, `red less blue ${p3(split)} R in the picture, ${p3(wantSplit)} R on the CPU (bar: within half of it)`);
}

// 5. the dome's mirror image of a lamp, in its film's colour
for (const nm of [150, 320]) {
  const tilt = 20 * Math.PI / 180, DOME = 0.005, H = 0.2;
  const im = picture(`film${nm}`, { ...base, layers: [], spheres: [[0, 0, 0, DOME, nm, nm, 1.33, 0]], lights: [[H * Math.tan(2 * tilt), 0, H, 0, 0, 0, 1, 0, 1, 1, 1, 0.02]], eye: [0, 0, 1], target: [0, 0, 0], fovY: 0.012 }, { frames: 32 });
  let best = 0; const lum = (i) => im.px[i * 4] + im.px[i * 4 + 1] + im.px[i * 4 + 2];
  for (let i = 0; i < im.w * im.h; i++) best = Math.max(best, lum(i));
  const s = [0, 0, 0]; let n = 0;
  for (let i = 0; i < im.w * im.h; i++) if (lum(i) > best * 0.97) { for (let c = 0; c < 3; c++) s[c] += im.px[i * 4 + c]; n++; }
  const got = s.map((v) => v / n), want = O.filmRgb(nm, Math.cos(tilt), 1, 1.33, 1);
  const err = Math.max(...got.map((v, c) => Math.abs(v - want[c]))) / Math.max(...want);
  check(`5. a ${nm} nm dome mirrors the lamp in Airy's colour`, n > 20 && err < 0.05, `picture ${got.map(p3)} against ${want.map(p3)} over ${n} pixels (apart ${p3(err)} of the brightest, bar 0.05)`);
}

// 6. the denoiser against one path a pixel alone
{
  const scene = { ...base, layers: [{ flat: 0.002, above: 0, below: 1 }], lightBlur: 0.002, aperture: 0.004,
    spheres: [[0, 0, 0.0011, 0.001, 150, 700, 1.33, 0], [0.004, 0.001, 0.0018, 0.0015, 150, 700, 1.33, 0], [-0.004, -0.002, 0.0006, 0.0005, 150, 700, 1.33, 0], [0.001, -0.004, 0.0013, 0.0012, 150, 700, 1.33, 0]],
    lights: [lampBelow(0.008), [0, 0, 0.1, 1, 0, 0, 1, 0.02, 6, 6, 6, 0.03]], eye: [0, 0, 0.3], target: [0, 0, 0.002], fovY: 0.05, focus: 0.298 };
  const ref = picture('den-ref', scene, { frames: 256 });
  const one = picture('den-one', scene, { tier: 'still', frames: 1, mean: false });
  const den = picture('den-low', scene, { tier: 'low', frames: 32, mean: false });
  const rmse = (a) => { let s = 0; for (let i = 0; i < a.px.length; i++) if (i % 4 < 3) s += (Math.min(a.px[i], 4) - Math.min(ref.px[i], 4)) ** 2; return Math.sqrt(s / (a.px.length * 0.75)); };
  if (!den.denoiser) console.log(` note 6. not run: ${den.device} has no MetalFX denoiser`);
  else check('6. one path a pixel through the denoiser is nearer the reference than one path alone, by half', rmse(den) < 0.5 * rmse(one), `denoised ${p3(rmse(den))}, alone ${p3(rmse(one))} (root mean square from 256 averaged reference frames)`);
  if (process.argv.includes('--bench')) {
    const b = probe('bench', `${tmp}/den-ref.json`, '--size', '2560x1600');
    console.log(`\n each tier on ${b.device}, shown at ${b.shown} (GPU ms, medians of 60 frames):`);
    for (const t of b.tiers) console.log(`   ${t.tier.padEnd(10)} traced ${t.traced.padEnd(10)} mesh ${t.meshMs.toFixed(1).padStart(5)}  trace ${t.traceMs.toFixed(1).padStart(6)}  ${t.denoiser ? 'denoise' : 'average'} ${t.finishMs.toFixed(1).padStart(5)}  frame ${t.frameMs.toFixed(1).padStart(6)}`);
  }
}
done();

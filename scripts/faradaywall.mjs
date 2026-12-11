#!/usr/bin/env node
/**
 * The shaken dish's wall holds its waves (PLAN 48f-3).
 *
 *   npm run faradaywall     (the lab: any adapter that computes; PW_WEBGPU=1 in a cloud session)
 *
 * The owner saw Night Sea's standing waves as "a cross-hatch over the
 * image" (2026-12-10): one perfect lattice of straight lines laid over the
 * whole picture, the same right across the round dish and on past its rim.
 * The waves were stepped on the plate's square, wrapped, where a crystal of
 * the box's own wavenumbers fits exactly and nothing tells the pattern where
 * the dish ends. A real dish's wall lets no water through the glass, so the
 * surface's slope across it is nought and the crests meet it square
 * (wgsl/faraday.ts faradayWall). This holds the step to that at Night Sea's
 * own drive (30 Hz), on the app's grid and substeps, against the same dish
 * with the wall taken out (`plate.wall = false`, the wrapped square alone):
 *
 *   - **The crests meet the glass square.** In the band one to four cells
 *     inside the rim the slope's share across the wall is under 0.25 at 3×
 *     the threshold, two seeds; the wrapped square has no wall, and there
 *     its slope points every way (over 0.4).
 *   - **No grid-scale ripple.** The grown field's power past three times
 *     the pattern's wavenumber is under 1% of it, at 3× and at 7× the
 *     threshold (a hard kick on Night Sea's Shake): the first version of the
 *     wall, a pinned edge by an image turned over, grew a checkerboard one
 *     cell across from the rim on the Air in under three seconds, which tore
 *     the dye to scraps and darkened the plate.
 *   - **It reflects, it does not swallow.** The wave grows at the Mathieu
 *     equation's rate within 15%, read inside the rim (the sponge tried in
 *     2026-11 grew 40% short), and the shake taken off, it rings down at the
 *     resonant wave's damping within 25%.
 *   - **It stands**, finite and under breaking, in every dish.
 *
 * Read inside the rim: past it the field is the wall's image, a part of the
 * step, not of the water. Printed, not held: the pattern's turn against the
 * grid's axes, which a periodic box and a round dish can both put anywhere.
 */
import { build } from 'esbuild';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { openLab } from './lab.mjs';

const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ name, ok: !!ok });
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};

mkdirSync('node_modules/.cache', { recursive: true });
const libOut = `node_modules/.cache/faradaywall-lib-${process.pid}.mjs`;
await build({ stdin: { contents: "export * from './src/lib/faraday.ts'; export { OPEN_RIM } from './src/lib/turntable.ts';", resolveDir: '.', loader: 'ts' }, bundle: true, format: 'esm', platform: 'node', outfile: libOut, logLevel: 'warning' });
const F = await import(`../${libOut}`);

const entry = 'node_modules/.cache/faradaywall-entry.ts';
writeFileSync(entry, `import * as P from ${JSON.stringify(resolve('src/gpu/faraday.ts'))};
(window as any).faraday = P;
(window as any).labReady = true;
`);
const { page, close } = await openLab({ entry });

const G = F.FARADAY_G;
const PLATE = 0.2;
const DT = 1 / 60;
const HZ = 30;
const SHAKE = (3 * F.faradayThreshold(HZ)) / G;

/* A dish stepped in the page: `segments` of [seconds, shake g], the field u read after each. */
const run = (s) => page.evaluate(async (s) => {
  const dev = window.__dev;
  const plate = new window.faraday.FaradayPlate(dev);
  plate.wall = s.wall;
  plate.seed = s.seed;
  const n = plate.field.n;
  const grab = async (buf, floats) => {
    const b = dev.createBuffer({ size: floats * 4, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
    const e = dev.createCommandEncoder();
    e.copyBufferToBuffer(buf, 0, b, 0, floats * 4);
    dev.queue.submit([e.finish()]);
    await b.mapAsync(GPUMapMode.READ);
    const out = Array.from(new Float32Array(b.getMappedRange()));
    b.destroy();
    return out;
  };
  const reads = [];
  for (const [seconds, shake] of s.segments) {
    const steps = Math.round(seconds / s.dt);
    for (let k = 0; k < steps; k++) {
      const e = dev.createCommandEncoder();
      plate.step(e, s.dt, shake, s.hz);
      dev.queue.submit([e.finish()]);
      if (k % 30 === 29) await dev.queue.onSubmittedWorkDone();
    }
    reads.push(await grab(plate.field.h, n * n));
  }
  plate.dispose();
  return { n, reads, errors: window.__errors.slice() };
}, s);

/* Radius of each cell's centre from the plate's middle, in cells, and the rim's. */
const N = 256;
const R = F.OPEN_RIM * N;
const rad = new Float64Array(N * N);
for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) rad[y * N + x] = Math.hypot(x + 0.5 - N / 2, y + 0.5 - N / 2);
const rmsIn = (h, lo, hi) => { let s = 0, c = 0; for (let i = 0; i < h.length; i++) if (rad[i] >= lo && rad[i] < hi) { s += h[i] * h[i]; c++; } return Math.sqrt(s / c); };

/* The slope's share across the wall (along the radius) in a band inside the rim. */
function acrossShare(h, lo, hi) {
  let across = 0, all = 0;
  for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) {
    const i = y * N + x;
    if (rad[i] < lo || rad[i] >= hi) continue;
    const gx = (h[i + 1] - h[i - 1]) / 2, gy = (h[i + N] - h[i - N]) / 2;
    const px = (x + 0.5 - N / 2) / rad[i], py = (y + 0.5 - N / 2) / rad[i];
    const g = gx * px + gy * py;
    across += g * g; all += gx * gx + gy * gy;
  }
  return across / all;
}

/* A plain radix-2 FFT of a real field, rows then columns: its power. */
function spectrum(h, n) {
  const re = Float64Array.from(h), im = new Float64Array(n * n);
  const line = (get, set) => {
    const r = new Float64Array(n), q = new Float64Array(n);
    for (let i = 0; i < n; i++) { const [a, b] = get(i); r[i] = a; q[i] = b; }
    for (let i = 1, j = 0; i < n; i++) {
      let bit = n >> 1;
      for (; j & bit; bit >>= 1) j ^= bit;
      j ^= bit;
      if (i < j) { [r[i], r[j]] = [r[j], r[i]]; [q[i], q[j]] = [q[j], q[i]]; }
    }
    for (let m = 2; m <= n; m <<= 1) {
      const ang = (-2 * Math.PI) / m;
      for (let s0 = 0; s0 < n; s0 += m) {
        for (let k = 0; k < m / 2; k++) {
          const wr = Math.cos(ang * k), wi = Math.sin(ang * k);
          const a = s0 + k, b = a + m / 2;
          const tr = wr * r[b] - wi * q[b], ti = wr * q[b] + wi * r[b];
          r[b] = r[a] - tr; q[b] = q[a] - ti; r[a] += tr; q[a] += ti;
        }
      }
    }
    for (let i = 0; i < n; i++) set(i, r[i], q[i]);
  };
  for (let y = 0; y < n; y++) line((i) => [re[y * n + i], im[y * n + i]], (i, a, b) => { re[y * n + i] = a; im[y * n + i] = b; });
  for (let x = 0; x < n; x++) line((i) => [re[i * n + x], im[i * n + x]], (i, a, b) => { re[i * n + x] = a; im[i * n + x] = b; });
  const p = new Float64Array(n * n);
  for (let i = 0; i < n * n; i++) p[i] = re[i] * re[i] + im[i] * im[i];
  return p;
}

/*
  The share of the pattern's ring power within 7.5° of the grid's axes, read
  from the middle of the dish (radius under 0.7 R, a raised-cosine taper to
  nought there, so neither the wall's band nor the window's edge draws a
  cross of its own). The ring: wavenumbers within a quarter of the
  dispersion relation's k_c.
*/
function axisShare(h) {
  const w = new Float64Array(N * N);
  const edge = 0.7 * R;
  for (let i = 0; i < N * N; i++) w[i] = rad[i] < edge ? h[i] * 0.5 * (1 + Math.cos((Math.PI * rad[i]) / edge)) : 0;
  const p = spectrum(w, N);
  const kc = (F.faradayK(HZ) * PLATE) / (2 * Math.PI);
  let near = 0, all = 0;
  for (let fy = 0; fy < N; fy++) for (let fx = 0; fx < N; fx++) {
    const sx = fx < N / 2 ? fx : fx - N, sy = fy < N / 2 ? fy : fy - N;
    const r = Math.hypot(sx, sy);
    if (r < 0.75 * kc || r > 1.25 * kc) continue;
    const a = Math.abs(Math.atan2(sy, sx)) % (Math.PI / 2);
    const off = Math.min(a, Math.PI / 2 - a);
    all += p[fy * N + fx];
    if (off < (7.5 * Math.PI) / 180) near += p[fy * N + fx];
  }
  return near / all;
}

let exitCode = 1;
try {
  const adapter = await page.evaluate(async () => {
    const a = await navigator.gpu.requestAdapter();
    if (!a) throw new Error('no adapter');
    window.__dev = await a.requestDevice();
    window.__errors = [];
    window.__dev.addEventListener('uncapturederror', (e) => window.__errors.push(e.error.message.slice(0, 300)));
    return `${a.info.vendor} ${a.info.architecture}`.trim();
  });
  console.log(`faradaywall: ${adapter || 'an adapter'}, ${HZ} Hz at ${SHAKE.toFixed(3)} g (3× the threshold), rim ${R} cells of ${N}`);
  const errs = [];
  const k = F.faradayK(HZ);
  const want = F.faradayGrowth(k, SHAKE * G, HZ);
  const damp = F.faradayDamping(k);
  const inner = 0.8 * R;

  /* The share of a field's power past three times the pattern's wavenumber. */
  const kcBins = (k * PLATE) / (2 * Math.PI);
  const fine = (h) => {
    const p = spectrum(h, N);
    let hi = 0, all = 0;
    for (let fy = 0; fy < N; fy++) for (let fx = 0; fx < N; fx++) {
      const sx = fx < N / 2 ? fx : fx - N, sy = fy < N / 2 ? fy : fy - N;
      if (!sx && !sy) continue;
      all += p[fy * N + fx];
      if (Math.hypot(sx, sy) > 3 * kcBins) hi += p[fy * N + fx];
    }
    return hi / all;
  };

  /*
    A dish at 3× the threshold: read at 4 s and 5.5 s while the ring still
    grows (late enough that it has outgrown every other wave's noise, as
    `npm run faraday` reads it), grown at 10 s, then the shake off for a
    second. The control stops at 10 s.
  */
  const dish = async (wall, seed, decay = true) => {
    const segs = [[4, SHAKE], [1.5, SHAKE], [4.5, SHAKE]];
    if (decay) segs.push([1, 0]);
    const r = await run({ wall, seed, hz: HZ, dt: DT, segments: segs });
    errs.push(...r.errors);
    const [a, b, grown, after] = r.reads;
    return {
      growth: Math.log(rmsIn(b, 0, R) / rmsIn(a, 0, R)) / 1.5,
      across: acrossShare(grown, R - 4, R - 1),
      axis: axisShare(grown),
      fine: fine(grown),
      decay: after ? Math.log(rmsIn(grown, 0, R) / rmsIn(after, 0, R)) / 1 : NaN,
      steep: rmsIn(grown, 0, inner) * k,
    };
  };
  const on = [await dish(true, 1), await dish(true, 7)];
  const off = await dish(false, 1, false);
  for (const [i, d] of on.entries()) console.log(`   wall, seed ${i ? 7 : 1}: across ${d.across.toFixed(3)}, fine ${(d.fine * 100).toFixed(3)}%, growth ${d.growth.toFixed(2)}/s, decay ${d.decay.toFixed(2)}/s, k·u ${d.steep.toFixed(3)}, near the axes ${d.axis.toFixed(2)}`);
  console.log(`   wrapped square, seed 1: across ${off.across.toFixed(3)}, fine ${(off.fine * 100).toFixed(3)}%, growth ${off.growth.toFixed(2)}/s, k·u ${off.steep.toFixed(3)}, near the axes ${off.axis.toFixed(2)}`);
  // A hard kick: 7× the threshold for 6 s.
  const hard = await run({ wall: true, seed: 1, hz: HZ, dt: DT, segments: [[6, 7 * SHAKE / 3]] });
  errs.push(...hard.errors);
  const hardH = hard.reads[0];
  const hardFine = fine(hardH), hardSteep = rmsIn(hardH, 0, inner) * k;
  console.log(`   wall at 7× the threshold, 6 s: fine ${(hardFine * 100).toFixed(3)}%, k·u ${hardSteep.toFixed(3)}`);

  const live = [...on.map((d) => d.steep), hardSteep].every((x) => x > 0.02 && x < 1 && Number.isFinite(x));
  check('it stands in every dish, finite and under breaking (k u 0.02 to 1)', live, [...on.map((d) => d.steep), hardSteep].map((x) => x.toFixed(3)).join(', '));
  const across = Math.max(...on.map((d) => d.across));
  check('the crests meet the glass square: slope across the wall near the rim under 0.25', across < 0.25 && off.across > 0.4, `worst ${across.toFixed(3)}; the wrapped square ${off.across.toFixed(3)}`);
  const fineW = Math.max(...on.map((d) => d.fine), hardFine);
  check('no grid-scale ripple: power past 3 k_c under 1% at 3× and 7× the threshold', fineW < 0.01, `worst ${(fineW * 100).toFixed(3)}%`);
  const g = on.reduce((t, d) => t + d.growth, 0) / on.length;
  check(`it reflects: the wave grows at the Mathieu rate (${want.toFixed(2)}/s) within 15%`, Math.abs(g / want - 1) < 0.15, `measured ${g.toFixed(2)}/s; the wrapped square ${off.growth.toFixed(2)}/s`);
  const d = on.reduce((t, x) => t + x.decay, 0) / on.length;
  check(`and rings down at the resonant wave's damping (${damp.toFixed(2)}/s) within 25%`, Math.abs(d / damp - 1) < 0.25, `measured ${d.toFixed(2)}/s`);
  check('no GPU errors', errs.length === 0, errs.slice(0, 3).join(' | '));
  exitCode = checks.every((c) => c.ok) ? 0 : 1;
} catch (e) {
  console.log(` FAIL faradaywall stopped: ${e.message}`);
} finally {
  await close();
}
console.log(`faradaywall: ${checks.filter((c) => c.ok).length}/${checks.length} passed`);
process.exit(exitCode);

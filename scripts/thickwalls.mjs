#!/usr/bin/env node
/**
 * Thick walls in Ferro Paint and the maze (PLAN 9h), measured on the GPU
 * solver alone (scripts/lab.mjs) with Thin Gap on (the app's solver).
 *
 *   npm run thickwalls
 *
 * What was reported: the references' ferrofluid walls between dye cells are
 * thin and even; ours still thicken where the maze coarsens.
 *
 * Root causes measured on main:
 *   1. `phaseCapillary` added FERRO_SIGMA surface tension on top of
 *      `mazeForce`'s Ohta–Kawasaki surface tension (double-counting tension
 *      by 1.86x at 256², 2.30x at 384², and 2.73x at 512² because
 *      phaseCapillary scales as N² while mazeForce scales as N) with no
 *      opposing dipole repulsion.
 *   2. `MAZE_UNIFORM = 0.45` cut the uniform coil's repulsion to 45% of the
 *      strength matching the period that `mazePeriod` / `mazeBond.ts` compute.
 *   3. `mazePeriod` used the linear-stability formula `α = ((1 + m_f²) k²)²`
 *      (∝ k⁴) instead of the sharp-interface minimum-energy amplitude
 *      `α = σ C(m_f²) k³` (∝ k³), letting stripes widen as λ^(4/3) at
 *      larger grid spacings.
 *   4. `phaseMu.g` passed `repel` into `phaseCH` / `phaseCHVolume` diffusion,
 *      smearing thin walls into sub-half-full grey film instead of letting
 *      incompressible Hele-Shaw flow (`mazeForce`) carry the repulsion.
 *
 * What this holds, on 512² with Thin Gap on (where both Ferro Paint's
 * 12.3-cell period and the maze's 21.3-cell period exceed the 12-cell floor):
 *
 *   1. Ferro Paint (`scatter` pour, Maze Detail 0.5, Labyrinth 1, 480 steps):
 *      wall width (`2A / (P · π/4)` and median ridge width) stays between
 *      0.25× and 0.75× the physical wavelength `λ` from `mazeBond.ts`, the
 *      p90 ridge width stays at most 1.2× `λ` (no thick knots/blobs), and
 *      walls thin below 0.6× the poured drops' width.
 *   2. Ferro Paint's spectral peak wavelength (k²-weighted 1D slice FFT) sits
 *      within 0.7× to 1.45× `λ`, with black coverage in 28%–50%.
 *   3. The maze (18-drop pour, Maze Detail 0, Labyrinth 1, 480 steps): same
 *      wall-width and evenness bands against its 21.3-cell `λ`.
 *   4. The maze's spectral peak wavelength sits within 0.7× to 1.45× `λ`,
 *      with black coverage in 12%–30%.
 *   5. Control (no field, `ferroLabyrinth: 0`, 18-drop pour, 480 steps): the
 *      drops stay fat blobs (> 1.5× `λ`): the thin walls of 1–4 are the
 *      field's doing, not the pour's. (Dissolving is caught by the cover
 *      bars in 2 and 4, not here.)
 *   6. All three runs conserve ferrofluid mass within 0.5%.
 */
import { build } from 'esbuild';
import { mkdirSync, rmSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import { openLab } from './lab.mjs';

const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ name, ok: !!ok, detail });
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};

const root = process.cwd();
const libOut = path.join(root, 'node_modules/.cache', `thickwalls-lib-${process.pid}.mjs`);
mkdirSync(path.dirname(libOut), { recursive: true });
await build({
  stdin: {
    contents: [
      "export { mazePeriodOf, mazeBond, COIL_TESLA } from './src/gpu/fluid/mazeBond.ts';",
      "export { MAZE_FINEST } from './src/gpu/fluid/constants.ts';",
    ].join('\n'),
    resolveDir: root,
    loader: 'ts',
  },
  bundle: true,
  format: 'esm',
  platform: 'node',
  outfile: libOut,
  logLevel: 'error',
});
const { mazePeriodOf, mazeBond, MAZE_FINEST } = await import(pathToFileURL(libOut).href);
rmSync(libOut, { force: true });

const N = 512;
const STEPS = 480;
const physLambda = (field, detail, n) => Math.max(12, (mazePeriodOf(field) / Math.pow(MAZE_FINEST, detail)) * n);

const { page, close } = await openLab();
try {
  const measure = () => page.evaluate(async () => {
    const f = await lab.phase();
    const n = f.n;
    const d = f.data;
    let mass = 0, area = 0, edge = 0, grey = 0;
    const mask = new Uint8Array(n * n);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const i = x + y * n;
      const v = d[i];
      mass += v;
      if (v > 0.5) { area++; mask[i] = 1; }
      if (v > 0.15 && v < 0.85) grey += v;
      if (x + 1 < n && (v > 0.5) !== (d[i + 1] > 0.5)) edge++;
      if (y + 1 < n && (v > 0.5) !== (d[i + n] > 0.5)) edge++;
    }
    if (area === 0 || edge === 0) throw new Error(`nothing on the plate: area ${area}, edge ${edge}`);
    // Isotropic 2A/P in cells (correcting Manhattan boundary count by pi/4).
    const w2AP = (2 * area) / (edge * (Math.PI / 4));
    // 4-connected BFS distance transform to measure local wall thickness on ridges.
    const dist = new Int16Array(n * n).fill(-1);
    const qx = new Int32Array(area + 1);
    const qy = new Int32Array(area + 1);
    let head = 0, tail = 0;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const i = x + y * n;
      if (!mask[i]) { dist[i] = 0; continue; }
      if ((x > 0 && !mask[i - 1]) || (x + 1 < n && !mask[i + 1]) || (y > 0 && !mask[i - n]) || (y + 1 < n && !mask[i + n])) {
        dist[i] = 1; qx[tail] = x; qy[tail] = y; tail++;
      }
    }
    while (head < tail) {
      const x = qx[head], y = qy[head]; head++;
      const nd = dist[x + y * n] + 1;
      if (x > 0 && dist[x - 1 + y * n] < 0) { dist[x - 1 + y * n] = nd; qx[tail] = x - 1; qy[tail] = y; tail++; }
      if (x + 1 < n && dist[x + 1 + y * n] < 0) { dist[x + 1 + y * n] = nd; qx[tail] = x + 1; qy[tail] = y; tail++; }
      if (y > 0 && dist[x + (y - 1) * n] < 0) { dist[x + (y - 1) * n] = nd; qx[tail] = x; qy[tail] = y - 1; tail++; }
      if (y + 1 < n && dist[x + (y + 1) * n] < 0) { dist[x + (y + 1) * n] = nd; qx[tail] = x; qy[tail] = y + 1; tail++; }
    }
    const ridges = [];
    for (let y = 2; y < n - 2; y++) for (let x = 2; x < n - 2; x++) {
      const i = x + y * n;
      const dv = dist[i];
      if (dv <= 0) continue;
      if (dv >= dist[i - 1] && dv >= dist[i + 1] && dv >= dist[i - n] && dv >= dist[i + n]) {
        ridges.push(2 * dv - 1);
      }
    }
    ridges.sort((a, b) => a - b);
    const q = (p) => ridges.length ? ridges[Math.min(ridges.length - 1, Math.floor(p * ridges.length))] : 0;
    // Compensated (k^2 * P(k)) 1D slice FFT spectrum across 64 rows and 64 columns.
    const mean = mass / (n * n);
    const maxK = Math.floor(n / 2);
    const pwr = new Float64Array(maxK + 1);
    const re = new Float64Array(n);
    const im = new Float64Array(n);
    const step = Math.max(1, Math.floor(n / 64));
    const fft = () => {
      for (let i = 1, j = 0; i < n; i++) {
        let b = n >> 1;
        for (; j & b; b >>= 1) j ^= b;
        j ^= b;
        if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; }
      }
      for (let len = 2; len <= n; len <<= 1) {
        const ang = (-2 * Math.PI) / len;
        const wr0 = Math.cos(ang), wi0 = Math.sin(ang);
        for (let i = 0; i < n; i += len) {
          let wr = 1, wi = 0;
          for (let j = 0; j < len / 2; j++) {
            const ur = re[i + j], ui = im[i + j];
            const vr = re[i + j + len / 2] * wr - im[i + j + len / 2] * wi;
            const vi = re[i + j + len / 2] * wi + im[i + j + len / 2] * wr;
            re[i + j] = ur + vr; im[i + j] = ui + vi;
            re[i + j + len / 2] = ur - vr; im[i + j + len / 2] = ui - vi;
            const nr = wr * wr0 - wi * wi0; wi = wr * wi0 + wi * wr0; wr = nr;
          }
        }
      }
    };
    for (let y = 0; y < n; y += step) {
      for (let x = 0; x < n; x++) { re[x] = d[x + y * n] - mean; im[x] = 0; }
      fft();
      for (let k = 1; k <= maxK; k++) pwr[k] += re[k] * re[k] + im[k] * im[k];
    }
    for (let x = 0; x < n; x += step) {
      for (let y = 0; y < n; y++) { re[y] = d[x + y * n] - mean; im[y] = 0; }
      fft();
      for (let k = 1; k <= maxK; k++) pwr[k] += re[k] * re[k] + im[k] * im[k];
    }
    let bestK = 2, bestW = -1;
    for (let k = 2; k < maxK; k++) {
      const w = k * k * pwr[k];
      if (w > bestW) { bestW = w; bestK = k; }
    }
    return {
      mass,
      cover: area / (n * n),
      grey: grey / Math.max(1e-9, mass),
      w2AP,
      ridgeMean: ridges.length ? ridges.reduce((a, b) => a + b, 0) / ridges.length : 0,
      ridge50: q(0.5),
      ridge90: q(0.9),
      ridgeMax: q(1),
      lamSpec: n / bestK,
    };
  });

  const run = async (pour, field, detail, sharp) => {
    await page.evaluate(async ({ N, pour }) => {
      await lab.create(N);
      if (pour === 'scatter') {
        const s = lab.look('ferro-paint').settings.phaseScale;
        lab.pour('scatter', s);
      } else {
        for (let k = 0; k < 18; k++) {
          const a = k * 2.399963229728653;
          const rad = 0.16 + 0.3 * ((k * 0.6180339887) % 1);
          lab.addPhase(0.5 + Math.cos(a) * rad, 0.5 + Math.sin(a) * rad, 0.088, 0.9);
        }
      }
    }, { N, pour });
    const start = await measure();
    await page.evaluate(async ({ STEPS, field, detail, sharp }) => {
      await lab.step(STEPS, {
        magnetStrength: 0,
        ferroLabyrinth: field,
        mazeDetail: detail,
        phaseSharp: sharp,
        thinGap: 1,
      });
    }, { STEPS, field, detail, sharp });
    const end = await measure();
    return { start, end };
  };

  const fpSettings = await page.evaluate(() => lab.look('ferro-paint').settings);
  const mgSettings = await page.evaluate(() => lab.look('magnet-garden').settings);
  const fpLam = physLambda(fpSettings.ferroLabyrinth, fpSettings.mazeDetail ?? 0, N);
  const mzLam = physLambda(mgSettings.ferroLabyrinth, mgSettings.mazeDetail ?? 0, N);
  const fpBond = mazeBond(fpSettings.ferroLabyrinth);

  const fp = await run('scatter', fpSettings.ferroLabyrinth, fpSettings.mazeDetail ?? 0, fpSettings.phaseSharp ?? 0.75);
  const mz = await run('maze18', mgSettings.ferroLabyrinth, mgSettings.mazeDetail ?? 0, mgSettings.phaseSharp ?? 0.75);
  const ctrl = await run('maze18', 0, 0, mgSettings.phaseSharp ?? 0.75);

  const fmt = (r) => `w2AP ${r.w2AP.toFixed(1)} cells, ridge p50/p90/max ${r.ridge50}/${r.ridge90}/${r.ridgeMax}, lam ${r.lamSpec.toFixed(1)}, cover ${(r.cover * 100).toFixed(1)}%, grey ${(r.grey * 100).toFixed(0)}%`;
  console.log(`  Bond N_B=${fpBond.toFixed(2)}, ${N}² Thin Gap, ${STEPS} steps`);
  console.log(`  Ferro Paint (phys λ=${fpLam.toFixed(1)} cells): poured ${fmt(fp.start)} -> end ${fmt(fp.end)}`);
  console.log(`  Maze 18     (phys λ=${mzLam.toFixed(1)} cells): poured ${fmt(mz.start)} -> end ${fmt(mz.end)}`);
  console.log(`  No-field control: poured ${fmt(ctrl.start)} -> end ${fmt(ctrl.end)}\n`);

  check(
    'Ferro Paint walls are thin and even against the Bond-number wavelength',
    fp.end.w2AP >= 0.25 * fpLam && fp.end.w2AP <= 0.75 * fpLam
      && fp.end.ridge50 <= 0.75 * fpLam && fp.end.ridge90 <= 1.2 * fpLam
      && fp.end.w2AP < 0.6 * fp.start.w2AP,
    `w2AP ${fp.end.w2AP.toFixed(1)} cells (${(fp.end.w2AP / fpLam).toFixed(2)}λ, poured ${fp.start.w2AP.toFixed(1)}), ridge p50/p90 ${fp.end.ridge50}/${fp.end.ridge90} vs λ=${fpLam.toFixed(1)} cells`,
  );
  check(
    'Ferro Paint spectral wavelength matches the physics wavelength without losing cover',
    fp.end.lamSpec >= 0.7 * fpLam && fp.end.lamSpec <= 1.45 * fpLam
      && fp.end.cover >= 0.28 && fp.end.cover <= 0.50,
    `lam ${fp.end.lamSpec.toFixed(1)} cells (${(fp.end.lamSpec / fpLam).toFixed(2)}λ, bar 0.7–1.45λ), cover ${(fp.end.cover * 100).toFixed(1)}% (bar 28–50%)`,
  );
  check(
    'the maze walls are thin and even against the Bond-number wavelength',
    mz.end.w2AP >= 0.25 * mzLam && mz.end.w2AP <= 0.75 * mzLam
      && mz.end.ridge50 <= 0.75 * mzLam && mz.end.ridge90 <= 1.2 * mzLam
      && mz.end.w2AP < 0.6 * mz.start.w2AP,
    `w2AP ${mz.end.w2AP.toFixed(1)} cells (${(mz.end.w2AP / mzLam).toFixed(2)}λ, poured ${mz.start.w2AP.toFixed(1)}), ridge p50/p90 ${mz.end.ridge50}/${mz.end.ridge90} vs λ=${mzLam.toFixed(1)} cells`,
  );
  check(
    'the maze spectral wavelength matches the physics wavelength without losing cover',
    mz.end.lamSpec >= 0.7 * mzLam && mz.end.lamSpec <= 1.45 * mzLam
      && mz.end.cover >= 0.12 && mz.end.cover <= 0.30,
    `lam ${mz.end.lamSpec.toFixed(1)} cells (${(mz.end.lamSpec / mzLam).toFixed(2)}λ, bar 0.7–1.45λ), cover ${(mz.end.cover * 100).toFixed(1)}% (bar 12–30%)`,
  );
  check(
    'control: with no field the maze drops stay fat blobs',
    ctrl.end.w2AP > 1.5 * mzLam,
    `w2AP ${ctrl.end.w2AP.toFixed(1)} cells (${(ctrl.end.w2AP / mzLam).toFixed(2)}λ, bar > 1.5λ)`,
  );
  const drift = (r) => Math.abs(r.end.mass / r.start.mass - 1);
  const worst = Math.max(drift(fp), drift(mz), drift(ctrl));
  check(
    'all three runs conserve ferrofluid mass within 0.5%',
    worst < 0.005,
    `worst ${(worst * 100).toFixed(4)}% (FP ${fp.start.mass.toFixed(0)}→${fp.end.mass.toFixed(0)}, maze ${mz.start.mass.toFixed(0)}→${mz.end.mass.toFixed(0)}, ctrl ${ctrl.start.mass.toFixed(0)}→${ctrl.end.mass.toFixed(0)})`,
  );
} finally {
  await close();
}

const failed = checks.filter((c) => !c.ok);
console.log(`\n${checks.length - failed.length}/${checks.length} checks passed`);
process.exit(failed.length ? 1 : 0);

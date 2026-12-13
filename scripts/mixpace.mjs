#!/usr/bin/env node
/**
 * The mix's acidity and its oil's packing in real seconds and metres (PLAN 53-3c).
 *
 *   npm run mixpace                      (every line; red on main until 53-3c is built)
 *   npm run mixpace -- --owed=acid,relax (as checks.json runs it until then)
 *
 * What is wrong. 53-3 paced the oil's Cahn-Hilliard step in the step's real
 * seconds and the grid's cells (mixCHPlan, `npm run oilpace`). Two of the
 * mix's numbers are still per step and per cell (stepMixStage,
 * src/gpu/fluid/filmDrain.ts):
 *
 * - **Acidity's diffusion** (the mix's .b, + acid, − base) is 0.04 cells² a
 *   step, handed to mixUpdate as a literal. At 256² and 60 steps a second on
 *   the 0.2 m plate that is a diffusivity D = 0.04 · dx² · 60 ≈ 1.5e-6 m²/s;
 *   half that at 30 steps a second, and 0.44 of it at 384². A real acid or
 *   base in water diffuses at 1e-9 to 1e-8 m²/s (acetic acid 1.2e-9, HCl's
 *   mutual diffusion 3.3e-9, NaOH 2.1e-9, the bare proton 9.3e-9): a few
 *   hundred times slower than the plate's, and, as for the soap (SOAP_D,
 *   src/gpu/fluid/soap.ts, PLAN 38c), the spread on a show's time scale is
 *   the flow's, not diffusion's. So the law is Fick's at the real D, turned
 *   into cells² a step through the plate's metres, the grid and the step's
 *   seconds, the way soapPlan turns SOAP_D.
 * - **The oil's packing relaxation** (mixUpdate with A.b.z set: oil packed
 *   past full, c > 1, or under empty, c < 0, shared to its neighbours at 0.24
 *   a face) runs PHASE_RELAX passes a step, whatever the step's seconds or
 *   the grid. Real oil cannot pack past full at all (it is incompressible, so
 *   the overfill is the carry's error and a projection would take it back at
 *   once); spread as a diffusion of the excess, its pace is per step and per
 *   cell, so an overfill lasts twice as long a second at 30 steps as at 60,
 *   and spreads fewer millimetres on a finer grid. Paced as 53-3 paced the
 *   Cahn-Hilliard step (a diffusion in m²/s, as many passes as the step and
 *   the grid need), it lasts the same in seconds on every rung. Taking the
 *   overfill back at once (the real law) is the item past this one.
 *
 * What is held, each on a still plate (Classic's settings, no stirring, no
 * oil tension, so nothing but these two terms moves the acid or the excess),
 * in three arms: 256² at 60 steps a second, 256² at 30 (twice the dt and the
 * step's seconds, what the governor hands the solver at 30), 384² at 60.
 *
 *   0. the arms are the plate measured: the mix live, acid and overfill
 *      laid, nothing wrong on the GPU (always held)
 *   1. [acid] acidity diffuses at a real acid's D: the growth of its spread's
 *      second moment about its centroid, per axis, over SECONDS of the app's
 *      clock, is 2·D·t with D between D_MIN and D_MAX m²/s at 256²/60. On
 *      main it reads 1.46e-6, the literal's own 0.04·(0.2/256)²·60 =
 *      1.465e-6, so on this still plate nothing else spreads the acid by
 *      more than about 5e-9 m²/s; a build should confirm that floor (the
 *      acid's coefficient handed as 0 reads |D| under D_MIN) before reading
 *      a miss here as its own.
 *   2. [acid] and at the same D at 30 steps a second and at 384², within
 *      RATE_TOL (a diffusion per step and per cell gives 0.5 and 0.44)
 *   3. [relax] the overfill left after RELAX_SECONDS is the same share of
 *      what was laid at 30 steps a second and at 384² as at 256²/60, within
 *      RATE_TOL, and at 256²/60 a share inside LEFT_BAND (main's is 0.50)
 *   4. acid and oil are kept: Σa within 0.5%, Σc within 0.1% (always held;
 *      both terms move them, neither makes or destroys them)
 *
 * An owed line (`--owed=acid` / `--owed=relax`) is printed as owed while what
 * it asks for is absent: the literal 0.04 still handed to mixUpdate, the
 * relaxation still a bare PHASE_RELAX loop in stepMixStage. A build that is
 * there and misses is red, owed or not; a line that passes while owed is
 * red too, until its id leaves `--owed` in scripts/checks.json. The PR that
 * builds 53-3c takes the ids out and never edits a line or a bar.
 *
 * Lab (software WebGPU, or Metal on the Mac); a few minutes on SwiftShader.
 */
import { build } from 'esbuild';
import { mkdirSync, readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { openLab } from './lab.mjs';

const SECONDS = 2, RELAX_SECONDS = 0.2;
const D_MIN = 5e-10, D_MAX = 1e-8, RATE_TOL = 0.15, LEFT_BAND = [0.2, 0.8];
const IDS = ['acid', 'relax'];

const checks = [];
const check = (name, ok, detail = '') => {
  checks.push(!!ok);
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};
const flag = process.argv.find((a) => a.startsWith('--owed='));
const owed = new Set(flag ? flag.slice('--owed='.length).split(',').filter(Boolean) : []);
const unknown = [...owed].filter((id) => !IDS.includes(id));
if (unknown.length) check('every id in --owed is a line of this check', false, `unknown: ${unknown.join(', ')} (known: ${IDS.join(', ')})`);
/** What each id is owed for, read from the source: true while it is absent. */
const stage = readFileSync('src/gpu/fluid/filmDrain.ts', 'utf8');
const absent = {
  acid: /'mix update',[^\n]*soapRim,\s*0\.04\s*,/.test(stage),
  relax: /for \(let k = 0; k < PHASE_RELAX; k\+\+\) \{\s*this\.run\(pass, 'mixUpdate', m\.write, \[m\.read\], this\.arg\('mix relax', \[0, 0, 0, 0, 0, 0, 1, 0\]\)\);/.test(stage),
};
const owedCheck = (id, name, ok, detail) => {
  if (!owed.has(id)) return check(name, ok, detail);
  if (ok) return check(name, false, `${detail}; it passes, so it is no longer owed: take "${id}" out of --owed`);
  if (!absent[id]) return check(name, false, `${detail}; owed, but what it is owed for has been built and misses`);
  console.log(` owed  ${name} — ${detail}`);
};

mkdirSync('node_modules/.cache', { recursive: true });
const out = 'node_modules/.cache/mixpace-consts.mjs';
await build({
  stdin: { contents: "export { PLATE_METRES } from './src/gpu/fluid/constants';", resolveDir: process.cwd(), loader: 'ts' },
  bundle: true, format: 'esm', platform: 'neutral', outfile: out, logLevel: 'warning',
});
const { PLATE_METRES } = await import(pathToFileURL(out).href);

const { page, close } = await openLab();
const gpuErrors = [];
page.on('pageerror', (e) => gpuErrors.push(String(e).slice(0, 200)));
page.on('console', (m) => { if (/gpu error|device lost/i.test(m.text())) gpuErrors.push(m.text().slice(0, 200)); });
try {
  const r = await page.evaluate(async ({ SECONDS, RELAX_SECONDS }) => {
    const still = { ...lab.look('classic').settings, turbScale: 0, oilTension: 0 };
    const per = (rate) => ({ ...still, dt: 0.004 * 60 / rate, magnetSeconds: 1 / rate });
    /* The acid's amount, centroid and second moment per axis, in plate units, of a field read back. */
    const acidOf = (f, n) => {
      let m = 0, mx = 0, my = 0, mxx = 0, myy = 0;
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
        const a = f[(y * n + x) * 4 + 2];
        const u = (x + 0.5) / n, v = (y + 0.5) / n;
        m += a; mx += a * u; my += a * v; mxx += a * u * u; myy += a * v * v;
      }
      const cx = mx / m, cy = my / m;
      return { m: m / (n * n), var: 0.5 * ((mxx / m - cx * cx) + (myy / m - cy * cy)) };
    };
    const oilOf = (f, n) => {
      let c = 0, over = 0;
      for (let i = 0; i < n * n; i++) { const v = f[i * 4]; c += v; over += Math.max(v - 1, 0) + Math.max(-v, 0); }
      return { c: c / (n * n), over: over / (n * n) };
    };
    const acidArm = async (n, rate) => {
      await lab.create(n, n);
      const s = lab.solver();
      s.addMix(0.5, 0.5, 0.06, { acid: 0.8 });
      // One step to start the clock the same way in every arm, then SECONDS of it.
      await lab.step(1, per(rate));
      const a = acidOf(await s.readField('mix'), n);
      await lab.step(Math.round(SECONDS * rate), per(rate));
      const b = acidOf(await s.readField('mix'), n);
      return { a, b, mix: s.mixLive };
    };
    const relaxArm = async (n, rate) => {
      await lab.create(n, n);
      const s = lab.solver();
      /*
        A disc packed past full (c 1.6), as the carry packs a column at a lip
        (oilkept, 47p-7c-2w-d-3d). Every pour clamps the oil to 0..1 (mixSplat,
        layOil), so it is written into the mix directly, after layOil has made
        the mix live with no oil.
      */
      s.layOil(() => 0);
      const data = new Float32Array(n * n * 4);
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
        if (Math.hypot((i + 0.5) / n - 0.5, (j + 0.5) / n - 0.5) < 0.05) data[(i + j * n) * 4] = 1.6;
      }
      s.device.queue.writeTexture({ texture: s.mix.read }, data, { bytesPerRow: n * 16 }, [n, n]);
      const a = oilOf(await s.readField('mix'), n);
      await lab.step(Math.round(RELAX_SECONDS * rate), per(rate));
      const b = oilOf(await s.readField('mix'), n);
      return { a, b, mix: s.mixLive };
    };
    return {
      acid: { a60: await acidArm(256, 60), a30: await acidArm(256, 30), b60: await acidArm(384, 60) },
      relax: { a60: await relaxArm(256, 60), a30: await relaxArm(256, 30), b60: await relaxArm(384, 60) },
    };
  }, { SECONDS, RELAX_SECONDS });

  const acids = [r.acid.a60, r.acid.a30, r.acid.b60], relaxes = [r.relax.a60, r.relax.a30, r.relax.b60];
  check('the plate is the one measured: the mix live in every arm, acid and an overfill laid, nothing wrong on the GPU',
    [...acids, ...relaxes].every((a) => a.mix) && acids.every((a) => a.a.m > 0) && relaxes.every((a) => a.a.over > 0) && !gpuErrors.length,
    gpuErrors[0] ?? `acid laid ${r.acid.a60.a.m.toExponential(2)} of the plate, overfill ${r.relax.a60.a.over.toExponential(2)}`);

  // Fick: per axis, d<x²>/dt = 2D. The spread in plate units, made metres.
  const D = (a) => ((a.b.var - a.a.var) * PLATE_METRES ** 2) / (2 * SECONDS);
  const d60 = D(r.acid.a60), d30 = D(r.acid.a30), d384 = D(r.acid.b60);
  owedCheck('acid', `acidity diffuses at a real acid's D, ${D_MIN.toExponential(0)} to ${D_MAX.toExponential(0)} m²/s (Fick, at 256² and 60 steps a second)`,
    d60 >= D_MIN && d60 <= D_MAX, `D = ${d60.toExponential(2)} m²/s (acetic acid 1.2e-9, HCl 3.3e-9, the proton 9.3e-9)`);
  const rate = d30 / d60, grid = d384 / d60;
  owedCheck('acid', `and at the same D at 30 steps a second and at 384², within ${RATE_TOL * 100}%`,
    Math.abs(rate - 1) <= RATE_TOL && Math.abs(grid - 1) <= RATE_TOL,
    `30: ${rate.toFixed(3)} of 60's, 384²: ${grid.toFixed(3)} of 256²'s (a diffusion per step and cell gives 0.5 and 0.44)`);

  const left = (a) => a.b.over / a.a.over;
  const l60 = left(r.relax.a60), l30 = left(r.relax.a30), l384 = left(r.relax.b60);
  /*
    The share left must be a share: 256²/60 inside LEFT_BAND, set before
    building (main's 0.50). A build that clears the whole overfill within the
    step on every arm (PHASE_RELAX raised tenfold, say) would agree at 0 on
    every arm without being paced; real oil does clear it at once, and that
    build is the item after this one, with its own check.
  */
  const near = (x) => l60 >= LEFT_BAND[0] && l60 <= LEFT_BAND[1] && Math.abs(x / l60 - 1) <= RATE_TOL;
  owedCheck('relax', `the oil packed past full relaxes in real seconds: the share left after ${RELAX_SECONDS} s is the same at 30 steps a second and at 384² as at 256²/60, within ${RATE_TOL * 100}%`,
    near(l30) && near(l384),
    `left ${(l60 * 100).toFixed(2)}% at 256²/60 (inside ${LEFT_BAND.map((v) => v * 100).join(' to ')}%), ${(l30 * 100).toFixed(2)}% at 30, ${(l384 * 100).toFixed(2)}% at 384²`);

  const acidDrift = Math.max(...acids.map((a) => Math.abs(a.b.m / a.a.m - 1)));
  const oilDrift = Math.max(...relaxes.map((a) => Math.abs(a.b.c / a.a.c - 1)));
  check('the acid and the oil are kept: Σa within 0.5%, Σc within 0.1%', acidDrift < 5e-3 && oilDrift < 1e-3,
    `largest drift: acid ${(acidDrift * 100).toFixed(3)}%, oil ${(oilDrift * 100).toFixed(4)}%`);
} finally {
  await close();
}
const failed = checks.filter((x) => !x).length;
console.log(`\n${checks.length - failed}/${checks.length} checks passed`);
process.exit(failed ? 1 : 0);

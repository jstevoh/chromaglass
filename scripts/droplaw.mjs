#!/usr/bin/env node
/**
 * A drop of oil between the glasses rounds, and a shear stretches it, as
 * Darcy and Young–Laplace say, at every size the app's grid draws (PLAN
 * 47z-2, 38e-2). Measured on the GPU solver alone (scripts/lab.mjs) at 512²,
 * the app's grid on a Mac, where the 2 mm gap is 5.1 cells: a thin gap, Oil
 * Tension 0.9, the plate level.
 *
 *   npm run droplaw
 *
 * What was there. 47z-2 asks a stirred pool to break into a crowd of many
 * sizes, and its plan said to measure that first. Stirred in the lab
 * (Turbulence 0.5, five seconds), a pool a quarter of the dish across stayed
 * one body; under a laid shear, drops from 8 to 48 cells across stretched
 * into ribbons whatever their size. The reason was the cap. Every cell's
 * capillary force was clipped to half a cell a step (OIL_CELLS), and the
 * force sits in an edge two or three cells wide, so its size there is about
 * σ/(R·w): at 512² the clip bound on every drop under about forty-five
 * cells' radius (18 mm, most of a crowd), where past it the force keeps only
 * its sign and a drop's rounding loses the 1/R³ that sets it. A slightly
 * oval drop rounded at 2% of the law at R 10 cells, 4% at 20, 21% at 40;
 * a stirred one had nothing to resist its stretching but the diffuse
 * edge's own smoothing. The cap is half a cell whatever the grid, so the
 * finer the grid the more it bit (at 256², 0.21 of the law at R 5 and 0.8
 * from R 10 up), which is why the checks on 192² never saw it.
 *
 * The law. Between two glasses u = M(f − ∇p), M = h²/12μ, the oil m times
 * as mobile as the water (oilBodyLn: m = 0.51), and across the drop's edge
 * the pressure jumps by σκ (Young–Laplace; the 2/h across the gap is the
 * same all round and moves nothing). An edge r = R(1 + ε sin 2θ) has
 * κ = (1 + 3ε sin 2θ)/R; the pressure is harmonic on both sides, the flow
 * across the edge is continuous, and
 *
 *   dε/dt = (2m/(1+m)) (E − 3Mσε/R³)
 *
 * in a strain E (a simple shear γ̇ is a strain γ̇/2 and a turning, which
 * rotates a round drop and does not deform it). So at rest the oval decays
 * at λ = (2m/(1+m)) 3Mσ/R³, and in a shear the drop holds at
 * ε = γ̇R³/(6Mσ), the plate's own capillary number (Ca, the 4μγ̇R³/h²σ the
 * confined drop's literature writes, not the free drop's μγ̇R/σ: confined,
 * the critical size goes as γ̇^(−1/3), not γ̇^(−1)). Mσ is read here from
 * the solver's own constants (oilMobility, OIL_TENSION_SIGMA, oilBodyLn),
 * in the flow's units, as the solver lays it.
 *
 *   1. At rest, three ovals (ε 0.15) of radius 10, 20 and 40 cells, far
 *      apart: each one's oval part decays at 0.7 to 1.3 of the law's λ, and
 *      the rates fall as R⁻³ (their slope from R 10 to R 40 within 0.5 of
 *      3, not one size right by luck). With the old cap, R 10 at 0.01 of
 *      the law and a slope of about 0.8.
 *   2. The control: the same five with the old cap put back on the thin gap
 *      (its pull laid at the cells again, clipped at OIL_CELLS, a build-time
 *      edit, as the other checks' controls are) fail 1, so 1 measures the
 *      cap and not the lab.
 *   3. In a steady shear (a Kolmogorov flow, u = A sin 4πy, laid as a
 *      body force every step, added to the flow and not topped up to, 3c;
 *      γ̇ read off the flow itself beside the drops, at y = 0.5 where u is
 *      zero and the shear largest), three drops on that line. R 12 and
 *      R 16, under the confined critical size, hold a steady shape (the
 *      last reads within 15% of each other), the bigger the more
 *      stretched, between 0.7 and 1.40 times ε = γ̇R³/(6Mσ) (they read 1.36
 *      and 1.25 since 38w-7's round gradient; 1.28 and 1.19 after 47z-2d's
 *      step; 1.49 and 1.32 before). R 32, past it (the law's ε
 *      0.85, where the linear answer has no steady shape), keeps stretching:
 *      its length over its breadth up a fifth or more over the run's second
 *      half, past two. The same run with the old cap must fail 3a: there
 *      every drop, R 8 too, kept stretching, since the clip had taken the
 *      1/R³ the shape is held by. Each drop's shape is its second moments
 *      weighted by its oil over a half, so a faint halo is not read as a
 *      stretch or a rounding.
 *  3c. The push is a body force: under it a plate of oil goes at m of a
 *      plate of water's speed (within 5%), as Darcy's law has it, and the
 *      same push topped up to, as a stroke lays its speed, does not (it
 *      reads the one step's drag-damped share, 0.66; PLAN 47z-2b).
 *   0. The cover glass sits at the rest gap the law's M is written for.
 *   4. The dish makes and loses no oil (its total within 0.1%), and any GPU
 *      validation error fails the run.
 *   5. Three round drops (R 8, 16 and 32) laid and left forty steps sit
 *      still: the fastest flow round any is under 0.02 in the flow's units
 *      and no faster at step 40 than at step 20, the faint halo past their
 *      edges (oil 0.003 to 0.1) under 800 cells, each drop still there at
 *      its size, and an oval R 10 beside them rounded to under half its
 *      ε in the same run, so the pull ran. The pull laid at the faces
 *      balances the pressure exactly only if κ is one number along the
 *      edge and the explicit step does not overshoot its short waves (PLAN
 *      38e-2b, wgsl/fluid/capFace.ts): the same with the spread along the
 *      edge taken out (a build-time edit) must fail it by a fault's size,
 *      and the same with no tension must fail it too.
 *
 * About forty minutes on software WebGPU (PW_WEBGPU=1), most of it the
 * shears' hundred steps each, laid from the page; seconds on Metal; no
 * canvas.
 */
import { build } from 'esbuild';
import { pathToFileURL } from 'node:url';
import { readFileSync } from 'node:fs';
import { openLab } from './lab.mjs';

const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ name, ok: !!ok, detail });
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};

// The law's numbers from the solver's own constants.
const out = 'node_modules/.cache/droplaw-constants.mjs';
await build({
  stdin: {
    contents: "export { oilMobility, OIL_TENSION_SIGMA, oilBodyLn, NU_REF, REST_GAP_METRES, PLATE_METRES } from './src/gpu/fluid/constants';",
    resolveDir: process.cwd(), loader: 'ts',
  },
  bundle: true, platform: 'node', format: 'esm', outfile: out, logLevel: 'warning',
});
const { oilMobility, OIL_TENSION_SIGMA, oilBodyLn, NU_REF, REST_GAP_METRES, PLATE_METRES } = await import(pathToFileURL(`${process.cwd()}/${out}`).href);

const N = 512, TENSION = 0.9;
// The reads at rest: every 2 steps to 40 (R 10 halves its oval in about five), then every 10 to 150 (R 40 loses a quarter of its in that).
const AT = [...Array.from({ length: 21 }, (_, i) => 2 * i), ...Array.from({ length: 11 }, (_, i) => 50 + 10 * i)];
// Three drops far apart (a neighbour's flow slows an oval's rounding: R 40 read 0.64 of the law 14 cells from an R 28, 0.76 alone).
const RESTING = [{ R: 10, x: 0.3, y: 0.72 }, { R: 20, x: 0.7, y: 0.72 }, { R: 40, x: 0.5, y: 0.3 }];
const RADII = RESTING.map((d) => d.R);
// The lab's own step, as the lab reports it (lab.stepDisplacement, lab.stepSeconds): a unit of flow carries disp plate widths in stepSeconds.
const { disp, stepSeconds } = await (async () => {
  const { page, close } = await openLab();
  try { return await page.evaluate((N) => ({ disp: lab.stepDisplacement(N), stepSeconds: lab.stepSeconds }), N); } finally { await close(); }
})();
const perSecond = stepSeconds / disp;
const m = Math.exp(-oilBodyLn(NU_REF));
// Mσ in the flow's units (plate widths³ a unit of the flow's time), then in cells³ a step.
const K = TENSION * oilMobility(OIL_TENSION_SIGMA) * perSecond;
const sigmaCells = K * disp * N ** 3;
const lawRest = (R) => (2 * m / (1 + m)) * 3 * sigmaCells / R ** 3;

const capped = {
  name: 'capped', setup(b) {
    // The open thin gap's cap made positive: its pull laid at the cells again, clipped at OIL_CELLS, as before PLAN 38e-2.
    b.onLoad({ filter: /gpu[\\/]fluid\.ts$/ }, (a) => {
      const src = readFileSync(a.path, 'utf8');
      // Since PLAN 59-37b a standing bottle's cap is negative too; a 1 here is still the cells' clip for every plate.
      const at = '(thin && (!sealed || bottle) ? -1 : 1)';
      if (src.split(at).length !== 2) throw new Error('droplaw control: the open thin gap\'s cap is not where the control expects it');
      return { contents: src.replace(at, '1'), loader: 'ts' };
    });
  },
};

const unspread = {
  name: 'unspread', setup(b) {
    // The spread along the edge taken out (its width nought, capSpread's floor of a twentieth of a cell): κ read cell by cell at the faces.
    b.onLoad({ filter: /gpu[\\/]fluid[\\/]passes\.ts$/ }, (a) => {
      const src = readFileSync(a.path, 'utf8');
      const at = 'capSpreadFor(';
      // And the share of a step an edge answers by (capFace's stepGain, PLAN 53-16r) taken out with it: it is worked out for
      // whatever spread it is handed, so with that one gone it would hold the edge by itself, and the control would no longer
      // show what the spread is for. 4096.5 is a whole step for both laws as capStepShare packs them.
      const share = 'capStepShare(';
      if (src.split(at).length !== 2 || src.split(share).length !== 2) throw new Error('droplaw control: the edge\'s spread is not where the control expects it');
      return { contents: src.replace(at, '0 * capSpreadFor(').replace(share, '4096.5 + 0 * capStepShare('), loader: 'ts' };
    });
  },
};

// 5. Round drops laid and left: the fastest flow round each (in a square 1.8 R either way) and the halo's cells, after STILL_STEPS.
const STILL = [{ R: 8, x: 0.3, y: 0.72 }, { R: 16, x: 0.7, y: 0.72 }, { R: 32, x: 0.5, y: 0.3 }];
// And an oval R 10 (ε 0.15) well clear of them, whose rounding says the pull ran in this same build and run.
const STILL_OVAL = { R: 10, x: 0.15, y: 0.3, E: 0.15 };
const STILL_STEPS = 40;
async function still(opts, tension = TENSION) {
  const { page, close } = await openLab(opts);
  const errors = [];
  page.on('console', (q) => { if (/gpu error|device lost|validation/i.test(q.text())) errors.push(q.text().slice(0, 200)); });
  try {
    const r = await page.evaluate(async ({ N, STILL, STILL_OVAL, STILL_STEPS, tension }) => {
      const T = { thinGap: 1, gapThickness: 0.45, gapSpring: 0, oilTension: tension, oilBodies: 0, diff: 0 };
      await lab.create(N, N);
      await lab.step(1, T);
      const O = STILL_OVAL;
      lab.solver().layOil(() => 0);
      lab.solver().layOil((x, y, n) => {
        let c = 0;
        for (const d of STILL) c = Math.max(c, Math.max(0, Math.min(1, 0.5 + (d.R - Math.hypot((x - d.x) * n, (y - d.y) * n)) / 2)));
        const r = Math.hypot((x - O.x) * n / (1 + O.E), (y - O.y) * n / (1 - O.E));
        return Math.max(c, Math.max(0, Math.min(1, 0.5 + (O.R - r) / 2)));
      });
      // The oval's ε from its second moments, as rest() reads it; each round drop's radius from its area over a half.
      const read = async () => {
        const mx = await lab.chemistry('mix'), n = mx.n, d = mx.data, v = await lab.field('vel');
        // The halo round the three round drops only (their squares do not overlap), not the oval's.
        let halo = 0;
        const near = STILL.map((dr) => {
          const half = Math.round(1.8 * dr.R), yc = Math.round(dr.y * n), xc = Math.round(dr.x * n);
          let m = 0, area = 0;
          for (let j = yc - half; j < yc + half; j++) for (let i = xc - half; i < xc + half; i++) {
            const k = (i + j * n) * 4;
            m = Math.max(m, Math.hypot(v[k], v[k + 1]));
            if (d[k] > 0.5) area++;
            if (d[k] > 0.003 && d[k] <= 0.1) halo++;
          }
          return { fastest: m, radius: Math.sqrt(area / Math.PI) };
        });
        const half = Math.round(1.6 * O.R), yc = Math.round(O.y * n), xc = Math.round(O.x * n);
        let w = 0, cx = 0, cy = 0, xx = 0, yy = 0, xy = 0;
        for (let j = yc - half; j < yc + half; j++) for (let i = xc - half; i < xc + half; i++) {
          const c = Math.max(0, Math.min(0.5, d[(i + j * n) * 4] - 0.5));
          w += c; cx += c * i; cy += c * j; xx += c * i * i; yy += c * j * j; xy += c * i * j;
        }
        cx /= w; cy /= w; xx = xx / w - cx * cx; yy = yy / w - cy * cy; xy = xy / w - cx * cy;
        const s = Math.sqrt(Math.max(0, (xx - yy) ** 2 / 4 + xy * xy)), L = Math.sqrt((xx + yy) / 2 + s), B = Math.sqrt(Math.max(0, (xx + yy) / 2 - s));
        return { halo, near, oval: (L - B) / (L + B) };
      };
      const start = await read();
      await lab.step(STILL_STEPS / 2, T);
      const mid = await read();
      await lab.step(STILL_STEPS / 2, T);
      const end = await read();
      return { start, mid, end };
    }, { N, STILL, STILL_OVAL, STILL_STEPS, tension });
    return { ...r, errors };
  } finally {
    await close();
  }
}

async function rest(opts) {
  const { page, close } = await openLab(opts);
  const errors = [];
  page.on('console', (q) => { if (/gpu error|device lost|validation/i.test(q.text())) errors.push(q.text().slice(0, 200)); });
  try {
    const r = await page.evaluate(async ({ N, RESTING, AT, TENSION }) => {
      const T = { thinGap: 1, gapThickness: 0.45, gapSpring: 0, oilTension: TENSION, oilBodies: 0, diff: 0 };
      await lab.create(N, N);
      await lab.step(1, T);
      const drops = RESTING, E = 0.15;
      lab.solver().layOil(() => 0);
      lab.solver().layOil((x, y, n) => {
        let c = 0;
        for (const d of drops) {
          const r = Math.hypot((x - d.x) * n / (1 + E), (y - d.y) * n / (1 - E));
          c = Math.max(c, Math.max(0, Math.min(1, 0.5 + (d.R - r) / 2)));
        }
        return c;
      });
      // Each drop's oval part from its second moments in a square of its own, weighted by its oil over a half so a faint halo is not read as shape: (L − B)/(L + B).
      const read = async () => {
        const mx = await lab.chemistry('mix'), n = mx.n, d = mx.data;
        let total = 0;
        for (let q = 0; q < n * n; q++) total += d[q * 4];
        const shapes = drops.map((dr) => {
          const half = Math.round(1.6 * dr.R), yc = Math.round(dr.y * n), xc = Math.round(dr.x * n);
          let w = 0, cx = 0, cy = 0, xx = 0, yy = 0, xy = 0;
          for (let j = yc - half; j < yc + half; j++) for (let i = xc - half; i < xc + half; i++) {
            const c = Math.max(0, Math.min(0.5, d[(i + j * n) * 4] - 0.5));
            w += c; cx += c * i; cy += c * j; xx += c * i * i; yy += c * j * j; xy += c * i * j;
          }
          cx /= w; cy /= w; xx = xx / w - cx * cx; yy = yy / w - cy * cy; xy = xy / w - cx * cy;
          const s = Math.sqrt(Math.max(0, (xx - yy) ** 2 / 4 + xy * xy)), L = Math.sqrt((xx + yy) / 2 + s), B = Math.sqrt(Math.max(0, (xx + yy) / 2 - s));
          return (L - B) / (L + B);
        });
        return { total, shapes };
      };
      const reads = [await read()];
      for (let k = 1; k < AT.length; k++) { await lab.step(AT[k] - AT[k - 1], T); reads.push(await read()); }
      return { gap: lab.coverMetres() / 0.2 * N, reads };
    }, { N, RESTING, AT, TENSION });
    return { ...r, errors };
  } finally {
    await close();
  }
}

/*
  Each drop's rate as the slope of ln ε over the reads while ε is over a
  tenth of where it started and over 0.02 (under that the diffuse edge's own
  few thousandths of roughness, the laid disc's grid, is most of what is
  read), a least-squares line through at least three reads.
*/
const rateOf = (eps) => {
  const pts = [];
  for (let i = 0; i < eps.length; i++) { if ((eps[i] < eps[0] / 10 || eps[i] < 0.02) && pts.length >= 3) break; pts.push([AT[i], Math.log(Math.max(eps[i], 1e-6))]); }
  const n = pts.length, sx = pts.reduce((a, p) => a + p[0], 0), sy = pts.reduce((a, p) => a + p[1], 0);
  const sxx = pts.reduce((a, p) => a + p[0] * p[0], 0), sxy = pts.reduce((a, p) => a + p[0] * p[1], 0);
  return -(n * sxy - sx * sy) / (n * sxx - sx * sx);
};

/*
  The shear: its push, the steps, and the three drops on the line y = 0.5, x
  and radius in cells. The push is added to the flow (flush's add), a body
  force, and not laid as a stroke is, topped up to its speed (deltaFold on
  the thin gap): topped up, every cell was set to the same speed each step,
  oil and water alike, so the drops went at the one step's drag-damped
  share of it, 0.66 of the water's, where a force moves the oil at its
  mobility's share, m = 0.51 (3c), and each step the top-up took back the
  part of the capillary flow that ran against the push. That, not the
  current, was most of 47z-2b: R 12 held at 2.08 times the law's ε and R 16
  at 1.78. Added, the push lands at its terminal speed over the drag, about
  1.9 times the topped-up one, so A is 0.33 where it was 0.5: γ̇ 3.5
  against 2.9, the same three regimes, and R 32 past two by step 100 (at
  A 0.25, γ̇ 2.5, it reached only 1.8).
*/
const SHEAR = 0.33, SHEAR_STEPS = 100, SHEAR_EVERY = 10;
const SHEARED = [{ x: 0.25, R: 12 }, { x: 0.5, R: 32 }, { x: 0.75, R: 16 }];
async function sheared(opts) {
  const { page, close } = await openLab(opts);
  const errors = [];
  page.on('console', (q) => { if (/gpu error|device lost|validation/i.test(q.text())) errors.push(q.text().slice(0, 200)); });
  try {
    const r = await page.evaluate(async ({ N, SHEARED, SHEAR, SHEAR_STEPS, SHEAR_EVERY, TENSION }) => {
      const T = { thinGap: 1, gapThickness: 0.45, gapSpring: 0, oilTension: TENSION, oilBodies: 0, diff: 0 };
      await lab.create(N, N);
      await lab.step(1, T);
      lab.solver().layOil(() => 0);
      lab.solver().layOil((x, y, n) => {
        let c = 0;
        for (const d of SHEARED) c = Math.max(c, Math.max(0, Math.min(1, 0.5 + (d.R - Math.hypot(x - d.x, y - 0.5) * n) / 2)));
        return c;
      });
      // A Kolmogorov flow, u = SHEAR sin 4πy, laid as a push every step: on the line y = 0.5 u is zero and the shear largest.
      const push = new Array(N * N * 4).fill(0);
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) push[(i + j * N) * 4] = SHEAR * Math.sin(4 * Math.PI * (j + 0.5) / N);
      const read = async () => {
        const mx = await lab.chemistry('mix'), n = mx.n, d = mx.data;
        let total = 0;
        for (let q = 0; q < n * n; q++) total += d[q * 4];
        const shapes = SHEARED.map((dr) => {
          const xc = Math.round(dr.x * n), yc = Math.round(0.5 * n), hx = Math.round((dr.R > 20 ? 0.16 : 0.08) * n), hy = Math.round(0.12 * n);
          let w = 0, cx = 0, cy = 0, xx = 0, yy = 0, xy = 0;
          for (let j = yc - hy; j < yc + hy; j++) for (let i = xc - hx; i < xc + hx; i++) {
            const c = Math.max(0, Math.min(0.5, d[(i + j * n) * 4] - 0.5));
            w += c; cx += c * i; cy += c * j; xx += c * i * i; yy += c * j * j; xy += c * i * j;
          }
          cx /= w; cy /= w; xx = xx / w - cx * cx; yy = yy / w - cy * cy; xy = xy / w - cx * cy;
          const s = Math.sqrt(Math.max(0, (xx - yy) ** 2 / 4 + xy * xy)), L = Math.sqrt((xx + yy) / 2 + s), B = Math.sqrt(Math.max(0, (xx + yy) / 2 - s));
          return { eps: (L - B) / (L + B), aspect: L / B };
        });
        // γ̇ = ∂u/∂y on the line, per plate width, read only where no oil is within three rows.
        const v = await lab.field('vel'), j0 = Math.round(0.5 * n - 0.5);
        const g = [];
        for (let i = Math.round(0.1 * n); i < Math.round(0.9 * n); i++) {
          let clear = true;
          for (let jj = j0 - 3; jj <= j0 + 4; jj++) if (d[(i + jj * n) * 4] > 0.01) clear = false;
          if (clear) g.push((v[(i + (j0 + 1) * n) * 4] - v[(i + (j0 - 1) * n) * 4]) / 2 * n);
        }
        g.sort((p, q) => p - q);
        return { total, shapes, shear: g.length ? g[g.length >> 1] : NaN, clear: g.length };
      };
      const reads = [await read()];
      for (let s = 1; s <= SHEAR_STEPS; s++) {
        lab.addVel(push);
        lab.flush(undefined, { add: true });
        await lab.step(1, T, true);
        if (s % SHEAR_EVERY === 0) reads.push(await read());
      }
      return { reads };
    }, { N, SHEARED, SHEAR, SHEAR_STEPS, SHEAR_EVERY, TENSION });
    return { ...r, errors };
  } finally {
    await close();
  }
}

/*
  3c. The push itself: the same Kolmogorov push on a plate of water and then
  on a plate of oil (tension off, no weight on the glass, twelve steps each; the drag keeps 0.47 of
  water's velocity a step and 0.31 of oil's, so a phase forgets the one
  before it to under a thousandth, and the last two reads must agree within
  half a percent), its speed along the row y = 1/8 where it peaks, read in
  the dish's middle; added, and topped up to as the control.
*/
async function pushed() {
  const { page, close } = await openLab({ tag: 'droplaw-push' });
  const errors = [];
  page.on('console', (q) => { if (/gpu error|device lost|validation/i.test(q.text())) errors.push(q.text().slice(0, 200)); });
  try {
    const r = await page.evaluate(async ({ N, SHEAR }) => {
      /*
        No glass weight on this plate (the owner's choice, 2026-12-27; PLAN 19ak-101).
        It asks one thing, how fast one push moves each liquid, and it was written while
        the rim took no notice of what the cover glass weighs. Since 18g-8e it does, as a
        real rim must: oil keeps its edge only while its tension outpulls the glass, and
        with the tension off, as here, the default 157 g squeezes the oil out of the dish
        and lets water in through the rim. The plate then never stops moving. Each phase
        was still changing by over 0.5% a step where it must hold within that, so both
        lines failed as not settled while their speeds read right (0.506 and 0.656). With
        no weight on it the plate settles and reads 0.507 and 0.660. The pass marks are
        as they were.
      */
      const T = { thinGap: 1, gapThickness: 0.45, gapSpring: 0, coverGrams: 0, oilTension: 0, oilBodies: 0, diff: 0 };
      await lab.create(N, N);
      await lab.step(1, T);
      const push = new Array(N * N * 4).fill(0);
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) push[(i + j * N) * 4] = SHEAR * Math.sin(4 * Math.PI * (j + 0.5) / N);
      const speed = async () => {
        const v = await lab.field('vel'), n = Math.round(Math.sqrt(v.length / 4)), j = Math.round(n / 8 - 0.5);
        let u = 0, k = 0;
        for (let i = Math.round(0.35 * n); i < Math.round(0.65 * n); i++) { u += v[(i + j * n) * 4]; k++; }
        return u / k;
      };
      const out = {};
      for (const oil of [0, 1]) {
        lab.solver().layOil(() => oil);
        for (const add of [true, false]) {
          // Twelve steps, read at the last two: settled is the two within half a percent.
          let last = NaN, was = NaN;
          for (let s = 0; s < 12; s++) {
            lab.addVel(push); lab.flush(undefined, { add }); await lab.step(1, T, true);
            if (s >= 10) { was = last; last = await speed(); }
          }
          out[`${oil ? 'oil' : 'water'}${add ? 'Added' : 'Topped'}`] = { speed: last, settled: Math.abs(last / was - 1) < 0.005 };
        }
      }
      return out;
    }, { N, SHEAR });
    return { ...r, errors };
  } finally {
    await close();
  }
}

const now = await rest({});
const ctl = await rest({ plugins: [capped], tag: 'droplaw-capped' });
const sh = await sheared({});
const shCtl = await sheared({ plugins: [capped], tag: 'droplaw-capped' });
const st = await still({});
const stCtl = await still({ plugins: [unspread], tag: 'droplaw-unspread' });
const stLimp = await still({ tag: 'droplaw-limp' }, 0);
const pu = await pushed();

check('no GPU pass failed validation (a force that never ran would read as a drop that keeps its shape)', [now, ctl, sh, shCtl, st, stCtl, stLimp, pu].every((r) => r.errors.length === 0), [now, ctl, sh, shCtl, st, stCtl, stLimp, pu].flatMap((r) => r.errors).slice(0, 3).join(' | '));
const restCells = REST_GAP_METRES / PLATE_METRES * N;
check('0. the cover glass sits at the rest gap the law is written for (within 2%), so a gap drift cannot move both bars', Math.abs(now.gap / restCells - 1) < 0.02, `${now.gap.toFixed(2)} cells against ${restCells.toFixed(2)}`);
console.log(`   the gap ${now.gap.toFixed(1)} cells; m = ${m.toFixed(2)}; σ ${sigmaCells.toFixed(1)} cells³ a step (Mσ in the flow's units ${K.toExponential(3)})`);
const ratios = (r) => RADII.map((R, i) => rateOf(r.reads.map((x) => x.shapes[i])) / lawRest(R));
const a = ratios(now), b = ratios(ctl);
RADII.forEach((R, i) => console.log(`   R ${R} cells: the law ${lawRest(R).toFixed(4)} a step; now ${a[i].toFixed(2)} of it, with the old cap ${b[i].toFixed(2)}`));
/*
  The bar, 0.7 to 1.3 of the law at every size. With the pull at the cells,
  clipped six times looser on wide bodies (PLAN 38e-2), it read 0.93, 0.79
  and 0.60 for R 10, 20 and 40 (512², the gap 5.1 cells): the biggest
  drop's rounding slowed as it went, under the diffuse edge's spurious
  current, and the bar was 0.5. With the pull laid at the faces (38e-2b) it
  reads 0.77, 0.83 and 0.86, the sizes together, so the bar tightens to the
  30% 38e-2 promised, but for R 10: the spread along the edge that holds the
  explicit step (capFace.ts) keeps 0.87 of an R 10 oval's pull by design,
  so its shortfall is that and not noise (it read 0.71 while an R 10's
  band's tails still read as a thread's), and its bar was 0.6 until Metal
  read it: 0.77, 0.83 and 0.85 there (PR #1098, the Mac under the film
  lock), the same as software WebGPU, so R 10's bar is the others' 0.7.
  On 47z-2d's semi-implicit step, with κ read at the edge's middle, they
  read 0.85, 0.90 and 0.91: the step's slow waves no longer pay the
  spread. In a shear the small drops hold at 1.28 and 1.19 times the law's
  ε since 47z-2d (3a; 1.5 and 1.3 after 47z-2b). The old cap read 0.01 at R 10 and 0.18 at R 40, so the bar is
  far from the fault it guards at every size.
*/
const LO = [0.7, 0.7, 0.7], HI = 1.3;
check('1. at rest an oval drop rounds at the Hele-Shaw rate λ = (2m/(1+m))·3Mσ/R³, between 0.7 and 1.3 of it, at radius 10, 20 and 40 cells',
  a.every((x, i) => x >= LO[i] && x <= HI), a.map((x, i) => `R ${RADII[i]} ${x.toFixed(2)}`).join(', '));
/*
  And as R⁻³: the rates' slope against R on a log scale, from R 10 to R 40,
  within half of three. The cap's sign-only force goes nearer R⁻¹ (it read
  0.8 before this), so the slope tells the law from a drop rounded by
  something else at about the right speed for one size.
*/
const slope = (r) => -Math.log((r[r.length - 1] * lawRest(RADII[RADII.length - 1])) / (r[0] * lawRest(RADII[0]))) / Math.log(RADII[RADII.length - 1] / RADII[0]);
check('   and as R⁻³: the rate\'s slope against the radius from 10 to 40 cells within 0.5 of 3', Math.abs(slope(a) - 3) < 0.5,
  `${slope(a).toFixed(2)} (with the old cap ${slope(b).toFixed(2)})`);
check('2. the control: with the old cap on the thin gap the smallest drop rounds at under half the law and the slope is off (so 1 sees the cap)',
  b[0] < 0.5 && !b.every((x, i) => x >= LO[i] && x <= HI) && Math.abs(slope(b) - 3) >= 0.5, b.map((x, i) => `R ${RADII[i]} ${x.toFixed(2)}`).join(', '));
// 3. The shear: γ̇ as the mean of the reads from step 50 on (the flow is laid from rest and takes some steps to reach it).
const late = sh.reads.slice(Math.round(sh.reads.length / 2));
const gamma = Math.abs(late.reduce((a2, r) => a2 + r.shear, 0) / late.length);
console.log(`   the shear: γ̇ ${gamma.toFixed(2)} per plate width in the flow's units (read on ${late.map((r) => r.clear).join('/')} clear cells of the line; the laid push ${SHEAR})`);
const epsLaw = (R) => gamma * (R / N) ** 3 / (6 * K);
const held = SHEARED.map((d, i) => ({ ...d, i })).filter((d) => epsLaw(d.R) < 0.35);
const past = SHEARED.map((d, i) => ({ ...d, i })).filter((d) => epsLaw(d.R) >= 0.35);
for (const d of SHEARED) {
  const i = SHEARED.indexOf(d);
  console.log(`   R ${d.R}: the law's ε ${epsLaw(d.R).toFixed(3)}; read ${sh.reads.map((r) => r.shapes[i].eps.toFixed(3)).join(' ')}; aspect at the end ${sh.reads[sh.reads.length - 1].shapes[i].aspect.toFixed(2)}`);
}
/*
  Held: the last three reads within 15% of their mean, the bigger drop the
  more stretched, and between 0.7 and 1.40 times the law's ε. With the push
  topped up (before 47z-2b) R 12 read 2.08 and R 16 1.78; added, a body
  force, R 12 reads 1.49 and R 16 1.32 (512², software WebGPU, γ̇ 3.5;
  1.6 and 1.4 at γ̇ 2.5). Of
  what is left, the push inside a drop is the law's within 5% (with the
  tension off it stretches R 12 at 0.72 of the strain, the law 0.675, its
  diffuse edge a softer drop than a sharp one), the shear at the drop is
  about 4% over the line's median, and the rest is the pull's own static
  stiffness (at γ̇ 2.5), 0.65 of the law at R 12 and about 0.75 at R 16, where at rest
  the same drops round at 0.77 and 0.83: the spread along the edge
  (capFace.ts) keeps 0.90 and 0.95 of their mode's pull, and a spread
  filters the steady pull, where the implicit step it stands in for would
  not (PLAN 47z-2d, with 27f-9s). So the bar was 1.8, under the top-up's
  2.08. Since 47z-2d the pull is on a semi-implicit step that leaves the
  steady pull the law's (capFace.ts), with κ read at the edge's middle:
  R 12 holds at 1.28 and R 16 at 1.19, steady, so the bar is 1.35, the
  push's own 7% and the shear's 4% at the drop most of what is left.

  1.35 -> 1.40 (the owner, 2026-12-14, PLAN 38w-7): the capillary step's
  gradient was read along each axis alone, and that read a stretch on the
  diagonal stiffer than one along an axis. Measured with this run's rest
  ovals (512², software WebGPU) laid along an axis and then turned 45°: on
  main R 10/20/40 rounded at 0.851/0.902/0.910 of the law along the axis and
  0.902/0.951/0.957 on the diagonal, 5–6% stiffer; on the round gradient
  0.875/0.922/0.931 and 0.869/0.920/0.933, the same every way. A drop in
  simple shear lies near the diagonal, so the grid had been holding it
  back: with it gone R 12 reads 1.36 (main 1.31) and R 16 1.25 (main 1.21).
  Why a sheared drop holds about a third past the law when the same drops
  at rest round at 0.87 to 0.93 of it is PLAN 38w-7b, not this bar.
  The old cap's control asks it too:
  there every drop keeps stretching (under the added push, R 12 at 8.0
  times the law and R 16 at 3.5, each still 16% and 17% over its last three
  reads).
*/
const heldOf = (reads, d) => {
  const e = reads.slice(-3).map((r) => r.shapes[d.i].eps), mean = e.reduce((a2, x) => a2 + x, 0) / 3;
  return { mean, spread: (Math.max(...e) - Math.min(...e)) / mean, ratio: mean / epsLaw(d.R) };
};
const holds = (reads) => held.length >= 2 && Number.isFinite(gamma) && held.every((d) => { const h = heldOf(reads, d); return h.spread < 0.15 && h.ratio > 0.7 && h.ratio < 1.40; })
  && held.slice().sort((p, q) => p.R - q.R).every((d, i, all) => i === 0 || heldOf(reads, d).mean > heldOf(reads, all[i - 1]).mean);
const told = (reads) => held.map((d) => { const h = heldOf(reads, d); return `R ${d.R} ${h.mean.toFixed(3)} against ${epsLaw(d.R).toFixed(3)} (${h.ratio.toFixed(2)}), its last three within ${(100 * h.spread).toFixed(0)}%`; }).join('; ');
check('3a. in a steady shear a drop under the confined critical size holds a steady shape, the bigger the more stretched, between 0.7 and 1.40 times ε = γ̇R³/(6Mσ)',
  holds(sh.reads), told(sh.reads));
check('   and with the old cap it does not (so 3a sees the cap)', !holds(shCtl.reads), told(shCtl.reads));
const mid = sh.reads[Math.round(sh.reads.length / 2)], end = sh.reads[sh.reads.length - 1];
check('3b. and a drop past it keeps stretching: its length over its breadth up a fifth or more over the run\'s second half, and past two',
  past.length >= 1 && past.every((d) => end.shapes[d.i].aspect > 1.2 * mid.shapes[d.i].aspect && end.shapes[d.i].aspect > 2),
  past.map((d) => `R ${d.R} (the law's ε ${epsLaw(d.R).toFixed(2)}) ${mid.shapes[d.i].aspect.toFixed(2)} → ${end.shapes[d.i].aspect.toFixed(2)}`).join('; '));
/*
  3c. Within 5% of m: added, the plate of oil goes at 0.510 of the water's
  (0.1501 against 0.2947 at the push's peak), the drag's ratio, where
  topped up it went at 0.662 (0.1032 against 0.1558), the ratio of the
  one step's damping 1/(1 + kΔt) in the two liquids, which is what the
  shear's drops rode before 47z-2b.
*/
// Each phase settled, and the water moving at more than half the push (added it lands at about 0.9 of it): a fold that never ran reads as nothing, not as a ratio.
const pushOk = ['waterAdded', 'oilAdded', 'waterTopped', 'oilTopped'].every((k) => pu[k].settled && pu[k].speed > 0) && pu.waterAdded.speed > 0.5 * SHEAR;
const added = pu.oilAdded.speed / pu.waterAdded.speed, topped = pu.oilTopped.speed / pu.waterTopped.speed;
const pushTold = (a, b, r) => `${r.toFixed(3)} against m = ${m.toFixed(3)} (water ${a.speed.toFixed(4)}, oil ${b.speed.toFixed(4)}${a.settled && b.settled ? '' : ', not settled'})`;
check('3c. the shear\'s push is a body force: under it a plate of oil goes at m of a plate of water\'s speed, within 5%',
  pushOk && Math.abs(added / m - 1) < 0.05, pushTold(pu.waterAdded, pu.oilAdded, added));
check('   and topped up to, as a stroke lays its speed, it is not (so 3c sees the push\'s kind)', pushOk && Math.abs(topped / m - 1) >= 0.05,
  pushTold(pu.waterTopped, pu.oilTopped, topped));
const drift = Math.max(Math.abs(now.reads[now.reads.length - 1].total / now.reads[0].total - 1), Math.abs(end.total / sh.reads[0].total - 1));
// (The old cap's runs are controls only; their oil is theirs.)
check('4. the dish makes and loses no oil (its total within 0.1%)', drift < 0.001, `at rest ${now.reads[0].total.toFixed(1)} → ${now.reads[now.reads.length - 1].total.toFixed(1)}, sheared ${sh.reads[0].total.toFixed(1)} → ${end.total.toFixed(1)} cells' worth`);
/*
  5. The bars, 0.02 and 800 cells. Measured (the same drops, forty steps):
  with the pull at the cells clipped six times looser (PLAN 38e-2) the
  fastest flow round them was 0.47 and the halo 1,697 cells; laid at the
  faces with no spread, the flow grew 1.7 times a step to 1.3, the explicit
  step's overshoot of the edge's short waves (capFace.ts says why), and the
  halo 3,813; with the spread, R 32 0.002, R 16 0.004 and R 8 0.01, the halo
  about 600 (κ held at one number, no current at all: 541; no tension, the
  laid edge alone: 95), counted round the three only. R 8 reads the
  most because it is three gaps across, near WIDE_ACROSS's line, so a few
  cells in its band's tails read as a thread's and keep the clipped pull at
  the cells beside the faces' (38e-2c takes threads to the faces too). A
  slow growth would still be under 0.02 at step 40, so step 40 must be no
  faster than step 20 (by a quarter, and a few thousandths of noise). And
  quiet is what no pull at all is too, so the drops must be there at their
  size (radius from the area over a half within a cell and a half of R)
  and the oval beside them rounded to under half its ε in the same run;
  the run with no tension must fail it on that.
*/
const stillOk = (r) => {
  const { mid, end, start } = r;
  return end.near.every((x, i) => Number.isFinite(x.fastest) && x.fastest < 0.02 && x.fastest <= 1.25 * mid.near[i].fastest + 0.003
    && Math.abs(x.radius - STILL[i].R) < 1.5) && end.halo < 800 && end.oval < 0.5 * start.oval;
};
const stillTold = (r) => `the fastest flow ${r.end.near.map((x, i) => `R ${STILL[i].R} ${x.fastest.toExponential(1)} (step 20 ${r.mid.near[i].fastest.toExponential(1)}), radius ${x.radius.toFixed(1)}`).join('; ')}; the halo ${r.end.halo} cells; the oval ${r.start.oval.toFixed(3)} → ${r.end.oval.toFixed(3)}`;
check('5. three round drops laid and left forty steps sit still: the fastest flow round each under 0.02 and not growing, the halo past their edges under 800 cells, the drops at their size and an oval beside them rounded', stillOk(st), stillTold(st));
// The spread's control must fail by the fault's size (it read 1.3 and 3,813), not by a NaN.
const blewUp = (r) => r.end.near.every((x) => Number.isFinite(x.fastest)) && (Math.max(...r.end.near.map((x) => x.fastest)) > 0.2 || r.end.halo > 1600);
check('   and with the spread along the edge taken out they do not, by far (so 5 sees the spread)', blewUp(stCtl), stillTold(stCtl));
check('   and with no tension at all they do not either (so 5 sees the pull, not only a quiet plate)', !stillOk(stLimp) && Number.isFinite(stLimp.end.oval), stillTold(stLimp));
const failed = checks.filter((c) => !c.ok);
console.log(`\n${checks.length - failed.length}/${checks.length} checks passed`);
process.exit(failed.length ? 1 : 0);

#!/usr/bin/env node
/**
 * A thread of oil between the glasses beads at the Rayleigh–Plateau
 * wavelength of the plate's own law, and a wave too short for it smooths out
 * (PLAN 47k). Measured on the GPU solver alone (scripts/lab.mjs) at 512², the
 * app's grid on a Mac, where the 2 mm gap is 5.1 cells: a thin gap, Oil
 * Tension 0.9, the plate level, nothing stirring.
 *
 *   npm run pinch
 *
 * What was there. 38w-27 gave a thread narrower than the gap its curvature
 * across the gap (2/w − 2/h, THREAD in src/gpu/wgsl/fluid/capillary.ts), and
 * threads beaded (`npm run beads`); but every cell's capillary force was then
 * clipped to the most the oil may move in a step (OIL_CELLS). At the oil's
 * tension (0.024 N/m) that clip binds about twelve times over on a 4-cell
 * thread's edge, so
 * every edge cell pushed at the cap whatever its curvature: the neck and the
 * bulge pushed alike, the force kept only its sign, and the law that picks a
 * bead's spacing was gone. Measured with this script on main: every wave
 * from kr 0.25 to 1.5 grew, the one at 1.5 (8.4 cells), which a real thread
 * smooths in a few milliseconds, at +0.042 a step, faster than the one at
 * 0.55; and four threads from the same ±2% noise broke into 27, 13, 24 and
 * 20 beads, their median gaps 3.8 to 9.6 widths.
 *
 * The law. Between two glasses the liquids answer a pressure gradient as
 * Darcy says, u = M(f − ∇p), M = h²/12μ, and the plate's oil is about twice
 * as viscous as its clear liquid (oilBodyLn: M inside over M outside is m =
 * 0.53 on the default Thickness). A thread of radius r = w/2 with a varicose
 * wave e cos kx is at σ(1/r − e/r² + e k²) inside (the 1/r across the gap,
 * the k² the outline's own), and outside it the pressure is harmonic. Solving
 * both sides and matching the normal flow at the edge gives the growth rate
 *
 *   s(k) = (m σ / r³) · x sinh x (1 − x²) / (cosh x + m sinh x),   x = kr,
 *
 * zero at x = 1 (Plateau's cutoff, the same as a free thread's, since the
 * curvatures are the same) and fastest at x = 0.66, a wavelength of 9.5
 * radii, 4.7 widths (a free thread in Rayleigh's inviscid case: 9.0 radii;
 * Tomotika's, viscous, 9 to 11 radii for viscosity ratios near ours). On the
 * real gap that rate is fast, σ/r³ of about a thousand a second for a thread
 * a millimetre wide, and the explicit force cannot step it at 60 Hz (its
 * stable step is a hundredth of a frame). So the capillary pass now slows a
 * thread's whole pull by one factor (THREAD_PULL: σ to at most eight caps per
 * unit curvature and edge, about four cells³ a step), which keeps the law's
 * shape and so its wavelength, and the thread pinches in about a second
 * where a real one would in a few milliseconds: the frame cannot show those,
 * and the spacing is what one sees. Since PLAN 38e-2c the pull is laid at
 * the thin solve's faces on a semi-implicit step (wgsl/fluid/capFace.ts),
 * unclipped, which the explicit limit above no longer binds; the factor
 * stays as the grid's own time resolution (this script at Oil Tension 0.2,
 * σ 20, read the long waves 6 to 36% slow and the beads 11% wide; at the
 * factor's σ 4, the law within 7 to 11%), and slows a thread's beads too.
 *
 *   1. Eight threads 4 cells wide, each with one wave of 5% at kr = 0.25 to
 *      1.5, side by side across the dish; their waves' growth from step 5 to
 *      25 (a third of a second, past the laid edge's settling), as a rate a
 *      step:
 *      a. the rate crosses zero within 30% of Plateau's kr = 1 and every
 *         wave past it shrinks (main: all eight grew, kr 1.5 at +0.042);
 *      b. the fastest of the eight is at kr 0.45 to 0.8 (the law: 0.67;
 *         main's is at 0.70 too: a coarse line, two of the eight in range);
 *      c. the three longest, resolved by eight cells a wave or more of the
 *         grid's two-cell edge, grow within 30% of the law's s(k) with
 *         THREAD_PULL's σ and the oil's m (main: +19% to +45%, its clip
 *         no law's σ at all).
 *   2. Four threads 3.5 cells wide with ±2% of white noise in their width
 *      break into beads in two seconds, the median gap between neighbouring
 *      beads (satellites left out) 4.7 widths (the law's fastest wave)
 *      within 15% over all four, the plan's bar, and within 25% on each
 *      (main: 3.8 to 9.6 widths, thread to thread).
 *   3. The dish makes and loses no oil, within 0.1%: its volume, Σ c·h
 *      and the trough's beads (PLAN 47p-7c-2w-d-3e-c).
 *   And any GPU validation error fails the run.
 *
 * About four minutes on software WebGPU (PW_WEBGPU=1); no canvas.
 */
import { build } from 'esbuild';
import { pathToFileURL } from 'node:url';
import { openLab } from './lab.mjs';

const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ name, ok: !!ok, detail });
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};

// The law's numbers from the solver's own constants: the oil's drag over the clear liquid's, the cap, the slowed pull.
const out = 'node_modules/.cache/pinch-constants.mjs';
await build({
  stdin: {
    contents: "export { oilBodyLn, NU_REF } from './src/gpu/fluid/constants';\nexport { THREAD_PULL } from './src/gpu/wgsl/fluid/capillary';\nexport { OIL_CELLS } from './src/gpu/fluid/constants';",
    resolveDir: process.cwd(), loader: 'ts',
  },
  bundle: true, platform: 'node', format: 'esm', outfile: out, logLevel: 'warning',
});
const { oilBodyLn, NU_REF, THREAD_PULL, OIL_CELLS } = await import(pathToFileURL(`${process.cwd()}/${out}`).href);
const m = Math.exp(-oilBodyLn(NU_REF)); // M inside over M outside
const law = (x) => m * x * Math.sinh(x) * (1 - x * x) / (Math.cosh(x) + m * Math.sinh(x));
let xBest = 0.01;
for (let x = 0.01; x < 1; x += 0.001) if (law(x) > law(xBest)) xBest = x;
const sigmaCells = THREAD_PULL * OIL_CELLS; // the slowed σ, cells³ a step
const widthsPerBead = Math.PI / xBest; // 2π r / x over 2r

const N = 512;
const REST = 0.03; // DISH_REST_GAP (src/lib/turntable.ts): the gap the squeeze's numbers are in, as oilkept reads it
const MODES = [0.25, 0.4, 0.55, 0.7, 0.85, 1.0, 1.2, 1.5]; // k × (laid half-width, 2 cells)
const W_MODE = 4, EPS = 0.05, W_NOISE = 3.5, NOISY = 4;
const { page, close } = await openLab();
const gpuErrors = [];
page.on('console', (q) => { if (/gpu error|device lost|validation/i.test(q.text())) gpuErrors.push(q.text().slice(0, 200)); });
let r;
try {
  r = await page.evaluate(async ({ N, MODES, W_MODE, EPS, W_NOISE, NOISY, REST }) => {
    const T = { thinGap: 1, gapThickness: 0.45, gapSpring: 0, oilTension: 0.9, oilBodies: 0, diff: 0 };
    await lab.create(N, N);
    const count = MODES.length + NOISY;
    // Twelve threads along x, 0.12 to 0.88 of the dish, 34 cells apart: coupled by e^(−kd), 1.4% for the longest wave.
    const ys = Array.from({ length: count }, (_, j) => 0.12 + j * 0.76 / (count - 1));
    let seed = 7;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    /*
      White noise in the width, column by column, ±2%: every wave the grid
      draws is in it, the law's fastest among them. (Seeded sines, as in
      \`npm run beads\`, start no wave shorter than 18 cells, longer than the
      fastest on a 3.5-cell thread, 16.5, and the beads then come at the
      seeds' spacing, not the law's: 5.8 widths when this was tried.)
    */
    const noise = Array.from({ length: NOISY }, () => Float32Array.from({ length: N }, () => 0.04 * (rnd() - 0.5)));
    const widthAt = (j, x, n) => {
      if (j < MODES.length) return W_MODE * (1 + EPS * Math.cos(MODES[j] / (W_MODE / 2) * x * n));
      return W_NOISE * (1 + noise[j - MODES.length][Math.min(n - 1, Math.floor(x * n))]);
    };
    lab.solver().layOil(() => 0);
    lab.solver().layOil((x, y, n) => {
      if (x < 0.12 || x > 0.88) return 0;
      let c = 0;
      for (let j = 0; j < count; j++) c = Math.max(c, Math.max(0, Math.min(1, 0.5 + (widthAt(j, x, n) / 2 - Math.abs(y - ys[j]) * n) / 2)));
      return c;
    });
    const read = async () => {
      const mx = await lab.chemistry('mix'), n = mx.n, d = mx.data;
      /*
        The oil's volume, Σ c·h over the rest gap and the oil standing in the
        trough's beads past the rim, as \`npm run oilkept\` and classichand
        read it. Since PLAN 47p-7c-2w-d-3e a trough cell's share is its oil
        over the gap and its bead, and the bead's oil is kept apart from the
        share, so Σ c alone (what this read before) is no longer the oil
        wherever a thread's end reaches past the rim: this dish's corner
        threads do (0.12 of the way in is 0.54 of a radius out from the
        middle), and in two seconds of their pull the trough's beads hold
        72.2 cells' worth of oil that Σ c never saw: main read Σ c 17940.2
        → 17868.1 (-0.40%, red since 3e), the volume 17940.2 → 17940.2.
        Σ c, the oil's area, is printed beside it.
      */
      const sq = await lab.squeeze(), beads = await lab.mixBead();
      if (!sq) throw new Error('pinch: no squeeze to read the oil\'s volume by');
      const hAt = (i, j) => sq.gap[Math.min(sq.n - 1, Math.floor((i + 0.5) * sq.n / n)) + Math.min(sq.n - 1, Math.floor((j + 0.5) * sq.n / n)) * sq.n] / REST;
      let total = 0, area = 0, beadOil = 0;
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
        const c = d[(i + j * n) * 4];
        area += c; total += c * hAt(i, j);
      }
      if (beads) for (const v of beads.oil) beadOil += v;
      total += beadOil;
      const threads = ys.map((yj, j) => {
        const yc = Math.round(yj * n), band = 15;
        // The wave: the width (oil summed across the band) along the middle 0.3 to 0.7, fitted to 1, cos kx, sin kx.
        let amp = 0, mean = 0;
        if (j < MODES.length) {
          const k = MODES[j] / (W_MODE / 2), i0 = Math.round(0.3 * n), i1 = Math.round(0.7 * n);
          const A = [[0, 0, 0], [0, 0, 0], [0, 0, 0]], b = [0, 0, 0];
          for (let i = i0; i < i1; i++) {
            let w = 0;
            for (let jj = yc - band; jj <= yc + band; jj++) w += Math.max(0, d[(i + jj * n) * 4]);
            const v = [1, Math.cos(k * i), Math.sin(k * i)];
            for (let p = 0; p < 3; p++) { b[p] += v[p] * w; for (let o = 0; o < 3; o++) A[p][o] += v[p] * v[o]; }
          }
          const M = A.map((row, p) => [...row, b[p]]);
          for (let p = 0; p < 3; p++) {
            let best = p;
            for (let o = p + 1; o < 3; o++) if (Math.abs(M[o][p]) > Math.abs(M[best][p])) best = o;
            [M[p], M[best]] = [M[best], M[p]];
            for (let o = 0; o < 3; o++) if (o !== p) { const f = M[o][p] / M[p][p]; for (let c = p; c < 4; c++) M[o][c] -= f * M[p][c]; }
          }
          mean = M[0][3] / M[0][0];
          amp = Math.hypot(M[1][3] / M[1][1], M[2][3] / M[2][2]);
        }
        // The bodies: 4-connected cells over half oil in the thread's band, and its mean width.
        const seen = new Uint8Array(n * n);
        let bodies = 0, sum = 0, cols = 0;
        const blobs = [];
        for (let i = Math.round(0.12 * n); i <= Math.round(0.88 * n); i++) {
          let w = 0;
          for (let jj = yc - band; jj <= yc + band; jj++) w += Math.max(0, d[(i + jj * n) * 4]);
          sum += w; cols++;
        }
        for (let jj = yc - band; jj <= yc + band; jj++) for (let i = 0; i < n; i++) {
          const k0 = i + jj * n;
          if (seen[k0] || d[k0 * 4] <= 0.5) continue;
          bodies++;
          const stack = [k0];
          seen[k0] = 1;
          let area = 0, cx = 0;
          while (stack.length) {
            const q = stack.pop(), a = q % n, bb = (q - a) / n;
            area++; cx += a;
            for (const [u, v] of [[a + 1, bb], [a - 1, bb], [a, bb + 1], [a, bb - 1]]) {
              if (u < 0 || u >= n || v < yc - band || v > yc + band) continue;
              const qq = u + v * n;
              if (!seen[qq] && d[qq * 4] > 0.5) { seen[qq] = 1; stack.push(qq); }
            }
          }
          blobs.push({ area, x: cx / area });
        }
        return { amp, mean, bodies, blobs, width: sum / cols };
      });
      return { total, area, beadOil, beadsRead: !!beads, threads };
    };
    const gapCells = () => lab.coverMetres() / 0.2 * N;
    // The waves' rate from step 5 to 25, past the laid edge's first settling.
    const r0 = await read();
    await lab.step(5, T);
    const r5 = await read();
    await lab.step(20, T);
    const r20 = await read();
    await lab.step(95, T);
    const r120 = await read();
    return { gap: gapCells(), r0, r5, r20, r120, length: 0.76 * N };
  }, { N, MODES, W_MODE, EPS, W_NOISE, NOISY, REST });
} finally {
  await close();
}

check('no GPU pass failed validation (a force that never ran would read as a held thread)', gpuErrors.length === 0, gpuErrors.slice(0, 3).join(' | '));
console.log(`   the gap ${r.gap.toFixed(1)} cells; the law: m = ${m.toFixed(2)}, fastest at kr = ${xBest.toFixed(2)} (${(2 * xBest > 0 ? 2 * Math.PI / xBest : 0).toFixed(1)} radii, ${widthsPerBead.toFixed(2)} widths), σ ${sigmaCells.toFixed(1)} cells³ a step`);
// 1. The waves.
const waves = MODES.map((x0, j) => {
  const a = r.r5.threads[j], b = r.r20.threads[j];
  const rad = a.mean / 2, x = x0 / (W_MODE / 2) * rad; // the laid width's own radius (the edge's clamp leaves it under 4)
  const rate = Math.log((b.amp / b.mean) / (a.amp / a.mean)) / 20;
  return { x, rate, model: sigmaCells / rad ** 3 * law(x), lambdaCells: 2 * Math.PI / (x0 / (W_MODE / 2)) };
});
for (const w of waves) console.log(`   kr ${w.x.toFixed(2)} (a wave ${w.lambdaCells.toFixed(1)} cells): ${w.rate >= 0 ? '+' : ''}${w.rate.toFixed(4)} a step, the law ${w.model >= 0 ? '+' : ''}${w.model.toFixed(4)}`);
/*
  Where the growth changes sign, not only that it does: Cahn–Hilliard's own
  smoothing alone shrinks a short wave, so a sign would pass with no thread
  force at all. Between the last wave that grows and the first that shrinks,
  the zero by straight interpolation, within 30% of Plateau's kr = 1.
*/
const turn = waves.findIndex((w) => w.rate < 0);
const zero = turn > 0 ? waves[turn - 1].x + (waves[turn].x - waves[turn - 1].x) * waves[turn - 1].rate / (waves[turn - 1].rate - waves[turn].rate) : NaN;
check(`a thread's waves stop growing at Plateau's cutoff, kr = 1, within 30%, and every one past it shrinks (main: all eight grew, the one at 1.5 at +0.042 a step)`,
  turn > 0 && Math.abs(zero - 1) < 0.3 && waves.slice(turn).every((w) => w.rate < 0),
  `the rate crosses zero at kr ${Number.isFinite(zero) ? zero.toFixed(2) : 'never'}; at kr ${waves[waves.length - 1].x.toFixed(2)} ${waves[waves.length - 1].rate.toFixed(4)} a step`);
const fastest = waves.reduce((a, b) => (b.rate > a.rate ? b : a));
check(`the fastest wave of the eight is at kr 0.45 to 0.8 (the law: ${xBest.toFixed(2)}; main's is 0.70 too, so this line alone does not tell them apart)`,
  fastest.x >= 0.45 && fastest.x <= 0.8, `kr ${fastest.x.toFixed(2)}, ${fastest.rate.toFixed(4)} a step`);
const resolved = waves.filter((w) => w.lambdaCells >= 22);
const off = resolved.map((w) => w.rate / w.model - 1);
check(`the ${resolved.length} longest waves grow at the law's rate within 30%`,
  off.every((e) => Math.abs(e) < 0.3), off.map((e, i) => `kr ${resolved[i].x.toFixed(2)} ${e >= 0 ? '+' : ''}${(100 * e).toFixed(0)}%`).join(', '));
// 2. The beads.
/*
  The beads' spacing as the median gap between neighbouring beads' centres
  along each thread, satellites (under a quarter of the median bead's area)
  left out, so close and wide gaps cannot average to the law.
*/
const noisy = r.r120.threads.slice(MODES.length);
const median = (a) => { const b = [...a].sort((p, q) => p - q); return b.length ? b[b.length >> 1] : NaN; };
const each = noisy.map((t, j) => {
  const big = median(t.blobs.map((b) => b.area));
  const xs = t.blobs.filter((b) => b.area >= big / 4).map((b) => b.x).sort((p, q) => p - q);
  const w = r.r0.threads[MODES.length + j].width;
  return { beads: xs.length, gaps: xs.slice(1).map((x, i) => (x - xs[i]) / w) };
});
/*
  Pooled, the four threads' gaps hold the law within the plan's 15%; one
  thread alone is two dozen gaps from white noise, whose own spread is
  some 10%, so each is held to 25%, which main's 9.6 is far past.
*/
const pooled = median(each.flatMap((e) => e.gaps));
const per = each.map((e) => median(e.gaps));
check(`four threads ${W_NOISE} cells wide break into beads ${widthsPerBead.toFixed(1)} widths apart, the median gap of all within 15% and of each thread within 25% (main: 3.8 to 9.6 thread by thread)`,
  each.every((e) => e.beads >= 6) && Math.abs(pooled / widthsPerBead - 1) < 0.15 && per.every((e) => Math.abs(e / widthsPerBead - 1) < 0.25),
  `${each.map((e) => e.beads).join(', ')} beads; ${pooled.toFixed(2)} widths a bead in all (${(100 * (pooled / widthsPerBead - 1)).toFixed(0)}%), ${per.map((e) => e.toFixed(2)).join(', ')} thread by thread`);
// 3. The oil. The beads' buffer is made by the first step, so the last read must have it (a missing one would hide the oil in them).
if (!r.r120.beadsRead) throw new Error('pinch: the trough\'s beads could not be read after 120 steps');
const drift = Math.abs(r.r120.total / r.r0.total - 1);
check('the dish makes and loses no oil (its volume, beads and all, within 0.1%)', drift < 0.001,
  `${r.r0.total.toFixed(1)} → ${r.r120.total.toFixed(1)} cells' worth (${r.r120.beadOil.toFixed(1)} of it in the trough's beads; the area, Σ c, ${r.r0.area.toFixed(1)} → ${r.r120.area.toFixed(1)})`);

const failed = checks.filter((c) => !c.ok);
console.log(`\n${checks.length - failed.length}/${checks.length} checks passed`);
process.exit(failed.length ? 1 : 0);

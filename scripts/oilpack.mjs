/**
 * Does oil stay at or below full in the grooved glass channels? — `npm run oilpack`
 *
 * PLAN 59-14: with Grooved Glass at 1 and Oil Tension at 0.9, the oil packed
 * past full inside the winding channels (`mix.r` up to 1.83 at 128² and 7.98
 * at 512² after 150 steps, hitting the ±8 guard at 512² and losing 0.2% of
 * its volume). The volume was nearly conserved, so it stood where it could
 * not fit and drew thicker than the column allows.
 *
 * Root cause (measured before fixing): `mixAdvectSub` alone packed oil to
 * 4.04 at 128² and 17.97 at 512² while advection skipped stayed at 1.0000.
 * The channels (1.65× cover gap) and land (0.35×) give a 105× conductance
 * jump (M ∝ h³) across 2-cell walls repeating across the plate. The thin
 * solve's plain geometric multigrid V-cycles diverged on that jump
 * (128² step 1 max |∇·(hu)|Δt/h: 0.016 at 2 cycles, 0.040 at 8, 0.372 at 16,
 * 35.48 at 32; 7.24e37 after 15 steps), leaving negative divergence that
 * packed oil even where every neighbour held c = 1.0. Wrapping the V-cycles
 * in the solver's existing FCG(1) Krylov step (`thinSolve.ts`, already used
 * for the chemical garden's walls) drives the residual below 1e-4 at both
 * grids with no clamp and no deleted oil.
 *
 *   1. 128² grooved glass (groove 1, oilTension 0.9, 150 steps): max oil
 *      fraction <= 1.01 (final and peak across checkpoints), min >= -0.01,
 *      total oil volume (Σ c·h) kept within 0.5%, no non-finite values.
 *   2. 512² grooved glass (same scene, 150 steps): same bounds.
 *   3. 128² plain glass control (groove 0, same scene, 150 steps): same
 *      bounds, confirming plain glass is untouched.
 *   4. No GPU console error.
 *
 * No canvas: any adapter that computes. About 15 s on Metal.
 */
import { openLab } from './lab.mjs';

const MAX_FRAC = 1.01;
const MIN_FRAC = -0.01;
const VOL_TOL = 0.005;
const STEPS = 150;
const COVER = 0.03;

const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ name, ok: !!ok });
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};

const { page, close } = await openLab();
const gpuErrors = [];
page.on('console', (q) => { if (/gpu error|device lost|validation/i.test(q.text())) gpuErrors.push(q.text().slice(0, 200)); });
try {
  const runs = await page.evaluate(async ({ STEPS, COVER }) => {
    const base = { thinGap: 1, gapThickness: 0.45, gapSpring: 0 };
    const sample = async (N, h) => {
      const m = await lab.chemistry('mix');
      let maxC = -Infinity, minC = Infinity, vol = 0, over1 = 0, bad = 0;
      let maxI = 0, maxJ = 0, maxHr = 0;
      for (let k = 0; k < m.n * m.n; k++) {
        const c = m.data[k * 4];
        const i = k % m.n, j = (k - i) / m.n;
        const hi = Math.min(N - 1, Math.floor((i + 0.5) * N / m.n));
        const hj = Math.min(N - 1, Math.floor((j + 0.5) * N / m.n));
        const hk = h[hi + hj * N];
        if (!Number.isFinite(c) || !Number.isFinite(hk)) { bad++; continue; }
        vol += c * hk;
        if (c > maxC) { maxC = c; maxI = i; maxJ = j; maxHr = hk / COVER; }
        if (c < minC) minC = c;
        if (c > 1.01) over1++;
      }
      return { maxC, minC, vol, over1, bad, at: { i: maxI, j: maxJ, hr: maxHr } };
    };
    const maxDivOf = async (sv, N, h) => {
      if (!sv.carryFaces) return null;
      const buf = sv.device.createBuffer({ size: N * N * 16, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
      const enc = sv.device.createCommandEncoder();
      enc.copyBufferToBuffer(sv.carryFaces, 0, buf, 0, N * N * 16);
      sv.device.queue.submit([enc.finish()]);
      await buf.mapAsync(GPUMapMode.READ);
      const f = new Float32Array(buf.getMappedRange());
      const disp = lab.stepDisplacement(N);
      const hf = (i1, j1, i2, j2) => 0.5 * (h[i1 + j1 * N] + h[i2 + j2 * N]) / COVER;
      let worst = 0;
      for (let j = 1; j < N - 1; j++) for (let i = 1; i < N - 1; i++) {
        if (Math.hypot((i + 0.5) / N - 0.5, (j + 0.5) / N - 0.5) > 0.45) continue;
        const idx = i + j * N;
        const fE = hf(i, j, i + 1, j) * f[idx * 4], fW = hf(i - 1, j, i, j) * f[(idx - 1) * 4];
        const fN = hf(i, j, i, j + 1) * f[idx * 4 + 1], fS = hf(i, j - 1, i, j) * f[(idx - N) * 4 + 1];
        const d = ((fE - fW) + (fN - fS)) * disp * N / (h[idx] / COVER);
        if (Math.abs(d) > Math.abs(worst)) worst = d;
      }
      buf.unmap();
      buf.destroy();
      return worst;
    };
    const cases = [
      { label: '128² grooved', N: 128, groove: 1 },
      { label: '512² grooved', N: 512, groove: 1 },
      { label: '128² plain control', N: 128, groove: 0 },
    ];
    const out = [];
    for (const { label, N, groove } of cases) {
      const over = { ...base, glassGrooves: groove, oilTension: 0.9, oilBodies: 0, diff: 0 };
      await lab.create(N, N);
      const sv = lab.solver();
      sv.layOil(() => 0);
      await lab.step(4, over);
      sv.layOil((x, y, n) => Math.max(0, Math.min(1, 0.5 + (0.12 * n - Math.hypot(x - 0.5, y - 0.5) * n) / 2)));
      const h = (await lab.squeeze()).gap;
      const from = await sample(N, h);
      let peakC = from.maxC, minEver = from.minC, bad = from.bad;
      for (let st = 1; st <= STEPS; st++) {
        await lab.step(1, over);
        if (st <= 5 || st % 15 === 0 || st === STEPS) {
          const s = await sample(N, h);
          if (s.maxC > peakC) peakC = s.maxC;
          if (s.minC < minEver) minEver = s.minC;
          bad += s.bad;
        }
      }
      const end = await sample(N, h);
      const maxDiv = await maxDivOf(sv, N, h);
      out.push({ label, N, groove, fromVol: from.vol, end, peakC, minEver, bad, maxDiv });
    }
    return out;
  }, { STEPS, COVER });

  for (const r of runs) {
    const ratio = r.end.vol / r.fromVol;
    const ok = r.fromVol > 10
      && r.bad === 0
      && r.end.maxC <= MAX_FRAC
      && r.peakC <= MAX_FRAC
      && r.minEver >= MIN_FRAC
      && Math.abs(ratio - 1) <= VOL_TOL;
    check(
      `${r.label} stays at or below ${MAX_FRAC} and keeps oil within ${VOL_TOL * 100}%`,
      ok,
      `max ${r.end.maxC.toFixed(4)} (peak ${r.peakC.toFixed(4)}, ${r.end.over1} cells > ${MAX_FRAC}, worst at ${r.end.at.i},${r.end.at.j} h=${r.end.at.hr.toFixed(2)}×), min ${r.minEver.toFixed(5)}, vol ${ratio.toFixed(5)}, max|div| ${r.maxDiv === null ? 'n/a' : Math.abs(r.maxDiv).toExponential(2)}, ${r.bad} non-finite`,
    );
  }
  check('no GPU error', gpuErrors.length === 0, gpuErrors[0] ?? '');
} finally {
  await close();
}
const failed = checks.filter((c) => !c.ok);
console.log(`\n${checks.length - failed.length}/${checks.length} checks passed`);
process.exit(failed.length ? 1 : 0);

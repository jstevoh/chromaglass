#!/usr/bin/env node
/**
 * Free-surface and oil-layer height h on the solver grid (PLAN 31s-1).
 *
 *   PW_WEBGPU=1 npm run surfaceheight
 *   PW_WEBGPU=1 npm run surfaceheight -- --no-level   (control: fails with levelling off)
 *
 * Verifies against the thin-film lubrication equation:
 *   dh/dt = div( h^3 / (3 mu) grad(p) ),   p = -sigma lap(h) + rho g h
 *
 *   (a) Still oil lens keeps the meniscus profile set by capillary length
 *       sqrt(sigma / (rho g)) within 10%.
 *   (b) Sine ripple of wavenumber k on a layer h0 decays on
 *       tau = 3 mu / (h0^3 (sigma k^4 + rho g k^2)) within 15% at two k,
 *       tested across 256^2 and 384^2 at 60 Hz and 30 Hz (printing ms/step).
 *   (c) Total of h is conserved to within 0.1% over 600 steps with flow running.
 *   (d) The same on a thin gap (PLAN 52-13a-2c), where the surface's carry reads the
 *       solve's conserved face velocity (carryFaces, 52-13a-2b), 120 steps at 128^2;
 *       a control lab with the old path (the thin branch never taken) must move the
 *       oil differently, or the run could not tell the two apart.
 *   (e) While levelling waits for its kernels (PLAN 53-12d-4: in the show they are
 *       built behind it, and the surface's step starts when they are), a poured oil's
 *       surface stays on its oil as the flow carries the oil; with the wait over,
 *       levelling takes it up, or the wait was not what held it.
 */
import { performance } from 'node:perf_hooks';
import { openLab } from './lab.mjs';
import { readFileSync } from 'node:fs';

const levelOn = !process.argv.includes('--no-level');
const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ name, ok: !!ok });
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};

const L = 0.2;
const G = 9.81;
const OIL_MU = 0.049;
const OIL_SIGMA = 0.033;
const OIL_RHO = 920;
const LC = Math.sqrt(OIL_SIGMA / (OIL_RHO * G));

function i0(x) {
  let sum = 1;
  let term = 1;
  const y = 0.25 * x * x;
  for (let k = 1; k < 48; k++) {
    term *= y / (k * k);
    sum += term;
    if (term < 1e-12 * sum) break;
  }
  return sum;
}

const { page, close } = await openLab();
try {
  // ── (a) Still oil lens meniscus profile (256^2, 60 Hz) ──
  await page.evaluate(async (levelOn) => {
    await lab.create(256);
    lab.surfaceLevelling(levelOn);
    lab.solver().addMix(0.5, 0.5, 0.2, { oil: 1 });
    await lab.step(120, { dt: 0, advection: 0, magnetSeconds: 1 / 60, oilTension: 0 });
  }, levelOn);
  const lens = await page.evaluate(() => lab.surfaceHeight());
  const nLens = lens.n;
  const dxLens = L / nLens;
  const mid = nLens >> 1;
  let lastI = mid;
  for (let i = mid; i < nLens; i++) {
    if (lens.data[mid * nLens + i] > 0) lastI = i;
  }
  const rEff = (lastI + 1.5) * dxLens - 0.5 * L;
  const hCenter = lens.data[mid * nLens + mid];
  const hInf = hCenter / (1 - 1 / i0(rEff / LC));
  let rmsErr = 0;
  let maxErr = 0;
  let count = 0;
  for (let i = mid; i <= lastI; i++) {
    const r = (i + 0.5) * dxLens - 0.5 * L;
    const exact = hInf * (1 - i0(r / LC) / i0(rEff / LC));
    const err = Math.abs(lens.data[mid * nLens + i] - exact) / Math.max(hInf, 1e-9);
    if (err > maxErr) maxErr = err;
    rmsErr += err * err;
    count++;
  }
  rmsErr = Math.sqrt(rmsErr / Math.max(1, count));

  // Best-fit capillary length over the outer meniscus zone (5 * LC).
  let bestLc = 0;
  let bestFitErr = Infinity;
  for (let lMm = 0.1; lMm <= 6.0; lMm += 0.02) {
    const lTry = lMm * 1e-3;
    const hInfTry = hCenter / (1 - 1 / i0(rEff / lTry));
    let sq = 0;
    let mCnt = 0;
    for (let i = mid; i <= lastI; i++) {
      const r = (i + 0.5) * dxLens - 0.5 * L;
      if (r < rEff - 5 * LC) continue;
      const ex = hInfTry * (1 - i0(r / lTry) / i0(rEff / lTry));
      const d = (lens.data[mid * nLens + i] - ex) / Math.max(hInfTry, 1e-9);
      sq += d * d;
      mCnt++;
    }
    if (mCnt > 0 && sq < bestFitErr) {
      bestFitErr = sq;
      bestLc = lTry;
    }
  }
  const lcErr = Math.abs(bestLc - LC) / LC;
  check(
    'still oil lens keeps meniscus profile set by capillary length within 10%',
    rmsErr < 0.10 && maxErr < 0.10 && lcErr < 0.10 && hCenter > 1e-4,
    `lc=${(LC * 1000).toFixed(3)}mm fit=${(bestLc * 1000).toFixed(3)}mm (${(lcErr * 100).toFixed(2)}%) maxErr=${(maxErr * 100).toFixed(2)}% rmsErr=${(rmsErr * 100).toFixed(2)}%`,
  );

  // ── (b) Cosine ripple decay on tau at two wavenumbers k, plus 256^2 & 384^2 at 30/60 Hz ──
  const runWave = async (N, kMode, steps, hz) => {
    const dtStep = 1 / hz;
    const h0 = 0.0015;
    const amp0 = 0.05 * h0;
    const k = (kMode * Math.PI) / L;
    const dx = L / N;
    const t0 = performance.now();
    await page.evaluate(async ({ N, k, h0, amp0, steps, dtStep, levelOn, OIL_MU, OIL_SIGMA, OIL_RHO }) => {
      await lab.create(N);
      lab.surfaceLevelling(levelOn);
      const dx = 0.2 / N;
      const arr = new Array(N * N);
      for (let j = 0; j < N; j++) {
        for (let i = 0; i < N; i++) {
          arr[j * N + i] = h0 + amp0 * Math.cos(k * (i + 0.5) * dx);
        }
      }
      lab.setSurfaceHeight(arr, {
        oilMu: OIL_MU,
        oilSigma: OIL_SIGMA,
        oilRho: OIL_RHO,
        waterMu: OIL_MU,
        waterSigma: OIL_SIGMA,
        waterRho: OIL_RHO,
      });
      await lab.step(steps, { dt: 0, advection: 0, magnetSeconds: dtStep, oilTension: 0 });
    }, { N, k, h0, amp0, steps, dtStep, levelOn, OIL_MU, OIL_SIGMA, OIL_RHO });
    const elapsed = performance.now() - t0;
    const res = await page.evaluate(() => lab.surfaceHeight());
    let num = 0;
    let den = 0;
    let minVal = Infinity;
    let finite = true;
    const row = N >> 1;
    for (let i = 0; i < N; i++) {
      const hVal = res.data[row * N + i];
      if (!Number.isFinite(hVal)) finite = false;
      if (hVal < minVal) minVal = hVal;
      const c = Math.cos(k * (i + 0.5) * dx);
      num += (hVal - h0) * c;
      den += c * c;
    }
    const ampEnd = num / den;
    const tauTheory = (3 * OIL_MU) / (h0 * h0 * h0 * (OIL_SIGMA * k ** 4 + OIL_RHO * G * k * k));
    const ratio = ampEnd / amp0;
    const tauMeas = ratio > 0 && ratio < 1 ? -(steps * dtStep) / Math.log(ratio) : Infinity;
    const err = Math.abs(tauMeas - tauTheory) / tauTheory;
    return { finite, minVal, tauTheory, tauMeas, err, msPerStep: elapsed / steps };
  };

  const w1 = await runWave(256, 4, 30, 60);
  const w2 = await runWave(256, 10, 15, 60);
  const w3 = await runWave(384, 10, 15, 30);
  const w4 = await runWave(384, 10, 20, 60);
  const w5 = await runWave(256, 4, 15, 30);

  check(
    'sine ripple k1=62.8/m at 256^2 60Hz decays on tau within 15%',
    w1.finite && w1.err < 0.15,
    `tau=${w1.tauTheory.toFixed(4)}s meas=${w1.tauMeas.toFixed(4)}s err=${(w1.err * 100).toFixed(2)}% (${w1.msPerStep.toFixed(1)} ms/step)`,
  );
  check(
    'sine ripple k2=157.1/m at 256^2 60Hz decays on tau within 15%',
    w2.finite && w2.err < 0.15,
    `tau=${w2.tauTheory.toFixed(4)}s meas=${w2.tauMeas.toFixed(4)}s err=${(w2.err * 100).toFixed(2)}% (${w2.msPerStep.toFixed(1)} ms/step)`,
  );
  check(
    'stable and accurate at 384^2 30Hz (and 384^2 60Hz / 256^2 30Hz)',
    w3.finite && w4.finite && w5.finite && w3.err < 0.15 && w4.err < 0.15 && w5.err < 0.15,
    `384@30Hz err=${(w3.err * 100).toFixed(2)}% (${w3.msPerStep.toFixed(1)}ms) 384@60Hz err=${(w4.err * 100).toFixed(2)}% (${w4.msPerStep.toFixed(1)}ms) 256@30Hz=${w5.msPerStep.toFixed(1)}ms`,
  );

  // ── (c) Conservation of total h to 0.1% over 600 steps with flow running ──
  const cons = await page.evaluate(async (levelOn) => {
    await lab.create(256);
    lab.surfaceLevelling(levelOn);
    lab.solver().addMix(0.45, 0.5, 0.14, { oil: 1 });
    const rendered = await lab.render(64);
    const before = await lab.surfaceHeight();
    let sum0 = 0;
    let cx0 = 0;
    for (let j = 0; j < before.n; j++) {
      for (let i = 0; i < before.n; i++) {
        const v = before.data[j * before.n + i];
        sum0 += v;
        cx0 += v * ((i + 0.5) / before.n);
      }
    }
    cx0 /= Math.max(sum0, 1e-12);
    for (let block = 0; block < 10; block++) {
      lab.vel(0.42, 0.48, 0.24, [2.0, 0.6, 0, 0]);
      lab.vel(0.58, 0.52, 0.24, [1.2, -0.4, 0, 0]);
      lab.flush();
      await lab.step(60, { dt: 0.012, advection: 1, magnetSeconds: 1 / 60, oilTension: 0.5, thinGap: 0 });
    }
    const after = await lab.surfaceHeight();
    let sum1 = 0;
    let cx1 = 0;
    let nonZero = 0;
    let finite = true;
    for (let j = 0; j < after.n; j++) {
      for (let i = 0; i < after.n; i++) {
        const v = after.data[j * after.n + i];
        if (!Number.isFinite(v)) finite = false;
        if (v > 0) nonZero++;
        sum1 += v;
        cx1 += v * ((i + 0.5) / after.n);
      }
    }
    cx1 /= Math.max(sum1, 1e-12);
    const frameOk = rendered.length === 64 * 64 * 4 && rendered.every((v) => Number.isFinite(v));
    return { sum0, sum1, relErr: Math.abs(sum1 - sum0) / Math.max(sum0, 1e-12), move: Math.abs(cx1 - cx0), nonZero, finite, frameOk };
  }, levelOn);
  check(
    'total h is kept within 0.1% over 600 steps with flow running',
    cons.finite && cons.frameOk && cons.sum0 > 0 && cons.relErr < 0.001 && cons.move > 0.005,
    `relErr=${(cons.relErr * 100).toFixed(5)}% sum0=${cons.sum0.toFixed(4)} sum1=${cons.sum1.toFixed(4)} cxMove=${cons.move.toFixed(4)}`,
  );
} finally {
  await close();
}

/*
  (d) h on a thin gap (PLAN 52-13a-2c, owed from 52-13a-2b). (c) runs with
  thinGap: 0, where the surface's carry builds its faces from the [1 2 1]
  velocity texture; on a thin gap since 52-13a-2b it reads carryFaces, the
  faces the solve conserved. Both are flux forms, so both keep h, and a
  conservation number alone could not say which path ran. So the same plate
  and the same pushes run twice: on the plate as built, and on a lab bundle
  whose surfaceHeight.ts has its thin branch (`if (U.parity > 0u)`) never
  taken, which is the faces the carry read before 52-13a-2b (rebuilt from
  the velocity texture, not read from the solve). The run on today's path
  must (1) have solved a thin gap (thinGapLive), (2) keep total h within
  0.1%, and (3) differ from the control's oil by more than the control's
  own re-run noise, which is nil: SwiftShader is deterministic, so the
  floor is a tenth of the control's difference measured when written
  (2026-12-14: L1 distance over total h, 0.261% on SwiftShader, so 0.03%). A change that makes
  the thin carry stop reading carryFaces brings (3) to zero; one that breaks
  its flux form fails (2). 128^2 and 120 steps: about a minute a lab on the
  CPU rasteriser.
*/
const THIN_FLOOR = 0.0003;
const thinRun = (lab) => lab.page.evaluate(async (levelOn) => {
  const over = { ...lab.look('classic').settings, dt: 0.012, advection: 1, magnetSeconds: 1 / 60, oilTension: 0.5, thinGap: 1, turbScale: 0 };
  await lab.create(128);
  lab.surfaceLevelling(levelOn);
  lab.solver().addMix(0.45, 0.5, 0.14, { oil: 1 });
  await lab.render(64);
  const sum = (f) => f.data.reduce((a, v) => a + v, 0);
  const cx = (f) => f.data.reduce((a, v, i) => a + v * (((i % f.n) + 0.5) / f.n), 0) / Math.max(sum(f), 1e-12);
  const before = await lab.surfaceHeight();
  for (let block = 0; block < 6; block++) {
    lab.vel(0.42, 0.48, 0.24, [2.0, 0.6, 0, 0]);
    lab.vel(0.58, 0.52, 0.24, [1.2, -0.4, 0, 0]);
    lab.flush();
    await lab.step(20, over);
  }
  const after = await lab.surfaceHeight();
  const finite = after.data.every((v) => Number.isFinite(v));
  const s0 = sum(before), s1 = sum(after);
  return { thin: lab.solver().thinGapLive === true, finite, s0, s1, move: cx(after) - cx(before), relErr: Math.abs(s1 - s0) / Math.max(s0, 1e-12), h: after.data };
}, levelOn);
const OLD_THIN = {
  name: 'old-thin-surface',
  setup(b) {
    b.onLoad({ filter: /wgsl[\\/]surfaceHeight\.ts$/ }, (a) => {
      const src = readFileSync(a.path, 'utf8');
      if (src.split('if (U.parity > 0u) {').length !== 2) throw new Error('surfaceheight (d): the thin branch moved; reword the control');
      return { contents: src.replace('if (U.parity > 0u) {', 'if (false) {'), loader: 'ts' };
    });
  },
};
const nowLab = await openLab();
let thinNow;
try { thinNow = await thinRun(nowLab); } finally { await nowLab.close(); }
const oldLab = await openLab({ plugins: [OLD_THIN], tag: 'old-thin-surface' });
let thinOld;
try { thinOld = await thinRun(oldLab); } finally { await oldLab.close(); }
const hSum = thinNow.s1;
const l1 = thinNow.h.reduce((a, v, i) => a + Math.abs(v - thinOld.h[i]), 0) / Math.max(hSum, 1e-12);
check('on a thin gap the surface keeps total h to 0.1% (the solve\'s faces carry it, 52-13a-2c)',
  thinNow.thin && thinNow.finite && thinNow.s0 > 0 && thinNow.relErr < 0.001,
  `thinGapLive ${thinNow.thin}, relErr=${(thinNow.relErr * 100).toFixed(6)}% sum0=${thinNow.s0.toFixed(4)} sum1=${thinNow.s1.toFixed(4)}`);
check('control: the old path (faces rebuilt from the velocity texture) also keeps h, so only its difference tells the paths apart',
  thinOld.thin && thinOld.finite && thinOld.relErr < 0.001, `relErr=${(thinOld.relErr * 100).toFixed(6)}%`);
/*
  Not only that the thin run differs from the old path: a carry that read
  carryFaces and threw them away (or read them wrongly) would differ from it
  by far more and keep h exactly, having carried nothing. So the oil must
  have been carried the way the pushes drive it (the centroid +x: measured
  +0.0598 of the plate on today's path, +0.0597 on the old, +0.0022 with the
  faces read and discarded, 2026-12-14), land where the old path lands to
  within 0.005 (they differ by under 0.0001), and differ from it by a little, not
  a lot (L1 0.261% of h; faces discarded 62%).
*/
const dMove = Math.abs(thinNow.move - thinOld.move);
check(`the thin run carried the oil with the pushes: centroid ${thinNow.move >= 0 ? '+' : ''}${thinNow.move.toFixed(4)} of the plate (over +0.04), within ${dMove.toFixed(4)} of the old path's ${thinOld.move.toFixed(4)} (under 0.005)`,
  thinNow.move > 0.04 && thinOld.move > 0.04 && dMove < 0.005, 'a carry that reads carryFaces and drops them moves it +0.002');
check(`the thin run moved the oil by the solve's faces, not the old path's: L1 difference ${(l1 * 100).toFixed(3)}% of h, between ${(THIN_FLOOR * 100).toFixed(2)}% and 2%`,
  l1 > THIN_FLOOR && l1 < 0.02, 'a thin carry that stopped reading carryFaces would match the control; one that carried elsewhere would be far from it');

/*
  (e) The surface while levelling waits (PLAN 53-12d-4).

  In the show the nine kernels of the surface's step are built behind it, and
  the step starts when they are (`startsBuilt`, src/gpu/kit.ts). Until then the
  oil is carried by the flow and the surface is not, so a surface left as it
  was poured sits where the oil was. The first version of that change laid the
  surface again from the oil only for a look that lays its oil whole
  (`layOil`: the two foam looks), and a review found that Classic, whose oil is
  poured (`addMix`), kept a surface the oil had flowed out from under. A lab
  never waits, since it builds a kernel on the frame that first asks for it,
  so this part puts the lab in the show's state (`lab.behind`) on a page of
  its own, where no kernel of the step has been built, and reads both fields.

  What is measured is the L1 distance between the surface and what the oil
  would be laid as at that moment (the seed height times the mix's oil, cell
  for cell), over the total of the latter. Right after the pour it is zero by
  construction, which also catches a seed height that moved from the constant
  below. After 60 steps of the pushes part (c) uses, with the oil's centre
  moved by more than 0.005 of the plate (or nothing was carried and the
  measure says nothing), it must still be under 0.1%. Measured 2026-12-25 on
  the CPU rasteriser: 13.764% of the oil's total with the surface left as
  poured, 0.000% with it laid again each step. Then the wait is ended and
  20 more steps run: levelling and the surface's own carry move it off the
  laid oil (9.049%), which a step that still waited would leave at zero.
*/
const SEED = 0.0015; // SURFACE_OIL_SEED_METRES, src/gpu/surfaceHeight.ts
const waitLab = await openLab();
let wait;
try {
  wait = await waitLab.page.evaluate(async (SEED) => {
    const over = { dt: 0.012, advection: 1, magnetSeconds: 1 / 60, oilTension: 0.5, thinGap: 0 };
    await lab.create(128);
    lab.behind(true);
    lab.solver().addMix(0.45, 0.5, 0.14, { oil: 1 });
    await lab.render(64);
    const read = async () => {
      const h = await lab.surfaceHeight();
      const mix = await lab.chemistry('mix');
      if (!h || !mix || h.n !== mix.n) return { off: NaN, cx: NaN, total: 0 };
      let off = 0, total = 0, cx = 0;
      for (let k = 0; k < h.n * h.n; k++) {
        const laid = SEED * Math.min(1, Math.max(0, mix.data[4 * k]));
        off += Math.abs(h.data[k] - laid);
        total += laid;
        cx += laid * (((k % h.n) + 0.5) / h.n);
      }
      return { off: off / Math.max(total, 1e-12), cx: cx / Math.max(total, 1e-12), total };
    };
    const push = async (steps) => {
      lab.vel(0.42, 0.48, 0.24, [2.0, 0.6, 0, 0]);
      lab.vel(0.58, 0.52, 0.24, [1.2, -0.4, 0, 0]);
      lab.flush();
      await lab.step(steps, over);
    };
    const poured = await read();
    for (let block = 0; block < 3; block++) await push(20);
    const waited = await read();
    lab.behind(false);
    await push(20);
    const opened = await read();
    return { poured, waited, opened };
  }, SEED);
} finally { await waitLab.close(); }
const pc = (v) => `${(v * 100).toFixed(3)}%`;
check('a poured oil\'s surface is the oil laid at the seed height',
  wait.poured.total > 0 && wait.poured.off < 1e-5, `off by ${pc(wait.poured.off)} of the oil's total right after the pour`);
check('while levelling waits for its kernels the surface stays on its oil (under 0.1% off after 60 steps, the oil carried over 0.005 of the plate)',
  wait.waited.off < 0.001 && Math.abs(wait.waited.cx - wait.poured.cx) > 0.005,
  `off by ${pc(wait.waited.off)} of the oil's total, the oil's centre moved ${(wait.waited.cx - wait.poured.cx).toFixed(4)} of the plate`);
check('control: with the wait over, levelling takes the surface off the laid oil (over 0.5% after 20 steps)',
  wait.opened.off > 0.005, `off by ${pc(wait.opened.off)}; a step that still waited would read what the line above reads`);

const pass = checks.filter((c) => c.ok).length;
console.log(`\nsurfaceheight: ${pass}/${checks.length} checks passed (levelOn=${levelOn})`);
process.exit(pass === checks.length ? 0 : 1);

#!/usr/bin/env node
/**
 * The mix's acidity (.b) is dissolved through the layer's depth, so soap's
 * surface flow (marangoniFlux) cannot heap it, blow a hole in an even pool,
 * or lose it to mixUpdate's [-1, 1] clamp (PLAN 34a-9e-5; `npm run acidheaps`).
 *
 * What was wrong on main: marangoniFlux's mix pass (mode 1) overrode only
 * the soap monolayer (.g) and moved the signed acidity (.b) at the raw
 * surface speed u_s whatever the column it entered already held. Where the
 * surface flow converged (inside a soap ring, between two soap bands, or
 * against the rim), acidity heaped past what was laid—and past ±1, where
 * mixUpdate's `clamp(m.b + …, -1, 1)` quietly threw the excess away (losing
 * 70-89% of the acid or base in a single second). Where the flow diverged
 * from a soap drop on an even pool of acid, it blew a clean hole down to 0.
 *
 * The physics: like the dye (.a) and alcohol (.g, mode 2), acid and base are
 * dissolved through the liquid's depth H (REST_GAP_METRES, 2 mm). A surface
 * flow u_s in a shallow layer is balanced by a return flow underneath
 * (Couette–Poiseuille profile), which exchanges dissolved acid/base between
 * neighbouring columns at D = |u_s| · H. In marangoniFlux's mode 3 (run for
 * sp[6] passes per soap substep with A.b.y = H/dx), each face carries
 * min(|c|·H/dx, 0.25)·(b_a − b_b): strictly conservative, monotone (no cell
 * ever leaves the range of its neighbours), symmetric between acid (+) and
 * base (−), and grid-independent.
 *
 *   1. An acid spot (0.1, below the ±1 clamp) inside a converging soap ring
 *      never heaps past what was laid, falls toward the mean of its
 *      surroundings, and keeps total acid to 1e-4.
 *   2. A full-strength acid spot (0.9) inside a converging soap ring falls
 *      toward the mean of its surroundings and keeps total acid to 1e-4
 *      (on main ~89% is lost to the clamp).
 *   3. A symmetric base spot (−0.9) inside a converging soap ring behaves
 *      the same way: |min| falls and total base is kept to 1e-4.
 *   4. A central soap burst on a uniform acid plateau (1.0) opens no hole
 *      and keeps total acid to 1e-4.
 *   5. Flanking soap bands converging onto a wide acid plateau (1.0) never
 *      heap above 1.0 and keep total acid to 1e-4.
 *   6. Acid (+0.5) beside base (−0.5) swept by soap exchanges symmetrically:
 *      net acidity is kept to 1e-4 while peak |acidity| falls as they cancel.
 *   7. Grid independence: an acid spot spread by a central soap drop grows
 *      its second moment by the same physical amount at 128² and 256² (within
 *      15%) with total acid kept to 1e-4 on both.
 *   8. No GPU pass failed validation.
 */
import { openLab } from './lab.mjs';

const KEPT = 1e-4;
const HEAP_TOL = 1e-5;
const FALL_SHARE = 0.5;
const HOLE_DROP = 0.02;
const GRID_REL = 0.15;
const SECONDS = 1 / 60;

const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ name, ok: !!ok });
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};
const gpuErrors = [];

const runScene = (page, cfg) => page.evaluate(async ({ N, steps, setupFn, soap, seconds, trackPeak, ringTrack }) => {
  await lab.create(N, N);
  const base = {
    thinGap: 1, dt: 0.05, advection: 0.8, damping: 0.95,
    surfactantFlow: soap, magnetSeconds: seconds,
  };
  await lab.step(1, { ...base, surfactantFlow: 0 });
  new Function('lab', 'N', setupFn)(lab, N);
  lab.flush();

  const stats = async () => {
    const m = await lab.solver().readField('mix');
    let sum = 0, min = Infinity, max = -Infinity, maxAbs = 0;
    let midSum = 0, midN = 0, dishSum = 0, dishN = 0;
    let r2 = 0, absSum = 0;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const b = m[(i + j * N) * 4 + 2];
      const x = (i + 0.5) / N - 0.5, y = (j + 0.5) / N - 0.5;
      const r = Math.hypot(x, y);
      sum += b;
      absSum += Math.abs(b);
      r2 += Math.abs(b) * (x * x + y * y);
      if (b < min) min = b;
      if (b > max) max = b;
      if (Math.abs(b) > maxAbs) maxAbs = Math.abs(b);
      if (r < 0.04) { midSum += b; midN++; }
      if (r < 0.45) { dishSum += b; dishN++; }
    }
    return {
      sum, min, max, maxAbs,
      mid: midSum / Math.max(midN, 1),
      dishMean: dishSum / Math.max(dishN, 1),
      r2: r2 / Math.max(absSum, 1e-12),
    };
  };

  const s0 = await stats();
  let worstMax = s0.max, worstMin = s0.min;
  const stepStride = trackPeak ? 1 : (ringTrack ? 5 : steps);
  let done = 0;
  let last = s0;
  while (done < steps) {
    const take = Math.min(stepStride, steps - done);
    await lab.step(take, base);
    done += take;
    last = await stats();
    if (last.max > worstMax) worstMax = last.max;
    if (last.min < worstMin) worstMin = last.min;
  }
  return { s0, s1: last, worstMax, worstMin };
}, cfg);

const relErr = (s1, s0) => Math.abs(s1.sum - s0.sum) / Math.max(Math.abs(s0.sum), 1e-6);

const { page, close } = await openLab({ tag: 'acidheaps' });
page.on('console', (m) => { if (/gpu error|device lost|validation/i.test(m.text())) gpuErrors.push(m.text().slice(0, 200)); });
try {
  // 1. Acid spot (0.1, below ±1 clamp) + converging soap ring at r=0.2.
  const lowSpot = await runScene(page, {
    N: 128, steps: 60, soap: 1, seconds: SECONDS, trackPeak: true,
    setupFn: `
      lab.solver().addMix(0.5, 0.5, 0.05, { acid: 0.1 });
      for (let k = 0; k < 32; k++) {
        const a = 2 * Math.PI * k / 32;
        lab.solver().addMix(0.5 + 0.2 * Math.cos(a), 0.5 + 0.2 * Math.sin(a), 0.04, { soap: 1 });
      }
    `,
  });
  const lowErr = relErr(lowSpot.s1, lowSpot.s0);
  check('1. low acid spot (0.1) inside a soap ring never heaps, falls toward its surroundings, and keeps total acid',
    lowSpot.worstMax <= lowSpot.s0.max + HEAP_TOL
      && lowSpot.s1.max < lowSpot.s0.max * FALL_SHARE
      && lowSpot.s1.max > lowSpot.s0.dishMean
      && lowErr <= KEPT,
    `max ${lowSpot.s0.max.toFixed(4)} → worst ${lowSpot.worstMax.toFixed(4)} → end ${lowSpot.s1.max.toFixed(4)} (dish mean ${lowSpot.s0.dishMean.toFixed(4)}, fell to ${(lowSpot.s1.max / lowSpot.s0.max).toFixed(3)}×, total err ${lowErr.toExponential(2)})`);

  // 2. Full-strength acid spot (0.9) + converging soap ring at r=0.2.
  const highSpot = await runScene(page, {
    N: 128, steps: 60, soap: 1, seconds: SECONDS, ringTrack: true,
    setupFn: `
      lab.solver().addMix(0.5, 0.5, 0.05, { acid: 0.9 });
      for (let k = 0; k < 32; k++) {
        const a = 2 * Math.PI * k / 32;
        lab.solver().addMix(0.5 + 0.2 * Math.cos(a), 0.5 + 0.2 * Math.sin(a), 0.04, { soap: 1 });
      }
    `,
  });
  const highErr = relErr(highSpot.s1, highSpot.s0);
  check('2. acid spot (0.9) inside a soap ring falls toward its surroundings and keeps total acid to 1e-4',
    highSpot.worstMax <= highSpot.s0.max + HEAP_TOL
      && highSpot.s1.max < highSpot.s0.max * FALL_SHARE
      && highErr <= KEPT,
    `max ${highSpot.s0.max.toFixed(4)} → worst ${highSpot.worstMax.toFixed(4)} → end ${highSpot.s1.max.toFixed(4)} (dish mean ${highSpot.s0.dishMean.toFixed(4)}, total ${highSpot.s0.sum.toFixed(4)} → ${highSpot.s1.sum.toFixed(4)}, err ${highErr.toExponential(2)})`);

  // 3. Base spot (−0.9) + converging soap ring at r=0.2.
  const baseSpot = await runScene(page, {
    N: 128, steps: 60, soap: 1, seconds: SECONDS, ringTrack: true,
    setupFn: `
      lab.solver().addMix(0.5, 0.5, 0.05, { acid: -0.9 });
      for (let k = 0; k < 32; k++) {
        const a = 2 * Math.PI * k / 32;
        lab.solver().addMix(0.5 + 0.2 * Math.cos(a), 0.5 + 0.2 * Math.sin(a), 0.04, { soap: 1 });
      }
    `,
  });
  const baseErr = relErr(baseSpot.s1, baseSpot.s0);
  check('3. base spot (−0.9) inside a soap ring falls symmetrically and keeps total base to 1e-4',
    baseSpot.worstMin >= baseSpot.s0.min - HEAP_TOL
      && Math.abs(baseSpot.s1.min) < Math.abs(baseSpot.s0.min) * FALL_SHARE
      && baseErr <= KEPT,
    `min ${baseSpot.s0.min.toFixed(4)} → worst ${baseSpot.worstMin.toFixed(4)} → end ${baseSpot.s1.min.toFixed(4)} (dish mean ${baseSpot.s0.dishMean.toFixed(4)}, total ${baseSpot.s0.sum.toFixed(4)} → ${baseSpot.s1.sum.toFixed(4)}, err ${baseErr.toExponential(2)})`);

  // 4. Uniform acid plateau (1.0) + central soap drop (no hole, no rim loss).
  const plateau = await runScene(page, {
    N: 128, steps: 60, soap: 1, seconds: SECONDS, ringTrack: true,
    setupFn: `
      for (let j = 0; j < 20; j++) for (let i = 0; i < 20; i++) {
        lab.solver().addMix(0.1 + 0.8 * i / 19, 0.1 + 0.8 * j / 19, 0.08, { acid: 0.5 });
      }
      lab.solver().addMix(0.5, 0.5, 0.06, { soap: 1 });
    `,
  });
  const platErr = relErr(plateau.s1, plateau.s0);
  check('4. central soap burst on a uniform acid plateau opens no hole and keeps total acid to 1e-4',
    plateau.s1.mid >= plateau.s0.mid - HOLE_DROP
      && plateau.worstMax <= plateau.s0.max + HEAP_TOL
      && platErr <= KEPT,
    `mid ${plateau.s0.mid.toFixed(4)} → ${plateau.s1.mid.toFixed(4)}, max ${plateau.worstMax.toFixed(4)}, total ${plateau.s0.sum.toFixed(2)} → ${plateau.s1.sum.toFixed(2)} (err ${platErr.toExponential(2)})`);

  // 5. Flanking soap bands converging onto a uniform acid plateau (1.0).
  const bands = await runScene(page, {
    N: 128, steps: 60, soap: 1, seconds: SECONDS, ringTrack: true,
    setupFn: `
      for (let j = 0; j < 20; j++) for (let i = 0; i < 20; i++) {
        lab.solver().addMix(0.1 + 0.8 * i / 19, 0.1 + 0.8 * j / 19, 0.08, { acid: 0.5 });
      }
      for (let j = 0; j < 24; j++) {
        lab.solver().addMix(0.30, 0.2 + 0.6 * j / 23, 0.04, { soap: 1 });
        lab.solver().addMix(0.70, 0.2 + 0.6 * j / 23, 0.04, { soap: 1 });
      }
    `,
  });
  const bandsErr = relErr(bands.s1, bands.s0);
  check('5. flanking soap bands on a uniform acid plateau never heap and keep total acid to 1e-4',
    bands.s1.mid >= bands.s0.mid - HOLE_DROP
      && bands.worstMax <= bands.s0.max + HEAP_TOL
      && bandsErr <= KEPT,
    `mid ${bands.s0.mid.toFixed(4)} → ${bands.s1.mid.toFixed(4)}, max ${bands.worstMax.toFixed(4)}, total ${bands.s0.sum.toFixed(2)} → ${bands.s1.sum.toFixed(2)} (err ${bandsErr.toExponential(2)})`);

  // 6. Acid (+0.5) beside base (−0.5) swept by soap: exact net conservation and mutual cancellation.
  const cancel = await runScene(page, {
    N: 128, steps: 60, soap: 1, seconds: SECONDS, ringTrack: true,
    setupFn: `
      lab.solver().addMix(0.45, 0.5, 0.06, { acid: 0.5 });
      lab.solver().addMix(0.55, 0.5, 0.06, { acid: -0.5 });
      lab.solver().addMix(0.50, 0.5, 0.08, { soap: 1 });
    `,
  });
  // Near-zero net total, so compare against initial |sum| via peak scale (1e-4 of spot sum ≈ 1e-4 * 25).
  const netAbsErr = Math.abs(cancel.s1.sum - cancel.s0.sum);
  const netScale = 0.5 * Math.PI * 0.06 * 0.06 * 128 * 128;
  check('6. acid beside base swept by soap cancels and keeps net acidity to 1e-4',
    cancel.worstMax <= cancel.s0.max + HEAP_TOL
      && cancel.worstMin >= cancel.s0.min - HEAP_TOL
      && cancel.s1.maxAbs < cancel.s0.maxAbs * FALL_SHARE
      && netAbsErr / netScale <= KEPT,
    `max ${cancel.s0.max.toFixed(4)} → ${cancel.s1.max.toFixed(4)}, min ${cancel.s0.min.toFixed(4)} → ${cancel.s1.min.toFixed(4)}, net drift ${netAbsErr.toExponential(2)} (${(netAbsErr / netScale).toExponential(2)} of one spot)`);

  // 7. Grid independence: 128² vs 256² for an acid spot spread by a central soap burst.
  const spreadSetup = `
    lab.solver().addMix(0.5, 0.5, 0.06, { acid: 0.8 });
    lab.solver().addMix(0.5, 0.5, 0.06, { soap: 1 });
  `;
  const g128 = await runScene(page, { N: 128, steps: 60, soap: 1, seconds: SECONDS, setupFn: spreadSetup });
  const g256 = await runScene(page, { N: 256, steps: 60, soap: 1, seconds: SECONDS, setupFn: spreadSetup });
  const grow128 = g128.s1.r2 - g128.s0.r2;
  const grow256 = g256.s1.r2 - g256.s0.r2;
  const gridRel = Math.abs(grow256 / Math.max(grow128, 1e-12) - 1);
  const err128 = relErr(g128.s1, g128.s0);
  const err256 = relErr(g256.s1, g256.s0);
  check('7. an acid spot spread by soap grows the same on 128² and 256² and keeps total acid to 1e-4',
    gridRel <= GRID_REL && err128 <= KEPT && err256 <= KEPT && grow128 > 1e-4,
    `r² grows ${grow128.toExponential(3)} at 128², ${grow256.toExponential(3)} at 256² (rel diff ${(gridRel * 100).toFixed(1)}%, bar ${GRID_REL * 100}%; err ${err128.toExponential(2)}, ${err256.toExponential(2)})`);

  check('8. no GPU pass failed validation', gpuErrors.length === 0, gpuErrors.join(', '));
} finally {
  await close();
}

const failed = checks.filter((c) => !c.ok);
console.log(`\n${checks.length - failed.length}/${checks.length} checks passed\n`);
if (failed.length) process.exit(1);

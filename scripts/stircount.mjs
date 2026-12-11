#!/usr/bin/env node
/**
 * The count and sizes of oil drops broken out of one pool by a stir at three
 * rates (PLAN 47z-2, 47z-2c). Reuses `scripts/droplaw.mjs`'s lab setup on the
 * open thin gap at 512² (where the 2 mm gap is 5.1 cells, Oil Tension 0.9,
 * plate level).
 *
 *   npm run stircount
 *   npm run stircount -- --owed=count,exponent,span
 *
 * Physics. A drop of oil between two glasses sheared past its confined
 * critical capillary number stretches and splits until each surviving piece is
 * under the critical size, where Darcy's rounding balances the shear:
 * ε = γ̇ R³ / (6 M σ), so R_max ∝ γ̇^(−1/3), the drop count rises with the
 * stir rate, and the pieces span at least a factor of ten in radius at the
 * top rate (from beads at the gap's scale to bodies the stir could not
 * stretch).
 *
 * Rates and controls. `turbScale` = 2, 4, 8 (factor of 2 apart; 4 is
 * `stirOf(1)`). At 0.5, 1, 2 with `BASE.dt` (0.004, 300 steps = 5 s), the pool
 * does not break up (1 → 1 → 1, R_max 63.94 → 63.87 → 61.91 cells). At 2, 4, 8:
 * raw R_max falls as rate^(−0.351) (61.91 → 49.82 → 38.07 cells) and top-rate
 * span reads 27.55×, while count goes 1 → 5 → 3. However, at rate 8 only 35.7%
 * of the laid oil remains above c = 0.5 (4,592 of 12,883 cells), and the
 * zero-tension control (`oilTension = 0`) gives almost identical apparent
 * numbers (count 1 → 6 → 2, R_max 61.75 → 50.17 → 37.93, exponent −0.352,
 * span 16.30×, 4,537 cells ≥ 0.5) purely from advection smearing below 0.5. So
 * `exponent` and `span` require at least 70% of the laid oil to stay above
 * c = 0.5 at every rate (drops surviving as drops, not smeared to haze), and all
 * three lines are marked `--owed=count,exponent,span` until PLAN 53-16.
 *
 * Owed lines (the convention of `bubbleair.mjs` and `shaderdials.mjs`): an id
 * in `--owed=` prints `owed` while its line fails in main's state, and turns
 * red the day it passes so the PR that fixes the solver removes that id from
 * `--owed` in `scripts/checks.json`. Running `npm run stircount` without
 * `--owed=` holds every line to its bar.
 */
import { openLab } from './lab.mjs';

const IDS = ['count', 'exponent', 'span'];
const flag = process.argv.find((a) => a.startsWith('--owed='));
const owed = new Set(flag ? flag.slice('--owed='.length).split(',').filter(Boolean) : []);
const RATES = [2, 4, 8];
const MIN_DROP_OIL_SHARE = 0.70;

const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ name, ok: !!ok, detail });
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};
const checkOwed = (id, name, ok, detail, mainState = true) => {
  if (!owed.has(id)) return check(name, ok, detail);
  if (ok) return check(name, false, `${detail}; it passes, so it is no longer owed: take "${id}" out of --owed`);
  if (!mainState) return check(name, false, `${detail}; owed, but the run itself failed`);
  console.log(` owed  ${name} — ${detail}`);
  return true;
};

const unknown = [...owed].filter((id) => !IDS.includes(id));
if (unknown.length) {
  check('every id in --owed is a line of stircount.mjs', false, `unknown: ${unknown.join(', ')} (known: ${IDS.join(', ')})`);
}

const N = 512;
const TENSION = 0.9;
const POOL_R = 0.125; // quarter of the dish across (47z-2: R = 64 cells at 512²)
const SECONDS = 5;
const SPECK = 6; // cells, 4-connected region over 0.5 oil (diameter ~2.8 cells, matching filmhold.mjs / classicdish.mjs)
const DISH_R = 0.49;

const { page, close } = await openLab();
const gpuErrors = [];
page.on('pageerror', (e) => gpuErrors.push(String(e).slice(0, 200)));
page.on('console', (q) => { if (/gpu error|device lost|validation/i.test(q.text())) gpuErrors.push(q.text().slice(0, 200)); });

let results;
try {
  results = await page.evaluate(async ({ N, TENSION, POOL_R, SECONDS, SPECK, DISH_R, RATES }) => {
    const T = {
      thinGap: 1,
      gapThickness: 0.45,
      gapSpring: 0,
      oilTension: TENSION,
      oilBodies: 0,
      diff: 0,
      turbDetail: 3,
    };
    const steps = Math.round(SECONDS / lab.stepSeconds);
    const out = [];

    for (const rate of RATES) {
      await lab.create(N, N);
      await lab.step(1, T);
      lab.setTime(0);
      lab.solver().layOil(() => 0);
      lab.solver().layOil((x, y, n) => {
        const d = Math.hypot((x - 0.5) * n, (y - 0.5) * n);
        return Math.max(0, Math.min(1, 0.5 + (POOL_R * n - d) / 2));
      });

      const mx0 = await lab.chemistry('mix');
      if (!mx0) throw new Error('stircount: missing initial mix field');
      let oilBefore = 0;
      for (let q = 0; q < mx0.n * mx0.n; q++) oilBefore += mx0.data[q * 4];

      // Step in two halves so we sample flow speed mid-stir once Φ is warm.
      const half = Math.floor(steps / 2);
      await lab.step(half, { ...T, turbScale: rate });
      const vMid = await lab.field('vel');
      if (!vMid || vMid.length !== N * N * 4) throw new Error('stircount: missing or mismatched vel field');
      let sumSq = 0;
      let vCells = 0;
      for (let j = 0; j < N; j++) {
        for (let i = 0; i < N; i++) {
          const u = (i + 0.5) / N - 0.5;
          const w = (j + 0.5) / N - 0.5;
          if (u * u + w * w <= 0.45 * 0.45) {
            const o = (i + j * N) * 4;
            sumSq += vMid[o] * vMid[o] + vMid[o + 1] * vMid[o + 1];
            vCells++;
          }
        }
      }
      const rmsVel = Math.sqrt(sumSq / Math.max(1, vCells));

      await lab.step(steps - half, { ...T, turbScale: rate });

      const mx = await lab.chemistry('mix');
      if (!mx) throw new Error('stircount: missing final mix field');
      const n = mx.n;
      const d = mx.data;
      let oilAfter = 0;
      let overHalf = 0;
      for (let q = 0; q < n * n; q++) {
        const c = d[q * 4];
        oilAfter += c;
        if (c >= 0.5) overHalf++;
      }

      // 4-connected oil regions (c >= 0.5) inside the dish.
      const seen = new Uint8Array(n * n);
      const stack = new Int32Array(n * n);
      const rawAreas = [];
      const areas = [];
      for (let q = 0; q < n * n; q++) {
        if (seen[q] || d[q * 4] < 0.5) continue;
        const x0 = q % n;
        const y0 = (q - x0) / n;
        if (Math.hypot((x0 + 0.5) / n - 0.5, (y0 + 0.5) / n - 0.5) > DISH_R) continue;
        seen[q] = 1;
        let sp = 0;
        stack[sp++] = q;
        let area = 0;
        while (sp > 0) {
          const cur = stack[--sp];
          area++;
          const cx = cur % n;
          const cy = (cur - cx) / n;
          if (cx > 0) { const nb = cur - 1; if (!seen[nb] && d[nb * 4] >= 0.5) { seen[nb] = 1; stack[sp++] = nb; } }
          if (cx + 1 < n) { const nb = cur + 1; if (!seen[nb] && d[nb * 4] >= 0.5) { seen[nb] = 1; stack[sp++] = nb; } }
          if (cy > 0) { const nb = cur - n; if (!seen[nb] && d[nb * 4] >= 0.5) { seen[nb] = 1; stack[sp++] = nb; } }
          if (cy + 1 < n) { const nb = cur + n; if (!seen[nb] && d[nb * 4] >= 0.5) { seen[nb] = 1; stack[sp++] = nb; } }
        }
        rawAreas.push(area);
        if (area >= SPECK) areas.push(area);
      }

      areas.sort((a, b) => b - a);
      const radii = areas.map((a) => Math.sqrt(a / Math.PI));
      const largestRadius = radii.length ? radii[0] : 0;
      const smallestRadius = radii.length ? radii[radii.length - 1] : 0;
      const span = smallestRadius > 0 ? largestRadius / smallestRadius : 0;

      out.push({
        rate,
        steps,
        thin: lab.thinLive(),
        oilBefore,
        oilAfter,
        overHalf,
        rmsVel,
        rawCount: rawAreas.length,
        count: areas.length,
        largestRadius,
        smallestRadius,
        span,
        topRadii: radii.slice(0, 6),
      });
    }
    return out;
  }, { N, TENSION, POOL_R, SECONDS, SPECK, DISH_R, RATES });
} finally {
  await close();
}

const expectedOil = Math.PI * (POOL_R * N) ** 2;
const oilTol = 0.005;
const finiteOk = Array.isArray(results) && results.length === RATES.length
  && results.every((r) => [r.oilBefore, r.oilAfter, r.rmsVel, r.largestRadius, r.smallestRadius, r.span].every(Number.isFinite));
const poolOk = finiteOk && results.every((r) => r.thin && Math.abs(r.oilBefore / expectedOil - 1) < 0.02 && Math.abs(r.oilAfter / r.oilBefore - 1) < oilTol);
const speedOk = finiteOk && results[0].rmsVel > 1e-4
  && Math.abs((results[1].rmsVel / results[0].rmsVel) / (results[1].rate / results[0].rate) - 1) < 0.25
  && Math.abs((results[2].rmsVel / results[0].rmsVel) / (results[2].rate / results[0].rate) - 1) < 0.25;
const runOk = gpuErrors.length === 0 && poolOk && speedOk;

check('0. every run ran the thin gap with no GPU errors, laid the pool and conserved its oil, and scaled the stir flow',
  runOk,
  gpuErrors.length ? gpuErrors[0] : results.map((r) => `rate ${r.rate}: oil ${r.oilBefore.toFixed(0)}→${r.oilAfter.toFixed(0)} (${(100 * r.overHalf / r.oilBefore).toFixed(1)}% >= 0.5), rmsVel ${r.rmsVel.toFixed(3)}`).join('; '));

for (const r of results) {
  console.log(`   rate ${r.rate}: count=${r.count} (raw ${r.rawCount}), R_max=${r.largestRadius.toFixed(2)} cells, R_min=${r.smallestRadius.toFixed(2)} cells, span=${r.span.toFixed(2)}x, overHalf=${r.overHalf} (${(100 * r.overHalf / r.oilBefore).toFixed(1)}%), top=[${r.topRadii.map((x) => x.toFixed(1)).join(', ')}]`);
}

// Fit R_max = C * rate^exponent across the three rates.
let exponent = NaN;
let maxLawErr = Infinity;
if (finiteOk && results.every((r) => r.largestRadius > 0)) {
  const xs = results.map((r) => Math.log(r.rate));
  const ys = results.map((r) => Math.log(r.largestRadius));
  const xm = xs.reduce((a, b) => a + b, 0) / xs.length;
  const ym = ys.reduce((a, b) => a + b, 0) / ys.length;
  const sxx = xs.reduce((a, x) => a + (x - xm) ** 2, 0);
  const sxy = xs.reduce((a, x, i) => a + (x - xm) * (ys[i] - ym), 0);
  exponent = sxy / sxx;
  const logC = results.reduce((a, r) => a + Math.log(r.largestRadius) + (1 / 3) * Math.log(r.rate), 0) / results.length;
  const C = Math.exp(logC);
  maxLawErr = Math.max(...results.map((r) => Math.abs(r.largestRadius / (C * r.rate ** (-1 / 3)) - 1)));
}

const minOverHalfShare = finiteOk ? Math.min(...results.map((r) => r.overHalf / r.oilBefore)) : 0;
const dropsSurvive = minOverHalfShare >= MIN_DROP_OIL_SHARE;
const countOk = finiteOk && dropsSurvive && results[0].count >= 1 && results[0].count < results[1].count && results[1].count < results[2].count;
const expOk = Number.isFinite(exponent) && Number.isFinite(maxLawErr) && dropsSurvive && Math.abs(exponent / (-1 / 3) - 1) <= 0.30 && maxLawErr <= 0.30;
const top = finiteOk ? results[results.length - 1] : null;
const spanOk = !!top && dropsSurvive && top.count >= 2 && top.span >= 10;

checkOwed('count', '1. drop count rises with the stir rate', countOk,
  `counts ${results.map((r) => r.count).join(' → ')} at rates ${RATES.join(', ')} (min >= 0.5 share ${(100 * minOverHalfShare).toFixed(1)}%, bar ${(100 * MIN_DROP_OIL_SHARE).toFixed(0)}%)`, runOk);
checkOwed('exponent', '2. largest surviving drop radius falls as rate^(-1/3) within 30%', expOk,
  `fitted exponent ${Number.isFinite(exponent) ? exponent.toFixed(3) : 'NaN'} (target -0.333, max residual ${(100 * maxLawErr).toFixed(1)}%), R_max ${results.map((r) => r.largestRadius.toFixed(2)).join(' → ')} cells (min >= 0.5 share ${(100 * minOverHalfShare).toFixed(1)}%, bar ${(100 * MIN_DROP_OIL_SHARE).toFixed(0)}%)`, runOk);
checkOwed('span', '3. drop sizes span at least a factor of ten at the top rate', spanOk,
  top ? `top rate ${top.rate}: span ${top.span.toFixed(2)}x (R_max ${top.largestRadius.toFixed(2)}, R_min ${top.smallestRadius.toFixed(2)}, count ${top.count}, ${(100 * top.overHalf / top.oilBefore).toFixed(1)}% >= 0.5)` : 'no top rate', runOk);

const failed = checks.filter((c) => !c.ok);
console.log(`\n${checks.length - failed.length}/${checks.length} checks passed${owed.size ? ` (${owed.size} owed)` : ''}`);
process.exit(failed.length ? 1 : 0);

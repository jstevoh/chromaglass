#!/usr/bin/env node
/**
 * The count and sizes of oil drops broken out of one pool by a stir at three
 * rates (PLAN 47z-2, 47z-2c), with a known-answer control for the counter, a
 * still control and a weak-tension run inside the script. Reuses
 * `scripts/droplaw.mjs`'s setting: the open thin gap at 512², where the 2 mm
 * gap is 5.1 cells, Oil Tension 0.9.
 *
 *   npm run stircount
 *   npm run stircount -- --owed=count,exponent,span
 *
 * Physics. A drop of oil between two glasses, sheared past its confined
 * critical capillary number, stretches and splits until each surviving piece is
 * under the critical size, where the rounding pressure of its rim balances the
 * shear: ε = γ̇ R³ / (6 M σ) with M = h²/12μ, so R_max = (6 M σ ε_c / γ̇)^(1/3):
 * it falls as γ̇^(−1/3) (not σ/μγ̇ as in a free emulsion) and rises as σ^(1/3).
 * With the oil conserved and the sizes self-similar, the count goes as
 * R_max^(−2), so as γ̇^(2/3); and at the top rate the pieces span at least a
 * factor of ten in radius, from beads at the gap's own scale to bodies the
 * stir could not stretch.
 *
 * What a drop is here. A 4-connected region of the oil fraction at c ≥ 0.5,
 * wholly inside r 0.47 of the dish, of at least π·2.5² ≈ 20 cells at 512² (a
 * radius of half the 5.1-cell gap), and wide enough to hold a disc of 0.9 of
 * that radius (some cell whose every neighbour within 2.25 cells is oil). The
 * floor is the physics, not a noise filter: a piece narrower than the gap is
 * no longer a pancake between the glasses, the confined law above stops
 * holding (47k's thread curvature takes it), and what dissolves under three
 * cells is 28k-3's. The width test is the review of this script's first
 * rebuild: by area alone a one-cell thread 25 cells long counted as a drop of
 * radius 2.8, so one thread beside a body made "span ≥ 10", and one-cell
 * stripes counted as 49 drops. Regions under the area floor (`specks`), long
 * and thin ones (`threads`) and ones reaching the wall (`rim`, oil smeared
 * round the dish edge) are tallied and printed, never scored.
 *
 * History. The first version (#1451, closed) counted from a 6-cell speck, so
 * its smallest region was always the speck floor and "span ≥ 10" only said "the
 * largest drop is over 13.8 cells and one speck survived". On main (#1451's
 * Metal run, 2026-12-11) the tension plate read count 1 → 5 → 3, R_max 61.91 →
 * 49.82 → 38.07 cells (exponent −0.351) while only 35.7% of the laid oil
 * stayed at c ≥ 0.5 at rate 8; the same plate at `oilTension = 0` read
 * exponent −0.352: the fall in R_max was the stir smearing the pool's edge,
 * which needs no tension at all.
 *
 * What answers that. (a) Survival, measured as mass: the oil inside counted
 * drops must hold 70% of the laid oil at every rate, and the drops' mean
 * fraction must be at least 0.85, so oil spread thinly just over c = 0.5 (a
 * smear reads 182% by a count of cells, the rebuild's first measure) does not
 * pass as drops. (b) The law's σ^(1/3): one more run at rate 4 with the
 * tension cut to an eighth (0.1125, above every `oilTension > 0` switch in the
 * solver) must leave R_max at half the full tension's, within 30%. A zero-
 * tension run cannot be that control: `oilTension > 0` switches whole stages
 * (the Cahn–Hilliard separation in `filmDrain.ts`, the mix force and the oil
 * carrier in `fluid.ts`), so "tension 0" is not the same plate without
 * tension, and a build that sharpened edges whenever the switch is on but
 * whatever σ is would have passed it. Its run is kept at rate 8 and printed
 * for reading only. (c) The count must rise by the law's 4^(2/3) = 2.52 from
 * rate 2 to rate 8 (within 30%), to at least 5 drops, not merely rise.
 * (d) The span is not read from the smallest region: three drops that pass the
 * width test must sit at a tenth of R_max or under.
 *
 * Controls. 0c lays a known set before any step (discs of radius 30, 12, 6
 * and 3 cells, two of 1.5 and a 1 × 25 thread) and reads it back: four drops
 * within 5% of their radii, two specks and one thread. 0b is the same pool
 * with no stir (`turbScale = 0`): the flow under a tenth of rate 2's, and the
 * laid pool read back as one drop of 64 cells within 5%.
 *
 * Rates and bars. `turbScale` = 2, 4, 8 (a factor of 2 apart; 4 is
 * `stirOf(1)`). At 0.5, 1, 2 the pool did not break (1 → 1 → 1 on #1451's run).
 * The fit's residual bar is 15%: over a factor of four in rate a flat R_max
 * reads 26% against the best −1/3 line, so 30% (the rebuild's first bar) could
 * not fail on its own. Six runs of 5 s (300 steps) at 512²; how long that
 * takes on Metal has not been measured (docs/plan/needs asks the Air for it),
 * so it sits in the Mac's `plate` shard with a 20-minute bound and never in a
 * lab part (SwiftShader takes about 5 s a step at 512²). `--n=` and
 * `--seconds=` exist for a smoke run of the code only; the bars are written
 * for 512 and 5 s, and `checks.json` passes neither. Line 0c always runs at
 * 512: it never steps.
 *
 * Owed lines (the convention of `bubbleair.mjs` and `shaderdials.mjs`): an id
 * in `--owed=` prints `owed` while its line fails in main's state, and turns
 * red the day it passes, so the PR that fixes the solver takes that id out of
 * `--owed` in `scripts/checks.json`. An owed line whose run or controls failed
 * is red, not owed. Running `npm run stircount` without `--owed=` holds every
 * line to its bar.
 */
import { openLab } from './lab.mjs';

const IDS = ['count', 'exponent', 'span'];
const arg = (name) => process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
const owed = new Set((arg('owed') ?? '').split(',').filter(Boolean));
const RATES = [2, 4, 8];
const MIN_DROP_OIL_SHARE = 0.70;  // of the laid oil, inside counted drops, at every rate
const MIN_DROP_MEAN_C = 0.85;     // the drops' mean oil fraction: drops, not a thin smear
const LAW_BAND = 0.30;            // exponent, count ratio and σ ratio, each within 30% of the law
const LAW_RESIDUAL = 0.15;        // a flat R_max reads 26% over rates 2-8

const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ name, ok: !!ok, detail });
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};
let controlsOk = true;
const control = (name, ok, detail) => { if (!ok) controlsOk = false; check(name, ok, detail); };
const checkOwed = (id, name, ok, detail) => {
  if (!owed.has(id)) return check(name, ok, detail);
  if (ok) return check(name, false, `${detail}; it passes, so it is no longer owed: take "${id}" out of --owed`);
  if (!controlsOk) return check(name, false, `${detail}; owed, but the run or a control failed, so it measured nothing`);
  console.log(` owed  ${name} — ${detail}`);
};

const unknown = [...owed].filter((id) => !IDS.includes(id));
if (unknown.length) {
  check('every id in --owed is a line of stircount.mjs', false, `unknown: ${unknown.join(', ')} (known: ${IDS.join(', ')})`);
}

const N = Number(arg('n') ?? 512);
const SECONDS = Number(arg('seconds') ?? 5);
const TENSION = 0.9;
const WEAK = TENSION / 8;     // 0.1125: above every `oilTension > 0` switch, an eighth of σ
const POOL_R = 0.125;         // a quarter of the dish across (47z-2: R = 64 cells at 512²)
const DROP_R_512 = 2.5;       // half the 5.1-cell gap at 512², in cells
const RIM_R = 0.47;           // a region reaching past this is oil on the wall, not a drop
const KNOWN = { discs: [30, 12, 6, 3], specks: [1.5, 1.5], thread: [1, 25] }; // line 0c, at 512

const { page, close } = await openLab();
const gpuErrors = [];
page.on('pageerror', (e) => gpuErrors.push(String(e).slice(0, 200)));
page.on('console', (q) => { if (/gpu error|device lost|validation/i.test(q.text())) gpuErrors.push(q.text().slice(0, 200)); });

const RUNS = [
  ...RATES.map((rate) => ({ tag: 'tension', rate, tension: TENSION })),
  { tag: 'weak', rate: 4, tension: WEAK },
  { tag: 'zero', rate: 8, tension: 0 },
  { tag: 'still', rate: 0, tension: TENSION },
];

let all;
let known;
try {
  ({ all, known } = await page.evaluate(async ({ N, SECONDS, POOL_R, DROP_R_512, RIM_R, RUNS, KNOWN }) => {
    // The counter. Every region of c >= 0.5 (4-connected) is sorted into a
    // drop, a speck (under the area floor), a thread (over it, but with no cell
    // whose disc of 0.9 of the floor's radius is all oil) or rim (some cell past
    // RIM_R). Drops carry their area and their summed oil.
    function countDrops(d, n, dropR) {
      const floor = Math.PI * dropR * dropR;
      const T = 0.9 * dropR;
      const offs = [];
      const t = Math.ceil(T);
      for (let dj = -t; dj <= t; dj++) for (let di = -t; di <= t; di++) if (di * di + dj * dj <= T * T) offs.push([di, dj]);
      const oil = (i, j) => i >= 0 && j >= 0 && i < n && j < n && d[(i + j * n) * 4] >= 0.5;
      const seen = new Uint8Array(n * n);
      const stack = new Int32Array(n * n);
      const drops = [];
      let specks = 0, threads = 0, rim = 0, rimMass = 0;
      for (let q = 0; q < n * n; q++) {
        if (seen[q] || d[q * 4] < 0.5) continue;
        seen[q] = 1;
        let sp = 0;
        stack[sp++] = q;
        let area = 0, mass = 0, core = false, wall = false;
        while (sp > 0) {
          const cur = stack[--sp];
          area++;
          mass += d[cur * 4];
          const cx = cur % n;
          const cy = (cur - cx) / n;
          if (Math.hypot((cx + 0.5) / n - 0.5, (cy + 0.5) / n - 0.5) > RIM_R) wall = true;
          if (!core && offs.every(([di, dj]) => oil(cx + di, cy + dj))) core = true;
          if (cx > 0) { const nb = cur - 1; if (!seen[nb] && d[nb * 4] >= 0.5) { seen[nb] = 1; stack[sp++] = nb; } }
          if (cx + 1 < n) { const nb = cur + 1; if (!seen[nb] && d[nb * 4] >= 0.5) { seen[nb] = 1; stack[sp++] = nb; } }
          if (cy > 0) { const nb = cur - n; if (!seen[nb] && d[nb * 4] >= 0.5) { seen[nb] = 1; stack[sp++] = nb; } }
          if (cy + 1 < n) { const nb = cur + n; if (!seen[nb] && d[nb * 4] >= 0.5) { seen[nb] = 1; stack[sp++] = nb; } }
        }
        if (wall) { rim++; rimMass += mass; }
        else if (area < floor) specks++;
        else if (!core) threads++;
        else drops.push({ area, mass });
      }
      drops.sort((a, b) => b.area - a.area);
      return { drops, specks, threads, rim, rimMass };
    }

    // Line 0c: a known set laid on a fresh 512² plate and read back, no step.
    await lab.create(512, 512);
    await lab.step(1, { thinGap: 1, gapThickness: 0.45, gapSpring: 0, oilBodies: 0 });
    const centres = [[160, 160], [330, 170], [200, 330], [320, 320], [256, 256], [280, 230]];
    const radii = [...KNOWN.discs, ...KNOWN.specks];
    lab.solver().layOil((x, y, n) => {
      const px = x * n, py = y * n;
      for (let k = 0; k < radii.length; k++) {
        const [cx, cy] = centres[k];
        if (Math.hypot(px - (cx + 0.5), py - (cy + 0.5)) <= radii[k]) return 1;
      }
      const [w, h] = KNOWN.thread;
      if (px >= 380 && px < 380 + w && py >= 200 && py < 200 + h) return 1;
      return 0;
    });
    const km = await lab.chemistry('mix');
    if (!km) throw new Error('stircount: missing mix field for the known set');
    const kc = countDrops(km.data, km.n, DROP_R_512);
    const known = { n: km.n, radii: kc.drops.map((r) => Math.sqrt(r.area / Math.PI)), specks: kc.specks, threads: kc.threads, rim: kc.rim };

    const dropR = DROP_R_512 * (N / 512);
    const steps = Math.round(SECONDS / lab.stepSeconds);
    const out = [];
    for (const run of RUNS) {
      const T = {
        thinGap: 1,
        gapThickness: 0.45,
        gapSpring: 0,
        oilTension: run.tension,
        oilBodies: 0,
        diff: 0,
        turbDetail: 3,
      };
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

      // Two halves, so the flow speed is read mid-stir once the forcing is warm.
      const half = Math.floor(steps / 2);
      await lab.step(half, { ...T, turbScale: run.rate });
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
      await lab.step(steps - half, { ...T, turbScale: run.rate });

      const mx = await lab.chemistry('mix');
      if (!mx) throw new Error('stircount: missing final mix field');
      let oilAfter = 0;
      for (let q = 0; q < mx.n * mx.n; q++) oilAfter += mx.data[q * 4];
      const c = countDrops(mx.data, mx.n, dropR);
      const radii = c.drops.map((r) => Math.sqrt(r.area / Math.PI));
      const dropMass = c.drops.reduce((a, r) => a + r.mass, 0);
      const dropArea = c.drops.reduce((a, r) => a + r.area, 0);
      out.push({
        ...run,
        steps,
        thin: lab.thinLive(),
        oilBefore,
        oilAfter,
        rmsVel,
        count: radii.length,
        radii,
        specks: c.specks,
        threads: c.threads,
        rim: c.rim,
        rimMass: c.rimMass,
        dropMass,
        meanC: dropArea > 0 ? dropMass / dropArea : 0,
        largestRadius: radii.length ? radii[0] : 0,
      });
    }
    return { all: out, known };
  }, { N, SECONDS, POOL_R, DROP_R_512, RIM_R, RUNS, KNOWN }));
} finally {
  await close();
}

const ten = all.filter((r) => r.tag === 'tension');
const weak = all.find((r) => r.tag === 'weak');
const zero = all.find((r) => r.tag === 'zero');
const still = all.find((r) => r.tag === 'still');
const expectedOil = Math.PI * (POOL_R * N) ** 2;
const finite = (rs) => rs.every((r) => [r.oilBefore, r.oilAfter, r.rmsVel, r.largestRadius, r.dropMass, r.meanC].every(Number.isFinite));
const share = (r) => r.dropMass / r.oilBefore;
const survives = (r) => share(r) >= MIN_DROP_OIL_SHARE && r.meanC >= MIN_DROP_MEAN_C;
const pct = (x) => `${(100 * x).toFixed(1)}%`;

const describe = (r) => `${r.tag} σ ${r.tension} rate ${r.rate}: ${r.count} drops (+${r.specks} specks, ${r.threads} threads, ${r.rim} on the rim holding ${pct(r.rimMass / r.oilBefore)}), R_max ${r.largestRadius.toFixed(2)} cells, ${pct(share(r))} of the oil in drops at mean c ${r.meanC.toFixed(2)}, oil ${r.oilBefore.toFixed(0)}→${r.oilAfter.toFixed(0)}, rmsVel ${r.rmsVel.toExponential(3)}, radii [${r.radii.slice(0, 8).map((x) => x.toFixed(1)).join(', ')}${r.radii.length > 8 ? ', …' : ''}]`;
for (const r of all) console.log(`   ${describe(r)}`);
console.log(`   a drop is at least ${(Math.PI * (DROP_R_512 * N / 512) ** 2).toFixed(1)} cells (radius ${(DROP_R_512 * N / 512).toFixed(2)}, half the gap) holding a disc of ${(0.9 * DROP_R_512 * N / 512).toFixed(2)}, at N=${N}, ${SECONDS} s`);

// Line 0: every stirred run ran the gap, laid the pool at its area, kept its
// oil within 0.5%, and its flow scaled with the stir rate within 25%; the
// weak-tension run's flow matches rate 4's within 25%, so the σ ratio is read
// at the same stir.
const stirred = [...ten, weak];
const pool = stirred.every((r) => r && r.thin && Math.abs(r.oilBefore / expectedOil - 1) < 0.02 && Math.abs(r.oilAfter / r.oilBefore - 1) < 0.005);
const speed = ten.length === RATES.length && ten[0].rmsVel > 1e-4
  && ten.slice(1).every((r) => Math.abs((r.rmsVel / ten[0].rmsVel) / (r.rate / ten[0].rate) - 1) < 0.25)
  && !!weak && Math.abs(weak.rmsVel / ten[1].rmsVel - 1) < 0.25;
control('0. every stirred run ran the thin gap with no GPU errors, laid the pool, kept its oil within 0.5%, its flow scaled with the stir within 25%, and the weak-tension run stirred as hard as rate 4',
  gpuErrors.length === 0 && finite(all) && pool && speed,
  gpuErrors.length ? gpuErrors[0] : `pool ${pool ? 'ok' : 'NOT ok'}, speed ${speed ? 'ok' : 'NOT ok'} (rmsVel ${ten.map((r) => r.rmsVel.toExponential(2)).join(' → ')}, weak ${weak?.rmsVel.toExponential(2)})`);

const stillPoolR = POOL_R * N;
control('0b. with no stir the flow stays under a tenth of rate 2\'s, and the counter finds the laid pool as one drop of its laid radius (within 5%)',
  !!still && still.thin && ten.length > 0 && still.rmsVel < 0.1 * ten[0].rmsVel
    && still.count === 1 && Math.abs(still.largestRadius / stillPoolR - 1) < 0.05,
  still ? `rmsVel ${still.rmsVel.toExponential(3)} against rate 2's ${ten[0]?.rmsVel.toExponential(3)}; ${still.count} drops, R ${still.largestRadius.toFixed(2)} against ${stillPoolR.toFixed(2)} cells` : 'no still run');

const knownOk = known.radii.length === KNOWN.discs.length
  && KNOWN.discs.every((R, k) => Math.abs(known.radii[k] / R - 1) < 0.05)
  && known.specks === KNOWN.specks.length && known.threads === 1 && known.rim === 0;
control(`0c. a laid set of discs (radius ${KNOWN.discs.join(', ')}), two specks of ${KNOWN.specks[0]} and a ${KNOWN.thread.join(' × ')} thread reads back as ${KNOWN.discs.length} drops within 5%, ${KNOWN.specks.length} specks and one thread`,
  knownOk,
  `read ${known.radii.length} drops [${known.radii.map((x) => x.toFixed(2)).join(', ')}], ${known.specks} specks, ${known.threads} threads, ${known.rim} on the rim (at ${known.n}²)`);

// The scored lines, on the tension runs. Survival gates every one of them.
const surviveAll = ten.length === RATES.length && ten.every(survives) && !!weak && survives(weak);
const surviveNote = `in drops ${ten.map((r) => pct(share(r))).join(', ')}${weak ? `, weak ${pct(share(weak))}` : ''} (bar ${pct(MIN_DROP_OIL_SHARE)}), mean c ${ten.map((r) => r.meanC.toFixed(2)).join(', ')} (bar ${MIN_DROP_MEAN_C})`;

const counts = ten.map((r) => r.count);
const countRatio = counts[0] > 0 ? counts[counts.length - 1] / counts[0] : 0;
const COUNT_LAW = (RATES[RATES.length - 1] / RATES[0]) ** (2 / 3);
checkOwed('count', `1. the drop count rises as rate^(2/3): ${RATES[RATES.length - 1]}'s over ${RATES[0]}'s within 30% of ${COUNT_LAW.toFixed(2)}, at least 5 drops at the top rate`,
  surviveAll && counts.every((x, k) => k === 0 || x > counts[k - 1]) && counts[counts.length - 1] >= 5 && Math.abs(countRatio / COUNT_LAW - 1) <= LAW_BAND,
  `counts ${counts.join(' → ')} at rates ${RATES.join(', ')}, ratio ${countRatio.toFixed(2)}; ${surviveNote}`);

let exponent = NaN;
let residual = Infinity;
if (ten.every((r) => r.largestRadius > 0)) {
  const xs = ten.map((r) => Math.log(r.rate));
  const ys = ten.map((r) => Math.log(r.largestRadius));
  const xm = xs.reduce((a, b) => a + b, 0) / xs.length;
  const ym = ys.reduce((a, b) => a + b, 0) / ys.length;
  exponent = xs.reduce((a, x, i) => a + (x - xm) * (ys[i] - ym), 0) / xs.reduce((a, x) => a + (x - xm) ** 2, 0);
  const C = Math.exp(ten.reduce((a, r) => a + Math.log(r.largestRadius) + Math.log(r.rate) / 3, 0) / ten.length);
  residual = Math.max(...ten.map((r) => Math.abs(r.largestRadius / (C * r.rate ** (-1 / 3)) - 1)));
}
const SIGMA_LAW = (WEAK / TENSION) ** (1 / 3); // 0.5
const sigmaRatio = weak && ten[1]?.largestRadius > 0 ? weak.largestRadius / ten[1].largestRadius : NaN;
checkOwed('exponent', `2. the largest drop goes as (σ/rate)^(1/3): exponent within 30% of -1/3, every point within ${pct(LAW_RESIDUAL)} of the line, and an eighth of the tension at rate 4 halves it (within 30%)`,
  surviveAll && Math.abs(exponent / (-1 / 3) - 1) <= LAW_BAND && residual <= LAW_RESIDUAL && Math.abs(sigmaRatio / SIGMA_LAW - 1) <= LAW_BAND,
  `exponent ${Number.isFinite(exponent) ? exponent.toFixed(3) : 'none'}, residual ${Number.isFinite(residual) ? pct(residual) : '∞'}, R_max ${ten.map((r) => r.largestRadius.toFixed(2)).join(' → ')} cells; σ/8 at rate 4: R_max ${weak?.largestRadius.toFixed(2)}, ratio ${Number.isFinite(sigmaRatio) ? sigmaRatio.toFixed(2) : 'none'} (law ${SIGMA_LAW.toFixed(2)}); ${surviveNote}`);

const top = ten[ten.length - 1];
const small = top ? top.radii.filter((r) => r <= top.largestRadius / 10).length : 0;
checkOwed('span', '3. the drops span a factor of ten at the top rate: at least three drops (past the width test) at a tenth of the largest\'s radius or under',
  surviveAll && small >= 3,
  top ? `rate ${top.rate}: R_max ${top.largestRadius.toFixed(2)}, ${small} drops at ≤ ${(top.largestRadius / 10).toFixed(2)} cells of ${top.count}; ${surviveNote}` : 'no top rate');

if (zero) console.log(`   for reading only (not a control: oilTension 0 switches whole stages off): ${describe(zero)}`);

const failed = checks.filter((c) => !c.ok);
console.log(`\n${checks.length - failed.length}/${checks.length} checks passed${owed.size ? ` (${owed.size} owed)` : ''}`);
process.exit(failed.length ? 1 : 0);

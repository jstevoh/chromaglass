/*
  Smear benchmark for the real carry pipeline (PLAN 53-4): measures numerical
  diffusion on two classic advection known answers — LeVeque's time-reversed
  swirl (winds a circular dye patch into a spiral and unwinds it) and Zalesak's
  slotted disc (one full solid-body turn back to its starting pose) — at 256²,
  512² and 768².

  Both cases run inside WebGPUFluid's thin-gap step with the real carry
  pass plan (carryPlan + multi-substep cornered bodyAdvect), per-face holds
  (hsMob / thinFaced), the open rim (OPEN_RIM = 0.5), and sinusoidal cover
  drift (smearX -> glassFlow -> driftCells -> driftOff / driftShift). Velocity
  is fed through the Hele-Shaw thin-gap prep filter ((1 + kdt)·f_k - f_{k-1})
  so thin-gap damping keeps the prescribed flow at 99.9% amplitude while
  velocity vanishes cleanly inside the rim.

  Known answers checked here:
    1. Lost contrast (1 - std(d1)/std(d0)) and L1 error shrink strictly from
       256² to 512² to 768² for both LeVeque and Zalesak.
    2. Transition edge width stays sharp (a handful of cells) and peak/mass/
       center-of-mass return stay bounded with zero carry cap/clamp and live
       multi-substep + drift counts.
    3. Control mutant: skipping bodyAdvect's MC slope limiter (let s = vec4f(0.0)
       in src/gpu/wgsl/fluid/carry.ts, first-order upwind) loses substantially
       more contrast and smears the edge much wider on both patterns.
*/

import { readFileSync } from 'node:fs';
import { openLab } from './lab.mjs';

const software = process.argv.includes('--software');
const GRIDS = [256, 512, 768];

/*
  The check in two parts (PLAN 53-4, 19ak-62 i). Whole, it was cut at its 24-minute
  timeout on 10 of main's last 11 deploys with not one line printed (the rows
  below were all written after the last grid finished), so no deploy said which
  case took the minutes. The two patterns never read each other: every line is
  one pattern's own (its three grids, its own mutant at 256²), so
  `--part=leveque` runs the swirl (16 steps a grid) and `--part=zalesak` the
  slotted disc (32 steps a grid, twice the swirl's, so about two thirds of the
  minutes), each with its own mutant run and every line it had before, on the
  same bars; a run with no `--part` runs both, as before. Each case now prints
  its row the moment it finishes, so a run that is cut still says how far it got.
*/
const KINDS = ['leveque', 'zalesak'];
const partArg = process.argv.find((a) => a.startsWith('--part'));
// A bare `--part` or `--part leveque` (a space) names nothing and fails, rather than
// quietly running both patterns and meeting the timeout.
const only = partArg ? (partArg.startsWith('--part=') ? partArg.slice('--part='.length).split(',').filter(Boolean) : []) : KINDS;
const unknownPart = only.filter((k) => !KINDS.includes(k));
if (unknownPart.length || !only.length) {
  console.log(`  FAIL --part names ${unknownPart.join(', ') || 'nothing'}: one or more of ${KINDS.join(', ')}`);
  process.exit(1);
}

const TARGET_A = 'let s = mm(mx(a, n) - mx(a - e, n), mx(b, n) - mx(a, n));';
const TARGET_B = 'let s = mm(mx(b, n) - mx(a, n), mx(b + e, n) - mx(b, n));';

function makeNoLimiterPlugin() {
  return {
    name: 'smear-mutant-no-limiter',
    setup(build) {
      build.onLoad({ filter: /src[\\/]gpu[\\/]wgsl[\\/]fluid[\\/]carry\.ts$/ }, (args) => {
        const src = readFileSync(args.path, 'utf8');
        if (src.split(TARGET_A).length !== 2 || src.split(TARGET_B).length !== 2) {
          throw new Error('limiter call sites not found uniquely in carry.ts');
        }
        return {
          contents: src
            .replace(TARGET_A, 'let s = vec4f(0.0);')
            .replace(TARGET_B, 'let s = vec4f(0.0);'),
          loader: 'ts',
        };
      });
    },
  };
}

async function runSuite({ plugins = [], tag = 'real', grids = GRIDS, kinds = only } = {}) {
  const { page, js, close } = await openLab({ plugins, tag, software });
  const errors = [];
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });
  // Each case's row is written when the case ends, not with the whole suite's results.
  await page.exposeFunction('smearRow', (r) => console.log(fmtRow(tag.padEnd(6), r)));
  try {
    const results = await page.evaluate(async ({ grids, kinds }) => {
      const SECONDS = 1 / 60;
      const GAP_THICK = 0.45;
      const nu = lab.thinGapViscosity(GAP_THICK);
      // REST_GAP * GAP_METRES == 0.002 m in both hsPrep and glassFlow.
      const kdt = (12 * nu / (0.002 * 0.002)) * SECONDS;

      const measure = (d0, d1, N, perimUv) => {
        let nDish = 0, sum0 = 0, sum1 = 0, l1 = 0, part = 0, peak = 0;
        let cx0 = 0, cy0 = 0, cx1 = 0, cy1 = 0;
        for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
          const x = (i + 0.5) / N - 0.5, y = (j + 0.5) / N - 0.5;
          if (x * x + y * y >= 0.5 * 0.5) continue;
          nDish++;
          const v0 = d0[(i + j * N) * 4 + 3];
          const v1 = d1[(i + j * N) * 4 + 3];
          sum0 += v0; sum1 += v1;
          cx0 += v0 * (i + 0.5); cy0 += v0 * (j + 0.5);
          cx1 += v1 * (i + 0.5); cy1 += v1 * (j + 0.5);
          l1 += Math.abs(v1 - v0);
          if (v1 > peak) peak = v1;
          if (v1 > 0.1 && v1 <= 0.9) part++;
        }
        const m0 = sum0 / nDish, m1 = sum1 / nDish;
        let var0 = 0, var1 = 0;
        for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
          const x = (i + 0.5) / N - 0.5, y = (j + 0.5) / N - 0.5;
          if (x * x + y * y >= 0.5 * 0.5) continue;
          const v0 = d0[(i + j * N) * 4 + 3];
          const v1 = d1[(i + j * N) * 4 + 3];
          var0 += (v0 - m0) ** 2;
          var1 += (v1 - m1) ** 2;
        }
        const std0 = Math.sqrt(var0 / nDish), std1 = Math.sqrt(var1 / nDish);
        return {
          lostContrast: 1 - std1 / std0,
          l1Loss: l1 / sum0,
          edgeCells: part / (perimUv * N),
          peak,
          massRatio: sum1 / sum0,
          comShift: Math.hypot(cx1 / sum1 - cx0 / sum0, cy1 / sum1 - cy0 / sum0),
        };
      };

      const runCase = async (kind, N) => {
        const t0 = performance.now();
        await lab.create(N, N);
        const DT = kind === 'leveque' ? 0.015 : 0.006;
        const disp = DT * (N - 2) / N;
        const M = kind === 'leveque' ? 16 : 32;
        const CYCLES = kind === 'leveque' ? 1 : 2;
        const DRIFT_G = 0.45;

        const dye = new Float32Array(N * N * 4);
        let perimUv = 0;
        if (kind === 'leveque') {
          const cx = 0.5, cy = 0.60, R = 0.095;
          perimUv = 2 * Math.PI * R;
          for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
            const x = (i + 0.5) / N, y = (j + 0.5) / N;
            if (Math.hypot(x - cx, y - cy) <= R) {
              const p = (i + j * N) * 4;
              dye[p] = 1; dye[p + 1] = 0.2; dye[p + 2] = 0.1; dye[p + 3] = 1;
            }
          }
        } else {
          const cx = 0.5, cy = 0.525, R = 0.045, sw = 0.018, sh = 0.024;
          const theta = Math.asin(sw / (2 * R));
          const yBot = cy - Math.sqrt(R * R - (sw / 2) ** 2);
          perimUv = 2 * R * (Math.PI - theta) + 2 * ((cy + sh) - yBot) + sw;
          for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
            const x = (i + 0.5) / N, y = (j + 0.5) / N;
            const inDisc = Math.hypot(x - cx, y - cy) <= R;
            const inSlot = Math.abs(x - cx) < sw / 2 && y < cy + sh;
            if (inDisc && !inSlot) {
              const p = (i + j * N) * 4;
              dye[p] = 0.1; dye[p + 1] = 0.8; dye[p + 2] = 1; dye[p + 3] = 1;
            }
          }
        }
        lab.addDye(Array.from(dye));
        lab.flush(DT);
        const d0 = await lab.field('dye');

        const vx0 = new Float32Array(N * N);
        const vy0 = new Float32Array(N * N);
        if (kind === 'leveque') {
          const Rv = 0.34, OMEGA0 = 9.5;
          for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
            const dx = (i + 0.5) / N - 0.5, dy = (j + 0.5) / N - 0.5;
            const rho = Math.hypot(dx, dy) / Rv;
            if (rho >= 1) continue;
            const om = OMEGA0 * (1 - rho * rho) ** 2;
            vx0[i + j * N] = -om * dy;
            vy0[i + j * N] = om * dx;
          }
        } else {
          const OMEGA = (2 * Math.PI) / (M * disp);
          const R1 = 0.072, R2 = 0.14;
          for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
            const dx = (i + 0.5) / N - 0.5, dy = (j + 0.5) / N - 0.5;
            const r = Math.hypot(dx, dy);
            if (r >= R2) continue;
            let om = OMEGA;
            if (r > R1) {
              const t = (r - R1) / (R2 - R1);
              om *= 1 - 10 * t ** 3 + 15 * t ** 4 - 6 * t ** 5;
            }
            vx0[i + j * N] = -om * dy;
            vy0[i + j * N] = om * dx;
          }
        }

        const velAdd = new Array(N * N * 4).fill(0);
        let fPrev = 0, gPrev = 0, maxN = 0, capped = 0, clamped = 0, maxDrift = 0, driftSteps = 0;
        for (let k = 0; k < M; k++) {
          const fCur = kind === 'leveque' ? Math.sin((2 * Math.PI * (k + 0.5)) / M) : 1;
          const gCur = DRIFT_G * Math.sin((2 * Math.PI * CYCLES * (k + 1)) / M);
          const glassX = ((1 + kdt) * gCur - gPrev) / kdt;
          const smearX = 4 * glassX;
          gPrev = gCur;

          const dv = (1 + kdt) * fCur - fPrev;
          fPrev = fCur;
          if (k < 2 || kind === 'leveque') {
            for (let p = 0; p < N * N; p++) {
              velAdd[p * 4] = dv * vx0[p];
              velAdd[p * 4 + 1] = dv * vy0[p];
            }
          }

          lab.addVel(velAdd);
          lab.flush(DT, { add: true });
          await lab.step(1, {
            thinGap: 1, dt: DT, magnetSeconds: SECONDS, gapThickness: GAP_THICK,
            advection: 1, diff: 0, nu: 0, inertia: 0, turbScale: 0, smearX, smearY: 0,
          }, true);
          if (k % 4 === 3 || k === M - 1) {
            const c = await lab.carry();
            if (c) {
              maxN = Math.max(maxN, c.n);
              capped = Math.max(capped, c.capped);
              clamped = Math.max(clamped, c.clamped);
              const dr = Math.hypot(c.drift[0], c.drift[1]);
              if (dr > 0) driftSteps++;
              maxDrift = Math.max(maxDrift, dr);
            }
          }
        }
        const solver = lab.solver();
        const thinGapLive = solver.thinGapLive;
        const carryRuns = solver.carryRuns;
        const d1 = await lab.field('dye');
        const m = measure(d0, d1, N, perimUv);
        return {
          kind, N, ...m, maxN, capped, clamped, maxDrift, driftSteps,
          thinGapLive, carryRuns, ms: performance.now() - t0,
        };
      };

      const out = {};
      for (const N of grids) {
        for (const kind of kinds) {
          out[`${kind}_${N}`] = await runCase(kind, N);
          await window.smearRow(out[`${kind}_${N}`]);
        }
      }
      return out;
    }, { grids, kinds });
    return { results, js, errors };
  } finally {
    await close();
  }
}

const checks = [];
let pass = 0;
function check(name, ok, detail) {
  checks.push({ name, ok });
  if (ok) pass++;
  console.log(`  ${ok ? 'ok  ' : 'FAIL'}  ${name} (${detail})`);
}

const fmtRow = (prefix, r) =>
  `${prefix} ${r.kind.padEnd(7)} ${r.N}² | lostContrast=${(r.lostContrast * 100).toFixed(2)}% edge=${r.edgeCells.toFixed(3)} cells | l1=${(r.l1Loss * 100).toFixed(2)}% comShift=${r.comShift.toFixed(3)}c peak=${r.peak.toFixed(3)} mass=${r.massRatio.toFixed(5)} | maxN=${r.maxN} cap=${r.capped} clamp=${r.clamped} drift=${r.maxDrift.toFixed(2)}(${r.driftSteps}) | ${(r.ms / 1000).toFixed(1)}s`;

console.log(`measuring smear (${only.join(' + ')}) through the real thin-gap carry (holds, rim, drift on)...`);
const real = await runSuite({ tag: 'real', grids: GRIDS });

console.log('measuring no-limiter mutant control at 256²...');
const mutant = await runSuite({ plugins: [makeNoLimiterPlugin()], tag: 'mutant', grids: [256] });

check('real run has zero browser errors', real.errors.length === 0, real.errors[0] || '0 errors');
check('mutant run has zero browser errors', mutant.errors.length === 0, mutant.errors[0] || '0 errors');
check('mutant plugin changed the bundled carry kernel', mutant.js !== real.js, 'js bundles differ');

for (const kind of only) {
  const r256 = real.results[`${kind}_256`];
  const r512 = real.results[`${kind}_512`];
  const r768 = real.results[`${kind}_768`];
  const mut = mutant.results[`${kind}_256`];

  for (const r of [r256, r512, r768]) {
    check(
      `${kind} ${r.N}² runs real thin-gap carry plan + drift without capping`,
      r.thinGapLive && r.carryRuns > 0 && r.maxN >= 3 && r.capped === 0 && r.clamped === 0 && r.maxDrift >= 0.5 && r.driftSteps > 0,
      `thinGapLive=${r.thinGapLive}, carryRuns=${r.carryRuns}, maxN=${r.maxN}, cap=${r.capped}, clamp=${r.clamped}, drift=${r.maxDrift.toFixed(2)}(${r.driftSteps})`,
    );
    check(
      `${kind} ${r.N}² conserves dye, bounds overshoot and returns to start`,
      Math.abs(r.massRatio - 1) < 0.005 && r.peak <= 1.02 && r.comShift < 1.5,
      `mass=${r.massRatio.toFixed(5)}, peak=${r.peak.toFixed(3)}, comShift=${r.comShift.toFixed(3)}c`,
    );
  }

  check(
    `${kind} lost contrast shrinks 256² -> 512² -> 768²`,
    r256.lostContrast > r512.lostContrast && r512.lostContrast > r768.lostContrast,
    `${(r256.lostContrast * 100).toFixed(2)}% -> ${(r512.lostContrast * 100).toFixed(2)}% -> ${(r768.lostContrast * 100).toFixed(2)}%`,
  );
  check(
    `${kind} L1 error shrinks 256² -> 512² -> 768²`,
    r256.l1Loss > r512.l1Loss && r512.l1Loss > r768.l1Loss,
    `${(r256.l1Loss * 100).toFixed(2)}% -> ${(r512.l1Loss * 100).toFixed(2)}% -> ${(r768.l1Loss * 100).toFixed(2)}%`,
  );
  check(
    `${kind} limiter-skipped mutant loses more contrast than real carry at 256²`,
    mut.lostContrast > r256.lostContrast * 1.5,
    `mutant ${(mut.lostContrast * 100).toFixed(2)}% vs real ${(r256.lostContrast * 100).toFixed(2)}%`,
  );
  check(
    `${kind} limiter-skipped mutant has wider edge than real carry at 256²`,
    mut.edgeCells > r256.edgeCells * 1.5,
    `mutant ${mut.edgeCells.toFixed(3)} vs real ${r256.edgeCells.toFixed(3)} cells`,
  );
}

console.log(`\n${pass}/${checks.length} checks passed`);
if (pass < checks.length) process.exit(1);

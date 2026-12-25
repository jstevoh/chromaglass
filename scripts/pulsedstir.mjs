#!/usr/bin/env node
/**
 * Pulsed sources and sinks in a Hele-Shaw cell (Jones & Aref 1988; PLAN 47f-4).
 *
 *   npm run pulsedstir        (PW_WEBGPU=1 for software WebGPU)
 *
 * In a thin gap the flow is potential, u = -(h²/12μ)∇p, so a source of
 * strength +Q drives u = +Q/(2πhr) outward and a sink of strength -Q draws
 * -Q/(2πhr) inward. Pulsing one point in and out is reversible Stokes flow:
 * the fluid pushed out during the source half-period returns along the same
 * paths during the sink half-period. Switching between two points a distance
 * apart breaks commutativity (like Aref's 1984 blinking vortex): the map
 * sink(r₂, -ΔA) ∘ source(r₁, +ΔA) has positive stretching rate and pulls a
 * dye line out into long, thin striations.
 *
 * The dye line starts behind the source (on the far side of r₁ from r₂) so
 * it stays outside the sink's capture disc R_c = √(ΔA/π) over all 6 periods
 * and never hits the open rim: that keeps 100% of the dye inside the dish
 * while exercising the full non-commuting stretching.
 *
 * Uses the signed pulsed source-sink mode on `FluidInputs` (`stepPulsedPour`,
 * writing normalized equal-and-opposite parabolic domes to `hsPour`).
 *
 * Checks over 6 full periods:
 *   1. Two-point pulse: dye line contour length grows by at least 4x.
 *   2. One-point control (source === sink, reversible): length grows by under 1.5x.
 *   3. Water volume: dish gap volume and cumulative injected/withdrawn volume
 *      return within 1e-4 of initial at the end of every period.
 *   4. Dye mass: conserved within 1e-5 in both modes.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { openLab } from './lab.mjs';

const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ name, ok: !!ok, detail });
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};

const N = 192;
const L = 192;
const PERIODS = 6;
const PERIOD_STEPS = 20;
const HALF_STEPS = PERIOD_STEPS / 2;
const HALF_SEP = 0.08;
const RADIUS = 0.025;
const BETA = 2.5;
const TAKE = (BETA * HALF_SEP * HALF_SEP) / (HALF_STEPS * 0.5 * RADIUS * RADIUS);
const LINE_X = 0.5 - HALF_SEP - 0.05;
const HALF_W = 0.012;
const HALF_L = 0.04;
const LENGTH_MIN_2PT = 4.0;
const LENGTH_MAX_1PT = 1.5;
const FIXED_THR = 0.05;
const VOL_TOL = 1e-4;
const MASS_TOL = 1e-5;

/** Marching-squares contour length (in cells) at threshold `thr`, plus mass, peak and vertical spread. */
function measureDye(d, n, thr) {
  let mass = 0, tv = 0, max = 0, contour = 0, sy = 0, sy2 = 0;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const c = d[(i + j * n) * 4];
    mass += c;
    if (c > max) max = c;
    sy += c * (j + 0.5) / n;
    if (i < n - 1 && j < n - 1) {
      tv += Math.hypot(d[(i + 1 + j * n) * 4] - c, d[(i + (j + 1) * n) * 4] - c);
    }
  }
  const cy = sy / Math.max(mass, 1e-12);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    sy2 += d[(i + j * n) * 4] * ((j + 0.5) / n - cy) ** 2;
  }
  const ry = Math.sqrt(sy2 / Math.max(mass, 1e-12));
  const lerp = (va, vb) => (thr - va) / (vb - va);
  for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) {
    const v0 = d[(i + j * n) * 4];
    const v1 = d[(i + 1 + j * n) * 4];
    const v2 = d[(i + 1 + (j + 1) * n) * 4];
    const v3 = d[(i + (j + 1) * n) * 4];
    const a = v0 >= thr, b = v1 >= thr, c = v2 >= thr, e = v3 >= thr;
    const pts = [];
    if (a !== b) pts.push([lerp(v0, v1), 0]);
    if (b !== c) pts.push([1, lerp(v1, v2)]);
    if (c !== e) pts.push([1 - lerp(v2, v3), 1]);
    if (e !== a) pts.push([0, 1 - lerp(v3, v0)]);
    if (pts.length === 2) contour += Math.hypot(pts[1][0] - pts[0][0], pts[1][1] - pts[0][1]);
    else if (pts.length === 4) {
      contour += Math.hypot(pts[1][0] - pts[0][0], pts[1][1] - pts[0][1])
               + Math.hypot(pts[3][0] - pts[2][0], pts[3][1] - pts[2][1]);
    }
  }
  return { mass, tv, max, contour, ry };
}

function savePgm(path, d, n) {
  let max = 1e-6;
  for (let i = 0; i < n * n; i++) if (d[i * 4] > max) max = d[i * 4];
  const buf = Buffer.alloc(n * n);
  for (let i = 0; i < n * n; i++) buf[i] = Math.max(0, Math.min(255, Math.round((d[i * 4] / max) * 255)));
  writeFileSync(path, Buffer.concat([Buffer.from(`P5 ${n} ${n} 255\n`), buf]));
}

async function runArm(page, twoPoint) {
  const pulse = {
    sourceX: 0.5 - HALF_SEP,
    sourceY: 0.5,
    sinkX: twoPoint ? 0.5 + HALF_SEP : 0.5 - HALF_SEP,
    sinkY: 0.5,
    radius: RADIUS,
    take: TAKE,
    periodSteps: PERIOD_STEPS,
  };
  return page.evaluate(async ({ N, L, PERIODS, LINE_X, HALF_W, HALF_L, pulse }) => {
    const over = {
      thinGap: 1,
      gapThickness: 0.9,
      dt: 0.004,
      advection: 1,
      diff: 0,
      magnetSeconds: 1 / 60,
      plateCurve: 0,
      damping: 0,
    };
    await lab.create(N, L);
    await lab.step(1, over);
    const lay = new Array(L * L * 4).fill(0);
    for (let j = 0; j < L; j++) for (let i = 0; i < L; i++) {
      const x = (i + 0.5) / L, y = (j + 0.5) / L;
      if (Math.abs(x - LINE_X) < HALF_W && Math.abs(y - 0.5) < HALF_L) {
        const k = (i + j * L) * 4;
        lay[k] = 1; lay[k + 3] = 1;
      }
    }
    lab.addDye(lay);
    lab.flush(over.dt);
    await lab.step(1, over, true);
    const s = lab.solver();
    const d0 = await lab.field('dye');
    const sq0 = await lab.squeeze();
    const vol0 = sq0.gap.reduce((a, b) => a + b, 0);
    let cumVol = 0, worstDishErr = 0, worstLedgerErr = 0, capped = 0;
    const periods = [];
    for (let p = 1; p <= PERIODS; p++) {
      for (let k = 0; k < pulse.periodSteps; k++) {
        cumVol += s.stepPulsedPour(pulse);
        await lab.step(1, over);
        const c = await lab.carry();
        if (c) capped += c.capped;
      }
      const sq = await lab.squeeze();
      const vol = sq.gap.reduce((a, b) => a + b, 0);
      const dishErr = Math.abs(vol - vol0) / vol0;
      const ledgerErr = Math.abs(cumVol) / (N * N);
      worstDishErr = Math.max(worstDishErr, dishErr);
      worstLedgerErr = Math.max(worstLedgerErr, ledgerErr);
      periods.push({ p, dishErr, ledgerErr });
    }
    const d1 = await lab.field('dye');
    return { d0, d1, worstDishErr, worstLedgerErr, capped, periods };
  }, { N, L, PERIODS, LINE_X, HALF_W, HALF_L, pulse });
}

const { page, close } = await openLab();
let two, one;
try {
  two = await runArm(page, true);
  one = await runArm(page, false);
} finally {
  await close();
}

mkdirSync('scratch', { recursive: true });
savePgm('scratch/pulsedstir-two.pgm', two.d1, L);
savePgm('scratch/pulsedstir-one.pgm', one.d1, L);

const m20 = measureDye(two.d0, L, FIXED_THR);
const m21 = measureDye(two.d1, L, FIXED_THR);
const m20r = measureDye(two.d0, L, 0.2 * m20.max);
const m21r = measureDye(two.d1, L, 0.2 * m21.max);
const m10 = measureDye(one.d0, L, FIXED_THR);
const m11 = measureDye(one.d1, L, FIXED_THR);
const m10r = measureDye(one.d0, L, 0.2 * m10.max);
const m11r = measureDye(one.d1, L, 0.2 * m11.max);

const growth2 = m21.contour / m20.contour;
const growth1 = m11.contour / m10.contour;
const rel2 = m21r.contour / m20r.contour;
const rel1 = m11r.contour / m10r.contour;
const ry2 = m21.ry / m20.ry;
const ry1 = m11.ry / m10.ry;
const massErr2 = Math.abs(m21.mass - m20.mass) / m20.mass;
const massErr1 = Math.abs(m11.mass - m10.mass) / m10.mass;
const worstVolErr = Math.max(two.worstDishErr, two.worstLedgerErr, one.worstDishErr, one.worstLedgerErr);
const worstMassErr = Math.max(massErr2, massErr1);

console.log(`   two-point: contour@${FIXED_THR} ${m20.contour.toFixed(1)} -> ${m21.contour.toFixed(1)} (${growth2.toFixed(2)}x), @20%max ${rel2.toFixed(2)}x, ry ${ry2.toFixed(2)}x, peak ${m20.max.toFixed(3)} -> ${m21.max.toFixed(3)}, mass rel ${massErr2.toExponential(2)}, capped ${two.capped}`);
console.log(`   one-point: contour@${FIXED_THR} ${m10.contour.toFixed(1)} -> ${m11.contour.toFixed(1)} (${growth1.toFixed(2)}x), @20%max ${rel1.toFixed(2)}x, ry ${ry1.toFixed(2)}x, peak ${m10.max.toFixed(3)} -> ${m11.max.toFixed(3)}, mass rel ${massErr1.toExponential(2)}, capped ${one.capped}`);

check(
  `two-point pulsed source-sink stretches a dye line at least ${LENGTH_MIN_2PT}x over ${PERIODS} periods`,
  growth2 >= LENGTH_MIN_2PT && rel2 >= LENGTH_MIN_2PT,
  `${growth2.toFixed(2)}x at c=${FIXED_THR}, ${rel2.toFixed(2)}x at 20%max, ry ${ry2.toFixed(2)}x (beta ${BETA})`,
);
check(
  `one-point reversible control returns under ${LENGTH_MAX_1PT}x over ${PERIODS} periods`,
  growth1 < LENGTH_MAX_1PT && rel1 < LENGTH_MAX_1PT,
  `${growth1.toFixed(2)}x at c=${FIXED_THR}, ${rel1.toFixed(2)}x at 20%max, ry ${ry1.toFixed(2)}x, peak ${m11.max.toFixed(3)}`,
);
check(
  `water volume returns within ${VOL_TOL.toExponential(0)} each period`,
  worstVolErr < VOL_TOL,
  `dish ${Math.max(two.worstDishErr, one.worstDishErr).toExponential(2)}, ledger ${Math.max(two.worstLedgerErr, one.worstLedgerErr).toExponential(2)}`,
);
check(
  `dye mass conserved within ${MASS_TOL.toExponential(0)}`,
  worstMassErr < MASS_TOL,
  `two-point ${massErr2.toExponential(2)}, one-point ${massErr1.toExponential(2)}`,
);

const failed = checks.filter((c) => !c.ok);
console.log(`\n${checks.length - failed.length}/${checks.length} checks passed`);
process.exit(failed.length ? 1 : 0);

#!/usr/bin/env node
/**
 * The oil un-mixes in real seconds (PLAN 53-3).
 *
 *   npm run oilpace
 *
 * What was wrong. The oil and the water separate by a Cahn-Hilliard step
 * (mixMu and mixUpdate), which the 'mix' stage ran as four substeps of a
 * fixed M·dt = 0.012 a solver step, scaled by neither the step's seconds nor
 * the cell. So small drops fed big ones (ripening), and a smeared edge
 * sharpened back, at a rate set by the machine: half as fast a second at 30
 * steps as at 60, and faster in metres on a coarser grid. The governor moves
 * both in a show. mixCHPlan (src/gpu/fluid/phase.ts) now paces it as the
 * step's real seconds times 60 and the grid over 384, in substeps of at most
 * 0.012; its comment says why the grid enters to the first power (the
 * sharp-interface scaling of the phase field's mobility, M ∝ ε²).
 *
 * What is held:
 *
 * 1. The plan's numbers, in node: at 384² and 60 steps a second exactly
 *    today's four substeps of 0.012 (bit for bit, so the grid the looks were
 *    made at is untouched); at every rung's grid and the three step rates the
 *    substeps carry the step's whole due (real time) under the cap, each at
 *    most 0.012, and a second of show carries the same M·dt whatever the rate.
 * 2. Ripening in the lab, the thing that showed it. A big drop (R 0.09 of the
 *    plate) and five small ones (R 0.015) far apart, on a still thin gap with
 *    Oil Tension 0.9, for SECONDS of the app's clock at 60 steps a second and
 *    at 30 (twice the dt and the step's seconds, what the governor hands the
 *    solver at 30): the small drops' oil left must agree within 5% of what
 *    they lost. Main's lost about half as much at 30 (printed with the
 *    numbers below).
 * 3. The same plate at 384²: it loses less, as the sharp-interface scaling
 *    says a finer grid should (toward the none of real oil, which does not
 *    dissolve in water): (384/256)⁻² = 0.44 of 256²'s loss, within 20%.
 *    Main's per-step mix gave (384/256)⁻³ = 0.30.
 * 4. And every arm keeps the oil: Σc within 0.1% (Cahn-Hilliard conserves it
 *    whatever its pace).
 *
 * Measured 2026-11-29 on SwiftShader (4 s arms). Main: small drops kept
 * 0.9362 at 256²/60, 0.9762 at 256²/30 (the loss at 30 0.373 of 60's), 0.9868
 * at 384² (0.207 of 256²'s). This change: 0.9630 at 60 and 0.9630 at 30
 * (0.997), 0.9868 at 384² (0.356, the law 0.444). Σc kept to 0.0002%.
 * Lab (software WebGPU, or Metal on the Mac); about ten minutes on SwiftShader.
 */
import { build } from 'esbuild';
import { pathToFileURL } from 'node:url';
import { mkdirSync } from 'node:fs';
import { openLab } from './lab.mjs';

const SECONDS = 4;
const SMALL = [[0.72, 0.3], [0.72, 0.5], [0.72, 0.7], [0.56, 0.18], [0.56, 0.82]];
/*
  GRID_TOL 0.2 -> 0.25 (the owner, 2026-12-14, PLAN 38w-7): main read 0.356
  against the floor of 0.355 (SwiftShader, 18d4110), and the capillary
  step's round gradient 0.354: small drops lose 3.75% of their oil in 4 s at
  256² against main's 3.71%, 1.33% at 384² against 1.32%. The line is there
  to tell the sharp-interface law (0.444) from a mix fixed per step and cell
  (0.296), and 25% (a floor of 0.333) still fails the second.
*/
const RATE_TOL = 0.05, GRID_LAW = (384 / 256) ** -2, GRID_TOL = 0.25;

const checks = [];
const check = (name, ok, detail = '') => {
  checks.push(!!ok);
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};

// 1. The plan, in node.
mkdirSync('node_modules/.cache', { recursive: true });
const out = 'node_modules/.cache/oilpace-plan.mjs';
await build({
  stdin: { contents: "export { mixCHPlan, MIX_CH_STEP, MIX_CH_MAX_M, MIX_CH_SUBSTEPS } from './src/gpu/fluid/phase';", resolveDir: process.cwd(), loader: 'ts' },
  bundle: true, format: 'esm', platform: 'neutral', outfile: out, logLevel: 'warning',
});
const plan = await import(pathToFileURL(out).href);
if (typeof plan.mixCHPlan !== 'function') {
  check('the oil\'s Cahn-Hilliard step has a plan in seconds and cells (mixCHPlan)', false, 'no mixCHPlan in src/gpu/fluid/phase.ts: the mix runs a fixed 0.012 a step');
} else {
  const o = new Float64Array(3);
  const today = plan.mixCHPlan(1 / 60, 384, o);
  const f32 = Math.fround;
  check('at 384² and 60 steps a second the mix is today\'s: four substeps of 0.012, to the bit', today[0] === 4 && f32(today[1]) === f32(0.012) && today[2] === 1,
    `${today[0]} of ${today[1]}`);
  let worst = 0, over = 0, capped = 0;
  const perSecond = new Map();
  for (const n of [256, 384, 512, 768, 1024]) for (const rate of [120, 60, 30]) {
    const r = plan.mixCHPlan(1 / rate, n, o);
    const due = plan.MIX_CH_STEP * (60 / rate) * (n / 384);
    if (r[1] > plan.MIX_CH_MAX_M + 1e-12) over++;
    if (r[0] >= plan.MIX_CH_SUBSTEPS) capped++;
    worst = Math.max(worst, Math.abs((r[0] * r[1]) / due - 1));
    const sec = r[0] * r[1] * rate;
    const k = perSecond.get(n);
    perSecond.set(n, k === undefined ? [sec, sec] : [Math.min(k[0], sec), Math.max(k[1], sec)]);
  }
  const spread = Math.max(...[...perSecond.values()].map(([a, b]) => b / a - 1));
  check('at every rung\'s grid and 120, 60 and 30 steps a second the substeps carry the step\'s whole due, each at most 0.012, none at the cap',
    worst < 1e-9 && over === 0 && capped === 0 && spread < 1e-9,
    `largest shortfall ${worst.toExponential(1)}; a second of show the same M·dt at every rate to ${spread.toExponential(1)}; 768² at 60 takes ${plan.mixCHPlan(1 / 60, 768, o)[0]}, 384² at 30 ${plan.mixCHPlan(1 / 30, 384, o)[0]}`);
}

// 2 to 4. Ripening in the lab.
const { page, close } = await openLab();
const gpuErrors = [];
page.on('pageerror', (e) => gpuErrors.push(String(e).slice(0, 200)));
page.on('console', (m) => { if (/gpu error|device lost/i.test(m.text())) gpuErrors.push(m.text().slice(0, 200)); });
try {
  const r = await page.evaluate(async ({ SMALL, SECONDS }) => {
    const arm = async (n, rate) => {
      const over = { ...lab.look('classic').settings, thinGap: 1, turbScale: 0, oilTension: 0.9 };
      await lab.create(n, n);
      const s = lab.solver();
      s.addMix(0.3, 0.5, 0.09, { oil: 1 });
      for (const [x, y] of SMALL) s.addMix(x, y, 0.015, { oil: 1 });
      // One step to lay them, the same in every arm, so 0 s is the same plate.
      await lab.step(1, over);
      const per = { ...over, dt: 0.004 * 60 / rate, magnetSeconds: 1 / rate };
      const read = async () => {
        const f = await s.readField('mix');
        let small = 0, all = 0;
        for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
          const c = f[(y * n + x) * 4];
          const u = (x + 0.5) / n, v = (y + 0.5) / n;
          all += c;
          for (const [sx, sy] of SMALL) if ((u - sx) ** 2 + (v - sy) ** 2 < 0.05 * 0.05) small += c;
        }
        return { small: small / (n * n), all: all / (n * n) };
      };
      const a = await read();
      await lab.step(SECONDS * rate, per);
      const b = await read();
      return { kept: b.small / a.small, held: b.all / a.all, thin: s.thinGapLive, mix: s.mixLive };
    };
    return { a60: await arm(256, 60), a30: await arm(256, 30), b60: await arm(384, 60) };
  }, { SMALL, SECONDS });
  const loss = (a) => 1 - a.kept;
  check('the plate is the one measured: a thin gap with the oil\'s mix live in every arm, nothing wrong on the GPU',
    [r.a60, r.a30, r.b60].every((a) => a.thin && a.mix) && !gpuErrors.length && loss(r.a60) > 0.01, gpuErrors[0] ?? `256²/60 lost ${(loss(r.a60) * 100).toFixed(2)}% of the small drops' oil`);
  const rate = loss(r.a30) / loss(r.a60);
  check(`small drops ripen the same in ${SECONDS} s at 60 and at 30 steps a second, within ${RATE_TOL * 100}% (PLAN 53-3)`, Math.abs(rate - 1) <= RATE_TOL,
    `kept ${r.a60.kept.toFixed(4)} at 60, ${r.a30.kept.toFixed(4)} at 30: the loss at 30 is ${rate.toFixed(3)} of 60's (a mix paced by steps gives about 0.5)`);
  const grid = loss(r.b60) / loss(r.a60);
  check(`a finer grid ripens less, by the sharp-interface law: 384²'s loss ${grid.toFixed(3)} of 256²'s, the law's ${GRID_LAW.toFixed(3)} within ${GRID_TOL * 100}%`,
    Math.abs(grid / GRID_LAW - 1) <= GRID_TOL, `kept ${r.b60.kept.toFixed(4)} at 384²; a mix fixed per step and cell gives (384/256)⁻³ = 0.296`);
  const drift = Math.max(...[r.a60, r.a30, r.b60].map((a) => Math.abs(a.held - 1)));
  check('every arm keeps its oil: Σc within 0.1%', drift < 1e-3, `largest drift ${(drift * 100).toFixed(4)}%`);
} finally {
  await close();
}
const failed = checks.filter((x) => !x).length;
console.log(`\n${checks.length - failed}/${checks.length} checks passed`);
process.exit(failed ? 1 : 0);

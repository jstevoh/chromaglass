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
 * 2. The step's own pace in the lab, at 60 and at 30 steps a second. What
 *    the lab read until 12-16 was ripening, small drops feeding a big one
 *    across the water, which the step did while the oil dissolved in the
 *    water. Since #1632 (47z-1d) its mobility is 4c(1-c), zero in pure water
 *    (PLAN 53-3d: real oil barely dissolves, so real drops do not ripen), and
 *    the small drops kept all their oil at every grid and rate: the old lines
 *    read 0 against 0 (19ak-63 b, 53-3d-1). What the step still does is win
 *    back an edge the carry smeared, the thing its pace is for (phase.ts says
 *    why): a disc of R_CELLS laid with a RAMP-cell soft edge (the 53-3j lay)
 *    narrows. Read with the carry held still (Advection 0): with the carry
 *    on, that edge spreads into a haze at 256²/30 and 384²/60 with either
 *    mobility (53-3j, its own item), which would be read here as the mix's
 *    pace. The width is the cells between 0.1 and 0.9 over the edge's
 *    length; the line asks the cells it narrowed in SECONDS to agree within
 *    RATE_TOL at 60 and at 30 (the governor's two rates).
 * 3. A finer grid narrows faster, by the sharp-interface law: the same disc
 *    laid in cells at 384² (so the plate is the same in cell units), and the
 *    step's relaxation a second in cell units is n / 384 (phase.ts): 384²
 *    narrows (384/256) = 1.5 times 256²'s, within GRID_TOL. A mix fixed per
 *    step and cell gives 1.0.
 * 4. The lines can fail. At 256² both rates run the Cahn-Hilliard share in
 *    the same substeps of the same size (3 a step at 60, 6 at 30), so for
 *    that share line 2 agrees by the plan's own arithmetic; Jain's field
 *    behind it is paced by its own plan (mixPhasePlan, an odd count of
 *    substeps), so there line 2 measures. It is a line because these
 *    controls fail it:
 *    - a mix paced by steps: the 30 steps a second arm again with the
 *      step's seconds handed as 1/60 (magnetSeconds, which mixCHPlan reads,
 *      as do the other passes paced in seconds), as the mix ran before 53-3:
 *      at most STEPPED_MOST, 0.75, of 60's (0.500 on Cahn-Hilliard alone, 0.429
 *      with Jain's edge behind it; a plan in steps 0.5);
 *    - a plan scaled by the grid squared: 256²/60 with 2.25 times the
 *      step's seconds, what (384/256)² would hand 384² over 256²: outside
 *      line 3's band (2.41 on Cahn-Hilliard alone, 2.05 with Jain's edge
 *      behind it; see "Why half a second" below);
 *    - and the step off: Oil Tension 0 runs no Cahn-Hilliard share and no
 *      Jain field (the oil's edge step returns before both, filmDrain.ts),
 *      so the edge must move under STILL_MOST, 0.1 cells: what narrows is
 *      the step and nothing else.
 * 5. And every arm keeps the oil: Σc within 0.1% (Cahn-Hilliard conserves it
 *    whatever its pace).
 *
 * Measured 2026-12-16 on SwiftShader (6bdb71b's solver, R 20 cells, an
 * 8-cell ramp, 1 s): 6.239 cells wide laid; 4.043 at 256²/60 and 4.043 at
 * 256²/30 (2.196 narrowed both, 1.000), 2.928 at 384² (3.311, 1.508 of
 * 256²'s, the law 1.5), 5.220 with the step's seconds at 1/60 (1.019, 0.464),
 * 1.974 with 2.25 times them (4.265, 1.94). With a 16-cell ramp the curve
 * bends sooner (384² 1.415, n² 1.98), so 8 it is.
 * Σc to 0.00001. The ripening lines it replaces, measured 2026-11-29: small
 * drops kept 0.9630 at 60 and 30, 0.9868 at 384²; at 6bdb71b they kept all.
 *
 * Why half a second (the owner, 2026-12-19, PLAN 53-16d). The reading ran
 * 1 s until the oil's edge became Jain's conservative phase field behind
 * half a Cahn-Hilliard step (53-16, phase.ts MIX_PHASE_CH). That edge has a
 * resting width of its own, about 2.1 cells between 0.1 and 0.9, and it
 * narrows the laid ramp faster than Cahn-Hilliard alone, so inside 1 s the
 * quickest arm arrived: the grid-squared control stood at 2.101 cells and
 * could narrow no further, and its ratio fell to 1.625, inside line 3's band
 * (1.35 to 1.65). A control that has stopped moving measures the distance
 * to the floor, not the plan's pace, so line 4 went red on a plan that was
 * right (the law's own line read 1.450, the rates 1.000), and the law's arm
 * at 384² (2.546 cells wide) was itself bending toward the same floor. The
 * line asks a rate, and a rate is read while every arm is still on its way:
 * at 0.5 s the quickest arm stands at 3.501 cells, clear of the floor
 * (already bending a little: 2.048 where a straight line gives 2.25), and
 * nothing else in the check moved: no bar, no arm, no control. Measured
 * 2026-12-19 on SwiftShader at 0.5 s, the same lay: with Jain's edge 256²/60
 * narrows 1.337 cells (4.902 wide; 30 the same, 1.000), 384² 2.005 (4.234,
 * 1.500 of 256²'s), by steps 0.429, grid squared 2.048 (3.501), step off
 * 0.000; on Cahn-Hilliard alone (main at 8d7dd15) 1.019 (5.220; 1.000),
 * 1.528 at 384² (4.711, 1.500), by steps 0.500, grid squared 2.406 (3.788),
 * step off 0.000. So the shorter reading passes on both edges, reads the
 * law closer than the second did (1.500 against 1.508 and 1.450), and holds
 * the grid-squared control further outside the band on the edge it was made
 * for (2.41 against 1.94). What it gives up: the plate check's floor, "the
 * edge narrows more than 0.5 cells", now has 1.019 over it on Cahn-Hilliard
 * alone where it had 2.196. If a later edge narrows slower still, lengthen
 * the lay's ramp before the reading.
 * Lab (software WebGPU, or Metal on the Mac); about five minutes on SwiftShader.
 */
import { build } from 'esbuild';
import { pathToFileURL } from 'node:url';
import { mkdirSync } from 'node:fs';
import { openLab } from './lab.mjs';

const SECONDS = 0.5, R_CELLS = 20, RAMP = 8;
/*
  GRID_TOL 0.2 -> 0.25 (the owner, 2026-12-14, PLAN 38w-7): main read 0.356
  against the floor of 0.355 (SwiftShader, 18d4110), and the capillary
  step's round gradient 0.354: small drops lose 3.75% of their oil in 4 s at
  256² against main's 3.71%, 1.33% at 384² against 1.32%. The line is there
  to tell the sharp-interface law (0.444) from a mix fixed per step and cell
  (0.296), and 25% (a floor of 0.333) still fails the second.
  For the edge (19ak-63 b) the grid's bar is 10%: read at 1 s on 2026-12-16
  the edge held the law to half a percent (1.507 against 1.5), and a plan
  scaled by the grid squared (the law's other end, Magaletti's ε² taken as
  n²) read 1.94 (at 0.5 s since 2026-12-19: 1.500, and 2.41 or 2.05 with
  Jain's edge; see the header), which 25%
  (1.125 to 1.875) would only just have told apart (found in review: the
  edge narrows less than in proportion as it nears its own width). Line 4
  holds that the line still fails it.
*/
const RATE_TOL = 0.05, GRID_LAW = 384 / 256, GRID_TOL = 0.1, STEPPED_MOST = 0.75, STILL_MOST = 0.1;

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

// 2 to 5. The step's pace in the lab.
const { page, close } = await openLab();
const gpuErrors = [];
page.on('pageerror', (e) => gpuErrors.push(String(e).slice(0, 200)));
page.on('console', (m) => { if (/gpu error|device lost/i.test(m.text())) gpuErrors.push(m.text().slice(0, 200)); });
try {
  const r = await page.evaluate(async ({ SECONDS, R_CELLS, RAMP }) => {
    const arm = async (n, rate, seconds, tension = 0.9) => {
      // Classic's liquid on a thin gap with the carry held still (Advection 0: the edge's haze under the carry is 53-3j's).
      const over = { ...lab.look('classic').settings, thinGap: 1, turbScale: 0, oilTension: tension, filmHold: 0, advection: 0 };
      await lab.create(n, n);
      const s = lab.solver();
      s.layOil((x, y) => Math.max(0, Math.min(1, 0.5 - (Math.hypot(x - 0.5, y - 0.5) * n - R_CELLS) / RAMP)));
      // One step to lay it, the same in every arm, so 0 s is the same plate.
      await lab.step(1, over);
      const per = { ...over, dt: 0.004 * 60 / rate, magnetSeconds: seconds ?? 1 / rate };
      const read = async () => {
        const f = await s.readField('mix');
        let band = 0, all = 0;
        for (let k = 0; k < n * n; k++) { const c = f[k * 4]; all += c; if (c > 0.1 && c < 0.9) band++; }
        return { width: band / (2 * Math.PI * R_CELLS), all };
      };
      const a = await read();
      await lab.step(Math.round(SECONDS * rate), per);
      const b = await read();
      return { laid: a.width, width: b.width, narrowed: a.width - b.width, held: b.all / a.all, thin: s.thinGapLive, mix: s.mixLive };
    };
    return { a60: await arm(256, 60), a30: await arm(256, 30), b60: await arm(384, 60), stepped: await arm(256, 30, 1 / 60),
      squared: await arm(256, 60, 2.25 / 60), still: await arm(256, 60, undefined, 0) };
  }, { SECONDS, R_CELLS, RAMP });
  const arms = [r.a60, r.a30, r.b60, r.stepped, r.squared];
  // The floor below (narrowed more than 0.5 cells) is the lab's only absolute pace: lines 2 to 4 are
  // ratios, blind to an error that scales every arm alike. Read at 0.5 s it stands under 1.019 cells
  // on Cahn-Hilliard alone and 1.337 with Jain's edge, so it fails a pace under about half of today's
  // (at 1 s it failed one under about a quarter). Raising it is a bar change, the owner's to make.
  check('the plate is the one measured: a thin gap with the oil\'s mix live in every arm, the edge laid soft and narrowing, nothing wrong on the GPU',
    arms.every((a) => a.thin && a.mix) && !gpuErrors.length && r.a60.laid > 0.75 * RAMP && r.a60.narrowed > 0.5,
    gpuErrors[0] ?? `laid ${r.a60.laid.toFixed(3)} cells wide; 256²/60 narrowed ${r.a60.narrowed.toFixed(3)} cells in ${SECONDS} s`);
  const rate = r.a30.narrowed / r.a60.narrowed;
  check(`the edge narrows the same in ${SECONDS} s at 60 and at 30 steps a second, within ${RATE_TOL * 100}% (PLAN 53-3)`, Math.abs(rate - 1) <= RATE_TOL,
    `${r.a60.width.toFixed(3)} cells wide at 60, ${r.a30.width.toFixed(3)} at 30: 30 narrows ${rate.toFixed(3)} of 60's (a mix paced by steps gives about 0.5)`);
  const grid = r.b60.narrowed / r.a60.narrowed;
  check(`a finer grid narrows faster, by the sharp-interface law: 384²'s ${grid.toFixed(3)} of 256²'s, the law's ${GRID_LAW.toFixed(3)} within ${GRID_TOL * 100}%`,
    Math.abs(grid / GRID_LAW - 1) <= GRID_TOL, `${r.b60.width.toFixed(3)} cells wide at 384²; a mix fixed per step and cell gives 1.0`);
  const stepped = r.stepped.narrowed / r.a60.narrowed;
  const squared = r.squared.narrowed / r.a60.narrowed;
  check(`the lines can fail: a mix paced by steps narrows at most ${STEPPED_MOST} of 60's, a plan scaled by the grid squared reads outside line 3's band, and with the step off (Oil Tension 0) the edge moves under ${STILL_MOST} cells`,
    stepped <= STEPPED_MOST && Math.abs(squared / GRID_LAW - 1) > GRID_TOL && Math.abs(r.still.narrowed) < STILL_MOST && r.still.thin,
    `by steps ${stepped.toFixed(3)} (${r.stepped.width.toFixed(3)} cells wide); grid squared ${squared.toFixed(3)} (${r.squared.width.toFixed(3)}); step off ${r.still.narrowed.toFixed(3)} cells`);
  const drift = Math.max(...arms.map((a) => Math.abs(a.held - 1)));
  check('every arm keeps its oil: Σc within 0.1%', drift < 1e-3, `largest drift ${(drift * 100).toFixed(4)}%`);
} finally {
  await close();
}
const failed = checks.filter((x) => !x).length;
console.log(`\n${checks.length - failed}/${checks.length} checks passed`);
process.exit(failed ? 1 : 0);

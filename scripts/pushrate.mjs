#!/usr/bin/env node
/**
 * Does the plate flow as fast a second at thirty and at 120 steps a second as
 * at sixty, under a held hand and under the look's own dials?
 *
 *   npm run pushrate        (the lab's GPU solver: a Mac's Metal, or software WebGPU)
 *
 * PLAN 46e-7b. A step at thirty is two sixtieths and one at 120 half of one,
 * and what a step adds to the flow was tuned at sixty. `npm run toolrate`
 * counts what the frame loop hands the plate a second and `npm run halfstep`
 * what the step's parameters are; neither can say whether the flow that
 * comes of them is sixty's, because that is the solver's to answer, and it
 * answers two kinds of velocity two ways:
 *
 *   - a hand's push (`addVelocity`, laid before the step by applyDeltas) is
 *     momentum: on a thin gap the glass's drag takes it in real seconds, so
 *     a step of twice the length must be handed twice the push. This lays a
 *     hand going round a circle each step, sized as the hands' step sizes it
 *     (`stepShare`), and holds two seconds' mean flow at thirty and 120 to
 *     sixty's within 10 %; and the rule thirty had before 46e-7b (a
 *     sixtieth's push in a step of two), which read half.
 *   - what the solver adds within the step (Vibration here; confinement,
 *     Rain Drip and the old plate's Turbulence are the same kind) is read as
 *     a speed: the thin gap's `hsPrep` drives the liquid toward it over the
 *     step's real seconds, and the old plate keeps a velocity one step. So
 *     it is held at every rate (`perSecond`), and the flow it adds over the
 *     hand's alone is sixty's within 10 %, Vibration on a thin gap and on
 *     the old plate and Rain Drip's heavy colour; and the rule before
 *     46e-7b, times the step's share (46e-4 halved it at 120), reads over
 *     1.3 at thirty and under 0.75 at 120. Confinement, the fourth, adds 4 %
 *     to a hand's flow at the dial's top, too little to hold a ratio to.
 *
 *   - and the plate's own pace at full Speed (46e-7e): the step's `dt` may be
 *     at most `dtCeiling` a step, which until 46e-7e was sixty's 0.05 at
 *     thirty too, so past Speed 0.125 a plate stepping at thirty ran half as
 *     far a second as at sixty. One oil drop on Classic's thin gap under a
 *     held push, Speed 0.3 (the dial's top): how far its middle goes in a
 *     second at thirty, against sixty, within 5 %; and the old ceiling at
 *     thirty, which read 0.50, under 0.6.
 *
 * The plate's clock is set to real seconds each step, as the app's is: the
 * lab's own adds a sixtieth a step, so Vibration's pattern turned at half
 * speed at thirty (the first run read 1.065 and 0.850 on it).
 *
 * The steps' parameters come from the shipped `perSecond` and `stepShare`
 * (sim/stepping.ts) on a fixed base, so the line follows the code; each
 * control applies the old rule to the same base by hand. The bars were set
 * on SwiftShader at 128² (2026-12-09), the numbers in the PR.
 *
 * No canvas, so it runs on any adapter that computes (PW_WEBGPU=1 off a Mac).
 */
import { build } from 'esbuild';
import { pathToFileURL } from 'node:url';
import { openLab } from './lab.mjs';

const checks = [];
const check = (n, ok, d = '') => { checks.push(!!ok); console.log(` ${ok ? 'ok  ' : 'FAIL'} ${n}${d ? ' — ' + d : ''}`); };

const out = 'node_modules/.cache/pushrate-stepping.mjs';
await build({ entryPoints: ['src/sim/stepping.ts'], bundle: true, platform: 'node', format: 'esm', outfile: out, logLevel: 'warning' });
globalThis.GPUTextureUsage = { COPY_SRC: 1, COPY_DST: 2, TEXTURE_BINDING: 4, STORAGE_BINDING: 8, RENDER_ATTACHMENT: 16 };
globalThis.GPUBufferUsage = { MAP_READ: 1, MAP_WRITE: 2, COPY_SRC: 4, COPY_DST: 8, INDEX: 16, VERTEX: 32, UNIFORM: 64, STORAGE: 128, INDIRECT: 256, QUERY_RESOLVE: 512 };
const { perSecond, stepShare, dtCeiling, SIM_STEP } = await import(pathToFileURL(`${process.cwd()}/${out}`).href);

// A step's parameters at sixty, the dials under test off; `dt` is the default look's order of size.
const BASE = { dt: 0.02, damping: 0.985, currentDamp: 0.985, vorticity: 0, vibIntensity: 0, vibFrequency: 0.5, drip: 0, turbScale: 0, advection: 1 };
/** The step at `rate` as the solver is handed it: dt follows the step, the rest through the shipped perSecond. */
const shipped = (base, rate) => perSecond({ ...base, dt: base.dt * (1 / rate) / SIM_STEP, magnetSeconds: 1 / rate }, 1 / rate);
/** The rule before 46e-7b for the dial under test: times the step's share of a sixtieth (at thirty that is two; 46e-4 and 46e-7 had it a half at 120). */
const timesShare = (base, rate, dial) => { const p = shipped(base, rate); p[dial] = base[dial] * (1 / rate) / SIM_STEP; return p; };
const HAND = 0.01;

const { page, close } = await openLab();
try {
  await page.evaluate(() => lab.create(128, 96));
  /** Two seconds at `rate` with a hand of `push` a step going round, the mean flow speed over the second. */
  const run = (rate, over, push) => page.evaluate(async ({ rate, over, push }) => {
    lab.solver().clear(); lab.setTime(0);
    lab.dye(0.5, 0.5, 0.3, [0.9, 0.3, 0.2], 1);
    let sum = 0, n = 0, bad = 0;
    for (let k = 0; k < rate * 2; k++) {
      // The plate's clock in real seconds, as the app keeps it (Vibration's phase and the noises are drawn at it): the lab's own step adds a sixtieth whatever the rate.
      lab.setTime((k + 1) / rate - 1 / 60);
      const a = (k / rate) * 2 * Math.PI * 0.25, x = 0.5 + Math.cos(a) * 0.15, y = 0.5 + Math.sin(a) * 0.15;
      lab.vel(x, y, 0.05, [-Math.sin(a) * push, Math.cos(a) * push, 0, 0]);
      lab.flush(over.dt, { add: true });
      await lab.step(1, over, true);
      if (k >= rate && k % (rate / 10) === 0) {
        const v = await lab.field('vel'); let s = 0;
        for (let i = 0; i < v.length; i += 4) { const q = Math.hypot(v[i], v[i + 1]); if (!Number.isFinite(q)) { bad++; continue; } s += q; }
        sum += s / (v.length / 4); n++;
      }
    }
    return { mean: sum / n, bad, n };
  }, { rate, over, push }).then((r) => {
    // A NaN cell or no reading is a plate that broke, never a slower one.
    if (r.bad > 0 || !(r.n > 0)) throw new Error(`pushrate: ${r.bad} cells not a number, ${r.n} readings, at ${rate} steps a second`);
    return r;
  });

  // 1. The hand on a thin gap, sized by stepShare as the hands' step sizes it.
  const thin = { ...BASE, thinGap: 1 };
  const h60 = await run(60, shipped(thin, 60), HAND * stepShare(1 / 60));
  const h30 = await run(30, shipped(thin, 30), HAND * stepShare(1 / 30));
  const h120 = await run(120, shipped(thin, 120), HAND * stepShare(1 / 120));
  const hOld = await run(30, shipped(thin, 30), HAND);
  const r = (a, b) => a.mean / b.mean;
  check('a hand held on a thin gap moves the liquid as fast a second at thirty and at 120 as at sixty (within 10 %), and a sixtieth\'s push a step at thirty does not',
    h60.mean > 0 && !h30.bad && !h120.bad && Math.abs(r(h30, h60) - 1) <= 0.1 && Math.abs(r(h120, h60) - 1) <= 0.1 && r(hOld, h60) < 0.75,
    `flow 30/60 ${r(h30, h60).toFixed(3)}, 120/60 ${r(h120, h60).toFixed(3)}; a sixtieth's push at thirty (before 46e-7b) ${r(hOld, h60).toFixed(3)}`);

  /*
    2 to 4. What the solver adds within a step, over the hand's flow alone:
    Vibration on a thin gap and on the old plate, and Rain Drip's heavy
    colour on a thin gap stood up (a body force, `hsBody`, the other path
    into hsPrep). Each held at every rate (perSecond), against the rule
    before 46e-7b, times the step's share, at thirty and at 120.
  */
  const rows = [
    ['Vibration on a thin gap', thin, { vibIntensity: 0.02 }, 'vibIntensity', 0.1],
    ['Vibration on the old plate', BASE, { vibIntensity: 0.02 }, 'vibIntensity', 0.1],
    ['Rain Drip on a thin gap stood up', { ...thin, plateUpright: 1 }, { drip: 0.6 }, 'drip', 0.1],
  ];
  for (const [name, base, dial, key, bar] of rows) {
    const handAt = (rate) => HAND * (base.thinGap ? stepShare(1 / rate) : 1);
    const on = { ...base, ...dial };
    const added = async (rate, rule) => (await run(rate, rule(on, rate), handAt(rate))).mean - (await run(rate, shipped(base, rate), handAt(rate))).mean;
    const a60 = await added(60, shipped);
    const a30 = await added(30, shipped), a120 = await added(120, shipped);
    const s30 = await added(30, (b, rate) => timesShare(b, rate, key)), s120 = await added(120, (b, rate) => timesShare(b, rate, key));
    check(`${name} adds as much flow a second at thirty and at 120 as at sixty (within ${bar * 100} %), and times the step's share it does not`,
      a60 > 0 && Math.abs(a30 / a60 - 1) <= bar && Math.abs(a120 / a60 - 1) <= bar && s30 / a60 > 1.3 && s120 / a60 < 0.75,
      `added ${(a60).toExponential(2)} at 60; 30/60 ${(a30 / a60).toFixed(3)}, 120/60 ${(a120 / a60).toFixed(3)}; times the share (before 46e-7b) 30/60 ${(s30 / a60).toFixed(3)}, 120/60 ${(s120 / a60).toFixed(3)}`);
  }

  /*
    5. Full Speed at thirty (46e-7e). One drop of oil at the middle of
    Classic's thin gap, a push held over the whole plate (sized by stepShare,
    as a hand's), for one second, at Speed 0.3: `dt` as the step derives it
    (Speed × 0.2 × the step's sixtieths, under the shipped `dtCeiling`).
    Where the oil's middle went, in cells. Measured on SwiftShader at 64²
    (2026-12-14): the drop's middle 1.0937 cells at sixty, thirty 1.000 of
    it; sixty's ceiling at thirty 0.500 of it, main's thirty before 46e-7e.
    A carry that ignored `dt` would read 1 on both;
    a push the drag took at once would read 0 on all three, so sixty's must
    be a fifth of a cell or more. `dt` is worked out here from the shipped
    ceiling; that the step itself reads `dtCeiling` is `npm run halfstep`'s,
    through FluidSimulation's own step.
  */
  const SPEED = 0.3;
  const dtAt = (rate, ceiling = dtCeiling(1 / rate)) => Math.min(SPEED * 0.2 * (1 / rate) / SIM_STEP, ceiling);
  const drift = (rate, dt) => page.evaluate(async ({ rate, dt, push, base }) => {
    const N = 64;
    await lab.create(N, N);
    const s = lab.solver(), over = { ...lab.look('classic').settings, ...base, thinGap: 1, turbScale: 0, dt };
    lab.setTime(0);
    s.addMix(0.5, 0.5, 0.08, { oil: 1 });
    await lab.step(1, over);
    // A cell that is not a number is a plate the longer step broke, never a slower one: the line throws rather than average round it.
    const middle = async () => { const m = await s.readField('mix'); let w = 0, x = 0; for (let i = 0; i < N * N; i++) { if (!Number.isFinite(m[i * 4])) throw new Error(`pushrate: oil cell ${i} not a number at ${rate} steps a second, dt ${dt}`); w += m[i * 4]; x += m[i * 4] * ((i % N) + 0.5); } return w > 0 ? x / w : NaN; };
    const x0 = await middle();
    for (let k = 0; k < rate; k++) {
      lab.setTime((k + 1) / rate - 1 / 60);
      lab.vel(0.5, 0.5, 0.9, [push, 0, 0, 0]);
      lab.flush(dt, { add: true });
      await lab.step(1, over, true);
    }
    return (await middle()) - x0;
  }, { rate, dt, push: HAND * stepShare(1 / rate), base: shipped({ ...BASE, thinGap: 1, dt }, rate) });
  const d60 = await drift(60, dtAt(60)), d30 = await drift(30, dtAt(30)), dOld = await drift(30, dtAt(30, 0.05));
  check('at Speed 0.3 an oil drop on a thin gap goes as far a second at thirty as at sixty (within 5 %), and under sixty\'s ceiling at thirty it does not (46e-7e)',
    d60 >= 0.2 && Math.abs(d30 / d60 - 1) <= 0.05 && dOld / d60 < 0.6,
    `dt ${dtAt(60)} at 60, ${dtAt(30)} at 30; the drop's middle ${d60.toFixed(4)} cells at 60, 30/60 ${(d30 / d60).toFixed(3)}; sixty's ceiling at thirty (before 46e-7e) ${(dOld / d60).toFixed(3)}`);
} finally {
  await close();
}
const passed = checks.filter(Boolean).length;
console.log(`\n${passed}/${checks.length} checks passed`);
process.exit(passed === checks.length ? 0 : 1);

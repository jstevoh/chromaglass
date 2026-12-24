#!/usr/bin/env node
/**
 * The soap is kept, and spreads in metres and seconds (PLAN 38c).
 *
 *   npm run soap
 *
 * On the GPU solver alone (scripts/lab.mjs), so it runs on SwiftShader as
 * well as Metal. What was there before, and what each line would have read
 * on it: the mix's soap faded to a tenth every ten seconds (so a minute
 * left a millionth, line 1), was clamped at a monolayer and forgotten (a
 * drop on a plate soaped ten seconds before burst as on a clean one, line
 * 3), spread by a diffusion of 0.08 cells² a step (a fifth of the plate's
 * width in a minute with nothing pushing it, against a real surfactant's
 * hundredth of a millimetre, line 2), and pulled per cell of difference in
 * two substeps whatever the grid (the same burst spread four times as fast
 * on a grid half as fine, line 4).
 *
 *   1. a closed plate keeps its soap for a minute, stirred and bursting
 *   2. a poured soap spreads with Surfactant Flow at 0, at the floor's
 *      share of Δσ (BOTTLE_SOAP), and the dial adds on top (PLAN 38c-2, the
 *      owner's answer "Soap always spreads", 2026-12-22: until then this line
 *      asked that at 0 the soap stay where it was put, since nothing but a
 *      surfactant's molecular diffusion moved it, and a bottle poured at the
 *      default spread only through the CPU's liquids0 path 38c-2 retires);
 *      the control is the same soap with its pour forgotten, which stays
 *      put as before, and the molecular rate itself is asserted on
 *      soapPlan's numbers, in node
 *   3. a drop on a plate already soaped all over does next to nothing,
 *      where the same drop on clean water blows its own colour out onto it:
 *      the surface is full and its tension is level (the plate remembers);
 *      and a drop into an even pool of colour opens no hole, since the
 *      colour is dissolved through the liquid and the return flow under
 *      the surface brings back what the surface takes (PLAN 34a-9e, the
 *      owner's choice of dissolved colour, 2026-12-10: until then the drop
 *      landed in a pool r 0.3 and this line asked that it clear 20% of the
 *      pool under it in 2 s, 99.5% on 2026-12-09)
 *   4. a burst's spread is the same on two grids and at two step lengths,
 *      the soap's and the dye's it carries, and all of the soap is kept
 *      (until PLAN 38c-1 it was also held to its cap, 4·D_cap·t; the real
 *      front speed is `npm run soapfront`'s)
 *   5. on a thin gap the open rim takes what the liquid carries past it, as
 *      it takes the dye, and no surface flow crosses it
 */
import { openLab } from './lab.mjs';
import { build } from 'esbuild';

const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ name, ok: !!ok, detail });
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};

// The caps' and the diffusivity's numbers, as the solver has them.
const PLATE = 0.2, D_SOAP = 5e-10;
const SECONDS = 0.05; // a step's time: 20 Hz, so a minute is 1200 steps on SwiftShader

// soapPlan itself, bundled from the source the solver imports.
const plan = await (async () => {
  const out = await build({ entryPoints: ['src/gpu/fluid/soap.ts'], bundle: true, format: 'esm', write: false, logLevel: 'warning' });
  return import(`data:text/javascript;base64,${Buffer.from(out.outputFiles[0].text).toString('base64')}`);
})();

const { page, close } = await openLab();
try {
  // The soap's total, and its second moment about the plate's middle, in plate units².
  const soapStats = () => page.evaluate(async () => {
    const m = await lab.solver().readField('mix'); const L = Math.round(Math.sqrt(m.length / 4));
    let t = 0, r2 = 0, out = 0;
    for (let j = 0; j < L; j++) for (let i = 0; i < L; i++) {
      const g = m[(i + j * L) * 4 + 1], x = (i + 0.5) / L - 0.5, y = (j + 0.5) / L - 0.5;
      t += g; r2 += g * (x * x + y * y); if (Math.hypot(x, y) >= 0.5) out += g;
    }
    return { total: t / (L * L), r2: r2 / Math.max(t, 1e-12), out: out / (L * L) };
  });

  // ── 1: kept ──
  await page.evaluate(() => lab.create(128, 128));
  await page.evaluate(() => {
    lab.dye(0.5, 0.5, 0.35, [1, 1, 1], 1);
    let s = 11; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let k = 0; k < 12; k++) lab.vel(0.2 + 0.6 * r(), 0.2 + 0.6 * r(), 0.08, [(r() - 0.5) * 3, (r() - 0.5) * 3, 0, 0]);
    lab.flush();
    for (let k = 0; k < 5; k++) lab.solver().addMix(0.3 + 0.1 * k, 0.35 + 0.07 * k, 0.06, { soap: 1 });
  });
  const kept0 = await soapStats();
  await page.evaluate((s) => lab.step(1200, { surfactantFlow: 1, magnetSeconds: s }), SECONDS);
  const kept1 = await soapStats();
  check('a closed plate keeps its soap for a minute, stirred and bursting', Math.abs(kept1.total / kept0.total - 1) < 0.01,
    `${kept0.total.toFixed(5)} → ${kept1.total.toFixed(5)} of a monolayer over the plate (${((kept1.total / kept0.total - 1) * 100).toFixed(2)}%)`);

  // ── 2: a poured soap spreads at the dial's 0 ──
  // The same soap, 80 steps (4 s), three ways: Surfactant Flow 0, Surfactant Flow 1, and Surfactant Flow 0
  // with the solver told no bottle poured it (soapPoured, the floor's switch, cleared after the lay): that
  // last is the plate before 38c-2, where only molecular diffusion moved it, and says the floor is what
  // moves the first.
  const spreadAt = async (flow, forget) => {
    await page.evaluate(() => lab.create(128, 128));
    await page.evaluate((forget) => { lab.solver().addMix(0.5, 0.5, 0.08, { soap: 1 }); if (forget) lab.solver().soapPoured = false; }, forget);
    const a = await soapStats();
    await page.evaluate(([flow, s]) => lab.step(80, { surfactantFlow: flow, magnetSeconds: s }), [flow, SECONDS]);
    const b = await soapStats();
    return { r2: a.r2, grow: b.r2 - a.r2, kept: b.total / a.total };
  };
  const at0 = await spreadAt(0, false), at1 = await spreadAt(1, false), unpoured = await spreadAt(0, true);
  check('a poured soap spreads with Surfactant Flow at 0, and the dial adds on top', at0.grow > 10 * at0.r2 * 0.002 && at0.grow > 0.2 * at1.grow && at0.grow < at1.grow && Math.abs(at0.kept - 1) < 0.01 && Math.abs(at1.kept - 1) < 0.01,
    `second moment grows ${at0.grow.toExponential(3)} in 4 s at 0, ${at1.grow.toExponential(3)} at 1 (${(at0.grow / at1.grow).toFixed(2)} of it; bars over 0.2 and under 1), from ${at0.r2.toFixed(6)}; kept ${at0.kept.toFixed(4)}, ${at1.kept.toFixed(4)}`);
  check('control: the same soap with no bottle behind it stays where it was put at 0', Math.abs(unpoured.grow) < 0.002 * unpoured.r2 && Math.abs(unpoured.kept - 1) < 0.01,
    `second moment ${unpoured.r2.toFixed(6)} → ${(unpoured.r2 + unpoured.grow).toFixed(6)}`);
  // The molecular rate, on the numbers the solver is handed: D·t/dx² at two grids and two steps.
  const molecular = [[128, 0.05], [384, 1 / 60], [512, 1 / 30]].map(([n, t]) => plan.soapPlan(0, t, n, new Float64Array(5))[4] / (D_SOAP * t / (PLATE / n) ** 2));
  check('and the soap diffuses at a surfactant\'s own 5e-10 m²/s on every grid and step', plan.SOAP_D === D_SOAP && molecular.every((r) => Math.abs(r - 1) < 1e-9),
    `soapPlan's diffusion over D·t/dx²: ${molecular.map((r) => r.toFixed(6)).join(', ')}`);

  // ── 3: the plate remembers ──
  let added = 0;
  // The drop's colour lands with its soap (a pour's), r 0.06; `pool` lands it instead in an even pool of colour, r 0.3.
  const burst = async (soaped, pool = false) => {
    await page.evaluate(() => lab.create(128, 128));
    if (soaped) {
      /*
        Five monolayers in a dome of radius 0.4, 1.26 of a monolayer over
        the whole plate once spread, so that ten seconds later the surface
        is full everywhere, which is what this line is about. It was three
        (0.754 over the plate) until the real Marangoni front speed (PLAN
        38c-1): under the old capped spread the middle was still over a
        monolayer ten seconds on, but at the real speed three level to
        0.754 everywhere within five seconds (measured 2026-12-22),
        a surface a quarter short of full, and the drop's own monolayer
        burst on it at a quarter strength (22.1% against 50.9% on clean
        water). The bar is kept as it was, not changed.
      */
      await page.evaluate(() => lab.solver().addMix(0.5, 0.5, 0.4, { soap: 5 }));
      await page.evaluate((s) => lab.step(200, { surfactantFlow: 1, magnetSeconds: s }), SECONDS);
    }
    const pre = (await soapStats()).total;
    await page.evaluate((r) => { lab.dye(0.5, 0.5, r, [1, 1, 1], 1); lab.flush(); lab.solver().addMix(0.5, 0.5, 0.06, { soap: 1 }); }, pool ? 0.3 : 0.06);
    added = (await soapStats()).total - pre;
    const inner = () => page.evaluate(async () => {
      const d = await lab.field('dye'); const L = 128; let a = 0;
      for (let j = 0; j < L; j++) for (let i = 0; i < L; i++) if (Math.hypot((i + 0.5) / L - 0.5, (j + 0.5) / L - 0.5) < 0.05) a += d[(i + j * L) * 4 + 3];
      return a;
    });
    const before = await inner();
    await page.evaluate((s) => lab.step(40, { surfactantFlow: 1, magnetSeconds: s }), SECONDS);
    return 1 - (await inner()) / before;
  };
  const clean = await burst(false), soapy = await burst(true), inPool = await burst(false, true);
  // A drop's dome, 1 − d²/r² at its middle, holds πr²/2 of a monolayer.
  const dome = Math.PI * 0.06 ** 2 / 2;
  check('a drop on soap is more soap in the water, not lost at a full surface', Math.abs(added / dome - 1) < 0.05,
    `the drop on the soaped plate added ${added.toFixed(5)} of a monolayer over the plate, its dome ${dome.toFixed(5)}`);
  check('a drop on clean water blows its own colour out onto it', clean > 0.2, `${(clean * 100).toFixed(1)}% of the dye within the drop's own radius gone in 2 s`);
  check('and the same drop on a plate soaped ten seconds before does next to nothing', soapy < 0.2 * clean,
    `${(soapy * 100).toFixed(1)}% against ${(clean * 100).toFixed(1)}%`);
  check('and a drop into an even pool of dissolved colour opens no hole', inPool < 0.2 * clean,
    `${(inPool * 100).toFixed(1)}% of the pool under it gone in 2 s, against ${(clean * 100).toFixed(1)}% of its own colour on clean water`);

  // ── 4: two grids, two steps, one spread ──
  const dyeR2 = () => page.evaluate(async () => {
    const d = await lab.field('dye'); const L = 128; let t = 0, r2 = 0;
    for (let j = 0; j < L; j++) for (let i = 0; i < L; i++) { const a = d[(i + j * L) * 4 + 3], x = (i + 0.5) / L - 0.5, y = (j + 0.5) / L - 0.5; t += a; r2 += a * (x * x + y * y); }
    return r2 / t;
  });
  const spread = async (n, seconds, steps) => {
    await page.evaluate((n) => lab.create(n, 128), n);
    await page.evaluate(() => { lab.dye(0.5, 0.5, 0.15, [1, 1, 1], 1); lab.flush(); lab.solver().addMix(0.5, 0.5, 0.06, { soap: 1 }); });
    const a = await soapStats(), da = await dyeR2();
    await page.evaluate(([s, k]) => lab.step(k, { surfactantFlow: 1, magnetSeconds: s }), [seconds, steps]);
    const b = await soapStats(), db = await dyeR2();
    return { grow: b.r2 - a.r2, dye: db - da, kept: b.total / a.total };
  };
  const coarse = await spread(128, SECONDS, 80), fine = await spread(256, SECONDS, 80), quick = await spread(128, 1 / 60, 240);
  /*
    This line also held the soap's spread to 4·D_cap·t, D_cap the 3.9e-6
    m²/s cap on its self-spread (SOAP_SPREAD_MAX), within a fifth. The real
    Marangoni front speed (PLAN 38c-1) took that cap out of the solver, and
    the burst now grows its second moment by 8.7e-2 in 4 s where the cap
    gave 1.56e-3; the front's real speed is soapfront's to judge (`npm run
    soapfront`, Jensen's law). What is left here is that all of it is kept,
    bar kept as it was, not changed (the owner's choice, 2026-12-22).
  */
  const near = (a, b) => Math.abs(a / b - 1) < 0.1;
  check('a burst spreads the same on a grid twice as fine, the soap and the dye it carries', near(fine.grow, coarse.grow) && near(fine.dye, coarse.dye),
    `soap's second moment grows ${coarse.grow.toExponential(3)} at 128², ${fine.grow.toExponential(3)} at 256²; the dye's ${coarse.dye.toExponential(3)}, ${fine.dye.toExponential(3)}`);
  check('and the same in steps a third as long', near(quick.grow, coarse.grow) && near(quick.dye, coarse.dye),
    `soap ${quick.grow.toExponential(3)}, dye ${quick.dye.toExponential(3)} at 60 Hz against 20 Hz`);
  check('and all of the soap kept, on both grids and at both steps', [coarse, fine, quick].every((r) => Math.abs(r.kept - 1) < 0.01),
    `kept ${[coarse, fine, quick].map((r) => r.kept.toFixed(4)).join(', ')} (bar within 1%); its second moment grew ${coarse.grow.toExponential(3)} in 4 s (soapfront judges the speed)`);

  // ── 5: the open rim ──
  // Soap well inside, pushed outward every step (a thin gap's drag stops a
  // single stir within a second): what the liquid carries past the rim leaves.
  // With Soap Bursts at 0, so that what moves the soap is the liquid alone:
  // at the real Marangoni front speed (PLAN 38c-1) a burst levels this drop
  // over the whole dish inside a second, and the push at the corner then
  // carried only 13% of it out in 2 s (0.00566 → 4.92e-3 left), a reading of
  // the spread and not of the rim. The bar is kept as it was, not changed;
  // that no surface flow crosses the rim is the next line's, with it on.
  // Since a poured bottle pulls at 0.5 + 0.5 x the dial (PLAN 38c-2, #1993)
  // the dial at 0 no longer stills the burst: the solver is told no bottle
  // poured it (soapPoured cleared after the lay, as the floor's line above
  // does), so the dial at 0 is still Soap Bursts off. Without it the burst
  // levelled the drop again and the push carried 17% out (0.00566 →
  // 4.68e-3 at dfee113, against 1.41e-3 at 320fb98 before #1993).
  await page.evaluate(() => lab.create(128, 128));
  await page.evaluate(() => { lab.solver().addMix(0.8, 0.8, 0.06, { soap: 1 }); lab.solver().soapPoured = false; });
  const out0 = await soapStats();
  for (let k = 0; k < 40; k++) {
    await page.evaluate((s) => { lab.vel(0.8, 0.8, 0.12, [3, 3, 0, 0]); lab.flush(); return lab.step(1, { thinGap: 1, surfactantFlow: 0, magnetSeconds: s }); }, SECONDS);
  }
  const out1 = await soapStats();
  check('on a thin gap the open rim takes the soap the liquid carries past it', out0.out === 0 && out1.out < 1e-6 && out1.total < out0.total * 0.5,
    `${out0.total.toFixed(5)} → ${out1.total.toExponential(2)} on the plate, ${out1.out.toExponential(2)} left past the rim`);
  // A pool against the rim with nothing stirring it: the surface flow does not cross.
  await page.evaluate(() => lab.create(128, 128));
  await page.evaluate(() => lab.solver().addMix(0.92, 0.5, 0.06, { soap: 1 }));
  const rim0 = await soapStats();
  await page.evaluate((s) => lab.step(20, { thinGap: 1, surfactantFlow: 1, magnetSeconds: s }), SECONDS);
  const rim1 = await soapStats();
  check('and a pool against the rim keeps its soap: no surface flow crosses it', rim0.out === 0 && Math.abs(rim1.total / rim0.total - 1) < 0.02,
    `${rim0.total.toFixed(5)} → ${rim1.total.toFixed(5)}`);
} finally {
  await close();
}
const bad = checks.filter((c) => !c.ok);
console.log(bad.length ? `\n${bad.length} of ${checks.length} soap checks failed` : `\nall ${checks.length} soap checks pass`);
process.exit(bad.length ? 1 : 0);

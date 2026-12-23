#!/usr/bin/env node
/**
 * Alcohol on the surface: it pulls the tension down as the measured
 * ethanol–water mixture does, the surface streams away from it, and it
 * evaporates, far faster under a Blow (PLAN 42n-1, src/lib/alcohol.ts,
 * src/gpu/fluid/alcohol.ts, the Alcohol Bursts dial).
 *
 *   npm run alcohol
 *
 * What was there before, and what each line would have read on it: the
 * Alcohol bottle's 22 mN/m was read by nothing and nothing evaporated, so a
 * drop of alcohol on a dyed pool moved no colour (line 4 reads its 0%) and
 * a plate's ethanol stayed for as long as the plate did (lines 2 and 3 read
 * nothing lost, under a Blow or not).
 *
 *   1. law       the law in node: the tension is the measured table at its
 *                points and falls with alcohol all the way; still air takes
 *                vapour off at a mass-transfer coefficient inside the range
 *                measured for still air (0.5 to 3 mm/s), a firm breath at
 *                thirty times that or more; so 2 mm of water keeps its
 *                alcohol for half an hour or more at rest and loses half of
 *                it in under three minutes under a held Blow; and Henry's
 *                vapour meets the pure liquid's only past 80% alcohol.
 *   2. tension   the GPU's tension (tensionDrive) at five strengths of
 *                alcohol is the same law: (72.0 − σ(φ)) over the soap's 35
 *                mN/m, read where each pool stands, to a thousandth.
 *   3. rest      at rest the plate loses its alcohol as the law says, per
 *                real second whatever the step: two minutes in steps of half
 *                a second and of a tenth read the same exp(−k·t/(K·h))
 *                within 3% of the loss.
 *   4. blow      a Blow held over it takes it far faster: the loss in a
 *                second under the breath's middle is ten or more times the
 *                rest's, and within a tenth of the law's for the breath's
 *                own stress on each cell (its jet's air speed √(2τ/ρC_f)).
 *   5. burst     a drop of alcohol on a pool of its own colour blows the
 *                colour outward with the dial at 1 (a fifth or more of the
 *                colour in the drop's radius gone in two seconds) and does
 *                nothing at 0 (under 2%), where no ethanol is laid at all.
 *   6. default   Alcohol Bursts is a setting, 0 by default, no look sets it,
 *                and the app's step carries it to the solver.
 *
 * The lab alone (scripts/lab.mjs), so it runs on SwiftShader as on Metal.
 */
import { openLab } from './lab.mjs';
import { build } from 'esbuild';
import { readFileSync } from 'node:fs';

const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ name, ok: !!ok, detail });
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};
const bundle = async (entry) => {
  const out = await build({ entryPoints: [entry], bundle: true, format: 'esm', platform: 'neutral', write: false, logLevel: 'silent' });
  return import(`data:text/javascript;base64,${Buffer.from(out.outputFiles[0].text).toString('base64')}`);
};
const A = await bundle('src/lib/alcohol.ts');
const B = await bundle('src/lib/breath.ts');
const T = await bundle('src/lib/turntable.ts');
const { SOAP_DROP } = await bundle('src/gpu/fluid/soap.ts');
const H = T.DISH_GAP_METRES;
const minutes = (s) => (s >= 60 ? `${(s / 60).toFixed(1)} min` : `${s.toFixed(1)} s`);

// ── 1. law (node) ──
{
  // The volume share whose mass share is w (the inverse of massShare).
  const phiOf = (w) => (w / A.ETHANOL_DENSITY) / (w / A.ETHANOL_DENSITY + (1 - w) / A.WATER_DENSITY);
  const atPoints = A.ALCOHOL_SIGMA.every(([w, s]) => Math.abs(A.alcoholSigma(phiOf(w)) - s) < 1e-6);
  let falls = true;
  for (let i = 1; i <= 200; i++) if (!(A.alcoholSigma(i / 200) < A.alcoholSigma((i - 1) / 200))) falls = false;
  const room = A.surfaceTransfer(0), firm = A.surfaceTransfer(B.BREATH_STRESS);
  const half = (k) => Math.LN2 * A.ALCOHOL_PARTITION * H / k;
  const cross = A.ALCOHOL_PARTITION * A.ALCOHOL_VAPOUR_CAP;
  const ok = atPoints && falls && room >= 5e-4 && room <= 3e-3 && firm >= 30 * room && half(room) >= 1800 && half(firm) <= 180 && cross > 0.8 && cross < 0.95;
  check('1. the law: the measured tension, still air\'s coefficient, a breath thirty times it, Henry\'s vapour capped near pure', ok,
    `table ${atPoints ? 'met' : 'missed'} at its ${A.ALCOHOL_SIGMA.length} points, ${falls ? 'falling' : 'not falling'} over φ in 200ths; k ${(room * 1000).toFixed(2)} mm/s in a still room (bar 0.5–3), ${(firm * 1000).toFixed(1)} mm/s under a firm breath (${(firm / room).toFixed(0)}×, bar ≥ 30×); half-life on ${H * 1000} mm ${minutes(half(room))} at rest (bar ≥ 30 min), ${minutes(half(firm))} blown (bar ≤ 3 min); the vapour meets pure ethanol's at φ ${cross.toFixed(3)} (bar 0.8–0.95)`);
}

const N = 128, L = 128;
const thin = { thinGap: 1, gapThickness: 0.45, dt: 0.003, advection: 0.45 };
const { page, close } = await openLab();
try {
  // The plate's ethanol summed (the solvent field's .g, the solver's grid), and inside a disc.
  const sums = (cx = 0.5, cy = 0.5, r = 2) => page.evaluate(async ([cx, cy, r]) => {
    const s = await lab.solver().readField('solvent', 'gpu'); const n = Math.round(Math.sqrt(s.length / 4));
    let all = 0, inner = 0;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const g = s[(i + j * n) * 4 + 1]; all += g;
      if (Math.hypot((i + 0.5) / n - cx, (j + 0.5) / n - cy) < r) inner += g;
    }
    return { all, inner };
  }, [cx, cy, r]);
  const fresh = async (dial) => {
    await page.evaluate(async ([N, L, thin, dial]) => { await lab.create(N, L); await lab.step(1, { ...thin, alcoholBurst: dial, magnetSeconds: 1e-4 }); }, [N, L, thin, dial]);
  };

  // ── 2. tension (lab) ──
  {
    await fresh(1);
    const pools = [[0.25, 0.25, 0.02], [0.75, 0.25, 0.06], [0.25, 0.75, 0.15], [0.75, 0.75, 0.35], [0.5, 0.5, 0.7]];
    await page.evaluate((pools) => { for (const [x, y, take] of pools) lab.addSpecies(x, y, 0.1, take, 'alcohol', false); }, pools);
    await page.evaluate((thin) => lab.step(1, { ...thin, alcoholBurst: 1, magnetSeconds: 1e-4 }), thin);
    const got = await page.evaluate(async (pools) => {
      const s = await lab.solver().readField('solvent', 'gpu'); const t = await lab.solver().readTension(); const n = Math.round(Math.sqrt(s.length / 4));
      const sq = await lab.squeeze();
      return pools.map(([x, y]) => { const c = Math.floor(y * n) * n + Math.floor(x * n); return { g: s[c * 4 + 1], oil: s[c * 4 + 2] + s[c * 4 + 3], gap: sq.gap[Math.floor(y * sq.n) * sq.n + Math.floor(x * sq.n)], drive: t ? t[c * 4 + 1] : NaN }; });
    }, pools);
    const rows = got.map(({ g, oil, gap, drive }) => {
      const tall = Math.max(gap, T.DISH_GAP_RANGE[0]) / T.DISH_REST_GAP;
      const phi = Math.min(1, g / Math.max(tall - oil, 1e-6));
      const want = (A.WATER_SIGMA - A.alcoholSigma(phi)) / SOAP_DROP;
      return { phi, want, drive, err: Math.abs(drive - want) / Math.max(want, 1e-3) };
    });
    const ok = rows.every((r) => r.phi > 0.01 && r.err < 1e-3);
    check('2. the GPU\'s tension is the measured law, at five strengths of alcohol', ok,
      rows.map((r) => `φ ${r.phi.toFixed(3)}: ${r.drive.toFixed(4)} against ${r.want.toFixed(4)}`).join('; ') + ' (in the soap\'s 35 mN/m; bar a thousandth)');
  }

  /*
    One pool of dilute alcohol over the middle of the plate, laid without a
    push, and clear of the open rim: its own Marangoni spread takes its edge
    over the whole dish within seconds at the real front speed (PLAN 38c-1;
    a fifth of the plate in two minutes before it), and what reaches the rim
    leaves the dish there (a pool laid out to 0.42 lost 0.9% of its ethanol
    that way on top of the air's 1.96%), which is the rim's and not the air's.
  */
  const lay = (r = 0.2) => page.evaluate((r) => lab.addSpecies(0.5, 0.5, r, 0.1, 'alcohol', false), r);
  const lambda = (k) => k / (A.ALCOHOL_PARTITION * H);

  // ── 3. rest (lab) ──
  let restRate = 0;
  {
    const arm = async (seconds) => {
      await fresh(1); await lay();
      await page.evaluate((thin) => lab.step(1, { ...thin, alcoholBurst: 1, magnetSeconds: 1e-4 }), thin);
      const a = (await sums()).all;
      await page.evaluate(([thin, n, s]) => lab.step(n, { ...thin, alcoholBurst: 1, magnetSeconds: s }), [thin, Math.round(120 / seconds), seconds]);
      const end = await sums(0.5, 0.5, 0.45);
      return { loss: 1 - end.all / a, rim: (end.all - end.inner) / a };
    };
    const arms = [await arm(0.5), await arm(0.1)];
    const losses = arms.map((a) => a.loss);
    const want = 1 - Math.exp(-lambda(A.surfaceTransfer(0)) * 120);
    restRate = losses[1] / 120;
    /*
      What the rim took is what left the plate beyond the air's own share:
      the loss over the law's, never below none. Until the real Marangoni
      front speed (PLAN 38c-1) this line read the share of the ethanol past
      0.45 of the plate, because the old capped spread took the pool's edge
      out only a fifth of the plate in two minutes, so anything out there
      was on its way to the rim. At the real speed the ethanol covers the
      whole dish in seconds, as alcohol on water does, and 17% of it sits
      between 0.45 and the rim with none of it lost (the loss 1.950% and
      1.939% against the law's 1.955%): that share now measures the spread,
      not the rim, so it is printed and the bar of 1e-4 is kept as it was,
      not changed, on what the rim took (the owner's choice, 2026-12-22).
      While the surface flow still fed the grid's edge cells the rest lost
      33.4% at 0.5 s steps, and this measure reads that as 0.31 taken.
      What it cannot see is a small leak hidden in a shortfall of the
      air's own share: both arms sit just under the law (5e-5 and 1.6e-4
      at 120 s), so a rim that took less than that would read as none.
      The signed loss less the law's is printed beside it so a reader can
      see how much room there is; a plate with its air shut, where every
      loss is the rim's, would close the gap (PLAN 38c-1c).
    */
    const took = arms.map((a) => Math.max(0, a.loss - want));
    const ok = losses.every((l) => Math.abs(l / want - 1) < 0.03) && took.every((t) => t < 1e-4);
    check('3. at rest the plate loses its alcohol as the law says, per real second', ok,
      `${losses.map((l) => `${(l * 100).toFixed(3)}%`).join(' and ')} lost in 120 s in steps of 0.5 s and 0.1 s; the law ${(want * 100).toFixed(3)}% (bar within 3% of it); the rim took ${took.map((t) => t.toExponential(1)).join(', ')} of the ethanol over the law's loss (bar under 1e-4: the rim took none), the loss less the law's ${arms.map((a) => (a.loss - want).toExponential(1)).join(', ')} signed; share past 0.45 of the plate ${arms.map((a) => a.rim.toExponential(1)).join(', ')} (the spread, printed only)`);
  }

  // ── 4. blow (lab) ──
  {
    const R = (await page.evaluate(() => lab.BLOW_RADIUS)) * L / 128;
    // The breath's own stress at the middle cell it is measured over, laid as the lab lays it.
    const tauField = new Float32Array(L * L * 4);
    B.layBreath(tauField, L, L / 2, L / 2, R, 1, 0, 1);
    const c = (L / 2) + (L / 2) * L;
    const tau = Math.hypot(tauField[c * 4], tauField[c * 4 + 1]);
    if (N !== L) throw new Error('alcohol: line 4 reads the breath on the solver\'s own grid (N = L)');
    /*
      On a liquid a thousand times water's viscosity (Thickness 1), so the
      breath's own push, a few centimetres a second on the plate's usual
      liquid, does not carry the pool's slope across the cells measured in
      five seconds (on Thickness 0.45 it read 11% against the law's 4%, all
      of it the pool's middle blown downwind); the air takes the alcohol at
      the same rate whatever the liquid's viscosity. And at Alcohol Bursts
      0.05, so the pool's own Marangoni spread, which empties its middle
      outward whatever the air does, is a twentieth of the real one's: the
      air's rate does not hang on the dial (the dial is the pull, not the
      evaporation), so this is the same evaporation as at 1.
    */
    const dial = 0.05;
    /*
      And on a pool laid out to 0.42 of the plate, whose middle is nearly
      level: the breath still pushes the thick liquid about four cells in
      the five seconds, and on line 3's narrower pool (0.2) that slid the
      dome's slope under the disc and read 4.3% against the law's 3.75%
      (the cells upwind of the breath, where it lays no stress, lost 2% the
      same way, and those downwind gained). On the wide pool it read 3.39%
      against 3.75%: the liquid under the disc at the end had come from
      upwind, where the jet had not yet landed, so it had been blown on for
      less of the five seconds than the cells' law assumes. So one second,
      in which the liquid moves under a cell; too short for the pool's edge
      to reach the rim.
    */
    const r = 0.5 * R / L, secs = 1, step = 0.05;
    const thick = { ...thin, gapThickness: 1 };
    await fresh(1); await lay(0.42);
    await page.evaluate(([thin, dial]) => lab.step(1, { ...thin, alcoholBurst: dial, magnetSeconds: 1e-4 }), [thick, dial]);
    // The ethanol a cell of the disc holds at the start, for the law's loss weighed cell by cell.
    const start = await page.evaluate(async () => Array.from(await lab.solver().readField('solvent', 'gpu')));
    const a = (await sums(0.5 + 0.5 / L, 0.5 + 0.5 / L, r)).inner;
    await page.evaluate(async ([thin, L, R, n, s, dial]) => {
      for (let k = 0; k < n; k++) { lab.breath(L / 2, L / 2, R, 1, 0); lab.flush(thin.dt); await lab.step(1, { ...thin, alcoholBurst: dial, magnetSeconds: s }, true); }
    }, [thick, L, R, Math.round(secs / step), step, dial]);
    const loss = 1 - (await sums(0.5 + 0.5 / L, 0.5 + 0.5 / L, r)).inner / a;
    // The law over the same disc: each cell's ethanol at its own breath's stress (the jet is not flat across it).
    let held = 0, lost = 0;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      if (Math.hypot((i + 0.5) / N - 0.5 - 0.5 / L, (j + 0.5) / N - 0.5 - 0.5 / L) >= r) continue;
      const g = start[(i + j * N) * 4 + 1], k = (i + j * L) * 4;
      held += g; lost += g * (1 - Math.exp(-lambda(A.surfaceTransfer(Math.hypot(tauField[k], tauField[k + 1]))) * secs));
    }
    const want = lost / held;
    const rest = restRate * secs;
    const ok = loss >= 10 * rest && Math.abs(loss / want - 1) < 0.1;
    check('4. under a held Blow it goes far faster, as the breath\'s own stress says', ok,
      `${(loss * 100).toFixed(2)}% lost in ${secs} s under the breath's middle (τ ${tau.toFixed(2)} Pa, air ${A.breathAir(tau).toFixed(1)} m/s), ${(loss / Math.max(rest, 1e-12)).toFixed(0)}× the rest's ${(rest * 100).toFixed(3)}% (bar ≥ 10×); the law over the disc's cells ${(want * 100).toFixed(2)}% (bar within a tenth)`);
  }

  // ── 5. burst (lab) ──
  {
    const inner = () => page.evaluate(async () => {
      const d = await lab.field('dye'); const n = Math.round(Math.sqrt(d.length / 4)); let a = 0;
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) if (Math.hypot((i + 0.5) / n - 0.5, (j + 0.5) / n - 0.5) < 0.05) a += d[(i + j * n) * 4 + 3];
      return a;
    });
    const run = async (dial) => {
      await fresh(dial);
      await page.evaluate(() => { lab.dye(0.5, 0.5, 0.06, [1, 1, 1], 1); });
      await page.evaluate((thin) => { lab.flush(thin.dt); }, thin);
      await page.evaluate(() => lab.addSpecies(0.5, 0.5, 0.06, 0.35, 'alcohol', false));
      const before = await inner();
      await page.evaluate(([thin, dial]) => lab.step(20, { ...thin, alcoholBurst: dial, magnetSeconds: 0.1 }), [thin, dial]);
      const laid = (await sums()).all;
      return { burst: 1 - (await inner()) / before, laid };
    };
    const on = await run(1), off = await run(0);
    const ok = on.burst >= 0.2 && Math.abs(off.burst) < 0.02 && off.laid === 0 && on.laid > 0;
    check('5. a drop of alcohol blows its colour outward at 1, and at 0 is laid as before', ok,
      `${(on.burst * 100).toFixed(1)}% of the colour in the drop's radius gone in 2 s at 1 (bar ≥ 20%), ${(off.burst * 100).toFixed(1)}% at 0 (bar under 2%); ethanol in the solvent field ${on.laid.toFixed(2)} at 1, ${off.laid} at 0 (bar none)`);
  }
} finally {
  await close();
}

// ── 6. default (node) ──
{
  const { DEFAULT_SETTINGS } = await bundle('src/types.ts');
  const { PRESETS } = await bundle('src/presets.ts');
  const has = DEFAULT_SETTINGS && 'alcoholBurst' in DEFAULT_SETTINGS;
  const carried = /alcoholBurst\s*=[^\n]*settings\.alcoholBurst/.test(readFileSync('src/sim/fluidSimulation.ts', 'utf8'));
  const setters = PRESETS.filter((p) => (p.settings?.alcoholBurst ?? 0) !== 0).map((p) => p.name ?? p.id);
  check('6. Alcohol Bursts is a setting, 0 by default, every look leaves it at 0, and the app\'s step carries it', has && DEFAULT_SETTINGS.alcoholBurst === 0 && !setters.length && carried,
    has ? `default ${DEFAULT_SETTINGS.alcoholBurst}; ${setters.length ? `set by ${setters.join(', ')}` : `no look of ${PRESETS.length} sets it`}; the app's step ${carried ? 'carries' : 'does not carry'} it` : 'DEFAULT_SETTINGS has no alcoholBurst');
}

const bad = checks.filter((c) => !c.ok);
console.log(bad.length ? `\n${bad.length} of ${checks.length} alcohol checks failed` : `\nall ${checks.length} alcohol checks pass`);
process.exit(bad.length ? 1 : 0);

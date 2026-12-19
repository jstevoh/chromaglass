#!/usr/bin/env node
/**
 * A fresh pour's Marangoni streaks (PLAN 38w-3): milk, or any bottle whose
 * surface tension is below the dish's water, poured onto the plate spreads
 * its surface-active film outward over the cleaner surface, and the surface
 * streams away from it carrying the colour on top with it, in radial streaks,
 * the "milk and soap" demonstration. A bottle as clean as the water (syrup,
 * at 76 mN/m) spreads nothing, and neither does one whose own machinery
 * already owns its surface (alcohol, soap) or one with no tension written at
 * all (Ink).
 *
 *   npm run pourstreaks
 *   npm run pourstreaks -- --owed=reach,streaks,release,none   (on a main without the film)
 *
 * What was there before, and what each line read on it: a pour's tension
 * went only into the bubbles' σ (FluidInputs.speciesPoured); nothing on the
 * plate moved by it, so milk's colour stayed where its own push left it, as
 * far out as a pour of the water's own tension (line 1 read a ratio of 1.0),
 * round (line 2 read the grid's noise), and no film was ever laid (lines 3
 * and 4 had no getter to read).
 *
 *   1. reach    a milk stream held half a second over a dish takes its colour
 *               (the blue it pours, the .b absorbance) out to a radius that
 *               holds 90% of it, half again or more as far as the same
 *               stream at the water's own tension does in the same 8 s.
 *   2. streaks  and not as a round blot: on rings from half to nine-tenths of
 *               that reach, the colour's angular spectrum from 6 to 30 turns
 *               (multiples of 4 left out, which a square grid's stencil makes
 *               by itself) holds a tenth or more of its mean (an RMS contrast
 *               that is plainly visible on a grating of that frequency), and
 *               three times or more what the control's rings hold.
 *   3. release  the film the pour laid is live just after it
 *               (pourFilmSeconds() > 0) and gone 30 s later, desorbed into
 *               the water below, so the plate stops paying for the pass.
 *   4. none     syrup (cleaner than water), Ink (no tension written), alcohol
 *               and soap (their own fields own the surface) lay no film.
 *
 * `--owed=<ids>`: a line named there is expected red, and is excused only
 * while what it is owed for is absent. Lines 1, 3 and 4 are owed for the
 * film itself (the solver has no pourFilmSeconds). Line 2 is owed for more:
 * the film as built carries a coverage over a flat surface, and a front of
 * coverage alone spreads round (the flux is a diffusion in Γ, which smooths
 * every angular mode; a seeded ripple at the source measured 0.035 and was
 * taken out). The fingers grow from the film's thickness and the bulk's
 * shear layer under it (Troian et al. 1990; Roché et al. 2014), so line 2 is
 * excused until the solver carries that thickness (pourFilmThickness), and
 * from then on it must pass:
 *
 *   npm run pourstreaks -- --owed=streaks   (the film built, its fingers not)
 *
 * The lab alone (scripts/lab.mjs), so it runs on SwiftShader as on Metal.
 */
import { openLab } from './lab.mjs';
import { build } from 'esbuild';

const IDS = ['reach', 'streaks', 'release', 'none'];
const flag = process.argv.find((a) => a.startsWith('--owed='));
const owed = new Set(flag ? flag.slice('--owed='.length).split(',').filter(Boolean) : []);
let failed = 0, passed = 0;
const check = (name, ok, detail = '') => { ok ? passed++ : failed++; console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`); };
const unknown = [...owed].filter((id) => !IDS.includes(id));
if (unknown.length) check('every id in --owed is a line of this check', false, `unknown: ${unknown.join(', ')} (known: ${IDS.join(', ')})`);
/** `mainState`: what the line is owed for is absent, which is the only state an owed line is excused in. */
const line = (id, name, ok, detail, mainState) => {
  if (!owed.has(id)) return check(name, ok, detail);
  if (ok) return check(name, false, `${detail}; it passes, so it is no longer owed: take "${id}" out of --owed`);
  if (!mainState) return check(name, false, `${detail}; owed, but what it is owed for has been built and misses`);
  console.log(` owed  ${name} — ${detail}`);
};

const bundle = async (entry) => {
  const out = await build({ entryPoints: [entry], bundle: true, format: 'esm', platform: 'neutral', write: false, logLevel: 'silent' });
  return import(`data:text/javascript;base64,${Buffer.from(out.outputFiles[0].text).toString('base64')}`);
};
const { DEFAULT_LIQUID_TYPES } = await bundle('src/bottles.ts');
const { speciesOf } = await bundle('src/lib/liquidProps.ts');
const bottle = (id) => {
  const t = DEFAULT_LIQUID_TYPES.find((b) => b.id === id);
  if (!t) throw new Error(`pourstreaks: no bottle "${id}" in DEFAULT_LIQUID_TYPES`);
  return t.behaviour;
};
const MILK = bottle('milk');
// The control: milk in every way but its tension, which is the dish's water's (WATER_SIGMA, 72.8 mN/m).
const CLEAN = { ...MILK, tension: 72.8 };

/*
  The plate's own grid (the dye is N × N and the lab's dye is L × L: equal
  here so a cell is a cell). 128 keeps a run on SwiftShader to a couple of
  minutes; the reach it measures is twenty-odd cells, so a ring at half of it
  is 60-odd cells round and holds 30 turns at two cells a turn.
*/
const N = 128, L = 128;
const thin = { thinGap: 1, gapThickness: 0.45, dt: 0.003, advection: 0.45 };
// A step's real seconds while the stream is held and after (the film's carry and its desorption count these).
const SECONDS = 1 / 15;
const HOLD = 8, AFTER = 112; // 0.53 s held, 8 s in all
const R = 0.035, TAKE = 0.06;

const { page, close } = await openLab();
try {
  let fingers = false;
  const built = await page.evaluate(async ([N, L, thin]) => {
    await lab.create(N, L); await lab.step(1, { ...thin, magnetSeconds: 1e-4 });
    const s = lab.solver();
    return [typeof s.pourFilmSeconds === 'function', typeof s.pourFilmThickness === 'function'];
  }, [N, L, thin]).then(([film, thickness]) => { fingers = thickness; return film; });
  const filmSeconds = () => page.evaluate(() => (typeof lab.solver().pourFilmSeconds === 'function' ? lab.solver().pourFilmSeconds() : -1));

  /*
    One arm: a fresh plate, a faint red ground (so a picture shows the
    surface being cleared), a stream of `what` held HOLD steps at the middle,
    its blue laid with its first step as a stream lays its colour, then the
    plate left to run. Returns the dye, N × N × 4.
  */
  const arm = async (what) => {
    return page.evaluate(async ([N, L, thin, what, sp, R, TAKE, HOLD, AFTER, SECONDS]) => {
      await lab.create(N, L); await lab.step(1, { ...thin, magnetSeconds: 1e-4 });
      const ground = new Array(L * L * 4).fill(0);
      for (let k = 0; k < L * L; k++) { ground[k * 4] = 0.3; ground[k * 4 + 3] = 0.3; }
      lab.addDye(ground);
      lab.dye(0.5, 0.5, R, [0, 0, 1], 1.5);
      const s = lab.solver();
      for (let i = 0; i < HOLD; i++) {
        s.pour(0.5, 0.5, R, TAKE, sp, true, what);
        // The ground and the stream's blue go in with its first step (a lab's dye lands only at a flush).
        if (i === 0) lab.flush(thin.dt);
        await lab.step(1, { ...thin, magnetSeconds: SECONDS }, i === 0);
      }
      await lab.step(AFTER, { ...thin, magnetSeconds: SECONDS });
      return lab.field('dye');
    }, [N, L, thin, what, speciesOf(what), R, TAKE, HOLD, AFTER, SECONDS]);
  };

  const blueAt = (dye, x, y) => {
    // Bilinear on the cell centres, so a ring's samples are not the grid's stair.
    const fx = x * N - 0.5, fy = y * N - 0.5, i = Math.floor(fx), j = Math.floor(fy), u = fx - i, v = fy - j;
    const at = (a, b) => dye[(Math.min(N - 1, Math.max(0, a)) + Math.min(N - 1, Math.max(0, b)) * N) * 4 + 2];
    return (1 - u) * (1 - v) * at(i, j) + u * (1 - v) * at(i + 1, j) + (1 - u) * v * at(i, j + 1) + u * v * at(i + 1, j + 1);
  };
  /** The radius, in plate units, holding 90% of the blue. */
  const reachOf = (dye) => {
    const rows = [];
    let all = 0;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const b = Math.max(0, dye[(i + j * N) * 4 + 2]);
      rows.push([Math.hypot((i + 0.5) / N - 0.5, (j + 0.5) / N - 0.5), b]); all += b;
    }
    rows.sort((a, b) => a[0] - b[0]);
    let run = 0;
    for (const [r, b] of rows) { run += b; if (run >= 0.9 * all) return r; }
    return 0.5;
  };
  /*
    The angular contrast on a ring of radius r: 256 samples, its Fourier
    coefficients c_m = mean(f·e^(−imθ)), and √(2·Σ|c_m|²)/c_0 over the
    streak band, which is the RMS of the band's part of the ring over its
    mean. Multiples of 4 are left out: the plate's five-point stencils move
    colour a little faster along the axes than the diagonals, which writes a
    four-fold pattern on any round blot whatever made it.
  */
  const ringContrast = (dye, r) => {
    const n = 256, f = [];
    for (let k = 0; k < n; k++) { const t = (2 * Math.PI * k) / n; f.push(blueAt(dye, 0.5 + r * Math.cos(t), 0.5 + r * Math.sin(t))); }
    const mean = f.reduce((a, b) => a + b, 0) / n;
    if (!(mean > 1e-6)) return 0;
    let band = 0;
    for (let m = 6; m <= 30; m++) {
      if (m % 4 === 0) continue;
      let re = 0, im = 0;
      for (let k = 0; k < n; k++) { const t = (2 * Math.PI * k * m) / n; re += f[k] * Math.cos(t); im -= f[k] * Math.sin(t); }
      re /= n; im /= n; band += re * re + im * im;
    }
    return Math.sqrt(2 * band) / mean;
  };
  const streaksOf = (dye, reach) => {
    const rs = [0.5, 0.6, 0.7, 0.8, 0.9].map((q) => ringContrast(dye, q * reach)).sort((a, b) => a - b);
    return rs[2];
  };

  // ── 1. reach, 2. streaks ──
  const milk = await arm(MILK), clean = await arm(CLEAN);
  const rMilk = reachOf(milk), rClean = reachOf(clean);
  const ratio = rMilk / rClean;
  line('reach', '1. a milk stream takes its colour half again as far as the same stream at the water\'s tension', ratio >= 1.5,
    `90% of the blue within ${(rMilk * 100).toFixed(1)}% of the plate for milk (46 mN/m), ${(rClean * 100).toFixed(1)}% at 72.8: ×${ratio.toFixed(2)} (bar ≥ 1.5)`, !built);
  const sMilk = streaksOf(milk, rMilk), sClean = streaksOf(clean, rClean);
  line('streaks', '2. in radial streaks, not a round blot', sMilk >= 0.1 && sMilk >= 3 * sClean,
    `angular contrast over 6–30 turns on the median ring ${sMilk.toFixed(3)} for milk, ${sClean.toFixed(3)} for the control (bar ≥ 0.1 and ≥ 3× the control)`, !fingers);

  // ── 3. release ──
  {
    await page.evaluate(async ([N, L, thin]) => { await lab.create(N, L); await lab.step(1, { ...thin, magnetSeconds: 1e-4 }); }, [N, L, thin]);
    await page.evaluate(([MILK, sp, R]) => lab.solver().pour(0.5, 0.5, R, 0.35, sp, true, MILK), [MILK, speciesOf(MILK), R]);
    await page.evaluate((thin) => lab.step(1, { ...thin, magnetSeconds: 0.05 }), thin);
    const live = await filmSeconds();
    await page.evaluate((thin) => lab.step(300, { ...thin, magnetSeconds: 0.1 }), thin);
    const later = await filmSeconds();
    line('release', '3. the film is live after the pour and gone 30 s later', live > 0 && later === 0,
      built ? `${live.toFixed(2)} s left just after, ${later.toFixed(2)} s after 30 s more (bar > 0, then 0)` : 'no pourFilmSeconds on the solver', !built);
  }

  // ── 4. none ──
  {
    const rows = [];
    for (const id of ['syrup', 'ink', 'alcohol', 'soap']) {
      const what = bottle(id);
      await page.evaluate(async ([N, L, thin]) => { await lab.create(N, L); await lab.step(1, { ...thin, magnetSeconds: 1e-4 }); }, [N, L, thin]);
      await page.evaluate(([what, sp, R]) => lab.solver().pour(0.5, 0.5, R, 0.35, sp, true, what), [what, speciesOf(what), R]);
      await page.evaluate((thin) => lab.step(1, { ...thin, magnetSeconds: 0.05 }), thin);
      rows.push([id, what.tension, await filmSeconds()]);
    }
    line('none', '4. syrup, Ink, alcohol and soap lay no film', built && rows.every(([, , s]) => s === 0),
      rows.map(([id, t, s]) => `${id} (${t ?? 'no'} mN/m) ${s < 0 ? 'no getter' : `${s.toFixed(2)} s`}`).join(', ') + ' (bar 0 each)', !built);
  }
} finally {
  await close();
}
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);

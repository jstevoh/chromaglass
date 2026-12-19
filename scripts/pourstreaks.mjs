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
 *   0. blue     the three pours below keep the same blue (within 10%), so
 *               a reach read off it compares like with like.
 *   1. reach    a milk stream held half a second over a dish takes its colour
 *               (the blue it pours, the .b absorbance) out to a radius that
 *               holds 90% of it, half again or more as far as the same
 *               stream at the water's own tension does in the same 8 s, and
 *               not off the plate (under 0.4); a glycerine-strength stream
 *               (63.4 mN/m, a third of milk's push) lands strictly between.
 *   2. streaks  and not as a round blot: on rings from half to nine-tenths of
 *               that reach, around the pour, the colour's angular spectrum
 *               from 6 to 30 turns (multiples of 4 left out, which a square
 *               grid's stencil makes by itself) holds a tenth or more of its
 *               mean (an RMS contrast that is plainly visible on a grating of
 *               that frequency), and 0.07 more than the control's rings hold.
 *               The pour sits off the grid's centre by an odd part of a cell,
 *               so the grid's own symmetry cannot hide or fake the modes.
 *   3. release  the film the pour laid (the oilSpread field's coverage, read
 *               back) is there just after it, falls by the same factor in
 *               each of two 3 s spans (a first-order desorption, within 10%)
 *               and to under 0.6 in each, and is gone 30 s later, field and
 *               clock (pourFilmSeconds() 0), so the plate stops paying for it.
 *   4. none     milk lays a film; milk changed in one field each lays none:
 *               soap (its own model owns the surface), an oil–water
 *               interface (RM-D's oil), ethanol (its own model), the tension
 *               of syrup (76, cleaner than water) and a ferrofluid's
 *               magnetism (its oil spreads as a lens). Judged on the field.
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
// A dose between: glycerine's tension (63.4 mN/m), S₀ a third of milk's.
const GLY = { ...MILK, tension: 63.4 };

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
// The pour, off the grid's centre by an odd part of a cell (a pour on a cell
// corner of a square grid is four-fold symmetric, and such a plate can hold
// only multiples of 4, which line 2 leaves out).
const PX = 0.5 + 0.37 / N, PY = 0.5 + 0.19 / N;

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
    return page.evaluate(async ([N, L, thin, what, sp, R, TAKE, HOLD, AFTER, SECONDS, PX, PY]) => {
      await lab.create(N, L); await lab.step(1, { ...thin, magnetSeconds: 1e-4 });
      const ground = new Array(L * L * 4).fill(0);
      for (let k = 0; k < L * L; k++) { ground[k * 4] = 0.3; ground[k * 4 + 3] = 0.3; }
      lab.addDye(ground);
      lab.dye(PX, PY, R, [0, 0, 1], 1.5);
      const s = lab.solver();
      for (let i = 0; i < HOLD; i++) {
        s.pour(PX, PY, R, TAKE, sp, true, what);
        // The ground and the stream's blue go in with its first step (a lab's dye lands only at a flush).
        if (i === 0) lab.flush(thin.dt);
        await lab.step(1, { ...thin, magnetSeconds: SECONDS }, i === 0);
      }
      await lab.step(AFTER, { ...thin, magnetSeconds: SECONDS });
      return lab.field('dye');
    }, [N, L, thin, what, speciesOf(what), R, TAKE, HOLD, AFTER, SECONDS, PX, PY]);
  };

  const blueAt = (dye, x, y) => {
    // Bilinear on the cell centres, so a ring's samples are not the grid's stair.
    const fx = x * N - 0.5, fy = y * N - 0.5, i = Math.floor(fx), j = Math.floor(fy), u = fx - i, v = fy - j;
    const at = (a, b) => dye[(Math.min(N - 1, Math.max(0, a)) + Math.min(N - 1, Math.max(0, b)) * N) * 4 + 2];
    return (1 - u) * (1 - v) * at(i, j) + u * (1 - v) * at(i + 1, j) + (1 - u) * v * at(i, j + 1) + u * v * at(i + 1, j + 1);
  };
  /** The blue on the plate, and the radius around the pour, in plate units, holding 90% of it. */
  const reachOf = (dye, name) => {
    const rows = [];
    let all = 0;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const b = Math.max(0, dye[(i + j * N) * 4 + 2]);
      rows.push([Math.hypot((i + 0.5) / N - PX, (j + 0.5) / N - PY), b]); all += b;
    }
    if (!(all > 0)) throw new Error(`pourstreaks: the ${name} arm has no blue on the plate (the stream's colour never landed)`);
    rows.sort((a, b) => a[0] - b[0]);
    let run = 0;
    for (const [r, b] of rows) { run += b; if (run >= 0.9 * all) return [r, all]; }
    return [0.5, all];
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
    for (let k = 0; k < n; k++) { const t = (2 * Math.PI * k) / n; f.push(blueAt(dye, PX + r * Math.cos(t), PY + r * Math.sin(t))); }
    const mean = f.reduce((a, b) => a + b, 0) / n;
    // An empty ring has no contrast to read: a 0 there would let the control pass for anything.
    if (!(mean > 1e-6)) throw new Error(`pourstreaks: the ring at ${r.toFixed(3)} holds no blue`);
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
  const milk = await arm(MILK), clean = await arm(CLEAN), gly = await arm(GLY);
  const [rMilk, bMilk] = reachOf(milk, 'milk'), [rClean, bClean] = reachOf(clean, 'control'), [rGly, bGly] = reachOf(gly, 'glycerine');
  const blues = [bMilk, bClean, bGly], spread = Math.max(...blues) / Math.min(...blues);
  check('0. the three pours keep the same blue', spread <= 1.1,
    `milk ${bMilk.toFixed(1)}, control ${bClean.toFixed(1)}, glycerine ${bGly.toFixed(1)}: ×${spread.toFixed(3)} (bar ≤ 1.1)`);
  const ratio = rMilk / rClean;
  line('reach', '1. a milk stream takes its colour half again as far as the same stream at the water\'s tension, a weaker one between',
    ratio >= 1.5 && rMilk < 0.4 && rClean < rGly && rGly < rMilk,
    `90% of the blue within ${(rMilk * 100).toFixed(1)}% of the plate for milk (46 mN/m), ${(rGly * 100).toFixed(1)}% for 63.4, ${(rClean * 100).toFixed(1)}% at 72.8: ×${ratio.toFixed(2)} (bar ≥ 1.5, milk under 40%, glycerine strictly between)`, !built);
  const sMilk = streaksOf(milk, rMilk), sClean = streaksOf(clean, rClean);
  line('streaks', '2. in radial streaks, not a round blot', sMilk >= 0.1 && sMilk - sClean >= 0.07,
    `angular contrast over 6–30 turns on the median ring ${sMilk.toFixed(3)} for milk, ${sClean.toFixed(3)} for the control (bar ≥ 0.1 and ≥ 0.07 over the control)`, !fingers);

  // The film itself: the oilSpread field's coverage (.r) summed over the plate, read back from the GPU.
  const filmOnPlate = () => page.evaluate(async () => {
    const { data } = await lab.solver().readOilSpread();
    let sum = 0;
    for (let k = 0; k < data.length; k += 4) sum += data[k];
    return sum;
  });
  const fresh = (what, take) => page.evaluate(async ([N, L, thin, what, sp, R, take, PX, PY]) => {
    await lab.create(N, L); await lab.step(1, { ...thin, magnetSeconds: 1e-4 });
    lab.solver().pour(PX, PY, R, take, sp, true, what);
    await lab.step(1, { ...thin, magnetSeconds: 0.05 });
  }, [N, L, thin, what, speciesOf(what), R, take, PX, PY]);

  // ── 3. release ──
  {
    await fresh(MILK, 0.35);
    const f0 = await filmOnPlate();
    await page.evaluate((thin) => lab.step(30, { ...thin, magnetSeconds: 0.1 }), thin);
    const f1 = await filmOnPlate();
    await page.evaluate((thin) => lab.step(30, { ...thin, magnetSeconds: 0.1 }), thin);
    const f2 = await filmOnPlate();
    await page.evaluate((thin) => lab.step(240, { ...thin, magnetSeconds: 0.1 }), thin);
    const f3 = await filmOnPlate(), later = await filmSeconds();
    const a = f0 > 0 ? f1 / f0 : NaN, b = f1 > 0 ? f2 / f1 : NaN;
    const ok = f0 > 0 && a < 0.6 && b < 0.6 && Math.abs(b / a - 1) <= 0.1 && f3 === 0 && later === 0;
    line('release', '3. the film is on the plate after the pour, desorbs at one rate, and is gone 30 s later', ok,
      `coverage ${f0.toFixed(1)} just after, ×${a.toFixed(3)} over the next 3 s, ×${b.toFixed(3)} over the 3 s after (τ ${(3 / Math.log(1 / a)).toFixed(2)} s), ${f3.toFixed(3)} after 30 s, clock ${later < 0 ? 'none' : `${later.toFixed(2)} s`} (bar > 0; each < 0.6 and within 10%; then 0 and 0)`, !built);
  }

  // ── 4. none ──
  {
    const rows = [];
    for (const [name, what] of [['milk', MILK], ['soap', { ...MILK, soap: 1 }], ['interfacial', { ...MILK, interfacial: 27 }],
      ['ethanol', { ...MILK, ethanol: 1 }], ['tension 76', { ...MILK, tension: 76 }], ['magnetic', { ...MILK, magnetic: 1 }]]) {
      await fresh(what, 0.35);
      rows.push([name, await filmOnPlate()]);
    }
    const [[, own], ...others] = rows;
    line('none', '4. milk lays a film, and milk changed in any one of these fields lays none', own > 0 && others.every(([, f]) => f === 0),
      rows.map(([n, f]) => `${n} ${f.toFixed(2)}`).join(', ') + ' (bar: milk > 0, each other 0)', !built);
  }
} finally {
  await close();
}
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);

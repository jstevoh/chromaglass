#!/usr/bin/env node
/**
 * How much of a poured colour a film carries out with it (Pour Sweep, PLAN 59-20f).
 *
 *   npm run poursweep
 *
 * What was reported. After the film a milk pour lays stopped ringing on the app's 512 grid
 * (FILM_FACE, src/gpu/wgsl/fluid/wet.ts, `npm run filmgrid`), Galaxy's middle filmed black
 * and Macro Bead opened as thin threads on a dark ground. The fuller picture they had been
 * rated with was the ringing itself, a dot screen that smeared the poured colour back over the
 * plate. Without it the film does what it says it does: it drags all the colour under it out
 * to its rim. Pour Sweep is the share of the colour that goes with it (1 is all, as before), so
 * a look can keep its middle without a fault to do it.
 *
 * Read on a 256 plate, where the film never rang, with a disc of blue dye under a milk pour.
 * "The middle" is the blue within the pour's own radius, as a share of all the blue left.
 *
 *   0. control  at 0 the film carries no colour, and at 1 it empties the middle of most of
 *               what stayed at 0: so the film, not the pour or the flow, is what empties it.
 *   1. keeps    at 0.3 the middle keeps more than twice what it keeps at 1, and less than at 0.
 *   2. film     the film itself is left alone: its reach is the same at 0, 0.3 and 1.
 *   3. colour   no colour is made or lost: the blue summed over the plate agrees at 0, 0.3 and 1.
 *   4. default  left out, the dial is 1: the colour is the same, cell for cell, and the app's
 *               own default setting is 1.
 *
 * The lab alone (scripts/lab.mjs), so it runs on software WebGPU as on Metal.
 */
import { openLab } from './lab.mjs';
import { build } from 'esbuild';

let failed = 0, passed = 0;
const check = (name, ok, detail) => { ok ? passed++ : failed++; console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name} — ${detail}`); };
const bundle = async (entry) => {
  const out = await build({ entryPoints: [entry], bundle: true, format: 'esm', platform: 'neutral', write: false, logLevel: 'silent' });
  return import(`data:text/javascript;base64,${Buffer.from(out.outputFiles[0].text).toString('base64')}`);
};
const { DEFAULT_LIQUID_TYPES } = await bundle('src/bottles.ts');
const { speciesOf } = await bundle('src/lib/liquidProps.ts');
const { DEFAULT_SETTINGS } = await bundle('src/types.ts');
const MILK = DEFAULT_LIQUID_TYPES.find((b) => b.id === 'milk')?.behaviour;
if (!MILK || !(MILK.tension > 0)) throw new Error('poursweep: no milk bottle with a tension in DEFAULT_LIQUID_TYPES');

const N = 256, HOLD = 10, AFTER = 20; // steps of a sixtieth, as the show takes them
const RADIUS = 0.02, TAKE = 0.05, DISC = 0.06;

const { page, close } = await openLab();
try {
  /** A blue disc at the middle with milk held on it; the blue and the film after. `sweep` null leaves the dial out. */
  const pour = (sweep) => page.evaluate(async ([N, sweep, what, sp, R, TAKE, HOLD, AFTER, DISC]) => {
    const p = { thinGap: 1, gapThickness: 0.45, dt: 0.003, advection: 0.45 };
    if (sweep !== null) p.pourSweep = sweep;
    await lab.create(N, 256);
    await lab.step(1, { ...p, magnetSeconds: 1e-4 });
    lab.dye(0.5, 0.5, DISC, [0, 0, 1], 1.5);
    const s = lab.solver();
    for (let i = 0; i < HOLD; i++) {
      s.pour(0.5, 0.5, R, TAKE, sp, true, what);
      if (i === 0) lab.flush(p.dt); // the blue goes in with the stream's first step
      await lab.step(1, { ...p, magnetSeconds: 1 / 60 }, i === 0);
    }
    await lab.step(AFTER, { ...p, magnetSeconds: 1 / 60 });
    const dye = await s.readField('dye', 'gpu');
    const film = (await s.readOilSpread()).data;
    const one = (f, c) => Array.from({ length: N * N }, (_, k) => +f[k * 4 + c].toPrecision(7));
    return { dye: one(dye, 2), film: one(film, 0) };
  }, [N, sweep, MILK, speciesOf(MILK), RADIUS, TAKE, HOLD, AFTER, DISC]);

  const read = (field) => {
    let middle = 0, all = 0;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const v = field[y * N + x];
      all += v;
      if (Math.hypot((x + 0.5) / N - 0.5, (y + 0.5) / N - 0.5) <= RADIUS) middle += v;
    }
    return { share: middle / all, all };
  };
  const reach = (field) => {
    const rows = [];
    let all = 0;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const v = field[y * N + x];
      if (v > 0) { rows.push([Math.hypot((x + 0.5) / N - 0.5, (y + 0.5) / N - 0.5), v]); all += v; }
    }
    rows.sort((a, b) => a[0] - b[0]);
    let sum = 0;
    for (const [r, v] of rows) { sum += v; if (sum >= 0.9 * all) return r; }
    return NaN;
  };

  const none = await pour(0), third = await pour(0.3), full = await pour(1), unset = await pour(null);
  const [m0, m3, m1] = [read(none.dye), read(third.dye), read(full.dye)];
  const [f0, f3, f1] = [reach(none.film), reach(third.film), reach(full.film)];
  const pct = (v) => `${(100 * v).toFixed(2)}%`;

  check('0. control: the film empties the middle when it carries the colour', m1.share < 0.6 * m0.share && m0.all > 0,
    `the middle holds ${pct(m0.share)} of the blue with the film carrying none of it and ${pct(m1.share)} carrying all of it (bar: under six tenths of the first)`);
  check('1. at 0.3 the middle keeps its colour', m3.share > 2 * m1.share && m3.share < m0.share,
    `${pct(m3.share)} at 0.3, against ${pct(m1.share)} at 1 (bar: over twice) and ${pct(m0.share)} at 0 (bar: under it)`);
  check('2. the film itself is left alone', f1 > 2 * RADIUS && Math.abs(f0 / f1 - 1) <= 0.01 && Math.abs(f3 / f1 - 1) <= 0.01,
    `90% of the film within ${f0.toFixed(4)}, ${f3.toFixed(4)} and ${f1.toFixed(4)} of the plate at 0, 0.3 and 1 (bar 1%, and past twice the pour's radius)`);
  const drift = Math.max(Math.abs(m3.all / m1.all - 1), Math.abs(m0.all / m1.all - 1));
  check('3. no colour is made or lost', drift <= 0.005,
    `blue summed ${m0.all.toFixed(1)}, ${m3.all.toFixed(1)} and ${m1.all.toFixed(1)} at 0, 0.3 and 1: ${pct(drift)} apart (bar 0.5%)`);
  const differs = full.dye.reduce((n, v, k) => n + (v === unset.dye[k] ? 0 : 1), 0);
  check('4. left out, the dial is 1, and the app starts at 1', differs === 0 && DEFAULT_SETTINGS.pourSweep === 1,
    `${differs} of ${N * N} cells differ between the dial at 1 and left out (bar 0); the default setting is ${DEFAULT_SETTINGS.pourSweep} (bar 1)`);
} finally {
  await close();
}
console.log(`${passed}/${passed + failed}`);
process.exit(failed ? 1 : 0);

#!/usr/bin/env node
/**
 * Two oils merged in one body keep their colours side by side (PLAN
 * 12-tv-loops-5t), measured on the GPU solver alone (scripts/lab.mjs).
 *
 *   npm run oilmarble
 *
 * What was reported: Clock Glass's oil bodies, five oils dyed red, amber,
 * cobalt, coral and teal, gathered in the dish's deep middle and read as one
 * big black body for most of a half hour. The plate keeps dye as absorbance,
 * so oils that mix do darken as filters stacked do; the fault was how fast
 * they mixed. Inside a body the oil's colour was levelled at a fixed rate,
 * 0.04 cells² a step, some four thousand times a dye's real diffusion in a
 * mineral oil (Stokes and Einstein, 1e-11 m²/s: OIL_DYE_DIFFUSION in
 * src/gpu/fluid/constants.ts says how it is worked out). Now the rate is
 * that diffusion, which in a half hour moves a colour under a cell.
 *
 * The plate: 128², one still body of oil a sixth of the plate in radius,
 * laid in stripes three cells wide, amber and teal in turn, each as the oil's
 * own colour, clear water round it. Then 120 steps at the look's Oil Tension.
 * Amber and teal are told apart by their absorbances (teal takes red, amber
 * blue), solved per cell from the red and blue channels, deep in the body
 * (over 0.995 oil, clear of the rim, where the colour follows the oil's edge
 * on purpose). How apart they still are is the variance of the amber's
 * fraction across those cells, against the start's.
 *
 *   1. the stripes are kept with the dye's real diffusion
 *   2. the control, the old rate passed in its place (bodyInside, a lab-only
 *      step parameter), mixes them, so the plate stepped and the reading sees
 *      mixing when there is some
 *   3. no colour made or lost either way
 *
 * Measured while writing this, on software WebGPU: 86.2% of the contrast kept
 * at the real rate, 11.4% at the old; colour within 0.15% either way.
 */
import { openLab } from './lab.mjs';

const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ name, ok: !!ok, detail });
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};

const N = 128;
const STEPS = 120;
const STRIPE = 3;
const TEAL = [1.1, 0.25, 0.35];
const AMBER = [0.1, 0.5, 1.5];
// The old inside rate a pass (0.02, two passes a step), the control.
const OLD = 0.02;
/*
  The share of the stripes' contrast that must be kept. Measured on software
  WebGPU: 86.2% kept, 11.4% at the old rate. What still goes is the carry's
  own: stripes three cells wide are the finest pattern the grid holds, and
  the slope limiter (minmod, bodyAdvect) rounds every stripe's peak as the
  body's slow rounding flow moves it. With the oil's levelling weighted by
  its band alone (the edge exchange in bodyPartition, before it was held to
  faces the oil changes across) the real rate kept 80.7%. Set between the
  two arms, well clear of the old rate.
*/
const KEPT = 0.75;
const { page, close } = await openLab();
const gpuErrors = [];
page.on('console', (m) => { if (/gpu error|device lost/i.test(m.text())) gpuErrors.push(m.text().slice(0, 200)); });
try {
  const lay = () => page.evaluate(async ({ N, STRIPE, TEAL, AMBER }) => {
    await lab.create(N, N);
    const s = lab.solver();
    s.addMix(0.5, 0.5, 0.17, { oil: 1 });
    await lab.step(1, { oilTension: 0.9, oilBodies: 1 });
    const m = await s.readChemistry('mix');
    const o = new Array(N * N * 4).fill(0);
    for (let i = 0; i < N * N; i++) {
      const c = Math.max(0, Math.min(1, m.data[i * 4]));
      const col = Math.floor((i % N) / STRIPE) % 2 ? AMBER : TEAL;
      for (let ch = 0; ch < 3; ch++) o[i * 4 + ch] = 1.2 * c * col[ch];
      o[i * 4 + 3] = 1.2 * c;
    }
    lab.addDye(o);
    lab.flush();
    lab.share(o);
  }, { N, STRIPE, TEAL, AMBER });

  const read = () => page.evaluate(async ({ N, TEAL, AMBER }) => {
    const d = await lab.field('dye'); const m = await lab.solver().readChemistry('mix');
    const det = TEAL[0] * AMBER[2] - AMBER[0] * TEAL[2];
    let amber = 0, teal = 0, k = 0, sum = 0, sum2 = 0;
    for (let i = 0; i < N * N; i++) {
      const R = d[i * 4], B = d[i * 4 + 2];
      const t = Math.max(0, (R * AMBER[2] - AMBER[0] * B) / det), a = Math.max(0, (TEAL[0] * B - TEAL[2] * R) / det);
      amber += a; teal += t;
      if (m.data[i * 4] > 0.995 && a + t > 0.1) { const f = a / (a + t); sum += f; sum2 += f * f; k++; }
    }
    const mean = sum / Math.max(1, k);
    return { amber, teal, cells: k, spread: sum2 / Math.max(1, k) - mean * mean };
  }, { N, TEAL, AMBER });

  const arm = async (inside) => {
    await lay();
    const start = await read();
    await page.evaluate(([n, o]) => lab.step(n, o), [STEPS, { oilTension: 0.9, oilBodies: 1, ...(inside === undefined ? {} : { bodyInside: inside }) }]);
    const end = await read();
    return { start, end, kept: end.spread / start.spread };
  };
  const real = await arm(undefined);
  const old = await arm(OLD);
  const pct = (v, n = 1) => `${(v * 100).toFixed(n)}%`;
  for (const [name, r] of [['real', real], ['old ', old]]) {
    console.log(`  ${name}: ${r.start.cells} → ${r.end.cells} cells deep in the body, the amber's fraction varies ${r.start.spread.toFixed(4)} → ${r.end.spread.toFixed(4)} `
      + `(${pct(r.kept)} kept), amber ${r.start.amber.toFixed(1)} → ${r.end.amber.toFixed(1)}, teal ${r.start.teal.toFixed(1)} → ${r.end.teal.toFixed(1)}`);
  }

  check('two oils merged in one body keep their colours apart', real.start.spread > 0.15 && real.kept > KEPT,
    `${pct(real.kept)} of the stripes' contrast kept after ${STEPS} steps (laid ${real.start.spread.toFixed(3)}, 0.25 for stripes of pure colour)`);
  check('the old rate mixes them, so the reading sees mixing', old.kept < 0.5 && real.kept > 2 * old.kept,
    `${pct(old.kept)} kept at ${OLD} a pass`);
  const lost = (r) => Math.max(Math.abs(r.end.amber / r.start.amber - 1), Math.abs(r.end.teal / r.start.teal - 1));
  check('no colour made or lost', lost(real) < 0.01 && lost(old) < 0.01,
    `at most ${pct(lost(real), 2)} (real), ${pct(lost(old), 2)} (old) of either colour`);
  check('no GPU errors', gpuErrors.length === 0, gpuErrors.length ? gpuErrors[0] : 'none');
} finally {
  await close();
}

const failed = checks.filter(c => !c.ok);
console.log(`\n${checks.length - failed.length}/${checks.length} checks passed`);
process.exit(failed.length ? 1 : 0);

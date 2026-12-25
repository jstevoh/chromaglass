#!/usr/bin/env node
/**
 * Oil keeps clean edges at the app's own grid (PLAN 53-16a).
 *
 *   npm run oilspeckle
 *
 * What was reported. Splodascope, filmed on the Mac app at its 512 grid, broke
 * into speckle: the edges of its rings frayed into the oil and fresh drops
 * came up dotted, over half the lit picture by five seconds. At 256, where the
 * lab's other oil checks step, the plate is clean. Three things made it, each
 * with its own account beside the line that mends it: a pour's volume thinned
 * the oil it fell in (src/gpu/fluid/mixPour.ts), and Film Hold took a round
 * pocket's own wall, and a small water drop's far one, for the two faces of a
 * film. The last two are gone with the take-back itself: Film Hold's push is
 * now laid at the faces with the pull (filmPush, src/gpu/wgsl/fluid/capFace.ts;
 * PLAN 13-native-1h-2i), so no cell's wall is taken for a film's.
 *
 * The plate is Splodascope's own crowd of discs and rings with its own liquid
 * settings, and on it the look's own first drops: oil in a disc, oil on open
 * water, and water in a disc, with a few small drops of water, three to five
 * cells across the radius, held in other discs. Twenty-five steps, which is where the fault was
 * plain. A speck is a region of water, or of oil, of 30 cells or fewer; a
 * ragged cell is one whose oil differs from its four neighbours by more than
 * one in all, which a straight or a round edge's does not.
 *
 *   0. ruler   a checkerboard laid on a clean disc is read as ragged and as
 *              specks, and the disc without it as neither.
 *   1. poured  oil poured in oil leaves it full, one step on: a pour's volume
 *              is its own liquid's, not water's.
 *   2. hole    water poured in oil opens a hole, and the oil's total holds.
 *   3. specks  each small drop aside (they are over 30 cells, or gone), after the steps, the plate carries few of them,
 *   4. ragged  and few ragged cells: the rings' walls are smooth.
 *   5. thirty  lines 3 and 4 again at thirty steps a second, where a step's pull
 *              is twice as long and Film Hold was first seen to shatter drops.
 *
 * Measured (512, 25 steps): before, 0.40 to 0.44 left in the poured drops, 0.54
 * to 0.63 in the holes, 144 specks and 204 ragged cells, 220 and 441 at thirty. With each of the three put
 * back alone: the pour's, lines 1 and 2; the take-back on every cell
 * filmSqueeze calls a film, 49 specks and 109 ragged cells; the film's law on
 * those cells, 15 and 27. Mended, 0.98, 0.00, 1 speck and 2 ragged cells.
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
const bottle = (name, want) => {
  const b = DEFAULT_LIQUID_TYPES.find((l) => want(l.behaviour ?? {}))?.behaviour;
  if (!b) throw new Error(`oilspeckle: no ${name} bottle in DEFAULT_LIQUID_TYPES`);
  return [b, speciesOf(b)];
};
const OIL = bottle('oil', (b) => (b.polarity ?? 0) < -0.5 && !(b.magnetic > 0));
const WATER = bottle('water', (b) => Math.abs(b.polarity ?? 0) < 0.01 && !(b.magnetic > 0) && !(b.tension > 0));

const N = 512, STEPS = Number(process.env.OILSPECKLE_STEPS) || 25;
const SPECK = 30;
const OIL_R = 8 / N, WATER_R = 13.3 / N, TAKE = 0.42; // the look's own drops, as its first step lays them

/** Specks of water and of oil, and ragged cells (the header says what each is). */
function read(f, n) {
  let ragged = 0;
  for (let y = 1; y < n - 1; y++) for (let x = 1; x < n - 1; x++) {
    const k = y * n + x;
    if (Math.abs(4 * f[k] - f[k - 1] - f[k + 1] - f[k - n] - f[k + n]) > 1) ragged++;
  }
  const seen = new Uint8Array(n * n), st = new Int32Array(n * n);
  let water = 0, oil = 0;
  for (let i = 0; i < n * n; i++) {
    if (seen[i]) continue;
    const wet = f[i] > 0.5;
    let t = 0, size = 0;
    st[t++] = i; seen[i] = 1;
    while (t) {
      const j = st[--t], x = j % n;
      size++;
      for (const q of [x > 0 ? j - 1 : -1, x < n - 1 ? j + 1 : -1, j - n, j + n]) {
        if (q >= 0 && q < n * n && !seen[q] && (f[q] > 0.5) === wet) { seen[q] = 1; st[t++] = q; }
      }
    }
    if (size <= SPECK) wet ? oil++ : water++;
  }
  return { water, oil, ragged };
}
const say = (r) => `${r.water} specks of water, ${r.oil} of oil, ${r.ragged} ragged cells`;

const { page, close } = await openLab();
try {
  const plate = (rate, steps) => page.evaluate(async ({ rate, N, STEPS, OIL, WATER, OIL_R, WATER_R, TAKE }) => {
    await lab.create(N, 256);
    const { settings: s, dyes } = lab.look('splodascope');
    const p = { thinGap: 1, advection: s.advection, plateCurve: s.plateCurve, depthDrag: s.depthDrag, platePressure: s.platePressure,
      oilTension: s.oilTension, oilBodies: s.oilBodies, diff: s.diffusionRate, filmHold: s.filmHold, magnetSeconds: 1 / rate };
    const discs = lab.splodascopeDiscs(11, dyes.length);
    const sv = lab.solver();
    const field = async () => { const m = await lab.chemistry('mix'); return Array.from({ length: m.n * m.n }, (_, k) => +m.data[k * 4].toFixed(4)); };
    for (const b of discs) sv.addMix(b.x, b.y, b.r, { oil: b.oil });
    await lab.step(1, p, true);
    const laid = await field();
    // Where the drops go: in the oil deep enough to hold them, and on open water, by how far all round is one liquid.
    const room = (x, y, r, oil) => {
      for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) {
        if (i * i + j * j > r * r) continue;
        const X = x + i, Y = y + j;
        if (Math.hypot(X - N / 2, Y - N / 2) > 0.42 * N || (laid[Y * N + X] > 0.5) !== oil) return false;
      }
      return true;
    };
    const spots = (r, oil, count, away, apart = 60) => {
      const out = [];
      for (let y = 16; y < N - 16 && out.length < count; y += 4) for (let x = 16; x < N - 16 && out.length < count; x += 4) {
        if ([...away, ...out].every(([a, b]) => Math.hypot(a - x, b - y) > apart) && room(x, y, r, oil)) out.push([x, y]);
      }
      return out;
    };
    const inOil = spots(20, true, 6, []), onWater = spots(18, false, 3, inOil);
    const small = spots(12, true, 6, [...inOil, ...onWater], 26);
    const oils = [...inOil.slice(0, 3), ...onWater], waters = inOil.slice(3);
    const at = ([x, y]) => [(x + 0.5) / N, (y + 0.5) / N];
    for (const q of oils) { sv.pour(...at(q), OIL_R, TAKE, OIL[1], true, OIL[0]); sv.addMix(...at(q), 9.8 / N, { oil: 1 }); }
    for (const q of waters) sv.pour(...at(q), WATER_R, TAKE, WATER[1], true, WATER[0]);
    small.forEach((q, k) => sv.addMix(...at(q), (3 + k % 3) / N, { oil: -1 }));
    await lab.step(1, p);
    const poured = await field();
    await lab.step(STEPS - 1, p);
    return { laid, poured, end: await field(), oils, waters, small, inOil: inOil.length, onWater: onWater.length };
  }, { rate, N, STEPS: steps, OIL, WATER, OIL_R, WATER_R, TAKE });

  const got = await plate(60, STEPS), slow = await plate(30, STEPS);

  const sum = (f) => f.reduce((a, b) => a + b, 0);
  const least = (f, [x, y], r) => {
    let m = 1;
    for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (i * i + j * j <= r * r) m = Math.min(m, f[(y + j) * N + x + i]);
    return m;
  };
  if (process.env.OILSPECKLE_DUMP) (await import('node:fs')).writeFileSync(process.env.OILSPECKLE_DUMP, Buffer.from(Float32Array.from([...got.poured, ...got.end]).buffer));

  // The ruler, on a disc drawn here with the solver's own soft edge.
  const n = 128, disc = Array.from({ length: n * n }, (_, k) => 1 / (1 + Math.exp((Math.hypot(k % n - 64, Math.floor(k / n) - 64) - 30) / 1.2)));
  const clean = read(disc, n), dotted = read(disc.map((v, k) => (Math.hypot(k % n - 64, Math.floor(k / n) - 64) < 8 && (k % n + Math.floor(k / n)) & 1 ? 0.45 : v)), n);
  check('0. the ruler reads a checkerboard, and not a clean disc', clean.water + clean.oil + clean.ragged === 0 && dotted.water > 50 && dotted.ragged > 50,
    `clean: ${say(clean)}; dotted: ${say(dotted)}`);

  const full = got.oils.slice(0, 3).map((q) => least(got.poured, q, 6));
  check('1. oil poured in oil leaves it full', got.inOil === 6 && got.onWater === 3 && Math.min(...full) >= 0.95,
    `the emptiest cell in each drop, a step on: ${full.map((v) => v.toFixed(2)).join(', ')} (bar 0.95; ${got.inOil} drops in oil and ${got.onWater} on water found their room)`);
  const holes = got.waters.map((q) => got.poured[q[1] * N + q[0]]);
  // The oil on open water is new; only the drops' bodies there may add.
  const body = Math.PI * 9.8 ** 2 * got.onWater, gain = sum(got.poured) - sum(got.laid);
  check('2. water poured in oil opens a hole, and the total holds', Math.max(...holes) <= 0.2 && gain > 0 && gain < 1.6 * body,
    `the oil at each drop's middle ${holes.map((v) => v.toFixed(2)).join(', ')} (bar 0.2); the plate's oil ${sum(got.laid).toFixed(0)} → ${sum(got.poured).toFixed(0)}, the bodies laid on water ${body.toFixed(0)}`);
  const end = read(got.end, N);
  check(`3. few specks after ${STEPS} steps`, end.water + end.oil <= 5, `${say(end)}, from ${say(read(got.laid, N))} as laid (bar 5 specks)`);
  check('4. and smooth walls', end.ragged <= 15, `${end.ragged} ragged cells (bar 15)`);
  const at30 = read(slow.end, N);
  check(`5. and at thirty steps a second, ${STEPS} steps`, at30.water + at30.oil <= 5 && at30.ragged <= 15, `${say(at30)} (bars 5 and 15)`);
} finally {
  await close();
}
console.log(`${passed}/${passed + failed}`);
process.exit(failed ? 1 : 0);

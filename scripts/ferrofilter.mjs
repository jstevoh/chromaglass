// The ferrofluid's grid-scale filter cleans solid black and leaves every edge alone.
//
//   npm run ferrofilter
//
// PLAN 9aa. In the last week of December 2026 Ferro Paint drew nearly black: the
// middle of the plate read 0.013 forty steps after its pour, where it had read
// 0.198 one step after it. The ferrofluid's own light absorption had just been
// made real, and real ferrofluid is black at a few hundredths of a millimetre, so
// a film too thin to notice before was now a shut door. The film was not supposed
// to be there at all. Half the plate held a share of ferrofluid between an eighth
// and a half, belonging to neither liquid, and every step made more of it.
//
// It came from a filter. The solver keeps its pressure at the middle of each cell,
// and a pressure kept there cannot see a pattern that alternates cell by cell, so
// under a sharp force (a labyrinth's, a magnet's) the flow writes such a pattern
// into the black and nothing takes it out. A filter in phaseSeparate and in
// phaseGrid does: across each face it moves an eighth of the difference between
// the two cells' departures from their neighbourhoods. Inside solid black that is
// grain and nothing else. At an edge the departure is the edge itself, and the
// filter, which ran everywhere and every substep even on a plate at rest, moved
// ferrofluid out of each edge into the clear liquid beside it, faster than the
// separation could draw it back.
//
// Two immiscible liquids do not do that: ferrofluid's carrier oil and the clear
// liquid keep a boundary a few molecules thick for as long as you like. So the
// filter now works only where its whole neighbourhood is ferrofluid (insideFerro,
// PHASE_INSIDE in src/gpu/wgsl/fluid/shared.ts), and this holds both halves:
//
//  1. Each copy of the filter run by itself, a hundred times, on a round pool with
//     an edge as wide as the solver's own. The filmy share of the plate must not
//     grow, no cell may move far, and the pool must keep its amount.
//  2. Each copy run by itself, ten times, on three grains laid in solid black:
//     every other cell, stripes two cells wide, and lone thin cells. Each must
//     fall. The last two are there because the noise a labyrinth's flow makes is
//     one to four cells wide: a filter that took only the strict every-other-cell
//     pattern passed the first grain and left the labyrinth nearly as noisy as no
//     filter at all (0.0104 against 0.0128, where this one reads 0.0018).
//     The filter must also keep the amount under glass in steps, and do nothing
//     where the magnet's standing layer holds the ferrofluid.
//  3. Ferro Paint as it ships, 128 cells, the whole solver: the filmy share one
//     step after its pour and forty steps after, and the share of the dish still
//     clear of ferrofluid at both.
//
//     The clear dish was added when the first repair turned out to be half of one.
//     With the filter mended the filmy share passed, and in the running app the
//     look was still nearly black: the step that carries the ferrofluid with the
//     flow used the most diffusive limiter there is, and laid a haze of a few
//     hundredths to a half over the clear liquid (phaseAdvect in
//     src/gpu/wgsl/fluid/phase.ts). Part of that is under the filmy band, which
//     starts at 0.12, and the rest grew by less than the band's own bar, yet real
//     ferrofluid is already dark at a few hundredths. What a haze cannot do is leave
//     the clear part of the dish clear, so that is what is counted: cells holding
//     under 0.02. A red here says the clear part shrank, whichever step did it; an
//     even haze thinner than 0.02 is not seen.
//
// The grids are small and the readings are the ferrofluid's own share, never a
// picture, so software WebGPU reads them as a real GPU does. What the picture
// makes of it is scripts/ferrofront.mjs, and the grain under a real labyrinth's
// flow is scripts/maze.mjs, check 3. That one is also what proves a step runs the
// filter at all: 1 and 2 call the kernels themselves, and a solver that had stopped
// calling them would pass here and leave the labyrinth's grain at three times its bar.
//
// Measured 2026-12-25, this script on the solver with the filter everywhere (as it
// shipped), with no filter, and as it is now:
//
//                                        everywhere   none         now
//   pool's edge, film .0212 as laid        .0308 FAIL   .0212        .0212
//   the same edge, least share             -.009 FAIL   0            0
//   every other cell, .1000 as laid        .0000        .1000 FAIL   .0000
//   stripes two wide, .1000 as laid        .0263        .1000 FAIL   .0263
//   lone thin cells, .0154 as laid         .0074        .0154 FAIL   .0074
//   Ferro Paint's film, step 1 to 40       +.125 FAIL   +.038        +.040
//
// Both kernels of the filter read the same. So the check fails both on the fault
// and on the cure that throws the filter away.
//
// And 2026-12-26, the filter as it is now, by what carries the ferrofluid:
//
//                                        minmod       superbee
//   Ferro Paint's film, step 1 to 40       +.037        -.004
//   its clear dish, step 1 to 40           -.146 FAIL   -.080
//
// (The first table was read before the pour settled into full and empty.)
import { openLab } from './lab.mjs';

const N = 128;
const { page, close } = await openLab({ entry: 'scripts/ferrofilter-entry.ts', tag: `ferrofilter${process.pid}` });

const checks = [];
const check = (name, ok, detail = '') => {
  checks.push(!!ok);
  console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};

/** The share of the plate holding ferrofluid that is neither liquid: enough to draw black, short of the drawn line. */
const film = (d) => d.reduce((n, v) => n + (v > 0.12 && v <= 0.5 ? 1 : 0), 0) / d.length;

// ---- 3, run first: it is what makes the thin gap the second copy reads. ----
const poured = await page.evaluate(async (N) => {
  const { settings, pour } = window.lab.look('ferro-paint');
  // The rates App gives the solver for a plate at rest, as ferrofront.mjs has them.
  const app = {
    thinGap: 1, gapThickness: 0.45, dt: 0.003, advection: 0.45, gapSpring: 0.00048, turbDetail: 3,
    meanDensity: 0, maxCurrent: 0.75 / (0.003 * 0.45 * (N - 2)), currentDamp: 0.99,
  };
  for (const k of ['buoyancy', 'phaseSharp', 'magnetX', 'magnetY', 'magnetHeight', 'magnetStrength', 'ferroLabyrinth', 'mazeDetail', 'phaseDisplace']) {
    if (typeof settings[k] === 'number') app[k] = settings[k];
  }
  const seed = window.ferroSeed('ferro-paint');
  await window.lab.create(N, seed.L);
  window.lab.addDye(seed.data);
  window.lab.pour(pour, settings.phaseScale ?? 1);
  window.lab.flush(app.dt);
  await window.lab.step(1, app);
  const first = await window.lab.phase();
  const standing = await window.standingReady();
  await window.lab.step(39, app);
  const last = await window.lab.phase();
  const gap = await window.lab.squeeze();
  return {
    n: last.n, first: first.data, last: last.data, gap: gap?.gap ?? null, standing,
    // The carry's own kernels are asked for too: the solver skips a step whose kernel
    // did not build, and a ferrofluid nothing carries keeps the clearest dish of all.
    failed: ['phaseSeparate', 'phaseGrid', 'phaseGridPlan', 'phaseAdvect', 'phaseAdvectPlan', 'phasePlan', 'phaseFaces'].filter((k) => window.lab.failed(k)),
  };
}, N);

console.log(`ferrofilter: ${poured.n} cells a side`);
check("the filter, the carry and the magnet's layer built, and the plate has a gap to run it in", poured.failed.length === 0 && poured.standing && poured.gap?.length === N * N && poured.n === N,
  poured.failed.length ? `failed to build: ${poured.failed.join(', ')}` : '');

// ---- 1 and 2: laid by hand. ----
const at = (f) => Array.from({ length: N * N }, (_, k) => f(k % N, Math.floor(k / N)));
// An edge five cells across, about what the separation holds one at.
const pool = at((x, y) => 0.475 * (1 - Math.tanh((Math.hypot(x - 63.5, y - 63.5) - 32) / 1.6)));
// Grain is laid in a square well inside a field of solid black, away from the plate's rim.
const grained = (g) => at((x, y) => (x < 24 || y < 24 || x > 103 || y > 103 ? 0.85 : 0.85 + g(x, y)));
const GRAINS = {
  'every other cell': grained((x, y) => ((x + y) % 2 ? 0.1 : -0.1)),
  'stripes two cells wide': grained((x) => (x % 4 < 2 ? 0.1 : -0.1)),
  'lone thin cells': grained((x, y) => (x % 5 === 0 && y % 5 === 0 ? -0.2 : 0)),
};
/** The most a cell of the pool's edge may move in a hundred passes: 0.045 as it is. */
const EDGE_MOVES = 0.06;
/** Glass stepping between a gap and half of it every three cells, so the steps fall on every phase of the grain. */
const STEPPED = at((x) => (Math.floor(x / 3) % 2 ? 0.45 : 0.225));
/** How far the laid square is from smooth: the mean departure from its own mean, which is all grain as laid. */
const grain = (d) => {
  let s = 0, n = 0, e = 0;
  for (let y = 34; y < 94; y++) for (let x = 34; x < 94; x++) { s += d[x + y * N]; n++; }
  for (let y = 34; y < 94; y++) for (let x = 34; x < 94; x++) e += Math.abs(d[x + y * N] - s / n);
  return e / n;
};

for (const which of ['phaseSeparate', 'phaseGrid']) {
  const run = (data, times, gap = null, held = false) => page.evaluate((a) => window.filterAlone(...a), [which, data, N, times, gap, held]);
  // What each copy must keep: the shallow-water one the share, the thin-gap one
  // the share times the gap it stands in, which is the actual amount of liquid.
  const amount = (d, gap = poured.gap) => d.reduce((s, v, k) => s + v * (which === 'phaseGrid' ? Math.max(gap[k], 0.004) : 1), 0);

  const after = await run(pool, 100);
  const moved = Math.max(...after.map((v, k) => Math.abs(v - pool[k])));
  const lost = Math.abs(amount(after) / amount(pool) - 1);
  check(`${which}: a pool's edge stays an edge`, film(after) <= film(pool) * 1.1 && Math.min(...after) >= -0.001,
    `filmy share ${film(pool).toFixed(4)} as laid, ${film(after).toFixed(4)} after 100 passes (bar 1.1x), least ${Math.min(...after).toFixed(3)} (bar -0.001)`);
  // The film's own reading cannot see a filter let a little way out of the black: it
  // reshapes the edge first and smears it later. How far any cell moved can.
  check(`${which}: and is not reshaped`, moved < EDGE_MOVES, `most any cell moved ${moved.toFixed(3)} (bar ${EDGE_MOVES})`);
  check(`${which}: and the pool keeps its ferrofluid`, lost < 1e-4, `${(lost * 100).toFixed(4)}% changed (bar 0.01%)`);

  for (const [name, laid] of Object.entries(GRAINS)) {
    const g0 = grain(laid), g1 = grain(await run(laid, 10));
    check(`${which}: grain in solid black fades, ${name}`, g1 < g0 * 0.6, `${g0.toFixed(4)} to ${g1.toFixed(4)} in 10 passes (${(g1 / g0).toFixed(2)}x, bar 0.6x)`);
  }

  const alternating = GRAINS['every other cell'];
  if (which === 'phaseGrid') {
    // Glass in steps, the grain crossing every step: a filter that moved shares
    // without the gap they stand in would make or lose liquid at each of them.
    const over = await run(alternating, 10, STEPPED);
    const drift = Math.abs(amount(over, STEPPED) / amount(alternating, STEPPED) - 1);
    check(`${which}: under glass in steps it keeps its ferrofluid too`, drift < 1e-4 && grain(over) < grain(alternating) * 0.6,
      `${(drift * 100).toFixed(4)}% changed (bar 0.01%), grain ${grain(alternating).toFixed(4)} to ${grain(over).toFixed(4)}`);
  }
  const held = await run(alternating, 10, null, true);
  const stirred = Math.max(...held.map((v, k) => Math.abs(v - alternating[k])));
  check(`${which}: and stands aside where the magnet's own layer holds the ferrofluid`, stirred < 1e-5, `most any cell moved ${stirred.toExponential(1)} (bar 1e-5)`);
}

const f1 = film(poured.first), f40 = film(poured.last);
const clear = (d) => d.reduce((n, v) => n + (v < 0.02 ? 1 : 0), 0) / d.length;
const mean = (d) => d.reduce((s, v) => s + v, 0) / d.length;
const c1 = clear(poured.first), c40 = clear(poured.last);
const black = poured.last.filter((v) => v > 0.5).length / poured.last.length;
const stirred = poured.last.reduce((s, v, k) => s + Math.abs(v - poured.first[k]), 0) / poured.last.length;
check('Ferro Paint: the pour does not smear into a film', f40 - f1 < 0.06 && black > 0.2 && stirred > 0.005,
  `filmy share ${f1.toFixed(3)} at step 1, ${f40.toFixed(3)} at step 40 (grew ${(f40 - f1).toFixed(3)}, bar 0.06); solid ferrofluid ${black.toFixed(3)} (bar 0.2); the plate ran, moving ${stirred.toFixed(3)} a cell (bar 0.005)`);
// 14.6% of the plate with the minmod carry, 8.0% with superbee's. The bar sits
// between them. What superbee still loses is the separation step's (9aa in the
// plan), so mending that should bring this well under, and the bar with it. The
// start is held too because a plate with no clear dish to lose would pass, and the
// amount because ferrofluid that vanished, or that a fault wrote as nothing, would
// read as clear dish.
const held40 = mean(poured.last) / mean(poured.first) - 1;
check('Ferro Paint: the clear dish stays clear', c1 - c40 < 0.11 && c1 > 0.35 && Math.abs(held40) < 0.02 && stirred > 0.005,
  `${(c1 * 100).toFixed(1)}% of the plate clear at step 1 (bar over 35%), ${(c40 * 100).toFixed(1)}% at step 40 (lost ${((c1 - c40) * 100).toFixed(1)}%, bar 11%); the ferrofluid ${held40 >= 0 ? '+' : ''}${(held40 * 100).toFixed(2)}% (bar 2%)`);

await close();
const failed = checks.filter((ok) => !ok).length;
console.log(failed ? `\n${failed} of ${checks.length} failed` : `\nall ${checks.length} passed`);
process.exit(failed ? 1 : 0);

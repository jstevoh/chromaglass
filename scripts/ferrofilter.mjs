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
//  4. The same pour with Thin Gap off (PLAN 9aa-7). Under Thin Gap the ferrofluid
//     is carried by phaseAdvectPlan for every step but the first, so 3 says next to
//     nothing about phaseAdvect, the plain copy a deep plate runs: put minmod back
//     in that copy alone and 3 reads 33.9% clear where it read 34.0%. A deep plate
//     loses more of its clear dish than a thin one, because its separation
//     had one mobility everywhere (phaseCH, until PLAN 9aa-13), so it has its own bar.
//  5. Six clear pours onto 3's plate (PLAN 9aa-6). The glass must rise by what was
//     poured, and the ferrofluid's amount, its share times the gap, must not move
//     though its mean share falls. A plate that kept the share instead would read
//     the amount up by as much as the glass rose, an eighth, against a bar of 0.1%
//     (+12.6%, FAIL, read 2026-12-26 with the solver's `phaseVolume` off for the pours).
//  6. The separation by itself on a scalloped pool (PLAN 9aa-5): it must pull the
//     edge round, which is what a mobility that stops the leak can cost.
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
//
// And the same day, the carry as it is now and the separation by its mobility
// (phaseCHVolume, PLAN 9aa-5): 4m(1 - m) of the two cells' mean share, which is
// not nothing beside an empty cell and so let the edge leak into one; the product
// of the two cells' own, 16 p(1 - p) q(1 - q), which stops that and slows every
// edge's rounding with it; and the smaller of the two cells' own, which shipped. (Since PLAN 9aa-13 it is twice
// that, held at 1, with the well that goes with it: PHASE_MOB in labyrinth.ts.)
//
//                                        mean         product       smaller of
//                                        share                      the two
//   Ferro Paint's film, step 1 to 40       -.004        -.026         -.023
//   its clear dish, step 1 to 40           -.080 FAIL   -.032         -.034
//   a scalloped pool's line, smoothed      92%          66% FAIL      75%
//
// With a minmod carry over the product the film grows .021 and the clear dish
// loses .108 FAIL.
//
// With no separation at all the clear dish loses .016, so half of what is left is
// the carry's. Thin Gap off, by the plain carry's limiter, superbee and minmod:
// the film +.044 and +.080 FAIL, the clear dish -.164 and -.193 FAIL.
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
const pourFerroPaint = (thinGap, lift = false) => page.evaluate(async ({ N, thinGap, lift }) => {
  const { settings, pour } = window.lab.look('ferro-paint');
  // The rates App gives the solver for a plate at rest, as ferrofront.mjs has them.
  const app = {
    thinGap, gapThickness: 0.45, dt: 0.003, advection: 0.45, gapSpring: 0.00048, turbDetail: 3,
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
  let lifted = null;
  if (lift) {
    const read = async () => ({ phase: (await window.lab.phase()).data, gap: (await window.lab.squeeze()).gap, ...window.lab.coverState() });
    const before = await read();
    for (let k = 0; k < 6; k++) {
      window.lab.solver().pour(0.5 + 0.25 * Math.cos(k * Math.PI / 3), 0.5 + 0.25 * Math.sin(k * Math.PI / 3), 0.05, 4, null, true);
      await window.lab.step(10, app);
    }
    await window.lab.step(20, app);
    lifted = { before, after: await read() };
  }
  return {
    lifted,
    n: last.n, first: first.data, last: last.data, gap: gap?.gap ?? null, standing,
    // The carry's own kernels are asked for too, and the separation's: the solver skips
    // a step whose kernel did not build, and a ferrofluid nothing carries, or nothing
    // separates, keeps the clearest dish of all.
    failed: ['phaseSeparate', 'phaseGrid', 'phaseGridPlan', 'phaseAdvect', 'phaseAdvectPlan', 'phasePlan', 'phaseFaces', 'phaseMu', 'phaseCH', 'phaseCHVolume'].filter((k) => window.lab.failed(k)),
  };
}, { N, thinGap, lift });
const poured = await pourFerroPaint(1, true);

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
  // the share times the gap it stands in, which is the actual amount of liquid. That
  // is the glass as line 5's pours left it, which is what the kernel reads here.
  const amount = (d, gap = poured.lifted.after.gap) => d.reduce((s, v, k) => s + v * (which === 'phaseGrid' ? Math.max(gap[k], 0.004) : 1), 0);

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

const deep = await pourFerroPaint(0);
const f1 = film(poured.first), f40 = film(poured.last);
const clear = (d) => d.reduce((n, v) => n + (v < 0.02 ? 1 : 0), 0) / d.length;
const mean = (d) => d.reduce((s, v) => s + v, 0) / d.length;
const c1 = clear(poured.first), c40 = clear(poured.last);
const black = poured.last.filter((v) => v > 0.5).length / poured.last.length;
const stirred = poured.last.reduce((s, v, k) => s + Math.abs(v - poured.first[k]), 0) / poured.last.length;
check('Ferro Paint: the pour does not smear into a film', f40 - f1 < 0.06 && black > 0.2 && stirred > 0.005,
  `filmy share ${f1.toFixed(3)} at step 1, ${f40.toFixed(3)} at step 40 (grew ${(f40 - f1).toFixed(3)}, bar 0.06); solid ferrofluid ${black.toFixed(3)} (bar 0.2); the plate ran, moving ${stirred.toFixed(3)} a cell (bar 0.005)`);
// 3.4% of the plate, where the separation that leaked into empty cells lost 8.0%
// and a minmod carry 10.8% (the last table above). The bar was 11% while the leak
// was in, and sits between the leak and its mending now, so either fault is red. The
// start is held too because a plate with no clear dish to lose would pass, and the
// amount because ferrofluid that vanished, or that a fault wrote as nothing, would
// read as clear dish.
const held40 = mean(poured.last) / mean(poured.first) - 1;
check('Ferro Paint: the clear dish stays clear', c1 - c40 < 0.055 && c1 > 0.35 && Math.abs(held40) < 0.02 && stirred > 0.005,
  `${(c1 * 100).toFixed(1)}% of the plate clear at step 1 (bar over 35%), ${(c40 * 100).toFixed(1)}% at step 40 (lost ${((c1 - c40) * 100).toFixed(1)}%, bar 5.5%); the ferrofluid ${held40 >= 0 ? '+' : ''}${(held40 * 100).toFixed(2)}% (bar 2%)`);

// ---- 4: the deep plate, for the plain carry. ----
const df = film(deep.last) - film(deep.first), d1 = clear(deep.first), d40 = clear(deep.last);
const heldDeep = mean(deep.last) / mean(deep.first) - 1;
const stirredDeep = deep.last.reduce((s, v, k) => s + Math.abs(v - deep.first[k]), 0) / deep.last.length;
check('Ferro Paint with Thin Gap off: the plain carry keeps the film and the clear dish too', deep.failed.length === 0 && deep.standing && df < 0.06 && d1 - d40 < 0.18 && d1 > 0.35 && Math.abs(heldDeep) < 0.02 && stirredDeep > 0.005,
  `the film grew ${df.toFixed(3)} (bar 0.06); ${(d1 * 100).toFixed(1)}% clear at step 1 (bar over 35%), ${(d40 * 100).toFixed(1)}% at step 40 (lost ${((d1 - d40) * 100).toFixed(1)}%, bar 18%); the ferrofluid ${heldDeep >= 0 ? '+' : ''}${(heldDeep * 100).toFixed(2)}% (bar 2%); the plate ran, moving ${stirredDeep.toFixed(3)} a cell (bar 0.005)`);

// ---- 5: a pour lifts the glass, and the ferrofluid is still all there. ----
// Reported off the running look (PLAN 9aa-6): Ferro Paint's mean share fell from .449
// to .363 in 70 s of music, and held in silence, so something seemed to be taking the
// ferrofluid. Nothing was. On Metal its amount, the share times the gap it stands in,
// read the same at every sample of that minute, and the gap went from .0300 to .0362:
// the music's pours add liquid, the cover glass floats up on it (38r-5), and the same
// ferrofluid in a deeper gap covers less of the plate. The mean share is the wrong
// thing to watch. This holds the right one, and holds that the glass did rise by what
// was poured over the area it covers, or the amount would keep for want of a pour.
const stand = (r) => {
  let share = 0, gap = 0, amount = 0;
  for (let k = 0; k < r.phase.length; k++) { share += r.phase[k]; gap += r.gap[k]; amount += r.phase[k] * r.gap[k]; }
  return { share: share / r.phase.length, gap: gap / r.phase.length, amount: amount / r.phase.length, plate: r.plate, added: r.added };
};
const low = stand(poured.lifted.before), high = stand(poured.lifted.after);
const rose = high.gap / low.gap, putIn = high.added / low.added, amountMoved = high.amount / low.amount - 1;
check('Ferro Paint: six clear pours lift the glass and take none of the ferrofluid', Math.abs(amountMoved) < 0.001 && putIn > 1.1 && Math.abs(rose / putIn - 1) < 0.01 && high.share < low.share * 0.95,
  `${((high.added - low.added) * 1e6).toFixed(1)} mL poured on ${(low.added * 1e6).toFixed(1)}; the gap ${low.gap.toFixed(4)} to ${high.gap.toFixed(4)} (${rose.toFixed(3)}x, the liquid ${putIn.toFixed(3)}x, bar within 1%); the mean share ${low.share.toFixed(3)} to ${high.share.toFixed(3)}; the amount, share times gap, ${amountMoved >= 0 ? '+' : ''}${(amountMoved * 100).toFixed(4)}% (bar 0.1%)`);

// ---- 6: an edge pulls itself round. ----
// Two liquids that do not mix shorten the line between them, and in the maze looks the
// separation is all that does it here (phaseCapillary is off, PLAN 9h). A mobility that
// mended the leak by slowing every face passed all the lines above and left both looks
// torn when they were filmed. So: a pool 64 cells across with twenty scallops in its
// edge, the separation run a thousand times by itself, and how much of the line's extra
// length over a round pool's of the same area is gone. 75% now, 92% with the leak, 66%
// with the slow one, none with no separation. It is held to be a pool still, since a
// line that faded out would be the shortest of all: by its area, and by the film
// round it, .023 of the plate, which a plain blur in the separation's place leaves at
// .104 with the line round and the area within its bar, and this mobility with the
// energy's two wells taken out at .041.
const scalloped = at((x, y) => {
  const dx = x - 63.5, dy = y - 63.5;
  return 0.5 * (1 - Math.tanh((Math.hypot(dx, dy) - 32 * (1 + 0.1 * Math.cos(20 * Math.atan2(dy, dx)))) / 0.7));
});
/** Phase Edge's most a pass is 0.018 (phaseCHPlan). */
const RATE = 0.018;
/** The length of the line at half full, cut between cells, in cells. */
const lineOf = (d) => {
  let length = 0;
  for (let y = 0; y + 1 < N; y++) for (let x = 0; x + 1 < N; x++) {
    const ring = [[x, y], [x + 1, y], [x + 1, y + 1], [x, y + 1]], cuts = [];
    for (let i = 0; i < 4; i++) {
      const p = ring[i], q = ring[(i + 1) % 4], a = d[p[0] + p[1] * N], b = d[q[0] + q[1] * N];
      if ((a > 0.5) !== (b > 0.5)) { const t = (a - 0.5) / (a - b); cuts.push([p[0] + t * (q[0] - p[0]), p[1] + t * (q[1] - p[1])]); }
    }
    for (let i = 0; i + 1 < cuts.length; i += 2) length += Math.hypot(cuts[i][0] - cuts[i + 1][0], cuts[i][1] - cuts[i + 1][1]);
  }
  return length;
};
const areaOf = (d) => d.filter((v) => v > 0.5).length;
const extra = (d) => lineOf(d) / (2 * Math.sqrt(Math.PI * areaOf(d))) - 1;
const settled = await page.evaluate((a) => window.separateAlone(...a), [scalloped, N, 1000, RATE]);
const e0 = extra(scalloped), e1 = extra(settled), kept = areaOf(settled) / areaOf(scalloped);
check("the separation pulls a scalloped pool's edge round", 1 - e1 / e0 > 0.7 && e1 > -0.05 && Math.abs(kept - 1) < 0.05 && film(settled) < 0.03,
  `the line is ${(e0 * 100).toFixed(1)}% longer than a round pool's as laid, ${(e1 * 100).toFixed(1)}% after 1000 passes (${((1 - e1 / e0) * 100).toFixed(0)}% of it gone, bar 70%); the pool ${kept.toFixed(3)}x its area (bar within 5%), film round it ${film(settled).toFixed(3)} of the plate (bar 0.03)`);

await close();
const failed = checks.filter((ok) => !ok).length;
console.log(failed ? `\n${failed} of ${checks.length} failed` : `\nall ${checks.length} passed`);
process.exit(failed ? 1 : 0);

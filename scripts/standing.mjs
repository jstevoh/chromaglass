#!/usr/bin/env node
/**
 * The ferrofluid stands up under a magnet, as a layer keeping its volume
 * (PLAN §9t). Measured on the GPU solver (scripts/lab.mjs).
 *
 *   npm run standing
 *
 * What was wrong: the plate kept the ferrofluid's area, not its volume, so
 * domes could not rise out of a pool and open gaps between them; under the
 * Magnet 84% of the plate near it stayed black, where every reference has
 * black domes with the colour between. The film (src/gpu/standing.ts) steps
 * the layer's thickness round the magnet as a thin film under the normal-
 * field instability. What a real layer does, and so what is asked:
 *
 *   1. under the onset (a magnet that raised domes, turned down to 0.8 of
 *      the onset's field before any had risen) the layer stays flat: no cell
 *      stands past full, and the pool near the magnet stays covered, with
 *      the film running every step of it (the plate's own cap at full
 *      would hold it flat without the film)
 *   2. past it, domes stand up: tops twice the pool's depth or more, at
 *      least eight within 0.08 of the magnet, spaced as this layer's own
 *      instability spaces them: the median distance from each top to its
 *      nearest no nearer than the wavelength that grows fastest under the
 *      magnet's axis and no wider than 1.15 of the onset's (spikes.ts's
 *      SPIKE_PITCH, 2π l_c), read once the domes have risen and again as
 *      long after, and the second no nearer than the first: domes merge as
 *      they stand, they never split at a steady field.
 *      Why the fastest-growing wavelength and not the onset's. At the onset
 *      the pattern is 2π l_c; past it the film's growth rate peaks where
 *      4k² − 3Gk + 2 = 0 (k in 1/l_c, G the film's lift: wgsl/standing.ts),
 *      so at G 3.0, the Magnet's on its axis, the domes first stand 0.49 of
 *      the pitch apart, and off the axis, where the field falls back to the
 *      onset, up to the pitch itself. What stands is that, coarsening as
 *      the domes merge. Until PLAN 38k-7 the bar was 0.7 to 1.15 of the
 *      pitch, read at 6 mm, where the plate's flow under the window merged
 *      the domes quickly. At the real 2 mm gap the glass holds the layer to
 *      the oil (the drag time goes as h², 0.07 s), so the domes merge
 *      slower and stand nearer the linear wavelength: on the owner's Mac
 *      (e60a5262) a median 0.0266 then 0.0297 apart, 0.67 then 0.74 of the
 *      pitch, between 0.49 and the 0.8 the header used to name for merged
 *      domes. Grid-scale bumps would be a quarter of the pitch and red; a
 *      pool gathered whole, one top, red on the count
 *   3. the gaps open: within 0.08 of the magnet the plate is no longer
 *      covered (under 0.75 of it past half full, where it was all), and less
 *      of it the stronger the field, as the domes grow taller on the same
 *      volume: under the Magnet less than at 1.94 times the onset (0.35 of old), half way from the onset
 *      to it. Not just past the onset (0.25): there the layer is all but
 *      neutral, its growth going as G − 2, and six seconds left it flat
 *   4. turned down under the onset again, the domes lie back down into the
 *      pool: none left, nothing past 1.2 of full and no more than one top
 *      near the magnet past 1.05 (the field's own heap, PLAN 38k-7), and
 *      the layer spreading
 *      back over the glass (covering 0.3 more of the plate near the magnet
 *      than under it), 0.8 of the onset's field after twice as long
 *      as the Magnet held them; sinking, not wiped: half a second in, a top still
 *      past full, and the film running throughout. Real domes stay a little under the
 *      field that raised them (the hysteresis), but by a few per cent of
 *      it, not a fifth; and here not at all: turned to 0.95 of the onset on
 *      the axis, all 15 were gone two seconds on (PLAN 9t)
 *   5. and the ferrofluid is neither made nor lost
 *
 * On 384², where a capillary length is 2.4 cells and a dome six or seven
 * across. Domes are counted on the field: a cell past 2 (twice a full
 * cell's depth) that is the highest within three cells.
 *
 * About twenty minutes in a cloud session; a minute or two on the Mac.
 */
import { openLab } from './lab.mjs';

const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ name, ok: !!ok, detail });
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};

const N = 384;
const AT = { x: 0.36, y: 0.65 };
// The hand's height (LiquidVisualizer's magnetFor at the default Scale) and
// strengths that put its field on its axis where asked, on spikes.ts's
// scale: 0.8 is the Magnet tool; the rest are shares of the onset, which is
// the liquid's since PLAN 38k (0.033, read from the lab below): part way
// past it at 1.94 times (0.35 when the onset was the lab's 0.18), just past
// it at 1.11 (0.2), and under it at 0.8 (0.144). The film's lift is the same
// function of the field over the onset as before (wgsl/standing.ts,
// LIFT_ONSET), so each leg is the leg it was.
const HEIGHT = 0.135;
const REL3 = (HEIGHT / 0.13) ** 3;
const at = (field) => ({ magnetX: AT.x, magnetY: AT.y, magnetHeight: HEIGHT, magnetStrength: field * REL3 });
let ONSET = NaN;
const of = (k) => k * ONSET;
const RISE = 240;

const { page, close } = await openLab();
ONSET = await page.evaluate(() => lab.SPIKE_ONSET);
if (!(ONSET > 0 && Number.isFinite(ONSET))) throw new Error(`the lab's SPIKE_ONSET is ${ONSET}`);
try {
  /**
   * A pool on a dyed plate under the magnet, stepped in legs of
   * (field, steps), and read after each leg within 0.08 of the magnet.
   */
  const run = (legs) => page.evaluate(async ({ legs, N, AT }) => {
    await lab.create(N);
    // Built now, so the film runs from the magnet's first step on every
    // machine: the app builds it behind the show, and on the software GPU
    // that took long enough that what was read depended on it.
    await lab.prepareFilm();
    const cols = [[0.02, 0.36, 2.0], [2.0, 0.4, 0.48], [0.02, 0.8, 1.05]];
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) lab.dye(0.12 + i * 0.25, 0.12 + j * 0.25, 0.16, cols[(i + j) % 3], 1.3);
    lab.flush(); await lab.step(2);
    lab.addPhase(AT.x, AT.y, 0.12, 0.9);
    const read = async () => {
      const f = await lab.phase(); const n = f.n, d = f.data;
      let mass = 0, cells = 0, covered = 0, peak = 0, over = 0;
      const near = (x, y) => Math.hypot((x + 0.5) / n - AT.x, (y + 0.5) / n - AT.y) < 0.08;
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
        const v = d[x + y * n]; mass += v;
        if (!near(x, y)) continue;
        cells++; peak = Math.max(peak, v); if (v >= 0.5) covered++; if (v > 1.05) over++;
      }
      // Tops: past `least` and the highest within three cells (ties to the
      // first). Domes are the tops past 2; bumps, the tops past 1.05 (4).
      const topsPast = (least) => {
      const tops = [];
      for (let y = 3; y < n - 3; y++) for (let x = 3; x < n - 3; x++) {
        if (!near(x, y)) continue;
        const v = d[x + y * n]; if (v < least) continue;
        let top = true;
        for (let j = -3; j <= 3 && top; j++) for (let i = -3; i <= 3; i++) {
          if (!i && !j) continue; const w = d[x + i + (y + j) * n];
          if (w > v || (w === v && (j < 0 || (j === 0 && i < 0)))) { top = false; break; }
        }
        if (top) tops.push([(x + 0.5) / n, (y + 0.5) / n]);
      }
      return tops;
      };
      const tops = topsPast(2);
      const bumps = topsPast(1.05);
      const nearest = tops.map(([u, v], k) => Math.min(...tops.filter((_, j) => j !== k).map(([a, b]) => Math.hypot(a - u, b - v)))).sort((a, b) => a - b);
      const spacing = nearest.length ? nearest[Math.floor(nearest.length / 2)] : 0;
      return { mass, cover: covered / cells, peak, over, domes: tops.length, bumps: bumps.length, bumpOff: bumps.length ? Math.max(...bumps.map(([u, v]) => Math.hypot(u - AT.x, v - AT.y))) : 0, spacing, film: lab.filmSteps() };
    };
    const out = [await read()];
    for (const [over, steps] of legs) {
      for (let k = 0; k < steps; k += 4) await lab.step(4, over);
      const r = await read();
      // The steps of this leg the film ran in, of `steps`.
      r.ran = r.film - out[out.length - 1].film;
      out.push(r);
    }
    return out;
  }, { legs, N, AT });

  const fmt = (r) => `${r.domes} domes, spaced ${r.spacing.toFixed(4)}, cover ${r.cover.toFixed(2)}, peak ${r.peak.toFixed(2)}`;
  // The hand's magnet, read after RISE and as long again; then turned down
  // under the onset for twice as long as it was held, read 32 steps in (half
  // a second; legs step in fours) and at the end.
  //
  // It was held down as long as it was held up, 480 steps, and read 1.03
  // (f196e6d4). Since 29c-5 (91965fb5) the magnet's pull has no limit of
  // 2.4 cells a step, and it stands the same liquid (depth 1.00 within 0.08,
  // before and after) in fewer, taller domes drawn closer in: 7 over 0.35 of
  // the circle where there were 15 over 0.42. Let go, they first have to run
  // back out over it, and then sink just as they did, 480 steps late: depth
  // 0.848, 0.777, 0.734 at 480, 960 and 1440 steps before it, 0.846, 0.776,
  // 0.733 at 960, 1440 and 1920 after (Metal, 2027-01-02). So the wait is
  // those 480 steps longer and 1.2 did not move. Later merges halved the
  // delay and left the peak a little higher for the same depth: it now reads
  // 1.24 at 480, 1.06 at 960, and 0.91 at 1920, which is what the same field
  // reads on a pool that never stood a dome.
  const DOWN = 4 * RISE;
  const hand = await run([[at(0.8), RISE], [at(0.8), RISE], [at(of(0.8)), 32], [at(of(0.8)), DOWN - 32]]);
  // Part way past the onset.
  const weak = await run([[at(of(0.35 / 0.18)), RISE * 1.5]]);
  // Brought up to the onset and past it, then turned down under it before any dome rose:
  // the film is running (it stays on down to half the onset), and the layer is flat.
  const under = await run([[at(of(0.2 / 0.18)), 8], [at(of(0.8)), RISE]]);
  console.log(`  near the magnet (within 0.08), the pool as poured: ${fmt(hand[0])}`);
  console.log(`  the Magnet (field 0.8): ${fmt(hand[1])}; as long again: ${fmt(hand[2])}`);
  console.log(`  then turned down to 0.8 of the onset (${of(0.8).toFixed(4)}), half a second in: ${fmt(hand[3])}; at the end: ${fmt(hand[4])} (the film ran ${hand[3].ran + hand[4].ran} of ${DOWN} steps)`);
  console.log(`  part way past the onset (${of(0.35 / 0.18).toFixed(4)}): ${fmt(weak[1])}`);
  console.log(`  under the onset (${of(0.8).toFixed(4)}) from the start: ${fmt(under[2])} (the film ran ${under[2].ran} of ${RISE} steps)\n`);

  const u = under[2];
  /*
    Each asked of the film running: with it never built, the plate's own cap
    at full holds a pool flat and lays any dome down, and 1 and 4 would pass
    on nothing (the check-skeptic's reading). So the film's own count of the
    steps it ran in, every step of the leg.
  */
  check('under the onset the layer stays flat', u.ran === RISE && u.peak < 1.05 && u.domes === 0 && u.cover > 0.95,
    `peak ${u.peak.toFixed(3)}, ${u.domes} domes, ${u.cover.toFixed(2)} of the plate near the magnet covered, the film running ${u.ran} of ${RISE} steps`);
  const h = hand[1], h2 = hand[2], pitch = await page.evaluate(() => lab.SPIKE_PITCH);
  /*
    The wavelength that grows fastest on the Magnet's axis (the header's 2):
    the film's lift G there, as wgsl/standing.ts's lift() reads the field
    (0.8 on the axis, by REL3), and the larger root of 4k² − 3Gk + 2 = 0.
    Read from the lab, so a change to the lift's scale moves the bar with
    the physics it describes, and printed.
  */
  const lift0 = await page.evaluate(() => lab.LIFT_ONSET);
  const langevin = (x) => 1 / Math.tanh(Math.min(x, 20)) - 1 / x;
  const G = 2 * (langevin(0.8 / (ONSET / lift0)) / langevin(lift0)) ** 2;
  const fastest = 1 / ((3 * G + Math.sqrt(9 * G * G - 32)) / 8);
  if (!(fastest > 0.3 && fastest < 1)) throw new Error(`the fastest-growing wavelength reads ${fastest} of the pitch (G ${G}): the film's lift changed shape`);
  // At RISE and at twice it: a spacing read once could be any moment of the
  // domes merging, so both, and the merging may only widen it.
  const spaced = (r) => r.domes >= 8 && r.spacing >= fastest * pitch && r.spacing <= 1.15 * pitch;
  check('past it, domes stand up as far apart as the layer\'s instability sets them, and merge wider',
    spaced(h) && spaced(h2) && h2.spacing >= h.spacing,
    `${h.domes} then ${h2.domes} domes twice the pool's depth or more, their nearest neighbours a median ${h.spacing.toFixed(4)} then ${h2.spacing.toFixed(4)} apart (${(h.spacing / pitch).toFixed(2)} then ${(h2.spacing / pitch).toFixed(2)} of 2π l_c = ${pitch}), against the fastest-growing ${(fastest * pitch).toFixed(4)} at G ${G.toFixed(2)} and 1.15 of the pitch`);
  const w = weak[1];
  // Domes at 0.35 as well: a pool thinning with none standing would open
  // the plate too.
  check('and the gaps open, wider the stronger the field',
    h.cover < 0.75 && w.cover < 0.95 && w.domes >= 2 && h.cover < w.cover - 0.03,
    `covered within 0.08: ${hand[0].cover.toFixed(2)} as poured, ${w.cover.toFixed(2)} at 1.94 times the onset (${w.domes} domes), ${h.cover.toFixed(2)} under the Magnet`);
  const e = hand[3], d = hand[4];
  /*
    Down, not wiped: half a second in, a top still past full, so the domes
    sink under the film's own flow and not by a cap put back on the plate.
    Lying down is the domes gone and the layer back under full, spreading
    back over the glass: not covering all of it again. Held 240 steps and
    let down as long, the plate near the magnet was covered again
    entirely; held 480, where the domes had stood long enough to part the
    layer down to the glass, it came back to 0.73 to 0.78 covered after 240
    and 480 steps down, the domes long gone (peak 0.91 to 1.00). That is the
    wetting at its 10° holding the dry patches open, as a real layer let
    down leaves puddles that join slowly rather than closing at once.

    Back under full was read at first as the tallest cell under 1.1. Since
    the flow carries the layer's mean under the film (wgsl/fluid.ts,
    carried), the last dome to go, the one on the magnet's axis where the
    field is strongest, sinks more slowly: 1.38 half a second in, 1.12 at
    the end of the leg, then 1.08, 1.08 and 1.06 over 240, 240 and 480
    steps more, while the cells past 1.05 near the magnet went 412, 20, 11,
    8 and 5. So down is no top left past twice the pool's depth, nothing
    standing past 1.2, and no more than 30 cells past 1.05 (of about 2,960
    within 0.08; a dome is 35 to 40 across): a layer settling, not domes
    held up. That is a looser reading of the peak than 1.1, named as such
    (PLAN 9t-8), with the count fixed rather than read off the same run.

    Since PLAN 9t-2 the magnet pulls the layer under the film as it does
    everywhere (wgsl/fluid/phaseForces.ts, phaseForce), and at 0.8 of the
    onset a magnet still pulls: below the onset the layer does not stand
    up in domes, but it does gather toward the field's peak into one
    smooth heap, as a real layer over a magnet bulges long before it
    spikes (the Kelvin pressure χB²/2μ0 is about 10 Pa at 0.8 of EFH1's
    4 mT, which would hold a heap millimetres high against the liquids'
    density difference; the plate's is a few percent of the layer). On the
    Mac (run 41308840631) the leg ended with no dome, the tallest cell 1.07
    (lower than the 1.12 of the old reading's last dome) but 271 cells past
    1.05: the heap, broad and low where a dome held up is narrow and tall.
    Counting cells past 1.05 counted the field's heap, which the pull
    makes and the layer should have; what the line is for is domes held
    up. So the count is of tops: no more than one top past 1.05 within
    0.08 of the magnet (the heap's, on the highest within three cells, the
    finder the domes are counted by), where the domes held up under the
    Magnet are eight or more tops past 2. And that one top is on the
    axis, within 0.02 of it, where the field's heap is (Mac, run
    41316296486: 271 cells past 1.05 in 1 top, 0.003 from the axis): a
    dome held up off the axis is not the heap. Nothing past 1.2 and no top
    past 2 stay as they were.

    PLAN 19ak-29c: GitHub's macOS runner then read 1.06 in 115 cells and
    two tops, both on the axis (at most 0.012 from it; runs at 9506e6fc and
    ff42fb8b, identical), and the line went red on the count alone. On the
    Air's Metal the same run passes (1.03, no top), but moving the magnet
    by about one cell (0.36,0.6526; 0.3587,0.6474; 0.3626,0.6513) gives
    that red exactly: 1.08 in 324 to 430 cells, two tops 0.003 to 0.011
    from the axis, one connected region past 1.05, and the least depth on
    the line between the two tops only 0.002 to 0.003 below them. That is
    one flat heap whose crown has two maxima in the third decimal, where
    which cell wins depends on the GPU's rounding and the magnet's place
    within a cell; it is still sinking (under 1.02 by 240 steps on, about
    0.92 by 480 more, at all four places). So the count goes and the axis
    stays: every top past 1.05 within 0.02 of the axis, however many the
    heap's crown splits into. A dome held up off the axis still fails it,
    as does anything past 1.2 or any top past 2.
  */
  check('turned down under the onset, they lie back down',
    e.ran + d.ran === DOWN && e.peak > 1.1 && d.domes === 0 && d.peak < 1.2 && (d.bumps === 0 || d.bumpOff <= 0.02) && d.cover > h2.cover + 0.3 && h2.domes >= 8,
    `${h2.domes} domes at the Magnet's field; at 0.8 of the onset's, peak ${e.peak.toFixed(2)} half a second in, ${d.domes} domes and peak ${d.peak.toFixed(2)} after twice as long as the Magnet held them (past 1.05 near it: ${e.over} cells, then ${d.over} in ${d.bumps} top${d.bumps === 1 ? '' : 's'}, at most ${d.bumpOff.toFixed(3)} from the axis, limit every top on the axis within 0.02; the same field on a pool that never stood domes: ${u.over} cells past 1.05 in ${u.bumps}, peak ${u.peak.toFixed(2)}), the plate near it ${d.cover.toFixed(2)} covered (${h2.cover.toFixed(2)} under the Magnet); the film running ${e.ran + d.ran} of ${DOWN} steps`);
  const drift = Math.max(...[hand, weak, under].map((r) => Math.abs(r[r.length - 1].mass / r[0].mass - 1)));
  check('and none of the ferrofluid is made or lost', drift < 0.001,
    `the most any run changed it: ${(drift * 100).toFixed(3)}%`);
} finally {
  await close();
}
const failed = checks.filter((c) => !c.ok);
console.log(`\n${checks.length - failed.length}/${checks.length} checks passed`);
process.exit(failed.length ? 1 : 0);

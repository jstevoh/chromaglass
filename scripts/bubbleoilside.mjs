/*
  The water beside a bubble keeps its dye when an oil drop touches it
  (PLAN 38h-16cn).

    npm run bubbleoilside
    npm run bubbleoilside -- --owed=beside   (the red lines that wait for their fix)

  A pocket blown into the side of an oil drop drew a faint pale arc in the water
  round it. The item read it as a bubble blown too quickly, its dye thinned
  where it should have been pushed ahead of the rim. It is neither: with the
  same drop a few cells further off, the same bubble at the same speed leaves the water
  at the pool's own strength, and beside the drop the water goes on fading while the bubble only
  stands (0.75 of it, then 0.57, of a pool at 0.80). What takes the dye is
  Oil Bodies. Along an oil's edge bodyPartition evens each liquid's color out, so
  much dye to so much liquid, and it counts a cell under the bubble as full of
  liquid with no dye in it. So it levels the water's color into the air, a
  little every step, and the carry never gets it back.

  The scene is `npm run bubblespoke`'s: Oil & Water's own settings on a grid of 128,
  a pool and an oil drop of radius 0.075 that both hold 0.80 of dye, a pocket of
  0.05 grown at its side over twenty steps and stood for thirty. Both liquids
  hold the same, so whatever trades places with whatever, a cell with no air in
  it has 0.80 still. Read in the water (under a tenth oil, no air) within three
  cells of the rim:

    1. The oil drop 0.12 further away: every such cell within 2% of the pool,
       grown and stood. This is the bubble by itself, and holds today.
    2. (beside, owed) The oil drop touching: on the mean at least 0.9 of the pool
       after standing, and no cell under 0.87; nor over 1.1 and 1.2, which is dye
       heaped against the rim instead. Today 0.70 and 0.64.
    3. (beside, owed) And no more dye in the cells the bubble covers than their
       own liquid holds, by more than two cells' worth. Today 26 cells' worth, 9
       of them from before it stood.
    4. The dye on the plate is what was laid, in both runs.

  Not caught here: a build that stops Oil Bodies whenever there is a bubble
  anywhere holds every line (0.996 of the pool). It is not the fix: that stage keeps each
  liquid's color in its own liquid all over the plate, and only the cells the air
  covers are miscounted. A second drop far from the bubble was tried, even in its dye
  and then uneven, and in the fifty steps read here it looks the same either way.

  Not asked: that the ring is exactly 0.80. Round an oil drop with no bubble at
  all the dye already stands between 0.88 and 1.18 of what both liquids were laid
  with, which is another fault (38h-16cn-2).

  Software WebGPU, a minute and a half.
*/
import { openLab } from './lab.mjs';

const owed = new Set((process.argv.find((a) => a.startsWith('--owed='))?.slice(7) ?? '').split(',').filter(Boolean));
const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ name, ok: !!ok });
  console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};
let waiting = 0;
/** A line that waits for its fix: it may miss only the way it is known to (`known`), and once it holds it has to come out of --owed. */
const owedCheck = (id, name, ok, known, detail) => {
  if (!owed.has(id)) return check(name, ok, detail);
  if (ok) check(name, false, `${detail}; it passes, so it is no longer owed: take "${id}" out of --owed`);
  else if (!known) check(name, false, `${detail}; owed, but this is not the miss it is owed for`);
  else { waiting++; console.log(`  owed ${name} — ${detail}`); }
};

const N = 128, POOL = 0.8, R = 0.05, DROP = 0.075, GROW = 20, STAND = 30;
const read = (page, away) => page.evaluate(async ({ N, POOL, R, DROP, GROW, STAND, away }) => {
  // One plate for both runs, wiped between them: a new one builds its kernels again, twelve seconds of the software GPU each.
  if (!window.bubbleoilsidePlate) { await lab.create(N, N); window.bubbleoilsidePlate = true; }
  const solver = lab.solver();
  solver.clear();
  const s = lab.look('oil-and-water').settings, dt = s.globalSpeed * 0.2;
  const over = {
    thinGap: 1, dt, advection: s.advection, plateCurve: s.plateCurve, depthDrag: s.depthDrag, platePressure: s.platePressure,
    oilTension: s.oilTension, oilBodies: s.oilBodies, filmHold: s.filmHold, diff: s.diffusionRate,
  };
  // The run before left its bubble standing: take it off, on an empty plate, before anything is laid.
  solver.setBubbles(new Float32Array(4), 0, new Float32Array(4));
  await lab.step(1, over, true, false);
  solver.clear();
  const at = (i) => (i + 0.5) / N, OX = 0.44 - away;
  const water = new Array(N * N * 4).fill(0), oil = new Array(N * N * 4).fill(0);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    if (Math.hypot(at(i) - 0.5, at(j) - 0.5) > 0.45) continue;
    const inDrop = Math.hypot(at(i) - OX, at(j) - 0.5) < DROP, k = (i + j * N) * 4;
    (inDrop ? [0.09, 0.09, 0.36, 1] : [0.1, 0.4, 1.2, 1]).forEach((c, l) => { (inDrop ? oil : water)[k + l] = POOL * c; });
  }
  solver.addMix(OX, 0.5, DROP, { oil: 1 });
  lab.addDye(water); lab.addOilDye(oil); lab.flush(dt);
  await lab.step(10, over, true);
  const lay = (r) => solver.setBubbles(new Float32Array([0.5, 0.5, r, 1]), 1, new Float32Array([0, 0, 1.3, 0.5]));
  const plate = async () => {
    const dye = await lab.field('dye'), air = await solver.readAir(), mix = await solver.readChemistry('mix');
    const o = { total: 0, low: 9, high: 0, mean: 0, cells: 0, over: 0, air: 0, oil: 0 };
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const k = i + j * N, a = air ? Math.min(1, air.data[k]) : 0, d = dye[4 * k + 3];
      o.total += d; o.air += a; o.oil += mix.data[4 * k];
      if (a > 1e-4) { o.over += d / POOL - (1 - a); continue; }
      const q = Math.hypot(at(i) - 0.5, at(j) - 0.5) * N - R * N;
      if (q < 0 || q > 3 || mix.data[4 * k] > 0.1) continue;
      o.low = Math.min(o.low, d / POOL); o.high = Math.max(o.high, d / POOL); o.mean += d / POOL; o.cells++;
    }
    o.mean /= o.cells;
    return o;
  };
  const laid = await plate();
  for (let k = 1; k <= GROW; k++) { lay(R * k / GROW); await lab.step(1, { ...over, bubbleClear: 1 }, false, k % 10 === 0); }
  const grown = await plate();
  for (let k = 1; k <= STAND; k++) { lay(R); await lab.step(1, { ...over, bubbleClear: 1 }, false, k % 10 === 0); }
  return { laid, grown, stood: await plate() };
}, { N, POOL, R, DROP, GROW, STAND, away });

const said = (p) => `${p.mean.toFixed(3)} of the pool on the mean, ${p.low.toFixed(3)} to ${p.high.toFixed(3)}, in ${p.cells} cells`;
/** The scene is the one the line says: a whole bubble, an oil drop, and enough of the ring in water to read. */
const staged = (r, least) => [r.grown, r.stood].every((p) => p.cells >= least && p.air > 0.8 * Math.PI * (R * N) ** 2)
  && r.laid.air < 1e-6 && r.stood.oil > 0.9 * Math.PI * (DROP * N) ** 2;

for (const id of owed) if (id !== 'beside') check(`--owed=${id} is a line of this check`, false, 'known: beside');
let opened = null;
try {
  opened = await openLab({});
  const alone = await read(opened.page, 0.12), beside = await read(opened.page, 0);
  check('a bubble blown by itself leaves the water round it at the pool\'s strength', staged(alone, 60)
    && [alone.grown, alone.stood].every((p) => Math.abs(p.low - 1) < 0.02 && Math.abs(p.high - 1) < 0.02), `grown ${said(alone.grown)}; stood ${said(alone.stood)}`);
  const known = staged(beside, 30) && beside.stood.mean > 0.65 && beside.stood.mean < 0.82;
  owedCheck('beside', 'and so does one blown into the side of an oil drop (38h-16cn)',
    staged(beside, 30) && beside.stood.mean >= 0.9 && beside.stood.low >= 0.87 && beside.stood.mean <= 1.1 && beside.stood.high <= 1.2, known, `grown ${said(beside.grown)}; stood ${said(beside.stood)}`);
  owedCheck('beside', 'and no dye is stored under it', staged(beside, 30) && Math.abs(beside.stood.over) <= 2 && Math.abs(alone.stood.over) <= 2,
    known && beside.stood.over > 15 && Math.abs(alone.stood.over) <= 2,
    `${beside.stood.over.toFixed(1)} cells' worth more than its liquid holds, ${beside.grown.over.toFixed(1)} of it when it was grown; by itself ${alone.stood.over.toFixed(1)}`);
  const kept = [alone, beside].map((r) => Math.abs(r.stood.total / r.laid.total - 1));
  check('the dye on the plate is what was laid', alone.laid.total > 1 && Math.max(...kept) < 1e-3, `${kept.map((k) => `${(100 * k).toFixed(4)}%`).join(' and ')} off`);
} catch (e) {
  check('the lab ran', false, String(e?.message ?? e).slice(0, 300));
} finally {
  if (opened) await opened.close();
}
/** How many lines a whole run prints. A run that stops half way is not a pass. */
const ALL = 4;
const failed = checks.some((c) => !c.ok) || checks.length + waiting !== ALL;
if (checks.length + waiting !== ALL) console.log(`  FAIL ${checks.length + waiting} lines of ${ALL}`);
console.log(failed ? '\nbubbleoilside: FAILED' : `\nbubbleoilside: all ${ALL - waiting} hold${waiting ? `, ${waiting} owed` : ''}`);
process.exit(failed ? 1 : 0);

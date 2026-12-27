/*
  `npm run finelayer`: does a spreading drop open the same hole in a shallow
  pool whatever the grid and the step, and is the water all still there after?
  (PLAN 47g-11, 47g-15, 47g-20)

  A drop of oil on a shallow pool pulls the surface outward. The pool thins
  behind the front and stands up in a rim ahead of it (`npm run marangonidrop`
  holds how fast, on a grid of 128). The pool is a thickness H that each step
  moves across the cells' faces (src/gpu/fluid/layer.ts and
  src/gpu/wgsl/fluid/layer.ts), and three things in that step are wrong in ways
  a grid of 128 at one step length does not show.

  How each is asked
  -----------------
  None of the three needs a big grid. What a step finds hard is the size of a
  cell in millimetres, so a small dish on a small grid has a big grid's cells:
  96 cells over 37.5 mm are the cells of 512 over the plate's own 200 mm. The
  same drop is run at the longest step the app takes, a thirtieth of a second,
  and again at a step a sixth or an eighth as long, where nothing is clipped and
  little lags. The short step is the reference, and it is held to the numbers it
  read when this was written (halving it again moves the front 1.5%), so the two
  cannot be brought together by moving the reference.

  The front is where the pool stands at its own depth again behind the rim, and
  not the rim's highest cell: on fine cells the rim is nearly flat across ten
  cells, and the smallest change of shape moves its highest one by four.

    pull  (47g-11) the front runs as far at the app's step as at the short one,
          and leaves as deep a hole. The film's pull is taken in at most 32
          sub-steps, and a finer grid asks for more: about 220 for a 1 mm pool
          on these cells. What a face may pass in one is limited, so past 32 the
          limit sets the front's speed and not the liquid. After a fifth of a
          second the front of a 1 mm pool stands at 0.74 of where it should,
          with 0.53 of the pool still in the hole where 0.36 should be. A 0.3 mm
          pool asks for a third of that and is nearly right (0.97), so it is
          held. Raising the face's own limit does not mend it: it is what keeps
          the layer from breaking into a checkerboard, which is held below.
    lag   (47g-15) the rim stands as high at the app's step as at the short
          one. The weight and the surface tension that press a rim down are
          worked out from the pool at the start of a step and held through it,
          so they press on a rim that was lower, and it comes out a fifth too
          tall: 0.235 of the pool's depth above rest where it should be 0.195.
          Read on 128 cells over 200 mm, where 13 sub-steps are enough and the
          front is right, so this is not the fault above.
    kept  (47g-20) the water adds up. A face takes from one cell what it gives
          the other, but the two are different sizes of number, and a 32-bit
          float rounds the big one more coarsely than the small one. The film
          round a drop keeps the rounding the drop loses. It is five billionths
          of the water a step, always the same way, and a long run on a fine
          grid takes 28,800 steps (`npm run layerpull` reads 3.9e-4 there
          against its bar of 1e-5). It is asked for as a rate: over 100 steps,
          under the 1e-5 those 28,800 are allowed, shared out, with room for the
          reading's own rounding. Rounding every face's flow and every depth
          to one step of 2^-20, so that each sum is exact, takes the drift to
          nothing (measured), so rounding is the cause and not a leak at a
          face. Scaling the pool back to its total is not a mend: it takes
          water from where nothing moved, so the film in a corner the drop
          never reaches is held to lie exactly as it lay.

  Held on every run, whatever is owed: the short step's readings, the front at
  the app's step where 32 sub-steps are enough or nearly, the pools' water, a
  layer with no checkerboard in it, and a drop that did spread while its water
  was counted.

  `--owed=<ids>` names the ones that are not built. An owed line may miss, and
  prints ` owed `, only in the direction and by the kind of amount its fault
  gives; any other miss fails. A line that passes while owed fails too, so the
  build that makes it takes its own word out of the run line in
  scripts/checks.json. The three share a step, so building one may move
  another's reading without mending it: that is still owed, not a failure.
*/
import { openLab } from './lab.mjs';

const checks = [];
let failed = 0;
const check = (name, ok, detail = '') => {
  checks.push(name);
  if (!ok) failed += 1;
  console.log(`${ok ? ' ok ' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
};
const IDS = ['pull', 'lag', 'kept'];
const flag = process.argv.find((a) => a.startsWith('--owed='));
const owed = new Set(flag ? flag.slice('--owed='.length).split(',').filter(Boolean) : []);
const unknown = [...owed].filter((id) => !IDS.includes(id));
if (unknown.length) check('every id in --owed is a line of this check', false, `${unknown.join(', ')} is not one of ${IDS.join(', ')}`);
/** `asBefore`: the miss is the one the fault gives, and not some other. A reading that is not a number is neither. */
const owedCheck = (id, name, ok, asBefore, detail) => {
  if (!owed.has(id)) check(name, ok, detail);
  else if (ok) check(name, false, `${detail}; it passes, so it is no longer owed: take "${id}" out of --owed`);
  else if (asBefore) { checks.push(name); console.log(` owed  ${name} — ${detail}`); }
  else check(name, false, `${detail}; owed, but this is not the miss it is owed for`);
};

/** The longest step the app takes, seconds (`STEP_RATES` in src/lib/governor.ts: 120, 60 or 30 a second). */
const STEP = 1 / 30;
/** Cells across, the dish in metres, the pool in mm, how long it runs, how many times shorter the reference's step is, and what that reference read when this was written: the front's place as a share of the plate, and on coarse cells its height over the pool's. */
const DROPS = {
  coarse: { n: 128, dish: 0.2, depth: 1, pour: 0.04, seconds: 0.5, finer: 6, front: 0.0884, rim: 1.195 },
  deep: { n: 96, dish: 0.0375, depth: 1, pour: 0.08, seconds: 0.2, finer: 8, front: 0.2426 },
  thin: { n: 96, dish: 0.0375, depth: 0.3, pour: 0.08, seconds: 0.2, finer: 8, front: 0.1674 },
};
/** The drop heaped on a film a twenty-fifth as deep, for the count: cells, the dish, a step, the heap and the film in mm, the oil's cover, and the steps it is read at. */
const HEAP = { n: 64, dish: 0.0125, step: 0.025, heap: 0.05, film: 0.002, cover: 3, from: 20, to: 120 };
/** What 28,800 steps may lose, shared out over the steps counted, and a hundredth of a millionth for the reading's own rounding. */
const MAY_LOSE = 1e-5 * (HEAP.to - HEAP.from) / 28800 + 1e-8;

/** One drop: poured on a pool at rest, run, and read as rings a cell wide. */
const spread = (page, { n, dish, depth, pour, seconds }, step) => page.evaluate(async (o) => {
  await lab.create(o.n, o.n, true, o.dish);
  const set = { magnetSeconds: o.step, layerDepth: o.depth };
  lab.dyeDisc(0.5, 0.5, 1, [1, 1, 1], 1);
  lab.flush();
  await lab.step(1, set);
  lab.solver().pourOilSpread(0.5, 0.5, o.pour);
  await lab.step(Math.round(o.seconds / o.step), set);
  const { n, data } = await lab.solver().readLayer();
  let total = 0;
  for (const h of data) total += h;
  const sum = new Float64Array(n), cells = new Float64Array(n);
  let checker = 0, tiles = 0;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const r = Math.floor(Math.hypot(i + 0.5 - n / 2, j + 0.5 - n / 2));
    sum[r] += data[j * n + i]; cells[r]++;
    // A checkerboard's own shape in each two by two of cells; a smooth slope gives nothing.
    if (i + 1 < n && j + 1 < n && r < 0.4 * n) { checker += Math.abs(data[j * n + i] - data[j * n + i + 1] - data[(j + 1) * n + i] + data[(j + 1) * n + i + 1]) / 4; tiles++; }
  }
  return { rings: Array.from(sum, (s, r) => (cells[r] ? s / cells[r] : 1)).slice(0, n / 2), n, checker: checker / tiles, kept: total / data.length - 1 };
}, { n, dish, depth, pour, seconds, step }).then(({ rings, n: across, checker, kept }) => {
  let k = 1;
  for (let r = 1; r < rings.length - 1; r++) if (rings[r] > rings[k]) k = r;
  // In from the crest to where the pool stands at its own depth again: see the header.
  let q = k;
  while (q > 1 && rings[q - 1] >= 1) q--;
  return { front: (q + 0.5 - (rings[q] - 1) / (rings[q] - rings[q - 1])) / across, rim: rings[k], hole: Math.min(...rings.slice(0, k)), checker, kept };
});

/** The heaped drop's water at two counts of steps, and how far its middle had fallen by the second. */
const count = (page) => page.evaluate(async (o) => {
  await lab.create(o.n, o.n, true, o.dish);
  const set = { magnetSeconds: o.step, layerDepth: o.heap };
  lab.dyeDisc(0.5, 0.5, 1, [1, 1, 1], 1);
  lab.flush();
  await lab.step(1, set);
  const film = o.film / o.heap, radius = 0.16;
  lab.solver().setLayer((x, y) => film + (1 - film) * Math.max(0, 1 - ((x - 0.5) ** 2 + (y - 0.5) ** 2) / radius ** 2), o.heap);
  lab.solver().pourOilSpread(0.5, 0.5, radius * 1.15, o.cover);
  const read = async () => {
    const { data } = await lab.solver().readLayer();
    let sum = 0;
    for (const h of data) sum += h;
    return { sum, data };
  };
  await lab.step(o.from, set);
  const a = await read();
  await lab.step(o.to - o.from, set);
  const b = await read();
  let moved = 0;
  for (let k = 0; k < a.data.length; k++) moved += Math.abs(b.data[k] - a.data[k]);
  // A corner an eighth of the plate across, which the film round the drop never comes near.
  let still = 0;
  for (let j = 0; j < o.n / 8; j++) for (let i = 0; i < o.n / 8; i++) still = Math.max(still, Math.abs(b.data[j * o.n + i] / a.data[j * o.n + i] - 1));
  return { drift: b.sum / a.sum - 1, moved: moved / a.sum, still };
}, HEAP);

const { page, close } = await openLab();
const app = {}, short = {};
let water;
try {
  for (const [name, drop] of Object.entries(DROPS)) {
    app[name] = await spread(page, drop, STEP);
    short[name] = await spread(page, drop, STEP / drop.finer);
  }
  water = await count(page);
} finally {
  await close();
}

const f3 = (a) => a.toFixed(3), e1 = (a) => a.toExponential(1);
const near = (a, by) => Math.abs(a - 1) <= by;
const names = Object.keys(DROPS), NAMED = { coarse: '1 mm on coarse cells', deep: '1 mm on fine cells', thin: '0.3 mm on fine cells' };

// ── Held now ────────────────────────────────────────────────────────────────
// The fine cells' rims are not held: some of the lag is left in them even at the short step, and mending it lowers them by a sixth.
check('at the short step the front and its rim are where they were measured',
  names.every((s) => near(short[s].front / DROPS[s].front, 0.05)) && near((short.coarse.rim - 1) / (DROPS.coarse.rim - 1), 0.1),
  `${names.map((s) => `${NAMED[s]}: front ${f3(short[s].front)} of the plate (${f3(DROPS[s].front)})`).join('; ')}; the rim on coarse cells ${f3(short.coarse.rim)} of the depth (${f3(DROPS.coarse.rim)}) (within 5%, and 10% of what stands over the pool)`);
check('on coarse cells, and in the thinner pool on fine ones, the app\'s step puts the front there too', ['coarse', 'thin'].every((s) => near(app[s].front / short[s].front, 0.06)),
  ['coarse', 'thin'].map((s) => `${NAMED[s]}: ${f3(app[s].front)} against ${f3(short[s].front)}`).join('; ') + ' (within 6%)');
check('a pool a drop spreads on keeps its water', names.every((s) => Math.abs(app[s].kept) < 1e-5 && Math.abs(short[s].kept) < 1e-5),
  `${names.map((s) => e1(app[s].kept)).join(', ')} of it at the app's step, ${names.map((s) => e1(short[s].kept)).join(', ')} at the short one (under 1e-5)`);
const CHECKER = 0.01;
check('the pool is smooth from cell to cell', names.every((s) => app[s].checker < CHECKER && short[s].checker < CHECKER),
  `a checkerboard of ${names.map((s) => app[s].checker.toFixed(4)).join(', ')} of the depth at the app's step, ${names.map((s) => short[s].checker.toFixed(4)).join(', ')} at the short one (under ${CHECKER})`);
check('the heaped drop spread while its water was counted, and the film past its reach lay still', water.moved > 0.04 && water.moved < 0.1 && water.still === 0,
  `${f3(water.moved)} of the water moved between steps ${HEAP.from} and ${HEAP.to} (0.04 to 0.1), and the far corner's film by ${e1(water.still)} (0)`);

// ── pull (47g-11) ───────────────────────────────────────────────────────────
{
  const got = app.deep.front / short.deep.front, hole = app.deep.hole / short.deep.hole;
  owedCheck('pull', `47g-11: ${NAMED.deep}, the front runs as far at the app's step as at an eighth of it, and the hole is as deep`, near(got, 0.06) && near(hole, 0.25), got > 0.5 && got < 0.94,
    `${f3(app.deep.front)} of the plate against ${f3(short.deep.front)}, ${got.toFixed(2)} times as far (within 6%); ${f3(app.deep.hole)} of the pool left behind it against ${f3(short.deep.hole)} (within a quarter)`);
}
// ── lag (47g-15) ────────────────────────────────────────────────────────────
{
  const got = (app.coarse.rim - 1) / (short.coarse.rim - 1), hole = app.coarse.hole / short.coarse.hole;
  owedCheck('lag', '47g-15: the rim stands as high at the app\'s step as at a sixth of it, and the hole is as deep', near(got, 0.1) && near(hole, 0.05), got > 1.1 && got < 1.4,
    `${f3(app.coarse.rim - 1)} of the depth over the pool against ${f3(short.coarse.rim - 1)}, ${got.toFixed(2)} times as high (within 10%); ${f3(app.coarse.hole)} of the pool left behind it against ${f3(short.coarse.hole)} (within 5%)`);
}
// ── kept (47g-20) ───────────────────────────────────────────────────────────
owedCheck('kept', '47g-20: the water adds up, step after step', Math.abs(water.drift) <= MAY_LOSE, water.drift > MAY_LOSE && water.drift < 1e-5,
  `${e1(water.drift)} of it over ${HEAP.to - HEAP.from} steps (at most ${e1(MAY_LOSE)}, which is 1e-5 over a run of 28,800)`);

console.log(`\n${checks.length - failed}/${checks.length} checks passed${owed.size ? ` (${[...owed].join(', ')} owed)` : ''}`);
process.exit(failed ? 1 : 0);

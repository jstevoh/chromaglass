#!/usr/bin/env node
/**
 * Bubbles are born from the liquid and grow by the gas in it (the Fizz dial).
 *
 *   node scripts/bubblefizz.mjs      (npm run bubblefizz)
 *
 * The gas is `src/lib/bubbleGas.ts`: carbon dioxide dissolved in the liquid,
 * coming out on scratches in the glass where there is more of it than the
 * liquid can hold. Every line below is a law of that, worked out here from
 * its own constants (never the module's), so a constant changed there turns
 * a line red here:
 *   1. At nothing the dial is not there: the same plate, bubble for bubble
 *      and bit for bit, and no gas phase made. Turned back down it leaves
 *      the bubbles it made and stops.
 *   2. Warm liquid holds less. Water's CO2 at +15 K against Weiss's 1974
 *      table (the oceanographers' fit, a different form of law from the one
 *      in the module), so liquid that is just full in a cool room is past
 *      full under the lamp.
 *   3. A scratch wakes when the gas past full can push a meniscus out of its
 *      mouth, past·P0 > 2σ/r, and not before: every one of the 160 is on its
 *      own side of that line.
 *   4. A small bubble grows by diffusion (Epstein and Plesset, 1950): R²
 *      climbs in a straight line, at 2·D·(gas past full), and twice the gas
 *      past full is twice the slope.
 *   5. Gas is neither made nor lost: what was fed is in the liquid, in the
 *      bubbles, or blown off at the rim.
 *   6. The first are born where the lamp warms the liquid.
 *   7. The dial climbs: sooner, more and fuller at every step up; a few at
 *      the bottom; and at the top as crowded as a filmed dish, with room
 *      still showing between.
 *   8. A render that puts the plate back gets the same bubbles again.
 * All on the CPU field, as the app steps it, at sixty steps a second.
 */
import { build } from 'esbuild';

const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ name, ok: !!ok });
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};

// One bundle, so the field and this file draw from the same streams of chance.
const out = 'node_modules/.cache/bubblefizz.mjs';
await build({
  stdin: { contents: "export * from './src/lib/bubbles'; export * from './src/lib/bubbleGas'; export * from './src/lib/rng';", resolveDir: '.', loader: 'ts' },
  bundle: true, format: 'esm', platform: 'node', outfile: out, logLevel: 'warning',
});
const { BubbleField, BubbleGas, fizzSpeed, fizzCharge, fizzRoom, setShowSeed, restartStreams } = await import(`../${out}`);
setShowSeed(7);
const { DISH_GAP_METRES: GAP } = await import('../src/lib/turntable.ts');

const N = 192, dt = 1 / 60;
const M = 0.2 / N;                 // metres a cell
const CPU = 0.05 * 190 * 60;       // solver units to cells a second (bubbles.ts)
const P0 = 101325;
const WATER = { mu: 1.0e-3, sigma: 0.072, beta: 0.9, B: 2400 };
const D_WATER = 1.7e-9;            // CO2 in water near 20 °C, m²/s (1.67 to 1.77 in the tables)
const still = (_x, _y, o) => { o[0] = 0; o[1] = 0; };
const field = (fizz, viscosity = 'medium') => {
  restartStreams('fizz check');
  const f = new BubbleField(N);
  f.gapMetres = GAP; f.dishMetres = 0.2;
  f.liquid({ viscosity, bubbleFizz: fizz });
  return f;
};
const state = (f) => JSON.stringify(f.bubbles);
/** Four cells of liquid turning over at up to 8 cells a second, their middles wandering, as a played plate's do. */
const swirl = (clock) => (x, y, o) => {
  const a = ((x + 20 * Math.sin(clock.t * 0.07)) / N) * 2 * Math.PI, b = ((y + 20 * Math.cos(clock.t * 0.05)) / N) * 2 * Math.PI;
  o[0] = (8 / CPU) * Math.sin(a) * Math.cos(b);
  o[1] = (-8 / CPU) * Math.cos(a) * Math.sin(b);
};
const leftWarm = (x) => (x < N / 2 ? 15 : 0);

// ---- 1. Nothing is nothing -------------------------------------------------
{
  const scene = (settings) => {
    restartStreams('fizz check');
    const f = new BubbleField(N);
    f.gapMetres = GAP; f.dishMetres = 0.2;
    f.warmth = leftWarm;
    const clock = { t: 0 }, flow = swirl(clock);
    for (let k = 0; k < 12; k++) f.spawn(60 + 7 * k, 96 + 20 * Math.sin(k), 1 + (k % 4));
    for (let i = 1; i <= 600; i++) { clock.t = i * dt; f.liquid(settings); f.step(dt, flow, 0, 0, 0); }
    return f;
  };
  const before = scene({ viscosity: 'medium' }), zero = scene({ viscosity: 'medium', bubbleFizz: 0 }), up = scene({ viscosity: 'medium', bubbleFizz: 0.5 });
  check('Fizz at nothing is the plate as it was, bit for bit, with no gas made',
    state(before) === state(zero) && zero.gas === null && before.bubbles.length > 0 && state(up) !== state(before),
    `${zero.bubbles.length} bubbles the same after 10 s; ${up.bubbles.length} at a half`);
  const n = up.bubbles.length;
  up.liquid({ viscosity: 'medium', bubbleFizz: 0 });
  up.step(dt, still, 0, 0, 0);
  const sizes = up.bubbles.map((b) => b.r);
  for (let i = 0; i < 60; i++) up.step(dt, still, 0, 0, 0);
  const grew = up.bubbles.length === sizes.length && up.bubbles.some((b, i) => b.r > sizes[i] * 1.001);
  check('turned back down, the gas is gone and the bubbles it made stay', up.gas === null && up.bubbles.length > n / 2 && !grew,
    `${n} -> ${up.bubbles.length} a second later`);
}

// ---- 2. Warm liquid holds less ----------------------------------------------
{
  const gas = new BubbleGas(N);
  const host = { bubbles: [], release: () => false };
  gas.step(host, 1e-9, 0.01, WATER, M, GAP, still, () => 15);
  // Weiss (1974), fresh water, mol/(kg·atm).
  const weiss = (T) => Math.exp(-58.0931 + 90.5069 * (100 / T) + 22.294 * Math.log(T / 100));
  const want = weiss(293.15) / weiss(308.15) - 1;
  const got = gas.excessAt(N / 2, N / 2);
  const room = new BubbleGas(N);
  room.step(host, 1e-9, 0.01, WATER, M, GAP, still, null);
  check('water just full in the room is past full by Weiss\'s table at 15 K warmer', Math.abs(got - want) < 0.03 && Math.abs(room.excessAt(N / 2, N / 2)) < 1e-4,
    `${(got * 100).toFixed(1)}% past full, the table says ${(want * 100).toFixed(1)}%; in the cool ${(room.excessAt(N / 2, N / 2) * 100).toFixed(2)}%`);
}

/** A gas laid evenly over the dish at `past` past full, no bubble on it. */
const laid = (past) => {
  const gas = new BubbleGas(N), s = gas.snapshot();
  s.gas.fill(past);
  gas.restore(s);
  return gas;
};

// ---- 3. Which scratches wake --------------------------------------------------
{
  let wrong = 0, woke = [], near = Infinity;
  for (const past of [0.03, 0.08, 0.2]) {
    const gas = laid(past), { r } = gas.sites;
    gas.step({ bubbles: [], release: () => false }, 1e-4, 0.01, WATER, M, GAP, still, null);
    let n = 0;
    for (let k = 0; k < r.length; k++) {
      const should = past * P0 > (2 * WATER.sigma) / r[k];
      // A scratch within a hair of its own line may go either way as the feed moves the gas.
      const slack = Math.abs((past * P0 * r[k]) / (2 * WATER.sigma) - 1);
      if (slack < 1e-3) continue;
      near = Math.min(near, slack);
      if (gas.beads[k] > 0) n++;
      if ((gas.beads[k] > 0) !== should) wrong++;
    }
    woke.push(n);
  }
  check('a scratch wakes only when the gas can push out of its mouth, past·P0 > 2σ/r', wrong === 0 && woke[0] < woke[1] && woke[1] < woke[2] && woke[2] < 160,
    `${woke.join(', ')} of 160 awake at 3, 8 and 20% past full; ${wrong} on the wrong side, the nearest ${(near * 100).toFixed(1)}% from its line`);
}

// ---- 4. R² in a straight line --------------------------------------------------
{
  // Over a time so short the feed and the scratches hardly touch the ring of
  // liquid the bubble drinks from: the law itself says how short.
  const grow = (fizz, past) => {
    const gas = laid(past);
    const b = { x: N / 2 + 3, y: N / 2 + 3, r: 0.5, inject: 0, held: false, venting: false, born: true };
    const host = { bubbles: [b], release: () => false };
    const D = D_WATER * fizzSpeed(fizz);
    const over = (r) => (WATER.sigma * (2 / GAP + 1 / (r * M))) / P0;
    // Until R² has climbed by a half.
    const T = (0.5 * 0.25 * M * M) / (2 * D * WATER.beta * (past - over(0.5)));
    const steps = 200, at = [];
    for (let i = 1; i <= steps; i++) { gas.step(host, T / steps, fizz, WATER, M, GAP, still, null); at.push(b.r * b.r); }
    const law = ((2 * D * WATER.beta * (past - over(0.55))) / (M * M)) * T;
    const first = at[99] - 0.25, second = at[199] - at[99];
    return { slope: at[199] - 0.25, law, bend: second / first, perSecond: (at[199] - 0.25) / T };
  };
  const one = grow(0.05, 0.1), two = grow(0.05, 0.2);
  const over = (WATER.sigma * (2 / GAP + 1 / (0.55 * M))) / P0;
  check('a small bubble\'s R² climbs at Epstein and Plesset\'s 2·D·(gas past full)', Math.abs(one.slope / one.law - 1) < 0.1 && Math.abs(two.slope / two.law - 1) < 0.1,
    `${(one.slope / one.law).toFixed(3)} of the law at 10% past full, ${(two.slope / two.law).toFixed(3)} at 20%`);
  check('and in a straight line', Math.abs(one.bend - 1) < 0.12 && Math.abs(two.bend - 1) < 0.12,
    `second half over first ${one.bend.toFixed(3)}, ${two.bend.toFixed(3)}`);
  const want = (0.2 - over) / (0.1 - over), got = two.perSecond / one.perSecond;
  check('twice the gas past full is twice the growth, less what the skin takes', Math.abs(got / want - 1) < 0.05, `${got.toFixed(2)}×, the law ${want.toFixed(2)}×`);

  // Air put there by hand is not fizz: in liquid with less gas than it can hold it is left as it is.
  const dry = laid(-0.3), mine = { x: 100, y: 100, r: 2, inject: 0, held: false, venting: false }, theirs = { ...mine, x: 60, born: true };
  for (let i = 0; i < 60; i++) dry.step({ bubbles: [mine, theirs], release: () => false }, dt, 0.5, WATER, M, GAP, still, () => 0);
  check('in liquid short of gas a born bubble goes back in and one blown by hand does not', mine.r === 2 && theirs.r < 2, `blown 2 -> ${mine.r.toFixed(2)}, born 2 -> ${theirs.r.toFixed(2)} cells`);
}

// ---- 5, 6, 7. A played plate up the dial ------------------------------------
const SECONDS = 60;
const play = (fizz, warmth, seconds = SECONDS, stirred = true) => {
  const f = field(fizz), clock = { t: 0 }, flow = stirred ? swirl(clock) : still;
  f.warmth = warmth;
  const seen = new Set();
  let left = 0, right = 0, first = Infinity, cover = 0, most = 0, fullest = 0, worst = 0, biggest = 0, widest = 0, mix = 0, looks = 0;
  for (let i = 1; i <= 60 * seconds; i++) {
    clock.t = i * dt;
    f.step(dt, flow, 0, 0, 0);
    let area = 0;
    for (const b of f.bubbles) {
      area += Math.PI * b.r * b.r;
      biggest = Math.max(biggest, b.r);
      if (seen.has(b.id)) continue;
      seen.add(b.id);
      if (first === Infinity) first = clock.t;
      if (b.x < N / 2) left++; else right++;
    }
    const share = area / (Math.PI * (N / 2) * (N / 2));
    fullest = Math.max(fullest, share);
    if (clock.t > seconds / 2) cover += share / (30 * seconds);
    most = Math.max(most, f.bubbles.length);
    // The mix of sizes, twice a second over the second half: one frame's largest is a chance.
    if (clock.t > seconds / 2 && i % 30 === 0 && f.bubbles.length > 9) {
      const w = f.bubbles.map((b) => b.r).sort((a, b) => a - b), at = (p) => w[Math.floor(p * (w.length - 1))];
      looks++;
      widest += ((2 * w[w.length - 1]) / N - widest) / looks;
      mix += (at(0.9) / at(0.1) - mix) / looks;
    }
    const g = f.gas;
    // Fed = dissolved + given to bubbles − let out at the rim; `carried` is what the flow took over the edge.
    const off = Math.abs(g.dissolved(f.gasLiquid.beta) + g.given - g.supplied - g.carried);
    worst = Math.max(worst, off / Math.max(1, g.given));
  }
  return { fizz, left, right, first, cover, most, fullest, worst, biggest, widest, mix, born: f.gas.born };
};
const dial = [0.05, 0.25, 0.5, 0.75, 1];
const cool = dial.map((v) => play(v, null)), warm = [0.25, 0.5, 1].map((v) => play(v, leftWarm));
for (const r of [...cool, ...warm]) {
  console.log(`      fizz ${r.fizz}${warm.includes(r) ? ' warm left' : ''}: first ${r.first.toFixed(1)} s, ${r.born} born (${r.left} left, ${r.right} right), most ${r.most}, biggest ${r.biggest.toFixed(1)} cells, cover ${(r.cover * 100).toFixed(1)}%, fullest ${(r.fullest * 100).toFixed(1)}%`);
}
{
  const worst = Math.max(...[...cool, ...warm].map((r) => r.worst));
  check('no gas is made or lost in a minute of play', worst < 1e-3, `at worst ${worst.toExponential(1)} of what the bubbles took, ${cool[4].born} bubbles born at the top`);
  // Still, and before the cool half has filled past what a scratch needs: a stirred
  // plate carries warm-side gas over the whole dish within the minute (five seeds at a
  // half gave from 0.8 to 2.2 times as many on the warm side), and at the top both
  // halves are far past it.
  const early = [0.25, 0.5].map((v) => play(v, leftWarm, 6, false));
  check('the first are born where the lamp warms the liquid', early.every((r) => r.left > 20 && r.left > 20 * r.right), early.map((r) => `${r.fizz}: ${r.left} warm against ${r.right} cool in 6 s`).join('; '));
  const up = (k) => cool.every((r, i) => i === 0 || r[k] > cool[i - 1][k]);
  // Not how many were born: near the top the plate is full, and one is only let go as another leaves.
  check('the dial climbs at every step: sooner, more at once, more of the plate', up('most') && up('cover') && cool.every((r, i) => i === 0 || r.first < cool[i - 1].first),
    `first at ${cool.map((r) => r.first.toFixed(1)).join(', ')} s; cover ${cool.map((r) => (r.cover * 100).toFixed(1)).join(', ')}%`);
  check('a low dial is a few bubbles and a high one a crowd', cool[0].cover < 0.01 && cool[4].cover > 0.08 && cool[4].born > 10 * cool[0].born, `${cool[0].born} born at 0.05, ${cool[4].born} at 1`);
  check('they grow: the biggest at a half is ten times the size it was let go', cool[2].biggest > 4, `${cool[2].biggest.toFixed(1)} cells from 0.4`);
  check('at the top there is still plate between them', [...cool, ...warm].every((r) => r.fullest < 0.5) && [...cool, ...warm].every((r) => r.most <= fizzRoom(r.fizz) + 8),
    `fullest ${(Math.max(...[...cool, ...warm].map((r) => r.fullest)) * 100).toFixed(1)}%, most ${Math.max(...[...cool, ...warm].map((r) => r.most))} at once`);
  // A light-show dish filmed in 1969, measured frame by frame: 38% of it under bodies, 119 of them
  // and up, the largest 10 to 28% of its width, the 90th percentile 3 to 7 times the 10th. A crowd
  // that covers as much with a few big discs, or with a sheet of one size, is not that dish.
  const top = cool[4];
  check('the top of the dial is as crowded as a filmed 1969 dish, big and small together', Math.abs(top.cover - 0.38) < 0.08 && top.most >= 100 && top.widest > 0.1 && top.widest < 0.28 && top.mix > 3,
    `${(top.cover * 100).toFixed(1)}% covered against 38%, ${top.most} bubbles against 119, the largest ${(top.widest * 100).toFixed(0)}% of the width against 10 to 28, the 90th percentile ${top.mix.toFixed(1)}× the 10th against 3 to 7`);
  check('the dial\'s own curves are nothing at nothing', fizzSpeed(0) === 0 && fizzCharge(0) === 0 && fizzSpeed(undefined) === 0);
}

// ---- 8. Put back ---------------------------------------------------------------
{
  const clock = { t: 0 }, flow = swirl(clock), f = field(0.5);
  f.warmth = leftWarm;
  const run = (from) => { restartStreams(`from ${from}`); for (let i = 1; i <= 300; i++) { clock.t = from + i * dt; f.step(dt, flow, 0, 0, 0); } };
  run(0);
  const kept = f.snapshot();
  run(5);
  const once = state(f), gasOnce = Array.from(f.gas.beads).join();
  f.restore(kept);
  run(5);
  check('a plate put back has the same bubbles again', state(f) === once && Array.from(f.gas.beads).join() === gasOnce && f.bubbles.length > 5, `${f.bubbles.length} bubbles, ten seconds in, ${kept.films.length / 3} films draining when it was saved`);
}

const failed = checks.filter((c) => !c.ok);
console.log(`\n${checks.length - failed.length}/${checks.length} checks passed`);
process.exit(failed.length ? 1 : 0);

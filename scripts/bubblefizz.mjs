#!/usr/bin/env node
/**
 * Bubbles are born from the liquid and grow by the gas in it (the Fizz dial).
 *
 *   node scripts/bubblefizz.mjs      (npm run bubblefizz)
 *
 * The gas is `src/lib/bubbleGas.ts`: carbon dioxide dissolved in the liquid,
 * coming out on scratches in the glass where there is more of it than the
 * liquid can hold. The liquids' own constants are the module's, and each is
 * held against a law or a table from outside it:
 *   1. At nothing the dial is not there: a look saved before Fizz and one
 *      with it at 0 are the same plate, bubble for bubble, and no gas phase
 *      is made. Turned back down, the gas goes and the bubbles it made stay
 *      as they are. (That is the field. On a plate whose Bubbles is at 0 too
 *      the app then clears them, as it does when Bubbles goes to 0.)
 *   2. Warm liquid holds less. Water's CO2 at +15 K against Weiss's 1974
 *      table (the oceanographers' fit, a different form of law from the one
 *      in the module), so liquid that is just full in a cool room is past
 *      full under the lamp. Oil's falls too, and by less.
 *   3. A scratch wakes when the gas past full can push a meniscus out of its
 *      mouth, past·P0 > 2σ/r, and not before: every one of the 160 is on its
 *      own side of that line.
 *   4. A small bubble grows by diffusion (Epstein and Plesset, 1950): R²
 *      climbs in a straight line, at 2·D·(gas past full), and twice the gas
 *      past full is twice the slope.
 *   5. Gas is neither made nor lost: what a bubble takes is the air it
 *      grows by, and what was fed is in the liquid, in the bubbles, or went
 *      with liquid the flow itself made or lost, which in a flow that keeps
 *      its volume is next to nothing.
 *   6. The first are born where the lamp warms the liquid.
 *   7. The dial climbs: sooner, more and fuller at every step up. And at
 *      every step it is quiet, which is what the owner asked for once the
 *      first top of the dial, matched to a crowded 1969 dish, had been seen
 *      and called too distracting (2026-12-25, "fewer and quieter"). Small:
 *      a bubble narrower than the gap is a ball with the liquid round it, a
 *      wider one a clear disc from glass to glass, so what is counted is how
 *      many are wider. Gradual: they come one after another, never a plateful
 *      in a second. On the old dial nine in ten were discs, and the plate
 *      went from none to its most within the first second.
 *   8. A bead leaves at Fritz's size for its own scratch.
 *   9. A render that puts the plate back gets the same bubbles again.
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
const { BubbleField, BubbleGas, WATER_CO2, OIL_CO2, voidShare, beadLeaves, fizzSpeed, fizzCharge, fizzRoom, setShowSeed, restartStreams } = await import(`../${out}`);
setShowSeed(7);
const { DISH_GAP_METRES: GAP } = await import('../src/lib/turntable.ts');

const N = 192, dt = 1 / 60;
const M = 0.2 / N;                 // metres a cell
const CPU = 0.05 * 190 * 60;       // solver units to cells a second (bubbles.ts)
const P0 = 101325;
const WATER = { mu: 1.0e-3, sigma: 0.072, ...WATER_CO2 };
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
/**
 * Four cells of liquid turning over at up to 8 cells a second, their middles wandering, as a played plate's do.
 * It comes from a stream function that dies at the rim, so no liquid is made or lost anywhere in it and none crosses
 * the glass wall. The first flow written here ran straight through the wall, and the gas it seemed to bring in was
 * up to a ninth of all that was fed: a number about the check, not the dish.
 */
const swirl = (clock) => (x, y, o) => {
  const k = (2 * Math.PI) / N, R = N / 2, U = 8 / CPU;
  const dx = (x - R) / R, dy = (y - R) / R, q = dx * dx + dy * dy;
  if (q >= 1) { o[0] = 0; o[1] = 0; return; }
  const a = (x + 20 * Math.sin(clock.t * 0.07)) * k, b = (y + 20 * Math.cos(clock.t * 0.05)) * k;
  const psi = (U / k) * Math.sin(a) * Math.sin(b), w = 1 - q * q;
  o[0] = w * U * Math.sin(a) * Math.cos(b) - (psi * 4 * q * dy) / R;
  o[1] = -w * U * Math.cos(a) * Math.sin(b) + (psi * 4 * q * dx) / R;
};
const leftWarm = (x) => (x < N / 2 ? 15 : 0);

// ---- 1. Nothing is nothing -------------------------------------------------
{
  const scene = (settings, seconds = 10) => {
    restartStreams('fizz check');
    const f = new BubbleField(N);
    f.gapMetres = GAP; f.dishMetres = 0.2;
    f.warmth = leftWarm;
    const clock = { t: 0 }, flow = swirl(clock);
    for (let k = 0; k < 12; k++) f.spawn(60 + 7 * k, 96 + 20 * Math.sin(k), 1 + (k % 4));
    for (let i = 1; i <= 60 * seconds; i++) { clock.t = i * dt; f.liquid(settings); f.step(dt, flow, 0, 0, 0); }
    return f;
  };
  const before = scene({ viscosity: 'medium' }), zero = scene({ viscosity: 'medium', bubbleFizz: 0 }), up = scene({ viscosity: 'medium', bubbleFizz: 0.5 });
  check('a look saved before Fizz and Fizz at nothing are the same plate, and no gas is made',
    state(before) === state(zero) && zero.gas === null && before.bubbles.length > 0 && state(up) !== state(before),
    `${zero.bubbles.length} bubbles the same after 10 s; ${up.bubbles.length} at a half`);
  const n = up.bubbles.length;
  up.liquid({ viscosity: 'medium', bubbleFizz: 0 });
  up.step(dt, still, 0, 0, 0);
  // Two that merge in that second make one bigger, so it is all of the air there is that may not climb.
  const air = () => up.bubbles.reduce((sum, b) => sum + voidShare(b.r, GAP / (2 * M)) * Math.PI * b.r * b.r, 0);
  const had = air();
  for (let i = 0; i < 60; i++) up.step(dt, still, 0, 0, 0);
  const grew = air() > had * 1.001;
  check('turned back down, the gas is gone and the bubbles it made stay', up.gas === null && up.bubbles.length > n / 2 && !grew,
    `${n} -> ${up.bubbles.length} a second later, their air ${(air() / had).toFixed(4)} of what it was`);

  // At a half, ten seconds in, none has been born yet, so what that says is said of the twelve blown in by hand. The
  // same of the ones it made: half a minute at the top, then down. A merge keeps the pair's circle (r² + r²) to the
  // last bit but counts a little more air for it, since a wider bubble fills more of the gap: one small bubble taken
  // in by a disc of 7.6 cells read as 0.14% more air with no gas made. So it is the circles that may not climb.
  const top = scene({ viscosity: 'medium', bubbleFizz: 1 }, 30), born = () => top.bubbles.filter((b) => b.born).length;
  const circles = () => top.bubbles.reduce((sum, b) => sum + b.r * b.r, 0);
  const made = born();
  top.liquid({ viscosity: 'medium', bubbleFizz: 0 });
  top.step(dt, still, 0, 0, 0);
  const wide = circles();
  for (let i = 0; i < 60; i++) top.step(dt, still, 0, 0, 0);
  check('and so do the ones it grew itself, with nothing more in them', top.gas === null && made > 10 && born() > 0.9 * made && circles() < wide * (1 + 1e-6),
    `${made} of its own -> ${born()} a second later, their circles ${(circles() / wide).toFixed(7)} of what they were`);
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
  // Oil has no table to stand against (PLAN 38h-21e), only the sign and the size.
  const oil = new BubbleGas(N);
  oil.step(host, 1e-9, 0.01, { ...WATER, ...OIL_CO2 }, M, GAP, still, () => 15);
  const slick = oil.excessAt(N / 2, N / 2);
  check('warm oil holds less too, and loses less of it than water', slick > 0.05 && slick < got, `${(slick * 100).toFixed(1)}% past full at 15 K warmer`);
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

  // What the books say a bubble took is the air it grew by, at the pressure its skin holds it to.
  {
    const gas = laid(0.2), b = { x: 100, y: 100, r: 1, inject: 0, held: false, venting: false, born: true };
    const airOf = (r) => voidShare(r, GAP / (2 * M)) * Math.PI * r * r, air = () => airOf(b.r), had = air();
    // The beads on the scratches drink from the same liquid and stand in the same books, each
    // a ball its skin squeezes by 2σ/r. A bead that has only just woken starts at its scratch's mouth.
    const mouths = gas.sites.r, beadsWere = new Float64Array(mouths.length);
    let squeezed = 0, inBeads = 0;
    // Two minutes, for the bubble to grow to several times its width.
    for (let i = 0; i < 7200; i++) {
      const was = air(), r = b.r;
      beadsWere.set(gas.beads);
      gas.step({ bubbles: [b], release: () => false }, dt, 0.05, WATER, M, GAP, still, () => 0);
      squeezed += (air() - was) * (1 + (WATER.sigma * (2 / GAP + 1 / (r * M))) / P0);
      for (let k = 0; k < mouths.length; k++) {
        if (gas.beads[k] === beadsWere[k]) continue;
        const from = beadsWere[k] || mouths[k] / M;
        inBeads += (airOf(gas.beads[k]) - (beadsWere[k] ? airOf(from) : 0)) * (1 + (2 * WATER.sigma) / (from * M * P0));
      }
    }
    check('a bubble takes from the liquid just the air it grows by', b.r > 2 && Math.abs(gas.given - squeezed - inBeads) < 0.01 * squeezed,
      `1 -> ${b.r.toFixed(2)} cells, ${gas.given.toFixed(3)} taken against ${squeezed.toFixed(3)} in the bubble (${(air() - had).toFixed(3)} before the skin's squeeze) and ${inBeads.toFixed(3)} in the beads`);
  }

  // Air put there by hand is not fizz: in liquid with less gas than it can hold it is left as it is.
  const dry = laid(-0.3), mine = { x: 100, y: 100, r: 2, inject: 0, held: false, venting: false }, theirs = { ...mine, x: 60, born: true };
  for (let i = 0; i < 60; i++) dry.step({ bubbles: [mine, theirs], release: () => false }, dt, 0.5, WATER, M, GAP, still, () => 0);
  check('in liquid short of gas a born bubble goes back in and one blown by hand does not', mine.r === 2 && theirs.r < 1.99, `blown 2 -> ${mine.r.toFixed(2)}, born 2 -> ${theirs.r.toFixed(3)} cells in 1 s`);
}

// ---- 5, 6, 7. A played plate up the dial ------------------------------------
const SECONDS = 60;
/** Half the gap between the glasses, cells: a bubble of a larger radius is a disc from glass to glass. */
const HALF = GAP / (2 * M);
/** `after`: the second from which the wide ones are counted, for a run long enough to have settled. */
const play = (fizz, warmth, seconds = SECONDS, stirred = true, after = 0) => {
  const f = field(fizz), clock = { t: 0 }, flow = stirred ? swirl(clock) : still;
  f.warmth = warmth;
  const seen = new Set(), births = [], counts = [];
  let left = 0, right = 0, first = Infinity, cover = 0, most = 0, fullest = 0, worst = 0, biggest = 0, discs = 0, there = 0;
  for (let i = 1; i <= 60 * seconds; i++) {
    clock.t = i * dt;
    f.step(dt, flow, 0, 0, 0);
    let area = 0;
    for (const b of f.bubbles) {
      area += Math.PI * b.r * b.r;
      biggest = Math.max(biggest, b.r);
      if (clock.t > after) { there++; if (b.r > HALF) discs++; }
      if (seen.has(b.id)) continue;
      seen.add(b.id);
      births.push(clock.t);
      if (first === Infinity) first = clock.t;
      if (b.x < N / 2) left++; else right++;
    }
    const share = area / (Math.PI * (N / 2) * (N / 2));
    fullest = Math.max(fullest, share);
    if (clock.t > seconds / 2) cover += share / (30 * seconds);
    most = Math.max(most, f.bubbles.length);
    counts.push(f.bubbles.length);
    const g = f.gas;
    // Fed = dissolved + given to bubbles − the flow's own part: the gas of liquid a flow that gathers or spreads makes or loses.
    const off = Math.abs(g.dissolved(f.gasLiquid.beta) + g.given - g.supplied - g.carried);
    worst = Math.max(worst, off / Math.max(1, g.given));
  }
  // The most that came within any one second, and how long the plate took from its first bubble to nine tenths of its most.
  let burst = 0;
  for (let a = 0, b = 0; b < births.length; b++) { while (births[b] - births[a] > 1) a++; burst = Math.max(burst, b - a + 1); }
  const filled = (counts.findIndex((n) => n > 0 && n >= 0.9 * most) + 1) * dt - first;
  return { fizz, left, right, first, cover, most, fullest, worst, biggest, burst, filled, discs: discs / Math.max(1, there), born: f.gas.born, carried: f.gas.carried, supplied: f.gas.supplied, given: f.gas.given };
};
const dial = [0.05, 0.25, 0.5, 0.75, 1];
const cool = dial.map((v) => play(v, null)), warm = dial.map((v) => play(v, leftWarm)), all = [...cool, ...warm];
const pct = (v, n = 1) => `${(v * 100).toFixed(n)}%`;
for (const r of all) {
  console.log(`      fizz ${r.fizz}${warm.includes(r) ? ' warm left' : ''}: first ${r.first.toFixed(1)} s, ${r.born} born (${r.left} left, ${r.right} right), most ${r.most}, ${r.burst} in the busiest second, ${r.filled.toFixed(0)} s to fill, biggest ${r.biggest.toFixed(1)} cells, ${pct(r.discs)} wider than the gap, cover ${pct(r.cover, 2)}; the flow's own part of the gas ${pct(r.carried / r.supplied, 2)} of what was fed`);
}
{
  const worst = Math.max(...all.map((r) => r.worst));
  check('no gas is made or lost in a minute of play', worst < 1e-6, `at worst ${worst.toExponential(1)} of what the bubbles took, ${cool[4].born} bubbles born at the top`);
  // The books balance whatever `carried` is, so it is held by itself. This stirring makes and loses no
  // liquid, so it may make and lose no gas: read at the middles of the cells and not at their walls,
  // the same flow made up to 4.4% of what was fed out of nothing.
  const flow = Math.max(...all.map((r) => Math.abs(r.carried / r.supplied)));
  check('and stirring by itself makes none', flow < 0.01, `at most ${pct(flow, 2)} of what was fed`);
  // Still, and before the cool half has filled past what a scratch needs: a stirred plate carries
  // warm-side gas over the whole dish within the minute, and at the top both halves are far past it.
  const early = [[0.05, 60], [0.25, 45]].map(([v, t]) => ({ ...play(v, leftWarm, t, false), t }));
  check('the first are born where the lamp warms the liquid', early.every((r) => r.left > 10 && r.left > 20 * r.right), early.map((r) => `${r.fizz}: ${r.left} warm against ${r.right} cool in ${r.t} s`).join('; '));
  const up = (rows, k) => rows.every((r, i) => i === 0 || r[k] > rows[i - 1][k]);
  const sooner = (rows) => rows.every((r, i) => i === 0 || r.first < rows[i - 1].first);
  // Not how many were born: near the top the plate is full, and one is only let go as another leaves.
  check('the dial climbs at every step: sooner, more at once, more of the plate', [cool, warm].every((rows) => up(rows, 'most') && up(rows, 'cover') && sooner(rows)),
    `under the lamp the first at ${warm.map((r) => r.first.toFixed(1)).join(', ')} s, ${warm.map((r) => r.most).join(', ')} at once, cover ${warm.map((r) => pct(r.cover, 2)).join(', ')}`);
  // On a plate the lamp warms, as a played one is: a cool dish at the very bottom never gets going at all. And the
  // top is still not a crowd: it was 110, and the owner asked for fewer.
  check('the bottom of the dial is a few, and there are some, and the top is several times as many',
    warm[0].most >= 5 && warm[0].most <= 20 && warm[0].first < 30 && warm[4].most > 3 * warm[0].most && warm[4].most >= 50 && warm[4].most <= 70 && cool[0].born === 0 && cool[1].born > 5,
    `at 0.05 the first in ${warm[0].first.toFixed(0)} s and ${warm[0].most} at once; at 1, ${warm[4].most}; on a cool dish ${cool[0].born} at 0.05, ${cool[1].born} at 0.25`);
  check('small: hardly any grow wider than the gap into clear discs, and none to twice it', all.every((r) => r.discs < 0.15 && r.biggest < 2 * HALF && r.fullest < 0.01),
    `at most ${pct(Math.max(...all.map((r) => r.discs)))} of those on the plate, the biggest ${(Math.max(...all.map((r) => r.biggest)) / HALF).toFixed(2)}× the gap, never over ${pct(Math.max(...all.map((r) => r.fullest)), 2)} of the plate`);
  // A minute is not enough to say so. With the feed cut by a share of the plate it was true for a minute, and by the
  // fifth three in four were discs, to 3.5 times the gap: a full plate with the gas still coming only grows wider.
  const long = [0.5, 1].map((v) => play(v, leftWarm, 300, true, 120));
  check('and they are still small five minutes on', long.every((r) => r.born > 60 && r.most >= 0.8 * fizzRoom(r.fizz) && r.discs < 0.25 && r.biggest < 2 * HALF && r.fullest < 0.01),
    long.map((r) => `at ${r.fizz}, from the second minute to the fifth: ${pct(r.discs)} wider than the gap, the biggest ${(r.biggest / HALF).toFixed(2)}×, never over ${pct(r.fullest, 2)} of the plate, ${r.born} born`).join('; '));
  // Forty blown in by the music or the straw: fizz adds its own between them and does not blow those up.
  const crowd = (fizz) => {
    const f = field(fizz), clock = { t: 0 }, flow = swirl(clock);
    f.warmth = leftWarm;
    f.spawn(N / 2, N / 2, 2, 40, 60);
    const had = f.bubbles.length;
    let own = 0;
    for (let i = 1; i <= 120 * 60; i++) { clock.t = i * dt; f.step(dt, flow, 0, 0, 0); own = Math.max(own, f.bubbles.filter((b) => b.born).length); }
    return { had, own, widest: Math.max(...f.bubbles.map((b) => b.r)) };
  };
  const plain = crowd(0), fizzed = crowd(1);
  check('on a plate already full of bubbles fizz adds small ones and swells none', plain.had > 30 && fizzed.own > 10 && fizzed.widest < 1.08 * plain.widest,
    `${plain.had} blown in; two minutes on the widest is ${plain.widest.toFixed(2)} cells without fizz and ${fizzed.widest.toFixed(2)} with it, and up to ${fizzed.own} of its own between them`);
  const going = all.filter((r) => r.most > 9);
  check('gradual: they come one after another, not a plateful in a second', going.length >= 6 && all.every((r) => r.burst <= 12) && going.every((r) => r.filled > 8),
    `at most ${Math.max(...all.map((r) => r.burst))} in any second, and from the first to nine tenths of the most takes ${Math.min(...going.map((r) => r.filled)).toFixed(0)} s at the least`);
  // One at a time, from the size each was let go at: a scratch's size sets that, so the biggest on the plate over the
  // biggest any scratch lets go says little about growing. A jump of a twentieth in one step is a merge, and is left out.
  // Some do shrink: where its neighbours have had the gas, a small one goes back in (section 5's short liquid), so it is the typical one that is held to it.
  const alone = field(1), followed = new Map();
  alone.warmth = leftWarm;
  for (let i = 1; i <= 60 * 120; i++) {
    alone.step(dt, still, 0, 0, 0);
    for (const b of alone.bubbles) {
      const was = followed.get(b.id);
      if (!was) followed.set(b.id, { from: b.r, r: b.r, age: 0, merged: false });
      else { was.merged ||= b.r > 1.05 * was.r; was.r = b.r; was.age += dt; }
    }
  }
  const grown = [...followed.values()].filter((b) => !b.merged && b.age > 60).map((b) => b.r / b.from).sort((a, b) => a - b);
  const typical = grown[grown.length >> 1];
  check('they still grow in the liquid after they leave', grown.length > 20 && typical > 1.5,
    `${grown.length} followed for a minute or more: ${typical?.toFixed(2)} times the size they were let go at, from ${grown[0]?.toFixed(2)} to ${grown.at(-1)?.toFixed(2)}, ${grown.filter((g) => g < 1).length} of them smaller`);
  check('no more at once than the dial has room for', all.every((r) => r.most <= fizzRoom(r.fizz) + 8), all.map((r) => `${r.most}/${fizzRoom(r.fizz)}`).join(' '));
  check('the dial\'s own curves are nothing at nothing', fizzSpeed(0) === 0 && fizzCharge(0) === 0 && fizzSpeed(undefined) === 0);
}

// ---- 8. What size a bead leaves at --------------------------------------------
{
  const gas = laid(0.6), { x, y, r } = gas.sites, went = new Map();
  const oil = field(1).gasLiquid;
  const host = { bubbles: [], release: (bx, by, br) => {
    for (let k = 0; k < r.length; k++) if (x[k] === bx && y[k] === by && !went.has(k)) went.set(k, br);
    return true;
  } };
  for (let i = 0; i < 60 * 60; i++) gas.step(host, dt, 1, oil, M, GAP, still, null);
  // Fritz's balance, written here from the forces: a foot of the scratch's own mouth holds by 2πrσ·(r's share), the ball lifts by ⁴⁄₃πR³Δρg.
  let off = 0, small = Infinity, large = 0, floored = 0;
  for (const [k, br] of went) {
    const lift = (4 / 3) * Math.PI * (br * M) ** 3 * 900 * 9.81, hold = 2 * Math.PI * r[k] * oil.sigma;
    small = Math.min(small, br); large = Math.max(large, br);
    if (br < 0.3201) { floored++; if (lift < hold * 0.999) off = Infinity; } else off = Math.max(off, Math.abs(lift / hold - 1));
  }
  check('a bead leaves when its lift beats the hold of its own scratch', went.size > 60 && off < 1e-3 && large > 1.5 * small,
    `${went.size} scratches let one go, ${small.toFixed(2)} to ${large.toFixed(2)} cells, lift over hold within ${pct(off, 3)} of 1 (${floored} at the smallest kept)`);
}

{
  // And on the plate itself, not only as the gas asks for it: each bubble as it first stands there, still over its scratch.
  const f = field(1), seen = new Set();
  f.warmth = leftWarm;
  let off = 0, small = Infinity, large = 0;
  for (let i = 0; i < 60 * 30; i++) {
    f.step(dt, still, 0, 0, 0);
    const { x, y, r } = f.gas.sites;
    for (const b of f.bubbles) {
      if (seen.has(b.id)) continue;
      seen.add(b.id);
      let near = 0;
      for (let k = 1; k < r.length; k++) if (Math.hypot(x[k] - b.x, y[k] - b.y) < Math.hypot(x[near] - b.x, y[near] - b.y)) near = k;
      off = Math.max(off, Math.abs(b.r / beadLeaves(r[near], f.gasLiquid.sigma, M) - 1));
      small = Math.min(small, b.r); large = Math.max(large, b.r);
    }
  }
  check('and it is on the plate at that size', seen.size > 10 && off < 0.03 && large > 1.3 * small, `${seen.size} bubbles, ${small.toFixed(2)} to ${large.toFixed(2)} cells as they came, within ${pct(off, 2)} of their own scratch's size`);
}

// ---- 9. Put back ---------------------------------------------------------------
{
  const clock = { t: 0 }, flow = swirl(clock), f = field(1);
  f.warmth = leftWarm;
  const run = (g, from) => { restartStreams(`from ${from}`); for (let i = 1; i <= 900; i++) { clock.t = from + i * dt; g.step(dt, flow, 0, 0, 0); } };
  run(f, 0);
  // A clump, so that some are pressed together with the oil between them still draining: fizz's own, now small, seldom touch.
  f.spawn(N / 2, N / 2, 2, 12, 5);
  for (let i = 1; i <= 30; i++) { clock.t = 15 + i * dt; f.step(dt, flow, 0, 0, 0); }
  const kept = f.snapshot();
  run(f, 15);
  const once = state(f), gasOnce = Array.from(f.gas.beads).join();
  // Into a plate made afresh from other chances, so its own scratches are not already the right ones.
  const g = field(1);
  restartStreams('another plate');
  g.warmth = leftWarm;
  g.step(dt, flow, 0, 0, 0);
  g.restore(kept);
  run(g, 15);
  check('a plate put back has the same bubbles again', state(g) === once && Array.from(g.gas.beads).join() === gasOnce && f.bubbles.length > 5 && kept.films.length > 0, `${f.bubbles.length} bubbles, thirty seconds in, ${kept.films.length / 3} films draining when it was saved`);
}

const failed = checks.filter((c) => !c.ok);
console.log(`\n${checks.length - failed.length}/${checks.length} checks passed`);
process.exit(failed.length ? 1 : 0);

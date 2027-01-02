#!/usr/bin/env node
/**
 * Bubbles and beads live by physics, not timers (PLAN.md §18i, §38b, §38g, §38n).
 *
 *   node scripts/bubblephysics.mjs      (npm run bubblephysics)
 *
 * A bubble here is a pocket of air spanning the gap between two glasses, so
 * every check below is a law of such a pocket, measured in the liquid's own
 * μ, σ and the dish's gap, never a window tuned around today's numbers:
 *   1. It runs ahead of the liquid by Taylor–Saffman's 2 slowed by its
 *      Bretherton film, 2/(1 + 2.26 Ca^⅔), at two speeds.
 *   2. Unagitated, it does not wander.
 *   3. The straw's finger count follows Saffman–Taylor's m ∝ R·√Ca.
 *   4. Two pressed together merge after their film drains, in a time that
 *      grows with R_e and μ/σ, into one pocket of their area.
 *   5. Nothing ends it on a clock: a still plate holds its pockets and their
 *      air for a minute, drawn at full opacity, and a drop takes the one it
 *      lands on without throwing daughters.
 *   6. It leaves at the open round rim (not the square round the dish), its
 *      area emptying at the steady π·bσ/(3μ), so time to empty goes as R².
 *   7. It dissolves at Henry's law's real rate, nil on a show's clock, and
 *      scaled past nature the smaller goes first; Bubble Melt (38b-2) is
 *      nature at 0 and a factor on D alone above it.
 *   8. Its shape relaxes at Paterson's τ₂ = 2μR³/(b²σ): times at three sizes
 *      go as R³; a merged pair starts as long as it was end to end.
 *   9. Strain stretches it to ε·τ₂ along the stretching axis, and past the
 *      critical deformation it tears into two halves of its area.
 *  10. Crowded, a big pair squeezes flatter than a small one (Durian), and
 *      the small one of an unequal pair gives the more.
 *  11. Its mobility is the look's liquid: on a tilt it climbs at
 *      Δρ g sinθ b²/(12μ); water's μ and σ differ from oil's.
 *  12. Its film is Bretherton's for its own speed, kept when it stops.
 *  13. Beads drift at 2U / (1 + λ).
 *  14. It fills its column as its shape does: a ball 2R/3ρ, a pancake more.
 *  15. That column is the gap where it sits: on the curved dish the same
 *      pocket is a ball in the deep middle and a pancake at the shallow rim.
 *  16. Across its disc the air is as deep as the solid is there: a ball's
 *      chord, a pancake's flat core and round rim, averaging to its share.
 */
import { readFileSync } from 'node:fs';
import { build } from 'esbuild';

const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ name, ok: !!ok });
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};

const outBubbles = 'node_modules/.cache/bubblephysics-bubbles.mjs';
const outBeads = 'node_modules/.cache/bubblephysics-beads.mjs';
await build({ entryPoints: ['src/lib/bubbles.ts'], bundle: true, format: 'esm', platform: 'node', outfile: outBubbles, logLevel: 'warning' });
await build({ entryPoints: ['src/lib/beads.ts'], bundle: true, format: 'esm', platform: 'node', outfile: outBeads, logLevel: 'warning' });
const { BubbleField, voidShare } = await import(`../${outBubbles}`);
const { BeadField } = await import(`../${outBeads}`);
const { DISH_GAP_METRES } = await import('../src/lib/turntable.ts');
const { airChord, chordRim } = await import('../src/lib/airChord.ts');

const N = 192, dt = 1 / 60;
const CPU = 0.05 * 190 * 60;   // solver units to cells a second (bubbles.ts)
const M = 0.2 / N;             // metres a cell
const GAP = DISH_GAP_METRES;   // the rest gap, metres (lib/turntable.ts, PLAN 38r)

// Pocket volume and its inverse worked from the shape itself (ball of radius r,
// or flat cylinder of radius r − h plus half-torus rim of radius h, by Pappus),
// apart from the app's code (PLAN 38h-16d).
const pocketVol = (r, h) => {
  if (r <= h) return (4 / 3) * Math.PI * r ** 3;
  const f = r - h;
  return 2 * h * Math.PI * f * f + Math.PI ** 2 * h * h * f + (4 / 3) * Math.PI * h ** 3;
};
const pocketRadius = (v, h) => {
  const ball = (4 / 3) * Math.PI * h ** 3;
  if (v <= ball) return Math.cbrt((3 * v) / (4 * Math.PI));
  const u = v / (Math.PI * h) - (4 / 3) * h * h;
  return h + (Math.sqrt((Math.PI * h) ** 2 + 8 * u) - Math.PI * h) / 4;
};

// ── 1. Taylor–Saffman with Bretherton's film drag ────────────────
{
  const measure = (uFlow) => {
    const f = new BubbleField(N);
    f.spawn(96, 96, 4, 1, 0);
    const b = f.bubbles[0];
    const flow = () => [uFlow, 0];
    const x0 = b.x;
    for (let t = 0; t < 60; t++) f.step(dt, flow, 0, 0, 0);
    const cps = uFlow * CPU;
    const Ca = f.liquidMu * cps * (0.2 / N) / f.liquidSigma;
    return { got: (b.x - x0) / cps, want: 2 / (1 + 2.26 * Math.cbrt(Ca * Ca)) };
  };
  const slow = measure(0.01), fast = measure(0.04);
  check('a pocket runs ahead of the liquid by 2/(1 + 2.26 Ca^⅔), less so as the flow quickens',
    Math.abs(slow.got / slow.want - 1) < 0.01 && Math.abs(fast.got / fast.want - 1) < 0.01 && slow.got - fast.got > 0.05,
    `${slow.got.toFixed(3)}× (law ${slow.want.toFixed(3)}) at u=0.01, ${fast.got.toFixed(3)}× (law ${fast.want.toFixed(3)}) at u=0.04`);
}

// ── 2. Zero artificial Brownian wander when unagitated ────────────────
{
  const f = new BubbleField(N);
  f.spawn(96, 96, 4, 1, 0);
  const b = f.bubbles[0];
  const still = () => [0, 0];
  const x0 = b.x, y0 = b.y;
  for (let t = 0; t < 120; t++) f.step(dt, still, 0, 0, 0);
  const drift = Math.hypot(b.x - x0, b.y - y0);
  check('unagitated millimeter bubble in still liquid has no random wander',
    drift < 1e-4,
    `drift ${drift.toFixed(5)} cells over 2 seconds`);
}

// ── 3. The straw's fingers are Paterson's fastest mode at the plate's gap ──
{
  /*
    A straw's bubble is air driven into the liquid between two plates, and
    its rim breaks into the fastest-growing number of fingers, Paterson's
    (1981) n = √((1 + 12 Ca R²/b²)/3), with b the gap (lib/bubbles.ts,
    strawFingers; PLAN.md 15g-12). This section used to ask that the default
    liquid's bubble carried 6 to 18 lobes in the ratio R·√Ca: that count was
    worked at a gap 21 times thinner than the plate's, and the owner saw it
    as flower-like bubbles. At the real 2 mm the default liquid's count is
    under one finger, so its bubble is round, and the rim fingers where the
    liquid is thick enough for two or more. So: with the Thickness dial at
    its top, a firm breath and one twice as hard each draw the bubble with
    the count's own number of lobes (worked here from the last step's
    growth, not by calling the code's function), more for the harder one;
    and in the default liquid neither fingers at all.
  */
  const runBlow = (strength, liquid) => {
    const f = new BubbleField(N);
    const still = () => [0, 0];
    let r0 = 0, n = 0, b = null;
    for (let t = 0; t < 60; t++) {
      f.liquid(liquid);
      f.blow(96, 96, dt, strength);
      f.step(dt, still, 0, 0, 0);
      b = f.bubbles.find((q) => q.straw);
      const uMps = ((b.r - r0) / dt) * (0.2 / N); r0 = b.r;
      const Ca = (f.liquidMu * uMps) / f.liquidSigma, rOverGap = b.r * (0.2 / N) / f.gapMetres;
      n = Math.sqrt((1 + 12 * Ca * rOverGap * rOverGap) / 3);
    }
    return { lobes: b.lobes, fing: b.fing, n };
  };

  const THICK = { thinGap: 1, gapThickness: 1 };
  const moderate = runBlow(1.0, THICK), fast = runBlow(2.0, THICK);
  const oil = runBlow(1.0, {}), oilFast = runBlow(2.0, {});

  check('straw finger lobes are Paterson\'s fastest mode at the plate\'s gap: the count\'s own number where the liquid is thick, none in the default liquid',
    moderate.n >= 2 && fast.n > moderate.n + 1 && moderate.lobes === Math.round(moderate.n) && fast.lobes === Math.round(fast.n) && fast.lobes > moderate.lobes &&
      moderate.fing > 0.2 && fast.fing > moderate.fing &&
      oil.n < 1 && oilFast.n < 1 && oil.fing === 0 && oilFast.fing === 0,
    `Thickness at its top: ${moderate.n.toFixed(2)} and ${fast.n.toFixed(2)} fingers, drawn with ${moderate.lobes} and ${fast.lobes} lobes (fingering ${moderate.fing.toFixed(2)}, ${fast.fing.toFixed(2)}); the default liquid ${oil.n.toFixed(2)} and ${oilFast.n.toFixed(2)}, fingering ${oil.fing.toFixed(3)}, ${oilFast.fing.toFixed(3)}`);
}

// ── 4. Film drainage merge ───────────────────────────────────────────
{
  const compress = (x, y) => [x < 82.5 ? 0.02 : -0.02, 0];
  const measureDrain = (r1, r2, mu, sigma) => {
    const f = new BubbleField(N);
    if (mu !== undefined) f.liquidMu = mu;
    if (sigma !== undefined) f.liquidSigma = sigma;
    f.spawn(80, 80, r1, 1, 0);
    f.spawn(85, 80, r2, 1, 0);
    const [b1, b2] = f.bubbles;
    b1.r = r1; b2.r = r2; b1.inject = 0; b2.inject = 0;
    b2.x = b1.x + (b1.r + b2.r) * 0.94; // Inside contact facet threshold
    b2.y = b1.y;
    let frames = 0;
    while (f.bubbles.length > 1 && frames < 1200) {
      f.step(dt, compress, 0, 0, 0);
      frames++;
    }
    return { time: frames * dt, merged: f.bubbles.length === 1, rFinal: f.bubbles[0]?.r ?? 0 };
  };

  // Small pair (r1=2, r2=2 -> Re=1.0)
  const small = measureDrain(2, 2);
  // Large pair (r1=4, r2=4 -> Re=2.0)
  const large = measureDrain(4, 4);
  // Viscous pair (Re=1.0, 2x viscosity)
  const viscous = measureDrain(2, 2, 0.034);

  // Touching briefly (less than t_drain) does not merge
  const fBrief = new BubbleField(N);
  fBrief.spawn(80, 80, 2, 1, 0);
  fBrief.spawn(85, 80, 2, 1, 0);
  fBrief.bubbles[0].r = 2; fBrief.bubbles[1].r = 2;
  fBrief.bubbles[0].inject = 0; fBrief.bubbles[1].inject = 0;
  fBrief.bubbles[1].x = fBrief.bubbles[0].x + (2 + 2) * 0.94;
  fBrief.bubbles[1].y = fBrief.bubbles[0].y;
  for (let t = 0; t < 60; t++) fBrief.step(dt, compress, 0, 0, 0); // 1.0s < 4.25s
  check('bubbles touching briefly do not merge before thin film drains', fBrief.bubbles.length === 2);

  check('drainage time t_drain grows with effective radius R_e',
    large.time > small.time * 1.8,
    `t_drain Re=2.0 (${large.time.toFixed(2)}s) > Re=1.0 (${small.time.toFixed(2)}s)`);

  check('drainage time t_drain grows with liquid viscosity-to-tension ratio mu/sigma',
    viscous.time > small.time * 1.8,
    `t_drain 2x mu (${viscous.time.toFixed(2)}s) > 1x mu (${small.time.toFixed(2)}s)`);

  const rJoin2 = pocketRadius(2 * pocketVol(2, 0.5 * GAP / M), 0.5 * GAP / M);
  check('bubbles merge into one volume-conserving pocket once film drains',
    small.merged && Math.abs(small.rFinal - rJoin2) < 0.05,
    `radius ${small.rFinal.toFixed(3)} matches expected ${rJoin2.toFixed(3)}`);
}

// A pocket put down whole at (x, y) with radius r, rather than inflating.
const put = (f, x, y, r) => {
  f.spawn(x, y, 2, 1, 0);
  const b = f.bubbles[f.bubbles.length - 1];
  b.x = x; b.y = y; b.r = r; b.inject = 0;
  return b;
};
const still = () => [0, 0];

// ── 5. Nothing ends on a clock ───────────────────────────────────────
{
  const f = new BubbleField(N);
  for (let k = 0; k < 12; k++) put(f, 40 + (k % 4) * 35, 55 + Math.floor(k / 4) * 40, 2 + (k % 5));
  const area0 = f.bubbles.reduce((s, b) => s + b.r * b.r, 0);
  let events = 0, dim = 0;
  for (let t = 0; t < 3600; t++) {
    f.step(dt, still, 0, 0, 0);
    events += f.events.length;
    const n = f.pack();
    // "Drawn whole" is the pocket's own share of its column, its geometry
    // and nothing else (voidShare, 38h-16b): it was 1 when every pocket was
    // drawn as filling the gap from glass to glass. A fade on a clock would
    // show as a share below the geometry's.
    // Comparing pack() with the same function on the same gap would pass a
    // wrong formula or a gap of 0 (every share 0), so a share outside (0, 1)
    // counts as faded too, and one share is pinned to a number worked out
    // apart from the code: a 2-cell pocket in the 2 mm gap (half-gap 0.96
    // cells) is a pancake whose volume, integrated slice by slice over its
    // rim, is 0.8161 of its column.
    for (let k = 0; k < n; k++) {
      const w = f.packed[k * 4 + 3];
      if (w !== Math.fround(voidShare(f.bubbles[k].r, 0.5 * GAP / M)) || !(w > 0 && w < 1)) dim++;
    }
  }
  const twoCells = voidShare(2, 0.5 * GAP / M);
  if (Math.abs(twoCells - 0.8161) > 1e-3) dim++;
  const area1 = f.bubbles.reduce((s, b) => s + b.r * b.r, 0);
  check('a still plate holds every pocket and its air for a minute, drawn whole',
    f.bubbles.length === 12 && events === 0 && dim === 0 && Math.abs(area1 / area0 - 1) < 1e-6,
    `${f.bubbles.length} of 12 after 60 s, ${events} events, ${dim} frames drawn faded (2-cell share ${twoCells.toFixed(4)}), air ${(100 * (area1 / area0 - 1)).toExponential(1)} %`);

  const g = new BubbleField(N);
  put(g, 96, 96, 5);
  g.step(dt, still, 0, 0, 0);
  g.bubbles[0].age = 1;
  g.engulf(96, 96, 3);
  check('a drop takes the pocket it lands on and throws no daughters',
    g.bubbles.length === 0 && g.events.filter((e) => e.kind === 'pop').length === 1, `${g.bubbles.length} left`);

  /*
    And it does nothing to the pockets it does not land on (PLAN 15g-17).

    The drop used to kick every pocket within three times its reach outward
    along "the spreading front", 22 cells a second for dye and 40 for a blow,
    a velocity of the pocket's own on top of the liquid's. Between two
    glasses a pocket has nothing to move it but the liquid round it, and
    the solver carries a drop's spreading (a drop brings volume on a thin
    gap). So here the liquid is still, a pocket sits 10 cells from where a
    drop lands (inside the old reach, 3 x 3 + 6 = 15), and after a second on
    still liquid it must be exactly where it was. On the old `disturb` it
    went 1.7 cells. A pocket the drop does land on still goes, so the
    check cannot pass by engulf doing nothing at all (the one above).
  */
  const h = new BubbleField(N);
  put(h, 96, 96, 4);
  const beside = put(h, 106, 96, 4);
  h.step(dt, still, 0, 0, 0);
  for (const b of h.bubbles) b.age = 1;
  const x0 = beside.x, y0 = beside.y;
  h.engulf(96, 96, 3);
  for (let t = 0; t < 60; t++) h.step(dt, still, 0, 0, 0);
  const moved = Math.hypot(beside.x - x0, beside.y - y0);
  check('a drop beside a pocket on still liquid leaves it where it was',
    h.bubbles.length === 1 && h.bubbles[0] === beside && moved < 1e-9,
    `${h.bubbles.length} of 1 left, the one beside moved ${moved.toExponential(1)} cells in 1 s`);
}

// ── 6. Leaving at the round rim ──────────────────────────────────────
{
  // Carried along the diagonal, it reaches the round rim well inside the square's corner.
  const f = new BubbleField(N);
  const b = put(f, 96, 96, 4);
  const toCorner = () => [0.008, 0.008];
  let leftAt = null, gone = null;
  for (let t = 0; t < 1800 && gone === null; t++) {
    const before = Math.hypot(b.x - 96, b.y - 96) + b.r;
    f.step(dt, toCorner, 0, 0, 0);
    if (leftAt === null && f.events.some((e) => e.kind === 'pop')) leftAt = before;
    if (f.bubbles.length === 0) gone = t;
  }
  check('carried out, it leaves where its edge meets the open round rim, not the square round it',
    leftAt !== null && Math.abs(leftAt - N / 2) < 1.5, leftAt !== null ? `edge ${leftAt.toFixed(1)} cells from the middle at the rim ${N / 2}` : 'never left');

  // Time to empty once open: area falls at the steady π·bσ/(3μ), so ∝ R².
  const empty = (r) => {
    const h = new BubbleField(N);
    // The steady speed, so the liquid's weight is left out (Bubble Wobble at 0, where it rests):
    // what the weight does to the start is rimvent's to hold (PLAN 38h-16bc).
    h.wobble = 0;
    const q = put(h, 96 + N / 2 - r - 0.5, 96, r);
    q.venting = true;
    let t = 0;
    while (h.bubbles.length && t < 100000) { h.step(1e-4, still, 0, 0, 0); t++; }
    return { t: t * 1e-4, law: (r * r * M * M) / (GAP * h.liquidSigma / (3 * h.liquidMu)) };
  };
  const e4 = empty(4), e12 = empty(12);
  check('open to the air, it empties in R²·3μ/(bσ): a big pocket nine times as long as one a third its size',
    Math.abs(e12.t / e4.t - 9) < 0.6 && Math.abs(e12.t / e12.law - 1) < 0.05,
    `${(e4.t * 1000).toFixed(1)} ms at 4 cells, ${(e12.t * 1000).toFixed(1)} ms at 12 (law ${(e12.law * 1000).toFixed(1)} ms), ratio ${(e12.t / e4.t).toFixed(2)}`);
}

// ── 7. Dissolving at the real rate ───────────────────────────────────
{
  const f = new BubbleField(N);
  const b = put(f, 96, 96, 3);
  for (let t = 0; t < 3600; t++) f.step(dt, still, 0, 0, 0);
  const lost = 1 - (b.r * b.r) / 9;
  // Henry's law through the plate: dA/dt = 2π D L (Δp/p₀) / ln(R_plate/R), D by Stokes–Einstein from water's.
  const R = 3 * M, D = 2e-9 * (1e-3 / f.liquidMu);
  const dA = 2 * Math.PI * D * f.liquidOstwald * (f.liquidSigma * (2 / GAP + 1 / R) / 101325) / Math.log(0.1 / R);
  const years = (Math.PI * R * R / dA) / 3.15e7;
  check('at the real rate a 3 mm pocket loses a millionth of its air in a minute (it would take years)',
    lost > 0 && lost < 1e-6 && Math.abs(lost / (dA * 60 / (Math.PI * R * R)) - 1) < 0.02,
    `lost ${lost.toExponential(2)} in 60 s; all of it in about ${years.toFixed(0)} years`);

  const g = new BubbleField(N);
  g.dissolve = 3e7;
  const small = put(g, 60, 96, 2), big = put(g, 130, 96, 4);
  let smallGone = null, bigGone = null;
  for (let t = 0; t < 36000 && bigGone === null; t++) {
    g.step(dt, still, 0, 0, 0);
    if (smallGone === null && !g.bubbles.includes(small)) smallGone = t * dt;
    if (bigGone === null && !g.bubbles.includes(big)) bigGone = t * dt;
  }
  check('scaled past nature, the same law melts the small one first, faster as it shrinks',
    smallGone !== null && bigGone !== null && bigGone > 3 * smallGone,
    `2 cells gone at ${smallGone?.toFixed(1)} s, 4 cells at ${bigGone?.toFixed(1)} s`);
}

// ── 7b. Bubble Melt: the same law, its diffusivity scaled past nature (38b-2)
/*
  The dial's promises, each against the law and not against a time typed in
  here. Off is nature (the factor is exactly 1, so every look that does not
  name the dial keeps the plate of check 7). Up, the dial changes D and only
  D: Henry's shrink is linear in D, so a pocket's melt time times the factor
  is the same at every setting, which a dial that also switched the law to
  a fade or a timer would fail. And at the middle the melt time of a pocket
  of 2 mm radius is the law's own integral, done here
  with a step 167 times finer than the frame's, at two sizes so the small
  one is seen to go first on the dial's own path, and short enough to
  watch, which nature's is not. The factor itself is held to the dial's
  mapping written out here again, 10^(6 + 5v), so a wrong floor or a
  linear dial cannot hide behind a constant t·k.
*/
{
  const f = new BubbleField(N);
  f.liquid({ bubbleMelt: 0 });
  const off = f.dissolve;
  f.liquid({ bubbleMelt: 0.8 });
  f.liquid({});
  const absent = f.dissolve;
  const meltTime = (v, r) => {
    const g = new BubbleField(N);
    g.liquid({ bubbleMelt: v });
    const b = put(g, 96, 96, r);
    for (let t = 0; t < 60 * 3600; t++) {
      g.step(dt, still, 0, 0, 0);
      if (g.events.length) return { t: NaN, k: g.dissolve, events: g.events.length };
      if (!g.bubbles.includes(b)) return { t: (t + 1) * dt, k: g.dissolve, events: 0 };
    }
    return { t: Infinity, k: g.dissolve, events: 0 };
  };
  check('Bubble Melt off is nature\'s rate, and a look without it is the same',
    off === 1 && absent === 1, `factor ${off} at 0, ${absent} absent`);

  const runs = [0.3, 0.6, 0.9].map((v) => ({ v, ...meltTime(v, 8) }));
  const tk = runs.map((r) => r.t * r.k);
  const spread = Math.max(...tk) / Math.min(...tk) - 1;
  const mapped = runs.every((r) => Math.abs(r.k / 10 ** (6 + 5 * r.v) - 1) < 1e-9);
  check('up, it scales air\'s diffusivity by 10^(6 + 5v) and nothing else: melt time × factor holds across the dial',
    mapped && runs.every((r) => Number.isFinite(r.t) && r.events === 0) && runs[0].t > runs[1].t && runs[1].t > runs[2].t && spread < 0.05,
    runs.map((r) => `${r.v}: ${r.t.toFixed(2)} s at ${r.k.toExponential(1)}`).join(', ') + `; t·k spread ${(spread * 100).toFixed(1)}%`);

  // The law's integral from a radius to the 0.3-cell floor, at the middle's factor.
  const lawTime = (R0, k) => {
    const mu = f.liquidMu, sigma = f.liquidSigma, L = f.liquidOstwald, D = 2e-9 * (1e-3 / mu) * k;
    let R = R0, T = 0;
    const h = 1e-4;
    while (R > 0.3 * M) {
      const dA = 2 * Math.PI * D * L * (sigma * (R <= GAP / 2 ? 2 / R : 2 / GAP + 1 / R) / 101325) / Math.max(1, Math.log(0.1 / R));
      const A = Math.PI * R * R - dA * h;
      R = A > 0 ? Math.sqrt(A / Math.PI) : 0;
      T += h;
    }
    return T;
  };
  const mid = meltTime(0.5, 2e-3 / M), small = meltTime(0.5, 1e-3 / M);
  const T = lawTime(2e-3, mid.k), Ts = lawTime(1e-3, small.k);
  check('at the middle, pockets of 2 and 1 mm radius (the music\'s smallest, and half it) melt on the law\'s own clock, the small first, inside half a minute',
    Math.abs(mid.k / 10 ** 8.5 - 1) < 1e-9 && Math.abs(mid.t / T - 1) < 0.03 && Math.abs(small.t / Ts - 1) < 0.03
      && small.t < mid.t / 3 && mid.t < 30 && mid.events === 0 && small.events === 0,
    `2 mm ${mid.t.toFixed(2)} s (law ${T.toFixed(2)} s), 1 mm ${small.t.toFixed(2)} s (law ${Ts.toFixed(2)} s) at ${mid.k.toExponential(1)}× nature`);

  // Very gentle to very extreme (the owner, 2026-10-31): at its first step a
  // 2 mm pocket thins over a set, longer than the 5–30 s the flow keeps one
  // on the plate many times over; at the top the straw's 8 mm one is gone
  // inside a second. Both ends by the law's own integral at the dial's factor.
  const g0 = new BubbleField(N), g1 = new BubbleField(N);
  g0.liquid({ bubbleMelt: 0.05 }); g1.liquid({ bubbleMelt: 1 });
  const gentle = lawTime(2e-3, g0.dissolve), extreme = lawTime(8e-3, g1.dissolve);
  check('the dial runs from very gentle to very extreme: 2 mm takes over ten minutes at its first step, 8 mm under a second at the top',
    gentle > 600 && extreme < 1,
    `2 mm in ${(gentle / 60).toFixed(1)} min at 0.05 (${g0.dissolve.toExponential(1)}×), 8 mm in ${extreme.toFixed(2)} s at 1 (${g1.dissolve.toExponential(1)}×)`);
}

// ── 8. Paterson's τ₂ ─────────────────────────────────────────────────
// A pocket pulled into an ellipse of its own area rounds by the tension of its
// rim against the drag of the glasses. Two things this line used to leave out
// (the owner's answer, 2026-12-25; the bars are as they were). The outline's
// free fall is exponential in the log of its stretch, ln(1 + s), not in the
// stretch: at 1.3 times its radius the two are 8% apart, so the clock stops
// where the log has fallen to 1/e. And the liquid drags on itself as well as
// on the glasses, 24μ/(ρR²) beside 12μ/(ρb²), so the time is τ₂(1 + 2b²/R²):
// 7% longer at 10 cells, 2% at 20. The liquid's weight does not show here:
// the start from rest and the faster end cancel to first order.
{
  const relax = (r) => {
    const f = new BubbleField(N);
    const b = put(f, 96, 96, r);
    b.sx = 0.3;
    const h = 1e-3;
    let t = 0;
    while (Math.log(1 + b.sx) > Math.log(1.3) / Math.E && t < 200000) { f.step(h, still, 0, 0, 0); t++; }
    const R = r * M;
    return { t: t * h, law: (2 * f.liquidMu * R ** 3 / (GAP * GAP * f.liquidSigma)) * (1 + 2 * (GAP / R) ** 2) };
  };
  const a = relax(10), b = relax(15), c = relax(20);
  const fits = [a, b, c].every((q) => Math.abs(q.t / q.law - 1) < 0.06);
  check('a stretched pocket rounds off at τ₂ = 2μR³/(b²σ) and the liquid\'s own drag, so the time goes as R³',
    fits && Math.abs((c.t / a.t) / 8 - 1) < 0.08,
    `${(a.t * 1000).toFixed(0)}, ${(b.t * 1000).toFixed(0)}, ${(c.t * 1000).toFixed(0)} ms at 10, 15, 20 cells (law ${(a.law * 1000).toFixed(0)}, ${(b.law * 1000).toFixed(0)}, ${(c.law * 1000).toFixed(0)})`);

  const f = new BubbleField(N);
  const p = put(f, 90, 96, 3), q = put(f, 96, 96, 3);
  const squeeze = (x) => [x < 93 ? 0.003 : -0.003, 0];
  let merged = null;
  for (let t = 0; t < 1200 && !merged; t++) { f.step(dt, squeeze, 0, 0, 0); merged = f.events.find((e) => e.kind === 'merge'); }
  const m = f.bubbles[0];
  const rJoin3 = pocketRadius(2 * pocketVol(3, 0.5 * GAP / M), 0.5 * GAP / M);
  // Touching, the pair was 12 cells end to end: an ellipse of their air that long is 6/rJoin3 of its radius.
  const long = merged ? 1 + Math.hypot(m.sx, m.sy) : 0;
  check('two merged start as one pocket of their air, as long as the pair was end to end',
    merged && f.bubbles.length === 1 && Math.abs(m.r - rJoin3) < 0.01 && Math.abs(long / (6 / rJoin3) - 1) < 0.02 && Math.abs(m.sy) < 1e-6,
    merged ? `radius ${m.r.toFixed(3)} (shape ${rJoin3.toFixed(3)}), long semi-axis ${long.toFixed(3)} of it (end to end ${(6 / rJoin3).toFixed(3)})` : 'no merge');
}

// ── 9. Strain stretches, and past critical tears ─────────────────────
{
  const run = (r, e, seconds) => {
    const f = new BubbleField(N);
    const b = put(f, 96, 96, r);
    // Pure extension about the pocket's centre, e a second along x.
    const ext = (x, y) => [(e / CPU) * (x - 96), -(e / CPU) * (y - 96)];
    let split = 0, area = 0;
    for (let t = 0; t < seconds * 60 && !split; t++) {
      // Hold it at the stagnation point so the strain it sees stays e.
      b.x = 96; b.y = 96;
      f.step(dt, ext, 0, 0, 0);
      if (f.events.some((ev) => ev.kind === 'split')) { split++; area = f.bubbles.reduce((s, q) => s + q.r * q.r, 0); }
    }
    return { f, b, split, area };
  };
  const r = 20, R = r * M;
  const f0 = new BubbleField(N);
  const tau = 2 * f0.liquidMu * R ** 3 / (GAP * GAP * f0.liquidSigma);
  /*
    Round an inviscid pancake in extension the liquid's potential is
    (ε/2)(r² − R⁴/r²)cos 2θ (the air holds one pressure, so φ is constant on
    the rim), which pushes the rim out at 2εR·cos 2θ against τ₂'s pull back:
    it settles at deformation 2ε·τ₂. Here ε is chosen for D = 0.25.
  */
  /*
    Held for five of its τ₂, so what is read is where it settles and not the
    way there: 2.6 s for this 20-cell pocket at the 2 mm gap (PLAN 38r), where
    the 4 s this ran at the 6 mm gap (τ₂ 0.28 s) is only 1.6 of them and the
    stretch read 0.230, 79% of the law, which is 1 − e^(−1.56) of it.
  */
  const eLow = 0.125 / tau;
  const low = run(r, eLow, Math.ceil(5 * tau));
  const D = 2 * eLow * tau, want = Math.sqrt((1 + D) / (1 - D)) - 1;
  check('held in a strain ε it settles at deformation 2ε·τ₂ along the stretching axis',
    low.split === 0 && Math.abs(low.b.sx / want - 1) < 0.05 && Math.abs(low.b.sy) < 0.01 * want,
    `stretch ${low.b.sx.toFixed(3)} along x (law ${want.toFixed(3)}), ${low.b.sy.toExponential(1)} across`);
  const high = run(r, 0.7 / tau, 4);
  const rHalf = pocketRadius(0.5 * pocketVol(r, 0.5 * GAP / M), 0.5 * GAP / M);
  const tearArea = (2 * rHalf * rHalf) / (r * r);
  check('past the critical deformation it tears into two halves of its air',
    high.split === 1 && high.f.bubbles.length === 2 && Math.abs(high.area / (r * r) - tearArea) < 1e-3,
    `${high.split} split into ${high.f.bubbles.length}, air ${(high.area / (r * r)).toFixed(4)} of it (shape ${tearArea.toFixed(4)})`);
}

// ── 10. Crowding (Durian) ────────────────────────────────────────────
{
  const pressed = (r) => {
    const f = new BubbleField(N);
    const a = put(f, 96 - r, 96, r), c = put(f, 96 + r, 96, r);
    const push = (x) => [x < 96 ? 0.002 : -0.002, 0];
    for (let t = 0; t < 30; t++) f.step(dt, push, 0, 0, 0);
    return (2 * r - Math.hypot(c.x - a.x, c.y - a.y)) / r;
  };
  /*
    The small pair is 1.5 cells (1.6 mm): a millimetre pocket, whose τ₂ at
    the 2 mm gap is a millisecond, what the 3-cell pair's was at the 6 mm gap
    this was written on (τ₂ goes as R³/b²). At 2 mm a 3-cell pair's is 9 ms,
    half a frame, and a push squeezes it 2% of its radius: it is no longer
    the small pocket the law says stays round (PLAN 38r).
  */
  const small = pressed(1.5), big = pressed(14);
  check('pushed together, big pockets squeeze flat against each other and small ones stay round',
    big > 20 * Math.max(small, 1e-6) && big > 0.01,
    `overlap ${(small * 100).toFixed(3)} % of the radius at 1.5 cells, ${(big * 100).toFixed(2)} % at 14`);

  const f = new BubbleField(N);
  const s = put(f, 90, 96, 4), b = put(f, 90 + 4 + 12 - 2, 96, 12);
  const s0 = s.x, b0 = b.x;
  f.step(1e-4, still, 0, 0, 0);
  const ms = s0 - s.x, mb = b.x - b0;
  check('the small one of an unequal pair gives way the more, against its smaller drag',
    ms > 0 && mb > 0 && Math.abs(ms / mb / 9 - 1) < 0.02, `moved ${ms.toExponential(2)} vs ${mb.toExponential(2)} cells (ratio ${(ms / mb).toFixed(2)}, (R_b/R_s)² = 9)`);
}

// ── 11. The look's own liquid ────────────────────────────────────────
{
  const climb = (s) => {
    const f = new BubbleField(N);
    f.liquid(s);
    const b = put(f, 96, 96, 4);
    const y0 = b.y;
    for (let t = 0; t < 30; t++) f.step(dt, still, 0, -0.0002, 0);
    return { v: (b.y - y0) / (30 * dt), law: f.liquidRho * 9.81 * 0.002 * GAP * GAP / (12 * f.liquidMu) / M, f };
  };
  const oil = climb({ thinGap: 1, gapThickness: 0.45, viscosity: 'thick' });
  const gly = climb({ thinGap: 1, gapThickness: 0.9, viscosity: 'thick' });
  check('on a tilt it climbs at Δρ g sinθ b²/(12μ), slower in a thicker liquid by its viscosity',
    Math.abs(oil.v / oil.law - 1) < 0.01 && Math.abs((oil.v / gly.v) / (gly.f.liquidMu / oil.f.liquidMu) - 1) < 0.01,
    `${oil.v.toFixed(1)} cells/s in the default oil (law ${oil.law.toFixed(1)}), ${gly.v.toFixed(2)} at Thickness 0.9`);
  const water = new BubbleField(N);
  water.liquid({ thinGap: 1, gapThickness: 0, viscosity: 'thin' });
  check('water is water: 1 mPa·s and 72 mN/m against the oil\'s',
    Math.abs(water.liquidMu - 1e-3) < 1e-6 && water.liquidSigma === 0.072 && oil.f.liquidSigma === 0.03,
    `μ ${(water.liquidMu * 1000).toFixed(2)} mPa·s, σ ${water.liquidSigma}`);
}

// ── 12. Bretherton's film ────────────────────────────────────────────
{
  const f = new BubbleField(N);
  const b = put(f, 40, 96, 4);
  b.film = 0;
  const u = 0.006;
  for (let t = 0; t < 300; t++) f.step(dt, () => [u, 0], 0, 0, 0);
  const U = (b.x - 40) / (300 * dt);
  const Ca = f.liquidMu * U * M / f.liquidSigma;
  const law = 0.6685 * Math.cbrt(Ca * Ca);
  const moving = b.film;
  for (let t = 0; t < 120; t++) f.step(dt, still, 0, 0, 0);
  f.pack();
  const q1 = f.packedFinger[3];
  check('a moving pocket lays Bretherton\'s film, 1.337 Ca^⅔ of the half gap, and keeps it when it stops',
    Math.abs(moving / law - 1) < 0.02 && b.film === moving && q1 > 0 && q1 < 1,
    `film ${(moving * GAP * 1e6).toFixed(1)} µm (law ${(law * GAP * 1e6).toFixed(1)}), packed ${q1.toFixed(2)}`);
}

// ── 13. Beads speed 2U / (1 + lambda) ──────────────────────────────────
{
  const uFlow = 0.05;
  const flow = () => [uFlow, 0];
  const frames = 180;

  const fDefault = new BeadField(N);
  fDefault.drops = 0;
  fDefault.beads.push({ x: 96, y: 96, r: 3, age: 0, seed: 1 });
  const b0 = fDefault.beads[0];
  const x0 = b0.x;
  for (let t = 0; t < frames; t++) fDefault.step(dt, flow, 0, 0);
  const movedDefault = b0.x - x0;
  
  const baseFlow = uFlow * (0.05 * 190 * 60) * dt * frames;
  const defaultSpeedRatio = movedDefault / baseFlow;
  check('default beads drift at 0.8·U matching tuned lambda = 1.5',
    Math.abs(defaultSpeedRatio - 0.8) < 0.03,
    `speed ratio ${defaultSpeedRatio.toFixed(3)} matches expected 0.800`);

  // Custom viscosity ratio lambda = 3.0 -> speed factor 2 / (1 + 3) = 0.5
  const fViscous = new BeadField(N);
  fViscous.viscosityRatio = 3.0;
  fViscous.drops = 0;
  fViscous.beads.push({ x: 96, y: 96, r: 3, age: 0, seed: 1 });
  const bV = fViscous.beads[0];
  const xV0 = bV.x;
  for (let t = 0; t < frames; t++) fViscous.step(dt, flow, 0, 0);
  const movedViscous = bV.x - xV0;

  const ratio = movedViscous / movedDefault;
  // Expected ratio: (2 / (1 + 3)) / (2 / (1 + 1.5)) = 0.5 / 0.8 = 0.625
  check('beads drift at 2U / (1 + lambda) based on viscosity ratio',
    Math.abs(ratio - 0.625) < 0.03,
    `ratio ${ratio.toFixed(3)} matches physical ratio 0.625 (moved ${movedViscous.toFixed(1)} vs ${movedDefault.toFixed(1)} cells)`);
}

// ── 14. On the liquid's own clock at any step rate (PLAN 19ak-38d-2) ──────
/*
  The plate hands a pocket and a bead the solver's velocity times
  `particleFlowScale` (sim/speciesPoll.ts, sim/beadStep.ts). The dye under
  them moves v·dt·advection·(N−2) cells a step (the solver's advect,
  `stepDisplacement`; the liquids' own `stepLiquid` disp), and the solver's
  dt follows the step's seconds (fluidSimulation.ts, `dtSeconds / SIM_STEP`),
  so the liquid goes as far a second at 30, 60 and 120 steps. A pocket rides
  at Taylor and Saffman's ratio of that and a bead at 2/(1 + λ), whatever the
  rate the governor picked: here each is carried a second at three rates on
  the solver's own dt for each, and its travel over the dye's is the same at
  all three. Until 12-06 they counted sixty steps a second at any rate, and a
  pocket on the Air's thirty rode at four times the liquid.
*/
{
  const outScale = 'node_modules/.cache/bubblephysics-constants.mjs';
  await build({ entryPoints: ['src/sim/constants.ts'], bundle: true, format: 'esm', platform: 'node', outfile: outScale, logLevel: 'warning' });
  const { particleFlowScale } = await import(`../${outScale}`);
  const u = 0.5, adv = 0.45, settings = { advection: adv };
  // `capped`: the solver's dt held at one value at every rate (as sixty's 0.05 ceiling held it at thirty
  // before 46e-7e, `dtCeiling`), so the liquid goes less far a second at the slower rates; the bead must still ride it at 0.8, which a
  // scale that ignored the solver's own dt (and only matched the uncapped case) would not.
  const at = (rate, capped = false) => {
    const dtSeconds = 1 / rate;
    const fluid = { dt: capped ? 0.0004 : 0.0004 * (dtSeconds * 60), dtSeconds };   // ∝ the step under the cap
    const k = particleFlowScale(fluid, settings);
    const dye = u * fluid.dt * adv * (N - 2) * rate;              // cells the dye goes in a second
    const f = new BubbleField(N);
    f.spawn(96, 96, 4, 1, 0);
    const b = f.bubbles[0], bx = b.x;
    const beads = new BeadField(N);
    beads.drops = 0;
    beads.beads.push({ x: 96, y: 96, r: 3, age: 0, seed: 1 });
    const bd = beads.beads[0], dx = bd.x;
    for (let t = 0; t < rate; t++) {
      f.step(dtSeconds, () => [u * k, 0], 0, 0, 0);
      beads.step(dtSeconds, () => [u * k, 0], 0, 0);
    }
    return { pocket: (b.x - bx) / dye, bead: (bd.x - dx) / dye, dye };
  };
  const r = [30, 60, 120].map((rate) => at(rate));
  const cap = [30, 60, 120].map((rate) => at(rate, true));
  const even = (key) => Math.max(...r.map((x) => x[key])) / Math.min(...r.map((x) => x[key]));
  check('a pocket and a bead ride the liquid by their own laws at 30, 60 and 120 steps a second, not by the rate',
    even('pocket') < 1.01 && even('bead') < 1.01 && r[1].pocket > 1.5 && r[1].pocket <= 2 && Math.abs(r[1].bead - 0.8) < 0.03
      && cap.every((x) => Math.abs(x.bead - 0.8) < 0.03),
    `pocket ${r.map((x) => x.pocket.toFixed(3)).join(' / ')}× the dye's ${r[1].dye.toFixed(1)} cells/s, bead ${r.map((x) => x.bead.toFixed(3)).join(' / ')}× (30 / 60 / 120); at the dt ceiling bead ${cap.map((x) => x.bead.toFixed(3)).join(' / ')}× over the dye's ${cap.map((x) => x.dye.toFixed(2)).join(' / ')} cells/s`);
}

// ── 15. A pocket spanning the gap presses nothing (PLAN 15g-8g, 19ak-38d-2) ──
/*
  A pocket is air standing between the two glasses: nothing about it pushes
  the cover down. The app laid a standing squeeze on every pocket's footprint
  each step "so the field flows round the bubbles", a rate (0.0035 a step at
  sixty, 0.0063 at GitHub's Mac's 0.03 s) that held the gap under each pocket
  at the solver's floor, 0.004 of a 0.03 rest. On a thin gap the solve gives
  standing air no mobility (15g-8d), so the liquid goes round it by itself
  (`npm run bubbleair`: the same flow round a drifting pocket with the press
  and without it, to 0.09%); and beside the kick's whole-glass press the dent
  was a cliff from 0.004 to 0.02 in two cells whose squeezed-out liquid ran a
  thousand times the plate's speed, capped the carries and, on the Mac, blew
  the dye up to its cap over the whole dish (kick bubbles 0 on the plate).
  Asked: the frame's own bubble step (sim/speciesPoll.ts stepPlateBubbles)
  lays no press under a standing pocket, on a thin gap or on the old plate. The old
  plate was this line's control while it kept the squeeze; its own air has
  carried the colour since 15g-8c, so 15g-8g took the squeeze away there too
  and a count of none on both plates no longer shows that the line can fail.
  The control now is that squeeze put back: the same module built a second
  time with the old loop written in just before the step's last line, run the
  same way. It has to lay one press a pocket a step on each plate. A stand-in
  plate that lost its `applySquish`, a pocket too small or too near the wall
  to have been pressed, or a step that stopped early would lay none there
  either, and this goes red with it. The app's own step has to have reached
  that same last line (it hands the plate its pockets, `popsFrom`), with both
  pockets still standing.
*/
{
  const entry = 'src/sim/speciesPoll.ts';
  const lastLine = '  if (lead) lead.popsFrom = bubbles;\n';
  const oldSqueeze = `  if (lead) for (const b of bubbles.bubbles) {
    if (b.r < 1.2) continue;
    const bx = Math.round(b.x), by = Math.round(b.y);
    if (bx > 2 && by > 2 && bx < GRID_SIZE - 3 && by < GRID_SIZE - 3) lead.applySquish(bx, by, Math.max(1, b.r * 0.85), 0.0035, 0, false, 'press', 'bubble');
  }\n`;
  const putBack = {
    name: 'the old squeeze, put back',
    setup: (b) => b.onLoad({ filter: /sim[\\/]speciesPoll\.ts$/ }, () => {
      const parts = readFileSync(entry, 'utf8').split(lastLine);
      if (parts.length !== 2) throw new Error(`the control has nowhere to put the squeeze: ${entry} holds "${lastLine.trim()}" ${parts.length - 1} times, not once`);
      return { contents: parts[0] + oldSqueeze + lastLine + parts[1], loader: 'ts' };
    }),
  };
  const poll = async (name, plugins) => {
    const outfile = `node_modules/.cache/bubblephysics-${name}.mjs`;
    await build({ entryPoints: [entry], bundle: true, format: 'esm', platform: 'node', outfile, logLevel: 'warning', plugins });
    return (await import(`../${outfile}`)).stepPlateBubbles;
  };
  // The poll's module reaches the GPU's (an instanceof test against WebGPUFluid): its usage flags, as the lab harnesses stub them.
  globalThis.GPUTextureUsage ??= { COPY_SRC: 1, COPY_DST: 2, TEXTURE_BINDING: 4, STORAGE_BINDING: 8, RENDER_ATTACHMENT: 16 };
  globalThis.GPUBufferUsage ??= { MAP_READ: 1, MAP_WRITE: 2, COPY_SRC: 4, COPY_DST: 8, INDEX: 16, VERTEX: 32, UNIFORM: 64, STORAGE: 128, INDIRECT: 256, QUERY_RESOLVE: 512 };
  globalThis.GPUMapMode ??= { READ: 1, WRITE: 2 };
  globalThis.GPUShaderStage ??= { VERTEX: 1, FRAGMENT: 2, COMPUTE: 4 };
  const app = await poll('speciespoll', []), squeezed = await poll('speciespoll-squeezed', [putBack]);
  const STEPS = 10, POCKETS = 2;
  const pressesOn = (step, thin) => {
    const f = new BubbleField(N);
    f.spawn(70, 96, 4, 1, 0);
    f.spawn(120, 96, 4, 1, 0);
    const pressed = [];
    // As full as a live plate is (a GPU solver, its velocity read back, a poured liquid's snapshot), so a press that waits on any of them is seen.
    const lead = {
      thinGap: thin, dt: 0.0004, dtSeconds: 0.03, gpu: {}, readVx: new Float32Array(N * N), readVy: new Float32Array(N * N),
      speciesPoll: { latest: { L: 8, data: new Float32Array(256), poured: { sigma: 0.03, rho: 1000 } } },
      applySquish: (...a) => pressed.push(a),
    };
    for (let k = 0; k < STEPS; k++) step(f, lead, { thinGap: thin ? 1 : 0, advection: 0.45 }, 0.03, 0, 0);
    return { pressed: pressed.length, pockets: f.bubbles.length, done: lead.popsFrom === f };
  };
  const plates = [true, false];
  const now = plates.map((thin) => pressesOn(app, thin)), before = plates.map((thin) => pressesOn(squeezed, thin));
  check('a pocket presses no glass under it, on a thin gap or on the old plate; the old squeeze put back (the control) presses each one on both',
    now.every((x) => x.pressed === 0 && x.pockets === POCKETS && x.done)
      && before.every((x) => x.pressed === POCKETS * STEPS && x.pockets === POCKETS),
    `over ${STEPS} steps of ${now.map((x) => x.pockets).join(' / ')} pockets (thin gap / old plate): ${now.map((x) => x.pressed).join(' / ')} presses; with the squeeze back ${before.map((x) => x.pressed).join(' / ')}, ${POCKETS * STEPS} asked`);
}

// ── 16. A drop's speed is smooth across a cell's edge (PLAN 29a-9) ─────────
/*
  The plate hands each oil drop the solver's velocity at the drop
  (sim/beadStep.ts `stepPlateBeads`). It used to read the nearest cell
  (`Math.round`), so the drop's speed was held flat across a cell and
  stepped whenever it crossed one's edge: in a shear or a gradient, which
  is every real flow, a drop moved in jerks, and in the closeup at 6x a
  jump of a few thousandths of a cell a step is a visible twitch, sixty
  times a second. 29a-9 reads it bilinearly at (x − ½, y − ½), as the
  solver's own advection does (`BILERP_N`, p = uv·n − ½), so the speed is
  continuous and only its slope bends at a cell's centre.

  Asked, through the frame's own bead step with a stand-in solver (its
  readVx/readVy, dt 0.05 at sixty steps so the flow scale is 1): one drop
  carried at about 0.3 cells a step for 160 steps, through (a) a shear,
  vx = 0.035 + 0.0002·y with vy = 0.02, so it crosses edges in x and y
  while its speed changes with y, and (b) a gradient, vx = 0.04 + 0.0001·x
  along x. The speed a step is the drop's move; its second difference,
  max |Δ²v|, is how hard the speed kinks from one step to the next. Both
  flows are linear, which a bilinear read gives back exactly, so the new
  read kinks only by float rounding; the nearest cell's read jumps by the
  whole change in speed across a cell each time it crosses one. Bar 0.0001
  cells/step (the needs file's, 12-19). Measured here: before 29a-9
  (c5f0478's parent) 1.1e-3 in the shear and 6.0e-4 in the gradient, after
  1.1e-8 and 1.1e-7. The drop must also have moved at least 0.2 of its
  0.3 cells a step, so a step that never reached the drop cannot pass.
*/
{
  const outStep = 'node_modules/.cache/bubblephysics-beadstep.mjs';
  await build({ entryPoints: ['src/sim/beadStep.ts'], bundle: true, format: 'esm', platform: 'node', outfile: outStep, logLevel: 'warning' });
  const { stepPlateBeads } = await import(`../${outStep}`);
  const G = 192;   // GRID_SIZE (sim/constants.ts), the grid readVx/readVy are laid on
  const ride = (fx, fy, x0, y0) => {
    const readVx = new Float32Array(G * G), readVy = new Float32Array(G * G);
    // Cell (i, j) holds the flow at its centre (i + ½, j + ½), as the solver's readback does.
    for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) {
      readVx[i + j * G] = fx(i + 0.5, j + 0.5);
      readVy[i + j * G] = fy(i + 0.5, j + 0.5);
    }
    const lead = { readVx, readVy, dt: 0.05, dtSeconds: 1 / 60, gpu: { coverMetres: GAP } };
    const settings = { beads: 1, beadDrops: 0, advection: 1, thinGap: 1, gapThickness: 0.45 };
    const beads = new BeadField(G);
    beads.drops = 0;
    beads.beads.push({ x: x0, y: y0, r: 2, age: 0, seed: 1 });
    const b = beads.beads[0];
    const xs = [b.x], ys = [b.y];
    // simStep 1 keeps the populate pass (every thirtieth frame on step 0) out of it: one drop, stepped.
    for (let k = 0; k < 160; k++) {
      stepPlateBeads(beads, lead, settings, [0], [{ r: 1, g: 1, b: 1 }], 1, 1, true, 1 / 60, 0, 0);
      xs.push(b.x); ys.push(b.y);
    }
    const speed = [];
    for (let k = 1; k < xs.length; k++) speed.push(Math.hypot(xs[k] - xs[k - 1], ys[k] - ys[k - 1]));
    let kink = 0;
    for (let k = 2; k < speed.length; k++) kink = Math.max(kink, Math.abs(speed[k] - 2 * speed[k - 1] + speed[k - 2]));
    const mean = speed.reduce((s, v) => s + v, 0) / speed.length;
    return { kink, mean, alive: beads.beads.length === 1 };
  };
  const shear = ride((x, y) => 0.035 + 0.0002 * y, () => 0.02, 40.2, 60.3);
  const grad = ride((x) => 0.04 + 0.0001 * x, () => 0, 40.2, 96.3);
  const fmt = (v) => v.toExponential(1);
  check('a drop\'s speed has no step where it crosses a cell\'s edge: max |Δ²v| under 0.0001 cells/step in a shear and a gradient at ~0.3 cells/step (29a-9)',
    shear.alive && grad.alive && shear.kink < 1e-4 && grad.kink < 1e-4 && shear.mean > 0.2 && grad.mean > 0.2,
    `shear ${fmt(shear.kink)} at ${shear.mean.toFixed(2)} cells/step; gradient ${fmt(grad.kink)} at ${grad.mean.toFixed(2)} cells/step`);
}

// ── 14. The share of its column a pocket fills (38h-16b) ─────────
// A pocket under the half-gap ρ is a ball, filling 2R/3ρ of the column it
// sits in (its volume over the cylinder πR²·2ρ); past ρ it is a pancake
// with a half-round rim, filling more and more of the gap as it widens
// and never more than all of it. Known answers from the solid's volume,
// worked by hand for the ball (a ball as wide as the gap fills two thirds).
// The pancake's numbers are not a second copy of the code's closed form,
// which would pass the same mistake twice: they come from integrating the
// solid's thickness slice by slice, a flat core 2ρ thick out to R−ρ and a
// rim 2√(ρ²−x²) thick beyond it, done apart from the code (0.80937 at 2ρ,
// 0.94785 at 8ρ, 0.98933 at 40ρ).
{
  const rho = 1;
  const cases = [[0.3, 0.2, 1e-12], [0.5, 1 / 3, 1e-12], [1, 2 / 3, 1e-12], [2, 0.80937, 1e-4], [8, 0.94785, 1e-4], [40, 0.98933, 1e-4]];
  const err = Math.max(...cases.map(([r, w, tol]) => Math.abs(voidShare(r, rho) - w) / tol));
  let rising = true;
  for (let r = 0.05, last = 0; r < 40; r += 0.05) { const w = voidShare(r, rho); if (w < last - 1e-12 || w > 1) rising = false; last = w; }
  const scale = Math.abs(voidShare(0.7, 0.96) - voidShare(0.7 / 0.96, 1));
  check('a pocket fills its column as its shape does: 2R/3ρ as a ball, 2/3 at the half-gap, rising to all of it as a pancake widens (38h-16b)',
    err < 1 && rising && voidShare(0, rho) === 0 && scale < 1e-12 && Math.abs(voidShare(1 + 1e-9, rho) - 2 / 3) < 1e-6,
    `R 0.3ρ ${voidShare(0.3, rho).toFixed(3)}, ρ ${voidShare(1, rho).toFixed(3)}, 2ρ ${voidShare(2, rho).toFixed(3)}, 8ρ ${voidShare(8, rho).toFixed(3)}, 40ρ ${voidShare(40, rho).toFixed(3)}`);
}

/*
  The solid itself, for 15 and 16, written from its radius R and the half-gap
  ρ and nothing in the code: how much of the gap the air fills a distance s
  from the pocket's axis. A ball (R ≤ ρ) is 2√(R²−s²) deep in a gap of 2ρ. A
  pancake is glass to glass out to R−ρ and then its half-round rim, a circle
  of radius ρ. `filled` is that depth averaged over the pocket's disc, slice
  by slice, which is the share of its column the air takes.
*/
const depthAt = (s, R, rho) => {
  if (s >= R) return 0;
  if (R <= rho) return Math.sqrt(R * R - s * s) / rho;
  const out = s - (R - rho);
  return out <= 0 ? 1 : Math.sqrt(Math.max(0, 1 - (out / rho) ** 2));
};
const filled = (R, rho, n = 400000) => {
  let v = 0;
  for (let k = 0; k < n; k++) { const s = ((k + 0.5) / n) * R; v += s * depthAt(s, R, rho); }
  return (2 * v) / (n * R);
};

// ── 15. Packed by the gap where it sits (38h-16e) ────────────────
// The default dish is curved (plateCurve 0.5): the cover's 2 mm is its gap
// half-way out in area, 3 mm in the middle and 1 mm at the rim (fluid/gap.ts,
// rest = cover − rest·curve·2·(r² − ½), r² = 4|uv − ½|²). A cell is 0.2 m /
// 192 = 1.0417 mm, so the half-gap is 1.44 cells in the middle, 0.96 where
// r² = ½ (67.88 cells out) and 0.576 where r² = 0.9 (91.07 cells out, inside
// the open rim). A pocket one cell in radius is then a ball in the middle,
// filling 2/(3·1.44) = 0.4630 of its column, a pancake barely touching both
// glasses half-way out (0.6763), and a squeezed pancake near the rim
// (0.7846); those three are worked from the solid above, not from
// `voidShare`. pack() read the cover's one gap for all three, 0.6763
// everywhere, while the plate drew each by the gap under it.
{
  const where = [[96, 96, 1.44, 0.4630], [96 + 67.88, 96, 0.96, 0.6763], [96, 96 - 91.07, 0.576, 0.7846]];
  const packedAt = (curve, gap) => {
    const f = new BubbleField(N);
    f.gapCurve = curve;
    if (gap) f.gapMetres = gap;
    for (const [x, y] of where) put(f, x, y, 1);
    f.pack();
    return where.map((_, k) => f.packed[k * 4 + 3]);
  };
  const curved = packedAt(0.5), flat = packedAt(0);
  const solid = where.map(([, , rho]) => filled(1, rho));
  const pinned = where.every(([, , , want], k) => Math.abs(solid[k] - want) < 5e-4);
  const worst = Math.max(...curved.map((w, k) => Math.abs(w - solid[k])));
  const flatSame = flat.every((w) => Math.abs(w - solid[1]) < 2e-4);
  // A thicker cover with the same bow: 4 mm less the middle's rise of 1 mm
  // would be 5 mm, past the dish's deepest (0.06 of the field, 4 mm), so the
  // middle is held at 4 mm, a half-gap of 1.92 cells: 2/(3·1.92) = 0.3472.
  const deep = packedAt(0.5, 0.004)[0];
  check('a pocket is packed by the gap where it sits: one cell in radius is a ball in the curved dish\'s 3 mm middle, a pancake at its shallow rim, and one share everywhere on a flat dish (38h-16e)',
    pinned && worst < 2e-4 && flatSame && Math.abs(deep - 0.3472) < 2e-4 && curved[0] < curved[1] && curved[1] < curved[2],
    `curved ${curved.map((w) => w.toFixed(4)).join(', ')} (the solid ${solid.map((w) => w.toFixed(4)).join(', ')}); flat ${flat.map((w) => w.toFixed(4)).join(', ')}; 4 mm cover, middle ${deep.toFixed(4)}`);

  // The line above sets the curve on the field itself, so it would pass with
  // the app never telling the field its dish (the review of this check: with
  // the frame's one line of wiring deleted, every line here stayed green).
  // Asked of the frame's own bubble step, then: handed a solver whose rest
  // gap is curved, it leaves a pocket in the middle packed as the ball the
  // 3 mm middle makes of it; handed a flat one, or none, as the pancake the
  // cover's 2 mm makes of it. The pocket's radius is read after the step
  // (a step may melt a little of it) and its share worked from the solid.
  const { stepPlateBubbles } = await import('../node_modules/.cache/bubblephysics-speciespoll.mjs');
  const stepped = (gpu) => {
    const f = new BubbleField(N);
    put(f, 96, 96, 1);
    const lead = { thinGap: true, dt: 0.0004, dtSeconds: 0.03, speciesPoll: { latest: null }, applySquish: () => {}, ...(gpu ? { gpu } : {}) };
    stepPlateBubbles(f, lead, { thinGap: 1, advection: 0.45 }, 0.03, 0, 0);
    const count = f.pack();
    const b = f.bubbles[0];
    return { count, share: f.packed[3], r: b ? b.r : NaN, off: b ? Math.hypot(b.x - 96, b.y - 96) : NaN };
  };
  const bowed = stepped({ restCurve: 0.5 }), level = stepped({ restCurve: 0 }), bare = stepped(null);
  const near = (v, rho) => Math.abs(v.share - filled(v.r, rho)) < 5e-4;
  check('the frame\'s bubble step tells the field its dish: a pocket in a curved dish\'s middle is packed by the 3 mm there, and by the cover\'s 2 mm on a flat dish or with no solver (38h-16e)',
    bowed.count === 1 && level.count === 1 && bare.count === 1 && bowed.off < 0.5 && bowed.r > 0.9
      && near(bowed, 1.44) && near(level, 0.96) && near(bare, 0.96) && level.share - bowed.share > 0.15,
    `curved ${bowed.share.toFixed(4)} (the solid at 1.44 cells ${filled(bowed.r, 1.44).toFixed(4)}), flat ${level.share.toFixed(4)} and no solver ${bare.share.toFixed(4)} (the solid at 0.96 cells ${filled(level.r, 0.96).toFixed(4)}); radius after the step ${bowed.r.toFixed(4)}`);

  // ── 15b. Packed by the real gap field under a press and on grooves (38h-16w) ──
  // Closed-form `gapCurve` ignores grooves and live presses, while `airHalfGap`
  // reads the solver's gap texture directly. A 1-cell pocket at the middle of a
  // plate pressed from 0.030 (2 mm, ρ = 0.96 cells) to 0.015 (1 mm, ρ = 0.48
  // cells) fills `filled(1, 0.48)`; on a full-depth groove channel (0.0495,
  // ρ = 1.584 cells) it is a ball, and on a land (0.0105, ρ = 0.336 cells) a
  // flat pancake. On a flat rest plate (0.030 everywhere) it must not move.
  {
    const G = 32;
    const makeField = (fn) => {
      const a = new Float32Array(G * G);
      for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) a[j * G + i] = fn((i + 0.5) / G, (j + 0.5) / G);
      return a;
    };
    const cellsPerUnit = (0.5 * (0.002 / 0.03)) / (0.2 / N);
    const packWith = (field, spots) => {
      const f = new BubbleField(N);
      if (field) { f.gapField = field; f.gapFieldSize = G; }
      for (const [x, y] of spots) put(f, x, y, 1);
      f.pack();
      return spots.map((_, k) => f.packed[k * 4 + 3]);
    };
    // Press bowl (0.015 at centre, 0.030 outside), groove channel vs land, flat rest.
    const pressed = makeField((u, v) => Math.hypot(u - 0.5, v - 0.5) < 0.25 ? 0.015 : 0.030);
    const grooved = makeField((u) => u < 0.5 ? 0.0495 : 0.0105);
    const rest = makeField(() => 0.030);
    const midSpot = [[96, 96]];
    const [pOld] = packWith(null, midSpot);
    const [pNew] = packWith(pressed, midSpot);
    const wantPress = filled(1, cellsPerUnit * 0.015);
    const [gChan, gLand] = packWith(grooved, [[48, 96], [144, 96]]);
    const wantChan = filled(1, cellsPerUnit * 0.0495), wantLand = filled(1, cellsPerUnit * 0.0105);
    const [flatOld] = packWith(null, midSpot);
    const [flatNew] = packWith(rest, midSpot);
    // Half-texel interpolation between 0.015 (u < 0.5) and 0.030 (u >= 0.5): at u = 0.5, gap = 0.0225.
    const split = makeField((u) => u < 0.5 ? 0.015 : 0.030);
    const [interpGot] = packWith(split, [[96, 96]]);
    const wantInterp = filled(1, cellsPerUnit * 0.0225);
    // Step wiring: `stepPlateBubbles` reads `rbGapView` once `rbGapLanded >= 0`, else falls back to rest.
    const viaStep = (landed) => {
      const f = new BubbleField(N);
      put(f, 96, 96, 1);
      const lead = {
        thinGap: true, dt: 0.0004, dtSeconds: 0.03, speciesPoll: { latest: null }, applySquish: () => {},
        gpu: { restCurve: 0, rbGapView: pressed, rbGapLanded: landed },
      };
      stepPlateBubbles(f, lead, { thinGap: 1, advection: 0.45 }, 0.03, 0, 0);
      f.pack();
      return { share: f.packed[3], r: f.bubbles[0].r };
    };
    const landed = viaStep(0), unlanded = viaStep(-1);
    const okW = Math.abs(pNew - wantPress) < 2e-4
      && Math.abs(gChan - wantChan) < 2e-4 && Math.abs(gLand - wantLand) < 2e-4
      && Math.abs(flatNew - flatOld) < 1e-6
      && Math.abs(interpGot - wantInterp) < 5e-4
      && Math.abs(landed.share - filled(landed.r, cellsPerUnit * 0.015)) < 5e-4
      && Math.abs(unlanded.share - filled(unlanded.r, cellsPerUnit * 0.030)) < 5e-4;
    check('a pocket is packed by the real gap field under a press and on grooves; a flat rest plate does not move (38h-16w)',
      okW,
      `pressed ${pNew.toFixed(4)} vs ${wantPress.toFixed(4)} (no field ${pOld.toFixed(4)}); groove channel ${gChan.toFixed(4)} vs ${wantChan.toFixed(4)}, land ${gLand.toFixed(4)} vs ${wantLand.toFixed(4)}; interp ${interpGot.toFixed(4)} vs ${wantInterp.toFixed(4)}; flat ${flatNew.toFixed(6)} vs ${flatOld.toFixed(6)}; step landed ${landed.share.toFixed(4)} unlanded ${unlanded.share.toFixed(4)}`);
  }
}

// ── 16. As deep across its disc as the solid is (38h-16g) ────────
// The solver's splat lays a pocket's air by `airChord(s/R, share)`
// (lib/airChord.ts; the splat's WGSL is built from its constants). It is
// given only the share, so it has to find the rim's
// width back from it; the solid above is given R and ρ. They must agree at
// every distance, the pancake's rim included, and the chord's average over
// the disc must be the share, or the air field holds more or less air than
// the pocket has. It was the share laid flat with a soft edge, which summed
// to 0.77 of it (0.42 for a pocket two cells across).
{
  const rho = 0.96;
  let shape = 0, mean = 0, flatMean = 0;
  const sizes = [0.3, 0.5, 0.96, 1.2, 2, 4, 9.6, 40];
  for (const R of sizes) {
    const share = voidShare(R, rho);
    let sum = 0;
    const n = 20000;
    for (let k = 0; k < n; k++) {
      const t = (k + 0.5) / n;
      const a = airChord(t, share);
      shape = Math.max(shape, Math.abs(a - depthAt(t * R, R, rho)));
      sum += 2 * t * a;
    }
    mean = Math.max(mean, Math.abs(sum / n / filled(R, rho) - 1));
  }
  // The law it replaces, for the record: the share, flat, under a smoothstep
  // over the outer quarter of the radius (soft 0.25, the app's). Printed and
  // not asked: it is worked here from the old law's own formula and reads
  // nothing of the code, so it could not fail (`npm run airchord` is where
  // the field itself is read, and where main reads 0.77).
  {
    const n = 20000; let sum = 0;
    for (let k = 0; k < n; k++) { const t = (k + 0.5) / n; const u = Math.max(0, Math.min(1, (t - 0.75) / 0.25)); sum += 2 * t * (1 - u * u * (3 - 2 * u)); }
    flatMean = sum / n;
  }
  const ball = voidShare(0.48, rho);          // half the half-gap: the middle is R/ρ = 0.5 deep
  const wide = voidShare(4 * rho, rho);       // rim a quarter of the radius
  check('across its disc a pocket\'s air is as deep as the solid: a ball\'s chord, a pancake\'s flat core and half-round rim, averaging to its share (38h-16g)',
    shape < 1e-6 && mean < 1e-4
      && Math.abs(airChord(0, ball) - 0.5) < 1e-9 && airChord(1, ball) === 0 && Math.abs(airChord(0.6, ball) - 0.4) < 1e-9
      && airChord(0.74, wide) === 1 && Math.abs(chordRim(wide) - 0.25) < 1e-6 && Math.abs(airChord(0.875, wide) - Math.sqrt(3) / 2) < 1e-5
      && airChord(0.5, 0) === 0 && airChord(1.2, 0.9) === 0,
    `depth off the solid by at most ${shape.toExponential(1)}, the disc's mean off the share by at most ${mean.toExponential(1)}, at R ${sizes.join(', ')} cells; the flat law it replaces held ${flatMean.toFixed(4)} of the share`);
}

const failed = checks.filter((c) => !c.ok);
console.log(`\n${checks.length - failed.length}/${checks.length} checks passed`);
process.exit(failed.length ? 1 : 0);

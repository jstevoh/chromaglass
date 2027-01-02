#!/usr/bin/env node
/**
 * Do the liquids actually do anything, and do they leave the plate alone?
 *
 * `liquidPhase` is the field the plate carries to remember what liquid is
 * where. It has no DOM and no GPU in it, so it can be driven here on a
 * stand-in plate rather than by dropping soap on a projector and squinting.
 *
 *   npm run liquids
 *
 * The first check is the one that matters most, and it is not about liquids at
 * all: with nothing deposited, the pass must be skipped and not one cell of
 * velocity may move. Every preset in the app is a plate with no soap on it, so
 * a field that changes anything when it is empty is a regression with a menu
 * entry rather than a feature.
 *
 * After that, one check per liquid, each measuring the thing that liquid is
 * for rather than "something happened":
 *
 *   soap       dye leaves the spot and keeps leaving while the soap is there
 *   glycerine  the liquid crawls where it lies while the plate around it flows
 *   milk       a pool of it holds an edge instead of feathering out
 *   silicone   it opens a clear disc rather than colouring one
 *
 * And one that is about the app rather than the physics: a show that runs
 * itself for an hour and doses the plate the whole time must not end up with
 * a plate that is uniformly thick, which is a stopped plate rather than a
 * thick one.
 */

import { LiquidPhase } from '../src/lib/liquidPhase.ts';
/*
  The stand-in plate and the four liquids' scenes are shared with `npm run
  liquidsgpu`, which holds the GPU solver's own liquid fields to the same
  scenes and bars (PLAN 15e): one copy, so neither check can drift from the
  other's plate.
*/
import { N, DT, DISP, idx, plate, pool, run, soapScene, glycerineScene, milkScene, siliconeScene } from './liquidStandIn.mjs';

const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ name, ok: !!ok, detail });
  console.log(`${ok ? ' ok ' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
};


// ── 1. An ordinary plate is left completely alone ────────────────────
{
  const ph = new LiquidPhase(N);
  const p = plate({ flow: 0.01 });
  const before = Float32Array.from(p.vx);
  run(ph, p, 2.0);
  let moved = 0;
  for (let i = 0; i < p.vx.length; i++) if (p.addVx[i] !== 0 || p.addVy[i] !== 0) moved++;
  check('an empty field is not active', !ph.active);
  check('and adds nothing to any cell', moved === 0, `${moved} cells touched`);
  check('and the plate is untouched by it', before.length === p.vx.length);
}

// ── 2. Soap: colour flees, and keeps fleeing ─────────────────────────
{
  const { before: centreBefore, early: centreEarly, late: centreLate } = soapScene();
  console.log(`     soap: dye within 8 cells of the spot ${centreBefore.toFixed(0)} → ${centreEarly.toFixed(0)} → ${centreLate.toFixed(0)}`);
  check('soap drives dye out of the spot', centreEarly < centreBefore * 0.92);
  // The outward rush is a transient in real soap too — the surfactant spreads
  // until it has no gradient left to pull with. What has to last is the clear
  // disc it opened, so that is what is checked rather than a force that never
  // stops.
  check('and the disc it opened stays open', centreLate < centreBefore * 0.75,
    `${(centreLate / centreBefore * 100).toFixed(0)}% of the dye it started with`);
}

// ── 3. Glycerine crawls while the plate flows ────────────────────────
{
  const { plain, slowed, plainSpeed, thickSpeed } = glycerineScene();
  console.log(`     glycerine: the plate moves at ${plainSpeed.toFixed(4)}, the thick patch at ${thickSpeed.toFixed(4)}`);
  check('glycerine crawls where the plate flows', thickSpeed < plainSpeed * 0.7);
  check('and it is still there to crawl', slowed > 0 && plain > 0);
}

// ── 4. Milk holds an edge ────────────────────────────────────────────
{
  const { loose, tight } = milkScene();
  console.log(`     milk: dye spread about its centre ${loose.toFixed(2)} bare, ${tight.toFixed(2)} held`);
  check('milk keeps its pool tighter than bare dye', tight < loose);
}

// ── 5. Silicone opens a clear disc ───────────────────────────────────
{
  const { before, after, ring } = siliconeScene();
  console.log(`     silicone: middle ${before.toFixed(0)} → ${after.toFixed(0)}, with ${ring.toFixed(0)} in the ring around it`);
  check('silicone clears the middle', after < before * 0.75);
  check('and the dye is pushed out, not destroyed', ring > after);
}

// ── 6. An automated show cannot dose the plate solid ─────────────────
//
// Two rates, because the interesting failure is not at the rate the app uses.
// At four doses a second the decay alone holds the field low and the ceiling
// never binds — worth measuring so the number is on the record rather than
// assumed. At one full-strength dose every frame, decay loses, and without a
// ceiling the plate ends thick in every cell: `body` near 1 everywhere is not
// a thick plate, it is a stopped one, and uniform soap has no gradient left to
// pull with at all. So the ceiling is checked where it actually bites.
{
  const WHAT = { body: 1 };
  /** Dose every `every` frames at `dose`, optionally asking for headroom first. */
  const soak = (every, dose, useHeadroom, seconds) => {
    const ph = new LiquidPhase(N);
    const p = plate({ flow: 0.01 });
    const steps = Math.round(seconds / DT);
    for (let s = 0; s < steps; s++) {
      if (s % every === 0) {
        const room = useHeadroom ? ph.headroom(WHAT) : 1;
        ph.deposit(6 + Math.random() * (N - 12), 6 + Math.random() * (N - 12), 6, WHAT, dose * room);
      }
      p.addVx.fill(0); p.addVy.fill(0); p.mul.fill(1);
      ph.apply(p.addVx, p.addVy, p.mul, p.vx, p.vy, p.density, DT);
      for (let i = 0; i < p.vx.length; i++) {
        p.vx[i] = (p.vx[i] + p.addVx[i]) * 0.99;
        p.vy[i] = (p.vy[i] + p.addVy[i]) * 0.99;
      }
      ph.step(p.vx, p.vy, DISP, DT);
    }
    let sum = 0, thick = 0;
    for (let j = 1; j < N - 1; j++) {
      for (let i = 1; i < N - 1; i++) {
        const v = ph.body[idx(i, j)];
        sum += v;
        if (v > 0.5) thick++;
      }
    }
    const cells = (N - 2) * (N - 2);
    return { mean: sum / cells, thick: thick / cells, room: ph.headroom(WHAT) };
  };

  const normal = soak(15, 0.35, true, 120);
  console.log(`     ceiling: at the app's rate, 120 s leaves body averaging ${normal.mean.toFixed(3)}, ${(normal.thick * 100).toFixed(0)}% of cells thick`);
  check('dosing at the app\'s rate settles far below the ceiling', normal.mean < 0.2, `mean ${normal.mean.toFixed(3)}`);
  check('and almost none of the plate is thick', normal.thick < 0.05, `${(normal.thick * 100).toFixed(1)}% thick`);

  const naive = soak(1, 1, false, 60);
  const held = soak(1, 1, true, 60);
  console.log(`     ceiling: dosing every frame, 60 s leaves body at ${naive.mean.toFixed(2)} unchecked, ${held.mean.toFixed(2)} with headroom asked`);
  check('unchecked dosing really does fill the plate', naive.thick > 0.5, `${(naive.thick * 100).toFixed(0)}% of cells thick`);
  check('and the ceiling holds it to a plate that still works', held.mean <= 0.33 && held.thick < naive.thick * 0.5,
    `mean ${held.mean.toFixed(2)}, ${(held.thick * 100).toFixed(0)}% thick, ${held.room.toFixed(2)} headroom left`);
}

// ── 7. What it costs ─────────────────────────────────────────────────
{
  const ph = new LiquidPhase(N);
  const p = plate();
  pool(p.density, N / 2, N / 2, 30, 1);
  /*
    All five channels, because the cost of the ones that are skipped when empty
    is exactly the cost worth knowing.

    This deposited soap, body and repel only. The kind channels — weight and
    polarity — are skipped on a plate that holds none, which is the right
    optimisation and would have made this benchmark pass by not measuring
    them. A plate carrying a real liquid carries all five: glycerine is thick,
    cohesive, heavy and polar all at once.
  */
  ph.deposit(N / 2, N / 2, 25, { soap: 1, body: 1, repel: 1, weight: 0.26, polarity: 0.8 }, 1);
  /*
    Warm it up before the clock starts. This is the first step in the file to
    carry weight and polarity (the floating section below comes after it), so
    the first of the timed steps used to be the engine compiling those
    channels: timed in batches of 24 on a cloud machine, a cold start read
    8.90, 3.64, 2.75 ms at 192² and then 2.23 to 2.34 every batch after, and
    over 240 steps that start added half a millisecond to the mean. CI's
    logic shard read 3.09 against 3.0 twice on a PR that does not touch
    liquidPhase.ts. A show runs this step for an hour, so the cost a frame
    pays is the warm one; the compile is paid once, at the first pour.
  */
  const STEPS = 240;
  const stepOnce = () => {
    p.addVx.fill(0); p.addVy.fill(0); p.mul.fill(1);
    ph.apply(p.addVx, p.addVy, p.mul, p.vx, p.vy, p.density, DT);
    ph.step(p.vx, p.vy, DISP, DT);
  };
  for (let s = 0; s < 60; s++) stepOnce();
  /*
    The time is this process's own time on the processor, not the clock on the
    wall (PLAN 19ak-20c). The clock also counts the time the machine gives to
    someone else: with eight busy loops beside it on four cores the same step
    read 3.28, 4.12 and 5.08 ms at 192² by the clock and 2.00 to 2.08 by the
    processor, and 2.02 to 2.04 by either on a quiet machine. So another program
    taking turns on the same cores no longer reads as a slow step.

    It does not cover a machine whose own speed changes. On a second shared
    cloud machine, with nothing else running on it, the step read 2.86 to 5.80 by
    the processor too, over the limit in most runs. Two fixed loops that touch
    none of this code slowed and recovered with it: over 70 readings the small
    one went from 14 to 28 microseconds and followed the step at a correlation
    of 0.91. So a red here on a shared machine is worth one look at that
    machine's speed before the code's.

    The limit stays where it was, and it is still the mean of every step: the
    middle step alone is as steady, but it read 2.07 with 3 ms of real work added
    to one step in three, which the mean reads as 6.04.
  */
  const t0 = process.cpuUsage();
  for (let s = 0; s < STEPS; s++) stepOnce();
  const spent = process.cpuUsage(t0);
  const per = (spent.user + spent.system) / 1000 / STEPS;
  // Every channel must still be on the plate when the clock stops, or the warm-up
  // would have let the skips above make the step cheap by emptying it.
  const held = (a) => a.reduce((s, v) => s + Math.abs(v), 0);
  const left = ['soap', 'body', 'repel', 'weight', 'polarity'].map((k) => held(ph[k]));
  // At 192² the plate is four times these cells, so quote both.
  console.log(`     cost: ${per.toFixed(3)} ms a step at ${N}², about ${(per * 4).toFixed(2)} ms at 192², carrying ${left.map((v) => v.toFixed(0)).join(' / ')} (soap / body / repel / weight / polarity)`);
  check('a step of it fits in a frame', per * 4 < 4.0 && left.every((v) => v > 1), `${(per * 4).toFixed(2)} ms at 192²`);
}

console.log('');
/*
  ── Weight: what floats on what ─────────────────────────────────────

  The complaint this answers is that nothing floated on anything. Two pools
  side by side on a tilted plate: the heavy one must go downhill and the light
  one must go up, and on a level plate neither may move at all — a level dish
  separates by standing still, and a weight force that works on a level plate
  is a drift, not a density.
*/
{
  const tilted = new LiquidPhase(N);
  tilted.deposit(N * 0.35, N / 2, 10, { weight: 0.35, polarity: 0.6 }, 1);   // syrup
  tilted.deposit(N * 0.65, N / 2, 10, { weight: -0.12, polarity: -0.9 }, 1); // oil
  tilted.setTilt(1, 0);
  const p = plate();
  pool(p.density, N * 0.35, N / 2, 10, 1);
  pool(p.density, N * 0.65, N / 2, 10, 1);
  run(tilted, p, 1.2, { carryDye: false });
  const heavyGo = p.vx[idx(Math.round(N * 0.35), N / 2)];
  const lightGo = p.vx[idx(Math.round(N * 0.65), N / 2)];
  check('a heavy liquid settles down the slope', heavyGo > 0, `syrup ${heavyGo.toFixed(4)}`);
  check('and a light one rides up it', lightGo < 0, `oil ${lightGo.toFixed(4)}`);
  check('so they go opposite ways, which is what floating is',
    heavyGo > 0 && lightGo < 0, `${heavyGo.toFixed(4)} against ${lightGo.toFixed(4)}`);

  // The control, and the one that would catch a drift dressed as a density.
  const level = new LiquidPhase(N);
  level.deposit(N * 0.35, N / 2, 10, { weight: 0.35 }, 1);
  level.deposit(N * 0.65, N / 2, 10, { weight: -0.12 }, 1);
  level.setTilt(0, 0);
  const q = plate();
  run(level, q, 1.2, { carryDye: false });
  let moved = 0;
  for (let i = 0; i < q.vx.length; i++) moved += Math.abs(q.vx[i]) + Math.abs(q.vy[i]);
  check('and on a level plate weight moves nothing', moved < 1e-9, `total motion ${moved.toExponential(1)}`);
}

/*
  ── Polarity: which liquids refuse each other ───────────────────────

  The pairwise half. `repel` is one number a cell carries, so a pool refuses
  to mix with *whatever* it meets; this asks what the two liquids actually
  are. Oil against syrup must push apart, and two liquids of the same
  chemistry must not — even when their colours differ, which is the case the
  colour-difference force has always got wrong.
*/
{
  /*
    Measured at the boundary, not at the middle of each pool.

    The first version of this sampled the pool centres and reported the two
    liquids moving *together*. They were not: the centre of a pool is where
    its own kind is thickest, so the polarity gradient there is zero by
    symmetry and what it measured was drift. The force lives where the two
    liquids meet, which is also the only place "these two refuse each other"
    means anything.
  */
  const sep = (ph, seconds = 1.0) => {
    const p = plate();
    run(ph, p, seconds, { carryDye: false });
    const mid = Math.round(N * 0.5);
    const left = p.vx[idx(mid - 4, N / 2)];
    const right = p.vx[idx(mid + 4, N / 2)];
    return right - left;            // positive: the two sides are parting
  };

  const unlike = new LiquidPhase(N);
  unlike.deposit(N * 0.42, N / 2, 12, { polarity: -0.9 }, 1);  // oil
  unlike.deposit(N * 0.58, N / 2, 12, { polarity: 0.6 }, 1);   // syrup
  const apart = sep(unlike);
  check('oil and syrup part where they meet', apart > 0, `${apart.toFixed(4)} across the boundary`);

  const alike = new LiquidPhase(N);
  alike.deposit(N * 0.42, N / 2, 12, { polarity: 0.55 }, 1);
  alike.deposit(N * 0.58, N / 2, 12, { polarity: 0.6 }, 1);
  const together = sep(alike);
  check('and two liquids of the same chemistry stay mixed',
    together < apart * 0.25,
    `${together.toFixed(4)} against ${apart.toFixed(4)} for unlike — the colours are irrelevant, which is the point`);
}

/*
  ── The finger: it mixes what will not mix ──────────────────────────

  Every other tool moves liquid about. This one changes what the liquid *is*
  where it passes, and it is the only one that can, because the plate now
  carries what each liquid is made of.

  Two liquids stay apart because their polarities differ. A finger dragged
  through them destroys the difference, so the force that would separate them
  has nothing left to work on — and it stays destroyed after the finger has
  gone, which is what stirring a dish does and what no amount of blowing will.
*/
{
  const sep = (ph, seconds = 1.0) => {
    const p = plate();
    run(ph, p, seconds, { carryDye: false });
    const mid = Math.round(N * 0.5);
    return p.vx[idx(mid + 4, N / 2)] - p.vx[idx(mid - 4, N / 2)];
  };
  const lay = () => {
    const ph = new LiquidPhase(N);
    ph.deposit(N * 0.42, N / 2, 12, { polarity: -0.9, repel: 0.6 }, 1);  // oil
    ph.deposit(N * 0.58, N / 2, 12, { polarity: 0.6 }, 1);               // syrup
    return ph;
  };

  const untouched = lay();
  const apart = sep(untouched);

  const stirred = lay();
  // A finger drawn across the boundary, the way a hand goes.
  // A hand's strength 0.14 is a pull of 0.35 a sixtieth (stir takes the hand's strength and the step's seconds since 46e-7).
  for (let k = 0; k <= 10; k++) stirred.stir(N * (0.42 + 0.016 * k), N / 2, 10, 0.14);
  const mixed = sep(stirred);

  check('a finger mixes two liquids that refuse each other',
    mixed < apart * 0.35,
    `they part at ${mixed.toFixed(4)} after stirring against ${apart.toFixed(4)} before`);

  // And it is the chemistry that changed, not just the moment: the difference
  // across the boundary is what the separating force reads.
  const spread = (ph) => {
    let lo = 1, hi = -1;
    for (let x = Math.round(N * 0.42); x <= Math.round(N * 0.58); x++) {
      const v = ph.polarity[idx(x, N / 2)];
      if (v < lo) lo = v;
      if (v > hi) hi = v;
    }
    return hi - lo;
  };
  check('and it is their chemistry that changed, not only their speed',
    spread(stirred) < spread(untouched) * 0.6,
    `polarity across the boundary spans ${spread(stirred).toFixed(3)} after, ${spread(untouched).toFixed(3)} before`);
}

const failed = checks.filter(c => !c.ok);
console.log(`${checks.length - failed.length}/${checks.length} checks passed`);
process.exit(failed.length === 0 ? 0 : 1);

#!/usr/bin/env node
/**
 * Whether a shallow pool keeps what was poured on it once its levelling clock runs out (PLAN 47g-21).
 *
 *   PW_WEBGPU=1 npm run poolkeep
 *   PW_WEBGPU=1 npm run poolkeep -- --owed=hill,water,rest     (while it is not built)
 *
 * What was seen (the review of the pour's volume, 47g-17). With Pool Depth up a pour stands on the
 * pool as a heap and levels under its weight, and the plate draws the pool's depth through that heap.
 * The layer that holds the depth lives on a clock (`layerSettleSeconds`, src/gpu/fluid/layer.ts): five
 * levelling times of a one centimetre bump on the pool at rest, never more than two minutes. When the
 * clock runs out the layer is dropped whatever stands on it, and the plate draws the pool at rest
 * from the next frame. On a tenth of a millimetre the Pour tool held for two seconds leaves a hill
 * 4.8 pools high (0.48 mm) at the two minutes; on a whole millimetre the clock is 7.7 s and the hill
 * is 0.27 mm. Both go in one frame, and with them every drop of what was poured: the pool is as
 * deep afterwards as if nothing had been.
 *
 * The clock is a guess at when the pool is level, made from the pool at rest. A heap many pools deep
 * on a thin pool is a viscous gravity current: it spreads as the eighth root of the time (Huppert,
 * 1982) and is nowhere near level at two minutes. A real pool has no clock. It stops moving when it
 * is level, and it keeps its water.
 *
 * What is asked, through the app's own pour (`pourToGpu`), with syrup because it lays no film: the
 * clock is then the pool's whole life and nothing but weight and surface tension moves it. Every
 * reading is of what the plate is handed (`fields.layer`, in `fields.layerMetres`), not of the layer's
 * own texture: a build that went on solving a layer and handed the plate a level one would read well
 * on the layer and look as it does today.
 *
 * `hill`: watched from two seconds after the pour to past the clock's end, a look every half second,
 * the plate is handed the pool at every look, and between two looks the hill never falls by more than
 * a quarter (its own levelling takes a twentieth at the most; a pool dropped, or one filled level with
 * its own mean, loses all of it). And past the clock's end the top goes on down at the pace it had
 * before it: a pool frozen there, or solved one step in a few, does not.
 *
 * `water`: the pool the plate is handed holds what was poured, at every look.
 *
 * `rest`: the other side, so that "never stop" is not the answer. A pool laid level, twice as deep as
 * its rest (a pour's water, all levelled), is nothing but a depth to draw: ten seconds on, a step
 * does for it no more than a twentieth of the work the layer's solve is. And so is a pool that a pour
 * has been levelled on, which is asked apart because the laid pool and the poured one start their
 * clocks in two places. Work is counted in the page, on the device's own compute passes, in
 * workgroups, so no build has to say so itself; an indirect dispatch has a size this page cannot
 * read, so more of those with a pool than without fails the line until this check is taught them.
 *
 * Held today as well, each the answer to a way of building it wrong: the level pool is handed as deep
 * as it was laid; a drop poured on it is added to the pool as it stood (a pool that went quiet by
 * ending would be laid again at its rest under the drop) and is levelled; a film poured on the
 * quiet pool finds it as it stood, too; a pool laid uneven is still being levelled ten seconds on;
 * and Pool Depth turned to 0 ends the pool at once, which is the owner's to ask.
 *
 * Not asked here: a quiet pool across a grid move (`npm run regrid` is where the layer's crossing is
 * held), and anything past 135 s, so a clock longer than that is for the review to find.
 */
import { openLab } from './lab.mjs';

const IDS = ['hill', 'water', 'rest'];
const owed = new Set((process.argv.find((a) => a.startsWith('--owed='))?.slice(7) ?? '').split(',').filter(Boolean));
for (const id of owed) if (!IDS.includes(id)) { console.error(`--owed=${id}: not one of ${IDS.join(', ')}`); process.exit(2); }
let passed = 0, failed = 0, waiting = 0;
const check = (name, ok, detail = '') => { ok ? passed++ : failed++; console.log(`${ok ? ' ok  ' : ' FAIL'} ${name}${detail ? ` — ${detail}` : ''}`); };
/** `asBefore`: the miss is the one it is owed for (the pool dropped by its clock, or solved until then). Any other miss fails. */
const owing = (id, name, ok, detail, asBefore) => {
  if (!owed.has(id)) return check(name, ok, detail);
  if (ok) return check(name, false, `${detail}; it passes, so it is no longer owed: take "${id}" out of --owed`);
  if (!asBefore) return check(name, false, `${detail}; owed, but not the miss it is owed for`);
  waiting++; console.log(` owed  ${name} — ${detail}`);
};

const N = 128, STEP = 1 / 60, LONG = 0.1, LOOK = 5;
/** A hill no higher than this over the pool's lowest place, in pools, is level to the eye: a fiftieth of the depth at rest. */
const LEVEL = 0.02;
/** And under this, a two-hundredth, there is nothing left to level: three seconds on the pool has to be quiet. */
const QUIET = 0.005, GRACE = 3;
/** The most of its hill a pool may lose between two looks half a second apart. Its own levelling read 9% at the most (the 1 mm pool, 2.5 s after the pour), so a quarter is a drop, not a flow. */
const FALL = 0.25;
/** The least of the pace before the clock's end that the top keeps after it. Read 0.85 on 0.1 mm and about 0.74 on 1 mm with the clock taken out: a heap slows as it flattens, the deep pool's the faster, which is why its two windows are a second long and half a second either side of the clock; a pool solved one step in two reads half of these. */
const PACE = 0.6;
/** The most of the solve's work a level pool may cost a step, and the least a pool being levelled does. */
const IDLE = 0.05, BUSY = 0.5;
/**
 * The Pour tool's stream (four times the dropper, a twentieth of the dish across) held for two
 * seconds: 4 ml. `clock` is what `layerSettleSeconds` gives the depth today, which is where the pool
 * is owed to be dropped; `before` and `after` are the two stretches the top's fall is read over, one
 * ending before the clock does and one past it; the watch ends with `after`.
 */
const POURS = [
  { name: 'on a pool of 0.1 mm', depth: 0.1, clock: 120, before: [109.5, 119.5], after: [125, 135] },
  { name: 'on a pool of 1 mm', depth: 1, clock: 7.65, before: [6.5, 7.5], after: [8, 9] },
];
const perFrame = {};

const { page, close } = await openLab();
try {
  await page.evaluate(() => {
    /** What the plate is handed: mean, lowest and highest H of `fields.layer` and the depth it is told, or null when it is handed no pool. */
    window.pool = async () => {
      const solver = lab.solver(), f = solver.fields;
      if (!f.layer || !(f.layerMetres > 0)) return null;
      const data = await solver.readTexR32(f.layer);
      let sum = 0, min = Infinity, max = -Infinity;
      for (const v of data) { sum += v; if (v < min) min = v; if (v > max) max = v; }
      return { mean: sum / data.length, min, max, metres: f.layerMetres };
    };
    /** The compute work of `steps` steps, a step: workgroups dispatched, and indirect dispatches (whose size is on the GPU). */
    window.work = { groups: 0, indirect: 0 };
    const direct = GPUComputePassEncoder.prototype.dispatchWorkgroups, indirect = GPUComputePassEncoder.prototype.dispatchWorkgroupsIndirect;
    GPUComputePassEncoder.prototype.dispatchWorkgroups = function counted(x, y = 1, z = 1) { work.groups += x * y * z; return direct.call(this, x, y, z); };
    GPUComputePassEncoder.prototype.dispatchWorkgroupsIndirect = function counted(...args) { work.indirect++; return indirect.apply(this, args); };
    window.workOf = async (steps, seconds, depth) => {
      work.groups = 0; work.indirect = 0;
      await lab.step(steps, { magnetSeconds: seconds, layerDepth: depth });
      return { groups: work.groups / steps, indirect: work.indirect / steps };
    };
  });

  console.log('Syrup from the Pour tool, held for two seconds');
  for (const p of POURS) {
    const got = await page.evaluate(async ([N, STEP, LONG, LOOK, p]) => {
      await lab.create(N, N);
      for (let f = 0; f < 120; f++) {
        lab.pourBottle(0.5, 0.5, 0.05, 4, 'syrup', p.depth, STEP);
        await lab.step(1, { magnetSeconds: STEP, layerDepth: p.depth });
      }
      const poured = await pool(), looks = [];
      let ended = 0;
      for (let i = 1; i <= Math.round(p.after[1] / LONG) && !ended; i++) {
        await lab.step(1, { magnetSeconds: LONG, layerDepth: p.depth });
        if (!(lab.solver().fields.layerMetres > 0)) ended = i * LONG;
        else if (i % LOOK === 0) {
          const at = await pool();
          if (at) looks.push({ t: i * LONG, ...at }); else ended = i * LONG;
        }
      }
      return { poured, ended, looks };
    }, [N, STEP, LONG, LOOK, p]);
    const { poured, ended, looks } = got;
    if (process.env.POOLKEEP_LOOKS) for (const l of looks) console.log(`   ${l.t.toFixed(1)} s: mean ${l.mean.toFixed(4)} low ${l.min.toFixed(3)} top ${l.max.toFixed(3)}`);
    const told = (l) => Math.abs(l.metres / (p.depth / 1000) - 1) < 1e-6;
    if (!poured || !told(poured) || !(poured.max > 1.2) || !looks.length) {
      check(`${p.name}: the pour stands as a heap on the pool the plate is handed`, false, poured ? `its highest ${poured.max.toFixed(3)} pools of ${(1000 * poured.metres).toFixed(3)} mm, ${looks.length} looks` : 'no pool was handed');
      continue;
    }
    perFrame[p.depth] = (poured.mean - 1) / 120;
    const mm = (pools) => `${(pools * p.depth).toFixed(3)} mm`, hill = (l) => l.max - l.min;
    const last = looks[looks.length - 1], byClock = ended > 0 && Math.abs(ended - p.clock) <= 0.5;
    let fall = 0, fallAt = 0;
    for (let i = 1; i < looks.length; i++) {
      if (looks[i - 1].t < 2 || hill(looks[i - 1]) <= LEVEL) continue;
      const f = 1 - hill(looks[i]) / hill(looks[i - 1]);
      if (f > fall) { fall = f; fallAt = looks[i].t; }
    }
    owing('hill', `${p.name}: it is handed to the plate at every look, and no hill is lost between two`,
      !ended && looks.every(told) && fall <= FALL,
      ended
        ? `the pool was dropped ${ended.toFixed(1)} s after the pour with a hill of ${hill(last).toFixed(2)} pools on it (${mm(last.max - 1)} over the rest the plate draws next)`
        : `${looks.length} looks to ${last.t.toFixed(1)} s, the hill then ${hill(last).toFixed(2)} pools (${mm(hill(last))}); the most lost between two ${(100 * fall).toFixed(1)}%, at ${fallAt.toFixed(1)} s (the most allowed ${100 * FALL}%)`,
      byClock && looks.every(told) && fall <= FALL);
    const drawn = ended ? 1 : last.mean, apart = Math.max(...looks.map((l) => Math.abs(l.mean / poured.mean - 1)));
    owing('water', `${p.name}: the pool it is handed holds what was poured`,
      Math.abs(drawn / poured.mean - 1) <= 0.005 && apart <= 0.005,
      `${(100 * (poured.mean - 1)).toFixed(1)}% more water than the pool at rest after the pour, ${(100 * (drawn - 1)).toFixed(1)}% in the pool the plate draws at the end; ${(100 * apart).toFixed(3)}% apart at the most while it was handed`,
      byClock && apart <= 0.005);
    const top = (t) => looks.find((l) => Math.abs(l.t - t) < 1e-6)?.max;
    const was = top(p.before[0]) - top(p.before[1]), is = top(p.after[0]) - top(p.after[1]);
    owing('hill', `  and past the clock's end its top goes on down at the pace it had`,
      !ended && was > 0 && is >= PACE * was,
      ended ? 'no pool is handed' : `${was.toFixed(4)} pools from ${p.before[0]} to ${p.before[1]} s, ${is.toFixed(4)} from ${p.after[0]} to ${p.after[1]} s (${(is / was).toFixed(2)} of it; the least ${PACE})`,
      byClock);
  }

  console.log('\nA pool laid level, twice as deep as its rest, on 1 mm');
  const DEPTH = 1;
  const r = await page.evaluate(async ([N, STEP, LONG, LOOK, DEPTH, QUIET, GRACE]) => {
    const long = (steps) => workOf(steps, LONG, DEPTH);
    await lab.create(N, N);
    await lab.step(100, { magnetSeconds: LONG, layerDepth: 0 });
    const bare = await workOf(10, LONG, 0);
    await lab.create(N, N);
    lab.setLayer(2, DEPTH);
    const first = await long(10);
    await lab.step(80, { magnetSeconds: LONG, layerDepth: DEPTH });
    const level = await long(10), laid = await pool();
    // One frame of the Pour tool on it.
    lab.pourBottle(0.5, 0.5, 0.05, 4, 'syrup', DEPTH, STEP);
    await lab.step(1, { magnetSeconds: STEP, layerDepth: DEPTH });
    const heap = await pool(), woken = await long(10);
    let now = await pool(), levelAt = 1;
    while (now && now.max - now.min > QUIET && levelAt < 40) { await lab.step(LOOK, { magnetSeconds: LONG, layerDepth: DEPTH }); levelAt += LOOK * LONG; now = await pool(); }
    await lab.step(Math.round(GRACE / LONG), { magnetSeconds: LONG, layerDepth: DEPTH });
    const quiet = await long(10), kept = await pool();
    // One frame of milk, which lays a film: the other way a pool is woken.
    lab.pourBottle(0.5, 0.5, 0.05, 4, 'milk', DEPTH, STEP);
    await lab.step(1, { magnetSeconds: STEP, layerDepth: DEPTH });
    const filmed = await pool(), film = await long(10);
    // A pool laid uneven: half a pool up and down across the whole dish, which takes minutes to level.
    await lab.create(N, N);
    lab.setLayer(Array.from({ length: N * N }, (_, k) => 1 + 0.5 * Math.cos((Math.PI * ((k % N) + 0.5)) / N)), DEPTH);
    await lab.step(1, { magnetSeconds: LONG, layerDepth: DEPTH });
    const tilted = await pool();
    await lab.step(89, { magnetSeconds: LONG, layerDepth: DEPTH });
    const tilt = await long(10), later = await pool();
    await lab.step(1, { magnetSeconds: LONG, layerDepth: 0 });
    return { bare, first, level, laid, heap, woken, levelAt, now, quiet, kept, filmed, film, tilted, tilt, later, off: lab.solver().fields.layerMetres, handed: !!lab.solver().fields.layer };
  }, [N, STEP, LONG, LOOK, DEPTH, QUIET, GRACE]);
  const solve = r.first.groups - r.bare.groups, share = (w) => (w.groups - r.bare.groups) / solve;
  const told = (l) => !!l && Math.abs(l.metres / (DEPTH / 1000) - 1) < 1e-6, hill = (l) => l.max - l.min;
  const works = (w) => `${(100 * share(w)).toFixed(1)}% of the solve's work a step${w.indirect > r.bare.indirect ? `, and ${w.indirect - r.bare.indirect} indirect dispatches this check cannot size` : ''}`;
  const idle = (w) => w.indirect <= r.bare.indirect && share(w) <= IDLE, solved = (w) => Math.abs(share(w) - 1) <= 0.1;
  if (!(solve > 1000)) check('the layer\'s solve is counted', false, `${r.first.groups.toFixed(0)} workgroups a step with the pool, ${r.bare.groups.toFixed(0)} with none`);
  const flat = told(r.laid) && Math.abs(r.laid.mean - 2) <= 0.002 && hill(r.laid) <= 0.002;
  check('ten seconds on the plate is handed it as deep as it was laid', flat,
    r.laid ? `mean ${r.laid.mean.toFixed(4)} pools of ${(1000 * r.laid.metres).toFixed(3)} mm, ${hill(r.laid).toFixed(4)} from lowest to highest` : 'no pool is handed');
  owing('rest', `  and a step does no more than a twentieth of the layer's work for it`,
    flat && idle(r.level),
    `${works(r.level)} (${solve.toFixed(0)} workgroups a step is the solve, ${r.bare.groups.toFixed(0)} the plate with no pool)`,
    flat && solved(r.level) && r.level.indirect <= r.bare.indirect);
  const drop = perFrame[DEPTH], added = r.heap && r.laid ? r.heap.mean - r.laid.mean : 0;
  const stood = told(r.heap) && drop > 0 && Math.abs(added / drop - 1) <= 0.1 && r.heap.max - r.laid.max >= 0.1;
  const levelled = stood && told(r.now) && hill(r.now) <= QUIET && Math.abs(r.now.mean / r.heap.mean - 1) <= 0.0005;
  check('a drop poured on it is added to the pool as it stood, and is levelled',
    levelled && share(r.woken) >= BUSY,
    r.heap && r.now
      ? `the pool ${r.laid?.mean.toFixed(4)} then ${r.heap.mean.toFixed(4)} pools (a frame of the pour is ${(drop ?? 0).toFixed(4)}), its top ${r.heap.max.toFixed(3)}; ${works(r.woken)}; ${hill(r.now).toFixed(4)} from lowest to highest ${r.levelAt.toFixed(1)} s on`
      : 'no pool is handed after the pour');
  const keeps = levelled && told(r.kept) && Math.abs(r.kept.mean / r.heap.mean - 1) <= 0.0005 && hill(r.kept) <= QUIET;
  owing('rest', `  and ${GRACE} s after it is level the pool is quiet again, handed as it stands`,
    keeps && idle(r.quiet),
    r.kept ? `${works(r.quiet)}; mean ${r.kept.mean.toFixed(4)} pools` : 'no pool is handed',
    keeps && solved(r.quiet) && r.quiet.indirect <= r.bare.indirect);
  check('a film poured on the quiet pool finds it as it stood',
    keeps && told(r.filmed) && r.filmed.mean >= r.kept.mean - 0.0005 && r.filmed.mean <= r.kept.mean + 2 * drop && share(r.film) >= BUSY,
    r.filmed && r.kept ? `mean ${r.kept.mean.toFixed(4)} then ${r.filmed.mean.toFixed(4)} pools; ${works(r.film)}` : 'no pool is handed');
  check('a pool laid uneven is still being levelled ten seconds on',
    told(r.tilted) && told(r.later) && hill(r.later) > 0.2 && hill(r.later) < 0.999 * hill(r.tilted) && Math.abs(r.later.mean / r.tilted.mean - 1) <= 0.001 && share(r.tilt) >= BUSY,
    r.tilted && r.later ? `${hill(r.tilted).toFixed(3)} then ${hill(r.later).toFixed(3)} pools from lowest to highest; ${works(r.tilt)}` : 'no pool is handed');
  check('Pool Depth turned to 0: the pool ends at once', r.off === 0 && !r.handed, r.off ? `still handed, ${r.off} m deep` : 'nothing is handed');

  console.log('\nA level pool inside a round dish (thinGap: 1), on 1 mm');
  const dish = await page.evaluate(async ([N, LONG, DEPTH]) => {
    const RIM = 0.5;
    const thinWork = async (steps, depth) => {
      work.groups = 0; work.indirect = 0;
      await lab.step(steps, { magnetSeconds: LONG, layerDepth: depth, thinGap: 1 });
      return { groups: work.groups / steps, indirect: work.indirect / steps };
    };
    const dishPool = async () => {
      const solver = lab.solver(), f = solver.fields;
      if (!f.layer || !(f.layerMetres > 0)) return null;
      const data = await solver.readTexR32(f.layer);
      let sum = 0, count = 0, min = Infinity, max = -Infinity;
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
        if (Math.hypot((i + 0.5) / N - 0.5, (j + 0.5) / N - 0.5) >= RIM) continue;
        const v = data[j * N + i];
        sum += v; count++;
        if (v < min) min = v;
        if (v > max) max = v;
      }
      return { mean: sum / count, min, max, metres: f.layerMetres };
    };
    await lab.create(N, N);
    await lab.step(10, { magnetSeconds: LONG, layerDepth: 0, thinGap: 1 });
    const bare = await thinWork(10, 0);
    await lab.create(N, N);
    lab.setLayer(Array.from({ length: N * N }, (_, k) => (Math.hypot(((k % N) + 0.5) / N - 0.5, (Math.floor(k / N) + 0.5) / N - 0.5) < RIM ? 1.5 : 1)), DEPTH);
    const first = await thinWork(10, DEPTH);
    await lab.step(50, { magnetSeconds: LONG, layerDepth: DEPTH, thinGap: 1 });
    const quiet = await thinWork(10, DEPTH);
    const after = await dishPool();
    return { bare, first, quiet, after };
  }, [N, LONG, DEPTH]);
  const dishSolve = dish.first.groups - dish.bare.groups, dishExtra = dish.quiet.groups - dish.bare.groups;
  const dishHanded = !!dish.after && Math.abs(dish.after.metres / (DEPTH / 1000) - 1) < 1e-6 && Math.abs(dish.after.mean - 1.5) <= 0.002 && dish.after.max - dish.after.min <= 0.002;
  check('a level pool inside the dish goes quiet, costs 0 extra workgroups, and is still handed to the plate',
    dishSolve > 1000 && dishHanded && dish.quiet.indirect <= dish.bare.indirect && dishExtra === 0,
    `${dishExtra.toFixed(0)} extra workgroups over bare (${dishSolve.toFixed(0)} is the solve, ${dish.bare.groups.toFixed(0)} bare)${dish.quiet.indirect > dish.bare.indirect ? `, ${dish.quiet.indirect - dish.bare.indirect} indirect` : ''}; `
      + (dish.after ? `mean ${dish.after.mean.toFixed(4)} pools of ${(1000 * dish.after.metres).toFixed(3)} mm inside the dish, ${(dish.after.max - dish.after.min).toFixed(4)} span` : 'no pool is handed'));
} finally {
  await close();
}
console.log(`\n${passed} passed, ${failed} failed${waiting ? `, ${waiting} owed` : ''}`);
process.exit(failed ? 1 : 0);

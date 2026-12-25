#!/usr/bin/env node
/**
 * Off the thin gap, a bubble moves the dye it stands on into the liquid's
 * level, not into a pile beside it, and a popped one takes it back
 * (PLAN 38h-16f, 38h-16k, 15g-8c).
 *
 *   npm run bubblelevel    (the lab: any adapter that computes; in Measure's lab48 part)
 *
 * What was wrong. Off the thin gap the air exclude stage (`airExclude`,
 * src/gpu/wgsl/fluid/gap.ts) empties the dye under a bubble. Until PR 2110
 * it multiplied that dye away and the simulation's CPU half painted it back
 * as a ring a few frames late. PR 2110 kept the dye on the GPU instead, and
 * put all of it into a band four cells wide beside the pocket. A bubble six
 * cells across stands on some 113 cells and its band is about as many, so
 * the liquid beside every fresh bubble held up to 2.7 times its own dye:
 * dark where the plate should be lit. `npm run bubbleround` reads the lit
 * side of each rim along 96 rays and threw on the first ray that had no
 * edge to read ("ray 92 goes from 2 to 42"); the sweep of 12-24 was the
 * first to say so. A bubble that drifted left a wake with no dye in it at
 * all and pushed a pile 2.9 times the pool before it, and a popped one left
 * a hole the GPU never filled (the CPU's filler did, a frame or more late,
 * and off the thin gap it then put the dye back a second time).
 *
 * What a real layer does. The liquid a bubble displaces does not stay
 * beside it: a 2 mm layer levels in well under a frame's time at this
 * plate's size (a gravity wave crosses it at √(gh) ≈ 14 cm/s), so the
 * displaced liquid raises the whole free surface by a hair and the dye in
 * it goes with it. The stage now does that quasi-statically: it sums over
 * the plate what the air took and what it gave back this step, fills what
 * the air uncovered first (a drifting bubble's wake, at the plate's mean
 * colour), spreads the rest as a rise in level on every wet cell, and fills
 * a popped bubble's hole from the liquid ring round it on the step it pops.
 * What that leaves out (the levelling wave itself, the inrush) is PLAN
 * 38h-16v; this check holds what it does do.
 *
 * The plate: the lab's own step off the thin gap (as `bubbleround` runs
 * it, the path that was red), a 192² grid, one pool of one colour of
 * radius 0.45, 2.99 a cell. Four runs on the real stage:
 *
 *   fresh   four bubbles of 6, 4, 2.5 and 1.5 cells put down whole, thirty
 *           steps (bubbleround's sizes, the 1.5 cell one was its red);
 *   still   one of 6 cells held two hundred steps (38h-16f's owed
 *           "still-ball dye": 38h-16k was a still ball that kept draining);
 *   pop     the same one gone, read on the very next step and forty later;
 *   drift   one of 4 cells moved half a cell a step for eighty steps.
 *
 * Asked:
 *   1. fresh: no pile, the deepest cell under PEAK_MOST of the pool
 *      (PR 2110: 1.81 at thirty steps, 2.70 beside the smallest bubble;
 *      now 1.00). Its control lays a real pile, a second coat of the pool's
 *      colour on a disc beside a bubble, and the same read must fail.
 *   2. still: the plate's dye at step 200 within TOTAL_KEPT % of the pool
 *      before the bubble, and of step 1 (a drain would show between them),
 *      the middle of the bubble emptied (under LEFT_MOST of the pool, so
 *      the bubble was really there), no pile.
 *   3. pop: on the step after, the hole's middle between HOLE_BACK and
 *      PEAK_MOST of the pool (before: 0.00, the stage did not run once the
 *      last air had gone), even across to HOLE_EVEN (the removed check
 *      `pops`, scripts/pops.mjs, asked the CPU's fill for "round, not blocks"; this is
 *      that claim on the GPU's fill, which reads the ring per cell), the
 *      plate's dye back within TOTAL_KEPT % of the pool before the bubble,
 *      and all of it still so forty steps on. Its control takes back the
 *      stage's extra run on the step the air leaves (`Air.leaving`) and
 *      the same hole line must fail.
 *   4. drift: the wake's emptiest cell back above WAKE_BACK of the pool
 *      (PR 2110: 0.00) and no pile before the bubble (PR 2110: 2.87). Its
 *      control takes the wake's fill out of the stage and the wake line
 *      must fail.
 *
 * Not asked here: the drifting bubble's total. The solver carries the dye
 * column, not its concentration, through the air push's diverging flow, so
 * a drift gains about 0.13% over sixty steps against a bar of 0.1%. That
 * is `npm run bubbleair`'s "move" line and PLAN 38h-16w, solver work.
 *
 * PEAK_MOST, TOTAL_KEPT and LEFT_MOST are bubbledye's bars for the thin
 * gap, asked here of the old plate. HOLE_BACK is 0.9 where bubbledye's is
 * 0.5 at thirty steps: there the hole fills by flow, here by the ring on
 * the step it pops, so it is asked for nearly whole at once (measured 0.95
 * to 0.97; the ring just outside a bubble sits a little under the pool,
 * since the exclude thins the rim's cells by their air). WAKE_BACK is 0.9
 * for the same reason. HOLE_EVEN is the spread a ring-filled hole may
 * show across its middle, 0.1 of the pool (measured 0.02), where a fill by
 * the CPU's eight-cell tiles stepped by more than that at each tile's edge.
 * A region with no cells in it throws rather than reading as empty or full.
 */
import { readFileSync } from 'node:fs';
import { openLab } from './lab.mjs';

const N = 256;
const PEAK_MOST = 1.25;
const TOTAL_KEPT = 0.1;
const LEFT_MOST = 0.02;
const HOLE_BACK = 0.9;
const HOLE_EVEN = 0.1;
const WAKE_BACK = 0.9;

/*
  The controls: a lab built with one line of the app taken back. A swap whose
  line is no longer there throws, so a control cannot pass by patching
  nothing and reading the real stage.
*/
const takenBack = (name, file, was, now) => ({
  name,
  setup(b) {
    b.onLoad({ filter: file }, (a) => {
      const s = readFileSync(a.path, 'utf8');
      if (s.split(was).length !== 2) throw new Error(`${name}: the line this control takes back has moved (${was})`);
      return { contents: s.replace(was, now), loader: 'ts' };
    });
  },
});
const NO_WAKE_FILL = takenBack('nowake', /src[\\/]gpu[\\/]wgsl[\\/]fluid[\\/]gap\.ts$/, 'var out = stay + stay * rise + fill * gain;', 'var out = stay + stay * rise;');
const NO_LEAVING = takenBack('noleaving', /src[\\/]gpu[\\/]air\.ts$/, 'get leaving(): boolean { return !this.any && this.clearLeft === 1; }', 'get leaving(): boolean { return false; }');

const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ name, ok: !!ok });
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};

/*
  One run, in the page. Every depth comes back as a share of the pool's own
  depth before the bubble (the mean of the cells within 0.2 of the middle),
  so the bars read the same whatever the pool was laid at; totals come back
  as they are.
*/
const runIn = (page, kind, hold = 200) => page.evaluate(async ({ N, kind, hold }) => {
  await lab.create(N);
  lab.dyeDisc(0.5, 0.5, 0.45, [1.2, 0.3, 0.8], 1.3);
  lab.flush();
  await lab.step(10);
  const set = (B) => lab.solver().setBubbles(new Float32Array(B.flatMap(([u, v, c]) => [u, v, c / N, 1])), B.length, 0.25, new Float32Array(B.flatMap(() => [0, 0, 1, 0.5])));
  // The plate's total and deepest cell, and the mean, least and most of the cells within `r` of (u, v).
  const raw = async (u, v, r) => {
    const d = await lab.field('dye');
    const L = Math.round(Math.sqrt(d.length / 4));
    let t = 0, peak = 0, sum = 0, n = 0, lo = Infinity, hi = 0;
    for (let j = 0; j < L; j++) for (let i = 0; i < L; i++) {
      const k = (i + j * L) * 4, c = d[k] + d[k + 1] + d[k + 2];
      t += c; if (c > peak) peak = c;
      if (Math.hypot((i + 0.5) / L - u, (j + 0.5) / L - v) < r) { sum += c; n++; if (c < lo) lo = c; if (c > hi) hi = c; }
    }
    if (!n) throw new Error(`no cells within ${r} of (${u}, ${v}) to read`);
    return { t, peak, mean: sum / n, lo, hi, n };
  };
  const pool = await raw(0.5, 0.5, 0.2);
  const rest = pool.mean;
  if (!(rest > 0.5)) throw new Error(`the pool was not laid: ${rest} a cell`);
  const read = async (u = 0.5, v = 0.5, r = 0.2) => {
    const m = await raw(u, v, r);
    return { t: m.t, peak: m.peak / rest, mean: m.mean / rest, lo: m.lo / rest, hi: m.hi / rest, n: m.n };
  };
  const out = { rest, t0: pool.t };

  if (kind === 'fresh') {
    const B = [[0.3, 0.5, 6], [0.5, 0.5, 4], [0.7, 0.5, 2.5], [0.5, 0.3, 1.5]];
    set(B);
    await lab.step(1); out.one = await read();
    await lab.step(29); out.thirty = await read();
    out.under = await read(0.3, 0.5, (0.6 * 6) / N);
    /* The control: a second coat of the pool's colour on a disc four cells
       across, clear of every bubble. The same read must now see a pile. */
    lab.dyeDisc(0.4, 0.4, 2 / N, [1.2, 0.3, 0.8], 1.3);
    lab.flush();
    await lab.step(1); out.piled = await read();
    return out;
  }

  if (kind === 'still') {
    const at = [0.3, 0.6, 6], mid = (0.6 * at[2]) / N;
    set([at]);
    await lab.step(1); out.one = await read(at[0], at[1], mid);
    await lab.step(hold - 1); out.held = await read(at[0], at[1], mid);
    set([]);
    await lab.step(1); out.popped = await read(at[0], at[1], mid);
    await lab.step(40); out.later = await read(at[0], at[1], mid);
    return out;
  }

  if (kind === 'drift') {
    /* Half a cell of the 256 a step for eighty steps: the bubble ends 40/256
       of the plate on from where it began. The wake read is a strip one
       bubble's middle wide (0.6 of its radius either side of the track),
       from where its centre began to a full diameter short of where it
       ends, so no cell of it is still under the air. */
    const R = 4, STEPS = 80, u0 = 0.3, v0 = 0.6;
    for (let s = 0; s <= STEPS; s++) { set([[u0 + (0.5 * s) / N, v0, R]]); await lab.step(1); }
    const u1 = u0 + (0.5 * STEPS) / N;
    const d = await lab.field('dye');
    const L = Math.round(Math.sqrt(d.length / 4));
    let lo = Infinity, hi = 0, sum = 0, n = 0;
    for (let j = 0; j < L; j++) for (let i = 0; i < L; i++) {
      const u = (i + 0.5) / L, v = (j + 0.5) / L;
      if (u < u0 || u > u1 - (2 * R) / N || Math.abs(v - v0) > (0.6 * R) / N) continue;
      const k = (i + j * L) * 4, c = (d[k] + d[k + 1] + d[k + 2]) / rest;
      sum += c; n++; if (c < lo) lo = c; if (c > hi) hi = c;
    }
    if (n < 20) throw new Error(`only ${n} cells in the wake to read`);
    out.wake = { lo, hi, mean: sum / n, n };
    out.end = await read();
    /* The bubble's middle is read narrower here than under the still one: 0.3
       of its radius, not 0.6. This bubble is a ball three cells of the 192
       in radius, and a ball's column of air thins toward its rim, so the
       cells with no liquid at all reach about a cell and a half from its
       centre and the next one out keeps a few hundredths of the pool (read
       along its track: 0.92, 0.00, 0.00, 0.00, 0.12 of 2.99). At 0.6 of
       the radius the read took one of those rim cells and gave 0.028, which
       says how round a ball is, not whether the bubble is there. */
    out.under = await read(u1, v0, (0.3 * R) / N);
    return out;
  }
  throw new Error(`no run called ${kind}`);
}, { N, kind, hold });

const pct = (a, b) => (100 * (a - b)) / b;
const f = (x, n = 2) => x.toFixed(n);
let failed = false;
let opened = null;
const lab = async (plugins = [], tag = '') => { opened = await openLab({ plugins, tag }); return opened.page; };
const shut = async () => { if (opened) { const o = opened; opened = null; await o.close(); } };

try {
  let page = await lab();

  const fr = await runIn(page, 'fresh');
  console.log(`fresh: the pool ${f(fr.rest)} a cell; four bubbles down, deepest cell ${f(fr.one.peak, 3)} of it after one step, ${f(fr.thirty.peak, 3)} after thirty; under the biggest ${f(fr.under.mean, 3)}; with a pile laid ${f(fr.piled.peak, 3)}`);
  check(`fresh: no pile beside a new bubble, the deepest cell under ${PEAK_MOST}× the pool`, fr.one.peak < PEAK_MOST && fr.thirty.peak < PEAK_MOST, `${f(fr.one.peak, 3)}, ${f(fr.thirty.peak, 3)}`);
  check(`fresh: the bubbles are there, under ${LEFT_MOST} of the pool left in the biggest one's middle`, fr.under.mean < LEFT_MOST, f(fr.under.mean, 3));
  check('control: a pile laid beside a bubble fails that bar', !(fr.piled.peak < PEAK_MOST), f(fr.piled.peak, 3));

  const st = await runIn(page, 'still');
  const k1 = pct(st.one.t, st.t0), k200 = pct(st.held.t, st.t0), kDrain = pct(st.held.t, st.one.t), kPop = pct(st.popped.t, st.t0), kLater = pct(st.later.t, st.t0);
  console.log(`still: total ${f(st.t0, 1)} before, ${f(st.one.t, 1)} at step 1 (${f(k1, 3)}%), ${f(st.held.t, 1)} at step 200 (${f(k200, 3)}%); the bubble's middle ${f(st.held.mean, 3)} of the pool; deepest ${f(st.held.peak, 3)}`);
  check(`still: the plate's dye kept to ${TOTAL_KEPT}% over two hundred steps`, Math.abs(k200) < TOTAL_KEPT && Math.abs(kDrain) < TOTAL_KEPT, `${f(k200, 3)}% of the pool before, ${f(kDrain, 3)}% since step 1`);
  check(`still: the bubble emptied, under ${LEFT_MOST} of the pool left in its middle`, st.one.mean < LEFT_MOST && st.held.mean < LEFT_MOST, `${f(st.one.mean, 3)}, ${f(st.held.mean, 3)}`);
  check(`still: no pile, the deepest cell under ${PEAK_MOST}× the pool`, st.one.peak < PEAK_MOST && st.held.peak < PEAK_MOST, `${f(st.one.peak, 3)}, ${f(st.held.peak, 3)}`);
  console.log(`pop: the step after, the hole's middle ${f(st.popped.mean, 3)} of the pool (${f(st.popped.lo, 3)} to ${f(st.popped.hi, 3)} across ${st.popped.n} cells), total ${f(kPop, 3)}%; forty steps on ${f(st.later.mean, 3)} (${f(st.later.lo, 3)} to ${f(st.later.hi, 3)}), total ${f(kLater, 3)}%, deepest ${f(st.later.peak, 3)}`);
  const filled = (h) => h.lo > HOLE_BACK && h.hi < PEAK_MOST;
  check(`pop: the hole is full the step after, every cell of its middle between ${HOLE_BACK} and ${PEAK_MOST} of the pool`, filled(st.popped), `${f(st.popped.lo, 3)} to ${f(st.popped.hi, 3)}`);
  check(`pop: and even across, not blocks: its cells within ${HOLE_EVEN} of the pool of each other`, st.popped.hi - st.popped.lo < HOLE_EVEN, f(st.popped.hi - st.popped.lo, 3));
  check(`pop: the plate's dye back to within ${TOTAL_KEPT}% of the pool before the bubble`, Math.abs(kPop) < TOTAL_KEPT && Math.abs(kLater) < TOTAL_KEPT, `${f(kPop, 3)}%, ${f(kLater, 3)}% forty steps on`);
  check('pop: forty steps on the hole is still full and nothing has piled', filled(st.later) && st.later.peak < PEAK_MOST, `${f(st.later.lo, 3)} to ${f(st.later.hi, 3)}, deepest ${f(st.later.peak, 3)}`);

  const dr = await runIn(page, 'drift');
  console.log(`drift: the wake ${f(dr.wake.lo, 3)} to ${f(dr.wake.hi, 3)} of the pool over ${dr.wake.n} cells (mean ${f(dr.wake.mean, 3)}); deepest cell on the plate ${f(dr.end.peak, 3)}; under the bubble ${f(dr.under.mean, 3)}; total ${f(pct(dr.end.t, dr.t0), 3)}% (not asked: PLAN 38h-16w)`);
  check(`drift: the wake refills, its emptiest cell above ${WAKE_BACK} of the pool`, dr.wake.lo > WAKE_BACK, f(dr.wake.lo, 3));
  check(`drift: no pile before the bubble or in its wake, the deepest cell under ${PEAK_MOST}× the pool`, dr.end.peak < PEAK_MOST, f(dr.end.peak, 3));
  check(`drift: the bubble is there, under ${LEFT_MOST} of the pool left in its middle`, dr.under.mean < LEFT_MOST, f(dr.under.mean, 3));
  await shut();

  page = await lab([NO_WAKE_FILL], 'nowake');
  const dc = await runIn(page, 'drift');
  console.log(`control, the wake's fill taken out of the stage: the wake ${f(dc.wake.lo, 3)} to ${f(dc.wake.hi, 3)} of the pool`);
  check('control: with the wake\'s fill taken out the wake line fails', !(dc.wake.lo > WAKE_BACK), f(dc.wake.lo, 3));
  await shut();

  page = await lab([NO_LEAVING], 'noleaving');
  const pc = await runIn(page, 'still', 20);
  console.log(`control, no extra run on the step the air leaves: the hole's middle ${f(pc.popped.lo, 3)} to ${f(pc.popped.hi, 3)} of the pool the step after`);
  check('control: without the run on the step the air leaves the hole line fails', !filled(pc.popped), `${f(pc.popped.lo, 3)} to ${f(pc.popped.hi, 3)}`);
} catch (e) {
  console.log(` FAIL the lab ran — ${String(e.message).slice(0, 300)}`);
  failed = true;
} finally {
  await shut();
}
const ALL = 15;
failed ||= checks.some((c) => !c.ok) || checks.length !== ALL;
console.log(failed ? `\n${checks.filter((c) => !c.ok).length} of ${checks.length} failed${checks.length < ALL ? ', and the lab stopped before the rest' : ''}` : `\nall ${checks.length} passed`);
process.exit(failed ? 1 : 0);

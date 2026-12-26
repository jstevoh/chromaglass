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
 * How much there is to move is the air field's to say, and it said too
 * little (PLAN 38h-16ae): each pocket was a flat top at its share averaged
 * over the disc, faded out over a quarter of its radius, so a big one held
 * 0.77 of its air and a ball a third, and the dye that stayed sat under the
 * rim, where the plate should be lit (`npm run bubblelook`'s band line). The
 * splat now lays the pocket's own shape, and the fifth run weighs it.
 *
 * The plate: the lab's own step off the thin gap (as `bubbleround` runs
 * it, the path that was red), a 192² grid, one pool of one colour of
 * radius 0.45, 2.99 a cell. Five runs on the real stage:
 *
 *   held    pockets of 0.8 to 13 cells, twelve places each against the
 *           grid, the air field summed over each;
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
 *      now 1.00), and each of the four bubbles there, under SMALL_LEFT of
 *      the pool at its centre (the 1.5 cell one was bubbleround's red, and
 *      a pile line passes of itself over a bubble that never came; the
 *      two big ones read 0.00, the 2.5 cell one 0.09 and the 1.5 cell one
 *      0.45, a ball that leaves liquid over and under it, where no bubble
 *      reads 1.00, so the bar sits halfway between the last two). Its
 *      control lays a real pile, a second coat of the pool's colour on a
 *      disc beside a bubble, and the same read must fail clearly, over
 *      CONTROL_PILE.
 *   2. still: the plate's dye at step 200 within TOTAL_KEPT % of the pool
 *      before the bubble, and of step 1 (a drain would show between them),
 *      the middle of the bubble emptied (under LEFT_MOST of the pool, so
 *      the bubble was really there), no pile.
 *   3. pop: on the step after, the hole's middle between HOLE_BACK and
 *      PEAK_MOST of the pool (before: 0.00, the stage did not run once the
 *      last air had gone), even across to HOLE_EVEN (the removed check
 *      `pops`, scripts/pops.mjs, asked the CPU's fill for "round, not blocks"; this is
 *      that claim on the GPU's fill, which reads the ring per cell; asked
 *      only of a full hole, since an empty one is even too), the
 *      plate's dye back within TOTAL_KEPT % of the pool before the bubble,
 *      and all of it still so forty steps on. Its control takes back the
 *      stage's extra run on the step the air leaves (`Air.leaving`) and
 *      the same hole must read clearly empty, under CONTROL_CLEAR.
 *   4. drift: every cell of the wake between WAKE_BACK and WAKE_MOST of
 *      the pool (PR 2110: 0.00; measured now 1.05 to 1.10), no pile before
 *      the bubble (PR 2110: 2.87), and the plate's dye within DRIFT_KEPT %
 *      of the pool before the bubble. Its control takes the wake's fill
 *      out of the stage and the wake must read clearly empty.
 *
 *   5. held: at each size the air in the field, averaged over the twelve
 *      places, within HELD_MEAN of the pocket's volume, and at every place
 *      within HELD_EACH. The volume is geometry worked out here, not asked
 *      of the app: a ball 4πR³/3, or past the half gap ρ a pancake of flat
 *      radius a = R - ρ with a half-round rim, 2ρπ(a² + πaρ/2 + 2ρ²/3).
 *      Its control puts the old fade back and must read clearly short,
 *      under CONTROL_HELD at every size.
 *
 * Every least, most and deepest cell is read channel by channel, the three
 * absorbances and the density, each against the pool's own mean in that
 * channel: a fill of the right sum in the wrong colour, or of dye with no
 * density, is not a fill. A cell that is not a number stops the run, since
 * every compare here is false for one and a plate of them would pass.
 *
 * The drifting bubble's total is asked for loosely on purpose. The solver
 * carries the dye column, not its concentration, through the air push's
 * diverging flow, so a drift gains about 0.13% over sixty steps against
 * `npm run bubbleair`'s bar of 0.1% (its "move" line, owed under PLAN
 * 38h-16w, solver work). DRIFT_KEPT is not that bar loosened: it is a
 * ceiling a little over what this run's drift measures (0.06% over eighty
 * steps of a 4 cell bubble), so the gain cannot grow unseen while that
 * line is owed.
 *
 * PEAK_MOST and LEFT_MOST are bubbledye's bars for the thin gap, asked
 * here of the old plate. TOTAL_KEPT is 0.03 where bubbledye's is 0.1: the
 * 6 cell bubble's own column is 0.27% of this pool, so 0.1 would pass a
 * stage that lost a third of it (measured 0.010%). HOLE_BACK is 0.9 where
 * bubbledye's is 0.5 at thirty steps: there the hole fills by flow, here
 * by the ring on the step it pops, so it is asked for nearly whole at once
 * (measured 0.93 to 0.97; the ring just outside a bubble sits a little
 * under the pool, since the exclude thins the rim's cells by their air).
 * WAKE_BACK is 0.9 for the same reason. HOLE_EVEN is the spread a
 * ring-filled hole may show across its middle, 0.1 of the pool (measured
 * 0.04), where a fill by the CPU's eight-cell tiles stepped by more than
 * that at each tile's edge. A control passes only on a clear failure
 * (measured 0.00 for both stage controls, 1.97 for the laid pile), not on
 * a reading a hair the wrong side of the bar. A region with no cells in it
 * throws rather than reading as empty or full.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { openLab } from './lab.mjs';

/* The gap at rest from the app's own dish (lib/turntable.ts), as bubblelook takes it: half of it is ρ. */
const dish = await build({
  stdin: { contents: "export { DISH_GAP_FIELD_UV, DISH_REST_GAP } from './src/lib/turntable.ts';", resolveDir: fileURLToPath(new URL('..', import.meta.url)), loader: 'ts' },
  bundle: true, write: false, format: 'esm', platform: 'node',
});
const DISH = await import(`data:text/javascript;base64,${Buffer.from(dish.outputFiles[0].text).toString('base64')}`);
const RHO_UV = 0.5 * DISH.DISH_GAP_FIELD_UV * DISH.DISH_REST_GAP;

const N = 256;
const PEAK_MOST = 1.25;
const TOTAL_KEPT = 0.03;
const LEFT_MOST = 0.02;
const HOLE_BACK = 0.9;
const HOLE_EVEN = 0.1;
const WAKE_BACK = 0.9;
const WAKE_MOST = 1.15;
const SMALL_LEFT = 0.7;
const DRIFT_KEPT = 0.15;
const CONTROL_CLEAR = 0.5;
const CONTROL_PILE = 1.5;
const HELD_CELLS = [0.8, 1.3, 2, 3, 4.5, 7, 13];
const HELD_MEAN = 0.02;
const HELD_EACH = 0.05;
const CONTROL_HELD = 0.85;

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
const OLD_FADE = takenBack('oldfade', /src[\\/]gpu[\\/]wgsl[\\/]air\.ts$/, 'a /= 16.0;', 'a = in.amt * (1.0 - smoothstep(edge * (1.0 - clamp(max(0.25, 1.5 * px / max(edge, 1e-3)), 0.01, 0.9)), edge, r));');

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
  /* The plate's total, and of the cells `inside` picks, their mean, least and
     most. The least, the most and the plate's deepest cell are taken channel
     by channel (the three absorbances and the density), each as a share of
     the pool's own mean in that channel: a hole or a wake filled to the
     right sum in the wrong colour, or with dye of no density, would read
     full to a sum of r + g + b and must not. A cell that is not a number
     throws: every compare here is false for a NaN, so a wake of them would
     read as neither empty nor piled and pass. */
  let per = null;
  const raw = async (inside) => {
    const d = await lab.field('dye');
    const L = Math.round(Math.sqrt(d.length / 4));
    const sums = [0, 0, 0, 0];
    let t = 0, peak = 0, sum = 0, n = 0, lo = Infinity, hi = 0;
    for (let j = 0; j < L; j++) for (let i = 0; i < L; i++) {
      const k = (i + j * L) * 4, c = d[k] + d[k + 1] + d[k + 2];
      if (!Number.isFinite(c + d[k + 3])) throw new Error(`the dye at cell (${i}, ${j}) is not a number`);
      t += c;
      const within = inside((i + 0.5) / L, (j + 0.5) / L);
      if (within) { sum += c; n++; }
      for (let ch = 0; ch < 4; ch++) {
        if (within) sums[ch] += d[k + ch];
        if (!per) continue;
        const x = d[k + ch] / per[ch];
        if (x > peak) peak = x;
        if (within) { if (x < lo) lo = x; if (x > hi) hi = x; }
      }
    }
    return { t, peak, mean: sum / n, lo, hi, n, per: sums.map((x) => x / n) };
  };
  const disc = (u, v, r) => (x, y) => Math.hypot(x - u, y - v) < r;
  const pool = await raw(disc(0.5, 0.5, 0.2));
  const rest = pool.mean;
  if (!(pool.n > 0 && rest > 0.5 && pool.per.every((x) => x > 0.2))) throw new Error(`the pool was not laid: ${pool.per} a cell over ${pool.n} cells`);
  per = pool.per;
  const readIn = async (inside, least = 1) => {
    const m = await raw(inside);
    if (m.n < least) throw new Error(`only ${m.n} cells to read where ${least} were asked`);
    return { t: m.t, peak: m.peak, mean: m.mean / rest, lo: m.lo, hi: m.hi, n: m.n };
  };
  const read = (u = 0.5, v = 0.5, r = 0.2) => readIn(disc(u, v, r));
  const out = { rest, t0: pool.t };

  if (kind === 'fresh') {
    const B = [[0.3, 0.5, 6], [0.5, 0.5, 4], [0.7, 0.5, 2.5], [0.5, 0.3, 1.5]];
    set(B);
    await lab.step(1); out.one = await read();
    await lab.step(29); out.thirty = await read();
    out.under = await read(0.3, 0.5, (0.6 * 6) / N);
    /* Each of the four is asked for, not the biggest alone: the 1.5 cell one
       was bubbleround's red, and a pile line passes of itself over a bubble
       that never came. The smaller ones are balls that do not empty their
       column, so each is read at the cell or two nearest its centre (a disc
       of 0.3 of its radius, never under one cell of the 256) and asked only
       to hold clearly less than the pool. */
    out.unders = [];
    for (const [u, v, c] of B) out.unders.push((await read(u, v, Math.max(0.3 * c, 1) / N)).mean);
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
    const w = await readIn((u, v) => u >= u0 && u <= u1 - (2 * R) / N && Math.abs(v - v0) <= (0.6 * R) / N, 20);
    out.wake = { lo: w.lo, hi: w.hi, mean: w.mean, n: w.n };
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

/*
  The air the field holds for one pocket of each size at twelve places
  against the grid, each over the pocket's volume (header, 5). The share
  goes in as the app packs it, worked out here from the same solid, so this
  holds the splat to the share it is handed; the app's own share is
  bubblephysics', and the gap a whole-column pocket reads is airchord's. So
  the control's old fade is the one the app had. Alone on the plate, one at
  a time, so nothing else is in the sum; no dye is needed, only the splat.
*/
const heldIn = (page) => page.evaluate(async ({ N, HELD_CELLS, RHO_UV }) => {
  await lab.create(N);
  const rho = RHO_UV * N, rows = [];
  for (const R of HELD_CELLS) {
    const a = Math.max(0, R - rho);
    // In cells of a full column: the volume over the gap 2ρ.
    const true_ = R <= rho ? (2 * Math.PI * R ** 3) / (3 * rho) : Math.PI * (a * a + (Math.PI * a * rho) / 2 + (2 * rho * rho) / 3);
    const share = true_ / (Math.PI * R * R);
    const got = [];
    for (let k = 0; k < 12; k++) {
      const u = 0.5 + (k * 0.618034 % 1) / N, v = 0.5 + ((k + 0.5) / 12) / N;
      lab.solver().setBubbles(new Float32Array([u, v, R / N, share]), 1, 0.25, new Float32Array([0, 0, 1, 0.5]));
      await lab.step(1);
      const air = await lab.solver().readAir();
      if (!air) throw new Error('there is no air field to read');
      let sum = 0;
      for (const x of air.data) sum += x;
      if (!Number.isFinite(sum)) throw new Error('the air field holds a cell that is not a number');
      // The volume is in cells of N; the field may be of another size.
      got.push((sum * (N / air.n) ** 2) / true_);
    }
    rows.push({ R, mean: got.reduce((p, q) => p + q, 0) / got.length, lo: Math.min(...got), hi: Math.max(...got) });
  }
  return rows;
}, { N, HELD_CELLS, RHO_UV });

const pct = (a, b) => (100 * (a - b)) / b;
const f = (x, n = 2) => x.toFixed(n);
let failed = false;
let opened = null;
const lab = async (plugins = [], tag = '') => { opened = await openLab({ plugins, tag }); return opened.page; };
const shut = async () => { if (opened) { const o = opened; opened = null; await o.close(); } };

try {
  let page = await lab();

  const fr = await runIn(page, 'fresh');
  console.log(`fresh: the pool ${f(fr.rest)} a cell; four bubbles down, deepest cell ${f(fr.one.peak, 3)} of it after one step, ${f(fr.thirty.peak, 3)} after thirty; under the biggest ${f(fr.under.mean, 3)}, at each one's centre ${fr.unders.map((x) => f(x, 3)).join(', ')}; with a pile laid ${f(fr.piled.peak, 3)}`);
  check(`fresh: no pile beside a new bubble, the deepest cell under ${PEAK_MOST}× the pool`, fr.one.peak < PEAK_MOST && fr.thirty.peak < PEAK_MOST, `${f(fr.one.peak, 3)}, ${f(fr.thirty.peak, 3)}`);
  check(`fresh: the bubbles are there, under ${LEFT_MOST} of the pool left in the biggest one's middle`, fr.under.mean < LEFT_MOST, f(fr.under.mean, 3));
  check(`fresh: each of the four is there, under ${SMALL_LEFT} of the pool at its centre`, fr.unders.length === 4 && fr.unders.every((x) => x < SMALL_LEFT), fr.unders.map((x) => f(x, 3)).join(', '));
  check(`control: a pile laid beside a bubble fails that bar clearly, over ${CONTROL_PILE}× the pool`, fr.piled.peak > CONTROL_PILE, f(fr.piled.peak, 3));

  const st = await runIn(page, 'still');
  const k1 = pct(st.one.t, st.t0), k200 = pct(st.held.t, st.t0), kDrain = pct(st.held.t, st.one.t), kPop = pct(st.popped.t, st.t0), kLater = pct(st.later.t, st.t0);
  console.log(`still: total ${f(st.t0, 1)} before, ${f(st.one.t, 1)} at step 1 (${f(k1, 3)}%), ${f(st.held.t, 1)} at step 200 (${f(k200, 3)}%); the bubble's middle ${f(st.held.mean, 3)} of the pool; deepest ${f(st.held.peak, 3)}`);
  check(`still: the plate's dye kept to ${TOTAL_KEPT}% over two hundred steps`, Math.abs(k200) < TOTAL_KEPT && Math.abs(kDrain) < TOTAL_KEPT, `${f(k200, 3)}% of the pool before, ${f(kDrain, 3)}% since step 1`);
  check(`still: the bubble emptied, under ${LEFT_MOST} of the pool left in its middle`, st.one.mean < LEFT_MOST && st.held.mean < LEFT_MOST, `${f(st.one.mean, 3)}, ${f(st.held.mean, 3)}`);
  check(`still: no pile, the deepest cell under ${PEAK_MOST}× the pool`, st.one.peak < PEAK_MOST && st.held.peak < PEAK_MOST, `${f(st.one.peak, 3)}, ${f(st.held.peak, 3)}`);
  console.log(`pop: the step after, the hole's middle ${f(st.popped.mean, 3)} of the pool (${f(st.popped.lo, 3)} to ${f(st.popped.hi, 3)} across ${st.popped.n} cells), total ${f(kPop, 3)}%; forty steps on ${f(st.later.mean, 3)} (${f(st.later.lo, 3)} to ${f(st.later.hi, 3)}), total ${f(kLater, 3)}%, deepest ${f(st.later.peak, 3)}`);
  const filled = (h) => h.lo > HOLE_BACK && h.hi < PEAK_MOST;
  check(`pop: the hole is full the step after, every cell of its middle between ${HOLE_BACK} and ${PEAK_MOST} of the pool`, filled(st.popped), `${f(st.popped.lo, 3)} to ${f(st.popped.hi, 3)}`);
  check(`pop: and even across, not blocks: its cells within ${HOLE_EVEN} of the pool of each other`, filled(st.popped) && st.popped.hi - st.popped.lo < HOLE_EVEN, f(st.popped.hi - st.popped.lo, 3));
  check(`pop: the plate's dye back to within ${TOTAL_KEPT}% of the pool before the bubble`, Math.abs(kPop) < TOTAL_KEPT && Math.abs(kLater) < TOTAL_KEPT, `${f(kPop, 3)}%, ${f(kLater, 3)}% forty steps on`);
  check('pop: forty steps on the hole is still full and nothing has piled', filled(st.later) && st.later.peak < PEAK_MOST, `${f(st.later.lo, 3)} to ${f(st.later.hi, 3)}, deepest ${f(st.later.peak, 3)}`);

  const dr = await runIn(page, 'drift');
  console.log(`drift: the wake ${f(dr.wake.lo, 3)} to ${f(dr.wake.hi, 3)} of the pool over ${dr.wake.n} cells (mean ${f(dr.wake.mean, 3)}); deepest cell on the plate ${f(dr.end.peak, 3)}; under the bubble ${f(dr.under.mean, 3)}; total ${f(pct(dr.end.t, dr.t0), 3)}%`);
  const wakeFull = (w) => w.lo > WAKE_BACK && w.hi < WAKE_MOST;
  check(`drift: the wake refills to the pool's own level, every cell between ${WAKE_BACK} and ${WAKE_MOST} of it`, wakeFull(dr.wake), `${f(dr.wake.lo, 3)} to ${f(dr.wake.hi, 3)}`);
  check(`drift: no pile before the bubble or in its wake, the deepest cell under ${PEAK_MOST}× the pool`, dr.end.peak < PEAK_MOST, f(dr.end.peak, 3));
  check(`drift: the bubble is there, under ${LEFT_MOST} of the pool left in its middle`, dr.under.mean < LEFT_MOST, f(dr.under.mean, 3));
  check(`drift: the plate's dye within ${DRIFT_KEPT}% of the pool before the bubble (the 0.1% bar is bubbleair's, owed under PLAN 38h-16w)`, Math.abs(pct(dr.end.t, dr.t0)) < DRIFT_KEPT, `${f(pct(dr.end.t, dr.t0), 3)}%`);
  const held = await heldIn(page);
  const heldLine = (rows) => rows.map((h) => `${h.R}: ${f(h.mean, 3)} (${f(h.lo, 2)} to ${f(h.hi, 2)})`).join(', ');
  console.log(`held: the field's air over the pocket's volume, by radius in cells: ${heldLine(held)}`);
  check(`held: the field holds each pocket's own volume of air, within ${100 * HELD_MEAN}% over twelve places and ${100 * HELD_EACH}% at each`, held.length === HELD_CELLS.length && held.every((h) => Math.abs(h.mean - 1) < HELD_MEAN && h.lo > 1 - HELD_EACH && h.hi < 1 + HELD_EACH), `worst mean ${f(held.reduce((w, h) => (Math.abs(h.mean - 1) > Math.abs(w - 1) ? h.mean : w), 1), 3)}`);
  await shut();

  page = await lab([OLD_FADE], 'oldfade');
  const hc = await heldIn(page);
  console.log(`control, the old fade over a quarter of the radius: ${heldLine(hc)}`);
  check(`control: with the old fade every size reads clearly short, under ${CONTROL_HELD} of its volume`, hc.length === HELD_CELLS.length && hc.every((h) => h.mean < CONTROL_HELD), `most ${f(Math.max(...hc.map((h) => h.mean)), 3)}`);
  await shut();

  page = await lab([NO_WAKE_FILL], 'nowake');
  const dc = await runIn(page, 'drift');
  console.log(`control, the wake's fill taken out of the stage: the wake ${f(dc.wake.lo, 3)} to ${f(dc.wake.hi, 3)} of the pool`);
  check(`control: with the wake's fill taken out the wake line fails clearly, its emptiest cell under ${CONTROL_CLEAR} of the pool`, dc.wake.lo < CONTROL_CLEAR && !wakeFull(dc.wake), f(dc.wake.lo, 3));
  await shut();

  page = await lab([NO_LEAVING], 'noleaving');
  const pc = await runIn(page, 'still', 20);
  console.log(`control, no extra run on the step the air leaves: the hole's middle ${f(pc.popped.lo, 3)} to ${f(pc.popped.hi, 3)} of the pool the step after`);
  check(`control: without the run on the step the air leaves the hole line fails clearly, its emptiest cell under ${CONTROL_CLEAR} of the pool`, pc.popped.lo < CONTROL_CLEAR && !filled(pc.popped), `${f(pc.popped.lo, 3)} to ${f(pc.popped.hi, 3)}`);
} catch (e) {
  console.log(` FAIL the lab ran — ${String(e.message).slice(0, 300)}`);
  failed = true;
} finally {
  await shut();
}
const ALL = 19;
failed ||= checks.some((c) => !c.ok) || checks.length !== ALL;
console.log(failed ? `\n${checks.filter((c) => !c.ok).length} of ${checks.length} failed${checks.length < ALL ? ', and the lab stopped before the rest' : ''}` : `\nall ${checks.length} passed`);
process.exit(failed ? 1 : 0);

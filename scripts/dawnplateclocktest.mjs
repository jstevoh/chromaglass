#!/usr/bin/env node
/**
 * The Dawn helper's frame clock (`scripts/dawnplate-clock.mjs`, PLAN
 * 13-native-7), against known answers, in node:
 *
 *   npm run dawnplateclock
 *
 * The Mac app now asks the helper for each frame from the display link's
 * own callback and stamps the ask with that refresh's target time and the
 * moment it was sent, on the app's clock; the helper maps them onto its own
 * clock and hands the engine that time, as a page's requestAnimationFrame
 * hands it the vsync's. Whether the frames then land on the refresh grid is
 * only seen on a Mac (DawnPlatePlumbing.swift's `frameClock`, `npm run dawnplate`'s
 * frame-clock line, owed to the MacBook Pro in docs/plan/needs/). What can be
 * proved here is the mapping, on made-up refreshes whose answer is known:
 *
 *   grid      120 Hz and 60 Hz asks that skip refreshes at random, sent at
 *             a jittered moment after each link wake and carried by a pipe
 *             that takes 0.2 to 3 ms: after the first second every gap
 *             between two frame times is a whole number of refreshes to
 *             within 0.5 ms (DawnPlatePlumbing.swift's `onGrid` bar), none is under
 *             half a refresh, and the clock moved its offset or lead only a
 *             handful of times;
 *   steady    the same with a pipe of one fixed delay: every gap after the
 *             first two is exact (to a microsecond), so the clock adds no
 *             error of its own;
 *   control   the old way, each frame given the helper's now on arrival:
 *             the same run is mostly off the grid (about a third on it), so
 *             the bar above tells the two apart and a mapping that returned
 *             now would fail it. (Its gaps under half a refresh are only
 *             printed: this made-up jitter, under 4.5 ms, rarely makes one,
 *             where the MacBook Pro's real hop counted 133.5 a second on a
 *             120 Hz screen, 13-native-120c);
 *   past      no frame's time is ever after the helper's now, nor before
 *             the frame before it;
 *   stall     a draw that waited 40 ms behind a slow frame still gets its
 *             refresh's time, not its arrival's, and the offset does not
 *             move. The grid line reads only gaps, so a clock that rounds
 *             each arrival down to its own period passes it; this line and
 *             `early` are what fail that clock (a skeptic's run of it);
 *   early     one ask whose target is two refreshes ahead (a link that woke
 *             early): the lead grows to cover it once, that one gap is off
 *             the grid, and the grid holds after it;
 *   unstamped a draw with no stamp (the view-clock control, enginehelper)
 *             gets now, and a stamped one after it never runs backwards.
 */
import { makeFrameClock } from './dawnplate-clock.mjs';

let failed = 0;
const line = (ok, what, got) => { if (!ok) failed++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}${got !== undefined ? ` (${got})` : ''}`); };

// A seeded generator, so a failure is the same failure again.
function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/*
 * A run of refreshes on the app's clock (ms): the link wakes at each
 * refresh's start plus a little, aims at the next one (`vsync`, a frame
 * latency of one), and sometimes skips the ask (the frames in flight are
 * full). The helper's clock is the app's plus `skew`; a draw arrives a trip
 * later. `opts.stall` delays one draw's arrival; `opts.early` makes one
 * ask's target two refreshes ahead.
 */
function run(hz, secs, { seed = 1, trip = (r) => 0.2 + 2.8 * r(), skip = 0.15, stall = -1, early = -1, stamp = true } = {}) {
  const r = rng(seed), period = 1000 / hz, skew = 52341.25;
  const clock = makeFrameClock();
  const out = [];
  let k = 0;
  for (let n = 0; n < secs * hz; n++) {
    const start = 1000 + n * period;
    if (n > 3 && r() < skip) continue;
    const wake = start + 0.1 + 1.4 * r();
    const sent = wake + 0.05;
    const vsync = start + (k === early ? 2 : 1) * period;
    const arrive = sent + skew + trip(r) + (k === stall ? 40 : 0);
    const m = stamp ? { draw: k % 3, vsync, sent } : { draw: k % 3 };
    out.push({ k, n, now: arrive, t: clock.time(m, arrive) });
    k++;
  }
  return { out, period, clock };
}

const gaps = (out) => out.slice(1).map((o, i) => o.t - out[i].t);
// DawnPlatePlumbing.swift's measure: a gap is on the grid when it is within 0.5 ms of a whole number (one or more) of refreshes.
const onGrid = (g, period, tol = 0.5) => g.filter((x) => { const k = Math.round(x / period); return k >= 1 && Math.abs(x - k * period) <= tol; }).length / Math.max(1, g.length);
const short = (g, period) => g.filter((x) => x < period / 2).length;

for (const hz of [120, 60]) {
  const { out, period, clock } = run(hz, 20, { seed: hz });
  const settled = out.filter((o) => o.n >= hz); // after the first second
  const g = gaps(settled);
  const st = clock.state();
  line(onGrid(g, period) === 1 && short(g, period) === 0 && st.moves <= 12,
    `grid ${hz} Hz: after the first second every gap is whole refreshes, none under half of one, few corrections`,
    `${(onGrid(g, period) * 100).toFixed(2)}% on grid of ${g.length}, ${short(g, period)} short, ${st.moves} moves, period ${st.periodMs} ms, lead ${st.leadMs} ms`);

  const steady = run(hz, 5, { seed: hz + 1, trip: () => 1.25 });
  const gs = gaps(steady.out.slice(2));
  const worst = Math.max(...gs.map((x) => Math.abs(x - Math.round(x / steady.period) * steady.period)));
  line(worst < 1e-6, `steady ${hz} Hz: with a fixed trip every gap after the first two is exact`, `worst ${worst.toExponential(1)} ms`);

  const control = run(hz, 20, { seed: hz, stamp: false });
  const gc = gaps(control.out.filter((o) => o.n >= hz));
  line(onGrid(gc, period) < 0.9,
    `control ${hz} Hz: arrival times (the old frame clock) fail the same bar`,
    `${(onGrid(gc, period) * 100).toFixed(1)}% on grid, ${short(gc, period)} gaps under half a refresh`);

  const ahead = out.filter((o) => o.t > o.now + 1e-9).length;
  const back = out.slice(1).filter((o, i) => o.t < out[i].t).length;
  line(ahead === 0 && back === 0, `past ${hz} Hz: no frame time after the helper's now, none before the last`, `${ahead} ahead, ${back} backwards`);
}

{
  const calm = run(120, 4, { seed: 7 });
  const s = run(120, 4, { seed: 7, stall: 200 });
  const at = s.out.findIndex((o) => o.k === 200);
  line(Math.abs(s.out[at].t - calm.out[at].t) < 1e-9 && s.clock.state().offsetMs === calm.clock.state().offsetMs && s.out[at].now - s.out[at].t > 40,
    'stall: a draw 40 ms late gets its refresh\'s time, and the offset does not move',
    `${(s.out[at].now - s.out[at].t).toFixed(1)} ms behind its arrival`);
}

{
  const { out, period, clock } = run(120, 10, { seed: 9, trip: () => 1, early: 600 });
  const g = gaps(out.slice(2));
  const off = g.length - Math.round(onGrid(g, period) * g.length);
  const after = gaps(out.filter((o) => o.k > 601));
  line(off === 1 && onGrid(after, period) === 1 && clock.state().leadMs > 1.9 * period,
    'early: a target two refreshes ahead grows the lead once, one gap off the grid, the grid holds after',
    `${off} off grid, lead ${clock.state().leadMs} ms`);
}

{
  const clock = makeFrameClock();
  const a = clock.time({ draw: 0 }, 500);
  const b = clock.time({ draw: 1, vsync: 100 + 8.333, sent: 100.5 }, 505); // maps to 500.5 - 0 + ... must not run backwards
  const c = clock.time({ draw: 2 }, 509);
  line(a === 500 && b >= a && c === 509 && clock.state().unstamped === 2 && clock.state().stamped === 1,
    'unstamped: a draw with no stamp gets now, and a stamped one after it never runs backwards', `${a}, ${b.toFixed(3)}, ${c}`);
}

process.exit(failed ? 1 : 0);

#!/usr/bin/env node
/**
 * `npm run taplead`: the System audio tap's play queue is held near a packet
 * plus the wire's jitter (lib/tapLead.ts, PLAN 54i-13e).
 *
 * What was found: on the MacBook Pro the native app's ear heard the Mac's
 * sound 202 ms late (tapAge median 202.1 ms, n 1267, PLAN 54i-13a), about
 * 170 ms of it the page's own play queue. systemTap.ts only ever moved its
 * `nextTime` back when the queue ran dry, so the first packet's 60 ms and
 * the start-up bunch stayed in the queue for the whole show.
 *
 * What this measures, on a clock of its own: the Mac makes a 1024-frame
 * packet every 21.33 ms (Pcm.swift), it reaches the page a packet's length
 * plus 3 ms plus up to 19 ms of jitter later (the 24 to 43 ms 54i-13a read),
 * in order, the first six in one bunch; the page reads the context's clock,
 * which moves in steps: a render quantum (128 frames) at best, a whole
 * hardware buffer (512 or 1024 frames) where the audio thread renders a
 * buffer at a time, so every line runs at all three. The ear reads every 5 ms, and its tapAge is how
 * long ago the Mac made the sample then playing, the number the MacBook Pro
 * printed. With the old rule (kept here as the control) the age stays near
 * 200 ms; with tapLead it must come to the worst packet's age on arrival plus
 * the floor, play without a gap once started, hold that under the tap's clock
 * drifting 100 ppm either way, recover from a 150 ms stall of the page with
 * one underrun and drain again, keep a cushion for a stall that comes back
 * every 2, 3 or 5 s at every clock step and every 10 s at the MacBook Pro's
 * (section 5b says what decides it: the guard against how much deeper a
 * stall lands than the one before, not how many the window has seen), and the heard clock must stay exact across a squeezed
 * and a stretched packet. The ear works out each packet's span from the
 * packet's length and rate itself, not from what tapLead says it is, and
 * any gap or overlap between two packets is counted exactly. Then the wiring: systemTap.ts plays what tapLead says.
 */
import { readFileSync } from 'node:fs';
import { makeTapLead, LEAD_FLOOR_S, LEAD_WINDOW_S, LEAD_FIRST_WINDOW_S } from '../src/lib/tapLead.ts';
import { makeHeardClock } from '../src/lib/tapClock.ts';

let failed = 0;
const check = (name, ok, detail = '') => {
  if (!ok) failed++;
  console.log(`${ok ? ' ok  ' : ' FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};

const SR = 48000;
const DUR = 1024 / SR;           // one packet, 21.33 ms
const QUANTA = [128, 512, 1024]; // the steps the context's clock moves in, in frames
const BASE = 0.003;              // the bridge's least delay past a packet's length
const JITTER = 0.019;            // 24 to 43 ms old on arrival (54i-13a)
const BUNCH = 6;                 // packets that reach the page at once as the stream starts

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The rule systemTap.ts ran until 54i-13e: reset only on an underrun. */
function oldRule() {
  let next = 0, n = 0;
  return {
    place(now, duration) {
      if (next < now) next = now + (n === 0 ? 0.06 : 0.005);
      const when = next;
      next += duration;
      n += 1;
      return { when, rate: 1, duration };
    },
    stats: () => ({ underruns: null }),
  };
}

/**
 * Run `rule` for `seconds`. `quantum` is the context clock's step in frames.
 * `drift` is the tap clock's error: 1e-4 is 100 ppm slow, a packet every
 * 21.33 ms times 1.0001 of the context's time. `stalls` are [start, length]
 * spans in which the page's main thread runs nothing, so packets wait and
 * come in together at the end. `jitter` is the wire's, the 19 ms the
 * MacBook Pro read unless a line sweeps it.
 */
function run(rule, { seconds = 60, seed = 1, drift = 0, stalls = [], quantum = 128, jitter = JITTER } = {}) {
  const rand = rng(seed);
  const q = quantum / SR;
  const pieces = [];
  const stalledUntil = (t) => {
    for (const [s, d] of stalls) if (t >= s && t < s + d) return s + d;
    return t;
  };
  let lastArrival = 0;
  const n = Math.floor(seconds / (DUR * (1 + drift)));
  for (let k = 0; k < n; k++) {
    const made = k * DUR * (1 + drift) + 0.1;     // the Mac heard the packet's first frame
    let arrive = made + DUR + BASE + rand() * jitter;
    if (k < BUNCH) arrive = BUNCH * DUR * (1 + drift) + 0.1 + DUR + BASE;
    arrive = Math.max(arrive, lastArrival);
    arrive = stalledUntil(arrive);
    lastArrival = arrive;
    const now = Math.floor(arrive / q) * q;
    const p = rule.place(now, DUR);
    // The span is the ear's own: a packet's frames at the rate it plays.
    if (p) pieces.push({ when: p.when, rate: p.rate, said: p.duration, span: DUR / p.rate, wall: made, k, now });
  }
  return { pieces, stats: rule.stats() };
}

/** Every join between two packets after `from`: gaps and overlaps, exactly. */
function joins(r, from = 0) {
  let gaps = 0, overlaps = 0, worst = 0;
  const { pieces } = r;
  for (let i = 0; i + 1 < pieces.length; i++) {
    const a = pieces[i], b = pieces[i + 1];
    if (b.when < from) continue;
    const d = b.when - (a.when + a.span);
    if (d > 1e-9) gaps++;
    if (d < -1e-9) overlaps++;
    worst = Math.max(worst, Math.abs(d));
  }
  return { gaps, overlaps, worst };
}

/** The ear: every 5 ms from `from` to `to`, how old the sample playing is. */
function ageMedian(r, from, to = Infinity) {
  const ages = [];
  const { pieces } = r;
  let pi = 0;
  const end = Math.min(to, pieces[pieces.length - 1].when);
  for (let t = from; t < end; t += 0.005) {
    while (pi + 1 < pieces.length && pieces[pi + 1].when <= t) pi++;
    const p = pieces[pi];
    if (t < p.when || t > p.when + p.span) continue;
    ages.push(t - (p.wall + (t - p.when) * p.rate));
  }
  ages.sort((a, b) => a - b);
  return ages.length ? ages[ages.length >> 1] : NaN;
}

const ms = (x) => `${(x * 1000).toFixed(1)} ms`;
const droppedAfter = (r, from) => {
  // A drop is a packet that never played: a k missing between two that did.
  let d = 0;
  for (let i = 0; i + 1 < r.pieces.length; i++) if (r.pieces[i].now >= from) d += r.pieces[i + 1].k - r.pieces[i].k - 1;
  return d;
};

// The bound: the worst packet's age on arrival (a packet's length, the
// bridge's least delay and the whole jitter) plus the floor and one step of
// the context's clock (the guard tapLead holds), and 3 ms for the squeeze's
// deadband and the clock's step in the arrival.
const boundAt = (quantum) => DUR + BASE + JITTER + LEAD_FLOOR_S + quantum / SR + 0.003;
const WARM = LEAD_FIRST_WINDOW_S + 8;

// 1. The control reproduces the MacBook Pro.
{
  const r = run(oldRule(), { seconds: 60 });
  const age = ageMedian(r, WARM);
  check('the old rule keeps the start-up lead for the whole show (the 202 ms the MacBook Pro read)', age > 0.15, `tapAge median ${ms(age)} from ${WARM} s on`);
}

const heardRuns = [];
for (const quantum of QUANTA) {
  const BOUND = boundAt(quantum);
  const at = `[clock step ${quantum} frames]`;

  // 2. The new rule drains it and plays without a gap.
  {
    const r = run(makeTapLead(), { seconds: 60, quantum });
    if (quantum === 128) heardRuns.push(r);
    const age = ageMedian(r, WARM);
    const j = joins(r, 1);
    check(`${at} tapLead brings tapAge to a packet plus the jitter plus the guard (at most ${ms(BOUND)})`, age <= BOUND && age > DUR + BASE,
      `median ${ms(age)} from ${WARM} s on; dropped ${r.stats.dropped}, squeezed ${r.stats.squeezed}, stretched ${r.stats.stretched}, clock step seen ${ms(r.stats.clockStep ?? NaN)}`);
    check(`${at} and plays without a gap or an overlap once started`, j.gaps === 0 && j.overlaps === 0 && r.stats.underruns === 0,
      `${j.gaps} gaps, ${j.overlaps} overlaps, ${r.stats.underruns} underruns`);
    check(`${at} it drains by dropping the start-up bunch once, then drops nothing`, r.stats.dropped >= 3 && r.stats.dropped <= BUNCH + 3 && droppedAfter(r, WARM) === 0,
      `${r.stats.dropped} dropped, ${droppedAfter(r, WARM)} of them after ${WARM} s`);
  }

  // 3. The tap's clock drifting either way.
  for (const drift of [1e-4, -1e-4, 3e-4, -3e-4]) {
    const r = run(makeTapLead(), { seconds: 240, drift, seed: 7, quantum });
    if (quantum === 128 && drift === 3e-4) heardRuns.push(r);
    const late = ageMedian(r, 180);
    const j = joins(r, 1);
    // A fast tap clock grows the slack all the time, so the window's least
    // slack is its oldest, behind the newest by the window times the drift
    // (4.5 ms at 300 ppm): the bound carries that lag, which is the price
    // of a window long enough to remember a stall.
    const lag = drift < 0 ? LEAD_WINDOW_S * -drift : 0;
    const ok = late <= BOUND + lag && j.gaps === 0 && j.overlaps === 0 && r.stats.underruns === 0;
    check(`${at} with the tap's clock ${drift > 0 ? 'slow' : 'fast'} by ${Math.abs(drift) * 1e6} ppm the lead holds for four minutes (at most ${ms(BOUND + lag)})`, ok,
      `tapAge median ${ms(late)} in the last minute, ${j.gaps} gaps, ${j.overlaps} overlaps, ${r.stats.underruns} underruns, ${r.stats.squeezed} squeezed, ${r.stats.stretched} stretched, ${r.stats.dropped} dropped`);
  }

  // 4. A stall of the page.
  {
    const r = run(makeTapLead(), { seconds: 90, stalls: [[30, 0.15]], quantum });
    const after = ageMedian(r, 30 + LEAD_WINDOW_S + 4, 90);
    const j = joins(r, 31);
    check(`${at} after a 150 ms stall of the page the queue underruns once and drains again`, r.stats.underruns === 1 && after <= BOUND && j.gaps === 0 && j.overlaps === 0,
      `${r.stats.underruns} underruns in all, tapAge median ${ms(after)} from ${30 + LEAD_WINDOW_S + 4} s, ${j.gaps} gaps and ${j.overlaps} overlaps after 31 s`);
  }

  // 5. A stall that comes back: the window keeps the cushion it needs, so
  // only the first one underruns. What it keeps is the guard (the floor and
  // the clock's step) above the shallowest stall still in the window, so a
  // stall is held when it lands no more than the guard deeper than that one.
  // Every 2, 3 or 5 s that holds at every clock step. Every 10 s is 5b's.
  for (const period of [2, 3, 5]) {
    const stalls = [];
    for (let s = 10; s < 90; s += period) stalls.push([s, 0.04]);
    const r = run(makeTapLead(), { seconds: 90, stalls, quantum });
    const j = joins(r, 10 + period + 1);
    check(`${at} a 40 ms stall every ${period} s is held with a cushion after the first`, j.gaps === 0 && j.overlaps === 0 && r.stats.underruns <= 1,
      `${r.stats.underruns} underruns over ${stalls.length} stalls, ${j.gaps} gaps after ${10 + period + 1} s, tapAge median ${ms(ageMedian(r, 30))}`);
  }
}

// 5b. A 40 ms stall every 10 s (PLAN 54i-13e-stalls). 54i-13e's log wrote
// this down as the rule's limit: 3 underruns in 8 stalls at 128 frames, put
// down to the jitter and to the window holding too few stalls to have seen
// a deep one. Neither is the cause. Measured with the jitter taken out
// altogether, 70 of 290 stalls still underran, every fourth one. 10 s is
// 468.75 packets, so each stall starts a quarter of a packet later on the
// packet grid than the one before: three in four find the first packet they
// hold 5.3 ms younger (a shallower dip), and the fourth finds it 16 ms older
// (three quarters of a packet deeper). When that fourth one comes the window
// holds only the stall before it, and the queue has drained to the guard
// plus the 2 ms deadband it does not squeeze out above that one: 14.7 ms at
// 128 frames (10 + 2.7 + 2), under the 16 ms. A floor of 12 ms in place of
// 10 (16.7 ms) ended it: 0 of 290 at every jitter up to 14 ms.
//
// The MacBook Pro's context clock does not step 128 frames. Read 12-24 it
// steps 10.7 to 16 ms (512 to 768 frames), so the guard and the deadband
// there come to 22.7 to 28 ms, over the 16 ms of the walk. With no jitter
// that ends it: 0 of 290 at each of sixteen starts within a packet, at both
// steps. With jitter it does not quite, because the packet a stall catches
// can also arrive later than the one the last stall caught, by up to the
// jitter, and that adds to the walk. This section's first draft started
// every stall on the 10.000 s mark, read 0 of 1015 after the first at both
// steps and said "held at every jitter"; its review moved the start through
// a packet and found that was the luck of one phase. So the lines below
// sweep the start in sixteenths of a packet, and the bar is one stall in
// fifty at every start, not none: the worst start reads 17 of 1015 at 512
// frames and 6 at 768, and 5 and 15 of the 16 starts read none. Over all
// sixteen starts that is 82 of 16240 at 512 frames (none at 2 ms of jitter,
// 11 to 17 of 2320 at each jitter from 5 ms up) and 6 of 16240 at 768 (none
// under 17 ms of jitter). The fix that was tried and not
// built is a packet more floor: it ends the underruns at 128 frames too (82
// to 0 of 290) and costs 21.3 ms of delay in every show, for a stall the
// MacBook Pro never showed (0 underruns in 320 s).
//
// Stalls that do not keep time read the same way: with each stall up to
// half a second late (seeded), 8 in 1015 at 512 frames and 7 at 768 still
// land more than the guard deeper than the one before (at 128 frames it is
// 16 to 31 in 290, jitter by jitter), so that line's bar is one in fifty
// too.
//
// Two controls say the lines can fail. A 4 s window has forgotten the last
// stall when the next comes and underruns again and again on the same
// stalls; and at 128 frames the rule itself shows the every-fourth underrun
// above, which is the limit that stays, now with its cause.
const MBP_QUANTA = [512, 768];
const STALL_JITTERS = [0.002, 0.005, 0.008, 0.011, 0.014, 0.017, 0.019];
const STALL_SEEDS = [1, 2, 3, 4, 5];
// Where in a packet the first stall starts, in sixteenths of one. Every stall
// after it keeps the quarter-packet walk above, so sixteen starts cover each
// phase of that walk at four points.
const STALL_STARTS = Array.from({ length: 16 }, (_, k) => k * DUR / 16);
/**
 * Underruns after the first stall over every jitter and seed, and the most
 * any one run had at the first stall. `start` moves every stall that much
 * later; `late` adds up to half a second to each, its own draw per stall.
 */
function stallsEvery10(make, quantum, { start = 0, late = false } = {}) {
  let after = 0, firstMost = 0, overlaps = 0, n = 0;
  STALL_JITTERS.forEach((jitter, k) => {
    for (const seed of STALL_SEEDS) {
      // Seeded by the jitter as well as the seed: with the seed alone the
      // seven jitters shared five sets of late times, and 1015 stalls were
      // 145 counted seven times over.
      const rand = rng(seed * 7919 + k * 104729);
      const stalls = [];
      for (let s = 10; s < 300; s += 10) stalls.push([s + start + (late ? rand() * 0.5 : 0), 0.04]);
      const r = run(make(), { seconds: 300, seed, stalls, quantum, jitter });
      // An underrun is a gap: the queue starts again ahead of the clock. The
      // first stall's is over a second after it starts, late or not.
      const j = joins(r, 11);
      after += j.gaps;
      firstMost = Math.max(firstMost, r.stats.underruns - j.gaps);
      overlaps += j.overlaps;
      n += stalls.length;
    }
  });
  return { after, firstMost, overlaps, n };
}
const stallRuns = `${STALL_JITTERS.length} jitters from 2 to 19 ms, ${STALL_SEEDS.length} seeds each`;
for (const quantum of MBP_QUANTA) {
  const at = `[clock step ${quantum} frames, the MacBook Pro's]`;
  const starts = STALL_STARTS.map((start) => stallsEvery10(() => makeTapLead(), quantum, { start }));
  const worst = starts.reduce((a, b) => (b.after > a.after ? b : a));
  const clean = starts.filter((s) => s.after === 0).length;
  check(`${at} a 40 ms stall every 10 s, started at any sixteenth of a packet: no more than one in fifty underruns after the first`,
    starts.every((s) => s.after * 50 <= s.n && s.overlaps === 0 && s.firstMost <= 1),
    `worst start ${ms(STALL_STARTS[starts.indexOf(worst)])} into a packet: ${worst.after} underruns after the first stall over ${worst.n} stalls; ${clean} of ${starts.length} starts have none; at most ${Math.max(...starts.map((s) => s.firstMost))} at the first stall in any run; ${stallRuns}`);
  const off = stallsEvery10(() => makeTapLead(), quantum, { late: true });
  check(`${at} with each stall up to half a second late no more than one in fifty underruns`, off.after * 50 <= off.n && off.overlaps === 0 && off.firstMost <= 1,
    `${off.after} underruns after the first stall over ${off.n} stalls`);
  const short = stallsEvery10(() => makeTapLead({ window: 4 }), quantum);
  check(`${at} [control] a 4 s window has forgotten the last stall and underruns on the same stalls`, short.after * 50 > short.n,
    `${short.after} underruns after the first stall over ${short.n} stalls`);
}
{
  const fine = stallsEvery10(() => makeTapLead(), 128);
  check('[clock step 128 frames] [control] the limit that stays: a guard under the 16 ms the fourth stall lands deeper underruns about one stall in four', fine.after * 6 > fine.n && fine.after * 3 < fine.n,
    `${fine.after} underruns after the first stall over ${fine.n} stalls, ${stallRuns}`);
}

// 6. The heard clock across a squeezed and a stretched packet. A packet
// holds a packet's length of the Mac's sound, so 1 ms of the context's clock
// before its span ends the ear hears the sample made a packet's length less
// 1 ms times its rate after the packet's stamp. 1 ms and not less, so the
// probe is past the clock's edge allowance and truly inside the packet.
// Without the rate it reads 0.3 % of a packet's length, 0.06 ms, off. The
// runs: no drift (squeezes as the bunch drains) and 300 ppm slow (stretches).
{
  let worst = 0, pairs = 0, squeezedPairs = 0, stretchedPairs = 0;
  for (const r of heardRuns) {
    const heard = makeHeardClock(4096);
    for (const p of r.pieces) heard.scheduled(p.when, p.said, p.wall * 1000, p.rate);
    for (let i = Math.max(0, r.pieces.length - 4000); i + 1 < r.pieces.length; i++) {
      const a = r.pieces[i], b = r.pieces[i + 1];
      if (Math.abs(b.when - (a.when + a.span)) > 1e-9) continue;
      const got = heard.heardAt(a.when + a.span - 1e-3);
      const want = (a.wall + DUR - 1e-3 * a.rate) * 1000;
      worst = Math.max(worst, Math.abs(got - want));
      pairs++;
      if (a.rate > 1) squeezedPairs++;
      if (a.rate < 1) stretchedPairs++;
    }
  }
  check('the heard clock reads a squeezed and a stretched packet exactly to its end', squeezedPairs > 0 && stretchedPairs > 0 && worst < 1e-3,
    `${pairs} back-to-back pairs, ${squeezedPairs} squeezed, ${stretchedPairs} stretched, worst ${worst.toFixed(5)} ms`);
}

// 7. The wiring, read with the comments taken out so a comment that names
// the old rule or the new calls cannot pass or fail it.
{
  const raw = readFileSync(new URL('../src/lib/systemTap.ts', import.meta.url), 'utf8');
  const src = raw.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
  const placeAt = src.search(/const place = lead\.place\(ctx\.currentTime, frames \/ sr\);/);
  const bufAt = src.indexOf('ctx.createBuffer(');
  check('systemTap asks tapLead where each packet goes, before it makes a buffer', placeAt > 0 && bufAt > placeAt && /if \(!place\) return;/.test(src.slice(placeAt, bufAt)));
  check('and plays it there at the rate it said, and tells the heard clock that rate',
    /src\.start\(place\.when\);/.test(src) && /src\.playbackRate\.value = place\.rate;/.test(src) && /heard\.scheduled\(place\.when, place\.duration, stamp\.wall, place\.rate\)/.test(src));
  check('the old reset-only rule is gone', !/nextTime\s*<\s*now/.test(src) && !/let nextTime/.test(src));
}

console.log(failed ? `taplead: ${failed} check(s) failed` : 'taplead: all checks passed');
process.exit(failed ? 1 : 0);

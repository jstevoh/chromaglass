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
 * every 2, 3 or 5 s (one that comes back every 10 s or less often finds
 * the cushion part drained: the window must have seen three of them), and the heard clock must stay exact across a squeezed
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
 * come in together at the end.
 */
function run(rule, { seconds = 60, seed = 1, drift = 0, stalls = [], quantum = 128 } = {}) {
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
    let arrive = made + DUR + BASE + rand() * JITTER;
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
  // only the first one underruns. Each stall comes at another phase of the
  // packet grid and dips up to a packet plus the jitter deeper than the one
  // before, so the window must hold three of them or more to have seen the
  // deep ones: every 5 s or more often. Every 10 s the window holds one or
  // two and about one stall in three underruns (3 in 8 at 128 frames): that
  // is the limit, written down in PLAN 54i-13e's log, not checked here.
  for (const period of [2, 3, 5]) {
    const stalls = [];
    for (let s = 10; s < 90; s += period) stalls.push([s, 0.04]);
    const r = run(makeTapLead(), { seconds: 90, stalls, quantum });
    const j = joins(r, 10 + period + 1);
    check(`${at} a 40 ms stall every ${period} s is held with a cushion after the first`, j.gaps === 0 && j.overlaps === 0 && r.stats.underruns <= 1,
      `${r.stats.underruns} underruns over ${stalls.length} stalls, ${j.gaps} gaps after ${10 + period + 1} s, tapAge median ${ms(ageMedian(r, 30))}`);
  }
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

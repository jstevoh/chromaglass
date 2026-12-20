#!/usr/bin/env node
/**
 * npm run inputstamp — inputs laid at a fixed delay from when they began (PLAN 54i-2).
 *
 * The plan row: MIDI is timed when its handler runs, so how late a pad hit
 * lands wanders with how busy the page is; a constant lag is one a performer
 * adapts to. The Mac app's bridge already put CoreMIDI's driver time in each
 * message's `timeStamp`, and the page ignored it. Now useMidi passes that
 * stamp on, and with Input Delay above 0 the plate lays a gesture at its
 * stamp plus the delay (src/lib/inputStamp.ts, src/engine/heldGestures.ts).
 *
 * This drives the real halves in node:
 *
 *   1. `trustStamp`: a stamp is kept only when it is believable (positive,
 *      not in the future, under a second old); otherwise the arrival time.
 *   2. The ring (`holdInput`, `releaseInputs`): stamp order whatever the
 *      arrival order, each released on the first `now` at or past its stamp
 *      plus the delay, a delay of 0 letting all go, a full ring refusing.
 *   3. The plate's line (`makeHeldGestures`), the exact code the engine runs,
 *      on a stand-in clock: delay 0 lays at once; a held gesture waits for
 *      its frame; an already-due or untrustworthy stamp is handled; turning
 *      the delay to 0 lets the held ones go first, in order.
 *   4. The measure. Regular hits (8 a second, not locked to the frames) whose
 *      handlers run late by a modelled main-thread delay, onto 60 Hz frames.
 *      Printed: when each hit lands after it was struck, today (laid on
 *      arrival) and stamped with Input Delay 25, 40 and 60. The model's busy
 *      thread is a guess, as the plan row says (most handlers 1-9 ms late, one
 *      in seven behind a long task of 8-30 ms); a measurement on the Mac is
 *      54i-1's, and is in docs/plan/needs. What the model can show for sure:
 *      with a delay longer than the handler's lateness, only the frame's own
 *      16.7 ms of quantisation is left, whatever the thread did.
 *
 * And it fails when the feature is gone: `--break` drops the stamps (every
 * gesture stamped on arrival, as a page that ignored `timeStamp` would), and
 * must go red on part 4's spread line, so a green here is not a harness that
 * cannot see the stamp.
 */
import { trustStamp, makeInputDelay, holdInput, releaseInputs, STAMP_TRUST_MS, INPUT_DELAY_MAX_MS } from '../src/lib/inputStamp.ts';
import { makeHeldGestures, inputDelayOf } from '../src/engine/heldGestures.ts';
import { beginFixedClock, endFixedClock } from '../src/lib/showClock.ts';

const BREAK = process.argv.includes('--break');
let fails = 0;
const check = (name, ok, detail = '') => {
  if (!ok) fails++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? `  (${detail})` : ''}`);
};

// A stand-in clock: heldGestures reads performance.now(), so the run sets it.
let T = 0;
Object.defineProperty(globalThis.performance, 'now', { value: () => T, configurable: true, writable: true });

// ---------------------------------------------------------------- 1. trustStamp
console.log('\n1. trustStamp');
check('missing stamp is now', trustStamp(undefined, 5000) === 5000);
check('zero stamp is now', trustStamp(0, 5000) === 5000);
check('NaN stamp is now', trustStamp(NaN, 5000) === 5000);
check('future stamp is now', trustStamp(5001, 5000) === 5000);
check('a stamp a second old is now', trustStamp(5000 - STAMP_TRUST_MS, 5000) === 5000);
check('a stamp just under a second old stands', trustStamp(5000 - STAMP_TRUST_MS + 1, 5000) === 5000 - STAMP_TRUST_MS + 1);
check('a fresh stamp stands', trustStamp(4988, 5000) === 4988);

// ---------------------------------------------------------------- 2. the ring
console.log('\n2. the ring');
{
  const line = makeInputDelay(8);
  holdInput(line, 30, 'c'); holdInput(line, 10, 'a'); holdInput(line, 20, 'b');
  const out = [];
  releaseInputs(line, 1e9, 0, (x) => out.push(x));
  check('released in stamp order, whatever the arrival order', out.join('') === 'abc', out.join(''));
}
{
  const line = makeInputDelay(8);
  holdInput(line, 100, 'x');
  const n1 = releaseInputs(line, 139.9, 40, () => {});
  const n2 = releaseInputs(line, 140, 40, () => {});
  check('held until its stamp plus the delay, released then', n1 === 0 && n2 === 1, `before ${n1}, at ${n2}`);
}
{
  const line = makeInputDelay(8);
  for (let i = 0; i < 5; i++) holdInput(line, 1000 + i, i);
  const n = releaseInputs(line, 1000, 0, () => {});
  check('a delay of 0 lets every held input go', n === 5 && line.count === 0, `${n} released`);
}
{
  const line = makeInputDelay(4);
  const took = [0, 1, 2, 3, 4].map((i) => holdInput(line, i, i));
  check('a full ring refuses the fifth (the caller lays it now)', took.join() === 'true,true,true,true,false', took.join());
  // Wrap: release two, hold two more out of order, all four come out in order.
  releaseInputs(line, 1.5, 0.1, () => {});
  holdInput(line, 9, 9); holdInput(line, 5, 5);
  const out = [];
  releaseInputs(line, 1e9, 0, (x) => out.push(x));
  check('order survives the ring wrapping', out.join() === '2,3,5,9', out.join());
}

// ---------------------------------------------------------------- 3. the plate's line
console.log('\n3. the plate\'s line (engine/heldGestures.ts)');
const settings = { current: { inputDelay: 0 } };
const laid = [];
const held = makeHeldGestures(settings, (g) => laid.push([g.id, T]));
const g = (id) => ({ tool: 'drop', x: 0.5, y: 0.5, layer: 0, amount: 1, id });
{
  laid.length = 0; settings.current.inputDelay = 0; T = 1000;
  held.applyGestureAt(g(1), 995);
  check('delay 0: laid on arrival, as before', laid.length === 1 && held.heldCount() === 0);
}
{
  laid.length = 0; settings.current.inputDelay = 40; T = 2000;
  held.applyGestureAt(g(2), 1990);
  const heldNow = held.heldCount();
  T = 2016.7; held.releaseHeld(T);
  const before = laid.length;
  T = 2033.4; held.releaseHeld(T);
  check('delay 40: held, then laid on the first frame at or past stamp + 40',
    heldNow === 1 && before === 0 && laid.length === 1 && laid[0][1] === 2033.4, `held ${heldNow}, laid at ${laid[0]?.[1]}`);
}
{
  laid.length = 0; settings.current.inputDelay = 40; T = 3000;
  held.applyGestureAt(g(3), 2950);
  check('a stamp older than the delay is laid at once', laid.length === 1 && held.heldCount() === 0);
  held.applyGestureAt(g(4), 3000 - 5000);
  check('an untrustworthy stamp is taken as arrival and held', held.heldCount() === 1);
  T = 3040; held.releaseHeld(T);
  check('...and laid at arrival + 40', laid.length === 2 && laid[1][1] === 3040);
}
{
  laid.length = 0; settings.current.inputDelay = 40; T = 4000;
  held.applyGestureAt(g(5), 3995); held.applyGestureAt(g(6), 3998);
  settings.current.inputDelay = 0;
  held.applyGestureAt(g(7), 4000);
  check('delay turned to 0: the held go first, in order, then the new one',
    laid.map((x) => x[0]).join() === '5,6,7' && held.heldCount() === 0, laid.map((x) => x[0]).join());
}
{
  // A render (Record, a song rendered offline) runs on the fixed show clock,
  // where wall time means nothing: a gesture held against it would land at
  // whatever frame the render happened to reach. It is laid at once.
  laid.length = 0; settings.current.inputDelay = 40; T = 5000;
  beginFixedClock(60);
  try {
    held.applyGestureAt(g(8), 4995);
    check('on the fixed clock of a render: laid at once, never held', laid.length === 1 && held.heldCount() === 0, `laid ${laid.length}, held ${held.heldCount()}`);
  } finally { endFixedClock(); }
}
{
  // A full line lays the newest at once: late, never lost. 256 held, then a
  // 257th with no frame between.
  laid.length = 0; settings.current.inputDelay = 40; T = 6000;
  for (let i = 0; i < 256; i++) held.applyGestureAt(g(1000 + i), 5999);
  const full = held.heldCount();
  held.applyGestureAt(g(2000), 5999);
  check('a full line lays the next gesture at once, and keeps what it holds',
    full === 256 && laid.length === 1 && laid[0][0] === 2000 && held.heldCount() === 256, `held ${full}, then laid ${laid.map((x) => x[0]).join()}`);
  T = 6100; held.releaseHeld(T);
  check('...and lets all it held go when they are due', held.heldCount() === 0 && laid.length === 257);
}
check('the setting is clamped to the slider', inputDelayOf({ inputDelay: 500 }) === INPUT_DELAY_MAX_MS && inputDelayOf({ inputDelay: -3 }) === 0 && inputDelayOf({}) === 0);

// ---------------------------------------------------------------- 4. the measure
console.log('\n4. regular hits through a busy main thread, onto 60 Hz frames');
// Seeded, so the numbers are the same on every machine (mulberry32).
let seed = 0x5eed;
const rand = () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const FRAME = 1000 / 60;
const HITS = 2000;
const struck = [], arrives = [];
for (let i = 0; i < HITS; i++) {
  // A steady 8 a second (123 ms apart, not a multiple of half a frame, so the
  // hits fall at every phase of the frame and not at two), a player's few ms
  // of their own.
  const t = 10_000 + i * 123 + rand() * 3;
  const late = rand() < 1 / 7 ? 8 + rand() * 22 : 1 + rand() * 8;
  struck.push(t); arrives.push(t + late);
}
const stats = (xs) => {
  const s = [...xs].sort((a, b) => a - b);
  const q = (p) => s[Math.min(s.length - 1, Math.floor(p * s.length))];
  const mean = s.reduce((a, b) => a + b, 0) / s.length;
  const sd = Math.sqrt(s.reduce((a, b) => a + (b - mean) ** 2, 0) / s.length);
  return { mean, sd, p5: q(0.05), p95: q(0.95), spread: q(0.95) - q(0.05) };
};
/**
 * Run the hits through the real line. Events in time order: a hit's handler
 * (`applyGestureAt` with the driver's stamp) and each frame's head
 * (`releaseHeld`). A gesture laid between frames enters the next frame's
 * step, one laid at a frame's head enters that frame: its lag is that frame's
 * time minus when it was struck. The frames here are never late: on the
 * worker they are not, but on the page's own thread a long task that holds
 * a handler back holds the frame too, which this model leaves out.
 */
function run(delay, stamped) {
  settings.current.inputDelay = delay;
  const landed = new Float64Array(HITS).fill(NaN);
  const count = new Uint16Array(HITS);
  const line = makeHeldGestures(settings, (gg) => { count[gg.id]++; landed[gg.id] = Math.ceil((T - 1e-9) / FRAME) * FRAME; });
  let f = Math.ceil(struck[0] / FRAME);
  for (let i = 0; i < HITS; i++) {
    while (f * FRAME <= arrives[i]) { T = f * FRAME; line.releaseHeld(T); f++; }
    T = arrives[i];
    line.applyGestureAt(g(i), stamped ? struck[i] : undefined);
  }
  for (let k = 0; k < 10; k++) { T = f * FRAME; line.releaseHeld(T); f++; }
  const lags = [];
  for (let i = 0; i < HITS; i++) lags.push(landed[i] - struck[i]);
  return { ...stats(lags), once: count.every((c) => c === 1) };
}
const fmt = (s) => `mean ${s.mean.toFixed(1)} ms, sd ${s.sd.toFixed(1)}, 5-95% ${s.p5.toFixed(1)}..${s.p95.toFixed(1)} (spread ${s.spread.toFixed(1)})`;
const today = run(0, true);
console.log(`     today (laid on arrival):       ${fmt(today)}`);
const rows = {};
for (const d of [25, 40, 60]) {
  rows[d] = run(d, !BREAK);
  console.log(`     Input Delay ${String(d).padStart(2)} ms${BREAK ? ' (unstamped)' : ', stamped'}: ${fmt(rows[d])}`);
}
check('today the lag wanders by more than a frame', today.spread > FRAME + 1, `spread ${today.spread.toFixed(1)} ms`);
check('at 40 ms the spread is the frame\'s quantisation alone (under 17 ms)', rows[40].spread <= FRAME + 0.5, `spread ${rows[40].spread.toFixed(1)} ms, today ${today.spread.toFixed(1)}`);
check('at 40 ms the lag is the delay plus half a frame', Math.abs(rows[40].mean - (40 + FRAME / 2)) < 2, `mean ${rows[40].mean.toFixed(1)} ms`);
check('at 25 ms, shorter than the longest handler, the spread is still narrower than today', rows[25].spread < today.spread - 5, `spread ${rows[25].spread.toFixed(1)} ms, today ${today.spread.toFixed(1)}`);
check('every hit landed exactly once, today and at every delay', today.once && [25, 40, 60].every((d) => rows[d].once));

console.log(fails ? `\n${fails} FAIL` : '\nall ok');
process.exit(fails ? 1 : 0);

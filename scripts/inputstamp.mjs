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
import { readFileSync } from 'node:fs';
import { SettingRide, rideSlot, rideOfPatch } from '../src/lib/ride.ts';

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

// The same 2,000 hand times as a fader ride (54i-2d): each write is a position of the fader,
// and the lag is from the hand making it to the first frame that draws it. A ride never went
// through applyGesture, so until 54i-2d it was drawn on arrival whatever Input Delay said:
// the "today" row is that, and it wanders exactly as the hits above do.
function rideRun(delay, stamped) {
  const r = new SettingRide();
  const base = { inputDelay: delay, level: -1 };
  r.observe(base);
  const s = rideSlot();
  const landed = new Float64Array(HITS).fill(NaN);
  let last = -1;
  const frame = (t) => { T = t; const v = r.lay(base, () => true, s).level; if (v !== last) { landed[v] = t; last = v; } };
  let f = Math.ceil(struck[0] / FRAME);
  for (let i = 0; i < HITS; i++) {
    while (f * FRAME <= arrives[i]) { frame(f * FRAME); f++; }
    T = arrives[i];
    r.write('level', i, stamped ? struck[i] : undefined);
  }
  for (let k = 0; k < 10; k++) { frame(f * FRAME); f++; }
  const lags = []; for (let i = 0; i < HITS; i++) lags.push(landed[i] - struck[i]);
  return { ...stats(lags), all: landed.every((x) => !Number.isNaN(x)) };
}
const rideToday = rideRun(0, true);
console.log(`     a fader ride today (drawn on arrival): ${fmt(rideToday)}`);
const rideRows = {};
for (const d of [25, 40, 60]) {
  rideRows[d] = rideRun(d, !BREAK);
  console.log(`     a fader ride, Input Delay ${String(d).padStart(2)} ms${BREAK ? ' (unstamped)' : ', stamped'}: ${fmt(rideRows[d])}`);
}
check('a ride today reaches the plate a wandering time after the hand moved (more than a frame)', rideToday.spread > FRAME + 1, `spread ${rideToday.spread.toFixed(1)} ms`);
check('a ride at 40 ms: the spread is the frame\'s quantisation alone (under 17 ms)', rideRows[40].spread <= FRAME + 0.5, `spread ${rideRows[40].spread.toFixed(1)} ms, today ${rideToday.spread.toFixed(1)}`);
check('a ride at 40 ms: the lag is the delay plus half a frame', Math.abs(rideRows[40].mean - (40 + FRAME / 2)) < 2, `mean ${rideRows[40].mean.toFixed(1)} ms`);
check('every position of the ride was drawn, today and at every delay', rideToday.all && [25, 40, 60].every((d) => rideRows[d].all));

// 5. A fader ride (54i-2d). A fader is a value over time, not an onset, so it cannot share
// the gestures' line: the newest position has to reach the soft takeover and the desk's own
// number the moment it is written (a takeover that read a 40 ms old position would catch the
// dial late, and a number that trailed the hand would read as a sticky fader), and only the
// plate waits. So the ride holds each written value until its own stamp plus the delay, and
// until then lays over the settings what the plate drew before it.
//
// The trap these lines are built around: React is told of a ride within a few milliseconds
// (the first write of a ride arms the flush with no wait), so the settings the plate is
// handed catch up with the hand long before the write is due. "Leave the settings alone
// until the write is due" therefore lands the write early, the moment React has it. The
// plate has to be laid the OLD number over settings that already hold the new one, which is
// what "keeps the old value over settings that have already caught up" asks.
console.log('\n5. a fader ride (lib/ride.ts)');
{
  const all = () => true;
  const stamp = (at) => (BREAK ? undefined : at);
  const ride = new SettingRide();
  let live = { inputDelay: 0, dimmer: 0.2, speed: 1 };
  const slot = rideSlot();
  const aheadSlot = rideSlot();
  const drawn = (k) => ride.lay(live, all, slot)[k];
  const ahead = (k) => ride.ahead(live, all, aheadSlot)[k];
  const see = () => ride.observe(live);
  // React's side, as App does it: the ride's flush drains what is new into the settings, and
  // the next render shows the ride what the settings now hold.
  const tell = () => { const p = ride.drain(); if (p) live = { ...live, ...p }; see(); return p; };
  const setDelay = (d) => { live = { ...live, inputDelay: d }; see(); };
  see();

  T = 300_000;
  ride.write('dimmer', 0.5, stamp(T - 10));
  check('Input Delay 0: a ridden value is drawn the moment it is written, as today', drawn('dimmer') === 0.5);

  setDelay(40);
  T = 301_000;
  ride.write('dimmer', 0.7, stamp(T - 10));
  check('Input Delay 40: the plate still draws the old value when the write arrives', drawn('dimmer') === 0.5, `drew ${drawn('dimmer')}`);
  check('the soft takeover reads the new value at once', ride.read('dimmer', live) === 0.7);
  check('a reader that must not wait (the cast) is laid the new value at once', ahead('dimmer') === 0.7, `saw ${ahead('dimmer')}`);
  const told = tell();
  check('React is handed the new value as before, not when the plate lands it', told?.dimmer === 0.7);
  T = 301_010;
  check('the plate keeps the old value over settings that have already caught up', live.dimmer === 0.7 && drawn('dimmer') === 0.5, `drew ${drawn('dimmer')}`);
  T = 301_029.9;
  check('a tenth of a millisecond before its time it is still the old value', drawn('dimmer') === 0.5);
  T = 301_030;
  check('it lands 40 ms after the hand made it, not after it arrived', drawn('dimmer') === 0.7, `drew ${drawn('dimmer')}`);
  check('at rest nothing is laid over the settings (the plate reads the object itself)', ride.lay(live, all, slot) === live);

  // A ride: five positions 5 ms apart, each arriving 12 ms after the hand made it, React told
  // part way through. The plate is read every millisecond and the walk is where it changed.
  const made = [0, 5, 10, 15, 20];
  const vals = [0.9, 0.8, 0.7, 0.6, 0.5];
  const seen = [];
  let next = 0;
  for (let ms = 0; ms <= 80; ms++) {
    T = 302_000 + ms;
    while (next < made.length && made[next] + 12 <= ms) { ride.write('speed', vals[next], stamp(302_000 + made[next])); next++; }
    if (ms === 30) tell();
    const v = drawn('speed');
    if (seen.length === 0 || seen[seen.length - 1][1] !== v) seen.push([ms, v]);
  }
  const walk = seen.map(([ms, v]) => `${ms}:${v}`).join(' ');
  check('a ride lands each position 40 ms after it was made, in order', walk === '0:1 40:0.9 45:0.8 50:0.7 55:0.6 60:0.5', walk);
  tell();
  check('and rests on the newest, with nothing left laid over the settings', live.speed === 0.5 && ride.lay(live, all, slot) === live);

  T = 303_000;
  ride.write('dimmer', 0.9, stamp(T - 55));
  check('a write that arrives later than the delay is drawn at once', drawn('dimmer') === 0.9, `drew ${drawn('dimmer')}`);

  T = 304_000;
  ride.write('dimmer', 0.3);
  T = 304_039.9;
  const early = drawn('dimmer');
  T = 304_040;
  check('a write with no stamp (the DAW bridge\'s slots) is held the delay from its arrival', early === 0.9 && drawn('dimmer') === 0.3, `${early} then ${drawn('dimmer')}`);

  T = 305_000;
  ride.write('dimmer', 0.25, stamp(T - 5));
  const heldAt = drawn('dimmer');
  setDelay(0);
  check('Input Delay turned to 0 lets a held write go at the next frame', heldAt === 0.3 && drawn('dimmer') === 0.25, `${heldAt} then ${drawn('dimmer')}`);

  setDelay(40);
  beginFixedClock(60);
  try {
    T = 306_000;
    ride.write('dimmer', 0.35, stamp(T - 5));
    check('under a fixed clock (an export, a check) nothing is held', drawn('dimmer') === 0.35, `drew ${drawn('dimmer')}`);
  } finally { endFixedClock(); }

  // Somebody else sets the key while a write is held: a preset, or the desk's own slider.
  // Their value shows at once (the ride lets go of the key, as it always has), and the write
  // that was dropped must not come back: its time passes while the hand's NEXT ride on the
  // same key is still held, and that ride must not land early on the dropped write's clock.
  tell();
  T = 307_000;
  ride.write('dimmer', 0.55, stamp(T - 5));
  live = { ...live, dimmer: 0.8 };
  see();
  const theirs = drawn('dimmer');
  T = 307_010;
  ride.write('dimmer', 0.6, stamp(T - 2));
  T = 307_040;
  const between = drawn('dimmer');
  T = 307_048;
  check('somebody else\'s edit takes the key back at once, and the write it dropped never lands the next ride early',
    theirs === 0.8 && between === 0.8 && drawn('dimmer') === 0.6, `${theirs}, ${between}, ${drawn('dimmer')}`);

  // More writes inside one delay than the line holds (256): the 257th finds it full, so all
  // that was held lands in order and the 257th with it, and the rest are held behind it.
  tell();
  T = 308_000;
  for (let i = 1; i <= 300; i++) ride.write('speed', i, stamp(T - 1));
  const burst = drawn('speed');
  T = 308_100;
  check('a full line loses nothing: what was held lands, and 300 writes rest on the newest', burst === 257 && drawn('speed') === 300, `${burst} then ${drawn('speed')}`);

  // A new show forgets the ride. A write still held from the old show must not be drawn in
  // the new one, and must not land the new show's first ride early when its time comes.
  T = 309_000;
  ride.write('dimmer', 0.15, stamp(T - 1));
  ride.reset();
  live = { ...live, dimmer: 0.4 }; see();
  T = 309_010;
  ride.write('dimmer', 0.45, stamp(T - 1));
  const after = drawn('dimmer');
  T = 309_045;
  const mid = drawn('dimmer');
  T = 309_049;
  check('reset forgets what was held: the next ride starts from the settings', after === 0.4 && mid === 0.4 && drawn('dimmer') === 0.45, `${after}, ${mid}, ${drawn('dimmer')}`);
}

// A phone's fader does not reach the plate through `rideSetting` on its own: it arrives as a
// settings patch, and a patch can be a ride (a fader, an xy pad: numbers only) or an edit (a
// toggle, a pick, a tile that sets a group). `rideOfPatch` is the one place that tells them
// apart, and the display's `patch` case (src/app/useRemote.ts, its wiring held by
// `npm run remotestamp`) does what it says: a ride's keys go to the ride's line with the
// phone's stamp, anything else keeps the 50 ms batch it always had. The rule has three parts,
// each with its lines below. With no Input Delay nothing is a ride, so the default is today's
// path to the byte. A patch with any value that is not a finite number is not a ride, whole:
// splitting it would land one intention at two times. And on a fixed clock (a film, a check
// stepping time itself) nothing is a ride, for the reason the plate's line holds nothing there.
{
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  check('a fader\'s patch at 40 ms is a ride: its one key and value',
    same(rideOfPatch({ dimmer: 0.5 }, 40), [['dimmer', 0.5]]), JSON.stringify(rideOfPatch({ dimmer: 0.5 }, 40)));
  check('an xy pad\'s two keys are one ride, in the order they were sent',
    same(rideOfPatch({ swirl: 0.2, flow: 0.9 }, 25), [['swirl', 0.2], ['flow', 0.9]]), JSON.stringify(rideOfPatch({ swirl: 0.2, flow: 0.9 }, 25)));
  check('with no Input Delay a patch of numbers is still a ride (0, none, negative, not a number)',
    [0, undefined, null, -5, NaN, '40'].every((d) => same(rideOfPatch({ dimmer: 0.5 }, d), [['dimmer', 0.5]])));
  check('a patch that carries anything but finite numbers is not a ride, whole',
    [{ dimmer: 0.5, bloom: true }, { dimmer: NaN }, { dimmer: Infinity }, { dimmer: '0.5' }, { dimmer: 0.5, palette: ['#fff'] }, { dimmer: null }]
      .every((p) => rideOfPatch(p, 40) === null));
  check('nothing to ride: an empty patch, none at all, a list, a bare number, a word',
    [{}, null, undefined, [0.5], 0.5, 'dimmer'].every((p) => rideOfPatch(p, 40) === null));
  beginFixedClock(60);
  let fixed;
  try { fixed = rideOfPatch({ dimmer: 0.5 }, 40); } finally { endFixedClock(); }
  check('on a fixed clock nothing is a ride, and it is one again when the clock is let go',
    fixed === null && same(rideOfPatch({ dimmer: 0.5 }, 40), [['dimmer', 0.5]]));
}

// A struck note is not a gesture: `fireEnvelopes` restarts the envelopes, `noteVoice` starts or
// ends a voice, and until 54i-2d both ran the moment their message arrived. A pad that pours
// AND strikes the envelopes was therefore heard twice: the pour at its stamp plus the delay, the
// envelope up to the whole delay ahead of it. They go on the line the gestures use (`actAt`),
// so one release at the head of the frame lands everything the hands did in the order they did
// it. An act records the clock when it RUNS, which is what the engine's note voice reads its
// start time from.
console.log('\n6. a struck note and a note\'s voice on the hands\' line (engine/heldGestures.ts)');
{
  const box = { current: { inputDelay: 0 } };
  const order = [];
  const notes = makeHeldGestures(box, (gg) => order.push(`g${gg.id}@${T}`));
  const stamp = (at) => (BREAK ? undefined : at);
  const strike = (name, at) => notes.actAt(() => order.push(`${name}@${T}`), at);
  const frame = (t) => { T = t; notes.releaseHeld(T); };
  const names = () => order.map((o) => o.split('@')[0]).join(' ');
  {
    box.current.inputDelay = 0; T = 1000; order.length = 0;
    strike('s1', stamp(995));
    check('delay 0: a struck note fires on arrival, as before', order.join(' ') === 's1@1000' && notes.heldCount() === 0, order.join(' '));
  }
  {
    box.current.inputDelay = 40; T = 2000; order.length = 0;
    strike('s2', stamp(1990));
    const onArrival = order.length;
    frame(2029.9);
    const early = order.length;
    frame(2030);
    check('Input Delay 40: a struck note waits for its own time (stamp + 40), not for its arrival', onArrival === 0 && early === 0 && order.join(' ') === 's2@2030', `${onArrival} on arrival, ${early} a tenth early, then ${order.join(' ')}`);
  }
  {
    // useMidi hands a pad's note to `noteStruck` ahead of its bindings, so the strike is made
    // first and the pad's gesture second, both with the note's one stamp.
    box.current.inputDelay = 40; T = 3000; order.length = 0;
    strike('s3', stamp(2992));
    notes.applyGestureAt(g(3), stamp(2992));
    const onArrival = order.length;
    frame(3031.9);
    const early = order.length;
    frame(3032);
    check('a pad\'s strike and its gesture, one stamp: the same frame, in the order made', onArrival === 0 && early === 0 && order.join(' ') === 's3@3032 g3@3032', `${onArrival} on arrival, ${early} early, then ${order.join(' ')}`);
  }
  {
    // Made in the order s4 g5 g4 s5, arrived in the order g4 s4 s5 g5.
    box.current.inputDelay = 40; T = 4000; order.length = 0;
    notes.applyGestureAt(g(4), stamp(3996));
    strike('s4', stamp(3990));
    strike('s5', stamp(3998));
    notes.applyGestureAt(g(5), stamp(3994));
    frame(4040);
    check('strikes among gestures land in the order the hands made them, not the order they arrived', names() === 's4 g5 g4 s5', names());
  }
  {
    box.current.inputDelay = 40; T = 5000; order.length = 0;
    strike('late', stamp(4950));
    check('a struck note that arrives later than the delay fires at once', order.join(' ') === 'late@5000', order.join(' '));
  }
  {
    box.current.inputDelay = 40; T = 6000; order.length = 0;
    notes.actAt(() => order.push(`bare@${T}`));
    frame(6039.9);
    const early = order.length;
    frame(6040);
    check('a struck note with no stamp is held the delay from its arrival', early === 0 && order.join(' ') === 'bare@6040', `${early} early, then ${order.join(' ')}`);
  }
  {
    // A note-on is held, the player turns the delay to 0, the note-off arrives. Run on arrival
    // the note-off would end a voice that has not begun, and the note-on would then start one
    // that nothing ends.
    box.current.inputDelay = 40; T = 7000; order.length = 0;
    strike('on', stamp(6995));
    box.current.inputDelay = 0; T = 7005;
    strike('off', stamp(7003));
    check('Input Delay turned to 0 with a note-on held: the note-off still lands after it', order.join(' ') === 'on@7005 off@7005' && notes.heldCount() === 0, order.join(' '));
  }
  {
    // The same on a full line (256 held): a gesture that meets one is laid at once, ahead of
    // the line, which loses nothing. A note-off laid ahead of its own note-on would lose the
    // note's end, so an act that meets a full line lets the line go first.
    box.current.inputDelay = 40; T = 8000; order.length = 0;
    strike('on', stamp(7999));
    for (let i = 0; i < 255; i++) notes.applyGestureAt(g(100 + i), stamp(7999));
    const full = notes.heldCount();
    strike('off', stamp(7999));
    check('a full line loses nothing and keeps a note\'s order: what was held lands, then the note-off', full === 256 && order.length === 257 && order[0] === 'on@8000' && order[256] === 'off@8000' && notes.heldCount() === 0, `${full} held, ${order.length} landed, first ${order[0]}, last ${order[order.length - 1]}, ${notes.heldCount()} left`);
  }
  {
    box.current.inputDelay = 40; T = 9000; order.length = 0;
    beginFixedClock(60);
    try {
      strike('fixed', stamp(8995));
      check('on the fixed clock of a render a struck note fires at once, never held', order.join(' ') === 'fixed@9000' && notes.heldCount() === 0, order.join(' '));
    } finally { endFixedClock(); }
  }
}

// ---------------------------------------------------------------- 7. the stamp reaches the lines
// Parts 5 and 6 hold the ride's line and the notes' door to known answers, but they call `write` and `actAt` with
// the stamp already in hand. In the app the stamp gets there through six files (the MIDI hook, the app's controller
// wiring, the page's side of the worker hop, the worker's host, the engine's acts, the app's ride), and each hop
// is one plain argument that can be dropped with nothing going red: a strike or a ride with no stamp is still
// held, only from its arrival, which is the main thread's jitter all over again (the "today" rows of part 4).
// Nothing in node can drive those hops for real (a React hook, a worker's message handler, an engine that wants
// a GPU device), so this part reads the source instead, the way `npm run touchtime` (its part 4) does for the
// phone's touch stamp: one line a hop, each naming the argument that has to be passed on. Comments are cut
// first, so a call that is commented out cannot stand in for one that runs, and white space is folded, so a
// call wrapped over two lines still reads as itself. Every kind of comment is cut: a `//` line, a block on
// lines of its own, and a block that trails a statement or sits inside one. The first cut took only a block
// that began its line, and that let a commented call through: with the worker host's call reworded to drop
// the stamp and the stamped call left beside it in a trailing block, the worker host's line read the
// comment and stayed green (0 FAIL; 1 FAIL with this cut). A quoted string is stepped over whole, so the
// two slashes of an address or the slash and star of a file pattern inside one are not taken for a
// comment's start. The cut is a pattern, not a parser: it does not know a template literal or a regular
// expression, and an apostrophe in a sentence of markup can pair with a later one on its line, so a file
// could still be cut wrongly one day. When this was written it was held against the TypeScript parser's
// own tokens (every leaf of `ts.createSourceFile`, white space taken out of both) for the eight files
// this part reads and for `useRemote.ts`, which `npm run remotestamp` cuts the same way: the same text in
// all nine. `--break` does not reach this part (it drops the stamp inside this script, not in the app's
// source).
console.log('\n7. the stamp reaches the lines: every hop passes it on (source wiring)');
{
  const code = (p) => readFileSync(p, 'utf8')
    .replace(/("(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*')|\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, (cut, quoted) => quoted ?? '')
    .replace(/\s+/g, ' ');
  const count = (text, re) => (text.match(re) || []).length;

  // The MIDI hook. A binding's `setSetting` is counted both ways, so a third binding path added later without the
  // stamp turns this red instead of riding along unseen. The DAW bridge's slot move (`h.setSetting(sk, …)`) is
  // not a binding and has no stamp to pass: its message carries none, so it is held from its arrival (part 5).
  const midi = code('src/hooks/useMidi.ts');
  check('MIDI: a struck note hands its stamp to noteStruck', /\.noteStruck\?\.\([^;]*?, e\.at\);/.test(midi));
  const bound = count(midi, /h\.setSetting\(t\.key,/g);
  const stamped = count(midi, /h\.setSetting\(t\.key,[^;]*?, e\.at\);/g);
  check('MIDI: every bound fader and knob hands its stamp to setSetting', bound >= 1 && stamped === bound,
    `${stamped} of ${bound} calls`);

  // The app's wiring between the hook and the plate. Both branches of `setSetting` (the zoom's, which converts
  // the value first, and the plain one) end in `rideSetting`, and both have to carry the stamp.
  const ctl = code('src/app/useControllers.ts');
  check('controllers: noteStruck hands the stamp to the plate\'s fireEnvelopes',
    /noteStruck: \(velocity, source, at\) => wallRef\.current\?\.fireEnvelopes\?\.\(velocity, source, at\)/.test(ctl));
  const rides = count(ctl, /rideSetting\(/g);
  const ridesAt = count(ctl, /rideSetting\(key,[^;]*?, at\);/g);
  check('controllers: every setSetting hands the stamp to the ride, the zoom\'s included', rides >= 1 && ridesAt === rides,
    `${ridesAt} of ${rides} calls`);

  // The app's ride: the one place `write` is called.
  const app = code('src/App.tsx');
  check('app: rideSetting takes the stamp and writes the ride with it',
    /const rideSetting = useCallback\(\(key: keyof VisualizerSettings, value: number, at\?: number\) =>/.test(app) &&
    /ride\.write\(k, sanitizedVal, at\);/.test(app) && count(app, /ride\.write\(/g) === 1);

  // The worker hop, page side: a command is posted with the time it was made when it has one (a note's voice has
  // it on the event), and only otherwise with the time it is posted.
  const page = code('src/components/plateWorker.ts');
  check('worker hop: a command is posted with the time it was made when it has one',
    /const command = \(c: Command, at\?: number\) => post\(\{ type: 'command', at: at \?\? now\(\), source: 'desk', command: c \}\);/.test(page));
  check('worker hop: fireEnvelopes posts the note\'s stamp',
    /fireEnvelopes: \(velocity, from, at\) => command\(\{ op: 'envelopes', velocity, from \}, at\)/.test(page));
  check('worker hop: noteVoice posts the event\'s own stamp',
    /noteVoice: \(event, target\) => command\(\{ op: 'noteVoice', event, target \}, event\.at\)/.test(page));

  // The worker hop, worker side: the message's `at` is the page's clock, which the worker's own is shifted onto
  // (workerGlobals.ts), so it goes to the engine as it is.
  const host = code('src/engine/workerHost.ts');
  check('worker host: a command runs with the time the page put on it',
    /const runCommand = \(c: Command, at\?: number\)/.test(host) && /runCommand\(m\.command, m\.at\)/.test(host));
  check('worker host: the envelopes and a note\'s voice are handed that time',
    /acts\.fireEnvelopes\(c\.velocity, c\.from, at\)/.test(host) && /acts\.noteVoice\?\.\(c\.event, c\.target, at\)/.test(host));

  // The engine: both acts go through the hands' line (part 6), a voice by the event's own stamp unless it is told one.
  const acts = code('src/engine/acts.ts');
  check('engine: fireEnvelopes waits on the hands\' line',
    /fireEnvelopes: \(velocity = 1, source, at\) => actAt\(\(\) => modRef\.current\.strike\(velocity, source\), at\),/.test(acts));
  check('engine: a note\'s voice waits on the hands\' line, by the event\'s own stamp',
    /noteVoice: \(e, target, at = e\.at\) => actAt\(\(\) => handleNoteVoiceEvent\([^;]*?\), at\),/.test(acts));
  // The cast reads ahead of the held line. A receiver is told a ride when it is written (the
  // nudge) or when React hears of it, never when a held write lands; if the cast read what the
  // plate is drawing it would send the old value while the new one waits, and nothing would
  // send the new one when it landed. So it has a view of its own, `ridePlate.cast`, built on
  // `ride.ahead` (part 5's "a reader that must not wait") with the wall's keys and a slot of
  // its own, since a slot belongs to one reader and one view.
  const cast = code('src/app/useCastFeed.ts');
  check('cast: the feed lays the ride through ridePlate.cast, never through the plate\'s held views',
    count(cast, /ridePlate\.cast\(told\.settings\)/g) === 1 && !/ridePlate\.(wall|desk)\(/.test(cast));
  const look = code('src/app/useWallLook.ts');
  check('cast: ridePlate.cast is the un-held view (ride.ahead), on the wall\'s keys and its own slot',
    /cast: \(base: VisualizerSettings\) => capBlackout\(base, ride\.ahead\([^;]*?, wallTakes, castSlot\)/.test(look)
    && /const deskSlot = rideSlot\(\), wallSlot = rideSlot\(\), castSlot = rideSlot\(\);/.test(look)
    && count(look, /castSlot/g) === 2);
  // The plate itself reads the held line. Every line above proves a stamp reaches `ride.write`, and
  // part 5 proves the line holds a write to its time, but neither says the plate reads that line. A
  // review's control pointed both of the plate's views (`desk` and `wall`) at `ride.ahead`: no plate
  // waited any longer, the Input Delay did nothing to a ride, and this check and `npm run remotestamp`
  // both stayed green (`npm run rowfade` went red, but only because it counts the same two calls for a
  // reason of its own). So the two views are read here: each lays the ride through `ride.lay` on its
  // own keys and its own slot, those are the only two `ride.lay` calls in the file, and the cast's is
  // the only `ride.ahead`.
  const lays = count(look, /ride\.lay\(/g), aheads = count(look, /ride\.ahead\(/g);
  check('plate: the desk and the wall read the held line (ride.lay), each on its own keys and slot; only the cast reads ahead',
    /desk: \(base: VisualizerSettings\) => capBlackout\(base, ride\.lay\([^;,]*, deskTakes, deskSlot\)/.test(look)
    && /wall: \(base: VisualizerSettings\) => capBlackout\(base, ride\.lay\([^;,]*, wallTakes, wallSlot\)/.test(look)
    && lays === 2 && aheads === 1, `${lays} ride.lay, ${aheads} ride.ahead`);
}

console.log(fails ? `\n${fails} FAIL` : '\nall ok');
process.exit(fails ? 1 : 0);

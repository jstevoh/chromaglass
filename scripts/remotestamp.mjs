#!/usr/bin/env node
/**
 * `npm run remotestamp` — the phone remote's and OSC's hands on the same
 * input-time line as MIDI (PLAN 54i-2b).
 *
 * 54i-2 gave MIDI a stamp: the Mac's CoreMIDI driver time rides each message,
 * and with Input Delay above 0 the plate lays a gesture at that stamp plus the
 * delay, so a hit lands a constant time after it was struck however busy the
 * page was (`npm run inputstamp` measures that). The phone and OSC were still
 * laid when their message reached the display's handler. Their trip is
 * longer and rougher than MIDI's: a phone's touch crosses Wi-Fi to the show
 * server and then localhost to the display, and Wi-Fi's one-way time wanders
 * by tens of milliseconds when another device talks or the radio dozes. That
 * wander was all landing on the plate.
 *
 * Two different clocks are in the way. The phone's `performance.now()` and
 * the display's start at their own page loads, so a phone's stamp means
 * nothing to the display as it stands. So the server's clock is the line's
 * common time: each page pings the server (`clock-ping`, `clock-pong`), keeps
 * the offset from the window's fastest round trip (src/lib/relayClock.ts),
 * the phone stamps a hand in the server's time as it sends it, and the
 * display maps that back to its own. OSC needs no ping: the server reads the
 * packet itself, so it stamps it on its own clock, moved back by the age of
 * the bundle's time tag when the sender gave one young enough to believe
 * (server/osc.js `oscHandAt`).
 *
 * What this drives, in node:
 *
 *   1. The clock estimator, with known answers: under symmetric jitter the
 *      fastest round trip is within a millisecond; with a fixed lopsided path
 *      (up 10 ms, down 2 ms) the error is exactly half the difference, the
 *      bound NTP-style estimates cannot beat; it is unknown until a round trip
 *      under 100 ms comes back, forgets on reset, refuses nonsense, and a
 *      fast old sample leaves the window after 16 newer ones. Then the two
 *      functions the hooks call, `stampHand` (the phone's send) and
 *      `handAtOf` (the display's handler), and a read of useRemote.ts that
 *      every hand case passes `handAt(message)` on.
 *   2. OSC time tags: the NTP epoch to unix milliseconds, the immediate tag
 *      kept out, a tag's age trusted under a second only, and `readOsc`
 *      carrying a bundle's tag onto each message (an inner tag wins, an
 *      immediate inner bundle inherits its parent's), and how long a tag ahead
 *      of now is held (`oscLeadOf`, PLAN 54i-2e).
 *   3. The real show server (server/remote-server.js) spawned the way
 *      `npm run relay` spawns it: it answers a page's ping and only that page,
 *      drops a pong a phone tries to send through, passes a phone's `at` to
 *      the display untouched; both ends' clocks built from real pongs, and a
 *      drop stamped by `stampHand`, sent through it and mapped by `handAtOf`
 *      comes back to the moment it was sent; and it stamps OSC hands from UDP
 *      (a bundle tagged 30 ms ago lands 30 ms before it was sent; a tag in
 *      the future is held until its time and stamped with it, a dye before a
 *      drop kept in order, one two seconds ahead laid at arrival as a wrong
 *      clock (PLAN 54i-2e); tilt carries no stamp, on purpose); and with
 *      OSC_HELD_MAX of them waiting, one more goes at arrival, stamped so,
 *      and the line holds again once they have gone (PLAN 54i-2e-cap).
 *   4. The measure. A phone tapping eight times a second through a modelled
 *      Wi-Fi hop, the relay, localhost and a busy display handler, on clocks
 *      that are a quarter of an hour apart and learned only by pinging, into
 *      the plate's real line (`makeHeldGestures`) on 60 Hz frames, each tap
 *      stamped by `stampHand` with the phone's clock as it stood when struck
 *      and mapped by `handAtOf` with the display's as it stood on arrival;
 *      forty taps from the first instant, before any pong, must fall back to
 *      arrival and pick the clock up within the burst. Printed:
 *      when each tap lands after it was struck, today and stamped at Input
 *      Delay 25, 40 and 60. The Wi-Fi model is a guess shaped on what a home
 *      network does (a couple of ms most of the time, one packet in eight held
 *      8-35 ms, one in a hundred 40-150 ms); a reading on the owner's network
 *      is in docs/plan/needs. What the model can show for sure: a tap whose
 *      trip is shorter than the delay lands a constant time after it was
 *      struck, and one whose trip is longer lands at once, as today.
 *
 * It fails when the feature is gone: `--break` has the display's `handAtOf`
 * give nothing (laid on arrival, as before this change), and must go red on part 4,
 * so a green here is not a harness that cannot see the stamp.
 */
import { spawn } from 'node:child_process';
import { createSocket } from 'node:dgram';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import WebSocket from 'ws';
import { makeRelayClock, relayAtOf, stampHand, handAtOf, HAND_MESSAGES, RIDE_MESSAGES, RELAY_CLOCK_WINDOW, RELAY_PING_BURST, RELAY_PING_BURST_MS, RELAY_PING_MS } from '../src/lib/relayClock.ts';
import { makeHeldGestures } from '../src/engine/heldGestures.ts';
import { readOsc, encodeOsc, encodeBundle, oscTimeToUnixMs, oscHandAt, oscLeadOf, OSC_HELD_MAX, NTP_UNIX_OFFSET_S, OSC_STAMP_TRUST_MS } from '../server/osc.js';
import { port } from './ports.mjs';

const BREAK = process.argv.includes('--break');
let fails = 0;
const check = (name, ok, detail = '') => {
  if (!ok) fails++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? `  (${detail})` : ''}`);
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// Seeded, so the numbers are the same on every machine (mulberry32, as inputstamp).
let seed = 0x5eed2b;
const rand = () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

// ---------------------------------------------------------------- 1. the estimator
console.log('\n1. the relay clock estimator');
{
  // The phone's clock reads true time + PHONE; the server's reads true time.
  const PHONE = 987_654.3;
  const sym = makeRelayClock();
  check('unknown before any sample', !sym.known && sym.toRelay(5) === undefined && sym.toLocal(5) === undefined);
  // Each way a millisecond plus queueing (exponential, mean 5 ms), drawn
  // apart for the two directions: symmetric on average, lopsided on any one
  // trip. Sixteen pings, a burst and then the steady ones.
  const naive = [];
  for (let i = 0; i < RELAY_CLOCK_WINDOW; i++) {
    const t = 1000 + i * RELAY_PING_BURST_MS;
    const up = 1 - 5 * Math.log(1 - rand()), down = 1 - 5 * Math.log(1 - rand());
    sym.sample(t + PHONE, t + up, t + up + down + PHONE);
    naive.push((t + up) - (t + PHONE + t + up + down + PHONE) / 2);
  }
  const err = Math.abs(sym.offset + PHONE);
  const naiveErr = Math.abs(naive.reduce((a, b) => a + b, 0) / naive.length + PHONE);
  check('under symmetric jitter the fastest trip puts the clock within 1.5 ms', sym.known && err <= 1.5, `error ${err.toFixed(2)} ms from a ${sym.rtt.toFixed(1)} ms trip; the mean of all ${RELAY_CLOCK_WINDOW} would be off ${naiveErr.toFixed(2)} ms`);
  check('which beats averaging every trip', err < naiveErr);

  const lop = makeRelayClock();
  for (let i = 0; i < 4; i++) { const t = 1000 + i * 250; lop.sample(t + PHONE, t + 10, t + 12 + PHONE); }
  const lopErr = lop.offset + PHONE;
  check('a fixed lopsided path (up 10, down 2) is off by exactly half the difference', Math.abs(lopErr - 4) < 1e-6, `error ${lopErr.toFixed(3)} ms, rtt ${lop.rtt}`);
  check('a time maps there and back exactly', Math.abs(lop.toLocal(lop.toRelay(123.25)) - 123.25) < 1e-9);

  const slow = makeRelayClock();
  for (let i = 0; i < 6; i++) slow.sample(i * 300, i * 300 + 75, i * 300 + 150);
  check('round trips of 150 ms leave it unknown (over the 100 ms trust)', !slow.known && slow.toRelay(1) === undefined, `rtt ${slow.rtt}`);
  slow.sample(5000, 5020, 5040);
  check('one fast trip makes it known', slow.known && slow.offset === 0 && slow.rtt === 40);
  slow.sample(NaN, 1, 2); slow.sample(6000, 6001, 5999); slow.sample(6000, Infinity, 6010);
  check('NaN, a backwards trip and an infinite server time are ignored', slow.rtt === 40 && slow.offset === 0);
  // The same three on a clock with nothing in it, where a sample that got in
  // would be the only one and so would have to show: the check above cannot see
  // a NaN that slipped past the guard, because the 40 ms trip would still win.
  for (const bad of [[NaN, 1, 2], [1, NaN, 2], [1, 2, NaN], [10, 11, 9], [1, Infinity, 2]]) {
    const fresh = makeRelayClock();
    fresh.sample(...bad);
    if (fresh.rtt !== Infinity || fresh.known) { check(`a bad sample ${JSON.stringify(bad)} stays out of an empty clock`, false, `rtt ${fresh.rtt}`); }
  }
  check('on an empty clock too, every bad sample stays out', true);
  slow.reset();
  check('reset forgets', !slow.known && slow.rtt === Infinity && slow.offset === 0);

  const win = makeRelayClock();
  win.sample(0, 1, 2);
  for (let i = 1; i < RELAY_CLOCK_WINDOW; i++) win.sample(i * 100, i * 100 + 30, i * 100 + 50);
  check(`the fast trip holds while it is among the last ${RELAY_CLOCK_WINDOW}`, win.rtt === 2);
  win.sample(9000, 9030, 9050);
  check(`and leaves after ${RELAY_CLOCK_WINDOW} newer ones`, win.rtt === 50 && Math.abs(win.offset - 5) < 1e-9, `rtt ${win.rtt}, offset ${win.offset}`);

  check('relayAtOf takes finite numbers only', relayAtOf({ at: 12.5 }) === 12.5 && relayAtOf({ at: NaN }) === undefined && relayAtOf({ at: '12' }) === undefined && relayAtOf({}) === undefined && relayAtOf(null) === undefined);
  check('the hands are named as hands; tilt and a settings patch are not hands', ['blow', 'drop', 'press', 'pad-hold'].every((t) => HAND_MESSAGES.has(t)) && !HAND_MESSAGES.has('tilt') && !HAND_MESSAGES.has('patch'));
  // The two functions the hooks call, on a clock 1000 ms ahead of this page.
  const k = makeRelayClock();
  const drop = { type: 'drop', x: 0.5, y: 0.5 };
  check('before the clock is known a hand goes out as it came', stampHand(drop, 'controller', k, 10) === drop);
  k.sample(0, 1002, 4);
  check('a controller\'s hand is stamped on the relay\'s clock', stampHand(drop, 'controller', k, 10).at === 1010 && !('at' in drop));
  check('a display\'s message, tilt, and a hand already stamped are left alone', stampHand(drop, 'display', k, 10) === drop && stampHand({ type: 'tilt', x: 0 }, 'controller', k, 10).at === undefined && stampHand({ ...drop, at: 7 }, 'controller', k, 10).at === 7);
  check('handAtOf maps a stamp back to this page, and none to undefined', handAtOf({ type: 'drop', at: 1010 }, k) === 10 && handAtOf(drop, k) === undefined && handAtOf({ type: 'drop', at: 1010 }, makeRelayClock()) === undefined);
  // A fader ride is not a hand, but it is stamped all the same (PLAN.md 54i-2d). The phone
  // sends a ride as a `patch`; until 54i-2d it left with no time on it, so the display could
  // only draw it when it arrived, the Wi-Fi's jitter and all. `stampHand` stamps what
  // `RIDE_MESSAGES` names beside the hands, and the display holds a stamped ride to its stamp
  // plus Input Delay on the ride's own line (src/lib/ride.ts, measured by `npm run inputstamp`
  // part 5), never through `applyGesture`. Tilt stays in neither set: it is a held pose, drawn
  // as it comes. The last three lines hold the edges a careless stamp would break: a display's
  // own patch (a look it tells the phones about) is never stamped, a stamp already there is
  // kept, and the settings ride inside the message untouched, with no `at` among them for
  // `sanitizePatch` to meet.
  const patch = { type: 'patch', settings: { dimmer: 0.5 } };
  check('a ride is not a hand: RIDE_MESSAGES holds the patch, HAND_MESSAGES does not, and tilt is in neither',
    RIDE_MESSAGES.has('patch') && !RIDE_MESSAGES.has('tilt') && !HAND_MESSAGES.has('tilt') && [...RIDE_MESSAGES].every((t) => !HAND_MESSAGES.has(t)), [...RIDE_MESSAGES].join(', '));
  const stamped = stampHand(patch, 'controller', k, 10);
  check('a controller\'s settings patch (a fader ride) is stamped on the relay\'s clock', stamped.at === 1010 && !('at' in patch), `at ${stamped.at}`);
  check('and the display maps that stamp back to its own clock, as it does a hand\'s', handAtOf(stamped, k) === 10, `${handAtOf(stamped, k)}`);
  check('a patch with a touch\'s own time is stamped from the touch, not the send', stampHand(patch, 'controller', k, 10, 6).at === 1006, `at ${stampHand(patch, 'controller', k, 10, 6).at}`);
  // "On the message" is asserted, not assumed. With no stamp at all `stampHand` hands back the patch
  // it was given, whose settings are trivially the ones sent, so this line stayed green beside the
  // red ones when a review's control stopped the stamping of a ride.
  check('the stamp sits on the message: the settings go as they were sent',
    stamped !== patch && 'at' in stamped && stamped.settings === patch.settings && !('at' in stamped.settings));
  check('a display\'s patch and one already stamped are left alone', stampHand(patch, 'display', k, 10) === patch && stampHand({ ...patch, at: 7 }, 'controller', k, 10).at === 7);
  check('before the clock is known a patch goes out as it came', stampHand(patch, 'controller', makeRelayClock(), 10) === patch);
  // Every hand case in useRemote passes the mapped stamp on; one that forgot
  // would lay that tool on arrival with nothing here to say so. The outer
  // `case` of each type is the last one in the file (press also has an inner
  // case in the pad switch), and its body runs, through any case it falls into
  // (drop into spray and splatter), to the first bare `break;` at the body's depth.
  const src = readFileSync('src/app/useRemote.ts', 'utf8');
  const missing = [...HAND_MESSAGES].filter((t) => {
    const start = src.lastIndexOf(`\n        case '${t}':`);
    if (start < 0) return true;
    const rest = src.slice(start + 1);
    const end = rest.search(/\n {10}break;/);
    return end < 0 || !rest.slice(0, end).includes('handAt(message)');
  });
  check('every hand case in useRemote.ts passes handAt(message)', missing.length === 0, missing.join(', '));
  // The display's half of a ride (PLAN.md 54i-2d). The `patch` case asks `rideOfPatch` whether
  // this patch is a pure ride at the Input Delay in force, hands each of its keys to
  // `rideSetting` with the one stamp `handAt(message)` mapped, and leaves every other patch
  // (a toggle, a pick, a tile that sets a group, any patch at delay 0) on the 50 ms batch it
  // has always had. The case's body is cut the way the hands' are above, and its comments are
  // taken out first, the `//` lines and the blocks alike (a quoted string is stepped over, so a
  // slash inside one starts nothing), so neither a sentence about the call nor the call itself
  // inside a comment can stand in for the call. The `else` is read as the else of that same
  // `if`. A review's control put the ride's line inside a block comment with an empty
  // `if (!rides) { }` above the `else`, so no ride reached `rideSetting` at all, and the
  // three lines here stayed green: only `//` comments were cut, and each line was read on
  // its own.
  {
    const start = src.lastIndexOf('\n        case \'patch\':');
    const rest = start < 0 ? '' : src.slice(start + 1);
    const end = rest.search(/\n {10}break;/);
    const body = (end < 0 ? '' : rest.slice(0, end))
      .replace(/("(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*')|\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, (cut, quoted) => quoted ?? '');
    const ride = String.raw`\n[ \t]*if \(rides\) \{ const at = handAt\(message\); for \(const \[k, v\] of rides\) rideSetting\([^;]*, v, at\); \}`;
    check('the patch case in useRemote.ts asks rideOfPatch, at the Input Delay in force, whether the patch is a ride',
      /\n[ \t]*const rides = rideOfPatch\(message\.settings, [^;]*inputDelay\);/.test(body));
    check('a ride\'s keys go to rideSetting with the one stamp handAt(message) mapped', new RegExp(ride).test(body));
    check('and every other patch is still batched through queuePatch: the else of that same if',
      new RegExp(ride + String.raw`\s*else queuePatch\(message\.settings\);`).test(body) && (body.match(/queuePatch\(/g) || []).length === 1);
  }
  // The gamepad's hand (54i-2f): useGamepad hands its pad's timestamp to the
  // host as the gesture's seventh argument (npm run timers drives that); the
  // host in useControllers must pass it on to applyGesture, or the stamp
  // stops one call short of the line.
  const ctl = readFileSync('src/app/useControllers.ts', 'utf8');
  const pad = ctl.slice(ctl.indexOf('useGamepad({'), ctl.indexOf('useGamepad({') + 600);
  const padOk = /^\s*gesture:\s*\(tool, x, y, amount, dx, dy, at\)\s*=>[^\n]*applyGesture\(\{[^\n]*\}, at\)/m.test(pad);
  check('the gamepad host in useControllers.ts passes the pad\'s stamp on to applyGesture', padOk, padOk ? '' : 'no `, at)` on the gamepad gesture');
}

// ---------------------------------------------------------------- 2. OSC time tags
console.log('\n2. OSC time tags');
/** A unix time as an OSC (NTP) time tag. */
const tagOf = (unixMs) => {
  const s = Math.floor(unixMs / 1000);
  return [s + NTP_UNIX_OFFSET_S, Math.round(((unixMs - s * 1000) / 1000) * 2 ** 32)];
};
/** A bundle by hand, so the reader is tested against the spec and not against our own writer. */
const bundle = (unixMs, elements) => {
  const head = Buffer.alloc(16);
  head.write('#bundle\0', 0, 'ascii');
  const [sec, frac] = unixMs === 'now' ? [0, 1] : tagOf(unixMs);
  head.writeUInt32BE(sec >>> 0, 8); head.writeUInt32BE(frac >>> 0, 12);
  return Buffer.concat([head, ...elements.flatMap((e) => { const n = Buffer.alloc(4); n.writeInt32BE(e.length); return [n, e]; })]);
};
{
  const U = 1_700_000_000_000;
  check('a known tag reads to its unix ms', Math.abs(oscTimeToUnixMs(U / 1000 + NTP_UNIX_OFFSET_S, 2 ** 31) - (U + 500)) < 1e-6);
  check('the immediate tag (0, 1) is no time', oscTimeToUnixMs(0, 1) === undefined && oscTimeToUnixMs(0, 0) === undefined);
  check('a tag 12 ms old moves the hand back 12 ms', oscHandAt(U - 12, 500, U) === 488);
  check('a tag in the future is not moved back (the server holds it first, oscLeadOf)', oscHandAt(U + 5, 500, U) === 500);
  // 54i-2e: how long a tag ahead of now is held, known answers.
  check('a tag 200 ms ahead is held 200 ms', oscLeadOf(U + 200, U) === 200);
  check(`a tag ${OSC_STAMP_TRUST_MS} ms or more ahead is a wrong clock, not held`, oscLeadOf(U + OSC_STAMP_TRUST_MS, U) === 0 && oscLeadOf(U + OSC_STAMP_TRUST_MS - 1, U) === OSC_STAMP_TRUST_MS - 1);
  check('no tag, a tag now and a past tag are not held', oscLeadOf(undefined, U) === 0 && oscLeadOf(NaN, U) === 0 && oscLeadOf(U, U) === 0 && oscLeadOf(U - 30, U) === 0);
  check('at most a few hundred held at once', OSC_HELD_MAX > 0 && OSC_HELD_MAX <= 1024, `OSC_HELD_MAX ${OSC_HELD_MAX}`);
  check(`a tag ${OSC_STAMP_TRUST_MS} ms old is not believed`, oscHandAt(U - OSC_STAMP_TRUST_MS, 500, U) === 500 && oscHandAt(U - OSC_STAMP_TRUST_MS + 1, 2000, U) === 1001);
  check('no tag is arrival', oscHandAt(undefined, 500, U) === 500 && oscHandAt(NaN, 500, U) === 500);

  const blow = encodeOsc('/chromaglass/blow', [0.2, 0.3]);
  const drop = encodeOsc('/chromaglass/drop', [0.4, 0.5]);
  const [m1] = readOsc(bundle(U, [blow]));
  check('a tagged bundle gives its message the time', m1?.address === '/chromaglass/blow' && Math.abs(m1.time - U) < 0.001, `time ${m1?.time}`);
  const [m2] = readOsc(encodeBundle([['/chromaglass/drop', [0.1, 0.1]]]));
  check('our own writer\'s immediate bundle gives no time key', m2 && !('time' in m2));
  const [m3] = readOsc(drop);
  check('a loose message gives no time key', m3 && !('time' in m3));
  const nested = readOsc(bundle(U, [bundle('now', [drop]), bundle(U - 40, [blow])]));
  check('an immediate inner bundle inherits its parent\'s tag', Math.abs(nested[0]?.time - U) < 0.001, `time ${nested[0]?.time}`);
  check('a tagged inner bundle\'s own tag wins', Math.abs(nested[1]?.time - (U - 40)) < 0.001, `time ${nested[1]?.time}`);
}

// ---------------------------------------------------------------- 3. the real server
console.log('\n3. the show server');
{
  const SHOW_KEY = '24681357';
  const showPort = port(4411, 'REMOTESTAMP_PORT');
  const oscPort = port(4412, 'REMOTESTAMP_OSC_PORT');
  const dir = mkdtempSync(join(tmpdir(), 'remotestamp-'));
  mkdirSync(join(dir, 'dist'), { recursive: true });
  const modeFile = join(dir, 'assistant');
  writeFileSync(modeFile, 'play\n');
  const env = { ...process.env, REMOTE_DIST: join(dir, 'dist'), PORT: String(showPort), SHOW_KEY, SHOW_KEY_FILE: join(dir, 'key'), OSC_PORT: String(oscPort), OSC_BIND: '127.0.0.1', CHROMAGLASS_ASSISTANT_FILE: modeFile };
  delete env.CHROMAGLASS_ASSISTANT;
  const proc = spawn(process.execPath, [resolve('server/remote-server.js')], { env, stdio: ['ignore', 'pipe', 'pipe'] });
  let log = '';
  proc.stdout.on('data', (d) => { log += d; });
  proc.stderr.on('data', (d) => { log += d; });
  const udp = createSocket('udp4');
  const sockets = [];
  try {
    let info = null;
    for (let i = 0; i < 100 && !info?.displayKey; i++) {
      await sleep(100);
      try { info = await (await fetch(`http://127.0.0.1:${showPort}/remote-info.json`)).json(); } catch { /* not yet */ }
    }
    if (!info?.displayKey) throw new Error(`the show server did not start on ${showPort}:\n${log.slice(-600)}`);

    const join_ = (role, key) => new Promise((ok, no) => {
      const ws = new WebSocket(`ws://127.0.0.1:${showPort}/remote-ws`, { headers: { Host: `127.0.0.1:${showPort}` } });
      const got = [];
      ws.on('message', (d) => { const rx = performance.now(); try { got.push({ ...JSON.parse(String(d)), _rx: rx }); } catch { /* not ours */ } });
      ws.on('error', no);
      ws.on('open', () => { ws.send(JSON.stringify({ type: 'hello', role, key })); sockets.push(ws); setTimeout(() => ok({ ws, got, send: (m) => ws.send(JSON.stringify(m)) }), 200); });
    });
    const until = async (list, pred, ms = 2000) => {
      for (let t = 0; t < ms; t += 20) { const hit = list.find(pred); if (hit) return hit; await sleep(20); }
      return undefined;
    };
    const display = await join_('display', info.displayKey);
    const phone = await join_('controller', SHOW_KEY);

    phone.send({ type: 'clock-ping', t0: 4242.5 });
    const pong = await until(phone.got, (m) => m.type === 'clock-pong');
    check('the server answers a phone\'s ping, echoing t0 with its own time', pong?.t0 === 4242.5 && Number.isFinite(pong?.t1) && pong.t1 > 0, JSON.stringify(pong));
    display.send({ type: 'clock-ping', t0: 17 });
    const dpong = await until(display.got, (m) => m.type === 'clock-pong');
    check('and a display\'s', dpong?.t0 === 17 && Number.isFinite(dpong?.t1));
    phone.send({ type: 'clock-ping', t0: 'x' });
    phone.send({ type: 'clock-pong', t0: 1, t1: 2 });
    await sleep(300);
    check('a ping reaches no one else, and a phone\'s own pong is not passed on', !display.got.some((m) => m.type === 'clock-ping' || (m.type === 'clock-pong' && m.t0 !== 17)) && phone.got.filter((m) => m.type === 'clock-pong').length === 1);

    phone.send({ type: 'blow', x: 0.5, y: 0.5, layer: 0, amount: 0.5, at: 31337.25 });
    const relayed = await until(display.got, (m) => m.type === 'blow');
    check('a phone\'s stamp reaches the display untouched', relayed?.at === 31337.25, JSON.stringify(relayed));

    // Both pages' clocks from real pongs, sampled as useRemoteLink samples them
    // (t2 is when the pong came in). Phone and display are sockets in this one
    // process, so they share one local clock: a stamp the phone makes with
    // stampHand and the display maps with handAtOf must come back to the moment
    // it was made, within the two round trips' halves. This is the shipped code
    // on both ends, through the shipped server, not a copy of either.
    const pc = makeRelayClock(), dc = makeRelayClock();
    for (let i = 0; i < RELAY_PING_BURST; i++) {
      for (const [who, c] of [[phone, pc], [display, dc]]) {
        const t0 = performance.now();
        who.send({ type: 'clock-ping', t0 });
        const p = await until(who.got, (m) => m.type === 'clock-pong' && m.t0 === t0);
        if (p) c.sample(p.t0, p.t1, p._rx);
      }
    }
    check('real pongs make both pages\' clocks known', pc.known && dc.known, `phone rtt ${pc.rtt.toFixed(2)} ms, display rtt ${dc.rtt.toFixed(2)} ms`);
    display.got.length = 0;
    const sentAt = performance.now();
    phone.send(stampHand({ type: 'drop', x: 0.5, y: 0.5, layer: 0, amount: 0.5 }, 'controller', pc, sentAt));
    const landed = await until(display.got, (m) => m.type === 'drop');
    const mapped = handAtOf(landed, dc);
    const mapBar = 0.5 + (pc.rtt + dc.rtt) / 2;
    check('a real stamp, through the real server, maps back to the moment it was sent', mapped !== undefined && Math.abs(mapped - sentAt) <= mapBar, `${mapped === undefined ? 'unmapped' : (mapped - sentAt).toFixed(2) + ' ms'} (bar ${mapBar.toFixed(2)}), arrived ${(landed?._rx - sentAt).toFixed(2)} ms after`);

    const send = (buf) => new Promise((r) => udp.send(buf, oscPort, '127.0.0.1', r));
    display.got.length = 0;
    const taggedLocal = performance.now();
    await send(bundle(Date.now() - 30, [encodeOsc('/chromaglass/blow', [0.2, 0.3])]));
    await send(bundle('now', [encodeOsc('/chromaglass/drop', [0.4, 0.5])]));
    await send(encodeOsc('/chromaglass/press', [0.6, 0.7]));
    await sleep(20);
    // 54i-2e: a bundle scheduled 200 ms ahead (a dye and then a drop, as a
    // sequencer would cue a coloured hit) is held and goes at its time, in its
    // own order; one tagged two seconds ahead is a sender's wrong clock and goes
    // at once. The tilt after them is loose and passes the held one.
    const aheadLocal = performance.now();
    await send(bundle(Date.now() + 200, [encodeOsc('/chromaglass/dye', ['#00ff00']), encodeOsc('/chromaglass/drop', [0.8, 0.8])]));
    await send(bundle(Date.now() + 2000, [encodeOsc('/chromaglass/blow', [0.9, 0.9])]));
    await send(encodeOsc('/chromaglass/tilt', [0.1, -0.1]));
    const KINDS = ['blow', 'drop', 'press', 'tilt', 'dye'];
    for (let t = 0; t < 2000 && display.got.filter((m) => KINDS.includes(m.type)).length < 7; t += 20) await sleep(20);
    const hands = display.got.filter((m) => KINDS.includes(m.type));
    const [b1, d1, p1, b2, tl, dy, d2] = hands;
    console.log(`     OSC on the server's clock: tagged blow ${b1?.at?.toFixed(1)}, immediate drop ${d1?.at?.toFixed(1)}, loose press ${p1?.at?.toFixed(1)}, far-ahead blow ${b2?.at?.toFixed(1)}, held drop ${d2?.at?.toFixed(1)}`);
    check('OSC hands arrive in order, the held bundle last and in its own order', hands.map((m) => m.type).join() === 'blow,drop,press,blow,tilt,dye,drop', hands.map((m) => m.type).join());
    // The lower bar is the claim (main laid it 0.7 ms after the send); the
    // upper one only catches a hold far past its time, with room for a timer
    // and a ws hop on a loaded Windows runner.
    const heldBy = d2?._rx - aheadLocal;
    check('a bundle tagged 200 ms ahead reaches the display at its time', heldBy >= 190 && heldBy <= 350, `${heldBy?.toFixed(1)} ms after it was sent`);
    const dueAt = dc.toLocal(d2?.at);
    const dueBar = 2.5 + dc.rtt / 2;
    check('and is stamped with the moment it was due, so Input Delay adds to it as to any hand', dueAt !== undefined && Math.abs(dueAt - (aheadLocal + 200)) <= dueBar && d2._rx - dueAt >= -dueBar, `${dueAt === undefined ? 'unmapped' : (dueAt - aheadLocal).toFixed(2) + ' ms from the send'} (bar 200 +- ${dueBar.toFixed(2)}), arrived ${(d2?._rx - dueAt).toFixed(2)} ms after its stamp`);
    // Where the tagged blow lands, mapped onto this process's clock with the
    // display's real clock: 30 ms before it was sent. Comparing it with the next
    // untagged message instead (the first version) also measured how long the
    // server took between the two datagrams, which a busy machine stretches
    // (34.6 ms on one run against a bar of 30 +- 8). Here what is left is the
    // tag's and the server's whole-ms Date.now (up to 1 ms each) and the clock's
    // own half round trip.
    const taggedAt = dc.toLocal(b1?.at);
    const tagBar = 2.5 + dc.rtt / 2;
    check('a bundle tagged 30 ms ago lands 30 ms before it was sent', taggedAt !== undefined && Math.abs(taggedAt - (taggedLocal - 30)) <= tagBar, `${taggedAt === undefined ? 'unmapped' : (taggedAt - taggedLocal).toFixed(2) + ' ms from the send'} (bar 30 +- ${tagBar.toFixed(2)})`);
    check('an immediate bundle and a loose message are stamped at arrival', p1?.at - d1?.at >= 0 && p1?.at - d1?.at <= 8, `${(p1?.at - d1?.at).toFixed(1)} ms apart`);
    check('a tag a second or more ahead is laid at arrival', b2?.at - p1?.at >= 15 && b2?.at - p1?.at <= 60 && b2._rx - aheadLocal < 120, `${(b2?.at - p1?.at).toFixed(1)} ms after the press, 20 ms sleep between`);
    check('tilt carries no stamp (undelayed on purpose)', tl && !('at' in tl));

    // 54i-2e-cap: past OSC_HELD_MAX held at once a tagged message goes at
    // arrival. Section 2 only bounds the constant; nothing had ever filled the
    // line, so a server that forgot to count, or that dropped the message it
    // had no room for, read green. Here the line is filled to the last place
    // with drops all tagged for one moment, each told apart by its x, and one
    // more is sent on its own for that same moment. It has to reach the display
    // while the others wait, stamped with its arrival and not with the time
    // it could not be held for (a stamp ahead of now is one the display's
    // trustStamp throws away). Then the line has to be whole again: every held
    // drop at its time, once and in order, and the next tagged one held as if
    // nothing had happened, which is only so if each release gives its place back.
    // Sixty-four to a datagram, because a burst of 256 datagrams can overrun a
    // socket's buffer on a loaded machine and a UDP loss would read as a fault here.
    const LEAD = 700;
    const PER = 64;
    const xOf = (i) => i / (2 * OSC_HELD_MAX);
    const isOne = (m, i) => m.type === 'drop' && Math.abs(m.x - xOf(i)) < 1e-4;
    const dropAt = (i) => encodeOsc('/chromaglass/drop', [xOf(i), 0.5]);
    display.got.length = 0;
    const fillLocal = performance.now();
    const fillTag = Date.now() + LEAD;
    for (let i = 0; i < OSC_HELD_MAX; i += PER) await send(bundle(fillTag, Array.from({ length: Math.min(PER, OSC_HELD_MAX - i) }, (_, k) => dropAt(i + k))));
    const overLocal = performance.now();
    await send(bundle(fillTag, [dropAt(OSC_HELD_MAX)]));
    const over = await until(display.got, (m) => isOne(m, OSC_HELD_MAX), LEAD * 3);
    const overIn = over?._rx - overLocal;
    const early = display.got.filter((m) => m.type === 'drop' && m !== over && m._rx <= (over?._rx ?? 0)).length;
    check(`with ${OSC_HELD_MAX} held, the next tagged message goes at arrival, ahead of them all`, over && early === 0 && overIn < LEAD / 2, `${overIn?.toFixed(1)} ms after it was sent, for a tag ${LEAD} ms ahead; ${early} of the held ones out before it`);
    const overAt = dc.toLocal(over?.at);
    check('and is stamped with its arrival, not with the time it could not wait for', overAt !== undefined && overAt - overLocal >= -dueBar && overAt <= over._rx + dueBar, `${overAt === undefined ? 'unmapped' : (overAt - overLocal).toFixed(2) + ' ms after the send'}`);
    const heldOnes = () => display.got.filter((m) => m.type === 'drop' && m !== over);
    for (let t = 0; t < LEAD * 3 && heldOnes().length < OSC_HELD_MAX; t += 20) await sleep(20);
    const filled = heldOnes();
    // Each against its own stamp, both ways: a line that let one go per timer
    // would still start on time and end with the last a third of a second late.
    const lags = filled.map((m) => m._rx - dc.toLocal(m.at));
    const [least, most] = [Math.min(...lags), Math.max(...lags)];
    const firstIn = filled.length ? Math.min(...filled.map((m) => m._rx)) - fillLocal : NaN;
    check(`the ${OSC_HELD_MAX} it passed were each held to their time, none lost, in order`, filled.length === OSC_HELD_MAX && filled.every((m, i) => isOne(m, i)) && firstIn >= LEAD - 10 && least >= -dueBar && most <= 150, `${filled.length} arrived, the first ${firstIn.toFixed(1)} ms after the first was sent, each ${least.toFixed(1)} to ${most.toFixed(1)} ms after its stamp`);
    display.got.length = 0;
    const againLocal = performance.now();
    await send(bundle(Date.now() + 200, [dropAt(1)]));
    const again = await until(display.got, (m) => isOne(m, 1));
    check('and once they have gone the line holds again', again && again._rx - againLocal >= 190, `a drop tagged 200 ms ahead reached the display ${(again?._rx - againLocal).toFixed(1)} ms after it was sent`);
    // The line is in the order of the tags, not of arrival: a later message for
    // an earlier moment goes in front of one that waits, and the one timer has
    // to be set again for it. The 256 above share a tag and never ask this.
    display.got.length = 0;
    const mixLocal = performance.now();
    const mixTag = Date.now();
    await send(bundle(mixTag + 400, [dropAt(2)]));
    await send(bundle(mixTag + 100, [dropAt(3)]));
    const far = await until(display.got, (m) => isOne(m, 2));
    const near = display.got.find((m) => isOne(m, 3));
    const nearIn = near?._rx - mixLocal, farIn = far?._rx - mixLocal;
    check('one tagged sooner than a message already waiting goes ahead of it, at its own time', nearIn >= 90 && nearIn <= 250 && farIn >= 390 && farIn <= 550, `tagged 400 then 100 ms ahead, arrived ${farIn?.toFixed(1)} and ${nearIn?.toFixed(1)} ms after they were sent`);
  } catch (e) {
    check('the show server ran', false, String(e?.message ?? e).slice(0, 400));
  } finally {
    for (const s of sockets) try { s.close(); } catch { /* gone */ }
    try { udp.close(); } catch { /* gone */ }
    proc.kill();
    rmSync(dir, { recursive: true, force: true });
  }
}

// ---------------------------------------------------------------- 4. the measure
console.log('\n4. phone taps over Wi-Fi, through the relay and a busy display, onto 60 Hz frames');
const FRAME = 1000 / 60;
// Every clock reads true time + its own offset: the server's is true time.
const PHONE = 912_345.6, DISPLAY = -4_321.7;
/** One way across Wi-Fi: a couple of ms, held 8-35 ms one packet in eight, 40-150 ms one in a hundred. */
const wifi = () => {
  let ms = 2 - 3 * Math.log(1 - rand());
  const r = rand();
  if (r < 1 / 100) ms += 40 + rand() * 110;
  else if (r < 1 / 100 + 1 / 8) ms += 8 + rand() * 27;
  return ms;
};
const loopback = () => 0.1 + rand() * 0.4;
/** How late the display's handler runs: inputstamp's busy thread. */
const handlerLate = () => (rand() < 1 / 7 ? 8 + rand() * 22 : 1 + rand() * 8);

const HITS = 2000;
const START = 30_000;
// Taps from the moment both pages connect too, the first before any pong is
// back: those must go out unstamped and land on arrival, as today, and the
// rest of the burst's first two seconds must pick up the clock as it comes.
const EARLY = 40, EARLY_EVERY = 60;
const ALL = EARLY + HITS;
const phoneClock = makeRelayClock();
const displayClock = makeRelayClock();
// What --break does: the display ignores every stamp, as a useRemote whose
// hand cases dropped handAt would. Every delay row then looks like today.
const mapHand = BREAK ? () => undefined : handAtOf;
// Pings, each page's own: a burst at its connect, then every two seconds, the
// answer read when it comes back. Taps, each stamped by stampHand on the phone
// as it is struck and mapped by handAtOf on the display as it arrives: all
// events on one true timeline in time order, so each end reads its clock as it
// stood at that moment.
const events = [];
for (const [who, there, back, off] of [['phone', wifi, wifi, PHONE], ['display', loopback, loopback, DISPLAY]]) {
  for (let n = 0, t = 0; t < START + HITS * 130; n++) {
    const up = there(), down = back();
    events.push({ at: t + up + down, kind: 'pong', who, t0: t + off, t1: t + up, t2: t + up + down + off });
    t += n < RELAY_PING_BURST ? RELAY_PING_BURST_MS : RELAY_PING_MS;
  }
}
const trips = [];
for (let i = 0; i < ALL; i++) {
  const t = i < EARLY ? i * EARLY_EVERY : START + (i - EARLY) * 123 + rand() * 3;
  // The hop and the handler, drawn now so the run is the same with or without --break.
  const arrives = t + wifi() + loopback() + handlerLate();
  trips.push({ i, early: i < EARLY, struckLocal: t + DISPLAY, arrivesLocal: arrives + DISPLAY });
  events.push({ at: t, kind: 'tap', i }, { at: arrives, kind: 'arrive', i });
}
// Ties go pong, tap, arrive, so a tap at the instant a pong lands reads it.
const order = { pong: 0, tap: 1, arrive: 2 };
events.sort((a, b) => a.at - b.at || order[a.kind] - order[b.kind]);
for (const e of events) {
  const tr = trips[e.i];
  if (e.kind === 'pong') (e.who === 'phone' ? phoneClock : displayClock).sample(e.t0, e.t1, e.t2);
  else if (e.kind === 'tap') tr.msg = stampHand({ type: 'drop', x: 0.5, y: 0.5, layer: 0, amount: 1 }, 'controller', phoneClock, e.at + PHONE);
  else { tr.stamped = 'at' in tr.msg; tr.at = mapHand(tr.msg, displayClock); }
}
const early = trips.filter((t) => t.early);
const main = trips.filter((t) => !t.early);
check('a tap struck before the phone\'s first pong goes out unstamped', !early[0].stamped && early[0].at === undefined);
const firstStamped = early.findIndex((t) => t.stamped);
check('the burst gives the phone a clock within its first half second', firstStamped > 0 && early[firstStamped].struckLocal - DISPLAY <= 500 && early.slice(firstStamped).every((t) => t.stamped), `first stamped tap at ${firstStamped < 0 ? 'none' : (early[firstStamped].struckLocal - DISPLAY).toFixed(0) + ' ms'}`);
check('both clocks were known for every tap after the first seconds', main.every((t) => t.at !== undefined), `phone rtt ${phoneClock.rtt.toFixed(1)} ms, display rtt ${displayClock.rtt.toFixed(2)} ms`);
const mapErr = Math.max(...trips.filter((t) => t.at !== undefined).map((t) => Math.abs(t.at - t.struckLocal)));
check('a stamp lands on the display\'s clock within a few ms of when the tap was struck', main.some((t) => t.at !== undefined) && mapErr < 5, `worst ${mapErr.toFixed(2)} ms`);
trips.sort((a, b) => a.arrivesLocal - b.arrivesLocal);

const stats = (xs) => {
  const s = [...xs].sort((a, b) => a - b);
  const q = (p) => s[Math.min(s.length - 1, Math.floor(p * s.length))];
  const mean = s.reduce((a, b) => a + b, 0) / s.length;
  return { mean, p5: q(0.05), p50: q(0.5), p90: q(0.9), p95: q(0.95), spread: q(0.95) - q(0.05), within: (lo, hi) => s.filter((x) => x >= lo && x <= hi).length / s.length };
};
let T = 0;
Object.defineProperty(globalThis.performance, 'now', { value: () => T, configurable: true, writable: true });
const settings = { current: { inputDelay: 0 } };
const g = (id) => ({ tool: 'drop', x: 0.5, y: 0.5, layer: 0, amount: 1, id });
function run(delay) {
  settings.current.inputDelay = delay;
  const landed = new Float64Array(ALL).fill(NaN);
  const count = new Uint16Array(ALL);
  const line = makeHeldGestures(settings, (gg) => { count[gg.id]++; landed[gg.id] = Math.ceil((T - 1e-9) / FRAME) * FRAME; });
  let f = Math.ceil(trips[0].arrivesLocal / FRAME);
  for (const tr of trips) {
    while (f * FRAME <= tr.arrivesLocal) { T = f * FRAME; line.releaseHeld(T); f++; }
    T = tr.arrivesLocal;
    // What useRemote does: `handAt` mapped the stamp, applyGesture trusts it or not.
    line.applyGestureAt(g(tr.i), tr.at);
  }
  for (let k = 0; k < 20; k++) { T = f * FRAME; line.releaseHeld(T); f++; }
  const lagOf = (tr) => landed[tr.i] - tr.struckLocal;
  return { ...stats(main.map(lagOf)), once: count.every((c) => c === 1), lags: main.map(lagOf), earlyLags: early.map(lagOf) };
}
const fmt = (s) => `mean ${s.mean.toFixed(1)}, median ${s.p50.toFixed(1)}, 5-95% ${s.p5.toFixed(1)}..${s.p95.toFixed(1)} (spread ${s.spread.toFixed(1)})`;
const today = run(0);
console.log(`     today (laid on arrival):       ${fmt(today)}`);
const rows = {};
for (const d of [25, 40, 60]) {
  rows[d] = run(d);
  const band = rows[d].within(d, d + FRAME + 0.5);
  rows[d].band = band;
  console.log(`     Input Delay ${String(d).padStart(2)} ms${BREAK ? ' (unstamped)' : ', stamped'}: ${fmt(rows[d])}; ${(band * 100).toFixed(1)}% within a frame of the delay`);
}
// The model's trip (Wi-Fi + relay + handler) is under 40 ms for about nine
// taps in ten and under 60 ms for nearly all: those land in the one frame
// after the delay. The rest land as they would have today, at once.
check('today the lag wanders by more than two frames', today.spread > 2 * FRAME, `spread ${today.spread.toFixed(1)} ms`);
check('at 60 ms the spread is the frame\'s quantisation alone', rows[60].spread <= FRAME + 0.5, `spread ${rows[60].spread.toFixed(1)} ms, today ${today.spread.toFixed(1)}`);
check('at 60 ms the lag is the delay plus half a frame', Math.abs(rows[60].mean - (60 + FRAME / 2)) < 3, `mean ${rows[60].mean.toFixed(1)} ms`);
check('at 40 ms nine taps in ten land within a frame of the delay', rows[40].band >= 0.85, `${(rows[40].band * 100).toFixed(1)}%, today ${(today.within(40, 40 + FRAME + 0.5) * 100).toFixed(1)}%`);
check('at 25 ms, shorter than many trips, the spread is still narrower than today', rows[25].spread < today.spread - 3, `spread ${rows[25].spread.toFixed(1)} ms, today ${today.spread.toFixed(1)}`);
// The bound carries each tap's own mapping error. A stamp that the display maps
// 0.66 ms after the real strike holds the tap 0.66 ms longer, and when that pushes
// the release past a frame edge the tap lands a whole frame later than the bare
// bound allows: one tap in the 6000 did exactly that on the first run (delay 25,
// lag 42.25 against 42.17). That is the clock estimate's honest error, already held
// under 5 ms by the check above, not the delay misbehaving; so each tap gets
// its own late mapping as slack and nothing more.
const lateMap = main.map((t) => Math.max(0, t.at - t.struckLocal));
check('a stamp never makes a tap land later than delay + a frame, or later than today', [25, 40, 60].every((d) => rows[d].lags.every((x, k) => x <= Math.max(d + FRAME + 0.5 + lateMap[k], today.lags[k] + 1e-6))), `worst late mapping ${Math.max(...lateMap).toFixed(2)} ms`);
check('every tap landed exactly once, today and at every delay', today.once && [25, 40, 60].every((d) => rows[d].once));
// An unstamped tap is held from its arrival, as every tap was before 54i-2b:
// it lands the delay after it would have today, give or take the frame.
check('an unstamped early tap is held from its arrival, as before stamps', early.every((t, k) => t.at !== undefined || [25, 40, 60].every((d) => Math.abs(rows[d].earlyLags[k] - today.earlyLags[k] - d) <= FRAME + 1e-6)), `${early.filter((t) => t.at === undefined).length} of ${EARLY} early taps unstamped`);

console.log(fails ? `\n${fails} FAIL` : '\nall ok');
process.exit(fails ? 1 : 0);

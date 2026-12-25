#!/usr/bin/env node
/**
 * `npm run touchtime` — a phone touch carries its event's own `timeStamp`
 * into `stampHand`, not the moment the handler got round to sending it
 * (PLAN 54i-2g).
 *
 * `npm run remotestamp` measures the phone's hop from `send` to the display
 * (PLAN 54i-2b). Between the finger touching the glass and `send` running
 * sits whatever the phone's own main thread was doing: a render, a GC, a
 * slow frame. Passing `event.timeStamp` as the optional `at` argument on
 * `useRemoteLink`'s `send` (and into `stampHand`) takes that wait out of
 * the lag too.
 *
 * What this drives, in node:
 *
 *   1. `eventTime`: trusts only a positive `timeStamp` not ahead of `now`;
 *      0, negative, NaN, Infinity, ahead-of-now, and undefined all fall back
 *      to `now` (the same rule `PhonePlay.tsx` already uses).
 *   2. `stampHand` with and without `touchAt`: a hand sent with no `at` is
 *      stamped byte for byte as before (`now` on the relay's clock); bad `at`
 *      values fall back to `now`; a valid `at` shifts the stamp back; roles
 *      other than `controller`, non-hand messages, unknown clocks and messages
 *      already carrying `at` are unchanged.
 *   3. End-to-end through `makeHeldGestures`: a hand sent 40 ms after its
 *      touch with `at` set lands Input Delay (60 ms) after the touch, not
 *      after the send (both times printed).
 *   4. Source checks: `useRemoteLink.ts` threads `at` into `stampHand`,
 *      `PhonePlay.tsx` and `PhonePads.tsx` reuse `eventTime`, and
 *      `RemoteControl.tsx`'s pad handlers pass `e.timeStamp` / `at` to `send`.
 *
 * `--break` drops `touchAt` so the 40 ms touch-time check must go red.
 */
import { readFileSync } from 'node:fs';
import { eventTime, makeRelayClock, stampHand, handAtOf, HAND_MESSAGES, RIDE_MESSAGES } from '../src/lib/relayClock.ts';
import { makeHeldGestures } from '../src/engine/heldGestures.ts';
import { spawn } from 'node:child_process';
import { createSocket } from 'node:dgram';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import WebSocket from 'ws';
import * as rideMod from '../src/lib/ride.ts';
import { beginFixedClock, endFixedClock } from '../src/lib/showClock.ts';
import { encodeBundle, encodeOsc, NTP_UNIX_OFFSET_S } from '../server/osc.js';
import { ARTNET_PORT, encodeArtDmx } from '../server/artnet.js';

const BREAK = process.argv.includes('--break');
let fails = 0;
const check = (name, ok, detail = '') => {
  if (!ok) fails++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? `  (${detail})` : ''}`);
};

const stamp = (msg, role, clock, now, touchAt) =>
  BREAK ? stampHand(msg, role, clock, now) : stampHand(msg, role, clock, now, touchAt);

// ---------------------------------------------------------------- 1. eventTime
console.log('\n1. eventTime (shared trust rule)');
{
  const NOW = 5000;
  check('valid past timeStamp stands', eventTime(4960, NOW) === 4960);
  check('timeStamp equal to now stands', eventTime(5000, NOW) === 5000);
  check('undefined falls back to now', eventTime(undefined, NOW) === NOW);
  check('0 falls back to now', eventTime(0, NOW) === NOW);
  check('negative falls back to now', eventTime(-12, NOW) === NOW);
  check('ahead of now falls back to now', eventTime(5001, NOW) === NOW);
  check('NaN falls back to now', eventTime(NaN, NOW) === NOW);
  check('Infinity falls back to now', eventTime(Infinity, NOW) === NOW);
}

// ---------------------------------------------------------------- 2. stampHand
console.log('\n2. stampHand with optional touchAt');
{
  const OFFSET = 12_000;
  const clock = makeRelayClock();
  const drop = { type: 'drop', x: 0.5, y: 0.5, layer: 0, amount: 0.5 };
  check('before the clock is known, touchAt leaves the message untouched', stamp(drop, 'controller', clock, 1040, 1000) === drop);

  clock.sample(100, 100 + OFFSET + 2, 104);
  const NOW = 1040;
  const expectedNoAt = JSON.stringify({ ...drop, at: NOW + OFFSET });
  const gotNoArg = JSON.stringify(stampHand(drop, 'controller', clock, NOW));
  const gotUndef = JSON.stringify(stampHand(drop, 'controller', clock, NOW, undefined));
  check('a message with no at is stamped byte for byte as on main', gotNoArg === expectedNoAt && gotUndef === expectedNoAt, gotNoArg);

  const gotTouch = stamp(drop, 'controller', clock, NOW, NOW - 40);
  check('a valid touchAt stamps 40 ms before now', gotTouch.at === NOW - 40 + OFFSET && !('at' in drop), `got ${gotTouch.at}, expected ${NOW - 40 + OFFSET}`);

  const badZero = stamp(drop, 'controller', clock, NOW, 0);
  const badNeg = stamp(drop, 'controller', clock, NOW, -5);
  const badAhead = stamp(drop, 'controller', clock, NOW, NOW + 1);
  const badNaN = stamp(drop, 'controller', clock, NOW, NaN);
  check('a bad at (0, negative, ahead of now, NaN) falls back to now',
    badZero.at === NOW + OFFSET && badNeg.at === NOW + OFFSET && badAhead.at === NOW + OFFSET && badNaN.at === NOW + OFFSET,
    `0→${badZero.at}, -5→${badNeg.at}, ahead→${badAhead.at}, NaN→${badNaN.at}`);

  check('display role, non-hand message, and pre-stamped hand are left alone',
    stamp(drop, 'display', clock, NOW, NOW - 40) === drop &&
    stamp({ type: 'tilt', x: 0.1, y: -0.1 }, 'controller', clock, NOW, NOW - 40).at === undefined &&
    stamp({ ...drop, at: 77 }, 'controller', clock, NOW, NOW - 40).at === 77);
}

// ---------------------------------------------------------------- 3. heldGestures measure
console.log('\n3. a hand sent 40 ms after its touch lands Input Delay after the touch, not the send');
{
  const PHONE = 500_000;
  const DISPLAY = -3_000;
  const DELAY = 60;
  const HANDLER_LATE = 40;
  const WIRE = 5;

  const phoneClock = makeRelayClock();
  const displayClock = makeRelayClock();
  // Symmetric 2 ms RTT samples so both clocks are exact.
  phoneClock.sample(100 + PHONE, 101, 102 + PHONE);
  displayClock.sample(100 + DISPLAY, 101, 102 + DISPLAY);

  const touchTrue = 10_000;
  const sendTrue = touchTrue + HANDLER_LATE;
  const arriveTrue = sendTrue + WIRE;

  const msgWithAt = stamp({ type: 'drop', x: 0.5, y: 0.5, layer: 0, amount: 0.5 }, 'controller', phoneClock, sendTrue + PHONE, touchTrue + PHONE);
  const msgWithoutAt = stampHand({ type: 'drop', x: 0.5, y: 0.5, layer: 0, amount: 0.5 }, 'controller', phoneClock, sendTrue + PHONE);

  let T = 0;
  Object.defineProperty(globalThis.performance, 'now', { value: () => T, configurable: true, writable: true });
  const settings = { current: { inputDelay: DELAY } };
  const releaseTime = (mappedAt) => {
    let landed = NaN;
    const line = makeHeldGestures(settings, () => { landed = T; });
    T = arriveTrue + DISPLAY;
    line.applyGestureAt({ tool: 'drop', x: 0.5, y: 0.5, layer: 0, amount: 0.5 }, mappedAt);
    for (let t = Math.ceil(arriveTrue); t <= touchTrue + HANDLER_LATE + DELAY + 20; t += 1) {
      if (!Number.isNaN(landed)) break;
      T = t + DISPLAY;
      line.releaseHeld(T);
    }
    return landed - (touchTrue + DISPLAY);
  };

  const mappedWithAt = handAtOf(msgWithAt, displayClock);
  const mappedWithoutAt = handAtOf(msgWithoutAt, displayClock);
  const lagWithAt = releaseTime(mappedWithAt);
  const lagWithoutAt = releaseTime(mappedWithoutAt);
  const afterSendWithAt = lagWithAt - HANDLER_LATE;
  const afterSendWithoutAt = lagWithoutAt - HANDLER_LATE;

  console.log(`     Input Delay ${DELAY} ms, handler late ${HANDLER_LATE} ms, wire ${WIRE} ms:`);
  console.log(`       with at (touch):    ${lagWithAt.toFixed(1)} ms after touch (${afterSendWithAt.toFixed(1)} ms after send)`);
  console.log(`       without at (send):  ${lagWithoutAt.toFixed(1)} ms after touch (${afterSendWithoutAt.toFixed(1)} ms after send)`);

  check('with at set, the hand lands Input Delay after the touch', lagWithAt === DELAY, `${lagWithAt.toFixed(1)} ms after touch (expected ${DELAY} ms)`);
  check('without at set, the hand lands Input Delay after the send', lagWithoutAt === HANDLER_LATE + DELAY, `${lagWithoutAt.toFixed(1)} ms after touch (expected ${HANDLER_LATE + DELAY} ms)`);

  // Bad at through the full line falls back to the send time (same as no at).
  const msgBadZero = stamp({ type: 'drop', x: 0.5, y: 0.5, layer: 0, amount: 0.5 }, 'controller', phoneClock, sendTrue + PHONE, 0);
  const msgBadAhead = stamp({ type: 'drop', x: 0.5, y: 0.5, layer: 0, amount: 0.5 }, 'controller', phoneClock, sendTrue + PHONE, sendTrue + PHONE + 25);
  const lagBadZero = releaseTime(handAtOf(msgBadZero, displayClock));
  const lagBadAhead = releaseTime(handAtOf(msgBadAhead, displayClock));
  check('bad at (0, ahead of now) lands at send + Input Delay', lagBadZero === HANDLER_LATE + DELAY && lagBadAhead === HANDLER_LATE + DELAY, `0→${lagBadZero.toFixed(1)} ms, ahead→${lagBadAhead.toFixed(1)} ms`);
}

// ---------------------------------------------------------------- 4. source wiring
console.log('\n4. source wiring');
{
  /*
    Comments out before any source is read (same `code` helper as
    `scripts/rowfade.mjs`): a regex matching a commented-out call left above
    the live line must fail (PLAN 54i-2g-2). Block comments, and line comments
    not inside a string (a URL's // follows a colon or a quote).
  */
  const code = (text) => text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`\\])\/\/.*$/gm, '$1');
  const EXPECTED_HAND_TYPES = [
    'blow', 'drop', 'spray', 'splatter', 'pour', 'streak', 'press', 'finger', 'magnet', 'spin', 'stirbar', 'rings', 'pad-hold',
  ];
  const EXPECTED_RIDE_TYPES = ['patch'];
  const PAD_SEND_COUNT = 7;

  const sameSet = (set, expected) => {
    const actual = [...set].sort();
    const want = [...expected].sort();
    return actual.length === want.length && actual.every((t, i) => t === want[i]);
  };

  const checkHook = (raw) => {
    const hook = code(raw);
    return /const send = useCallback\(\(message: RemoteMessage, at\?: number\) =>/.test(hook) &&
      /stampHand\(message, role, clock, performance\.now\(\), at\)/.test(hook);
  };

  const checkPlay = (raw) => {
    const play = code(raw);
    const hasImport = /import \{[^}]*\beventTime\b[^}]*\} from '\.\.\/\.\.\/lib\/relayClock'/.test(play);
    const hasStamp = /const stamp = \(e: Event\) => eventTime\(e\.timeStamp, performance\.now\(\)\)/.test(play);
    const startIdx = play.indexOf('const onStart = ');
    const moveIdx = play.indexOf('const onMove = ');
    const endIdx = play.indexOf('const onEnd = ');
    const onStartBody = startIdx >= 0 && moveIdx > startIdx ? play.slice(startIdx, moveIdx) : '';
    const onMoveBody = moveIdx >= 0 && endIdx > moveIdx ? play.slice(moveIdx, endIdx) : '';
    const hasStart = /const now = stamp\(e\);/.test(onStartBody);
    const hasDrag = /f\.dragAt = stamp\(e\)/.test(onMoveBody);
    return {
      ok: hasImport && hasStamp && hasStart && hasDrag,
      detail: `import=${hasImport}, stamp=${hasStamp}, start=${hasStart}, dragAt=${hasDrag}`,
    };
  };

  const checkPads = (raw) => {
    const pads = code(raw);
    return /import \{[^}]*\beventTime\b[^}]*\} from '\.\.\/\.\.\/lib\/relayClock'/.test(pads) &&
      /doorRef\.current\?\.hit\(i, t, squeezeOf\(e\), eventTime\(e\.timeStamp, performance\.now\(\)\)\)/.test(pads);
  };

  const checkRelayClock = (raw, handSet, rideSet) => {
    const relay = code(raw);
    const handOk = sameSet(handSet, EXPECTED_HAND_TYPES);
    const rideOk = sameSet(rideSet, EXPECTED_RIDE_TYPES);
    const stampOk = /!\(HAND_MESSAGES\.has\(message\.type\) \|\| RIDE_MESSAGES\.has\(message\.type\)\)/.test(relay);
    return {
      ok: handOk && rideOk && stampOk,
      detail: `hands=${handSet.size}/${EXPECTED_HAND_TYPES.length}, rides=${[...rideSet].join(',') || 'none'}, stampGate=${stampOk}`,
    };
  };

  const checkRemote = (raw) => {
    const remote = code(raw);
    const padDoorHitOk = /hit: \(key, target, squeeze, at\) => send\(\{ type: 'pad-hold', do: 'hit', key, target, squeeze \}, at\)/.test(remote);
    const ringsOk = /send\(\{ type: 'rings',[^;]*\}, e\.timeStamp\)/.test(remote);
    // 54i-2d: the phone's patch send goes through useRemoteLink's send, where
    // stampHand stamps RIDE_MESSAGES at send time (fader touch timeStamp is 54i-2d-touch).
    const patchOk = /const patch = useCallback\(\s*\(partial: Partial<VisualizerSettings>\) => send\(\{ type: 'patch', settings: partial \}(?:, [^)]+)?\),\s*\[send\],\s*\);/.test(remote);
    const padSendStart = remote.indexOf('const padSend = ');
    const padSendEnd = remote.indexOf('const onPadDown = ');
    const padSendBody = padSendStart >= 0 && padSendEnd > padSendStart ? remote.slice(padSendStart, padSendEnd) : '';
    const padSendAtOk = /const at = e\.timeStamp;/.test(padSendBody);
    const padSendCalls = [...padSendBody.matchAll(/\bsend\(/g)].length;
    const padSends = [...padSendBody.matchAll(/\bsend\([^;]*\);/g)].map((m) => m[0]);
    const allPadHandsStamped = padSendCalls === PAD_SEND_COUNT && padSends.length === PAD_SEND_COUNT &&
      padSends.every((call) => call.endsWith(', at);'));
    const expectedPadTypes = EXPECTED_HAND_TYPES.filter((t) => t !== 'pad-hold' && t !== 'rings');
    const padTypesOk = expectedPadTypes.every((t) => padSendBody.includes(`'${t}'`));
    return {
      ok: padDoorHitOk && ringsOk && patchOk && padSendAtOk && allPadHandsStamped && padTypesOk,
      detail: `padDoorHit=${padDoorHitOk}, rings=${ringsOk}, patch=${patchOk}, padAt=${padSendAtOk}, padSends=${padSends.length}/${padSendCalls} (want ${PAD_SEND_COUNT}), allStamped=${allPadHandsStamped}, types=${padTypesOk}`,
    };
  };

  const hookSrc = readFileSync('src/hooks/useRemoteLink.ts', 'utf8');
  check('useRemoteLink send takes optional at and passes it to stampHand', checkHook(hookSrc));

  const playSrc = readFileSync('src/components/phone/PhonePlay.tsx', 'utf8');
  const playRes = checkPlay(playSrc);
  check('PhonePlay reuses eventTime and stamps onStart and f.dragAt with stamp(e)', playRes.ok, playRes.detail);

  const padsSrc = readFileSync('src/components/phone/PhonePads.tsx', 'utf8');
  check('PhonePads passes eventTime(e.timeStamp, performance.now()) to hit', checkPads(padsSrc));

  const relaySrc = readFileSync('src/lib/relayClock.ts', 'utf8');
  const relayRes = checkRelayClock(relaySrc, HAND_MESSAGES, RIDE_MESSAGES);
  check('relayClock exports the 13 hand types, ride patch, and stamps both in stampHand', relayRes.ok, relayRes.detail);

  const remoteSrc = readFileSync('src/components/RemoteControl.tsx', 'utf8');
  const remoteRes = checkRemote(remoteSrc);
  check('RemoteControl stamps pad-hold hit, rings, patch (send-time via RIDE_MESSAGES), and all 7 padSend calls with e.timeStamp', remoteRes.ok, remoteRes.detail);

  // Standing controls: each fault from 54i-2g-2 mutated onto a copy must fail its matcher.
  const control = (name, unchanged, ok) => check(`control ${name}`, !unchanged && !ok);

  const ringsLine = remoteSrc.match(/^[ \t]*send\(\{ type: 'rings',[^\n]*$/m)?.[0] ?? '';
  const pourLine = remoteSrc.match(/^[ \t]*send\(\{ type: 'pour',[^\n]*$/m)?.[0] ?? '';
  const stampLine = hookSrc.match(/^[ \t]*const raw = JSON\.stringify\(stampHand\([^\n]*$/m)?.[0] ?? '';

  const mutF = remoteSrc.replace('const at = e.timeStamp;', 'const at = performance.now();');
  control('(f) padSend uses performance.now() for at', mutF === remoteSrc, checkRemote(mutF).ok);

  const mutG = ringsLine ? remoteSrc.replace(ringsLine, `// ${ringsLine.trim()}\n${ringsLine.replace(', e.timeStamp);', ');')}`) : remoteSrc;
  control('(g) rings unstamped with old line commented out', mutG === remoteSrc, checkRemote(mutG).ok);

  const mutH = stampLine ? hookSrc.replace(stampLine, `// ${stampLine.trim()}\n${stampLine.replace(', at)', ')')}`) : hookSrc;
  control('(h) stampHand drops at with old line commented out', mutH === hookSrc, checkHook(mutH));

  const mutI = pourLine ? remoteSrc.replace(pourLine, '') : remoteSrc;
  control('(i) pour send deleted from padSend', mutI === remoteSrc, checkRemote(mutI).ok);

  const mutL = pourLine ? remoteSrc.replace(pourLine, '      send(m);') : remoteSrc;
  control('(l) pour sent as send(m) with no at', mutL === remoteSrc, checkRemote(mutL).ok);

  const mutJ = playSrc.replace('const now = stamp(e);', 'const now = performance.now();');
  control('(j) PhonePlay onStart uses performance.now()', mutJ === playSrc, checkPlay(mutJ).ok);

  const mutJDrag = playSrc.replace('f.dragAt = stamp(e)', 'f.dragAt = performance.now()');
  control('(j-drag) PhonePlay f.dragAt uses performance.now()', mutJDrag === playSrc, checkPlay(mutJDrag).ok);

  const noFinger = new Set(HAND_MESSAGES);
  noFinger.delete('finger');
  check('control (k) finger dropped from HAND_MESSAGES', noFinger.size === HAND_MESSAGES.size - 1 && !checkRelayClock(relaySrc, noFinger, RIDE_MESSAGES).ok);

  const noPatch = new Set(RIDE_MESSAGES);
  noPatch.delete('patch');
  check('control (patch) patch dropped from RIDE_MESSAGES', noPatch.size === RIDE_MESSAGES.size - 1 && !checkRelayClock(relaySrc, HAND_MESSAGES, noPatch).ok);

  const mutPatchSend = remoteSrc.replace(/send\(\{ type: 'patch', settings: partial \}(?:, [^)]+)?\)/, "socketSend({ type: 'patch', settings: partial })");
  control('(patch-send) RemoteControl patch bypasses send', mutPatchSend === remoteSrc, checkRemote(mutPatchSend).ok);
}

// ---------------------------------------------------------------- 5. mixed phone patch split & OSC / Art-Net setting stamps (PLAN 54i-2d-mixed, 54i-2d-osc)
console.log('\n5. mixed phone patch split and OSC / Art-Net setting stamps');
{
  const sameJson = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const splitRidePatch = typeof rideMod.splitRidePatch === 'function' ? rideMod.splitRidePatch : null;
  check('ride.ts exports splitRidePatch', splitRidePatch !== null);

  if (splitRidePatch) {
    const pure = splitRidePatch({ dimmer: 0.5, swirl: 0.2 }, 40);
    check('pure numeric patch at Input Delay 40 rides whole with rest null',
      sameJson(pure, { rides: [['dimmer', 0.5], ['swirl', 0.2]], rest: null }), JSON.stringify(pure));

    const mixed = splitRidePatch({ dimmer: 0.5, bloom: true, swirl: 0.2, mode: 'a' }, 40);
    check('mixed patch at Input Delay 40 splits finite numbers to rides and the rest to rest',
      sameJson(mixed, { rides: [['dimmer', 0.5], ['swirl', 0.2]], rest: { bloom: true, mode: 'a' } }), JSON.stringify(mixed));

    const withBadNum = splitRidePatch({ dimmer: 0.5, flow: NaN, speed: Infinity, bloom: true }, 40);
    check('mixed patch keeps non-finite numbers out of rides and inside rest',
      sameJson(withBadNum.rides, [['dimmer', 0.5]]) &&
      withBadNum.rest !== null &&
      Number.isNaN(withBadNum.rest.flow) &&
      withBadNum.rest.speed === Infinity &&
      withBadNum.rest.bloom === true, JSON.stringify(withBadNum.rides));

    const onlyNonNum = splitRidePatch({ bloom: true }, 40);
    check('non-numeric patch stays whole in rest',
      sameJson(onlyNonNum, { rides: [], rest: { bloom: true } }), JSON.stringify(onlyNonNum));

    const empty = splitRidePatch({}, 40);
    check('empty patch produces no rides and rest null',
      sameJson(empty, { rides: [], rest: null }), JSON.stringify(empty));

    const delayOffOk = [0, undefined, null, -5, NaN, '40'].every((d) =>
      sameJson(splitRidePatch({ dimmer: 0.5, bloom: true }, d), { rides: [], rest: { dimmer: 0.5, bloom: true } }));
    check('with no Input Delay a mixed patch stays whole in rest (default unchanged)', delayOffOk);

    beginFixedClock(60);
    let fixedSplit;
    try { fixedSplit = splitRidePatch({ dimmer: 0.5, bloom: true }, 40); } finally { endFixedClock(); }
    check('on a fixed clock a mixed patch stays whole in rest',
      sameJson(fixedSplit, { rides: [], rest: { dimmer: 0.5, bloom: true } }), JSON.stringify(fixedSplit));

    // End-to-end mixed patch through SettingRide: numeric key lands at stamp + Input Delay.
    let T = 10_000;
    const savedNow = globalThis.performance.now;
    Object.defineProperty(globalThis.performance, 'now', { value: () => T, configurable: true, writable: true });
    try {
      const ride = new rideMod.SettingRide();
      const slot = rideMod.rideSlot();
      const base = { inputDelay: 60, dimmer: 0.2, bloom: false };
      ride.observe(base);
      const stamp = T - 30;
      const got = splitRidePatch({ dimmer: 0.8, bloom: true }, base.inputDelay);
      for (const [k, v] of got.rides) ride.write(k, v, stamp);
      const atArrival = ride.lay(base, () => true, slot).dimmer;
      T = 10_029;
      const atEarly = ride.lay(base, () => true, slot).dimmer;
      T = 10_030;
      const atDue = ride.lay(base, () => true, slot).dimmer;
      check('mixed patch numeric key is held until stamp + Input Delay while rest holds only bloom',
        atArrival === 0.2 && atEarly === 0.2 && atDue === 0.8 && sameJson(got.rest, { bloom: true }),
        `arrival=${atArrival}, +29=${atEarly}, +30=${atDue}, rest=${JSON.stringify(got.rest)}`);
    } finally {
      Object.defineProperty(globalThis.performance, 'now', { value: savedNow, configurable: true, writable: true });
    }
  } else {
    check('mixed patch at Input Delay 40 splits finite numbers to rides and the rest to rest', false, 'splitRidePatch missing');
    check('mixed patch numeric key is held until stamp + Input Delay while rest holds only bloom', false, 'splitRidePatch missing');
  }

  // Comment-stripped source wiring check for useRemote.ts case 'patch'.
  const stripComments = (text) =>
    text.replace(/("(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*')|\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, (cut, quoted) => quoted ?? '');
  const checkUseRemotePatch = (raw) => {
    const start = raw.lastIndexOf("\n        case 'patch':");
    const rest = start < 0 ? '' : raw.slice(start + 1);
    const end = rest.search(/\n {10}break;/);
    const body = stripComments(end < 0 ? '' : rest.slice(0, end));
    const hasSplit = /\bconst \{ rides, rest \} = splitRidePatch\(message\.settings, [^;]*inputDelay\);/.test(body);
    const hasRide = /\bif \(rides\.length > 0\) \{ const at = handAt\(message\); for \(const \[k, v\] of rides\) rideSetting\([^;]*, v, at\); \}/.test(body);
    const hasRest = /\bif \(rest\) queuePatch\(rest\);/.test(body);
    const noWholeQueue = !body.includes('queuePatch(message.settings)');
    return {
      ok: hasSplit && hasRide && hasRest && noWholeQueue,
      detail: `split=${hasSplit}, ride=${hasRide}, rest=${hasRest}, noWholeQueue=${noWholeQueue}`,
    };
  };
  const useRemoteSrc = readFileSync('src/app/useRemote.ts', 'utf8');
  const patchWire = checkUseRemotePatch(useRemoteSrc);
  check('useRemote.ts patch case splits mixed patches, rides numbers with handAt(message), and batches only rest',
    patchWire.ok, patchWire.detail);

  const wireControl = (name, mutated, expectedUnchanged = false) =>
    check(`control ${name}`, expectedUnchanged || (mutated !== useRemoteSrc && !checkUseRemotePatch(mutated).ok));
  if (patchWire.ok) {
    wireControl('(mixed-no-at) rideSetting drops at',
      useRemoteSrc.replace('rideSetting(k as keyof VisualizerSettings, v, at)', 'rideSetting(k as keyof VisualizerSettings, v)'));
    wireControl('(mixed-whole-queue) queuePatch gets message.settings instead of rest',
      useRemoteSrc.replace('if (rest) queuePatch(rest);', 'if (rest) queuePatch(message.settings);'));
    wireControl('(mixed-commented-ride) ride line commented out above queuePatch(message.settings)',
      useRemoteSrc.replace(
        'if (rides.length > 0) { const at = handAt(message); for (const [k, v] of rides) rideSetting(k as keyof VisualizerSettings, v, at); }',
        '// if (rides.length > 0) { const at = handAt(message); for (const [k, v] of rides) rideSetting(k as keyof VisualizerSettings, v, at); }',
      ).replace('if (rest) queuePatch(rest);', 'queuePatch(message.settings);'));
  }

  // Real show server: OSC setting patches (tagged past, loose, future-held) and Art-Net setting patch.
  const freeTcpPort = () => new Promise((ok, no) => {
    const srv = createServer();
    srv.on('error', no);
    srv.listen(0, '127.0.0.1', () => { const p = srv.address().port; srv.close(() => ok(p)); });
  });
  const freeUdpPort = () => new Promise((ok, no) => {
    const s = createSocket('udp4');
    s.on('error', no);
    s.bind(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => ok(p)); });
  });
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const realNow = () => Number(process.hrtime.bigint()) / 1e6;
  const tagOf = (unixMs) => {
    let s = Math.floor(unixMs / 1000);
    let f = Math.round(((unixMs - s * 1000) / 1000) * 2 ** 32);
    if (f >= 2 ** 32) { s += 1; f = 0; }
    return [s + NTP_UNIX_OFFSET_S, f];
  };
  const bundle = (unixMs, elements) => {
    const head = Buffer.alloc(16);
    head.write('#bundle\0', 0, 'ascii');
    const [sec, frac] = tagOf(unixMs);
    head.writeUInt32BE(sec >>> 0, 8);
    head.writeUInt32BE(frac >>> 0, 12);
    return Buffer.concat([head, ...elements.flatMap((e) => { const n = Buffer.alloc(4); n.writeInt32BE(e.length); return [n, e]; })]);
  };

  const SHOW_KEY = '35791357';
  const ARTNET_UNIVERSE = 29;
  const showPort = await freeTcpPort();
  const oscPort = await freeUdpPort();
  const dir = mkdtempSync(join(tmpdir(), 'touchtime-osc-'));
  mkdirSync(join(dir, 'dist'), { recursive: true });
  const modeFile = join(dir, 'assistant');
  writeFileSync(modeFile, 'off\n');
  const env = {
    ...process.env,
    REMOTE_DIST: join(dir, 'dist'),
    PORT: String(showPort),
    SHOW_KEY,
    SHOW_KEY_FILE: join(dir, 'key'),
    OSC_PORT: String(oscPort),
    OSC_BIND: '127.0.0.1',
    ARTNET_IN: '1:audioImpact',
    ARTNET_IN_UNIVERSE: String(ARTNET_UNIVERSE),
    CHROMAGLASS_ASSISTANT_FILE: modeFile,
  };
  delete env.CHROMAGLASS_ASSISTANT;
  const proc = spawn(process.execPath, [resolve('server/remote-server.js')], { env, stdio: ['ignore', 'pipe', 'pipe'] });
  let log = '';
  proc.stdout.on('data', (d) => { log += d; });
  proc.stderr.on('data', (d) => { log += d; });
  const udp = createSocket('udp4');
  let ws = null;
  try {
    let info = null;
    for (let i = 0; i < 100 && !info?.displayKey; i++) {
      await sleep(100);
      try { info = await (await fetch(`http://127.0.0.1:${showPort}/remote-info.json`)).json(); } catch { /* not yet */ }
    }
    if (!info?.displayKey) throw new Error(`the show server did not start on ${showPort}:\n${log.slice(-600)}`);

    const dc = makeRelayClock();
    const got = [];
    const pendingPings = new Map();
    ws = await new Promise((ok, no) => {
      const sock = new WebSocket(`ws://127.0.0.1:${showPort}/remote-ws`, { headers: { Host: `127.0.0.1:${showPort}` } });
      sock.on('message', (d) => {
        const rx = realNow();
        let m;
        try { m = JSON.parse(String(d)); } catch { return; }
        if (m.type === 'clock-pong') {
          const t0 = pendingPings.get(m.t0);
          if (t0 !== undefined) { pendingPings.delete(m.t0); dc.sample(t0, m.t1, rx); }
          return;
        }
        got.push({ ...m, _rx: rx });
      });
      sock.on('error', no);
      sock.on('open', () => {
        sock.send(JSON.stringify({ type: 'hello', role: 'display', key: info.displayKey }));
        setTimeout(() => ok(sock), 200);
      });
    });

    for (let i = 0; i < 6; i++) {
      const t0 = realNow();
      pendingPings.set(t0, t0);
      ws.send(JSON.stringify({ type: 'clock-ping', t0 }));
      await sleep(25);
    }
    const until = async (pred, ms = 1500) => {
      for (let t = 0; t < ms; t += 15) {
        const hit = got.find(pred);
        if (hit) return hit;
        await sleep(15);
      }
      return undefined;
    };
    const sendUdp = (buf, port) => new Promise((r) => udp.send(buf, port, '127.0.0.1', r));

    // Past-tagged OSC setting (30 ms ago).
    got.length = 0;
    const taggedLocal = realNow();
    await sendUdp(bundle(Date.now() - 30, [encodeOsc('/chromaglass/setting/audioImpact', [0.7])]), oscPort);
    const oscPast = await until((m) => m.type === 'patch' && 'audioImpact' in (m.settings ?? {}));
    const pastAt = oscPast && typeof oscPast.at === 'number' ? dc.toLocal(oscPast.at) : undefined;
    const pastBar = 5 + dc.rtt / 2;
    check('OSC setting in a bundle tagged 30 ms ago carries at ~30 ms before send, outside settings',
      dc.known && oscPast && typeof oscPast.at === 'number' && Number.isFinite(oscPast.at) &&
      !('at' in oscPast.settings) && pastAt !== undefined && Math.abs(pastAt - (taggedLocal - 30)) <= pastBar,
      `at=${oscPast?.at}, mapped=${pastAt === undefined ? 'none' : (pastAt - taggedLocal).toFixed(2) + ' ms'} (want -30 +- ${pastBar.toFixed(2)})`);

    // Loose OSC setting (stamped at arrival).
    got.length = 0;
    const looseLocal = realNow();
    await sendUdp(encodeOsc('/chromaglass/setting/swirl', [0.4]), oscPort);
    const oscLoose = await until((m) => m.type === 'patch' && 'swirl' in (m.settings ?? {}));
    const looseAt = oscLoose && typeof oscLoose.at === 'number' ? dc.toLocal(oscLoose.at) : undefined;
    const looseBar = 10 + dc.rtt / 2;
    check('loose OSC setting carries arrival at outside settings',
      dc.known && oscLoose && typeof oscLoose.at === 'number' && Number.isFinite(oscLoose.at) &&
      !('at' in oscLoose.settings) && looseAt !== undefined && Math.abs(looseAt - looseLocal) <= looseBar,
      `at=${oscLoose?.at}, mapped=${looseAt === undefined ? 'none' : (looseAt - looseLocal).toFixed(2) + ' ms'} (bar ${looseBar.toFixed(2)})`);

    // Future-tagged OSC setting (120 ms ahead): held and stamped with due time.
    got.length = 0;
    const aheadLocal = realNow();
    await sendUdp(bundle(Date.now() + 120, [encodeOsc('/chromaglass/setting/flow', [0.6])]), oscPort);
    const oscAhead = await until((m) => m.type === 'patch' && 'flow' in (m.settings ?? {}));
    const aheadAt = oscAhead && typeof oscAhead.at === 'number' ? dc.toLocal(oscAhead.at) : undefined;
    const aheadHeld = oscAhead ? oscAhead._rx - aheadLocal : NaN;
    const aheadBar = 5 + dc.rtt / 2;
    check('OSC setting tagged 120 ms ahead is held and stamped with its due time outside settings',
      dc.known && oscAhead && typeof oscAhead.at === 'number' && Number.isFinite(oscAhead.at) &&
      !('at' in oscAhead.settings) && aheadHeld >= 110 && aheadHeld <= 270 &&
      aheadAt !== undefined && Math.abs(aheadAt - (aheadLocal + 120)) <= aheadBar,
      `held=${aheadHeld.toFixed(1)} ms, at=${oscAhead?.at}, mapped=${aheadAt === undefined ? 'none' : (aheadAt - aheadLocal).toFixed(2) + ' ms'}`);

    // Art-Net setting: no timetag, stamped on arrival at the relay.
    got.length = 0;
    const frame = new Uint8Array(512);
    frame[0] = 128;
    const artLocal = realNow();
    await sendUdp(encodeArtDmx(ARTNET_UNIVERSE, 1, frame), ARTNET_PORT);
    const artPatch = await until((m) => m.type === 'patch' && 'audioImpact' in (m.settings ?? {}));
    const artAt = artPatch && typeof artPatch.at === 'number' ? dc.toLocal(artPatch.at) : undefined;
    const artBar = 5 + dc.rtt / 2;
    check('Art-Net setting patch carries arrival at outside settings',
      dc.known && artPatch && typeof artPatch.at === 'number' && Number.isFinite(artPatch.at) &&
      !('at' in artPatch.settings) && artAt !== undefined &&
      artAt >= artLocal - artBar && artAt <= artPatch._rx + artBar,
      `at=${artPatch?.at}, mapped=${artAt === undefined ? 'none' : (artAt - artLocal).toFixed(2) + ' ms'}, rx=${artPatch ? (artPatch._rx - artLocal).toFixed(2) + ' ms' : 'none'}`);
  } finally {
    try { ws?.close(); } catch { /* closing */ }
    try { udp.close(); } catch { /* closing */ }
    proc.kill();
    rmSync(dir, { recursive: true, force: true });
  }
}

console.log(fails ? `\n${fails} FAIL` : '\nall ok');
process.exit(fails ? 1 : 0);

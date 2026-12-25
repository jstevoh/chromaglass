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
import { eventTime, makeRelayClock, stampHand, handAtOf, HAND_MESSAGES } from '../src/lib/relayClock.ts';
import { makeHeldGestures } from '../src/engine/heldGestures.ts';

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
  const hook = readFileSync('src/hooks/useRemoteLink.ts', 'utf8');
  check('useRemoteLink send takes optional at and passes it to stampHand',
    /const send = useCallback\(\(message: RemoteMessage, at\?: number\) =>/.test(hook) &&
    /stampHand\(message, role, clock, performance\.now\(\), at\)/.test(hook));

  const play = readFileSync('src/components/phone/PhonePlay.tsx', 'utf8');
  check('PhonePlay reuses eventTime from relayClock',
    /import \{[^}]*\beventTime\b[^}]*\} from '\.\.\/\.\.\/lib\/relayClock'/.test(play) &&
    /const stamp = \(e: Event\) => eventTime\(e\.timeStamp, performance\.now\(\)\)/.test(play));

  const pads = readFileSync('src/components/phone/PhonePads.tsx', 'utf8');
  check('PhonePads passes eventTime(e.timeStamp, performance.now()) to hit',
    /import \{[^}]*\beventTime\b[^}]*\} from '\.\.\/\.\.\/lib\/relayClock'/.test(pads) &&
    /doorRef\.current\?\.hit\(i, t, squeezeOf\(e\), eventTime\(e\.timeStamp, performance\.now\(\)\)\)/.test(pads));

  const remote = readFileSync('src/components/RemoteControl.tsx', 'utf8');
  const padDoorHitOk = /hit: \(key, target, squeeze, at\) => send\(\{ type: 'pad-hold', do: 'hit', key, target, squeeze \}, at\)/.test(remote);
  const ringsOk = /send\(\{ type: 'rings',[^;]*\}, e\.timeStamp\)/.test(remote);
  const padSendStart = remote.indexOf('const padSend = ');
  const padSendEnd = remote.indexOf('const onPadDown = ');
  const padSendBody = padSendStart >= 0 && padSendEnd > padSendStart ? remote.slice(padSendStart, padSendEnd) : '';
  const padSends = [...padSendBody.matchAll(/send\(\{[^;]*\);/g)].map((m) => m[0]);
  const allPadHandsStamped = padSends.length >= 6 && padSends.every((call) => call.endsWith(', at);'));
  const expectedTypes = [...HAND_MESSAGES].filter((t) => t !== 'pad-hold' && t !== 'rings');
  check('RemoteControl passes at/e.timeStamp for pad-hold hit, rings, and every padSend call',
    padDoorHitOk && ringsOk && allPadHandsStamped && expectedTypes.every((t) => padSendBody.includes(`'${t}'`)),
    `padDoorHit=${padDoorHitOk}, rings=${ringsOk}, padSends=${padSends.length}, allStamped=${allPadHandsStamped}`);
}

console.log(fails ? `\n${fails} FAIL` : '\nall ok');
process.exit(fails ? 1 : 0);

#!/usr/bin/env node
/**
 * Does the show stay within two frames of the GPU, and give up nothing for it?
 * (PLAN 13-native-1c)
 *
 *   npm run ahead          (node: the app's own draw gate and frame count against a GPU queue made here)
 *
 * What was reported. In the native Mac app on the Air with the plate GPU-bound
 * (512², 26 frames a second), the Metal wall's copy, submitted right after a
 * frame's draw, mapped about 205 ms later: five or six of the show's frames
 * were queued on the GPU ahead of it. Every one of them is lateness to the
 * show's own controls too. The fix (src/lib/framesAhead.ts) turns an offer of
 * a frame down while two of the show's frames are still on the GPU.
 *
 * Why a model of the GPU, and what it is. The lateness lives between the
 * browser's clock and the GPU's queue, neither of which node has; the Mac's
 * answer is `npm run macshell` part 3b, whose map time is that lateness, read
 * before and after on the Air. What node can hold is the logic, run through
 * the app's own pieces: the gate the show builds (`imageGate`, with the
 * engine's `FramesAhead`), offered a frame at each refresh as the window's
 * animation frame offers it, and counting each drawn frame as the engine's
 * draw counts it. Around them, a GPU made of three rules: it does the frames
 * in the order they were submitted, one at a time, each for its cost; a
 * frame's `onSubmittedWorkDone` answers a little after the GPU finishes it
 * (`d`, the hop back to the page's thread, 1 and 4 ms here); and the browser
 * stops offering animation frames while six of them are unfinished, which is
 * the depth the Air's 205 ms at 26 a second says WebKit allowed (5.3 frames of
 * 38 ms, plus the one being drawn). That last rule is the control's, the old
 * show's only brake: with the cap off (`?ahead=0`) the model must reproduce
 * the fault, or it is not the Air's queue.
 *
 * The lines, each the feature and not a moment of it:
 *
 *   1. A GPU that keeps up is never refused a frame. At 60 Hz with frames of
 *      8, 12 and 15 ms, at 120 Hz with 7, each at both answer delays: every
 *      frame the uncapped gate draws is drawn (every refresh at 60 Hz; on a
 *      120 Hz screen at sixty steps each image once, 47p-7c-2w) and no offer
 *      is held. The cap costs a show that keeps up nothing.
 *   2. A GPU-bound show is held to two frames. Frames of 38 ms (the Air's 26 a
 *      second): with the cap off, the queue reaches six and a frame finishes
 *      over 190 ms after its submit (the fault, as measured); with it, no more
 *      than two are ever unfinished at a submit's moment and the worst frame
 *      finishes within two of its costs and a refresh of its submit, and the
 *      show draws as many frames a second as without (within 2 %): the GPU
 *      always has the next frame, so the cap costs it no work.
 *   3. At the edge and in bursts: frames of 17 ms at 60 Hz (just over a
 *      refresh), and frames alternating 9 and 30 ms (a stepping frame at
 *      thirty steps a second): the same two bounds. The rate is the cap's one
 *      cost, and it is named rather than hidden: at the edge none (within
 *      2 %); in bursts the GPU can wait a few milliseconds after a short frame
 *      for the next refresh's offer, 48 frames a second against 51.5 (within
 *      10 %, for a frame done 36 ms after its submit against 117).
 *
 * What the model leaves out, measured on the Air (PLAN 13-native-1c-2): it
 * does one frame at a time on the GPU, and a Mac's GPU pinned past its
 * capacity draws faster with a deep queue (29 frames a second eleven deep,
 * 17 at two or three ahead), so the model says nothing about that state's
 * rate; `npm run macshell -- --metal-query '&sim=512'` is its measure.
 *   4. A refresh held back is not stamped. The gate's last draw stays where it
 *      was when an offer is held, so the next drawn frame's interval (which
 *      the step clock reads, src/engine/frame/tick.ts) spans the skipped
 *      refresh: over the GPU-bound run the intervals the gate hands the drawn
 *      frames (its last draw before each, to it) add up to the whole run, no
 *      second lost to the liquid.
 *   5. It never stops the show. A queue that refuses `onSubmittedWorkDone`
 *      (headless SwiftShader) turns the cap off and every refresh is drawn; a
 *      frame whose answer never comes holds offers back no longer than
 *      `AHEAD_STALE_MS`; a new queue (a device lost and found) starts the
 *      count again, and the old queue's late answers do not unhold the new.
 *   6. Where it is on, and `?ahead=`. In the native Mac app (`nativeShow`)
 *      nothing asked is two, 0 counts without capping, 1 caps at one,
 *      nonsense is two; anywhere else (Chromium, whose answers come late,
 *      PLAN 13-native-1c-3) nothing asked is 0, counted and not capped, and
 *      `?ahead=2` caps; `?draws=every` (the old draw-every-refresh way) keeps
 *      the cap.
 */
import { imageGate, DrawGate } from '../src/lib/drawGate';
import { FramesAhead, FRAMES_AHEAD, AHEAD_STALE_MS, aheadAsked, aheadWaitAsked, nativeShow } from '../src/lib/framesAhead';

const checks = [];
const check = (n, ok, d = '') => { checks.push(!!ok); console.log(` ${ok ? 'ok  ' : 'FAIL'} ${n}${d ? ' — ' + d : ''}`); };
const flush = async () => { for (let i = 0; i < 4; i++) await Promise.resolve(); };

/** The browser's own brake: no animation frame while this many frames are unfinished (the Air's WebKit, see above). */
const BROWSER_DEPTH = 6;

/**
 * One run: `seconds` of a screen at `hz`, each drawn frame costing `cost(i)`
 * ms of GPU, answers landing `d` ms after the GPU is done. `search` is the
 * page's address (`?ahead=`). Returns what the run measured.
 */
async function run({ hz = 60, cost, d = 1, seconds = 20, search = `?ahead=${FRAMES_AHEAD}`, gate: makeGate } = {}) {
  const R = 1000 / hz;
  const ahead = new FramesAhead();
  const gate = makeGate ? makeGate(ahead) : imageGate({ current: { stepRate: 60 } }, ahead, search);
  // The GPU: frames in submit order, each with its submit time and when it is done.
  const frames = [];
  let gpuFree = 0;
  const pending = [];        // [time the answer lands, resolve]
  const queue = {
    onSubmittedWorkDone() {
      const f = frames[frames.length - 1];
      return new Promise((resolve) => pending.push([f.done + d, resolve]));
    },
  };
  let offers = 0, drawn = 0, deepestAtSubmit = 0, idle = 0, stepped = 0;
  const stamps = [];
  const end = seconds * 1000;
  for (let k = 1; k * R < end; k++) {
    const t = k * R;
    // Answers due by this refresh land first, in order.
    pending.sort((a, b) => a[0] - b[0]);
    while (pending.length && pending[0][0] <= t) { pending.shift()[1](); await flush(); }
    const unfinished = frames.filter((f) => f.done > t).length;
    if (unfinished >= BROWSER_DEPTH) continue;     // the browser holds its animation frame back
    offers++;
    // The interval the step clock is handed for a drawn frame: the gate's last draw before it to this one.
    const before = gate.lastDraw;
    if (!gate.offer('frame', t)) continue;
    drawn++;
    if (stamps.length) stepped += t - before;
    stamps.push(t);
    const start = Math.max(t, gpuFree);
    if (start > gpuFree && frames.length) idle += start - gpuFree;
    const done = start + cost(drawn);
    gpuFree = done;
    frames.push({ submit: t, done });
    if (unfinished + 1 > deepestAtSubmit) deepestAtSubmit = unfinished + 1;
    ahead.sent(queue, t);
  }
  // Only frames well inside the run (after its first second), so the opening's empty queue does not flatter it.
  const steady = frames.filter((f) => f.submit > 1000 && f.done < end);
  const late = steady.map((f) => f.done - f.submit).sort((a, b) => a - b);
  return {
    perSecond: drawn / seconds, offers, drawn, held: ahead.report().held, deepest: deepestAtSubmit,
    worst: late[late.length - 1] ?? 0, p50: late[Math.floor(late.length / 2)] ?? 0, idle,
    stepped, first: stamps[0], last: stamps[stamps.length - 1], R, report: ahead.report(), gate,
  };
}

const fixed = (ms) => () => ms;

// 1. A GPU that keeps up is never refused a frame.
for (const [hz, ms] of [[60, 8], [60, 12], [60, 15], [120, 7]]) {
  for (const d of [1, 4]) {
    const off = await run({ hz, cost: fixed(ms), d, seconds: 10, search: '?ahead=0' });
    const on = await run({ hz, cost: fixed(ms), d, seconds: 10 });
    check(`1. ${hz} Hz, frames of ${ms} ms, answers ${d} ms late: every frame the uncapped show draws is drawn, none held`,
      on.held === 0 && on.drawn === off.drawn && on.drawn >= 10 * Math.min(hz, 60) - 1,
      `drawn ${on.drawn} (uncapped ${off.drawn}; a 120 Hz screen at sixty steps draws each image once, 47p-7c-2w), held ${on.held}, worst frame ${on.worst.toFixed(1)} ms after its submit`);
  }
}

// 2. A GPU-bound show is held to two frames, at no cost in frames.
{
  const cost = fixed(38);
  for (const d of [1, 4]) {
    const off = await run({ cost, d, search: '?ahead=0' });
    const on = await run({ cost, d });
    check(`2a. control, cap off (?ahead=0), frames of 38 ms, answers ${d} ms late: the queue reaches six and a frame finishes over 190 ms after its submit (the Air's 205)`,
      off.deepest >= BROWSER_DEPTH && off.worst > 190 && off.held === 0,
      `deepest ${off.deepest}, worst ${off.worst.toFixed(0)} ms, median ${off.p50.toFixed(0)} ms, ${off.perSecond.toFixed(1)}/s`);
    const bound = 2 * 38 + on.R + d;
    check(`2b. capped at ${FRAMES_AHEAD}, frames of 38 ms, answers ${d} ms late: never more than two unfinished, every frame done within two costs and a refresh of its submit`,
      on.deepest <= FRAMES_AHEAD && on.worst <= bound,
      `deepest ${on.deepest}, worst ${on.worst.toFixed(0)} ms (bound ${bound.toFixed(0)}), median ${on.p50.toFixed(0)} ms; held ${on.held} offers`);
    check(`2c. capped, frames of 38 ms, answers ${d} ms late: as many frames a second as uncapped (within 2 %), the GPU never left waiting`,
      on.perSecond >= off.perSecond * 0.98 && on.idle === 0,
      `${on.perSecond.toFixed(2)}/s against ${off.perSecond.toFixed(2)}/s uncapped; GPU idle ${on.idle.toFixed(1)} ms after the first frame`);
  }
}

// 3. At the edge and in bursts.
for (const [name, cost] of [['frames of 17 ms at 60 Hz (just over a refresh)', fixed(17)], ['frames alternating 9 and 30 ms (a stepping frame at thirty)', (i) => (i % 2 ? 30 : 9)]]) {
  const off = await run({ cost, d: 2, search: '?ahead=0' });
  const on = await run({ cost, d: 2 });
  const big = name.includes('17') ? 17 : 30;
  const bound = 2 * big + on.R + 2;
  const keep = big === 17 ? 0.98 : 0.9;
  check(`3. ${name}: two unfinished at most, done within two of the dearest frames and a refresh, the uncapped rate kept (within ${Math.round((1 - keep) * 100)} %)`,
    on.deepest <= FRAMES_AHEAD && on.worst <= bound && on.perSecond >= off.perSecond * keep,
    `capped: deepest ${on.deepest}, worst ${on.worst.toFixed(0)} ms (bound ${bound.toFixed(0)}), ${on.perSecond.toFixed(2)}/s; uncapped: deepest ${off.deepest}, worst ${off.worst.toFixed(0)} ms, ${off.perSecond.toFixed(2)}/s`);
}

// 4. A refresh held back is not stamped: the drawn intervals cover the run.
{
  const on = await run({ cost: fixed(38), d: 1 });
  const g = new DrawGate('wall');
  const a = new FramesAhead(1);
  g.ahead = a;
  const q = { onSubmittedWorkDone: () => new Promise(() => undefined) };
  const drewFirst = g.offer('frame', 100);
  a.sent(q, 100);
  const heldSecond = !g.offer('frame', 116.7);
  check('4. an offer held for the GPU leaves the last draw where it was, so the next drawn interval spans the skipped refreshes',
    drewFirst && heldSecond && g.lastDraw === 100 && on.held > 0 && Math.abs(on.stepped - (on.last - on.first)) < 1e-6,
    `held offer: last draw ${g.lastDraw} (stays 100); GPU-bound run: ${on.held} held, the step clock handed ${on.stepped.toFixed(1)} ms over the drawn frames, last − first ${(on.last - on.first).toFixed(1)} ms`);
}

// 5. It never stops the show.
{
  const refuses = { onSubmittedWorkDone: () => Promise.reject(new Error('not here')) };
  const a = new FramesAhead();
  for (let i = 0; i < 4; i++) { a.sent(refuses, i * 16.7); await flush(); }
  const throws = { onSubmittedWorkDone: () => { throw new Error('no'); } };
  const b = new FramesAhead();
  b.sent(throws, 0);
  b.sent(throws, 16.7);
  check('5a. a queue that refuses or throws turns the cap off: nothing held', !a.full(70) && a.report().off && !b.full(40) && b.report().off,
    `refused: off ${a.report().off}, full ${a.full(70)}; threw: off ${b.report().off}, full ${b.full(40)}`);

  const never = { onSubmittedWorkDone: () => new Promise(() => undefined) };
  const c = new FramesAhead();
  c.sent(never, 0);
  c.sent(never, 16.7);
  check(`5b. answers that never come hold offers for ${AHEAD_STALE_MS} ms and no longer`,
    c.full(500) && c.full(AHEAD_STALE_MS - 1) && !c.full(AHEAD_STALE_MS + 1),
    `full at 500 ms ${c.full(500)}, at ${AHEAD_STALE_MS - 1} ${c.full(AHEAD_STALE_MS - 1)}, at ${AHEAD_STALE_MS + 1} ${c.full(AHEAD_STALE_MS + 1)}`);

  // `?aheadwait=`, for the checks on a renderer a frame slower than a second (19ak-a9b): through the gate, as the page sets it.
  const waits = ['?aheadwait=60000', '', `?aheadwait=${AHEAD_STALE_MS - 1}`, '?aheadwait=120001', '?aheadwait=banana', '?aheadwait=120000'].map(aheadWaitAsked);
  const w = new FramesAhead();
  imageGate({ current: { stepRate: 60 } }, w, '?ahead=2&aheadwait=60000');
  w.sent(never, 0);
  w.sent(never, 16.7);
  check(`5b2. ?aheadwait=60000 holds them for a minute; nothing, nonsense, less than ${AHEAD_STALE_MS} and more than two minutes are ${AHEAD_STALE_MS}`,
    waits.join() === `60000,${AHEAD_STALE_MS},${AHEAD_STALE_MS},${AHEAD_STALE_MS},${AHEAD_STALE_MS},120000` && w.full(AHEAD_STALE_MS + 1) && w.full(59_999) && !w.full(60_001),
    `read ${waits.join(', ')}; full at ${AHEAD_STALE_MS + 1} ms ${w.full(AHEAD_STALE_MS + 1)}, at 59999 ${w.full(59_999)}, at 60001 ${w.full(60_001)}`);

  let lateAnswer;
  const old = { onSubmittedWorkDone: () => new Promise((r) => { lateAnswer = r; }) };
  const fresh = { onSubmittedWorkDone: () => new Promise(() => undefined) };
  const e = new FramesAhead();
  e.sent(old, 0);
  e.sent(old, 10);
  const wasFull = e.full(20);
  e.sent(fresh, 30);
  const afterOne = e.report().now;
  e.sent(fresh, 40);
  lateAnswer();
  await flush();
  check('5c. a new queue starts the count again; the old queue\'s late answers do not unhold the new one',
    wasFull && afterOne === 1 && e.report().now === 2 && e.full(50),
    `old queue full ${wasFull}; after the first frame on the new one ${afterOne} counted; after the old queue's answer ${e.report().now}, full ${e.full(50)}`);
}

// 6. The address.
{
  const asked = ['?ahead=0', '?ahead=1', '?ahead=banana', '?ahead=-1', '?ahead=9', ''].map((s) => aheadAsked(s, true));
  const page = ['', '?ahead=banana', '?ahead=2'].map((s) => aheadAsked(s, false));
  const every = await run({ cost: fixed(38), d: 1, gate: (a) => imageGate({ current: { stepRate: 60 } }, a, '?draws=every&ahead=2') });
  const bare = await run({ cost: fixed(38), d: 1, search: '' });
  const one = await run({ cost: fixed(38), d: 1, search: '?ahead=1' });
  check('6. in the native app ?ahead=0 counts without capping, ?ahead=1 caps at one, nonsense and nothing are two; elsewhere nothing is 0 (counted, not capped) and ?ahead=2 caps; ?draws=every keeps the cap',
    asked.join() === `0,1,${FRAMES_AHEAD},${FRAMES_AHEAD},${FRAMES_AHEAD},${FRAMES_AHEAD}` && page.join() === `0,0,${FRAMES_AHEAD}`
      && every.deepest <= FRAMES_AHEAD && one.deepest <= 1 && bare.deepest >= 6 && bare.held === 0 && bare.report.sent > 0 && !nativeShow(),
    `native ${asked.join(', ')}; page ${page.join(', ')}; ?draws=every deepest ${every.deepest}; ?ahead=1 deepest ${one.deepest}, ${one.perSecond.toFixed(2)}/s; a page with no ?ahead (node is not the app) deepest ${bare.deepest}, held ${bare.held}, counted ${bare.report.sent}`);
}

const passed = checks.filter(Boolean).length;
console.log(`\n${passed} of ${checks.length} passed`);
process.exit(passed === checks.length ? 0 : 1);

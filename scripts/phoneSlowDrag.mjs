/**
 * Play's drag on a page that is slow to draw (`npm run phone`; here rather
 * than in phone.mjs, which is at its size ceiling).
 *
 * What was reported: the Mac's `show` shard read "Play: a drag streaks" as a
 * press on the owner's runner (deploys 1194 and 1206, 2026-11-29), and only
 * there: the second runner and GitHub's Macs read a streak at the same
 * commits. What was measured: Chrome holds `touchmove` for the page's next
 * animation frame, and Play reads a still hold with a timer, so on a page
 * blocked 100 ms a frame the timer at `HOLD_MS` ran before the moves queued
 * behind it, and three drags of four were presses (200 ms a frame: four of
 * four). A phone that stalls a few hundred milliseconds (a shader compiling
 * on the first touch, a collection) does the same to a real finger.
 *
 * Why the stamps: a real finger's events carry the time the screen saw them
 * (`Event.timeStamp`), whatever the page was doing, and Play now judges the
 * drag by those (lib/playGesture.ts, `Finger.dragMs`). The line above this in
 * phone.mjs sends its moves unstamped, so CDP stamps each when it is sent,
 * after waiting for the page to take the last, and on a slow page that
 * finger really did move late; these are stamped on the finger's own
 * schedule (down, 60 ms, then 10 px every 30 ms), as a screen would.
 *
 * The controls: the line reads, from the page's own listener, that the
 * moves carried the finger's stamps and that the move which made it a drag
 * was handled after the hold was due, so the new rule is what turned it; and
 * a finger held still on the same blocked page presses, then drifts 20 px
 * after the hold and stays a press, so a slow page does not read every move
 * as a streak.
 */

import { playHand, HOLD_MS } from '../src/lib/playGesture.ts';

/**
 * The rule itself, without a page: a press read before the moves that had
 * already made the touch a drag is a streak; one whose finger went `DRAG_PX`
 * only after the hold stays a press (the drift `phone.mjs` checks above).
 */
export function lateReadLines(check) {
  const f = (dragMs) => playHand('dropper', 'press', [{ travel: 60, ms: 900, dragMs }]);
  // The boundary both ways, so `<` turned `<=` is red, and a negative time (two clocks
  // disagreeing) is no drag.
  check('a press read before the moves that already made it a drag is a streak, and one that drifted only after the hold stays a press',
    f(90) === 'streak' && f(HOLD_MS - 1) === 'streak' && f(HOLD_MS) === 'press' && f(-1) === 'press' && f(undefined) === 'press',
    [90, HOLD_MS - 1, HOLD_MS, -1, undefined].map(f).join(' '));
}

/** Block the page `ms` each animation frame until the returned stop is called. */
async function slowFrames(page, ms) {
  await page.evaluate((ms) => {
    window.__slowFrames = true;
    const f = () => { if (!window.__slowFrames) return; const t = performance.now(); while (performance.now() - t < ms) { /* the frame the page is late with */ } requestAnimationFrame(f); };
    requestAnimationFrame(f);
  }, ms);
  return () => page.evaluate(() => { window.__slowFrames = false; });
}

/**
 * The drag and the hold, stamped, on a page blocked `SLOW_MS` a frame.
 * `touch(type, points, stampSeconds)` sends one CDP touch event; `tool()` reads the app's hand.
 */
export async function slowPageDrag(page, touch, tool, check) {
  const SLOW_MS = 200;
  const A = { x: 150, y: 360 };
  /*
    What the page saw, so the line can say the path it means ran: each touch's
    stamp against when it was handled (`performance.now()`), and how many
    frames the loop blocked. Without these a page that never blocked (rAF
    paused on a hidden page) or a Chrome that dropped `timestamp` would read
    streak by the old way and pass (the check-skeptic's first and fourth).
  */
  await page.evaluate(() => {
    window.__touchLog = [];
    for (const type of ['touchstart', 'touchmove']) {
      addEventListener(type, (e) => { window.__touchLog.push({ type, stamp: e.timeStamp, handled: performance.now(), x: e.touches[0]?.clientX ?? null }); }, { capture: true, passive: true });
    }
  });
  const log = async () => page.evaluate(() => window.__touchLog.splice(0));
  const stop = await slowFrames(page, SLOW_MS);
  const near = (a, b) => Math.abs(a - b) < 25;
  try {
    // The drag: down, 60 ms, then 10 px every 30 ms, stamped so.
    let base = Date.now() / 1000;
    await touch('touchStart', [A], base); await page.waitForTimeout(60);
    for (let i = 1; i <= 6; i++) { await touch('touchMove', [{ x: A.x + i * 10, y: A.y }], base + (60 + 30 * (i - 1)) / 1000); await page.waitForTimeout(30); }
    const dragged = await tool();
    await touch('touchEnd', [], base + 0.24); await page.waitForTimeout(600);
    const seen = await log();
    const down = seen.find(e => e.type === 'touchstart');
    const moves = seen.filter(e => e.type === 'touchmove');
    const crossed = moves.find(e => e.x !== null && e.x - A.x >= 14);
    // The stamps are the finger's (each move at its own 30 ms, against the landing's;
    // matched by where it is, since Chrome keeps the first, 10 px inside its slop, back),
    // and the move that made it a drag was handled after the hold was due.
    const onClock = !!down && moves.length >= 2 && moves.every((e) => e.x !== null && near(e.stamp - down.stamp, 60 + 30 * ((e.x - A.x) / 10 - 1)));
    const late = !!down && !!crossed ? Math.round(crossed.handled - down.stamp) : null;

    // The hold: still past HOLD_MS (a press), then a drift of 20 px stamped after it,
    // on the same slow page: still a press, as the plate's own rule says.
    base = Date.now() / 1000;
    await touch('touchStart', [A], base);
    await page.waitForTimeout(HOLD_MS + 600);
    const held = await tool();
    await touch('touchMove', [{ x: A.x + 20, y: A.y }], base + (HOLD_MS + 150) / 1000); await page.waitForTimeout(300);
    const drifted = await tool();
    await touch('touchEnd', []); await page.waitForTimeout(600);
    const after = await tool();
    await log();
    check(`Play: on a page ${SLOW_MS} ms late each frame, a drag stamped on the finger's own clock still streaks though the page read its moves after the hold was due, and a finger held still presses, drifts and stays a press, and lifted is a dropper`,
      onClock && late !== null && late > HOLD_MS && dragged === 'streak' && held === 'press' && drifted === 'press' && after === 'dropper',
      `stamps on the finger's clock ${onClock}, the drag's move read ${late} ms after landing (over ${HOLD_MS}); ${dragged}; ${held}, ${drifted} → ${after}`);
  } finally {
    await touch('touchEnd', []).catch(() => {});
    await stop();
  }
}

/*
  Play's finger down, held still and lifted, read frame by frame (moved here
  from phone.mjs with PLAN 19ak-35, and asked again on a page blocked 600 ms a
  frame).

  What was reported: "Play: a finger down drops, held still it presses, and
  lifted it is a dropper again" read "press → press → dropper" on GitHub's
  Mac VM (deploys 48d71d1 and f92d853, 2026-12-06), and passed on the deploys
  between with the same code. What was measured, in the cloud on a page
  blocked 300 to 600 ms a frame: the touchstart was handled 600 to 1300 ms
  after its own stamp, so the finger's time down was past `HOLD_MS` on the
  first read and the hand went straight to the Press, without the plate ever
  drawing the dropper. A tap on a stalled phone pressed. PhonePlay.tsx now
  reads a landing as a landing and judges the hold after the plate's next
  frame.

  Why frame by frame: the line used to read the hand 150 ms of the check's
  time after the finger went down, and on a slow page that read lands when
  the page gets to it, after the hold was due, so a correct app could read a
  press there too. What the plate drew is what a person sees, so the hands
  are sampled in a frame callback that runs after the plate's own each
  frame, beside the page's own stamps for the touches.
*/

/** The hand the plate drew each frame while `run` touches, with when the page handled each touch. */
async function handsByFrame(page, run) {
  await page.evaluate(() => {
    window.__hands = [];
    window.__handsOn = true;
    const f = () => { if (!window.__handsOn) return; window.__hands.push({ t: performance.now(), tool: window.chromaglassDebug().tool() }); requestAnimationFrame(f); };
    requestAnimationFrame(f);
    window.__touches = [];
    if (!window.__touchSpy) {
      window.__touchSpy = true;
      for (const type of ['touchstart', 'touchend']) addEventListener(type, (e) => { window.__touches.push({ type, stamp: e.timeStamp, handled: performance.now() }); }, { capture: true, passive: true });
    }
  });
  await run();
  // A frame drawn after the lift, however late the page is.
  for (let i = 0; i < 40; i++) {
    const done = await page.evaluate(() => { const end = window.__touches.findLast((e) => e.type === 'touchend'); return !!end && window.__hands.some((h) => h.t > end.handled); });
    if (done) break;
    await page.waitForTimeout(100);
  }
  return page.evaluate(() => { window.__handsOn = false; return { hands: window.__hands.splice(0), touches: window.__touches.splice(0) }; });
}

/** What the frames drew: the first after the landing, every one while down, the first after the lift. */
function readHands({ hands, touches }) {
  const down = touches.find((e) => e.type === 'touchstart'), up = touches.findLast((e) => e.type === 'touchend');
  if (!down || !up) return { first: 'no touch', during: [], after: 'no touch', pressAt: null };
  const during = hands.filter((h) => h.t > down.handled && h.t <= up.handled);
  const firstPress = during.find((h) => h.tool === 'press');
  return {
    first: during[0]?.tool ?? 'no frame',
    during: [...new Set(during.map((h) => h.tool))],
    after: hands.find((h) => h.t > up.handled)?.tool ?? 'no frame',
    // When the plate first drew the Press, on the finger's own clock.
    pressAt: firstPress ? Math.round(firstPress.t - down.stamp) : null,
    late: Math.round(down.handled - down.stamp),
  };
}

/**
 * The finger down, held, lifted, on the page as it is and on one blocked 600 ms a frame.
 * `touch(type, points)` sends one CDP touch event.
 */
export async function fingerDownLines(page, touch, check) {
  const A = { x: 150, y: 360 };
  /*
    The finger is held from when the page has handled its landing and drawn
    a frame since (PLAN 19ak-43m), not from when the check sent it. On a page
    600 ms late a frame the landing was handled 1.2 to 1.8 s after it was
    sent (GitHub's Mac, the Air and the MacBook Pro, 12-08), after the
    check's 1.25 s hold had already sent the lift, so no frame fell inside
    the hold at all and the line read "no frame": the check raced itself,
    not the app (green once, when the Press happened to be drawn at 4.2 s).
    The hold is the same 150 + HOLD_MS + 250 ms counted from there, the
    same bars read; on the page as it is the landing is handled at once and
    the hold is what it was.
  */
  const landed = async () => {
    for (let i = 0; i < 100; i++) {
      const seen = await page.evaluate(() => { const d = window.__touches.find((e) => e.type === 'touchstart'); return !!d && window.__hands.some((h) => h.t > d.handled); });
      if (seen) return;
      await page.waitForTimeout(50);
    }
  };
  const hold = async () => { await touch('touchStart', [A]); await landed(); await page.waitForTimeout(150 + HOLD_MS + 250); await touch('touchEnd', []); };
  const says = (r) => `${r.first} → ${r.during.join('/')} → ${r.after}${r.pressAt === null ? '' : `, the Press drawn ${r.pressAt} ms after the finger landed`}, the landing handled ${r.late} ms after its stamp`;
  const plain = readHands(await handsByFrame(page, hold));
  check('Play: a finger down drops, held still it presses, and lifted it is a dropper again',
    plain.first === 'dropper' && plain.during.includes('press') && plain.pressAt >= HOLD_MS && plain.after === 'dropper', says(plain));
  const stop = await slowFrames(page, 600);
  try {
    const slow = readHands(await handsByFrame(page, hold));
    check('Play: on a page 600 ms late each frame, the finger down still draws the dropper first, and presses only once held',
      slow.late > HOLD_MS && slow.first === 'dropper' && slow.during.includes('press') && slow.pressAt >= HOLD_MS && slow.after === 'dropper',
      `${says(slow)} (over ${HOLD_MS}, so the old read went straight to the Press)`);
  } finally {
    await touch('touchEnd', []).catch(() => {});
    await stop();
  }
}

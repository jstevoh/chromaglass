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

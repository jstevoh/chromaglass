/*
 * The frame clock of the Dawn helper (PLAN 13-native-7): what time each
 * frame of the engine is told it is.
 *
 * A page's requestAnimationFrame hands every frame the time of the vsync
 * that began it, so the gaps between two frames' times are whole refreshes
 * (16.7 ms at 60 Hz, 8.3 at 120), whatever moment the callback itself ran.
 * The engine reads its pace from those gaps: src/lib/drawGate.ts measures
 * the screen's refresh from them, the governor and the catch-up count steps
 * by them. Until this file the helper gave each frame `performance.now()`
 * when its `draw` arrived, so a frame's time carried the hop from the app's
 * clock to the helper (a thread hop, a pipe, a readline) and its jitter: the
 * gaps scattered around the refresh, a few a second came in under half of
 * one, and the gate counted frames that were never a refresh of their own
 * (13-native-120c's 133.5 frames a second counted on a 120 Hz screen).
 *
 * Now the app asks for a frame from the display link's own callback
 * (CGMetalWall's `onRefresh`, DawnPlate.swift's `tick`) and stamps the ask
 * with that refresh's time: `vsync`, when its picture will light the screen,
 * and `sent`, when the app wrote the line, both in milliseconds on the app's
 * clock (CACurrentMediaTime). This maps them onto the helper's clock
 * (performance.now()):
 *
 *  - The two clocks run at one rate (both are mach_absolute_time on a Mac),
 *    so they differ by one constant. Each stamped draw bounds it: it arrived
 *    no sooner than it was sent, so `now - sent` is the constant plus that
 *    draw's trip. The least of those over the run is the constant plus the
 *    quickest trip, which is as near as a one-way pipe can say; it only
 *    gets better, and a draw that waited behind a slow frame never moves it.
 *  - A frame's time is in its past, as rAF's is (the vsync that began it):
 *    an engine told a time in its future would read a negative age off its
 *    own clock. The target is a refresh or so ahead of when the link woke,
 *    so every time is the target less one `lead`: at least one refresh (the
 *    least gap seen between two stamped draws' targets; an ask may skip a
 *    refresh when the frames in flight are full, never land between two, so
 *    it settles on the display's own period in the first few frames), and
 *    more if a draw ever arrived with its mapped target further ahead of
 *    the helper's now than that. The lead only grows and the offset only
 *    shrinks, each to a bound, so after the first second or so every time
 *    is the target shifted by one constant and the gaps are whole refreshes.
 *  - The time never runs backwards. A step of the lead or the offset, or a
 *    guard, breaks the grid once, and the app's frame clock line counts
 *    that as an off-grid gap: a correction is seen, never hidden.
 *
 * An unstamped draw (the app's view-clock control, `--clock view`, or
 * scripts/enginehelper.mjs, which asks with no display at all) gets the
 * helper's now, as before.
 *
 * Pure, with no Dawn and no process: scripts/dawnplateclocktest.mjs runs it
 * on made-up refreshes (`npm run dawnplateclock`).
 */

export function makeFrameClock() {
  let offset = Infinity; // helper ms - app ms, least seen (the quickest trip)
  let period = Infinity; // ms, least gap between two stamped targets
  let lead = 0; // ms a time is put before its target (one refresh, or more)
  let lastVsync = null;
  let last = -Infinity; // the last time handed out
  let stamped = 0, unstamped = 0, held = 0, moves = 0;
  return {
    /** The time to hand the engine for the draw `m` arriving at the helper's `now` (ms). */
    time(m, now) {
      if (typeof m?.vsync !== 'number' || typeof m?.sent !== 'number' || !Number.isFinite(m.vsync)) {
        unstamped++;
        const t = Math.max(now, last);
        last = t;
        return t;
      }
      stamped++;
      const was = offset - lead;
      offset = Math.min(offset, now - m.sent);
      if (lastVsync !== null && m.vsync > lastVsync) period = Math.min(period, m.vsync - lastVsync);
      lastVsync = m.vsync;
      // Never ahead of now: the lead grows to cover the furthest-ahead target seen.
      lead = Math.max(lead, Number.isFinite(period) ? period : 0, m.vsync + offset - now);
      if (stamped > 1 && offset - lead !== was) moves++;
      let t = m.vsync + offset - lead;
      if (t < last) { t = last; held++; }
      last = t;
      return t;
    },
    /** What the clock did, for the helper's report. */
    state() {
      return {
        stamped, unstamped, held, moves,
        offsetMs: Number.isFinite(offset) ? +offset.toFixed(3) : null,
        periodMs: Number.isFinite(period) ? +period.toFixed(3) : null,
        leadMs: +lead.toFixed(3),
      };
    },
  };
}

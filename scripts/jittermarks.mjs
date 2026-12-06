/**
 * The jitter run's sums (PLAN.md 47p-7c, launch tier V1 "no jitter"): what
 * `npm run jitter` counts in a take, and the bar a look is held to. Kept apart
 * from the run so a node test can give them known answers
 * (`scripts/jittermarkstest.mjs`, `npm run jittermarks`), as the soak keeps
 * its marks in `soakmarks.mjs`.
 *
 * What is counted. reelreader 0.3.7's frame-cadence read (R-166,
 * `reelreader/scripts/watchcadence.mjs`) decodes every frame of a take, small,
 * and lists each hitch with its time and size: a frame shown twice (repeat),
 * the picture jumping a frame ahead (skip), the two together (stutter), and
 * frames missing from the file's own clock (gap). A take from the app's Record
 * button is MediaRecorder's WebM, which is variable rate: when the page misses
 * a refresh, no frame is written, so the miss is a gap in the timestamps, not a
 * repeated picture. Two things in that read are adjusted here, each measured
 * on this branch before it was written (scratch runs in Chromium, 2026-12-06):
 *
 *   One miss, one hitch. When the page misses a refresh, the app's step clock
 *   catches up (PLAN 14aa): the next frame carries two steps of motion over
 *   two refreshes' time. The picture kept time, and a viewer sees one frame
 *   held too long. The read counts that twice: the gap in the clock, and then a
 *   skip on the frame after it, because its step is judged per frame and not
 *   per second. A made film with one frame left out of the clock and the
 *   motion kept to time reads `gap` at 3.000 s and `skip` at 3.033 s; a
 *   Chromium take with three planted misses read five gaps and three skips.
 *   So a skip or stutter that lands on the frame closing a gap is folded into
 *   that gap (the larger size kept). A skip with no gap before it is the
 *   content really jumping, and stays. (Sent to reelreader to do itself; drop
 *   the fold when it does, PLAN 47p-7d.)
 *
 *   The take's first instant. MediaRecorder's first interval runs long while
 *   the encoder starts (a gap at 0.000 s in every Chromium take tried, clean
 *   or not), which is the recorder, not the show. Hitches in the first
 *   `start` seconds are left out, and the minute rate is taken over the rest.
 *
 * Against what. A take's hitches are the app's and the recorder's together:
 * MediaRecorder, the encoder and the browser can drop a frame on their own.
 * So every run films a control first, in the same browser: a 2D canvas whose
 * every refresh draws a moving gradient, recorded the same way. Its hitches
 * per minute are the floor, and a look is held to the floor plus the bar.
 * And beside each take, the page's own refresh stamps (requestAnimationFrame,
 * as `npm run smooth` takes them) give the refreshes the page itself missed in
 * the same seconds, so a take's hitches can be told apart: the page missing
 * its refresh (the app or the browser), or the picture stepping unevenly with
 * every refresh on time (the app's step clock), or the recorder alone.
 *
 * The bar (JITTER). At most one hitch a minute above the control (whose own
 * rate counts for at most `floorMax`, one a minute), none longer
 * than two refreshes (34 ms), and the frame clock even (intervals within 5%,
 * reelreader's own `unevenCV`). Why not zero: a dropped frame on a slow liquid
 * plate (a few percent of the picture a frame) is far less visible than on a
 * pan, and one a minute is the rate at which `npm run stutter` already holds
 * the governor ("at most two in any 10 s" for caught-up misses, a much looser
 * bar); a minute's take with none is the goal, and the table prints the count
 * so a look at zero is seen. The bar is a constant here so the owner can
 * tighten it in one place.
 */

/** The launch bar for "no jitter", and the start the recorder is given. */
export const JITTER = Object.freeze({ hitchesPerMin: 1, worstMs: 34, intervalCV: 0.05, start: 0.25, floorMax: 1 });

/**
 * A cadence read (reelreader's `cadenceFromFrames`/`cadenceRead` result)
 * reduced to the hitches a viewer would see: the recorder's start left out and
 * a skip that closes a gap folded into it. Returns null for no read.
 */
export function dropsOf(c, o = JITTER) {
  if (!c || c.error || !Array.isArray(c.hitches)) return null;
  const period = (c.periodMs ?? 1000 / (c.fps || 60)) / 1000;
  const kept = [];
  for (const h of [...c.hitches].sort((x, y) => x.t - y.t)) {
    if (h.t < o.start) continue;
    const gap = kept.length ? kept[kept.length - 1] : null;
    // The frame that closes a gap of g missing frames starts (g + 1) periods
    // after the frame before it; half a period either side for the clock's
    // own millisecond rounding (a WebM's 16/17 ms).
    if (gap && gap.kind === 'gap' && (h.kind === 'skip' || h.kind === 'stutter')
        && Math.abs(h.t - gap.t - (gap.frames + 1) * period) <= period / 2) {
      gap.ms = Math.max(gap.ms, h.ms);
      gap.folded = (gap.folded ?? 0) + 1;
      continue;
    }
    kept.push({ t: h.t, kind: h.kind, ms: h.ms, frames: h.frames });
  }
  // The span the rate is over: the read's own seconds, less the start.
  // The read lists at most 50 hitches (the first, by time). Past that the
  // count is the read's own hitchCount scaled by what the listed ones folded
  // to: an estimate, said so (`estimated`), and a take there is far over any
  // bar whichever way it is counted.
  const seconds = Math.max(1e-6, (c.seconds ?? 0) - o.start);
  const folded = kept.reduce((n, h) => n + (h.folded ?? 0), 0);
  const estimated = c.hitchCount > c.hitches.length;
  const count = estimated ? Math.round(c.hitchCount * (kept.length / c.hitches.length)) : kept.length;
  const worst = kept.reduce((w, h) => (!w || h.ms > w.ms ? h : w), null);
  return {
    count,
    perMin: (count / seconds) * 60,
    worstMs: worst ? worst.ms : 0,
    worst,
    seconds,
    folded,
    estimated,
    intervalCV: c.intervalCV ?? null,
    hitches: kept,
  };
}

/**
 * The page's own refreshes in [from, to] (milliseconds, the page's clock),
 * from requestAnimationFrame stamps: how many it missed. The refresh period is
 * the median interval; an interval of 1.5 periods or more missed
 * round(interval / period) − 1 refreshes, as the cadence read counts a gap.
 */
export function rafMisses(stamps, from = -Infinity, to = Infinity) {
  const s = stamps.filter(t => t >= from && t <= to);
  if (s.length < 8) return null;
  const d = [];
  for (let i = 1; i < s.length; i++) d.push(s[i] - s[i - 1]);
  const sorted = [...d].sort((a, b) => a - b);
  const period = sorted[Math.floor(sorted.length / 2)];
  if (!(period > 0)) return null;
  let missed = 0, worstMs = 0;
  for (const x of d) if (x >= 1.5 * period) { missed += Math.round(x / period) - 1; worstMs = Math.max(worstMs, x - period); }
  const seconds = (s[s.length - 1] - s[0]) / 1000;
  return { refreshes: s.length, hz: 1000 / period, missed, perMin: seconds > 0 ? (missed / seconds) * 60 : 0, worstMs };
}

/**
 * A look's take against the control's and the bar. Each line is
 * `{ ok, what, got }`; `pass` is all of them.
 */
export function verdict(look, control, o = JITTER) {
  // The control's rate excuses a look's, but never by more than floorMax: a
  // recorder that drops frames on its own makes the takes untrustworthy, not
  // the looks smooth (`npm run jitter -- --control` fails such a machine).
  const floor = control ? Math.min(control.perMin, o.floorMax) : 0;
  const lines = [];
  if (!look) return { pass: false, lines: [{ ok: false, what: 'the take was read', got: 'no read' }] };
  lines.push({ ok: look.perMin <= floor + o.hitchesPerMin, what: `at most ${o.hitchesPerMin} hitch a minute above the control's ${floor.toFixed(1)}`, got: `${look.perMin.toFixed(1)}/min (${look.count} in ${look.seconds.toFixed(0)} s)` });
  lines.push({ ok: look.worstMs <= o.worstMs, what: `no hitch over ${o.worstMs} ms`, got: look.worst ? `worst ${look.worstMs.toFixed(1)} ms at ${look.worst.t.toFixed(2)} s (${look.worst.kind})` : 'none' });
  lines.push({ ok: look.intervalCV != null && look.intervalCV < o.intervalCV, what: `the frame clock even (intervals within ${o.intervalCV * 100}%)`, got: look.intervalCV == null ? 'not read' : `${(look.intervalCV * 100).toFixed(1)}%` });
  return { pass: lines.every(l => l.ok), lines };
}

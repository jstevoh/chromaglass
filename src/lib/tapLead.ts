/*
  How far ahead of the context's clock the System audio tap keeps its queue
  (PLAN 54i-13e).

  What was measured: on the MacBook Pro the native app's ear heard the Mac's
  sound 202 ms late (tapAge median 202.1 ms, min 201.3, p95 203.9, n 1267;
  docs/plan/log/2026-12/23-54i-13a-mbp-tap-age.md). A packet is 24 to 43 ms
  old when it reaches the page, so about 170 ms of that was the page's own
  play queue. systemTap.ts schedules each packet at `nextTime` and moves
  `nextTime` on by the packet's length, and the only rule that ever moved it
  back was the underrun one (`if (nextTime < now) nextTime = now + 0.005`).
  The first packet gets 60 ms of cushion, the start of the stream comes in
  bunches (the bridge flushes what it held while the page loaded), and every
  bunch adds its length to the lead for good: nothing ever took it out. So
  the queue sat 0.18 to 0.21 s ahead for the whole show.

  What this does: a jitter buffer that holds the lead near the least it has
  needed. On every packet's arrival it notes the slack, how far ahead of
  `now` the packet will start. Over the last LEAD_WINDOW_S seconds the
  smallest slack says how much of the lead was never used: the worst-timed
  packet in that window still had that much to spare. Anything past
  LEAD_FLOOR_S of that is excess, and it is taken out:

  - by dropping whole packets while the excess is more than a packet and a
    margin (the start-up bunch, or the cushion a stall left behind): one skip
    of contiguous sound, the same as the skip a stall already made, rather
    than seconds of sound played late;
  - by playing packets LEAD_SQUEEZE faster while the excess is smaller (the
    last part of a packet, and the drift between the Mac's tap clock and the
    context's if the two run off different crystals), and LEAD_SQUEEZE slower
    when the smallest slack has fallen under the floor, so a drift the other
    way builds cushion instead of running into an underrun.

  Why the smallest slack over a window and not a fixed lead: the wire's
  jitter is not a constant. 19 ms on the MacBook Pro idle, more when the
  page's main thread is busy (a garbage collection, a desk opening), and a
  fixed lead is either too long for the quiet case or underruns in the busy
  one. The window's minimum takes exactly the cushion the last few seconds
  needed. Why 15 s: a stall of the page's main thread (a garbage
  collection, a desk opening) that comes back every few seconds must find
  the cushion the last one left; with a 4 s window a 40 ms stall every 3 s
  underran 4 times in 27 and one every 5 s 7 times in 16. What the window
  keeps is exact: the queue drains until the shallowest stall it still holds
  would have left the guard, and stops within the deadband of that, so the
  next stall is held when it lands no more than the guard and the deadband
  deeper than that one. How much deeper it lands is a matter of where the
  stall starts on the packet grid, a packet at the most between stalls that
  keep time. A 40 ms stall every 10 s is the case that showed it (PLAN
  54i-13e-stalls): 10 s is 468.75 packets, so every fourth stall lands 16 ms
  deeper than the one before, which is the only one the window still holds.
  At 128-frame steps the guard and deadband come to 14.7 ms and every fourth
  stall underruns (the jitter has no part in it: it measured the same with
  none); at the MacBook Pro's 512 to 768-frame steps they come to 22.7 to
  28 ms and the walk alone no longer does it. What is left there is the
  jitter on top of the walk, since the packet a stall catches can arrive
  later than the one the last stall caught: over sixteen starts within a
  packet, 82 stalls in 16240 at 512 frames (none at 2 ms of jitter, some
  from 5 ms up) and 6 at 768 (none under 17 ms). A packet more floor ends it
  at every step and was not built: 21 ms more delay in every show, for a
  stall the MacBook Pro has not shown. `npm run taplead` section 5b holds
  both halves, with one stall in fifty as its bar. It acts once 4 s of
  the stream have been seen (LEAD_FIRST_WINDOW_S), so the start-up bunch
  drains in the first seconds of a show and the bound never judges the lead
  from a few packets.

  Why the floor grows by the clock's step: `currentTime` moves in steps, a
  render quantum (128 frames) in the best case and a whole hardware buffer
  (512 or 1024 frames, 10.7 or 21.3 ms) where the audio thread renders a
  buffer at a time. A `now` read just before a step is a step behind, so a
  packet with 10 ms of slack on the page can have none on the audio thread.
  The smallest step seen between two packets is the clock's grain, and the
  floor sits that far above LEAD_FLOOR_S. In the check at 1024-frame steps
  the bare floor underran under a slow drift and on every repeated stall.

  Why an underrun restarts the queue a packet past the guard: after a stall
  the packets the page held come in together, and the next stall comes in at
  another phase of the packet grid and dips up to a packet deeper than this
  one. The extra packet is squeezed out at 0.3 %, in about 7 s, so a stall
  that comes back inside those seconds finds it; one that comes later finds
  the guard and the deadband, as the 15 s paragraph above says. Without it, at 128-frame
  steps, a 40 ms stall every 2 s underran twice where it now underruns
  once. The window is not cleared: the reset's jump counts as time put back
  (`removed` falls), so what it holds reads as it would have with the new
  lead and gives no stale answer (clearing it measured the same).

  Why the slack is kept as `slack + removed`: every packet dropped or played
  fast takes its time out of every later packet's slack too, so a slack noted
  a second ago, read now, is that slack less what has been taken out since.
  Keeping each one with the total taken out so far (`removed`) and reading
  the minimum less the total now gives that without touching the window.

  Why a squeeze is played as a rate (AudioBufferSourceNode.playbackRate)
  and not resampled: it is the one rate change the node does for free on the
  audio thread, and at 0.3 % it lowers or raises the pitch by 5 cents, below
  what a listener tells apart in music (the threshold for a steady tone is
  around 5 to 10 cents; music is coarser). Only the ear, the recorder's take
  and song identification hear this destination: the audience hears the Mac
  itself, so nothing here is ever late or bent in the room. The take does
  hear it, which is why drops are only taken for more than a packet's excess
  and the squeeze, inaudible, covers the rest.

  Why the underrun cushion starts from the guard and not 5 ms: a packet that
  came late got 5 ms, a render quantum and a half, so the next late one
  underran again; the guard (the floor plus the clock's step) is where the
  bound holds the queue the rest of the time.

  This module is pure (no Web Audio): systemTap.ts asks `place` for each
  packet and does what it says. `npm run taplead` checks it on a clock of
  its own: the old rule keeps the start-up lead, this one brings it to about
  a packet plus the jitter, holds it under drift either way and at a
  clock that moves 128, 512 or 1024 frames at a time, recovers once from a
  stall, keeps a cushion for a stall that comes back, and drains after.
*/

/** The slack, in seconds, the bound leaves the worst-timed packet of the window: four render quanta at 48 kHz. */
export const LEAD_FLOOR_S = 0.010;
/** The window, in seconds, over which the smallest slack is taken: how long a stall is remembered. */
export const LEAD_WINDOW_S = 15;
/** How much of the stream, in seconds, must be seen before the bound acts at all. */
export const LEAD_FIRST_WINDOW_S = 4;
/** The first packet's lead, in seconds, so the page has committed the destination's stream and the ear has connected before sound plays. */
export const LEAD_START_S = 0.06;
/** How much more than a packet's length the excess must be before a packet is dropped rather than squeezed. */
export const LEAD_DROP_MARGIN_S = 0.005;
/** Excess, in seconds either way, inside which packets play at their own rate. */
export const LEAD_DEADBAND_S = 0.002;
/** How much faster (or slower) a squeezed packet plays: 0.3 %, about 5 cents. */
export const LEAD_SQUEEZE = 0.003;

export interface TapLeadStats {
  /** Packets placed (played), dropped, played fast, played slow, and times the queue ran dry. */
  placed: number;
  dropped: number;
  squeezed: number;
  stretched: number;
  underruns: number;
  /** The excess the last packet saw (s): the window's smallest slack less the floor; null before a whole window. */
  excess: number | null;
  /** Seconds taken out of the queue in all, by drops and squeezes, less what stretches and underruns put back. */
  removed: number;
  /** The smallest step the context's clock was seen to take between two packets (s), null before two. */
  clockStep: number | null;
}

export interface TapLeadPlacement {
  /** Where to start the packet on the context's clock (s). */
  when: number;
  /** Its playbackRate. */
  rate: number;
  /** How long it lasts on the context's clock (s): its own length over `rate`. */
  duration: number;
}

export interface TapLead {
  /** A packet `duration` s long arrived at context time `now`: where and how fast to play it, or null to drop it. */
  place(now: number, duration: number): TapLeadPlacement | null;
  /** Where the next packet would start on the context's clock (s). */
  readonly nextTime: number;
  stats(): TapLeadStats;
}

export interface TapLeadOptions {
  floor?: number;
  window?: number;
  firstWindow?: number;
  start?: number;
  dropMargin?: number;
  deadband?: number;
  squeeze?: number;
}

export function makeTapLead(opts: TapLeadOptions = {}): TapLead {
  const floor = opts.floor ?? LEAD_FLOOR_S;
  const window = opts.window ?? LEAD_WINDOW_S;
  const firstWindow = opts.firstWindow ?? LEAD_FIRST_WINDOW_S;
  const start = opts.start ?? LEAD_START_S;
  const dropMargin = opts.dropMargin ?? LEAD_DROP_MARGIN_S;
  const deadband = opts.deadband ?? LEAD_DEADBAND_S;
  const squeeze = opts.squeeze ?? LEAD_SQUEEZE;
  let next = 0;
  let first = true;
  let since = 0;
  let lastNow = 0;
  let step = Infinity;
  let removed = 0;
  let excess: number | null = null;
  let placed = 0, dropped = 0, squeezed = 0, stretched = 0, underruns = 0;
  // The window's slacks in arrival order, each kept with `removed` at the
  // time, as a deque whose values rise front to back: the front is the
  // smallest, and a later smaller slack makes every earlier larger one moot.
  const ts: number[] = [];
  const vs: number[] = [];
  let head = 0;
  return {
    get nextTime() { return next; },
    place(now, duration) {
      if (!Number.isFinite(now) || !Number.isFinite(duration) || duration <= 0) return null;
      if (now > lastNow && !first) step = Math.min(step, now - lastNow);
      lastNow = Math.max(lastNow, now);
      // The context's clock moves in steps (a render quantum, or a whole
      // hardware buffer), so `now` may be up to a step behind the audio
      // thread: the floor is the floor plus that step. Until a step has
      // been seen, a packet's length stands in for it.
      const guard = floor + (Number.isFinite(step) ? step : duration);
      if (first) {
        first = false;
        next = now + start;
        since = now;
      } else if (next < now + 1e-9) {
        // An underrun: the queue starts again a guard and a packet ahead
        // (the header says why the packet). The jump counts as time put
        // back, so every slack still in the window reads as it would have
        // with this lead.
        underruns += 1;
        removed -= now + guard + duration - next;
        next = now + guard + duration;
      }
      const v = next - now + removed;
      while (vs.length > head && vs[vs.length - 1] >= v) { ts.pop(); vs.pop(); }
      ts.push(now); vs.push(v);
      // The stream's first half a first window is left out once the bound
      // acts: the first packet's 60 ms and the bunch behind it are slack
      // that was never needed, and kept for a whole window they held back
      // the drain for 15 s.
      const settle = since + firstWindow / 2;
      while (ts[head] < Math.max(now - window, settle)) head += 1;
      if (head > 256) { ts.splice(0, head); vs.splice(0, head); head = 0; }
      let rate = 1;
      if (now - since >= firstWindow) {
        excess = vs[head] - removed - guard;
        if (excess > duration + dropMargin) {
          removed += duration;
          dropped += 1;
          return null;
        }
        if (excess > deadband) rate = 1 + squeeze;
        else if (excess < -deadband) rate = 1 - squeeze;
      } else {
        excess = null;
      }
      const span = duration / rate;
      const when = next;
      next += span;
      removed += duration - span;
      placed += 1;
      if (rate > 1) squeezed += 1;
      else if (rate < 1) stretched += 1;
      return { when, rate, duration: span };
    },
    stats: () => ({ placed, dropped, squeezed, stretched, underruns, excess, removed, clockStep: Number.isFinite(step) ? step : null }),
  };
}

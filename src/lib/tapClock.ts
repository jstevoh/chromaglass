/*
  When the Mac heard what the ear is reading (PLAN 54i-13a).

  The native app's tap stamps every packet of the system's sound with the host
  time of its first frame, mapped to the wall clock (Pcm.swift, bridge.js's
  fourth argument). systemTap.ts schedules each packet as a buffer on its
  AudioContext's clock, one after another, at `nextTime`. The ear's worklet,
  inside the same context, says which instant of that clock its reading ends
  at (EarWorkletMessage `t`). So the wall time at which the Mac heard the
  sample the reading ends on is the packet's stamp plus how far into the
  packet `t` falls: `wall + (t - when) * 1000`. That is what this keeps, one
  entry per scheduled packet, and answers.

  Why a ring of the last 64 and not a fit of one clock to the other: the
  scheduling is not a clock. `nextTime` jumps whenever the wire runs late
  (systemTap gives a late packet 10 ms of cushion) and whenever tapLead drops
  a packet to hold the lead, so the mapping from the context's clock to the Mac's is piecewise, one piece a packet, and only the
  piece that holds `t` is right. 64 packets is 1.4 s at 48 kHz, far past any
  reading the ear can still be about to send.

  Why null and not a guess when `t` falls outside every piece: then the
  reading ended on silence the tap never sent (a gap after an underrun, or
  the 60 ms before the first packet plays), and an age for it would be made
  up. The helper counts only the lines that carry a stamp.

  What it does not count: the destination's stream is played back into the
  same context for the ear (MediaStreamDestination to MediaStreamSource),
  which may hold it a render quantum or more on the way. The ear's `t` is the
  context's time when the worklet ran, so audio that came round that loop
  late reads as heard later than it was, and the age comes out short by that
  loop. 54i-13b's ear on the tap's own queue has no loop, so the gap between
  the two is the loop and the scheduling together.

  A packet played at another rate (54i-13e: tapLead squeezes the queue by
  playing a packet 0.3 % fast, or stretches it 0.3 % slow) lasts its length
  over the rate on the context's clock, and a second of that clock holds
  `rate` seconds of the Mac's sound, so the mapping is
  `wall + (t - when) * 1000 * rate`. Without the rate a squeezed packet's
  last sample would read 0.06 ms young, which is nothing, but a reading
  that is right by construction is one the check can hold exactly.
*/

/** One scheduled packet: where it starts on the context's clock (s), how long it lasts there (s), the wall ms its first frame was heard at, and its playback rate. */
interface Piece { when: number; duration: number; wall: number; rate: number }

export interface HeardClock {
  /** A packet systemTap just scheduled at `when` for `duration` seconds of the context's clock, first frame heard at `wall` (ms since 1970), played at `rate` (1 unless tapLead squeezed it). */
  scheduled(when: number, duration: number, wall: number, rate?: number): void;
  /** The wall ms at which the Mac heard the sample at context time `t`, or null if no packet held it. */
  heardAt(t: number): number | null;
}

/** Asked for the ear's port as a worklet starts (useAudioAnalyzer's `earPorts`); handed the tap's heard clock when the tap is the source. */
export type EarPortMaker = (heard?: HeardClock) => MessagePort | null;

export const TAP_CLOCK_PIECES = 64;

/** Half a sample at 48 kHz, so a `t` on a boundary between two packets belongs to one of them. */
const EDGE_S = 1e-5;

export function makeHeardClock(size = TAP_CLOCK_PIECES): HeardClock {
  const ring: Piece[] = [];
  let next = 0;
  return {
    scheduled(when, duration, wall, rate = 1) {
      if (!Number.isFinite(when) || !Number.isFinite(duration) || !Number.isFinite(wall) || duration <= 0) return;
      if (!Number.isFinite(rate) || rate <= 0) return;
      const piece = { when, duration, wall, rate };
      if (ring.length < size) ring.push(piece);
      else ring[next] = piece;
      next = (next + 1) % size;
    },
    heardAt(t) {
      if (!Number.isFinite(t)) return null;
      // The latest piece that starts at or before t: pieces are scheduled in
      // order, so a later one that also starts before t is the one playing.
      let best: Piece | null = null;
      for (const p of ring) if (p.when <= t + EDGE_S && (!best || p.when > best.when)) best = p;
      if (!best || t > best.when + best.duration + EDGE_S) return null;
      return best.wall + (t - best.when) * 1000 * best.rate;
    },
  };
}

/*
  Each tap's heard clock, by its context (54i-13a). The ear runs in this same
  context (useAudioAnalyzer's `sharedContext`), so the context is the one key
  both ends already hold: the ear asks `heardClockOf(its context)` and gets
  the tap's clock, or none for any other source. A WeakMap, so a tap that
  stops and is dropped takes its clock with it, and no new prop has to run
  from App through the plate to reach the ear's port.
*/
const clocks = new WeakMap<BaseAudioContext, HeardClock>();

/** Keep `clock` as the heard clock of the tap playing into `ctx` (systemTap). */
export function bindHeardClock(ctx: BaseAudioContext, clock: HeardClock): void {
  clocks.set(ctx, clock);
}

/** The heard clock of the System audio tap playing into `ctx`, if one is. */
export function heardClockOf(ctx: BaseAudioContext | null | undefined): HeardClock | undefined {
  return ctx ? clocks.get(ctx) : undefined;
}

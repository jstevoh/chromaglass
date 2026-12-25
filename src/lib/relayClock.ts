/**
 * The show server's clock, as seen from a phone or a display (PLAN 54i-2b).
 *
 * What was wrong. Input Delay (PLAN 54i-2, lib/inputStamp.ts) lays every
 * gesture a fixed time after it began, so the lag a performer feels is one
 * lag, not one that wobbles. A MIDI note carries when it began (the driver's
 * `timeStamp`). A finger on the phone remote did not: its gesture crossed
 * Wi-Fi to the show server, then the socket to the display, and was stamped
 * when the display's handler ran. Wi-Fi's own wobble (a few milliseconds on a
 * quiet room, tens when the radio sleeps between packets or the room is
 * full) was all still in the lag. The phone's `performance.now()` is not the
 * display's: each starts at its own page load, so a phone's stamp means
 * nothing on the laptop without the offset between the two clocks.
 *
 * Why the relay's clock, and not the phone's straight to the display's. The
 * phone never talks to the display, only to the show server, and so does
 * OSC. So every hand on the wire is stamped in one clock, the server's
 * monotonic `performance.now()`: the phone maps its own time onto it, OSC is
 * stamped there as it arrives, and the display maps it back onto its own.
 * One estimator, run by both ends of the link, and no pairwise bookkeeping.
 *
 * How the offset is found. The classic four-timestamp exchange (Cristian
 * 1989; NTP's on-wire exchange, RFC 5905 §8, without the server's own send
 * time, which is its receive time here): the page sends `t0`, the server
 * answers with its own `t1`, the page reads `t2` on arrival. Then
 * offset = t1 − (t0 + t2) / 2, and the true offset lies within ±rtt/2 of it,
 * rtt = t2 − t0, whatever the two legs' split. So the sample to keep is the
 * one with the smallest round trip: its error bound is the tightest, and a
 * round trip stretched by a radio nap or a busy main thread is simply
 * outranked. Averaging would let every stretched sample pull the estimate;
 * the minimum is what NTP's clock filter does too (RFC 5905 §10).
 *
 * Why a window and not the best ever. Two clocks drift (a few tens of ppm,
 * a few milliseconds over a show at worst), and a phone's timeline can stop
 * while it sleeps with the socket held. The best of the last 16 samples
 * (half a minute at one ping in two seconds) follows that; a reconnect
 * starts it over.
 *
 * Why the trust bar. One answer that took 300 ms says only that the offset
 * is within ±150 ms, worse than no stamp at all. Until a round trip under
 * RELAY_RTT_TRUST_MS comes back the clock is not known, the phone sends no
 * stamp, the display maps none, and a gesture is stamped as it arrives, as
 * it always was.
 */

/** Samples kept; the estimate is the one with the shortest round trip among them. */
export const RELAY_CLOCK_WINDOW = 16;
/** A round trip longer than this (ms) bounds the offset too loosely to use: ±rtt/2. */
export const RELAY_RTT_TRUST_MS = 100;
/** On connect: this many pings, this far apart (ms), so the clock is known within two seconds. */
export const RELAY_PING_BURST = 8;
export const RELAY_PING_BURST_MS = 250;
/** Then one ping this often (ms): cheap (two small frames) and enough to follow drift. */
export const RELAY_PING_MS = 2000;

/**
 * The messages that are a hand on the plate, stamped with `at` by the phone
 * (hooks/useRemoteLink.ts) and mapped back by the display (app/useRemote.ts).
 * Tilt is not here: it is the plate's lean, held state like the screen's
 * pointer drag, and lands as it arrives on purpose (PLAN 54i-2b).
 */
export const HAND_MESSAGES: ReadonlySet<string> = new Set([
  'blow', 'drop', 'spray', 'splatter', 'pour', 'streak', 'press', 'finger', 'magnet', 'spin', 'stirbar', 'rings', 'pad-hold',
]);

/**
 * The messages that are a ride: a value over time, not a hand (PLAN 54i-2d).
 * The phone's faders, its xy pads and its tiles all send `patch`, and until
 * 54i-2d a patch carried no time, so a fader ride landed whenever its packets
 * happened to arrive: over Wi-Fi the same uneven lag the hands had before
 * 54i-2b. A patch is stamped at the same door as a hand (`stampHand`) and
 * mapped back by the same function (`handAtOf`), so the display can hold a
 * ride to its stamp plus the Input Delay (lib/ride.ts, `rideOfPatch`). It is a
 * set of its own and not one more name in `HAND_MESSAGES` because the two are
 * held differently: a hand goes through `applyGesture` and the plate's held
 * line, a ride never does, and code that asks "is this a hand?" must go on
 * hearing no for a patch. Tilt stays out of both, a held pose that lands as it
 * arrives.
 */
export const RIDE_MESSAGES: ReadonlySet<string> = new Set(['patch']);

export interface RelayClock {
  /** One ping's answer: `t0` sent and `t2` received on this page's clock, `t1` the server's. */
  sample(t0: number, t1: number, t2: number): void;
  /** Forget every sample: the link closed, and the next one may be another server. */
  reset(): void;
  /** Whether a round trip under RELAY_RTT_TRUST_MS has come back in the window. */
  readonly known: boolean;
  /** server − page, ms, from the window's shortest round trip (0 while unknown). */
  readonly offset: number;
  /** That round trip, ms (Infinity while there is none): the offset is within ±rtt/2. */
  readonly rtt: number;
  /** A time on this page's clock as the server's, or undefined while the clock is unknown. */
  toRelay(local: number): number | undefined;
  /** A time on the server's clock as this page's, or undefined while the clock is unknown. */
  toLocal(relay: number): number | undefined;
}

/**
 * The estimator. Two typed rings of `window` slots and a rescan of them per
 * sample (16 compares, one every two seconds): nothing allocates after this
 * call, and the reads are two fields.
 */
export function makeRelayClock(window = RELAY_CLOCK_WINDOW): RelayClock {
  const offsets = new Float64Array(window);
  const rtts = new Float64Array(window).fill(Infinity);
  let next = 0;
  let offset = 0;
  let rtt = Infinity;
  const pick = () => {
    let best = 0;
    for (let i = 1; i < window; i++) if (rtts[i] < rtts[best]) best = i;
    rtt = rtts[best];
    offset = rtt < Infinity ? offsets[best] : 0;
  };
  return {
    sample(t0, t1, t2) {
      const r = t2 - t0;
      // A clock that went backwards, or a pong that is not ours to read.
      if (!Number.isFinite(t0) || !Number.isFinite(t1) || !Number.isFinite(t2) || r < 0) return;
      offsets[next] = t1 - (t0 + t2) / 2;
      rtts[next] = r;
      next = (next + 1) % window;
      pick();
    },
    reset() {
      rtts.fill(Infinity);
      next = 0;
      pick();
    },
    get known() { return rtt <= RELAY_RTT_TRUST_MS; },
    get offset() { return offset; },
    get rtt() { return rtt; },
    toRelay(local) { return rtt <= RELAY_RTT_TRUST_MS ? local + offset : undefined; },
    toLocal(relay) { return rtt <= RELAY_RTT_TRUST_MS ? relay - offset : undefined; },
  };
}

/**
 * A message's `at`, when it carries a finite one: when the hand began, on the
 * server's clock. Read apart from the gesture parsers, which keep only the
 * fields they know. A nonsense value is the display's to refuse: what this
 * returns goes through `toLocal`, then `trustStamp` (lib/inputStamp.ts), which
 * turns anything in the future or a second old into "now".
 */
export function relayAtOf(message: unknown): number | undefined {
  const at = (message as { at?: unknown } | null)?.at;
  return typeof at === 'number' && Number.isFinite(at) ? at : undefined;
}

/**
 * An event's own time on this page's clock (`Event.timeStamp`, same clock as
 * `performance.now()`), trusted only when positive and not ahead of `now`;
 * anything else (zero, negative, NaN, or ahead of now) falls back to `now`.
 * Shared by `stampHand` (PLAN 54i-2g) and `PhonePlay.tsx`'s gesture stamps
 * so both ends of a touch follow one rule.
 */
export function eventTime(timeStamp: number | undefined, now: number): number {
  return typeof timeStamp === 'number' && timeStamp > 0 && timeStamp <= now ? timeStamp : now;
}

/**
 * What the phone's link does to a message on its way out (`useRemoteLink`'s
 * `send`): a controller's hand, not already stamped, gets `at`, the moment it
 * began on the relay's clock, once that clock is known. When the caller passes
 * `touchAt` (the touch event's `timeStamp`, PLAN 54i-2g), that replaces `now`
 * when positive and not ahead of `now` (`eventTime`); messages sent without it
 * keep `now` byte for byte. Anything else, a display's or a TV's message, or a
 * hand before the first trusted pong, goes out as it came, and lands on arrival
 * as it did before 54i-2b. A function of its own rather than lines inside the
 * hook so that `npm run remotestamp` and `npm run touchtime` drive this code,
 * not a copy of it. A ride (`RIDE_MESSAGES`, a settings patch) is stamped the
 * same way, by the same rules; the function keeps the name it had when the
 * hands were all it stamped (PLAN 54i-2d).
 */
export function stampHand<M extends { type: string }>(
  message: M,
  role: string,
  clock: RelayClock,
  now: number,
  touchAt?: number,
): M {
  if (role !== 'controller' || !(HAND_MESSAGES.has(message.type) || RIDE_MESSAGES.has(message.type)) || 'at' in message) return message;
  const at = clock.toRelay(eventTime(touchAt, now));
  return at === undefined ? message : { ...message, at };
}

/**
 * What the display does with a hand that came in (`useRemote`'s `handAt`): its
 * `at` on the relay's clock mapped to this page's, or undefined (lay it on
 * arrival) when it has none or this page's clock is not known yet. The result
 * still goes through `trustStamp` in `applyGesture`.
 */
export function handAtOf(message: unknown, clock: RelayClock): number | undefined {
  const at = relayAtOf(message);
  return at === undefined ? undefined : clock.toLocal(at);
}

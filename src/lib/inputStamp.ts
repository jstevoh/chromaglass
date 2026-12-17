/**
 * Every input stamped where it starts, and applied at a fixed delay after
 * that stamp (PLAN 54i-2).
 *
 * What was measured. A MIDI note-on was timed by when its handler ran on the
 * page, not by when it was played: the browser's `MIDIMessageEvent.timeStamp`
 * (and the Mac app's bridge, which already puts CoreMIDI's driver time in it)
 * carries the moment the bytes arrived, and the page threw it away for every
 * channel message. Only the clock bytes used it (PLAN 54n-9). Between that
 * moment and the handler sits whatever the main thread was doing, a React
 * render, a settings write, a GC: 0 to 16 ms and more on a busy page. Then the
 * gesture lands on the next frame's steps, another 0 to 16.7 ms at 60 Hz. So
 * two pads struck exactly 500 ms apart could land 470 or 530 ms apart: a lag
 * that wanders, which a player cannot learn.
 *
 * Why a fixed delay and not "as soon as possible". Action and its feedback
 * recalibrate to a constant lag: after a few minutes of a steady 100 ms delay
 * between a key press and a flash, the flash reads as simultaneous with the
 * press (Stetson et al. 2006, Neuron 51:651), as an organist plays a church
 * organ's late pipes in time. A lag that wanders from hit to hit gives that
 * recalibration nothing steady to learn, and reads as sloppiness in the
 * instrument (the reasoning; not measured here). So the plate can trade a few milliseconds of mean
 * latency for none of jitter: hold every input until `stamp + delay`, and
 * release it on the first frame at or after that. The frame then lands at a
 * constant offset from the hit, quantised only by the frame itself. Whether a
 * steady 40 ms beats a wandering 25 ± 10 ms for a performer is an open
 * question (docs/plan/54-gig-instrument-product-2.md), so the delay is a
 * setting, `inputDelay`, whose default 0 keeps today's behaviour exactly:
 * nothing is held and every gesture is laid the moment it arrives.
 *
 * Two halves, both free of allocation once made, because the release runs in
 * the frame (the owner's rule: no allocation in the frame):
 *
 *   - `trustStamp`: the stamp if it is one, else the arrival time. A stamp
 *     that is missing, zero, in the future, or more than a second old is
 *     from another clock (a bridge that sends its own epoch, a test that sends
 *     none) and is not trusted. The same rule the clock bytes used inline
 *     since 54n-9, now in one place.
 *   - `makeInputDelay` / `holdInput` / `releaseInputs`: a ring of held items
 *     kept in stamp order. A full ring refuses (`holdInput` returns false) and
 *     the caller applies at once: an input is late, never lost.
 */

/** A stamp older than this is from another clock, or from before a stall: the arrival time stands. */
export const STAMP_TRUST_MS = 1000;

/** The largest delay the setting offers, in ms. Past it the lag is one a player hears as an echo, not a feel. */
export const INPUT_DELAY_MAX_MS = 80;

/**
 * The time an input started, on the receiver's clock: its own stamp when that
 * is believable, else `now`. Both are `performance.now()` milliseconds on the
 * page's clock (a worker's clock is shifted onto it, src/engine/workerGlobals.ts).
 */
export function trustStamp(stamp: number | undefined, now: number): number {
  return typeof stamp === 'number' && stamp > 0 && stamp <= now && now - stamp < STAMP_TRUST_MS ? stamp : now;
}

/** A ring of held inputs in stamp order. Made once; `holdInput` and `releaseInputs` never allocate. */
export interface InputDelay<T> {
  /** When each held input started (ms), parallel to `items`. */
  readonly ats: Float64Array;
  readonly items: (T | undefined)[];
  /** Index of the oldest held input. */
  head: number;
  /** How many are held. */
  count: number;
}

/** A delay line for up to `capacity` inputs. 256 holds four seconds of a 60 Hz stroke; the delay is at most 80 ms. */
export function makeInputDelay<T>(capacity = 256): InputDelay<T> {
  return { ats: new Float64Array(capacity), items: new Array<T | undefined>(capacity).fill(undefined), head: 0, count: 0 };
}

/**
 * Hold `item`, started at `at`, in stamp order. Inputs mostly arrive in order,
 * so the insertion walks back from the newest and usually stops at once; one
 * that overtook another (a late MIDI handler behind a phone stroke) slides in
 * behind it. Returns false when the ring is full: the caller applies it now.
 */
export function holdInput<T>(line: InputDelay<T>, at: number, item: T): boolean {
  const n = line.ats.length;
  if (line.count >= n) return false;
  let i = line.count;
  // Slide newer ones up one place until the one before is no later than this.
  while (i > 0) {
    const prev = (line.head + i - 1) % n;
    if (line.ats[prev] <= at) break;
    const into = (line.head + i) % n;
    line.ats[into] = line.ats[prev];
    line.items[into] = line.items[prev];
    i--;
  }
  const slot = (line.head + i) % n;
  line.ats[slot] = at;
  line.items[slot] = item;
  line.count++;
  return true;
}

/**
 * Apply, oldest first, every held input whose `at + delayMs` has come by
 * `now`. Returns how many it applied. A delay of 0 (or less) lets every held
 * input go: turning the setting down never strands one.
 */
export function releaseInputs<T>(line: InputDelay<T>, now: number, delayMs: number, apply: (item: T, at: number) => void): number {
  const n = line.ats.length;
  const d = delayMs > 0 ? delayMs : 0;
  let applied = 0;
  while (line.count > 0) {
    const at = line.ats[line.head];
    if (d > 0 && at + d > now) break;
    const item = line.items[line.head] as T;
    line.items[line.head] = undefined;
    line.head = (line.head + 1) % n;
    line.count--;
    applied++;
    apply(item, at);
  }
  return applied;
}

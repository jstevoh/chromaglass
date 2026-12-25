/**
 * A gesture held until a fixed delay after it started (PLAN 54i-2).
 *
 * Every hand that reaches the plate through `applyGesture` (the grid's pads,
 * the phone's strokes, OSC, the gamepad, a replayed take, the score's pours)
 * used to be laid the moment the message arrived. When that is depends on
 * the main thread and on the message hop to a worker, not on when the hand
 * moved, so the lag wandered from hit to hit (src/lib/inputStamp.ts says why
 * that matters to a player, and `npm run inputstamp` measures it).
 *
 * Now a gesture carries `at`, the moment it started on the page's clock (a
 * MIDI note its driver's stamp, anything else the moment the page sent it),
 * and with the Input Delay setting above zero it is held here until
 * `at + inputDelay` and laid on the first frame at or after that: the frame
 * calls `releaseHeld` once at its head, before its steps, so a gesture that
 * comes due is in that frame's flow. With the setting at 0, the default, a
 * gesture is laid at once as before and this holds nothing.
 *
 * **A struck note waits on the same line (PLAN.md 54i-2d).** A note that
 * fires the envelopes, or starts or ends a voice, is not a gesture, and until
 * 54i-2d it ran the moment it arrived. A pad that pours and strikes was
 * therefore seen twice: its strike at once, its pour a delay later, the gap
 * between them wandering with the main thread. So `actAt` holds a small
 * function on the gestures' own line rather than on a line of its own: one
 * line keeps everything the hands did in the order they did it (a strike and
 * the pour it was played with land in the same frame, strike first as it was
 * sent; a note-off lands after its note-on), and the frame's one
 * `releaseHeld` lets both kinds go. `npm run inputstamp` (part 6) holds it to
 * known answers.
 *
 * Laid at once, whatever the setting: during a render (the show clock is
 * fixed and a render steps as fast as it can, so there is no wall time to
 * wait for), and when the ring is full (late, never lost). An act that meets
 * a full ring lets the ring go first: a note-off laid ahead of the note-on
 * still held would end a voice that has not begun, and leave the one the
 * note-on then starts with nothing to end it.
 *
 * **When each landed is kept, for the checks (PLAN.md 54i-2c).** The last
 * sixteen lays, each with the start time the line held it from and the time it
 * was laid at, and the heads of the last sixty-four frames:
 * `chromaglassDebug().landed()`, which `npm run padlanding` reads to see a
 * note's own time come out of the page's whole path (the MIDI reader, the
 * pads, the hop to the worker) at the head of the right frame. The start is the
 * line's, after `trustStamp`, so a stamp lost on the way reads as the later
 * moment it was taken for. The frames are kept because "the right one" is the
 * first at or past the hit's due, and the lays alone cannot tell a frame that
 * came late from a plate that passed over one that came in time. Numbers
 * written into fixed arrays: neither a lay nor a frame allocates for it.
 */
import { clockIsFixed } from '../lib/showClock';
import { holdInput, makeInputDelay, releaseInputs, trustStamp, INPUT_DELAY_MAX_MS } from '../lib/inputStamp';
import type { PlateGesture } from './gesture';
import type { Box } from './types';
import type { VisualizerSettings } from '../types';

/** The delay, in ms, the setting asks for, clamped to the slider's range. */
export const inputDelayOf = (s: VisualizerSettings): number => {
  const d = s.inputDelay ?? 0;
  return d > 0 ? Math.min(d, INPUT_DELAY_MAX_MS) : 0;
};

/** One lay, as the checks read it: when the hand moved, when it was laid (both page ms), and whether it was an act or a gesture. */
export interface Landing { started: number; at: number; act: boolean }
/** What the checks read: the last lays and the last frames' heads (page ms), both oldest first. */
export interface Landed { lays: Landing[]; heads: number[] }
/** How many lays, and how many frames' heads, are remembered for the checks. */
const LANDINGS = 16, HEADS = 64;
/** The last `size` of `n` things written round a ring, oldest first, as their places in it. */
const lastOf = (n: number, size: number): number[] => Array.from({ length: Math.min(n, size) }, (_, k) => (n - Math.min(n, size) + k) % size);

/** What waits on the line: a gesture for the plate, or an act to run (a struck envelope, a note's voice). */
type Held = PlateGesture | (() => void);

export function makeHeldGestures(settingsRef: Box<VisualizerSettings>, perform: (g: PlateGesture) => void) {
  const line = makeInputDelay<Held>();
  // Made once: the frame calls `releaseHeld` every frame, so the callback it passes is not a new closure each time.
  // `now` is the moment the lay is counted at: the head of the frame that releases it, or the moment it was laid at once.
  let now = 0;
  const startedAt = new Float64Array(LANDINGS), laidAt = new Float64Array(LANDINGS), wasAct = new Uint8Array(LANDINGS);
  const headAt = new Float64Array(HEADS);
  let laid = 0, heads = 0;
  const lay = (h: Held, started: number) => {
    const i = laid++ % LANDINGS;
    startedAt[i] = started; laidAt[i] = now; wasAct[i] = typeof h === 'function' ? 1 : 0;
    if (typeof h === 'function') h(); else perform(h);
  };
  const holdAt = (h: Held, at?: number): void => {
    const delay = inputDelayOf(settingsRef.current);
    now = performance.now();
    const started = trustStamp(at, now);
    if (delay <= 0 || clockIsFixed()) {
      // The delay turned to 0 with some still held: they go first, so the order the hands played survives.
      if (line.count > 0) releaseInputs(line, now, 0, lay);
      lay(h, started);
      return;
    }
    // Already due (a stamp older than the delay): lay it now, behind anything held before it.
    if (started + delay <= now) { releaseInputs(line, now, delay, lay); lay(h, started); return; }
    if (holdInput(line, started, h)) return;
    // A full line. A gesture is laid at once, ahead of the line: late, never lost, and a pour out of turn is still a
    // pour. An act is not laid ahead of it: the act may be the note-off of a note-on that is still held, and run first
    // it would end a voice that has not begun and leave the held one with nothing to end it. So the line goes first,
    // in order, and the act after it.
    if (typeof h === 'function') releaseInputs(line, now, 0, lay);
    lay(h, started);
  };
  return {
    /** Lay `g` now, or hold it until `at` (page ms) plus the Input Delay. */
    applyGestureAt: (g: PlateGesture, at?: number): void => holdAt(g, at),
    /** Run `act` now, or hold it on the gestures' line until `at` (page ms) plus the Input Delay. */
    actAt: (act: () => void, at?: number): void => holdAt(act, at),
    /** Lay every held gesture, and run every held act, that has come due by `now`. Called once at the head of each frame. */
    releaseHeld(frameNow: number): void {
      headAt[heads++ % HEADS] = frameNow;
      if (line.count === 0) return;
      now = frameNow;
      releaseInputs(line, now, clockIsFixed() ? 0 : inputDelayOf(settingsRef.current), lay);
    },
    /** How many are held now, for the checks. */
    heldCount: (): number => line.count,
    /** The last lays and the last frames' heads, for the checks (`npm run padlanding`). */
    landed: (): Landed => ({
      lays: lastOf(laid, LANDINGS).map((i) => ({ started: startedAt[i], at: laidAt[i], act: wasAct[i] === 1 })),
      heads: lastOf(heads, HEADS).map((i) => headAt[i]),
    }),
  };
}

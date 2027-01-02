/**
 * The page's arithmetic for the ear on the audio clock (PLAN 54i-3): the
 * clock offset and the hits between takes, apart from the AudioWorkletNode
 * (`earWorkletNode.ts`) so `npm run onsettime` runs it in node on the same
 * messages the worklet posts. Why it is done this way is written in
 * `earWorkletNode.ts`.
 */

import { SOURCE_NAMES, type AudioReading, type OnsetState, type SourceName } from './audioFeatures.ts';
import type { EarWorkletMessage } from './earHop.ts';
import type { HandSounds } from './handSounds.ts';

/** How many messages the clock offset is the least of: a second of them at 60 a second. */
const OFFSET_WINDOW = 64;

/** One source's onset as the page publishes it: what `take` reports. */
interface Published {
  at: number | null; last: number; hit: boolean; strength: number;
  /** A hit a room's microphone heard: when it arrived, page seconds, and the onset it replaced, for `publish` to judge again. NaN for a wired source's. */
  arrived: number; was: { at: number | null; last: number };
}

const fresh = (): Published => ({ at: null, last: 0, hit: false, strength: 0, arrived: NaN, was: { at: null, last: 0 } });

/** The clock offset and the hits between takes. */
export class EarWorkletReadings {
  private readonly offsets = new Float64Array(OFFSET_WINDOW).fill(Infinity);
  private offsetPos = 0;
  private offset = Infinity;
  private latest: AudioReading | null = null;
  private readonly onsets = Object.fromEntries(SOURCE_NAMES.map((n) => [n, fresh()])) as Record<SourceName, Published>;
  private beat = fresh();
  /** When the last message arrived, page seconds. */
  arrivedAt = -Infinity;
  /** Hits taken out as the operator's own, by source (the frame-read ear's `swallowed`). */
  readonly swallowed = Object.fromEntries(SOURCE_NAMES.map((n) => [n, 0])) as Record<SourceName, number>;
  /** Hops the worklet had run, at its last message. */
  hops = 0;

  constructor(private readonly hands: HandSounds | null = null) {}

  /** Context seconds to page seconds, on the offset learned so far. */
  toPage(t: number): number { return t + this.offset; }

  /** A message from the worklet, arriving at `now` page seconds; `room` says the stream is a microphone that hears the hand. */
  receive(msg: EarWorkletMessage, now: number, room: boolean): void {
    this.offsets[this.offsetPos] = now - msg.t;
    this.offsetPos = (this.offsetPos + 1) % OFFSET_WINDOW;
    let o = Infinity;
    for (let i = 0; i < OFFSET_WINDOW; i++) if (this.offsets[i] < o) o = this.offsets[i];
    this.offset = o;
    this.arrivedAt = now;
    this.hops = msg.hops;
    const r = msg.reading;
    for (const name of SOURCE_NAMES) this.fold(this.onsets[name], r.onsets[name], now, room, name);
    if (r.beat) this.fold(this.beat, r.beat, now, room, null);
    // The worklet hears samples and cannot say where they came from.
    r.live = room;
    this.latest = r;
  }

  /** Whether a room's hit heard at `at` and arrived at `now` may be the operator's own knock. */
  private ownKnock(at: number, now: number): boolean {
    return !!this.hands && (this.hands.covers(at) || this.hands.covers(now));
  }

  private fold(p: Published, o: OnsetState, now: number, room: boolean, name: SourceName | null): void {
    if (!o.hit || o.at === null) return;
    const at = this.toPage(o.at);
    if (room && this.ownKnock(at, now)) {
      if (name) this.swallowed[name]++;
      return;
    }
    if (!p.hit) { p.was.at = p.at; p.was.last = p.last; }
    p.arrived = room ? now : NaN;
    p.at = at; p.last = o.last; p.hit = true; p.strength = o.strength;
  }

  /**
   * The latest reading, on the page's clock, with every hit since the last
   * take; null before the first message. The reading is the worklet's own
   * object (one per message), so changing it in place is safe.
   */
  take(): AudioReading | null {
    const r = this.latest;
    if (!r) return null;
    r.time = this.toPage(r.time);
    for (const name of SOURCE_NAMES) r.onsets[name] = this.publish(this.onsets[name], name);
    r.beat = this.publish(this.beat, null);
    this.latest = null;
    this.held = r;
    return r;
  }

  /** The last reading taken, handed again when no message came between two takes (a 120 Hz display reads twice a message). */
  private held: AudioReading | null = null;
  /**
   * `take`, or the last reading again with no hit in it when nothing new has
   * come. A copy: the reading already handed out is someone's (the plate's
   * frame may not have read it yet), and its hits are not to be taken back.
   */
  takeOrHold(): AudioReading | null {
    if (this.latest) return this.take();
    const r = this.held;
    if (!r) return null;
    const onsets = { ...r.onsets };
    for (const name of SOURCE_NAMES) { const o = onsets[name]; if (o.hit) onsets[name] = { ...o, hit: false, strength: 0 }; }
    const beat = r.beat?.hit ? { ...r.beat, hit: false, strength: 0 } : r.beat;
    const quiet = { ...r, onsets, beat };
    this.held = quiet;
    return quiet;
  }

  /*
    A room's hit is judged against the hand twice: as it arrives (`fold`), and
    here, as it is handed over. The two come by different roads. The knock goes
    through the microphone and the audio thread; its mark comes from the
    page's event, which a busy page handles late, and for an engine in a
    worker takes one more post to get there (`engine/workerEar.ts`). A hit
    that beat its mark was kept on arrival, and by the time a frame takes it
    the mark is usually in. A hit taken out here gives back the onset it
    replaced: the frame counts a kick by its `at` changing, so a new `at`
    with no hit would still have been a kick.
  */
  private publish(p: Published, name: SourceName | null): OnsetState {
    if (p.hit && p.at !== null && !Number.isNaN(p.arrived) && this.ownKnock(p.at, p.arrived)) {
      p.hit = false; p.at = p.was.at; p.last = p.was.last;
      if (name) this.swallowed[name]++;
    }
    const o: OnsetState = { hit: p.hit, strength: p.hit ? p.strength : 0, at: p.at, last: p.last };
    p.hit = false; p.strength = 0;
    return o;
  }
}

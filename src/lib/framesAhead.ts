/**
 * How many of the show's frames the GPU has been handed and not finished,
 * and the cap on it (PLAN 13-native-1c): while `FRAMES_AHEAD` of them are
 * still on the GPU, the draw gate (lib/drawGate.ts `offer`) turns the next
 * offer of a frame down, so the show never runs further ahead of the GPU
 * than that.
 *
 * What was measured. In the native Mac app on the Air, with the plate held
 * at 512² (26 frames a second, the GPU the bottleneck), the Metal wall's
 * copy, submitted right after a frame's draw, mapped about 205 ms later
 * (13-native-1b, 2026-11-28): the GPU was still working through five or six
 * frames the show had queued before it. On 12-05, at the plate's own grid
 * and 56.6 frames a second, the same copy mapped 93.8 ms after its submit,
 * five frames again (13-native-1f). Nothing in the show bounded that queue.
 * A browser holds back its animation frames when the canvas's images are
 * all still being drawn into, but the solver's steps are compute work, not
 * images, and WebKit let five or more frames of them pile up before its
 * clock slowed. Every frame in that queue is lateness, and not only the
 * wall's: a hand on the glass, a fader, a kick of the music all reach the
 * picture the GPU is drawing now through the frame encoded five frames ago,
 * so the show is 200 ms late to its own controls, which for an instrument
 * played to music is the difference between on the beat and behind it.
 *
 * Why turning offers down, and not a slower step or a lower grid. The
 * governor already steps the grid down when the GPU cannot keep up
 * (`hearLag`, PLAN 47p-7c-2n): that decides how much work a frame is. It
 * cannot decide how many frames of that work sit in the queue, which is the
 * lateness, and a queue five deep stays five deep at any grid once it has
 * formed, because a GPU that finishes a frame a refresh is handed one a
 * refresh. The fix every real-time renderer makes (the swap chain's
 * "maximum frames in flight", two in Metal's own samples and in Vulkan's)
 * is to wait for the GPU before encoding a third: here, to let the refresh
 * pass undrawn. The frame that is drawn next carries the steps the skipped
 * refresh owed (the draw gate stamps only drawn frames, and the step clock
 * reads the interval between them, src/engine/frame/tick.ts), so the liquid
 * moves at the same speed in real seconds; it is shown as fewer, fresher
 * pictures, which is what a GPU that cannot draw every refresh can show
 * anyway. Two, not one: with one frame in flight the GPU sits idle while
 * the next is encoded, and a show that kept up would lose frames to that;
 * with two the GPU always has the next frame queued, and a GPU that keeps up
 * (each frame done within the refresh after its own) is never refused one.
 *
 * How it counts. `sent` is called once per drawn frame after its last
 * submit (the engine's `drawFrame`, src/engine/start.ts) and asks the queue
 * for `onSubmittedWorkDone()`; a queue finishes its work in order, so each
 * answer is the oldest frame still counted. The stamps are a fixed ring and
 * the two callbacks are made once per queue, so a frame allocates nothing of
 * ours (the promise is the browser's, as `gpu/gpuLag.ts`'s probe's is). A new
 * queue (a new device after a loss) starts the count again and the old
 * queue's late answers are ignored. A queue that refuses the call (headless
 * SwiftShader rejects it, 47p-7c-2i) turns the cap off for that queue, and
 * the show draws as it did. And a frame that has not answered in
 * `AHEAD_STALE_MS` no longer holds anything back: a promise that never
 * settles must not stop the show.
 *
 * Measured with it (the Air, the app with the Metal wall, 2026-12-12): at the
 * plate's own 384² the deepest queue went from 11 frames to 2 and the wall's
 * copy mapped 22.6 ms after its submit against 37.2, at 58 to 59 frames a
 * second both ways. Its cost is named in PLAN 13-native-1c-2: a plate pinned
 * past the GPU (`?sim=512`) drew 17 frames a second two ahead against 29
 * eleven ahead, because that GPU does queued frames side by side; the
 * governor does not leave the show there, and the fix for that is inside
 * the frame, not a deeper queue.
 *
 * On by default in the native Mac app only (`nativeShow`, which says why:
 * Chromium answers too late to count on). `?ahead=N` caps at N frames (1 to
 * 8) anywhere; `?ahead=0` counts without capping, the old way, for the A/B on the Mac (`npm run macshell -- --metal-query`,
 * `npm run framecost`). `npm run ahead` holds it against a model of a GPU
 * queue.
 */

/** At most this many of the show's frames on the GPU unfinished: an offer is turned down at it. */
export const FRAMES_AHEAD = 2;
/** A frame unanswered this long (ms) no longer holds offers back. */
export const AHEAD_STALE_MS = 1000;
/** The ring of stamps: more frames than this unfinished are left uncounted (and unawaited), never overwritten. */
const RING = 16;

/** What the count read, for `?debug` and the checks. */
export interface AheadReport {
  /** The cap (0: counted, not capped). */
  cap: number;
  /** Offers turned down because `cap` frames were still on the GPU. */
  held: number;
  /** Frames counted, and the frames already unfinished when each was sent, summed (mean depth = waiting / sent). */
  sent: number;
  waiting: number;
  /** The most frames ever unfinished at once, and how many are now. */
  deepest: number;
  now: number;
  /** Whether the queue refused to say (the cap is off). */
  off: boolean;
}

/**
 * Whether this page is the native Mac app's show (its web engine carries the
 * app's message handler, as lib/metalProjector.ts reads it): the one host the
 * cap is on by default.
 *
 * Why only there. In WebKit the count answers promptly: the Air's native app
 * at its own grid held 58 frames a second capped against 59 uncapped. In
 * Chromium it does not, measured twice on 2026-12-12: the Electron app's
 * ambient TV line on the Air drew 9 frames a second capped against 34 on
 * main (`npm run desktop`, one run each), and GitHub's Mac VM 7. A frame
 * Chromium has finished is reported done well after, so a cap counted on
 * those answers holds back frames the GPU could take, which is a slower show
 * for no lateness saved. So the page and Electron count (for `?debug` and the
 * A/B) without capping until 13-native-1c-3 finds a reading Chromium gives
 * in time; `?ahead=2` caps there by hand.
 */
export function nativeShow(): boolean {
  const w = globalThis as unknown as { webkit?: { messageHandlers?: { chromaglass?: unknown } } };
  return !!w.webkit?.messageHandlers?.chromaglass;
}

/** `?ahead=N`: the cap asked for in the page's address, 0 to 8; anything else this host's default (`FRAMES_AHEAD` in the native app, 0 elsewhere). */
export function aheadAsked(search: string, native: boolean = nativeShow()): number {
  const raw = new URLSearchParams(search).get('ahead');
  const n = raw === null || raw === '' ? NaN : Number(raw);
  return Number.isInteger(n) && n >= 0 && n <= 8 ? n : native ? FRAMES_AHEAD : 0;
}

/**
 * `?aheadwait=<ms>`: how long an unanswered frame goes on holding offers
 * back, 1 s to 2 min, in place of `AHEAD_STALE_MS`. For the checks.
 *
 * Why a check needs it (PLAN 19ak-a9b). In a cloud session the whole app is
 * drawn by the processor, at about a frame every two seconds, and the page
 * hands over frames far faster than that before Chromium holds its clock
 * back: measured with Classic at 256², 920 submits had been made before the
 * pace fell to the renderer's, and a submit's answer then came 40 s late
 * and later still each time. The browser answers
 * `createRenderPipelineAsync` from the same process, so a lens turned on in
 * that queue had still not been built 100 s later, where with at most three
 * frames unfinished it was built in 12 s. A second's wait is shorter than
 * one frame there, so `?ahead=2` alone would hold nothing. A show never asks
 * for this: on a real GPU a frame a second late is a promise that is lost.
 */
export function aheadWaitAsked(search: string): number {
  const ms = Number(new URLSearchParams(search).get('aheadwait') ?? NaN);
  return ms >= AHEAD_STALE_MS && ms <= 120_000 ? ms : AHEAD_STALE_MS;
}

export class FramesAhead {
  cap: number;
  /** A frame unanswered this long (ms) no longer holds offers back: `AHEAD_STALE_MS`, or what a check asked for. */
  staleMs = AHEAD_STALE_MS;
  held = 0;
  private sentCount = 0;
  private waiting = 0;
  private deepest = 0;
  private readonly at = new Float64Array(RING);
  private head = 0;
  private n = 0;
  private off = false;
  private queue: GPUQueue | null = null;
  private gen = 0;
  private done: () => void = () => undefined;
  private lost: () => void = () => undefined;

  constructor(cap: number = FRAMES_AHEAD) { this.cap = cap; }

  /** A frame's submits are all made on `queue` at `now` (ms, `performance.now()`): count it until the GPU has done them. */
  sent(queue: GPUQueue | null | undefined, now: number): void {
    if (!queue) return;
    if (queue !== this.queue) this.follow(queue);
    if (this.off || this.n >= RING) return;
    this.sentCount++;
    this.waiting += this.n;
    this.at[(this.head + this.n) % RING] = now;
    this.n++;
    if (this.n > this.deepest) this.deepest = this.n;
    try {
      queue.onSubmittedWorkDone().then(this.done, this.lost);
    } catch {
      this.lost();
    }
  }

  /** Whether an offer at `now` must wait: `cap` frames are still on the GPU, the oldest sent within `staleMs`. */
  full(now: number): boolean {
    return this.cap > 0 && !this.off && this.n >= this.cap && now - this.at[this.head] < this.staleMs;
  }

  report(): AheadReport {
    return { cap: this.cap, held: this.held, sent: this.sentCount, waiting: this.waiting, deepest: this.deepest, now: this.n, off: this.off };
  }

  /** A new queue: the count starts again, and answers from the last one, still on their way, count for nothing. */
  private follow(queue: GPUQueue): void {
    this.queue = queue;
    this.n = 0;
    this.head = 0;
    this.off = false;
    const gen = ++this.gen;
    this.done = () => {
      if (gen !== this.gen || this.n === 0) return;
      this.head = (this.head + 1) % RING;
      this.n--;
    };
    this.lost = () => {
      if (gen !== this.gen) return;
      this.off = true;
      this.n = 0;
    };
  }
}

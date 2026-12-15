/**
 * The Record button's take, asked for one frame per image the plate draws
 * (PLAN 47p-7c-2w-e-5, 47p-7c-2v).
 *
 * What was reported. On the owner's 120 Hz MacBook Pro, Galaxy held its full
 * Retina pixels in a quiet window (0 refreshes missed at 512² and two pixels,
 * 47p-7c-2w-e) and missed 27 refreshes in 17.5 s the moment the Record button
 * ran, 92.6 a minute, against 13.8 recording at one pixel. The take was what
 * cost the frame: a take used to hold the show's gate to every refresh
 * (`holdEveryRefresh`, lib/drawGate.ts), because the recorder's
 * `captureStream(60)` keeps a paint only once a sixtieth of a second has
 * passed since the last it kept, and two 120.5 Hz refreshes are 16.6 ms, a
 * hair under, so a plate drawn once an image would have recorded at thirty
 * frames a second. Drawing every refresh doubles the drawing: at two pixels
 * Galaxy's 4.98 ms drawing (measured, framecost on the MBP) twice per step,
 * which is the GPU's whole 120 Hz line.
 *
 * Why this and not the governor pricing the take and dropping to one pixel
 * for it (the other fix the brief named). Each way a take keeps the same
 * sixty frames a second; what differs is the drawing. Priced and dropped,
 * the plate draws every refresh at one pixel: 120 drawings of 2.75 ms, 330
 * ms of GPU a second, and the film, the thing the take is for, is the
 * coarser picture. Asked per image, it draws once an image as it does
 * between takes: 60 drawings of 4.98 ms, 299 ms a second, and the film is the
 * picture the audience saw. Cheaper and the sharper of the two, so the take
 * asks: the stream is made with `captureStream(0)` and its track is asked
 * for a frame (`requestFrame`) in the frame task, right after the plate's
 * draw (lib/frameTaps.ts), so a frame is copied once per image and never by
 * a timer racing the GPU queue. 47p-7c-2v's harness tried the same capture on
 * the Air (`npm run jitter -- --capture submit`): a GPU-loaded control went
 * from 763 hitches a minute to 6.
 *
 * The take still keeps its frame rate. An image is kept only once
 * `TAKE_KEEP_SHARE` of the take's frame interval has passed since the last
 * kept (13.3 ms at sixty, the gate's own `AMBIENT_MIN_DRAW_MS`): a plate drawn
 * once an image on a 120.5 Hz screen, 16.6 ms apart, keeps every image, 60.25
 * a second, never one dropped for coming a hair early (a running "due" clock
 * at exactly 16.67 would drop one image a second there); a plate drawn every
 * refresh of a 120 Hz screen (120 steps, `?draws=every`) keeps every second;
 * a 60 Hz screen every refresh; a 30 fps take every second image at sixty.
 *
 * Where a track cannot be asked (no `requestFrame`), the recorder records as
 * it did, `captureStream(fps)` with the gate held to every refresh.
 */

/** Of a take's frame interval, how much must pass before another image is kept: the draw gate's ceiling, 13.3 ms at sixty. */
export const TAKE_KEEP_SHARE = 0.8;

/** A take that is asked for its frames: `keep` asks for one (and paints the take's own canvas first, where it has one). */
export class TakeFrames {
  /** Images the plate drew while this take ran, and how many of them were kept. */
  offered = 0;
  kept = 0;
  lastKept = -Infinity;
  private readonly minGapMs: number;

  constructor(fps: number, private readonly keep: () => void) {
    this.minGapMs = (1000 / Math.max(1, fps)) * TAKE_KEEP_SHARE;
  }

  /** The plate drew an image at `now` (ms): kept, and asked for, if the take's frame interval allows. */
  offer(now: number): boolean {
    this.offered++;
    if (now - this.lastKept < this.minGapMs) return false;
    this.lastKept = now;
    this.kept++;
    try { this.keep(); } catch { /* the take ended mid-frame */ }
    return true;
  }
}

let take: TakeFrames | null = null;

/** The take that is asked per image while it runs; null when it ends. One take at a time (useRecorder holds one). */
export function holdTakeFrames(next: TakeFrames | null): void {
  take = next;
}

/** Whether a take is asking for its frames. */
export function takeFramesWanted(): boolean {
  return take !== null;
}

/** From the frame task, after the plate's draw (lib/frameTaps.ts). */
export function tapTakeFrame(now: number = performance.now()): void {
  take?.offer(now);
}

/**
 * Whether this browser's take can be asked for its frames: a canvas capture
 * track with `requestFrame`, in Chromium (the page in Chrome or Edge, the
 * Electron app, Chrome on Android; `navigator.userAgentData` is Chromium's
 * alone). Chromium's asked capture of a WebGPU canvas is what 47p-7c-2v's
 * harness ran on the Air, and of a 2D canvas the branch's own run (every
 * asked frame in the file, none between). WebKit's (Safari, the iPhone, the
 * native Mac app, whose take is a Gate A row that macshell plays back) has
 * never been run on the plate, so those record as they did until a Mac and
 * an iPhone read it (PLAN 47p-7c-2w-e-5b).
 */
export function canAskFrames(): boolean {
  const T = (globalThis as { CanvasCaptureMediaStreamTrack?: { prototype: object } }).CanvasCaptureMediaStreamTrack;
  const chromium = !!(globalThis as { navigator?: { userAgentData?: unknown } }).navigator?.userAgentData;
  return !!T && typeof (T.prototype as { requestFrame?: unknown }).requestFrame === 'function' && chromium;
}

/** What a take asks for its frames with: `inFrame` from the frame task (`TakeFrames.keep`), `offFrame` from a timer. */
export interface TakeAskers {
  inFrame: () => void;
  offFrame: () => void;
}

/**
 * The take's two askers (PLAN 19ak-62a). In the frame task, after the
 * plate's draw, either canvas is readable: the take's own copy is painted,
 * where it has one (the free site's marked video, a 9:16 clip), and the
 * track is asked. Off the frame task, the first frame and the two timers in
 * useRecorder, only a canvas of our own is readable: the plate's WebGPU
 * canvas asked from a timer is read on no draw, so it is left to the frame
 * task and nothing is asked.
 *
 * From 47p-7c-2w-e-5 (#1529) these were one function that returned before
 * asking the track whenever there was no copy. A landscape take of a paid
 * plate has none, so in Chromium (the Electron app's included) its track
 * was asked for no frame: the Mac's `moving` take was 0.1 s of 30 on every
 * run from 12-12 to 12-15. `npm run rungs` line 19ak-62a holds both cases.
 */
export function takeAskers(
  paint: (() => void) | null,
  track: { requestFrame?: () => void } | undefined,
  asked: boolean,
): TakeAskers {
  const inFrame = () => { paint?.(); if (asked) track?.requestFrame?.(); };
  return { inFrame, offFrame: () => { if (paint) inFrame(); } };
}

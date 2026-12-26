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
 * The take still keeps its frame rate. An image is kept when the take's next
 * mark is due, the marks one frame interval apart, and one that comes up to a
 * fifth of the interval early counts (`TAKE_KEEP_SHARE`, 3.3 ms at sixty): a
 * plate drawn once an image on a 120.5 Hz screen, 16.6 ms apart, keeps every
 * image, 60.25 a second, never one dropped for coming a hair early; a plate
 * drawn every refresh of a 120 Hz screen (120 steps, `?draws=every`) keeps
 * every second; a 60 Hz screen every refresh; a 30 fps take every second image
 * at sixty.
 *
 * Where the next mark goes (PLAN 50c-2o). The rule used to be "13.3 ms since
 * the last image kept", which remembers nothing: a 120 Hz screen whose plate
 * missed every third refresh drew eighty frames a second, 8.3 and then 16.7 ms
 * apart, and the take kept every other one, forty, where sixty fit; missing
 * two of four, thirty of the sixty drawn; a 75 Hz screen fifty of 75. Now an
 * image that comes late does not push the marks after it late: the next is an
 * interval after the mark it answered, so the frame after a late one is still
 * kept, and those three keep 60, 60 and 62 a second. Marks missed whole are
 * let go, so a stall is never made up for in a burst.
 *
 * Marks that ignore the frames altogether have a fault of their own, the one
 * the old rule was chosen to avoid. No screen refreshes at exactly the take's
 * rate, so on an even 119.5 Hz plate the marks slide through the frames, and
 * where they cross a refresh the take keeps two images one refresh apart, 49
 * times a minute, in motion that was perfectly even. So each mark also leans a
 * tenth of the way (`TAKE_FOLLOW`) toward the frame that answered it: enough
 * to follow a screen's drift, and every gap there is two refreshes again, but
 * too little for one late frame to cost the next its place. All the way is the
 * old rule. Measured over a minute at each (`npm run rungs`, 50c-2o).
 *
 * Where a track cannot be asked (no `requestFrame`), the recorder records as
 * it did, `captureStream(fps)` with the gate held to every refresh.
 *
 * The engine in a worker (PLAN 50c-2m). What was reported: with the engine in
 * its web worker (`?engine=worker`, the road to the Mac app's Metal plate),
 * every `npm run film -- --worker` take on the owner's MacBook Pro came out
 * "0.3 s of the 120 asked", all six looks, and a 30 s take on the Air held
 * 30.9 s of sound and one picture, against 1453 pictures with the engine on
 * the page. What was measured: the frame task is where a take is asked, and
 * with the engine in a worker the frame task runs in the worker, whose copy
 * of this module holds no take: the Record button held its take in the
 * page's copy. So the tap below offered every image to nothing, the track
 * was never asked, and the film was the one frame a new capture takes by
 * itself. `npm run workertake` counts it: before this, the page's take asked
 * for 6 of the 6 images drawn and the worker's for 0 of 6 (software WebGPU,
 * which draws a few images a minute).
 *
 * So a take's two halves are joined by two words of the worker's own lane
 * (engine/workerLane.ts). The page's worker plate registers a carrier here
 * (`carryTakeFrames`), and holding or ending a take tells it the take's
 * frame rate, which the plate posts as `take`. The worker holds a take of
 * its own at that rate whose `keep` posts `takeFrame`, and the page answers
 * each with `keepTakeFrame`, which asks the track (and paints the take's own
 * copy) without judging the rate a second time. The rate rule above runs
 * once, in the worker, on the clock of the images it judges: run on the page
 * it would judge when the messages arrived, which bunch whenever the page's
 * thread is busy, and it would drop images the worker drew on time.
 *
 * Why this and not the obvious thing, a worker's take recorded by the timer
 * (`captureStream(fps)`). That is the capture the top of this comment
 * removed: it reads the canvas on a timer that races the GPU queue, and it
 * needs the plate drawn every refresh, a hold (`holdEveryRefresh`) that the
 * page's gate cannot give a worker's.
 *
 * What an asked frame is on this road. The worker posts `takeFrame` from its
 * frame task, before the image it has just drawn is handed to the page's
 * canvas, so by the order the worker does them in the ask reaches the page
 * first and the next image the canvas shows is the one asked for. Where the
 * page's thread takes them the other way round the film holds the image
 * after it: one image late at most, two asks between two images are one
 * picture, and a take's last image can be the one lost. A take's own copy
 * (the free site's marked video, a 9:16 clip) is painted from the page's
 * canvas when the ask arrives, so it holds the image before: the same one
 * image, the other way.
 */

/**
 * How early an image may answer its mark: with this much of the frame interval
 * gone, 13.3 ms at sixty, the draw gate's ceiling. It is also the most a take
 * keeps on any even screen, its rate over this share: 75 a second at sixty.
 */
export const TAKE_KEEP_SHARE = 0.8;
/** How far each mark leans toward the late image that answered it: 0 is a clock deaf to the screen, 1 the time since the last image kept. */
const TAKE_FOLLOW = 0.1;

/** A take that is asked for its frames: `keep` asks for one (and paints the take's own canvas first, where it has one). */
export class TakeFrames {
  /** Images the plate drew while this take ran, and how many of them were kept. */
  offered = 0;
  kept = 0;
  /** When the next image is due (ms), on the clock `offer` is given. Before the first there is no mark, and any image will do. */
  private due = -Infinity;
  private readonly intervalMs: number;

  constructor(readonly fps: number, private readonly keep: () => void) {
    this.intervalMs = 1000 / Math.max(1, fps);
  }

  /** The plate drew an image at `now` (ms): kept, and asked for, if the take's next mark is due. */
  offer(now: number): boolean {
    this.offered++;
    const late = now - this.due;
    if (late < -this.intervalMs * (1 - TAKE_KEEP_SHARE)) return false;
    // The mark this image answers: the last one gone by, leaning a little toward the image; an
    // image that is early, or the first, is its own mark.
    const behind = late > 0 && Number.isFinite(late) ? late % this.intervalMs : 0;
    this.due = now - behind * (1 - TAKE_FOLLOW) + this.intervalMs;
    this.keepNow();
    return true;
  }

  /** Keep an image the rate rule has already passed: `offer`'s own, or one a worker's take judged where it was drawn (50c-2m). */
  keepNow(): void {
    this.kept++;
    try { this.keep(); } catch { /* the take ended mid-frame */ }
  }
}

let take: TakeFrames | null = null;

/**
 * The thread that draws the frames, when it is not this one (the page's
 * worker plate, 50c-2m): told a take's frame rate when one is held and null
 * when it ends. `told` is what it last heard, so the `holdTakeFrames(null)`
 * of every stop and every unmount is one word across the lane, not one each.
 */
let carrier: ((fps: number | null) => void) | null = null;
let told: number | null = null;

function tellCarrier(): void {
  const fps = take ? take.fps : null;
  if (!carrier || fps === told) return;
  told = fps;
  carrier(fps);
}

/** The take that is asked per image while it runs; null when it ends. One take at a time (useRecorder holds one). */
export function holdTakeFrames(next: TakeFrames | null): void {
  take = next;
  tellCarrier();
}

/**
 * Carry the take to the thread that draws the frames (50c-2m, the header's
 * last part). `tell` hears the frame rate of a take already running at once,
 * so a worker made in the middle of a take films from its first image, and
 * of every take held or ended after. Returns the call that ends the carrying,
 * which leaves a later carrier's alone: a plate that closes after its
 * successor opened must not take the successor's take away.
 */
export function carryTakeFrames(tell: (fps: number | null) => void): () => void {
  carrier = tell;
  told = null;
  tellCarrier();
  return () => {
    if (carrier !== tell) return;
    carrier = null;
    told = null;
  };
}

/** The thread that draws kept an image for the take (its `takeFrame`): ask for it here, where the track is. No take, no ask: a word that crossed a stop. */
export function keepTakeFrame(): void {
  take?.keepNow();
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

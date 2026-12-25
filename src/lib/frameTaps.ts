/**
 * The copies of the wall's canvas that are made inside the frame task.
 *
 * A presented WebGPU canvas read outside the task that drew it answers
 * black, not an error, so whatever wants the wall's picture on its own clock
 * takes a copy here, as the frame task draws it: the remote's Draw, a small
 * copy while a pad is asking (lib/padPicture.ts), and the Live Show, its
 * staging canvases while it is on air (lib/liveFrame.ts, 37x-4d-6, where a
 * stream read on its own clock was black on SwiftShader and on Metal), and a
 * TV at home, its stage while one is connected (lib/tvFeed.ts, PLAN 12-tv), and
 * NDI® Out in the Mac app, its stage while it is on (lib/ndiOut.ts, PLAN 13.3),
 * and the Record button's take, asked for a frame per image (lib/takeFrame.ts,
 * PLAN 47p-7c-2w-e-5). One
 * call from the frame loop, so a new copy is a line here and not in
 * LiquidVisualizer (19ai-10). Each tap is cheap when nobody is asking.
 *
 * With the engine in its worker (`?engine=worker`, PLAN 50d-5e-8) the frame
 * task runs in the worker, and there it finds the worker's own copies of
 * these modules, where nobody has ever asked: the sender, the encoder and the
 * port are all on the page. So the page tells the worker what is wanted
 * (`carryFrameCopies`), the worker says when it has drawn (`holdFrameCopies`),
 * and the page makes the copies it always made, off its own canvas. The two
 * halves are below; the take crosses by itself (lib/takeFrame.ts, 50c-2m).
 */
import { tapPadPicture, padPictureWanted } from './padPicture';
import { tapLiveFrame, listenLiveFrames, liveFrameSize, liveFrameWanted, type LiveFrameKind, type LiveFrameSize } from './liveFrame';
import { tapTvFeed, tvFeedWanted } from './tvFeed';
import { tapNdiFrame, ndiWanted } from './ndiOut';
import { tapTakeFrame } from './takeFrame';
import { everyRefreshHeld, holdEveryRefresh } from './drawGate';
import { holdSdr, sdrHeld } from './screenRange';

export function tapFrameCopies(canvas: HTMLCanvasElement, stackCanvas: HTMLCanvasElement | null = null): void {
  tapPadPicture(canvas);
  tapLiveFrame('plate', canvas);
  if (stackCanvas) tapLiveFrame('stack', stackCanvas);
  tapTvFeed(canvas);
  tapNdiFrame(canvas);
  tapTakeFrame();
  if (held) sayDrawn(held, stackCanvas);
}

/**
 * Whether a copy that leaves the machine is being taken: the Live Show, a TV,
 * NDI Out. An HDR screen's frame is finished in standard range while one is
 * (PLAN 52-3, lib/screenRange.ts), because the copy is 8-bit and the browser
 * clamps an extended canvas at white on the way into it. The pad's small
 * picture is left out: it is a controller's thumbnail, and a pad left
 * connected for a show would otherwise keep the wall SDR all night.
 */
export function frameCopiesWanted(): boolean {
  if (copyHeld('tv') || copyHeld('ndi')) return true;
  return liveFrameWanted('plate') || tvFeedWanted() || ndiWanted();
}

/** What the page is taking off the wall's canvas, for an engine that draws on another thread. Plain data: it crosses. */
export interface FrameCopyWants {
  /** A pad has asked for the plate's picture and its lease has not run out. */
  pad: boolean;
  /** The Live Show is on air, with the picture it takes and the size it asked for. */
  live: { kind: LiveFrameKind; size: LiveFrameSize | null } | null;
  /** A TV is connected. */
  tv: boolean;
  /** NDI Out is on. */
  ndi: boolean;
  /** A take that cannot ask for its frames holds the gate to every refresh (lib/drawGate.ts). */
  every: boolean;
  /** Something on the page copies the canvas, so an HDR frame is finished in standard range (lib/screenRange.ts). */
  sdr: boolean;
}

/** What the engine's thread says back when it has drawn: `stack` is the stream's own picture, where that is the one on air. */
export type SayFrameDrawn = (stack: ImageBitmap | null) => void;

/** What this thread's own modules want now, or null when nothing is. */
function wantsNow(): FrameCopyWants | null {
  const kind: LiveFrameKind | null = liveFrameWanted('plate') ? 'plate' : liveFrameWanted('stack') ? 'stack' : null;
  const w: FrameCopyWants = {
    pad: padPictureWanted(),
    live: kind && { kind, size: liveFrameSize(kind) },
    tv: tvFeedWanted(),
    ndi: ndiWanted(),
    every: everyRefreshHeld(),
    sdr: sdrHeld(),
  };
  return w.pad || w.live || w.tv || w.ndi || w.every || w.sdr ? w : null;
}

/**
 * How often the page looks at what is wanted. Looked at, not told: a pad's
 * wish is a lease that runs out with nobody calling anything, and the other
 * five are set in five modules, so a callback would be five more edges and
 * still miss the lease. Six reads of a boolean ten times a second cost
 * nothing measurable, and a stream, a TV or a pad that starts a tenth of a
 * second late has not been seen to start late by anyone.
 */
export const COPY_WANTS_MS = 100;

/**
 * The page's half: tell the engine's thread what is wanted, now and whenever
 * it changes. Answers its own undo, which stops the looking. Two carriers at
 * once (a worker being replaced) are each told, as each has its own engine.
 */
export function carryFrameCopies(tell: (wants: FrameCopyWants | null) => void): () => void {
  let told = 'null';
  const look = () => {
    const w = wantsNow();
    const key = JSON.stringify(w);
    if (key === told) return;
    told = key;
    tell(w);
  };
  look();
  const timer = setInterval(look, COPY_WANTS_MS);
  return () => clearInterval(timer);
}

/**
 * The page's answer to one drawn frame: the same taps, off the page's own
 * canvas. That canvas is the worker's placeholder, and a placeholder holds the
 * last frame the worker presented until the next one lands, so unlike the
 * page's own WebGPU canvas it can be read outside the frame task (measured for
 * the take, 50c-2m). It may hold the image before this one, never a black one:
 * one refresh late in a picture that is itself tens of milliseconds from a
 * screen. The stack is the exception. It is drawn on a canvas that is never
 * shown, so there is no placeholder to read, and its picture comes as a bitmap.
 */
export function keepFrameCopies(canvas: HTMLCanvasElement, stack: ImageBitmap | null): void {
  try {
    tapPadPicture(canvas);
    tapLiveFrame('plate', canvas);
    if (stack) tapLiveFrame('stack', stack);
    tapTvFeed(canvas);
    tapNdiFrame(canvas);
  } finally {
    stack?.close();
  }
}

/**
 * The most frames said and not yet answered. A page held up for a second
 * would otherwise come back to sixty of them, make sixty copies of the one
 * image its canvas holds, and be held up again; two lets the worker say one
 * while the page is still copying the last, so a page that keeps up misses
 * nothing.
 */
const SAID_MAX = 2;

let held: { wants: FrameCopyWants; say: SayFrameDrawn; said: number; unlisten: (() => void) | null } | null = null;

/**
 * The engine's half: what the page wants, held on the thread that draws, or
 * null for nothing. The Live Show, the gate and the screen's range are set in
 * this thread's own modules, so the code that asks them is asking what it
 * always asked. The pad and NDI are not: each has a second road that reads the
 * GPU itself (engine/frame/draw.ts) into a sender or a port this thread does
 * not have, and turning it on would read back frames for nobody.
 */
export function holdFrameCopies(wants: FrameCopyWants | null, say: SayFrameDrawn = () => {}): void {
  held?.unlisten?.();
  holdEveryRefresh('page', !!wants?.every);
  holdSdr('page', !!wants?.sdr);
  held = wants && {
    wants,
    say,
    // The unanswered count goes over with a change of wants: the page still owes those answers.
    said: held?.said ?? 0,
    unlisten: wants.live && listenLiveFrames(wants.live.kind, () => {}, wants.live.size),
  };
}

/** The page has made its copies of a frame said. */
export function frameCopied(): void {
  if (held && held.said > 0) held.said -= 1;
}

/** Whether the page holds this copy open, for the frame's own notes (`gpu.screenMask`) and its range. */
export function copyHeld(what: 'tv' | 'ndi'): boolean { return !!held?.wants[what]; }

/** From the frame task, after the draw. A gate or a range held with no copy to make (`every`, `sdr`) says nothing. */
function sayDrawn(h: NonNullable<typeof held>, stackCanvas: HTMLCanvasElement | OffscreenCanvas | null): void {
  const { pad, tv, ndi, live } = h.wants;
  const stacked = live?.kind === 'stack' && stackCanvas ? stackCanvas : null;
  if (!pad && !tv && !ndi && live?.kind !== 'plate' && !stacked) return;
  if (h.said >= SAID_MAX) return;
  try {
    // In a worker the projector's canvas is an OffscreenCanvas under the element's type (engine/workerGlobals.ts).
    const stack = stacked ? (stacked as OffscreenCanvas).transferToImageBitmap() : null;
    h.said += 1;
    h.say(stack);
  } catch { /* the next frame tries again */ }
}

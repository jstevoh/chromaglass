/**
 * NDI® Out from the show page (PLAN.md 13.3): the plate copied inside the
 * frame task and handed, as pixels, to the Mac app's NDI helper process.
 *
 * NDI® is a registered trademark of Vizrt NDI AB (https://ndi.video/).
 *
 * What was asked (the owner, 2026-11-29): "lets get the NDI output built and
 * put into Pro". NDI puts the plate on the venue's network as a source named
 * "ChromaGlass", which Resolume, VDMX, OBS, vMix and TouchDesigner list beside
 * their cameras. Only the Mac app can send it (a page cannot load NDI's
 * library), so on the website this file does nothing and says nothing.
 *
 * The frame's road (desktop/ndi.js has the whole of it):
 *
 *   1. On WebGPU, `grabNdiFrame`, from the engine's draw (engine/frame/
 *      draw.ts), at most `NDI_FPS` times a second and only while NDI Out is
 *      on: the frame the wall just got, sampled into a texture at the
 *      wall's own size (not the rung's, PLAN 13.3-8), no bigger than
 *      1920 x 1080 and copied into a buffer that maps when the GPU has
 *      done it (gpu/padGrab.ts, the pad picture's read; PLAN 13.3-9). The
 *      frame task never waits for the pixels.
 *   2. Otherwise (the WebGL engine, or a check that names the canvas's read),
 *      `tapNdiFrame`, from the frame task (lib/frameTaps.ts): the wall's
 *      canvas drawn into a stage of that size, then a VideoFrame of the stage
 *      and its `copyTo` into a buffer. A presented WebGPU canvas read outside
 *      that task answers black, the trap the Live Show met (lib/liveFrame.ts).
 *      This was the only road until 13.3-9, written as if Chromium read the
 *      GPU back on its own thread; measured, the readback of a GPU-backed
 *      frame is inside the call (501 of 507 ms a frame in the frame task on
 *      GitHub's Mac VM), which is why WebGPU no longer takes it.
 *      `getImageData` (`byPixels`) reads back there and then too.
 *   3. The buffer posted, copied, on the port the main process handed
 *      the page; the helper answers each frame with an ack. At most
 *      `NDI_IN_FLIGHT` frames (`NDI_GPU_IN_FLIGHT` read on the GPU) are in the post: a helper that falls behind
 *      (a slow compress) makes the page skip frames, counted, rather than
 *      queue seconds of them.
 *
 * Why 30 frames a second at no more than 1080p: 1920 x 1080 in BGRA is 8.3 MB
 * a frame, 249 MB a second at 30 between two processes, the most measured
 * here to hold beside a show; NDI's own compress at that size takes a few
 * milliseconds a frame on an M-series Mac. A receiver at 60 Hz shows each
 * frame twice, which a liquid's motion does not betray. Sixty, and the
 * colour conversion to NDI's native UYVY on the GPU (half the bytes), are
 * PLAN 13.3-1.
 *
 * Pro only: the main process's switch refuses below Pro (it holds the
 * licence), and `canUseProFeature()` here keeps the desk's and the phone's
 * button honest before they ask.
 */
import { canUseProFeature } from './tierGates';
import { wallPixelsOf } from './platform';

export const NDI_FPS = 30;
export const NDI_MAX_WIDTH = 1920;
export const NDI_MAX_HEIGHT = 1080;
export const NDI_IN_FLIGHT = 2;
export const NDI_LINK = 'https://ndi.video/';
export const NDI_TRADEMARK = 'NDI® is a registered trademark of Vizrt NDI AB';

/** The helper's state as desktop/ndi.js keeps it (`globalThis.__chromaglassNdi`). */
export interface NdiNativeState {
  on: boolean; loaded: boolean | null; from: string | null; version: string | null;
  serving: boolean; name: string | null; source: string | null;
  receivers: number; received?: number; sent: number; dropped: number; sendMs: number;
  width: number; height: number; format: string | null; fps: number; error: string | null;
}

/** What the desk, the phone and the remote show: on, sending, to how many, and why not. */
export interface NdiNow {
  /** The switch. */
  on: boolean;
  /** NDI's library loaded and a sender is up under `source`. */
  sending: boolean;
  /** The name receivers list, e.g. "STAGE-MAC (ChromaGlass)". */
  source: string | null;
  receivers: number;
  /** Frames the page could not hand over (the helper behind), since it was switched on. */
  skipped: number;
  /** The size and rate going out. */
  width: number; height: number; fps: number;
  /** Pro here: the switch can be pressed. */
  pro: boolean;
  /** Why it is not sending, in words, or null. */
  error: string | null;
}

interface NdiBridge {
  set: (on: boolean) => Promise<{ error: string | null; state: NdiNativeState }>;
  state: () => Promise<NdiNativeState>;
  onState: (fn: (s: NdiNativeState) => void) => () => void;
}

function bridge(): NdiBridge | null {
  if (typeof window === 'undefined') return null;
  const n = (window as unknown as { __CHROMAGLASS_NATIVE__?: { shell?: string; ndi?: NdiBridge } }).__CHROMAGLASS_NATIVE__;
  return n?.shell === 'desktop' && n.ndi && typeof n.ndi.set === 'function' ? n.ndi : null;
}

let native: NdiNativeState | null = null;
let port: MessagePort | null = null;
let inFlight = 0;
let skipped = 0;
/** When the next frame is due, on NDI's own 30-a-second clock (see tapNdiFrame). */
let nextDue = -Infinity;
let stage: HTMLCanvasElement | null = null;
let stageCtx: CanvasRenderingContext2D | null = null;
let now: NdiNow | null = null;
const listeners = new Set<() => void>();

function publish(): void {
  const next: NdiNow | null = native ? {
    on: native.on, sending: native.serving, source: native.source ?? native.name, receivers: native.receivers,
    skipped: skipped + native.dropped, width: native.width, height: native.height, fps: native.fps,
    pro: canUseProFeature(), error: native.error,
  } : null;
  if (JSON.stringify(next) === JSON.stringify(now)) return;
  now = next;
  for (const l of listeners) l();
}

let wired = false;
function wire(): void {
  if (wired) return;
  const b = bridge();
  if (!b) return;
  wired = true;
  b.onState((s) => { native = s; if (!s.on) dropPort(); publish(); });
  void b.state().then((s) => { native = s; publish(); }).catch(() => { /* an older app: no NDI */ });
  window.addEventListener('message', (e) => {
    if (e.source !== window || e.origin !== window.location.origin) return;
    const tag = (e.data as { chromaglassNdi?: string } | null)?.chromaglassNdi;
    if (tag === 'port' && e.ports[0]) takePort(e.ports[0]);
    else if (tag === 'closed') dropPort();
  });
}

function takePort(p: MessagePort): void {
  dropPort();
  port = p;
  inFlight = 0;
  skipped = 0;
  p.onmessage = (e) => { if ((e.data as { type?: string })?.type === 'ack') inFlight = Math.max(0, inFlight - 1); };
  p.start();
  posted = 0;
  readMs = 0;
  offered = 0;
  firstMs = 0;
  tapMs = 0;
  lastPath = null;
}

function dropPort(): void {
  if (port) { try { port.close(); } catch { /* gone */ } }
  port = null;
  inFlight = 0;
}

if (typeof window !== 'undefined') {
  wire();
  if (bridge()) window.__cgNdi = (prefer) => {
    if (prefer) { byGpu = prefer === 'gpu'; byPixels = prefer === 'pixels'; }
    const r1 = (v: number) => Math.round(v * 10) / 10;
    return { path: lastPath, readMs: r1(readMs), firstMs: r1(firstMs), tapMs: r1(tapMs), offered, posted, skipped };
  };
}

/** NDI's state for the desk and the phone, or null where there is no NDI (the website, an older app). */
export function ndiNow(): NdiNow | null { return now; }
export function subscribeNdi(fn: () => void): () => void { listeners.add(fn); return () => { listeners.delete(fn); }; }

/** Switch NDI Out; settles with null, or why not in words (below Pro, NDI missing). */
export async function setNdiOut(on: boolean): Promise<string | null> {
  const b = bridge();
  if (!b) return 'NDI Out is in the Mac app';
  if (on && !canUseProFeature()) return 'NDI Out is part of ChromaGlass Pro';
  const r = await b.set(on);
  native = r.state;
  publish();
  return r.error;
}

/** The stage's size: the wall's own (`wallPixelsOf`), fitted inside 1920 x 1080, even on both sides (NDI's 4:2:2 wants an even width). */
export function ndiStageSize(width: number, height: number): { width: number; height: number } {
  const k = Math.min(1, NDI_MAX_WIDTH / width, NDI_MAX_HEIGHT / height);
  const even = (n: number) => Math.max(2, Math.round((n * k) / 2) * 2);
  return { width: even(width), height: even(height) };
}

type Rgb8 = 'BGRA' | 'BGRX' | 'RGBA' | 'RGBX';
const RGB8 = new Set<string>(['BGRA', 'BGRX', 'RGBA', 'RGBX']);

/** Set once VideoFrame's copy has failed here: the stage is read by getImageData instead. */
let byPixels = false;
let stageByPixels = false;
/** Frames posted since the port came, and the mean time from the tap to the post (an average over the last ~10). */
let posted = 0;
let readMs = 0;
/**
 * What the check needs to tell a slow read from a slow plate (PLAN 13.3-9):
 * the frames the frame task offered while the port was up (`offered`), the
 * first read's own time (`firstMs`, which the running mean above starts
 * from and so leans on for its first ten frames), and the mean time spent
 * inside `tapNdiFrame` itself, in the frame task (`tapMs`): the stage's blit,
 * the VideoFrame and the start of its copy. A read that is async in name but
 * holds the frame task shows here and not in `readMs`.
 */
let offered = 0;
let firstMs = 0;
let tapMs = 0;
const timed = (t0: number) => { const ms = performance.now() - t0; if (!posted) firstMs = ms; readMs = readMs ? readMs * 0.9 + ms * 0.1 : ms; posted += 1; };
const held = (t0: number) => { const ms = performance.now() - t0; tapMs = tapMs ? tapMs * 0.9 + ms * 0.1 : ms; };

function post(p: MessagePort, msg: { width: number; height: number; stride: number; format: Rgb8; fps: number; data: ArrayBuffer }): void {
  // Copied, never transferred. The port's other end is the helper, a Node
  // utility process, and Electron (44) delivers a message whose transfer list
  // holds an ArrayBuffer there as null: no throw here, no error there, just
  // every frame dropped (measured: the packed app on GitHub's Mac, "the helper
  // took 42 frames from the page, sent 0, dropped 42"; and a bare Electron
  // page -> MessageChannelMain -> utilityProcess, where the transferred
  // buffer's message arrived null and a copied one as a 16-byte ArrayBuffer).
  // The bytes cross processes either way, so a copy costs one memcpy of the
  // stage in this process and nothing the transfer would have saved.
  p.postMessage(msg);
}

function sendPixels(p: MessagePort, width: number, height: number, t0: number): void {
  if (!stageCtx) return;
  const img = stageCtx.getImageData(0, 0, width, height);
  inFlight += 1;
  post(p, { width, height, stride: width * 4, format: 'RGBA', fps: NDI_FPS, data: img.data.buffer as ArrayBuffer });
  lastPath = 'pixels';
  timed(t0);
}

/** Whether NDI Out is on now (frameTaps.frameCopiesWanted). */
export function ndiWanted(): boolean { return port !== null; }
/**
 * Whether a frame is due at `t`, and the clock moved on if it is.
 *
 * Due on a 30-a-second clock, not "33 ms since the last one". With a minimum
 * gap, a plate drawing about 48 frames a second (20.8 ms a frame) sends
 * every second frame, 41.6 ms apart: 24 a second, which is what the owner's
 * Air measured at 2940 x 1846 (its plate's rate there inferred from that). On
 * a clock, a frame is sent when the next one falls due, so the gaps alternate
 * one and two of the plate's frames and average 30. Half a plate frame early
 * is on time (a 60 Hz plate lands 16.7 ms apart), and a clock that fell more
 * than two frames behind (a stall, a hidden window) starts again from now
 * rather than sending a burst to catch up.
 */
function isDue(t: number): boolean {
  return t >= nextDue - 8;
}
function advanceDue(t: number): void {
  const period = 1000 / NDI_FPS;
  nextDue = t - nextDue > 2 * period ? t + period : nextDue + period;
}

/** A read of the frame on the GPU at `w` x `h`: RGBA or `{ pixels, format }` rows from the top, packed; null when it cannot be had this frame. */
export type NdiGrab = (w: number, h: number) => Promise<Uint8ClampedArray | { pixels: Uint8ClampedArray; format: 'RGBX' | 'BGRX' } | null> | null;

/**
 * The most frames read on the GPU and not yet acknowledged by the helper.
 * The read lands when the GPU reaches it, behind whatever the plate has
 * queued: a frame or two on the owner's Mac, and on a starved GPU or 4K
 * projector 107–135 ms+ (3.2–4 frames at 30 Hz before helper ack, matching
 * the pad's eight slots in lib/padPicture.ts). At four, a 30 Hz plate skips
 * every fifth frame (22/s on cg-lab); eight accommodates readback jitter
 * without skipping, and GPU slots are only allocated on demand and freed
 * when NDI stops.
 */
export const NDI_GPU_IN_FLIGHT = 8;

/** When the engine last read the frame on the GPU: the frame task's canvas tap then leaves it alone. */
let grabbedAt = -Infinity;
/** False only while a check asks for the canvas's reads by name (`__cgNdi('frame' | 'pixels')`). */
let byGpu = true;
/** The road the last frame posted took: 'gpu', 'frame' (a VideoFrame's copy) or 'pixels' (getImageData). */
let lastPath: 'gpu' | 'frame' | 'pixels' | null = null;

/**
 * The WebGPU engine's frame, read on the GPU (PLAN 13.3-9): called from the
 * engine's draw (engine/frame/draw.ts) with the frame the wall just got,
 * while NDI Out is on. Nothing here waits for the GPU: the pass and the copy
 * are queued behind the frame, and the pixels are posted when the buffer
 * maps. Never throws into the frame.
 *
 * Why not the canvas's VideoFrame any more. Its `copyTo` reads a GPU-backed
 * frame back inside the call that starts it: on GitHub's Mac VM 501 of its
 * 507 ms a frame were spent in the frame task, and the plate fell from 17.1
 * frames a second with NDI off to 2.6 with it on, so NDI sent 2 a second
 * (#1172's first run; 0 to 2.3 on six PRs before it). The owner's Air paid
 * the same toll at its own speed: 17 to 24 a second against NDI's 30.
 */
export function grabNdiFrame(grab: NdiGrab, canvas: HTMLCanvasElement, painted = true): void {
  const p = port;
  if (!p || !byGpu) return;
  try {
    const t = performance.now();
    // An unpainted stage frame is only an empty clear during startup or a solver swap: skip sending it as black while keeping the GPU road current so the canvas tap does not read it either.
    if (!painted) { grabbedAt = t; return; }
    // `grabbedAt` is set only while this road is working (a frame not due,
    // the post full, or a read queued), never when the read could not be
    // had (no pipeline, no slot, a throw): then the canvas's read takes over
    // a second later rather than NDI sending nothing.
    offered += 1;
    if (!isDue(t)) { grabbedAt = t; return; }
    if (inFlight >= NDI_GPU_IN_FLIGHT) { grabbedAt = t; skipped += 1; return; }
    // The wall's own size, not the frame's (the governor's rung), as the
    // canvas's road below does (PLAN 13.3-8): the pass samples a lower rung
    // up into it, bilinear, as the wall shows it.
    const wall = wallPixelsOf(canvas) ?? { width: canvas.width, height: canvas.height };
    const { width, height } = ndiStageSize(wall.width, wall.height);
    const read = grab(width, height);
    held(t);
    if (!read) { skipped += 1; return; }
    advanceDue(t);
    grabbedAt = t;
    inFlight += 1;
    read.then((res) => {
      if (port !== p || !res) { inFlight = Math.max(0, inFlight - 1); if (!res) skipped += 1; return; }
      const pixels = res instanceof Uint8ClampedArray ? res : res.pixels;
      const format = res instanceof Uint8ClampedArray ? 'RGBX' : res.format;
      post(p, { width, height, stride: width * 4, format, fps: NDI_FPS, data: pixels.buffer as ArrayBuffer });
      lastPath = 'gpu';
      timed(t);
    }, () => { inFlight = Math.max(0, inFlight - 1); skipped += 1; });
  } catch {
    // A device lost under the pass: the next frame tries again, or the canvas's read takes over a second later.
  }
}

/** Called by the frame task with the wall's canvas it just drew. Cheap when NDI is off; never throws into the frame. */
export function tapNdiFrame(canvas: HTMLCanvasElement): void {
  const p = port;
  if (!p || typeof VideoFrame === 'undefined') return;
  const t = performance.now();
  // The engine read this frame on the GPU (above); the canvas's read is the
  // WebGL engine's, and the one a check names.
  if (byGpu && t - grabbedAt < 1000) return;
  offered += 1;
  if (!isDue(t)) return;
  if (inFlight >= NDI_IN_FLIGHT) { skipped += 1; return; }
  try {
    // The wall's own size, not the canvas's. The canvas is the governor's: a
    // lower rung shrinks it (GitHub's Mac VM drew 768 x 576 in a 1024 x 768
    // window and NDI sent that, PLAN 13.3-8), and a receiver would see the
    // source change resolution mid-show, which a vision mixer or a Resolume
    // layer takes as a new input. The wall's size moves only when the wall
    // does (a window resized, a projector attached), and drawImage below
    // draws a lower rung up into it as the wall itself shows it.
    const wall = wallPixelsOf(canvas) ?? { width: canvas.width, height: canvas.height };
    const { width, height } = ndiStageSize(wall.width, wall.height);
    // A stage read by pixels is made for it (willReadFrequently: kept in memory,
    // so getImageData is a copy and not a read back from the GPU each time).
    if (!stage || stageByPixels !== byPixels) {
      stage = document.createElement('canvas');
      stageCtx = stage.getContext('2d', { alpha: false, willReadFrequently: byPixels });
      stageByPixels = byPixels;
    }
    if (!stageCtx) return;
    if (stage.width !== width || stage.height !== height) { stage.width = width; stage.height = height; }
    stageCtx.drawImage(canvas, 0, 0, width, height);
    if (byPixels) { advanceDue(t); sendPixels(p, width, height, t); held(t); return; }
    const frame = new VideoFrame(stage, { timestamp: Math.round(t * 1000) });
    const native = frame.format && RGB8.has(frame.format) ? frame.format as Rgb8 : null;
    const format: Rgb8 = native ?? 'BGRA';
    const opts = native ? undefined : { format: 'BGRA' as VideoPixelFormat };
    let buf: ArrayBuffer;
    try { buf = new ArrayBuffer(frame.allocationSize(opts)); } catch { frame.close(); throw new Error('no RGB layout'); }
    advanceDue(t);
    inFlight += 1;
    void frame.copyTo(buf, opts).then((layout) => {
      frame.close();
      if (port !== p) { inFlight = Math.max(0, inFlight - 1); return; }
      post(p, { width, height, stride: layout[0]?.stride ?? width * 4, format, fps: NDI_FPS, data: buf });
      lastPath = 'frame';
      timed(t);
    }).catch(() => {
      // A Chromium that will not convert this frame to an RGB layout (a canvas
      // frame whose own format is null or NV12, and no BGRA conversion) says
      // so here, every frame. Then the stage is read by pixels from now on:
      // the same picture, the same stage, a synchronous read instead.
      frame.close();
      inFlight = Math.max(0, inFlight - 1);
      skipped += 1;
      byPixels = true;
    });
    held(t);
  } catch {
    // The same refusal, said at once (no VideoFrame from a canvas, or no size
    // for an RGB layout): read by pixels from the next frame on.
    skipped += 1;
    byPixels = true;
  }
}

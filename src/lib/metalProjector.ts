/**
 * The projector drawn by Metal, from the show page (PLAN.md 13-native-1b).
 *
 * In the native Mac app (mac/) the View menu has "Projector Drawn by Metal". With
 * it on, Send to wall opens a window of the app's own on the projector screen,
 * where Metal presents the show's frames, enlarged by MetalFX, on that screen's
 * own display link (mac/Sources/ChromaGlassNative/MetalProjector.swift). With it
 * off, and everywhere else (the website, the Electron app, a phone's browser),
 * the projector is the web-view window it has always been and this file does
 * nothing.
 *
 * Why the page has to send the frames. The system's web engine draws the plate
 * in its own GPU process and hands no surface out of the page; there is nothing
 * the app could open. So the page copies what it drew:
 *
 *   1. `tap`, the projector's `__chromaglassMirror`, is called by the frame task
 *      with the canvas it just drew (LiquidVisualizer, "The projector window, in
 *      this task"). In that task the canvas's current texture is still the
 *      frame's, so a copy on the GPU into a buffer the CPU can map reads the
 *      finished picture (the canvas is made with COPY_SRC for this, gpu/stage.ts).
 *   2. `mapAsync` settles when the GPU has done that copy, later, off the frame.
 *      The bytes are copied out once, behind a 32-byte header, and the buffer
 *      goes back to the pool.
 *   3. POSTed to `cgframe://frame/projector`, the app's own URL scheme
 *      (FrameDoor.swift). The app answers once the frame is on the wall, so a
 *      request still pending is this side's signal to hold the next one.
 *
 * The newest frame wins, everywhere. Six buffers go round (one is mapped while
 * others are still being copied into on a busy GPU); a frame drawn with none
 * free is not copied. A frame mapped while a send is pending waits, as the
 * newest; an older one still waiting is let go. So the wall never builds a queue
 * that would become lateness. These are the rules round 2 of the measurement ran
 * with (the Air, 2026-11-28, ~/cg-scratch/native-projector/RESULTS.md): at 60
 * frames a second every frame arrived and the show lost none.
 *
 * When the show is held up by its own GPU work, though, each map waits for that
 * work, and the wall got 11 to 14 frames a second at 26. So this side counts
 * frames drawn against frames sent, and when fewer than three in five reached
 * the wall for ten seconds it says so once, in words, with the way back to the
 * web-view projector. It does not switch on its own: the choice is the
 * performer's, and a projector that changes kind mid-song is worse than one
 * that is late.
 *
 * What was tried first and failed: a WebSocket to a listener in the app (works,
 * at three to five times the cost); `new VideoFrame(canvas)` and `copyTo` as
 * the read, which held the frame task 13 ms a frame (the show fell to 57.7).
 */

import { standbyOn, subscribeStandby } from './liveStandby';
import { encodeBgraCopy } from './metalBgra';
import { wallWanted, type WallKind } from './wallKind';

export const METAL_POOL = 6;
export const METAL_HEADER = 32;
/** "CGF1", little endian: the first word of every frame (MetalProjector.swift reads it). */
export const METAL_MAGIC = 0x31464743;
export const METAL_ROUTE = 'cgframe://frame/projector';
/** Behind: fewer than this share of the frames drawn reached the wall, two windows of `METAL_WINDOW_MS` running. */
export const METAL_BEHIND = 0.6;
export const METAL_WINDOW_MS = 5000;

/** What the app says about its Metal projector. */
export interface MetalProjectorState {
  available: boolean;
  chosen: boolean;
  open: boolean;
  /** The size it asks the page to draw at, when open. */
  width?: number;
  height?: number;
  /** Whether it covers a projector screen (true) or is a window on this one. */
  fills?: boolean;
  /**
   * The Metal plate's own frames feed it (PLAN 13-native-1h, lib/wallKind.ts):
   * with no projector open, that the plate can; with one open, that it does.
   */
  byPlate?: boolean;
  /**
   * The ray tracer drawing this projector in the plate's place (PLAN 52-13d,
   * src/engine/frame/rays.ts): the tier and lamp the app holds, whether it is
   * drawing, and in words why not when it was asked and is not.
   */
  rays?: { tier: string; lamp: string; drawing: boolean; reason?: string };
  /**
   * The stand-by card over an open wall (PLAN 54r-0c-2, mac/ WallCard.swift):
   * asked for, on the glass with a picture in it, where its clip is, and in
   * words why not. An app from before it says nothing.
   */
  standby?: { on: boolean; showing: boolean; seconds?: number; reason?: string };
}

interface MetalBridge {
  state: () => Promise<MetalProjectorState>;
  open: () => Promise<MetalProjectorState>;
  close: () => Promise<MetalProjectorState>;
  choose: (on: boolean) => Promise<MetalProjectorState>;
  stats: (reset?: boolean) => Promise<unknown>;
  /** The rays' tier ('off' lets the plate's frames through again) and lamp; an app from before 52-13d has no such member. */
  rays?: (tier: string, lamp: string) => Promise<MetalProjectorState>;
  /** The stand-by card over the wall; an app from before 54r-0c-2 has no such member. */
  standby?: (on: boolean) => Promise<MetalProjectorState>;
  onChange: (fn: (s: MetalProjectorState) => void) => () => void;
}

function bridge(): MetalBridge | null {
  if (typeof window === 'undefined') return null;
  const n = (window as unknown as { __CHROMAGLASS_NATIVE__?: { metalProjector?: MetalBridge } }).__CHROMAGLASS_NATIVE__;
  return n?.metalProjector && typeof n.metalProjector.open === 'function' ? n.metalProjector : null;
}

/** What this side counts, for the check (`window.__cgMetalProjector`). */
export interface MetalTapStats {
  drawn: number; sent: number; noBuffer: number; superseded: number; errors: number;
  /** Mean ms from the copy's submit to its map, and of the send itself. */
  mapMs: number; sendMs: number;
  /** `format` is what goes to the wall (BGRA); `canvasFormat` the canvas's own, and `converted` the frames drawn into BGRA from it first (13-native-1f). */
  size: string; format: string | null; canvasFormat: string | null; converted: number; behind: boolean;
}

let state: MetalProjectorState = { available: false, chosen: false, open: false };
/** The app's word that the window went, for the stand-in wall's `closed`. */
let open = false;
let wired = false;
const listeners = new Set<(s: MetalProjectorState) => void>();

function take(s: MetalProjectorState | null | undefined): void {
  if (!s) return;
  state = s;
  if (!s.open && open) { open = false; raysAsked = ''; unhook(); }
  for (const l of listeners) l(s);
}

function wire(): void {
  if (wired) return;
  const b = bridge();
  if (!b) return;
  wired = true;
  b.onChange(take);
  subscribeStandby(sendStandby);
  void b.state().then(take).catch(() => { /* an older app: no Metal projector */ });
}

/**
 * Put the stand-by card over the Metal wall, or take it off (PLAN 54r-0c-2).
 * There is no page in that window to hear the message a web wall hears
 * (useCastFeed.ts), so the app plays the clip. Called on every press, and as a
 * wall opens: one sent out with Stand by already pressed would otherwise show
 * the plate to a room that was promised the card.
 */
function sendStandby(): void {
  const b = bridge();
  if (!open || !b?.standby) return;
  void b.standby(standbyOn()).then(take).catch(() => { /* the app is going */ });
}

/** True when Send to wall should open the projector drawn by Metal. */
export function metalProjectorChosen(): boolean { return wallWanted(state) !== 'web'; }
export function metalProjectorState(): MetalProjectorState { return state; }
/**
 * True in a Mac app that can draw the projector by rays (it has the bridge's
 * `rays`). The desk shows the Rays controls only here: the owner, 2026-11-29,
 * "Let's continue developing the ray tracing before releasing it", so the
 * website, the downloadable app and the phone do not offer a control that
 * cannot draw there (PLAN 52-13v).
 */
export function metalRaysAvailable(): boolean { return typeof bridge()?.rays === 'function'; }
/** True while the app draws the open projector by rays, so the plate's own frames are not sent to it. */
export function metalRaysDrawing(): boolean { return open && !!state.rays?.drawing; }

let raysAsked = '';
/**
 * Tell the app the rays' tier and lamp, on the frames they change (and again
 * when the projector opens anew): one bridge call, whose answer is the state.
 * A no-op where there is no Metal projector open, or an app with no rays.
 */
export function askMetalRays(tier: string, lamp: string): void {
  const key = open ? `${tier}/${lamp}` : '';
  if (key === raysAsked) return;
  raysAsked = key;
  const b = bridge();
  if (!open || !b?.rays) return;
  void b.rays(tier, lamp).then(take).catch(() => { /* the app is going */ });
}
export function subscribeMetalProjector(fn: (s: MetalProjectorState) => void): () => void {
  listeners.add(fn);
  return () => { listeners.delete(fn); };
}

/*
  The device the canvas was configured with. A GPUCanvasContext does not carry
  its device as a property; `getConfiguration()` gives it back where the engine
  has that call, and otherwise `configure` is watched, from before the show
  configures its canvas (this module loads with the app, before the first
  render), and only in the app that has a Metal projector at all.
*/
const configured = new WeakMap<GPUCanvasContext, { device: GPUDevice; format: GPUTextureFormat }>();
function watchConfigure(): void {
  if (typeof GPUCanvasContext === 'undefined') return;
  const proto = GPUCanvasContext.prototype as GPUCanvasContext & { __cgWatched?: boolean };
  if (proto.__cgWatched) return;
  const configure = proto.configure;
  proto.configure = function (this: GPUCanvasContext, desc: GPUCanvasConfiguration) {
    if (desc?.device) configured.set(this, { device: desc.device, format: desc.format });
    return configure.call(this, desc);
  };
  Object.defineProperty(proto, '__cgWatched', { value: true });
}

function deviceOf(ctx: GPUCanvasContext): { device: GPUDevice; format: GPUTextureFormat } | null {
  const asked = (ctx as GPUCanvasContext & { getConfiguration?: () => GPUCanvasConfiguration | null }).getConfiguration?.();
  if (asked?.device) return { device: asked.device, format: asked.format };
  return configured.get(ctx) ?? null;
}

interface Slot { buffer: GPUBuffer; busy: boolean; t: number }

let pool: Slot[] = [];
let poolKey = '';
/** The device the pool's buffers belong to: a device lost and made again comes back at the same size, and its old buffers are dead. */
let poolDevice: GPUDevice | null = null;
let seq = 0;
let pending = false;
let waiting: Uint8Array | null = null;
let tapStats = freshStats();
let onTrouble: ((message: string) => void) | null = null;
let windowAt = 0;
let windowDrawn = 0;
let windowSent = 0;
let behindWindows = 0;
let said = false;

function freshStats(): MetalTapStats & { mapSum: number; sendSum: number; mapped: number } {
  return { drawn: 0, sent: 0, noBuffer: 0, superseded: 0, errors: 0, mapMs: 0, sendMs: 0, size: '', format: null, canvasFormat: null, converted: 0, behind: false, mapSum: 0, sendSum: 0, mapped: 0 };
}

function slotFor(device: GPUDevice, w: number, h: number, bytesPerRow: number): Slot | null {
  const key = `${w}x${h}`;
  if (key !== poolKey || device !== poolDevice) {
    for (const s of pool) { try { s.buffer.destroy(); } catch { /* gone */ } }
    pool = [];
    poolKey = key;
    poolDevice = device;
    for (let i = 0; i < METAL_POOL; i++) {
      pool.push({ buffer: device.createBuffer({ size: bytesPerRow * h, usage: GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST }), busy: false, t: 0 });
    }
  }
  return pool.find((s) => !s.busy) ?? null;
}

function send(body: Uint8Array): void {
  const t = performance.now();
  new DataView(body.buffer, body.byteOffset, METAL_HEADER).setFloat64(24, performance.timeOrigin + t, true);
  pending = true;
  // Not copied again: the bytes were copied out of the mapped buffer into this
  // array for this one request, and nothing else holds it.
  fetch(METAL_ROUTE, { method: 'POST', body: body as unknown as BodyInit, mode: 'no-cors', cache: 'no-store' })
    // Answered is counted as sent. A no-cors answer hides its status, so a frame the
    // app turned away (all four of the wall's surfaces still busy, counted there as
    // `refused`) counts here too: the warning below can read a stalled wall as one
    // keeping up. `npm run macshell` holds the page's count to the app's own.
    .then(() => { tapStats.sent += 1; windowSent += 1; tapStats.sendSum += performance.now() - t; })
    .catch(() => { tapStats.errors += 1; })
    .finally(() => {
      pending = false;
      const next = waiting;
      waiting = null;
      if (next && open) send(next);
    });
}

function deliver(body: Uint8Array): void {
  if (!open) return;
  if (!pending) { send(body); return; }
  if (waiting) tapStats.superseded += 1;
  waiting = body;
}

/** Fewer than three in five frames reaching the wall, two windows running: said once. */
function judge(now: number): void {
  if (!windowAt) { windowAt = now; return; }
  if (now - windowAt < METAL_WINDOW_MS) return;
  const share = windowDrawn > 0 ? windowSent / windowDrawn : 1;
  behindWindows = share < METAL_BEHIND ? behindWindows + 1 : 0;
  tapStats.behind = behindWindows >= 2;
  if (tapStats.behind && !said) {
    said = true;
    onTrouble?.(`The Metal projector is behind the show (${windowSent} of ${windowDrawn} frames reached it). View → Projector Drawn by Metal off draws the wall in a web view, which keeps up better while the GPU is this busy.`);
  }
  windowAt = now;
  windowDrawn = 0;
  windowSent = 0;
}

/** The projector's `__chromaglassMirror`: called by the frame task with the canvas it just drew. Never throws into the frame. */
function tap(canvas: HTMLCanvasElement): void {
  // The rays draw this projector from the fields (src/engine/frame/rays.ts): the plate's picture is not wanted, nor its read.
  if (!open || state.rays?.drawing) return;
  const now = performance.now();
  tapStats.drawn += 1;
  windowDrawn += 1;
  judge(now);
  try {
    const ctx = canvas.getContext('webgpu') as GPUCanvasContext | null;
    const gpu = ctx ? deviceOf(ctx) : null;
    if (!ctx || !gpu) { tapStats.errors += 1; return; }
    tapStats.canvasFormat = gpu.format;
    // The wall takes BGRA, which is what a Mac's 8-bit canvas is (getPreferredCanvasFormat).
    // A canvas in another format (half floats on a screen with headroom, PLAN 52-3,
    // held to standard range while the wall is open) is drawn into BGRA first, the
    // same clamp at white an 8-bit canvas makes (metalBgra.ts has the why: until
    // 13-native-1f this refused every half-float frame and the wall stayed empty).
    const canvasTexture = ctx.getCurrentTexture();
    const w = canvasTexture.width, h = canvasTexture.height;
    const bytesPerRow = Math.ceil((w * 4) / 256) * 256;
    const slot = slotFor(gpu.device, w, h, bytesPerRow);
    if (!slot) { tapStats.noBuffer += 1; return; }
    slot.busy = true;
    slot.t = now;
    tapStats.size = `${w}x${h}`;
    const enc = gpu.device.createCommandEncoder();
    const texture = gpu.format === 'bgra8unorm' ? canvasTexture : encodeBgraCopy(gpu.device, enc, canvasTexture);
    if (texture !== canvasTexture) tapStats.converted += 1;
    tapStats.format = 'bgra8unorm';
    enc.copyTextureToBuffer({ texture }, { buffer: slot.buffer, bytesPerRow, rowsPerImage: h }, { width: w, height: h });
    gpu.device.queue.submit([enc.finish()]);
    const frame = ++seq;
    const key = poolKey;
    slot.buffer.mapAsync(GPUMapMode.READ).then(() => {
      if (poolKey !== key) return; // the pool was remade at another size; this buffer is gone
      tapStats.mapSum += performance.now() - slot.t;
      tapStats.mapped += 1;
      const body = new Uint8Array(METAL_HEADER + bytesPerRow * h);
      body.set(new Uint8Array(slot.buffer.getMappedRange()), METAL_HEADER);
      slot.buffer.unmap();
      slot.busy = false;
      const head = new DataView(body.buffer, 0, METAL_HEADER);
      head.setUint32(0, METAL_MAGIC, true);
      head.setUint32(4, frame, true);
      head.setUint32(8, w, true);
      head.setUint32(12, h, true);
      head.setUint32(16, bytesPerRow, true);
      head.setUint32(20, 0, true);
      deliver(body);
    }).catch(() => { tapStats.errors += 1; slot.busy = false; });
  } catch {
    tapStats.errors += 1;
  }
}

type MirrorHost = Window & { __chromaglassMirror?: (canvas: HTMLCanvasElement) => void };

function unhook(): void {
  // A wall opened again asks for the rays again, whoever closed the last one.
  raysAsked = '';
  const w = window as MirrorHost;
  if (w.__chromaglassMirror === tap) delete w.__chromaglassMirror;
  waiting = null;
  for (const s of pool) { try { s.buffer.destroy(); } catch { /* gone */ } }
  pool = [];
  poolKey = '';
  poolDevice = null;
}

/**
 * Open the projector drawn by Metal. Settles with what `useCastSender` holds in
 * place of a window (it reads `closed`, calls `close` and `focus`, and asks the
 * document whether it fills its screen) and the size to draw at, or null when
 * the app could not (no Metal, no screen), and the web-view projector opens.
 *
 * A wall the Metal plate feeds (`byPlate`, PLAN 13-native-1h) has no tap: the
 * app hands it the plate's surfaces, and the page's part is to hold the
 * stand-in, so Send to wall, End and the chips work as they do for any wall,
 * and to pass on the size to draw at. That size is the wall's every pixel
 * (13-native-1h-2: with none, the plate drew at its box in the laptop's window
 * and a 4K wall showed it enlarged 2.9 times), and it reaches the plate as
 * any stage does, through `setStage`.
 */
export async function openMetalProjector(trouble: (message: string) => void): Promise<{ wall: Window; stage: { width: number; height: number } } | null> {
  const b = bridge();
  if (!b) return null;
  let s: MetalProjectorState;
  try { s = await b.open(); } catch { return null; }
  if (!s?.open || !s.width || !s.height) { take(s); return null; }
  // The page asked for this wall because the app said the plate would feed it,
  // and the app's answer says it will not (the wall's layer refused the plate's
  // format) with the menu's tick off. The wall the state now calls for is the
  // web view's, so this one is closed again and the caller opens that: kept, it
  // would be a wall fed from the page that nobody chose, until the next word
  // from the app swapped it (found by reading, 13-native-1h; no Mac has shown it).
  if (wallWanted(s) === 'web') { take(s); void b.close().then(take).catch(() => { /* the app is going */ }); return null; }
  open = true;
  take(s);
  if (standbyOn()) sendStandby();
  onTrouble = trouble;
  tapStats = freshStats();
  windowAt = 0; windowDrawn = 0; windowSent = 0; behindWindows = 0; said = false;
  const fed = wallWanted(s) === 'plate';
  if (!fed) (window as MirrorHost).__chromaglassMirror = tap;
  const wall = {
    get closed() { return !open; },
    close() { open = false; unhook(); void b.close().then(take).catch(() => { /* the app is going */ }); },
    focus() { /* the app's window, not the page's to raise */ },
    postMessage() { /* nothing reads messages there: the frames are its whole feed */ },
    // Read as filling its screen either way, so the laptop's "make it full screen"
    // chip never asks for it: that chip's press fills the web-view projector
    // (`fill-projector` acts on the last window the page opened), which is not this.
    // The app places this window itself, over the projector or as a rehearsal window.
    document: { fullscreenElement: {} },
    innerWidth: 0, innerHeight: 0, screen: { width: 0, height: 0 },
  };
  metalWalls.add(wall);
  if (fed) plateWalls.add(wall);
  return { wall: wall as unknown as Window, stage: { width: s.width, height: s.height } };
}

const metalWalls = new WeakSet<object>();
const plateWalls = new WeakSet<object>();
/** Whether `w` is the stand-in for a projector drawn by Metal (and not a real window). */
export function isMetalWall(w: Window | null): boolean { return !!w && metalWalls.has(w); }
/** Which of the three walls `w` is (lib/wallKind.ts). */
export function wallKindOf(w: Window | null): WallKind {
  if (!w || !metalWalls.has(w)) return 'web';
  return plateWalls.has(w) ? 'plate' : 'page';
}

if (typeof window !== 'undefined' && bridge()) {
  wire();
  // The native app's web engine only (its message handlers are WebKit's): the
  // Electron app has the member too, answering "none", and its canvas is left alone.
  if ((window as unknown as { webkit?: { messageHandlers?: { chromaglass?: unknown } } }).webkit?.messageHandlers?.chromaglass) watchConfigure();
  window.__cgMetalProjector = () => {
    const { mapSum, sendSum, mapped, ...out } = tapStats;
    // The sums ride along so a check can take the mean over its own window (macshell 3b, 13-native-1c).
    return { ...out, mapSum, mapped, mapMs: Math.round((mapSum / Math.max(1, mapped)) * 10) / 10, sendMs: Math.round((sendSum / Math.max(1, tapStats.sent)) * 10) / 10 };
  };
}

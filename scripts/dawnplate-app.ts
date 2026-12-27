/*
 * The app's own engine in the Mac app's plate helper (PLAN 13-native-6b-6):
 * the frame loop the page and the web worker run (`src/engine/frame/loop.ts`,
 * through `runEngine`, the worker's host), run here in Node on Dawn and drawn
 * into the IOSurface the app hands the helper for each frame.
 *
 * Why the worker's host and not a third one. Since 50d the engine runs off
 * the page in a web worker: `runEngine` (src/engine/workerHost.ts) takes the
 * page's open (its canvas, settings, desk and the page's own globals) and
 * answers the page's messages, and everything a frame does, the cords, the
 * magnet and the hands, the bubbles, the music, the dish's turning, the
 * rings, evolve, the back layer, the phrase and the pace, lives behind it. A
 * worker is a global scope with no DOM, as Node is; what the worker gets from
 * the page that Node lacks is small and named in `installPageGlobals`
 * (src/engine/workerGlobals.ts): the page's query and storage, its window
 * size and media queries, and a `requestAnimationFrame`. So the helper hands
 * the engine exactly a worker's world, and the engine runs unchanged. Until
 * 6b-6 the helper's engine lane stepped the app's FluidSimulation itself
 * (6b-5's openLook, removed in 13-native-6b-8) and drew with the lab's plate: the look's
 * step, and none of the loop's other stages.
 *
 * What stands in for the page's.
 *  - The canvas. The engine draws through `canvas.getContext('webgpu')`
 *    (src/gpu/stage.ts): configure once with its device and format, then
 *    `getCurrentTexture()` each frame. Here that context is a facade whose
 *    current texture is whatever the helper says it is for the frame: the
 *    app's IOSurface, imported on the engine's own device. No copy, as 6a.
 *  - The frame clock. A page's rAF fires on the screen's refresh; here the
 *    app's `{"draw":i}` is the refresh, so `requestAnimationFrame` only
 *    queues, and `frame()` runs the queue with the frame's time. The engine
 *    keeps its own clock from those times (the step, the governor, the pace),
 *    exactly as it does from a page's rAF times, which is the point: what the
 *    app's seconds are, the engine's seconds are. `?lockstep=1` in the
 *    helper's query (CG_HELPER_QUERY) makes each frame one step whatever its
 *    time, for a check that must not depend on how fast the host is.
 *  - The worker's own `close` and the page's `DOMRect`, which Node has not.
 *
 * An engine that ends and one that starts again (PLAN 13-native-6b-13 and
 * 6b-11). The page's worker is not mounted once for good: a reload or the
 * page's own GPU-loss remount sends `close` and then a new `open`, and a
 * device the GPU took away is replaced by the engine itself (src/engine/
 * start.ts's loss handler asks for a fresh device and configures the same
 * canvas with it). So `close()` ends this engine as the worker's `close`
 * does (its loops, its stage, its ear) and lets the helper open another on
 * the same surfaces; and `device` is always the device the engine last
 * configured its canvas with, counted in `devices`, so the helper can see a
 * new one come and import its surfaces again on it.
 *
 * The frame is synchronous (nothing in src/engine/frame awaits), so the
 * engine has encoded and submitted the frame into the surface by the time
 * `frame()` returns, and the helper can end its access to the surface there,
 * as 6a's lane does after its own submit.
 *
 * What the engine posts back (`FromWorker`, src/engine/workerLane.ts) is the
 * page's, and only some of it is the app's: the engine's own messages
 * (status, phase, event, answer, fault, clock replies) go out as lines; a
 * device that failed or was lost goes out as a fault, the app's word for it;
 * and what only a page can do (keep storage, aim its pointer, take the
 * 100 ms reads of the page's controls) is counted and dropped.
 *
 * Two lines say where a touch lands, and the page needs both, because the
 * mouse, a finger's first touch, a pinch and the phone remote's pad are all
 * mapped there: `drawn`, the shape of the picture inside its box, and the
 * shot, the camera. Both used to stop here. Under a projector's stage the
 * page then took the picture to fill a box it only stood in the middle of,
 * 6.1 of the solver's 192 cells out at the edge of a 663 × 342 box, and a
 * closeup or a turned dish put a first touch 49 cells away (PLAN.md
 * 13-native-1h-2c, `npm run enginehop`). `drawn` now goes straight out, a
 * few lines a show; the shot goes when it moves a touch, at most some
 * thirty times a second (`makeShotRule`, dawnplate-shot.ts, says why).
 */
import { lastDisplayName } from '../src/gpu/plate';
import { installPageGlobals } from '../src/engine/workerGlobals';
import { runEngine } from '../src/engine/workerHost';
import type { SurfaceOpener } from '../src/engine/workerPictures';
import { carryTo, grabPlateFrame } from '../src/lib/crashLog';
import type { FromWorker, ToWorker, WorkerOpen } from '../src/engine/workerLane';
import type { OpenMsg, ShotMsg } from '../src/engine/messages';
import { makeShotRule } from './dawnplate-shot';

type Mutable = Record<string, unknown>;

/*
 * The frame queue, one a process: the engine's frame loop and the worker
 * host's shot loop both ask through the global `requestAnimationFrame`
 * (src/engine/frame/run.ts's default scheduler looks it up at each ask, so it
 * needs no hook of its own), and `installPageGlobals` wraps what is there
 * when it runs, so this goes in first.
 */
const queue = new Map<number, FrameRequestCallback>();
let nextAsk = 0;
let installed: ReturnType<typeof installPageGlobals> | null = null;
/*
 * The page's media queries as the engine reads them: `installPageGlobals`
 * answers `matchMedia(q)` from this object at each ask, so each `openApp`
 * sets what its surfaces are before its engine mounts (13-native-6b-9).
 */
const media: Record<string, boolean> = {};
/*
 * Each open says the page's size again (13-native-6b-14): the plate's canvas
 * box in points and the screen's scale, which the engine's sizeCanvas reads
 * as `innerWidth`, `innerHeight` and `devicePixelRatio`. The globals install
 * once per process (a second `open` mounts another engine on them), and a
 * worker's globals move only at a `resize`, so the size is set here at every
 * open rather than only at the first.
 */
/**
 * The draw gate's counts out of the engine's debug report, for `report().gate`.
 * The gate counts by who offered (the frame's own clock, or an ask from another
 * window); a helper has one window, so the two are summed and nothing a second
 * source held can hide. The cap's own holds are counted apart by the gate, and
 * stay apart here.
 */
function gateOf(g: unknown): { drawn: number; held: number; ahead: number | null; refreshMs: number; twoClocks: boolean } | null {
  const d = g as { drawn?: Record<string, number>; skipped?: Record<string, number>; ahead?: { held?: number } | null; refreshMs?: number; twoClocks?: boolean } | undefined;
  if (!d?.drawn || !d.skipped) return null;
  const sum = (o: Record<string, number>) => Object.values(o).reduce((a, v) => a + v, 0);
  return { drawn: sum(d.drawn), held: sum(d.skipped), ahead: d.ahead?.held ?? null, refreshMs: d.refreshMs ?? NaN, twoClocks: !!d.twoClocks };
}

function installFrames(width: number, height: number, dpr: number) {
  if (installed) { installed.resized(width, height, dpr); return installed; }
  const g = globalThis as unknown as Mutable;
  g.requestAnimationFrame = (cb: FrameRequestCallback) => { queue.set(++nextAsk, cb); return nextAsk; };
  g.cancelAnimationFrame = (id: number) => { queue.delete(id); };
  // A worker's `close()` ends the worker; here the helper's process outlives its engine (a second `open` mounts another), so it does nothing.
  g.close ??= () => {};
  // The canvas's box (`getBoundingClientRect`), which the pointer reads to place a touch.
  g.DOMRect ??= class {
    x: number; y: number; width: number; height: number;
    constructor(x = 0, y = 0, width = 0, height = 0) { this.x = x; this.y = y; this.width = width; this.height = height; }
    get left() { return this.x; } get top() { return this.y; } get right() { return this.x + this.width; } get bottom() { return this.y + this.height; }
  };
  /*
   * The page's globals as a worker gets them. The query is the helper's own
   * (CG_HELPER_QUERY, set on `location` before the bundle loaded, since
   * src/sim/stepping.ts reads its switches as it loads); the clock's origin
   * is this process's, so the engine's `performance.now()` is the helper's;
   * no storage kept, and every media query false but the one `openApp` sets
   * from the surfaces the app made: `(dynamic-range: high)` when they are
   * half floats (13-native-6b-9), and `(color-gamut: p3)` when they are and
   * the app tagged its layer Display P3 (13-native-6b-19). A fine pointer.
   */
  installed = installPageGlobals({
    href: String((g.location as URL | undefined)?.href ?? 'http://localhost/'),
    origin: performance.timeOrigin,
    innerWidth: width, innerHeight: height, devicePixelRatio: dpr,
    storage: {}, media, visibility: 'visible',
  }, () => {});
  return installed;
}

/** What the engine holds, for a check: read from the engine's own debug report when the query has `debug`. */
export interface AppReport {
  debug: boolean;
  frames: number;
  look: string | null;
  active: boolean | null;
  frameAt: number | null;
  /** The last solver step's time step, turbulence and carry, and the show's clock it stepped at (seconds). */
  step: { dt: number; turbScale: number; advection: number; time: number } | null;
  stepsPerSec: number | null;
  /**
   * What the solver is asked for and what a step costs it, beside the rate it
   * reached above: the step rate the governor (or `?steps=`) asks, the grid
   * and the frame's scale the engine's own status says it is running (not
   * the governor's rung: a pinned grid turns the governor off, and its rung
   * then says nothing of the plate), whether the governor is choosing, and
   * the solver's own time for a step in ms. 13-native-120d read thirty steps
   * a second in the app against a browser's sixty-one at one grid, and the
   * question it left is which of these sits lower in the app: the rate
   * asked, the grid, or the time. `npm run dawnplate -- --app --page --sim
   * <edge>` prints them; null before the engine has a status.
   */
  solver: { stepRate: number | null; grid: number | null; dpr: number | null; governed: boolean | null; simMs: number | null } | null;
  /**
   * The lead plate's count of solver steps taken since it opened
   * (WebGPUFluid.swirlCount.steps, read through the debug report's
   * `webgpu.swirl()`): the step's clock is only the time it was handed, so
   * a check that a hold stops the solver reads this as well.
   */
  steps: number | null;
  /**
   * The engine's own stamp for the last frame it drew (ms, `drawGate.lastDraw`
   * through the debug report) and how many frames it stamped with the wall
   * because the stamp it was handed looked stale (`stampFallbacks`): what the
   * engine's step clock took the frame's time to be, not what the host handed
   * it, so a check of a stepped film reads the engine and not its own input
   * (13-native-film-1, `npm run helperstep`).
   */
  stamp: number | null;
  stampFallbacks: number | null;
  /**
   * The engine's draw gate as its debug report hands it, for the Mac line
   * that grades it (PLAN 13-native-7b, scripts/dawnplate-gate.mjs): the
   * refresh the gate has measured from the times it was offered (ms, the
   * median of its last eight gaps), the time of the last offer it drew (ms on
   * the clock it was offered, which is what lets the grade count the link's
   * refreshes between two readings), the offers it drew and turned down by
   * source (`frame` is the show's own clock, the only one the helper runs;
   * `ask` is a second window's), whether it is drawing once an image at this
   * instant, and the step rate that rule reads. The helper hands its engine
   * times on the display link's grid (13-native-7); this is what the engine
   * made of them, which the app's own `frameClock` cannot say. Null without
   * `debug` in the query, and `stepRate` null before the governor exists.
   */
  drawGate: { refreshMs: number; lastDraw: number; drawn: { frame: number; ask: number }; skipped: { frame: number; ask: number }; onceAnImage: boolean; stepRate: number | null } | null;
  /**
   * The draw gate's own counts for this window's frames (19ak-77c): offers it
   * drew and offers it turned down (the once-an-image floor and the two-clock
   * rule count here), what the frames-ahead cap held (counted apart; null with
   * no cap), the refresh it is working to and whether it sees two clocks. A
   * check's draws carry no refresh, and a red "drawn 1 of 4" did not say whether
   * the gate held the rest or the engine never got them: `scripts/helperdraws.mjs`
   * prints these beside the asks' spacing.
   */
  gate: { drawn: number; held: number; ahead: number | null; refreshMs: number; twoClocks: boolean } | null;
  rotation: unknown;
  turntable: unknown;
  /** The dyes the look's dish was laid in (the lay's harmony: seedPreset's own list, or the pinned palette's). */
  harmony: unknown;
  phrase: unknown;
  shot: { frame: number; turns: number[]; zoom: number; cx: number; cy: number } | null;
  shots: number;
  dropped: Record<string, number>;
  asks: number;
  /** Devices the engine has configured its canvas with: 1, and one more for each it lost and replaced (6b-11). */
  devices: number;
  /** Frames the live stage skipped for want of a canvas texture (13-native-6b-17), or null with no stage. */
  skipped: number | null;
  /** Nulls the canvas stand-in answered under CG_HELPER_CANVAS=null, the lost-device control (6b-17b); always 0 without it. */
  nulls: number;
  /**
   * What the hands and the ear handed the engine (13-native-6b-4, 6b-15,
   * `npm run enginehop`): the pointer where the tool acts (grid cells, and
   * whether it is down), the sound level the next frame reads, and how many
   * live frames read a reading the frame before had not.
   */
  pointer: { x: number; y: number; down: boolean } | null;
  heard: { volume: number; energy: number } | null;
  hearing: { frames: number; fresh: number } | null;
  /** Kicks the frame loop has counted from the readings it was handed (`heardKicks`): a new kick time is one. */
  kicks: number | null;
}

export interface AppHost {
  /** The device the engine drew its last frames with: a new one after a lost device (13-native-6b-11). */
  readonly device: GPUDevice;
  /** How many devices the engine has configured its canvas with (1 until a loss). */
  readonly devices: number;
  /**
   * What reached this host after its `close()`: a message the engine posted,
   * a GPU error on its device, an ask sent to it. Each is dropped, and each
   * says the old engine is still running beside the next one (13-native-6b-13).
   */
  readonly late: Record<string, number>;
  format: GPUTextureFormat;
  /**
   * The colour space the engine configured its canvas in (`display-p3` or
   * `srgb`, from its last `configure`): which primaries its numbers are in,
   * so a check can say the engine wrote what the wall's layer reads (6b-19).
   */
  readonly colorSpace: string;
  /** The engine's message, as the worker takes it. */
  send(m: ToWorker): void;
  /** One frame into `texture` at `ts` (ms on this process's clock): whether the engine drew into it, and what threw. */
  /**
   * One frame of the app's loop into `texture`. `display` names the display
   * pipeline the plate drew it with (`lastDisplayName`, src/gpu/plate.ts):
   * a name with ` lean ` in it is a lean display, the opening's, which draws
   * only the effects the opening look reaches. The app builds the whole
   * display behind the show and keeps the lean one drawing until it is in,
   * so a setting past the opening (Lamp Warmth) reaches the frame only once
   * this name loses its ` lean ` (about a minute on software Vulkan, a few
   * seconds on Metal). A check that moves such a setting waits for that.
   */
  /**
   * `canvas` is the engine's canvas as this frame was drawn, in pixels. It is
   * not the surface's size: under a stage the engine's own governor draws a
   * share of the stage (it opens a 3840 × 2160 stage at three quarters,
   * 2880 × 1620, and climbs or falls with the frame times; `stageLadder`,
   * src/lib/platform.ts) and the last pass draws that up over the surface. A
   * reading that only knew the surface's size called such a wall sharp
   * (13-native-1h-2), so every frame says what it was drawn at.
   *
   * `outgrew` is the one frame that is not drawn into the surface at all
   * (13-native-1h-2d). The app now makes the surfaces the size of a lowered
   * rung and lets the wall's scaler enlarge them, so when the governor climbs
   * back the canvas is, for the frames until the app's larger surfaces
   * arrive, larger than the surface it was handed. The engine draws that
   * frame into the helper's own texture instead (as it does a frame asked
   * outside a helper frame), `drew` is false, and the host answers the frame
   * `kept` with the canvas's size, which is the app's word to make the
   * surfaces larger: the wall holds its last frame for those few refreshes
   * rather than show one cut at the surface's edge.
   */
  frame(texture: GPUTexture, ts: number): { drew: boolean; threw: string | null; encodeMs: number; display: string; canvas: [number, number]; outgrew: boolean };
  /**
   * The picture as the engine's `grabFrame` reads it (the crash report's
   * frame, the snapshot), drawn into the helper's own readable texture since
   * the app's surfaces cannot be copied from (13-native-6b-10): RGBA rows
   * from the top, 8-bit (a half-float frame clamped at white), or null when
   * the engine has no stage to grab.
   */
  grab(): Promise<{ width: number; height: number; pixels: Uint8Array; painted: boolean } | null>;
  /** How many frames the engine drew into the grab texture rather than a surface. */
  readonly grabs: number;
  report(): AppReport;
  /** The engine's camera as it last posted it (`shot`), which the finger lane maps Swift's fingers with (13-native-6b-4), or null before its first. */
  shot(): ShotMsg | null;
  /**
   * The page's plate box changed (13-native-6b-14): `width`×`height` points at
   * `dpr`, the same rule the open used. The engine hears it as the worker hears
   * a window's `resize` and the box's `rect`, so it sizes its canvas again on
   * its next frame with no new device, no new solver and no new look: what a
   * window drag or a desk toggle does to the page's own plate. Returns the
   * canvas's backing size once the engine has heard it. `pixels` is the
   * surfaces' size when it is not the box's (13-native-1h-2: the engine holds
   * a stage, a projector's wall, and its canvas is that size whatever the box
   * is); the canvas is checked against it then. `rung` says those pixels are
   * a lowered rung's and not the stage's (13-native-1h-2d): the governor may
   * have climbed between the frame the app counted and this line, so a
   * canvas past them is not a fault then, only a frame held (`outgrew`, on
   * `frame`) until the app's larger surfaces arrive. A canvas of another
   * shape is a fault either way.
   */
  resize(width: number, height: number, dpr: number, pixels?: { width: number; height: number }, rung?: boolean): { width: number; height: number };
  /**
   * End the engine as the worker's `close` does (13-native-6b-13): its loops,
   * its stage and device, its ear. Its rAF asks are dropped from the queue,
   * and whatever it posts after is not said: the next engine's lines are the
   * app's now.
   */
  close(): void;
}

/**
 * Mount the app's engine on a canvas facade and wait for its device. `say`
 * takes the lines the app should read (the engine's own messages, and a
 * fault for a failed or lost device). Resolves once the engine has drawn
 * two frames into a texture of its own, so its pipelines are built before
 * the app's first frame is counted (as 6a's warm frame); rejects if the
 * device never comes, or comes in a format the app's surfaces are not.
 * `surface` opens the IOSurfaces the Mac app decodes a film into
 * (13-native-6b-3): the helper's importer, handed down to the engine.
 */
export async function openApp(m: OpenMsg, say: (o: unknown) => void, waitMs = 240_000, surface?: SurfaceOpener): Promise<AppHost> {
  /*
   * The plate as the app shows it (13-native-6b-14): `width`×`height` are the
   * page canvas's box in points and `dpr` the screen's scale, and the app's
   * surfaces are that box in pixels (`surfacePixels`, dawnplate-host.mjs, and
   * PlatePlace in mac/Sources/ChromaGlassShellCore, which round the same
   * way). Until 6b-14 the plate was a square of `width` pixels at a dpr of 1,
   * in a window of its own; an app older than the field sends no dpr, and
   * gets that square still when it sends a square.
   */
  const dpr = Number(m.dpr) > 0 ? Number(m.dpr) : 1;
  const points = { width: Number(m.width), height: Number(m.height ?? m.width) };
  const pixels = { width: Math.max(1, Math.round(points.width * dpr)), height: Math.max(1, Math.round(points.height * dpr)) };
  const globals = installFrames(points.width, points.height, dpr);
  /*
   * Whether the engine's canvas fits the surface it draws into. The engine
   * sizes its canvas from the page's box and its own dpr, which is the
   * quality governor's rung (src/lib/governor.ts) and may sit below the screen's
   * scale, so the canvas can be smaller than the surface: the plate's last
   * pass draws the whole attachment it is handed (no viewport is set in
   * src/gpu), so a smaller canvas is the same picture scaled up, as the
   * page's own canvas is on a lowered rung. Larger is never right (the frame
   * would be cut), and a different shape is the picture stretched, the touch
   * landing off its point: the shape may differ only by the one pixel either
   * side loses to rounding.
   *
   * `held` is the one case a larger canvas is not a fault (13-native-1h-2d):
   * surfaces the app made the size of a lowered rung, which the governor has
   * since climbed past. No frame is drawn into them while that lasts (see
   * `getCurrentTexture` below), so nothing is cut; the shape is still checked.
   */
  let sized = pixels;
  const misfit = (w: number, h: number, held = false): string | null => {
    if (!held && (w > sized.width || h > sized.height)) return `the engine sized its canvas ${w}×${h}, past the surface's ${sized.width}×${sized.height}`;
    if (Math.abs(w / h - sized.width / sized.height) > 2 / Math.min(h, sized.height)) return `the engine sized its canvas ${w}×${h}, not the surface's shape ${sized.width}×${sized.height}`;
    return null;
  };
  const fits = (w: number, h: number) => { const e = misfit(w, h); if (e) throw new Error(e); };

  let device: GPUDevice | null = null;
  let config: GPUCanvasConfiguration | null = null;
  let current: GPUTexture | null = null;
  let draws = 0, devices = 0, grabs = 0, nulls = 0, outgrown = 0;
  /*
   * The control for `npm run enginehelper`'s lost-device line (13-native-6b-17b).
   * Since #1769 the canvas stand-in below answers outside a helper frame with
   * its own grab texture, so it never answers null after its first configure,
   * and the case 6b-17 fixed (the stage calling createView on a null texture,
   * "a frame threw") cannot happen here: the line's "0 frame-threw episodes"
   * would read 0 with the fix taken out too. CG_HELPER_CANVAS=null restores the
   * old answer, null whenever no helper frame is open, for that one helper.
   * Measured on the cloud's software Vulkan (2026-12-20): the null lands once,
   * after a loss, on the new engine's first frame, which its start draws at
   * once from the stage's promise, outside the helper's frame; with the
   * stage's guard taken out that run logged 1 episode, with it 0, the stage
   * counting 1 frame skipped. Off unless set: the page and the Mac never set it.
   */
  const OLD_CANVAS = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env?.CG_HELPER_CANVAS === 'null';
  /*
   * The format the app's surfaces are in: half floats when the app said its
   * screen has headroom (DawnPlate.swift, the XDR panel), 8-bit BGRA
   * otherwise and from an app older than the field (13-native-6b-9). The
   * engine picks its canvas format from `(dynamic-range: high)` (stage.ts,
   * screenRange.ts), so that is what the helper answers, and the engine
   * configures the format the surfaces are without being told it.
   */
  const want: GPUTextureFormat = m.target.kind === 'surfaces' && m.target.format === 'rgba16float' ? 'rgba16float' : 'bgra8unorm';
  media['(dynamic-range: high)'] = want === 'rgba16float';
  /*
   * The wall's primaries (13-native-6b-19). The engine's finish converts its
   * sRGB-primaried light to Display P3 when the screen is P3 and HDR
   * (`P3_FROM_SRGB`, src/gpu/wgsl/physicalLight.ts; `chooseScreenRange`,
   * src/lib/screenRange.ts) and configures its canvas `display-p3`. That is
   * right only if the layer reads the numbers as P3: before 6b-19 the app's
   * layer was extended sRGB and the helper said no P3, so the XDR showed sRGB
   * primaries, correct but clipped to the smaller triangle. Now the app tags
   * its extended layer Display P3 when the screen can show it and says
   * `gamut: 'p3'`, and only then is the engine told. Never on an 8-bit wall:
   * the engine's own rule (screenRange.ts) takes P3 only with HDR, and the
   * 8-bit layer stays sRGB.
   */
  media['(color-gamut: p3)'] = want === 'rgba16float' && m.target.kind === 'surfaces' && m.target.gamut === 'p3';
  let closed = false;
  const late: Record<string, number> = {};
  const lateOne = (k: string) => { late[k] = (late[k] ?? 0) + 1; };
  /*
   * Each device the engine configures, the first and every one after a loss
   * (6b-11): its validation errors are the app's faults (from the first
   * frame of the warm on), and a format the app's surfaces are not is one
   * too (the open below refuses it outright; a later device says it, since
   * the app's frames go on).
   */
  let faults: ((e: Event) => void) | null = null;
  const configured = (c: GPUCanvasConfiguration) => {
    if (c.device === device) return;
    device = c.device;
    devices++;
    if (faults) device.addEventListener('uncapturederror', faults);
    if (devices > 1 && c.format !== want) say({ type: 'fault', kind: 'gpuError', message: `the engine's new device configured ${c.format}; the app's surfaces are ${want}` });
  };
  /*
   * The grab texture (13-native-6b-10). The engine reads its picture back by
   * drawing a frame and copying the canvas's texture out (`grabFrame`,
   * src/gpu/stage.ts), for the crash report's frame, the snapshot and a
   * harness's photograph. A browser canvas is configured with COPY_SRC, so
   * that works there; here the canvas's texture is the surface the app
   * handed this frame, an IOSurface imported with only RENDER_ATTACHMENT and
   * TEXTURE_BINDING (mac/dawn/DawnIOSurface.cpp), which a copy may not read:
   * the copy is a validation error, a fault on the app's wall, and the grab
   * maps a buffer that was never written. Outside a frame it was worse: the
   * facade had no texture at all and handed the engine null.
   *
   * So the facade hands a frame it was not asked to draw into a surface a
   * texture of its own, the canvas's size and format, readable. A grab is
   * always such a frame: it comes from a promise (a check, the report, the
   * app's `grab` line), never from inside the helper's frame. And the second
   * texture a frame asks for, when its surface cannot be read, is one too:
   * a browser canvas gives the same texture twice in a task, so the second
   * ask is a read of the frame just drawn, and drawing it again into the
   * readable texture is what `grabFrame` would have read. The wall's surface
   * is never drawn twice and never copied from. Not adding COPY_SRC to the
   * import instead: whether an IOSurface's shared memory takes that usage on
   * the Mac's Dawn is untested, and a copy is a frame's work on a texture
   * the size of the plate only when something asks for a picture.
   */
  let grabTex: GPUTexture | null = null;
  let grabOn: GPUDevice | null = null;
  let drewInto = false;
  const readable = (t: GPUTexture) => ((t as GPUTexture & { usage?: number }).usage ?? 0) & GPUTextureUsage.COPY_SRC;
  const grabTexture = (): GPUTexture | null => {
    const c = config as GPUCanvasConfiguration | null;
    if (!c) return null;
    const w = Number(canvas.width), h = Number(canvas.height);
    if (!grabTex || grabTex.format !== c.format || grabTex.width !== w || grabTex.height !== h || grabOn !== c.device) {
      try { grabTex?.destroy(); } catch { /* its device is gone */ }
      grabTex = c.device.createTexture({
        label: 'helper grab', size: [w, h], format: c.format,
        usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_SRC | GPUTextureUsage.TEXTURE_BINDING,
      });
      grabOn = c.device;
    }
    return grabTex;
  };
  const ctx = {
    configure(c: GPUCanvasConfiguration) { config = c; configured(c); },
    unconfigure() {},
    getCurrentTexture() {
      /*
       * A canvas larger than the surface it was handed (13-native-1h-2d). It
       * could not happen while the surfaces were always the stage's size,
       * since the governor's rungs only go down from there. Now the app makes
       * them the size of a rung that has held, so the wall's scaler does the
       * enlarging and not this pass's bilinear read, and the governor climbs
       * back whenever the frame times allow, inside the engine's own frame
       * and with no word to anyone. Until the app has seen that frame's
       * `canvas` and sent larger surfaces, the engine's passes are sized for
       * a target the surface is not: the frame goes to the helper's own
       * texture, which is always the canvas's size, and is counted so the
       * host can say the surface was left as it was.
       */
      if (current && (Number(canvas.width) > current.width || Number(canvas.height) > current.height)) { outgrown++; grabs++; return grabTexture(); }
      if (current && (!drewInto || readable(current))) { draws++; drewInto = true; return current; }
      if (OLD_CANVAS && !current) { nulls++; return null; }
      grabs++;
      return grabTexture();
    },
    getConfiguration() { return config; },
  };
  const canvas = new EventTarget() as unknown as Mutable;
  Object.assign(canvas, { width: pixels.width, height: pixels.height, style: {}, getContext: (kind: string) => (kind === 'webgpu' ? ctx : null) });

  const tellShot = makeShotRule();
  let lastShot: ShotMsg | null = null;
  let shots = 0;
  const dropped: Record<string, number> = {};
  let failure: string | null = null;
  /*
   * 13-native-1h-13: the engine's word that its first frame is drawn
   * (`plateFrame`, src/engine/messages.ts) takes the page's opening picture
   * off the plate. Here the engine's first frames are the warm ones below,
   * drawn on a texture nobody sees while the pipelines build, before `ready`
   * and before any of the app's surfaces is imported: the first run of the
   * check (`npm run enginehelper`, 2026-12-25) read the word two lines ahead
   * of `ready`, eighteen seconds ahead of a picture on software Vulkan. A
   * page that believed it would lift its sheet off an empty layer. So the
   * word is held until a frame has drawn into a surface the app shows
   * (`frame`, below), and goes out inside that frame, ahead of its answer;
   * an engine that says it later than that (it steps nothing in the warm
   * frames) is passed straight on.
   */
  let firstWord: FromWorker | null = null, surfaced = false;
  const post = (o: FromWorker) => {
    if (closed) { lateOne(o.type); return; }
    if (o.type === 'event' && o.event.event === 'plateFrame' && !surfaced) { firstWord = o; return; }
    switch (o.type) {
      case 'shot': lastShot = o; shots++; return;
      case 'failure':
        if (o.failure) { failure = `${o.failure.failure}: ${o.failure.detail}`; say({ type: 'fault', kind: 'gpuError', message: failure.slice(0, 300) }); }
        return;
      case 'lost':
        if (o.lost) say({ type: 'fault', kind: 'deviceLost', message: 'the engine lost its device' });
        return;
      case 'store': case 'aim': case 'reads':
        dropped[o.type] = (dropped[o.type] ?? 0) + 1;
        return;
      default: say(o);
    }
  };

  const open: WorkerOpen = {
    ...m,
    target: { kind: 'canvas', canvas: canvas as unknown as OffscreenCanvas },
    // The page's counts, so an open mid-show replays no press (50d-5b-5); a line from a page older than the field has none, and starts from zero as it always did.
    counts: m.counts ?? { seeds: 0, clears: 0, drains: 0 },
    globals: null as unknown as WorkerOpen['globals'],
    rect: { left: 0, top: 0, width: points.width, height: points.height },
    frame: null,
    calls: { aim: false, pinch: false },
  };
  // The film's surfaces, opened by the helper (13-native-6b-3, `engine/workerPictures.ts`).
  const engine = runEngine(open, post, globals, surface);

  // The queue's callbacks, run with the frame's time; each one alone, so one that throws is reported and the rest still run.
  const pending: FrameRequestCallback[] = [];
  const flush = (ts: number) => {
    drewInto = false;
    pending.length = 0;
    for (const cb of queue.values()) pending.push(cb);
    queue.clear();
    let threw: string | null = null;
    for (const cb of pending) {
      try { cb(ts); } catch (e) { threw ??= String((e as Error)?.stack ?? e).slice(0, 600); }
    }
    return threw;
  };

  const end = () => {
    if (closed) return;
    engine({ type: 'close' });
    closed = true;
    // The engine cancelled its own asks as it unmounted; anything it left would run on the next engine's frame.
    queue.clear();
    // The crash log is one per process, not one per engine: workerHost points
    // its carry (`carryTo`, src/lib/crashLog.ts) at the engine's post, and its
    // half-second count keeps running after the engine closes. In a browser
    // worker that never shows, since a closed engine ends its worker; here the
    // process goes on, and the first reopen run found the count still
    // arriving at the closed host half a second later (`late` {"crashLog":1}).
    // Point it at nothing until the next engine's workerHost points it at its
    // own post, so the closed host hears nothing, which `late` then proves.
    carryTo(() => {});
    try { grabTex?.destroy(); } catch { /* its device is gone */ }
    grabTex = null;
  };

  /*
   * From here to the return, an engine is running that nothing outside holds
   * yet: the host gets its handle only from the return, so a throw on the way
   * (no device in time, a canvas format the surfaces are not, a warm frame
   * that threw) left it alive until the helper ended, with the solver's memory
   * and its status and crash counts still arriving (13-native-6b-29k). It is
   * closed here, as the app would close it, and then the refusal goes on.
   */
  let warm: GPUTexture | null = null;
  let dev: GPUDevice;
  let cfg: GPUCanvasConfiguration;
  try {
    const until = performance.now() + waitMs;
    const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));
    while (!device && !failure && performance.now() < until) await pause(50);
    if (failure) throw new Error(`the engine found no GPU: ${failure}`);
    if (!device) throw new Error(`the engine had no device after ${waitMs / 1000} s`);
    dev = device as GPUDevice;
    cfg = config as unknown as GPUCanvasConfiguration;
    /*
     * The app's surfaces are 8-bit BGRA on an SDR screen and half floats on an
     * HDR one (DawnPlate.swift, 13-native-6b-9). The engine asks for the
     * preferred canvas format, which is BGRA on a Mac and on Linux's Dawn, and
     * for half floats when `(dynamic-range: high)` holds and its extended
     * configuration reads back extended, which the facade's does. A query that
     * holds the screen SDR by hand (`?screen=sdr`) still disagrees with half
     * float surfaces, and that is said here rather than drawn wrong.
     */
    if (cfg.format !== want) throw new Error(`the engine configured ${cfg.format}; the app's surfaces are ${want}`);
    faults = (e) => { if (closed) lateOne('gpuError'); else say({ type: 'fault', kind: 'gpuError', message: (e as GPUUncapturedErrorEvent).error.message.slice(0, 300) }); };
    dev.addEventListener('uncapturederror', faults);

    warm = dev.createTexture({ size: [pixels.width, pixels.height], format: cfg.format, usage: cfg.usage ?? GPUTextureUsage.RENDER_ATTACHMENT });
    current = warm;
    // The pipelines build as the first frames ask for them (about 18 s on software Vulkan); frames until two have drawn.
    const start = draws;
    while (draws - start < 2 && performance.now() < until) {
      const threw = flush(performance.now());
      if (threw) throw new Error(`the engine's warm frame threw: ${threw}`);
      await dev.queue.onSubmittedWorkDone();
      await pause(5);
    }
    if (draws - start < 2) throw new Error(`the engine drew ${draws - start} warm frames in ${waitMs / 1000} s`);
    fits(Number(canvas.width), Number(canvas.height));
    current = null;
    warm.destroy();
  } catch (e) {
    current = null;
    // A close that throws must not take the refusal's place: the word the page hears is why the open failed.
    try { warm?.destroy(); end(); } catch (c) { say({ type: 'fault', kind: 'gpuError', message: `closing the refused engine threw: ${String(c).slice(0, 300)}` }); }
    // What the closed engine still tries to post is counted like any closed engine's, so the count goes out with
    // the refusal: the host never holds a handle to ask, and `post` drops those words, so nobody would hear them.
    throw Object.assign(e instanceof Error ? e : new Error(String(e)), { late });
  }

  let asks = 0;
  return {
    get device() { return device as GPUDevice; },
    get devices() { return devices; },
    get late() { return late; },
    get grabs() { return grabs; },
    // 'unconfigured' before the engine configured the canvas, so a check reading `srgb` knows the engine chose it (a configure without `colorSpace` is sRGB by WebGPU's default).
    get colorSpace() { return config ? String((config as GPUCanvasConfiguration).colorSpace ?? 'srgb') : 'unconfigured'; },
    format: cfg.format,
    async grab() {
      if (closed) return null;
      // The report's own grab (`crashLog.provideReport`, src/engine/start.ts): the live stage's `grabFrame`, with no `debug` asked of the query.
      return (await grabPlateFrame()) ?? null;
    },
    send(msg) { if (closed) lateOne(`ask ${msg.type}`); else { asks++; engine(msg); } },
    resize(width, height, scale, named, rung) {
      if (closed) { lateOne('ask resize'); return { width: Number(canvas.width), height: Number(canvas.height) }; }
      const s = Number(scale) > 0 ? Number(scale) : 1;
      engine({ type: 'resize', width, height, dpr: s });
      engine({ type: 'rect', rect: { left: 0, top: 0, width, height } });
      sized = named ?? { width: Math.max(1, Math.round(width * s)), height: Math.max(1, Math.round(height * s)) };
      // workerHost runs the engine's resizers as it takes the line, so the canvas has its new size now.
      const e = misfit(Number(canvas.width), Number(canvas.height), rung === true);
      if (e) say({ type: 'fault', kind: 'gpuError', message: e });
      return { width: Number(canvas.width), height: Number(canvas.height) };
    },
    close: end,
    frame(texture, ts) {
      current = texture;
      const before = draws, was = outgrown, t0 = performance.now();
      const threw = flush(ts);
      const encodeMs = performance.now() - t0;
      current = null;
      if (draws > before && !surfaced) { surfaced = true; if (firstWord) { say(firstWord); firstWord = null; } }
      // The camera, once a frame rather than on the engine's post, so one that stops inside the rule's gap still has its last place told.
      const seen = lastShot as ShotMsg | null;
      if (seen && tellShot(seen, performance.now())) say(seen);
      return { drew: draws > before, threw, encodeMs, display: lastDisplayName(), canvas: [Number(canvas.width), Number(canvas.height)], outgrew: outgrown > was };
    },
    shot: () => lastShot,
    report() {
      const dbg = (globalThis as unknown as { chromaglassDebug?: () => Record<string, unknown> }).chromaglassDebug?.();
      const call = (k: string) => (typeof dbg?.[k] === 'function' ? (dbg[k] as () => unknown)() : dbg?.[k]);
      const fluids = dbg?.fluids as Array<{ lastStep?: { dt: number; turbScale: number; advection: number; time: number } }> | undefined;
      const p = fluids?.[0]?.lastStep;
      const solver = call('solver') as { stepsPerSec?: number; stepRate?: number; simMs?: number } | undefined;
      const status = dbg?.status as { grid?: number; dpr?: number; governed?: boolean } | null | undefined;
      const shot = lastShot as ShotMsg | null;
      return {
        debug: !!dbg,
        frames: (dbg?.frames as number | undefined) ?? 0,
        look: (dbg?.plate as string | undefined) ?? null,
        active: (call('active') as boolean | undefined) ?? null,
        frameAt: (dbg?.frameAt as number | undefined) ?? null,
        step: p ? { dt: p.dt, turbScale: p.turbScale, advection: p.advection, time: p.time } : null,
        stepsPerSec: solver?.stepsPerSec ?? null,
        solver: solver ? { stepRate: solver.stepRate ?? null, grid: status?.grid ?? null, dpr: status?.dpr ?? null, governed: status?.governed ?? null, simMs: solver.simMs ?? null } : null,
        stamp: ((dbg?.drawGate as { lastDraw?: number } | undefined)?.lastDraw) ?? null,
        stampFallbacks: ((dbg?.drawGate as { stampFallbacks?: number } | undefined)?.stampFallbacks) ?? null,
        drawGate: (() => {
          const g = dbg?.drawGate as NonNullable<AppReport['drawGate']> | undefined;
          return g ? { refreshMs: g.refreshMs, lastDraw: g.lastDraw, drawn: { ...g.drawn }, skipped: { ...g.skipped }, onceAnImage: g.onceAnImage, stepRate: g.stepRate ?? null } : null;
        })(),
        gate: gateOf(dbg?.drawGate),
        steps: ((dbg?.webgpu as { swirl?: () => Array<{ steps: number } | null> } | undefined)?.swirl?.()?.[0]?.steps) ?? null,
        rotation: dbg?.rotation ?? null,
        turntable: dbg?.turntable ?? null,
        harmony: dbg?.harmony ?? null,
        phrase: call('phrase') ?? null,
        shot: shot ? { frame: shot.frame, turns: [...shot.turns], zoom: shot.zoom, cx: shot.cx, cy: shot.cy } : null,
        shots,
        dropped: { ...dropped },
        asks,
        devices,
        skipped: ((dbg?.webgpu as { skipped?: number } | null | undefined)?.skipped) ?? null,
        nulls,
        pointer: (() => { const p = call('pointer') as { x: number; y: number; down: boolean } | undefined; return p ? { x: p.x, y: p.y, down: p.down } : null; })(),
        heard: (dbg?.heard as AppReport['heard'] | undefined) ?? null,
        kicks: (call('heardKicks') as number | undefined) ?? null,
        hearing: (() => { const h = dbg?.hearing as { frames: number; fresh: number } | undefined; return h ? { frames: h.frames, fresh: h.fresh } : null; })(),
      };
    },
  };
}

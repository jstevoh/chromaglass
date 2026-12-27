/**
 * The black box (docs/crash-plan.md).
 *
 * The live site has stopped on people and said nothing: the plate freezes, or
 * the tab reloads itself, and whatever preceded it is gone with the page. This
 * keeps a short ring of everything a stop can announce itself through —
 * uncaught errors and rejections, `console.error`/`warn`, the device's
 * `uncapturederror` and `.lost`, the recoveries from a loss, and a heartbeat
 * that notices when frames stop while the tab is visible — each line with a
 * small snapshot of the show's state, and persists it to localStorage, so that
 * after the reload a crash usually ends in, the line before the death is
 * still there: `chromaglassDebug().crash.last()`.
 *
 * Nothing leaves the machine from here. The report is only built when someone
 * presses a button in `CrashReportButton`, and only sent if they press Send.
 */

export type CrashLevel = 'info' | 'warn' | 'error' | 'fatal';

/** The show's state at the moment of a line: small, cheap, and never throws. */
export interface CrashSnapshot {
  rung?: string;
  engine?: string;
  fps?: number;
  stepsPerSec?: number;
  stats?: Record<string, number>;
  preset?: string;
  projector?: string;
  [key: string]: unknown;
}

export interface CrashEntry {
  /** Wall clock, epoch ms. */
  t: number;
  /** Seconds since this load started. */
  up: number;
  /** Which load wrote it, so the previous one's tail can be told apart. */
  load: string;
  level: CrashLevel;
  source: string;
  msg: string;
  snap?: CrashSnapshot;
  /** 'worker' for a line the engine's worker wrote and carried here (`carried`), so a report, and
   *  `npm run crash`, can tell the engine's own lines from the page's on the worker path. */
  via?: 'worker';
  /** The same line again, this many more times, until `lastT`. */
  repeats?: number;
  lastT?: number;
}

export interface CrashReport {
  kind: 'chromaglass-crash-report';
  version: 1;
  at: string;
  note: string;
  url: string;
  env: Record<string, unknown>;
  snapshot: CrashSnapshot;
  debug: unknown;
  look: unknown;
  log: CrashEntry[];
  previous: CrashEntry[];
  /** The whole ring, every load it still holds — a crash two reloads back is in here. */
  history: CrashEntry[];
  screenshot: { dataUrl: string; width: number; height: number; painted: boolean } | null;
}

const STORE = 'chromaglass-crashlog';
const RING = 200;
const MSG_MAX = 600;
/**
 * How long a visible tab may go without a frame: first a stall, worth a line,
 * then a stop. A long task that blocks the main thread for seconds and then
 * lets go — a big settings sheet, a song-map decode — looks exactly like a
 * stall to this interval, which only runs once the block is over; that is an
 * error to read later, not a plate that stopped. Twenty seconds with no frame
 * is.
 */
const STALL_S = 6;
const STOP_S = 20;
/** Losses inside this window that mean recovery is not holding. */
const LOSS_WINDOW_S = 60;
const LOSS_FATAL = 3;

/**
 * What is not worth a line: noise every browser makes, that has never been
 * what stopped a show. A pattern that matches drops the line entirely.
 */
export const IGNORE: RegExp[] = [
  /ResizeObserver loop/i,
  /Download the React DevTools/i,
  /AudioContext was not allowed to start/i,
  /The play\(\) request was interrupted/i,
  /favicon/i,
  /(chrome|moz|safari(-web)?)-extension:\/\//i,
  /Failed to load resource/i,
];

// Unseeded on purpose (`npm run seed` allows it): this names one page load
// in the crash reports, so it has to differ between two loads on the same
// `?seed=` — which is exactly the case a report about a seeded render is.
const LOAD = Math.random().toString(36).slice(2, 8);
const T0 = performance.now();
/** The same moment on the wall clock, which is what a stored line is dated by. */
const BORN = Date.now();

let installed = false;
let ring: CrashEntry[] = [];
let previousTail: CrashEntry[] = [];
let ignore = IGNORE;
let saveTimer: ReturnType<typeof setTimeout> | null = null;
const providers = new Map<string, () => CrashSnapshot>();
const listeners = new Set<(e: CrashEntry) => void>();
let debugState: (() => unknown) | null = null;
let lookState: (() => unknown) | null = null;
let gpuInfo: (() => Record<string, unknown> | Promise<Record<string, unknown> | null>) | null = null;
let grab: (() => Promise<{ width: number; height: number; pixels: Uint8Array; painted: boolean } | null> | null) | null = null;

// Heartbeat state.
let frames = 0;
let seenFrames = -1;
let lastAdvance = 0;
/** 0 frames flowing, 1 stalled (an error was logged), 2 stopped (the fatal was). */
let stalled: 0 | 1 | 2 = 0;
const losses: number[] = [];

const clip = (s: string) => (s.length > MSG_MAX ? `${s.slice(0, MSG_MAX)}…` : s);

/** Anything a console call or a rejection can carry, as one line. */
function describe(v: unknown): string {
  if (v instanceof Error) return `${v.name}: ${v.message}${v.stack ? `\n${v.stack.split('\n').slice(1, 4).join('\n')}` : ''}`;
  if (typeof v === 'string') return v;
  try { return JSON.stringify(v) ?? String(v); } catch { return String(v); }
}

function snapshot(): CrashSnapshot {
  const out: CrashSnapshot = {};
  for (const [key, fn] of providers) {
    try { Object.assign(out, fn()); } catch { out[`${key}Failed`] = true; }
  }
  if (carriedSnap) Object.assign(out, carriedSnap);
  return out;
}

let lastWrite = -Infinity;
function persist(now = false, force = false) {
  const write = () => {
    saveTimer = null;
    lastWrite = performance.now();
    try { localStorage.setItem(STORE, JSON.stringify(ring)); } catch { /* full, or private: the ring still lives here */ }
  };
  // At once, but not more than once a second: an error that fires every
  // frame must not become sixty synchronous writes of the whole ring a
  // second — the box would be what stalled the show.
  if (force || (now && performance.now() - lastWrite > 1000)) { if (saveTimer) clearTimeout(saveTimer); write(); return; }
  if (!saveTimer) saveTimer = setTimeout(write, now ? 250 : 500);
}

/*
  The engine's worker (PLAN 50d-5e, 50c-2c). Under `?engine=worker` the
  render loop, the device's loss and its recovery all run in a worker, with a
  copy of this module of their own that the page never installs. Before
  50c-2c that copy kept a ring of its own and persisted it through the
  worker's localStorage stand-in (`workerGlobals.ts`) to the same key as the
  page's, so the two rings wrote over each other; the engine's lines never
  reached the page's log, the corner dot or a report; and the heartbeat's only
  input, `beat()`, ran where no watchdog listened, so a worker plate that
  stopped was never called stopped. One log, the page's: the worker's copy is
  told where to send (`carryTo`), and sends each line with its own snapshot
  (the engine's half of what a line knows: rung, fps, steps) and its frame
  count, which the page's copy takes in (`carried`) as if its own.
*/

/** What a worker's crash log sends the page's: a line with the engine's snapshot, or frames drawn since the last count. */
export type CrashCarry =
  | { line: { level: CrashLevel; source: string; msg: string; snap: CrashSnapshot } }
  | { frames: number; snap: CrashSnapshot };

let carry: ((c: CrashCarry) => void) | null = null;
/** On the page: the engine's last snapshot from its worker, part of every line the page writes itself. */
let carriedSnap: CrashSnapshot | null = null;

/** Add a line. Errors and fatals are written through at once: the page may not get another chance. */
export function record(level: CrashLevel, source: string, msg: string, snap?: CrashSnapshot, via?: 'worker'): CrashEntry | null {
  const text = clip(msg);
  if (level !== 'fatal' && ignore.some((re) => re.test(text))) return null;
  if (carry) { carry({ line: { level, source, msg: text, snap: snapshot() } }); return null; }
  // The same line again: counted on the last one rather than filling the ring.
  const prev = ring[ring.length - 1];
  if (prev && prev.load === LOAD && prev.level === level && prev.source === source && prev.msg === text && prev.via === via && level !== 'fatal') {
    prev.repeats = (prev.repeats ?? 0) + 1;
    prev.lastT = Date.now();
    persist();
    return prev;
  }
  const entry: CrashEntry = {
    t: Date.now(),
    up: +((performance.now() - T0) / 1000).toFixed(2),
    load: LOAD,
    level,
    source,
    msg: text,
    snap: snap ? { ...snapshot(), ...snap } : snapshot(),
    ...(via ? { via } : {}),
  };
  ring.push(entry);
  if (ring.length > RING) ring.splice(0, ring.length - RING);
  persist(level === 'error' || level === 'fatal', level === 'fatal');
  for (const fn of listeners) { try { fn(entry); } catch { /* a listener is not allowed to take the log down */ } }
  return entry;
}

/** Hook everything. Idempotent; call it as early as the page allows. */
export function install(opts: { ignore?: RegExp[] } = {}): void {
  if (opts.ignore) ignore = [...IGNORE, ...opts.ignore];
  if (installed || typeof window === 'undefined') return;
  installed = true;

  try {
    const stored = JSON.parse(localStorage.getItem(STORE) ?? '[]') as CrashEntry[];
    if (Array.isArray(stored)) {
      ring = stored.slice(-RING);
      const lastLoad = ring.length ? ring[ring.length - 1].load : null;
      previousTail = lastLoad ? ring.filter((e) => e.load === lastLoad).slice(-40) : [];
    }
  } catch { ring = []; }

  // The previous load that never said goodbye: a tab crash, an OOM kill, or
  // a reload the page did not get to see. Not a fatal on its own — mobile
  // browsers discard background tabs without a word — but worth its line.
  const prevEnd = previousTail[previousTail.length - 1];
  if (prevEnd && prevEnd.source !== 'unload') {
    record('warn', 'boot', `the previous load (${prevEnd.load}) ended without unloading; its last line: [${prevEnd.level}] ${prevEnd.source}: ${prevEnd.msg.split('\n')[0]}`);
  }
  record('info', 'boot', `load ${LOAD} · ${location.pathname}${location.search}`);

  window.addEventListener('error', (e) => {
    // A resource that failed to load arrives here too, with no message.
    if (!e.message && e.target && e.target !== window) return;
    record('error', 'window', `${e.message}${e.filename ? ` (${e.filename.split('/').pop()}:${e.lineno}:${e.colno})` : ''}${e.error?.stack ? `\n${String(e.error.stack).split('\n').slice(1, 4).join('\n')}` : ''}`);
  });
  window.addEventListener('unhandledrejection', (e) => record('error', 'promise', describe(e.reason)));

  hookConsole();

  window.addEventListener('pagehide', () => { record('info', 'unload', 'pagehide'); persist(true, true); });
  document.addEventListener('visibilitychange', () => {
    // A hidden tab gets no frames and that is not a stall; start counting again.
    lastAdvance = performance.now();
    if (document.visibilityState === 'hidden') persist(true, true);
  });

  setInterval(() => {
    if (seenFrames < 0) return;                  // no frame yet: not armed
    const now = performance.now();
    if (frames !== seenFrames) {
      if (stalled) record('info', 'heartbeat', `frames resumed after ${((now - lastAdvance) / 1000).toFixed(1)}s`);
      seenFrames = frames;
      lastAdvance = now;
      stalled = 0;
      return;
    }
    if (document.visibilityState !== 'visible') return;
    const quiet = now - lastAdvance;
    if (stalled < 1 && quiet > STALL_S * 1000) {
      stalled = 1;
      record('error', 'heartbeat', `no frame for ${STALL_S}s with the tab visible (${frames} drawn this load)`);
    } else if (stalled < 2 && quiet > STOP_S * 1000) {
      stalled = 2;
      record('fatal', 'heartbeat', `no frame for ${STOP_S}s with the tab visible (${frames} drawn this load): the plate has stopped`);
    }
  }, 1000);
}

/** `console.error` and `warn` as lines: the page's, and the worker's when it carries. */
function hookConsole(): void {
  for (const level of ['error', 'warn'] as const) {
    const original = console[level].bind(console);
    let inside = false;
    console[level] = (...args: unknown[]) => {
      if (!inside) {
        inside = true;
        const text = args.map(describe).join(' ');
        try { record(level, /WebGPU/.test(text) ? 'gpu' : 'console', text); } finally { inside = false; }
      }
      original(...args);
    };
  }
}

/** One frame drawn. The render loop calls this; it is the heartbeat's only input. */
export function beat(): void {
  frames++;
  if (seenFrames < 0) { seenFrames = frames; lastAdvance = performance.now(); }
}

/**
 * The worker's side of the one log (see `CrashCarry`): every line from here
 * on goes to `send` instead of a ring of this copy's own, and the frames
 * `beat()` counts go with it twice a second. Twice a second because the
 * page's watchdog looks once a second and calls a plate stalled after six
 * quiet ones: a count a frame would be sixty messages a second for nothing,
 * and half a second late is far inside the six. A worker that stops drawing
 * sends no more frames, which is what the watchdog listens for. The engine's
 * snapshot rides with the count (and goes alone when it changed with no
 * frame, as before the first), so a line the page writes itself (the
 * watchdog's stall and fatal above all) says the rung and the engine it
 * stopped in, as the same line on the page path does. The worker's own `console.error` and `warn` are
 * hooked here too: the device's loss and its validation errors are said there.
 */
export function carryTo(send: (c: CrashCarry) => void): void {
  if (carry) { carry = send; return; }
  carry = send;
  hookConsole();
  let sent = 0;
  let said = '';
  setInterval(() => {
    const snap = snapshot();
    const text = JSON.stringify(snap);
    if (frames === sent && text === said) return;
    const n = frames - sent;
    sent = frames;
    said = text;
    carry?.({ frames: n, snap });
  }, 500);
}

/** The page's side: a worker's line or frame count, taken in as this log's own. */
export function carried(c: CrashCarry): void {
  if ('frames' in c) {
    frames += c.frames;
    carriedSnap = c.snap;
    // Armed by a frame, as `beat()` is: a snapshot that moved before the first frame is not one.
    if (c.frames > 0 && seenFrames < 0) { seenFrames = frames; lastAdvance = performance.now(); }
    return;
  }
  record(c.line.level, c.line.source, c.line.msg, c.line.snap, 'worker');
}

/**
 * A device loss, from the handler that recovers from it. The loss's own line
 * is its `console.error`; this counts them, because one is a recovery and
 * three in a minute is a machine that will not hold a device — a stop.
 */
export function deviceLost(reason: string): void {
  const now = performance.now() / 1000;
  losses.push(now);
  while (losses.length && now - losses[0] > LOSS_WINDOW_S) losses.shift();
  if (losses.length >= LOSS_FATAL) record('fatal', 'gpu', `${losses.length} device losses in ${LOSS_WINDOW_S}s (last: ${reason || 'unknown'}); recovery is not holding`);
}

/** The recovery finished: a new device, the look laid again. */
export function recovered(what: string): void {
  record('info', 'recovery', what);
}

/** Contribute to every line's snapshot. Returns the remover. */
export function provide(key: string, fn: () => CrashSnapshot): () => void {
  providers.set(key, fn);
  return () => { if (providers.get(key) === fn) providers.delete(key); };
}

/** The report's larger parts: the full debug state, the look, the GPU, a frame. */
export function provideReport(parts: {
  debug?: () => unknown;
  look?: () => unknown;
  /** Sync where the engine is on this thread; a promise where it is the worker's, asked when the report is made (PLAN 50c-2e). */
  gpu?: () => Record<string, unknown> | Promise<Record<string, unknown> | null>;
  grab?: () => Promise<{ width: number; height: number; pixels: Uint8Array; painted: boolean } | null> | null;
}): void {
  if (parts.debug) debugState = parts.debug;
  if (parts.look) lookState = parts.look;
  if (parts.gpu) gpuInfo = parts.gpu;
  if (parts.grab) grab = parts.grab;
}

/**
 * The plate's frame, read once, for a saved look's chip (lib/lookThumbs.ts,
 * PLAN 34b-6). The visualizer hands the app one door to its picture, here,
 * for the report; a second door for the thumbs would grow LiquidVisualizer.tsx,
 * which is at its size ceiling (`npm run sizes`), to register the same
 * function twice. Null before a plate is up, and from a draft preview.
 */
export function grabPlateFrame(): Promise<{ width: number; height: number; pixels: Uint8Array; painted: boolean } | null> | null {
  return grab ? grab() : null;
}

/**
 * The GPU part as this thread's copy holds it, for the worker host to answer
 * the page's `reportGpu` ask with (PLAN 50c-2e): in the worker the engine's
 * `provideReport` lands here, never in the page's copy that builds the
 * report. Null before a device, `{ failed }` if reading it threw.
 */
export async function reportGpu(): Promise<Record<string, unknown> | null> {
  if (!gpuInfo) return null;
  try { return await gpuInfo(); } catch (e) { return { failed: describe(e) }; }
}

export function subscribe(fn: (e: CrashEntry) => void): () => void {
  listeners.add(fn);
  return () => { listeners.delete(fn); };
}

export const entries = (): CrashEntry[] => ring.slice();
export const thisLoad = (): CrashEntry[] => ring.filter((e) => e.load === LOAD);
export const previous = (): CrashEntry[] => previousTail.slice();
/** The newest line, whichever load wrote it. */
export const latest = (): CrashEntry | null => ring[ring.length - 1] ?? null;
/**
 * The line that preceded the death: the last one the previous load wrote.
 * After the reload a crash usually ends in, this is the one to read.
 */
export const last = (): CrashEntry | null => [...previousTail].reverse().find((e) => e.source !== 'unload') ?? null;
/** The last fatal of this load, or of the previous one if it ended on one. */
export const lastFatal = (): CrashEntry | null =>
  [...thisLoad()].reverse().find((e) => e.level === 'fatal')
  ?? [...previousTail].reverse().find((e) => e.level === 'fatal')
  ?? null;
export const loadId = LOAD;
/**
 * Frames the render loop has got through this load: the heartbeat's own count
 * (the worker's frames are added to it in `carried`, so it reads the same on
 * either engine). The "GPU stopped" page asks it one thing: has this load
 * drawn the show at all? A device that never came is a first-run problem, a
 * browser to change; one that came, drew and went is a show to get back.
 */
export const beats = (): number => frames;
/** How long before this load a show can have been drawing and still be the one a reload is trying to get back. */
const SHOW_GONE_MS = 15 * 60_000;
/**
 * Whether a load just before this one ran WebGPU or lost its device: a
 * performer who reloads while the GPU is still coming back (PLAN 55-20b).
 * Reads the whole `ring`, not `previousTail` (only the last 40 lines of the
 * last load), because a GPU lost while pipelines are building logs more than 40
 * failed builds after "device lost". A load that only failed to find WebGPU
 * never sets `snap.engine` off `'none'` and never loses a device, so a machine
 * that never drew still reads false.
 *
 * Just before, not ever. The ring holds 200 lines and a quiet load writes a
 * handful, so a show from last week is still in it. A browser whose GPU was
 * switched off since would then be told for two and a half minutes that its GPU
 * had dropped out, and after that to try again, and never reach the page that
 * says how to turn it on. Fifteen minutes is the whole ladder several times
 * over. It is counted back from this load's start and not from now, so the
 * answer is the same when the ladder ends as when it began; and the asks of a
 * load that never got a device do not count, or reloading would keep it true.
 */
export const priorLoadDrew = (): boolean => ring.some((e) =>
  e.load !== LOAD && BORN - (e.lastT ?? e.t) < SHOW_GONE_MS && (
    (typeof e.snap?.engine === 'string' && e.snap.engine !== 'none')
    || (e.source === 'gpu' && /device lost/i.test(e.msg))
  ));
/**
 * A line that says the plate came back: the recovery's own ("a new device,
 * the look laid again") or the heartbeat's "frames resumed". Kept here, beside
 * the two places that write those lines, so the chip that reads them cannot
 * drift from their wording: it is told by source and level, never by text.
 */
export const isComeback = (e: CrashEntry): boolean =>
  e.source === 'recovery' || (e.source === 'heartbeat' && e.level === 'info');
/**
 * Did the plate come back after this fatal? Only this load's can have: a
 * fatal the previous load ended on was answered by a reload, not a recovery,
 * and the frames this load draws say nothing about that one (55-20: the chip
 * said "The plate stopped" over a plate that had been drawing again for a
 * minute, which reads as a show still down).
 */
export function cameBackAfter(fatal: CrashEntry): boolean {
  if (fatal.load !== LOAD) return false;
  // By place in the ring, not by clock: a line a millisecond later can carry the same `t`. The
  // entry may be a copy (the ring is rewritten when it is stored), so fall back to its time.
  let at = ring.lastIndexOf(fatal);
  if (at < 0) at = ring.findIndex((e) => e.load === LOAD && e.level === 'fatal' && e.t === fatal.t && e.msg === fatal.msg);
  if (at < 0) return false;
  // Newest first: what matters is how things stand now. A second stop after the comeback is a
  // plate that is down again, and a comeback after a second stop is one that is up.
  for (let i = ring.length - 1; i > at; i--) {
    const e = ring[i];
    if (e.load !== LOAD) continue;
    if (e.level === 'fatal') return false;
    if (isComeback(e)) return true;
  }
  return false;
}
export function clear(): void { ring = []; previousTail = []; persist(true, true); }

/**
 * Whatever the debug object holds, made JSON-safe: functions dropped, typed
 * arrays and GPU objects summarised, cycles cut, depth and width capped, so a
 * report never carries a megabyte of dye field or throws on a dead device.
 */
export function jsonSafe(v: unknown, depth = 0, seen = new WeakSet<object>()): unknown {
  if (v === null || typeof v === 'boolean' || typeof v === 'string') return v;
  if (typeof v === 'number') return Number.isFinite(v) ? v : String(v);
  if (typeof v === 'bigint') return String(v);
  if (typeof v !== 'object') return undefined;   // functions, symbols, undefined
  if (seen.has(v)) return '[cycle]';
  if (ArrayBuffer.isView(v)) return `[${v.constructor.name} ×${(v as unknown as { length?: number }).length ?? v.byteLength}]`;
  if (v instanceof ArrayBuffer) return `[ArrayBuffer ${v.byteLength}B]`;
  const ctor = (v as { constructor?: { name?: string } }).constructor?.name ?? '';
  if (/^GPU/.test(ctor)) return `[${ctor}]`;
  if (typeof Element !== 'undefined' && v instanceof Element) return `[${v.tagName.toLowerCase()}]`;
  if (depth >= 5) return '[…]';
  seen.add(v);
  if (Array.isArray(v)) {
    const out = v.slice(0, 48).map((x) => jsonSafe(x, depth + 1, seen));
    if (v.length > 48) out.push(`[+${v.length - 48}]`);
    return out;
  }
  if (v instanceof Map) return jsonSafe(Object.fromEntries(v), depth, seen);
  if (v instanceof Set) return jsonSafe([...v], depth, seen);
  const out: Record<string, unknown> = {};
  let n = 0;
  for (const key of Object.keys(v)) {
    if (++n > 80) { out['…'] = `+${Object.keys(v).length - 80} keys`; break; }
    let x: unknown;
    try { x = (v as Record<string, unknown>)[key]; } catch (e) { x = `[threw: ${describe(e)}]`; }
    const safe = jsonSafe(x, depth + 1, seen);
    if (safe !== undefined) out[key] = safe;
  }
  return out;
}

/**
 * The GPU part, never a throw and never a hang: on the worker path it is an
 * ask across the thread (PLAN 50c-2e), and a worker that never answers (a
 * wedged engine, which is when a report matters most) must not hold the
 * report, so it gets two seconds and then reads as missing. It needs no frame,
 * only the engine's thread, so a slow plate answers it as fast as a quick one.
 */
async function gpuPart(): Promise<unknown> {
  if (!gpuInfo) return null;
  try {
    const v = gpuInfo();
    if (!(v instanceof Promise)) return v;
    return await Promise.race([v, new Promise<{ failed: string }>((r) => setTimeout(() => r({ failed: 'the engine did not answer in 2 s' }), 2000))]);
  } catch (e) { return { failed: describe(e) }; }
}

/**
 * How long a report waits for its frame. The frame is a real one: it takes its
 * turn on the GPU behind the frames already sent, and then as long as a frame
 * takes. At two seconds, a plate drawing one frame in three (which is when
 * somebody sends a report) never once had its picture in, fourteen reports
 * out of fourteen (PLAN 55-20g). Twenty covers three frames of a plate twice
 * as slow as that one. It is only ever spent on a plate that never answers:
 * a frame that comes is taken when it comes, and a device known to be gone
 * says so at once. The worker's ask across the thread (`askNow` in
 * plateWorker.ts) is a second wait inside this one and uses the same number.
 */
export const FRAME_PATIENCE_MS = 20_000;

/** A frame as a JPEG no wider than `maxWidth`, or null — never a throw, never a hang. */
async function screenshot(maxWidth = 960): Promise<CrashReport['screenshot']> {
  if (!grab) return null;
  try {
    const pending = grab();
    if (!pending) return null;
    const shot = await Promise.race([pending, new Promise<null>((r) => setTimeout(() => r(null), FRAME_PATIENCE_MS))]);
    if (!shot || !shot.width || !shot.height) return null;
    const full = document.createElement('canvas');
    full.width = shot.width;
    full.height = shot.height;
    full.getContext('2d')!.putImageData(new ImageData(new Uint8ClampedArray(shot.pixels.buffer, shot.pixels.byteOffset, shot.pixels.byteLength), shot.width, shot.height), 0, 0);
    const scale = Math.min(1, maxWidth / shot.width);
    const out = document.createElement('canvas');
    out.width = Math.round(shot.width * scale);
    out.height = Math.round(shot.height * scale);
    out.getContext('2d')!.drawImage(full, 0, 0, out.width, out.height);
    return { dataUrl: out.toDataURL('image/jpeg', 0.85), width: out.width, height: out.height, painted: shot.painted };
  } catch (e) {
    record('warn', 'report', `screenshot failed: ${describe(e)}`);
    return null;
  }
}

/**
 * The whole report, as one JSON-ready object. Every part is fenced: a report
 * from a page whose device is destroyed still returns, with `screenshot: null`.
 */
export async function buildReport(opts: { note?: string; screenshot?: boolean; settings?: boolean } = {}): Promise<CrashReport> {
  const guard = <T,>(fn: (() => T) | null): T | { failed: string } | null => {
    if (!fn) return null;
    try { return fn(); } catch (e) { return { failed: describe(e) }; }
  };
  const nav = navigator as Navigator & { deviceMemory?: number };
  return {
    kind: 'chromaglass-crash-report',
    version: 1,
    at: new Date().toISOString(),
    note: opts.note ?? '',
    url: location.href,
    env: {
      userAgent: nav.userAgent,
      platform: nav.platform,
      language: nav.language,
      cores: nav.hardwareConcurrency,
      memoryGB: nav.deviceMemory,
      screen: { width: screen.width, height: screen.height, dpr: devicePixelRatio, window: [innerWidth, innerHeight] },
      visibility: document.visibilityState,
      load: LOAD,
      upSeconds: +((performance.now() - T0) / 1000).toFixed(1),
      framesThisLoad: frames,
      gpu: jsonSafe(await gpuPart()),
    },
    snapshot: snapshot(),
    debug: jsonSafe(guard(debugState)),
    look: opts.settings === false ? null : jsonSafe(guard(lookState)),
    log: thisLoad(),
    previous: previous(),
    history: entries(),
    screenshot: opts.screenshot === false ? null : await screenshot(),
  };
}

/** Where Send goes. Unset, there is no Send. */
export const REPORT_URL: string | undefined = import.meta.env?.VITE_CRASH_REPORT_URL || undefined;

export async function sendReport(report: CrashReport): Promise<void> {
  if (!REPORT_URL) throw new Error('no report endpoint configured');
  const res = await fetch(REPORT_URL, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(report) });
  if (!res.ok) throw new Error(`the endpoint answered ${res.status}`);
}

/** What `chromaglassDebug().crash` exposes. */
export const crashApi = {
  last, latest, entries, previous, thisLoad, lastFatal, clear, record,
  report: (note?: string) => buildReport({ note }),
  load: LOAD,
  beats,
};

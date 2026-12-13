/**
 * The page's globals, as a worker's engine reads them (PLAN 50d-5e).
 *
 * The engine was written on the page, and about forty of the 372 modules it
 * bundles read the page's globals: `window.location` for the query's
 * switches (`?sim=`, `?gpu=`, `?debug`), `innerWidth` and `devicePixelRatio`
 * to size the canvas, `localStorage` for the governor's step memory and the
 * licence's tier, `matchMedia` for the screen's range, `document` to make a
 * scratch canvas or to ask whether the tab is showing. A dedicated worker has
 * none of them (or, for `location`, the worker script's own, whose query is
 * empty). Rewriting each of those reads to go through a host would touch
 * every one of those modules for no change in what they do, so the worker's
 * host gives them the page's values instead, here, once, before the engine is
 * imported:
 *
 *   - `window` is the worker's own global seen through a proxy: what the page
 *     sent (`location` as the page's URL, the window's size and pixel ratio,
 *     `matchMedia`'s answers) is read from that, everything else (timers,
 *     listeners, `requestAnimationFrame`, the checks' hooks written as
 *     `window.__x = …`) is the worker's global itself, its functions bound
 *     so `window.setInterval(…)` is not an illegal invocation.
 *   - `localStorage` is a copy of the page's, taken when the worker opens;
 *     every write goes back to the page (`store`), which writes its own, so
 *     the governor's memory of a look's steps outlives the tab as it did.
 *   - `document` is what the engine asks of it: `createElement('canvas')` is
 *     an `OffscreenCanvas`, `visibilityState` and `hidden` follow the page's
 *     (`visibility` messages, with a `visibilitychange` on it), and nothing
 *     else is there to find.
 *   - The clock. A worker's `performance.now()` counts from when the worker
 *     started, the page's from when the page did, and every time the page
 *     sends (an onset's, a beat's, a hand's) is on the page's clock. The
 *     messages' rule is that every input is stamped where it started and the
 *     host knows the sender's origin (`hello.origin`, `messages.ts`); this
 *     host puts the whole worker on the page's clock instead, by moving its
 *     `performance.now()` and its `requestAnimationFrame` stamps by the two
 *     origins' difference, so no stage converts a time and a reading taken
 *     on the page means the same moment in the worker. Both origins are on
 *     the browser's one high-resolution clock, so the difference is exact to
 *     the microsecond and never drifts.
 *
 * What the page sends for these is `PageGlobals`, part of the worker's own
 * `open` (`worker.ts`). Nothing here runs on the page.
 */

/** What the page tells the worker about itself when it opens. */
export interface PageGlobals {
  /** The page's address, query included. */
  href: string;
  /** The page's `performance.timeOrigin`. */
  origin: number;
  innerWidth: number;
  innerHeight: number;
  devicePixelRatio: number;
  /** The page's `localStorage`, every key. */
  storage: Record<string, string>;
  /** The page's answers to the media queries the engine asks (`screenRange.ts`, `gpu/stage.ts`). */
  media: Record<string, boolean>;
  visibility: DocumentVisibilityState;
}

/** The media queries the engine asks, which the page answers for it at `open`. */
const ENGINE_MEDIA = ['(dynamic-range: high)', '(color-gamut: p3)', '(pointer: coarse)', '(any-pointer: fine)'] as const;

/** The page's side: what it sends. */
export function pageGlobals(): PageGlobals {
  const storage: Record<string, string> = {};
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k !== null) storage[k] = localStorage.getItem(k) ?? '';
    }
  } catch { /* private browsing: the worker starts with none, as the page did */ }
  const media: Record<string, boolean> = {};
  for (const q of ENGINE_MEDIA) { try { media[q] = window.matchMedia(q).matches; } catch { media[q] = false; } }
  return {
    href: location.href, origin: performance.timeOrigin, innerWidth, innerHeight, devicePixelRatio,
    storage, media, visibility: document.visibilityState,
  };
}

/** What the worker writes back to the page's storage: a value, or `null` for a key removed. */
export interface StoreWrite { key: string; value: string | null }

type Mutable = Record<string, unknown>;

/** The worker's side: installs the page's globals. Returns what keeps them current. */
export function installPageGlobals(p: PageGlobals, store: (w: StoreWrite) => void) {
  const g = globalThis as unknown as Mutable;
  const page: Mutable = {
    location: new URL(p.href),
    innerWidth: p.innerWidth,
    innerHeight: p.innerHeight,
    devicePixelRatio: p.devicePixelRatio,
    matchMedia: (q: string) => ({
      matches: p.media[q] ?? false, media: q,
      addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {},
    }),
  };
  for (const k of ['innerWidth', 'innerHeight', 'devicePixelRatio', 'matchMedia']) g[k] = page[k];

  // The page's clock (see the header): the two origins' difference, added to every stamp the worker reads.
  const shift = performance.timeOrigin - p.origin;
  const now = performance.now.bind(performance);
  performance.now = () => now() + shift;
  const raf = (g.requestAnimationFrame as (cb: FrameRequestCallback) => number).bind(globalThis);
  g.requestAnimationFrame = (cb: FrameRequestCallback) => raf((t) => cb(t + shift));

  const data = new Map(Object.entries(p.storage));
  const storage = {
    get length() { return data.size; },
    key: (i: number) => [...data.keys()][i] ?? null,
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => { data.set(k, String(v)); store({ key: k, value: String(v) }); },
    removeItem: (k: string) => { data.delete(k); store({ key: k, value: null }); },
    clear: () => { for (const k of [...data.keys()]) storage.removeItem(k); },
  };
  g.localStorage = storage;

  const doc = new EventTarget() as EventTarget & Mutable;
  doc.visibilityState = p.visibility;
  doc.hidden = p.visibility === 'hidden';
  doc.createElement = (tag: string) => {
    if (tag !== 'canvas') throw new Error(`no <${tag}> in the engine's worker`);
    return new OffscreenCanvas(300, 150);
  };
  doc.getElementById = () => null;
  doc.querySelector = () => null;
  g.document = doc;

  g.window = new Proxy(globalThis, {
    get(target, k) {
      if (typeof k === 'string' && k in page) return page[k];
      if (k === 'document') return doc;
      const v = Reflect.get(target, k);
      // Bound, so `window.setTimeout(…)` runs on the worker's global; a class (an upper-case name) stays itself for `new`.
      return typeof v === 'function' && typeof k === 'string' && /^[a-z]/.test(k) ? v.bind(target) : v;
    },
    set(target, k, v) { return Reflect.set(target, k, v); },
  });

  return {
    /** The window's new size, from a `resize`. */
    resized(width: number, height: number, dpr: number) {
      page.innerWidth = g.innerWidth = width;
      page.innerHeight = g.innerHeight = height;
      page.devicePixelRatio = g.devicePixelRatio = dpr;
    },
    /** The tab shown or covered: the engine pauses as it does on the page. */
    visibility(v: DocumentVisibilityState) {
      doc.visibilityState = v;
      doc.hidden = v === 'hidden';
      doc.dispatchEvent(new Event('visibilitychange'));
    },
  };
}

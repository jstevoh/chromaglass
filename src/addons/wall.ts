/**
 * The page's side of an add-on (PLAN 61c-1): it starts the worker, feeds it, listens, and ends it.
 *
 * The show is drawn by this page, so the rule here is that an add-on never makes it wait and never
 * makes it work. Three things follow.
 *
 *   - **One piece at a time.** The next piece of the show is handed over when the last has been
 *     answered. A slow add-on is skipped, never queued, as a slow gadget is (docs/link.md): what it
 *     reads next is always now, and the page holds one report for it and not a pile.
 *   - **A heartbeat.** The answer is the heartbeat. None for a second and the worker is ended, which
 *     is the one stop that works on a script stuck where QuickJS cannot cut it off.
 *   - **Nothing said is believed.** One answer to each piece, with its number, holding a short list
 *     of short texts. Anything else is a worker that is no longer running our code, and it is
 *     ended on the first message. The texts are not read here: they go to the show server, whose
 *     guard judges them as it judges any gadget's.
 *
 * Why a worker and not a frame with no rights: a loop in a frame can hold up the page it sits in,
 * and in the Mac app the page is the show.
 *
 * Loaded only when an add-on is turned on (src/app/addonsNow.ts).
 */
import engineUrl from '@jitl/quickjs-wasmfile-release-sync/wasm?url';
import type { AddonBoot, AddonReply, AddonTurn } from './addonWorker.ts';
import { DETAIL_CHARS, HANG_STEP_MS, HANG_STEPS, LOAD_STEPS, MESSAGE_CHARS, MESSAGES_PER_S, SOURCE_CHARS } from './limits.ts';
import type { AddonEnd } from './words.ts';

export type WallOptions = {
  source: string;
  seed: number;
  dials?: Record<string, number>;
  /** Each declared dial's `[min, max]`, enforced before any value crosses into the worker. */
  dialBounds?: Record<string, readonly [number, number]>;
  /** One message the script sent, as text, for the guard. */
  say: (raw: string) => void;
  /** It has read its script and is running. */
  up: () => void;
  /** It is over, once, and why; `detail` is what the script said for itself. Not called for `stop`. */
  ended: (reason: AddonEnd, detail: string) => void;
};
export type Wall = {
  feed: (json: string) => void; beat: (json: string) => void; answer: (json: string) => void;
  dials: (patch: Record<string, number>) => void;
  stop: () => void;
};

let engine: Promise<WebAssembly.Module> | null = null;
/** Compiled once, off this thread, and handed to every worker: a worker may fetch nothing. */
const compiled = () => {
  engine ??= fetch(engineUrl).then((r) => r.arrayBuffer()).then((b) => WebAssembly.compile(b));
  engine.catch(() => { engine = null; });
  return engine;
};

/**
 * The ends that are the worker's to tell. The others are this page's or the show server's to say,
 * and a word that is none of them has no sentence to it: looking one up threw, and the add-on
 * stayed on the list as if it ran.
 */
const ITS_ENDS: unknown[] = ['start', 'slow', 'memory', 'flood', 'failing', 'broke', 'size', 'engine', 'unsealed'] satisfies AddonEnd[];

/** One of the worker's answers, or null when it is not one. */
function readReply(data: unknown, n: number): AddonReply | null {
  const m = data as AddonReply | null;
  if (!m || typeof m !== 'object' || m.n !== n || !Array.isArray(m.out) || m.out.length > MESSAGES_PER_S) return null;
  if (m.end !== null && !(ITS_ENDS.includes(m.end?.reason) && typeof m.end.detail === 'string' && m.end.detail.length <= DETAIL_CHARS)) return null;
  // Spread it first, so a hole counts. `every` walks only the indices an array has, and a worker that
  // answered `new Array(100)` — a length of a hundred and not one of them set — would pass a test on
  // each as if there were nothing to test, and then `say(undefined)` a hundred times down the line.
  return [...m.out].every((s) => typeof s === 'string' && s.length <= MESSAGE_CHARS) ? m : null;
}

/** Build the declared-dial map once, clamping to `[min, max]` when bounds are supplied. */
function allowedDials(dials: Record<string, number>, dialBounds?: Record<string, readonly [number, number]>): Map<string, readonly [number, number]> {
  const allowed = new Map<string, readonly [number, number]>();
  if (dialBounds) {
    for (const [k, b] of Object.entries(dialBounds)) {
      if (Array.isArray(b) && b.length === 2 && Number.isFinite(b[0]) && Number.isFinite(b[1]) && b[0] <= b[1]) allowed.set(k, [b[0], b[1]]);
    }
    return allowed;
  }
  for (const [k, v] of Object.entries(dials)) {
    if (typeof v === 'number' && Number.isFinite(v)) allowed.set(k, [-Infinity, Infinity]);
  }
  return allowed;
}

export function raiseWall({ source, seed, dials = {}, dialBounds, say, up, ended }: WallOptions): Wall {
  let worker: Worker | null = null;
  let over = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const sent: number[] = [];
  const allowed = allowedDials(dials, dialBounds);
  const bootDials = new Map<string, number>();
  for (const [k, [lo, hi]] of allowed) {
    const raw = Object.hasOwn(dials, k) ? dials[k] : undefined;
    const clamped = typeof raw === 'number' && Number.isFinite(raw) ? Math.min(hi, Math.max(lo, raw)) : lo;
    if (Number.isFinite(clamped)) bootDials.set(k, clamped);
  }
  const bootBounds = dialBounds ? Object.fromEntries(allowed) : undefined;

  const end = (reason: AddonEnd, detail = '') => {
    if (over) return;
    stop();
    ended(reason, detail);
  };
  function stop() {
    over = true;
    clearTimeout(timer);
    if (worker) { worker.onmessage = worker.onerror = worker.onmessageerror = null; worker.terminate(); worker = null; }
    next.answer.length = 0;
    next.dials.clear();
  }

  /** Steps this page was awake for with no answer. Each is set when the last has run, so a page held up for two seconds counts one and not eight. */
  const wait = (steps: number) => {
    clearTimeout(timer);
    let left = steps;
    const step = () => { if (--left <= 0) end('stuck'); else timer = setTimeout(step, HANG_STEP_MS); };
    timer = setTimeout(step, HANG_STEP_MS);
  };

  let n = -1, waiting = true;
  const next = { feed: null as string | null, beat: null as string | null, answer: [] as string[], dials: new Map<string, number>() };
  const give = () => {
    if (over || waiting) return;
    let kind: AddonTurn['kind'], json: string;
    if (next.dials.size) { kind = 'dials'; json = JSON.stringify(Object.fromEntries(next.dials)); next.dials.clear(); }
    else if (next.answer.length) { kind = 'answer'; json = next.answer.shift()!; }
    else if (next.beat !== null) { kind = 'beat'; json = next.beat; next.beat = null; }
    else if (next.feed !== null) { kind = 'tick'; json = next.feed; next.feed = null; }
    else return;
    waiting = true;
    worker!.postMessage({ n: ++n, kind, json } satisfies AddonTurn);
    wait(HANG_STEPS);
  };

  const heard = (data: unknown) => {
    const m = waiting ? readReply(data, n) : null;
    if (!m) return end('broke');
    clearTimeout(timer);
    if (m.end) return end(m.end.reason, m.end.detail);
    // Its number is taken only once it is answered, so a worker cannot answer ahead.
    if (n === -1) { n = 0; wait(HANG_STEPS); return; }
    waiting = false;
    if (n === 0) up();
    const t = performance.now();
    for (const raw of m.out) {
      while (sent.length && t - sent[0] >= 1000) sent.shift();
      sent.push(t);
      if (sent.length > MESSAGES_PER_S + MESSAGES_PER_S / 10) return end('flood');
      say(raw);
      if (over) return;
    }
    give();
  };

  if (source.length > SOURCE_CHARS) queueMicrotask(() => end('size'));
  else {
    compiled().then((module) => {
      if (over) return;
      worker = new Worker(new URL('./addonWorker.ts', import.meta.url), { type: 'module', name: 'ChromaGlass add-on' });
      worker.onmessage = (e) => heard(e.data);
      worker.onmessageerror = () => end('broke');
      worker.onerror = (e) => { e.preventDefault(); end(n < 0 ? 'engine' : 'broke'); };
      wait(LOAD_STEPS);
      worker.postMessage({ engine: module, source, seed, dials: Object.fromEntries(bootDials), ...(bootBounds ? { dialBounds: bootBounds } : {}) } satisfies AddonBoot);
    }, () => end('engine'));
  }

  return {
    feed(json) { next.feed = json; give(); },
    beat(json) { next.beat = json; give(); },
    // It is told what became of everything it said, so these are kept and not only the newest. No more than it may say in a second: past that it is asking and not listening.
    answer(json) {
      if (over) return;
      if (next.answer.length >= MESSAGES_PER_S) return end('flood');
      next.answer.push(json);
      give();
    },
    dials(patch) {
      if (over) return;
      let changed = false;
      for (const [k, v] of Object.entries(patch)) {
        const b = allowed.get(k);
        if (!b || typeof v !== 'number' || !Number.isFinite(v)) continue;
        next.dials.set(k, Math.min(b[1], Math.max(b[0], v)));
        changed = true;
      }
      if (changed) give();
    },
    stop,
  };
}

/**
 * The room somebody else's script runs in (PLAN 61c-1): the first wall.
 *
 * QuickJS is a whole JavaScript engine compiled to WebAssembly. A script in it is not running in
 * the browser's engine at all, so there is nothing to hide from it: `fetch`, `document`, `window`
 * and the show do not exist in there and never did. It gets a language, what is handed in, and one
 * function that hands something out.
 *
 *     function tick(feed) { … }      twenty times a second, the feed of docs/link.md
 *     function beat(b) { … }         on each beat
 *     function answer(a) { … }       what became of a message it sent
 *     send({ type: 'drop', x, y })   the messages a gadget may send; gives back its number
 *
 * There is no clock and no luck of its own. `Date` is left out and `Math.random` starts from a
 * seed the caller gives, so the same feed gives the same moves: that is what lets `kit try` (61c-4)
 * show a builder at a desk what the app will do on the night. `feed.t` is the time.
 *
 * Nothing in this file knows about a browser. The worker (addonWorker.ts) runs it in the app, and
 * Node runs the same file for the check and the kit. What it says it holds is only half of the
 * promise: a fault in QuickJS or in this file would be inside the worker, which is the second wall
 * (wall.ts), and that one trusts nothing said here.
 */
import { newQuickJSWASMModuleFromVariant, newVariant, type QuickJSContext, type QuickJSHandle, type QuickJSSyncVariant } from 'quickjs-emscripten-core';
import loadEngine from '@jitl/quickjs-wasmfile-release-sync/emscripten-module';
import { QuickJSFFI } from '@jitl/quickjs-wasmfile-release-sync/ffi';
import {
  DETAIL_CHARS, MEMORY_MAX_BYTES, MEMORY_MAX_PAGES, MEMORY_SOFT_BYTES, MEMORY_START_PAGES, MESSAGE_CHARS, MESSAGES_PER_S,
  SOURCE_CHARS, STACK_BYTES, START_MS, STRIKES, STRIKE_WINDOW_MS, TICK_MS,
} from './limits.ts';
import type { AddonEnd } from './words.ts';

/** The package's own list loads these two on demand. Named here instead, so that the worker is one file and needs leave to load nothing (server/addons.js's `ADDON_CSP`). */
const ENGINE = { type: 'sync', importFFI: async () => QuickJSFFI, importModuleLoader: async () => loadEngine } as unknown as QuickJSSyncVariant;

export type SandboxEnd = { reason: AddonEnd; detail?: string };
/** What came of one call: the messages it sent, as the text of each, and why it ended if it did. */
export type SandboxTurn = { out: string[]; end: SandboxEnd | null };

export type SandboxOptions = {
  /** QuickJS's WebAssembly, compiled. Whoever makes the sandbox fetches it: the worker may not. */
  engine: WebAssembly.Module;
  /** Where `Math.random` starts. */
  seed: number;
  /** The add-on's own dials, by name (61c-2). */
  dials?: Record<string, number>;
  /** Each declared dial's `[min, max]`, so live updates carry only declared keys held to their ends (61c-2). */
  dialBounds?: Record<string, readonly [number, number]>;
  /** Milliseconds, for the time limits. */
  now?: () => number;
  /** Milliseconds, for messages a second and strikes: the feed's clock where a night is played faster than it lasts. */
  clock?: () => number;
};

/*
  Run before the script, and what it returns is kept out here and never put where the script can
  reach it. Everything it uses later is taken now: a script that replaces `JSON.stringify` or
  `Object.assign` changes its own, and `send` goes on writing what it was given.

  The names are looked up at each call (`typeof tick`), so `function tick`, `const tick = () =>` and
  a `tick` put there on the first beat all work.
*/
const PRELUDE = `(function (post, seed, dials, bounds) {
  'use strict';
  const parse = JSON.parse, write = JSON.stringify, assign = Object.assign, imul = Math.imul, G = globalThis;
  // Taken before the script runs, so that reading a failure uses the language as it was, not as the
  // script left it. rapply is called as a plain function, never as a method, so a script that later
  // rewrites Reflect.apply or Function.prototype.call cannot reach the call that truncates the text.
  const rapply = Reflect.apply, slc = String.prototype.slice;
  const create = Object.create, keys = Object.keys, def = Object.defineProperty, hasOwn = Object.prototype.hasOwnProperty;
  const isArr = Array.isArray, finite = Number.isFinite, lo = Math.min, hi = Math.max;
  let a = seed >>> 0, n = 0;
  Object.defineProperty(Math, 'random', { configurable: true, writable: true, enumerable: false, value: function random() {
    a = (a + 0x6D2B79F5) | 0;
    let t = imul(a ^ (a >>> 15), a | 1);
    t ^= t + imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  } });
  delete G.SharedArrayBuffer;
  const put = (k, value) => Object.defineProperty(G, k, { configurable: false, writable: false, enumerable: true, value });
  put('send', function send(m) {
    if (m === null || typeof m !== 'object') throw new TypeError('send takes a message, such as { type: "drop", x: 0.5, y: 0.5 }');
    const id = ++n;
    const s = write(assign({}, m, { id }));
    post(typeof s === 'string' ? s : '');
    return id;
  });
  // Live dial values stay behind private null-prototype maps with non-configurable getters, so a
  // script cannot freeze, replace or intercept updates while still reading dials.amount directly.
  const initial = parse(dials), parsedBounds = parse(bounds);
  const values = create(null), limits = create(null), dialBox = {};
  const clamp = (k, v) => {
    if (typeof v !== 'number' || !finite(v)) return undefined;
    const b = limits[k];
    return b ? lo(b[1], hi(b[0], v)) : v;
  };
  if (isArr(parsedBounds)) {
    for (let i = 0; i < parsedBounds.length; i++) {
      const row = parsedBounds[i];
      if (!isArr(row) || row.length !== 3) continue;
      const k = row[0], min = row[1], max = row[2];
      if (typeof k !== 'string' || typeof min !== 'number' || typeof max !== 'number' || !finite(min) || !finite(max) || min > max) continue;
      limits[k] = [min, max];
      const v = initial && typeof initial === 'object' && rapply(hasOwn, initial, [k]) ? clamp(k, initial[k]) : undefined;
      values[k] = v === undefined ? min : v;
      def(dialBox, k, { configurable: false, enumerable: true, get: () => values[k] });
    }
  } else if (initial && typeof initial === 'object') {
    for (const k of keys(initial)) {
      const v = initial[k];
      if (typeof v !== 'number' || !finite(v)) continue;
      values[k] = v;
      def(dialBox, k, { configurable: false, enumerable: true, get: () => values[k] });
    }
  }
  put('dials', dialBox);
  return {
    tick: (s) => { if (typeof tick === 'function') tick(parse(s)); },
    beat: (s) => { if (typeof beat === 'function') beat(parse(s)); },
    answer: (s) => { if (typeof answer === 'function') answer(parse(s)); },
    dials: (s) => {
      const patch = parse(s);
      if (!patch || typeof patch !== 'object' || isArr(patch)) return;
      for (const k of keys(patch)) {
        if (!(k in values)) continue;
        const v = clamp(k, patch[k]);
        if (v !== undefined) values[k] = v;
      }
    },
    any: () => typeof tick === 'function' || typeof beat === 'function',
    /*
      What a failure was, read in here where the language is still the language's. An error's name and
      message are the script's to write, and may be getters that run again, so each is cut to two
      hundred letters with the slice we took first. The host then copies out at most that, never the
      megabytes a replaced String.prototype.slice would have returned for it to truncate too late.
    */
    fault: (e) => {
      const one = (v) => { try { return typeof v === 'string' ? rapply(slc, v, [0, 200]) : ''; } catch (x) { return ''; } };
      return [e == null ? '' : one(e.name), e == null ? '' : one(e.message), typeof e === 'string' ? rapply(slc, e, [0, 200]) : ''];
    },
  };
})`;

const ENTRIES = ['tick', 'beat', 'answer', 'dials', 'any'] as const;
type Entry = (typeof ENTRIES)[number];

export type Sandbox = Awaited<ReturnType<typeof createSandbox>>;

export async function createSandbox({ engine, seed, dials = {}, dialBounds, now = () => performance.now(), clock = now }: SandboxOptions) {
  // A memory of its own, with a ceiling the browser holds: see MEMORY_MAX_PAGES.
  const memory = new WebAssembly.Memory({ initial: MEMORY_START_PAGES, maximum: MEMORY_MAX_PAGES });
  // Emscripten writes to the console as it goes down. A stranger's crash is ours to put in words, not its.
  const quiet = () => {};
  const quick = await newQuickJSWASMModuleFromVariant(newVariant(ENGINE, { wasmModule: engine, wasmMemory: memory, emscriptenModule: { print: quiet, printErr: quiet } as never }));
  const runtime = quick.newRuntime();
  runtime.setMemoryLimit(MEMORY_SOFT_BYTES);
  runtime.setMaxStackSize(STACK_BYTES);
  let deadline = Infinity;
  runtime.setInterruptHandler(() => now() > deadline);

  // `Date` is left out here, and the prelude takes off `SharedArrayBuffer`, which comes with the typed arrays and has nobody to share with. The rest is the language's own.
  const vm: QuickJSContext = runtime.newContext({
    intrinsics: { BaseObjects: true, Date: false, Eval: true, StringNormalize: true, RegExp: true, RegExpCompiler: true, JSON: true, Proxy: true, MapSet: true, TypedArrays: true, Promise: true },
  });

  let ended: SandboxEnd | null = null;
  let out: string[] = [];
  const sent: number[] = [];
  const strikes: { at: number; reason: AddonEnd; detail: string }[] = [];
  const end = (reason: AddonEnd, detail = '') => { ended ??= { reason, detail: detail.slice(0, DETAIL_CHARS) }; };

  const post = vm.newFunction('post', (h) => {
    if (ended) return;
    const t = clock();
    while (sent.length && t - sent[0] >= 1000) sent.shift();
    sent.push(t);
    // Cut off where it stands: the loop that is sending is still running, and the deadline is what stops it.
    if (sent.length > MESSAGES_PER_S) { end('flood'); deadline = -Infinity; return; }
    // Its length is asked before it is copied out: a string can be as big as the sandbox.
    const length = vm.getProp(h, 'length').consume((l) => vm.getNumber(l));
    if (!(length > 0 && length <= MESSAGE_CHARS)) return { error: vm.newError(`a message is at most ${MESSAGE_CHARS} characters`) };
    out.push(vm.getString(h));
  });

  let entries: Record<Entry, QuickJSHandle> | null = null;
  let source: QuickJSHandle | null = null;
  // The prelude's reader of a failure, held so that it is not built afresh from the script's own
  // (by then rewritten) prototypes each time (see PRELUDE's `fault`).
  let fault: QuickJSHandle | null = null;

  /** What a failure was, without trusting what it says it is: an error's own `name` and `message` are the script's to write. */
  const read = (error: QuickJSHandle): { reason: AddonEnd; detail: string } => {
    if (now() > deadline) return { reason: ended?.reason ?? 'slow', detail: '' };
    // Reading it can run the script again (a getter), so it is under a deadline too.
    deadline = now() + TICK_MS;
    let name = '', message = '', plain = '';
    // `fault` cuts each field to two hundred letters in there, so what crosses back is small whatever
    // the script made of it: never the eight megabytes a thrown string or a replaced slice could hold.
    const got = fault ? vm.callFunction(fault, vm.undefined, error) : null;
    if (!got || got.error) got?.error.dispose();
    else got.value.consume((arr) => { [name, message, plain] = [0, 1, 2].map((i) => vm.getProp(arr, i).consume((h) => vm.getString(h))); });
    if (name === 'InternalError' && message === 'out of memory') return { reason: 'memory', detail: '' };
    return { reason: 'failing', detail: [name, message].filter(Boolean).join(': ') || plain || 'an error with nothing in it' };
  };

  const strike = (reason: AddonEnd, detail: string) => {
    // Memory is not given a second chance. What it holds is still held, and the next tick would only fail the same way.
    if (reason === 'memory') return end('memory');
    const t = clock();
    while (strikes.length && t - strikes[0].at >= STRIKE_WINDOW_MS) strikes.shift();
    strikes.push({ at: t, reason, detail });
    if (strikes.length >= STRIKES) end(reason, detail);
  };

  /** Anything the script does, does it in here. */
  const turn = (ms: number, first: boolean, run: () => { error?: QuickJSHandle | undefined; value?: QuickJSHandle }): SandboxTurn => {
    if (ended) return { out: [], end: ended };
    out = [];
    const until = now() + ms;
    deadline = until;
    let struck = false;
    const wrong = (error: QuickJSHandle) => {
      struck = true;
      const { reason, detail } = error.consume(read);
      if (ended) return;
      if (first) end(reason === 'failing' ? 'start' : reason, detail);
      else strike(reason, detail);
    };
    try {
      const got = run();
      if (got.error) wrong(got.error);
      else got.value?.dispose();
      // One at a time, so that a promise that makes another for ever is met by the same deadline.
      while (!ended && !struck && now() <= until && runtime.hasPendingJob()) {
        const job = runtime.executePendingJobs(1);
        if (job.error) wrong(job.error);
        else job.dispose?.();
      }
      /*
        The clock is read here as well as inside QuickJS, because a script can swallow being cut
        off. Stopped inside a promise or an async function, the stop becomes that promise's
        rejection, which nobody hears: such a script took its whole twenty thousandths on every
        tick for as long as the show ran, and never had a strike.
      */
      if (!ended && !struck && now() > until) {
        if (first) end('slow');
        else strike('slow', '');
      }
    } catch (err) {
      /*
        Not an error in the script: the engine itself gave way. JSON nested a hundred thousand deep
        did it, running the WebAssembly stack out under QuickJS's own count of it. What it left
        behind is in no known state, so this sandbox is never entered again.
      */
      end(memory.buffer.byteLength >= MEMORY_MAX_BYTES ? 'memory' : 'broke', err instanceof Error ? err.message : '');
    }
    deadline = Infinity;
    // A tick that was ended says nothing: half of what it meant to do is not something it meant to do.
    return ended ? { out: [], end: ended } : { out, end: null };
  };

  const call = (entry: Entry, json: string, ms = TICK_MS, first = false) => turn(ms, first, () => {
    const arg = vm.newString(json);
    try { return vm.callFunction(entries![entry], vm.undefined, arg); } finally { arg.dispose(); }
  });

  return {
    /** Read the script and run it through once. */
    start(text: string): SandboxTurn {
      if (ended || entries) return { out: [], end: ended ?? { reason: 'start', detail: 'it was started already' } };
      if (text.length > SOURCE_CHARS) { end('size'); return { out: [], end: ended }; }
      try {
        // Carry bounds as tuples so no untrusted dial key ever passes through a plain object lookup.
        const boundRows = dialBounds
          ? Object.entries(dialBounds).flatMap(([k, b]) => (
            Array.isArray(b) && b.length === 2 && Number.isFinite(b[0]) && Number.isFinite(b[1]) && b[0] <= b[1]
              ? [[k, b[0], b[1]] as const] : []
          ))
          : null;
        const args = [post, vm.newNumber(seed >>> 0), vm.newString(JSON.stringify(dials)), vm.newString(JSON.stringify(boundRows))];
        const made = vm.unwrapResult(vm.unwrapResult(vm.evalCode(PRELUDE, 'addon-prelude.js')).consume((f) => vm.callFunction(f, vm.undefined, ...args)));
        entries = Object.fromEntries(ENTRIES.map((k) => [k, vm.getProp(made, k)])) as Record<Entry, QuickJSHandle>;
        fault = vm.getProp(made, 'fault');
        source = made;
      } catch (err) { end('engine', err instanceof Error ? err.message : ''); return { out: [], end: ended }; }
      const said = turn(START_MS, true, () => vm.evalCode(text, 'addon.js', { type: 'global' }));
      if (ended) return said;
      // Asking what it has runs it again: `tick` can be a getter, and one that looped here, outside any deadline, held the worker for good.
      let any = false;
      const asked = turn(START_MS, true, () => {
        const got = vm.callFunction(entries!.any, vm.undefined);
        if (!got.error) any = vm.dump(got.value) === true;
        return got;
      });
      if (ended) return asked;
      if (!any) { end('start', 'it has no tick or beat in it'); return { out: [], end: ended }; }
      return { out: [...said.out, ...asked.out], end: null };
    },
    tick: (json: string) => call('tick', json),
    beat: (json: string) => call('beat', json),
    answer: (json: string) => call('answer', json),
    dials: (json: string) => call('dials', json),
    ended: () => ended,
    /** Bytes of memory it has taken, the engine's own included. */
    memory: () => memory.buffer.byteLength,
    /** Let go of it. Not after the engine broke: tidying up walks what it broke. */
    dispose() {
      if (ended && ended.reason !== 'off') return;
      end('off');
      try { for (const h of Object.values(entries ?? {})) h.dispose(); fault?.dispose(); source?.dispose(); post.dispose(); vm.dispose(); runtime.dispose(); } catch { /* the memory goes with this object either way */ }
    },
  };
}

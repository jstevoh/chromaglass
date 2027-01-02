/**
 * The worker an add-on's sandbox runs in (PLAN 61c-1): the second wall, from the inside.
 *
 * One worker for each add-on. It is given QuickJS already compiled and the script, and then one
 * piece of the show at a time; it answers each piece once, with the messages the script sent. It
 * needs nothing else, so it is given leave for nothing else.
 *
 * QuickJS says of itself that nobody has audited it, so this file is written as if a script had
 * already got out of it and was running here:
 *
 *   - **The browser holds the door, not us.** The show server sends this one file with a rule that
 *     it may load and call nothing (`ADDON_CSP`, server/addons.js): no address on the network, no
 *     other script, no worker of its own. This asks for a page and has to be refused before it will
 *     run anything. Served from anywhere that does not send the rule, an add-on does not start.
 *   - **What the rule does not cover is taken away**: the app's saved looks and settings
 *     (`indexedDB`, `caches`), its other windows (`BroadcastChannel`), the graphics card. By a list
 *     of what stays, not of what goes, so that what a browser adds next year is not left in.
 *   - **The page believes none of it** (wall.ts). It counts and measures what comes out of here
 *     again, and a worker that stops answering is ended from outside, where nothing in here can
 *     say otherwise.
 *
 * Built into one file with nothing to load, which the rule above depends on. Its name is how the
 * server knows it: it stays `addonWorker`.
 */
import { createSandbox, type Sandbox, type SandboxTurn } from './sandbox.ts';
import type { AddonEnd } from './words.ts';

/** The first message: everything the worker will ever be given but the show. */
export type AddonBoot = { engine: WebAssembly.Module; source: string; seed: number; dials: Record<string, number>; dialBounds?: Record<string, readonly [number, number]> };
/** One thing for the script to hear, and its number. */
export type AddonTurn = { n: number; kind: 'tick' | 'beat' | 'answer' | 'dials'; json: string };
/** What came of number `n`. Loading is -1 and the script's first run is 0. */
export type AddonReply = { n: number; out: string[]; end: SandboxTurn['end'] };

const post = (self as unknown as { postMessage: (m: AddonReply) => void }).postMessage.bind(self);
const fail = (n: number, reason: AddonEnd, detail = '') => post({ n, out: [], end: { reason, detail } });

/** The language, and what QuickJS's own loader and the sandbox call while a script runs. */
const KEEP = new Set(`Object Function Array Number parseFloat parseInt Infinity NaN undefined Boolean String Symbol Date Promise RegExp Error AggregateError
EvalError RangeError ReferenceError SyntaxError TypeError URIError globalThis JSON Math Intl ArrayBuffer Atomics Uint8Array Int8Array Uint16Array Int16Array Uint32Array
Int32Array Float16Array Float32Array Float64Array Uint8ClampedArray BigUint64Array BigInt64Array DataView Map BigInt Set Iterator WeakMap WeakSet WeakRef Proxy Reflect
FinalizationRegistry decodeURI decodeURIComponent encodeURI encodeURIComponent escape unescape eval isFinite isNaN constructor
self WebAssembly TextDecoder TextEncoder performance onmessage`.split(/\s+/));

/** Everything the worker's own world has beside the language, taken off it. */
function strip(): void {
  for (let o: object | null = self; o && o !== Object.prototype; o = Object.getPrototypeOf(o)) {
    for (const k of Reflect.ownKeys(o)) if (typeof k === 'string' && !KEEP.has(k)) Reflect.deleteProperty(o, k);
  }
}

/** Whether the browser is holding this worker to the rule. `data:` is asked for because it needs no network: refused, it can only have been the rule. */
const sealed = () => fetch('data:,').then(() => false, () => true);

let sandbox: Sandbox | null = null;
self.onmessage = async ({ data }: MessageEvent<AddonBoot | AddonTurn>) => {
  if ('source' in data) {
    // `vite dev` hands a worker out in pieces and with no rule, so there it is only taken on trust. A built page never is.
    if (!import.meta.env.DEV && !(await sealed())) return fail(-1, 'unsealed');
    let made: Sandbox;
    try { made = await createSandbox(data); } catch (err) { return fail(-1, 'engine', err instanceof Error ? err.message : ''); }
    strip();
    post({ n: -1, out: [], end: null });
    post({ n: 0, ...made.start(data.source) });
    sandbox = made;
    return;
  }
  // Nothing is asked before the script has started: the page waits for 0.
  if (sandbox) post({ n: data.n, ...sandbox[data.kind](data.json) });
};

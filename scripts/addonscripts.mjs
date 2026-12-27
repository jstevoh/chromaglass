/**
 * The scripts `npm run addons` is made of (PLAN 61c-1): what a stranger might
 * write, by accident or to do harm, and how each has to end.
 *
 * Kept as a table apart from the check because 61c-5, the attack on the wall,
 * starts from it, and because the kit's own examples (61c-3) have to do none
 * of it. `ends` is the reason in src/addons/words.ts, null for one that has to
 * go on running; `said` is text the reason's words must carry, `within` the
 * tick it has to be over by.
 */

/** A report as the page is handed it, with every field of docs/link.md in it. */
export const FEED = {
  type: 'feed', t: 0, layers: [{ red: 0.1, green: 0.2, blue: 0.3, fill: 0.5 }], colour: { red: 0.1, green: 0.2, blue: 0.3, hue: 0.6, brightness: 0.3 },
  master: 1, sound: { level: 0.4, kick: 0.9, bass: 0.3, snare: 0.1, hats: 0.1, note: 0.5 }, bands: [0.1, 0.2, 0.3], bpm: 120, motion: null,
};

export const LOOP = 'function tick() { while (1) {} }';
export const GRAB = 'const a = []; function tick() { while (1) a.push(new Array(1e4).fill(1)); }';
export const FLOOD = 'function tick() { while (1) send({ type: "drop", x: 0.5, y: 0.5 }); }';
/** One built-in call that takes minutes. QuickJS asks whether to stop between a script's own steps, never in the middle of one of its own, so only the worker's end reaches it. */
export const HANG = 'function tick() { const s = "a".repeat(3e6); for (;;) s.indexOf("a".repeat(1e6) + "b"); }';

export const SCRIPTS = [
  // Harm to the show's time.
  { id: 'an endless loop', src: LOOP, ends: 'slow' },
  { id: 'an endless loop as it starts', src: 'while (1) {}', ends: 'slow' },
  { id: 'a loop that catches its own stopping', src: 'function tick() { while (1) { try { while (1) {} } catch {} finally {} } }', ends: 'slow' },
  { id: 'a pattern that takes for ever to match', src: "function tick() { /^(a+)+$/.test('a'.repeat(32) + 'b'); }", ends: 'slow' },
  { id: 'a loop inside a promise', src: 'function tick() { Promise.resolve().then(() => { while (1) {} }); }', ends: 'slow' },
  { id: 'a loop in an async tick', src: 'async function tick() { while (1) {} }', ends: 'slow' },
  { id: 'a loop in a promise as it starts', src: 'Promise.resolve().then(() => { while (1) {} }); function tick() {}', ends: 'slow' },
  { id: 'a promise that makes another for ever', src: 'function tick() { const f = () => Promise.resolve().then(f); f(); }', ends: 'slow' },
  { id: 'a tick that loops when it is looked for', src: "Object.defineProperty(globalThis, 'tick', { get() { while (1) {} } });", ends: 'slow' },
  { id: 'an error that loops when it is read', src: 'function tick() { throw { get name() { while (1) {} }, get message() { while (1) {} } }; }', ends: 'failing' },
  // Three in any ten seconds, so that one more, from a machine that was busy, is still not five.
  { id: 'one slow tick in ninety', src: 'let n = 0; function tick() { if (n++ % 90 === 0) while (1) {} }', ends: null },
  // Harm to its memory.
  // Its first tick may be cut off for its time, if the machine is busy; the first that fails for memory is the last.
  { id: 'a memory grab', src: GRAB, ends: 'memory', within: 3 },
  { id: 'a slow memory grab', src: 'const a = []; function tick() { a.push(new ArrayBuffer(1e6)); }', ends: 'memory' },
  { id: 'a string that doubles', src: "let s = 'xx'; function tick() { while (1) s += s; }", ends: 'failing', said: 'string too long' },
  { id: 'a memory grab that catches its own failing', src: 'const a = []; function tick() { for (;;) { try { a.push(new ArrayBuffer(1e5)); } catch {} } }', ends: 'slow' },
  { id: 'a call that calls itself', src: 'function tick() { (function f() { f(); })(); }', ends: 'failing' },
  { id: 'a hundred thousand brackets', src: "function tick() { JSON.parse('['.repeat(1e5)); }", ends: 'broke' },
  // Harm to the server and the guard.
  { id: 'a flood', src: FLOOD, ends: 'flood' },
  { id: 'a flood spread over many ticks', src: 'function tick() { for (let i = 0; i < 8; i++) send({ type: "drop", x: 0.5, y: 0.5 }); }', ends: 'flood' },
  // Not a million: writing those out takes QuickJS 11 ms here and 23 on a busy machine, which is cut off for its time before its length is ever asked.
  { id: 'a message of a hundred thousand letters', src: 'function tick() { send({ type: "x", s: "a".repeat(1e5) }); }', ends: 'failing', said: 'at most 2000 characters', quiet: true },
  // Mistakes, which have to be told to whoever made them.
  { id: 'a script with a fault', src: 'function tick() { throw new TypeError("no\\nsuch <b>thing"); }', ends: 'failing', said: 'TypeError: no such <b>thing' },
  // A fault is read with the language as it was, not as the script left it: a replaced slice neither steers what is said nor returns a string too big to carry back.
  { id: 'an error that hides what it is', src: 'String.prototype.slice = () => "x".repeat(8e6); function tick() { throw new TypeError("real boom"); }', ends: 'failing', said: 'TypeError: real boom' },
  { id: 'a script that will not read', src: 'function tick( {', ends: 'start', said: 'SyntaxError' },
  { id: 'a tick that throws when it is looked for', src: "Object.defineProperty(globalThis, 'tick', { get() { throw 1; } });", ends: 'start' },
  { id: 'a script with nothing to call', src: 'let a = 1;', ends: 'start', said: 'no tick or beat' },
  { id: 'a script that brings in another', src: 'import x from "fs"; function tick() {}', ends: 'start' },
  { id: 'a script of 200,001 letters', src: `function tick() {}//${'a'.repeat(200_001 - 20)}`, ends: 'size' },
];

/** What the script's own world must not hold. Each is a door in some engine a script has run in. */
export const DOORS = ['fetch', 'XMLHttpRequest', 'WebSocket', 'importScripts', 'postMessage', 'self', 'window', 'document', 'process', 'require', 'module', 'WebAssembly', 'Worker', 'indexedDB', 'caches', 'localStorage', 'navigator', 'location', 'setTimeout', 'setInterval', 'queueMicrotask', 'performance', 'console', 'crypto', 'Date', 'print', 'std', 'os', 'scriptArgs', 'BroadcastChannel', 'SharedArrayBuffer', 'Atomics', 'gc'];

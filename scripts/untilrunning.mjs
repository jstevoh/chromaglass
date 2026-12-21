#!/usr/bin/env node
/**
 * `untilRunning` counts the heartbeat where the engine is (PLAN 50c-2f;
 * `npm run untilrunning`, node, about fifteen seconds).
 *
 * What was wrong. `untilRunning` (scripts/recorder.mjs) waits for nine
 * heartbeats in a row, each a poll 250 ms after the last and each higher than
 * the one before. Under `?engine=worker` the page's crash log is one log for
 * both threads (PLAN 50c-2c), but the worker hands the page its frame count
 * twice a second (`carryTo` in src/lib/crashLog.ts), so a page that reads
 * `crash.beats()` sees the same number on every second poll. Nine in a row can
 * never rise, `steady()` is never true, and the call waits its whole 45 s
 * limit and goes on with `ok: false`, which film and the other callers only
 * print. The worker's own count rises with every frame it draws, so the poll
 * belongs there: the same function, run in the worker's global (the way
 * dyeprobe asks, with `engineSide(page)`), or, for a harness that put
 * `engine=worker` in its own query and asked for nothing, found from the page's
 * address.
 *
 * What this measures. A real run needs frames, and a cloud session's software
 * adapter draws about one every half minute, so this runs the real
 * `untilRunning` body in node against stand-ins whose beat counters keep the
 * two rhythms: one tick per frame (the worker's own count) and a step every
 * 500 ms (what the page is told). The controls are the two ways it could pass
 * while measuring nothing: the coarse counter must fail where it did (so the
 * stand-in is the fault and not a counter that always works), and a page that
 * is not on the worker must not go looking for one.
 *
 *   1. The worker's count, through an engine side: steady, ok, in about the
 *      settle time, not the limit.
 *   2. The page's coarse count, read as a page used to be (a page whose
 *      address is not a worker's): waits the whole limit, ok false. The control.
 *   3. A bare page whose address says `engine=worker`: found, read in the
 *      worker, ok in about the settle time, and the page's own evaluate is
 *      never called.
 *   4. A worker that never appears: ok false at the limit, no throw (a caller
 *      that gets nothing back from a worker it cannot find must still go on).
 *   5. A worker made after the call starts, inside the limit: waited for; and
 *      one found with almost no limit left is still read to steady (5b).
 *   5c. The page path, which every page-only caller takes: a ticking count is
 *      steady through the page's own evaluate, in about the settle time.
 */
import { untilRunning } from './recorder.mjs';
import { engineSideOf } from './engineside.mjs';

const checks = [];
const check = (name, ok, extra = '') => { checks.push(ok); console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${extra ? ` (${extra})` : ''}`); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** A global the evaluated body sees as the engine's: `window.chromaglassDebug().crash.beats()`. */
function engineGlobal(counter) {
  return { chromaglassDebug: () => ({ crash: { beats: counter } }) };
}
/** A beat count that rises every `everyMs` (a frame each 16 ms is the worker's; a step each 500 ms is the page's). */
function ticking(everyMs) {
  const t0 = performance.now();
  return () => Math.floor((performance.now() - t0) / everyMs);
}
/**
 * Run the body where a browser would: with `window` the given engine global, and
 * in a worker the global itself too (`ready` asks `globalThis.chromaglassDebug`).
 */
async function runIn(engine, fn, arg) {
  globalThis.window = engine;
  globalThis.chromaglassDebug = engine.chromaglassDebug;
  try { return await fn(arg); } finally { delete globalThis.window; delete globalThis.chromaglassDebug; }
}

const LIMIT = 6000, SETTLE = 2000;

// 1. The worker's own count, through a side handed in.
{
  const side = { worker: true, evaluate: (fn, arg) => runIn(engineGlobal(ticking(16)), fn, arg), ready: async () => true };
  const r = await untilRunning(side, { limit: LIMIT, settle: SETTLE });
  check('the worker\'s own heartbeat, through its side, is steady in about the settle time', r.ok && r.waited < SETTLE / 1000 + 1.5, `ok ${r.ok}, waited ${r.waited.toFixed(1)} s`);
}

// 2. The control: the page's coarse copy never rises nine polls running.
{
  const page = {
    url: () => 'http://localhost/?debug',
    evaluate: (fn, arg) => runIn(engineGlobal(ticking(500)), fn, arg),
  };
  const r = await untilRunning(page, { limit: LIMIT, settle: SETTLE });
  check('control: a count that steps twice a second never reads steady, and waits the whole limit', !r.ok && r.waited >= LIMIT / 1000 - 0.5, `ok ${r.ok}, waited ${r.waited.toFixed(1)} s`);
}

// 3. A bare page that says it has its engine in a worker.
function workerPage({ appearAfter = 0, never = false } = {}) {
  const listeners = [];
  const worker = {
    url: () => 'http://localhost/assets/worker-abc123.js',
    evaluate: (fn, arg) => runIn(engineGlobal(ticking(16)), fn, arg),
    on: () => {},
  };
  let made = never || appearAfter > 0 ? [] : [worker];
  if (!never && appearAfter > 0) setTimeout(() => { made = [worker]; for (const l of listeners) l(worker); }, appearAfter);
  const page = {
    pageEvaluated: 0,
    url: () => 'http://localhost/?debug&gpu=mid&engine=worker&look=classic',
    workers: () => made,
    on: (ev, l) => { if (ev === 'worker') listeners.push(l); },
    evaluate: async () => { page.pageEvaluated++; throw new Error('the page was read, not the worker'); },
  };
  return page;
}
{
  const page = workerPage();
  const r = await untilRunning(page, { limit: LIMIT, settle: SETTLE });
  check('a page whose address says engine=worker is read in its worker', r.ok && r.waited < SETTLE / 1000 + 1.5 && page.pageEvaluated === 0, `ok ${r.ok}, waited ${r.waited.toFixed(1)} s, page reads ${page.pageEvaluated}`);
}

// 4. No worker ever: a miss at the limit, not a throw.
{
  const page = workerPage({ never: true });
  let threw = null, r = null;
  try { r = await untilRunning(page, { limit: 1500, settle: SETTLE }); } catch (e) { threw = e; }
  check('a worker that never appears is ok false at the limit, named, not a throw', !threw && r && !r.ok && r.why === 'no engine worker' && r.waited >= 1.4 && r.waited < 3, threw ? String(threw.message) : `waited ${r?.waited.toFixed(1)} s`);
}

// 5. A worker made after the call starts.
{
  const page = workerPage({ appearAfter: 1200 });
  const r = await untilRunning(page, { limit: LIMIT, settle: SETTLE });
  check('a worker made a moment after the call is waited for, inside the limit', r.ok && r.waited >= 1.2 && r.waited < LIMIT / 1000, `ok ${r.ok}, waited ${r.waited.toFixed(1)} s`);
}

// 5b. A worker found late: the limit nearly spent, the settle already served.
{
  const page = workerPage({ appearAfter: 3800 });
  const r = await untilRunning(page, { limit: 5000, settle: SETTLE });
  check('a worker found with almost no limit left is still read to steady, not missed', r.ok, `ok ${r.ok}, waited ${r.waited.toFixed(1)} s`);
}

// 5c. The page path (every page-only caller): a ticking count is steady, read through the page.
{
  let reads = 0;
  const page = {
    url: () => 'http://localhost/?debug',
    evaluate: (fn, arg) => { reads++; return runIn(engineGlobal(ticking(16)), fn, arg); },
  };
  const r = await untilRunning(page, { limit: LIMIT, settle: SETTLE });
  check('a page not on the worker is read through the page and is steady in about the settle time', r.ok && r.waited < SETTLE / 1000 + 1.5 && reads === 1, `ok ${r.ok}, waited ${r.waited.toFixed(1)} s, page reads ${reads}`);
}

// 6. The routing itself: what each target resolves to.
{
  const side = { worker: false, evaluate() {} };
  check('a side is passed through as it is', engineSideOf(side) === side);
  const plain = engineSideOf({ url: () => 'http://localhost/?debug', evaluate: () => 1 });
  check('a page on the page path is its own engine side', plain.worker === false);
}

await sleep(0);
process.exit(checks.every(Boolean) ? 0 : 1);

#!/usr/bin/env node
/**
 * Does the show go on asking for its GPU for as long as Chrome refuses one?
 * (PLAN 54r-4f)
 *
 *   npm run gpuladder
 *
 * When the GPU process crashes twice close together, Chrome refuses the page
 * an adapter for 120.2 s from the second crash (measured 2026-12-25, a real
 * crash of the real process) and then hands one out as if nothing had
 * happened. The show used to ask again after 1, 2, 4, 8, 16, 30, 30 and 30 s
 * (engine/start.ts): 121 s, so it got its device back with 0.8 s to spare.
 * And when the device before the second crash had also been lost young, the 1 s
 * ask was already spent on that loss, the asks ended at 120.0 s, and the show
 * landed on "The GPU stopped" a fifth of a second before the GPU was there.
 * A ninth ask, 30 s after the eighth, is what this holds in place.
 *
 * What runs here is the engine's own `startDevice`, whole: its request
 * (gpu/device.ts), its loss handler, its count of tries, its timers. Only the
 * clock and the GPU are made. The clock is virtual, so two minutes take a
 * moment. The GPU is a device that answers anything asked of it and can be
 * lost on a given second, and an adapter request that is refused for as long as
 * a crash would refuse it. A host's part (build the plate again when told
 * `rebuild`, keep the caption) is the few lines `mount` has below.
 *
 * The line wants five seconds to spare, not a fifth: the refusal is one
 * reading on one machine, and a request takes its own time to answer. It also
 * may not be bought with an endless caption: with the GPU gone for good the
 * page with the buttons still has to come, inside 200 s.
 *
 * Whoever lengthens the ladder: `scripts/crash.mjs` section 6 spells out the
 * waits it expects to read in the log ("2 4 8 16 30 30 30 30"), so a tenth ask
 * turns that line red until it says so too.
 *
 * A GPU that never answers is a slower road to the same page: each ask costs
 * the 10 s it is given (gpu/device.ts) on top of its wait. It has its own line.
 *
 * `--owed=last` is how main ran it until the ninth ask was built (PLAN 54r-4f).
 * It is strict both ways: passing while owed fails the run, and
 * once the ladder's last ask is anywhere but at 120.0 s a miss fails it too.
 */
// The solver's modules read WebGPU's flag globals as they load, so those are made first and the engine is loaded after.
for (const k of ['GPUBufferUsage', 'GPUTextureUsage', 'GPUShaderStage', 'GPUMapMode', 'GPUColorWrite']) globalThis[k] ??= new Proxy({}, { get: () => 1 });
const { startDevice } = await import('../src/engine/start.ts');
const { makeGpuState } = await import('../src/engine/gpuState.ts');
const { makeLiquidRing } = await import('../src/engine/liquidRing.ts');

const REFUSED = 120.2;   // seconds from the second crash, as measured
const SPARE = 5;
const LONGEST = 200;     // seconds to the page when the GPU is refused for good
const SILENT = 270;      // and when no ask is ever answered: up to nine more tens of seconds

const flag = process.argv.find((a) => a.startsWith('--owed='));
const owed = new Set(flag ? flag.slice('--owed='.length).split(',').filter(Boolean) : []);
const unknown = [...owed].filter((id) => id !== 'last');
if (unknown.length) { console.error(`unknown --owed id: ${unknown.join(', ')} (known: last)`); process.exit(2); }
const checks = [];
const check = (name, ok, detail = '') => { checks.push(!!ok); console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`); };
const absent = { last: false };   // read off the ladder itself, below
const owedCheck = (id, name, ok, detail) => {
  if (!owed.has(id)) return check(name, ok, detail);
  if (ok) return check(name, false, `${detail}; it passes, so it is no longer owed: take "${id}" out of --owed`);
  if (!absent[id]) return check(name, false, `${detail}; owed, but what it is owed for has been built and misses`);
  console.log(` owed  ${name} — ${detail}`);
};

// ── The clock ──
const realImmediate = globalThis.setImmediate;
let clock = 0, nextId = 1;
const due = new Map();
globalThis.setTimeout = (fn, ms = 0, ...rest) => { const id = nextId++; due.set(id, { at: clock + Math.max(0, +ms || 0), fn: () => fn(...rest) }); return id; };
globalThis.clearTimeout = (id) => { due.delete(id); };
globalThis.setInterval = () => nextId++;
globalThis.clearInterval = () => {};
performance.now = () => clock;
/** Let every promise that can settle, settle. */
const settle = async () => { for (let i = 0; i < 6; i++) await new Promise((r) => realImmediate(r)); };
async function runTo(ms) {
  await settle();
  for (;;) {
    let first = null;
    for (const [id, t] of due) if (t.at <= ms && (!first || t.at < first.t.at)) first = { id, t };
    if (!first) break;
    due.delete(first.id);
    clock = Math.max(clock, first.t.at);
    first.t.fn();
    await settle();
  }
  clock = ms;
}

// ── The GPU ──
/** Anything asked of it answers with another of itself, which is all the plate's setup needs from a device it never draws with. */
function anything(over = {}) {
  const f = function () {};
  return new Proxy(f, {
    get(_, k) {
      if (k in over) return over[k];
      if (k === 'then') return undefined;         // not a promise
      if (k === Symbol.toPrimitive) return () => 1;
      if (k === Symbol.iterator) return function* () {};
      return anything();
    },
    set(_, k, v) { over[k] = v; return true; },
    has: (_, k) => k in over,
    apply: () => anything(),
    construct: () => anything(),
  });
}
const LIMITS = new Proxy({}, { get: () => 1 << 28 });
let refusedUntil = 0, silent = false, device = null, asks = [];
const adapter = () => anything({
  limits: LIMITS, features: new Set(), info: { vendor: 'made', architecture: '', device: '', description: 'a made GPU' }, isFallbackAdapter: false,
  requestDevice: async () => {
    let lose; const lost = new Promise((r) => { lose = r; });
    device = anything({ limits: LIMITS, features: new Set(), lost, popErrorScope: async () => null, addEventListener: () => {}, destroy: () => {},
      queue: anything({ onSubmittedWorkDone: async () => {} }) });
    device.lose = lose;
    return device;
  },
});
const gpuApi = { getPreferredCanvasFormat: () => 'bgra8unorm', requestAdapter: async () => { asks.push(clock / 1000); return clock >= refusedUntil ? adapter() : silent ? new Promise(() => {}) : null; } };
Object.defineProperty(globalThis, 'navigator', { value: { gpu: gpuApi, userAgent: 'node' }, configurable: true });
globalThis.requestAnimationFrame ??= () => 0;
globalThis.cancelAnimationFrame ??= () => {};
const canvas = { width: 640, height: 360, clientWidth: 640, clientHeight: 360, getContext: () => anything(), addEventListener: () => {} };

const quiet = ['log', 'warn', 'error', 'info'].map((k) => [k, console[k]]);
let said = [];
const hush = () => { for (const [k] of quiet) console[k] = (...a) => said.push(a.map(String).join(' ')); };
const speak = () => { for (const [k, f] of quiet) console[k] = f; };
const thrown = [];
process.on('unhandledRejection', (e) => thrown.push(e));

/**
 * One show: `lives` is how long each device lasts before it crashes, in
 * seconds; the GPU is refused for `refuse` seconds from the last crash.
 * Read until the show is back on a device that holds, or the page is up.
 */
async function show(lives, refuse, mute = false) {
  silent = mute;
  due.clear(); clock = 0; asks = []; device = null; refusedUntil = 0; said = [];
  const box = (current) => ({ current });
  const r = {
    fluidsRef: box([]), bubblesRef: box(anything()), settingsRef: box(anything()), governorRef: box(null), gpuSupportedRef: box(null),
    recoveryTriesRef: box(0), selfHealsRef: box([]), glLostRef: box(false), plateKeptRef: box(false), liquidRingRef: box(makeLiquidRing()),
    isDraftRef: box(false), isActiveRef: box(true), livePresetRef: box('classic'), layPlateRef: box(() => {}), phaseLaysRef: box(0),
    flashRef: box({ reset() {} }), flashGainRef: box(1), drainFrameRef: box(0), postForceRef: box(false), postTestRef: box(null),
    fxFrameRef: box(0), fxSeedRef: box(0), fxHoldRef: box(null), plateAtRef: box(null), magnetHandRef: box(null), lastMagnetRef: box(null),
    healStage: () => {}, outOfMemory: () => {}, scopedFrame: (f) => f?.(), upload: () => {}, scopeNext: () => {}, govern: () => {},
    size: () => 1, render: () => {}, c01: (v) => v,
  };
  let failedAt = null, gpu = null;
  const mount = () => {
    if (gpu) { gpu.cancelled = true; clearTimeout(gpu.retryTimer); clearTimeout(gpu.healthyTimer); }
    gpu = makeGpuState();
    startDevice(canvas, gpu, r);
  };
  r.tellDevice = (w) => {
    if (w.type === 'rebuild') mount();
    if (w.type === 'failure' && w.failure) failedAt = clock / 1000;
  };
  hush();
  let crash = 0;
  try {
    mount();
    for (const [i, life] of lives.entries()) {
      // Until the device this life belongs to is up, then its life, then its crash.
      const before = device;
      for (let t = 0; t < 40 && (!gpu.stage || (i > 0 && device === before && !gpu.stage)); t++) await runTo(clock + 100);
      if (!gpu.stage) throw new Error(`no device for life ${i + 1}: ${said.at(-1) ?? 'nothing said'}`);
      await runTo(clock + life * 1000);
      crash = clock / 1000;
      if (i === lives.length - 1) { refusedUntil = clock + refuse * 1000; asks = []; }
      device.lose({ reason: 'unknown', message: 'the GPU process crashed' });
      await settle();
      await runTo(clock + 1);
    }
    while (failedAt === null && !gpu.stage && clock / 1000 - crash < SILENT + 60) await runTo(clock + 100);
    // A device that is up has to hold: the show is back when it is still there six seconds on.
    const back = gpu.stage ? clock / 1000 - crash : null;
    if (back !== null) await runTo(clock + 6000);
    return { back: back !== null && gpu.stage && r.recoveryTriesRef.current === 0 && !r.glLostRef.current ? back : null, page: failedAt === null ? null : failedAt - crash, asks: asks.map((a) => a - crash) };
  } finally { gpu.cancelled = true; speak(); }
}

const at = (n) => (n === null ? 'never' : `${n.toFixed(1)} s`);
const tell = (s) => `asked at ${s.asks.map((a) => a.toFixed(0)).join(' ')} s; back ${at(s.back)}, page ${at(s.page)}`;

const OLD = [60];          // one device that had held a minute
const YOUNG = [3, 3];      // two lost in their first five seconds, one after the other
const soon = await show(YOUNG, 40);
check('control: two young losses and a GPU back after 40 s come back by themselves', soon.back !== null && soon.page === null, tell(soon));
const blink = await show(OLD, 0);
check('control: one old loss with the GPU there at once comes back in under a second', blink.back !== null && blink.back < 1, tell(blink));
const goneOld = await show(OLD, 1e6), goneYoung = await show(YOUNG, 1e6);
check(`a GPU refused for good still ends on the page with the buttons, inside ${LONGEST} s`,
  [goneOld, goneYoung].every((s) => s.back === null && s.page !== null && s.page <= LONGEST), `after one old loss ${at(goneOld.page)}, after two young ones ${at(goneYoung.page)}`);
check('control: with it gone, every ask was refused and there were several', goneYoung.asks.length >= 5 && goneOld.asks.length >= 5, tell(goneYoung));
const muteOld = await show(OLD, 1e6, true), muteYoung = await show(YOUNG, 1e6, true);
check(`and so does one that never answers an ask, inside ${SILENT} s`,
  [muteOld, muteYoung].every((s) => s.back === null && s.page !== null && s.page <= SILENT), `after one old loss ${at(muteOld.page)}, after two young ones ${at(muteYoung.page)}`);
const refused = await show(YOUNG, REFUSED), refusedOld = await show(OLD, REFUSED);
const last = Math.min(goneYoung.asks.at(-1) ?? 0, goneOld.asks.at(-1) ?? 0);
absent.last = Math.abs(last - 120) < 0.05;
owedCheck('last', `the show outlasts Chrome's ${REFUSED} s refusal, with ${SPARE} s to spare (54r-4f)`,
  refused.back !== null && refused.page === null && refusedOld.back !== null && last >= REFUSED + SPARE,
  `two young losses: ${tell(refused)}; one old: back ${at(refusedOld.back)}; the earliest last ask is at ${last.toFixed(1)} s`);

if (thrown.length) console.log(`     (${thrown.length} rejections from the made device, the first: ${String(thrown[0]).split('\n')[0]})`);
const bad = checks.filter((ok) => !ok).length;
console.log(bad ? `\n${bad} of ${checks.length} failed` : `\nall ${checks.length} passed${owed.size ? `, ${owed.size} owed` : ''}`);
process.exit(bad ? 1 : 0);

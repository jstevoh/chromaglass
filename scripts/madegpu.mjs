/**
 * A made GPU and a made clock, to run the engine's own device code in node.
 *
 * `scripts/gpuladder.mjs` showed that the real `startDevice` (engine/start.ts)
 * can be driven without a GPU: nothing in the road from a lost device to a new
 * one looks at a pixel, so a device whose every answer is another of itself is
 * enough, and the only things that have to be true are when the GPU says yes,
 * when a device is lost, and what time it is. This is that stand-in as a
 * module, for the checks that ask what the engine says and does on that road.
 * (gpuladder keeps its own copy until its open fix has landed; the plan's log
 * for 2026-12-26 says so.)
 *
 * Call `madeGpu()` before the engine is imported: the solver's modules read
 * WebGPU's flag globals as they load.
 */
export function madeGpu() {
  for (const k of ['GPUBufferUsage', 'GPUTextureUsage', 'GPUShaderStage', 'GPUMapMode', 'GPUColorWrite']) globalThis[k] ??= new Proxy({}, { get: () => 1 });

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
  /** On to `ms`, every timer due before it run in its order. */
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
    return new Proxy(function () {}, {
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
  const limits = new Proxy({}, { get: () => 1 << 28 });
  let refused = false, device = null;
  const adapter = () => anything({
    limits, features: new Set(), info: { vendor: 'made', architecture: '', device: '', description: 'a made GPU' }, isFallbackAdapter: false,
    requestDevice: async () => {
      let lose; const lost = new Promise((r) => { lose = r; });
      device = anything({ limits, features: new Set(), lost, popErrorScope: async () => null, addEventListener: () => {}, destroy: () => {},
        queue: anything({ onSubmittedWorkDone: async () => {} }) });
      device.lose = lose;
      return device;
    },
  });
  const gpu = { getPreferredCanvasFormat: () => 'bgra8unorm', requestAdapter: async () => (refused ? null : adapter()) };
  Object.defineProperty(globalThis, 'navigator', { value: { gpu, userAgent: 'node' }, configurable: true });
  globalThis.requestAnimationFrame ??= () => 0;
  globalThis.cancelAnimationFrame ??= () => {};

  return {
    anything, runTo, settle,
    now: () => clock,
    /** From here on the GPU says no (`true`) or yes to being asked for. */
    refuse: (no) => { refused = no; },
    /** The device that is up is lost, as a crash of the GPU process loses it. */
    crash: async () => { device.lose({ reason: 'unknown', message: 'the GPU process crashed' }); await settle(); },
  };
}

/** The visualizer's refs as `startDevice` is given them (engine/start.ts), with nothing on the plate. */
export function madeRefs(anything, makeLiquidRing) {
  const box = (current) => ({ current });
  return {
    fluidsRef: box([]), bubblesRef: box(anything()), settingsRef: box(anything()), governorRef: box(null), gpuSupportedRef: box(null),
    recoveryTriesRef: box(0), selfHealsRef: box([]), glLostRef: box(false), plateKeptRef: box(false), liquidRingRef: box(makeLiquidRing()),
    isDraftRef: box(false), isActiveRef: box(true), livePresetRef: box('classic'), layPlateRef: box(() => {}), phaseLaysRef: box(0),
    flashRef: box({ reset() {} }), flashGainRef: box(1), drainFrameRef: box(0), postForceRef: box(false), postTestRef: box(null),
    fxFrameRef: box(0), fxSeedRef: box(0), fxHoldRef: box(null), plateAtRef: box(null), magnetHandRef: box(null), lastMagnetRef: box(null),
    healStage: () => {}, outOfMemory: () => {}, scopedFrame: (f) => f?.(), upload: () => {}, scopeNext: () => {}, govern: () => {},
    size: () => 1, render: () => {}, c01: (v) => v,
  };
}

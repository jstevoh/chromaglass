/**
 * Where a harness reaches the engine: the page, or the engine's worker
 * (PLAN 50c-2c).
 *
 * Under `?engine=worker` (PLAN 50d-5e) the plate's solver, its renderer and
 * its live objects run in a dedicated worker. The page's `chromaglassDebug()`
 * still answers, but with the worker's last report as plain values
 * (src/engine/reportParts.ts): a live object such as `fluids[0].gpu` arrives
 * without its methods, and what the renderer spreads into the report
 * (`readAir`, `ring`, `loseDevice`, `grabFrame`, the fault hooks) is not there
 * at all. Those calls only mean something where the engine is. Playwright can
 * evaluate in the worker's own global, as `npm run engineworker` does, and
 * the worker's `window` is that global seen through a proxy
 * (src/engine/workerGlobals.ts), so a check's function that says
 * `window.chromaglassDebug().fluids[0].gpu.readField('dye')` runs there
 * unchanged.
 *
 * So a harness asks this module for its engine side and sends the engine's
 * calls there, and keeps the page's own (the crash log, the settings, the
 * panels, `chromaglassCastState`) on the page. Without `--worker` the engine
 * side is the page itself and nothing about the harness changes.
 *
 *   node scripts/crash.mjs --worker     (or CG_ENGINE=worker)
 */

/** Whether this run puts the engine in its worker: `--worker` on the command line, or CG_ENGINE=worker. */
export function onWorker() {
  return process.argv.includes('--worker') || process.env.CG_ENGINE === 'worker';
}

/** The query that asks for it, to add to the harness's URL: '' on the page path. */
export function workerQuery() {
  return onWorker() ? '&engine=worker' : '';
}

const ENGINE_WORKER = /\/assets\/worker-[^/]*\.js$/;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * The engine's side of `page`. Call before `page.goto`, so the worker is seen
 * being made. `evaluate(fn, arg)` runs where the engine is; `waitFor(fn, arg,
 * { timeout, polling })` waits there for a truthy answer and returns it, and
 * throws on its timeout as `page.waitForFunction` does (a worker has no
 * `waitForFunction`, so there it is a poll from here). `ready(ms)` waits for
 * the engine's report to be there at all: on the worker path that is the
 * worker made and its `chromaglassDebug` installed, which on a slow software
 * adapter is a while after the page's own `load`.
 */
export function engineSide(page, worker = onWorker()) {
  if (!worker) {
    return {
      worker: false,
      evaluate: (fn, arg) => page.evaluate(fn, arg),
      waitFor: (fn, arg, { timeout = 30_000, polling } = {}) =>
        page.waitForFunction(fn, arg, { timeout, ...(polling ? { polling } : {}) }).then((h) => h.jsonValue()),
      ready: (ms = 30_000) => page.waitForFunction(() => !!window.chromaglassDebug?.(), null, { timeout: ms }).then(() => true),
    };
  }
  let latest = null;
  page.on('worker', (w) => {
    if (!ENGINE_WORKER.test(w.url())) return;
    latest = w;
    w.on('close', () => { if (latest === w) latest = null; });
  });
  const where = () => {
    if (!latest) throw new Error('engineSide: no engine worker on this page (was it made before engineSide was asked?)');
    return latest;
  };
  // A worker torn down between two polls (a reload) is a miss, not a failure.
  // Any other throw (a key the report lost, a TypeError in the harness's own
  // function) is the harness's bug and goes up at once: polled to a timeout, it
  // read as "the engine never got there", and a caller that took a timeout as
  // "no GPU here" skipped its checks green.
  const GONE = /closed|destroyed|terminated|detached/i;
  const attempt = async (fn, arg) => {
    try { return await where().evaluate(fn, arg); } catch (e) { if (GONE.test(String(e?.message ?? e))) return undefined; throw e; }
  };
  const waitFor = async (fn, arg, { timeout = 30_000, polling = 250 } = {}) => {
    const every = typeof polling === 'number' ? polling : 250;
    const t0 = Date.now();
    for (;;) {
      if (latest) {
        const v = await attempt(fn, arg);
        if (v) return v;
      }
      if (Date.now() - t0 > timeout) throw new Error(`engineSide.waitFor: timed out after ${timeout} ms in the engine's worker`);
      await sleep(every);
    }
  };
  return {
    worker: true,
    evaluate: (fn, arg) => where().evaluate(fn, arg),
    waitFor,
    ready: (ms = 30_000) => waitFor(() => !!globalThis.chromaglassDebug?.(), undefined, { timeout: ms }).then(() => true),
  };
}

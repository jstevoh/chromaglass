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

/** An evaluate that failed because its page or worker went away (a close, a reload), not because the code in it threw. */
export const ENGINE_GONE = /closed|destroyed|terminated|detached/i;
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
 *
 * `limits.answerWithin` (ms) is how long one `evaluate` in the worker may go
 * unanswered before it throws, for a harness whose questions are all quick
 * ones; left out, an `evaluate` waits as Playwright's does (a question that is
 * a long job is not given a limit it did not ask for). A `waitFor` needs none:
 * its own timeout is the limit (see `unanswered` below).
 */
export function engineSide(page, worker = onWorker(), limits = {}) {
  const side = makeSide(page, worker, limits);
  sides.set(page, side);
  return side;
}

/**
 * The engine side of whatever a shared helper was handed (PLAN 50c-2f): a side
 * already made, the side this page asked for, or, for a bare page, the side its
 * own address says it has. A page loaded with `engine=worker` in its query has
 * its engine in a worker whether the harness knew to ask or not (a harness that
 * adds the query by hand, as framecost, gridmove and toprung do with `--query`,
 * never called `engineSide`), and a helper that reads the engine through the
 * page there reads the report's plain copy, which lacks the methods. Any other
 * page is its own engine side. The worker side made here is seeded with the
 * workers the page already has, since this is asked after the goto.
 */
export function engineSideOf(target) {
  if (typeof target?.evaluate === 'function' && typeof target.worker === 'boolean') return target;
  const had = sides.get(target);
  if (had) return had;
  const url = typeof target.url === 'function' ? target.url() : '';
  return /[?&]engine=worker(&|#|$)/.test(url) ? engineSide(target, true) : makeSide(target, false);
}

/**
 * The engine side this page was given, for the shared helpers (scripts/frame.mjs's
 * step counts and photographs, PLAN 50c-2d) that are handed only the page.
 *
 * A harness that asked `engineSide(page)` gets that side back, so its steps are
 * counted and its plate photographed where its engine is. One that never asked
 * gets one made now: the page itself on the page path, exactly as before, and
 * on the worker path a worker side, which sees the worker only if this is asked
 * before `page.goto` (`installFrameReader` asks it, for that reason).
 */
export function engineOf(page) {
  const had = sides.get(page);
  if (had) return had;
  /*
    A worker side made after the page has loaded never sees its worker, and
    every read through it would fail; a helper that swallows a failure (a step
    count that means "no solver yet") would then measure a plate that never
    ran and say nothing. So that case is an error here, naming the fix, and
    not a quiet side that answers nothing (the check-skeptic's pass on 50c-2d).
  */
  if (onWorker() && typeof page.url === 'function' && page.url() !== 'about:blank') {
    throw new Error('engineOf: on --worker, call engineSide(page) (or installFrameReader) before page.goto, or the worker is never seen');
  }
  return engineSide(page);
}

const sides = new WeakMap();

/**
 * A question the worker took and never answered, said as what it is (PLAN 19ak-30p).
 *
 * What was reported: the black box check with the engine in its worker stopped at
 * its 12-minute timeout on the Mac, twice, a line apart, with nothing printed for
 * eleven minutes. Every step there is a question to the worker with a timeout of
 * 10 to 20 seconds beside it. Those timeouts were read only between asks: the
 * poll asked, waited for the answer, and looked at the clock afterwards, so a
 * worker whose thread was busy or stopped held the harness for as long as the job
 * lived. `page.waitForFunction`, on the page path, ends at its timeout whatever
 * the page is doing, which is why the same check on the page could not stop so.
 *
 * So an ask is raced against its limit, and the error says which question it was
 * and whether the page was still answering then: a worker that is stuck beside a
 * live page is the engine's fault to find, and a page stuck too is the browser's
 * or the GPU process's. The late answer, if it ever comes, is dropped.
 */
async function unanswered(page, fn, ms, pageWithin) {
  const alive = await Promise.race([
    page.evaluate(() => true).then(() => true, () => false),
    sleep(pageWithin).then(() => false),
  ]);
  const asked = String(fn).replace(/\s+/g, ' ').slice(0, 160);
  // Marked, since the question's own text may hold a word a gone worker's error does (`destroyed`), and this is not that.
  return Object.assign(new Error(`engineSide: the engine's worker took a question and did not answer it in ${ms} ms; ${alive ? 'the page still answers' : 'the page does not answer either'}. The question: ${asked}`), { unanswered: true });
}

function makeSide(page, worker, { answerWithin = 0, pageWithin = 5000 } = {}) {
  if (!worker) {
    return {
      worker: false,
      evaluate: (fn, arg) => page.evaluate(fn, arg),
      waitFor: (fn, arg, { timeout = 30_000, polling } = {}) =>
        page.waitForFunction(fn, arg, { timeout, ...(polling ? { polling } : {}) }).then((h) => h.jsonValue()),
      ready: (ms = 30_000) => page.waitForFunction(() => !!window.chromaglassDebug?.(), null, { timeout: ms }).then(() => true),
    };
  }
  // Seeded with the workers the page already has: a side asked for after the goto
  // (`engineSideOf`) must find the worker that was made before it was asked.
  let latest = page.workers().filter((w) => ENGINE_WORKER.test(w.url())).pop() ?? null;
  if (latest) { const w0 = latest; w0.on('close', () => { if (latest === w0) latest = null; }); }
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
  const GONE = ENGINE_GONE;
  // One ask, ended at `ms` if it is given one. `LATE` is the race's other runner, and the ask's own failure after it has lost is nobody's to catch.
  const LATE = Symbol('late');
  const ask = async (fn, arg, ms) => {
    const asking = where().evaluate(fn, arg);
    if (!(ms > 0)) return asking;
    let timer;
    const late = new Promise((r) => { timer = setTimeout(() => r(LATE), ms); });
    try {
      const v = await Promise.race([asking, late]);
      if (v !== LATE) return v;
    } finally { clearTimeout(timer); }
    asking.catch(() => {});
    throw await unanswered(page, fn, ms, pageWithin);
  };
  const attempt = async (fn, arg, ms) => {
    try { return await ask(fn, arg, ms); } catch (e) { if (!e?.unanswered && GONE.test(String(e?.message ?? e))) return undefined; throw e; }
  };
  const waitFor = async (fn, arg, { timeout = 30_000, polling = 250 } = {}) => {
    const every = typeof polling === 'number' ? polling : 250;
    const t0 = Date.now();
    for (;;) {
      if (latest) {
        // The time this wait has left is all an ask may take: its timeout is the whole wait's, as `page.waitForFunction`'s is.
        const v = await attempt(fn, arg, Math.max(1, timeout - (Date.now() - t0)));
        if (v) return v;
      }
      if (Date.now() - t0 > timeout) throw new Error(`engineSide.waitFor: timed out after ${timeout} ms in the engine's worker`);
      await sleep(every);
    }
  };
  return {
    worker: true,
    // async, so a page with no worker yet is a rejected promise a caller can
    // `.catch`, not a throw before it has one (frame.mjs's `stepsNow`).
    evaluate: async (fn, arg) => ask(fn, arg, answerWithin),
    waitFor,
    ready: (ms = 30_000) => waitFor(() => !!globalThis.chromaglassDebug?.(), undefined, { timeout: ms }).then(() => true),
  };
}

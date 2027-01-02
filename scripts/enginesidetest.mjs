#!/usr/bin/env node
/**
 * `npm run engineside`: a question the engine's worker never answers ends, and says
 * which question it was (PLAN 19ak-30p, scripts/engineside.mjs).
 *
 * What was reported: on the Mac "The black box with the engine in its worker" stopped
 * at its 12-minute timeout, on 2026-12-27 after its line "a pipeline that fails to
 * build is skipped" and on 2027-01-01 one line sooner, after "a GPU request that never
 * answers times out and recovers". Nothing was printed for eleven minutes either time.
 * Every step between those lines and the next is a question put to the worker, and
 * each of them has a timeout written beside it (10, 15, 20 seconds).
 *
 * What it was: those timeouts were only read between asks. `waitFor` asked the worker,
 * waited for the answer, and looked at the clock afterwards; a worker that took the
 * question and never answered it (its thread busy, or stopped) held the harness for as
 * long as the job lived, and `evaluate` had no limit to give. Playwright's own
 * `page.waitForFunction`, which the page path uses, ends at its timeout whatever the
 * page is doing, so the same check with the engine on the page could never stop this
 * way. That is a harness that cannot say what it saw: the run says "stopped", and the
 * one fact worth having (which question, and whether the page was still answering) is
 * lost.
 *
 * This holds the helper against a stand-in page and worker (no browser: the fault is in
 * the waiting, and a real worker that hangs on request is not something a cloud session
 * can make):
 *   1. a worker that answers is heard, and a wait takes the answer of a later ask (the
 *      control: the stand-in can be seen to work)
 *   2. a wait on a worker that never answers ends at its timeout, within SLACK of it
 *   3. and its error says the worker took the question and did not answer, which is not
 *      the error of a condition that stayed false
 *   4. an `evaluate` given `answerWithin` ends there, names the question, and says
 *      whether the page still answers (both ways round)
 *   5. an answer that comes late but inside the limit is taken: the limit fails nothing
 *      that was only slow
 *   6. with no `answerWithin` an `evaluate` waits as long as it is made to, as before
 *      (a check whose question is a long job is not given a limit it did not ask for)
 */
import { engineSide } from './engineside.mjs';

const SLACK = 400;
let bad = 0;
const check = (name, ok, detail) => { if (!ok) bad++; console.log(`${ok ? ' ok  ' : 'FAIL '} ${name} — ${detail}`); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
/** What `p` came to inside `ms`: its value, its error's message, or 'still waiting'. */
const within = (p, ms) => Promise.race([p.then((v) => ({ value: v }), (e) => ({ error: String(e?.message ?? e) })), sleep(ms).then(() => ({ waiting: true }))]);

/** A page with one engine worker. `answer(fn, arg)` is the worker's evaluate; `pageAnswers` is whether the page's own does. */
function stand(answer, pageAnswers = true) {
  const worker = { url: () => 'http://localhost/assets/worker-abc123.js', on: () => {}, evaluate: answer };
  return {
    workers: () => [worker], on: () => {},
    evaluate: () => (pageAnswers ? Promise.resolve(true) : new Promise(() => {})),
    waitForFunction: () => new Promise(() => {}),
  };
}
const never = () => new Promise(() => {});

{ // 1
  let asks = 0;
  const eng = engineSide(stand(async (fn, arg) => { asks++; return fn(arg); }), true);
  const one = await within(eng.evaluate((n) => n + 1, 41), 1000);
  let n = 0;
  const later = await within(eng.waitFor(() => (++n >= 3 ? 'third' : null), null, { timeout: 2000, polling: 20 }), 3000);
  check('1. a worker that answers is heard, and a wait takes a later answer', one.value === 42 && later.value === 'third' && asks === 4, `evaluate gave ${JSON.stringify(one)}, the wait ${JSON.stringify(later)} after ${asks - 1} asks`);
}
let hung;
{ // 2, 3
  const eng = engineSide(stand(never), true);
  const t0 = Date.now();
  hung = await within(eng.waitFor(() => window.chromaglassDebug().webgpu?.frames > 20, null, { timeout: 300, polling: 20 }), 3000);
  const ms = Date.now() - t0;
  check('2. a wait on a worker that never answers ends at its timeout', !!hung.error && ms >= 300 && ms <= 300 + SLACK, hung.waiting ? 'still waiting after 3000 ms of a 300 ms timeout' : `ended after ${ms} ms of a 300 ms timeout`);
  const stayedFalse = await within(engineSide(stand(async () => false), true).waitFor(() => false, null, { timeout: 200, polling: 20 }), 3000);
  const gone = await within(engineSide(stand(never), true).waitFor(() => window.chromaglassDebug().webgpu?.lost === 'destroyed', null, { timeout: 200, polling: 20 }), 3000);
  check('3. its error says the worker took the question and did not answer', /did not answer/.test(hung.error ?? '') && /frames > 20/.test(hung.error ?? '') && !/did not answer/.test(stayedFalse.error ?? 'x') && /timed out/.test(stayedFalse.error ?? '') && /did not answer/.test(gone.error ?? ''),
    `${hung.error ?? 'no error'} || a condition that stayed false: ${stayedFalse.error ?? 'no error'} || a question that says 'destroyed': ${/did not answer/.test(gone.error ?? '') ? 'named too' : gone.error}`);
}
{ // 4
  const ask = (pageAnswers) => within(engineSide(stand(never, pageAnswers), true, { answerWithin: 200, pageWithin: 100 }).evaluate(() => window.chromaglassResetFailures()), 3000);
  const a = await ask(true), b = await ask(false);
  check('4. an evaluate given answerWithin ends there, names the question and says whether the page answers',
    /chromaglassResetFailures/.test(a.error ?? '') && /the page still answers/.test(a.error ?? '') && /the page does not answer either/.test(b.error ?? ''),
    a.waiting ? 'still waiting after 3000 ms of a 200 ms limit' : `${a.error} || ${b.error}`);
}
{ // 5
  const eng = engineSide(stand(async (fn) => { await sleep(150); return fn(); }), true, { answerWithin: 600 });
  const slow = await within(eng.evaluate(() => 'late'), 3000);
  const waited = await within(eng.waitFor(() => 'late too', null, { timeout: 600 }), 3000);
  check('5. an answer that comes late but inside the limit is taken', slow.value === 'late' && waited.value === 'late too', `${JSON.stringify(slow)}, ${JSON.stringify(waited)}`);
}
{ // 6
  const eng = engineSide(stand(async (fn) => { await sleep(700); return fn(); }), true);
  const long = await within(eng.evaluate(() => 'a long job'), 3000);
  check('6. with no answerWithin an evaluate waits as long as it is made to', long.value === 'a long job', JSON.stringify(long));
}
console.log(bad ? `\n${bad} failed` : '\nall 6 ok');
process.exit(bad ? 1 : 0);

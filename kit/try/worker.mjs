/**
 * Worker thread for `kit/try.mjs` (PLAN 61c-4): runs QuickJS off the main
 * thread so a built-in step that never returns to QuickJS's interrupt handler
 * (such as a huge `indexOf` or `replace` loop) can be stopped with
 * `worker.terminate()` after `HANG_STEPS * HANG_STEP_MS`, matching `wall.ts`.
 */
import { parentPort, workerData } from 'node:worker_threads';
import { createSandbox, loadQuickJSEngine } from './app.mjs';

const cpuMs = () => {
  const c = process.cpuUsage();
  return (c.user + c.system) / 1000;
};

let clock = 0;
let sandbox = null;

async function boot() {
  try {
    const engine = await loadQuickJSEngine();
    sandbox = await createSandbox({
      engine,
      seed: workerData.seed,
      dials: workerData.dials,
      dialBounds: workerData.dialBounds,
      clock: () => clock,
      now: cpuMs,
    });
    parentPort.postMessage({ id: -1, out: [], end: null });
  } catch (err) {
    parentPort.postMessage({
      id: -1,
      out: [],
      end: { reason: 'engine', detail: err instanceof Error ? err.message : '' },
    });
  }
}

parentPort.on('message', (msg) => {
  if (!msg || typeof msg !== 'object') return;
  if (msg.kind === 'close') {
    sandbox?.dispose?.();
    sandbox = null;
    parentPort.close();
    return;
  }
  if (!sandbox) {
    parentPort.postMessage({ id: msg.id, out: [], end: { reason: 'engine', detail: 'sandbox not ready' } });
    return;
  }
  clock = msg.t;
  let result;
  if (msg.kind === 'start') result = sandbox.start(msg.json);
  else if (msg.kind === 'tick') result = sandbox.tick(msg.json);
  else if (msg.kind === 'beat') result = sandbox.beat(msg.json);
  else if (msg.kind === 'answer') result = sandbox.answer(msg.json);
  else result = { out: [], end: { reason: 'broke', detail: 'unknown turn kind' } };
  parentPort.postMessage({ id: msg.id, out: result.out, end: result.end });
});

void boot();

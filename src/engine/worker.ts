/**
 * The engine's web worker (PLAN 50d-5e): the plate's whole engine, off the
 * page's thread, behind `?engine=worker`.
 *
 * Why a worker at all was measured first (`npm run offthread`, 50d-0): a
 * frame on a transferred `OffscreenCanvas` in a dedicated worker starts
 * 1.2 ms late at the 95th percentile under the page's load, against 6.8 to
 * 10.1 ms on the page's own thread, because the desks' React work, the ear's
 * readings and the MIDI no longer queue in front of it.
 *
 * This file is only the door. The engine's modules read the page's globals
 * (`workerGlobals.ts` says which and why), and some read them as they load,
 * so nothing of the engine may load before those globals are there; and the
 * page's values for them come in the first message. So the entry imports
 * nothing of the engine: it waits for `open`, puts the page's globals in
 * place, and only then loads the host (`workerHost.ts`) with a dynamic
 * import, handing it the `open` and every message that arrived meanwhile.
 *
 * Made by the page with `new Worker(new URL('./worker.ts', import.meta.url),
 * { type: 'module' })` (`components/plateWorker.ts`), which Vite bundles as
 * its own chunk (`worker.format: 'es'` in vite.config.ts, for the dynamic
 * import).
 */
import { installPageGlobals } from './workerGlobals';
import type { ToWorker, FromWorker, WorkerOpen } from './workerLane';

const post = (m: FromWorker, transfer: Transferable[] = []) => (self as unknown as Worker).postMessage(m, transfer);

// What throws in the worker, told to the page's console: a worker's errors are not the page's, and would go unseen.
self.addEventListener('error', (e) => post({ type: 'fault', kind: 'crash', message: `${e.message} (${e.filename}:${e.lineno})` }));
self.addEventListener('unhandledrejection', (e) => post({ type: 'fault', kind: 'crash', message: `unhandled: ${String((e as PromiseRejectionEvent).reason?.stack ?? (e as PromiseRejectionEvent).reason)}` }));

let queue: ToWorker[] = [];
let opened = false;
let deliver: ((m: ToWorker) => void) | null = null;

self.onmessage = (e: MessageEvent<ToWorker>) => {
  const m = e.data;
  if (deliver) { deliver(m); return; }
  if (opened || m.type !== 'open') { queue.push(m); return; }
  opened = true;
  const open = m as WorkerOpen;
  const globals = installPageGlobals(open.globals, (write) => post({ type: 'store', write }));
  void import('./workerHost').then(({ runEngine }) => {
    const run = runEngine(open, post, globals);
    for (const q of queue) run(q);
    queue = [];
    deliver = run;
  }, (err) => {
    post({ type: 'fault', kind: 'crash', message: `the engine's worker did not load: ${String(err)}` });
  });
};

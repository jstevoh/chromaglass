/**
 * Whether this page's address asks for the wall's engine in a web worker,
 * and the browser can give it one (PLAN 50d-5e, 13-native-6c-6).
 *
 * `?engine=worker` hands the wall plate's canvas to a worker
 * (`components/plateWorker.ts`'s `engineInWorker`), and the worker asks for
 * a WebGPU device of its own: a device cannot cross a port. So the start
 * (`main.tsx`) asks this too, before it asks for a GPU early, the same way
 * it asks `macDrawsPlate()` (13-native-6c): under the worker the page held an
 * adapter and a device that no stage on the page ever took. `npm run
 * metalpage` counts the page's asks: one at `?engine=worker` before this,
 * none after, and one still on a plain address, where the page's own engine
 * takes it.
 *
 * It lives here, apart from the plate's module, for the reason `macApp.ts`'s
 * `macDrawsPlate` does: the start's chunk is the one every visitor waits for,
 * and the plate's module brings the engine's whole wire with it. The plate
 * asks the same function, so the two can never disagree about which address
 * runs the worker.
 */
export function workerEngineAsked(): boolean {
  if (typeof window === 'undefined' || typeof Worker === 'undefined') return false;
  if (typeof HTMLCanvasElement === 'undefined' || !('transferControlToOffscreen' in HTMLCanvasElement.prototype)) return false;
  return new URLSearchParams(window.location.search).get('engine') === 'worker';
}

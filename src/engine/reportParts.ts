/**
 * The `?debug` report's two halves, named (PLAN 50c-2b).
 *
 * `chromaglassDebug()` (`debug.ts`) was built for one thread. It writes
 * `window`, `markTest` made its canvas from `document`, and it hands out live
 * things that the checks then read and call in place: the solvers
 * (`fluids[i].gpu.readField(...)`), the governor, the settings object, the
 * bubble field, the crash log's `last()`. Every one of those is a reference
 * into the thread that holds the engine. Once the engine runs in a worker
 * (50d, `?engine=worker`) none of it crosses a message as it is: a function
 * cannot be copied, a copy of an object is not the object, and a check that
 * writes into one writes into nothing.
 *
 * Until this file, the worker's host asked for the whole report and copied
 * what would copy (`cloneable` in `workerHost.ts`), which dropped every
 * function without a word. So on the worker path `throwFrames(10)` was a
 * TypeError in a check, `plateStats` was missing, and nothing said which
 * half of the report a key belonged to or what it would take to carry it.
 *
 * So each of the report's own keys is named here with what it is, and the
 * typecheck holds the report to the list: `debug.ts` builds its own keys
 * `satisfies Record<ReportKey, unknown>`, so a key added there without a part
 * here, or a part here for a key the report no longer has, fails `npm run
 * lint`. The keys the renderer spreads in at the top level (`...renderer
 * .debug()`, the GPU's own counters) are the renderer's and plain data; they
 * cross with the values and are not listed.
 *
 * The five parts, and how each crosses the worker seam (the message shape is
 * `messages.ts`: `Ask` `debug` and `debugCall`, beside 50c-1a's `shot`, the
 * other thing the page needs from the engine and is never handed by
 * reference):
 *
 * - `value`: plain data the report computes when asked. Crosses as it is, in
 *   the answer to `{ what: 'debug' }` (typed arrays included: the answer is
 *   structured-cloned, not JSON, see `cloneable`).
 * - `live`: an object the report hands out by reference, which a check on the
 *   engine's thread may hold, write or call a method of. Crosses as a copy of
 *   its data at the moment of the ask, its methods dropped and a write to it
 *   lost: enough for a check that reads (`governor.rung.grid`,
 *   `settings.renderStyle`), not for one that calls (`fluids[0].gpu
 *   .readField`). Such a check reads in the worker's own global, as `npm run
 *   engineworker` does; carrying a live object's calls is a later piece, one
 *   ask per call that a check is found to need, never the object.
 * - `read`: a function that reads and returns plain data (`plateStats()`,
 *   `solver()`). Crosses as `{ what: 'debugCall', key, args }`, run in the
 *   worker, its result the answer. Like every other ask across the seam the
 *   page's call returns the answer to the last same ask (null the first time)
 *   and sends the next: a check that reads one polls it.
 * - `act`: a function that changes the engine (the fault hooks, a gesture,
 *   a reseed, the mark). Crosses as the same `debugCall`, sent at once each
 *   time it is called and not deduplicated (eight gestures are eight); its
 *   answer is not waited for.
 * - `page`: the page's own and never asked for. `wallToPlate` and `aimProbe`
 *   are the pointer's, which stays on the page (50d-5e-1: the page maps the
 *   hands and sends them), so the page's report puts its own in their place,
 *   with `plateAt` and `pinch` beside them. `crash` is the crash log, one
 *   log for both threads and the page's (50c-2c, `lib/crashLog.ts`
 *   `carryTo`): the worker's lines and frame counts are carried to it, so the
 *   page's report puts its own, methods and all, where the worker's copy was.
 *
 * `markTest` was the page's because it drew its ramp on a `document` canvas.
 * A worker has no `document` but has `OffscreenCanvas`, which the plate takes
 * as a picture the same way (`pictureSize`, `copyExternalImageToTexture`), so
 * it draws on whichever the thread has and is an `act`.
 *
 * This module imports nothing, so the page's half (`plateWorker.ts`) can name
 * the calls without pulling in the report's own imports.
 */

/** What a key of the report is, and so how it crosses the worker seam (see above). */
export type ReportPart = 'value' | 'live' | 'read' | 'act' | 'page';

/** Every key the report builds itself, in the report's order, with its part. */
export const REPORT_PARTS = {
  engine: 'value',
  pipelines: 'value',
  padPicture: 'value',
  wallToPlate: 'page',
  frames: 'value',
  clears: 'value',
  handed: 'value',
  frameAt: 'value',
  drawGate: 'value',
  beat: 'value',
  heard: 'value',
  hearing: 'value',
  riding: 'value',
  status: 'value',
  governor: 'live',
  solver: 'read',
  externalTilt: 'value',
  blowSteps: 'value',
  seed: 'value',
  reseed: 'act',
  plateStats: 'read',
  bubbles: 'live',
  bubbleUniforms: 'read',
  phrase: 'read',
  active: 'read',
  pointer: 'read',
  gesture: 'act',
  landed: 'read',
  tool: 'read',
  magnets: 'read',
  hands: 'read',
  kicks: 'read',
  plateKicks: 'read',
  heardKicks: 'read',
  musicBubbles: 'read',
  beads: 'value',
  beadList: 'value',
  chemistry: 'live',
  film: 'live',
  fluids: 'live',
  rotation: 'live',
  spin: 'live',
  turntable: 'live',
  liquidSpin: 'live',
  flick: 'act',
  outputConfig: 'value',
  markTest: 'act',
  shot: 'value',
  aimProbe: 'page',
  gridSize: 'value',
  cpuN: 'value',
  gpuN: 'value',
  harmony: 'value',
  paletteRgb: 'read',
  contract: 'value',
  paletteWindow: 'value',
  journey: 'value',
  lamp: 'value',
  settings: 'live',
  plate: 'value',
  autoEvents: 'value',
  flash: 'value',
  crash: 'page',
  throwFrames: 'act',
  simulateOutOfMemory: 'act',
  stepDownFrames: 'act',
  forceStepDown: 'act',
  errorStorm: 'act',
  gridCap: 'read',
  ladderRungs: 'read',
  gpuFailure: 'value',
} as const satisfies Record<string, ReportPart>;

export type ReportKey = keyof typeof REPORT_PARTS;

/** The report's functions that are called across the seam by name: its reads and its acts. */
export type ReportCall = { [K in ReportKey]: (typeof REPORT_PARTS)[K] extends 'read' | 'act' ? K : never }[ReportKey];

/** An argument a call carries across the seam: what JSON keeps as it is (the Mac's lane is JSON). */
export type ReportArg = number | string | boolean | null | ReportArg[] | { [key: string]: ReportArg };

/** The report's calls of one part, in the report's order. */
export const reportCalls = (part: 'read' | 'act'): ReportCall[] =>
  (Object.keys(REPORT_PARTS) as ReportKey[]).filter((k): k is ReportCall => REPORT_PARTS[k] === part);

/** Whether a key the page sent names one of the report's calls (the worker checks before it calls). */
export const isReportCall = (key: string): key is ReportCall =>
  Object.prototype.hasOwnProperty.call(REPORT_PARTS, key) && (REPORT_PARTS[key as ReportKey] === 'read' || REPORT_PARTS[key as ReportKey] === 'act');

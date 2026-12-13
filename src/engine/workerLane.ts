/**
 * The worker host's own lane (PLAN 50d-5e): what the page and the engine's
 * worker say to each other besides the engine's messages (`messages.ts`).
 *
 * `messages.ts` is the engine's interface, one set of messages for the web's
 * worker and the Mac app's helper, OK'd by the owner as drafted. Running the
 * engine in a worker today needs a few things that set does not carry,
 * either because they are the worker host's business and not the engine's
 * (the page's globals, its storage written back, the tab shown or covered),
 * or because they are a first cut standing in for a message the set already
 * names, kept here, apart, until each is replaced:
 *
 *   - `dom`: the canvas's mouse and touch events, copied field by field and
 *     replayed on the worker's canvas, so the pointer (`pointer.ts`) runs in
 *     the worker unchanged. The set's shape is the pointer on the page,
 *     sending `hands` (PLAN 50d-5e-1); until it moves, the aim and the pinch
 *     the pointer calls come back as `aim` and `pinch`.
 *   - `rect`: the canvas's box on the page, which the pointer measures every
 *     event against (`getBoundingClientRect`) and the frame reads as the
 *     element's size (`clientWidth`); and `frame`, the desk's preview hole.
 *   - `failure`, `lost`, `retry`: React's setters the mount was lent (the
 *     "needs WebGPU" screen, the "rebuilding" caption) and the screen's retry.
 *     The set's `fault` carries a loss, not the screen's reason.
 *   - `reads`: the handle's questions a page asks every frame or on every
 *     move (the kick count, the closeup's centre, where the picture sits),
 *     pushed ten times a second so the page's handle answers at once with
 *     the last; the rest are `ask`s, answered by id (the `?debug` report
 *     too: `window.chromaglassDebug` on the page answers with the last one
 *     and asks for the next).
 *
 * Types only: both sides import them.
 */
import type { EngineIn, EngineOut, OpenMsg } from './messages';
import type { GpuFailure } from '../gpu/device';
import type { OpenCounts } from './inbox';
import type { PageGlobals, StoreWrite } from './workerGlobals';

/** A box on the page, as `getBoundingClientRect` gives it. */
export interface PageRect { left: number; top: number; width: number; height: number }

/** The worker's `open`: the engine's (with the transferred canvas as its target), and the host's. */
export interface WorkerOpen extends OpenMsg {
  counts: OpenCounts;
  globals: PageGlobals;
  rect: PageRect;
  frame: { top: number; left: number; width: number; height: number } | null;
  /** Whether the page takes the closeup's aim and pinch (`onAim`, `onPinchZoom`): the pointer reads a pinch as the camera's only then. */
  calls: { aim: boolean; pinch: boolean };
}

/** One of the canvas's events, as the pointer reads it (`pointer.ts`: positions, the Alt key, the touches). */
export interface DomTouch { identifier: number; clientX: number; clientY: number; force?: number }
export interface DomEvent {
  type: string;
  /** Sent to the window rather than the canvas (`mouseup`: a drag let go off the plate). */
  window?: boolean;
  clientX?: number; clientY?: number; button?: number; buttons?: number;
  altKey?: boolean; shiftKey?: boolean; ctrlKey?: boolean; metaKey?: boolean;
  touches?: DomTouch[]; targetTouches?: DomTouch[]; changedTouches?: DomTouch[];
}

/** What the page sends the worker. */
export type ToWorker =
  | WorkerOpen
  | Exclude<EngineIn, OpenMsg>
  | { type: 'dom'; event: DomEvent }
  | { type: 'rect'; rect: PageRect }
  | { type: 'frame'; frame: WorkerOpen['frame'] }
  | { type: 'calls'; calls: WorkerOpen['calls'] }
  | { type: 'visibility'; visibility: DocumentVisibilityState }
  | { type: 'license' }
  | { type: 'retry' };

/** The answers pushed ten times a second (see the header). */
export interface WorkerReads {
  kicks: number;
  macroCentre: { x: number; y: number } | null;
  drawnRect: PageRect | null;
}

/** What the worker sends the page. */
export type FromWorker =
  | EngineOut
  | { type: 'store'; write: StoreWrite }
  | { type: 'failure'; failure: GpuFailure | null }
  | { type: 'lost'; lost: boolean }
  | { type: 'aim'; x: number; y: number }
  | { type: 'pinch'; zoom: number }
  | { type: 'reads'; reads: WorkerReads };

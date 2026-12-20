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
 *   - `cover`: the cover glass pressed by a hand (`FluidSimulation.coverHand`),
 *     which the page's pointer works out from the fingers' span in pixels
 *     (`coverPinch.ts`) and the hands' samples cannot carry (PLAN 50d-5e-1).
 *     A stand-in until the message set has a word for it (50d-5e-1b): adding
 *     one changes the set the owner OK'd.
 *   - `tilt`: a five-finger grab's tip of the flat dish with its stamp on the
 *     show clock (`externalTiltRef`), as the page's own plate writes it. The
 *     set's `tilt` command is the phone's tip, stamped when it arrives; the
 *     grab's let-go is stamped long past, so the dish is set down at once,
 *     which a fresh stamp would not do (it would hold it level for the
 *     tip's hold, against a phone tipping it meanwhile).
 *   - `drawn`: the drawing buffer's size and whether the picture is
 *     letterboxed in the element (a stage, the desk's preview hole), sent
 *     when either changes: what the page's pointer needs besides the `shot`
 *     to place a hand (`drawnRect`) and a wall point (`wallToPlate`).
 *   - `rect`: the canvas's box on the page, which the frame reads as the
 *     element's size (`clientWidth`); and `frame`, the desk's preview hole.
 *   - `failure`, `lost`, `retry`: React's setters the mount was lent (the
 *     "needs WebGPU" screen, the "rebuilding" caption) and the screen's retry.
 *     The set's `fault` carries a loss, not the screen's reason.
 *   - `film` and `pour` (PLAN 50d-5e-2, `workerPictures.ts`): whether the
 *     page's film is on and which kind, and the poured video's frames (null
 *     when it pauses). The set's `picture` carries the film's frames, the
 *     still and the mark; it has no word for a film's kind or for the pour's
 *     frames (50d-5e-2b).
 *   - `draw`: the projector's and the checks' frame ask
 *     (`window.__chromaglassFrame` on the page, PLAN 50d-5e-3), with the
 *     refresh's time on the page's clock, which is the worker's too
 *     (`workerGlobals.ts`). As 6a's `draw` is the Mac host's own frame lane,
 *     this is the worker host's.
 *   - `earPort` (PLAN 50d-5e-6): the engine's end of a channel whose other
 *     end the page lent the ear's AudioWorklet, so the ear's readings come
 *     straight from the audio thread (`workerEar.ts`). Messages' `EnginePort`
 *     already names an `ear` port; what crosses it is the worklet's own
 *     reading (`EarWorkletMessage`), not an `ear` message, since the bands an
 *     `ear` carries are the page's analyser's and still come as `ear`s.
 *   - `reads`: the handle's questions a page asks every frame or on every
 *     move (the kick count, the closeup's centre; where the picture sits is
 *     the page's own pointer's since 50d-5e-1),
 *     pushed ten times a second so the page's handle answers at once with
 *     the last; the rest are `ask`s, answered by id (the `?debug` report
 *     too: `window.chromaglassDebug` on the page answers with the last one
 *     and asks for the next).
 *
 * Types only: both sides import them.
 */
import type { EngineIn, EngineOut, OpenMsg } from './messages';
import type { GpuFailure } from '../gpu/device';
import type { PageGlobals, StoreWrite } from './workerGlobals';
import type { CrashCarry } from '../lib/crashLog';
import type { FingerMap } from './fingerLane';

/** The film's kind, as the engine's `filmRef` holds it. */
export type FilmKind = 'none' | 'file' | 'camera' | 'window';

/**
 * Which film the page's `<video>` plays, as the Mac app can open it again
 * (13-native-6b-3b, `macFilm.ts`): a file the app's own picker handed the page,
 * by its name and size (the page has only an object URL the app cannot open),
 * or an address the app can open itself; null when the film is no file.
 */
export type FilmPlaySrc = { kind: 'file'; name: string; size: number } | { kind: 'url'; url: string } | null;

/** A box on the page, as `getBoundingClientRect` gives it. */
export interface PageRect { left: number; top: number; width: number; height: number }

/** The worker's `open`: the engine's (with the transferred canvas as its target), and the host's. */
export interface WorkerOpen extends OpenMsg {
  globals: PageGlobals;
  rect: PageRect;
  frame: { top: number; left: number; width: number; height: number } | null;
  /**
   * Whether the page takes the closeup's aim and pinch (`onAim`, `onPinchZoom`). The worker
   * reads only `aim`: the camera's landing calls it (`frame/macro.ts`). The pointer that reads
   * both is on the page since 50d-5e-1 and asks the page's callbacks itself.
   */
  calls: { aim: boolean; pinch: boolean };
}

/** What the page sends the worker. */
export type ToWorker =
  | WorkerOpen
  | Exclude<EngineIn, OpenMsg>
  | { type: 'cover'; layer: number | null; hand: number }
  | { type: 'tilt'; x: number; y: number; at: number }
  | { type: 'film'; kind: FilmKind }
  | { type: 'pour'; frame: { bitmap: ImageBitmap; source: string } | null }
  | { type: 'draw'; ts?: number }
  /** The engine's end of the ear's own port (PLAN 50d-5e-6): the worklet posts its readings on it (`workerEar.ts`). */
  | { type: 'earPort'; port: MessagePort }
  | { type: 'rect'; rect: PageRect }
  | { type: 'frame'; frame: WorkerOpen['frame'] }
  | { type: 'calls'; calls: WorkerOpen['calls'] }
  | { type: 'visibility'; visibility: DocumentVisibilityState }
  | { type: 'license' }
  | { type: 'retry' }
  /** Where the page's picture sits, for the Mac helper's finger lane (13-native-6b-4, `fingerLane.ts`): a worker's pointer is the page's own, so a worker ignores it. */
  | { type: 'fingerMap'; map: FingerMap }
  /** The film's transport, for the Mac app's own decoder (13-native-6b-3b, `macFilm.ts`): a worker has the page's frames, so a worker ignores it. */
  | { type: 'filmPlay'; src: FilmPlaySrc; paused: boolean; time: number; rate: number };

/** The answers pushed ten times a second (see the header). */
export interface WorkerReads {
  kicks: number;
  macroCentre: { x: number; y: number } | null;
}

/** What the worker sends the page. */
export type FromWorker =
  | EngineOut
  | { type: 'store'; write: StoreWrite }
  | { type: 'failure'; failure: GpuFailure | null }
  | { type: 'lost'; lost: boolean }
  | { type: 'aim'; x: number; y: number }
  | { type: 'drawn'; width: number; height: number; boxed: boolean }
  | { type: 'reads'; reads: WorkerReads }
  /** The worker's crash-log lines and frame counts, for the page's one log (`lib/crashLog.ts` `carryTo`, PLAN 50c-2c). */
  | { type: 'crashLog'; carry: CrashCarry };

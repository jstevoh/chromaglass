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
 * names, kept here, apart, until each is replaced. (The cover glass's press
 * was one, `cover`, until the set took it as its own word, 50d-5e-1b: the
 * page still posts it, now as the engine's `CoverMsg`.)
 *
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
 *   - `failure`, `lost`, `retry`: what the engine says of its device (the
 *     "needs WebGPU" screen, the "rebuilding" caption; `gpuState.ts`'s
 *     `DeviceWord`, PLAN 50d-5c-1) and the screen's retry.
 *     The set's `fault` carries a loss, not the screen's reason.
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
 *     and asks for the next). `backFree` is among them (PLAN 50d-5e-5):
 *     `pinBack` answers yes or no in the call, because the deck Go that
 *     asks goes on by the answer, and an ask answered by id comes too late.
 *   - `media` (PLAN 50d-5e-5): the page's answers to the engine's media
 *     queries, all of them, whenever one changes (`workerGlobals.ts`
 *     `watchMedia`). `open` carries the first; a window dragged from an HDR
 *     panel to a projector changes them under a running plate.
 *   - `handMark` (PLAN 50d-5e-6c): a gesture that makes a sound, by its
 *     event's stamp in seconds on the page's clock (the worker's too). A room's
 *     readings come on the ear's port, past the page where the operator's
 *     own clicks are marked (`lib/handSounds.ts`), so the marks follow.
 *   - `take` and `takeFrame` (PLAN 50c-2m, `lib/takeFrame.ts`): the Record
 *     button's take is asked for one frame per image the plate draws, from
 *     the frame task, and here the frame task is the worker's while the take
 *     and its capture track are the page's. `take` tells the worker a take's
 *     frame rate (null when it ends) and `takeFrame` tells the page of each
 *     image the worker kept for it. Before these a worker's take was never
 *     asked and its film was one frame. A recording is a browser page's
 *     business, not the engine's: the Mac helper films its Metal plate
 *     itself, so neither word crosses to it (`macWire.ts`).
 *   - `copies`, `copyFrame` and `copied` (PLAN 50d-5e-8, `lib/copies/frameCopies.ts`):
 *     the pad's picture, the Live Show, a TV and NDI Out are fed from the
 *     frame task too, by modules whose sender, encoder and port are the
 *     page's, and so are the two holds a copy puts on the frame (every
 *     refresh drawn, an HDR frame finished in standard range). `copies` tells
 *     the worker what is wanted, on a change; `copyFrame` tells the page an
 *     image is drawn, with the stream's own picture where the page has no
 *     canvas to read it from; `copied` answers it, so a page held up is owed
 *     two at most. As with the take, the Mac helper has its own Metal plate
 *     and none of the three crosses to it.
 *
 * Types only: both sides import them.
 */
import type { EngineIn, EngineOut, OpenMsg } from './messages';
import type { GpuFailure } from '../gpu/device';
import type { PageGlobals, StoreWrite } from './workerGlobals';
import type { CrashCarry } from '../lib/crashLog';
import type { FingerMap } from './fingerLane';
import type { FrameCopyWants } from '../lib/copies/frameCopies';
import type { GovernorReading } from './governorReading';

/**
 * Which film the page's `<video>` plays, as the Mac app can open it again
 * (13-native-6b-3b, `macFilm.ts`): a file the app's own picker handed the page,
 * by its name and size (the page has only an object URL the app cannot open),
 * or an address the app can open itself; a camera, by its track's label (the
 * device's own name, which the app finds the camera by), or the window the app's
 * own picker captured (13-native-6b-3e, FilmCapture.swift); null when there is
 * no film.
 */
export type FilmPlaySrc = { kind: 'file'; name: string; size: number } | { kind: 'url'; url: string }
  | { kind: 'camera'; label: string } | { kind: 'window' } | null;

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
  | { type: 'tilt'; x: number; y: number; at: number }
  | { type: 'draw'; ts?: number }
  /** The engine's end of the ear's own port (PLAN 50d-5e-6): the worklet posts its readings on it (`workerEar.ts`). */
  | { type: 'earPort'; port: MessagePort }
  | { type: 'rect'; rect: PageRect }
  /** A new canvas (transferred) in the open one's place, and its box: the answer to `canvasAsk` (PLAN 54r-4g). */
  | { type: 'canvas'; canvas: OffscreenCanvas; rect: PageRect }
  | { type: 'frame'; frame: WorkerOpen['frame'] }
  | { type: 'calls'; calls: WorkerOpen['calls'] }
  | { type: 'visibility'; visibility: DocumentVisibilityState }
  | { type: 'license' }
  | { type: 'media'; media: Record<string, boolean> }
  | { type: 'handMark'; at: number }
  | { type: 'retry' }
  /** Where the page's picture sits, for the Mac helper's finger lane (13-native-6b-4, `fingerLane.ts`): a worker's pointer is the page's own, so a worker ignores it. */
  | { type: 'fingerMap'; map: FingerMap }
  /** The film's transport, for the Mac app's own decoder (13-native-6b-3b, `macFilm.ts`): a worker has the page's frames, so a worker ignores it. */
  | { type: 'filmPlay'; src: FilmPlaySrc; paused: boolean; time: number; rate: number }
  /** The Record button's take, for the thread that draws its frames (PLAN 50c-2m, `lib/takeFrame.ts`): its frame rate while one runs, null when it ends. */
  | { type: 'take'; fps: number | null }
  /** What the page copies off the wall's canvas (PLAN 50d-5e-8, `lib/copies/frameCopies.ts`), null for nothing; and its answer to one `copyFrame`. */
  | { type: 'copies'; wants: FrameCopyWants | null }
  | { type: 'copied' };

/** The answers pushed ten times a second (see the header). */
export interface WorkerReads {
  kicks: number;
  macroCentre: { x: number; y: number } | null;
  /** Whether a `pinBack` would take now (`handle.ts`). */
  backFree: boolean;
  /** The governor's readings (`governorReading.ts`, PLAN 50d-5e-3b): the object itself cannot cross. Null before the plate is up. */
  governor: GovernorReading | null;
}

/** What the worker sends the page. */
export type FromWorker =
  | EngineOut
  | { type: 'store'; write: StoreWrite }
  | { type: 'failure'; failure: GpuFailure | null }
  | { type: 'lost'; lost: boolean; leftMs?: number }
  /** The device was lost and the canvas with it: the page is to hand over a new one, and the plate is built again on that (PLAN 54r-4g). */
  | { type: 'canvasAsk' }
  | { type: 'aim'; x: number; y: number }
  | { type: 'drawn'; width: number; height: number; boxed: boolean }
  | { type: 'reads'; reads: WorkerReads }
  /** The worker's crash-log lines and frame counts, for the page's one log (`lib/crashLog.ts` `carryTo`, PLAN 50c-2c). */
  | { type: 'crashLog'; carry: CrashCarry }
  /** The worker drew an image the page's take is to keep (50c-2m): the page asks its capture track for it (`keepTakeFrame`). */
  | { type: 'takeFrame' }
  /** An image is drawn that the page wants a copy of; `stack` (transferred) when the stream takes the Mixer stack. */
  | { type: 'copyFrame'; stack: ImageBitmap | null };

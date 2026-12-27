/**
 * The GPU state the frame loop owns, in one place the engine holds (PLAN 50c-6).
 *
 * Until this piece the frame loop's `useEffect` in
 * `components/LiquidVisualizer.tsx` kept these as fourteen `let`s of its own:
 * the renderer, the stage and the passes built on it, the two timers and the
 * device a start was still preparing, the teardown's `cancelled`, and two
 * running figures a frame keeps. Five pieces moved out around them by reading
 * them through getters (`getStage: () => stage`), which is right for a piece
 * that only reads. The device's start is the piece that *makes* them: it
 * assigns the stage, builds the passes on it frame by frame as the settings
 * ask, drops them on a loss, and hands the renderer to `startWith`. A getter
 * cannot carry that, and a setter for every assignment would put a function
 * call in the frame for each pass the draw builds or lets go of, which
 * `.claude/rules/gpu.md` forbids. So the state needed a home first.
 *
 * Why one plain object, and why here. The seam this folder is cut to
 * (`README.md`, "In a worker", 50d-1) has the engine own everything the loop
 * reads and writes between frames, and the page talk to it only by messages.
 * In a worker these fields are the worker's: the device, the passes and the
 * renderer cannot cross a `postMessage` at all, and nothing on the page needs
 * them (the debug report and the crash log ask for their answers by message
 * there, 50c-2b). An object the engine makes and every engine piece is handed
 * is that ownership in the shape it will keep: the device's start writes it,
 * the frame reads and writes it, the guards and the debug report read it, and
 * the teardown empties it, all through the same reference. A class with
 * accessors would be ceremony on every read in the frame; a field read on a
 * plain object is what the `let` read cost, a load. Made once per effect run
 * (one device's life), so a lost device's state cannot leak into the next
 * run's: the next run makes its own.
 *
 * The component holds the one reference (`const gpu = makeGpuState()`) and
 * passes it on until the frame itself moves (50c-7); the five earlier pieces
 * still take their getters (`getStage: () => gpu.stage`), unchanged, and can
 * take the object itself when they are next touched.
 */
import type { WebGPUStage } from '../gpu/stage';
import type { WebGPUCamera } from '../gpu/camera';
import type { WebGPUOutput } from '../gpu/output';
import type { WebGPUFrameProbe } from '../gpu/probe';
import type { WebGPUPadGrab } from '../gpu/padGrab';
import type { WebGPUPostChain } from '../gpu/post';
import type { WebGPUPlate } from '../gpu/plate';
import type { GpuFailure } from '../gpu/device';
import type { PlateRenderer } from '../sim/frameTypes';
import { FramesAhead } from '../lib/framesAhead';

export interface GpuState {
  /** What a frame draws through, once the device's start has handed it to `startWith`. */
  renderer: PlateRenderer | null;
  /**
   * The stage: the device and the canvas's context. A canvas holds one kind of
   * context for life, so the stage takes it and everything else draws through
   * what it returns. Null until a device is up, and again from a loss.
   */
  stage: WebGPUStage | null;
  /** The camera's pass, built when the Camera setting rises off zero and let go when it falls back. */
  camera: WebGPUCamera | null;
  /** The output pass, built while the output is not the identity or a stack of sources is drawn. */
  projector: WebGPUOutput | null;
  /** The projector sources last frame drew, to scope the frame a new one is built on. */
  sourcesBefore: string;
  /** The flash guard's reduction of what the wall got. */
  probe: WebGPUFrameProbe | null;
  /** The remote's Draw picture, read on the GPU while a pad asks (gpu/padGrab.ts). */
  padGrab: WebGPUPadGrab | null;
  /** NDI® Out's frame, read on the GPU the same way while NDI is on (lib/ndiOut.ts grabNdiFrame, PLAN 13.3-9). */
  ndiGrab: WebGPUPadGrab | null;
  /** The post chain, built while an effect wants it (or the checks force or test it). */
  chain: WebGPUPostChain | null;
  /** The compositor, so the cleanup releases it by name rather than leaving it to the device's destroy (S13). */
  platePass: WebGPUPlate | null;
  /** Set by the teardown: everything still in flight from this run (a start, a loss, a render) goes quietly. */
  cancelled: boolean;
  /**
   * What the frame costs us, as opposed to how often the display asks for
   * one: a CI runner's display rate says nothing about the stage.
   */
  cpuMs: number;
  /** The next ask for a device after a failure or a short-lived one, backing off. */
  retryTimer: ReturnType<typeof setTimeout> | null;
  /** Five seconds after a device comes up: it held, and the count of recovery tries starts again. */
  healthyTimer: ReturnType<typeof setTimeout> | null;
  /**
   * The device while its pipelines are building, before the stage has it.
   * A teardown in that gap (React's development double-run, a heal or a
   * resolution change bumping the epoch) destroys it at once, which settles
   * every build still pending; waiting for the builds to finish instead held
   * a device nobody wanted for as long as they took, compiling alongside the
   * next effect's.
   */
  preparing: GPUDevice | null;
  /**
   * Why there is no GPU to draw with, once the stage or solver fails. Kept on
   * `gpu` alongside React's failure screen state so `chromaglassDebug()` and
   * `gpuRenderer.debug()` read the live failure rather than the value captured
   * when the `[noise2D, glEpoch]` effect first ran (PLAN 50c-6b).
   */
  failure: GpuFailure | null;
  /** Bitmask of why an HDR-capable canvas was held SDR on the last frame (0 when HDR now or SDR screen). */
  screenMask: number;
  /** The show's frames on the GPU unfinished, counted after each draw and read by the draw gate (PLAN 13-native-1c, lib/framesAhead.ts). */
  ahead: FramesAhead;
}

/** A device's life of GPU state, empty: what the effect's `let`s started as. */
export function makeGpuState(): GpuState {
  return {
    renderer: null,
    stage: null,
    camera: null,
    projector: null,
    sourcesBefore: '',
    probe: null,
    padGrab: null,
    ndiGrab: null,
    chain: null,
    platePass: null,
    cancelled: false,
    cpuMs: 0,
    retryTimer: null,
    healthyTimer: null,
    preparing: null,
    failure: null,
    screenMask: 0,
    ahead: new FramesAhead(),
  };
}

/**
 * What the engine says of its device (PLAN 50d-5c-1): why there is none to draw
 * with (null takes the "needs WebGPU" screen down), whether it was lost and is
 * being brought back (the "rebuilding" caption), and that the plate must be
 * built again from its host's side (`rebuild`), which only a host can do: the
 * mount is running inside the thing to be built again.
 *
 * These were React's `setGpuFailure`, `setGlLost` and `setGlEpoch`, lent to the
 * mount by the component, so a host with no React had to make three functions
 * shaped like setters (the last one taking `(n) => n + 1` and ignoring it). A
 * word is what every other thing the engine says is already. They are not in
 * `messages.ts`: its `status` is the strip's report, whole or not at all, and
 * its `fault` carries a loss without the screen's reason, and the set is the
 * owner's to widen. The worker's lane carries the first two as they stand here
 * (`workerLane.ts`); the third never leaves the worker, which rebuilds itself.
 */
export type DeviceWord =
  | { type: 'failure'; failure: GpuFailure | null }
  | { type: 'lost'; lost: boolean; leftMs?: number }
  | { type: 'rebuild' };

/** The host's ear for `DeviceWord`s (`EngineHost.device`). */
export type TellDevice = (word: DeviceWord) => void;

/**
 * Record a fatal GPU failure on `gpu` before telling the page's failure screen.
 *
 * The frame loop's `useEffect` only reruns on `[noise2D, glEpoch]`, so a
 * failure set after the effect started never updates a closure snapshot of the
 * `gpuFailure` React state. Writing `gpu.failure` here keeps `debugState` and
 * `gpuRenderer.debug()` current, including when `WebGPUStage.start` fails
 * before a renderer exists (PLAN 50c-6b).
 */
export function failGpu(gpu: GpuState, tellDevice: TellDevice, failure: GpuFailure): void {
  gpu.failure = failure;
  tellDevice({ type: 'failure', failure });
}

/**
 * The GPU reads of the frame let go by name at the visualizer's teardown:
 * the pad's picture and NDI's (up to four 1080p stages, about 33 MB), rather
 * than left to the device's own destroy. Here and not in the visualizer,
 * which is held at its size (`npm run sizes`).
 */
export function releaseGrabs(gpu: GpuState): void {
  gpu.padGrab?.dispose();
  gpu.padGrab = null;
  gpu.ndiGrab?.dispose();
  gpu.ndiGrab = null;
}

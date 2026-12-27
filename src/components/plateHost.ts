/**
 * The page's host for the plate's engine (PLAN 50d-5c).
 *
 * `engine/mount.ts` runs the plate's engine on a canvas and reaches the page
 * only through a host: the things the component's effect used to do on
 * `window` and the canvas itself, and the engine's voice back. This is the
 * page's, made in the effect and handed to the mount, so the plate on the
 * page does what it did before the mount: the window's resize listener, the
 * projector's and the checks' frame ask on `window.__chromaglassFrame`, the
 * pointer and the fingers (`engine/pointer.ts`), the `?debug` report and the
 * crash log's provider (`engine/debug.ts`), and `emit`, which `usePlateInbox`
 * turns back into the component's callbacks, and `device`, what became of the
 * GPU's device, which `hearDevice` turns back into React's state. A worker's host (50d-5e) answers
 * the same from messages instead.
 */
import { attachDebug } from '../engine/debug';
import type { Emit } from '../engine/inbox';
import type { TellDevice } from '../engine/gpuState';
import type { EngineHost } from '../engine/mount';
import { attachPointer } from '../engine/pointer';
import type { GpuFailure } from '../gpu/device';

type FrameWindow = { __chromaglassFrame?: (ts?: number) => void };

/** React's side of the plate's device: the "needs WebGPU" screen, the "rebuilding" caption, and the epoch that runs the mount's effect again. */
export interface DeviceState {
  setFailure: (failure: GpuFailure | null) => void;
  setLost: (lost: boolean, leftMs?: number) => void;
  setEpoch: (next: (n: number) => number) => void;
}

/**
 * What the engine says of its device, turned back into React's state (PLAN
 * 50d-5c-1). One ear for both engines: the page's own says it through
 * `EngineHost.device`, and the worker's `failure` and `lost` arrive here off
 * its lane (`plateWorker.ts`), so the two cannot come to mean two things. A
 * worker never says `rebuild` to the page: it mounts itself again.
 */
export function hearDevice({ setFailure, setLost, setEpoch }: DeviceState): TellDevice {
  return (word) => {
    switch (word.type) {
      case 'failure': setFailure(word.failure); return;
      case 'lost': setLost(word.lost, word.leftMs); return;
      case 'rebuild': setEpoch((n) => n + 1); return;
    }
  };
}

export function pageHost(emit: Emit, hear: EngineHost['hear'], device: TellDevice): EngineHost {
  return {
    emit,
    device,
    // The ear asked at the frame's top, this frame's reading (PLAN 50d-5d-3); a worker's host leaves it out.
    hear,
    onResize: (resize) => {
      window.addEventListener('resize', resize);
      return () => window.removeEventListener('resize', resize);
    },
    // Only the wall's engine offers it: the mount never asks this of a draft (PLAN.md 8b), whose frames are the desk's.
    provideFrame: (ask) => {
      (window as unknown as FrameWindow).__chromaglassFrame = ask;
      return () => { delete (window as unknown as FrameWindow).__chromaglassFrame; };
    },
    attachPointer,
    attachDebug,
  };
}

/**
 * The page's host for the plate's engine (PLAN 50d-5c).
 *
 * `engine/mount.ts` runs the plate's engine on a canvas and reaches the page
 * only through a host: the four things the component's effect used to do on
 * `window` and the canvas itself, and the engine's voice back. This is the
 * page's, made in the effect and handed to the mount, so the plate on the
 * page does what it did before the mount: the window's resize listener, the
 * projector's and the checks' frame ask on `window.__chromaglassFrame`, the
 * pointer and the fingers (`engine/pointer.ts`), the `?debug` report and the
 * crash log's provider (`engine/debug.ts`), and `emit`, which `usePlateInbox`
 * turns back into the component's callbacks. A worker's host (50d-5e) answers
 * the same five from messages instead.
 */
import { attachDebug } from '../engine/debug';
import type { Emit } from '../engine/inbox';
import type { EngineHost } from '../engine/mount';
import { attachPointer } from '../engine/pointer';

type FrameWindow = { __chromaglassFrame?: (ts?: number) => void };

export function pageHost(emit: Emit, hear: EngineHost['hear']): EngineHost {
  return {
    emit,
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

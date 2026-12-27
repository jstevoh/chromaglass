import { useLayoutEffect, useState, useSyncExternalStore } from 'react';
import type { GpuFailure } from '../gpu/device';
import { goRemote, isAndroidApp, openInChrome } from '../lib/appLink';
import * as crashLog from '../lib/crashLog';

/*
  Ref-counted mount flag for the mid-show "The GPU stopped" page so overlays
  rendered outside `plate-frame`'s stacking context (the desk's `DeskPlateHint`
  at z-25 and the phone's `play-hint` at z-30) hide while it is up instead of
  sitting on top of its lines and buttons (PLAN 55-20h). First-run `needs-webgpu`
  leaves this false because `deskreachDeck.mjs` checks the desk hint on machines
  without WebGPU.
*/
let gpuStoppedMounts = 0;
const stoppedListeners = new Set<() => void>();
const subscribeGpuStopped = (fn: () => void) => {
  stoppedListeners.add(fn);
  return () => { stoppedListeners.delete(fn); };
};
const readGpuStopped = () => gpuStoppedMounts > 0;
function noteGpuStopped(delta: 1 | -1): void {
  const before = gpuStoppedMounts > 0;
  gpuStoppedMounts = Math.max(0, gpuStoppedMounts + delta);
  if ((gpuStoppedMounts > 0) !== before) for (const fn of stoppedListeners) fn();
}
export function useGpuStopped(): boolean {
  return useSyncExternalStore(subscribeGpuStopped, readGpuStopped, () => false);
}

/**
 * The screen a machine that cannot draw the plate gets, in place of the plate.
 *
 * A browser without WebGPU gets a clear screen rather than a degraded show
 * (docs/webgpu-plan.md): what is missing, where it works, how to turn WebGPU
 * on, and how to use this device as a remote for a laptop running the show
 * instead (PLAN 49j / H9-01). There is no second renderer to fall back to any
 * more, so every dead end leads somewhere useful.
 *
 * Inside the Android app, Android's WebView has WebGPU on fewer phones than
 * Chrome does, so it keeps the direct Chrome / Laptop remote split (PLAN 12-ctl-3).
 *
 * `onRetry` is the visualizer's own: it resets the recovery counters it owns.
 *
 * Mid-show it is a different screen, because it is a different person (55-20).
 * A lost device is asked for again nine times over about two and a half minutes
 * (engine/start.ts, `RECOVERY_TRIES`), and when the ninth fails the plate
 * ends here. The first-run words were then read by a performer in front of a
 * room: "ChromaGlass needs WebGPU… It runs in Chrome or Edge on a desktop",
 * on the browser that had been drawing the show all night, with "Be the
 * laptop's remote" offered on the laptop itself. None of it was true of that
 * moment and none of it said what to do. What that person needs is what
 * happened, in their words, and the two things that can bring the picture
 * back: Try again, which asks for the GPU once more and leaves the show where
 * it stands, and Reload, which starts the app over with the set and the saved
 * looks still there (they are written to the browser's storage as they change).
 *
 * "Mid-show" is asked of the crash log, not passed in: has this load drawn a
 * frame (`crashLog.beats()`)? A browser that cannot draw the plate never has;
 * a show that lost its GPU always has, on the page's engine and the worker's
 * alike, since the worker's frames are counted on the page. A performer who
 * reloaded onto a GPU that is still away is mid-show too, and this load has
 * drawn nothing, so the log is asked about the load minutes before it as well
 * (`crashLog.priorLoadDrew()`, 55-20b). It is read once,
 * when the screen mounts, so the words do not change under the reader.
 */
export function NeedsWebGpu({ failure, onRetry }: { failure: GpuFailure['failure']; onRetry: () => void }) {
  const [helpOpen, setHelpOpen] = useState(false);
  const [midShow] = useState(() => crashLog.beats() > 0 || (failure !== 'no-webgpu' && crashLog.priorLoadDrew()));
  useLayoutEffect(() => {
    if (!midShow) return;
    noteGpuStopped(1);
    return () => noteGpuStopped(-1);
  }, [midShow]);
  if (midShow) {
    return (
      <div className="pointer-events-auto absolute inset-0 z-10 flex items-center justify-center overflow-y-auto bg-black p-5" data-testid="gpu-stopped" role="alert">
        <div className="max-w-sm text-center font-mono text-[12px] leading-relaxed text-white/75">
          <div className="mb-2 text-[15px] tracking-wide text-white">The GPU stopped</div>
          <div className="mb-3 text-white/60">The graphics card dropped out and has not come back by itself.</div>
          <p>Try again first: it keeps your place in the show. If that does not bring the picture back, reload. Your set and saved looks are kept either way.</p>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={onRetry}
              className="inline-flex min-h-8 pointer-coarse:min-h-11 items-center rounded-full bg-white px-4 text-[12px] font-semibold text-black transition-opacity hover:opacity-90"
              data-testid="gpu-retry"
            >
              Try again
            </button>
            {/* The page's own reload, nothing cleverer: a tab whose GPU process will not hand out
                a device is most often cured by starting the page again, and the set is in storage. */}
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex min-h-8 pointer-coarse:min-h-11 items-center rounded-full border border-white/25 px-3.5 text-[12px] font-medium text-white/90 transition-colors hover:bg-white/10"
              data-testid="gpu-reload"
            >
              Reload
            </button>
          </div>
        </div>
      </div>
    );
  }
  if (failure === 'no-webgpu' && isAndroidApp()) {
    return (
      <div className="pointer-events-auto absolute inset-0 flex items-center justify-center p-6" data-testid="app-no-webgpu">
        <div className="max-w-sm text-center font-mono text-[12px] leading-relaxed text-white/70">
          <div className="mb-3 text-[15px] tracking-wide text-white">This phone can't draw the plate in the app</div>
          <div className="mb-6 text-white/70">Android's web view has no WebGPU on this phone. Chrome often does, and the app can still be the remote for a show on your laptop.</div>
          <div className="flex flex-col gap-3">
            <button
              onClick={() => openInChrome()}
              className="min-h-12 rounded-full bg-white px-5 text-[13px] font-semibold text-black active:scale-[0.98]"
              data-testid="app-open-in-chrome"
            >
              Open the show in Chrome
            </button>
            <button
              onClick={goRemote}
              className="min-h-12 rounded-full border border-white/25 px-5 text-[13px] font-semibold text-white/90 active:scale-[0.98]"
              data-testid="app-no-webgpu-remote"
            >
              Be the laptop's remote
            </button>
          </div>
        </div>
      </div>
    );
  }
  return (
    <div className="pointer-events-auto absolute inset-0 flex items-center justify-center overflow-y-auto p-5" data-testid="needs-webgpu">
      <div className="max-w-md text-center font-mono text-[12px] leading-relaxed text-white/75">
        <div className="mb-2 text-[15px] tracking-wide text-white">ChromaGlass needs WebGPU</div>
        <div className="mb-3 text-white/60">
          {failure === 'no-webgpu' ? 'This browser has no WebGPU.'
            : failure === 'no-adapter' ? 'This browser has WebGPU but no GPU to give it.'
            : 'The GPU would not start.'}
        </div>
        <p>It runs in Chrome or Edge on a desktop, Chrome on a recent Android phone, Safari 26 on macOS and iOS, and Firefox on Windows.</p>
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
          {failure !== 'no-webgpu' && (
            /* A GPU that would not start a minute ago may start now — the
               driver finished resetting, the other tab closed — and asking
               again costs nothing next to a reload that loses the set. */
            <button
              type="button"
              onClick={onRetry}
              className="inline-flex min-h-8 pointer-coarse:min-h-11 items-center rounded-full bg-white px-4 text-[12px] font-semibold text-black transition-opacity hover:opacity-90"
              data-testid="gpu-retry"
            >
              Try again
            </button>
          )}
          <button
            type="button"
            onClick={goRemote}
            className="inline-flex min-h-8 pointer-coarse:min-h-11 items-center rounded-full border border-white/25 px-3.5 text-[12px] font-medium text-white/90 transition-colors hover:bg-white/10"
            data-testid="needs-webgpu-remote"
          >
            Be the laptop's remote
          </button>
          <button
            type="button"
            onClick={() => setHelpOpen((v) => !v)}
            aria-expanded={helpOpen}
            className="inline-flex min-h-8 pointer-coarse:min-h-11 items-center rounded-full border border-white/20 px-3.5 text-[12px] font-medium text-white/85 transition-colors hover:bg-white/10"
            data-testid="webgpu-help-toggle"
          >
            How to turn it on
          </button>
          <a
            href="https://chromaglass.art/help.html#webgpu"
            target="_blank"
            rel="noreferrer"
            className="inline-flex min-h-8 pointer-coarse:min-h-11 items-center rounded-full border border-white/15 px-3.5 text-[12px] font-medium text-white/85 underline underline-offset-2 transition-colors hover:bg-white/10"
            data-testid="webgpu-help-link"
          >
            Browser guide ↗
          </a>
        </div>
        {helpOpen && (
          <div className="mt-3 rounded-lg border border-white/15 bg-black/50 p-3 text-left text-[12px] leading-relaxed text-white/80" data-testid="webgpu-help">
            <p><strong className="text-white">Chrome / Edge:</strong> Open Settings → System and turn on <em>Use graphics acceleration when available</em>, then relaunch.</p>
            <p className="mt-1"><strong className="text-white">Safari:</strong> Update to macOS / iOS 26+, or turn on WebGPU under Develop → Feature Flags.</p>
            <p className="mt-1"><strong className="text-white">Firefox:</strong> Update to the current Windows release with hardware acceleration enabled.</p>
          </div>
        )}
      </div>
    </div>
  );
}

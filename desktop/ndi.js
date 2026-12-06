/**
 * NDI® Out in the main process (PLAN.md 13.3): the Show menu's switch, the
 * helper process it starts, and the port the show page sends frames on.
 *
 * NDI® is a registered trademark of Vizrt NDI AB (https://ndi.video/).
 *
 * The road a frame takes, and why each step is where it is:
 *
 *   1. The show page copies the plate as the frame that drew it ends
 *      (src/lib/ndiOut.ts): on WebGPU a render pass samples the frame into
 *      a texture no bigger than 1920 x 1080 and a copy puts it in a buffer
 *      that maps when the GPU gets there (`grabNdiFrame`, from the engine's
 *      draw; PLAN 13.3-9), so the readback never stalls the frame that asked
 *      for it. The WebGL engine's copy is the canvas's, in the frame task
 *      (lib/frameTaps.ts), through a VideoFrame's `copyTo`, whose readback
 *      holds that task: what WebGPU did until 13.3-9.
 *   2. The page posts the pixels on a MessagePort made here, whose other end
 *      is in the helper (desktop/ndiHelper.js). The frames do not pass
 *      through this process at all: the menu, the show server and the
 *      projector are not made to carry 250 MB a second.
 *   3. The helper hands each frame to libndi, which compresses it and sends it.
 *
 * Why not the Syphon PR's road (an offscreen window whose `paint` event hands
 * over an IOSurface, PR #723, the owner's pick of 2026-11-28 for Syphon):
 * measured there on the owner's Mac, Electron's offscreen window paints 4 to 13
 * times a second beside the show and its projector (the compositor is shared),
 * and a window opened from the show to reach its canvas paints not at all in
 * Electron 44. NDI wants bytes in memory in any case, so the road that reaches
 * them soonest is the plate's own copy, already made for the live stream and
 * the TV; Syphon can take the same tap when its window is mended.
 *
 * Pro only. `isPro()` is the menu's own test (main.js `isProTier`, the one
 * that gates OSC in and Link); switched on below Pro it stays off and says
 * why. A licence that lapses while sending stops it at the next menu rebuild.
 *
 * The state, for the menu, the page, the phone and the checks, is
 * `globalThis.__chromaglassNdi`: `on`, `loaded`, `serving`, `name`, `source`,
 * `receivers`, `sent`, `dropped`, `sendMs`, `width`, `height`, `fps`, `error`.
 */
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const HERE = dirname(fileURLToPath(import.meta.url));

export const NDI_LINK = 'https://ndi.video/';
export const NDI_TRADEMARK = 'NDI® is a registered trademark of Vizrt NDI AB';
export const NDI_PRO_ONLY = 'NDI Out is part of ChromaGlass Pro';

const blank = () => ({
  on: false, loaded: null, from: null, version: null, serving: false, name: null, source: null,
  receivers: 0, received: 0, sent: 0, dropped: 0, sendMs: 0, width: 0, height: 0, format: null, fps: 0, error: null,
});

/**
 * `utilityProcess` and `MessageChannelMain` from electron; `window()` the
 * show's BrowserWindow (or null); `isPro()`; `onChange(state)` after every
 * change (the menu rebuilds, the page is told).
 */
export function makeNdiOut({ utilityProcess, MessageChannelMain, window, isPro, onChange = () => {}, name = 'ChromaGlass' }) {
  let state = blank();
  let child = null;
  globalThis.__chromaglassNdi = state;

  const changed = (patch) => {
    state = { ...state, ...patch };
    globalThis.__chromaglassNdi = state;
    const w = window();
    if (w && !w.isDestroyed()) w.webContents.send('chromaglass:ndi-state', state);
    onChange(state);
  };

  /** A fresh port pair: one end to the helper, the other to the page. */
  function wirePage(kind) {
    const w = window();
    if (!child || !w || w.isDestroyed()) return;
    const { port1, port2 } = new MessageChannelMain();
    child.postMessage(kind === 'start' ? { type: 'start', name } : { type: 'port' }, [port1]);
    w.webContents.postMessage('chromaglass:ndi-port', { on: true }, [port2]);
  }

  function start() {
    if (child) return true;
    if (!isPro()) { changed({ on: false, error: NDI_PRO_ONLY }); return false; }
    const c = utilityProcess.fork(join(HERE, 'ndiHelper.js'), [], { serviceName: 'ChromaGlass NDI', stdio: 'pipe' });
    child = c;
    c.stdout?.on('data', () => {});
    c.stderr?.on('data', (d) => { process.stderr.write(`[ndi] ${d}`); });
    // Only the current helper speaks: one being stopped may still say a last word, or exit, after a new one starts.
    c.on('message', (m) => {
      if (child !== c || m?.type !== 'state') return;
      const { type: _t, ...rest } = m;
      changed({ ...rest, on: true });
    });
    c.on('exit', (code) => {
      if (child !== c) return;
      child = null;
      // A helper that ends without being asked is libndi's fault, not the show's: say so and stay off.
      changed({ ...blank(), loaded: state.loaded, from: state.from, version: state.version, error: `the NDI helper stopped (exit ${code}); switch NDI Out on again` });
    });
    changed({ ...blank(), on: true });
    wirePage('start');
    return true;
  }

  function stop() {
    const c = child;
    child = null;
    if (c) {
      // Asked to end, it closes NDI's sender and exits; one that does not is ended.
      try { c.postMessage({ type: 'stop' }); } catch { /* already gone */ }
      setTimeout(() => { try { c.kill(); } catch { /* gone */ } }, 1500).unref?.();
    }
    const w = window();
    if (w && !w.isDestroyed()) w.webContents.send('chromaglass:ndi-port-closed');
    changed({ on: false, serving: false, receivers: 0 });
  }

  return {
    state: () => state,
    /** On or off; returns null when done, or why not in words. */
    set(on) {
      if (on) return start() ? null : state.error;
      stop();
      return null;
    },
    /** The show page reloaded: give it a new port (the old one went with the page). */
    pageLoaded() { if (child) wirePage('port'); },
    /** The licence changed: below Pro, NDI Out stops. */
    tierChanged() { if (child && !isPro()) { stop(); changed({ error: NDI_PRO_ONLY }); } },
    quit() { const c = child; child = null; if (c) { try { c.kill(); } catch { /* gone */ } } },
  };
}

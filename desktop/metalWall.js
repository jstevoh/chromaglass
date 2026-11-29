/**
 * A wall drawn by Metal: the app's side of native/metal (PLAN 13.8a).
 *
 * What it is for. The solver and the plate are WGSL and stay WGSL (one engine
 * for the website, the phone and this app, and the spike of 2026-11-28 found
 * no speed in porting them: Chromium's WebGPU already is Metal underneath).
 * What the browser cannot give the wall is the rest of Metal: MetalFX, later
 * hardware ray tracing and the denoiser, and a present timed by the
 * projector's own display link. This is the road a frame takes out of the
 * browser to get them: a page renders offscreen into a shared texture, each
 * `paint` hands this file the IOSurface it was painted into, the add-on wraps
 * that in a Metal texture with no copy, and a native window on a screen
 * presents it, enlarged by MetalFX's spatial scaler, on that screen's vsync.
 *
 * What takes the road today: a page this file opens itself (`open`), which is
 * what `npm run desktop`'s Metal wall line does. What does not, yet, is the
 * one page the road was built for, the projector's, and so there is no item
 * in the Show menu. The reason is worth the space, because the first cut of
 * this file shipped the item and GitHub's Mac presented 0 frames of 0.
 *
 * The projector's page has to be the window the show opens with `window.open`
 * (`useCastSession`): it draws from its opener's canvas, in its opener's
 * process (`CastDisplay`'s mirror). Electron lets `setWindowOpenHandler` make
 * such a window offscreen, and then it never paints. Read in Electron's
 * source at v44.10.0 and at main (shell/browser/api/electron_api_web_contents.cc,
 * `MaybeOverrideCreateParamsForNewWindow`), and measured on the owner's Mac
 * the same day:
 *
 *   - the child's offscreen view is built from the *opener's* settings, so
 *     `useSharedTexture` and `deviceScaleFactor` asked for the child are
 *     dropped (a paint would carry a bitmap, never a texture);
 *   - and that view is never told which contents it belongs to
 *     (`SetWebContents` is called only for a window the main process makes),
 *     so it is never given a size. The page ran its animation frames at 60 Hz
 *     with `innerWidth` 0 and a 0 by 0 `screen`, and no `paint` came in 12 s,
 *     nor after `setContentSize`, `startPainting`, `invalidate` or a show.
 *
 * A window the main process makes has neither fault: 1280x720 arrived as
 * textures and left as 1920x1080 through MetalFX in 2.2 ms of GPU a frame (M4).
 * But such a window is another process with no opener, and a frame does not
 * cross: a `VideoFrame` posted over a port arrives as `messageerror` (333 of
 * 333). One arrangement is left in Electron, and a harness on the owner's Mac
 * says it holds (PLAN 13.8h): the wall's window made first, by the app, and
 * the show opened *from* it, so the two share a process; the show's
 * `window.open` by name then lands in the wall's window, gives it an opener,
 * and its paints carried 240 textures in 4 s while it mirrored the show's
 * canvas. It is not built: it changes how the app starts, and the owner chose
 * the native Mac app as the projector's road to Metal (PLAN 13.8f).
 *
 * Releasing textures. Chromium reuses a surface as soon as `texture.release()`
 * is called, and the GPU reads it a moment after `present` returns. So each
 * texture is held until the add-on's `busy()` no longer lists its frame.
 */
import { BrowserWindow, screen } from 'electron';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));

/*
  The share of the wall's pixels the page renders, each way. Two thirds is
  MetalFX's 1.5× upscale: 44% of the pixels. Chosen as the step games call
  "quality", the largest saving at which the spatial scaler's picture is not
  told from native at a wall's viewing distance; what it looks like on a real
  projector is the owner's to judge (docs/judging.md). Held to 0.5–1: under a
  half the scaler invents more than it keeps.
*/
export const METAL_SHARE = 2 / 3;
const MIN_SHARE = 0.5;

/** More textures than this held at once means the add-on stopped answering: let them go rather than starve Chromium's pool. */
const MAX_HELD = 8;

function loadAddon() {
  if (process.platform !== 'darwin') return null;
  // Packed, a .node cannot be loaded from inside the archive: electron-builder unpacks it beside (asarUnpack).
  const built = join(HERE, 'native', 'metal', 'build', 'metalwall.node');
  const unpacked = built.replace('app.asar', 'app.asar.unpacked');
  const at = existsSync(unpacked) ? unpacked : built;
  if (!existsSync(at)) return null;
  try { return createRequire(import.meta.url)(at); } catch { return null; }
}

export function createMetalWall() {
  const addon = loadAddon();
  const supported = addon?.supported?.() ?? null;
  const why = !addon ? 'this build has no Metal add-on' : !supported?.metal ? 'this Mac has no Metal device' : !supported.displayLink ? 'it needs macOS 14 or later' : null;
  /** wall id → the wall and the hidden window that feeds it. */
  const live = new Map();
  const report = { available: !why, why, supported, walls: [] };
  /** `reset` starts the add-on's counts again after this read, so a check reads one stretch of time. */
  const state = (reset = false) => {
    report.walls = [...live.values()].map((w) => ({ id: w.id, display: w.displayId, share: w.share, held: w.held.size, released: w.released, forcedReleases: w.forced, paints: w.paints, refusedFrames: w.refused, pixels: w.pixels, ...(addon.state(w.id, reset === true) ?? {}) }));
    if (reset === true) for (const w of live.values()) { w.released = 0; w.forced = 0; w.paints = 0; w.refused = 0; }
    return report;
  };

  function close(id) {
    const wall = live.get(id);
    if (!wall) return false;
    live.delete(id);
    for (const t of wall.held.values()) { try { t.release(); } catch { /* gone with its window */ } }
    wall.held.clear();
    try { addon.close(wall.id); } catch { /* already closed */ }
    if (!wall.source.isDestroyed()) wall.source.destroy();
    return true;
  }

  /**
   * Open a wall on `display` (the primary one unless given) showing `url`,
   * rendered at `share` of the wall's pixels each way. `windowed`
   * (`{ width, height }`, in points) makes the wall a titled window of that
   * size instead of the whole screen, for a check on a Mac somebody is using.
   * Answers the wall's number, or 0 where the wall cannot be had.
   */
  function open({ url, display = screen.getPrimaryDisplay(), share = METAL_SHARE, windowed = null, mode = 'metalfx' }) {
    if (why) return 0;
    const kept = Math.min(1, Math.max(MIN_SHARE, Number(share) || METAL_SHARE));
    const id = addon.open({ displayId: display.id, mode: mode === 'bilinear' ? 'bilinear' : 'metalfx', ...(windowed ? { windowed: { x: 40, y: 60, ...windowed } } : {}) });
    if (!id) return 0;
    const points = windowed ?? { width: display.bounds.width, height: display.bounds.height };
    /*
      The page lays out at the wall's size in points and renders at the
      screen's scale times the share: it sees a smaller `devicePixelRatio` and
      nothing else. Never shown: the wall is the native window.
    */
    const source = new BrowserWindow({
      ...points, show: false, frame: false, useContentSize: true, backgroundColor: '#000000',
      webPreferences: { offscreen: { useSharedTexture: true, deviceScaleFactor: display.scaleFactor * kept }, backgroundThrottling: false },
    });
    const wall = { id, displayId: display.id, share: kept, source, held: new Map(), released: 0, forced: 0, paints: 0, refused: 0, pixels: null };
    live.set(id, wall);
    source.webContents.setFrameRate(Math.min(240, Math.max(1, Math.round(display.displayFrequency || 60))));
    source.webContents.on('paint', (event) => {
      const texture = event.texture;
      if (!texture) return;
      wall.paints++;
      const info = texture.textureInfo;
      const seq = addon.present(wall.id, info.handle?.ioSurface, info.visibleRect?.width ?? 0, info.visibleRect?.height ?? 0);
      if (seq) {
        wall.held.set(seq, texture);
        wall.pixels = `${info.codedSize?.width}x${info.codedSize?.height} ${info.pixelFormat}`;
      } else {
        wall.refused++;
        texture.release();
      }
      const busy = new Set(addon.busy(wall.id));
      for (const [n, t] of wall.held) {
        if (busy.has(n) && wall.held.size <= MAX_HELD) continue;
        // Let go while the add-on still lists it: the one release that can tear a frame, so it is counted apart.
        if (busy.has(n)) wall.forced++;
        t.release();
        wall.held.delete(n);
        wall.released++;
      }
    });
    source.on('closed', () => close(id));
    void source.loadURL(url).catch(() => close(id));
    return id;
  }

  const wall = {
    available: () => !why,
    why: () => why,
    open,
    close,
    state,
    /** Whether the add-on itself still has this wall: `close` forgetting it here is not the native window gone. */
    native: (id) => addon?.state(id, false) !== undefined,
    /** The picture as the first wall last drew it (`null` on the asking call), and its scaler, for the check. */
    snapshot: () => { const first = [...live.values()][0]; return first ? addon.snapshot(first.id) : null; },
    mode: (mode) => { const first = [...live.values()][0]; return first ? addon.mode(first.id, mode) : false; },
    closeAll() { for (const id of [...live.keys()]) close(id); },
  };
  // For scripts/desktop-metal.mjs, as the other outputs leave their state on globalThis for theirs.
  globalThis.__chromaglassMetalWall = wall;
  return wall;
}

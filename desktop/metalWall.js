/**
 * The projector drawn by Metal: the app's side of desktop/native/metal (PLAN 13.8a).
 *
 * What it is for. The solver and the plate are WGSL and stay WGSL (one engine
 * for the website, the phone and this app, and the spike of 2026-11-28 found
 * no speed in porting them: Chromium's WebGPU already is Metal underneath).
 * What the browser cannot give the wall is the rest of Metal: MetalFX, later
 * hardware ray tracing and the denoiser, and a present timed by the
 * projector's own display link. This is the road a frame takes out of the
 * browser to get them, and its first use is the plainest: the show renders
 * fewer pixels and MetalFX's spatial scaler makes the projector's own from
 * them, which is where a Mac whose frame is bound by its pixels gets time back.
 *
 * How, without changing a line of the page. The projector's window is the one
 * the show opens with `window.open` (`useCastSession`), a page that mirrors
 * the show's canvas and tells the show how many pixels its screen has
 * (`CastDisplay`: `innerWidth × devicePixelRatio`). With the Metal wall on,
 * main.js gives that same window two different options: it renders offscreen
 * into a shared texture, and its device scale factor is the screen's times
 * `share`. The page lays out exactly as before, sees a smaller
 * `devicePixelRatio`, and so asks the show for fewer pixels by the very
 * message it always sent. Nothing in src/ knows. Each `paint` then hands this
 * file an IOSurface, the add-on wraps it in a Metal texture with no copy, and
 * a native window on the projector's screen presents it, scaled, on that
 * screen's vsync. The window Electron made is never shown.
 *
 * What the page's window still does, hidden: it is still the projector window
 * to everything that counts windows (the updater's "the show is on the
 * projector", the close-with-the-show rule, `projectorsOf`), it still asks the
 * show for a frame each refresh (its `requestAnimationFrame` runs at the rate
 * set here, the projector's), and closing it closes the wall. What it must not
 * be asked to do is go full screen: a hidden window entering a full-screen
 * Space is a blank Space on the projector. main.js's `fillProjector` asks
 * `covers()` first.
 *
 * Off unless switched on (Show → Projector Through Metal), and only where the
 * add-on loaded and the Mac has a display link for Metal layers (macOS 14).
 * Anywhere else, and whenever the native window cannot be made, the projector
 * is the browser's window as it has always been: `begin` answers null and
 * main.js carries on without it. Switching it takes effect the next time the
 * projector window opens, because a window cannot change how it renders once
 * it exists.
 *
 * Releasing textures. Chromium reuses a surface as soon as `texture.release()`
 * is called, and the GPU reads it a moment after `present` returns. So each
 * texture is held until the add-on's `busy()` no longer lists its frame.
 */
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));

/*
  The share of the projector's pixels the show renders, each way. Two thirds
  is MetalFX's 1.5× upscale: 44% of the pixels. Chosen as the step games call
  "quality", the largest saving at which the spatial scaler's picture is not
  told from native at a wall's viewing distance; what it looks like on a real
  projector is the owner's to judge (docs/judging.md). `CHROMAGLASS_METAL_SHARE`
  sets another for a bench, held to 0.5–1: under a half the scaler invents more
  than it keeps.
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

function shareAsked() {
  const asked = Number(process.env.CHROMAGLASS_METAL_SHARE);
  return Number.isFinite(asked) && asked > 0 ? Math.min(1, Math.max(MIN_SHARE, asked)) : METAL_SHARE;
}

/** `960x540` → a windowed wall of that size, for the check and the bench on a Mac with one screen. */
function windowedAsked() {
  const m = /^(\d+)x(\d+)$/.exec(process.env.CHROMAGLASS_METAL_WINDOWED ?? '');
  return m ? { width: Number(m[1]), height: Number(m[2]) } : null;
}

export function createMetalWall({ readShowFile, writeShowFile, onChange }) {
  const addon = loadAddon();
  const supported = addon?.supported?.() ?? null;
  const why = !addon ? 'this build has no Metal add-on' : !supported?.metal ? 'this Mac has no Metal device' : !supported.displayLink ? 'it needs macOS 14 or later' : null;
  let wanted = process.env.CHROMAGLASS_METAL_WALL === '1' || (process.env.CHROMAGLASS_METAL_WALL !== '0' && (() => { try { return readShowFile().metalWall === true; } catch { return false; } })());
  /** The walls begun and not yet given their window, oldest first: `begin` and `attach` are two events of one `window.open`. */
  const begun = [];
  /** webContents id → the wall it feeds. */
  const live = new Map();
  const report = { available: !why, why, supported, wanted, share: shareAsked(), walls: [] };
  /** `reset` starts the add-on's counts again after this read, so a check or a bench reads one stretch of time. */
  const refresh = (reset = false) => {
    report.wanted = wanted;
    report.walls = [...live.values()].map((w) => ({ id: w.id, display: w.displayId, held: w.held.size, released: w.released, paints: w.paints, refusedFrames: w.refused, pixels: w.pixels, ...(addon.state(w.id, reset === true) ?? {}) }));
    return report;
  };
  // For scripts/desktop-metal.mjs, as the other outputs leave their state on globalThis for theirs.
  globalThis.__chromaglassMetalWallState = refresh;
  globalThis.__chromaglassMetalWallSnapshot = () => { const wall = [...live.values()][0]; return wall ? addon.snapshot(wall.id) : null; };
  globalThis.__chromaglassMetalWallMode = (mode) => { const wall = [...live.values()][0]; return wall ? addon.mode(wall.id, mode) : false; };

  function close(wall) {
    for (const t of wall.held.values()) { try { t.release(); } catch { /* gone with its window */ } }
    wall.held.clear();
    try { addon.close(wall.id); } catch { /* already closed */ }
  }

  return {
    available: () => !why,
    why: () => why,
    wanted: () => wanted,
    set(on) {
      wanted = Boolean(on) && !why;
      writeShowFile({ metalWall: wanted });
      refresh();
      onChange?.();
    },
    /**
     * Called when the show asks for its projector window on `display`. Opens
     * the native wall there and answers what makes the page's window its
     * source (`window`, options over the projector's own, and `offscreen`,
     * for its webPreferences), or null to leave the window the browser's.
     */
    begin(display) {
      if (why || !wanted) return null;
      const share = shareAsked();
      const windowed = windowedAsked();
      const id = addon.open({ displayId: display.id, mode: process.env.CHROMAGLASS_METAL_MODE === 'bilinear' ? 'bilinear' : 'metalfx', ...(windowed ? { windowed: { x: 40, y: 60, ...windowed } } : {}) });
      if (!id) return null;
      const wall = { id, displayId: display.id, held: new Map(), released: 0, paints: 0, refused: 0, pixels: null, hz: Math.min(240, Math.max(1, Math.round(display.displayFrequency || 60))) };
      begun.push(wall);
      // A window.open that never made its window would leave a black wall up for good.
      setTimeout(() => { const i = begun.indexOf(wall); if (i >= 0) { begun.splice(i, 1); close(wall); } }, 10_000).unref?.();
      const size = windowed ?? { width: display.bounds.width, height: display.bounds.height };
      return {
        window: { ...size, show: false, useContentSize: true },
        offscreen: { useSharedTexture: true, deviceScaleFactor: display.scaleFactor * share },
      };
    },
    /** Called with the window `begin`'s options made: its paints become the wall's frames. */
    attach(child) {
      const wall = begun.shift();
      if (!wall) return false;
      const contents = child.webContents;
      if (!contents.isOffscreen()) { close(wall); return false; }
      live.set(contents.id, wall);
      contents.setFrameRate(wall.hz);
      contents.on('paint', (event) => {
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
          t.release();
          wall.held.delete(n);
          wall.released++;
        }
      });
      child.on('closed', () => { live.delete(contents.id); close(wall); refresh(); });
      refresh();
      return true;
    },
    /** Whether this window is a wall's hidden source: main.js's full-screen calls leave those alone. */
    covers: (win) => !win.isDestroyed() && live.has(win.webContents.id),
    state: refresh,
    closeAll() { for (const wall of [...live.values(), ...begun.splice(0)]) close(wall); live.clear(); },
  };
}

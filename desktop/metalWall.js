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
 * main.js gives that same window different options: it is never shown, it
 * renders offscreen, and it is `share` of the screen's pixels across and down.
 * An offscreen page's `screen` is its own view and its `devicePixelRatio` is
 * 1, so the page finds itself filling a smaller screen and asks the show for
 * fewer pixels by the very message it always sent. Nothing in src/ knows. Each
 * `paint` then hands this file the frame, the add-on copies it into a surface
 * Metal can read, and a native window on the projector's screen presents it,
 * scaled, on that screen's vsync.
 *
 * Why the frame comes as bytes and not as a texture. Electron can hand an
 * offscreen window's frames over as shared textures with no copy, and that is
 * what this was first written for. It cannot be had for this window. A window
 * a page opens gets its offscreen view from its *opener's* settings
 * (`MaybeOverrideCreateParamsForNewWindow`), so `useSharedTexture` and
 * `deviceScaleFactor` asked for the child are dropped: its paints carry a
 * bitmap at scale 1 and never a texture. On GitHub's Mac the first cut
 * presented 0 frames of 0 for that reason. And the projector's page has to be
 * that window, because it draws from its opener's canvas, in the opener's
 * process. So today the frame is read back by Chromium and copied once more
 * into the wall's surface; `npm run metalbench` prints what that costs beside
 * what the smaller frame saves. The library keeps the no-copy door
 * (`pushSurface:`) for a host that has a surface to give.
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
    report.walls = [...live.values()].map((w) => ({ id: w.id, display: w.displayId, paints: w.paints, refusedFrames: w.refused, pixels: w.pixels, ...(addon.state(w.id, reset === true) ?? {}) }));
    return report;
  };
  // For scripts/desktop-metal.mjs, as the other outputs leave their state on globalThis for theirs.
  globalThis.__chromaglassMetalWallState = refresh;
  globalThis.__chromaglassMetalWallSnapshot = () => { const wall = [...live.values()][0]; return wall ? addon.snapshot(wall.id) : null; };
  globalThis.__chromaglassMetalWallMode = (mode) => { const wall = [...live.values()][0]; return wall ? addon.mode(wall.id, mode) : false; };

  function close(wall) {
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
      const wall = { id, displayId: display.id, paints: 0, refused: 0, pixels: null, hz: Math.min(240, Math.max(1, Math.round(display.displayFrequency || 60))) };
      begun.push(wall);
      // A window.open that never made its window would leave a black wall up for good.
      setTimeout(() => { const i = begun.indexOf(wall); if (i >= 0) { begun.splice(i, 1); close(wall); } }, 10_000).unref?.();
      /*
        The source window's size is the wall's pixels times the share, in the
        offscreen view's own units, which are pixels (its scale is 1 whatever
        is asked, see the head). On a laptop's own screen that is wider than
        the screen in points, hence `enableLargerThanScreen`; a frame would
        take its title bar out of the picture, hence none.
      */
      const points = windowed ?? { width: display.bounds.width, height: display.bounds.height };
      const size = { width: Math.max(2, Math.round(points.width * display.scaleFactor * share)), height: Math.max(2, Math.round(points.height * display.scaleFactor * share)) };
      return {
        window: { ...size, show: false, frame: false, useContentSize: true, enableLargerThanScreen: true },
        offscreen: true,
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
      contents.on('paint', (_event, _dirty, image) => {
        const { width, height } = image.getSize();
        if (!width || !height) return;
        wall.paints++;
        // One copy here (`toBitmap`), one in the add-on into the wall's surface: see the head for why not none.
        const seq = addon.present(wall.id, image.toBitmap(), width, height);
        if (seq) wall.pixels = `${width}x${height}`;
        else wall.refused++;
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

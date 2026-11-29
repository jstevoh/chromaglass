/**
 * The Mac app's Metal wall line in `npm run desktop` (PLAN 13.8a), and its
 * bench (`npm run metalbench`).
 *
 * What is under test is a road, end to end, in the app as it ships: Show →
 * Projector Through Metal ticked; the projector's page, the very page the
 * browser's projector window shows, rendered offscreen and never shown; each
 * of its frames handed to the add-on; MetalFX enlarging it;
 * a native window presenting it on its screen's vsync
 * (desktop/metalWall.js, native/metal/CGMetalWall.mm). The line:
 *
 *   - the Show menu has `metal-wall`, enabled, unticked at a first start;
 *   - ticked (the item is clicked, so its handler is what runs), and the
 *     projector opened the way a plugged-in projector opens it, there is one
 *     projector window, hidden, offscreen and not in full screen, and one wall;
 *   - the wall presents at least `MIN_FPS` frames a second for three seconds,
 *     from fewer pixels than it shows, and the very share that was asked
 *     for (the page was given a smaller window, found it filled its screen,
 *     and asked the show for that many by its own message), through MetalFX
 *     where the Mac has it. Where it has not, the wall's
 *     bilinear fallback is what ran, and the line says which;
 *   - the picture on the wall is the page's, the right way up: a red mark
 *     this check lays over the page's top left corner is red in the wall's
 *     top left and nowhere in its bottom right, and the rest is lit (of 64
 *     points, one brighter than 8: a frame read after it was presented reads
 *     black, the trap lib/frameTaps.ts exists for);
 *   - every frame the page painted was taken: none refused by the add-on,
 *     and none turned away because the wall's four surfaces were all busy;
 *   - the show still says the wall fills its screen (no title-bar chip on the
 *     laptop), and the wall's page has no click hint;
 *   - the projector window closed, the wall is gone.
 *
 * MIN_FPS, as the NDI line has it: the owner's Mac is held to 25 presents a
 * second (the show's own rate is the governor's business, `npm run ladder`);
 * GitHub's Mac is a VM with a paravirtual GPU, where the road only has to
 * work, at 3 a second.
 *
 * The wall is windowed here (`CHROMAGLASS_METAL_WINDOWED`): a check must not
 * take the whole screen of a Mac somebody is using, and the windowed wall is
 * the same code with a title bar. A second screen is a stand-in, as in
 * desktop.mjs: an init script adds one to what `getScreenDetails` returns.
 *
 * Skipped off a Mac. On a Mac a build without the add-on is red: the build is
 * what should have carried it.
 */
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const MIN_FPS = Number(process.env.CHROMAGLASS_METAL_MIN_FPS || (process.env.GITHUB_ACTIONS ? 3 : 25));
const WALL = { width: 960, height: 540 };

/** A second screen for a Mac with one, so the page opens its projector window (desktop.mjs's stand-in). */
export function standInScreen() {
  const real = window.getScreenDetails?.bind(window);
  if (!real) return;
  window.getScreenDetails = async () => {
    const d = await real();
    if (d.screens.length > 1) return d;
    const here = d.currentScreen;
    const wall = {
      label: 'Projector (stand-in)', isInternal: false, isPrimary: false,
      left: here.left + here.width, top: here.top, width: 1920, height: 1080,
      availLeft: here.left + here.width, availTop: here.top, availWidth: 1920, availHeight: 1080,
    };
    return { screens: [...d.screens, wall], currentScreen: here, onscreenschange: null, addEventListener() {}, removeEventListener() {} };
  };
}

/** The app's own account of its walls (desktop/metalWall.js `state`), fresh. */
export const wallState = (electronApp) => electronApp.evaluate(() => {
  const s = globalThis.__chromaglassMetalWallState?.() ?? null;
  return s ? JSON.parse(JSON.stringify(s)) : null;
}).catch(() => null);

/** The wall's picture as last drawn: asked, then read once a later frame has been drawn. BGRA. */
export async function wallPicture(electronApp, sleep) {
  for (let i = 0; i < 100; i++) {
    const s = await electronApp.evaluate(() => {
      const p = globalThis.__chromaglassMetalWallSnapshot?.();
      return p ? { width: p.width, height: p.height, data: p.data.toString('base64') } : null;
    }).catch(() => null);
    if (s) return { width: s.width, height: s.height, data: Buffer.from(s.data, 'base64') };
    await sleep(50);
  }
  return null;
}

/** Open the app in a profile of its own with the wall windowed; the caller closes it. */
export async function openWithWall({ electron, app, env, freePort, extra = {} }) {
  const dir = mkdtempSync(join(tmpdir(), 'chromaglass-desktop-metal-'));
  const e = { ...env, PORT: String(await freePort('tcp')), OSC_PORT: '0', CHROMAGLASS_USER_DATA: dir, CHROMAGLASS_METAL_WINDOWED: `${WALL.width}x${WALL.height}`, ...extra };
  delete e.CHROMAGLASS_UPDATE_FEED;
  const electronApp = await electron.launch({ executablePath: app.executablePath, args: [...app.args, ...(process.platform === 'linux' ? ['--no-sandbox'] : [])], env: e, timeout: 60_000 });
  const page = await electronApp.firstWindow({ timeout: 60_000 });
  await page.waitForSelector('#liquid-canvas', { state: 'attached', timeout: 60_000 }).catch(() => null);
  return { electronApp, page, dir, close: async () => { await electronApp.close().catch(() => {}); rmSync(dir, { recursive: true, force: true }); } };
}

/** With the stand-in screen in, reload the show and wait for its projector window. */
export async function openProjector({ electronApp, page, sleep }) {
  await page.context().addInitScript(standInScreen);
  await page.reload({ waitUntil: 'load' });
  for (let i = 0; i < 150; i++) {
    await sleep(100);
    const cast = await electronApp.evaluate(({ BrowserWindow }) => {
      const w = BrowserWindow.getAllWindows().find((x) => /[?&]cast=/.test(x.webContents.getURL()));
      return w ? { id: w.id, visible: w.isVisible(), full: w.isFullScreen(), offscreen: w.webContents.isOffscreen() } : null;
    }).catch(() => null);
    if (cast) return cast;
  }
  return null;
}

export async function metalLine({ electron, app, env, freePort, check, skip, sleep }) {
  const name = `Metal wall: Show → Projector Through Metal draws the projector's page in a native Metal window, enlarged from fewer pixels, at least ${MIN_FPS} frames a second, the right way up`;
  if (process.platform !== 'darwin') { skip(name, `the Metal wall is the Mac app's; this is ${process.platform}`); return; }
  const run = await openWithWall({ electron, app, env, freePort });
  let ok = false, detail = '';
  try {
    const { electronApp, page } = run;
    const item = () => electronApp.evaluate(({ Menu }) => {
      const i = Menu.getApplicationMenu()?.getMenuItemById('metal-wall');
      return i ? { enabled: i.enabled, checked: i.checked, label: i.label } : null;
    }).catch(() => null);
    const before = await item();
    const start = await wallState(electronApp);
    if (!before) {
      detail = 'no metal-wall item in the Show menu';
    } else if (!before.enabled || !start?.available) {
      detail = `the item is greyed: ${before.label} (the app says: ${start?.why ?? 'nothing'})`;
    } else {
      await electronApp.evaluate(({ Menu }) => { Menu.getApplicationMenu().getMenuItemById('metal-wall').click(); });
      const ticked = await item();
      const cast = await openProjector({ electronApp, page, sleep });
      // The first frames: the page has to load, mirror and paint before the wall has anything.
      let s = await wallState(electronApp);
      for (let i = 0; i < 150 && !((s?.walls?.[0]?.presented ?? 0) > 0); i++) { await sleep(100); s = await wallState(electronApp); }
      // A mark only the page's own compositor can have put on the wall, in one corner only.
      if (cast) {
        await electronApp.evaluate(async ({ BrowserWindow }, id) => {
          await BrowserWindow.fromId(id)?.webContents.executeJavaScript("(() => { const m = document.createElement('div'); m.id = 'cg-metal-mark'; m.style.cssText = 'position:fixed;left:0;top:0;width:12vw;height:12vh;background:#ff0000;z-index:2147483647'; document.body.appendChild(m); })()");
        }, cast.id).catch(() => {});
      }
      await sleep(500);
      await electronApp.evaluate(() => globalThis.__chromaglassMetalWallState?.(true)).catch(() => {});
      await sleep(3000);
      const after = await wallState(electronApp);
      const wall = after?.walls?.[0] ?? null;
      const fps = (wall?.presented ?? 0) / 3;
      const picture = await wallPicture(electronApp, sleep);
      const at = (fx, fy) => { const x = Math.min(picture.width - 1, Math.floor(fx * picture.width)), y = Math.min(picture.height - 1, Math.floor(fy * picture.height)), i = (y * picture.width + x) * 4; return [picture.data[i + 2], picture.data[i + 1], picture.data[i]]; };
      const red = (p) => p[0] > 200 && p[1] < 60 && p[2] < 60;
      const marked = !!picture && red(at(0.03, 0.03)) && red(at(0.09, 0.09));
      const elsewhere = !!picture && ![[0.97, 0.97], [0.91, 0.91], [0.97, 0.03], [0.03, 0.97]].some(([x, y]) => red(at(x, y)));
      let lit = false;
      if (picture) for (let i = 0; i < 64 && !lit; i++) { const p = at(((i % 8) + 0.5) / 8, (Math.floor(i / 8) + 0.5) / 8); if (i !== 0 && (p[0] > 8 || p[1] > 8 || p[2] > 8)) lit = true; }
      const wants = start.supported?.metalfx ? 'metalfx' : 'bilinear';
      const enlarged = !!wall && wall.inWidth > 0 && wall.inWidth < wall.outWidth && wall.inHeight < wall.outHeight;
      // The share asked for is the share rendered: a window clamped to its screen, or a scale the page did not get, shows here.
      const share = start.share ?? 0;
      const shared = !!wall && Math.abs(wall.inWidth - wall.outWidth * share) <= 2 && Math.abs(wall.inHeight - wall.outHeight * share) <= 2;
      const chip = await page.locator('[data-testid=projector-fill]').count().catch(() => -1);
      const hint = cast ? await electronApp.evaluate(({ BrowserWindow }, id) => BrowserWindow.fromId(id)?.webContents.executeJavaScript("!!document.querySelector('[data-testid=cast-hint]')"), cast.id).catch(() => null) : null;
      // Closed as the show closes it, the wall goes with it.
      if (cast) await electronApp.evaluate(({ BrowserWindow }, id) => { BrowserWindow.fromId(id)?.destroy(); }, cast.id).catch(() => {});
      let gone = await wallState(electronApp);
      for (let i = 0; i < 30 && (gone?.walls?.length ?? 0) > 0; i++) { await sleep(100); gone = await wallState(electronApp); }
      ok = before.checked === false && ticked?.checked === true
        && !!cast && cast.offscreen && !cast.visible && !cast.full && after?.walls?.length === 1
        && fps >= MIN_FPS && enlarged && shared && wall.scaler === wants
        && marked && elsewhere && lit
        && wall.paints > 0 && wall.refusedFrames === 0 && wall.poolFull === 0
        && chip === 0 && hint === false
        && gone?.walls?.length === 0;
      detail = `unticked at start ${before.checked === false}, ticked by the click ${ticked?.checked}; `
        + (cast ? `the projector window offscreen ${cast.offscreen}, shown ${cast.visible}, full screen ${cast.full}; ` : 'no projector window opened; ')
        + (wall ? `${after.walls.length} wall: ${wall.presented} presents in 3 s (${fps.toFixed(1)}/s) of ${wall.received} frames, ${wall.repeats} refreshes with no new frame, ${wall.dropped} replaced unseen; `
          + `${wall.inWidth}x${wall.inHeight} (${wall.pixels}) to ${wall.outWidth}x${wall.outHeight} by ${wall.scaler} (this Mac ${start.supported?.metalfx ? 'has' : 'has no'} MetalFX${wall.refused ? ', and refused this size' : ''}), ${wall.gpuMsMean?.toFixed(2)} ms of GPU a frame, ${wall.latencyMsMean?.toFixed(1)} ms from paint to its refresh; `
          + `${(share * 100).toFixed(0)}% asked each way, ${shared ? 'kept' : 'not kept'}; ${wall.paints} paints, ${wall.refusedFrames} refused, ${wall.poolFull} with no surface free; ` : 'no wall; ')
        + (picture ? `picture ${picture.width}x${picture.height}: the mark in its top left ${marked}, in no other corner ${elsewhere}, ${lit ? 'lit' : 'black'}; ` : 'no picture from the wall; ')
        + `title-bar chip on the laptop ${chip > 0}, click hint on the wall ${hint}; after the projector closed ${gone?.walls?.length ?? '?'} wall(s)`;
    }
  } catch (err) {
    detail = `threw: ${String(err?.message ?? err).split('\n')[0]}`;
  } finally {
    await run.close();
  }
  check(name, ok, detail);
}

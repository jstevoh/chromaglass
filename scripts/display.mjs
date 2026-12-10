/**
 * Which display a measuring run's plate was on, and putting it there
 * (PLAN 47p-7c-2q).
 *
 * `npm run framecost` and `npm run jitter` both opened their pages in a
 * 1440×900 viewport at one pixel to the point, wherever the browser happened
 * to put its window. On the Air that was close to the show; on the owner's
 * new Mac it is not: its own panel is a 3024×1964 Retina at two pixels to the
 * point, 120 Hz ProMotion and HDR, so the app draws a quarter of the pixels
 * the show draws there and its canvas is never the half-float HDR one
 * (`chromaglassDebug().webgpu.screen`, PLAN 52-3). And a show plays on a
 * projector, a second display at 60 Hz and 4K, which no run had reached. Every
 * baseline taken on that Mac so far (47p-7c-2n, 2r) named neither the
 * display nor its scale, so a row could not say what it measured.
 *
 * Two things here, used by both runs:
 *
 *   --display native   the page at the screen's own scale: no viewport
 *                      emulation (Playwright's `viewport: null`), the window
 *                      fullscreen, so devicePixelRatio, the canvas's pixels,
 *                      `(dynamic-range: high)` and the refresh are the
 *                      screen's. Without it the old 1440×900 one-pixel page,
 *                      so a new row on the old setting compares with the old
 *                      rows.
 *   --screen <which>   the window on that screen before the app loads:
 *                      `internal` (the laptop's panel), `external` (the first
 *                      screen that is not built in: the projector), or words
 *                      from its label ("NEBULA"). Implies --display native.
 *
 * Why the window is placed before the app loads and not after: the stage
 * picks its canvas format once, from the screen it opens on
 * (`src/gpu/stage.ts`), and a window moved afterwards keeps that choice. A
 * blank page on the app's own origin is served first, so the window-
 * management permission granted to that origin covers it, the screen list is
 * read there and the window moved, and the app then loads in the same window.
 *
 * And every row names its display: the label the browser gives the screen,
 * built in or not, its size in points and in pixels, its scale, the refresh
 * measured off the page's own requestAnimationFrame stamps (the number the
 * screen's settings show can differ: ProMotion idles low, a projector may
 * take 59.94), whether the screen reports HDR and P3, the plate canvas's
 * backing pixels, and whether the app's canvas really is HDR this frame
 * (format and `now`). On a Mac, beside it, what macOS lists for every
 * attached display (`system_profiler SPDisplaysDataType`), so the projector's
 * own mode (resolution, refresh, HDR on or off in System Settings) is on the
 * record whatever the browser makes of it.
 *
 * The sums (the refresh from stamps, the screen picked, the name, macOS's
 * list) are pure and have known answers in `scripts/displaytest.mjs`
 * (`npm run displayname`).
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { launchChromiumContext } from './chromium.mjs';

/** The old harness page: every row before 47p-7c-2q was taken in this. */
export const HARNESS_VIEW = { width: 1440, height: 900 };

/** `--display` and `--screen` off a command line. */
export function displayOptions(argv) {
  const arg = name => { const i = argv.indexOf(`--${name}`); return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : null; };
  const screen = arg('screen');
  const display = arg('display') ?? (screen ? 'native' : 'harness');
  if (!['native', 'harness'].includes(display)) throw new Error(`--display is native (the screen's own scale) or harness (1440×900 at one pixel), not ${display}`);
  if (screen && display !== 'native') throw new Error('--screen puts the window on a screen at its own scale: it needs --display native');
  return { display, screen };
}

/** What `browser.newContext` is given for those options. */
export function contextOptions(opts) {
  return opts.display === 'native' ? { viewport: null } : { viewport: HARNESS_VIEW };
}

/**
 * The refresh off a run of requestAnimationFrame stamps (ms): the median
 * interval, so a missed frame or two does not move it. Null under 10 stamps.
 */
export function refreshOf(stamps) {
  if (!stamps || stamps.length < 10) return null;
  const d = [];
  for (let i = 1; i < stamps.length; i++) d.push(stamps[i] - stamps[i - 1]);
  d.sort((a, b) => a - b);
  const mid = d[d.length >> 1];
  return mid > 0 ? +(1000 / mid).toFixed(1) : null;
}

/**
 * Which of `getScreenDetails().screens` is meant. `internal` is the built-in
 * panel; `external` the first that is not built in; anything else is words
 * that must all be in the label, case aside. Null when none is.
 */
export function pickScreen(screens, which) {
  if (!screens?.length || !which) return null;
  if (which === 'internal') return screens.find(s => s.isInternal) ?? null;
  if (which === 'external') return screens.find(s => !s.isInternal) ?? null;
  const words = which.toLowerCase().split(/\s+/).filter(Boolean);
  return screens.find(s => words.every(w => (s.label ?? '').toLowerCase().includes(w))) ?? null;
}

/** Whether a window's inside fills its screen (both within 3%): fullscreen, not a window under the menu bar. */
export function fillsScreen(inner, screen) {
  return !!inner && !!screen && inner[0] >= screen[0] * 0.97 && inner[1] >= screen[1] * 0.97;
}

/**
 * Playwright starts Chromium with `--force-color-profile=srgb`, so pages
 * render the same on every machine. It also tells every page the screen is
 * sRGB and SDR: on the owner's XDR panel the first native run read
 * `(dynamic-range: high)` false, `(color-gamut: p3)` false and a bgra8unorm
 * canvas (2026-12-08). The show's browser has no such flag, so a native run
 * drops it; the old harness page keeps it, as every old row had it.
 */
export function launchOptions(opts) {
  return opts.display === 'native' ? { ignoreDefaultArgs: ['--force-color-profile=srgb'] } : {};
}

/**
 * What macOS lists for each attached display, from
 * `system_profiler SPDisplaysDataType -json`: name, built in or not, the
 * mode it is driven at (pixels and refresh, as macOS writes it, e.g.
 * "3024 x 1964 @ 120.00Hz" or "3840 x 2160 @ 60.00Hz"), the size it looks
 * like, whether it is the main display, and HDR where macOS says.
 */
export function macDisplays(json) {
  const out = [];
  for (const gpu of json?.SPDisplaysDataType ?? []) {
    for (const d of gpu.spdisplays_ndrvs ?? []) {
      const mode = d._spdisplays_resolution ?? d.spdisplays_resolution ?? '';
      const px = /(\d+)\s*x\s*(\d+)/.exec(d._spdisplays_pixels ?? mode);
      const hz = /@\s*([\d.]+)\s*Hz/i.exec(mode);
      const looks = /(\d+)\s*x\s*(\d+)/.exec(d.spdisplays_resolution ?? '');
      out.push({
        name: d._name ?? '?',
        internal: d.spdisplays_connection_type === 'spdisplays_internal' || /built-?in|color lcd|retina/i.test(d._name ?? ''),
        main: d.spdisplays_main === 'spdisplays_yes',
        pixels: px ? `${px[1]}×${px[2]}` : null,
        looksLike: looks ? `${looks[1]}×${looks[2]}` : null,
        hz: hz ? +(+hz[1]).toFixed(2) : null,
        hdr: d.spdisplays_hdr ?? d.spdisplays_hdr_status ?? null,
        mirror: d.spdisplays_mirror === 'spdisplays_on',
      });
    }
  }
  return out;
}

/** One line for a row: "Built-in Retina Display, built in: 1512×982 pt at 2x = 3024×1964 px, 120.1 Hz, HDR, P3; canvas 3024×1964 rgba16float HDR now". */
export function displayName(d) {
  if (!d) return 'display not read';
  const pt = d.w && d.h ? `${d.w}×${d.h} pt` : '? pt';
  const px = d.w && d.h && d.dpr ? `${Math.round(d.w * d.dpr)}×${Math.round(d.h * d.dpr)} px` : '? px';
  const where = d.label ? `${d.label}${d.internal === true ? ', built in' : d.internal === false ? ', external' : ''}` : 'screen unnamed';
  const range = `${d.hdr ? 'HDR' : 'SDR'}${d.p3 ? ', P3' : ''}`;
  const win = d.inner && d.w && d.h && d.inner !== `${d.w}×${d.h}` ? `; window ${d.inner} pt` : '';
  const canvas = d.canvas ? `; canvas ${d.canvas}${d.format ? ` ${d.format}` : ''}${d.hdrNow === true ? ' HDR now' : d.hdrNow === false ? ' SDR now' : ''}` : '';
  return `${where}: ${pt} at ${d.dpr ?? '?'}x = ${px}, ${d.hz ?? '?'} Hz, ${range}${win}${canvas}`;
}

/** macOS's list, or [] off a Mac or if it cannot be read. */
export function readMacDisplays() {
  if (process.platform !== 'darwin') return [];
  try { return macDisplays(JSON.parse(execFileSync('system_profiler', ['SPDisplaysDataType', '-json'], { encoding: 'utf8', timeout: 20000 }))); }
  catch { return []; }
}

/**
 * Put the context's window on the screen asked for, fullscreen, before the
 * app loads (see the top for why). `origin` is the app's
 * (`http://localhost:<port>`). Returns what it found: the screens the browser
 * sees, the one chosen, and anything that went wrong, which the row prints
 * rather than the run stopping (a run on the wrong screen still names the
 * screen it ran on).
 */
export async function placeWindow(context, page, origin, opts) {
  if (opts.display !== 'native') return null;
  const found = { screens: [], chosen: null, problem: null };
  const blank = `${origin}/__display-blank`;
  await page.route(blank, r => r.fulfill({ contentType: 'text/html', body: '<!doctype html><title>display</title>' }));
  try {
    const cdp = await context.newCDPSession(page);
    // Granted to the page's own browser context: without its id the grant
    // goes to the default context, which a Playwright context is not, and
    // the page is left at "prompt" with getScreenDetails() waiting on a
    // prompt no one will answer (found under Xvfb). Playwright's own
    // grantPermissions does not know this permission's name.
    try {
      const { targetInfo } = await cdp.send('Target.getTargetInfo');
      await cdp.send('Browser.grantPermissions', {
        origin,
        permissions: ['windowManagement'],
        ...(targetInfo.browserContextId ? { browserContextId: targetInfo.browserContextId } : {}),
      });
    } catch (e) { found.problem = `window-management not granted: ${String(e.message).split('\n')[0]}`; }
    await page.goto(blank);
    const read = await page.evaluate(async () => {
      if (!window.getScreenDetails) return { screens: [], current: -1 };
      // A prompt nobody answers never settles: five seconds, then none.
      const d = await Promise.race([window.getScreenDetails(), new Promise((_, no) => setTimeout(() => no(new Error('getScreenDetails() did not answer in 5 s')), 5000))]);
      return { screens: d.screens.map(s => ({ label: s.label, isInternal: s.isInternal, isPrimary: s.isPrimary, left: s.left, top: s.top, width: s.width, height: s.height, dpr: s.devicePixelRatio })), current: d.screens.indexOf(d.currentScreen) };
    }).catch(e => { found.problem ??= `screens not read: ${String(e.message).split('\n')[0]}`; return { screens: [], current: -1 }; });
    found.screens = read.screens;
    // No screen asked for is the screen the window opened on: it is still
    // made to fill it. (The first MBP run, 2026-12-08, chose nothing here and
    // only asked for fullscreen, which macOS did not give a window it had not
    // focused: the plate ran in a 1200×727 window and said nothing.)
    const chosen = opts.screen ? pickScreen(found.screens, opts.screen) : found.screens[read.current] ?? null;
    if (opts.screen && !chosen) found.problem ??= `no screen matches "${opts.screen}" among ${found.screens.map(s => s.label || '?').join(', ') || 'none read'}`;
    found.chosen = chosen;
    const { windowId } = await cdp.send('Browser.getWindowForTarget');
    // A window has to be normal to be moved. It is moved onto the screen and
    // sized to all of it (macOS keeps it under the menu bar), then made
    // fullscreen, which on a Mac is a transition of a second or so; asked
    // twice, as a window that was not frontmost can ignore the first.
    await cdp.send('Browser.setWindowBounds', { windowId, bounds: { windowState: 'normal' } });
    await page.bringToFront();
    const area = chosen ?? await page.evaluate(() => ({ left: screen.availLeft ?? 0, top: screen.availTop ?? 0, width: screen.availWidth, height: screen.availHeight }));
    await cdp.send('Browser.setWindowBounds', { windowId, bounds: { left: area.left, top: area.top, width: area.width, height: area.height } });
    await page.waitForTimeout(500);
    const full = () => page.evaluate(() => ({ inner: [innerWidth, innerHeight], screen: [screen.width, screen.height] }));
    for (let i = 0; i < 2; i++) {
      await cdp.send('Browser.setWindowBounds', { windowId, bounds: { windowState: 'fullscreen' } });
      await page.waitForTimeout(2500);
      found.window = await full();
      if (fillsScreen(found.window.inner, found.window.screen)) break;
    }
    // Not a problem yet: `fillScreen` asks the loaded page for its own
    // fullscreen, and says so if that does not take either.
    found.windowFull = fillsScreen(found.window.inner, found.window.screen);
    await cdp.detach().catch(() => {});
  } catch (e) {
    found.problem ??= `window not placed: ${String(e.message).split('\n')[0]}`;
  } finally {
    await page.unroute(blank).catch(() => {});
  }
  return found;
}

/**
 * Open a context and page for a measuring run (`framecost.mjs`, `jitter.mjs`).
 *
 * On macOS a normal Chromium window — even under CDP `windowState: 'fullscreen'`,
 * `requestFullscreen()` with a gesture, `--start-fullscreen` and `--kiosk` —
 * keeps its tab strip and address bar in fullscreen (`1920×992` on a `1920×1080`
 * display, `1512×771` on Retina; PLAN 47p-7c-2q-c). An app-mode window
 * (`--app=data:...`) has neither, so CDP's fullscreen fills 100% of the
 * screen's pixels and stays borderless after navigating to the app's origin.
 * Because `--app=` is a browser startup flag, each native run opens a fresh
 * persistent context in a temporary profile (deleted on close) instead of
 * sharing one tabbed browser across looks. Harness mode (`display: 'harness'`)
 * keeps the shared browser's `newContext`.
 */
export async function openDisplayPage(browser, chromium, launchOpts, contextOpts, opts) {
  if (opts.display === 'native' && !launchOpts.headless) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cg-display-'));
    let context;
    try {
      context = await launchChromiumContext(chromium, dir, {
        ...launchOpts,
        ...contextOpts,
        args: [...(launchOpts.args ?? []), '--app=data:text/html,<!doctype html><title>display</title>'],
      });
    } catch (e) {
      fs.rmSync(dir, { recursive: true, force: true });
      throw e;
    }
    const page = context.pages()[0] ?? await context.newPage();
    return {
      context,
      page,
      close: async () => {
        await context.close().catch(() => {});
        fs.rmSync(dir, { recursive: true, force: true });
      },
    };
  }
  const context = await browser.newContext(contextOpts);
  const page = await context.newPage();
  return { context, page, close: () => context.close() };
}

/**
 * Make the app's own page fill its screen, after it has loaded: fallback when
 * `placeWindow`'s CDP fullscreen did not fill the screen (returns null when it
 * already does, or a problem string if `requestFullscreen()` also falls short).
 */
export async function fillScreen(context, page, opts) {
  if (opts.display !== 'native') return null;
  const size = () => page.evaluate(() => ({ inner: [innerWidth, innerHeight], screen: [screen.width, screen.height] }));
  let got = await size();
  if (fillsScreen(got.inner, got.screen)) return null;
  try {
    const cdp = await context.newCDPSession(page);
    await cdp.send('Runtime.evaluate', { expression: 'document.documentElement.requestFullscreen().then(() => true, e => String(e))', userGesture: true, awaitPromise: true });
    await cdp.detach().catch(() => {});
  } catch (e) { return `fullscreen not asked: ${String(e.message).split('\n')[0]}`; }
  for (let i = 0; i < 6 && !fillsScreen(got.inner, got.screen); i++) { await page.waitForTimeout(500); got = await size(); }
  return fillsScreen(got.inner, got.screen) ? null : `window not fullscreen: ${got.inner.join('×')} on a ${got.screen.join('×')} screen`;
}

/**
 * The display the page is on now, read in the page: a second of its
 * requestAnimationFrame stamps for the refresh, the screen's report, the
 * plate canvas (the largest canvas's backing pixels) and the app's own canvas
 * format and range (`chromaglassDebug().webgpu`). Then `name` is the one
 * line `displayName` makes of it.
 */
export async function readDisplay(page, placed = null) {
  const d = await page.evaluate(async () => {
    const stamps = [];
    await new Promise(res => { const f = t => { stamps.push(t); if (stamps.length < 90) requestAnimationFrame(f); else res(); }; requestAnimationFrame(f); setTimeout(res, 3000); });
    let current = null;
    try {
      // No permission query first: its name has moved between Chromium
      // versions and the MBP's answered without it (the label came back
      // while the query said otherwise). A short race instead.
      if (window.getScreenDetails) {
        const s = (await Promise.race([window.getScreenDetails(), new Promise((_, no) => setTimeout(() => no(new Error('no answer')), 3000))])).currentScreen;
        current = { label: s.label, internal: s.isInternal, primary: s.isPrimary };
      }
    } catch (e) { current = { screenError: String(e?.message ?? e).slice(0, 80) }; }
    let big = null;
    for (const c of document.querySelectorAll('canvas')) if (!big || c.width * c.height > big.width * big.height) big = c;
    const gpu = window.chromaglassDebug?.()?.webgpu ?? null;
    return {
      stamps, ...current,
      w: screen.width, h: screen.height, dpr: devicePixelRatio, inner: `${innerWidth}×${innerHeight}`,
      hdr: matchMedia('(dynamic-range: high)').matches, p3: matchMedia('(color-gamut: p3)').matches,
      extended: screen.isExtended ?? null,
      canvas: big ? `${big.width}×${big.height}` : null,
      format: gpu?.format ?? null, hdrNow: gpu?.screen?.now ?? null, appHdr: gpu?.screen?.hdr ?? null, headroom: gpu?.screen?.headroom ?? null,
    };
  });
  const { stamps, ...rest } = d;
  const out = { ...rest, hz: refreshOf(stamps) };
  // The screen as placed, when the page's own read came back without a
  // name (the MBP's second run: placed named "Built-in Retina Display", the
  // app's page read nothing): said so, so a row never names a screen it
  // only guessed.
  if (!out.label && placed?.chosen?.label) { out.label = placed.chosen.label; out.internal = placed.chosen.isInternal; out.labelFrom = 'placed'; }
  out.name = displayName(out);
  return out;
}

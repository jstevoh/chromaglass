/**
 * The Mac app's Metal wall line in `npm run desktop` (PLAN 13.8a).
 *
 * What is under test is a road, end to end, in the app as it ships: a page
 * rendered offscreen and never shown; each of its frames handed to the add-on
 * as the IOSurface it was painted into; MetalFX enlarging it; a native window
 * presenting it on its screen's vsync (desktop/metalWall.js,
 * native/metal/CGMetalWall.mm). The page is one this check writes, so the
 * picture that should come out of the wall is known before it goes in: a
 * slate ground, a red block in the top left corner, a blue one in the bottom
 * right, and a square in the middle that changes colour every frame so the
 * compositor has a new frame to hand over each refresh. The line:
 *
 *   - the app made its wall object and says the wall can be had here (a Mac
 *     build without the add-on is red: the build is what should have carried
 *     it);
 *   - the app's own window is on a page with no plate while the wall is
 *     timed (the page a TV sends a player to for a code, `?tvlink`: a form,
 *     no engine and no canvas), with a small patch of it changing colour
 *     every frame so that a Mac with no real screen still refreshes one; the
 *     line says so, and is red if any canvas is there or the patch did not
 *     run: the paragraphs below say why;
 *   - asked for a wall of that page at two thirds of the pixels each way,
 *     there is one, and it presents at least `MIN_FPS` frames a second for
 *     three seconds (a stretch read again, up to ten times: the comment at
 *     the loop says what was measured);
 *   - from fewer pixels than it shows, and the very share that was asked for
 *     (the page was given a smaller device scale, which is the whole of how
 *     the saving is made), through MetalFX where the Mac has it. Where it has
 *     not, the wall's bilinear fallback is what ran, and the line says which;
 *   - the picture on the wall is the page's, the right way up and in its own
 *     colours: red in the top left, blue in the bottom right, the ground in
 *     the other two corners. A picture upside down, mirrored, with red and
 *     blue swapped, or black (a frame read after it was presented reads
 *     black, the trap lib/frameTaps.ts exists for) fails one of the four;
 *   - every one of those presents went through the scaler named, and the GPU
 *     refused none;
 *   - textures go back to Chromium, and only once the add-on has finished with
 *     them: all but the last 8 painted in the window were released, none of
 *     them while the add-on still listed it, and the add-on refused no frame;
 *   - closed, the wall is gone from the add-on itself (not only from the
 *     app's list of walls) and its hidden window is gone.
 *
 * The picture is the library's `snapshot`: the scaled frame drawn a second
 * time, the same way, into a texture that can be read. The drawable itself is
 * write-only, which is what lets the system put it straight on the screen, so
 * a fault between the drawable and the glass is not something this can see.
 *
 * What it does not test is the projector's own page on this road: that page
 * cannot take it in Electron (desktop/metalWall.js's head); the native Mac shell
 * is where it will (PLAN 13.8f).
 *
 * Why the show is not beside the wall, and why a small patch of the app's
 * window changes colour every frame instead (PLAN 13.8i). This line first
 * opened the app on the show, as every other line of `npm run desktop` does,
 * and timed the wall while the plate drew in the window beside it. On
 * GitHub's Mac it went red and green on pull requests that touched nothing
 * here: the best of ten stretches read 3.0 and 2.7 on one, 1.7 and 4.0 on
 * others, and 0.0 in single stretches, against a bar of 3.
 *
 * The first reading of that was the GPU: an offscreen page is painted with
 * what the show leaves, and on the owner's Mac the wall does present 60 a
 * second alone and 26 to 34 beside the show. So the show was taken away (the
 * app opened on `?tvlink`, the one page of its own that mounts no engine;
 * `?cast` was tried first and is wrong, since with no show window behind it
 * the projector page runs a whole plate of its own). The run that followed
 * said the reading was wrong for GitHub's Mac, and said what was right: with
 * nothing moving on the screen the wall's page painted 85 frames in three
 * seconds, far more than before, and the wall presented none of them in ten
 * stretches (85 received, 85 replaced unseen, no refresh counted). The wall
 * presents on its display link, once per refresh of its screen
 * (CGMetalWall.mm), and that Mac has no screen: its virtual display is
 * refreshed when something on it changes, and not otherwise. The show had
 * been the thing that changed, at the two to four frames a second a plate
 * manages on a paravirtual GPU, and that was the number the line printed. A
 * real display refreshes whether or not anything moves, so this is the
 * check's to supply and not the library's to work round: a fallback timer in
 * the wall would be code that ships only to pass here.
 *
 * So the line keeps the show away (the GPU reading is true on a real Mac, and
 * the bar there is 25) and gives the screen what a real one has by itself: a
 * 64 px patch in the corner of the app's window whose colour changes every
 * animation frame, started before the wall is opened. The line counts the
 * patch's frames over the timed stretch and the wall's refreshes, prints
 * both, and holds that the window had no canvas and that the patch ran. The
 * bars are where they were. What the wall and the show cost each other on
 * one GPU is a different question with its own tool (`metalbench`, PLAN
 * 13.8f), asked where there is a projector.
 *
 * MIN_FPS, as the NDI line has it: the owner's Mac is held to 25 presents a
 * second; GitHub's Mac is a VM with a paravirtual GPU, where the road only
 * has to work, at 3 a second.
 *
 * The wall is windowed here: a check must not take the whole screen of a Mac
 * somebody is using, and the windowed wall is the same code with a title bar.
 *
 * Skipped off a Mac.
 */
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const MIN_FPS = Number(process.env.CHROMAGLASS_METAL_MIN_FPS || (process.env.GITHUB_ACTIONS ? 3 : 25));
const WALL = { width: 960, height: 540 };
const SHARE = 2 / 3;
const GROUND = [32, 64, 96];

const PAGE = `data:text/html,${encodeURIComponent(`<!doctype html><meta charset="utf-8"><title>metal wall check</title>
<body style="margin:0;overflow:hidden;background:rgb(${GROUND.join(',')})">
<div style="position:fixed;left:0;top:0;width:12vw;height:12vh;background:#ff0000"></div>
<div style="position:fixed;right:0;bottom:0;width:12vw;height:12vh;background:#0000ff"></div>
<div id="beat" style="position:fixed;left:40vw;top:40vh;width:20vw;height:20vh"></div>
<script>let n = 0; const beat = document.getElementById('beat'); (function frame() { beat.style.background = 'hsl(' + (n++ * 7 % 360) + ' 80% 50%)'; requestAnimationFrame(frame); })();</script>`)}`;

/** The app's own account of its walls (desktop/metalWall.js `state`), fresh; `reset` starts the counts again. */
const wallState = (electronApp, reset = false) => electronApp.evaluate((_electron, again) => {
  const s = globalThis.__chromaglassMetalWall?.state(again) ?? null;
  return s ? JSON.parse(JSON.stringify(s)) : null;
}, reset).catch(() => null);

/** The wall's picture as last drawn: asked, then read once a later frame has been drawn. BGRA. */
async function wallPicture(electronApp, sleep) {
  for (let i = 0; i < 100; i++) {
    const s = await electronApp.evaluate(() => {
      const p = globalThis.__chromaglassMetalWall?.snapshot();
      return p ? { width: p.width, height: p.height, data: p.data.toString('base64') } : null;
    }).catch(() => null);
    if (s) return { width: s.width, height: s.height, data: Buffer.from(s.data, 'base64') };
    await sleep(50);
  }
  return null;
}

/** The app's windows that are this check's page: the wall's hidden source. */
const sources = (electronApp) => electronApp.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().filter((w) => !w.isDestroyed() && w.webContents.getURL().startsWith('data:text/html')).map((w) => ({ visible: w.isVisible(), offscreen: w.webContents.isOffscreen() }))).catch(() => null);

export async function metalLine({ electron, app, env, freePort, check, skip, sleep }) {
  const name = `Metal wall: a page the app renders offscreen is drawn by a native Metal window, enlarged from two thirds of its pixels each way, at least ${MIN_FPS} frames a second, the right way up and in its own colours`;
  if (process.platform !== 'darwin') { skip(name, `the Metal wall is the Mac app's; this is ${process.platform}`); return; }
  const dir = mkdtempSync(join(tmpdir(), 'chromaglass-desktop-metal-'));
  // The app's own page that mounts no engine, so nothing draws beside the wall (the head says why).
  const e = { ...env, PORT: String(await freePort('tcp')), OSC_PORT: '0', CHROMAGLASS_USER_DATA: dir, CHROMAGLASS_QUERY: '?tvlink' };
  delete e.CHROMAGLASS_UPDATE_FEED;
  let electronApp = null;
  let ok = false, detail = '';
  try {
    electronApp = await electron.launch({ executablePath: app.executablePath, args: app.args, env: e, timeout: 60_000 });
    const page = await electronApp.firstWindow({ timeout: 60_000 });
    await page.waitForSelector('[data-cg-tvlink]', { state: 'attached', timeout: 60_000 }).catch(() => null);
    // The screen's refresh, for a Mac that has no screen (the head says why): started before the wall, counted below.
    await page.evaluate(() => {
      const patch = document.createElement('div');
      patch.id = 'cg-check-refresh';
      patch.style.cssText = 'position:fixed;left:0;top:0;width:64px;height:64px;z-index:2147483647;pointer-events:none';
      document.body.appendChild(patch);
      let n = 0;
      globalThis.__cgCheckRefresh = () => n;
      (function frame() { patch.style.background = `hsl(${n++ * 7 % 360} 80% 50%)`; requestAnimationFrame(frame); })();
    }).catch(() => {});
    const patchFrames = () => page.evaluate(() => globalThis.__cgCheckRefresh?.() ?? -1).catch(() => -1);
    const start = await wallState(electronApp);
    if (!start) {
      detail = 'the app made no wall object (globalThis.__chromaglassMetalWall)';
    } else if (!start.available) {
      detail = `the app says the wall cannot be had on this Mac: ${start.why}`;
    } else {
      const id = await electronApp.evaluate((_electron, o) => globalThis.__chromaglassMetalWall.open(o), { url: PAGE, share: SHARE, windowed: WALL });
      // The first frames: the page has to load and paint before the wall has anything.
      let s = await wallState(electronApp);
      for (let i = 0; i < 150 && !((s?.walls?.[0]?.presented ?? 0) > 0); i++) { await sleep(100); s = await wallState(electronApp); }
      await sleep(500);
      /*
        Three seconds at the rate, within the app's first half minute. The
        wall can present no faster than its page paints. With the show
        drawing beside it (how this line first ran) the offscreen page was
        given what was left of the GPU: the second of two runs on the owner's
        Mac painted 45 frames in its first three seconds where the first
        painted 180, and the wall presented every one of them both times;
        GitHub's Mac, a VM, read 2.0, 1.3 and 0.0 a second before 6.7. The
        show is no longer there (the head, PLAN 13.8i), and the reading again
        is kept for what is left of that: an app still starting. The stretch
        is read until one holds the rate, at most ten times, every stretch is
        printed, and every bar below is held by that same stretch.
      */
      const stretches = [];
      let after = null, seconds = 0, wall = null, fps = 0, patched = 0;
      for (let i = 0; i < 10 && !(fps >= MIN_FPS); i++) {
        await wallState(electronApp, true);
        const patchBefore = await patchFrames();
        const began = Date.now();
        await sleep(3000);
        after = await wallState(electronApp);
        // The stretch as it was, read round trips and all: on a slow Mac it is longer than the sleep.
        seconds = (Date.now() - began) / 1000;
        wall = after?.walls?.[0] ?? null;
        fps = (wall?.presented ?? 0) / seconds;
        const patchAfter = await patchFrames();
        patched = patchBefore >= 0 && patchAfter >= 0 ? (patchAfter - patchBefore) / seconds : 0;
        stretches.push(fps.toFixed(1));
      }
      const hidden = await sources(electronApp);
      // What the app's own window held while the wall was timed, read after the timing: the code page, and no canvas of any kind.
      const beside = await page.evaluate(() => ({ form: !!document.querySelector('[data-cg-tvlink]'), canvases: document.querySelectorAll('canvas').length, search: location.search })).catch(() => null);
      const quiet = !!beside && beside.form && beside.canvases === 0 && patched > 0;
      const picture = await wallPicture(electronApp, sleep);
      const at = (fx, fy) => { const x = Math.min(picture.width - 1, Math.floor(fx * picture.width)), y = Math.min(picture.height - 1, Math.floor(fy * picture.height)), i = (y * picture.width + x) * 4; return [picture.data[i + 2], picture.data[i + 1], picture.data[i]]; };
      const red = (p) => p[0] > 200 && p[1] < 60 && p[2] < 60;
      const blue = (p) => p[2] > 200 && p[0] < 60 && p[1] < 60;
      const ground = (p) => p.every((v, i) => Math.abs(v - GROUND[i]) <= 20);
      const corners = picture ? { topLeft: at(0.03, 0.03), topRight: at(0.97, 0.03), bottomLeft: at(0.03, 0.97), bottomRight: at(0.97, 0.97) } : null;
      const upright = !!corners && red(corners.topLeft) && red(at(0.09, 0.09)) && blue(corners.bottomRight) && blue(at(0.91, 0.91)) && ground(corners.topRight) && ground(corners.bottomLeft);
      const wants = start.supported?.metalfx ? 'metalfx' : 'bilinear';
      const enlarged = !!wall && wall.inWidth > 0 && wall.inWidth < wall.outWidth && wall.inHeight < wall.outHeight;
      // The share asked for is the share rendered: a scale the page did not get shows here.
      const shared = !!wall && Math.abs(wall.inWidth - wall.outWidth * SHARE) <= 2 && Math.abs(wall.inHeight - wall.outHeight * SHARE) <= 2;
      const through = !!wall && wall.scaler === wants && (wants !== 'metalfx' || wall.presentedMetalFX === wall.presented) && wall.gpuErrors === 0;
      const returned = !!wall && wall.paints > 0 && wall.released >= wall.paints - 8 && wall.forcedReleases === 0 && wall.refusedFrames === 0;
      const nativeBefore = await electronApp.evaluate((_electron, n) => globalThis.__chromaglassMetalWall.native(n), id).catch(() => null);
      await electronApp.evaluate((_electron, n) => globalThis.__chromaglassMetalWall.close(n), id).catch(() => {});
      let gone = await wallState(electronApp), left = await sources(electronApp);
      for (let i = 0; i < 30 && ((gone?.walls?.length ?? 0) > 0 || (left?.length ?? 0) > 0); i++) { await sleep(100); gone = await wallState(electronApp); left = await sources(electronApp); }
      const nativeAfter = await electronApp.evaluate((_electron, n) => globalThis.__chromaglassMetalWall.native(n), id).catch(() => null);
      ok = id > 0 && after?.walls?.length === 1
        && hidden?.length === 1 && hidden[0].offscreen && !hidden[0].visible
        && quiet
        && fps >= MIN_FPS && enlarged && shared && through
        && upright
        && returned
        && nativeBefore === true && nativeAfter === false && gone?.walls?.length === 0 && left?.length === 0;
      detail = (wall ? `${after.walls.length} wall: ${wall.presented} presents in ${seconds.toFixed(2)} s (${fps.toFixed(1)}/s; each stretch read: ${stretches.join(', ')}) of ${wall.received} frames, ${wall.presentedMetalFX} of them through MetalFX, ${wall.gpuErrors} refused by the GPU, ${wall.vsyncs} refreshes of its screen, ${wall.repeats} of them with no new frame, ${wall.dropped} replaced unseen; `
          + `${wall.inWidth}x${wall.inHeight} (${wall.pixels}) to ${wall.outWidth}x${wall.outHeight} by ${wall.scaler} (this Mac ${start.supported?.metalfx ? 'has' : 'has no'} MetalFX${wall.refused ? ', and refused this size' : ''}), the share asked ${shared ? 'kept' : 'not kept'}, ${wall.gpuMsMean?.toFixed(2)} ms of GPU a frame, ${wall.latencyMsMean?.toFixed(1)} ms from paint to its refresh; `
          + `${wall.paints} textures painted, ${wall.released} released, ${wall.forcedReleases} of them while still in use, ${wall.held} held, ${wall.refusedFrames} refused; ` : `no wall (open answered ${id}); `)
        + `its page's window: ${hidden?.length === 1 ? `offscreen ${hidden[0].offscreen}, shown ${hidden[0].visible}` : `${hidden?.length ?? '?'} found`}; `
        + `the app's own window beside it: ${beside ? `on ${beside.search || 'no query'}, the code page ${beside.form}, ${beside.canvases} canvas(es), its patch changing ${patched.toFixed(1)} times a second` : 'not read'}; `
        + (corners ? `picture ${picture.width}x${picture.height}: top left ${corners.topLeft}, top right ${corners.topRight}, bottom left ${corners.bottomLeft}, bottom right ${corners.bottomRight} (red, ground ${GROUND}, ground, blue wanted: ${upright}); ` : 'no picture from the wall; ')
        + `the add-on had the wall before the close ${nativeBefore} and after it ${nativeAfter}; after the close ${gone?.walls?.length ?? '?'} wall(s) and ${left?.length ?? '?'} of its windows`;
    }
  } catch (err) {
    detail = `threw: ${String(err?.message ?? err).split('\n')[0]}`;
  } finally {
    await electronApp?.close().catch(() => {});
    rmSync(dir, { recursive: true, force: true });
  }
  check(name, ok, detail);
}

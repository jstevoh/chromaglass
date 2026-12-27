/**
 * The page does no plate work while the Mac app's Metal plate is on (PLAN
 * 13-native-6c, "the wall"): `npm run metalpage`.
 *
 * What was reported. With View → Plate Drawn by Metal on, the Mac app's Dawn
 * helper runs the engine and draws the plate into a layer under a see-through
 * web view (13-native-6b-14), and the page's own engine never mounts
 * (`engineInWorker`, plateWorker.ts). That was taken to mean the page did
 * nothing for a plate any more. Read on the built app with the app's door
 * stood in for, it still did three things, every one of them thrown away:
 *
 *   - `main.tsx` asked the browser for a WebGPU adapter and device as the
 *     page's script started (`requestGpuEarly`), a head start for an engine
 *     that under the door is never made, so the device sat there unused, on
 *     the same GPU the helper draws with;
 *   - every animation frame with a film or a poured video playing it made an
 *     ImageBitmap of the frame (`plateWorkerPictures.ts`, a GPU upload and a
 *     readback's worth of work) and handed it to a thread whose first act is
 *     to drop it, since a bitmap cannot cross to the helper as a JSON line;
 *     a still poured as dye and the mark did the same once each;
 *   - it set the projector's frame ask (`window.__chromaglassFrame`) and
 *     posted a `draw` for each one, to a helper that paces its own frames.
 *
 * What this measures, in a browser, on the built app, with no GPU needed
 * (headless, so it runs in a cloud session and on Linux CI): the page is
 * loaded twice with the same things counted from before its first script
 * runs, by an init script:
 *
 *   - `navigator.gpu.requestAdapter` calls. `navigator.gpu` is stood in for
 *     (headless Chromium on Linux has none), and the stand-in answers "no
 *     adapter", which is a real answer the app handles; what is asserted is
 *     whether the page *asks*, which does not depend on the answer;
 *   - `createImageBitmap` calls, counted and passed through to the real one;
 *   - what the page posts to a worker thread, by message type (a picture by
 *     its use, a pour by whether it carries a frame), so the control is seen
 *     to post each thing the door phase must not;
 *   - with the door: the lines the page posts through it, by message type.
 *
 * The door phase gives the page `window.__cgMacEngine`, shaped as the app's
 * `engine.js` makes it (a `post` that takes a line, a `listen`). The control
 * phase has no door and `?engine=worker`: the same half of the page
 * (`plateWorker.ts` and its pictures) on a thread that does take bitmaps, so
 * the same film and pour that must make no bitmap under the door are seen to
 * make them there, by the same counter, in the same run. Without that a
 * line reading "0 bitmaps" would pass on a film that never played or a
 * counter that never counted.
 *
 * The worker's address asked for a GPU as it started too, for an engine that
 * asks for its own in the worker (13-native-6c-6), and no longer does; so the
 * control that the counter counts the start's ask is a third page, the plain
 * address, where the page's own engine takes that ask. And the small words
 * (13-native-6c-5): the page told its thread of a resize, the tab shown or
 * covered, the licence changing, the plate's frame and its calls, and under
 * the door the thread dropped each at the door with a console line. The
 * control is seen to send all five; the door must neither send nor drop one.
 *
 * In both phases a film (the fixture loop, through the wall's own
 * `loadFilmUrl`), a poured video (a canvas's stream), a still and the mark
 * are given to the wall, and the film and the pour are checked to be
 * really playing before anything is counted. Then, since nothing in a
 * headless page calls the projector's frame ask and a `draw` is posted from
 * nowhere else, the check calls the ask itself where the page offers one:
 * in the control that is seen to post a `draw` to the thread, so the door
 * phase's "no draw" is a zero the same call would have broken.
 *
 * Lines (ok/FAIL, exit 1 on a FAIL):
 *   1. control: on a plain address (no door, no worker) this page asks for
 *      a GPU adapter as it starts (so the zeros below are the door's and the
 *      worker's doing, and the counter counts);
 *  1b. worker: under `?engine=worker` the page asks for none, the worker
 *      asking for its own device (13-native-6c-6; one ask before it);
 *  1c. control: a resize (the viewport made smaller), the tab's visibility,
 *      the licence changing, the plate's `frame` and its `calls` each reach
 *      the worker's thread;
 *   2. control: the film and the pour are playing and the page posts the
 *      film's frames, the pour's frames, the still and the mark, each counted
 *      by its own kind, to a thread that takes them (a bar on bitmaps alone
 *      would pass on the still and the mark with no film playing);
 *   3. control: the page offers the projector's frame ask, and asked, it
 *      posts a `draw` to its thread for each ask;
 *   4. door: the plate went to the door: `open`, `hello`, `rect` and
 *      `settings` crossed, and the film's kind crossed when it was loaded
 *      (the helper plays the file itself, 13-native-6b-3);
 *   5. door: the page asked for no GPU adapter;
 *   6. door: with the film and the pour playing (checked) and a still and
 *      the mark given, the page made no bitmap at all, and said once each
 *      that it went without the two it cannot send (the lines are printed from inside the
 *      branches that would have made the bitmap, so a pump that never
 *      reached a ready film cannot pass as one that made nothing of it).
 *      The mark (37x-12e) and the still (13-native-6c-4) were a third and a
 *      fourth until each was sent as pixels: line 7 has them;
 *   7. door: the two `picture`s posted are the mark and the still, once each, as pixels at
 *      their own size, the still byte for byte (the helper draws and pours them), and no
 *      other picture (a poured frame is one, 50d-5e-2b) and no `draw` was posted, to the door or
 *      short of it (the thread's own count of what it kept is read from the
 *      console lines it prints once per kind);
 *  7b. door: none of 1c's five crossed the door or was dropped at it (the
 *      page no longer posts them there, 13-native-6c-5), and the resize's
 *      new box (`rect`) did cross;
 *   8. door: the projector's frame ask is not set;
 *  8b. door: the opening splash stands until the engine's `plateFrame` comes
 *      through the door and then leaves, reason `plate`, seconds after the
 *      start and not at the sixty-second cap; it stands through another of the
 *      engine's words said first, the control (13-native-1h-13);
 *  8c. door: the cover reading the Mac app runs in its page
 *      (`PlateSeen.coverScript`, out of the Swift source), run here on the
 *      built page with the app's clear style in: the splash covers the plate
 *      while it stands and is named, nothing covers it once the splash has
 *      left (the desk's own background included, which lay across the
 *      plate's box until this item), and with the clear style taken out the
 *      page's own black does, the control (13-native-1h-13);
 *  8d. door: the picture, which shares nothing with that reading. The page is
 *      photographed with no backdrop under it, so what it leaves clear comes
 *      back with no alpha, which is where the app's Metal plate shows: with
 *      the app's clear style in, the plate's box is clear and the desk around
 *      it is drawn as it is without the style; with the style as it was before
 *      this item the box is painted, and with the desk's background simply
 *      taken off the desk itself is clear, the two controls (13-native-1h-13);
 *   9. preview control: with the wall's door alone, the Preview's plate is
 *      the page's own engine, and mounting it asks for a GPU adapter the
 *      page had not asked for before (the ask 13-native-6c-2 removes, seen
 *      made by the same counter);
 *  10. preview door: the Preview's plate went to its own door, as the draft
 *      (`open` with the draft's role, `hello`, `rect` and `settings`);
 *  11. preview door: the box it posted is where the Preview's canvas lies in
 *      the desk, with size (the app places the second layer by it);
 * 11b. preview door: the corners of that box (13-native-6c-7). The desk's
 *      preview is a box with rounded corners and the app's second layer is a
 *      square one under it, so the page has to cover the four corners or the
 *      plate shows square past the round line. In a picture with no backdrop,
 *      with the app's clear style in, every pixel of the posted box outside
 *      the round line is opaque and the box inside it is clear; with the
 *      desk's background only taken off, the control, the same pixels are bare;
 *  12. preview door: the wall's plate stayed at its own door, opened once as
 *      the show and never closed (the audience's plate plays on);
 *  13. preview door: the page asked for no GPU adapter, through two Previews;
 *  14. preview door: leaving Preview closes its engine at its door, and the
 *      next Preview opens there again;
 *  15. take-back: the page takes the plate back in place (the app's event
 *      is cancelled), with no reload and the desk's tab kept;
 *  16. take-back: the plate mounts again on the page's own engine (a new
 *      canvas, an adapter asked for), the door hears the old plate's `close`
 *      and no second `open`;
 *  17. take-back: a second take-back is answered "taken" and mounts nothing;
 * 17b. take-back: a film playing on the plate plays on through it, never
 *      paused, emptied or loaded again, and the plate mounted in its place
 *      holds the same element as its film (13-native-6b-14i-2);
 *  18. take-back with the Preview up: the wall's plate and the Preview's
 *      both come back to the page (two new canvases), each door hears its
 *      own `close` and neither a second `open`;
 *  19. take-back control: a page with no door (the plain address, whose own
 *      engine asked for an adapter as it mounted) leaves the event
 *      uncancelled, so the app reloads it as before, and mounts nothing
 *      again: no second ask, the same canvas;
 *  20. no page error in any phase.
 *
 * The Preview (13-native-6c-2). The Design desk's Preview with a wall up
 * mounts a second plate, the draft, in a box on the desk (PLAN 8b). Under
 * the wall's door that second plate was still the page's own engine: the one
 * place the page asked for a GPU there, drawing an opaque plate over the
 * Metal layer. The app now gives the page a second door,
 * `window.__cgMacEngineDraft`, and the draft goes to it (a helper plate of
 * its own in the app, in a layer of its own under the page). Two more
 * phases read that, each in a page of its own: the wall's door alone (what
 * the app gave before this item, and what it still gives when its plate is
 * not under the page), where the draft is seen to mount as the page's
 * engine and ask for an adapter; then both doors, where the same clicks
 * (Preview, a projector window, back to Live, Preview again) make no ask
 * and the draft's lines cross its own door. The stand-in for the second
 * door is frozen and counts what crosses, as the wall's does.
 *
 * The take-back in place (13-native-6b-14i). When the app's helper ends or
 * freezes, the app takes the plate back: it stops drawing under the page,
 * and the page must draw its own plate again. Until this item the app did
 * that by reloading the page, which lost the set's place and an open desk.
 * It now fires `chromaglass:plate-taken-back` (cancelable) at the page; a
 * page that cancels it has shut its doors and mounted the plate again on
 * its own engine, and the app does not reload. Three phases read that. With
 * the wall's door, a desk tab is changed and a mark is left on `window`
 * and on the plate's canvas, then the event is fired: it must be cancelled,
 * the mark on `window` and the tab must survive (no reload), the canvas
 * must be a new one (the plate mounted again) and the page must ask for an
 * adapter (its own engine, which the door's plate never asks for); a second
 * fire must be taken and mount nothing. With both doors and the Design
 * desk's Preview up, both plates must come back, each door hearing its own
 * `close`: the Preview's plate has a door of its own, and a page that
 * remade only the wall's would leave the draft drawing nowhere. Without a
 * door, the same event must go uncancelled and nothing mount again. That
 * control loads the plain address, not the worker's: there the page's own
 * engine has asked for an adapter as it mounted, so a plate mounted again
 * would be seen asking once more; on the worker's address no ask is made
 * either way and "no second ask" could not fail. So "taken" is never heard
 * from a page that swapped nothing, nor a swap from a page that said no. The
 * event's name is read from `src/lib/macApp.ts` (where 13-native-9c-3 moved it), so a rename there
 * cannot leave this firing a name nobody hears.
 *
 * What this does not claim: that the plate's canvas takes no WebGPU context
 * on the page. An earlier draft had that line and it could not fail: in the
 * control the engine's context is taken on a canvas handed to the worker,
 * where a hook on the page's `getContext` sees nothing, and the stand-in
 * adapter answers "none" besides, so the same zero was read with and
 * without the door. What is read of the engine's mount is line 4: the
 * plate's one `open` crossing the door, which only the half of the page that
 * hands the engine away (`plateWorker.ts`) posts.
 *
 * What this cannot say: that the Mac app's own window shows one plate. That
 * is the Mac's (the debug app launched with `--dawn-plate <out.json>
 * --from-page --under-page`, or View → Plate Drawn by Metal), and the page's
 * WebKit is not this Chromium; the reading on the MacBook Pro is filed in
 * docs/plan/needs/13-native-6c-mbp.md. Nor that the Preview's second layer
 * lies in the desk's box, comes up again at a second Preview and takes the
 * fingers there: the app's half of 13-native-6c-2 is Swift this check only
 * reads the page's side of (`npm run enginewire` reads its seams), and its
 * reading is filed in docs/plan/needs/13-native-6c-2-mbp.md.
 */
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { launchChromium, port, untilServing } from './chromium.mjs';
import { clearScriptFromSource, coverScriptFromSource, verdict } from './plateseen.mjs';

const PORT = port(4399);
const QUERY = 'debug&gpu=mid&tier=local&look=classic&sim=128';
/** How long the film and the pour play before the counts are read. */
const PLAY_MS = 3000;
/** How many times the check calls the projector's frame ask, where the page offers one. */
const ASKS = 3;
/**
 * The fewest film frames, and the fewest pour frames, the control must post in PLAY_MS. Measured
 * here: 24 of the film (the fixture loop's own eight frames a second) and 114 of the pour. Six is
 * a quarter of the slower one, room for a slow runner, and well above the one or two a video that
 * stalled after its first frame would leave.
 */
const FRAMES_MIN = 6;
/*
  The picture's bars (line 8d, 13-native-1h-13), each beside what it measured
  on the built page at 1280 x 720, the plate's box 548 x 190. The box is not
  wholly clear on a first start, and should not be: the hint card ("Drag on the
  plate to pour") stands over its middle, 13.3% of it, as it does over the
  page's own plate. So "clear" is four fifths of the box (measured 86.69% with
  the app's style in, 86.73% with the desk's background simply off), and
  "painted" is under a hundredth of it clear (measured 0.00% with the style as
  it was, and with none). The desk outside the box may differ from the desk
  without the style in half a percent of its pixels (measured 0.01%: a meter
  that moved between two pictures), and the control that takes the desk's
  background off without painting it back must leave over a tenth of the
  outside clear (measured 25.65%).
*/
const GLASS_CLEAR = 0.8;
const GLASS_PAINTED = 0.01;
const GLASS_CHANGED = 0.005;
const GLASS_BARE = 0.1;

const results = [];
const line = (name, ok, detail) => { results.push(ok); console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? `: ${detail}` : ''}`); };
const until = async (fn, ms, every = 500) => {
  const by = Date.now() + ms;
  for (;;) {
    const v = await fn().catch(() => null);
    if (v || Date.now() > by) return v;
    await new Promise((r) => setTimeout(r, every));
  }
};

/*
  Before the page's first script: the counters, and with `door` the app's
  door. Everything is kept on `window.__mp`. The door's lines are counted by
  type and not kept (the ride's settings cross every frame); the film's kinds
  are kept, since line 4 reads which kind crossed. What goes to a worker is
  counted the same way from `Worker.prototype.postMessage`, which is how
  `plateWorker.ts` reaches its engine's thread without the door.
*/
const INIT = (door) => {
  const mp = { adapter: 0, bitmaps: 0, bitmapStacks: [], worker: {}, types: {}, films: [], pictures: [], roles: [], rect: null, unread: 0, listening: 0, draft: null };
  window.__mp = mp;
  const gpu = {
    requestAdapter: () => { mp.adapter++; return Promise.resolve(null); },
    getPreferredCanvasFormat: () => 'bgra8unorm',
    wgslLanguageFeatures: new Set(),
  };
  Object.defineProperty(Navigator.prototype, 'gpu', { configurable: true, get: () => gpu });
  const make = window.createImageBitmap.bind(window);
  window.createImageBitmap = (...a) => {
    mp.bitmaps++;
    if (mp.bitmapStacks.length < 3) mp.bitmapStacks.push(String(new Error().stack).split('\n').slice(2, 5).join(' < '));
    return make(...a);
  };
  const toWorker = Worker.prototype.postMessage;
  Worker.prototype.postMessage = function postMessage(m, ...rest) {
    if (m && typeof m.type === 'string') {
      // The poured video's frames are a `picture` since 50d-5e-2b, and its end is one with no picture.
      const key = m.type !== 'picture' ? m.type : m.use === 'pour' ? (m.picture ? 'pour:frame' : 'pour:none') : `picture:${m.use}`;
      mp.worker[key] = (mp.worker[key] ?? 0) + 1;
    }
    return toWorker.call(this, m, ...rest);
  };
  if (!door) return;
  window.__cgMacEngine = Object.freeze({
    post: (text) => {
      try {
        const m = JSON.parse(text);
        mp.types[m.type] = (mp.types[m.type] ?? 0) + 1;
        if (m.type === 'film') mp.films.push(m.kind);
        // What each picture was, small enough to read back whole: the mark's own size and how many
        // of its bytes hold anything, so an empty picture of the right size is not taken for it.
        // `off` is the furthest any pixel's alpha stands from the ramp the mark is (`MARK`: opaque at the
        // left, nothing at the right), so a solid block, a mirrored mark or noise of the right size is not either.
        // `wrong` is how many bytes are not the still's own pattern (`IMAGE`), which no turned, premultiplied or
        // re-encoded copy of it keeps.
        if (m.type === 'picture') {
          const raw = m.picture?.rgba ? atob(m.picture.rgba) : '';
          let set = 0;
          for (let i = 0; i < raw.length; i++) if (raw.charCodeAt(i)) set++;
          const w = m.picture?.width ?? 0;
          let off = raw.length ? 0 : 255;
          for (let i = 3; i < raw.length; i += 4) off = Math.max(off, Math.abs(raw.charCodeAt(i) - 255 * (1 - (((i - 3) / 4) % w + 0.5) / w)));
          let wrong = raw.length ? 0 : 1;
          for (let i = 0; i < raw.length; i++) if (raw.charCodeAt(i) !== (i % 4 === 3 ? 255 : (i * 37) % 256)) wrong++;
          mp.pictures.push({ off, wrong, use: m.use, kind: m.picture?.kind ?? 'none', width: m.picture?.width, height: m.picture?.height, bytes: raw.length, set });
        }
        if (m.type === 'open') mp.roles.push(m.role);
        if (m.type === 'rect') mp.rect = m.rect;
      } catch { mp.unread++; }
      return true;
    },
    /*
      The listener is kept (13-native-1h-13), so the check can say a line to the
      page as the app does when its helper's engine speaks: the splash line
      below says the engine's first-frame word through it. Kept on its own
      name, not in `__mp`, which is read back whole and a function does not cross.
    */
    listen: (fn) => { if (fn) { mp.listening++; window.__mpHear = fn; } },
  });
  /*
    The Preview's door (13-native-6c-2), only when asked for by name: the app
    makes it only when its plate lies under the page, so `door: true` alone is
    the app without it, which is the Preview phase's control. Its lines are
    counted apart from the wall's, with each open's role and the last box.
  */
  if (door !== 'both') return;
  const dr = { types: {}, roles: [], rect: null, unread: 0, listening: 0 };
  mp.draft = dr;
  window.__cgMacEngineDraft = Object.freeze({
    post: (text) => {
      try {
        const m = JSON.parse(text);
        dr.types[m.type] = (dr.types[m.type] ?? 0) + 1;
        if (m.type === 'open') dr.roles.push(m.role);
        if (m.type === 'rect') dr.rect = m.rect;
      } catch { dr.unread++; }
      return true;
    },
    listen: (fn) => { if (fn) dr.listening++; },
  });
};

/*
  The app's clear style and its two parts, for the pictures taken with no
  backdrop: the rule that paints the desk's colour back around the plate's
  box, and the style without it, which is the control for both. A rule that is
  not found throws: a control that quietly ran the real style would agree with
  it and prove nothing.
*/
const strike = (text, part) => {
  if (!text.includes(part)) throw new Error(`metalpage: the app's clear style has no "${part}" to strike out for the control`);
  return text.replace(part, '');
};
const HOLE = ' [data-plate-hole] { position: relative; z-index: -1; box-shadow: 0 0 0 200vmax var(--color-bg); }';
/** Puts a clear style in the page in place of the one there (null: none), and says whether one is in once it is drawn. */
const restyle = (page, script) => page.evaluate(({ id, script }) => {
  document.getElementById(id)?.remove();
  if (script) eval(script);
  return new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(!!document.getElementById(id)))));
}, { id: CLEAR.id, script });

/*
  The corners of the Preview's box (13-native-6c-7). The app's second layer
  is square and lies on the box the page posted (`rect`); the desk draws that
  box round. Whatever of the layer lies past the round line shows unless the
  page covers it, and the page is the only one that can say: the desk's colour
  is its own, painted back as the hole's shadow, which by CSS follows the
  hole's round corners. So each corner of the posted box is photographed with
  no backdrop, and the pixels in the box but past the hole's own round line
  (read from the page: the box and radius it is drawn with) are counted, with
  one pixel of margin for the line's soft edge. `naive` is the style with the
  painting back struck out. The deepest pixels of each picture, well inside
  the round line, are read for being clear: an opaque page would cover the
  corners too.
*/
const TILE = 12;
async function corners(page, rect) {
  if (!rect) return null;
  const hole = await page.evaluate(() => {
    const el = document.querySelector('[data-plate-hole]');
    if (!el) return null;
    const r = el.getBoundingClientRect(), c = getComputedStyle(el);
    return { left: r.left, top: r.top, right: r.right, bottom: r.bottom,
      radii: [c.borderTopLeftRadius, c.borderTopRightRadius, c.borderBottomLeftRadius, c.borderBottomRightRadius].map(parseFloat) };
  });
  if (!hole) return null;
  const count = async () => {
    const all = [];
    for (let i = 0; i < 4; i++) {
      const right = i % 2 === 1, low = i > 1;
      const clip = { x: right ? rect.left + rect.width - TILE : rect.left, y: low ? rect.top + rect.height - TILE : rect.top, width: TILE, height: TILE };
      const png = (await page.screenshot({ omitBackground: true, type: 'png', clip })).toString('base64');
      all.push(await page.evaluate(async ({ png, clip, hole, right, low, radius }) => {
        const bmp = await new Promise((ok, no) => { const im = new Image(); im.onload = () => ok(im); im.onerror = no; im.src = `data:image/png;base64,${png}`; });
        const cv = document.createElement('canvas');
        cv.width = bmp.width; cv.height = bmp.height;
        const cx = cv.getContext('2d', { willReadFrequently: true });
        cx.drawImage(bmp, 0, 0);
        const d = cx.getImageData(0, 0, cv.width, cv.height).data;
        const k = cv.width / clip.width;
        // How far each pixel lies past the round line, in the page's points, from the arc's own centre.
        const ax = right ? hole.right - radius : hole.left + radius, ay = low ? hole.bottom - radius : hole.top + radius;
        // More than `by` points inside the round line, which is the straight edge away from the arc.
        const inside = (px, py, by) => {
          const dx = right ? px - ax : ax - px, dy = low ? py - ay : ay - py;
          return dx > 0 && dy > 0 ? Math.hypot(dx, dy) < radius - by : dx < radius - by && dy < radius - by;
        };
        let past = 0, covered = 0, bare = 0, deep = 0, clear = 0;
        for (let y = 0; y < cv.height; y++) for (let x = 0; x < cv.width; x++) {
          const px = clip.x + (x + 0.5) / k, py = clip.y + (y + 0.5) / k;
          const dx = right ? px - ax : ax - px, dy = low ? py - ay : ay - py;
          const a = d[(y * cv.width + x) * 4 + 3];
          if (dx > 0 && dy > 0 && Math.hypot(dx, dy) > radius + 1 / k) { past++; if (a > 250) covered++; if (a < 13) bare++; }
          else if (inside(px, py, 2)) { deep++; if (a < 13) clear++; }
        }
        return { past, covered, bare, deep, clear };
      }, { png, clip, hole, right, low, radius: hole.radii[i] }));
    }
    return all;
  };
  // The box between its corners, 2 points in from its edges: a page that covers the middle would hide
  // the plate however well its corners read. The desk's own first-visit card (DeskPlateHint) lies on
  // the plate on purpose, so its box is left out of the count, and its size is said: it may not grow
  // into an excuse. With no clear style in, the control, nothing here is clear.
  const middle = async () => {
    const clip = { x: rect.left + 2, y: rect.top + 2 + Math.max(...hole.radii), width: rect.width - 4, height: rect.height - 4 - 2 * Math.max(...hole.radii) };
    const png = (await page.screenshot({ omitBackground: true, type: 'png', clip })).toString('base64');
    return page.evaluate(async ({ png, clip }) => {
      const card = document.querySelector('[data-testid="desk-plate-hint"] > div')?.getBoundingClientRect();
      const im = new Image();
      await new Promise((ok, no) => { im.onload = ok; im.onerror = no; im.src = `data:image/png;base64,${png}`; });
      const cv = document.createElement('canvas');
      cv.width = im.width; cv.height = im.height;
      const cx = cv.getContext('2d', { willReadFrequently: true });
      cx.drawImage(im, 0, 0);
      const d = cx.getImageData(0, 0, cv.width, cv.height).data;
      const k = cv.width / clip.width;
      let px = 0, clear = 0, under = 0;
      for (let y = 0; y < cv.height; y++) for (let x = 0; x < cv.width; x++) {
        const at = clip.x + (x + 0.5) / k, down = clip.y + (y + 0.5) / k;
        if (card && at > card.left - 1 && at < card.right + 1 && down > card.top - 1 && down < card.bottom + 1) { under++; continue; }
        px++;
        if (d[(y * cv.width + x) * 4 + 3] < 13) clear++;
      }
      return { px, clear, under };
    }, { png, clip });
  };
  const was = await page.evaluate((id) => !!document.getElementById(id), CLEAR.id);
  const styled = await restyle(page, CLEAR.script);
  const fixed = await count();
  const mid = await middle();
  await restyle(page, strike(CLEAR.script, HOLE));
  const naive = await count();
  await restyle(page, null);
  const shut = await middle();
  // As it was found, so the lines read after this one read the same page.
  await restyle(page, was ? CLEAR.script : null);
  return { styled, radii: hole.radii, fixed, mid, shut, naive };
}

/** A video of its own on the page, a canvas's stream (a bar crossing a colour that turns), handed to the wall's pour. */
const POUR = () => {
  const c = document.createElement('canvas');
  c.width = 64; c.height = 64;
  const g = c.getContext('2d');
  let t = 0;
  window.__pourTick = setInterval(() => {
    t++;
    g.fillStyle = `hsl(${(t * 10) % 360} 80% 55%)`; g.fillRect(0, 0, 64, 64);
    g.fillStyle = '#fff'; g.fillRect((t * 4) % 64, 20, 12, 24);
  }, 33);
  const v = document.createElement('video');
  v.muted = true; v.playsInline = true;
  v.srcObject = c.captureStream(30);
  window.__pourVideo = v;
  window.chromaglassWall?.()?.pourVideo(v);
  return !!window.chromaglassWall?.();
};
/** The film: the fixture loop's bytes as a blob, played by the wall's own film. */
const FILM = async (b64) => {
  const bytes = Uint8Array.from(atob(b64), (ch) => ch.charCodeAt(0));
  const url = URL.createObjectURL(new Blob([bytes], { type: 'video/webm' }));
  await window.chromaglassWall?.()?.loadFilmUrl(url);
};
/** A still poured as dye, 48×24. */
const IMAGE = () => {
  const d = new ImageData(48, 24);
  for (let i = 0; i < d.data.length; i++) d.data[i] = i % 4 === 3 ? 255 : (i * 37) % 256;
  window.chromaglassWall?.()?.injectImage(d);
};
/** The mark: a 128×32 ramp, as `markTest` draws it. */
const MARK = () => {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 32;
  const g = c.getContext('2d');
  const ramp = g.createLinearGradient(0, 0, 128, 0);
  ramp.addColorStop(0, '#fff'); ramp.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = ramp; g.fillRect(0, 0, 128, 32);
  window.chromaglassWall?.()?.loadMark(c, 128, 32);
};
/** Whether the film's element and the poured video are really playing: ready, sized, and (read twice) moving on. */
const PLAYING = () => {
  const f = window.chromaglassWall?.()?.filmVideoEl?.() ?? null;
  const p = window.__pourVideo ?? null;
  const of = (v) => (v ? { ready: v.readyState, w: v.videoWidth, paused: v.paused, t: v.currentTime } : null);
  return { film: of(f), pour: of(p) };
};
/*
  The film's element, kept by the check, and what happens to it from here
  (13-native-6b-14i-2). The take-back check takes the element from the wall
  while the door's plate holds it, then counts the three events a film that
  was put down and picked up again cannot avoid: `pause` (the stop pauses
  it), `emptied` (its source was taken away or set again) and `loadstart` (a
  source was loaded, the same or another). A loop's wrap fires none of them
  (it seeks), so a film that only played on reads three zeros; measured on
  main before 14i-2: 1 emptied (the stop's own pause is not heard: emptying
  the element drops the event it had queued), and the element left paused
  with no source. The element is kept on `window` because after the take-back the
  page's engine finds no GPU here (the stand-in adapter answers "none") and
  the wall's handle is not the way to it.
*/
const FILM_WATCH = () => {
  const v = window.chromaglassWall?.()?.filmVideoEl?.() ?? null;
  window.__takeBackFilm = v;
  window.__takeBackFilmHeard = { pause: 0, emptied: 0, loadstart: 0 };
  if (!v) return false;
  for (const e of ['pause', 'emptied', 'loadstart']) v.addEventListener(e, () => { window.__takeBackFilmHeard[e]++; });
  return true;
};
const FIXTURE = readFileSync(new URL('./fixtures/video/loop-16x9.webm', import.meta.url)).toString('base64');
// The app's two scripts for the plate under the page, out of the Swift source (13-native-1h-13).
const ROOT = fileURLToPath(new URL('..', import.meta.url));
const COVER = coverScriptFromSource(ROOT);
const CLEAR = clearScriptFromSource(ROOT);

async function phase(browser, door) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  const said = [];
  page.on('pageerror', (e) => errors.push(`${door ? 'door' : 'control'}: ${String(e).slice(0, 200)}`));
  page.on('console', (m) => { if (/\[engine (mac|worker)\]/.test(m.text())) said.push(m.text().slice(0, 200)); });
  await page.addInitScript(INIT, door);
  await page.goto(`http://localhost:${PORT}/?${QUERY}${door ? '' : '&engine=worker'}`, { waitUntil: 'load' });
  const mp = () => page.evaluate(() => {
    const m = window.__mp;
    return { ...m, frameAsk: typeof window.__chromaglassFrame };
  });
  // The wall is up when its hook answers; the plate's half of the page is then open on its thread.
  const wall = await until(() => page.evaluate(() => !!window.chromaglassWall?.()), 60_000);
  const out = { door, errors, said, wall: !!wall };
  if (!wall) { out.end = await mp(); await page.close(); return out; }
  out.boot = await mp();
  /*
    The opening splash under the door (13-native-1h-13). What was reported,
    2026-12-24: in the Mac app the plate was lit and the page's black splash,
    "Starting the graphics", stood over it for a minute; a capture of the box at
    42 s read 33.7 of 255 where the same plate in its own window read 52.4. The
    splash leaves on the plate's first drawn frame, and that frame is drawn in
    the helper, where there is no page: until this fix nothing told the page,
    and only the sixty-second cap took the splash down. The engine now says
    `plateFrame` and the page's inbox answers it. No engine stands behind this
    door, so the check says the word itself, as the app passes the helper's
    lines on. Read here, seconds after the start, long before the cap could be
    the one that took it. The control is another of the engine's words said
    first (`staged`, false, which is what the page already holds): the splash
    must stand through it, so the line cannot pass on a splash that any line,
    or no line, takes down.
  */
  if (door) {
    /*
      What the page paints over the plate (13-native-1h-13), read by the script
      the Mac app runs in its own page (`PlateSeen.coverScript`, taken out of the
      Swift source so this is the app's text and not a copy), on the real built
      page. The app's plate lies under a see-through web view, so anything
      opaque the page paints at the plate's box hides it; the app's report
      carries this reading as `cover`, and `npm run plateseen` says "covered"
      from it. Three readings, each with a known answer. With the app's clear
      style in (the app sets it at document start) and the splash up, the plate
      is covered and the splash is named: that is the fault the owner's captures
      showed. After `plateFrame`, with the splash gone, nothing covers it: the
      page as a show sees it reads clear, so the script raises no false cover
      on the real page's own boxes. And with the clear style taken out again
      the page's own black covers it, which is the control for the second
      reading: "clear" is not what the script says of any page.
    */
    const cover = async () => JSON.parse(await page.evaluate(COVER));
    await page.evaluate(CLEAR.script);
    const read = () => ({
      up: !!document.getElementById('cg-intro'),
      out: window.__cgIntro?.out !== undefined,
      reason: window.__cgIntro?.reason ?? null,
      at: Math.round(performance.now()),
    });
    const first = await page.evaluate(async (readText) => {
      const read = eval(`(${readText})`);
      const say = (event) => window.__mpHear?.(JSON.stringify({ type: 'event', at: performance.now(), event }));
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      const before = read();
      say({ event: 'staged', staged: false });
      await wait(400);
      return { heard: typeof window.__mpHear === 'function', before, other: read() };
    }, read.toString());
    const coverUp = await cover();
    const after = await page.evaluate(async (readText) => {
      const read = eval(`(${readText})`);
      window.__mpHear?.(JSON.stringify({ type: 'event', at: performance.now(), event: { event: 'plateFrame' } }));
      // The fade is 0.9 s and the node leaves a second after the word (FADE_MS, src/lib/intro.ts).
      await new Promise((r) => setTimeout(r, 1800));
      return read();
    }, read.toString());
    const coverGone = await cover();
    /*
      The picture, a second witness that shares nothing with the cover reading
      (13-native-1h-13). The reading walks the page's boxes and their styles;
      this asks the browser for what it actually painted, with no backdrop under
      the page (`omitBackground`), so a pixel the page left clear comes back with
      no alpha, which is exactly where the app's Metal plate would show. Four
      pictures of the same page a moment apart: the app's clear style in; the
      style as it was before this item (the desk's rule struck out); the obvious
      fix (the desk's background simply taken off, nothing painted back); and no
      style at all, which is the desk as a browser draws it. Two questions: is
      the plate's box clear, and is everything outside it what the desk drew
      without the style. The struck-out styles are made from the app's own text,
      and a rule that is not found throws: a control that quietly ran the real
      style would agree with it and prove nothing.
    */
    const naive = strike(CLEAR.script, HOLE);
    const before13 = strike(naive, ', [data-desk]:has([data-plate-hole])');
    const shot = async () => (await page.screenshot({ omitBackground: true, type: 'png' })).toString('base64');
    const styledIn = await page.evaluate((id) => !!document.getElementById(id), CLEAR.id);
    const shotIn = await shot();
    await restyle(page, before13);
    const shotOld = await shot();
    await restyle(page, naive);
    const shotNaive = await shot();
    const styled = styledIn && (await restyle(page, null)) === false;
    const coverBare = await cover();
    const shotBare = await shot();
    const probe = await browser.newPage();
    const versus = (a, b) => probe.evaluate(async ({ a, b, box, wide }) => {
      const pixels = async (b64) => {
        const blob = new Blob([Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))], { type: 'image/png' });
        const bmp = await createImageBitmap(blob, { premultiplyAlpha: 'none' });
        const cv = new OffscreenCanvas(bmp.width, bmp.height);
        const cx = cv.getContext('2d', { willReadFrequently: true });
        cx.drawImage(bmp, 0, 0);
        return cx.getImageData(0, 0, bmp.width, bmp.height);
      };
      const [A, B] = [await pixels(a), await pixels(b)];
      if (A.width !== B.width || A.height !== B.height) return null;
      const k = A.width / wide;
      const [x0, y0, x1, y1] = [box[0] * k, box[1] * k, (box[0] + box[2]) * k, (box[1] + box[3]) * k];
      let inside = 0, clear = 0, outside = 0, changed = 0, bare = 0;
      for (let y = 0; y < A.height; y++) {
        for (let x = 0; x < A.width; x++) {
          const i = (y * A.width + x) * 4;
          // Four pixels of margin either way: the hole's hairline and the rounded corners
          // belong to neither question.
          if (x >= x0 && x < x1 && y >= y0 && y < y1) {
            inside++;
            if (A.data[i + 3] < 13) clear++;
          } else if (x < x0 - 4 || x >= x1 + 4 || y < y0 - 4 || y >= y1 + 4) {
            outside++;
            if (A.data[i + 3] < 13) bare++;
            if (Math.max(Math.abs(A.data[i] - B.data[i]), Math.abs(A.data[i + 1] - B.data[i + 1]), Math.abs(A.data[i + 2] - B.data[i + 2]), Math.abs(A.data[i + 3] - B.data[i + 3])) > 2) changed++;
          }
        }
      }
      return { clear: clear / inside, changed: changed / outside, bare: bare / outside, inside, outside };
    }, { a, b, box: coverGone.box, wide: 1280 });
    const glass = coverGone?.box?.length === 4
      ? { fixed: await versus(shotIn, shotBare), old: await versus(shotOld, shotBare), naive: await versus(shotNaive, shotBare), still: await versus(shotBare, shotBare) }
      : null;
    await probe.close();
    out.splash = { ...first, after, styled, coverUp, coverGone, coverBare, glass };
  }
  /*
    The small words (13-native-6c-5): the window resized (a real resize, the
    viewport made smaller, so the plate's box moves too), the tab's
    visibility said and the licence changed, as the browser and the account
    say them. The control's thread is seen to get `resize`, `visibility` and
    `license` from these; under the door none of them may leave the page, and
    the new box (`rect`) still must, since the helper places its layer by it.
  */
  const rectBefore = out.boot.types.rect ?? 0;
  await page.setViewportSize({ width: 1200, height: 680 });
  await page.evaluate(() => {
    document.dispatchEvent(new Event('visibilitychange'));
    window.dispatchEvent(new Event('chromaglass:license-changed'));
    // A key no desk listens for: every key is a sound in the room, so its mark is posted to a worker's ear (50d-5e-6c).
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'F13' }));
  });
  await page.waitForTimeout(500);
  out.small = await mp();
  out.rectMoved = (out.small.types.rect ?? 0) - rectBefore;
  // The box the door last got, before and after: a narrower one is the resize's, not some other layout pass's.
  out.rectBox = { before: out.boot.rect, after: out.small.rect };

  await page.evaluate(FILM, FIXTURE);
  out.poured = await page.evaluate(POUR);
  // Playing: both ready and sized, the pour not paused, and the film's clock moved between two reads.
  const a = await until(async () => {
    const p = await page.evaluate(PLAYING);
    return p.film && p.pour && p.film.ready >= 2 && p.film.w > 0 && p.pour.ready >= 2 && p.pour.w > 0 && !p.pour.paused ? p : null;
  }, 30_000);
  const before = await mp();
  await page.evaluate(IMAGE);
  await page.evaluate(MARK);
  await page.waitForTimeout(PLAY_MS);
  const b = await page.evaluate(PLAYING);
  out.playing = { a, b, moved: !!a && !!b.film && b.film.t !== a.film.t && !!b.pour && b.pour.t !== a.pour.t };
  out.bitmapsWhilePlaying = (await mp()).bitmaps - before.bitmaps;
  // The frame ask, called as the projector would call it, where the page offers one. A `draw` is
  // posted from nowhere else, so without these calls "no draw" would hold on any code at all.
  out.asked = await page.evaluate((n) => {
    const ask = window.__chromaglassFrame;
    if (typeof ask !== 'function') return 0;
    for (let i = 0; i < n; i++) ask(performance.now());
    return n;
  }, ASKS);
  await page.waitForTimeout(300);
  out.end = await mp();
  // The counter itself: one bitmap the check makes on the page moves it by one.
  out.counted = await page.evaluate(async () => {
    const n = window.__mp.bitmaps;
    (await createImageBitmap(new ImageData(2, 2))).close();
    return window.__mp.bitmaps - n;
  });
  await page.close();
  return out;
}

/*
  The plain address (13-native-6c-6): no door and no `?engine=worker`, so the
  wall's engine is the page's own and the page asks for a GPU as it starts,
  before the app's code has arrived. This is line 1, the control that the
  counter counts an ask the start makes: the worker's address asks none since
  6c-6, so it can no longer be the one. Only the asks are read, for the start's
  ask is made before any of the app runs; the stand-in adapter answers "none",
  so the plate never comes up and nothing else here would mean anything.
*/
async function plain(browser) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(`plain: ${String(e).slice(0, 200)}`));
  await page.addInitScript(INIT, false);
  await page.goto(`http://localhost:${PORT}/?${QUERY}`, { waitUntil: 'load' });
  const asked = await until(() => page.evaluate(() => window.__mp.adapter || null), 15_000);
  await page.close();
  return { errors, adapter: asked ?? 0 };
}

/*
  The Design desk's Preview with a wall up (13-native-6c-2). While a wall is up
  and the desk is in Preview, the page hides the wall's plate from the desk and
  mounts a second one, the draft (`key="draft"`, canvas `liquid-canvas-draft`),
  in the desk's preview box. Until this item that second plate was the page's
  own engine whatever drew the wall's: an opaque canvas over the Metal layer
  and the one place the page still asked for a GPU. With the Preview's door it
  goes to a second helper the same way the wall's goes to the first.

  `door` is 'both' (the app with its plate under the page) or true (the wall's
  door alone: the app as a debug `--from-page` run leaves it, and this phase's
  control). The wall is raised as the desk raises it (Preview, then
  Control+Enter, a projector window: `npm run draftwall` is that path's own
  check), the counts are read once the draft's frame is up, then the desk goes
  back to Live, and to Preview once more, since the app keeps one helper for
  every Preview of a launch and each must open on it again.
*/
async function preview(browser, door) {
  const name = door === 'both' ? 'preview door' : 'preview control';
  // Three pixels to a point with both doors: what a round corner leaves over is under two points
  // deep, a handful of pixels at one to a point and enough to count at three.
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: door === 'both' ? 3 : 1 });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(`${name}: ${String(e).slice(0, 200)}`));
  await page.addInitScript(INIT, door);
  await page.goto(`http://localhost:${PORT}/?${QUERY}`, { waitUntil: 'load' });
  const read = () => page.evaluate(() => {
    const m = window.__mp;
    const box = (sel) => {
      const el = document.querySelector(sel);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { left: r.left, top: r.top, width: r.width, height: r.height, hidden: getComputedStyle(el).visibility === 'hidden' };
    };
    return {
      adapter: m.adapter, types: { ...m.types }, roles: [...m.roles], unread: m.unread,
      draft: m.draft && { types: { ...m.draft.types }, roles: [...m.draft.roles], rect: m.draft.rect, unread: m.draft.unread, listening: m.draft.listening },
      frame: box('[data-testid="plate-frame-draft"]'), canvas: box('canvas#liquid-canvas-draft'), main: box('[data-testid="plate-frame"]'),
    };
  });
  const out = { door, errors };
  out.wall = !!(await until(() => page.evaluate(() => !!window.chromaglassWall?.()), 60_000));
  const draftUp = () => page.waitForFunction(() => !!document.querySelector('canvas#liquid-canvas-draft'), null, { timeout: 15_000 }).then(() => true, () => false);
  const draftGone = () => page.waitForFunction(() => !document.querySelector('canvas#liquid-canvas-draft'), null, { timeout: 15_000 }).then(() => true, () => false);
  try {
    if (!out.wall) return out;
    await page.click('[data-testid="plate-mode-segmented-preview"]');
    await page.waitForTimeout(300);
    out.before = await read();
    const [wall] = await Promise.all([
      page.waitForEvent('popup', { timeout: 30_000 }),
      page.keyboard.press('Control+Enter'),
    ]);
    await wall.waitForLoadState('load');
    await wall.waitForSelector('[data-testid="cast-display"]', { timeout: 30_000 }).catch(() => {});
    out.up = await draftUp();
    await page.waitForTimeout(1500);
    out.drafting = await read();
    if (door === 'both') out.corners = await corners(page, out.drafting.draft?.rect);
    await page.click('[data-testid="plate-mode-segmented-live"]');
    out.gone = await draftGone();
    await page.waitForTimeout(500);
    out.live = await read();
    await page.click('[data-testid="plate-mode-segmented-preview"]');
    out.again = await draftUp();
    await page.waitForTimeout(1000);
    out.second = await read();
  } catch (e) {
    out.threw = String(e).slice(0, 200);
  } finally {
    await context.close();
  }
  return out;
}

/*
  The take-back in place (13-native-6b-14i): see the header. `door` true is
  the app with its plate behind the page; 'both' is that with the Design
  desk's Preview up on its own door too (raised as `preview` raises it), so
  that the draft's plate is seen to come back as well; false is the control,
  the plain address with no door, where the page's own engine took the
  start's adapter ask as it mounted, so a plate mounted again by the event
  would be seen asking once more. The tab chosen is any tab of the desk's
  strip that is not the current one, so the check does not hang on a tab's
  name.
*/
/* The page spells the event once, in src/lib/macApp.ts, since 13-native-9c-3:
   the live console in src/lib/ hears the same take-back to hand the stream's
   picture back to the page's encoder, and src/lib/ cannot import from
   src/components/, so plateMac.ts now re-exports the name from there. The
   check reads the spelling where it is written, as macshell-plate does. */
const TAKEN_BACK = readFileSync(new URL('../src/lib/macApp.ts', import.meta.url), 'utf8').match(/PLATE_TAKEN_BACK = '([^']+)'/)?.[1];
async function takeBack(browser, door) {
  const name = door === 'both' ? 'take-back with the Preview' : door ? 'take-back' : 'take-back control';
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(`${name}: ${String(e).slice(0, 200)}`));
  await page.addInitScript(INIT, door);
  await page.goto(`http://localhost:${PORT}/?${QUERY}`, { waitUntil: 'load' });
  const out = { door, errors, event: TAKEN_BACK };
  const read = () => page.evaluate(() => {
    const c = document.querySelector('canvas#liquid-canvas');
    const g = document.querySelector('canvas#liquid-canvas-draft');
    const tab = document.querySelector('[data-testid^="mode-segmented-"][role="tab"][aria-selected="true"]');
    const m = window.__mp;
    return {
      adapter: m.adapter, types: { ...m.types }, roles: [...m.roles],
      draft: m.draft && { types: { ...m.draft.types }, roles: [...m.draft.roles] },
      stayed: window.__takeBackMark === 1, canvas: !!c, oldCanvas: !!c && c.__takeBackMark === 1,
      draftCanvas: !!g, oldDraftCanvas: !!g && g.__takeBackMark === 1,
      tab: tab?.getAttribute('data-testid') ?? null,
      // The desk's own Lost slot (13-native-6b-14j): the page's word that
      // the Metal helper went, where the app's eight-second note used to be
      // the only sign.
      lost: document.querySelector('[data-testid="stage-slot-lost"]')?.textContent ?? null,
      // The film through the take-back (13-native-6b-14i-2): the element the
      // check took from the wall before the event, what it is doing now, what
      // it has been through since (`FILM_WATCH`), and whether the plate
      // mounted at this moment holds that same element as its film.
      film: (() => {
        const v = window.__takeBackFilm ?? null;
        if (!v) return null;
        const held = window.__cgVideo?.() ?? null;
        return { ready: v.readyState, w: v.videoWidth, paused: v.paused, t: v.currentTime, sourced: !!v.currentSrc && v.hasAttribute('src'), heard: { ...window.__takeBackFilmHeard }, held: !!held && held.film === v, kind: held?.filmKind ?? null };
      })(),
    };
  });
  const mark = () => page.evaluate(() => {
    window.__takeBackMark = 1;
    for (const c of document.querySelectorAll('canvas#liquid-canvas, canvas#liquid-canvas-draft')) c.__takeBackMark = 1;
  });
  const fire = (n) => page.evaluate((e) => !window.dispatchEvent(new Event(e, { cancelable: true })), n);
  try {
    if (!TAKEN_BACK) return out;
    if (door) {
      out.wall = !!(await until(() => page.evaluate(() => !!window.chromaglassWall?.()), 60_000));
      if (!out.wall) return out;
    } else {
      // The stand-in adapter answers "none", so the wall never comes up here:
      // wait for the ask the page's own engine makes as it mounts, then for
      // the plate's canvas.
      out.wall = !!(await until(() => page.evaluate(() => window.__mp.adapter || null), 15_000));
      await page.waitForTimeout(1500);
    }
    if (door === 'both') {
      await page.click('[data-testid="plate-mode-segmented-preview"]');
      await page.waitForTimeout(300);
      const [wall] = await Promise.all([
        page.waitForEvent('popup', { timeout: 30_000 }),
        page.keyboard.press('Control+Enter'),
      ]);
      await wall.waitForLoadState('load');
      out.up = await page.waitForFunction(() => !!document.querySelector('canvas#liquid-canvas-draft'), null, { timeout: 15_000 }).then(() => true, () => false);
      await page.waitForTimeout(1500);
    } else if (door) {
      // Another tab than the current one: the app's state the reload used to lose.
      out.tab = await page.evaluate(() => {
        const t = [...document.querySelectorAll('[data-testid^="mode-segmented-"][role="tab"]')].find((b) => b.getAttribute('aria-selected') !== 'true');
        t?.click();
        return t?.getAttribute('data-testid') ?? null;
      });
      await page.waitForTimeout(500);
      // A film on the plate, playing, before the plate is taken back (13-native-6b-14i-2).
      await page.evaluate(FILM, FIXTURE);
      out.filmUp = !!(await until(async () => {
        const a = (await page.evaluate(PLAYING)).film;
        await page.waitForTimeout(250);
        const b = (await page.evaluate(PLAYING)).film;
        return (a && b && b.ready >= 2 && b.w > 0 && !b.paused && b.t !== a.t) || null;
      }, 15_000));
      await page.evaluate(FILM_WATCH);
    }
    await mark();
    out.before = await read();
    // The hook the plate set as it mounted is taken away once "before" is
    // read: a plate does not remove it when it unmounts, and the old plate's
    // closure reads the same kept boxes the new one is handed, so left in
    // place it would say "held" of a film that no plate mounted since holds
    // (a check-skeptic finding on line 17b). Only a plate that mounts after
    // this sets it again.
    await page.evaluate(() => { delete window.__cgVideo; });
    out.taken = await fire(TAKEN_BACK);
    // The page's own engine asks for an adapter as it mounts: the door's plate never does.
    if (door) await until(() => page.evaluate((n) => window.__mp.adapter > n || null, out.before.adapter), 15_000);
    await page.waitForTimeout(1500);
    out.after = await read();
    if (door === true) {
      // The film's time read again a little later: a film that plays on has moved.
      await page.waitForTimeout(400);
      out.later = await read();
      await mark();
      out.takenAgain = await fire(TAKEN_BACK);
      await page.waitForTimeout(1500);
      out.again = await read();
    }
  } catch (e) {
    out.threw = String(e).slice(0, 200);
  } finally {
    await context.close();
  }
  return out;
}

const server = spawn('./node_modules/.bin/vite', ['preview', '--port', String(PORT), '--strictPort'], { detached: true, stdio: 'ignore' });
const stopServer = () => { try { process.kill(-server.pid, 'SIGKILL'); } catch { /* gone */ } };
try {
  await untilServing(PORT, { child: server });
  // No gesture starts a video in a check. And text is smoothed in grey, as it
  // is on the Mac the app runs on: where the machine's fonts ask for subpixel
  // text (GitHub's Ubuntu runner), Chromium draws it with coloured edges on an
  // opaque page and in grey on a see-through one, so line 8d read the edges of
  // the desk's letters as 5% of the desk changed (19ak-88).
  const browser = await launchChromium(chromium, { args: ['--autoplay-policy=no-user-gesture-required', '--disable-lcd-text'] });
  try {
    const p0 = await plain(browser);
    const c = await phase(browser, false);
    const d = await phase(browser, true);
    const play = (o) => (o.playing?.a
      ? `film ready ${o.playing.b.film?.ready} ${o.playing.b.film?.w} px at ${o.playing.a.film.t.toFixed(2)} then ${o.playing.b.film?.t.toFixed(2)} s; pour ready ${o.playing.b.pour?.ready} at ${o.playing.a.pour.t.toFixed(2)} then ${o.playing.b.pour?.t.toFixed(2)} s`
      : `not playing (wall ${o.wall})`);
    const kept = (o, type) => o.said.some((s) => s.includes(`[engine mac] ${type} stays on the page`));
    // What the page says, once each, that it went without. A zero of bitmaps passes as well on a
    // pump that never reached a ready film as on one that reached it and made none; these lines
    // are printed from inside the branches that would have made the bitmap, so both said is
    // the film's frame and the pour's frame each arriving and being refused.
    // The mark and the still were two more until 37x-12e and 13-native-6c-4: they cross as their pixels
    // now, and the line below holds them to that.
    const WITHOUT = ['the film\'s frames', 'the poured video\'s frames'];
    const unsaid = WITHOUT.filter((w) => !d.said.some((s) => s.includes(`[engine mac] ${w} not made on the page`)));

    line('control: on a plain address (the page\'s own engine) the page asks for a GPU adapter as it starts',
      p0.adapter >= 1, `${p0.adapter} asks`);
    line('worker: under ?engine=worker the page asks for no GPU adapter (the worker asks for its own)',
      c.wall && c.boot.adapter === 0 && c.end.adapter === 0, `${c.end.adapter} asks${c.wall ? '' : '; the wall never came up'}`);
    const w = c.end.worker ?? {};
    const n = (k) => w[k] ?? 0;
    const sw = c.small?.worker ?? {};
    // `frame` and `calls` come with the plate's mount (its box in the frame, the checks' hooks), the
    // others from the events above: seen sent here, so the door's zero below is the door's.
    const SMALL = ['resize', 'visibility', 'license', 'frame', 'calls', 'handMark'];
    line('control: a resize, the tab\'s visibility, the licence changing, a key pressed, the plate\'s frame and its calls each reach the worker\'s thread',
      SMALL.every((k) => (sw[k] ?? 0) >= 1), SMALL.map((k) => `${k} ${sw[k] ?? 0}`).join(', '));
    line('control: the film and the pour play and the page posts their frames, the still and the mark to a thread that takes them',
      !!c.playing?.moved && n('picture:film') >= FRAMES_MIN && n('pour:frame') >= FRAMES_MIN && n('picture:image') >= 1 && n('picture:mark') >= 1
        && c.bitmapsWhilePlaying >= 2 * FRAMES_MIN && c.counted === 1,
      `posted: film frames ${n('picture:film')}, pour frames ${n('pour:frame')}, still ${n('picture:image')}, mark ${n('picture:mark')}; ${c.bitmapsWhilePlaying ?? 'no'} bitmaps in ${PLAY_MS / 1000} s; ${play(c)}; the counter moved ${c.counted} for one made here`);
    line('control: the page offers the projector\'s frame ask, and asked, it posts a draw each time',
      c.end.frameAsk === 'function' && c.asked === ASKS && n('draw') === ASKS,
      `frame ask ${c.end.frameAsk}; asked ${c.asked ?? 0} times, ${n('draw')} draws posted to the thread`);

    const t = d.end.types ?? {};
    line('door: the plate went to the door (open, hello, rect and settings crossed, and the film\'s kind)',
      d.wall && d.end.listening >= 1 && t.open === 1 && t.hello >= 1 && t.rect >= 1 && t.settings >= 1 && d.end.films.includes('file') && d.end.unread === 0,
      `open ${t.open ?? 0}, hello ${t.hello ?? 0}, rect ${t.rect ?? 0}, settings ${t.settings ?? 0}, film kinds [${(d.end.films ?? []).join(', ')}]`);
    line('door: the page asked for no GPU adapter', d.end.adapter === 0, `${d.end.adapter} asks`);
    line('door: with the film and the pour playing and a still and the mark given, the page made no bitmap',
      !!d.playing?.moved && d.end.bitmaps === 0 && d.counted === 1 && unsaid.length === 0,
      `${d.end.bitmaps} bitmaps (${d.bitmapsWhilePlaying ?? 'no'} while playing); ${play(d)}; the counter moved ${d.counted} for one made here; ${unsaid.length ? `the page never said it went without ${unsaid.join(', ')}` : 'the page said it went without both'}${d.end.bitmapStacks?.length ? `; from ${d.end.bitmapStacks[0]}` : ''}`);
    // Two pictures cross, each once, as text a line can carry: the mark at the 128 by 32 it was given
    // (`MARK`, 37x-12e) and the still at its 48 by 24 (`IMAGE`, 13-native-6c-4), four bytes to a pixel.
    // Anything else posted, a second mark or still too, is a stray.
    const pics = d.end.pictures ?? [];
    const mark = pics.find((q) => q.use === 'mark');
    const still = pics.find((q) => q.use === 'image');
    const markSent = mark?.kind === 'pixels' && mark.width === 128 && mark.height === 32
      && mark.bytes === 128 * 32 * 4 && mark.set > mark.bytes / 4 && mark.off <= 4;
    const stillSent = still?.kind === 'pixels' && still.width === 48 && still.height === 24 && still.bytes === 48 * 24 * 4 && still.wrong === 0;
    const others = pics.filter((q) => q !== mark && q !== still).map((q) => `${q.use} as ${q.kind}`);
    const dropped = ['picture', 'draw'].filter((k) => kept(d, k));
    line('door: the mark and the still cross once each, as their pixels at their own size, and no other picture, pour frame or draw was posted, to the door or short of it',
      d.wall && markSent && stillSent && pics.length === 2 && (t.picture ?? 0) === 2 && !t.draw && dropped.length === 0,
      `${pics.map((q) => `${q.use} as ${q.kind} ${q.width ?? '?'}x${q.height ?? '?'}, ${q.bytes} bytes, ${q.set} set, ${q.use === 'mark' ? `alpha within ${Math.round(q.off * 10) / 10} of 255 of the ramp drawn` : `${q.wrong} not the still's own`}`).join('; ') || 'no picture'}; others ${others.length ? others.join(', ') : 'none'}; draws ${t.draw ?? 0}; kept on the page ${dropped.length ? dropped.join(', ') : 'none'}`);
    const st = d.small?.types ?? {};
    // `media` has no control beside it: a headless browser's screen never changes its range.
    const leaked = [...SMALL, 'media'].filter((k) => t[k] || kept(d, k));
    const rb = d.rectBox;
    line('door: the small words (resize, visibility, licence, frame, calls, hand marks, media) stay on the page, unposted, and the new box crosses',
      d.wall && leaked.length === 0 && d.rectMoved >= 1 && !!rb?.before && !!rb?.after && rb.after.width < rb.before.width,
      `${leaked.length ? `posted: ${leaked.map((k) => `${k} (${t[k] ? `${t[k]} crossed` : 'kept at the door'})`).join(', ')}` : 'none posted'}; rect ${d.rectMoved ?? 0} after the resize (${st.rect ?? 0} in all by then), width ${rb?.before?.width?.toFixed?.(0) ?? '?'} to ${rb?.after?.width?.toFixed?.(0) ?? '?'}`);
    line('door: the projector\'s frame ask is not set',
      d.wall && d.end.frameAsk === 'undefined' && d.asked === 0, `frame ask ${d.end.frameAsk}`);
    const sp = d.splash;
    const spSay = (r) => (r ? `${r.up ? 'up' : 'gone'}${r.out ? ` (out: ${r.reason})` : ''} at ${(r.at / 1000).toFixed(1)} s` : 'unread');
    line('door: the splash stands until the engine says its first frame is drawn, then leaves (and stands through another word, the control)',
      d.wall && !!sp?.heard && sp.before.up && !sp.before.out && sp.other.up && !sp.other.out
        && sp.after.out && sp.after.reason === 'plate' && !sp.after.up && sp.after.at < 55_000,
      `before ${spSay(sp?.before)}; after \`staged\` ${spSay(sp?.other)}; after \`plateFrame\` ${spSay(sp?.after)}${sp?.heard ? '' : '; the door kept no listener'}`);
    const cvSay = (c) => (c ? `${Math.round(c.covered * 5)} of 5 points${c.by?.length ? ` by ${c.by.join(', ')}` : ''}${c.unread?.length ? ` (unread: ${c.unread.join(', ')})` : ''}, ${c.ms} ms` : 'unread');
    const up = sp?.coverUp, gone = sp?.coverGone, bare = sp?.coverBare;
    // The real page's three answers through `npm run plateseen`'s own verdict, under a made
    // surface that is lit, alive and just drawn: the only thing left to decide the word is what
    // this page says of the plate's box and of what it paints over it (13-native-1h-13; the
    // verdict's made pages are 1000 by 800 with a box put there by hand, this one is the app's).
    const word = (cover) => verdict({ under: true, showing: true, frames: 1, helperEnded: false, frameAge: 0,
      lit: { mean: 0.3, share: 0.9, peak: 1, samples: 2304 }, cover }).verdict;
    const words = [up, gone, bare].map(word);
    line('door: the app\'s cover reading on this page says the splash covers the plate while it stands, nothing does once it has left, and the page\'s own black does with the app\'s clear style out (the control)',
      d.wall && !!sp?.styled && !!up?.canvas && up.covered === 1 && up.by.includes('#cg-intro')
        && !!gone?.canvas && gone.covered === 0 && gone.by.length === 0
        && !!bare?.canvas && bare.covered === 1 && !bare.by.includes('#cg-intro') && bare.by.length > 0
        && [up, gone, bare].every((c) => c.box[2] > 100 && c.box[3] > 100 && c.ms < 50)
        && words.join(' / ') === 'covered / lit / covered',
      `splash up: ${cvSay(up)}; splash gone: ${cvSay(gone)}; clear style out: ${cvSay(bare)}; the verdict's words ${words.join(' / ')}; the plate's box ${gone?.box ? `${Math.round(gone.box[2])} x ${Math.round(gone.box[3])}` : 'unread'}${gone?.view ? ` in a view ${gone.view.join(' x ')}` : ''}${sp?.styled ? '' : '; the clear style was not in the page'}`);
    const gl = sp?.glass;
    const pct = (v) => (v === undefined || v === null ? '?' : `${(v * 100).toFixed(2)}%`);
    const glSay = (g) => (g ? `box ${pct(g.clear)} clear, outside ${pct(g.changed)} changed and ${pct(g.bare)} clear` : 'unread');
    line('door: in the picture of this page with no backdrop the plate\'s box is clear with the app\'s clear style in and the desk around it is drawn as without the style; the style as it was leaves the box painted and the desk\'s background simply taken off leaves the desk clear (the controls)',
      d.wall && !!sp?.styled && !!gl?.fixed && !!gl.old && !!gl.naive && !!gl.still
        && gl.fixed.clear >= GLASS_CLEAR && gl.fixed.changed <= GLASS_CHANGED && gl.fixed.bare <= GLASS_CHANGED
        && gl.old.clear <= GLASS_PAINTED
        && gl.naive.clear >= GLASS_CLEAR && gl.naive.bare > GLASS_BARE
        && gl.still.clear <= GLASS_PAINTED && gl.still.changed === 0
        && gl.fixed.inside > 10_000 && gl.fixed.outside > 100_000,
      `clear style in: ${glSay(gl?.fixed)}; as it was: ${glSay(gl?.old)}; background only off: ${glSay(gl?.naive)}; no style: ${glSay(gl?.still)}; ${gl?.fixed ? `${gl.fixed.inside} px in the box, ${gl.fixed.outside} outside` : 'no picture'}`);

    // The Preview with a wall up (13-native-6c-2): the wall's door alone, then both.
    const pc = await preview(browser, true);
    const pd = await preview(browser, 'both');
    const tb = await takeBack(browser, true);
    const tp = await takeBack(browser, 'both');
    const tc = await takeBack(browser, false);
    const count = (o, k) => o?.types?.[k] ?? 0;
    const why = (o) => (o.threw ? `threw: ${o.threw}` : !o.wall ? 'the wall never came up' : !o.up ? 'the Preview\'s plate never mounted' : '');
    /*
      The control's bar is the ask this item removes, seen being made: the
      Preview's plate mounts, and at that the page asks for a GPU adapter
      it had not asked for before (the wall's door stops the early ask and
      the wall's own engine, so the count stands at none until the draft
      mounts). The wall's plate is still at its door, one open, so what asked
      is the Preview's.
    */
    const cAsked = (pc.drafting?.adapter ?? 0) - (pc.before?.adapter ?? 0);
    line('preview control: with the wall\'s door alone, the Preview\'s plate is the page\'s own engine, and asks for a GPU adapter',
      !!pc.up && pc.before?.adapter === 0 && cAsked >= 1 && pc.drafting.draft === null && count(pc.drafting, 'open') === 1 && !!pc.drafting.main?.hidden,
      why(pc) || `${pc.before?.adapter} asks before the Preview's plate, ${pc.drafting?.adapter} with it up; the wall's door took ${count(pc.drafting, 'open')} open; the wall's plate ${pc.drafting?.main?.hidden ? 'hidden from the desk' : 'not hidden'}`);
    const g = pd.drafting?.draft;
    const near = (a, b) => !!a && !!b && ['left', 'top', 'width', 'height'].every((k) => Math.abs(a[k] - b[k]) < 1);
    line('preview door: the Preview\'s plate went to its own door, as the draft (open, hello, rect and settings crossed there)',
      !!pd.up && !!g && g.listening >= 1 && count(g, 'open') === 1 && g.roles.join() === 'draft' && count(g, 'hello') >= 1 && count(g, 'rect') >= 1 && count(g, 'settings') >= 1 && g.unread === 0,
      why(pd) || (g ? `open ${count(g, 'open')} as [${g.roles.join(', ')}], hello ${count(g, 'hello')}, rect ${count(g, 'rect')}, settings ${count(g, 'settings')}` : 'no Preview door'));
    line('preview door: the box it posted is where the Preview\'s canvas lies, in the desk\'s preview, with size',
      !!g && near(g.rect, pd.drafting.canvas) && pd.drafting.canvas.width > 100 && pd.drafting.canvas.height > 50 && !pd.drafting.canvas.hidden,
      g?.rect && pd.drafting.canvas ? `posted ${g.rect.left.toFixed(0)},${g.rect.top.toFixed(0)} ${g.rect.width.toFixed(0)}x${g.rect.height.toFixed(0)}; the canvas ${pd.drafting.canvas.left.toFixed(0)},${pd.drafting.canvas.top.toFixed(0)} ${pd.drafting.canvas.width.toFixed(0)}x${pd.drafting.canvas.height.toFixed(0)}` : 'no box to read');
    const cn = pd.corners;
    const sum = (set, k) => (set ?? []).reduce((n, q) => n + q[k], 0);
    const cnSay = (set) => (set ? `${sum(set, 'covered')} of ${sum(set, 'past')} px past the round line covered, ${sum(set, 'bare')} bare, ${set.map((q) => q.covered).join('/')} a corner; inside ${sum(set, 'clear')} of ${sum(set, 'deep')} clear` : 'unread');
    line('preview door: the four corners of the posted box past the desk\'s round line are covered by the page and the box inside is clear, so the app\'s square layer shows round; with the desk\'s background only taken off they are bare (the control)',
      !!cn?.styled && cn.radii.every((q) => q > 0) && cn.fixed.length === 4 && cn.naive.length === 4
        && cn.fixed.every((q) => q.past >= 12 && q.covered === q.past && q.deep > 0 && q.clear === q.deep)
        && cn.mid.px > 10000 && cn.mid.clear === cn.mid.px && cn.mid.under < cn.mid.px / 8 && cn.shut.clear === 0
        && cn.naive.every((q) => q.past >= 12 && q.bare === q.past),
      why(pd) || (cn ? `radius ${cn.radii.join('/')}; clear style in: ${cnSay(cn.fixed)}, the middle ${cn.mid.clear} of ${cn.mid.px} clear beside the tip card's ${cn.mid.under} (${cn.shut.clear} with no style); background only off: ${cnSay(cn.naive)}` : 'no box or no hole to read'));
    line('preview door: the wall\'s plate stayed at its own door, opened once as the show, and never closed',
      !!pd.up && count(pd.second, 'open') === 1 && pd.second.roles.join() === 'show' && count(pd.second, 'close') === 0 && pd.second.unread === 0,
      why(pd) || `open ${count(pd.second, 'open')} as [${(pd.second?.roles ?? []).join(', ')}], close ${count(pd.second, 'close')}`);
    line('preview door: the page asked for no GPU adapter, through two Previews',
      !!pd.up && !!pd.again && pd.second?.adapter === 0, why(pd) || `${pd.second?.adapter} asks`);
    const l = pd.live?.draft;
    const s2 = pd.second?.draft;
    line('preview door: leaving Preview closes its engine at its door, and the next Preview opens there again',
      !!pd.gone && !!l && count(l, 'close') === 1 && count(l, 'open') === 1 && !!pd.again && !!s2 && count(s2, 'open') === 2 && s2.roles.join() === 'draft,draft' && count(s2, 'close') === 1,
      why(pd) || `back in Live: open ${count(l, 'open')}, close ${count(l, 'close')}; in Preview again: open ${count(s2, 'open')}, close ${count(s2, 'close')}`);
    const tbWhy = (o) => (!o.event ? 'no event name in lib/macApp.ts' : !o.wall ? 'the wall never came up' : o.threw ? `threw: ${o.threw}` : '');
    line('take-back: the page takes the plate back in place, with no reload and the desk\'s tab kept',
      !!tb.taken && !!tb.tab && !!tb.after?.stayed && tb.after.tab === tb.tab && tb.before?.tab === tb.tab,
      tbWhy(tb) || `taken ${tb.taken}; window mark kept ${tb.after?.stayed}; tab ${tb.tab} then ${tb.after?.tab}`);
    const opens = (o) => o?.types?.open ?? 0;
    const closes = (o) => o?.types?.close ?? 0;
    line('take-back: the plate mounts again on the page\'s own engine, the door hears close and no second open',
      !!tb.after?.canvas && !tb.after.oldCanvas && tb.after.adapter > tb.before.adapter && opens(tb.before) === 1 && opens(tb.after) === 1 && closes(tb.after) === closes(tb.before) + 1,
      tbWhy(tb) || `new canvas ${!!tb.after?.canvas && !tb.after.oldCanvas}; adapter asks ${tb.before?.adapter} then ${tb.after?.adapter}; open ${opens(tb.before)} then ${opens(tb.after)}, close ${closes(tb.before)} then ${closes(tb.after)}`);
    line('take-back: a second take-back is answered taken and mounts nothing',
      !!tb.takenAgain && !!tb.again?.oldCanvas && tb.again.adapter === tb.after.adapter && opens(tb.again) === 1,
      tbWhy(tb) || `taken ${tb.takenAgain}; same canvas ${tb.again?.oldCanvas}; adapter asks ${tb.after?.adapter} then ${tb.again?.adapter}`);
    /*
      The film through the take-back (13-native-6b-14i-2). A film playing on
      the plate stopped at the take-back: the plate that went away stopped
      its film as it unmounted, and the plate mounted in its place began with
      no film at all, so the wall came back without its picture while the
      Film panel (App()'s state, untouched) still said it was playing. The
      film's page parts now stay with the visualizer across the remount
      (`keptFilm`, components/plateFilm.ts), so the same element plays on and
      the new plate reads it. Asked here, of the element taken from the wall
      before the event: it was never paused, emptied or loaded again, it is
      playing (ready, sourced, not paused, its time moved between two reads
      400 ms apart), and the plate mounted after the take-back holds that
      same element as a film of kind `file` (`__cgVideo`, the debug hook each
      plate sets as it mounts; the check deletes the old plate's before it fires
      the event, and asks for a new canvas too, so "held" is the new plate's
      word, not the old one's). What this cannot say: that the page's engine draws the film
      after the take-back. It has no GPU here; that is the Mac's reading,
      docs/plan/needs/13-native-6b-14i-2-mbp.md.
    */
    const fb = tb.before?.film, fa = tb.after?.film, fl = tb.later?.film;
    const heard = (f) => (f ? `${f.heard.pause} pause, ${f.heard.emptied} emptied, ${f.heard.loadstart} loadstart` : 'no element');
    line('take-back: a film playing on the plate plays on, the same element, held by the plate mounted in its place',
      !!tb.taken && !!tb.filmUp && !!fb?.held && fb.kind === 'file' && !!fa && !!fl
        && fa.heard.pause + fa.heard.emptied + fa.heard.loadstart === 0 && fl.heard.pause + fl.heard.emptied + fl.heard.loadstart === 0
        && !fl.paused && fl.ready >= 2 && fl.sourced && fl.t !== fa.t && fa.held && fa.kind === 'file' && fl.held
        && !!tb.after.canvas && !tb.after.oldCanvas,
      tbWhy(tb) || (!tb.filmUp ? 'the film never played before the take-back' : !fb?.held ? 'the door\'s plate did not hold the film\'s element before the take-back' : `since the take-back ${heard(fl)}; ${fl?.paused ? 'paused' : 'playing'}, ${fl?.sourced ? 'sourced' : 'no source'}, at ${fa?.t?.toFixed(2)} s then ${fl?.t?.toFixed(2)} s (before it ${fb.t.toFixed(2)} s); the new plate holds ${fa?.held ? 'the same element' : 'another or none'}, kind ${fa?.kind}`));
    const dOpens = (o) => o?.draft?.types?.open ?? 0;
    const dCloses = (o) => o?.draft?.types?.close ?? 0;
    line('take-back with the Preview: both plates come back to the page, each door hears its close and no second open',
      !!tp.taken && !!tp.up && !!tp.after?.canvas && !tp.after.oldCanvas && !!tp.after.draftCanvas && !tp.after.oldDraftCanvas
        && tp.after.adapter > tp.before.adapter && closes(tp.after) === closes(tp.before) + 1 && opens(tp.after) === opens(tp.before)
        && dOpens(tp.before) === 1 && dOpens(tp.after) === 1 && dCloses(tp.after) === dCloses(tp.before) + 1,
      tbWhy(tp) || (!tp.up ? 'the Preview\'s plate never mounted' : `taken ${tp.taken}; new wall canvas ${!!tp.after?.canvas && !tp.after.oldCanvas}, new Preview canvas ${!!tp.after?.draftCanvas && !tp.after.oldDraftCanvas}; adapter asks ${tp.before?.adapter} then ${tp.after?.adapter}; the wall's door close ${closes(tp.before)} then ${closes(tp.after)}, the Preview's door open ${dOpens(tp.before)} then ${dOpens(tp.after)}, close ${dCloses(tp.before)} then ${dCloses(tp.after)}`));
    /*
      The desk's own word (13-native-6b-14j). Before 14j a take-back was told
      only by the app's note over the page, gone in eight seconds, and the
      desk's Lost slot said "None" for the rest of the launch. The page now
      keeps a holder set at the take-back and the desk's strip reads it: the
      slot names the Metal plate after the event and not before, and the
      control, where the page has no door and takes nothing back, never does.
      `null` would mean the strip is not on the desk at all, which fails too.
      The control counts only if its plate mounted: the take-back listener is
      installed when the visualizer mounts, so a page with no plate would say
      "None" whatever the door rule did. Both control lines ask for the canvas.
    */
    const names = (o) => typeof o?.lost === 'string' && o.lost.includes('Metal plate');
    line('take-back: the desk\'s Lost slot names the Metal plate after the take-back, not before',
      !!tb.taken && typeof tb.before?.lost === 'string' && !names(tb.before) && names(tb.after) && names(tp.after) && typeof tp.before?.lost === 'string' && !names(tp.before),
      tbWhy(tb) || `the wall alone: ${JSON.stringify(tb.before?.lost)} then ${JSON.stringify(tb.after?.lost)}; with the Preview: ${JSON.stringify(tp.before?.lost)} then ${JSON.stringify(tp.after?.lost)}`);
    line('take-back control: the Lost slot never names a Metal plate on a page with no door',
      !!tc.before?.canvas && typeof tc.after?.lost === 'string' && !names(tc.after),
      !tc.before?.canvas ? 'no plate mounted on the control page, so its take-back listener never ran' : `${JSON.stringify(tc.before?.lost)} then ${JSON.stringify(tc.after?.lost)}`);
    line('take-back control: a page with no door leaves the event uncancelled and mounts nothing again',
      tc.taken === false && (tc.before?.adapter ?? 0) >= 1 && tc.after?.adapter === tc.before.adapter && !!tc.after.stayed && !!tc.before.canvas && tc.after.oldCanvas === tc.before.canvas,
      (!tc.event ? 'no event name in lib/macApp.ts' : tc.threw ? `threw: ${tc.threw}` : !tc.wall ? 'the page never asked for an adapter' : '') || `taken ${tc.taken}; canvas ${tc.before?.canvas ? (tc.after?.oldCanvas ? 'the same' : 'new') : 'none'}; adapter asks ${tc.before?.adapter} then ${tc.after?.adapter}`);
    const errors = [...p0.errors, ...c.errors, ...d.errors, ...pc.errors, ...pd.errors, ...tb.errors, ...tp.errors, ...tc.errors];
    line('no page error in any phase', errors.length === 0, errors.slice(0, 3).join(' | ') || 'none');
    if (process.argv.includes('--show')) console.log(JSON.stringify({ control: c, door: d, previewControl: pc, previewDoor: pd, takeBack: tb, takeBackPreview: tp, takeBackControl: tc }, null, 1));
  } finally {
    await browser.close();
  }
} finally {
  stopServer();
}
const failed = results.filter((ok) => !ok).length;
console.log(failed ? `${failed} of ${results.length} FAILED` : `all ${results.length} ok`);
process.exit(failed ? 1 : 0);

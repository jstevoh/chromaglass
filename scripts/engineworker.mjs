/**
 * The plate's engine in its web worker, on the real app (PLAN 50d-5e):
 * `npm run engineworker`.
 *
 * What was built. Behind `?engine=worker` the plate's component hands its
 * canvas to a dedicated worker (`src/engine/worker.ts`) and the whole engine
 * runs there: the solver, the frame loop, the pointer, the debug report. The
 * page keeps the desks and sends what they do as the engine's messages
 * (`src/components/plateWorker.ts`). `npm run offthread` (50d-0) measured the
 * platform with a stand-in draw before any of this existed; this is the same
 * question asked of the app itself, and first the question of whether the app
 * in a worker is the app at all: that it draws, and that every way the page
 * reaches the plate still reaches it.
 *
 * Two phases on the built app, the same look and grid: the control on the
 * page (no `engine=worker`), then the worker. What the worker's plate holds is
 * read inside the worker itself (Playwright evaluates in the worker's own
 * global, where the engine's `chromaglassDebug` lives), never through the
 * page's copy, so a line cannot pass on the page's word for it.
 *
 * Lines (ok/FAIL, exit 1 on a FAIL):
 *   1. control: on the page the plate draws and no engine worker starts;
 *   2. with `?engine=worker` the engine's worker starts and the canvas is the
 *      worker's (the page can no longer take a context on it);
 *   3. the plate draws in the worker: a WebGPU engine, and its frames rise;
 *   4. the page's `chromaglassDebug()` answers with the worker's report (the
 *      harnesses read the plate through it);
 *   5. a setting reaches the worker (`chromaglassSettings`, a `settings`
 *      message), 6. a desk change does (`chromaglassTool`, a `desk` message),
 *      6b. the page's report calls one of its reads (`tool()`) across the
 *      seam as a `debugCall` ask and gets the worker's answer (PLAN 50c-2b),
 *      7. an act does (`chromaglassApplyPreset`, a `command`);
 *   8. a press on the canvas, off its middle, reaches the worker's hands, at
 *      the cell the control's pointer found for the same press on the page,
 *      both turned back out by the dish's angle read with them (Classic turns)
 *      (since 50d-5e-1 the page places the hand and sends it as `hands`;
 *      off the middle so a map that ignored the turn or the buffer's shape
 *      would land elsewhere). The dish's motor is stopped first and the
 *      angle waited on to hold, so the angle read with the cell is the one
 *      the hand was placed with. The camera stays at rest here (zoom 1,
 *      centred, which is also the page's shot before any arrives); line 12
 *      presses on the closeup;
 *   9. a finger does too: a touch on the canvas, counted into a chord on the
 *      page (`nativeFingers.ts`) and played to the page's pointer, at the
 *      control's cell (before 50d-5e-1 the worker's copy of the events never
 *      passed the chord's door, which listens on the page's window);
 *  10. the pad's wall point (`wallToPlate`, 50d-5e-4) is the control's, and
 *      not the point itself, which is what the worker's plate answered
 *      before;
 *  11. the page maps with the worker's own turn: the plate turned to 1 rad
 *      in the engine's global (`chromaglassRotation`), the page's turned
 *      wall point is its unturned one turned by the angle the engine then
 *      reports (the `shot` carried it across); the control holds the same
 *      relation on the page, which is what says the line's formula is the
 *      pointer's;
 *  12. the same press on the closeup (PLAN 50d-5e-1d): zoomed 3x and held
 *      on an aim off the middle, with the dish at line 11's turn, the cell
 *      the engine holds is the one the camera it reports (its shot, the same
 *      read either side of the press) puts under the pixel, counted from the
 *      picture's corner in the desk's letterbox (the handle's `drawnRect`), by
 *      the pointer's arithmetic written out (`cellUnder`); the camera at rest would put it
 *      more than four cells away, so the zoom and the aim are seen to move
 *      the hand. In the worker that proves the page placed the hand with the
 *      engine's shot; the control proves the formula is the pointer's;
 *  13. a poured video reaches the worker's pour: a video on the page (a
 *      canvas's stream, a moving bar on a changing colour) handed to the
 *      wall's `pourVideo` as the desks hand theirs, and the plate's frames
 *      that poured it (`pourReads`, read in the engine's own global) rise by
 *      two or more; `stopPourVideo` lets go of it. On the page the plate reads
 *      the video itself; in the worker the page sends its frames as bitmaps
 *      (PLAN 50d-5e-2), so the line also asks that frames arrived;
 *  14. the film reaches the worker's projector: the fixture loop played by
 *      the wall's `loadFilmUrl`, its frames arrive at the video's own size and
 *      the draw copies them up (a frame not fresh when the next came), and
 *      `clearFilm` turns the film off there too. The control: the page's
 *      plate holds the film as a `file` and lets it go;
 *  15. a poured still (`injectImage`, half of it opaque, half at alpha 13
 *      to 252) arrives as the engine is handed it: the same size, the alpha
 *      and the opaque colour to the byte, and under alpha the colour times
 *      the alpha within a level (the worker draws the bitmap into a 2D canvas
 *      and reads it back; a canvas keeps colour premultiplied);
 *  16. the mark (`loadMark`, a 128×32 canvas) arrives at that size, with the
 *      aspect the page gave (4);
 *  17. with the engine's own animation frames held (its global's
 *      `requestAnimationFrame` answering nothing), the plate draws at most
 *      the frame already asked for in a span, then draws on the projector's
 *      frame ask, the page's `window.__chromaglassFrame`, called four times a
 *      second for the same span, two frames or more and more than it drew
 *      free (PLAN 50d-5e-3; the page's own plate offers the same ask, which
 *      the control's half proves the method on);
 *  18. the ear's own port (PLAN 50d-5e-6): on a page of its own, the engine
 *      in a worker and the simulated band playing, over ten seconds the
 *      kicks that reached the worker on the port the page lent the ear's
 *      AudioWorklet are the kicks the page's ear heard (±1), at least the
 *      band's 20 less two, under 25 ms old at the median on arrival; and
 *      the page's `ear` messages, the way every kick came before (ten a
 *      second, published for the desks), brought under half of them or
 *      took over twice as long. The control is the page's own ear in the
 *      same run.
 *  19. no page error and no fault from the worker;
 *  20. under the page load `npm run offthread` uses (a 14.3 ms task ten times
 *      a second), the worker's frames start at most a quarter as late at the
 *      95th percentile as the page's own. Judged only where the control draws
 *      twenty frames a second or more: software WebGPU (a cloud session, with
 *      `PW_WEBGPU=1`) draws a frame every few seconds, where lateness is not
 *      a thing to measure, and the line says it is owed to the Mac.
 *
 * Needs a display to present into (headed; `scripts/chromium.mjs` starts an
 * Xvfb in a cloud session): a worker's canvas presents through the
 * compositor, which a headless Linux runner does not have. So it runs in the
 * Mac's `show` shard. `--seconds N` sets the lateness window (default 8).
 */
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { launchChromium, port, untilServing } from './chromium.mjs';

const PORT = port(4397);
const arg = (name, d) => { const i = process.argv.indexOf(`--${name}`); return i > 0 ? Number(process.argv[i + 1]) : d; };
const SECONDS = arg('seconds', 8);
/** Software WebGPU needs most of a minute for its first frames; a Mac a second or two. */
const BOOT_MS = 240_000;
const LOAD_MS = 14.3;
const QUERY = 'debug&gpu=mid&tier=local&look=classic&sim=128';

const results = [];
const line = (name, ok, detail) => { results.push(ok); console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? `: ${detail}` : ''}`); };
const until = async (fn, ms, every = 1000) => {
  const by = Date.now() + ms;
  for (;;) {
    const v = await fn().catch(() => null);
    if (v || Date.now() > by) return v;
    await new Promise((r) => setTimeout(r, every));
  }
};
/*
  The cell a pixel of the drawn picture is on, the camera and the turn given:
  lib/pointerPlate.ts's `pointerOnPlate` for one plate, the dishes gathered
  (the closeup gathers them) and no edge band (it is off past 1x), written out
  so the line checks the page's arithmetic rather than calling it.
*/
const cellUnder = (px, py, w, h, shot, grid) => {
  const cxp = px - w / 2, cyp = -(py - h / 2);
  const scale = Math.max(w, h) * 1.5 / grid, z = Math.max(0.0001, shot.zoom);
  const c = Math.cos(-shot.a), sn = Math.sin(-shot.a);
  const rx = cxp * c - cyp * sn, ry = cxp * sn + cyp * c;
  return { x: Math.floor(rx / (scale * z) + shot.cx * grid), y: Math.floor(ry / (scale * z) + shot.cy * grid) };
};
const p95 = (xs) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[Math.min(s.length - 1, Math.floor(s.length * 0.95))] : NaN; };

/*
  Frame-start lateness, as `offthread` takes it: each animation frame's
  callback start against the time the frame was stamped with. Wrapped around
  the global `requestAnimationFrame` the engine's run looks up each time it
  asks (`frame/run.ts`), in whichever global the engine is in. In the worker
  both stamps are on the page's clock (`workerGlobals.ts`).
*/
const LATENESS = (seconds) => new Promise((resolve) => {
  const late = [];
  const raf = globalThis.requestAnimationFrame;
  globalThis.requestAnimationFrame = (cb) => raf((t) => { late.push(performance.now() - t); cb(t); });
  setTimeout(() => { globalThis.requestAnimationFrame = raf; resolve(late); }, seconds * 1000);
});
/** A touch on the plate's canvas, as a phone's browser dispatches one (one finger, id 7). */
const TOUCH = ({ type, x, y }) => {
  const c = document.getElementById('liquid-canvas');
  const t = new Touch({ identifier: 7, target: c, clientX: x, clientY: y });
  const down = type !== 'touchend';
  c.dispatchEvent(new TouchEvent(type, { bubbles: true, cancelable: true, touches: down ? [t] : [], targetTouches: down ? [t] : [], changedTouches: [t] }));
};
const LOAD = (ms) => { globalThis.__load = setInterval(() => { const t = performance.now(); while (performance.now() - t < ms) { /* the desk's render */ } }, 100); };
const UNLOAD = () => clearInterval(globalThis.__load);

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
  window.chromaglassWall?.()?.pourVideo(v);
  return !!window.chromaglassWall?.();
};
/** The film: the fixture loop's bytes as a blob, played by the wall's own film. */
const FILM = async (b64) => {
  const bytes = Uint8Array.from(atob(b64), (ch) => ch.charCodeAt(0));
  const url = URL.createObjectURL(new Blob([bytes], { type: 'video/webm' }));
  await window.chromaglassWall?.()?.loadFilmUrl(url);
};
/** A still poured as dye: 48×24, every byte a known value, the top half opaque and the bottom half at alpha 13 to 252; its bytes returned. */
const IMAGE = () => {
  const w = 48, h = 24, d = new ImageData(w, h);
  for (let i = 0; i < d.data.length; i++) d.data[i] = i % 4 === 3 ? (i < d.data.length / 2 ? 255 : 13 + ((i * 7) % 240)) : (i * 37) % 256;
  window.chromaglassWall?.()?.injectImage(d);
  return { width: w, height: h, bytes: [...d.data] };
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
/** The engine's own animation frames held: its global's `requestAnimationFrame` answers nothing until let go. */
const HOLD = () => { globalThis.__heldRaf = globalThis.requestAnimationFrame; globalThis.requestAnimationFrame = () => 0; };
const UNHOLD = () => { if (globalThis.__heldRaf) globalThis.requestAnimationFrame = globalThis.__heldRaf; };
const FIXTURE = readFileSync(new URL('./fixtures/video/loop-16x9.webm', import.meta.url)).toString('base64');

async function phase(browser, worker) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  const engines = [];
  page.on('pageerror', (e) => errors.push(`page: ${String(e).slice(0, 200)}`));
  page.on('console', (m) => { if (m.type() === 'error' && /engine worker/.test(m.text())) errors.push(m.text().slice(0, 200)); });
  page.on('worker', (w) => { if (/\/assets\/worker-[^/]*\.js$/.test(w.url())) engines.push(w); });
  await page.goto(`http://localhost:${PORT}/?${QUERY}${worker ? '&engine=worker' : ''}`, { waitUntil: 'load' });
  // Where the plate's own report lives: the worker's global with a worker, else the page's.
  const where = () => (worker ? engines[0] : page);
  const report = (fn) => where()?.evaluate(fn) ?? Promise.resolve(null);
  const frames = () => report(() => globalThis.chromaglassDebug?.()?.frames ?? null);
  const first = await until(async () => { const f = await frames(); return f >= 2 ? f : null; }, BOOT_MS, 2000);
  const engine = await report(() => String(globalThis.chromaglassDebug?.()?.engine ?? ''));
  // That it goes on drawing: four seconds, then until a frame more (software WebGPU draws one every half minute or so).
  const t0 = Date.now();
  await page.waitForTimeout(4000);
  const later = await until(async () => { const f = await frames(); return f > first ? f : null; }, 120_000, 2000) ?? await frames();
  const out = { page, errors, engines, where, report, first, later, engine, fps: later && first ? (later - first) / ((Date.now() - t0) / 1000) : 0 };

  // The dish held still (see line 8): its motor off, then its angle steady over most of a second.
  const angle = () => report(() => globalThis.chromaglassDebug?.()?.rotation?.current?.[0] ?? null);
  await page.evaluate(() => window.chromaglassSettings?.({ rotationSpeed: 0 }));
  out.still = await until(async () => {
    const a = await angle();
    await page.waitForTimeout(800);
    const b = await angle();
    return a !== null && b !== null && Math.abs(a - b) < 1e-4 ? b : null;
  }, 60_000, 500);

  // The press: off the canvas's middle, held, the pointer's cell read where the engine is.
  const box = await page.locator('#liquid-canvas').boundingBox();
  /*
    The hand's cell as the engine holds it, turned back out by the dish's angle
    read with it: Classic turns its dish, so the same press on the page and in
    the worker lands on different cells of the liquid, a few frames apart. The
    room's cell (the cell's centre about the middle, turned by +a, lib/pointerPlate.ts
    turns the room's point by -a) is what the two must agree on.
  */
  const held = () => until(() => report(() => {
    const d = globalThis.chromaglassDebug?.();
    const p = d?.pointer?.();
    if (!p?.down) return null;
    const a = d.rotation?.current?.[0] ?? 0, n = p.grid;
    const tx = p.x + 0.5 - n / 2, ty = p.y + 0.5 - n / 2, c = Math.cos(a), s = Math.sin(a);
    return { x: n / 2 + c * tx - s * ty, y: n / 2 + s * tx + c * ty, a };
  }), 30_000, 300);
  const let_go = () => until(() => report(() => globalThis.chromaglassDebug?.()?.pointer?.()?.down === false || null), 30_000, 300);
  await page.mouse.move(box.x + box.width * 0.3, box.y + box.height * 0.35);
  await page.mouse.down();
  out.pressed = await held();
  await page.mouse.up();
  await let_go();
  // The mouse a finger makes is hushed for a moment after it lifts (nativeFingers.ts); the mouse before it is not, but keep the two apart.
  await page.waitForTimeout(600);

  // The finger: a touch on the canvas, as a phone's browser hands it, at another point.
  const fx = box.x + box.width * 0.65, fy = box.y + box.height * 0.6;
  await page.evaluate(TOUCH, { type: 'touchstart', x: fx, y: fy });
  out.fingered = await held();
  await page.evaluate(TOUCH, { type: 'touchend', x: fx, y: fy });
  out.fingerLifted = !!(await let_go());

  // The wall's point, unturned, through the page's own `chromaglassDebug()` (the handle's map).
  out.wall = await until(() => page.evaluate(() => window.chromaglassDebug?.()?.wallToPlate?.(0.8, 0.3, 0, false) ?? null), 30_000, 500);

  // The turn: set in the engine's global, then the page's turned point read between two readings of the angle that agree.
  await report(() => globalThis.chromaglassRotation?.([1, 1]));
  out.turned = await until(async () => {
    const a1 = await report(() => globalThis.chromaglassDebug?.()?.rotation?.current?.[0] ?? null);
    const pts = await page.evaluate(() => {
      const d = window.chromaglassDebug?.();
      return d?.wallToPlate ? { on: d.wallToPlate(0.8, 0.3, 0, true), off: d.wallToPlate(0.8, 0.3, 0, false) } : null;
    });
    const a2 = await report(() => globalThis.chromaglassDebug?.()?.rotation?.current?.[0] ?? null);
    if (a1 === null || a1 !== a2 || !pts || Math.abs(a1) < 0.5) return null;
    // At the camera's rest (zoom 1, centred, no spread): the turned point is the unturned one turned by -a about the middle (lib/pointerPlate.ts).
    const ux = pts.off.x - 0.5, uy = pts.off.y - 0.5, c = Math.cos(-a1), sn = Math.sin(-a1);
    const want = { x: 0.5 + ux * c - uy * sn, y: 0.5 + ux * sn + uy * c };
    const err = Math.hypot(pts.on.x - want.x, pts.on.y - want.y);
    return err <= 0.002 ? { a: a1, err, on: pts.on, off: pts.off } : null;
  }, 150_000, 1000);

  // Lateness under the page's load, only where frames come fast enough to have one.
  if (out.fps >= 20) {
    await page.evaluate(LOAD, LOAD_MS);
    out.late = await where().evaluate(LATENESS, SECONDS);
    await page.evaluate(UNLOAD);
  }
  /*
    The pictures and the frame ask come last: holding the animation frames
    stops every other loop in that global that asks for one (the worker's
    shot, the page's own), which would change what the lateness above times.
  */
  // ── The pictures (PLAN 50d-5e-2), through the wall's handle as the app's hooks call it ──
  // What the engine's global says of its pour and its film (`__cgVideo`): the page's holds elements, sent here as their names.
  const video = () => report(() => {
    const v = globalThis.__cgVideo?.();
    return v ? { ...v, pour: v.pour == null ? null : typeof v.pour === 'string' ? v.pour : 'video', film: null } : null;
  });
  const reads0 = (await video())?.pourReads ?? 0;
  out.hook = await page.evaluate(POUR);
  out.poured = await until(async () => { const v = await video(); return v && v.pour && v.pourReads >= reads0 + 2 && (!worker || v.got.pour >= 2) ? v : null; }, 180_000, 1000);
  await page.evaluate(() => { window.chromaglassWall?.()?.stopPourVideo(); clearInterval(window.__pourTick); });
  out.unpoured = await until(async () => { const v = await video(); return v && v.pour === null ? v : null; }, 30_000, 500);

  await page.evaluate(FILM, FIXTURE);
  out.filmSize = await page.evaluate(() => { const v = window.chromaglassWall?.()?.filmVideoEl(); return v && v.videoWidth ? [v.videoWidth, v.videoHeight] : null; });
  out.film = await until(async () => { const v = await video(); return v && v.filmKind === 'file' && (!worker || (v.got.film >= 2 && v.filmCopied >= 1)) ? v : null; }, 180_000, 1000);
  await page.evaluate(() => window.chromaglassWall?.()?.clearFilm());
  out.filmOff = await until(async () => { const v = await video(); return v && v.filmKind === 'none' ? v : null; }, 30_000, 500);

  out.image = await page.evaluate(IMAGE);
  await page.evaluate(MARK);
  if (worker) {
    out.seenImage = await until(() => report(() => globalThis.__cgVideo?.()?.image ?? null), 30_000, 500);
    out.seenMark = await until(() => report(() => globalThis.__cgVideo?.()?.mark ?? null), 30_000, 500);
  }

  /*
    The closeup (PLAN 50d-5e-1d, see line 12). Zoomed three times and held on
    an aim off the middle, the camera let come in by frames asked four a
    second (software WebGPU's own come once in half a minute), until two
    readings of the engine's shot a second apart agree. Then the press of
    line 8 again, with the dish still at the turn line 11 left it (run after
    the pictures' lines, so their frames are the plate's own as before): the cell the
    engine holds must be the one the camera it reports puts under that pixel,
    by the pointer's own arithmetic (lib/pointerPlate.ts, written out in
    `cellUnder`), the shot read on both sides of the press and the same. A page
    that placed the hand with the camera at rest (the shot it starts with,
    before any arrives) lands a long way off, which the line asks too, so the
    zoom and the aim are seen to move the hand and not only the picture. The
    page sends the hand with the last shot it was sent, which may lag the
    engine's by its own frame: a press that missed is let go and pressed
    again, for up to two minutes.
  */
  await page.evaluate(() => window.chromaglassSettings?.({ macroZoom: 3, macroCamera: 'hold', macroAimX: 0.3, macroAimY: 0.7, macroChase: 1, macroSync: 0 }));
  const shotOf = () => report(() => {
    const d = globalThis.chromaglassDebug?.();
    const s = d?.shot;
    return s ? { cx: s.cx, cy: s.cy, zoom: s.zoom, a: d.rotation?.current?.[0] ?? 0 } : null;
  });
  const sameShot = (p, q) => !!p && !!q && Math.abs(p.cx - q.cx) < 1e-5 && Math.abs(p.cy - q.cy) < 1e-5 && Math.abs(p.zoom - q.zoom) < 1e-5 && Math.abs(p.a - q.a) < 1e-6;
  const ask = async (n) => { for (let i = 0; i < n; i++) { await page.evaluate(() => window.__chromaglassFrame?.()); await page.waitForTimeout(250); } };
  let before = null;
  out.closeShot = await until(async () => {
    await ask(4);
    const s = await shotOf();
    const settled = sameShot(before, s) && s.zoom > 2 ? s : null;
    before = s;
    return settled;
  }, 180_000, 0);
  out.close = null;
  out.closeTries = 0;
  await until(async () => {
    out.closeTries++;
    /*
      Where the picture is drawn, read with each press: the desk shows the
      wall's plate in its preview hole, letterboxed inside the canvas's box
      (`objectFit: contain`), so the pixel is counted from the picture's
      corner, as the pointer counts it. The letterbox is the wall handle's
      `drawnRect` (the pointer's own map, which lines 8 and 9 hold to the
      control's cell); what this line asks of it is the camera.
    */
    const at = await page.evaluate(() => { const r = window.chromaglassWall?.()?.drawnRect?.(); return r ? { x: r.left, y: r.top, width: r.width, height: r.height } : null; });
    if (!at || !(at.width > 0)) return null;
    const px = at.width * 0.3, py = at.height * 0.35;
    const s1 = await shotOf();
    await page.mouse.move(at.x + px, at.y + py);
    await page.mouse.down();
    const p = await until(() => report(() => { const q = globalThis.chromaglassDebug?.()?.pointer?.(); return q?.down ? q : null; }), 30_000, 300);
    const s2 = await shotOf();
    await page.mouse.up();
    await let_go();
    await page.waitForTimeout(600);
    if (!p || !s1 || !sameShot(s1, s2)) return null;
    const want = cellUnder(px, py, at.width, at.height, s1, p.grid);
    const rest = cellUnder(px, py, at.width, at.height, { cx: 0.5, cy: 0.5, zoom: 1, a: s1.a }, p.grid);
    out.close = { shot: s1, got: { x: p.x, y: p.y }, want, rest, off: Math.max(Math.abs(p.x - want.x), Math.abs(p.y - want.y)), box: [at.x, at.y, at.width, at.height].map(Math.round), was: [box.x, box.y, box.width, box.height].map(Math.round) };
    return out.close.off <= 1 || null;
  }, 120_000, 2000);
  // Back to the whole plate, and the engine's shot seen there, before the frame ask's lines.
  await page.evaluate(() => window.chromaglassSettings?.({ macroZoom: 1 }));
  out.closeOff = await until(async () => { await ask(2); const s = await shotOf(); return s && s.zoom === 1 ? s : null; }, 60_000, 0);

  /*
    The frame ask (PLAN 50d-5e-3). The engine's own frames held, then a span
    with no ask and a span with four a second, each long enough for four of
    the frames it drew a second before where that is under half a minute (a
    Mac draws sixty a second; software WebGPU's animation frames come once in
    fifty seconds or so, its asked ones four a second). First the frame in
    flight let finish, as far as five quiet seconds can say.
  */
  const span = Math.min(30_000, Math.max(3000, out.fps > 0 ? 4000 / out.fps : 30_000));
  await where().evaluate(HOLD);
  await until(async () => { const a = await frames(); await page.waitForTimeout(Math.min(span, 5000)); return a === await frames() || null; }, span * 2, 0);
  const h0 = await frames();
  await page.waitForTimeout(span);
  const h1 = await frames();
  await page.evaluate(() => { window.__asking = setInterval(() => window.__chromaglassFrame?.(), 250); return typeof window.__chromaglassFrame; });
  await page.waitForTimeout(span);
  const h2 = await frames();
  await page.evaluate(() => clearInterval(window.__asking));
  await where().evaluate(UNHOLD);
  await page.evaluate(() => window.__chromaglassFrame?.());
  out.asked = { held: h1 - h0, asked: h2 - h1, span, free: out.fps * span / 1000 };

  /*
    The Reveal logo press (PLAN 37x-12e), last, since a reveal pours ink and
    every line above reads the plate as it was. Reveal logo did nothing in
    the Mac app (the owner, 2026-12-23): the press was a note the page kept
    for a frame that, with the plate in a worker or the Mac's helper, runs
    elsewhere. It crosses now as the command `logoReveal`. So the action a
    pad, a phone or the button runs is pressed with the mark above still
    loaded, and the worker's report must show a run where it showed none.
    The page's own plate is `npm run logoreveal`'s to read.
  */
  if (worker) {
    out.revealBefore = await report(() => globalThis.__cgVideo?.()?.reveal ?? null);
    await page.evaluate(() => window.chromaglassAction?.('logo-reveal'));
    out.reveal = await until(async () => { await ask(1); return report(() => globalThis.__cgVideo?.()?.reveal ?? null); }, 180_000, 500);
  }

  return out;
}

/*
  The ear's own port (PLAN 50d-5e-6, line 18), on a page of its own with the
  engine in a worker and the simulated band playing (122 bpm, on the ear's
  AudioWorklet as the microphone is). Counted over EAR_S seconds once the
  port has brought two kicks: the kicks the page's ear heard (`__onsets`, the
  page's own reading of the worklet), the kicks that reached the worker on the
  port, and those that reached it in the page's `ear` messages (the way they
  all came before), with how old each was on arrival (`__cgEarPort` in the
  worker's global, `engine/workerEar.ts`).
*/
const EAR_S = 10;
async function earPhase(browser) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  const engines = [];
  page.on('pageerror', (e) => errors.push(`ear page: ${String(e).slice(0, 200)}`));
  page.on('worker', (w) => { if (/\/assets\/worker-[^/]*\.js$/.test(w.url())) engines.push(w); });
  await page.addInitScript(() => sessionStorage.setItem('chromaglass-audio-source', 'simulated'));
  await page.goto(`http://localhost:${PORT}/?${QUERY}&engine=worker`, { waitUntil: 'load' });
  const port = () => (engines[0] ? engines[0].evaluate(() => globalThis.__cgEarPort?.() ?? null) : Promise.resolve(null));
  const heard = () => page.evaluate(() => (typeof window.__onsets === 'function' ? window.__onsets().kick.length : null));
  const started = await until(async () => { const p = await port(); return p && p.port.n >= 2 ? p : null; }, BOOT_MS, 1000);
  const k0 = await heard(), p0 = await port();
  await page.waitForTimeout(EAR_S * 1000);
  const k1 = await heard(), p1 = await port();
  await page.close();
  const tail = (t0, t1) => (t0 && t1 ? t1.ages.slice(-Math.min(t1.ages.length, t1.n - t0.n)) : []);
  return {
    errors, started: !!started, engines: engines.length,
    heard: k0 !== null && k1 !== null ? k1 - k0 : null,
    port: p1 ? p1.port.n - p0.port.n : null, portAges: tail(p0?.port, p1?.port),
    page: p1 ? p1.page.n - p0.page.n : null, pageAges: tail(p0?.page, p1?.page),
    live: !!p1?.live, room: !!p1?.room,
  };
}
const median = (xs) => { const v = [...xs].sort((a, b) => a - b); return v.length ? v[v.length >> 1] : NaN; };

const server = spawn('./node_modules/.bin/vite', ['preview', '--port', String(PORT), '--strictPort'], { detached: true, stdio: 'ignore' });
const stopServer = () => { try { process.kill(-server.pid, 'SIGKILL'); } catch { /* gone */ } };
try {
  await untilServing(PORT, { child: server });
  // No gesture starts the ear's audio in a check (line 20's simulated band).
  const browser = await launchChromium(chromium, { present: true, args: ['--autoplay-policy=no-user-gesture-required'] });
  try {
    const c = await phase(browser, false);
    line('control: on the page the plate draws, and no engine worker starts',
      c.first >= 2 && c.later > c.first && c.engines.length === 0 && /WebGPU/.test(c.engine),
      `${c.engine || 'no engine'}; frames ${c.first} → ${c.later}; engine workers ${c.engines.length}`);
    await c.page.close();

    const w = await phase(browser, true);
    const handedOver = await w.page.evaluate(() => {
      try { document.getElementById('liquid-canvas').getContext('2d'); return false; } catch (e) { return e.name === 'InvalidStateError'; }
    });
    line('with ?engine=worker the engine\'s worker starts and the canvas is the worker\'s',
      w.engines.length === 1 && handedOver, `engine workers ${w.engines.length}; the page refused a context on the canvas: ${handedOver}`);
    line('the plate draws in the worker (its own report, read in the worker)',
      w.first >= 2 && w.later > w.first && /WebGPU/.test(w.engine), `${w.engine || 'no engine'}; frames ${w.first} → ${w.later}`);

    const pageSees = await until(() => w.page.evaluate(() => { const d = window.chromaglassDebug?.(); return d?.frames > 0 ? d : null; }), 10_000, 500);
    line('the page\'s chromaglassDebug() answers with the worker\'s report',
      !!pageSees && pageSees.engine === w.engine && pageSees.frames >= w.first, pageSees ? `${pageSees.engine}, ${pageSees.frames} frames` : 'no report');

    const speed = 0.37;
    await w.page.evaluate((v) => window.chromaglassSettings({ globalSpeed: v }), speed);
    const gotSpeed = await until(() => w.report(() => globalThis.chromaglassDebug?.()?.settings?.globalSpeed === 0.37 || null), 10_000, 300);
    line('a setting reaches the worker (settings message)', !!gotSpeed, `globalSpeed ${speed} in the worker's settings: ${!!gotSpeed}`);

    await w.page.evaluate(() => window.chromaglassTool('blow'));
    const tool = await until(() => w.report(() => { const t = globalThis.chromaglassDebug?.()?.tool?.(); return t === 'blow' ? t : null; }), 10_000, 300);
    line('a desk change reaches the worker (desk message)', tool === 'blow', `the worker's tool: ${tool ?? 'unchanged'}`);
    // One of the report's reads called from the page (PLAN 50c-2b): it crosses as a `debugCall`
    // ask and answers a message later, null first, so it is polled like every ask; the worker's
    // own answer just above is the control.
    const pageTool = await until(() => w.page.evaluate(() => { const t = window.chromaglassDebug?.()?.tool?.(); return t === 'blow' ? t : null; }), 10_000, 300);
    line('the page calls one of the report\'s reads across the seam (debugCall)', pageTool === 'blow', `the page's tool(): ${pageTool ?? 'no answer'}; the worker's ${tool ?? 'unchanged'}`);

    await w.page.evaluate(() => window.chromaglassApplyPreset('spiral-galaxy'));
    const plate = await until(() => w.report(() => { const p = globalThis.chromaglassDebug?.()?.plate; return p === 'spiral-galaxy' ? p : null; }), 20_000, 500);
    line('an act reaches the worker (command message)', plate === 'spiral-galaxy', `the worker's live look: ${plate ?? 'unchanged'}`);

    const cell = (p) => (p ? `${p.x.toFixed(1)},${p.y.toFixed(1)} (turn ${p.a.toFixed(2)})` : 'none');
    const near = (a, b) => !!a && !!b && Math.hypot(a.x - b.x, a.y - b.y) <= 2;
    line('a press off the canvas\'s middle reaches the worker\'s hands, at the control\'s cell',
      near(c.pressed, w.pressed), `page ${cell(c.pressed)}; worker ${cell(w.pressed)}; dish held still ${c.still !== null}/${w.still !== null}`);
    line('a finger reaches the worker\'s hands through the page\'s chord count, at the control\'s cell, and lets go',
      near(c.fingered, w.fingered) && c.fingerLifted && w.fingerLifted, `page ${cell(c.fingered)}; worker ${cell(w.fingered)}; let go ${c.fingerLifted}/${w.fingerLifted}`);
    const wallNear = !!c.wall && !!w.wall && Math.hypot(c.wall.x - w.wall.x, c.wall.y - w.wall.y) <= 0.002;
    const wallMapped = !!w.wall && Math.hypot(w.wall.x - 0.8, w.wall.y - 0.3) > 0.01;
    line('the pad\'s wall point is the control\'s, and not the point itself',
      wallNear && wallMapped, `page ${c.wall ? `${c.wall.x.toFixed(4)},${c.wall.y.toFixed(4)}` : 'none'}; worker ${w.wall ? `${w.wall.x.toFixed(4)},${w.wall.y.toFixed(4)}` : 'none'}`);
    line('the page maps a hand with the worker\'s turn (its shot)',
      !!c.turned && !!w.turned, `control ${c.turned ? `a ${c.turned.a.toFixed(3)}, off ${c.turned.err.toExponential(1)}` : 'no match'}; worker ${w.turned ? `a ${w.turned.a.toFixed(3)}, off ${w.turned.err.toExponential(1)}` : 'no match'}`);
    const closeOk = (r) => !!r && r.off <= 1 && r.shot.zoom > 2 && Math.hypot(r.shot.cx - 0.5, r.shot.cy - 0.5) > 0.05
      && Math.hypot(r.rest.x - r.want.x, r.rest.y - r.want.y) > 4;
    const closeSaid = (r, tries) => (r ? `zoom ${r.shot.zoom.toFixed(2)} at ${r.shot.cx.toFixed(3)},${r.shot.cy.toFixed(3)} turn ${r.shot.a.toFixed(3)}: cell ${r.got.x},${r.got.y}, the camera's ${r.want.x},${r.want.y}, at rest ${r.rest.x},${r.rest.y} (${tries} presses; the picture ${r.box.join(' ')} in the canvas's box ${r.was.join(' ')})` : `no press read (${tries} presses)`);
    line('a press on the closeup (3x, aimed off the middle) lands where the engine\'s camera puts it, not where the camera at rest would (the control: the page\'s)',
      closeOk(c.close) && closeOk(w.close) && !!c.closeOff && !!w.closeOff,
      `page ${closeSaid(c.close, c.closeTries)}; worker ${closeSaid(w.close, w.closeTries)}; back at 1x ${!!c.closeOff}/${!!w.closeOff}`);

    const vid = (v) => (v ? `${v.pourReads} pours${v.got ? `, ${v.got.pour} frames sent` : ''}` : 'none');
    line('a poured video reaches the worker\'s pour and lets go when stopped (the control: the page\'s)',
      !!w.hook && !!w.poured && !!w.unpoured && !!c.poured && !!c.unpoured, `page ${vid(c.poured)}, let go ${!!c.unpoured}; worker ${vid(w.poured)}, let go ${!!w.unpoured}`);
    const sized = !!w.film && !!w.filmSize && w.film.filmSize?.[0] === w.filmSize[0] && w.film.filmSize?.[1] === w.filmSize[1];
    line('the film\'s frames reach the worker at the video\'s size, are copied up, and go off with the film (the control: the page\'s)',
      sized && !!w.filmOff && !!c.film && !!c.filmOff,
      `page ${c.film ? c.film.filmKind : 'no film'} then ${c.filmOff ? 'none' : 'still on'}; worker ${w.film ? `${w.film.got.film} frames at ${w.film.filmSize?.join('×')} (the video ${w.filmSize?.join('×') ?? '?'}), ${w.film.filmCopied} copied up` : 'no film'} then ${w.filmOff ? 'none' : 'still on'}`);
    /*
      The still's bytes as the worker's `injectImage` took them: alpha to the
      byte everywhere, colour to the byte where it is opaque, and where it is
      not, the colour times the alpha (what the pour lays: `pourPictureCpu`'s
      amount goes by the alpha) within one level, since the worker reads the
      picture back through a 2D canvas, which keeps colour premultiplied.
    */
    const img = w.seenImage, sent = w.image;
    let alphaOff = 0, opaqueOff = 0, premulOff = 0;
    if (img?.bytes) for (let i = 0; i < sent.bytes.length; i += 4) {
      const a = sent.bytes[i + 3];
      alphaOff = Math.max(alphaOff, Math.abs(img.bytes[i + 3] - a));
      for (let c = 0; c < 3; c++) {
        const off = Math.abs(img.bytes[i + c] - sent.bytes[i + c]);
        if (a === 255) opaqueOff = Math.max(opaqueOff, off);
        else premulOff = Math.max(premulOff, off * a / 255);
      }
    }
    line('a poured still reaches the worker: its size, alpha and opaque colour to the byte, its colour under alpha within a level',
      !!img?.bytes && img.width === sent.width && img.height === sent.height && img.bytes.length === sent.bytes.length && alphaOff === 0 && opaqueOff === 0 && premulOff <= 1,
      img ? `${img.width}×${img.height}; alpha off by ${alphaOff}, opaque colour by ${opaqueOff}, colour × alpha by ${premulOff.toFixed(2)}` : 'none');
    const mk = w.seenMark;
    line('the mark reaches the worker at its size and the aspect the page gave', !!mk && mk.width === 128 && mk.height === 32 && Math.abs(mk.aspect - 4) < 1e-9,
      mk ? `${mk.width}×${mk.height}, aspect ${mk.aspect}` : 'none');
    line('37x-12e: a Reveal logo press on the page reaches the worker\'s frame, which queues the reveal (control: no run before the press)',
      w.revealBefore === null && !!w.reveal && (w.reveal.pending || w.reveal.phase !== null),
      `before the press ${JSON.stringify(w.revealBefore)}; after ${JSON.stringify(w.reveal)}`);
    /*
      Held: at most the one frame already asked for when the hold began (a
      software frame can take most of a minute to land). Asked: two or more.
      And one of the two must say more than the plate's own pace would: where
      it drew four or more frames in a span free, the held span's one or none
      says the hold held; where it drew fewer (software WebGPU), the asks must
      draw four times what it drew free, or a free plate would pass.
    */
    const asks = (a) => a.held <= 1 && a.asked >= 2 && (a.free >= 4 || a.asked >= 4 * (a.free + 1));
    const askLine = (a) => `${a.held} frames held, ${a.asked} asked (${(a.span / 1000).toFixed(0)} s each; ${a.free.toFixed(1)} free)`;
    line('with its own frames held the plate draws only on the projector\'s frame ask (the control: the page\'s)',
      asks(w.asked) && asks(c.asked), `page ${askLine(c.asked)}; worker ${askLine(w.asked)}`);

    const e = await earPhase(browser);
    const ms = (xs) => (xs.length ? `median ${median(xs).toFixed(1)} ms, 95th ${p95(xs).toFixed(1)} ms` : 'none');
    line('the ear\'s own port: in a worker the worklet\'s kicks reach the engine from the audio thread, every kick the page\'s ear heard, sooner than the page\'s ear messages bring them',
      e.started && e.live && !e.room && e.heard >= Math.floor(EAR_S * 122 / 60) - 2 && Math.abs(e.port - e.heard) <= 1
        && e.portAges.length > 0 && median(e.portAges) < 25 && (e.page < e.heard / 2 || median(e.portAges) < median(e.pageAges) / 2),
      `over ${EAR_S} s the page's ear heard ${e.heard ?? 'none'} kicks; the port brought ${e.port ?? 'none'} (${ms(e.portAges)}); the page's ear messages ${e.page ?? 'none'} (${ms(e.pageAges)}); port hearing ${e.live}`);

    const errors = [...c.errors, ...w.errors, ...e.errors];
    line('no page error and no fault from the worker', errors.length === 0, errors.slice(0, 3).join(' | ') || 'none');

    if (c.late && w.late) {
      const pl = p95(c.late), wl = p95(w.late);
      line('under the page\'s load the worker\'s frames start at most a quarter as late (95th percentile)',
        wl <= pl / 4, `page ${pl.toFixed(1)} ms over ${c.late.length} frames, worker ${wl.toFixed(1)} ms over ${w.late.length}`);
    } else {
      console.log(` --   lateness owed to the Mac: the control drew ${c.fps.toFixed(2)} frames a second here (software WebGPU), too few to time`);
    }
  } finally {
    await browser.close();
  }
} finally {
  stopServer();
}
const failed = results.filter((ok) => !ok).length;
console.log(failed ? `${failed} of ${results.length} FAILED` : `all ${results.length} ok`);
process.exit(failed ? 1 : 0);

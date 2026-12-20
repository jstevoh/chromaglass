/**
 * One way to photograph the plate, whichever engine drew it
 * (docs/webgpu-plan.md, P5).
 *
 * A presented WebGPU canvas cannot be copied out with `drawImage`: it answers
 * black, which is not an error and not distinguishable from a black plate —
 * the worst kind of wrong reading, because every check that takes it goes on
 * to measure nothing and say so confidently. So the frame is photographed by
 * the stage instead, in the task that draws it, through
 * `chromaglassDebug().grabFrame`.
 *
 * Every harness that reads pixels uses this, so there is one implementation of
 * the difference rather than one per harness.
 */

import { presentsInXvfb } from './chromium.mjs';
import { ENGINE_GONE, engineOf, onWorker } from './engineside.mjs';

/**
 * There is one engine (docs/webgpu-plan.md, P7), so a harness no longer
 * chooses: these two are kept as the seam where a second one would arrive,
 * and they say the same thing every time.
 */
export const engineName = () => 'webgpu';

/**
 * What a harness adds to the app's URL for the engine it runs on: nothing on
 * a GPU, and on a Linux box's software WebGPU presenting into Xvfb
 * (`scripts/chromium.mjs`, PLAN.md 19l) two diagnostic overrides that only
 * the query string can reach.
 *
 * `dpr=0.25`: on SwiftShader the plate's drawing is pixel-bound, and at a
 * 1280×800 viewport a frame took about 36 s after warm-up and 98 s before
 * its first reading; at a quarter of the pixels, 2 to 3 s, with the frame
 * still read back (mean 0.40 on classic). `renderScale()` in
 * `src/lib/platform.ts` says why nothing a harness measures moves with it.
 *
 * `steps=60`: one solver step is a sixtieth of a second of plate, as on a
 * Mac that keeps up. Left to the governor, a plate making a step every few
 * seconds lowers its step rate, and each step would stand for more plate
 * than the Mac's does; a check that counts steps would then measure a
 * different plate. Pinned, a step means the same thing on both.
 *
 * `lockstep=1`, for a harness that asks (`{ lockstep: true }`): each frame is
 * exactly the one step it takes, so the lamp, the gel wheel and the dish's
 * turn move by the step and not by the wall clock's two to fifteen seconds a
 * software frame lasts (`LOCKSTEP` in src/sim/stepping.ts has the
 * measurement). Asked for, not the default, the way `present` is: each
 * harness that takes it is run in a session first (PLAN.md 19l-4).
 */
export const engineQuery = ({ lockstep = false } = {}) =>
  (presentsInXvfb() ? `&dpr=0.25&steps=60${lockstep ? '&lockstep=1' : ''}` : '');

/**
 * Is this label a GPU solver's?
 *
 * Five harnesses had `/^GPU/` written into them, and the stage says
 * `WebGPU`, so each of them decided in turn that a run on the port was a run
 * on the CPU fallback — `bench` recorded every rung it reached as one it
 * never reached, `bubbles` refused to start, and `shots` printed "software
 * rasterisation — these will not look like the app on a real machine" over
 * pictures taken on an M4. Use this, not a prefix test of your own; the
 * fifth one was found two sweeps after the first four.
 */
export const isGpuEngine = (label) => /^(GPU|WebGPU)\b/.test(label ?? '');


/**
 * Install `window.__cgFrame(w, h)` for every navigation on this page. It
 * answers with the plate scaled to `w`×`h` as a flat RGBA array, or null if
 * there is no canvas yet.
 *
 * A FLAT ARRAY — not an ImageData, and not `{ data }`. Two harnesses read
 * `f.data` off it, got undefined, and treated that as "no frame to judge":
 * `evolve`'s flatness check, the one written to catch a plate that has gone
 * to a single colour, skipped every frame it ever took and reported "0 of
 * them flat" for months while the fault it was looking for was on screen.
 * If you cannot read the plate, fail — never return a value that a check
 * will read as consent.
 */
export const installFrameReader = async (page) => {
  // A browser context has no worker to watch (its pages do), so on the worker
  // path the reader is installed per page, never on a context (drawwall's).
  if (onWorker() && typeof page.workers !== 'function') throw new Error('installFrameReader: on --worker it takes a page, not a browser context');
  if (onWorker()) await exposeEngineGrab(page);
  return page.addInitScript(readerScript);
};

/*
  The photograph from where the engine is (PLAN 50c-2d).

  Under `?engine=worker` the stage that can photograph its own frame is in the
  worker, and the page's `chromaglassDebug()` is the worker's last report as
  plain values, with no `grabFrame` in it. Before this, `__cgShot` on that path
  found no grab and said "nothing to read", so `npm run bubbles` could not run
  with the engine in its worker at all and had to be kept on the page path.

  So on the worker path the page is given `__cgEngineGrab`, a function the
  harness answers by asking the worker's own `chromaglassDebug().grabFrame()`
  through its engine side (scripts/engineside.mjs) and handing the pixels back
  as base64: eight megabytes of a full HD frame travel as one string rather
  than as eight million numbers in JSON. The reader below then treats it
  exactly as it treats the page's own grab, declines and all. The page path is
  not touched: nothing is exposed there, and the reader finds the page's grab
  first as it always did.
*/
const exposed = new WeakSet();
async function exposeEngineGrab(page) {
  if (exposed.has(page)) return;
  exposed.add(page);
  const eng = engineOf(page);
  await page.exposeFunction('__cgEngineGrab', () => eng.evaluate(async () => {
    const grab = globalThis.chromaglassDebug?.()?.grabFrame;
    if (!grab) return { none: true };
    const g = await grab();
    if (!g) return null;
    if (g.painted === false) return { painted: false };
    const px = g.pixels;
    let bin = '';
    for (let i = 0; i < px.length; i += 0x2000) bin += String.fromCharCode.apply(null, px.subarray(i, i + 0x2000));
    return { width: g.width, height: g.height, painted: g.painted, b64: btoa(bin) };
  }).catch((e) => ({ threw: String(e?.message ?? e).slice(0, 200) })));
}

function readerScript() {
  /**
   * The grab the reader uses: the page's own stage on the page path, or on the
   * worker path the worker's, through `__cgEngineGrab` (above). Each answers
   * `{ width, height, pixels, painted }`, null, or `painted: false`.
   */
  const engineGrab = () => {
    if (typeof window.__cgEngineGrab !== 'function') return null;
    return async () => {
      const r = await window.__cgEngineGrab();
      if (r?.none) { window.__cgEngineGrabNone = true; return null; }
      if (!r) return null;
      if (r.threw) throw new Error(r.threw);
      if (r.painted === false) return { painted: false };
      const bin = atob(r.b64);
      const pixels = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) pixels[i] = bin.charCodeAt(i);
      return { width: r.width, height: r.height, painted: r.painted, pixels };
    };
  };
  const grabOf = (dbg) => {
    if (dbg?.grabFrame) return { grab: dbg.grabFrame, via: 'grabFrame' };
    const g = engineGrab();
    return g ? { grab: g, via: 'grabFrame (worker)' } : { grab: null, via: 'drawImage' };
  };

  /**
   * What the last read did, for a check that got an answer it did not like.
   * A black frame and a frame that could not be read at all look identical
   * once they are an array of zeros, and the difference is the whole
   * diagnosis.
   */
  window.__cgFrameLast = null;

  window.__cgFrame = async (w, h) => {
    const canvas = document.querySelector('#liquid-canvas') ?? document.querySelector('canvas');
    if (!canvas) { window.__cgFrameLast = { via: 'no canvas' }; return null; }
    const out = document.createElement('canvas');
    out.width = w; out.height = h;
    const ctx = out.getContext('2d', { willReadFrequently: true });
    const dbg = window.chromaglassDebug?.();
    const { grab, via } = grabOf(dbg);
    const note = { via, engine: dbg?.engine ?? null };
    if (grab) {
      let g = null;
      // A decline is waited out rather than measured; see `__cgShot` below
      // for why a frame the stage did not paint reads as a black plate.
      for (let tries = 0; tries < 8; tries++) {
        g = null;
        try { g = await grab(); } catch (e) { note.threw = String(e).slice(0, 120); break; }
        if (!g || g.painted !== false) break;
        note.declined = (note.declined ?? 0) + 1;
        await new Promise((done) => requestAnimationFrame(done));
      }
      if (!g) { window.__cgFrameLast = { ...note, got: window.__cgEngineGrabNone ? 'no grabFrame in the engine\'s worker' : 'nothing' }; return null; }
      if (g.painted === false) {
        window.__cgFrameLast = { ...note, got: 'the stage declined to paint every frame asked for' };
        return null;
      }
      note.size = [g.width, g.height];
      // The canvas is opaque by configuration (`alphaMode: 'opaque'`), so
      // what the shader happened to leave in alpha is not part of the
      // picture — and a zero there would make `drawImage` composite the
      // whole frame away to nothing, which reads exactly like a black plate.
      let minA = 255, maxA = 0, lit = 0;
      for (let i = 3; i < g.pixels.length; i += 4) {
        if (g.pixels[i] < minA) minA = g.pixels[i];
        if (g.pixels[i] > maxA) maxA = g.pixels[i];
        g.pixels[i] = 255;
      }
      for (let i = 0; i < g.pixels.length; i += 4) {
        if (Math.max(g.pixels[i], g.pixels[i + 1], g.pixels[i + 2]) > 8) lit++;
      }
      note.alpha = [minA, maxA];
      note.lit = +(lit / (g.pixels.length / 4)).toFixed(3);
      const full = document.createElement('canvas');
      full.width = g.width; full.height = g.height;
      full.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(g.pixels), g.width, g.height), 0, 0);
      ctx.drawImage(full, 0, 0, w, h);
    } else {
      // No `grabFrame` means the show has not started yet, or the debug hook
      // is off. Reading the canvas directly answers black on this engine, so
      // it is left for the caller's account to report rather than quietly
      // producing a frame that means nothing.
      window.__cgFrameLast = { ...note, got: 'no grabFrame — nothing to read' };
      return null;
    }
    const data = [...ctx.getImageData(0, 0, w, h).data];
    let scaled = 0;
    for (let i = 0; i < data.length; i += 4) scaled += (data[i] + data[i + 1] + data[i + 2]) / 3;
    note.scaled = +(scaled / (data.length / 4) / 255).toFixed(4);
    window.__cgFrameLast = note;
    return data;
  };
  /**
   * The plate at its own size, kept in the page as `ImageData` under
   * `window.__shots[slot]`.
   *
   * Some harnesses compare whole frames and do the arithmetic in the page,
   * because what crosses the wire otherwise is two million numbers. They get
   * the same engine-awareness as `__cgFrame` and the same account of the
   * read; what they keep is the picture itself.
   */
  window.__cgShot = async (slot) => {
    const canvas = document.querySelector('#liquid-canvas') ?? document.querySelector('canvas');
    if (!canvas) { window.__cgFrameLast = { via: 'no canvas' }; return null; }
    const dbg = window.chromaglassDebug?.();
    const { grab, via } = grabOf(dbg);
    const note = { via, engine: dbg?.engine ?? null, slot };
    let image;
    if (grab) {
      let g = null;
      /*
        A frame the stage declined to paint is not a black picture. It is no
        picture.

        The painter has a frame or two with nothing to draw from while a rung
        change disposes one solver and builds the next, and it returns false
        for those. A decline leaves the frame's target exactly as it was
        acquired, so a grab taken then reads every channel zero — and a wall
        harness measuring it calls that a black plate, which is the one thing
        it exists to catch. That was `npm run wall` failing about once in a
        few runs on a slow machine, on the corner-pin check, with the frame
        before and the frame after both fine.

        So a decline is waited out rather than measured. This is not retrying
        until the picture is bright enough — nothing here looks at the
        pixels. The stage is *saying* it did not draw, and a genuinely black
        plate still comes back on the first try, painted, and is measured as
        black.
      */
      for (let tries = 0; tries < 8; tries++) {
        g = null;
        try { g = await grab(); } catch (e) { note.threw = String(e).slice(0, 120); break; }
        if (!g || g.painted !== false) break;
        note.declined = (note.declined ?? 0) + 1;
        await new Promise((done) => requestAnimationFrame(done));
      }
      if (!g) { window.__cgFrameLast = { ...note, got: window.__cgEngineGrabNone ? 'no grabFrame in the engine\'s worker' : 'nothing' }; return null; }
      if (g.painted === false) {
        window.__cgFrameLast = { ...note, got: 'the stage declined to paint every frame asked for' };
        return null;
      }
      for (let i = 3; i < g.pixels.length; i += 4) g.pixels[i] = 255;
      image = new ImageData(new Uint8ClampedArray(g.pixels), g.width, g.height);
      note.size = [g.width, g.height];
    } else {
      window.__cgFrameLast = { ...note, got: 'no grabFrame — nothing to read' };
      return null;
    }
    let lit = 0;
    for (let i = 0; i < image.data.length; i += 4) {
      if (Math.max(image.data[i], image.data[i + 1], image.data[i + 2]) > 8) lit++;
    }
    note.lit = +(lit / (image.data.length / 4)).toFixed(3);
    window.__cgFrameLast = note;
    (window.__shots ??= {})[slot] = image;
    return { w: image.width, h: image.height };
  };
}

/** What the last read did — the reader's own account, for a failing check. */
export const lastFrameRead = (page) => page.evaluate(() => window.__cgFrameLast);

/** The plate, scaled, from a harness's side. */
export const frameOf = (page, w, h) => page.evaluate(([a, b]) => window.__cgFrame(a, b), [w, h]);

/**
 * Wait until the show has opened: the debug hook is there and the lead plate
 * has stepped. Seconds waited, or null if it never did within `timeout` ms.
 *
 * The show opens once its pipelines are built (`src/gpu/prepare.ts`), which on
 * a Mac with a cold shader cache is several seconds after load: nine on a CI
 * runner. A harness that waited a fixed eight seconds from load and then
 * asked for `chromaglassDebug()` found nothing there on the first run of its
 * shard (`npm run fx`, "stale bundle", run 36253622675). Before that change
 * the hook was there early and the plate froze under it instead, for the
 * same nine seconds. This waits for the show, and the harness's own settle
 * time then counts from a show that is running.
 */
export const waitForShow = (page, timeout = 60_000) => page.evaluate(async (ms) => {
  const t0 = performance.now();
  const open = () => (window.chromaglassDebug?.()?.fluids?.[0]?.stepIndex ?? 0) > 0;
  while (!open() && performance.now() - t0 < ms) await new Promise((r) => setTimeout(r, 100));
  return open() ? (performance.now() - t0) / 1000 : null;
}, timeout);

/*
  Waits that mean the same plate on a GPU and in software (PLAN.md 19l).

  The app's harnesses wait by the wall clock: eight seconds for the show to
  open, a second and a half for a hold, forty milliseconds between the moves
  of a stroke. On a Mac that keeps sixty steps a second those are the plate's
  seconds too. On a cloud session's SwiftShader they are not: measured
  2026-10-26, the first step lands 25 to 100 s after load (the opening's
  first dispatches), and after it the plate makes about 0.4 steps a second
  at 256² or 128² alike, a step's few hundred dispatches being the cost and
  not its cells. A one-second hold there spans no step at all, and the first
  tools run in a session read "the plate did not step through every window
  (steps 9, 9, 9, 50, 50)": a check whose logic was fine, measuring a plate
  that had not moved.

  So in software each wait also waits for steps, and on a GPU it is the wall
  clock exactly as before: nothing a Mac shard measures moves. How many: a
  share of what the Mac's sixty a second would have taken in the same time,
  `PW_STEP_SHARE` (default 0.05, three steps for each of the Mac's seconds,
  at least one a wait). All of them would be fidelity at 150 times the Mac's
  run time: tools alone would take most of a day. A twentieth keeps every
  window stepping, so a check's logic is exercised on a moving plate, and
  the lines that count what a window did per step (the hover check, Blow's
  wind steps) read like the Mac's; the lines that need the plate's full
  seconds (how far a pool spreads in two of them) do not, and are not meant
  to (PLAN.md 19l: "the lines that do not depend on the step rate agree").
*/

/** What `settlePlate` asks of software, as a share of the Mac's steps in the same wall time. */
export const STEP_SHARE = Number(process.env.PW_STEP_SHARE) > 0 ? Math.min(1, Number(process.env.PW_STEP_SHARE)) : 0.05;

/**
 * The lead plate's solver steps so far, or null with no solver (yet, or any more).
 * Counted where the engine is (`engineOf`, PLAN 50c-2d): on the worker path the
 * page's report is the worker's last one, a step count some reports old.
 */
export const stepsNow = (page) => engineOf(page).evaluate(() => {
  const f = window.chromaglassDebug?.().fluids?.[0];
  const n = f?.stepCount ?? f?.stepIndex;
  return typeof n === 'number' ? n : null;
// Only a page or worker that went away reads as "no solver any more": a read that
// threw in the engine, or a side that never saw its worker, is the harness's to
// report, not this count's to turn into a quiet null.
}).then((n) => n ?? null, (e) => { if (ENGINE_GONE.test(String(e?.message ?? e))) return null; throw e; });

/**
 * `page.waitForTimeout(ms)`, and in software also until the plate has taken
 * its share of the steps a GPU would have in that time. Never longer than a
 * plate making a step every ten seconds would need, plus half a minute: a
 * stalled plate is the harness's to report, not this wait's to hang on.
 */
export async function settlePlate(page, ms) {
  if (!presentsInXvfb()) return page.waitForTimeout(ms);
  const from = await stepsNow(page);
  await page.waitForTimeout(ms);
  if (from === null) return;
  const want = Math.max(1, Math.ceil(ms / 1000 * 60 * STEP_SHARE));
  const by = Date.now() + want * 10_000 + 30_000;
  for (;;) {
    const n = await stepsNow(page);
    if (n === null || n - from >= want || n < from || Date.now() > by) return;
    await page.waitForTimeout(100);
  }
}

/**
 * `page.waitForTimeout(ms)` on a GPU, exactly as before; in software, until
 * the plate has taken every step the Mac's sixty a second would in `ms`, not
 * `settlePlate`'s share of them.
 *
 * For the waits a check's line reads the plate's *age* through: "let a look
 * develop" before a bubble is photographed on it, the opening before a shape
 * is measured. At `settlePlate`'s twentieth, `npm run bubbles` and `npm run
 * depth` photographed a plate 27 steps old where the Mac's was 540, and their
 * lines that read how far it had come were red on a plate that had not come
 * there (PLAN.md 19l-3). This is slow in software by design, about 0.4 steps
 * a second: nine of the Mac's seconds are twenty-odd minutes. Paired with
 * `engineQuery({ lockstep: true })`, or the wall clock runs a software plate's
 * lamp and dish for all those minutes while its liquid develops for nine
 * seconds. A plate that stops stepping returns after a minute without a step,
 * for the harness to report.
 */
export async function developPlate(page, ms) {
  if (!presentsInXvfb()) return page.waitForTimeout(ms);
  const want = Math.round(ms / 1000 * 60);
  let from = await stepsNow(page);
  for (let tries = 0; from === null && tries < 600; tries++) {
    await page.waitForTimeout(100);
    from = await stepsNow(page);
  }
  if (from === null) return;
  let last = from, at = Date.now(), said = Date.now();
  const t0 = Date.now();
  for (;;) {
    await page.waitForTimeout(250);
    const n = await stepsNow(page);
    if (n === null || n < last) return;
    if (n - from >= want) {
      console.log(`     (developed ${n - from} steps, the Mac's ${(ms / 1000).toFixed(1)} s, in ${((Date.now() - t0) / 1000).toFixed(0)} s of software)`);
      return;
    }
    if (n > last) { last = n; at = Date.now(); }
    else if (Date.now() - at > 60_000) {
      console.log(`     (the plate stopped stepping at ${n - from} of ${want} steps; nothing waited for past that)`);
      return;
    }
    if (Date.now() - said > 120_000) { console.log(`     (developing: ${n - from} of ${want} steps)`); said = Date.now(); }
  }
}

/**
 * After a harness's opening wait: on a GPU nothing (the plate has long been
 * stepping by then), in software until the solver has stepped and is still
 * stepping, which is 25 to 100 s from load there. Four minutes at most.
 */
export async function waitForEngine(page) {
  if (!presentsInXvfb()) return;
  const by = Date.now() + 240_000;
  let last = await stepsNow(page);
  while (Date.now() < by) {
    await page.waitForTimeout(500);
    const n = await stepsNow(page);
    if (n !== null && last !== null && n > last && n >= 3) return;
    last = n;
  }
  console.log(' --   the plate had not started stepping four minutes after load (software WebGPU)');
}

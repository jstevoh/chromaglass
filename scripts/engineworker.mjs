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
 *      7. an act does (`chromaglassApplyPreset`, a `command`);
 *   8. a press on the canvas reaches the worker's pointer, at the cell the
 *      control's pointer found for the same press on the page;
 *   9. no page error and no fault from the worker;
 *  10. under the page load `npm run offthread` uses (a 14.3 ms task ten times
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
const LOAD = (ms) => { globalThis.__load = setInterval(() => { const t = performance.now(); while (performance.now() - t < ms) { /* the desk's render */ } }, 100); };
const UNLOAD = () => clearInterval(globalThis.__load);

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

  // The press: the canvas's middle, held, the pointer's cell read where the engine is.
  const box = await page.locator('#liquid-canvas').boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  out.pressed = await until(() => report(() => { const p = globalThis.chromaglassDebug?.()?.pointer?.(); return p?.down ? { x: p.x, y: p.y } : null; }), 10_000, 300);
  await page.mouse.up();

  // Lateness under the page's load, only where frames come fast enough to have one.
  if (out.fps >= 20) {
    await page.evaluate(LOAD, LOAD_MS);
    out.late = await where().evaluate(LATENESS, SECONDS);
    await page.evaluate(UNLOAD);
  }
  return out;
}

const server = spawn('./node_modules/.bin/vite', ['preview', '--port', String(PORT), '--strictPort'], { detached: true, stdio: 'ignore' });
const stopServer = () => { try { process.kill(-server.pid, 'SIGKILL'); } catch { /* gone */ } };
try {
  await untilServing(PORT, { child: server });
  const browser = await launchChromium(chromium, { present: true });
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

    await w.page.evaluate(() => window.chromaglassApplyPreset('galaxy'));
    const plate = await until(() => w.report(() => { const p = globalThis.chromaglassDebug?.()?.plate; return p === 'galaxy' ? p : null; }), 20_000, 500);
    line('an act reaches the worker (command message)', plate === 'galaxy', `the worker's live look: ${plate ?? 'unchanged'}`);

    const near = c.pressed && w.pressed && Math.hypot(c.pressed.x - w.pressed.x, c.pressed.y - w.pressed.y) <= 2;
    line('a press on the canvas reaches the worker\'s pointer, at the control\'s cell',
      !!near, `page ${c.pressed ? `${c.pressed.x.toFixed(1)},${c.pressed.y.toFixed(1)}` : 'no press'}; worker ${w.pressed ? `${w.pressed.x.toFixed(1)},${w.pressed.y.toFixed(1)}` : 'no press'}`);

    const errors = [...c.errors, ...w.errors];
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

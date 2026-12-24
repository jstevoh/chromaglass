#!/usr/bin/env node
/**
 * Does every press show its result within 400 ms? (PLAN 55-47c, the Laws of
 * UX pass: the Doherty threshold)
 *
 *   npm run doherty                 # builds, then about two minutes
 *
 * What was asked. The owner asked, 2026-12-23, whether the "Laws of UX" could
 * improve the app. One of them, Doherty's threshold, says a system that
 * answers within 400 ms keeps a person working with it, and past that they
 * stop and wait. Nothing measured it: `npm run renders` counts how often the
 * page commits, which says a press costs too much, not how long the person
 * waits to see it. A control whose drawn state comes late is the one a
 * performer presses twice, and a second press on a toggle undoes the first.
 *
 * What is measured. Every control that shows its own state (a radio, a
 * switch, a toggle with `aria-pressed`) that is drawn and not painted over,
 * on the desk's Perform at 1280×800 and on the phone at 390×844 (its stage
 * and each of the dock's sheets in turn), is pressed with the pointer the
 * person uses (the mouse on the desk, a tap on the phone). The clock starts
 * at the press's own event time (`pointerdown`'s timeStamp, on the page's
 * clock) and stops at the first animation frame whose control is not the
 * control it was (its attributes, classes or contents, read every frame):
 * that frame is the one the browser paints the new state in. Then, so a
 * change in the DOM that draws nothing cannot pass, the control's box is
 * shot before and after and must differ by pixels a person can see.
 *
 * A control already in its pressed state (the radio already chosen) has
 * nothing to show, so it is pressed after another in its group has been,
 * on a second walk. A toggle is pressed back after it is timed, so the walk
 * leaves the desk as it found it, and the next control is pressed from the
 * same desk. Left out, by name, with their reasons: the desk's mode switch
 * (it takes the walk to another desk), Record (a take wants a plate, which
 * a cloud session has not), Blackout (it covers the window and the
 * controls under it), the needs-WebGPU help, and the phone's Music file
 * source (it clicks a hidden file input, so its result is the system's
 * file chooser, drawn outside the page; the source lights only once a file
 * is chosen).
 *
 * What it cannot see. With no GPU here the plate does not run, so the main
 * thread has the UI to itself; on the Mac a solver step and the plate's draw
 * share the frame, and how late a press lands there is the Mac's reading
 * (docs/plan/needs/55-47c-doherty-mac.md). A press that takes effect on the
 * plate (a bottle, a tool) is timed to its control's lit state, not to the
 * dye on the glass, which is the plate's own checks' (`npm run onepress`).
 */
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { launchChromium, port } from './chromium.mjs';

const PORT = port(4461, 'DOHERTY_PORT');
/** Doherty's threshold: past this a person waits for the system. */
const LIMIT_MS = 400;
/** How long a press is watched for any change before it is named as showing nothing. */
const WATCH_MS = 1500;
/** Pixels of the control's box that must change, at a step a person sees, for the change to count as drawn. */
const DRAWN_PX = 12;
const LEFT_OUT = ['mode-segmented-', 'record-button', 'blackout-button', 'webgpu-help-toggle', 'phone-sound-file'];

const results = [];
const check = (name, ok, detail = '') => {
  results.push({ name, ok: !!ok });
  console.log(`${ok ? ' ok ' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
};

const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--port', String(PORT), '--strictPort'],
  { stdio: ['ignore', 'pipe', 'pipe'], detached: true });
await new Promise((resolve, reject) => {
  const bail = setTimeout(() => reject(new Error('preview server did not start')), 30_000);
  server.stdout.on('data', (d) => { if (String(d).includes('localhost')) { clearTimeout(bail); resolve(); } });
  server.on('exit', (c) => { clearTimeout(bail); reject(new Error(`preview exited ${c}`)); });
});
process.on('exit', () => { try { process.kill(-server.pid, 'SIGTERM'); } catch { server.kill('SIGTERM'); } });

/**
 * The controls drawn now that show their own state: each one's testid (the
 * walk finds it again by it), whether it is a toggle and whether it is on.
 * `within`, when given, keeps only those inside that element (a sheet).
 */
const controls = (page, within) => page.evaluate(({ within, LEFT_OUT }) => {
  const root = within ? document.querySelector(within) : document;
  if (!root) return [];
  const drawn = (e) => {
    const q = e.getBoundingClientRect();
    if (q.width < 4 || q.height < 4 || q.bottom < 0 || q.top > innerHeight || q.right < 0 || q.left > innerWidth) return false;
    const at = document.elementFromPoint(q.left + q.width / 2, q.top + q.height / 2);
    return !!at && (at === e || e.contains(at));
  };
  return [...root.querySelectorAll('[role="radio"],[role="switch"],[aria-pressed]')]
    .filter((e) => e.dataset.testid && !LEFT_OUT.some((p) => e.dataset.testid.startsWith(p)) && drawn(e))
    .map((e) => {
      const toggle = e.hasAttribute('aria-pressed') || e.getAttribute('role') === 'switch';
      const on = (e.getAttribute('aria-checked') ?? e.getAttribute('aria-pressed')) === 'true';
      return { id: e.dataset.testid, toggle, on };
    });
}, { within, LEFT_OUT });

/** The control's box on the screen, shot (a PNG), or null when it is gone. */
async function shoot(page, id) {
  const q = await page.evaluate((id) => {
    const e = document.querySelector(`[data-testid="${id}"]`);
    if (!e) return null;
    const r = e.getBoundingClientRect();
    return { x: Math.max(0, r.left), y: Math.max(0, r.top), width: Math.min(innerWidth, r.right) - Math.max(0, r.left), height: Math.min(innerHeight, r.bottom) - Math.max(0, r.top) };
  }, id);
  if (!q || q.width < 1 || q.height < 1) return null;
  return { q, png: (await page.screenshot({ clip: q })).toString('base64') };
}

/** How many pixels two shots of one box differ by, past a step of 24 in any channel. */
const differ = (page, a, b) => page.evaluate(async ([a, b]) => {
  const load = async (s) => { const i = new Image(); i.src = `data:image/png;base64,${s}`; await i.decode(); return i; };
  const [ia, ib] = [await load(a), await load(b)];
  const px = (i) => { const c = document.createElement('canvas'); c.width = ia.width; c.height = ia.height; const g = c.getContext('2d'); g.drawImage(i, 0, 0); return g.getImageData(0, 0, ia.width, ia.height).data; };
  const [da, db] = [px(ia), px(ib)];
  let n = 0;
  for (let k = 0; k < da.length; k += 4) if (Math.max(Math.abs(da[k] - db[k]), Math.abs(da[k + 1] - db[k + 1]), Math.abs(da[k + 2] - db[k + 2])) > 24) n++;
  return n;
}, [a, b]);

/**
 * Press `id` and time it: from the press's event time to the first frame
 * whose control differs from the one before the press. Returns { ms, px }
 * (ms null when nothing changed within WATCH_MS), or null when the control
 * is not there to press.
 */
async function timePress(page, id, touch) {
  // The pointer off every control for both shots, so a hover style cannot
  // stand in for the press's own drawn change.
  if (!touch) await page.mouse.move(0, 0);
  const before = await shoot(page, id);
  if (!before) return null;
  await page.evaluate(({ id, WATCH_MS }) => {
    const el = document.querySelector(`[data-testid="${id}"]`);
    const sig = () => { const e = document.querySelector(`[data-testid="${id}"]`); return e ? e.outerHTML : ''; };
    const was = sig();
    const w = { t0: null, ms: null, el };
    window.__doherty = w;
    const down = (ev) => { if (w.t0 === null) w.t0 = ev.timeStamp; };
    window.addEventListener('pointerdown', down, { capture: true, once: true });
    const end = performance.now() + WATCH_MS + 2000;
    const frame = (t) => {
      // The frame whose DOM first differs runs this before its own layout
      // and paint, so the clock stops at the next frame's start, when that
      // paint is done: a change quick to commit and slow to lay out reads
      // as slow.
      if (w.t0 !== null && sig() !== was) { requestAnimationFrame((t2) => { w.ms = t2 - w.t0; }); return; }
      if (performance.now() < end) requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }, { id, WATCH_MS });
  const c = before.q;
  if (touch) await page.touchscreen.tap(c.x + c.width / 2, c.y + c.height / 2);
  else await page.mouse.click(c.x + c.width / 2, c.y + c.height / 2);
  let ms = null;
  for (let waited = 0; waited < WATCH_MS; waited += 50) {
    ms = await page.evaluate(() => window.__doherty.ms);
    if (ms !== null) break;
    await page.waitForTimeout(50);
  }
  await page.waitForTimeout(250);
  if (!touch) await page.mouse.move(0, 0);
  const after = await shoot(page, id);
  const px = after && after.q.width === before.q.width && after.q.height === before.q.height
    ? await differ(page, before.png, after.png) : Infinity;
  return { ms: ms === null ? null : Math.round(ms), px };
}

/**
 * Walk the controls drawn now (inside `within` when given): every one not
 * already on is pressed and timed, toggles pressed back; then a second walk
 * for the ones that were on at first and are off now. Returns the timings.
 */
async function walk(page, touch, within) {
  const timed = new Map();
  for (let pass = 0; pass < 2; pass++) {
    for (const c of await controls(page, within)) {
      if (timed.has(c.id)) continue;
      const now = (await controls(page, within)).find((x) => x.id === c.id);
      if (!now || now.on) continue;
      const t = await timePress(page, c.id, touch);
      if (!t) continue;
      timed.set(c.id, t);
      if (now.toggle) {
        const r = (await controls(page, within)).find((x) => x.id === c.id);
        if (r?.on) await timePress(page, c.id, touch);
      }
    }
  }
  return timed;
}

/** One line for a place: every control's press within LIMIT_MS, and drawn. */
function report(place, timed, floor) {
  const all = [...timed.entries()];
  check(`${place}: the walk pressed controls that show their own state (what the Doherty line measures is there)`,
    all.length >= floor, `${all.length} pressed (at least ${floor})`);
  if (!all.length) return;
  const late = all.filter(([, t]) => t.ms === null || t.ms > LIMIT_MS);
  const blank = all.filter(([, t]) => t.ms !== null && t.ms <= LIMIT_MS && t.px < DRAWN_PX);
  const worst = all.filter(([, t]) => t.ms !== null).sort((a, b) => b[1].ms - a[1].ms)[0];
  check(`${place}: every press shows its new state within ${LIMIT_MS} ms of the press, drawn (55-47c)`,
    !late.length && !blank.length,
    [`${all.length - late.length - blank.length} of ${all.length}`,
      worst ? `slowest ${worst[0]} ${worst[1].ms} ms` : '',
      late.length ? `late: ${late.map(([id, t]) => `${id} ${t.ms === null ? `nothing in ${WATCH_MS} ms` : `${t.ms} ms`}`).join(', ')}` : '',
      blank.length ? `changed but drew nothing: ${blank.map(([id, t]) => `${id} ${t.px} px`).join(', ')}` : '',
    ].filter(Boolean).join('; '));
}

const browser = await launchChromium(chromium, { headless: true });
try {
  // ── the desk's Perform at 1280×800 ──
  {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    page.setDefaultTimeout(60_000);
    await page.goto(`http://localhost:${PORT}/?debug&look=classic&dpr=0.35`, { waitUntil: 'load' });
    await page.waitForSelector('[data-desk]', { timeout: 60_000 });
    await page.waitForTimeout(2500);
    // 43 radios and toggles on main at 1280×800: a desk that drew a fraction of them would time too few.
    report('desk Perform 1280×800', await walk(page, false), 30);
    await ctx.close();
  }

  // ── the phone at 390×844: its stage, then each sheet ──
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    page.setDefaultTimeout(60_000);
    await page.goto(`http://localhost:${PORT}/?look=classic&dpr=0.35&play=0`, { waitUntil: 'load' });
    await page.waitForSelector('[data-testid="phone-stage"]', { timeout: 60_000 });
    await page.waitForTimeout(1500);
    const openers = (await controls(page)).filter((c) => c.id.startsWith('phone-open-')).map((c) => c.id);
    // The stage's own: the tool row, play and zoom (the sheet openers are timed with their sheets below).
    const stage = await walk(page, true, '[data-testid="phone-stage"]');
    for (const id of [...stage.keys()]) if (id.startsWith('phone-open-')) stage.delete(id);
    report('phone stage 390×844', stage, 8);
    const sheets = new Map();
    const opens = new Map();
    let opened = 0;
    for (const id of openers) {
      const open = await timePress(page, id, true);
      if (open) opens.set(id, open);
      // The sheet's own controls, walked as the stage's were; then a tap above it closes it.
      const sheet = `[data-testid="phone-sheet-${id.slice('phone-open-'.length)}"]`;
      if (await page.locator(sheet).count()) opened++;
      for (const [c, t] of await walk(page, true, sheet)) sheets.set(c, t);
      if (await page.getByTestId('phone-sheet-scrim').count()) await page.getByTestId('phone-sheet-scrim').tap({ position: { x: 20, y: 20 } });
      await page.waitForTimeout(400);
    }
    check(`phone 390×844: each of the dock's ${openers.length} openers opens its sheet (what the sheets' line walks is there)`, openers.length >= 6 && opened === openers.length, `${opened} of ${openers.length} opened`);
    // The openers on their own line, so the sheets' floor counts only what
    // is inside the sheets (21 on 2026-12-23; 18 leaves room for a control
    // a sheet hides when its state is on, not for a sheet walked empty).
    report('phone dock openers 390×844', opens, 6);
    report('phone sheets 390×844', sheets, 18);
    await ctx.close();
  }
} finally {
  await browser.close();
}

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} passed`);
process.exit(failed.length ? 1 : 0);

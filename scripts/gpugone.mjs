#!/usr/bin/env node
/**
 * What a performer reads while the GPU is gone (PLAN 55-20a, 55-20b, 55-20h).
 *
 *   npm run gpugone                                (builds dist/ first)
 *   npm run gpugone -- --owed=count,over,retry,reload   # what main ran until they were built (2026-12-26)
 *
 * A show whose GPU drops out asks for it again for about two and a half minutes
 * (`RECOVERY_TRIES`, engine/start.ts) and then puts up "The GPU stopped" with
 * Try again and Reload (55-20). Four things around that page had no check:
 *
 *   count   while the asks run the plate says "rebuilding the plate…" and
 *           nothing else. In front of a room that is two minutes with no idea
 *           whether it is ten seconds or forever. The caption has to carry how
 *           long is left until the page with the buttons, and be right: it is
 *           read for half a minute of real time, against the ladder's own
 *           remaining waits, and has to fall as the clock does.
 *   over    the page itself comes up under other things. The caption stays on,
 *           printed across its words, and so do the starting frame's words and
 *           the first-use tips, which sit on the buttons. Found by this check's
 *           own picture (`GPUGONE_SHOT=<file.png>` takes it). Nothing else may
 *           be printed where the page's lines and buttons are.
 *   retry   Try again with the GPU still gone takes the page and its buttons
 *           away and runs the whole ladder again behind the same caption. The
 *           page has to be back within a few seconds, or the caption has to
 *           say how long this will take. Either will do.
 *   reload  a performer who reloads while the GPU is still coming back is a
 *           first load to the new page: it asks once and says "ChromaGlass
 *           needs WebGPU… it runs in Chrome or Edge on a desktop", on the
 *           browser that was drawing the show ten seconds ago. The crash log
 *           in storage knows the load before this one drew. Read twice: a GPU
 *           request that never answers (it is given up after 10 s, gpu/device.ts)
 *           and one refused at once, which is what Chrome does after a crash.
 *           And once more with the same log a day older: that is not a show
 *           coming back but a browser whose GPU was switched off since, and
 *           what it needs is the first-run page, with "How to turn it on".
 *
 * The app is the built one, on software WebGPU, so this runs on a machine with
 * no GPU. `navigator.gpu.requestAdapter` is wrapped before the page's own code
 * and refuses, or hangs, when it is told to; everything after that is the app.
 * Headless Chromium loses the software device by itself at its first present,
 * after the frame has been counted, which is the loss these pages start from.
 *
 * Where a line needs the end of the ladder and not its length, the 16 s and
 * 30 s waits are cut to 2 s, as `scripts/crash.mjs` cuts them. The page the
 * countdown is read on keeps every wait it asked for.
 *
 * Controls: the time reader is given captions with and without a time; the
 * storage a reload is judged on is read first and has to hold the load that
 * drew; a machine that never drew still gets the first-run page, which is right
 * there, on its second load as on its first; and with the GPU handed back, Try again clears the screen, so the
 * wrapper is what kept it away.
 *
 * Not covered: how right the countdown is while the GPU is silent and not
 * refused. Each ask then costs its own 10 s before it is given up, so the page
 * comes later (`npm run gpuladder` reads when); a caption may say so or not.
 *
 * `--owed` is strict both ways: an owed line that passes fails the run, and
 * once the words it is owed for have left the source a miss fails it too.
 */
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { launchChromium, port, untilServing } from './chromium.mjs';

const KNOWN = ['count', 'over', 'retry', 'reload'];
const flag = process.argv.find((a) => a.startsWith('--owed='));
const owed = new Set(flag ? flag.slice('--owed='.length).split(',').filter(Boolean) : []);
const unknown = [...owed].filter((id) => !KNOWN.includes(id));
if (unknown.length) { console.error(`unknown --owed id: ${unknown.join(', ')} (known: ${KNOWN.join(', ')})`); process.exit(2); }

const checks = [];
const check = (name, ok, detail = '') => {
  checks.push(!!ok);
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};
const source = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const oldCaption = /text-dim">rebuilding the plate…<\/span>/.test(source('src/components/LiquidVisualizer.tsx'));
// Absent means the unbuilt words are still what the source says.
const absent = {
  count: oldCaption,
  over: /\{glLost && \(\s*<div[^>]*data-testid="gl-lost"/.test(source('src/components/LiquidVisualizer.tsx')),
  retry: oldCaption,
  reload: /useState\(\(\) => crashLog\.beats\(\) > 0\)/.test(source('src/components/NeedsWebGpu.tsx')),
};
const owedCheck = (id, name, ok, detail) => {
  if (!owed.has(id)) return check(name, ok, detail);
  if (ok) return check(name, false, `${detail}; it passes, so it is no longer owed: take "${id}" out of --owed`);
  if (!absent[id]) return check(name, false, `${detail}; owed, but what it is owed for has been built and misses`);
  console.log(` owed  ${name} — ${detail}`);
};

/**
 * The longest time a caption names, in seconds, or null. The longest, because
 * a caption may well say both when it asks next and how long it will go on,
 * and the one this is about is how long it will go on.
 */
const WORDS = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, ten: 10, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, ninety: 90 };
function timeIn(text) {
  let t = ` ${text.toLowerCase()} `;
  const found = [];
  t = t.replace(/(\d+):(\d\d)\b/g, (_, m, s) => { found.push(+m * 60 + +s); return ' '; });
  const n = `(\\d+(?:\\.\\d+)?|${Object.keys(WORDS).join('|')})`;
  const val = (w) => (w in WORDS ? WORDS[w] : +w);
  t = t.replace(new RegExp(`\\b${n}\\s*m(?:in(?:ute)?s?)?\\b(?:\\s*(?:and\\s+)?${n}\\s*s(?:ec(?:ond)?s?)?\\b)?`, 'g'), (_, m, s) => {
    found.push(val(m) * 60 + (s ? val(s) : 0)); return ' ';
  });
  t.replace(new RegExp(`\\b${n}\\s*s(?:ec(?:ond)?s?)?\\b`, 'g'), (_, s) => { found.push(val(s)); return ' '; });
  return found.length ? Math.max(...found) : null;
}

const PORT = port(4417, 'GPUGONE_PORT');
const url = `http://localhost:${PORT}/?debug&look=classic&tier=local`;
const server = spawn('./node_modules/.bin/vite', ['preview', '--port', String(PORT), '--strictPort'], { detached: true, stdio: 'ignore' });
const stop = () => { try { process.kill(-server.pid, 'SIGKILL'); } catch { /* gone */ } };
process.on('exit', stop);
for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => process.exit(130));
await untilServing(PORT, { child: server });

const browser = await launchChromium(chromium, { headless: true });

/** The switch, in before the app: '' the real GPU, 'refused' answers null, 'silent' never answers. */
const switchable = (context, gone) => context.addInitScript((start) => {
  window.__gone = localStorage.getItem('check-gpu-gone') ?? start;
  if (!navigator.gpu) return;
  const real = navigator.gpu.requestAdapter.bind(navigator.gpu);
  navigator.gpu.requestAdapter = (...a) => {
    if (window.__gone === 'refused') return Promise.resolve(null);
    if (window.__gone === 'silent') return new Promise(() => {});
    return real(...a);
  };
}, gone);

const T0 = Date.now();
const now = () => (Date.now() - T0) / 1000;
// A laptop's window: at 640x360 the desk leaves the plate too small to press the page's buttons.
const VIEW = { width: 1280, height: 800 };

/** What is on the plate: which of the three screens, and its words. */
const screen = (page) => page.evaluate(() => {
  const words = (id) => document.querySelector(`[data-testid="${id}"]`)?.innerText.trim().replace(/\s+/g, ' ') ?? null;
  return { caption: words('gl-lost'), stopped: words('gpu-stopped'), firstRun: words('needs-webgpu') };
});

/** Sample the screen twice a second until `done` says so or the time is up. */
async function watch(page, seconds, done = () => false) {
  const t0 = now(), seen = [];
  while (now() - t0 < seconds) {
    const s = { t: now() - t0, at: now(), ...await screen(page) };
    seen.push(s);
    if (done(s, seen)) break;
    await page.waitForTimeout(500);
  }
  return seen;
}

/** A page that has drawn, and whose GPU is then refused. */
async function shown(shortWaits) {
  const context = await browser.newContext({ viewport: VIEW });
  await switchable(context, '');
  const page = await context.newPage();
  const asks = [];
  page.on('console', (m) => { const w = /asking again in ([\d.]+)s/.exec(m.text()); if (w) asks.push({ at: now(), wait: +w[1] }); });
  if (shortWaits) await page.addInitScript(() => {
    const real = window.setTimeout;
    window.setTimeout = (fn, ms, ...rest) => real(fn, ms === 16_000 || ms === 30_000 ? 2000 : ms, ...rest);
  });
  await page.goto(url);
  await page.waitForFunction(() => window.chromaglassDebug?.()?.crash?.beats() > 0, null, { timeout: 90_000, polling: 100 });
  await page.evaluate(() => { window.__gone = 'refused'; window.chromaglassDebug().loseDevice?.(); });
  // Gone is when an ask has been refused: until then the show may still be on its old device.
  await watch(page, 60, () => asks.length > 0);
  return { context, page, asks };
}

const cut = (s) => (s === null ? 'nothing' : `"${s.slice(0, 70)}"`);

/**
 * What else is printed where the page's words and buttons are. Asked of the
 * browser's own stacking order, top to bottom, at points along every line of
 * the page: any other element with words of its own at that point counts,
 * whether it lies over the page or shows through it, down to the first opaque
 * ground. `pointer-events` is put on for everything first, since the caption
 * and the tips are drawn with it off and the browser would leave them out. A
 * button outside the window has no point to ask at and is named as out of sight.
 */
function printedAcross() {
  const style = document.createElement('style');
  style.textContent = '* { pointer-events: auto !important }';
  document.head.append(style);
  const page = document.querySelector('[data-testid="gpu-stopped"]');
  const lines = (el) => {
    const out = [];
    for (const n of el.childNodes) {
      if (n.nodeType !== 3 || !n.textContent.trim()) continue;
      const r = document.createRange(); r.selectNodeContents(n);
      out.push(...r.getClientRects());
    }
    return out;
  };
  const seen = (el) => { for (let e = el; e; e = e.parentElement) { const c = getComputedStyle(e); if (+c.opacity < 0.1 || c.visibility === 'hidden') return false; } return true; };
  // Every way a browser writes a computed colour: rgb(…), rgba(…, a), oklch(… / a), color(srgb … / a). No alpha written is a whole one.
  const solid = (c) => {
    const a = /^rgba\([^)]*,\s*([\d.]+)\)$/.exec(c)?.[1] ?? /\/\s*([\d.]+%?)\s*\)$/.exec(c)?.[1];
    if (a === undefined) return c !== 'transparent' && c !== '';
    return (a.endsWith('%') ? parseFloat(a) / 100 : +a) > 0.95;
  };
  const found = new Map();
  let points = 0;
  for (const el of [page, ...page.querySelectorAll('*')]) for (const r of lines(el)) {
    for (let x = r.left + 2; x < r.right; x += 12) {
      const y = r.top + r.height / 2;
      points++;
      let reached = false;
      for (const at of document.elementsFromPoint(x, y)) {
        const own = page.contains(at) || at.contains(page);
        if (page.contains(at)) reached = true;
        if (!own && seen(at)) {
          const words = lines(at).some((q) => x >= q.left - 6 && x <= q.right + 6 && Math.abs(q.top + q.height / 2 - y) < (q.height + r.height) / 2);
          if (words) found.set((at.closest('[data-testid]')?.dataset.testid ?? '') + `"${at.innerText.trim().replace(/\s+/g, ' ').slice(0, 30)}"`, true);
        }
        if (seen(at) && solid(getComputedStyle(at).backgroundColor)) {
          if (!reached) found.set(`${at.closest('[data-testid]')?.dataset.testid ?? at.tagName.toLowerCase()} over its words`, true);
          reached = true;
          break;
        }
      }
      // Outside the window, or cut off by the plate's edge: nothing of the page is there to read.
      if (!reached) found.set('some of it out of sight', true);
    }
  }
  const hidden = ['gpu-retry', 'gpu-reload'].filter((id) => {
    const el = document.querySelector(`[data-testid="${id}"]`), r = el?.getBoundingClientRect();
    return !r || !el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
  });
  style.remove();
  return { points, across: [...found.keys()], hidden };
}

/** The countdown, with every wait as the app asked for it. */
async function readCount() {
  const { context, page, asks } = await shown(false);
  const first = asks[0] ?? null;
  const seen = first ? (await watch(page, 36)).map((s) => ({ ...s, since: s.at - first.at })) : [];
  await context.close();
  return { first, asks, seen };
}

/** The end of the ladder, Try again against a GPU that is still gone, and then against one that is back. */
async function readRetry() {
  const { context, page, asks } = await shown(true);
  const up = await watch(page, 120, (s) => s.stopped !== null);
  const reached = up.at(-1).stopped !== null;
  const ladder = asks.map((a) => a.wait);
  let after = [], back = [], over = null;
  if (reached) {
    // Two seconds for whatever was fading out as it came up.
    await page.waitForTimeout(2000);
    if (process.env.GPUGONE_SHOT) await page.screenshot({ path: process.env.GPUGONE_SHOT });
    over = await page.evaluate(printedAcross);
    await page.click('[data-testid="gpu-retry"]');
    after = await watch(page, 12, (s, all) => all.length > 2 && (s.stopped !== null || timeIn(s.caption ?? '') !== null));
    await page.evaluate(() => { window.__gone = ''; });
    // From wherever that left the page: on it, press again; behind the caption, the ladder's next ask finds the GPU.
    const again = page.locator('[data-testid="gpu-retry"]');
    if (await again.count()) await again.click().catch(() => {});
    back = await watch(page, 60, (s) => !s.caption && !s.stopped && !s.firstRun);
  }
  await context.close();
  return { reached, ladder, after, back, over, end: up.at(-1) };
}

/** A reload with the GPU still away: in the tab that drew, and in a new tab on the same storage. */
async function readReload() {
  const { context, page } = await shown(false);
  await page.waitForTimeout(1500); // the log is written at most once a second
  const again = async (p, gone) => {
    await p.evaluate((g) => localStorage.setItem('check-gpu-gone', g), gone);
    // The log is written as the page goes; the load after it reads it back.
    await p.reload();
    return watch(p, gone === 'silent' ? 18 : 8);
  };
  const state = await context.storageState();
  // Read from the stored log itself, all 200 lines, not through `crash.previous()`. That one hands
  // back a load's last 40, and a GPU that goes while pipelines are still being built logs a line for
  // each. In three runs of five (2026-12-26) more than forty of those came after "device lost", so the
  // loss had scrolled off what `previous()` could say. A fix that asks it there would miss it too.
  const log = JSON.parse(state.origins.flatMap((o) => o.localStorage).find((x) => x.name === 'chromaglass-crashlog')?.value ?? '[]');
  const at = log.findLastIndex((e) => /device lost/i.test(e.msg ?? ''));
  const drew = { lines: log.length, lost: at >= 0, after: log.length - 1 - at };
  const other = await browser.newContext({ viewport: VIEW, storageState: state });
  await switchable(other, 'refused');
  const tab = await other.newPage();
  const [silent, refused] = await Promise.all([
    again(page, 'silent'),
    tab.goto(url).then(() => watch(tab, 8)),
  ]);
  // The same log a day older: a machine that drew yesterday and has no GPU to give today.
  const aged = structuredClone(state);
  for (const o of aged.origins) for (const x of o.localStorage) {
    if (x.name !== 'chromaglass-crashlog') continue;
    const day = 24 * 3600_000;
    x.value = JSON.stringify(JSON.parse(x.value).map((e) => ({ ...e, t: e.t - day, ...(e.lastT ? { lastT: e.lastT - day } : {}) })));
  }
  const later = await browser.newContext({ viewport: VIEW, storageState: aged });
  await switchable(later, 'refused');
  const next = await later.newPage();
  await next.goto(url);
  const yesterday = (await watch(next, 30, (s) => s.firstRun !== null || s.stopped !== null || s.caption !== null)).at(-1);
  await later.close();
  await other.close(); await context.close();
  return { silent, refused, drew, yesterday };
}

/** A machine that never drew. */
async function readFirst() {
  const context = await browser.newContext({ viewport: VIEW });
  await switchable(context, 'refused');
  const page = await context.newPage();
  await page.goto(url);
  const once = (await watch(page, 30, (s) => s.firstRun !== null)).at(-1);
  // And again: this load has one before it in the log, one that drew nothing.
  await page.waitForTimeout(1500);
  await page.reload();
  const twice = (await watch(page, 30, (s) => s.firstRun !== null || s.stopped !== null)).at(-1);
  await context.close();
  return { once, twice };
}

const [count, retry, reload, first] = await Promise.all([readCount(), readRetry(), readReload(), readFirst()]);
await browser.close();

// ── The controls first: nothing below means anything without them. ──
const reads = [
  ['rebuilding the plate…', null], ['The GPU dropped out. Trying again, 1:52 left', 112], ['trying again, about two minutes', 120],
  ['asking again in 16 s, up to 1 min 30 s more', 90], ['45 seconds left', 45], ['back in 2m 5s', 125], ['8 tries', null], ['about a minute left', 60],
];
const misread = reads.filter(([s, want]) => timeIn(s) !== want);
check('control: the reader finds a time in a caption that has one and none in today\'s', misread.length === 0,
  misread.length ? misread.map(([s, want]) => `"${s}" read ${timeIn(s)}, not ${want}`).join('; ') : `${reads.length} captions`);
check('control: a show that drew and lost its GPU ends on "The GPU stopped" with its buttons', retry.reached,
  `asked again after ${retry.ladder.join(' ')} s, then ${cut(retry.end.stopped)}`);
const cleared = retry.back.at(-1);
check('control: with the GPU handed back, the screen clears', !!cleared && !cleared.caption && !cleared.stopped && !cleared.firstRun,
  cleared ? `${cleared.t.toFixed(1)} s after` : 'never got that far');
check('control: a machine that never drew gets the first-run page, and again when it reloads', [first.once, first.twice].every((s) => s.firstRun !== null && s.stopped === null),
  `${cut(first.once.firstRun)}, then ${cut(first.twice.firstRun ?? first.twice.stopped)}`);
check('control: the storage a reload is judged on holds a load that drew and lost its GPU', reload.drew.lost,
  reload.drew.lost ? `"device lost" is in the stored log, ${reload.drew.after} lines after it` : `no "device lost" in ${reload.drew.lines} stored lines`);

// ── count ──
{
  /*
    What is left when an ask fails is that ask's own wait and every one after
    it. The page that ran the whole ladder says what they are; the page read
    here joins it at the first ask the two have in common (a device lost in its
    first five seconds has spent the 1 s one, so one of them may start later).
  */
  const joins = count.asks.find((a) => retry.ladder.includes(a.wait));
  const total = !joins ? null : retry.ladder.slice(retry.ladder.indexOf(joins.wait)).reduce((a, b) => a + b, 0) + (joins.at - count.first.at);
  // Five seconds to say it: most losses are over in one, and need no countdown.
  const late = count.seen.filter((s) => s.since >= 5);
  const said = late.map((s) => ({ ...s, left: s.caption === null ? null : timeIn(s.caption) }));
  const blank = said.filter((s) => s.left === null).length;
  const errs = said.filter((s) => s.left !== null).map((s) => s.left - (total - s.since));
  const worst = errs.reduce((a, e) => (Math.abs(e) > Math.abs(a) ? e : a), 0);
  const drop = blank === 0 && said.length > 1 ? said[0].left - said.at(-1).left : 0;
  const span = said.length > 1 ? said.at(-1).since - said[0].since : 0;
  const measured = total !== null && span > 25;
  check('control: the page the countdown is read on was on the ladder for half a minute', measured && late.every((s) => s.caption !== null),
    `${span.toFixed(0)} s read, ${total ?? '?'} s of asks from the first`);
  owedCheck('count', 'while the asks run, the caption says how long is left, right to 20 s and falling with the clock (55-20a)',
    measured && blank === 0 && Math.abs(worst) <= 20 && Math.abs(drop - span) <= 15,
    blank ? `${blank} of ${said.length} readings carry no time: ${cut(said.find((s) => s.left === null).caption)}`
      : `${said[0]?.left} s to ${said.at(-1)?.left} s over ${span.toFixed(0)} s, off by ${worst.toFixed(0)} s at most`);
}

// ── over ──
{
  const o = retry.over;
  owedCheck('over', 'the "GPU stopped" page comes up readable: nothing printed across it, both buttons on top (55-20h)',
    !!o && o.points > 50 && !o.across.length && !o.hidden.length,
    !o ? 'the page never came up'
      : `${o.points} points along its lines: ${o.across.length ? `across it ${o.across.join(', ')}` : 'nothing across it'}; ${o.hidden.length ? `covered: ${o.hidden.join(', ')}` : 'both buttons on top'}`);
}

// ── retry ──
{
  const end = retry.after.at(-1);
  /*
    A time has to be the new ladder's, the whole of it: a countdown started at
    the loss and never started again would say "0 s left" for two minutes. The
    1 s ask is put back where the ladder read above had already spent it.
  */
  const fresh = retry.ladder.reduce((a, b) => a + b, 0) + (retry.ladder[0] === 1 ? 0 : 1);
  const left = end ? timeIn(end.caption ?? '') : null;
  const ok = !!end && (end.stopped !== null || (left !== null && Math.abs(left - (fresh - end.t)) <= 10));
  owedCheck('retry', 'Try again with the GPU still gone brings the page back, or the time it will take, within 12 s (55-20a)', ok,
    end ? `${end.t.toFixed(1)} s after the press: ${end.stopped ? 'the page' : `the caption ${cut(end.caption)}${left === null ? '' : `, where ${(fresh - end.t).toFixed(0)} s are left`}`}` : 'the page never came up to press');
}

// ── reload ──
{
  const read = (seen) => {
    const wrong = seen.find((s) => s.firstRun !== null);
    const end = seen.at(-1);
    // A time, if that is what it shows, is a countdown under way: over the last five seconds it falls with the clock, and it is not about to run out.
    const from = seen.find((s) => end.t - s.t <= 5), a = timeIn(from.caption ?? ''), b = timeIn(end.caption ?? '');
    const counting = a !== null && b !== null && b >= 20 && Math.abs((a - b) - (end.t - from.t)) <= 2.5;
    return { ok: !wrong && (end.stopped !== null || counting),
      says: wrong ? `${cut(wrong.firstRun)} at ${wrong.t.toFixed(1)} s` : end.stopped ? 'the page' : `the caption ${cut(end.caption)}` };
  };
  const silent = read(reload.silent), refused = read(reload.refused);
  owedCheck('reload', 'a reload onto a GPU that is still away is not told about browsers, and gets the mid-show page or a time (55-20b)', silent.ok && refused.ok,
    `GPU silent: ${silent.says}; GPU refused: ${refused.says}`);
  const y = reload.yesterday;
  check('and a machine that drew yesterday and has no GPU today is told how to turn it on, not that its show dropped out', y.firstRun !== null && y.stopped === null && y.caption === null,
    `${cut(y.firstRun ?? y.stopped ?? y.caption)} at ${y.t.toFixed(1)} s`);
}

const bad = checks.filter((ok) => !ok).length;
console.log(bad ? `\n${bad} of ${checks.length} failed` : `\nall ${checks.length} passed${owed.size ? `, ${owed.size} owed` : ''}`);
process.exit(bad ? 1 : 0);

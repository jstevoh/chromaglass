#!/usr/bin/env node
/**
 * Are the phone's controls big enough for a finger, and is nothing sitting on
 * top of them? (PLAN 55-47, the Laws of UX audit)
 *
 *   npm run fingertargets
 *
 * What was found. The owner asked, 2026-12-23, whether the "Laws of UX" could
 * improve the app. Most of them had already been applied by the UI red team
 * (PLAN §55: 55-40 is proximity and isolation, 55-10 is Jakob's preview and
 * program, 55-33 is choice overload). What it had not done was measure every
 * control on the phone against Fitts's law: the time to hit a target grows as
 * it shrinks, and a fingertip's contact patch is about 10 mm, which is why
 * Apple's guidelines ask for 44 pt and phoneTabs.mjs holds the tabs to 44 px.
 * A walk of every phone sheet at 390×844 found two things, both on the sheet
 * a performer plays from:
 *
 *   the pads    the Motion sheet's 8×5 grid of pads (PhonePads.tsx) drew
 *               each pad as a 41 px button with a 4 px gap, so every pad was
 *               under the floor and a strike in a gap played nothing;
 *   the dot     the corner report dot (CrashReportButton.tsx) is a 24 px
 *               button at z-70, above the sheets, fixed on the promise that
 *               the corner "sits over no control". With the Motion sheet up
 *               it covered the right 11 px of pad 31, so a strike on that
 *               pad's edge saved a crash report to Downloads mid-show.
 *
 * What it asserts, on the built app in a phone-sized Chromium:
 *
 *   the pads    every pad and Track Select button is at least 44 px each
 *               way; their swatches still look as they did (39–43 px, 3–5 px
 *               apart), so the hit area grew and the drawing did not; and a
 *               finger in the gap between two swatches lands on a pad;
 *   captions    on each of the three layouts every pad and Track Select
 *               caption is its whole name, drawn inside its swatch, in no
 *               more than two lines (55-47d: Splatter, Streak, Alcohol,
 *               Orange and Ferrofluid were cut; padCaptions.mjs);
 *   the dot     with no sheet up the dot is there (so the walk below would
 *               see it if it came back); with each of the dock's six sheets
 *               up, at the sheet's top and scrolled to its end, the dot is not
 *               drawn and a tap at its centre does not reach it; and in the
 *               Motion sheet that same point does land on a pad, which is the
 *               reason the dot has to go.
 *
 * What it cannot see: a real finger. The 44 px floor is the platform's, and
 * whether a pad now feels easier to strike in time is the owner's thumb on a
 * real phone (docs/judging.md). The desk is measured too, by readable.mjs,
 * layout.mjs and deskreach.mjs, whose deskreachHits.mjs holds the short-window
 * bottles to a 24 px square each (55-47b; they were 20 px tall).
 */
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { launchChromium, port } from './chromium.mjs';
import { captionLines } from './padCaptions.mjs';

const PORT = port(4419, 'FINGERTARGETS_PORT');
const URL = `http://localhost:${PORT}/?look=classic&dpr=0.35&play=0`;
/** The platform's floor for a finger (Apple's 44 pt; phoneTabs.mjs holds the tabs to it). */
const FLOOR = 44;

const results = [];
const check = (name, ok, detail = '') => {
  results.push({ name, ok: !!ok });
  console.log(`${ok ? ' ok ' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
};

const notes = [];
const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--port', String(PORT), '--strictPort'],
  { stdio: ['ignore', 'pipe', 'pipe'], detached: true });
await new Promise((resolve, reject) => {
  const bail = setTimeout(() => reject(new Error('preview server did not start')), 30_000);
  server.stdout.on('data', (d) => { if (String(d).includes('localhost')) { clearTimeout(bail); resolve(); } });
  server.stderr.on('data', (d) => { notes.push(String(d).trim()); });
  server.on('exit', (c) => { clearTimeout(bail); reject(new Error(`preview exited ${c}: ${notes.join(' ').slice(0, 200)}`)); });
});
process.on('exit', () => { try { process.kill(-server.pid, 'SIGTERM'); } catch { server.kill('SIGTERM'); } });

const browser = await launchChromium(chromium, { headless: true });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 });
const page = await ctx.newPage();
page.setDefaultTimeout(60_000);
const fresh = async () => {
  await page.goto(URL, { waitUntil: 'load' });
  for (let i = 0; i < 80 && !(await page.getByTestId('phone-stage').count()); i++) await page.waitForTimeout(250);
  await page.waitForTimeout(800);
};
/*
  The sheet opened as a thumb opens it: a tap on its dock button. Playwright's
  tap goes through actionability waits that stall in some sandboxes, so the
  tap is sent to the button's centre by hand, as layoutProbe.mjs's clickAt does.
*/
const openSheet = async (id) => {
  const box = await page.getByTestId(id).first().boundingBox();
  if (!box) return false;
  await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
  // Found by its own test id (phone-open-dye opens phone-sheet-dye), not by the
  // data-phone-sheet mark the fix hides the dot with, so that without the fix
  // the walk still opens every sheet and fails on the dot, not on the opening.
  const sheet = page.getByTestId(id.replace('phone-open-', 'phone-sheet-'));
  for (let i = 0; i < 20 && !(await sheet.count()); i++) await page.waitForTimeout(100);
  await page.waitForTimeout(400);
  return (await sheet.count()) > 0;
};
/** The dot's box when it is drawn, else null; and what a tap at the corner it occupies would reach. */
const corner = (at = null) => page.evaluate((at) => {
  const dot = document.querySelector('[data-testid="quick-report"]');
  const r = dot?.getBoundingClientRect();
  const drawn = !!r && r.width > 0 && r.height > 0 && getComputedStyle(dot).display !== 'none';
  /*
    The square the dot takes, as read from the drawn dot with no sheet up
    (`at`; hidden, it has no box of its own to read), or its 4 px inset and
    24 px size from CrashReportButton.tsx for that first reading. Probed on
    a 5×5 grid rather than at its centre: pad 31 ran under the dot's left
    11 px, not under its middle, so a centre probe would have missed it.
  */
  const sq = at ?? { x: innerWidth - 28, y: innerHeight - 28, w: 24, h: 24 };
  const hits = [];
  for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) {
    const e = document.elementFromPoint(sq.x + 1 + i * (sq.w - 2) / 4, sq.y + 1 + j * (sq.h - 2) / 4);
    if (e) hits.push(e);
  }
  const pad = hits.map((e) => e.closest('[data-testid^="phone-pads-pad-"]')).find(Boolean);
  const hit = hits[hits.length - 1];
  return {
    drawn, box: drawn ? { x: r.x, y: r.y, w: r.width, h: r.height } : null, width: innerWidth,
    reachesDot: hits.some((e) => e.closest('[data-testid="quick-report"]')),
    pad: pad?.dataset.testid ?? null,
    hit: pad?.dataset.testid ?? (hits.some((e) => e.closest('[data-testid="quick-report"]')) ? 'quick-report' : null) ?? (hit ? (hit.closest('[data-testid]')?.dataset.testid ?? hit.tagName) : null),
  };
}, at);
/** Scroll the open sheet's scroller to its top (0) or its end (1); false when nothing in it scrolls. */
const scrollSheet = (id, to) => page.evaluate(([id, to]) => {
  const sheet = document.querySelector(`[data-testid="${id.replace('phone-open-', 'phone-sheet-')}"]`);
  const s = [...(sheet?.querySelectorAll('*') ?? [])].find((e) => e.scrollHeight > e.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(e).overflowY));
  if (!s) return false;
  s.scrollTop = to ? s.scrollHeight : 0;
  return true;
}, [id, to]);

// ── 1. The pads ──
await fresh();
const motion = await openSheet('phone-open-play');
await page.getByTestId('phone-pads-pad-39').scrollIntoViewIfNeeded().catch(() => {});
await page.waitForTimeout(300);
const pads = await page.evaluate(() => {
  const box = (e) => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; };
  const pads = [...document.querySelectorAll('[data-testid^="phone-pads-pad-"]')].map(box);
  const picks = [...document.querySelectorAll('[data-testid^="phone-pads-pick-"]')].map(box);
  const sw = [...document.querySelectorAll('[data-testid^="phone-pads-pad-"] [data-pad-swatch]')].map(box);
  // Gaps between neighbours in the last row, the one just scrolled into view.
  const last = sw[sw.length - 1];
  const row = sw.filter((s) => Math.abs(s.y - last.y) < 2).sort((a, b) => a.x - b.x);
  const gaps = row.slice(1).map((s, i) => s.x - (row[i].x + row[i].w));
  // A finger in the gap between that row's first two swatches.
  let between = null;
  if (row.length >= 2) {
    const x = (row[0].x + row[0].w + row[1].x) / 2, y = row[0].y + row[0].h / 2;
    between = document.elementFromPoint(x, y)?.closest('[data-testid^="phone-pads-pad-"]')?.dataset.testid ?? null;
  }
  // And in the gap between two rows: pad 31 above, pad 39 below it.
  const swOf = (i) => document.querySelector(`[data-testid="phone-pads-pad-${i}"] [data-pad-swatch]`)?.getBoundingClientRect();
  const a = swOf(31), b = swOf(39);
  const rowGap = a && b ? b.y - a.bottom : null;
  const below = a && b ? document.elementFromPoint(a.x + a.width / 2, (a.bottom + b.y) / 2)?.closest('[data-testid^="phone-pads-pad-"]')?.dataset.testid ?? null : null;
  const pair = [32, 33].map((i) => `phone-pads-pad-${i}`);
  return { pads, picks, sw, gaps, between, pair, rowGap, below };
});
const least = (bs) => (bs.length ? Math.min(...bs.map((b) => Math.min(b.w, b.h))) : 0);
check(`the Motion sheet opens with its grid of pads and Track Select (40 pads, 8 pickers)`,
  motion && pads.pads.length === 40 && pads.picks.length === 8, `sheet ${motion}, ${pads.pads.length} pads, ${pads.picks.length} pickers`);
check(`every pad is at least ${FLOOR} px each way, so a fingertip fits (Fitts's law; was 41 px)`,
  pads.pads.length === 40 && least(pads.pads) >= FLOOR, `smallest ${least(pads.pads).toFixed(1)} px`);
check(`every Track Select button is at least ${FLOOR} px each way (was 41 px wide)`,
  pads.picks.length === 8 && least(pads.picks) >= FLOOR, `smallest ${least(pads.picks).toFixed(1)} px`);
const swMin = least(pads.sw), swMax = pads.sw.length ? Math.max(...pads.sw.map((b) => Math.max(b.w, b.h))) : 0;
check('the pads still look as they did: each swatch 39–43 px, 3–5 px apart, so the hit area grew and the drawing did not',
  pads.sw.length === 40 && swMin >= 39 && swMax <= 43 && pads.gaps.length === 7 && pads.gaps.every((g) => g >= 3 && g <= 5),
  `${pads.sw.length} swatches ${swMin.toFixed(1)}–${swMax.toFixed(1)} px, gaps ${pads.gaps.map((g) => g.toFixed(1)).join(' ')}`);
check('a finger in the gap between two swatches, side by side or one above the other, lands on one of those two pads',
  pads.pair.includes(pads.between) && ['phone-pads-pad-31', 'phone-pads-pad-39'].includes(pads.below) && pads.rowGap >= 3 && pads.rowGap <= 5,
  `between pads 32 and 33 → ${pads.between ?? 'nothing'}; between 31 and 39 (${pads.rowGap?.toFixed(1)} px apart) → ${pads.below ?? 'nothing'}`);
// The captions on those pads, on each of the three layouts (55-47d): whole
// names, drawn inside their swatches. The lines live in padCaptions.mjs.
await captionLines(page, check);

// ── 2. The corner dot ──
await fresh();
const bare = await corner();
check('with no sheet up the report dot is drawn in the corner and a tap there reaches it (the walk below can see it)',
  bare.drawn && bare.reachesDot && Math.round(bare.box?.w) === 24 && bare.box.x + bare.box.w > bare.width - 8,
  `drawn ${bare.drawn}, ${bare.box ? `${Math.round(bare.box.w)}×${Math.round(bare.box.h)} at ${Math.round(bare.box.x)},${Math.round(bare.box.y)}` : '-'}, reaches ${bare.hit}`);
const dotBox = bare.box;

const docks = await page.locator('[data-testid^="phone-open-"]').evaluateAll((els) => [...new Set(els.map((e) => e.dataset.testid))]);
const seen = [];
let padUnder = null;
for (const id of docks) {
  await fresh();
  if (!(await openSheet(id))) { seen.push({ id, opened: false }); continue; }
  const top = await corner(dotBox);
  const scrolls = await scrollSheet(id, 1);
  await page.waitForTimeout(200);
  const end = await corner(dotBox);
  // As the sheet opens, its fourth row of pads runs under the corner (pad 31 at 390×844).
  if (id === 'phone-open-play') padUnder = { ...([top, end].find((c) => c.pad) ?? top), scrolls };
  seen.push({ id, opened: true, top, end, scrolls });
}
check('the dock has its six sheets and each one opens', docks.length === 6 && seen.every((s) => s.opened),
  seen.map((s) => `${s.id.replace('phone-open-', '')}${s.opened ? '' : ' (did not open)'}`).join(' '));
const covered = seen.filter((s) => s.opened && (s.top.drawn || s.top.reachesDot || s.end.drawn || s.end.reachesDot));
check('with any of the dock\'s six sheets up, at its top and scrolled to its end, the report dot is not drawn and a tap at its corner never reaches it',
  seen.length === 6 && covered.length === 0,
  covered.length ? covered.map((s) => `${s.id}: top ${s.top.hit}, end ${s.end.hit}`).join('; ') : seen.map((s) => `${s.id.replace('phone-open-', '')} → ${s.end?.hit ?? 'not open'}`).join(', '));
check('and in the Motion sheet that corner holds a pad, which is why the dot has to give way',
  padUnder?.pad === 'phone-pads-pad-31' && !padUnder.reachesDot && padUnder.scrolls,
  `corner reaches ${padUnder?.hit ?? 'nothing'}; the sheet scrolled to its end: ${padUnder?.scrolls}; sheets that did not scroll: ${seen.filter((s) => s.opened && !s.scrolls).map((s) => s.id.replace('phone-open-', '')).join(' ') || 'none'}`);

await browser.close();
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} fingertargets checks passed`);
process.exit(failed.length ? 1 : 0);

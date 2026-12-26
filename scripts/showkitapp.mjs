#!/usr/bin/env node
/**
 * The one-file backup in the app (PLAN 54n-2): the phone's More sheet and the
 * desk's Set menu make the file and take it back, through a real download and
 * a real file chooser, and the page that starts again holds the same show.
 *
 *   npm run showkitapp            # builds, then about half a minute
 *   npm run showkitapp -- --head  # watch it
 *
 * `npm run showkit` proves the copy itself in Node. What it cannot see is the
 * part the owner will touch on 12-06: that the buttons are there on both
 * layouts, that what they hand the browser is the file the library writes,
 * that the question before a restore is asked and a "no" writes nothing, and
 * that the reload after a "yes" opens on the restored set rather than on the
 * React state the page held before (useCloudSyncReload's note in cloudSync.ts
 * is why that matters: a list held in state and saved over the new one would
 * undo the restore). So, on an emulated phone:
 *
 *   1. a machine with a show of its own (a named set, a saved set, the palette
 *      lock, Follow songs off) backs up from More › Backup: a file comes down,
 *      named for the day, holding those stores as their strings;
 *   2. the machine is wiped, the file chosen from More › Restore, the question
 *      answered "no": nothing is written;
 *   3. chosen again and answered "yes": the page starts again, and two and a
 *      half seconds after it has drawn every carried store is still the
 *      backed-up string (no module's first save wrote its old state over it);
 *   4. a machine whose storage is full: the same file is refused in words on
 *      the sheet, no store changes, and the page does not start again (it used
 *      to be left with some of the file's stores and some of its own);
 *   5. on the laptop's layout, Set › Back up everything hands down the same
 *      stores.
 */
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { launchChromium, port, untilServing } from './chromium.mjs';

const HEADED = process.argv.includes('--head');
const PORT = port(4189, 'SHOWKIT_PORT');
let passed = 0, failed = 0;
const check = (name, ok, detail = '') => { if (ok) passed++; else failed++; console.log(`${ok ? ' ok ' : ' FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`); };

const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'ignore', detached: true });
const stop = () => { try { process.kill(-server.pid, 'SIGTERM'); } catch { server.kill('SIGTERM'); } };
process.on('exit', stop);
await untilServing(PORT, { child: server });

const URL = `http://localhost:${PORT}/?debug&look=classic&dpr=0.35&play=0`;
const browser = await launchChromium(chromium, { headless: !HEADED });
const errors = [];

/** The show this machine holds before the backup, as the app's own modules would have written it. */
const SHOW = {
  'chromaglass-setlist': JSON.stringify({ name: 'Dec 13 rehearsal', items: [{ id: 'a', kind: 'preset', ref: 'classic' }, { id: 'b', kind: 'preset', ref: 'fillmore' }] }),
  'chromaglass-sets': JSON.stringify([{ name: 'Encore', items: [{ id: 'c', kind: 'preset', ref: 'classic' }] }]),
  'chromaglass-palette-lock': '3',
  'chromaglass-follow-songs': '0',
};
const read = (page, keys) => page.evaluate((ks) => Object.fromEntries(ks.map(k => [k, localStorage.getItem(k)])), keys);

const open = async (viewport, phone) => {
  const ctx = await browser.newContext({ viewport, isMobile: phone, hasTouch: phone, deviceScaleFactor: 1, acceptDownloads: true });
  const page = await ctx.newPage();
  page.setDefaultTimeout(60_000);
  page.on('pageerror', (e) => errors.push(e.message));
  return { ctx, page };
};
const ready = async (page, testId) => {
  for (let i = 0; i < 80 && !(await page.getByTestId(testId).count()); i++) await page.waitForTimeout(250);
  await page.waitForTimeout(600);
};
const moreSheet = async (page) => {
  await ready(page, 'phone-open-more');
  await page.getByTestId('phone-open-more').first().tap();
  await page.getByTestId('phone-backup').first().scrollIntoViewIfNeeded();
};

try {
  const { ctx, page } = await open({ width: 390, height: 844 }, true);
  await page.goto(URL, { waitUntil: 'load' });
  await ready(page, 'phone-stage');
  await page.evaluate((show) => { for (const [k, v] of Object.entries(show)) localStorage.setItem(k, v); }, SHOW);
  await page.reload({ waitUntil: 'load' });
  await moreSheet(page);
  check('the phone\'s More sheet has Backup, with both buttons', await page.getByTestId('phone-backup-export').isVisible() && await page.getByTestId('phone-backup-import').isVisible());

  // 1. Back up.
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByTestId('phone-backup-export').tap()]);
  const file = await dl.path();
  const text = readFileSync(file, 'utf8');
  const backup = JSON.parse(text);
  check('a file comes down, named for the day', /^chromaglass-backup-\d{4}-\d{2}-\d{2}\.chromaglass-show\.json$/.test(dl.suggestedFilename()), dl.suggestedFilename());
  const had = await read(page, Object.keys(backup.keys));
  const carried = Object.keys(backup.keys);
  check(`it holds the show (${carried.length} stores)`, Object.keys(SHOW).every(k => backup.keys[k] === SHOW[k]), Object.keys(SHOW).filter(k => backup.keys[k] !== SHOW[k]).join(', '));
  check('the sheet says what went into it', /Dec 13|saved look|saved set/.test(await page.getByTestId('phone-backup-said').innerText()), await page.getByTestId('phone-backup-said').innerText());

  // 2. Wipe, choose the file, answer no.
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'load' });
  await moreSheet(page);
  const wiped = await read(page, carried);
  let asked = '';
  page.once('dialog', (d) => { asked = d.message(); void d.dismiss(); });
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.getByTestId('phone-backup-import').tap()]);
  await chooser.setFiles(file);
  await page.waitForTimeout(1200);
  check('before a restore it asks, naming what the file holds', /Replace this machine's show/.test(asked) && /saved set/.test(asked), asked.replace(/\n+/g, ' '));
  check('a "no" writes nothing', JSON.stringify(await read(page, carried)) === JSON.stringify(wiped));

  // 3. Again, answer yes: the page starts again with the show in it.
  page.once('dialog', (d) => { void d.accept(); });
  const [chooser2] = await Promise.all([page.waitForEvent('filechooser'), page.getByTestId('phone-backup-import').tap()]);
  await Promise.all([page.waitForEvent('load', { timeout: 20_000 }), chooser2.setFiles(file)]);
  await ready(page, 'phone-stage');
  await page.waitForTimeout(2500); // the stores' own saves run after the first render: give them the chance to undo it
  const after = await read(page, carried);
  const differ = carried.filter(k => after[k] !== had[k]);
  check('after the restore and the reload, every store is the backed-up string', differ.length === 0, differ.join(', '));

  // 4. A full machine. The filler is a key the backup does not carry, grown until the browser itself
  // refuses more. The first store in the list is as long here as in the file, so it does go in and the
  // refusal comes after it: with every store one letter long the first write was the one refused, and
  // a restore that stopped where it stood passed, having changed nothing yet.
  await moreSheet(page);
  const full = await page.evaluate(({ keys, first }) => {
    keys.forEach((k, i) => localStorage.setItem(k, 'm'.repeat(i ? 1 : first)));
    let fill = 'x'.repeat(4_000_000);
    for (let step = 2_000_000; step >= 1;) {
      try { localStorage.setItem('check-filler', fill + 'x'.repeat(step)); fill += 'x'.repeat(step); } catch { step = Math.floor(step / 2); }
    }
    window.__notRestarted = true;
    return fill.length;
  }, { keys: carried, first: backup.keys[carried[0]].length });
  const mine = await read(page, carried);
  page.once('dialog', (d) => { void d.accept(); });
  const [chooser3] = await Promise.all([page.waitForEvent('filechooser'), page.getByTestId('phone-backup-import').tap()]);
  await chooser3.setFiles(file);
  await page.waitForFunction(() => /did not restore/.test(document.querySelector('[data-testid="phone-backup-said"]')?.textContent ?? ''), null, { timeout: 10_000 }).catch(() => {});
  await page.waitForTimeout(1200); // past the 700 ms a restore waits before starting the page again
  const now = await read(page, carried);
  const half = carried.filter(k => now[k] !== mine[k]);
  const words = await page.getByTestId('phone-backup-said').innerText().catch(() => 'nothing');
  check(`a machine with its storage full (${(full / 1e6).toFixed(1)} M characters) keeps its own show whole`, half.length === 0, half.join(', '));
  check('the sheet says it did not go in and that the show here is untouched', /did not restore/.test(words) && /untouched/.test(words), words);
  check('and the page does not start again', await page.evaluate(() => window.__notRestarted === true));
  await ctx.close();

  // 5. The laptop's layout: Set › Back up everything.
  const desk = await open({ width: 1440, height: 900 }, false);
  await desk.page.goto(URL, { waitUntil: 'load' });
  await ready(desk.page, 'desk-preview');
  await desk.page.evaluate((show) => { for (const [k, v] of Object.entries(show)) localStorage.setItem(k, v); }, SHOW);
  await desk.page.reload({ waitUntil: 'load' });
  await ready(desk.page, 'desk-preview');
  const perform = desk.page.getByTestId('mode-segmented-perform');
  if (await perform.count()) await perform.first().click();
  await desk.page.getByTestId('set-menu').first().click();
  check('the desk\'s Set menu has Back up everything and Restore from backup', /Back up everything/.test(await desk.page.getByTestId('set-export-show').innerText()) && /Restore from backup/.test(await desk.page.getByTestId('set-import-show').innerText()));
  const [dl2] = await Promise.all([desk.page.waitForEvent('download'), desk.page.getByTestId('set-export-show').click()]);
  const deskBackup = JSON.parse(readFileSync(await dl2.path(), 'utf8'));
  check('the desk\'s file holds the same show', Object.keys(SHOW).every(k => deskBackup.keys[k] === SHOW[k]));
  await desk.ctx.close();
} catch (e) {
  check('the run finished', false, e.message.split('\n')[0]);
} finally {
  await browser.close();
}
check('no page error on the way', errors.length === 0, errors.slice(0, 3).join(' | '));
console.log(`\n${passed} passed, ${failed} failed`);
stop();
process.exit(failed ? 1 : 0);

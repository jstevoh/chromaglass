/**
 * The saved logos: a logo loaded once is one click away for the rest of the
 * night, and after the app is started again (PLAN 50l-4f; `npm run logoshelf`).
 *
 * PR 2716 put a shelf under Load a logo (Settings, Logo & Titles) so that a
 * performer does not open a file picker in front of a room. The client's logo
 * is not built in, on purpose: it is loaded once on the show's Mac and the
 * shelf is the only thing that keeps it there. So the fault to catch is a quiet
 * one. Loading a logo still works on a shelf that saves nothing, the name is on
 * the screen until the app is closed, and the first anyone knows is the next
 * evening, with an empty shelf. Nothing read it before this.
 *
 * The page below is the panel's own section and the show's own handler
 * (`MarkSection`, `useCastFeed`), with the plate's engine replaced by one that
 * writes down the picture it was handed: its size and the colour in the middle
 * of it. So "the plate got the logo" is read from pixels, and a shelf that
 * hands over the wrong picture, or an empty file with the right name, fails.
 * The logos are plain coloured blocks made here; no client's artwork is in
 * this repository or needed by it.
 *
 *   1. a logo loaded from a file reaches the plate, is on the shelf and is the
 *      one marked as on;
 *   2. a second logo with the same file name is a second logo: a client's new
 *      version is usually called what the old one was;
 *   3. the same picture loaded twice is on the shelf once;
 *   4. after a reload both are there, and none is marked, since the plate has
 *      none;
 *   5. one click hands the plate that picture, and puts nothing new on the
 *      shelf, for a saved one and for ChromaGlass's own;
 *   6. Take it off takes it off the plate and leaves it on the shelf;
 *   7. a removed one is gone, still gone after a reload, and the other is not;
 *      ChromaGlass's own has no remove button;
 *   8. a file that is not a picture is never saved;
 *   9. the same again where the browser has no IndexedDB, which is what the
 *      second store is for;
 *  10. on the free tier there is no shelf, the plate gets ChromaGlass's mark
 *      whatever file is handed in, and nothing is saved.
 *
 *   npm run logoshelf      (a browser, no GPU; about ten seconds)
 */
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { build } from 'esbuild';
import { chromium } from 'playwright';
import { launchChromium } from './chromium.mjs';

let failed = 0;
const line = (ok, name, read) => {
  if (!ok) failed++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}: ${read}`);
};

const entry = `
  import { createElement as h, useRef, useState } from 'react';
  import { createRoot } from 'react-dom/client';
  import { MarkSection } from './src/components/settings/StageSections';
  import { useCastFeed } from './src/app/useCastFeed';
  import { listSavedLogos } from './src/lib/logoLibrary';

  // The plate: what it was last handed, and how many times.
  const plate = { loads: 0, clears: 0, now: null };
  const colourOf = (img) => {
    const c = document.createElement('canvas'); c.width = c.height = 9;
    const g = c.getContext('2d'); g.drawImage(img, 0, 0, 9, 9);
    return [...g.getImageData(4, 4, 1, 1).data];
  };
  const engine = {
    loadMark(img, w, h) { plate.loads++; plate.now = { w, h, rgba: colourOf(img) }; },
    clearMark() { plate.clears++; plate.now = null; },
  };
  const engines = () => [engine];
  const said = [];
  const settings = {};
  const lay = Object.assign((s) => s, { news: () => () => {} });
  const ride = { desk: (s) => s, wall: (s) => s, cast: lay };
  const ear = { view: { get: () => null, subscribe: () => () => {} }, live: { current: null }, onReading: () => () => {}, debug: () => null };
  const hear = () => null;
  const castSend = () => {};
  const output = {};
  const ref = (v) => ({ current: v });
  const refs = { mark: ref(null), toast: ref((m) => said.push(m)), ready: ref(() => {}), stage: ref(null), settings: ref(settings), audio: ref(null) };

  function App() {
    const markInputRef = useRef(null);
    const { markLoaded, loadMark, clearMark } = useCastFeed({
      wallLook: null, wallSettings: settings, effectiveSettings: settings, isActive: true, isAutomated: false,
      activeLayer: 0, seedCount: 0, clearTrigger: 0, drainTrigger: 0, activePresetId: null, presetSeq: 0,
      paletteLock: null, shownOutput: output, castSend, mirrorCount: 0, ridePlate: ride, markUrlRef: refs.mark,
      bothEngines: engines, setToastRef: refs.toast, castReadyRef: refs.ready, isCasting: false, ear, hear,
      songChange: null, stageRef: refs.stage, settingsRef: refs.settings, renderAudioRef: refs.audio, renderAudio: null,
    });
    window.shelf = {
      plate, said, loadMark, saved: async () => (await listSavedLogos()).filter((l) => !l.builtIn).length,
      // The shelf as it is on the screen: each row's picture by its own colour, and whether it is marked as on.
      rows: async () => Promise.all([...document.querySelectorAll('[data-testid=saved-logo-shelf] img')].map(async (img) => {
        await img.decode();
        const card = img.closest('button'), id = card.dataset.testid.replace('saved-logo-', '');
        return { id, name: card.querySelector('span').textContent, rgba: colourOf(img),
          on: !!card.querySelector('svg'), removable: !!document.querySelector('[data-testid="saved-logo-remove-' + id + '"]') };
      })),
    };
    const c = { settings, onUpdate() {}, markLoaded, onMarkFile: loadMark, onMarkClear: clearMark, focusSection: null,
      markInputRef, keep: () => true, shown: () => true, CARD: '', GRID: '', TITLE: '' };
    return h(MarkSection, { c });
  }
  createRoot(document.getElementById('root')).render(h(App));
`;
const js = (await build({
  stdin: { contents: entry, resolveDir: process.cwd(), loader: 'tsx', sourcefile: 'entry.tsx' },
  bundle: true, format: 'esm', platform: 'browser', write: false, logLevel: 'warning', jsx: 'automatic',
  define: { 'process.env.NODE_ENV': '"production"', 'import.meta.env': '{}' },
  loader: { '.png': 'dataurl', '.svg': 'dataurl', '.css': 'empty', '.wgsl': 'text' },
})).outputFiles[0].text;
const html = '<!doctype html><meta charset="utf-8"><body><div id="root"></div><script type="module" src="/entry.js"></script></body>';
const server = createServer((req, res) => {
  const p = req.url.split('?')[0];
  if (p === '/entry.js') { res.writeHead(200, { 'content-type': 'text/javascript' }); res.end(js); return; }
  if (p === '/') { res.writeHead(200, { 'content-type': 'text/html' }); res.end(html); return; }
  // ChromaGlass's own mark is an address beside the script (src/brand.ts), not bytes in it.
  if (p === '/assets/brand/mark.svg') { res.writeHead(200, { 'content-type': 'image/svg+xml' }); res.end(readFileSync('src/assets/brand/mark.svg')); return; }
  res.writeHead(404); res.end();
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const origin = `http://127.0.0.1:${server.address().port}/`;
const browser = await launchChromium(chromium);

const RED = [220, 20, 20], BLUE = [20, 40, 220];
const is = (rgba, c) => !!rgba && rgba[3] > 250 && c.every((v, i) => Math.abs(rgba[i] - v) <= 3);
const colour = (rgba) => (is(rgba, RED) ? 'red' : is(rgba, BLUE) ? 'blue' : rgba ? `rgba(${rgba.join(' ')})` : 'nothing');
const plateSays = (p) => (p ? `${colour(p.rgba)} ${p.w}x${p.h}` : 'nothing');
const shelfSays = (rows) => rows.map((r) => `${r.name} (${r.id.startsWith('builtin:') ? 'built in' : colour(r.rgba)}${r.on ? ', on' : ''})`).join(', ') || 'no rows';

async function open(ctx) {
  const page = await ctx.newPage();
  page.on('pageerror', (e) => line(false, 'the page runs', e.message));
  await page.goto(origin);
  await page.waitForFunction(() => window.shelf);
  return page;
}
const rowsOf = (page) => page.evaluate(() => window.shelf.rows());
const plateOf = (page) => page.evaluate(() => window.shelf.plate);
/*
 * A save is a write to a database and then a render, with nothing on the page
 * that says it is over. So each step waits for the shelf to read as it should,
 * for up to three seconds, and then reads it once more a little later: a row
 * that arrives late, or one too many, is seen and not raced past.
 */
async function settled(page, want) {
  const until = Date.now() + 3000;
  while (Date.now() < until && !want(await rowsOf(page), await plateOf(page))) await page.waitForTimeout(30);
  await page.waitForTimeout(250);
  return { rows: await rowsOf(page), plate: await plateOf(page) };
}
const made = (page, c, w, h) => page.evaluate(({ c, w, h }) => {
  const e = document.createElement('canvas'); e.width = w; e.height = h;
  const g = e.getContext('2d'); g.fillStyle = `rgb(${c.join(',')})`; g.fillRect(0, 0, w, h);
  return e.toDataURL('image/png').split(',')[1];
}, { c, w, h }).then((b64) => ({ name: 'band-mark.png', mimeType: 'image/png', buffer: Buffer.from(b64, 'base64') }));
const kept = (rows) => rows.filter((r) => !r.id.startsWith('builtin:'));
const onIs = (rows, c) => rows.filter((r) => r.on).length === 1 && is(rows.find((r) => r.on).rgba, c);
const rowOf = (rows, c) => kept(rows).find((r) => is(r.rgba, c));
const click = (page, id) => page.locator(`[data-testid="${id}"]`).click({ timeout: 3000 }).then(() => true, () => false);

/*
 * How many logos each store holds, read from the stores themselves. The second
 * is a few megabytes and says nothing when it is full, so an app that fell back
 * to it with a database there would pass every line below with these small
 * pictures and lose a client's large one.
 */
const stores = (page) => page.evaluate(async () => {
  const text = localStorage.getItem('chromaglass-saved-logos-v1');
  const inText = text ? JSON.parse(text).length : 0;
  if (!window.indexedDB) return { database: 0, text: inText };
  const db = await new Promise((r, no) => { const q = indexedDB.open('chromaglass-logo-library'); q.onsuccess = () => r(q.result); q.onerror = () => no(q.error); });
  const n = db.objectStoreNames.contains('logos') ? await new Promise((r, no) => { const q = db.transaction('logos').objectStore('logos').count(); q.onsuccess = () => r(q.result); q.onerror = () => no(q.error); }) : 0;
  db.close();
  return { database: n, text: inText };
});

// What both stores owe: load, keep through a reload, hand back, remove.
async function storeKeeps(ctx, where, own) {
  let page = await open(ctx);
  const red = await made(page, RED, 64, 32), blue = await made(page, BLUE, 40, 40);
  const fresh = await settled(page, (r) => r.length === 1);
  line(fresh.rows.length === 1 && fresh.rows[0].id === 'builtin:chromaglass' && !fresh.rows[0].on && !fresh.rows[0].removable,
    `${where}, a new shelf holds ChromaGlass's own mark, not marked as on and with no remove button`, shelfSays(fresh.rows));

  await page.setInputFiles('#mark-file', red);
  let s = await settled(page, (r) => kept(r).length === 1 && onIs(r, RED));
  line(is(s.plate.now?.rgba, RED) && s.plate.now.w === 64 && s.plate.now.h === 32, `${where}, a logo loaded from a file reaches the plate`, plateSays(s.plate.now));
  line(kept(s.rows).length === 1 && onIs(s.rows, RED) && rowOf(s.rows, RED).name === 'band mark', `${where}, and it is on the shelf under its file's name, marked as on`, shelfSays(s.rows));

  await page.setInputFiles('#mark-file', blue);
  s = await settled(page, (r) => kept(r).length === 2 && onIs(r, BLUE));
  line(kept(s.rows).length === 2 && onIs(s.rows, BLUE), `${where}, a second logo with the same file name is kept beside the first`, shelfSays(s.rows));

  await page.setInputFiles('#mark-file', red);
  s = await settled(page, (r) => onIs(r, RED));
  line(kept(s.rows).length === 2 && onIs(s.rows, RED), `${where}, the first loaded again is on the shelf once`, shelfSays(s.rows));

  await page.close();
  page = await open(ctx);
  s = await settled(page, (r) => kept(r).length === 2);
  const back = s.rows;
  const in2 = await stores(page), other = own === 'database' ? 'text' : 'database';
  line(in2[own] === 2 && in2[other] === 0, `${where}, which is where they are kept`, `${in2.database} in the database, ${in2.text} in the other store`);
  line(!!rowOf(back, RED) && !!rowOf(back, BLUE) && kept(back).length === 2 && !back.some((r) => r.on) && s.plate.now === null,
    `${where}, both are there when the app is started again, and neither is marked while the plate has none`, shelfSays(back));

  // The other one from the one last on, so a click that did nothing and a stored choice both read wrong.
  const blueRow = rowOf(back, BLUE);
  await click(page, `saved-logo-${blueRow?.id}`);
  s = await settled(page, (r, p) => p.loads === 1 && onIs(r, BLUE));
  line(s.plate.loads === 1 && is(s.plate.now?.rgba, BLUE) && s.plate.now.w === 40 && s.plate.now.h === 40, `${where}, one click hands the plate that logo, its own size`, plateSays(s.plate.now));
  line(kept(s.rows).length === 2 && onIs(s.rows, BLUE), `${where}, and it is marked as on with nothing new on the shelf`, shelfSays(s.rows));
  return { page, blueRow, red };
}

try {
  const ctx = await browser.newContext();
  let { page } = await storeKeeps(ctx, 'in the browser\'s database', 'database');

  await click(page, 'saved-logo-builtin:chromaglass');
  let s = await settled(page, (r, p) => p.loads === 2 && r[0].on);
  line(s.plate.loads === 2 && is(s.plate.now?.rgba, s.rows[0].rgba.slice(0, 3)) && !is(s.plate.now?.rgba, RED) && !is(s.plate.now?.rgba, BLUE) && s.rows[0].on && kept(s.rows).length === 2,
    'ChromaGlass\'s own mark is one click too, and is not saved a second time as a logo of the performer\'s', `${plateSays(s.plate.now)}; ${shelfSays(s.rows)}`);

  await click(page, 'mark-clear');
  s = await settled(page, (r, p) => p.clears === 1 && !r.some((x) => x.on));
  line(s.plate.clears === 1 && s.plate.now === null && kept(s.rows).length === 2 && !s.rows.some((r) => r.on),
    'Take it off takes it off the plate and leaves the shelf as it was', `plate ${plateSays(s.plate.now)}; ${shelfSays(s.rows)}`);

  await page.setInputFiles('#mark-file', { name: 'notes.png', mimeType: 'image/png', buffer: Buffer.from('not a picture') });
  await page.waitForFunction(() => window.shelf.said.some((m) => m.includes('would not open')), null, { timeout: 3000 }).catch(() => {});
  s = await settled(page, () => true);
  const said = await page.evaluate(() => window.shelf.said.at(-1));
  line(kept(s.rows).length === 2 && s.plate.now === null && said === 'That file would not open as a picture', 'a file that is not a picture is refused and never saved', `"${said}"; ${shelfSays(s.rows)}`);

  await click(page, `saved-logo-remove-${rowOf(s.rows, BLUE)?.id}`);
  await settled(page, (r) => kept(r).length === 1);
  await page.close();
  page = await open(ctx);
  s = await settled(page, (r) => kept(r).length === 1);
  line(kept(s.rows).length === 1 && !!rowOf(s.rows, RED), 'a removed logo is gone after the app is started again, and the other is kept', shelfSays(s.rows));
  await ctx.close();

  // No IndexedDB: the second store, in localStorage.
  const old = await browser.newContext();
  await old.addInitScript(() => Object.defineProperty(window, 'indexedDB', { value: undefined }));
  const o = await storeKeeps(old, 'with no database', 'text');
  await click(o.page, `saved-logo-remove-${o.blueRow?.id}`);
  await settled(o.page, (r) => kept(r).length === 1);
  await o.page.close();
  page = await open(old);
  s = await settled(page, (r) => kept(r).length === 1);
  line(kept(s.rows).length === 1 && !!rowOf(s.rows, RED), 'with no database, a removed logo is gone after the app is started again, and the other is kept', shelfSays(s.rows));
  await old.close();

  // The free tier, as the Mac app's shell says it.
  const free = await browser.newContext();
  await free.addInitScript(() => { window.__CHROMAGLASS_NATIVE__ = { license: { enforced: true } }; });
  page = await open(free);
  const handed = await made(page, RED, 64, 32);
  await page.evaluate(async (b64) => {
    const blob = await (await fetch(`data:image/png;base64,${b64}`)).blob();
    window.shelf.loadMark(new File([blob], 'band-mark.png', { type: 'image/png' }));
  }, handed.buffer.toString('base64'));
  await page.waitForFunction(() => window.shelf.plate.loads > 0, null, { timeout: 3000 }).catch(() => {});
  await page.waitForTimeout(300);
  const f = await page.evaluate(async () => ({ plate: window.shelf.plate.now, saved: await window.shelf.saved(), shelf: !!document.querySelector('[data-testid=saved-logo-shelf]') }));
  line(f.plate?.w === 420 && f.plate.h === 80 && f.saved === 0 && !f.shelf,
    'on the free tier the plate gets ChromaGlass\'s mark for any file, no shelf is shown and nothing is saved', `${plateSays(f.plate)}, ${f.saved} saved, shelf ${f.shelf ? 'shown' : 'not shown'}`);
  await free.close();
} finally {
  await browser.close();
  server.close();
}
console.log(failed ? `\n${failed} line${failed > 1 ? 's' : ''} failed` : '\nall lines passed');
process.exit(failed ? 1 : 0);

#!/usr/bin/env node
/**
 * Songs lost in the move to the new Mac app are said on the screen (PLAN 54n-2i).
 *
 *   npm run build && npm run handovertold     (reads dist/; no GPU)
 *
 * The first start of the native app takes in the show the old app left, as a
 * restore from a file does (lib/handoverKit.ts, src/main.tsx). A restore by
 * hand that is short of some songs says how many, and holds the page until it
 * is read (54n-2e). This one says it to the console, which nobody at a show
 * has open: the app starts, the looks are there, and two songs of five are
 * not. It is the one restore a person makes without asking for it, so it is
 * the one where they are least likely to go and count.
 *
 * The built page is started here as the native app starts it, with a bridge
 * that hands over a kit once, and with a real IndexedDB of which two songs of
 * five are refused: at the write, or when the write is committed, which is how
 * a browser reports a full disk.
 *
 *   `told`     both ways, the screen gives the right number. A box that waits to
 *              be read will do, and so will words on the page the show comes
 *              back to, if they stay five seconds: the page starts again on the
 *              kit, so words put up before that and not after are never seen;
 *   `prints`   two songs whose fingerprints alone were refused are there and
 *              are not known by ear: that is said too, in whatever words.
 *
 * Round them, true before the fix too: the show comes across and the page
 * starts again on it with the songs that did fit; a kit that went in whole is
 * not talked about, and nor is a start with no kit at all, which is every
 * start after the first.
 *
 * `--owed=…` prints a line that is still red without failing the run, and
 * fails it once that line passes, so it comes out with the fix.
 */
import { createServer } from 'node:http';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { chromium } from 'playwright';
import { launchChromium } from './chromium.mjs';

const IDS = ['told', 'prints'];
const owed = new Set((process.argv.find((a) => a.startsWith('--owed='))?.slice(7) ?? '').split(',').filter(Boolean));
for (const id of owed) if (!IDS.includes(id)) { console.error(`--owed=${id}: not one of ${IDS.join(', ')}`); process.exit(2); }
if (!existsSync('dist/index.html')) { console.error('There is no dist/ to read: run the build first.'); process.exit(2); }
let passed = 0, failed = 0, waiting = 0;
const check = (name, ok, detail = '') => { ok ? passed++ : failed++; console.log(`${ok ? ' ok  ' : ' FAIL'} ${name}${detail ? ` — ${detail}` : ''}`); };
/** `asBefore`: the miss is the one it is owed for, said to the console and nowhere else. Any other miss fails. */
const owing = (id, name, ok, detail, asBefore) => {
  if (!owed.has(id)) return check(name, ok, detail);
  if (ok) return check(name, false, `${detail}; it passes, so it is no longer owed: take "${id}" out of --owed`);
  if (!asBefore) return check(name, false, `${detail}; owed, but not the miss it is owed for`);
  waiting++; console.log(` owed ${name} — ${detail}`);
};

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.wasm': 'application/wasm' };
const server = createServer((req, res) => {
  const path = join('dist', normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)));
  const file = existsSync(path) && statSync(path).isFile() ? path : 'dist/index.html';
  res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' });
  res.end(readFileSync(file));
}).listen(0);

const SONGS = ['AAA', 'BBB', 'CCC', 'DDD', 'EEE'].map((s) => `US${s}2600001`), LOST = [SONGS[1], SONGS[3]], LOOKS = 14, STAYS = 5000;
const kit = JSON.stringify({
  format: 'chromaglass-show', version: 2, made: '2026-12-20T20:00:00.000Z', app: '1.3',
  keys: { 'chromaglass-user-presets': JSON.stringify(Array.from({ length: LOOKS }, (_, i) => ({ id: `u${i}`, name: `Look ${i}`, settings: {} }))) },
  musicDb: { songMaps: SONGS.map((isrc) => ({ isrc, title: isrc, sections: [] })), tracks: [], performances: [], fingerprints: SONGS.map((isrc) => ({ isrc, hashes: [] })) },
});

/** In the page, before the app: the native app's bridge, which gives its kit once, and the songs named refused. */
const nativeApp = ({ kit, lost, how, only }) => {
  window.__CHROMAGLASS_NATIVE__ = { handoverKit: async () => { if (!kit || sessionStorage.getItem('kit-taken')) return null; sessionStorage.setItem('kit-taken', '1'); return kit; } };
  if (!how) return;
  const put = IDBObjectStore.prototype.put;
  IDBObjectStore.prototype.put = function (value, ...rest) {
    if (!lost.includes(value?.isrc) || (only && this.name !== only)) return put.call(this, value, ...rest);
    if (how === 'refused') throw new DOMException('The disk is full.', 'QuotaExceededError');
    const tx = this.transaction, req = put.call(this, value, ...rest);
    // After the app's own handler has heard the write succeed, as a full disk does it.
    req.addEventListener('success', () => queueMicrotask(() => { try { tx.abort(); } catch { /* it had committed */ } }));
    return req;
  };
};

/** What the database holds, read as it stands: a page that never opened it has none. */
const holds = () => new Promise((resolve) => {
  const req = indexedDB.open('chromaglass-music');
  req.onupgradeneeded = () => req.transaction.abort();
  req.onerror = () => resolve({ songMaps: [], fingerprints: [] });
  req.onsuccess = () => {
    const db = req.result, out = {}, tx = db.transaction(['songMaps', 'fingerprints'], 'readonly');
    for (const s of ['songMaps', 'fingerprints']) tx.objectStore(s).getAllKeys().onsuccess = (e) => { out[s] = e.target.result; };
    tx.oncomplete = () => { db.close(); resolve(out); };
  };
});

const browser = await launchChromium(chromium);
/** One first start: every box shown, every sentence on the screen that stayed, and what the machine then has. */
const start = async (how, only, withKit = true) => {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } }), page = await context.newPage();
  const boxes = [], logged = [], wrong = [];
  let loads = 0;
  page.on('dialog', (d) => { boxes.push(d.message()); void d.accept(); });
  page.on('console', (m) => { if (m.text().includes('[handover]')) logged.push(m.text()); });
  page.on('pageerror', (e) => wrong.push(e.message.slice(0, 160)));
  page.on('load', () => loads++);
  await context.route((u) => u.hostname !== 'localhost', (r) => r.abort());
  // A toast without a button lets the pointer through, and `elementFromPoint` would then look past the very words it is asked about.
  await page.addInitScript(() => addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = '* { pointer-events: auto !important }'; document.head.append(s); }));
  await page.addInitScript(nativeApp, { kit: withKit ? kit : null, lost: LOST, how, only });
  await page.goto(`http://localhost:${server.address().port}/`);
  for (const until = Date.now() + 20000; withKit && loads < 2 && Date.now() < until;) await page.waitForTimeout(50);
  // From here on the page is the one the show comes back to. A sentence counts once it has been up five seconds together.
  const since = new Map(), stayed = new Set();
  // The ten seconds begin when the desk is up, more than the line it starts under: with other checks beside
  // this one the desk took nine seconds to draw, and the controls then read a page with nothing on it yet.
  const opened = Date.now();
  for (let t0 = opened; Date.now() - t0 < STAYS * 2;) {
    // `checkVisibility` alone passes words behind the picture or off the screen; `elementFromPoint` asks what is really in front.
    const now = await page.evaluate(() => {
      const out = [], walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      const seen = new Set();
      for (let n = walk.nextNode(); n; n = walk.nextNode()) {
        const el = n.parentElement?.closest('p,li,h1,h2,h3,h4,button,label,div') ?? n.parentElement;
        if (!el || seen.has(el) || !n.data.trim() || !el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
        seen.add(el);
        const r = el.getBoundingClientRect(), top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
        if (r.width && r.height && top && (el.contains(top) || top.contains(el))) out.push(el.innerText.replace(/\s+/g, ' ').trim());
      }
      return out;
    }).catch(() => []);
    if (now.length < 10 && Date.now() - opened < 30000) t0 = Date.now();
    const at = Date.now(), up = new Set(now);
    for (const s of [...since.keys()]) if (!up.has(s)) since.delete(s);
    for (const s of up) { if (!since.has(s)) since.set(s, at); if (at - since.get(s) >= STAYS) stayed.add(s); }
    await page.waitForTimeout(200);
  }
  // One more start, long after the hand-over: what was said then is not said again.
  const boxesThen = boxes.length, loadsThen = loads, again = new Set();
  if (withKit) {
    await page.reload();
    for (const t0 = Date.now(); Date.now() - t0 < STAYS;) {
      for (const s of await page.evaluate(() => document.body.innerText.split('\n')).catch(() => [])) if (s.trim()) again.add(s.trim());
      await page.waitForTimeout(200);
    }
  }
  const has = await page.evaluate(holds);
  const looks = await page.evaluate(() => JSON.parse(localStorage.getItem('chromaglass-user-presets') ?? '[]').length);
  await context.close();
  return { boxes: boxes.slice(0, boxesThen), again: [...boxes.slice(boxesThen), ...again], logged, wrong, loads: loadsThen, looks, songs: has.songMaps, prints: has.fingerprints, words: [...boxes, ...stayed], drawn: stayed.size };
};
let whole, none, refused, late, prints;
try {
  [whole, none, refused, late, prints] = await Promise.all([start(), start(undefined, undefined, false), start('refused'), start('late'), start('refused', 'fingerprints')]);
} finally { await browser.close(); server.close(); }

// ── Reading the words ──
const BAD = /\bnot\b|n[’']t\b|cannot|fail|lost|refused|missing|left out|without/i;
/** A clause that is about the songs and says that some did not arrive. The song shows are another thing, and are said in a whole restore. */
const clauses = (s) => s.replace(/\bsong shows?\b/gi, 'shows').split(/[.;:/(]|\bbut\b/);
const tells = (s) => clauses(s).some((c) => /\bsongs?\b|fingerprint|by ear/i.test(c) && (BAD.test(c) || /\b\d+ of (the |your |its )?\d+\b/.test(c)));
/** And gives the right number: two that did not, or three of the five that did. */
const right = (s) => tells(s) && !/(?<!\bof )(?<!\bof the )\b5 songs remembered\b/.test(s) && clauses(s).some((c) => (BAD.test(c) ? /\b(2|two)\b/i : /\b(3|three) of (the |your |its )?(5|five)\b/i).test(c));
for (const [want, s] of [[2, '2 songs could not be saved on this machine'], [2, 'Two of your songs did not come across'], [2, 'Restored 14 saved looks, 0 song shows, 3 of 5 songs remembered.'], [1, 'Some songs could not be saved'], [1, '3 songs could not be saved'],
  [1, 'part of what was learnt about 2 songs could not be saved on this machine'], [0, '14 saved looks, 0 song shows, 5 songs remembered'], [0, 'Your browser does not support WebGPU'], [0, 'Songs']]) {
  if (want && !tells(s) || !want && tells(s) || (want === 2 && !right(s)) || (want === 1 && right(s) && !/part of/.test(s))) check(`the reader of the words takes "${s}" for what it says`, false);
}
const quote = (x) => { const w = x.words.filter(tells); return w.length ? `“${w[0].slice(0, 160)}”${x.boxes.length ? ' in a box' : ''}` : `nothing on the screen (${x.logged.some(tells) ? `the console has “${x.logged.find(tells).slice(0, 90)}”` : 'nor in the console'})`; };
const has = (x) => `${x.songs.length} songs, ${x.prints.length} fingerprints, ${x.looks} looks, ${x.loads} loads`;
/** Said to the console and nowhere else, on a page that did draw: the miss as it is. */
const consoleOnly = (x) => x.drawn > 0 && !x.words.some(tells) && x.logged.some(tells);

// ── Controls ──
check('control: a kit that went in whole is all there after one more start, and nothing is said of lost songs',
  whole.loads === 2 && whole.songs.length === 5 && whole.prints.length === 5 && whole.looks === LOOKS && whole.drawn > 0 && !whole.boxes.length && !whole.words.some(tells), `${has(whole)}; ${whole.drawn} pieces of text up`);
check('control: a start with no kit says nothing of songs and does not start again', none.loads === 1 && none.drawn > 0 && !none.boxes.length && !none.words.some(tells), `${none.loads} load, ${none.drawn} pieces of text up`);
check('control: refused at the write or at the commit, the machine is without the two songs', [refused, late].every((x) => x.songs.length === 3 && LOST.every((s) => !x.songs.includes(s))) && prints.songs.length === 5 && prints.prints.length === 3,
  [refused, late, prints].map(has).join('; '));

// ── What is said ──
owing('told', 'the first start says on the screen how many songs did not come across (54n-2i)', [refused, late].every((x) => x.words.some(right)), `at the write: ${quote(refused)}; at the commit: ${quote(late)}`, [refused, late].every(consoleOnly));
owing('prints', 'and that two of them are not known by ear, where only that was lost (54n-2i)', prints.words.some(tells), quote(prints), consoleOnly(prints));

// Which two, and where they still are: the file named here is the one the app sets the kit aside as (Handover.swift, Launch.swift).
const swift = (f) => readFileSync(`mac/Sources/${f}`, 'utf8'), aside = `${swift('ChromaGlassNative/Launch.swift').match(/"(ChromaGlass Native)"/)?.[1]}/${swift('ChromaGlassShellCore/Handover.swift').match(/kitTaken = "([^"]+)"/)?.[1]}`;
check('it names the two songs, and the file they can still be restored from, as the app keeps it', [refused, late, prints].every((x) => x.words.some((s) => LOST.every((l) => s.includes(l)) && SONGS.every((l) => LOST.includes(l) || !s.includes(l)) && s.includes(`Application Support/${aside}`))), `${aside}; “${(refused.words.find(tells) ?? '').replace(/\s+/g, ' ')}”`);

// ── What a fix could break ──
check('short of two songs the show still comes across, and the page starts again on it and draws', [refused, late, prints].every((x) => x.looks === LOOKS && x.loads === 2 && x.drawn > 0 && !x.wrong.length), [refused, late, prints].map((x) => `${x.looks} looks, ${x.loads} loads${x.wrong.length ? `, ${x.wrong[0]}` : ''}`).join('; '));
check('and it is said once: one box at most, and nothing of it at the start after', [refused, late, prints].every((x) => x.boxes.length <= 1 && x.again.length > 0 && !x.again.some(tells)), [refused, late, prints].map((x) => `${x.boxes.length} boxes, then ${x.again.find(tells) ? `“${x.again.find(tells).slice(0, 80)}”` : `none of ${x.again.length} lines`}`).join('; '));

console.log(`\n${failed ? `${failed} of ${passed + failed} failed` : `all ${passed} passed`}${waiting ? `, ${waiting} owed` : ''}`);
process.exit(failed ? 1 : 0);

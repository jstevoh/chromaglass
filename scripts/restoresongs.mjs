#!/usr/bin/env node
/**
 * A restore whose songs did not all arrive says how many did (PLAN 54n-2e).
 *
 *   npm run restoresongs
 *
 * Restore From Backup writes the show's stores all or none (54n-2), and then
 * the song memory, a record at a time, into IndexedDB. Each of those writes
 * kept its own failure to itself (`putSongMap` and its neighbours in
 * lib/musicDb.ts warned in the console and returned), and the words the person
 * read were the file's count, not the machine's: a disk that ran out half way
 * through said "5 songs remembered" over a machine that had three. On a laptop
 * being made ready for a show that is the moment to know, while the first
 * machine is still there to copy from.
 *
 * Read in the code when 54n-2 was built and never seen; this makes it happen,
 * in Chromium, with the app's own desk action and phone sheet, a real file
 * picker, and a real IndexedDB of which two songs of five are refused.
 *
 *   `refused`  the write itself is refused: the phone's words name the three
 *              that went in and no longer say five are remembered;
 *   `late`     the write is taken and its transaction then fails, which is how
 *              a browser reports a full disk (the request succeeds, the commit
 *              does not). The same words, so a count of requests that
 *              succeeded is not enough: count what the transaction kept;
 *   `desk`     the desk says it too. Its action shows a message only when it is
 *              told the restore was not a good one (useSetActions.ts, "the
 *              success needs no box"), so before the fix it said nothing at all;
 *   `prints`   a song's map goes in and its fingerprint does not, so the song is
 *              there and is not known by ear: not the words of a whole restore.
 *
 * Round them, true before the fix too: with every song in, both say what they said, five
 * remembered on the phone and no box on the desk; the machine really has three
 * of the five in the cases asked about; and a restore short of two songs is
 * still a restore, the saved looks in and the page started again.
 *
 * `--owed=…` prints a line that is still red without failing the run, and
 * fails it once that line passes, so it comes out with the fix.
 */
import { createServer } from 'node:http';
import { build } from 'esbuild';
import { chromium } from 'playwright';
import { launchChromium } from './chromium.mjs';

const IDS = ['refused', 'late', 'desk', 'prints'];
const owed = new Set((process.argv.find((a) => a.startsWith('--owed='))?.slice(7) ?? '').split(',').filter(Boolean));
for (const id of owed) if (!IDS.includes(id)) { console.error(`--owed=${id}: not one of ${IDS.join(', ')}`); process.exit(2); }
let passed = 0, failed = 0, waiting = 0;
const check = (name, ok, detail = '') => { ok ? passed++ : failed++; console.log(`${ok ? ' ok  ' : ' FAIL'} ${name}${detail ? ` — ${detail}` : ''}`); };
/** `asBefore`: the miss is the one it is owed for, the file's count said over a machine with fewer (or, on the desk, nothing said). Any other miss fails. */
const owing = (id, name, ok, detail, asBefore) => {
  if (!owed.has(id)) return check(name, ok, detail);
  if (ok) return check(name, false, `${detail}; it passes, so it is no longer owed: take "${id}" out of --owed`);
  if (!asBefore) return check(name, false, `${detail}; owed, but not the miss it is owed for`);
  waiting++; console.log(` owed ${name} — ${detail}`);
};

const js = (await build({
  stdin: {
    resolveDir: process.cwd(), loader: 'tsx', sourcefile: 'entry.tsx',
    contents: `
      import { useRef } from 'react';
      import { createRoot } from 'react-dom/client';
      import { useSetActions } from './src/app/useSetActions';
      import { PhoneBackup } from './src/components/phone/PhoneBackup';
      import { getAllSongMaps, getAllFingerprints } from './src/lib/musicDb';
      import { DEFAULT_SETTINGS } from './src/types';

      function Desk() {
        const { onSetAction } = useSetActions({
          changeSet() {}, userPresets: { userPresets: [], upsert() {} }, sequencer: { sequences: [], upsertSequence() {} }, changeSaved() {},
          setListRef: useRef({ name: 'Friday', items: [] }), setLiveItemId() {}, userPresetsRef: useRef([]), sequencerRef: useRef(null),
          setShowSongs() {}, currentSong: null, rideKeys: [], settingsRef: useRef(DEFAULT_SETTINGS), updateSettings() {},
        } as unknown as Parameters<typeof useSetActions>[0]);
        return <button data-testid="desk-restore" onClick={() => onSetAction('import-show')}>Restore</button>;
      }
      createRoot(document.getElementById('root')!).render(<><Desk /><PhoneBackup /></>);
      (window as any).holds = async () => ({
        songs: (await getAllSongMaps()).map((s) => s.isrc).sort(), prints: (await getAllFingerprints()).map((s) => s.isrc).sort(),
        looks: JSON.parse(localStorage.getItem('chromaglass-user-presets') ?? '[]').length,
      });`,
  },
  bundle: true, write: false, format: 'esm', jsx: 'automatic', logLevel: 'warning', outdir: 'out',
  define: { 'process.env.NODE_ENV': '"production"', 'import.meta.env': '{}' },
  loader: { '.png': 'dataurl', '.svg': 'dataurl', '.css': 'empty', '.wgsl': 'text' },
})).outputFiles.find((f) => f.path.endsWith('.js')).text;

const server = createServer((req, res) => {
  if (req.url === '/page.js') { res.writeHead(200, { 'content-type': 'text/javascript' }); res.end(js); return; }
  res.writeHead(200, { 'content-type': 'text/html' });
  res.end('<!doctype html><meta charset="utf-8"><div id="root"></div><script type="module" src="/page.js"></script>');
}).listen(0);

// ── The file ──
/*
  Five songs, and every other count in the file a number that cannot be taken
  for theirs: a sentence that says "3" is about the songs.
*/
const SONGS = ['AAA', 'BBB', 'CCC', 'DDD', 'EEE'].map((s) => `US${s}2600001`), LOST = [SONGS[1], SONGS[3]];
const LOOKS = 14, PRINTS = 'fingerprints';
const file = {
  name: 'chromaglass-backup-2026-12-20.chromaglass-show.json', mimeType: 'application/json',
  buffer: Buffer.from(JSON.stringify({
    format: 'chromaglass-show', version: 2, made: '2026-12-20T20:00:00.000Z', app: '1.3',
    keys: { 'chromaglass-user-presets': JSON.stringify(Array.from({ length: LOOKS }, (_, i) => ({ id: `u${i}`, name: `Look ${i}`, settings: {} }))) },
    musicDb: { songMaps: SONGS.map((isrc) => ({ isrc, title: isrc, sections: [] })), tracks: [], performances: [], fingerprints: SONGS.map((isrc) => ({ isrc, hashes: [] })) },
  })),
};

/** In the page, before the app: the songs named are refused, at the write or when its transaction commits. */
const break_ = ({ lost, how, only }) => {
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

const browser = await launchChromium(chromium);
/** One restore on a machine of its own: what was said, what the machine then holds, and whether the page started again. */
const restore = async (from, how, only) => {
  const context = await browser.newContext(), page = await context.newPage();
  const boxes = [], said = [];
  let loads = 0;
  page.on('dialog', (d) => { if (d.type() === 'alert') boxes.push(d.message()); void d.accept(); });
  page.on('filechooser', (c) => void c.setFiles(file));
  page.on('console', (m) => { if (m.text().startsWith('SAID ')) said.push(m.text().slice(5)); });
  page.on('pageerror', (e) => console.log('  [page]', e.message.slice(0, 200)));
  page.on('load', () => loads++);
  if (how) await page.addInitScript(break_, { lost: LOST, how, only });
  await page.goto(`http://localhost:${server.address().port}/`);
  const words = page.getByTestId('phone-backup-said');
  await words.waitFor();
  await words.evaluate((p) => new MutationObserver(() => console.log(`SAID ${p.textContent}`)).observe(p, { subtree: true, childList: true, characterData: true }));
  await page.getByTestId(from === 'phone' ? 'phone-backup-import' : 'desk-restore').click();
  for (const until = Date.now() + 15000; loads < 2 && Date.now() < until;) await new Promise((r) => setTimeout(r, 50));
  await page.waitForFunction(() => typeof window.holds === 'function');
  const holds = await page.evaluate(() => window.holds());
  await context.close();
  return { said: said.at(-1) ?? '', boxes, holds, again: loads > 1 };
};
let r;
try {
  const [phone, desk, phoneRefused, deskRefused, phoneLate, deskLate, phonePrints] = await Promise.all([
    restore('phone'), restore('desk'), restore('phone', 'refused'), restore('desk', 'refused'), restore('phone', 'late'), restore('desk', 'late'), restore('phone', 'refused', PRINTS)]);
  r = { phone, desk, phoneRefused, deskRefused, phoneLate, deskLate, phonePrints };
} finally { await browser.close(); server.close(); }

const has = (x) => `${x.holds.songs.length} songs, ${x.holds.prints.length} fingerprints, ${x.holds.looks} looks`;
const quote = (s) => (s ? `“${s}”` : 'nothing said');
const KEPT = SONGS.length - LOST.length;

// ── Controls ──
check('control: with every song taken, the phone says five are remembered, the desk shows no box, and both machines have them',
  /\b5 songs remembered\b/.test(r.phone.said) && !r.desk.boxes.length && [r.phone, r.desk].every((x) => x.holds.songs.length === 5 && x.holds.prints.length === 5),
  `phone ${quote(r.phone.said)}, ${has(r.phone)}; desk ${quote(r.desk.boxes.join(' / '))}, ${has(r.desk)}`);
const short = [r.phoneRefused, r.deskRefused, r.phoneLate, r.deskLate];
// Three today, a song at a time. A fix that writes them all at once and has none is as good, if it says none.
check('control: where two songs are refused, at the write or at the commit, the machine is without them',
  short.every((x) => [x.holds.songs, x.holds.prints].every((l) => l.length <= KEPT && LOST.every((s) => !l.includes(s)))), short.map(has).join('; '));

// ── What is said ──
/**
 * Says how many went in, or how many did not, and is right about it by what the
 * machine then holds. A number is of those that did not where its own clause
 * says so ("2 of 5 songs could not be saved"), and of those that did elsewhere
 * ("3 of 5 songs", "3 songs remembered, 2 did not go in").
 */
const all5 = /(?<!\bof )(?<!\bof the )\b5 songs remembered\b/;
const honest = ({ holds }, s) => {
  const kept = holds.songs.length, lost = SONGS.length - kept;
  if (!/song/i.test(s) || all5.test(s)) return false;
  // The other counts in the sentence are not the songs' ("0 saved sets, 0 song shows").
  const told = s.replace(/\b\d+ (saved |song )?(looks?|sets?|sequences?|shows?)\b/g, '').replace(/\b(no|none)\b/gi, '0').split(/[,;.:—()]|\band\b|\bbut\b/).flatMap((c) => {
    const bad = /\bnot\b|n[’']t\b|cannot|fail|lost|refused|missing|left out|without/i.test(c);
    return [...c.replace(/\bof (the |your |its )?5\b/g, '').matchAll(/\b[0-5]\b/g)].map(([n]) => ({ bad, n: +n }));
  });
  const right = (t) => t.n === (t.bad ? lost : kept);
  // "5 songs in the backup, 3 remembered": the whole may be named beside a right count, nothing else may be wrong.
  return told.some(right) && told.every((t) => right(t) || (!t.bad && t.n === SONGS.length));
};
for (const [ok, s] of [[1, '3 of 5 songs remembered'], [1, '2 of 5 songs could not be saved'], [1, '14 saved looks, 0 saved sets, 0 song shows, 3 songs remembered, 2 did not go in'], [1, '5 songs in the backup, 3 remembered'],
  [0, '3 of 5 songs could not be saved'], [0, '2 of 5 songs remembered'], [0, '5 songs remembered'], [0, 'Restored'], [0, 'some songs could not be saved']]) {
  if (honest({ holds: { songs: [1, 2, 3] } }, s) !== !!ok) check(`the reader of the words takes "${s}" for what it says`, false);
}
const fileCount = (s) => all5.test(s) && !/\b3\b/.test(s);
const says = (x) => honest(x, x.said), box = (x) => x.boxes.join(' / ');
owing('refused', 'a restore that lost two songs of five at the write gives the right number on the phone (54n-2e)', says(r.phoneRefused), quote(r.phoneRefused.said), fileCount(r.phoneRefused.said));
owing('late', 'and so does one that lost them when the write was committed, as a full disk does (54n-2e)', says(r.phoneLate), quote(r.phoneLate.said), fileCount(r.phoneLate.said));
const desks = [r.deskRefused, r.deskLate];
owing('desk', 'the desk says so too, in its box, for both (54n-2e)', desks.every((x) => honest(x, box(x))), desks.map((x) => quote(box(x))).join('; '), desks.every((x) => !box(x)));
// A song whose fingerprint is lost is there and is not known by ear. How to say it is the fix's; to say what a whole restore says is not.
owing('prints', 'one that lost only the fingerprints of two does not read as a whole one (54n-2e)', !!r.phonePrints.said && r.phonePrints.said !== r.phone.said && r.phonePrints.holds.prints.length < 5, `${quote(r.phonePrints.said)}, ${has(r.phonePrints)}`, r.phonePrints.said === r.phone.said && r.phonePrints.holds.prints.length === KEPT);

/*
  The page starts again under a second after the words, and takes the sheet with
  it. A dialog holds it until it is read, and a whole restore needs none.
*/
check('the phone holds the page on a short restore until it is read, and not on a whole one', [r.phoneRefused, r.phoneLate, r.phonePrints].every((x) => x.boxes.length === 1 && box(x) === x.said) && !r.phone.boxes.length,
  `${[r.phoneRefused, r.phoneLate, r.phonePrints].map((x) => x.boxes.length).join(', ')} boxes; ${r.phone.boxes.length} on a whole one`);

// ── What a fix could break ──
check('short of two songs it is still a restore: the saved looks are in and the page starts again', short.every((x) => x.holds.looks === LOOKS && x.again), short.map((x) => `${x.holds.looks} looks, ${x.again ? 'started again' : 'did not start again'}`).join('; '));

console.log(`\n${failed ? `${failed} of ${passed + failed} failed` : `all ${passed} passed`}${waiting ? `, ${waiting} owed` : ''}`);
process.exit(failed ? 1 : 0);

#!/usr/bin/env node
/**
 * A backup that could not read the songs says so (PLAN 54n-2h).
 *
 *   npm run backupsongs
 *
 * Back Up Everything writes the show's stores and then the song memory, which
 * lives in IndexedDB, a database a browser can refuse to open or to read: a
 * private window, a profile another program has hold of, a file the disk lost
 * part of. The rest of the show still goes, which is right. What is wrong is
 * that nobody is told. `getAllSongMaps` and its three neighbours in
 * lib/musicDb.ts answer a refusal with an empty list, so showKit.ts's own
 * catch, which was written for this, never runs, and the file is made with no
 * songs in it and the words of a machine that never learnt any. The person
 * finds out when it is restored on another machine, with this one gone.
 *
 * Read in the code when 54n-2e was fixed and never seen; this makes it happen,
 * in Chromium, with the app's own desk action and phone sheet and a real
 * IndexedDB holding five songs.
 *
 *   `phone`   the sheet says the songs could not be read, for each of the ways
 *             it can go: the database will not open, the reads are refused, and
 *             one store of the four is refused while the others answer (the
 *             fingerprints: the songs are there and none is known by ear);
 *   `desk`    the desk says it too, in a box, as it does when a restore is
 *             short. A good backup needs none, and the desk shows none for any.
 *
 * Round them, true before the fix too: five songs that can be read are said
 * and are in the file; a machine that has learnt no songs is not told that
 * anything went wrong; and with the songs refused the rest is still backed up.
 *
 * And three the fix added: with the song maps alone refused, the songs are named
 * from the stores that still answer and the file is not said to remember them;
 * a second try, once the database answers, has all five, after an open that was
 * refused, one that never answered and a connection that had died (each used to
 * be kept for the life of the page, so the words' own advice could not have
 * worked, and with no answer there was no file and no word either); and a file
 * that could not be made at all is said on the desk.
 *
 * `--owed=…` prints a line that is still red without failing the run, and
 * fails it once that line passes, so it comes out with the fix.
 */
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { build } from 'esbuild';
import { chromium } from 'playwright';
import { launchChromium } from './chromium.mjs';

const IDS = ['phone', 'desk'];
const owed = new Set((process.argv.find((a) => a.startsWith('--owed='))?.slice(7) ?? '').split(',').filter(Boolean));
for (const id of owed) if (!IDS.includes(id)) { console.error(`--owed=${id}: not one of ${IDS.join(', ')}`); process.exit(2); }
let passed = 0, failed = 0, waiting = 0;
const check = (name, ok, detail = '') => { ok ? passed++ : failed++; console.log(`${ok ? ' ok  ' : ' FAIL'} ${name}${detail ? ` — ${detail}` : ''}`); };
/** `asBefore`: the miss is the one it is owed for, the songs not mentioned at all. Any other miss fails. */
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
      import { putSongMap, putFingerprint, putTrackState, putPerformance } from './src/lib/musicDb';
      import { DEFAULT_SETTINGS } from './src/types';

      function Desk() {
        const { onSetAction } = useSetActions({
          changeSet() {}, userPresets: { userPresets: [], upsert() {} }, sequencer: { sequences: [], upsertSequence() {} }, changeSaved() {},
          setListRef: useRef({ name: 'Friday', items: [] }), setLiveItemId() {}, userPresetsRef: useRef([]), sequencerRef: useRef(null),
          setShowSongs() {}, currentSong: null, rideKeys: [], settingsRef: useRef(DEFAULT_SETTINGS), updateSettings() {},
        } as unknown as Parameters<typeof useSetActions>[0]);
        return <button data-testid="desk-backup" onClick={() => onSetAction('export-show')}>Back up</button>;
      }
      createRoot(document.getElementById('root')!).render(<><Desk /><PhoneBackup /></>);
      (window as any).learn = async (songs: string[]) => {
        const kept = [];
        for (const isrc of songs) kept.push(await putSongMap({ isrc, title: isrc, sections: [] } as any), await putFingerprint({ isrc, title: "Tune " + isrc, hashes: [] } as any), await putTrackState({ isrc, title: "Tune " + isrc } as any));
        if (songs.length) kept.push(await putPerformance({ id: 'take', isrc: songs[0] } as any));
        return kept.every(Boolean);
      };`,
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

const SONGS = ['AAA', 'BBB', 'CCC', 'DDD', 'EEE'].map((s) => `US${s}2600001`), LOOKS = 14;

/**
 * In the page, before the app: the song memory refuses from now on. Whatever
 * a fix reads with (one record, a cursor, the keys, a count), it is refused
 * the same way, so the check holds the words and not the way of reading.
 */
const refuse = (how) => {
  const no = () => new DOMException('The database could not be read.', 'UnknownError');
  if (how === 'noblob') { Blob = function () { throw new Error('no room'); }; return; }
  if (how === 'closed') {
    const real = IDBDatabase.prototype.transaction;
    IDBDatabase.prototype.transaction = function (...args) { if (!window.answers) this.close(); return real.apply(this, args); };
    return;
  }
  if (how === 'open' || how === 'once' || how === 'hang') {
    const real = IDBFactory.prototype.open;
    IDBFactory.prototype.open = function (...args) {
      if (window.answers) return real.apply(this, args);
      const req = { error: no(), result: undefined, readyState: 'done', onerror: null, onsuccess: null, onupgradeneeded: null, addEventListener(type, fn) { if (type === 'error') this.onerror = fn; } };
      if (how !== 'hang') queueMicrotask(() => req.onerror?.({ target: req }));
      return req;
    };
    return;
  }
  for (const name of ['get', 'getAll', 'getAllKeys', 'getAllRecords', 'count', 'openCursor', 'openKeyCursor']) {
    const real = IDBObjectStore.prototype[name];
    if (!real) continue;
    IDBObjectStore.prototype[name] = function (...args) {
      if (how !== 'read' && this.name !== how) return real.apply(this, args);
      throw no();
    };
  }
};

const browser = await launchChromium(chromium);
/** One backup on a machine of its own: what was said, and what is in the file. */
const backUp = async (from, how, songs = SONGS) => {
  const context = await browser.newContext({ acceptDownloads: true }), page = await context.newPage();
  const boxes = [];
  page.on('dialog', (d) => { boxes.push(d.message()); void d.accept(); });
  page.on('pageerror', (e) => console.log('  [page]', e.message.slice(0, 200)));
  const url = `http://localhost:${server.address().port}/`;
  await page.goto(url);
  const words = page.getByTestId('phone-backup-said');
  await words.waitFor();
  const learnt = await page.evaluate(([list, looks]) => {
    localStorage.setItem('chromaglass-user-presets', JSON.stringify(Array.from({ length: looks }, (_, i) => ({ id: `u${i}`, name: `Look ${i}`, settings: {} }))));
    return window.learn(list);
  }, [songs, LOOKS]);
  if (how) { await page.addInitScript(refuse, how); await page.goto(url); await words.waitFor(); }
  const before = await words.textContent();
  // Longer than the app waits on a database that says nothing; a file that cannot be made is refused at once.
  const arrives = page.waitForEvent('download', { timeout: how === 'noblob' ? 2000 : 15000 }).catch(() => null);
  await page.getByTestId(from === 'phone' ? 'phone-backup-export' : 'desk-backup').click();
  const down = await arrives;
  // The words may come with the file or just after it.
  if (from === 'phone') await page.waitForFunction((b) => document.querySelector('[data-testid="phone-backup-said"]').textContent !== b, before, { timeout: 5000 }).catch(() => {});
  await page.waitForTimeout(300);
  let second = null;
  if (AGAIN.includes(how)) {
    const first = from === 'phone' ? (await words.textContent()).replace(before, '') : boxes.join(' / ');
    await page.evaluate(() => { window.answers = true; });
    const next = page.waitForEvent('download', { timeout: 10000 }).catch(() => null);
    await page.getByTestId(from === 'phone' ? 'phone-backup-export' : 'desk-backup').click();
    const file = await next;
    await page.waitForTimeout(300);
    second = { first, songs: file ? JSON.parse(readFileSync(await file.path(), 'utf8')).musicDb.songMaps.length : 0, said: from === 'phone' ? await words.textContent() : '', boxes: boxes.length };
  }
  const said = from === 'phone' ? (await words.textContent()).replace(before, '') : '';
  const file = down ? JSON.parse(readFileSync(await down.path(), 'utf8')) : null;
  await context.close();
  return { learnt, second, said: [said, ...boxes].filter(Boolean).join(' / '), boxes, file, looks: JSON.parse(file?.keys?.['chromaglass-user-presets'] ?? '[]').length, songs: file?.musicDb?.songMaps?.length ?? 0, prints: file?.musicDb?.fingerprints?.length ?? 0, tracks: file?.musicDb?.tracks?.length ?? 0, performances: file?.musicDb?.performances?.length ?? 0 };
};
/** Ways that go by: the first try is short, and the one after it should not be. */
const AGAIN = ['once', 'hang', 'closed'];
/** No song memory at all, none of it readable, or one of its four stores refused and the other three as they were. */
const WAYS = ['open', 'read', 'fingerprints', 'tracks', 'performances'];
let whole, none, phone, desk, maps, unmade, twice;
try {
  whole = await Promise.all(['phone', 'desk'].map((f) => backUp(f)));
  none = await Promise.all(['phone', 'desk'].map((f) => backUp(f, undefined, [])));
  phone = await Promise.all(WAYS.map((how) => backUp('phone', how)));
  desk = await Promise.all(WAYS.map((how) => backUp('desk', how)));
  [maps, unmade, ...twice] = await Promise.all(['songMaps', 'noblob', ...AGAIN].map((how) => Promise.all(['phone', 'desk'].map((f) => backUp(f, how)))));
} finally { await browser.close(); server.close(); }

const quote = (s) => (s ? `“${s}”` : 'nothing said');
const all = (list) => list.map((x, i) => `${WAYS[i]}: ${quote(x.said)}`).join('; ');
/** Words about the songs, the song shows' count and the file's own name put aside: they are said either way. */
const ofSongs = (s) => s.replace(/chromaglass-backup-\S+/g, '').replace(/\b(\d+|no) song shows?\b/gi, '');
/** Says the songs went wrong, in one clause: "not" about something else in the sentence is not it. */
const tells = (s) => ofSongs(s).split(/[.;:/(]|\bbut\b/).some((c) => /\bsongs?\b|\bmusic\b|fingerprint|\bperformances?\b|\blearnt\b|by ear/i.test(c) && /\bnot\b|n[’']t\b|cannot|fail|lost|refused|missing|left out|without|\bnone of\b|unread/i.test(c));
/** Says that all five are in the file, whatever else it says. */
const boasts = (s) => /(?<!\bof )(?<!\bof the )\b5 songs remembered\b/.test(s);
for (const [want, s] of [[1, '14 saved looks, 0 song shows. The songs could not be read, so they are not in this file.'], [1, 'The songs aren’t in it'], [1, '5 songs remembered, but their fingerprints could not be read'], [1, '5 songs remembered, but part of what was learnt about the songs could not be read'],
  [0, 'chromaglass-backup-2026-12-26.chromaglass-show.json: 14 saved looks, 0 saved sets, 0 sequences, 0 song shows.'], [0, '5 songs remembered'], [0, 'The MIDI map is not in it. 5 songs remembered']]) {
  if (tells(s) !== !!want) check(`the reader of the words takes "${s}" for what it says`, false);
}

// ── Controls ──
check('control: five songs that can be read are in the file, the phone says five and the desk shows no box',
  whole.every((x) => x.learnt && x.songs === 5 && x.prints === 5 && x.tracks === 5 && x.performances === 1) && boasts(whole[0].said) && !tells(whole[0].said) && !whole[1].boxes.length,
  `${whole.map((x) => `${x.songs} songs, ${x.prints} fingerprints`).join('; ')}; phone ${quote(whole[0].said)}; ${whole[1].boxes.length} boxes on the desk`);
check('control: a machine that has learnt no songs is not told that anything went wrong',
  none.every((x) => x.file && x.songs === 0 && !tells(x.said)) && !!none[0].said && !none[1].boxes.length, `phone ${quote(none[0].said)}; ${none[1].boxes.length} boxes on the desk`);
check('control: refused whole, no song is in the file, and with the fingerprints refused no fingerprint is',
  [phone, desk].every(([open, read, prints]) => [open, read].every((x) => x.file && x.songs === 0 && x.prints === 0) && prints.file && prints.prints === 0),
  [...phone, ...desk].map((x) => `${x.songs}/${x.prints}`).join(', '));

// ── What is said ──
owing('phone', 'the phone says it when the songs could not be read into the backup (54n-2h)', phone.every((x) => tells(x.said) && (x.songs === 5 || !boasts(x.said))), all(phone), phone.every((x) => x.said && !tells(x.said)));
owing('desk', 'and the desk says it, in a box (54n-2h)', desk.every((x) => x.boxes.length === 1 && tells(x.boxes[0])), all(desk), desk.every((x) => !x.boxes.length));

check('with the song maps alone refused, the songs are named and the file is not said to remember them', maps.every((x) => x.songs === 0 && x.prints === 5 && tells(x.said) && !boasts(x.said) && SONGS.every((s) => x.said.includes(`Tune ${s}`))), maps.map((x) => quote(x.said)).join('; '));
check('a second try has all five once the database answers, after a refusal, a silence and a dead connection, and says nothing went wrong',
  twice.every(([p, d]) => [p, d].every((x) => x.file && x.songs === 0 && tells(x.second.first) && x.second.songs === 5) && boasts(p.second.said) && !tells(p.second.said) && d.boxes.length === 1),
  twice.map((pair, i) => `${AGAIN[i]}: ${pair.map((x) => `${x.file ? x.songs : 'no file,'} songs, then ${x.second.songs}`).join('; ')}`).join('; '));
check('a backup that could not be made is said on both', unmade.every((x) => !x.file && /The backup was not made: no room/.test(x.said)) && unmade[1].boxes.length === 1, unmade.map((x) => quote(x.said)).join('; '));

// ── What a fix could break ──
check('with the songs refused the rest is still backed up', [...phone, ...desk].every((x) => x.looks === LOOKS), [...phone, ...desk].map((x) => `${x.looks} looks`).join(', '));
// One refused store must not take the readable ones with it: a fix that reads all four or none would.
check('and with one store refused the songs in the others are still in the file',
  [phone, desk].every((l) => l.slice(2).every((x, i) => { const no = WAYS[i + 2]; return x.songs === 5 && x.prints === (no === 'fingerprints' ? 0 : 5) && x.tracks === (no === 'tracks' ? 0 : 5) && x.performances === (no === 'performances' ? 0 : 1); })),
  [phone, desk].map((l) => l.slice(2).map((x, i) => `${WAYS[i + 2]} refused: ${x.songs}/${x.prints}/${x.tracks}/${x.performances}`).join(', ')).join('; '));

console.log(`\n${failed ? `${failed} of ${passed + failed} failed` : `all ${passed} passed`}${waiting ? `, ${waiting} owed` : ''}`);
process.exit(failed ? 1 : 0);

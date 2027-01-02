/**
 * What the export sheet remembers of the person at this laptop
 * (`npm run makermemory`, PLAN 61b-10).
 *
 * 61b-3 lets a maker put a name, a note and terms on what they save to a file.
 * It asks for all three again every time, and the other two things a file can
 * say, an `id` and a `version`, only a person who opens the file in a text
 * editor can write. So a maker of ten looks types a name ten times, and nobody
 * who is sent the second version of a look can tell it from the first. What the
 * app is to do about it is in docs/link.md ("What the app remembers of a maker"); this holds the
 * built app to it, in Chromium, by the buttons a person presses and the files
 * that come down.
 *
 *   remember  name and terms fill themselves in, on the desk
 *   version   the id and the version, for each of the five kinds of file
 *   phone     both, through the phone layout's own ways to the same sheet
 *   remix     a friend's remix of your own file, sent back under your id (PLAN 61b-14)
 *
 * The lines that look fussy are each a mistake that is easy to make:
 *
 * - The boxes are filled where the person can see them, and nothing is added to
 *   a file that was not in a box. A name that goes out unseen is the thing 61b-3
 *   promised would not happen.
 * - Someone else's look goes through the same sheet. A memory that takes the
 *   last name it saw would have you signing the next look as them, and one that
 *   fills boxes without asking whose the thing is would sign theirs as you.
 * - An id is cleaned on the way out (`readMade`), and one that breaks the rules
 *   is dropped without a word. A name in Japanese, or one of 119 letters, made
 *   into an id carelessly is a file with no id and no complaint.
 * - "Has it changed" cannot be asked of the whole file, since the file holds the
 *   block that is about to be written, and a set list holds the blocks of the
 *   looks inside it. Nor of the thing's own fields, since a set changes when a
 *   look in it does.
 * - 1.9 is followed by 1.10. As a number it would be 2.
 *
 * An edit is made by changing what is stored and loading the page again, which
 * is all an edit is by the time it is kept, and does not need a plate to draw.
 * A thing's file is read back from the browser's own download.
 *
 * `remix` is a fault found in what is built: "yours if it has an id this device
 * made" also holds for a remix a friend sends back, so saving it remembers
 * their name as yours, and the next new thing you save is signed as them. Only
 * the row that says so is owed; the rows round it run as usual, and hold the
 * fix to still learning a name you did type.
 *
 * `--owed=…` in scripts/checks.json names what is not built. While all of it is,
 * and nothing in src/ keeps a `chromaglass-maker`, this opens no browser. Whoever
 * builds it takes the ids out. `--only=phone` asks for one. Needs `npm run build`;
 * no GPU.
 */
import { spawn } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { launchChromium, untilServing } from './chromium.mjs';
import { port } from './ports.mjs';

const PORT = port(5793, 'MAKERMEMORY_PORT');
const WHAT = { remember: 'your name, the next time', version: 'an id and a version', phone: 'the same on the phone', remix: 'a friend’s remix of your own file' };
const IDS = Object.keys(WHAT);
const listed = (flag) => new Set((process.argv.find((a) => a.startsWith(`--${flag}=`))?.slice(flag.length + 3) ?? '').split(',').filter(Boolean));
const owed = listed('owed'), only = listed('only');
for (const id of [...owed, ...only]) if (!IDS.includes(id)) { console.error(`${id}: not one of ${IDS.join(', ')}`); process.exit(2); }

let passed = 0, failed = 0, waiting = 0;
const check = (name, ok, detail = '') => { ok ? passed++ : failed++; console.log(`${ok ? ' ok  ' : ' FAIL'} ${name}${detail ? ` — ${detail}` : ''}`); };
function group(id, rows) {
  if (!rows) { waiting++; console.log(` owed  ${WHAT[id]} — nothing in src/ keeps a 'chromaglass-maker' yet`); return; }
  // A fourth value marks the one row that is a known fault: owed while the fault stands, and red once it does not.
  let faults = 0;
  for (const [name, ok, detail, fault] of rows) {
    if (fault && owed.has(id)) {
      faults++;
      if (!ok) { waiting++; console.log(` owed  ${WHAT[id]}: ${name} — ${detail}`); }
      else check(`${WHAT[id]}: ${name}`, false, `this passes now: take "${id}" out of --owed`);
    } else check(`${WHAT[id]}: ${name}`, ok, detail);
  }
  if (owed.has(id) && !faults) check(`${WHAT[id]} is owed`, false, rows.every((r) => r[1]) ? `all ${rows.length} pass, so nothing is: take "${id}" out of --owed` : 'but it has been started: finish it, and take it out of --owed');
}

const [LOOK, SEQ, , SILK, SONGS] = [...readFileSync('kit/formats.md', 'utf8').matchAll(/```json\n([\s\S]*?)```/g)].map((m) => JSON.parse(m[1]));
const THEIRS = { id: 'someone.their-wash', version: '3', by: 'Someone Else', about: 'Mine, not yours.', terms: 'Ask me first.', maker: 'key-of-someone' };
/** As every file is that 61b-3's sheet has written: a name, and no id. */
const NAMED = { by: 'Someone Else', terms: 'Ask me first.' };
const ME = { by: 'A. Maker', about: 'Warm and slow.', terms: 'CC BY 4.0' };
const look = (id, name, more) => ({ ...LOOK, id, name, ...more });
const liquid = (id, name, more) => ({ ...SILK.liquids[0], id, name, ...more });
const LONG = 'A Very Long Evening '.repeat(6).trim();

/** The one place the app keeps this, and the box a version is typed in, named in docs/link.md: the first sign that it is being built. */
const begun = readdirSync('src', { recursive: true }).filter((f) => /\.tsx?$/.test(f)).some((f) => /chromaglass-maker\b|\bmade-export-version\b/.test(readFileSync(join('src', f), 'utf8')));

/** What is on the device: things of your own that say nothing of who made them, and two of somebody else's. */
const SHELF = {
  looks: [look('user-evening', 'Evening Wash'), look('user-twin', 'Evening Wash'), look('user-night', '宵の口'), look('user-long', LONG), look('user-noid', 'No Id', { made: NAMED }), look('user-theirs', 'Their Wash', { made: THEIRS })],
  sequences: [SEQ.sequence],
  liquids: [liquid('custom-silk', 'Mercury Silk'), liquid('custom-ink', 'Slow Ink')],
  songs: [SONGS.shows[0]],
  set: { name: 'Friday Set', items: [{ id: 'i1', kind: 'saved', ref: 'user-twin' }, { id: 'i2', kind: 'look', ref: 'classic' }] },
};
const STORES = { looks: 'chromaglass-user-presets', sequences: 'chromaglass-sequences', liquids: 'chromaglass-custom-liquids', songs: 'chromaglass-song-shows', set: 'chromaglass-setlist' };
const STORE_OF = { look: 'looks', sequence: 'sequences', set: 'set', liquid: 'liquids', songs: 'songs' };
const DECK = { v: 1, tabs: [{ id: 'perform', name: 'Perform', layout: { left: [], right: [], deck: ['songs', 'sequences', 'liquids', 'cues'], floating: [], collapsed: [], deckCollapsed: false, plateMode: 'live' } }] };

/** Where each file keeps the block, and the thing inside it. */
const THING = {
  look: (f) => f, set: (f) => f, sequence: (f) => f.sequence, liquid: (f) => f.liquids[0], songs: (f) => f.shows[0],
};
const DESK = {
  look: async (p, id = 'user-evening') => { await p.getByTestId('doc-menu-button').click(); await p.getByTestId(`doc-saved-export-${id}`).click(); },
  sequence: async (p) => { await p.getByTestId('seq-select').selectOption('seq-evening'); await p.getByTestId('seq-export').click(); },
  set: async (p) => { await p.getByTestId('set-menu').click(); await p.getByTestId('set-export').click(); },
  liquid: async (p, name = 'Mercury Silk') => { await p.getByLabel(`Save ${name} to a file`).click(); },
  songs: async (p) => { await p.getByTestId('songs-export').click(); },
  ours: async (p) => { await p.getByTestId('seq-select').selectOption({ index: 0 }); await p.getByTestId('seq-export').click(); },
  all: async (p) => { await p.getByTestId('liquid-designer').getByRole('button', { name: /save all/i }).click(); },
};
const more = async (p, tile) => { await p.getByTestId('phone-open-more').tap(); await p.getByTestId(tile).tap(); };
const PHONE = {
  look: async (p) => { await p.getByTestId('phone-open-looks').tap(); await p.getByTestId('phone-look-export-user-evening').tap(); },
  sequence: async (p) => { await more(p, 'phone-sequencer'); await p.getByTestId('seq-select').selectOption('seq-evening'); await p.getByTestId('seq-export').tap(); },
  set: async (p) => { await more(p, 'phone-tabs'); await p.getByTestId('phone-tab-set-menu').tap(); await p.getByText('Export this set').tap(); },
  liquid: async (p) => { await more(p, 'phone-liquids'); await p.getByLabel('Save Mercury Silk to a file').tap(); },
  songs: async (p) => { await more(p, 'phone-songs'); await p.getByTestId('songs-export').tap(); },
};
/** The sheets a phone export was reached through, put away. */
const putAway = async (p) => { for (let i = 0; i < 3; i++) { await p.keyboard.press('Escape'); await p.waitForTimeout(350); } };
/** What the performer changed, one thing in each. */
const EDITS = {
  looks: (l) => { l[0].settings.glow = +(l[0].settings.glow + 0.1).toFixed(2); },
  sequences: (q) => { q[0].stages[0].seconds += 5; },
  set: (s) => { s.items[1].fade = (s.items[1].fade ?? 0) + 1; },
  liquids: (l) => { l[0].color = l[0].color === '#ff8800' ? '#ff8811' : '#ff8800'; },
  songs: (x) => { x[0].actions[1].when.sec += 1; },
};
const KINDS = ['look', 'sequence', 'set', 'liquid', 'songs'];

async function openApp(browser, { phone = false } = {}) {
  const context = await browser.newContext(phone ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } : { viewport: { width: 1440, height: 900 } });
  const seed = Object.fromEntries([...Object.entries(SHELF).map(([k, v]) => [STORES[k], v]), ['chromaglass-desk-tabs', DECK]]);
  await context.addInitScript((seed) => {
    localStorage.setItem('chromaglass-signed-in', '1');
    localStorage.setItem('chromaglass-auth-email', 'account.holder@example.com');
    if (!localStorage.getItem('makermemory-seeded')) {
      localStorage.setItem('makermemory-seeded', '1');
      localStorage.setItem('chromaglass-desk-mode', 'perform');
      for (const [k, v] of Object.entries(seed)) localStorage.setItem(k, JSON.stringify(v));
    }
    // What was edited between two loads, put in before the app reads it and after the old page has written its last.
    const edits = sessionStorage.getItem('makermemory-edits');
    if (edits) for (const [k, v] of Object.entries(JSON.parse(edits))) localStorage.setItem(k, v);
    sessionStorage.removeItem('makermemory-edits');
  }, seed);
  const page = await context.newPage(), faults = [];
  page.setDefaultTimeout(8000);
  page.on('pageerror', (e) => faults.push(e.message.slice(0, 160)));
  const ready = async () => {
    await page.getByTestId(phone ? 'phone-open-looks' : 'songs-export').first().waitFor({ timeout: 60_000 });
    await page.waitForTimeout(1200);
  };
  const box = (k) => page.getByTestId(`made-export-${k}`);
  /** Whether a thing on this device has this block, given a moment to be written. */
  const kept = (kind, made) => page.waitForFunction(([key, made]) => {
    const all = JSON.parse(localStorage.getItem(key) ?? 'null');
    return [all].flat().some((t) => t?.made && Object.keys(made).length === Object.keys(t.made).length && Object.entries(made).every(([k, v]) => t.made[k] === v));
  }, [STORES[STORE_OF[kind]], made], { timeout: 1500 }).then(() => true, () => false);
  const app = {
    page, faults, context,
    async start() { await page.goto(`http://localhost:${PORT}/?debug&gpu=mid&tier=local&look=classic&dpr=0.35&play=0`, { waitUntil: 'load' }); await ready(); },
    store: (what) => page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? 'null'), STORES[what]),
    /** The page again, with some of what is on the device changed by hand, which is all an edit is by the time it is kept. */
    async again(edit = {}) {
      const next = {};
      for (const [what, f] of Object.entries(edit)) { const v = await app.store(what); f(v); next[STORES[what]] = JSON.stringify(v); }
      await page.evaluate((e) => sessionStorage.setItem('makermemory-edits', e), JSON.stringify(next));
      await page.reload({ waitUntil: 'load' });
      await ready();
    },
    /** What the sheet says when it opens. `version` is null where there is no such box. */
    async boxes(kind, which) {
      await (phone ? PHONE : DESK)[kind](page, which);
      await box('by').waitFor();
      const out = {};
      for (const k of ['by', 'about', 'terms', 'version']) out[k] = await box(k).count() ? await box(k).inputValue() : null;
      return out;
    },
    async cancel() { await box('cancel').click(); await box('by').waitFor({ state: 'detached' }); if (phone) await putAway(page); },
    async peek(kind, which) { const said = await app.boxes(kind, which); await app.cancel(); return said; },
    /** One export: what the boxes said, and the file that came down with `typed` typed over them. */
    async save(kind, typed = {}, which) {
      const said = await app.boxes(kind, which);
      for (const [k, v] of Object.entries(typed)) if (await box(k).count()) await box(k).fill(v);
      const [d] = await Promise.all([page.waitForEvent('download'), box('confirm').click()]);
      const text = readFileSync(await d.path(), 'utf8'), file = JSON.parse(text);
      await box('by').waitFor({ state: 'detached' });
      if (phone) await putAway(page);
      const made = (THING[kind] ?? (() => ({})))(file).made ?? null;
      return { said, text, file, made, kept: !!made && !!STORE_OF[kind] && await kept(kind, made) };
    },
  };
  return app;
}

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const says = (b, by, about, terms) => b.by === by && b.about === about && b.terms === terms;
const told = (b) => String(JSON.stringify(b?.said ? { boxes: b.said, made: b.made } : b)).slice(0, 230);
const ID = /^[a-z0-9.-]{1,80}$/;
/** One line for all five, naming the ones it does not hold for. */
const each = (rows, name, got, ok) => { const not = Object.entries(got).filter(([k, v]) => !ok(v, k)); rows.push([name, !not.length, not.length ? not.map(([k, v]) => `${k}: ${told(v)}`).join('; ') : Object.keys(got).join(', ')]); };

async function rememberRows(app) {
  const rows = [], row = (...r) => rows.push(r), got = {};
  await app.start();

  const first = await app.boxes('look');
  row('the first time, every box is empty, though somebody is signed in', says(first, '', '', ''), told(first));
  await app.page.getByTestId('made-export-by').fill('Not This');
  await app.cancel();
  await app.boxes('look');
  await app.page.getByTestId('made-export-by').fill('Nor This');
  await app.page.keyboard.press('Escape');
  await app.page.getByTestId('made-export-by').waitFor({ state: 'detached' });
  const after = await app.peek('sequence');
  row('what was typed and then cancelled, or left with Escape, is not kept', says(after, '', '', ''), told(after));
  const bare = await app.save('sequence');
  row('all of it left empty, the file says nothing of a maker, and nor does the thing', bare.made === null && !(await app.store('sequences')).some((q) => q.made), told(bare.made));

  const look = await app.save('look', ME);
  const said = look.made ?? {};
  row('a file says what was typed', says(said, ME.by, ME.about, ME.terms), told(said));
  for (const k of KINDS.slice(1)) got[k] = await app.save(k);
  each(rows, 'the next thing has your name and your terms in its boxes, and not what you said about the last', got, (g) => says(g.said, ME.by, '', ME.terms));
  each(rows, 'and they are in its file as they stood in the boxes', got, (g) => g.made?.by === ME.by && g.made?.terms === ME.terms && g.made?.about === undefined);

  await app.again();
  const back = await app.peek('look'), twin = await app.peek('look', 'user-twin');
  row('after a reload a thing opens with all that was said about it', says(back, ME.by, ME.about, ME.terms), told(back));
  row('and a thing not saved to a file before opens with your name and terms', says(twin, ME.by, '', ME.terms), told(twin));

  const theirs = await app.save('look', {}, 'user-theirs');
  row('somebody else’s opens with their words and goes out as it came', says(theirs.said, THEIRS.by, THEIRS.about, THEIRS.terms) && same(theirs.made, THEIRS), told(theirs.made));
  await app.save('look', { by: 'Someone Else and Co', terms: 'Ask us first.' }, 'user-theirs');
  const noid = await app.save('look', { by: 'Someone Else and Co' }, 'user-noid');
  row('a thing with a name on it and no id is somebody else’s too, and is given none', noid.said.by === NAMED.by && noid.said.version === '' && same(noid.made, { by: 'Someone Else and Co', terms: NAMED.terms }), told(noid));
  const mine = await app.peek('look', 'user-twin');
  row('and what is typed on it is not taken for you', says(mine, ME.by, '', ME.terms), told(mine));

  const ours = await app.save('ours');
  row('nor does one of the app’s own sequences open with your name on it', says(ours.said, '', '', '') && ours.said.version === null && ours.file.sequence.id !== 'seq-evening' && ours.file.sequence.made === undefined, told(ours));

  const all = await app.save('all', { by: 'The Band' });
  const [silk, ink] = all.file.liquids;
  row('several in one file start with empty boxes', says(all.said, '', '', '') && all.said.version === null, told(all.said));
  row('and what is typed goes on the one with no maker, as words alone', silk.made?.by === ME.by && same(ink.made, { by: 'The Band' }), `${told(silk.made)}; ${told(ink.made)}`);
  const alone = await app.peek('liquid', 'Slow Ink');
  row('and it is neither kept on the thing nor taken for you', says(alone, ME.by, '', ME.terms), told(alone));

  await app.save('look', { by: '' });
  const part = await app.peek('liquid', 'Slow Ink');
  const none = await app.save('look', { by: '', terms: '' }, 'user-twin'), blank = await app.peek('liquid', 'Slow Ink');
  row('a box you emptied stays empty the next time, one of them or all', says(part, '', '', ME.terms) && none.made === null && says(blank, '', '', ''), `${told(part)}; ${told(blank)}`);
  await app.save('look', { by: 'Only Remembered', terms: '' });
  const next = await app.peek('liquid', 'Slow Ink');
  row('a name put right on a thing that has an id already is the one the next thing gets', says(next, 'Only Remembered', '', ''), told(next));

  // The thing it was typed on is gone; what is left is only this device's memory of it.
  await app.again({ looks: (l) => { l.splice(0, 1); } });
  const still = await app.peek('liquid', 'Slow Ink');
  await app.page.getByTestId('set-menu').click();
  const [d] = await Promise.all([app.page.waitForEvent('download'), app.page.getByTestId('set-export-show').click()]);
  const kit = readFileSync(await d.path(), 'utf8');
  row('your name outlasts the thing it was typed on, and stays out of a backup', still.by === 'Only Remembered' && kit.includes('Evening Wash') && !kit.includes('Only Remembered'), `${told(still)}; ${kit.length} characters of backup`);
  await app.again({ songs: (x) => { x.push({ ...structuredClone(x[0]), id: 'song-two', song: { ...x[0].song, title: 'Second Song' } }); } });
  const songs = await app.save('songs');
  row('and two songs in one file start empty, with no version', songs.file.shows.length === 2 && says(songs.said, '', '', '') && songs.said.version === null, told(songs.said));
  row('nothing on the page threw', !app.faults.length, app.faults[0] ?? '0 errors');
  return rows;
}

async function versionRows(app) {
  const rows = [], row = (...r) => rows.push(r), one = {}, two = {}, three = {}, four = {};
  await app.start();
  for (const k of KINDS) one[k] = await app.save(k, { by: ME.by });
  each(rows, 'a thing you put your name to is given an id, and a version of 1 in a box of its own', one, (g) => ID.test(g.made?.id ?? '') && g.made.version === '1' && g.said.version === '1');
  row('no two of them have one id', new Set(KINDS.map((k) => one[k].made?.id)).size === 5, KINDS.map((k) => one[k].made?.id).join(' '));
  await app.again();
  for (const k of KINDS) two[k] = await app.save(k);
  each(rows, 'saved again unchanged, it is the same file to the letter', two, (g, k) => g.text === one[k].text && !!g.made?.id);

  each(rows, 'the block is on the thing on this device too', one, (g) => g.kept && !!g.made?.id);
  const twin = await app.save('look', { version: '1.9 live' }, 'user-twin');
  row('two things of one name have an id each', ID.test(twin.made?.id ?? '') && twin.made.id !== one.look.made?.id, `${one.look.made?.id} and ${twin.made?.id}`);
  const set = await app.save('set');
  row('a set carries the block of a look inside it', !!twin.made?.id && same(set.file.presets?.[0]?.made, twin.made), told(set.file.presets?.[0]?.made));
  row('and that look’s new block is no change to the set', set.made?.version === '1', told(set.made));
  const night = await app.save('look', {}, 'user-night'), long = await app.save('look', { version: '1234567890123456789012345' }, 'user-long');
  row('a name with no letter an id may have still gets one', ID.test(night.made?.id ?? '') && /[a-z0-9]/.test(night.made.id), told(night.made));
  row('and so does a name longer than an id may be, with a version cut to what a file may say', ID.test(long.made?.id ?? '') && long.made.version === '12345678901234567890', told({ id: long.made?.id, version: long.made?.version }));

  // Every kind edited, one look given another name as well, one only a later date, and a stranger's look changed. The set is
  // changed by the look inside it alone.
  await app.again({ ...EDITS, set: () => {}, looks: (l) => { EDITS.looks(l); l[2].createdAt = '2027-01-01T00:00:00.000Z'; l[0].name = 'Morning Wash'; l[1].settings.glow = 0.9; l.at(-1).settings.glow = 0.9; } });
  for (const k of KINDS) three[k] = await app.save(k, k === 'liquid' ? { version: 'beta' } : k === 'set' ? { version: '' } : {});
  const typed = { liquid: 'beta', set: undefined }, now = (k, n) => (k in typed ? typed[k] : n);
  each(rows, 'changed, the box says 2 and the file says what the box is left saying', three, (g, k) => g.said.version === '2' && !!g.made && g.made.version === now(k, '2'));
  each(rows, 'and its id is the one it had, under a new name too', three, (g, k) => !!g.made?.id && g.made.id === one[k].made?.id);
  const ten = await app.save('look', {}, 'user-twin');
  row('“1.9 live” is followed by “1.10 live”', ten.said.version === '1.10 live' && ten.made?.version === '1.10 live', told(ten.made));
  const theirs = await app.save('look', {}, 'user-theirs');
  row('somebody else’s keeps its id and version, changed or not', same(theirs.made, THEIRS), told(theirs.made));
  const forked = await app.save('look', { version: '4' }, 'user-theirs');
  row('until a version is typed', forked.made?.version === '4' && forked.made.id === THEIRS.id, told(forked.made));
  const ink = await app.peek('liquid', 'Slow Ink'), dated = await app.peek('look', 'user-night');
  row('and even then it is not taken for you', ink.by === ME.by, told(ink));
  row('a later date is not a change', dated.version === '1', told(dated));
  const words = await app.save('sequence', { about: 'Other words.' });
  row('other words about it are not a change to it', words.said.version === '2' && words.made?.version === '2' && words.made.about === 'Other words.', told(words.made));

  await app.again(EDITS);
  for (const k of KINDS) four[k] = await app.peek(k);
  each(rows, 'changed again, a number goes up, a word stays and an emptied box stays empty', four, (g, k) => g.version === (now(k, '3') ?? ''));

  // Another device, where a look of the same name is saved for the first time.
  await app.page.evaluate(() => localStorage.removeItem('chromaglass-maker'));
  await app.again({ looks: (l) => { l[0].name = 'Evening Wash'; delete l[0].made; } });
  const other = await app.save('look', { by: 'B. Maker' });
  row('an id is made from the name, and is not the one another device would make', [one.look, other].every((g) => g.made?.id?.includes('evening-wash')) && other.made.id !== one.look.made.id, `${one.look.made?.id} and ${other.made?.id}`);
  row('nothing on the page threw', !app.faults.length, app.faults[0] ?? '0 errors');
  return rows;
}

async function phoneRows(app) {
  const rows = [], row = (...r) => rows.push(r), one = {}, two = {};
  await app.start();
  for (const k of KINDS) one[k] = await app.save(k, k === 'look' ? ME : {});
  each(rows, 'typed once, your name and terms are in the next thing’s boxes and its file', one, (g, k) => (k === 'look' || says(g.said, ME.by, '', ME.terms)) && g.made?.by === ME.by && g.made.terms === ME.terms);
  each(rows, 'and each has an id and a version of 1', one, (g) => ID.test(g.made?.id ?? '') && g.made.version === '1');
  await app.again(EDITS);
  await app.boxes('look');
  const at = await app.page.evaluate(() => ['by', 'about', 'terms', 'version', 'confirm'].map((k) => {
    const el = document.querySelector(`[data-testid="made-export-${k}"]`);
    if (!el) return `${k}: none`;
    el.scrollIntoView({ block: 'nearest' });
    const b = el.getBoundingClientRect(), on = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2);
    return b.left >= 0 && b.right <= innerWidth && b.top >= 0 && b.bottom <= innerHeight && el.contains(on) && b.height >= (k === 'confirm' ? 40 : 44) ? '' : `${k}: ${Math.round(b.width)} by ${Math.round(b.height)} at ${Math.round(b.x)}, ${Math.round(b.y)}`;
  }).filter(Boolean));
  row('every box and the button can be reached with a finger', !at.length, at.join('; ') || '44 px or more, on a 390 px screen');
  await app.cancel();
  for (const k of KINDS) two[k] = await app.save(k);
  each(rows, 'changed, each is a 2 under the id it had', two, (g, k) => g.said.version === '2' && g.made?.version === '2' && g.made.id === one[k].made?.id);
  row('nothing on the page threw', !app.faults.length, app.faults[0] ?? '0 errors');
  return rows;
}

/** A look of yours that a friend remixed and sent back: your id on it, their name and terms. */
async function remixRows(app) {
  const rows = [], row = (...r) => rows.push(r);
  const memory = () => app.page.evaluate(() => JSON.parse(localStorage.getItem('chromaglass-maker') ?? 'null'));
  await app.start();
  const mine = await app.save('look', ME);
  const before = await memory();
  row('your own first save is remembered, under an id made here', !!mine.made?.id && before?.by === ME.by && before.terms === ME.terms, told(mine.made));
  await app.again({ looks: (l) => { l[0].made = { ...l[0].made, by: THEIRS.by, terms: THEIRS.terms, version: '2' }; } });
  const remix = await app.save('look');
  row('the remix opens with their words and goes out with them', remix.said.by === THEIRS.by && remix.made?.by === THEIRS.by && remix.made.id === mine.made?.id, told(remix));
  const next = await app.peek('sequence');
  row('the next new thing is still signed as you', next.by === ME.by && next.terms === ME.terms, told(next), 'fault');
  await app.save('look', { by: 'A. Maker Again' });
  const typed = await app.peek('set');
  row('and a name you do type over it is remembered', typed.by === 'A. Maker Again', told(typed));
  row('nothing on the page threw', !app.faults.length, app.faults[0] ?? '0 errors');
  return rows;
}

const ROWS = { remember: rememberRows, version: versionRows, phone: phoneRows, remix: remixRows };
const asked = IDS.filter((id) => !only.size || only.has(id)), built = asked.filter((id) => !owed.has(id) || begun), results = {};
if (built.length) {
  const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'ignore' });
  let browser;
  try {
    await untilServing(PORT, { child: server });
    browser = await launchChromium(chromium);
    await Promise.all(built.map(async (id) => {
      const app = await openApp(browser, { phone: id === 'phone' });
      try { results[id] = await ROWS[id](app); } catch (e) { results[id] = [['it can be gone through to the end', false, String(e.message).split('\n').slice(0, 3).join(' ')]]; }
    }));
  } finally { await browser?.close(); server.kill(); }
}
for (const id of asked) group(id, results[id] ?? null);
console.log(`\n${failed ? `${failed} of ${passed + failed} failed` : `all ${passed} passed`}${waiting ? `, ${waiting} owed` : ''}`);
process.exit(failed ? 1 : 0);

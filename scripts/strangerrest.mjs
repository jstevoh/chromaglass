/*
  The three files a stranger can hand over that `npm run strangerfile` does not
  open (PLAN 61b-6): a controller's MIDI map, a lens file and a whole-show
  backup.

  61b-1 put one door in front of the five kinds of file people share
  (src/lib/strangerFile.ts) and named these three as the ones still read whole
  and trusted. They differ enough from the five, and from each other, to be
  asked about by name here rather than through that check's machinery:

  - A MIDI map is a list of what each knob does. Its reader keeps a target it
    has never heard of, an action that does not exist and a voice count of a
    billion, and a name of any length.
  - A lens file has had its limits from the start (512 KB at the door, a name of
    40 letters, every number held to its slide). What it lacks is a limit on what
    it SAYS: each thing it left out is quoted in full, so a hundred thousand
    wrong fields are a hundred thousand lines on the designer, and one deep
    enough box ends in "Maximum call stack size exceeded".
  - A backup is meant to move the whole room, so nothing in it is a stranger's
    setting to drop, and what it holds is read again by each store's own reader
    when the page starts. It needs a size, a depth, and short words in the
    question it asks before it replaces a show. Its size is not the others':
    it carries every song's map, about a hundred thousand letters for five
    minutes, so a hundred songs are already past the eight million letters a
    shared file may have. The first version of this check asked for that limit
    here, and would have turned a real show away on the night it was needed.

  Each door is tried with a file that says it is three gigabytes and records
  whether anybody read it. The backup's door is opened for real, because it is
  one function; the MIDI map's is inside a hook and is read in the source, as
  strangerfile reads its own doors.

  The limits are written here by hand and not read from strangerFile.ts, for the
  reason given there: a check that imports the limit it is checking stays green
  when the limit is raised to a billion.

  The controls are what a real file must keep: every factory map and a map with
  every kind of target in it come through letter for letter, a lens file reads as
  it was written, and a backup's stores come out byte for byte.

  `--owed=doors,counts,text,targets,lens,backup` prints a line that is still red
  without failing the run; an owed line that passes, or that misses in a new
  way, fails it.

  Usage: npm run strangerrest
*/
import { readFileSync } from 'node:fs';
import {
  ACTION_LABELS, FACTORY_MAPS, MIDI_FORMAT, apc40Mk2Map, apcMiniMk2Map, launchControlXlMap, launchpadMap, nanoKontrol2Map, parseMidiMap, serializeMidiMap,
} from '../src/lib/midi.ts';
import { importLensFile, lensFromBuiltIn, readLensFile, writeLensFile } from '../src/lib/lensFile.ts';
import { SHOW_KIT_FORMAT, backUpShow, importShowKit, pickBackup, readBackup } from '../src/lib/showKit.ts';
import { takeHandoverKit } from '../src/lib/handoverKit.ts';

const LETTERS_IN_A_FILE = 8_000_000, NAME = 200, ID = 120, SAID = 300, SAID_LINES = 51;
/** Six thousand messages a controller can send, on each of four banks and on none: no map can use more. */
const MOST_BINDINGS = 31_000;

const IDS = ['doors', 'counts', 'text', 'targets', 'lens', 'backup'];
const owed = new Set((process.argv.find((a) => a.startsWith('--owed='))?.slice(7) ?? '').split(',').filter(Boolean));
for (const id of owed) if (!IDS.includes(id)) { console.error(`--owed=${id}: not one of ${IDS.join(', ')}`); process.exit(2); }
let passed = 0, failed = 0, waiting = 0;
const check = (name, ok, detail = '') => { ok ? passed++ : failed++; console.log(`${ok ? ' ok  ' : ' FAIL'} ${name}${detail ? ` — ${detail}` : ''}`); };
/**
 * A line made of several faults, each with a name. It passes with none left. It
 * is owed only while every fault still there is one `known` lists, so a new
 * fault beside the old ones fails the run rather than hiding among them.
 */
const owing = (id, name, faults, known) => {
  const said = faults.map(([k, v]) => `${k}: ${v}`).join('; ') || 'nothing wrong';
  if (!owed.has(id)) return check(name, faults.length === 0, said);
  if (!faults.length) return check(name, false, `it passes, so it is no longer owed: take "${id}" out of --owed`);
  const fresh = faults.filter(([k]) => !known.includes(k));
  if (fresh.length) return check(name, false, `owed, but not only for what it is owed for: ${fresh.map(([k, v]) => `${k}: ${v}`).join('; ')}`);
  waiting++; console.log(` owed ${name} — ${said}`);
};
const short = (v) => { const s = String(v); return s.length > 70 ? `${s.slice(0, 60)}… (${s.length} letters)` : s; };
/** What a reader did with a text: what came out, or what it said. `plain` is a refusal in words meant for a person. */
const open = (read, text) => {
  try { return { out: read(text) }; } catch (e) {
    const said = String(e?.message ?? e);
    return { said, plain: e?.constructor === Error && said.length <= SAID && !/call stack|undefined|not a function|not iterable|Cannot read/i.test(said) };
  }
};
/** Refused in plain words, the words matching `about`; else what happened instead. */
const refused = (r, about) => (!r.out && r.plain && about.test(r.said) ? null : r.out ? 'opened' : short(r.said));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const deep = (n) => '['.repeat(n) + ']'.repeat(n);
const BIG = /big|large/i, DEEP = /deep/i, MANY = /many|more than|at most/i;
/** A file that is three gigabytes by its own word, and says whether anyone read it. */
const huge = (text) => { const f = { name: 'x.json', size: 3_000_000_000, read: false, text: () => { f.read = true; return Promise.resolve(text); } }; return f; };

// ── Good files ───────────────────────────────────────────────────────
const cc = (number, target, more = {}) => ({ id: `b${number}`, source: { kind: 'cc', channel: 0, number }, target, mode: 'absolute', ...more });
const note = (number, target) => ({ id: `n${number}`, source: { kind: 'note', channel: 9, number }, target, mode: 'absolute' });
const map = {
  format: MIDI_FORMAT, version: 1, name: 'My rig', device: 'Knobs & Co <8>',
  bindings: [
    cc(1, { kind: 'setting', key: 'glow', min: 0, max: 1 }), cc(2, { kind: 'action', action: 'seed' }, { bank: 1 }),
    cc(3, { kind: 'preset', presetId: 'user-abc' }), cc(4, { kind: 'setlist', index: 3 }), cc(5, { kind: 'dye', paletteIndex: 2 }),
    note(6, { kind: 'voices', tool: 'pour', liquid: 'oil', attack: 0.2, release: 1.5, cap: 6, area: 1 }),
    note(7, { kind: 'pad', lane: 1, tool: 'dropper', liquid: 'oil', dye: 2 }), note(8, { kind: 'hand', liquid: 'oil' }), note(9, { kind: 'padLayout', step: 1 }),
  ],
  sound: [{ id: 's1', source: 'kick', target: { kind: 'action', action: 'seed' } }, { id: 's2', source: 'kick', target: { kind: 'preset', presetId: 'classic' } }],
};
const file = (m) => JSON.stringify(m);
const withTarget = (target, make = cc) => ({ ...map, bindings: [make(1, target)] });

console.log('What a real file keeps');
{
  // The reader puts a slider's travel back on today's, so the map is compared with itself read once.
  const once = parseMidiMap(file(map));
  const kept = once.bindings.length === map.bindings.length && once.sound?.length === map.sound.length
    && map.bindings.every((b, i) => b.target.kind === 'setting' ? once.bindings[i].target.key === b.target.key : Object.entries(b.target).every(([k, v]) => once.bindings[i].target[k] === v))
    && map.sound.every((b, i) => same(once.sound[i], b)) && once.name === map.name && once.device === map.device;
  check('control: a map with every kind of target in it comes through whole', kept, `${once.bindings.length} of ${map.bindings.length} controls, ${once.sound?.length ?? 0} of ${map.sound.length} from the music`);
  const looks = ['classic', 'comet', 'user-abc'];
  const shipped = [apc40Mk2Map(looks), apcMiniMk2Map(looks), launchControlXlMap(), launchpadMap(looks), nanoKontrol2Map()];
  // Everything it says but a slider's travel, which the reader puts back on today's.
  const said = (m) => [...m.bindings, ...(m.sound ?? [])].map((b) => { const { min, max, ...target } = b.target; return Object.entries({ ...b, target: JSON.stringify(target), source: JSON.stringify(b.source) }).filter(([, v]) => v !== undefined).sort(); });
  const bad = shipped.filter((m) => m.bindings.length < 4 || !same(said(parseMidiMap(serializeMidiMap(m))), said(m)));
  check('control: every map the app ships reads back with every control it had', shipped.length === FACTORY_MAPS.length && bad.length === 0, `${shipped.map((m) => `${m.name} ${m.bindings.length}`).join(', ')}; ${bad.length} changed`);
  const long = 'n'.repeat(NAME);
  check('control: a name of two hundred letters is kept to the last', parseMidiMap(file({ ...map, name: long })).name === long);
  const lens = lensFromBuiltIn('dome-fisheye', 'My dome');
  const back = importLensFile(writeLensFile([lens]), [], 'pro');
  check('control: a lens file reads as it was written, with nothing said', back.warnings.length === 0 && same({ ...back.lenses[0], id: '' }, { ...lens, id: '' }), `${back.warnings.length} said`);
  const wrong = readLensFile(file({ lenses: [{ name: 'A', shine: 3, actsOn: 'moon' }] }), []);
  check('control: a lens that asks for what is not there still says so', wrong.warnings.length === 2 && wrong.warnings.some((w) => w.includes('shine')) && wrong.warnings.some((w) => w.includes('moon')), wrong.warnings.join(' | '));
}

// A backup as the app writes one, with a store longer than any name may be: a backup's stores are not names.
const store = JSON.stringify({ items: Array.from({ length: 400 }, (_, i) => ({ id: `i${i}`, look: 'classic', name: `Look ${i}` })) });
const backup = { format: SHOW_KIT_FORMAT, version: 2, made: '2026-12-26T20:00:00.000Z', app: 'ChromaGlass 1.3', keys: { 'chromaglass-setlist': store }, musicDb: { songMaps: [{ isrc: 'A', title: 'A song' }], tracks: [], performances: [], fingerprints: [] } };
/** The restore button pressed and this file picked: what was asked, and what was said. The question is always answered no. */
const pick = async (f) => {
  const el = { click: () => {} }, seen = { asked: [], said: [] };
  globalThis.document = { createElement: () => el };
  pickBackup((m) => seen.said.push(m), (q) => { seen.asked.push(q); return false; }, () => seen.said.push('started again'));
  el.files = [f];
  await el.onchange();
  delete globalThis.document;
  return seen;
};
/** Five minutes of a song as its map is kept: twelve notes and a pitch and a loudness, four times a second. */
const songMap = (i) => ({ isrc: `S${i}`, title: `Song ${i}`, durationSec: 300, sections: [], frameRate: 4, pitchCurve: Array(1200).fill(61.25), energyCurve: Array(1200).fill(0.512), chroma: Array(14_400).fill(0.083), generatedAt: 1 });
{
  const read = readBackup(file(backup));
  const asked = await pick({ name: 'mine.json', size: 9000, text: () => Promise.resolve(file(backup)) });
  check('control: a backup\'s stores come out byte for byte, and it asks before it replaces anything', read.keys['chromaglass-setlist'] === store && read.musicDb.songMaps[0].title === 'A song' && asked.asked.length === 1 && asked.asked[0].includes('mine.json') && asked.asked[0].includes('ChromaGlass 1.3') && asked.said.length === 0, short(asked.asked[0]).replace(/\n/g, ' '));
  const night = file({ ...backup, musicDb: { ...backup.musicDb, songMaps: Array.from({ length: 200 }, (_, i) => songMap(i)) } });
  const big = await pick({ name: 'night.json', size: night.length, text: () => Promise.resolve(night) });
  check('control: a backup with two hundred songs in it still opens', night.length > 3 * LETTERS_IN_A_FILE / 2 && big.asked.length === 1 && big.asked[0].includes('200') && big.said.length === 0, `${(night.length / 1e6).toFixed(1)} million letters, ${big.asked.length ? 'asked' : short(big.said[0])}`);
}
/*
  And as the app writes it, which is a number to a line and nearly twice as
  long. The line above has the spaces out, so it could not see that the first
  limit, eighty million, was about 340 songs of five minutes: past those a
  backup saved without a word and would not open again. Six hundred is well
  into a second year of long nights, and nothing takes an old song out.
*/
{
  const year = JSON.stringify({ ...backup, musicDb: { ...backup.musicDb, songMaps: Array.from({ length: 600 }, (_, i) => songMap(i)) } }, null, 1);
  // Through the button, whose door asks the size a second time: the reader alone would pass with that door left at a shared file's.
  const r = await pick({ name: 'year.json', size: year.length, text: () => Promise.resolve(year) });
  check('control: a backup of six hundred songs opens, spaced as the app writes it', year.length > 100e6 && r.asked.length === 1 && r.asked[0].includes('600 songs') && r.said.length === 0, `${(year.length / 1e6).toFixed(1)} million letters, ${r.asked.length ? 'asked' : short(r.said[0])}`);
}
/*
  The one who makes a file too big to restore hears it then, and not on the day
  it is needed. Where the reader stops is found by asking it (spaces are not
  JSON, so what it says tells a refusal for size from one for sense), and two
  shows are then backed up for real, one ending on that letter and one a letter
  past it. No number is written here, so neither the limit nor the warning can
  move without the other. The song memory answers, and is empty, because the
  app says `ok: false` of a memory it could not read as well, and the desk
  speaks only when it is false: with no database here that alone would have
  passed. One long store stands in for the songs, since only the size counts.

  The same too-big show is then handed from the old Mac app to the new one,
  which must take it: it is the app's own, and nobody would be told.
*/
{
  const back = async (letters) => {
    let made = '';
    const answer = (o, result) => { queueMicrotask(() => { o.result = result; o.onsuccess?.(); }); return o; };
    globalThis.indexedDB = { open: () => answer({}, { transaction: () => ({ objectStore: () => ({ getAll: () => answer({}, []) }) }) }) };
    globalThis.localStorage = { getItem: (k) => (k === 'chromaglass-setlist' ? 'x'.repeat(letters) : null) };
    globalThis.document = { createElement: () => ({ click: () => {}, remove: () => {} }), body: { appendChild: () => {} } };
    const [B, url] = [globalThis.Blob, URL.createObjectURL];
    globalThis.Blob = class { constructor([t]) { made = t; } };
    URL.createObjectURL = () => 'blob:none';
    const said = await backUpShow('ChromaGlass 1.3');
    [globalThis.Blob, URL.createObjectURL] = [B, url];
    delete globalThis.localStorage; delete globalThis.document;
    return { made, quiet: said.ok && !/too big/.test(said.text), warned: !said.ok && /too big/.test(said.text) };
  };
  let opens = LETTERS_IN_A_FILE, stops = 500_000_000;
  const tooLong = (n) => { try { readBackup(' '.repeat(n)); } catch (e) { return BIG.test(e.message); } return false; };
  const bounded = !tooLong(opens) && tooLong(stops);
  while (bounded && stops - opens > 1) { const n = Math.floor((opens + stops) / 2); if (tooLong(n)) stops = n; else opens = n; }
  const around = (await back(0)).made.length;
  const fits = await back(opens - around), over = await back(stops - around);
  const tell = (s) => `${s.made.length.toLocaleString('en-US')} letters and it ${s.warned ? 'said so' : s.quiet ? 'said nothing' : 'said something else'}`;
  check('control: a backup one letter too big to restore says so when it is made, and one that just fits does not', bounded && fits.made.length === opens && over.made.length === stops && fits.quiet && over.warned, `${tell(fits)}; ${tell(over)}`);

  const kept = new Map(), long = stops - around;
  globalThis.localStorage = { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v), removeItem: (k) => kept.delete(k) };
  const warn = console.warn; let why = '';
  console.warn = (...m) => { why = m.map(String).join(' '); };
  const across = await takeHandoverKit({ handoverKit: async () => over.made }, importShowKit);
  console.warn = warn; delete globalThis.localStorage; delete globalThis.indexedDB;
  check('control: a show that big still crosses from the old Mac app to the new one', across !== null && kept.get('chromaglass-setlist')?.length === long, across !== null ? `${long.toLocaleString('en-US')} letters of it kept` : short(why));
}

console.log('\nWhat a stranger\'s file may do');
// ── The size, before it is read ──────────────────────────────────────
{
  const faults = [];
  const f = huge(file(backup)), seen = await pick(f);
  if (f.read || !seen.said.some((m) => BIG.test(m))) faults.push(['backup', f.read ? 'three gigabytes were read' : `it said ${short(seen.said[0] ?? 'nothing')}`]);
  const src = readFileSync('src/hooks/useMidi.ts', 'utf8');
  if (/\b(file|f|files\[\d\])\.text\(\)|readAsText\(/.test(src) || !/await fileText\(/.test(src)) faults.push(['MIDI map', 'read whole, whatever its size']);
  const r = refused(open(parseMidiMap, file(map) + ' '.repeat(LETTERS_IN_A_FILE + 1)), BIG);
  if (r) faults.push(['MIDI map', `${LETTERS_IN_A_FILE} letters and more ${r}`]);
  owing('doors', 'a MIDI map or a backup too big to be one is refused for its size, before it is read (61b-6)', faults, ['MIDI map', 'backup']);
}
// ── How many, and how deep ───────────────────────────────────────────
{
  const faults = [];
  const lots = (key) => ({ ...map, [key]: Array.from({ length: MOST_BINDINGS + 1 }, (_, i) => key === 'sound' ? map.sound[0] : cc(i % 128, map.bindings[0].target)) });
  for (const key of ['bindings', 'sound', 'stashed']) { const r = refused(open(parseMidiMap, file(lots(key))), MANY); if (r) faults.push([key, `${MOST_BINDINGS + 1} ${r}`]); }
  // Deep enough that a reader which calls itself runs out, and shallow enough that the opener itself does not.
  for (const n of [40, 5000]) { const r = refused(open(parseMidiMap, `{"format":"${MIDI_FORMAT}","bindings":[],"x":${deep(n)}}`), DEEP); if (r) faults.push(['deep', `${n} boxes in boxes ${r}`]); }
  owing('counts', 'a MIDI map of more controls than there are, or boxes in boxes, is refused in plain words (61b-6)', faults, ['bindings', 'sound', 'stashed', 'deep']);
}
// ── Its words ────────────────────────────────────────────────────────
{
  const faults = [];
  const long = 'x'.repeat(200_000), odd = 'a\u0000b\u202egnp.exe';
  const at = {
    name: [(v) => ({ ...map, name: v }), (m) => m.name, NAME], device: [(v) => ({ ...map, device: v }), (m) => m.device, NAME],
    id: [(v) => ({ ...map, bindings: [{ ...map.bindings[0], id: v }] }), (m) => m.bindings[0]?.id, ID],
    'sound id': [(v) => ({ ...map, sound: [{ ...map.sound[0], id: v }] }), (m) => m.sound?.[0]?.id, ID],
    preset: [(v) => withTarget({ kind: 'preset', presetId: v }), (m) => m.bindings[0]?.target.presetId, ID],
    'sound preset': [(v) => ({ ...map, sound: [{ ...map.sound[1], target: { kind: 'preset', presetId: v } }] }), (m) => m.sound?.[0]?.target.presetId, ID],
    liquid: [(v) => withTarget({ ...map.bindings[5].target, liquid: v }, note), (m) => m.bindings[0]?.target.liquid, ID],
  };
  for (const [name, [make, read, most]] of Object.entries(at)) {
    const kept = open(parseMidiMap, file(make(long))), strange = open(parseMidiMap, file(make(odd)));
    // Cut, dropped or refused are all answers; what may not happen is that it comes through.
    const n = kept.out ? String(read(kept.out) ?? '').length : 0;
    if (n > most) faults.push([name, `${n} letters`]);
    // eslint-disable-next-line no-control-regex
    else if (strange.out && /[\u0000-\u001f\u202a-\u202e]/.test(String(read(strange.out) ?? ''))) faults.push([name, 'letters that are not letters']);
  }
  owing('text', 'no name or id in a MIDI map comes through without an end (61b-6)', faults, Object.keys(at));
}
// ── What its controls do ─────────────────────────────────────────────
{
  const faults = [];
  // A good slider beside every bad control: only the bad one may go. A saved rig is read by the same reader, so a
  // reader that refuses the whole map, or empties it, would lose somebody's own controls over one it doesn't know.
  const beside = (target, make = cc) => open(parseMidiMap, file({ ...map, bindings: [make(1, target), map.bindings[1]] }));
  const safe = (r) => r.out?.bindings.some((b) => b.target.action === 'seed');
  const dropped = (name, target, make) => {
    const r = beside(target, make);
    if (!safe(r)) faults.push(['lost', `${name}: the good control beside it ${r.out ? 'was thrown away' : `was refused, ${short(r.said)}`}`]);
    else if (r.out.bindings.length !== 1) faults.push([name, 'kept']);
  };
  dropped('no such target', { kind: 'launch', rocket: true });
  dropped('no such action', { kind: 'action', action: 'format-disk' });
  // `in` finds these on every object there is, so a reader that asks with it lets them through.
  dropped('no such action', { kind: 'action', action: 'constructor' });
  dropped('preset that is no name', { kind: 'preset', presetId: { a: 1 } });
  for (const paletteIndex of ['red', -1, 1.5]) dropped('dye that is no colour', { kind: 'dye', paletteIndex });
  const loud = beside({ kind: 'voices', tool: 'pour', attack: 1e9, release: 1e9, cap: 1e9, area: 1e9 }, note), v = loud.out?.bindings.find((b) => b.target.kind === 'voices')?.target;
  if (!safe(loud)) faults.push(['lost', 'the good control beside voices without an end']);
  // Sixty-four hands is past any keyboard and a minute past any note; what the reader picks inside that is its own.
  for (const [k, most] of [['cap', 64], ['attack', 60], ['release', 60], ['area', 7]]) if (v?.[k] > most) faults.push(['voices without an end', `${k} ${v[k]}`]);
  // Every key in what comes out has to be one a real map has.
  const junk = open(parseMidiMap, file({ ...map, junk: 1, bindings: map.bindings.map((b) => ({ ...b, junk: 1, source: { ...b.source, junk: 1 }, target: { ...b.target, junk: 1 } })) }));
  const left = (JSON.stringify(junk.out ?? '').match(/"junk"/g) ?? []).length;
  if (left) faults.push(['keys nobody wrote', `${left} kept`]);
  if (!junk.out || junk.out.bindings.length !== map.bindings.length) faults.push(['lost', 'a control with one odd key beside it was thrown away']);
  if (!('seed' in ACTION_LABELS)) faults.push(['lost', 'the app has no seed action, so this proves nothing']);
  owing('targets', 'a MIDI map leaves only controls that do something the app has, with numbers that end (61b-6)', faults, ['no such target', 'no such action', 'preset that is no name', 'dye that is no colour', 'voices without an end', 'keys nobody wrote']);
}
// ── A lens file's words ──────────────────────────────────────────────
{
  const faults = [];
  const many = readLensFile(file({ lenses: [{ name: 'A', ...Object.fromEntries(Array.from({ length: 5000 }, (_, i) => [`k${i}`, 1])) }] }), []);
  if (many.warnings.length > SAID_LINES) faults.push(['lines said', String(many.warnings.length)]);
  else if (many.warnings.length < 2) faults.push(['said nothing', '5000 wrong fields and not a word']);
  const wordy = [{ name: 'A', actsOn: 'y'.repeat(100_000) }, { name: 'A', mapping: 'y'.repeat(100_000) }, { name: 'A', ['k'.repeat(100_000)]: 1 }];
  const most = Math.max(...wordy.map((l) => { const r = open((t) => readLensFile(t, []), file({ lenses: [l] })); return r.out ? Math.max(0, ...r.out.warnings.map((w) => w.length)) : 0; }));
  const format = open((t) => readLensFile(t, []), file({ format: 'z'.repeat(100_000), lenses: [{ name: 'A' }] }));
  const letters = Math.max(most, ...(format.out?.warnings ?? []).map((w) => w.length));
  if (letters > SAID) faults.push(['letters in one line', String(letters)]);
  for (const where of ['actsOn', 'mapping', 'x']) {
    const r = refused(open((t) => readLensFile(t, []), `{"lenses":[{"name":"A","${where}":${deep(5000)}}]}`), DEEP);
    if (r) faults.push(['deep', `${where} ${r}`]);
  }
  owing('lens', 'a lens file\'s complaints have an end, and boxes in boxes are refused in plain words (61b-6)', faults, ['lines said', 'letters in one line', 'deep']);
}
// ── A backup's question ──────────────────────────────────────────────
{
  const faults = [];
  const say = async (b) => pick({ name: 'mine.json', size: 9000, text: () => Promise.resolve(typeof b === 'string' ? b : file(b)) });
  const long = await say({ ...backup, app: 'x'.repeat(200_000) });
  const n = Math.max(0, ...[...long.asked, ...long.said].map((m) => m.length));
  // The question holds a file name, a date, the app's name and what is in it: 146 letters for the good one above.
  if (n > 1000) faults.push(['letters in the question', String(n)]);
  // The box breaks a line wherever the text does, so two hundred of them push its buttons off the screen. A good question has some of its own.
  const lines = (s) => Math.max(0, ...[...s.asked, ...s.said].map((m) => m.split(/\r\n|[\n\r\u2028\u2029]/).length));
  const good = lines(await say(backup)), tall = lines(await say({ ...backup, app: '\n'.repeat(200) }));
  if (tall > good + 1) faults.push(['lines in the question', `${tall}, a good one has ${good}`]);
  for (const boxes of [40, 5000]) {
    const r = refused(open(readBackup, `{"format":"${SHOW_KIT_FORMAT}","version":2,"keys":{},"musicDb":{"songMaps":[{"isrc":"A","x":${deep(boxes)}}]}}`), DEEP);
    if (r) faults.push(['deep', `${boxes} boxes in boxes ${r}`]);
  }
  owing('backup', 'a backup asks its question in a few lines, and boxes in boxes are refused in plain words (61b-6)', faults, ['letters in the question', 'lines in the question', 'deep']);
}

console.log(`\n${failed ? `${failed} of ${passed + failed} failed` : `all ${passed} passed`}${waiting ? `, ${waiting} owed` : ''}`);
process.exit(failed ? 1 : 0);

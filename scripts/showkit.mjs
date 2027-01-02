#!/usr/bin/env node
/**
 * The whole show in one file (PLAN 54n-2), measured: what one machine holds
 * is written out, the other machine is wiped (or holds its own, different
 * show), the file is read in, and every store is the same string it was.
 *
 *   npm run showkit
 *
 * What the owner needs on 12-06 is narrow and strict: the show exported from
 * the old Mac and imported on the new one opens the same. "A file came out and
 * went back in without an error" is not that, and neither is "each module read
 * something back": the first show kit (#1114) passed both and still lost the
 * saved sets, the song shows, the desk's tabs and pins and the palette lock,
 * because nobody had listed them. So this asks four things:
 *
 *   1. the list is the source's: every `chromaglass-…`, `.…` or `:…`
 *      string in src/ is a store the backup carries, a store it leaves out
 *      with a reason (showKit.ts LEFT_OUT), or a file format or channel name
 *      named below as not a store; and every key the two lists name is used
 *      by some other file in src/, so a rename cannot leave the list stale;
 *   2. a round trip is a copy: a machine filled by each store's own save
 *      function, exported, a wiped machine and a machine with another show
 *      both restored from the file, and every carried key byte-identical to
 *      the first machine's, an empty one empty, and each store's own loader
 *      reading back the same value;
 *   3. what stays on its machine stays: the licence token, the sign-in, the
 *      TV pairing secret and a microphone's device id are not in the file's
 *      text at all, and the second machine's own are untouched by a restore;
 *   4. a bad or foreign file is refused before anything is written, a first
 *      kit (version 1) is merged and clears nothing, and the song memory goes
 *      into the file whole;
 *   5. a restore is all of the file or none of it: on a storage with a ceiling,
 *      a file that does not fit leaves every store as it was, wherever in the
 *      list the refusal comes, and one that fits by itself goes in although it
 *      would not fit beside the show it replaces.
 *
 * The app's half (the phone's More sheet and the desk's Set menu reaching
 * these same functions, through a real download and a real file chooser) is
 * `npm run showkitapp`.
 */
import fs from 'node:fs';
import path from 'node:path';
import { DEFAULT_SETTINGS } from '../src/types.ts';
import { PRESETS } from '../src/presets.ts';
import {
  BACKUP_KEYS, LEFT_OUT, SHOW_KIT_FORMAT, SHOW_KIT_VERSION,
  backupOf, readBackup, restoreInto, backupSummary, lostWords, musicLost, unreadWords,
} from '../src/lib/showKit.ts';
import { makeUserPreset, saveUserPresets, loadUserPresets } from '../src/lib/userPresets.ts';
import { saveSetList, loadSetList, storeSavedSets, loadSavedSets, starterSet, writeSetListFile } from '../src/lib/setList.ts';
import { builtInSequences, saveUserSequences, loadUserSequences, duplicateSequence } from '../src/lib/sequencer.ts';
import { apc40Mk2Map, saveMidiMap, loadMidiMap } from '../src/lib/midi.ts';
import { DEFAULT_OUTPUT, saveOutput, loadOutput } from '../src/lib/outputConfig.ts';

let passed = 0, failed = 0;
const check = (name, ok, detail = '') => { if (ok) passed++; else failed++; console.log(`${ok ? ' ok ' : ' FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`); };
const throws = (f) => { try { f(); return null; } catch (e) { return e.message; } };

// ── 1. The list is the source's ──────────────────────────────────────
/** Strings shaped like a key that are a file's format, a file's name, a channel or a meta tag, never a store. */
const NOT_STORES = new Set([
  'chromaglass-preset', 'chromaglass-sequence', 'chromaglass-setlist-file', 'chromaglass-show', 'chromaglass-midi',
  'chromaglass.liquids', 'chromaglass.lenses', 'chromaglass-action-set', 'chromaglass-cast', 'chromaglass-songs.json', 'chromaglass-mark.svg',
  'chromaglass-version', 'chromaglass-crash-report', 'chromaglass:crash-report', 'chromaglass:license-changed', 'chromaglass:bring-to-front', 'chromaglass-feedback', 'chromaglass-recovered',
  // The song memory's IndexedDB: carried whole as `musicDb`, not as a key.
  'chromaglass-music',
  // The site's own host name, which src/lib/releaseChannel.ts compares against
  // location.hostname to tell the reviewed site from a preview or a dev server
  // (13-train-5). It is shaped like a dotted key only because the domain is the
  // app's name; nothing stores under it.
  'chromaglass.art',
  // A window event, not a store: the Mac app fires it when it takes the plate
  // back from a dead native helper, and the page swaps its engine in place
  // (src/components/plateMac.ts, 13-native-6b-14i). Nothing is saved under it.
  'chromaglass:plate-taken-back',
  // The name of the public repository the downloads, the loops and the films sit
  // in (19ak-96), quoted in the comments of src/lib/macApp.ts, tvLoops.ts and
  // tvFilms.ts. A place on the web; nothing in the browser is saved under it.
  'chromaglass-releases',
  // What an add-on file says it is, in its `format` line (src/lib/addonFile.ts,
  // 61c-2). The reader compares against it and saves nothing. The shelf that
  // will hold a person's add-ons is a store, and has to be carried or left out
  // by its own name when it is built.
  'chromaglass-addon',
  // File format tag inside `.chromaglass-rig.json` (src/lib/lightsRig.ts, 63-3);
  // never a localStorage store (the machine's venue rig store is `chromaglass.lightsOut`).
  'chromaglass-rig',
  // What a cartridge file says it is, in its `schema` line (src/lib/cartridgeFile.ts,
  // 34a-10b), as an add-on file does above; the shelf's store is `chromaglass-cartridges`.
  'chromaglass-cartridge',
  // The built-in Fractal Tunnel cartridge's own id in its maker block
  // (src/lib/cartridgeTunnel.ts); a name inside a manifest, never a key in the browser.
  'chromaglass.fractal-tunnel',
]);
const files = [];
(function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p);
    else if (/\.(ts|tsx)$/.test(e.name)) files.push(p);
  }
})('src');
const SELF = path.join('src', 'lib', 'showKit.ts');
const found = new Map();
for (const f of files) {
  const text = fs.readFileSync(f, 'utf8');
  for (const m of text.matchAll(/['"`](chromaglass[-.:][A-Za-z0-9.:-]*[A-Za-z0-9])['"`]/g)) {
    if (!found.has(m[1])) found.set(m[1], new Set());
    found.get(m[1]).add(f);
  }
}
const carried = BACKUP_KEYS.map(k => k.key);
const left = Object.keys(LEFT_OUT);
const unlisted = [...found.keys()].filter(k => !carried.includes(k) && !left.includes(k) && !NOT_STORES.has(k));
check('every store in src/ is carried or left out with a reason', unlisted.length === 0, unlisted.join(', '));
const orphans = [...carried, ...left].filter(k => ![...(found.get(k) ?? [])].some(f => f !== SELF));
check('every key the lists name is a store some other file uses', orphans.length === 0, orphans.join(', '));
check('no key is both carried and left out', carried.every(k => !left.includes(k)));
check(`the walk read the source (${files.length} files, ${found.size} names)`, files.length > 200 && found.size > 50);

// ── 2. A round trip is a copy ────────────────────────────────────────
const memory = () => {
  const m = new Map();
  return { m, getItem: k => m.has(k) ? m.get(k) : null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k), clear: () => m.clear() };
};
const A = memory();
globalThis.localStorage = A;
// The old Mac, filled by each store's own save, so the strings are the ones the app writes.
const looks = [
  makeUserPreset('Fillmore Night', 'the show opener', { ...DEFAULT_SETTINGS, viscosity: 0.61 }, null, null),
  makeUserPreset('Slow Oil', '', { ...DEFAULT_SETTINGS }, null, null),
];
looks[1].version = 3; // a look saved by an older build: it must come back as saved, not upgraded
saveUserPresets(looks);
const set = { ...starterSet(PRESETS.slice(0, 4).map(p => p.id)), name: 'Dec 13' };
saveSetList(set);
storeSavedSets([set, { ...set, name: 'Encore' }]);
saveUserSequences([duplicateSequence(builtInSequences()[0], 'Opening')]);
saveMidiMap(apc40Mk2Map(PRESETS.slice(0, 8).map(p => p.id)));
saveOutput({ ...DEFAULT_OUTPUT, ...{ rotate: 90 } });
// The rest are kept as their modules write them; their exact form is theirs, and this is a byte copy.
const OTHERS = {
  'chromaglass-look-thumbs': '{"user-x":"data:image/webp;base64,UklGR"}',
  'chromaglass-song-shows': '[{"id":"s1","song":{"title":"Dark Star"},"actions":[]}]',
  'chromaglass-action-sets': '[{"id":"a1","name":"Kick blooms","actions":[]}]',
  'chromaglass-follow-songs': '0',
  'chromaglass-favorites': '["classic","user-x"]',
  'chromaglass-custom-liquids': '[{"id":"custom-honey","name":"Honey"}]',
  'chromaglass-tool-amounts': '{"dropper":0.4}',
  'chromaglass-music-settings': '{"drive":0.7}',
  'chromaglass-midi-enabled': '1',
  'chromaglass-midi-ports': '{"input":"APC40 mkII","output":"auto"}',
  'chromaglass-projector-mode': 'auto',
  'chromaglass-palette-lock': '3',
  'chromaglass-desk-tabs': '{"v":1,"tabs":[{"id":"setup","name":"Setup"}]}',
  'chromaglass-desk-mode': 'perform',
  'chromaglass-ride-keys': '["viscosity","dimmer"]',
  'chromaglass.live.destinations': '[{"id":"yt1","service":"youtube","name":"YouTube","url":"rtmp://a.rtmp.youtube.com/live2","orientation":"landscape","on":true,"test":false}]',
  'chromaglass.oscOut': '{"on":true,"target":"127.0.0.1:9000"}',
};
for (const [k, v] of Object.entries(OTHERS)) A.setItem(k, v);
// And what is the machine's or the person's.
const SECRETS = {
  'chromaglass:license-key': 'licence-token-a8d7', 'chromaglass-signed-in': '1', 'chromaglass-auth-email': 'someone@example.invalid',
  'chromaglass.tvKey': 'tv-secret-7f3a9c', 'chromaglass-audio-input': 'device-id-1c9e44',
};
for (const [k, v] of Object.entries(SECRETS)) A.setItem(k, v);

const music = {
  songMaps: [{ isrc: 'USRC17607839', sections: [] }], tracks: [{ isrc: 'USRC17607839', plays: 4 }],
  performances: [{ id: 'p1', isrc: 'USRC17607839' }], fingerprints: [{ isrc: 'GBAYE0601498', hashes: [1, 2, 3] }],
};
const text = JSON.stringify(backupOf(A, music, new Date('2026-12-06T18:00:00Z'), '1.3.2200'), null, 1);
const held = carried.filter(k => A.getItem(k) !== null);
check(`the old Mac holds ${held.length} of the ${carried.length} carried stores before the export`, held.length >= 22, carried.filter(k => A.getItem(k) === null).join(', '));

const loaders = () => JSON.stringify([loadUserPresets(), loadSetList(), loadSavedSets(), loadUserSequences(), loadMidiMap(), loadOutput()]);
const before = loaders();

for (const [label, fill] of [
  ['a wiped Mac', () => {}],
  ['a Mac with its own show', (B) => {
    B.setItem('chromaglass-user-presets', '[]');
    B.setItem('chromaglass-setlist', JSON.stringify(starterSet(PRESETS.map(p => p.id))));
    B.setItem('chromaglass-recipe-keys', '["glow"]'); // a store the old Mac never wrote: must go
    B.setItem('chromaglass-sequences', 'not json'); // a broken store: must be replaced
    for (const [k, v] of Object.entries({ 'chromaglass:license-key': 'licence-token-a8d7', 'chromaglass-signed-in': '1', 'chromaglass-auth-email': 'new@example.invalid', 'chromaglass.tvKey': 'tv-new-1', 'chromaglass-audio-input': 'device-new' })) B.setItem(k, v);
  }],
]) {
  const B = memory();
  fill(B);
  const own = Object.fromEntries(left.map(k => [k, B.getItem(k)]));
  const r = restoreInto(readBackup(text), B);
  const differ = carried.filter(k => B.getItem(k) !== A.getItem(k));
  check(`${label}: every carried store is the old Mac's, byte for byte`, differ.length === 0, differ.join(', '));
  check(`${label}: wrote ${r.written.length}, cleared ${r.cleared.length}`, r.written.length === held.length && (label === 'a wiped Mac' ? r.cleared.length === 0 : r.cleared.includes('chromaglass-recipe-keys')));
  check(`${label}: what is its own is untouched`, left.every(k => B.getItem(k) === own[k]));
  globalThis.localStorage = B;
  check(`${label}: each store's own loader reads the same`, loaders() === before);
  globalThis.localStorage = A;
}
check('the older look comes back as it was saved, not upgraded', JSON.parse(readBackup(text).keys['chromaglass-user-presets'])[1].version === 3);

// ── 3. What stays on its machine ─────────────────────────────────────
// The values are made distinctive so a search of the text means something; the
// sign-in flag's '1' is not, so every left-out key is also looked for as a key.
const leaked = [...Object.values(SECRETS).filter(v => v.length > 4 && text.includes(v)), ...left.filter(k => text.includes(`"${k}"`))];
check('no secret, sign-in or device id is in the file', leaked.length === 0, leaked.join(', '));
check('the stream keeps its server and name, never a key (the Keychain has those)', /rtmp:\/\/a\.rtmp\.youtube\.com/.test(text) && !/"key"/.test(readBackup(text).keys['chromaglass.live.destinations']));

// ── 4. Bad files, the first kit, the song memory ─────────────────────
const C = memory();
C.setItem('chromaglass-setlist', 'mine');
const refuse = (label, t, re) => {
  const m = throws(() => restoreInto(readBackup(t), C));
  check(`${label} is refused and nothing written`, re.test(m ?? '') && C.getItem('chromaglass-setlist') === 'mine', m ?? 'not refused');
};
refuse('not JSON', '{nope', /not JSON/);
refuse('another kind of file', writeSetListFile(set, [], []), /not a ChromaGlass backup/);
refuse('a file from a newer build', JSON.stringify({ format: SHOW_KIT_FORMAT, version: SHOW_KIT_VERSION + 1, keys: {} }), /newer/);
const sneaky = readBackup(JSON.stringify({ format: SHOW_KIT_FORMAT, version: 2, keys: { 'chromaglass.tvKey': 'x', 'chromaglass-palette-lock': '1', 'chromaglass-sets': 7 } }));
check('a key the list does not carry, or not a string, is dropped on read', Object.keys(sneaky.keys).join() === 'chromaglass-palette-lock');

const D = memory();
globalThis.localStorage = D;
saveUserPresets([looks[0]]);
D.setItem('chromaglass-palette-lock', '5');
const other = makeUserPreset('From The Old Kit', '', { ...DEFAULT_SETTINGS }, null, null);
const v1 = { format: SHOW_KIT_FORMAT, version: 1, setList: JSON.parse(writeSetListFile({ ...set, items: [...set.items, { id: 'i9', kind: 'saved', ref: other.id }] }, [other], [])), midiMap: apc40Mk2Map([]) };
const r1 = restoreInto(readBackup(JSON.stringify(v1)), D);
const ids = loadUserPresets().map(p => p.id);
check('a first kit merges: the look here stays, the file\'s is added', ids.includes(looks[0].id) && ids.includes(other.id), ids.join(', '));
check('a first kit clears nothing', r1.cleared.length === 0 && D.getItem('chromaglass-palette-lock') === '5');
const D2 = memory();
globalThis.localStorage = D2;
restoreInto(readBackup(JSON.stringify({ format: SHOW_KIT_FORMAT, version: 1, outputConfig: { ...DEFAULT_OUTPUT, flashGuard: true } })), D2);
check('a first kit made before 14r-7 brings its Flash Limit back off, as a stored config does', loadOutput().flashGuard === false);
globalThis.localStorage = D;
check('a first kit\'s set and MIDI map arrive', loadSetList().name === 'Dec 13' && loadMidiMap()?.bindings.length === apc40Mk2Map([]).bindings.length);
globalThis.localStorage = A;

const back = readBackup(text);
check('the song memory is in the file whole', JSON.stringify(back.musicDb) === JSON.stringify(music));
check('the file says when and from which build', back.made === '2026-12-06T18:00:00.000Z' && back.app === '1.3.2200');
const said = backupSummary(back);
check('the summary counts what is in it', /2 saved looks/.test(said) && /2 saved sets/.test(said) && /1 sequence\b/.test(said) && /2 songs remembered/.test(said), said);
/*
  What did not go in, in words (54n-2e). A song is lost by its map; one that
  lost only its fingerprint, or how it had grown, is here in part, and is not
  counted a second time when its map is gone too. The database itself is
  `npm run restoresongs`.
*/
{
  const row = (isrc) => ({ isrc }), m = { songMaps: ['A', 'B'].map(row), tracks: ['A', 'B'].map(row), performances: [{ id: 'p' }], fingerprints: ['A', 'B', 'C'].map(row) };
  const lose = (...rows) => musicLost(m, new Set(rows));
  const cases = [
    ['nothing', lose(), null, /, 3 songs remembered$/],
    ['a map with its fingerprint and its growth', lose(m.songMaps[0], m.fingerprints[0], m.tracks[0]), '1 song could not be saved on this machine', /, 2 of 3 songs remembered$/],
    ['the fingerprint of a song with no map', lose(m.fingerprints[2]), '1 song could not be saved on this machine', /, 2 of 3 songs remembered$/],
    ['one map, another\'s growth and a take', lose(m.songMaps[0], m.tracks[1], m.performances[0]), '1 song and part of what was learnt about 1 other song and 1 saved take could not be saved on this machine', /, 2 of 3 songs remembered$/],
  ];
  const bad = cases.filter(([, l, words, sum]) => lostWords(l) !== words || !sum.test(backupSummary({ ...back, keys: {}, musicDb: m }, l.songs)));
  // Named where the file has a title for it, six at most and none longer than a name: the file may be a stranger's.
  const song = (n, title = `Song ${n}`) => ({ isrc: `S${n}`, title, artist: 'Band' }), many = { songMaps: [1, 2, 3, 4, 5, 6, 7, 8].map((n) => song(n)), tracks: [], performances: [], fingerprints: [row('S1'), song(9, `x\n${'y'.repeat(5000)}`)] };
  const named = [
    [musicLost(many, new Set([many.songMaps[0], many.fingerprints[0], many.songMaps[1]])), '2 songs could not be saved on this machine (Song 1 by Band, Song 2 by Band)'],
    [musicLost(many, new Set([many.fingerprints[0], many.songMaps[1]])), '1 song and part of what was learnt about 1 other song could not be saved on this machine (Song 2 by Band; in part: Song 1 by Band)'],
    [musicLost(many, new Set(many.songMaps)), '8 songs could not be saved on this machine (Song 1 by Band, Song 2 by Band, Song 3 by Band, Song 4 by Band, Song 5 by Band, Song 6 by Band and 2 more)'],
    [musicLost(many, new Set([many.fingerprints[1]])), `1 song could not be saved on this machine (x ${'y'.repeat(57)}… by Band)`],
  ].filter(([l, words]) => lostWords(l) !== words);
  check('and the songs are named, six at most, whatever the file calls them', !named.length, named.map(([l]) => lostWords(l)).join('; ') || '4 losses');
  // And a backup whose maps would not be read names them from the stores that were (54n-2h). The database itself is `npm run backupsongs`.
  const none = { songMaps: [], tracks: [], performances: [], fingerprints: [] };
  const unread = [[unreadWords(many, []), /^null$/], [unreadWords({ ...many, songMaps: [] }, ['songMaps']), /^What this show has learnt of its songs could not be read, so it was left out of this file \(among them x y+… by Band\)\./],
    [unreadWords(none, ['songMaps', 'tracks', 'performances', 'fingerprints']), /^Any songs this show has learnt and any takes saved from your performances could not be read, so they were left out of this file\./],
    // One store alone says which: a person whose songs are all in the file is not told that they are missing.
    [unreadWords({ ...many, fingerprints: [] }, ['fingerprints']), /^The fingerprints it knows its songs by could not be read, so they were left out of this file\. The rest/],
    [unreadWords(many, ['tracks']), /^How the look has grown with each of its songs could not be read, so it was left out of this file\. The rest/],
    [unreadWords(many, ['performances']), /^Any takes saved from your performances could not be read, so they were left out of this file\. The rest/]].filter(([said, want]) => !want.test(String(said)));
  check('a backup short of its songs names those it can, and claims none it cannot', !unread.length, unread.map(([said]) => said).join('; ') || '6 backups');
  check('what the song memory lost is counted once a song and said', !bad.length, bad.map(([n, l]) => `${n}: ${lostWords(l)}`).join('; ') || `${cases.length} losses`);
}
console.log(`      ${(text.length / 1024).toFixed(1)} KB for this show`);

// ── 5. All of it or none, on a storage that is full ──────────────────
/** A storage with a ceiling on keys and values together, as a browser's has: a write past it throws and changes nothing. */
const ceiling = (cap) => {
  const m = new Map();
  const held = () => [...m].reduce((n, [k, v]) => n + k.length + v.length, 0);
  let refused = 0;
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => {
      if (held() - (m.has(k) ? k.length + m.get(k).length : 0) + k.length + v.length > cap) { refused++; throw new Error('The quota has been exceeded.'); }
      m.set(k, v);
    },
    removeItem: (k) => { m.delete(k); },
    all: () => JSON.stringify([...m].sort()),
    refused: () => refused,
  };
};
const kit = (keys) => readBackup(JSON.stringify({ format: SHOW_KIT_FORMAT, version: 2, keys }));

// The file's one store too big stands in each place in the list in turn; the machine's own show
// has a value in every other store, so some are to be replaced and the rest to be cleared.
let changed = 0, let_in = 0, unsaid = '';
for (const [at, big] of carried.entries()) {
  const E = ceiling(20000);
  carried.forEach((k, i) => { if (i % 2) E.setItem(k, `mine ${k}`); });
  const was = E.all();
  const m = throws(() => restoreInto(kit(Object.fromEntries(carried.filter((k, i) => k === big || (i + at) % 3).map(k => [k, k === big ? 'x'.repeat(20000) : `theirs, a little longer ${k}`]))), E));
  if (m === null || E.refused() === 0) let_in++;
  else if (!/would not take it/.test(m) || !/untouched/.test(m)) unsaid = m;
  if (E.all() !== was) changed++;
}
check(`a file too big for the storage is refused, in each of ${carried.length} places`, let_in === 0, `${let_in} let in`);
check('and every time the show that was here is whole', changed === 0, `${changed} of ${carried.length} left with some of each`);
check('and the message says so', unsaid === '', unsaid);

// Every pair: the machine's show is one big store, the file's is another.
let turned = 0, pairs = 0;
for (const mine of carried) for (const theirs of carried) {
  const F = ceiling(5000);
  F.setItem(mine, 'm'.repeat(4000));
  pairs++;
  const m = throws(() => restoreInto(kit({ [theirs]: 't'.repeat(4000) }), F));
  if (m !== null || F.getItem(theirs) !== 't'.repeat(4000) || (mine !== theirs && F.getItem(mine) !== null)) turned++;
}
check('a show that fits by itself goes in over one it would not fit beside', turned === 0, `${turned} of ${pairs} turned away`);
// The same with both shows holding both stores, the big one swapping places: nothing is cleared, so only the order makes the room.
let swapped = 0;
for (const x of carried) for (const y of carried) if (x !== y) {
  const F = ceiling(5000);
  F.setItem(x, 'm'.repeat(4000)); F.setItem(y, 'm');
  if (throws(() => restoreInto(kit({ [x]: 't', [y]: 't'.repeat(4000) }), F)) !== null) swapped++;
}
check('and when the big store changes places', swapped === 0, `${swapped} of ${pairs - carried.length} turned away`);

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);

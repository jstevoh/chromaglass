/*
  A stranger's file (PLAN 61b-1).

  People can share what they make: a look, a sequence, a set list, a liquid, a
  song show. Until now each of those files came from the owner's own other
  machine, and its reader was written for that. A file from someone else can
  hold anything: a number the solver has never seen, a name two hundred thousand letters
  long, a list where text should be, a setting that belongs to the room and not
  to the look. This opens every kind of file with every kind of nonsense in it,
  through the app's own readers, and asks only what came out.

  How "wrong" is known without writing the format down twice. Each kind has one
  good file here with every field it can carry filled in. What the reader makes
  of that file is the pattern: which places exist, and what type stands in each.
  Then every place in the file is spoilt in turn, and whatever comes back must
  still fit the pattern: no new places, no other types, no number without an
  end, no text without one. So a field added to a reader is covered from the day
  it is added to the good file, and a reader that passes something through
  untouched is caught by the first thing passed through.

  The limits are written again in scripts/strangerlimits.mjs, on purpose, and
  not read from the module that holds them (src/lib/strangerFile.ts): a check
  that imports the limit it is checking stays green when the limit is raised to
  a billion.

  Usage: npm run strangerfile
*/
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { DEFAULT_SETTINGS } from '../src/types.ts';
import { PRESETS } from '../src/presets.ts';
import { PRESET_CONTRACTS } from '../src/presetPlate.ts';
import { sanitizePatch } from '../src/lib/sanitizeSettings.ts';
import { RIG_KEYS, SETUP_KEYS, isRoomKey, lookOf, targetLook, evolvedLook } from '../src/lib/lookFade.ts';
import { GLIDES, builtInSequences, loadUserSequences, saveUserSequences } from '../src/lib/sequencer.ts';
import {
  parsePresetFile, serializePreset, parseSequenceFile, serializeSequence, loadUserPresets, saveUserPresets,
  SEQUENCE_FORMAT,
} from '../src/lib/userPresets.ts';
import { readSetListFile, writeSetListFile, SETLIST_FORMAT, loadSetList, saveSetList } from '../src/lib/setList.ts';
import { readLiquidFile, writeLiquidFile } from '../src/lib/liquidFile.ts';
import { parseFile, showsFile, setFile, loadShows, saveShows, BUILT_IN_SETS } from '../src/lib/songShows.ts';
import { fileText } from '../src/lib/strangerFile.ts';
import { BOXES_DEEP, COUNTS, LETTERS_IN_A_FILE, NUMBER_SETTINGS, THE_ROOMS, ends, pastTheDial, pastTheLimit } from './strangerlimits.mjs';
import { song, look, made, stage, sequence, actions } from './strangergood.mjs';

const shelf = new Map();
globalThis.localStorage = { getItem: (k) => shelf.get(k) ?? null, setItem: (k, v) => shelf.set(k, String(v)), removeItem: (k) => shelf.delete(k) };

const BUILT_IN_SEQUENCES = builtInSequences();
let failed = 0, rows = 0;
const check = (name, ok, detail = '') => {
  rows++; if (!ok) failed++;
  console.log(`${ok ? '  ok ' : ' FAIL'}  ${name}${detail ? `  (${detail})` : ''}`);
};
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const isObj = (v) => !!v && typeof v === 'object';
const some = (list, n = 3) => `${list.length}${list.length ? `: ${list.slice(0, n).join(' | ')}` : ''}`;
const room = [...new Set([...RIG_KEYS, ...SETUP_KEYS])];

// The most a file may leave behind. Written again here: see the note at the top.
const SAID_MOST = 300, WARNINGS_MOST = 51;

// ── The kinds of file (their parts, every field filled in, are in strangergood.mjs) ──
/*
  `open` is the reader; `save` what the app writes of what it read; `settings`
  every block of settings in what was read, as [where, block, is it a whole look].
*/
const KINDS = [
  {
    name: 'a look', good: look('user-a', 'A'), open: parsePresetFile, save: serializePreset,
    settings: (o) => [['the look', o.settings]],
  },
  {
    name: 'a sequence', good: { format: SEQUENCE_FORMAT, version: 1, sequence: sequence('seq-one', 'One'), presets: [look('user-b', 'B')] },
    open: parseSequenceFile, save: (o) => serializeSequence(o.sequence, o.presets ?? []),
    settings: (o) => [...o.sequence.stages.map((s) => ['a stage', s.settings]), ...(o.presets ?? []).map((p) => ['a carried look', p.settings])],
  },
  {
    name: 'a set list',
    good: {
      format: SETLIST_FORMAT, version: 1, name: 'Friday', show: { logoRevealKeep: true },
      items: [
        { id: 'i1', saved: 'user-a', name: 'A', fade: 3, song, controls: { glow: 0.4, plateRock: 0.2 }, rides: ['glow', 'dimmer'] },
        { id: 'i2', sequence: 'seq-one', name: 'One' }, { id: 'i3', look: 'classic' },
      ],
      presets: [look('user-a', 'A', { made })], sequences: [sequence('seq-one', 'One', { made })],
    },
    // What both of the app's callers ask a control's name with.
    open: (t) => readSetListFile(t, (k) => k in DEFAULT_SETTINGS), save: (o) => writeSetListFile(o.list, o.presets, o.sequences),
    settings: (o) => [
      ...o.presets.map((p) => ['a carried look', p.settings]),
      ...o.sequences.flatMap((q) => q.stages.map((s) => ['a carried stage', s.settings])),
      ...o.list.items.map((i) => ['a control', i.controls]),
    ],
  },
  {
    name: 'a liquid',
    good: { format: 'chromaglass.liquids', version: 1, liquids: [{ id: 'custom-silk', name: 'Silk', color: '#c8d0e0', description: 'Soft.', drop: { size: 3, amount: 0.5, heat: 0.1 }, behaviour: { polarity: -0.4, weight: 0.2 } }] },
    open: (t) => readLiquidFile(t, []), save: (o) => writeLiquidFile(o.liquids), settings: () => [],
  },
  {
    name: 'a song show',
    good: { kind: 'chromaglass-song-shows', version: 1, shows: [{ id: 'song-1', song, look: { kind: 'preset', id: 'classic', name: 'X' }, actions, notes: 'Loud.' }], looks: [look('user-c', 'C')] },
    open: parseFile,
    save: (o) => showsFile(o.shows, o.looks),
    settings: (o) => [...o.looks.map((p) => ['a carried look', p.settings]), ...o.shows.flatMap((s) => s.actions.filter((a) => a.what.do === 'set').map((a) => ['a set action', { [a.what.key]: a.what.value }]))],
  },
  {
    name: 'an action set', good: { kind: 'chromaglass-action-set', version: 1, set: { id: 'set-x', name: 'Mine', description: 'Why.', actions } },
    // An action set gets a new id each time it is opened, so the id is no part of whether it is the same set.
    open: parseFile, save: (o) => setFile({ ...o.set, id: 'set-x' }),
    settings: (o) => o.set.actions.filter((a) => a.what.do === 'set').map((a) => ['a set action', { [a.what.key]: a.what.value }]),
  },
];
/*
  The other ways in. The set list's reader also takes a look's file, a
  sequence's, a bare list of items and one item on its own, and the liquid's a
  bare list and one liquid. Each is its own branch in the reader, and one that
  took its block as it was written would let a look in unread.
*/
const [, , SETS, LIQUIDS] = KINDS;
for (const [name, like, good] of [
  ['a look opened as a set', SETS, look('user-a', 'A', { made })],
  ['a sequence opened as a set', SETS, KINDS[1].good],
  ['a bare list of a set\'s items', SETS, SETS.good.items], ['one item of a set', SETS, SETS.good.items[0]],
  ['a bare list of liquids', LIQUIDS, LIQUIDS.good.liquids], ['one liquid', LIQUIDS, LIQUIDS.good.liquids[0]],
]) KINDS.push({ ...like, name, good, other: true });

// ── Walking, spoiling and reading back ────────────────────────────────
/** Every place in a value: [path, value], lists by index. */
function* places(v, path = []) {
  yield [path, v];
  if (Array.isArray(v)) for (let i = 0; i < v.length; i++) yield* places(v[i], [...path, i]);
  else if (isObj(v)) for (const k of Object.keys(v)) yield* places(v[k], [...path, k]);
}
/** A place's name in the pattern: every item of a list is the same place, and a control is any control. */
const spot = (path) => path.map((p, i) => (typeof p === 'number' ? '[]' : path[i - 1] === 'controls' ? '*' : p)).join('.');
const typeOf = (v) => (Array.isArray(v) ? 'list' : v === null ? 'null' : typeof v);
/** A number no JSON writer makes, and every JSON reader takes. */
const ENDLESS = '\u0001endless';
const write = (o) => JSON.stringify(o).replaceAll(JSON.stringify(ENDLESS), '1e999').replaceAll(JSON.stringify(`-${ENDLESS}`), '-1e999');
/** `good` with `value` at `path`. */
function spoil(good, path, value) {
  if (!path.length) return value;
  const o = structuredClone(good);
  let at = o;
  for (const p of path.slice(0, -1)) at = at[p];
  at[path[path.length - 1]] = value;
  return o;
}
const CONTROL = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f\u2028\u2029\u202a-\u202e\u2066-\u2069]/;

/** What is wrong with what a reader gave back, as short sentences. */
function wrongs(kind, out) {
  const bad = [];
  for (const [path, v] of places(out)) {
    const at = spot(path);
    const past = pastTheLimit(at, v);
    if (past) bad.push(past);
    else if (typeof v === 'string' && CONTROL.test(v)) bad.push(`${at} holds a control character`);
    if (v === undefined || at === '') continue;
    // The grid is 'auto' or a number, and a cord's layer a number or 'all'.
    if (/\.simResolution$|\.layer$/.test(at)) continue;
    const is = typeOf(v);
    const right = kind.pattern.get(at) ?? (/(^|\.)settings\.[^.]+$/.test(at) ? typeOf(DEFAULT_SETTINGS[path[path.length - 1]]) : undefined);
    if (!right) bad.push(`${at} is not a place in this file`);
    else if (right !== is) bad.push(`${at} is a ${is}, not a ${right}`);
  }
  for (const [where, s] of kind.settings(out)) {
    bad.push(...pastTheDial(where, s));
    let held;
    try { held = s && byKey(sanitizePatch(s)); } catch (e) { held = e.message; }
    if (s && !same(held, byKey(s))) bad.push(`${where}'s settings are not held to range`);
  }
  return bad;
}
const byKey = (o) => Object.fromEntries(Object.entries(o).sort(([a], [b]) => (a < b ? -1 : 1)));

/** Opens a text, and gives what came of it: `out`, or a refusal with what it said and whether a person could read it. */
function open(kind, text) {
  try { return { out: kind.open(text) }; } catch (e) {
    const plain = e instanceof Error && e.constructor === Error && e.message.length > 0 && e.message.length <= SAID_MOST && !CONTROL.test(e.message);
    return { said: String(e?.message), plain, type: e?.constructor?.name };
  }
}
/** What is wrong with a spoilt file's opening: a refusal nobody could read, a bad result, or one that does not open again as itself. */
let refusals = 0;
function verdict(kind, text) {
  const r = open(kind, text);
  if (!r.out) refusals++;
  if (!r.out) return r.plain ? [] : [`${r.type}: ${r.said.slice(0, 80)}${r.said.length > 80 ? '…' : ''}`];
  // A shape so wrong that this check trips over it is one the app trips over too.
  let bad, saved;
  try { bad = wrongs(kind, r.out); if (bad.length) return bad; saved = kind.save(r.out); } catch (e) { return [`what was read cannot be used: ${e.message}`]; }
  const again = open(kind, saved);
  if (!again.out) return [`what was read does not open again: ${again.said.slice(0, 80)}`];
  return kind.save(again.out) === saved ? [] : ['what was read changes when it is saved and opened again'];
}
/** Spoils each of `paths` with each of `values`, and gathers what went wrong, one line per place. */
function trouble(kind, paths, values) {
  const bad = new Map(), before = refusals;
  let tried = 0;
  for (const path of paths) for (const [what, value] of values) {
    tried++;
    const v = verdict(kind, write(spoil(kind.good, path, value)));
    if (v.length && !bad.has(`${spot(path)}`)) bad.set(spot(path), `${spot(path) || 'the file'} ${what} → ${v[0]}`);
  }
  return { tried, bad: [...bad.values()], refused: refusals - before };
}

for (const kind of KINDS) {
  // As text and back: the song and the cord above are used in several places, and spoiling one must not spoil the others.
  kind.good = JSON.parse(write(kind.good));
  const out = kind.open(write(kind.good));
  kind.pattern = new Map([...places(out)].filter(([, v]) => v !== undefined).map(([p, v]) => [spot(p), typeOf(v)]));
  // A reader names the reasons it left things out; the good file gives it none.
  for (const w of ['warnings', 'leftOut', 'replaces']) if (w in out) kind.pattern.set(`${w}.[]`, 'string');
  /*
    The places to spoil, one file each. A look has five hundred settings, each
    held by the same few lines, so only a handful of kinds of setting are spoilt
    one at a time; every setting there is, is spoilt together with the rest in
    one file per wrong value (`allSettings` below), which asks the same question
    in fifty files instead of forty thousand.
  */
  const all = [...places(kind.good)].map(([p]) => p);
  const few = new Set(['glow', 'dimmer', 'viscosity', 'simResolution', 'sceneMappings', 'macroZoom']);
  kind.paths = all.filter((p) => {
    const at = p.lastIndexOf('settings');
    return at < 0 || p.length === at + 1 || few.has(p[at + 1]) || p.includes('stages');
  });
}

// ── The good files are what they were ─────────────────────────────────
console.log('\nA good file');
for (const kind of KINDS) {
  const r = open(kind, write(kind.good));
  const bad = r.out ? wrongs(kind, r.out) : [r.said];
  check(`${kind.name} opens, and nothing about it is wrong by this check's own rules`, bad.length === 0, some(bad));
  if (kind.other) continue;
  const lost = [...places(kind.good)].filter(([p, v]) => !isObj(v) && !/^(format|version|kind)$/.test(p.join('.'))).filter(([p, v]) => {
    let at = JSON.parse(kind.save(r.out));
    for (const k of p) at = at?.[k];
    // The set's own id and an item's id are made new or not written, as they always were.
    return !same(at, v) && !/^(set\.id|items\.\[\]\.id|show\..*|sequence\.builtIn|.*settings\.(simResolution|plateScale|macroMode|macroZoom))$/.test(spot(p));
  }).map(([p]) => spot(p));
  check(`${kind.name} saved again keeps every field it came with`, lost.length === 0, `${lost.length} lost${lost.length ? `: ${lost.slice(0, 4).join(', ')}` : ` of ${kind.pattern.size} places`}`);
}
{
  const bad = PRESETS.filter((p) => {
    const text = serializePreset(parsePresetFile(write({ ...look(`user-${p.id}`, p.name), settings: { ...DEFAULT_SETTINGS, ...p.settings }, contract: PRESET_CONTRACTS?.[p.id] })));
    const o = JSON.parse(text);
    const moved = Object.entries(p.settings).filter(([k, v]) => !same(o.settings[k], v));
    return moved.length || serializePreset(parsePresetFile(text)) !== text;
  }).map((p) => p.id);
  check('every look the app ships, saved as a file, comes back as it was', bad.length === 0, `${bad.length} of ${PRESETS.length} changed${bad.length ? `: ${bad.slice(0, 5).join(', ')}` : ''}`);
  const seqs = BUILT_IN_SEQUENCES.filter((s) => {
    const copy = { ...s, id: `seq-${s.id}`, builtIn: false };
    const a = parseSequenceFile(serializeSequence(copy, [])).sequence;
    const b = readSetListFile(writeSetListFile({ name: 'x', items: [{ id: '1', kind: 'sequence', ref: copy.id }] }, [], [copy]), () => true).sequences[0];
    return s.stages.some((st, i) => [a, b].some((q) => ['name', 'seconds', 'presetId', 'settings', 'paletteSize', 'paletteLead', 'macro', 'transition', ...(st.advance ? ['advance'] : []), 'advanceSection', 'pace'].some((k) => !same(isObj(st[k]) ? byKey(st[k]) : st[k], isObj(q.stages[i][k]) ? byKey(q.stages[i][k]) : q.stages[i][k]))));
  }).map((s) => s.id);
  check('every sequence the app ships, copied and saved as a file or in a set, comes back as it was', seqs.length === 0, `${seqs.length} of ${BUILT_IN_SEQUENCES.length} changed${seqs.length ? `: ${seqs.join(', ')}` : ''}`);
  const sets = BUILT_IN_SETS.filter((s) => !same(parseFile(setFile(s)).set.actions, s.actions)).map((s) => s.id);
  check('every action set the app ships comes back as it was', sets.length === 0, `${sets.length} of ${BUILT_IN_SETS.length} changed`);
}
{
  // The owner's own shelf goes through some of the same readers: a shelf bigger than any file may be must still open.
  const many = Array.from({ length: 2500 }, (_, i) => ({ id: `song-${i}`, song: { title: `T${i}`, artist: 'B' }, look: { kind: 'preset', id: 'classic' }, actions: [{ id: 'a', when: { at: 'start' }, what: { do: 'set', key: 'dimmer', value: 0.5, over: 1 } }] }));
  saveShows(many);
  const back = loadShows();
  check('the owner\'s own songs, more than a file may hold and one dimming the room, open from the shelf', back.length === 2500 && back[0].actions.length === 1, `${back.length} songs, ${back[0]?.actions.length} action each`);
  saveUserPresets([parsePresetFile(write(look('user-a', 'A')))]); saveUserSequences([sequence('seq-one', 'One')]);
  const l = readSetListFile(write(KINDS[2].good), () => true).list; saveSetList(l);
  check('a look, a sequence and a set kept on the shelf come back', loadUserPresets().length === 1 && loadUserSequences().length === 1 && same(loadSetList(), l));
}

/** Every setting the app has, all given `value`, in each place a file can carry settings: [where, kind, the file]. */
const allSettings = (value) => {
  const every = Object.fromEntries(Object.keys(DEFAULT_SETTINGS).map((k) => [k, value]));
  const [LOOK, SEQ, SET, , SONGS] = KINDS;
  // One song takes five hundred steps, and the app will have more settings than that one day: two hundred to a song.
  const steps = Object.keys(every).map((key, i) => ({ id: `a${i}`, when: { at: 'start' }, what: { do: 'set', key, value, over: 1 } }));
  const songs = Array.from({ length: Math.ceil(steps.length / 200) }, (_, i) => ({ ...SONGS.good.shows[0], id: `song-${i}`, actions: steps.slice(i * 200, i * 200 + 200) }));
  return [
    ['a look', LOOK, spoil(LOOK.good, ['settings'], every)],
    ['a stage', SEQ, spoil(SEQ.good, ['sequence', 'stages', 0, 'settings'], every)],
    ['a look carried in a sequence', SEQ, spoil(SEQ.good, ['presets', 0, 'settings'], every)],
    ['a stage carried in a set', SET, spoil(SET.good, ['sequences', 0, 'stages', 0, 'settings'], every)],
    ['a look carried in a set', SET, spoil(SET.good, ['presets', 0, 'settings'], every)],
    ['a set item\'s controls', SET, spoil(SET.good, ['items', 0, 'controls'], every)],
    ['a song\'s set actions', SONGS, spoil(SONGS.good, ['shows'], songs)],
    ['a look opened as a set', KINDS.find((k) => k.name === 'a look opened as a set'), spoil(LOOK.good, ['settings'], every)],
  ];
};
/** One row a place: every setting there given each of `values`, and the names of what got past. */
function everySetting(title, values) {
  const past = new Map();
  for (const [what, value] of values) for (const [where, kind, file] of allSettings(value)) {
    if (!past.has(where)) past.set(where, new Set());
    const before = refusals;
    for (const v of verdict(kind, write(file))) past.get(where).add(`${what} → ${v}`);
    // A file refused whole has shown nothing about its settings: a wrong setting is left out or held, never a reason to refuse the look.
    if (refusals > before) past.get(where).add(`${what} → the whole file is refused`);
  }
  for (const [where, bad] of past) check(`${where}: ${title}`, bad.size === 0, `${Object.keys(DEFAULT_SETTINGS).length} settings, ${values.length} values, got past ${some([...bad])}`);
}

// ── Numbers ───────────────────────────────────────────────────────────
console.log('\nNumbers no dial goes to');
const HUGE = [['1e308', 1e308], ['-1e308', -1e308], ['without end', ENDLESS], ['below without end', `-${ENDLESS}`]];
for (const kind of KINDS) {
  const numbers = [...places(kind.good)].filter(([p, v]) => typeof v === 'number' && kind.paths.some((q) => same(p, q))).map(([p]) => p);
  const { tried, bad, refused } = trouble(kind, numbers, HUGE);
  check(`${kind.name}: every number held to its range or left out, and the rest of the file kept`, bad.length === 0 && refused === 0, `${numbers.length} numbers, ${tried} files, ${refused} refused, bad ${some(bad)}`);
}
{
  // Held, and not left out: a number past a dial's end is somebody asking for all of it.
  const at = (v) => parsePresetFile(write(look('user-a', 'A', { settings: { ...DEFAULT_SETTINGS, plateScale: 'macro', ...Object.fromEntries(NUMBER_SETTINGS.map((k) => [k, v])) } }))).settings;
  const [low, high] = [at(-1e308), at(1e308)];
  const none = NUMBER_SETTINGS.filter((k) => !ends(k));
  check('every setting that is a number has two ends', NUMBER_SETTINGS.length > 200 && none.length === 0, `${NUMBER_SETTINGS.length} settings, ${some(none)} without`);
  // The closeup's zoom is read into its scale's own 1 to 2.
  const off = NUMBER_SETTINGS.filter((k) => ends(k) && k !== 'macroZoom').filter((k) => { const [lo, hi] = ends(k), near = (hi - lo) / 20; return Math.abs(low[k] - lo) > near || Math.abs(high[k] - hi) > near; });
  check('and a look that asks for more than all of it lands on the end', off.length === 0, `${NUMBER_SETTINGS.length} settings, ${some(off)} elsewhere`);
}
everySetting('no setting past its range', HUGE);

// ── The room ──────────────────────────────────────────────────────────
console.log('\nThe room is not the file\'s to set');
{
  const now = { ...DEFAULT_SETTINGS };
  const strays = THE_ROOMS.filter((k) => !isRoomKey(k) || !(k in DEFAULT_SETTINGS));
  check('the app still counts as the room\'s what the room cannot do without', strays.length === 0, `${THE_ROOMS.length} asked, ${some(strays)} not`);
  /** Another value this setting really takes, so that a key left out is left out for whose it is and not for what it says. */
  const other = (k) => {
    const d = DEFAULT_SETTINGS[k];
    if (typeof d === 'boolean') return !d;
    const tries = typeof d === 'number' ? [d + 1, d - 1, d / 2, d + 0.25, d - 0.25, 0, 1, 2] : k === 'simResolution' ? [512] : ['#123456', 'multiply', 'screen', 'add', 'never', 'keep', 'evolve', 'change', 'a'];
    return tries.find((v) => { const s = sanitizePatch({ [k]: v })[k]; return s !== undefined && !same(s, d); });
  };
  const moving = room.map((k) => [k, other(k)]).filter(([, v]) => v !== undefined);
  check('this check has another value for nearly every setting of the room', moving.length >= room.length - 4, `${moving.length} of ${room.length}; none for ${room.filter((k) => other(k) === undefined).join(', ') || 'nothing'}`);
  const patch = Object.fromEntries(moving);
  const movedIn = (after) => room.filter((k) => !same(after[k], now[k]));
  const all = (what, after, allowed = []) => {
    const m = movedIn(after).filter((k) => !allowed.includes(k));
    check(what, m.length === 0, `${m.length} of ${moving.length} moved${m.length ? `: ${m.slice(0, 5).join(', ')}` : ''}`);
  };
  const p = parsePresetFile(write(look('user-a', 'A', { settings: { ...DEFAULT_SETTINGS, ...patch } })));
  all('a look, laid by a press', targetLook(now, p.settings));
  all('a look, laid by a new song', evolvedLook(now, p.settings));
  /*
    What the Sequences panel itself puts on a stage is the show's: Pacing and
    Follow the song are the room's for a look, and a stage's own dials there.
  */
  const offered = GLIDES.map(([k]) => k).filter((k) => room.includes(k));
  const played = (seq, looks) => {
    let s = now;
    for (const st of seq.stages) { const l = looks.find((x) => x.id === st.presetId); s = { ...s, ...(l ? lookOf(l.settings) : {}), ...(st.settings ?? {}) }; }
    return s;
  };
  const seqFile = parseSequenceFile(write(spoil(KINDS[1].good, ['sequence', 'stages', 0, 'settings'], patch)));
  all(`a sequence, played (its own dials ${offered.join(' and ')} aside)`, played(seqFile.sequence, seqFile.presets), offered);
  check('a stage keeps the dials the panel gives it', offered.length > 0 && offered.every((k) => same(seqFile.sequence.stages[0].settings?.[k], patch[k])), offered.map((k) => `${k} ${seqFile.sequence.stages[0].settings?.[k]}`).join(', '));
  let set = spoil(KINDS[2].good, ['sequences', 0, 'stages', 0, 'settings'], patch);
  set = spoil(set, ['presets', 0, 'settings'], { ...DEFAULT_SETTINGS, ...patch });
  set = spoil(set, ['items', 0, 'controls'], { ...Object.fromEntries(moving.filter(([, v]) => typeof v === 'number')), glow: 0.4 });
  const read = readSetListFile(write(set), (k) => k in DEFAULT_SETTINGS);
  all('a set list\'s sequence, played', played(read.sequences[0], read.presets), offered);
  all('a set list\'s look and its controls, laid', { ...targetLook(now, read.presets[0].settings), ...read.list.items[0].controls });
  check('and the control beside them, a look\'s own, stays', same(read.list.items[0].controls, { glow: 0.4 }), `${Object.keys(read.list.items[0].controls ?? {}).length} controls`);
  check('the set says which controls it left alone', read.warnings.length > 1 && read.warnings.length <= WARNINGS_MOST, `${read.warnings.length} lines`);
  const asSet = readSetListFile(write({ ...KINDS[1].good, sequence: { ...KINDS[1].good.sequence, stages: [stage(1, { settings: patch })] } }), (k) => k in DEFAULT_SETTINGS);
  all('a sequence file opened as a set, played', played(asSet.sequences[0], asSet.presets), offered);
  const show = parseFile(write(spoil(KINDS[4].good, ['shows', 0, 'actions'], moving.filter(([, v]) => typeof v === 'number').map(([k, v], i) => ({ id: `a${i}`, when: { at: 'start' }, what: { do: 'set', key: k, value: v, over: 0 } })))));
  const asPlayed = (list) => list.reduce((s, a) => (a.what.do === 'set' ? { ...s, [a.what.key]: a.what.value } : s), now);
  all('a song show, played', asPlayed(show.shows[0].actions));
  check('and it says that it left some of the show out', (show.leftOut ?? []).length > 0, (show.leftOut ?? ['nothing said'])[0]);
  const aset = parseFile(write(spoil(KINDS[5].good, ['set', 'actions', 6, 'what'], { do: 'set', key: 'dimmer', value: 0, over: 0 })));
  all('an action set, played', asPlayed(aset.set.actions));
  const said = readSetListFile(write(spoil(KINDS[2].good, ['show'], { ...patch, logoRevealKeep: true })), (k) => k in DEFAULT_SETTINGS);
  check('a set\'s show block moves Logo keep and nothing else', same(said.show, { logoRevealKeep: true }), JSON.stringify(said.show));
}

// ── Text ──────────────────────────────────────────────────────────────
console.log('\nText without an end, and text that is not text');
{
  const LONG = [['two hundred thousand letters', 'x'.repeat(200_000)], ['control characters', `a\u0000b\u001b[31mc\u202egnp.exe\u2066\u2028`]];
  // An id is kept or made new by how it begins, so each beginning is tried long as well.
  const ids = [['a long id', `user-${'x'.repeat(100_000)}`], ['a long id', `seq-${'x'.repeat(100_000)}`], ['a long id', `custom-${'x'.repeat(100_000)}`]];
  for (const kind of KINDS) {
    const texts = [...places(kind.good)].filter(([p, v]) => typeof v === 'string' && kind.paths.some((q) => same(p, q))).map(([p]) => p);
    const { tried, bad } = trouble(kind, texts, [...LONG, ...ids]);
    check(`${kind.name}: no text comes through without an end or with control characters`, bad.length === 0, `${texts.length} texts, ${tried} files, bad ${some(bad)}`);
  }
  everySetting('no text without an end in any setting', [['ten thousand letters', 'x'.repeat(10_000)], LONG[1]]);
  const name = '<img src=x onerror=alert(1)> & <b>Friday</b> “ü” 日本 👩‍🎤';
  const got = [
    parsePresetFile(write(look('user-a', name))).name, parseSequenceFile(write(spoil(KINDS[1].good, ['sequence', 'name'], name))).sequence.name,
    readSetListFile(write(spoil(KINDS[2].good, ['name'], name)), () => true).list.name, parseFile(write(spoil(KINDS[4].good, ['shows', 0, 'song', 'title'], name))).shows[0].song.title,
  ];
  check('markup in a name is a name: kept letter for letter', got.every((n) => n === name), `${got.filter((n) => n === name).length} of ${got.length}`);
  const star = `${'x'.repeat(39)}🎤 and more`;
  const liquid = readLiquidFile(write(spoil(KINDS[3].good, ['liquids', 0, 'name'], star)), []).liquids[0].name;
  check('a liquid\'s name cut at 40 breaks no letter in half', star.startsWith(liquid) && liquid.length >= 39 && liquid.length <= 41 && liquid.isWellFormed(), `${liquid.length} letters, ends ${JSON.stringify(liquid.slice(-2))}`);
  const lines = 'One.\n\n\tTwo.';
  check('a description and a note keep their lines', parsePresetFile(write(look('user-a', 'A', { description: lines }))).description === lines && parseFile(write(spoil(KINDS[4].good, ['shows', 0, 'notes'], lines))).shows[0].notes === lines);
  const files = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(join(dir, e.name)) : /\.tsx?$/.test(e.name) ? [join(dir, e.name)] : []));
  const src = files('src').map((f) => [f, readFileSync(f, 'utf8')]);
  const raw = src.filter(([, t]) => /dangerouslySetInnerHTML|\.(inner|outer)HTML\s*\+?=|insertAdjacentHTML|document\.write\(|\beval\(|new Function\(/.test(t)).map(([f]) => f);
  check('nothing in the app draws text as markup or runs it', src.length > 300 && raw.length === 0, `${src.length} files, ${some(raw)}`);
  /*
    A file's text is read in one place, which asks its size first. The other
    three read files this item does not cover (a lens, a MIDI map and the
    owner's own backup, PLAN 61b-6), and are named so that a new one is not.
  */
  const doors = ['src/hooks/useUserPresets.ts', 'src/app/useSetActions.ts', 'src/components/SongsPanel.tsx', 'src/components/LiquidDesigner.tsx'];
  const elsewhere = ['src/lib/strangerFile.ts', 'src/components/LensDesigner.tsx', 'src/hooks/useMidi.ts', 'src/lib/showKit.ts'];
  const past = [...doors.filter((f) => !/await fileText\(|fileText\(file\)/.test(readFileSync(f, 'utf8'))),
    ...src.filter(([f, t]) => /\b(f|file|files\[\d\])\.text\(\)|readAsText\(/.test(t) && !elsewhere.includes(f)).map(([f]) => f)];
  check('every door asks a file\'s size before it reads it', past.length === 0, `${doors.length} doors, ${some(past)}`);
}

// ── What nobody wrote ─────────────────────────────────────────────────
console.log('\nKeys nobody wrote, and the wrong thing in every place');
for (const kind of KINDS) {
  const homes = [...places(kind.good)].filter(([p, v]) => isObj(v) && !Array.isArray(v) && p[p.length - 1] !== 'audioMappings').map(([p]) => p);
  const bad = [];
  for (const p of homes) for (const key of ['junk', '__proto__', 'constructor', 'toString']) {
    // Written as text: an object literal would take `__proto__` for its own.
    const text = write(spoil(kind.good, [...p, '\u0001key'], { junk: { deep: 1 } })).replace(JSON.stringify('\u0001key'), JSON.stringify(key));
    const v = verdict(kind, text);
    if (v.length) { bad.push(`${spot(p) || 'the file'} + ${key} → ${v[0]}`); break; }
  }
  check(`${kind.name}: a key it does not know, anywhere, is gone`, bad.length === 0 && {}.junk === undefined, `${homes.length} places, bad ${some(bad)}`);
}
const WRONG = [
  ['null', null], ['true', true], ['5', 5], ['text', 'x'], ['no text', ''], ['a list', []], ['a list of lists', [[], null, 5, 'x', {}]], ['an empty block', {}],
  // A block no `Number()` or `String()` can read: each throws on it, with words about primitives.
  ['a block that cannot be read', { toString: 1, valueOf: 1 }], ['a list of them', [{ toString: 1, valueOf: 1 }]], ['a list that says it is longer', { length: 1e9 }],
];
for (const kind of KINDS) {
  const { tried, bad } = trouble(kind, kind.paths, WRONG);
  check(`${kind.name}: anything in any place is a plain refusal or a good file`, bad.length === 0, `${kind.paths.length} places, ${tried} files, bad ${some(bad)}`);
}
everySetting('the wrong thing in every setting at once', WRONG);

// ── Too much ──────────────────────────────────────────────────────────
console.log('\nToo much of it');
{
  const n = 100_000;
  const lists = {
    'a look': [['settings.sceneMappings', ['settings', 'sceneMappings'], { feature: 'motion', setting: 'glow', depth: 1 }], ['contract', ['contract'], 1], ['injectStyles', ['injectStyles'], 'drop'], ['liquids', ['liquids'], 'oil']],
    'a sequence': [['stages', ['sequence', 'stages'], { id: 'a', name: 'b', seconds: 1 }], ['looks', ['presets'], {}], ['moments', ['sequence', 'stages', 0, 'pace', 'moments'], 'pour']],
    'a set list': [['items', ['items'], { look: 'classic' }], ['bad items', ['items'], 5], ['looks', ['presets'], {}], ['sequences', ['sequences'], {}], ['stages', ['sequences', 0, 'stages'], {}], ['rides', ['items', 0, 'rides'], 'glow'], ['no rides', ['items', 0, 'rides'], 'nope']],
    'a liquid': [['liquids', ['liquids'], { name: 'x' }]],
    'a song show': [['shows', ['shows'], KINDS[4].good.shows[0]], ['actions', ['shows', 0, 'actions'], actions[0]], ['looks', ['looks'], {}]],
    'an action set': [['actions', ['set', 'actions'], actions[0]]],
  };
  /** The most of anything a file may leave: the longest list in what came back. */
  const longest = (o) => Math.max(0, ...[...places(o)].filter(([, v]) => Array.isArray(v)).map(([, v]) => v.length));
  for (const kind of KINDS) for (const [what, path, item] of lists[kind.name] ?? []) {
    const t0 = performance.now();
    const r = open(kind, write(spoil(kind.good, path, Array(what === 'shows' ? 5000 : n).fill(item))));
    const ms = Math.round(performance.now() - t0);
    const most = r.out ? longest(r.out) : 0;
    check(`${kind.name} with far too many ${what}: refused in plain words, or held to a few`, r.out ? most <= 200 : r.plain, `${r.out ? `longest list ${most}` : `“${r.said.slice(0, 90)}”`}, ${ms} ms`);
  }
  // The limit itself, from both sides: one hundred thousand is refused by a limit of ninety-nine thousand too.
  for (const [name, what, path, most] of COUNTS) {
    const kind = KINDS.find((k) => k.name === name);
    let item = kind.good;
    for (const p of path) item = item[p];
    const of = (count) => open(kind, write(spoil(kind.good, path, Array(count).fill(item[0]))));
    const [full, over] = [of(most), of(most + 1)];
    check(`${name} opens with ${most} ${what}, and not with one more`, !!full.out && !over.out && over.plain, full.out ? over.said ?? 'one more opened' : full.said);
  }
  {
    const body = write(KINDS[0].good), padded = (letters) => open(KINDS[0], body + ' '.repeat(letters - body.length));
    check(`a file of ${LETTERS_IN_A_FILE.toLocaleString('en-US')} letters opens, and not one letter longer`, !!padded(LETTERS_IN_A_FILE).out && !padded(LETTERS_IN_A_FILE + 1).out);
    const boxes = (deep) => open(KINDS[0], `${body.slice(0, -1)},"extra":${'['.repeat(deep)}${']'.repeat(deep)}}`);
    check(`boxes ${BOXES_DEEP} deep inside the file open, and not one deeper`, !!boxes(BOXES_DEEP).out && !boxes(BOXES_DEEP + 1).out);
  }
  const junk = Object.fromEntries(Array.from({ length: n }, (_, i) => [`${'k'.repeat(100)}${i}`, 1]));
  for (const [what, kind, path] of [['controls', KINDS[2], ['items', 0, 'controls']], ['show switches', KINDS[2], ['show']], ['behaviours', KINDS[3], ['liquids', 0, 'behaviour']], ['stage settings', KINDS[1], ['sequence', 'stages', 0, 'settings']]]) {
    const r = open(kind, write(spoil(kind.good, path, junk)));
    const w = r.out?.warnings ?? [];
    check(`${kind.name} with a hundred thousand made-up ${what} says so in a few short lines`, r.out ? w.length <= WARNINGS_MOST && w.every((l) => l.length <= SAID_MOST) : r.plain, r.out ? `${w.length} lines, longest ${Math.max(0, ...w.map((l) => l.length))}` : r.said);
  }
  const long = open(KINDS[2], write(spoil(KINDS[2].good, ['items', 0, 'controls'], { ['k'.repeat(100_000)]: 1 })));
  check('a made-up control with a name of a hundred thousand letters is said in a short line', long.out ? long.out.warnings.every((l) => l.length <= SAID_MOST) : long.plain, `${long.out?.warnings[0]?.length ?? 0} letters`);
  // The other ways in go through the same door as their own kind, and a bare list has no key to hide a box in.
  for (const kind of KINDS.filter((k) => !k.other)) {
    const body = write(kind.good);
    const deep = ['['.repeat(n) + ']'.repeat(n), '{"a":'.repeat(n) + '1' + '}'.repeat(n)];
    const texts = [...deep, ...deep.map((d) => `${body.slice(0, -1)},"extra":${d}}`), ...deep.map((d) => body.replace(/"(description|notes)":"[^"]*"/, (_, k) => `"${k}":${d}`))];
    const bad = texts.map((t) => open(kind, t)).filter((r) => r.out || !r.plain || !/deep/.test(r.said)).map((r) => (r.out ? 'opened' : `${r.type}: ${r.said.slice(0, 50)}`));
    check(`${kind.name} with a hundred thousand boxes in boxes is refused for that`, bad.length === 0, `${texts.length} files, bad ${some(bad)}`);
    const big = open(kind, body + ' '.repeat(20_000_000));
    check(`${kind.name} of twenty million letters is refused for its size`, !big.out && big.plain && /big|large/.test(big.said), big.said ?? 'opened');
    const words = ['', 'x', '{', 'null', '5', '"x"', '[]', '{}', '[null]', `<html>${'x'.repeat(5000)}`].map((t) => open(kind, t)).filter((r) => r.out || !r.plain);
    check(`${kind.name} that is not one at all is refused in plain words`, words.length === 0, some(words.map((r) => (r.out ? 'opened' : r.type))));
  }
  let read = false;
  const huge = { name: 'x.json', size: 3_000_000_000, text: () => { read = true; return Promise.resolve('{}'); } };
  const said = await fileText(huge).then(() => null, (e) => e);
  check('a three gigabyte file is refused before a byte of it is read', !read && said?.constructor === Error && /big|large/.test(said.message), said?.message ?? 'read');
  check('and a small one is read', await fileText({ name: 'x', size: 2, text: () => Promise.resolve('{}') }).catch(() => null) === '{}');
}

// ── Names already taken ───────────────────────────────────────────────
console.log('\nA file cannot take the place of what the app ships');
{
  const builtIn = BUILT_IN_SEQUENCES[0].id;
  const f = structuredClone(KINDS[2].good);
  f.presets[0].id = 'classic'; f.sequences[0].id = builtIn; f.sequences[0].stages[0].presetId = 'classic'; f.sequences[0].stages[1].presetId = 'galaxy';
  f.items = [{ saved: 'classic', name: 'A' }, { sequence: builtIn, name: 'One' }, { look: 'classic' }];
  const r = readSetListFile(write(f), () => true);
  const [p, q] = [r.presets[0].id, r.sequences[0].id];
  check('a look and a sequence that call themselves by the app\'s own names get names of their own', p.startsWith('user-') && q.startsWith('seq-'), `${p}, ${q}`);
  check('and the set still plays them, and the app\'s own look where it asked for that', same(r.list.items.map((i) => [i.kind, i.ref]), [['saved', p], ['sequence', q], ['look', 'classic']]), JSON.stringify(r.list.items.map((i) => i.ref)));
  check('and so does the sequence in it', same(r.sequences[0].stages.map((s) => s.presetId), [p, 'galaxy']), JSON.stringify(r.sequences[0].stages.map((s) => s.presetId)));
  // The same by a sequence's own file and a song show's, with two looks of one name read in the same millisecond.
  const twins = [look('classic', 'Twin'), look('galaxy', 'Twin')];
  const s1 = parseSequenceFile(write({ ...KINDS[1].good, presets: twins, sequence: { ...KINDS[1].good.sequence, id: builtIn, stages: [stage(1, { presetId: 'classic' }), stage(2, { presetId: 'galaxy' })] } }));
  const ids = s1.presets.map((x) => x.id);
  check('two looks of one name get two ids, and the sequence\'s own file plays each', new Set(ids).size === 2 && ids.every((x) => x.startsWith('user-')) && same(s1.sequence.stages.map((x) => x.presetId), ids) && s1.sequence.id.startsWith('seq-'), JSON.stringify([ids, s1.sequence.id]));
  const saved = (id) => ({ kind: 'saved', id, name: 'Twin' });
  const s2 = parseFile(write({ ...KINDS[4].good, looks: twins, shows: [{ id: 'song-1', song, look: saved('classic'), actions: [{ id: 'a', when: { at: 'start' }, what: { do: 'look', look: saved('galaxy'), fade: 1 } }, { id: 'b', when: { at: 'start' }, what: { do: 'look', look: { kind: 'preset', id: 'classic' }, fade: 1 } }] }] }));
  const plays = [s2.shows[0].look.id, ...s2.shows[0].actions.map((a) => a.what.look.id)];
  check('and a song show plays each, and the app\'s own where it asked for that', new Set(plays).size === 3 && same(plays, [...s2.looks.map((x) => x.id), 'classic']), JSON.stringify(plays));
}

console.log(`\n${failed ? `${failed} of ${rows} failed` : `all ${rows} passed`}`);
process.exit(failed ? 1 : 0);

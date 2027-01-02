/**
 * The files `npm run filecheck` asks about, each with what the app did with it
 * (PLAN 61b-2): one good file of each kind, spoilt in one place at a time, and
 * every setting there is spoilt at once. Nothing here says what a file may
 * hold. The app says it, by what it keeps (scripts/filekeeps.mjs), but for the
 * lock and the `made` block, which it is still getting (61b-3).
 */
import * as TYPES from '../src/types.ts';
import { AREA_TARGETS, CORD_MASTERS } from '../src/lib/areaCords.ts';
import { VALID_CUT_KINDS } from '../src/lib/cutGels.ts';
import { LENS_TYPE_IDS } from '../src/lib/lensUi.ts';
import { VALID_MOIRE_SHEETS } from '../src/lib/moire.ts';
import { PACE_MOMENTS } from '../src/lib/scenePacing.ts';
import { SETTING_TRAVEL } from '../src/lib/sceneMap.ts';
import { VALID_SLIT_SHAPES } from '../src/lib/slitScan.ts';
import { KINDS, WORKED_OUT, ask, at, get, isObj, lost, places, put, write } from './filekeeps.mjs';
import { BOXES_DEEP, COUNTS, LETTERS_IN_A_FILE } from './strangerlimits.mjs';

/*
  A case is one file and what the app did with it. `where` is the one place that
  was spoilt; a case with `exactly` spoils many at once (every setting of a
  look) and is held to the whole list of places.
*/
export const cases = [];
/** Where a number stops, as the app moved one from far outside: `kind path` to [low, high]. */
export const ends = new Map();
/** How long a text may be, as the app cut one of five thousand letters. */
export const lengths = new Map();
const FAR = 1e9, LONG = 'x'.repeat(5000);
const { DEFAULT_SETTINGS } = TYPES;

/** Every word a field with a list of them takes, by hand: a page made from the app's list and checked by it would agree with anything. */
export const WORDS = {
  advance: 'time section hold', section: 'intro verse chorus bridge drop outro any', at: 'start time section kick before-end last-beat',
  do: 'look drain clear seed burst dyes title signoff zoom kaleidoscope blackout logo lights-up set pour', kind: 'preset saved', mode: 'follow gate',
  moments: PACE_MOMENTS.join(' '), role: TYPES.MUSIC_ROLES.join(' '),
};
/**
 * Every word any field takes, in one heap. Which field takes which is asked of
 * the app, field by field, so a list here that is short leaves a word unasked
 * and never asks a wrong one.
 */
const HEAP = [...new Set([...Object.values(WORDS).flatMap((l) => l.split(' ')), ...VALID_CUT_KINDS, ...VALID_MOIRE_SHEETS, ...VALID_SLIT_SHAPES, ...LENS_TYPE_IDS,
  ...Object.values(TYPES).filter((v) => Array.isArray(v) && v.every((w) => typeof w === 'string')).flat(), ...TYPES.DEFAULT_LIQUID_TYPES.map((l) => l.id),
  ...AREA_TARGETS.map((t) => t.key), ...CORD_MASTERS.map((m) => m.key), ...Object.keys(SETTING_TRAVEL)])];
export const EVERY_WORD = new Set(HEAP);
const taken = new Map();
/** The words of the heap a place takes with nothing lost, asked once for each kind of place there is. */
function wordsAt(kind, path) {
  // A cord on an area takes the area's acts, and one on none takes the dials.
  const place = `${path.filter((k) => typeof k === 'string').slice(-2).join('.')} ${get(kind.good, path.slice(0, -1)).area !== undefined}`;
  const first = !taken.has(place);
  if (first) taken.set(place, HEAP.filter((w) => { const v = put(kind.good, path, w), { kept } = ask(kind, write(v)); return kept && !lost(v, kept).length; }));
  return [taken.get(place), first];
}

function add(kind, what, value, more) {
  const text = write(value), { kept } = ask(kind, text);
  const places = kept ? lost(value, kept) : [];
  const c = { kind, what, text, opens: !!kept, places: places.map(at), wrong: !kept || places.length > 0, ...more };
  cases.push(c);
  return { ...c, kept };
}
const spoil = (kind, path, what, value, more = {}) => add(kind, `${at(path)} ${what}`, put(kind.good, path, value), { where: path, ...more });

for (const kind of KINDS) {
  add(kind, 'the good file', kind.good, { good: true });
  for (const [path, v] of places(kind.good)) {
    const key = path[path.length - 1];
    if (key === 'version' || (key === 'builtIn' && path.length)) continue;
    if (typeof key === 'string') spoil(kind, path, 'left out', undefined, { gone: true });
    if (typeof v === 'number') {
      const low = spoil(kind, path, 'far below', -FAR, { far: true }), high = spoil(kind, path, 'far above', FAR, { far: true });
      const [lo, hi] = [low, high].map((c) => (c.opens ? get(c.kept, path) : undefined));
      const two = typeof lo === 'number' && typeof hi === 'number' && lo < hi && lo > -FAR && hi < FAR;
      if (two) {
        ends.set(`${kind.id} ${at(path)}`, [lo, hi]);
        spoil(kind, path, 'at its low end', lo); spoil(kind, path, 'at its high end', hi);
        spoil(kind, path, 'just past its low end', lo - (hi - lo) / 100, { far: true }); spoil(kind, path, 'just past its high end', hi + (hi - lo) / 100, { far: true });
      }
      spoil(kind, path, 'between two steps', two ? lo + (hi - lo) * 0.3137 : v + 0.3137, { step: true });
      for (const [what, bad] of [['as text', String(v)], ['endless', Infinity], ['true', true], ['a list', []]]) spoil(kind, path, what, bad);
    } else if (typeof v === 'string') {
      const cut = spoil(kind, path, 'five thousand letters', LONG);
      const kept = cut.opens ? get(cut.kept, path) : undefined;
      if (typeof kept === 'string' && kept.length > 5 && LONG.startsWith(kept)) { lengths.set(`${kind.id} ${at(path)}`, kept.length); cases[cases.length - 1].most = kept.length; }
      for (const [what, bad] of [['with a letter no screen shows', 'a\u0000b'], ['a number', 3], ['true', true], ['a list', []], ['a block', {}]]) spoil(kind, path, what, bad);
      // A word it does not know is asked about only where the app has a list of them: an id of nothing is kept, and may be somebody's.
      if (ask(kind, write(put(kind.good, path, 'nope'))).kept === null || lost(put(kind.good, path, 'nope'), ask(kind, write(put(kind.good, path, 'nope'))).kept).length) {
        const [words, first] = wordsAt(kind, path);
        spoil(kind, path, 'a word it does not know', 'nope', { words: { [at(path)]: words } });
        if (first) for (const w of words) spoil(kind, path, `the word ${w}`, w);
      }
    } else if (typeof v === 'boolean') for (const [what, bad] of [['1', 1], ['yes', 'yes'], ['a list', []]]) spoil(kind, path, what, bad);
    else if (Array.isArray(v)) for (const [what, bad] of [['a block', {}], ['text', 'x'], ['a number', 5]]) spoil(kind, path, what, bad);
    else {
      for (const [what, bad] of [['a list', []], ['text', 'x'], ['a number', 5]]) spoil(kind, path, what, bad);
      // `constructor` is found in any table looked up without care, and then it is no unknown word.
      for (const junk of ['junk', 'constructor']) spoil(kind, [...path, junk], 'nobody knows', 1);
    }
  }
  spoil(kind, ['junk'], 'nobody knows', 1);
}

/*
  Every setting there is, in the three places a file has them: a look, a stage,
  and the controls of a set's item. One file says one kind of thing about all of
  them, and the answer is the whole list of the ones the app did not keep, which
  is where the room's settings are found out: a stage may not carry them.
*/
const EVERY = Object.entries(DEFAULT_SETTINGS).filter(([k, v]) => !WORKED_OUT.has(k) && !isObj(v));
const asks = {
  'as they come': (v) => v,
  'a number far below': (v) => (typeof v === 'number' ? -FAR : undefined), 'a number far above': (v) => (typeof v === 'number' ? FAR : undefined),
  'a number as text': (v) => (typeof v === 'number' ? String(v) : undefined), 'a number endless': (v) => (typeof v === 'number' ? Infinity : undefined),
  'a switch as 1': (v) => (typeof v === 'boolean' ? 1 : undefined), 'a word as a number': (v) => (typeof v === 'string' ? 3 : undefined),
  'a word of five thousand letters': (v) => (typeof v === 'string' ? LONG : undefined),
};
const blockOf = (say) => Object.fromEntries(EVERY.map(([k, v]) => [k, say(v, k)]).filter(([, v]) => v !== undefined));
export const settingEnds = new Map();
/** The words each setting takes that has a list of them, asked of the app. */
export const settingWords = new Map();
{
  // Every setting given the same word at once, so the app is asked once a word and not once a word and setting.
  const texts = EVERY.filter(([, v]) => typeof v === 'string').map(([k]) => k);
  const takers = (w) => { const { kept } = ask(KINDS[0], write(put(KINDS[0].good, ['settings'], Object.fromEntries(texts.map((k) => [k, w]))))); return texts.filter((k) => kept?.settings?.[k] === w); };
  const anything = new Set(takers('nope'));
  for (const w of HEAP) for (const k of takers(w)) if (!anything.has(k)) settingWords.set(k, [...(settingWords.get(k) ?? []), w]);
}
/** Settings this place takes and leaves room for: a stage may not carry the room's. */
const fitting = (kind, path, block) => { const { kept } = ask(kind, write(put(kind.good, path, block))), left = get(kept, path) ?? {}; return Object.fromEntries(Object.entries(block).filter(([k]) => Object.hasOwn(left, k))); };
for (const [id, path] of [['look', ['settings']], ['sequence', ['sequence', 'stages', 0, 'settings']], ['setlist', ['items', 0, 'controls']]]) {
  const kind = KINDS.find((k) => k.id === id);
  const every = (what, block, more = {}) => add(kind, `every setting in ${at(path)}, ${what}`, put(kind.good, path, block), { exactly: true, under: at(path), block, ...more });
  const seen = {};
  for (const [what, say] of Object.entries(asks)) seen[what] = every(what, blockOf(say), { far: what.includes('far ') });
  const [low, high] = ['a number far below', 'a number far above'].map((w) => get(seen[w].kept, path) ?? {});
  // A setting with no end of its own is asked nothing here: `npm run strangerfile` holds that there is none.
  const two = Object.keys(low).filter((k) => typeof low[k] === 'number' && low[k] > -FAR && high[k] < FAR && low[k] < high[k]);
  for (const k of two) { settingEnds.set(k, [low[k], high[k]]); ends.set(`${id} ${at([...path, k])}`, [low[k], high[k]]); }
  const between = (share) => Object.fromEntries(two.map((k) => [k, low[k] + (high[k] - low[k]) * share]));
  every('at the low end', between(0)); every('at the high end', between(1));
  every('just past the low end', between(-0.01), { far: true }); every('just past the high end', between(1.01), { far: true });
  const uneven = every('between two steps', between(0.3137), { step: true });
  // The step the app moved it to is a good value, and most dials have a point in it: a build that took only whole numbers would pass everything above.
  every('on a step', fitting(kind, path, get(uneven.kept, path)), { fine: true });
  for (let n = 0; n < Math.max(...[...settingWords.values()].map((l) => l.length)); n++) {
    const block = fitting(kind, path, Object.fromEntries([...settingWords].filter(([, l]) => l[n] !== undefined).map(([k, l]) => [k, l[n]])));
    if (Object.keys(block).length) every(`word ${n + 1} of each list`, block, { fine: true });
  }
  every('a word it does not know', Object.fromEntries(Object.entries(blockOf((v) => (typeof v === 'string' ? 'nope' : undefined))).filter(([k]) => {
    const block = put(kind.good, path, { [k]: 'nope' }), { kept } = ask(kind, write(block));
    return !kept || lost(block, kept).length;
  })), {
    // Only where the place takes the setting at all: a room setting on a stage has no word that would do.
    words: Object.fromEntries([...settingWords].filter(([k, l]) => Object.keys(fitting(kind, path, { [k]: l[0] })).length).map(([k, l]) => [at([...path, k]), l])),
  });
}

/*
  One of every action, and `set` on dials that end in different places. The
  good file has nine of the sixteen, and one dial.
*/
{
  const kind = KINDS.find((k) => k.id === 'songshow'), path = ['shows', 0, 'actions'];
  const act = (what, i) => ({ id: `e${i}`, when: { at: 'start' }, what });
  const given = { look: { look: { kind: 'preset', id: 'classic' }, fade: 2.5 }, zoom: { zoom: 2.5, over: 1.5 }, kaleidoscope: { folds: 7 }, blackout: { over: 2.5 }, 'lights-up': { over: 2.5 }, logo: { beats: 5 }, set: { key: 'glow', value: 0.35, over: 45 }, pour: { color: '#a1b2c3', amount: 0.35 } };
  add(kind, 'one of every action', put(kind.good, path, WORDS.do.split(' ').map((w, i) => act({ do: w, ...given[w] }, i))), { fine: true });
  const cannot = new Set(Object.keys(DEFAULT_SETTINGS).filter((k) => !Object.hasOwn(fitting(KINDS.find((k) => k.id === 'setlist'), ['items', 0, 'controls'], { [k]: DEFAULT_SETTINGS[k] }), k)));
  const dials = [...settingEnds].filter(([k]) => !cannot.has(k)), far = new Map(dials.map(([k, e]) => [e.join(), [k, e]]));
  for (const [k, [lo, hi]] of far.values()) {
    const set = (value) => put(kind.good, path, [act({ do: 'set', key: k, value }, 0)]), where = [...path, 0, 'what', 'value'];
    add(kind, `an action that sets ${k} to its low end`, set(lo), { fine: true }); add(kind, `an action that sets ${k} to its high end`, set(hi), { fine: true });
    add(kind, `an action that sets ${k} past its high end`, set(hi + (hi - lo) / 100), { where });
  }
}

/*
  Two things wrong in one list, and one somewhere else: whoever mends a file
  wants all of it at once, not the first of each and then the next.
*/
for (const [id, spots] of [
  ['look', [['settings', 'sceneMappings', 0, 'depth'], ['settings', 'sceneMappings', 1, 'depth'], ['settings', 'glow'], ['song', 'durationSec']]],
  ['sequence', [['sequence', 'stages', 0, 'seconds'], ['sequence', 'stages', 1, 'seconds'], ['presets', 0, 'settings', 'glow']]],
  ['setlist', [['items', 0, 'fade'], ['items', 1, 'fade'], ['name']]],
  ['liquid', [['liquids', 0, 'drop', 'size'], ['liquids', 1, 'description'], ['liquids', 0, 'behaviour', 'body']]],
  ['songshow', [['shows', 0, 'actions', 2, 'what', 'zoom'], ['shows', 0, 'actions', 3, 'what', 'folds'], ['shows', 0, 'notes']]],
]) {
  const kind = KINDS.find((k) => k.id === id);
  add(kind, `${spots.length} things wrong in different places`, spots.reduce((o, p) => put(o, p, ['name', 'description', 'notes'].includes(p[p.length - 1]) ? 3 : 1e6), kind.good), { exactly: true, under: '-', block: {}, spots: spots.map(at) });
}

// How many of each, from both sides.
for (const [name, , path, most] of COUNTS) {
  const kind = KINDS.find((k) => k.name === name);
  if (!kind) continue;
  const list = (n) => put(kind.good, path, Array(n).fill(get(kind.good, path)[0]));
  add(kind, `${at(path)}: ${most}`, list(most), { opensOnly: true });
  add(kind, `${at(path)}: ${most + 1}`, list(most + 1), { where: path, most });
}

/*
  And of the lists the app says nothing about anywhere: the first so many are
  kept and the rest go without a word (a look's eight liquids). Found by handing
  it a hundred. A list that keeps one of a hundred the same is a list of
  different things, and is asked nothing.
*/
export const shortLists = [];
for (const kind of KINDS) for (const [path, v] of places(kind.good)) {
  if (!Array.isArray(v) || !v.length || COUNTS.some(([name, , p]) => name === kind.name && at(p) === at(path))) continue;
  const list = (n) => put(kind.good, path, Array(n).fill(v[0])), most = get(ask(kind, write(list(100))).kept, path)?.length;
  if (!(most > 1 && most < 100)) continue;
  shortLists.push([path[path.length - 1], most]);
  add(kind, `${at(path)}: ${most}`, list(most)); add(kind, `${at(path)}: ${most + 1}`, list(most + 1), { where: path, most });
}

/*
  Fields that are each right and do not go together, which no change to one
  field alone finds: a file with either half of these is a good one.
*/
const cords = KINDS[0].good.settings.sceneMappings, cordWith = (more) => ['a cord', KINDS[0], ['settings', 'sceneMappings', 0], { ...cords.find((c) => c.area === undefined), ...more }];
const stageWith = (more) => ['a stage', KINDS.find((k) => k.id === 'sequence'), ['sequence', 'stages', 0], { name: 'One', seconds: 60, presetId: 'user-c', ...more }];
const actionWith = (what) => ['an action', KINDS.find((k) => k.id === 'songshow'), ['shows', 0, 'actions', 0], { id: 'a', when: { at: 'start' }, what }];
for (const [[thing, kind, path, value], what, commandOnly] of [
  [cordWith({ area: 2 }), 'on an area, to a dial'], [cordWith({ band: [4000, 200] }), 'with its band the wrong way round', true],
  [stageWith({ advance: 'time', advanceSection: { section: 'chorus', nth: 1 } }), 'that waits for the clock and names a chorus'],
  [stageWith({ advanceSection: { section: 'chorus', nth: 1 } }), 'that names a chorus and does not say it waits for one'],
  [actionWith({ do: 'pour', color: '#102030', amount: 0.5, x: 0.5 }), 'that pours at half a place'],
  [actionWith({ do: 'pour', color: '#102030', amount: 0.5, wall: true }), 'that pours on the wall and does not say where'],
]) add(kind, `${thing} ${what}`, put(kind.good, path, value), { where: path, commandOnly, pair: true });

/** What the app says of these by hand: `where` null is a file with nothing wrong. */
export const byHand = [];
const say = (kind, what, value, where, opens = true) => byHand.push({ kind, what, text: write(value), opens, where: where && at(where) });
for (const kind of KINDS) {
  // Some programs begin a file with a mark nobody sees. The app never sees it either: a browser takes it off as it reads the file.
  byHand.push({ kind, what: 'a byte-order mark in front', text: `\ufeff${write(kind.good)}`, opens: true, where: null, mark: true });
  say(kind, 'a $schema line for the editor', { $schema: './x.schema.json', ...kind.good }, null);
  const made = { id: 'blue-hour.2', version: '1.2-beta', by: 'A. Maker', about: 'For slow songs.\nLamp down first.', terms: 'Play it.', maker: 'k' };
  for (const thing of [kind.thing, ...(kind.inside ?? [])]) {
    const has = (value) => put(kind.good, [...thing, 'made'], value);
    say(kind, `${at(thing)} made, whole`, has(made), null);
    for (const [k, most] of Object.entries({ id: 80, version: 20, by: 80, about: 400, terms: 4000, maker: 500 })) {
      say(kind, `${at(thing)} made.${k} of ${most}`, has({ ...made, [k]: 'k'.repeat(most) }), null);
      say(kind, `${at(thing)} made.${k} of ${most + 1}`, has({ ...made, [k]: 'k'.repeat(most + 1) }), [...thing, 'made', k]);
    }
    say(kind, `${at(thing)} made.by a number`, has({ ...made, by: 3 }), [...thing, 'made', 'by']);
    say(kind, `${at(thing)} made.price`, has({ ...made, price: '5' }), [...thing, 'made', 'price']);
    say(kind, `${at(thing)} made.id with a space`, has({ ...made, id: 'Blue Hour' }), [...thing, 'made', 'id']);
    for (const value of [{ by: 'x' }, false]) say(kind, `${at(thing)} locked (${JSON.stringify(value)})`, put(kind.good, [...thing, 'lock'], value), [...thing, 'lock'], false);
  }
  if (kind.thing.length) say(kind, 'locked at the top', put(kind.good, ['lock'], true), ['lock'], false);
  if (kind.good.version > 1) say(kind, 'an older version', { ...kind.good, version: kind.good.version - 1 }, null);
  say(kind, 'a newer version', { ...kind.good, version: 99 }, ['version']);
}

/** Files that are none of ours, or no file at all. The app opens none of them by any door. */
export const NOT_OURS = [
  ['not JSON', 'hello'], ['nothing in it', ''], ['cut off half way', write(KINDS[0].good).slice(0, 900)], ['a list', '[1,2]'], ['a number', '5'], ['nothing', 'null'],
  ['an empty block', '{}'], ['another program\'s', '{"format":"some-other-app","version":1,"items":3}'], ['a format that is a block', '{"format":{"toString":1}}'],
  [`one letter over ${LETTERS_IN_A_FILE.toLocaleString('en-US')}`, `${write(KINDS[0].good)}${' '.repeat(LETTERS_IN_A_FILE)}`.slice(0, LETTERS_IN_A_FILE + 1)],
  ['a hundred thousand boxes in boxes', `${'['.repeat(100_000)}${']'.repeat(100_000)}`],
  [`boxes ${BOXES_DEEP + 1} deep inside a look`, `${write(KINDS[0].good).trimEnd().slice(0, -1)},"extra":${'['.repeat(BOXES_DEEP + 1)}${']'.repeat(BOXES_DEEP + 1)}}`],
];

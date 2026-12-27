/**
 * The five shared files, written down and checked (`npm run filecheck`, PLAN
 * 61b-2 and 61b-4).
 *
 * A person who makes a look by hand, or has an AI make one, finds out today
 * whether it is right by opening it in ChromaGlass and looking hard: a
 * misspelt setting is dropped without a word, and a number past its end is
 * moved to it. These are the four things that tell them, all in `kit/`, with
 * nothing of the app's source in them:
 *
 *   schema    kit/formats/{look,sequence,setlist,liquids,songshow}.schema.json (61b-2)
 *   page      kit/formats.md, the same for a person to read (61b-2)
 *   checker   kit/check.mjs, the command (61b-2)
 *   examples  kit/files/, two of each kind, and what to change first (61b-4)
 *
 * The command. `node kit/check.mjs a.json b.json` says in plain words what is
 * wrong with each file, and leaves 0 when every file opens with nothing wrong
 * and 1 otherwise. With `--json` it prints one list instead, an entry for each
 * file in the order they were given:
 *
 *   { "file": "a.json", "kind": "look", "opens": true, "wrong": [{ "at": "settings.glwo", "says": "…" }] }
 *
 *   kind   look, sequence, setlist, liquid or songshow; null for a file that is none of them
 *   opens  whether ChromaGlass opens it at all
 *   wrong  each thing the file says that ChromaGlass will not keep as it was
 *          said, whether that means moved to its end, left out, or the whole
 *          file refused. `at` is the place, with dots, lists counted from 0
 *          ("" for the whole file). `says` is a sentence of at most 240
 *          letters that names the field and, for a number past its end, both
 *          ends. All of them are listed, never the first few.
 *
 * What a file leaves out is not wrong, unless it does not open without it or
 * the thing around it is dropped (a song with no artist). A `$schema` line at
 * the top is for editors and is never wrong. A version older than the app's is
 * not wrong; a newer one is. A `lock` anywhere docs/link.md puts one refuses
 * the file, and `made` is held to the lengths there.
 *
 * It stands on its own: Node and the files in `kit/`, no packages, from any
 * folder. The way that stays true as the app gains settings is for the build to
 * write the schemas from the app's own tables, as it writes kit/dials.json, and
 * for the command to read the schemas.
 *
 * How it is judged. Nothing here says what a file may hold. The app opens every
 * file too (scripts/filekeeps.mjs), and the command, the schema and the page
 * have to say what the app did: nothing missed, and nothing complained of that
 * the app keeps. The two things written by hand are the lock and the `made`
 * block, because the app is still getting those (61b-3).
 *
 * Not asked, so that nobody is held to a guess: a set list or liquids file with
 * no wrapper round it (the app takes a bare list), an action set's file, `null`
 * where a value should be, and an id that is only the name of nothing (the app
 * keeps those: it may be a look the reader has and this file does not).
 *
 * A group that is not built is named in `--owed=…` in scripts/checks.json,
 * prints one line and fails nothing, and whoever builds it takes it out: a
 * group whose files are there is asked everything. `--only=page,schema` asks
 * for those alone. Proved with a throwaway build of all four before it was
 * merged: docs/plan/log/2026-12/27-61b-2-file-checks.md. Node, no browser.
 */
import Ajv from 'ajv';
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PRESETS } from '../src/presets.ts';
import { DEFAULT_SETTINGS, MUSIC_ROLES } from '../src/types.ts';
import { PACE_MOMENTS } from '../src/lib/scenePacing.ts';
import { builtInSequences } from '../src/lib/sequencer.ts';
import { KINDS, WORKED_OUT, ask, at, get, isObj, lost, places, put, write } from './filekeeps.mjs';
import { BOXES_DEEP, COUNTS, LETTERS_IN_AN_ID, LETTERS_IN_A_FILE } from './strangerlimits.mjs';

const SCHEMAS = [...new Set(KINDS.map((k) => k.schema))].map((s) => `kit/formats/${s}.schema.json`);
const PAGE = 'kit/formats.md', COMMAND = 'kit/check.mjs', FILES = 'kit/files';
const IDS = ['schema', 'page', 'checker', 'examples'];
const listed = (flag) => new Set((process.argv.find((a) => a.startsWith(`--${flag}=`))?.slice(flag.length + 3) ?? '').split(',').filter(Boolean));
const owed = listed('owed'), only = listed('only');
for (const id of [...owed, ...only]) if (!IDS.includes(id)) { console.error(`${id}: not one of ${IDS.join(', ')}`); process.exit(2); }

let passed = 0, failed = 0, waiting = 0;
const check = (name, ok, detail = '') => { ok ? passed++ : failed++; console.log(`${ok ? ' ok  ' : ' FAIL'} ${name}${detail ? ` — ${detail}` : ''}`); };
const some = (list, n = 4) => (list.length ? `${list.length}: ${list.slice(0, n).join('; ')}${list.length > n ? '; …' : ''}` : 'none');
/** One group: owed for as long as none of its files is there, and asked everything from the first one. */
function group(id, what, files, rows) {
  if (only.size && !only.has(id)) return;
  const missing = files.filter((f) => !existsSync(f));
  console.log(`\n${what}`);
  if (missing.length === files.length && owed.has(id)) { waiting++; console.log(` owed  ${what} — 0 of ${files.length}: ${files[0]} is not there`); return; }
  if (owed.has(id)) check(`${what} is owed`, false, `but ${files.length - missing.length} of its ${files.length} files are there: finish it, and take "${id}" out of --owed`);
  check(`${what}: every file is there`, !missing.length, missing.length ? `missing ${missing.join(', ')}` : `${files.length}`);
  if (!missing.length) rows();
}

// ── The files ─────────────────────────────────────────────────────────

/*
  A case is one file and what the app did with it. `where` is the one place that
  was spoilt; a case with `exactly` spoils many at once (every setting of a
  look) and is held to the whole list of places.
*/
const cases = [];
/** Where a number stops, as the app moved one from far outside: `kind path` to [low, high]. */
const ends = new Map();
/** How long a text may be, as the app cut one of five thousand letters. */
const lengths = new Map();
const FAR = 1e9, LONG = 'x'.repeat(5000);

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
      if (typeof kept === 'string' && kept.length > 5 && LONG.startsWith(kept)) lengths.set(`${kind.id} ${at(path)}`, kept.length);
      for (const [what, bad] of [['with a letter no screen shows', 'a\u0000b'], ['a number', 3], ['true', true], ['a list', []], ['a block', {}]]) spoil(kind, path, what, bad);
      // A word it does not know is asked about only where the app has a list of them: an id of nothing is kept, and may be somebody's.
      if (ask(kind, write(put(kind.good, path, 'nope'))).kept === null || lost(put(kind.good, path, 'nope'), ask(kind, write(put(kind.good, path, 'nope'))).kept).length) spoil(kind, path, 'a word it does not know', 'nope');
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
const settingEnds = new Map();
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
  every('between two steps', between(0.3137), { step: true });
  every('a word it does not know', Object.fromEntries(Object.entries(blockOf((v) => (typeof v === 'string' ? 'nope' : undefined))).filter(([k]) => {
    const block = put(kind.good, path, { [k]: 'nope' }), { kept } = ask(kind, write(block));
    return !kept || lost(block, kept).length;
  })));
}

// How many of each, from both sides.
for (const [name, , path, most] of COUNTS) {
  const kind = KINDS.find((k) => k.name === name);
  if (!kind) continue;
  const list = (n) => put(kind.good, path, Array(n).fill(get(kind.good, path)[0]));
  add(kind, `${at(path)}: ${most}`, list(most), { opensOnly: true });
  add(kind, `${at(path)}: ${most + 1}`, list(most + 1), { where: path });
}

/*
  And of the lists the app says nothing about anywhere: the first so many are
  kept and the rest go without a word (a look's eight liquids). Found by handing
  it a hundred. A list that keeps one of a hundred the same is a list of
  different things, and is asked nothing.
*/
const shortLists = [];
for (const kind of KINDS) for (const [path, v] of places(kind.good)) {
  if (!Array.isArray(v) || !v.length || COUNTS.some(([name, , p]) => name === kind.name && at(p) === at(path))) continue;
  const list = (n) => put(kind.good, path, Array(n).fill(v[0])), most = get(ask(kind, write(list(100))).kept, path)?.length;
  if (!(most > 1 && most < 100)) continue;
  shortLists.push([path[path.length - 1], most]);
  add(kind, `${at(path)}: ${most}`, list(most)); add(kind, `${at(path)}: ${most + 1}`, list(most + 1), { where: path });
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
const byHand = [];
const say = (kind, what, value, where, opens = true) => byHand.push({ kind, what, text: write(value), opens, where: where && at(where) });
for (const kind of KINDS) {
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
const NOT_OURS = [
  ['not JSON', 'hello'], ['nothing in it', ''], ['cut off half way', write(KINDS[0].good).slice(0, 900)], ['a list', '[1,2]'], ['a number', '5'], ['nothing', 'null'],
  ['an empty block', '{}'], ['another program\'s', '{"format":"some-other-app","version":1,"items":3}'], ['a format that is a block', '{"format":{"toString":1}}'],
  [`one letter over ${LETTERS_IN_A_FILE.toLocaleString('en-US')}`, `${write(KINDS[0].good)}${' '.repeat(LETTERS_IN_A_FILE)}`.slice(0, LETTERS_IN_A_FILE + 1)],
  ['a hundred thousand boxes in boxes', `${'['.repeat(100_000)}${']'.repeat(100_000)}`],
  [`boxes ${BOXES_DEEP + 1} deep inside a look`, `${write(KINDS[0].good).trimEnd().slice(0, -1)},"extra":${'['.repeat(BOXES_DEEP + 1)}${']'.repeat(BOXES_DEEP + 1)}}`],
];
const right = cases.filter((c) => c.good && !c.wrong).length;
check('the good files are kept by the app as they were written, or nothing below means anything', right === KINDS.length, `${right} of ${KINDS.length}${cases.filter((c) => c.good && c.wrong).map((c) => `; ${c.kind.name} loses ${c.places[0]}`).join('')}`);
check('the app opens none of the files that are not ours', NOT_OURS.every(([, t]) => KINDS.every((k) => !ask(k, t).kept)), `${NOT_OURS.length} files, ${KINDS.length} doors each`);
{
  // The harness's own reach: a reader that stopped holding numbers would leave this with nothing to ask, and every row below green.
  const wrong = cases.filter((c) => c.wrong).length, dials = settingEnds.size;
  check('there is plenty wrong in the spoilt files, and plenty right', cases.length > 1500 && wrong > 1000 && cases.length - wrong > 200 && dials > 250 && shortLists.length > 3, `${cases.length} files, ${wrong} with something wrong, ${cases.length - wrong} without; ${dials} settings with two ends, ${shortLists.length} lists the app cuts short`);
  const pairs = cases.filter((c) => c.pair);
  check('the fields that do not go together are still kept apart by the app', pairs.length > 5 && pairs.every((c) => c.opens && c.wrong), some(pairs.filter((c) => !c.wrong || !c.opens).map((c) => c.what)));
}

// ── The schemas ───────────────────────────────────────────────────────

group('schema', 'the schemas', SCHEMAS, () => {
  // One may point at another by its file name (a set list holds looks), as an editor follows it.
  // Strict about a keyword it does not know, which an editor passes over in silence and the rule with it. Its other
  // three kinds of strictness are taste: that a branch says again which type it is about, or lists a field again.
  const ajv = new Ajv({ allErrors: false, strict: true, strictTypes: false, strictRequired: false, strictTuples: false });
  const bad = [], checks = new Map();
  const read = SCHEMAS.map((f) => [f.split('/').pop(), JSON.parse(readFileSync(f, 'utf8'))]);
  for (const [name, schema] of read) try { ajv.addSchema(schema, schema.$id ? undefined : name); } catch (e) { bad.push(`${name}: ${e.message}`); }
  for (const [name, schema] of read) try { checks.set(name.split('.')[0], ajv.getSchema(schema.$id ?? name)); } catch (e) { bad.push(`${name}: ${e.message}`); }
  check('the schemas: each is one an editor can use', !bad.length && [...checks.values()].every(Boolean), some(bad));
  if (bad.length) return;
  // Whether a number lands on a step is arithmetic a schema does badly (0.1 is not a whole number of 0.01 to it), and it cannot
  // say that one number is under another at all, so those are the command's alone.
  for (const kind of KINDS) {
    const fits = checks.get(kind.schema);
    const asked = [...cases.filter((c) => c.kind === kind && !c.step && !c.opensOnly && !c.commandOnly).map((c) => [c.what, c.text, !c.wrong]), ...byHand.filter((c) => c.kind === kind).map((c) => [c.what, c.text, c.where === null])];
    const missed = [], fussy = [];
    for (const [what, text, good] of asked) { const ok = fits(JSON.parse(text)); if (ok !== good) (ok ? missed : fussy).push(good ? `${what} (${fits.errors?.[0]?.instancePath} ${fits.errors?.[0]?.message})` : what); }
    check(`the schemas: ${kind.name}, everything the app would not keep is marked`, !missed.length, `${asked.filter((a) => !a[2]).length} files, missed ${some(missed)}`);
    check(`the schemas: ${kind.name}, nothing the app keeps is`, !fussy.length, `${asked.filter((a) => a[2]).length} files, marked ${some(fussy)}`);
  }
});

// ── The page ──────────────────────────────────────────────────────────

/** Every word a field with a list of them takes, by hand: a page made from the app's list and checked by it would agree with anything. */
const WORDS = {
  advance: 'time section hold', section: 'intro verse chorus bridge drop outro any', at: 'start time section kick before-end last-beat',
  do: 'look drain clear seed burst dyes title signoff zoom kaleidoscope blackout logo lights-up set pour', kind: 'preset saved', mode: 'follow gate',
  moments: PACE_MOMENTS.join(' '), role: MUSIC_ROLES.join(' '),
};
/** Whether a line says a number: "86,400", "0–60" and "−0.5" are all said. */
function saysNumber(line, n) {
  const plain = line.replace(/[−‒]/g, '-').replace(/(\d),(?=\d{3}\b)/g, '$1');
  return [...plain.matchAll(/(-?)(\d+(?:\.\d+)?)/g)].some(([, minus, digits]) => (n < 0 ? minus && -Number(digits) === n : Number(digits) === n));
}

group('page', 'the page', [PAGE], () => {
  const page = readFileSync(PAGE, 'utf8'), lines = page.split('\n');
  const about = (field) => lines.filter((l) => l.includes(`\`${field}\``));
  const inSettings = (path) => path.some((k, i) => (k === 'settings' || k === 'controls') && i < path.length - 1) && !path.includes('sceneMappings');
  const all = KINDS.flatMap((kind) => [...places(kind.good)].filter(([p]) => typeof p[p.length - 1] === 'string' && !inSettings(p)).map(([p]) => [kind, p]));
  const names = [...new Set(all.map(([, p]) => p[p.length - 1])), 'made', 'by', 'about', 'terms', 'maker', 'lock'];
  const unsaid = names.filter((n) => !about(n).length);
  check('the page: every field has its name on it', !unsaid.length, `${names.length} fields, missing ${some(unsaid, 12)}`);

  const numbers = new Set(all.flatMap(([kind, p]) => { const e = ends.get(`${kind.id} ${at(p)}`); return e ? [`${p[p.length - 1]} ${e.join(' ')}`] : []; }));
  const endless = [...numbers].filter((s) => { const [f, lo, hi] = s.split(' '); return !about(f).some((l) => saysNumber(l, Number(lo)) && saysNumber(l, Number(hi))); });
  check('the page: a number has both its ends on the line that names it', numbers.size > 20 && !endless.length, `${numbers.size} numbers, missing ${some(endless, 12)}`);

  const texts = new Set(all.flatMap(([kind, p]) => { const n = lengths.get(`${kind.id} ${at(p)}`); return n ? [`${p[p.length - 1]} ${n}`] : []; }));
  texts.add(`id ${LETTERS_IN_AN_ID}`);
  for (const [name, , path, most] of COUNTS) if (KINDS.some((k) => k.name === name)) texts.add(`${path[path.length - 1]} ${most}`);
  for (const [field, most] of shortLists) texts.add(`${field} ${most}`);
  const longer = [...texts].filter((s) => { const [f, n] = s.split(' '); return !about(f).some((l) => saysNumber(l, Number(n))); });
  check('the page: how long a text may be and how many a list may hold, on the line that names it', texts.size > 12 && !longer.length, `${texts.size} limits, missing ${some(longer, 12)}`);

  const words = Object.entries(WORDS).flatMap(([f, list]) => list.split(' ').map((w) => [f, w])).filter(([, w]) => !page.includes(`\`${w}\``));
  check('the page: every word a field takes is on it', !words.length, `missing ${some(words.map(([f, w]) => `${f} ${w}`), 12)}`);

  const shown = [...page.matchAll(/```json\n([\s\S]*?)```/g)].map((m) => { try { return JSON.parse(m[1]); } catch { return undefined; } });
  const whole = shown.filter((o) => isObj(o) && (o.format || o.kind));
  const opened = KINDS.map((k) => [k, whole.filter((o) => { const { kept } = ask(k, write(o)); return kept && !lost(o, kept).length; }).length]);
  const spare = whole.length - opened.reduce((n, [, c]) => n + c, 0);
  check('the page: it shows a whole file of each kind, and the app keeps every one as it is written', !shown.includes(undefined) && opened.every(([, n]) => n > 0) && spare === 0, `${opened.map(([k, n]) => `${k.id} ${n}`).join(', ')}; ${spare} the app would not keep, ${shown.filter((o) => o === undefined).length} that are not JSON`);
  const pointed = [COMMAND, ...SCHEMAS, 'kit/dials.json'].map((f) => f.split('/').pop()).filter((f) => !page.includes(f));
  check('the page: it says where the command, the schemas and the dials are', !pointed.length, `missing ${some(pointed, 8)}`);
});

// ── The command ───────────────────────────────────────────────────────

/*
  Run from a copy of `kit/` in a folder with nothing else in it, by a Node that
  is told nothing: a command that reached for the app's source, a package or the
  folder it was started in would work here and in nobody else's hands.
*/
const away = mkdtempSync(join(tmpdir(), 'filecheck-')), bench = join(away, 'files');
process.on('exit', () => rmSync(away, { recursive: true, force: true }));
mkdirSync(bench);
let count = 0;
const asFile = (text) => { const f = join(bench, `${count++}.json`); writeFileSync(f, text); return f; };
let copied = false;
const node = (args) => {
  if (!copied) { cpSync('kit', join(away, 'kit'), { recursive: true }); copied = true; }
  const t0 = performance.now();
  const r = spawnSync(process.execPath, [join(away, 'kit', 'check.mjs'), ...args], { cwd: bench, env: { PATH: process.env.PATH }, encoding: 'utf8', maxBuffer: 1 << 30, timeout: 120_000 });
  return { ...r, ms: performance.now() - t0 };
};
/** What the command says of a list of files, in the shape the header gives; a run that says something else is a fault with its reason. */
function told(files) {
  const out = [];
  for (let i = 0; i < files.length; i += 400) {
    const some = files.slice(i, i + 400), r = node(['--json', ...some]);
    let list;
    try { list = JSON.parse(r.stdout); } catch { throw new Error(`not JSON: ${(r.stderr || r.stdout || String(r.error ?? r.signal)).slice(0, 300)}`); }
    if (!Array.isArray(list) || list.length !== some.length) throw new Error(`${list?.length} answers for ${some.length} files`);
    const odd = list.find((a, j) => a?.file !== some[j] || typeof a.opens !== 'boolean' || !('kind' in a) || !Array.isArray(a.wrong) || a.wrong.some((w) => typeof w?.at !== 'string' || typeof w.says !== 'string'));
    if (odd) throw new Error(`an answer in another shape: ${JSON.stringify(odd).slice(0, 200)}`);
    const all = list.every((a) => a.opens && !a.wrong.length);
    if ((r.status === 0) !== all) throw new Error(`it left ${r.status} for ${all ? 'files with nothing' : 'a file with something'} wrong`);
    out.push(...list);
  }
  return out;
}
// eslint-disable-next-line no-control-regex
const UNPRINTABLE = /[\u0000-\u0008\u000b-\u001f\u007f-\u009f\u2028\u2029\u202a-\u202e\u2066-\u2069]/;
/** What a program says to its programmer. */
const JARGON = /undefined|\[object|additionalPropert|must (NOT|match|be equal)|instancePath|TypeError|RangeError|Cannot read|\bat .*\.m?js:/;

group('checker', 'the command', [COMMAND], () => {
  let answers, hand, none;
  try {
    answers = told(cases.map((c) => asFile(c.text)));
    hand = told(byHand.map((c) => asFile(c.text)));
    none = told(NOT_OURS.map(([, t]) => asFile(t)));
  } catch (e) { check('the command: it answers in the shape it says, on its own in an empty folder', false, e.message); return; }
  check('the command: it answers in the shape it says, on its own in an empty folder', true, `${answers.length + hand.length + none.length} files`);

  const wrongKind = cases.filter((c, i) => answers[i].kind !== c.kind.id && c.opens);
  check('the command: it knows which kind each is', !wrongKind.length, some(wrongKind.map((c) => `${c.kind.id}: ${c.what}`)));
  for (const kind of KINDS) {
    const mine = cases.map((c, i) => [c, answers[i]]).filter(([c]) => c.kind === kind);
    const opens = mine.filter(([c, a]) => a.opens !== c.opens).map(([c]) => `${c.what} (the app ${c.opens ? 'opens' : 'refuses'} it)`);
    check(`the command: ${kind.name} opens when the app opens it`, !opens.length, `${mine.length} files, ${mine.filter(([c]) => !c.opens).length} refused; not the same ${some(opens)}`);
    const missed = [], fussy = [], elsewhere = [];
    for (const [c, a] of mine) {
      if (c.opensOnly) continue;
      const named = a.wrong.map((w) => w.at);
      if (c.exactly) {
        // Where the app threw the whole block away because nothing in it was any good, that is every setting in it.
        const want = c.places.flatMap((p) => (p === c.under ? Object.keys(c.block).map((k) => `${p}.${k}`) : [p])), got = new Set(named);
        missed.push(...(got.has(c.under) && c.places.includes(c.under) ? [] : want.filter((p) => !got.has(p))).map((p) => `${p}, ${c.what.split(', ').pop()}`));
        fussy.push(...named.filter((p) => p !== c.under && !want.includes(p)).map((p) => `${p}, ${c.what.split(', ').pop()}`));
      } else if (!c.wrong) { if (named.length) fussy.push(`${c.what}: ${named[0]} “${a.wrong[0].says.slice(0, 60)}”`); } else {
        /*
          The place that was spoilt, or a place the app dropped for it, and
          nowhere else. With `advance` taken out it is `advanceSection` that is
          lost, and either is a fair thing to name. Something that is there and
          bad has to be named itself, though: "shows.0.actions.2" for a wrong
          `nth` in it leaves a person looking. One of a pair of numbers may be
          told of by the pair.
        */
        const path = c.where, own = [at(path), ...(typeof path[path.length - 1] === 'number' ? [at(path.slice(0, -1))] : [])];
        const here = (n) => own.includes(n) || n.startsWith(`${at(path)}.`), near = (n) => here(n) || c.places.includes(n) || (c.gone && n === at(path.slice(0, -1)));
        if (!named.length) missed.push(c.what);
        else if (!named.every(near) || !(c.gone || named.some(here))) elsewhere.push(`${c.what} → ${named.find((n) => !near(n)) ?? named[0]}`);
      }
    }
    check(`the command: ${kind.name}, nothing the app would not keep goes unsaid`, !missed.length, `missed ${some(missed)}`);
    check(`the command: ${kind.name}, nothing the app keeps is complained of`, !fussy.length, `complained of ${some(fussy)}`);
    check(`the command: ${kind.name}, it names the place that is wrong`, !elsewhere.length, some(elsewhere));
  }

  const handBad = byHand.flatMap((c, i) => {
    const a = hand[i], named = a.wrong.map((w) => w.at);
    const ok = a.opens === c.opens && (c.where === null ? !named.length : named.length === 1 && named[0] === c.where);
    return ok ? [] : [`${c.kind.id} ${c.what}: ${a.opens ? 'opens' : 'refused'}, ${named.join(', ') || 'nothing wrong'}`];
  });
  check('the command: the maker’s block, the lock, the version and the editor’s line', !handBad.length, `${byHand.length} files, bad ${some(handBad)}`);
  const noneBad = NOT_OURS.flatMap(([what], i) => (!none[i].opens && none[i].wrong.length === 1 && none[i].wrong[0].at === '' && none[i].wrong[0].says.length > 15 ? [] : [`${what}: ${JSON.stringify(none[i]).slice(0, 160)}`]));
  check('the command: a file that is not ours is refused in one sentence about the whole file', !noneBad.length, `${NOT_OURS.length} files, bad ${some(noneBad)}`);

  const spoken = [...answers, ...hand, ...none].flatMap((a) => a.wrong);
  const rude = spoken.filter((w) => w.says.length > 240 || UNPRINTABLE.test(w.says) || JARGON.test(w.says) || !/[a-z] [a-z]/i.test(w.says));
  check('the command: every line is a short sentence, with nothing in it a screen cannot show or only a programmer would know', !rude.length, `${spoken.length} lines, bad ${some(rude.map((w) => JSON.stringify(w.says).slice(0, 120)))}`);
  const nameless = spoken.filter((w) => { const field = w.at.split('.').filter((k) => !/^\d+$/.test(k)).pop(); return field && !w.says.includes(field); });
  check('the command: each names the field', !nameless.length, some(nameless.map((w) => `${w.at}: “${w.says.slice(0, 80)}”`)));
  const vague = cases.flatMap((c, i) => (c.far ? answers[i].wrong.filter((w) => { const e = ends.get(`${c.kind.id} ${w.at}`); return e && !(saysNumber(w.says, e[0]) && saysNumber(w.says, e[1])); }) : []));
  const far = cases.reduce((n, c, i) => n + (c.far ? answers[i].wrong.filter((w) => ends.has(`${c.kind.id} ${w.at}`)).length : 0), 0);
  check('the command: a number past its end is told both ends', far > 900 && !vague.length, `${far} numbers, bad ${some(vague.map((w) => `${w.at}: “${w.says.slice(0, 90)}”`))}`);

  // What a person sees, without --json.
  const good = asFile(cases[0].text), bad = asFile(write(put(put(KINDS[0].good, ['settings', 'glwo'], 1), ['name'], '\u001b[31mRed\u202e')));
  const fine = node([good]), both = node([good, bad]);
  check('the command: a good file leaves 0, and says so', fine.status === 0 && fine.stdout.includes('0.json') && !fine.stderr, `left ${fine.status}, “${fine.stdout.trim().slice(0, 80)}”`);
  check('the command: a file with a misspelt setting leaves 1, with the file and the setting named', both.status === 1 && both.stdout.includes(bad.split('/').pop()) && both.stdout.includes('glwo'), `left ${both.status}, “${both.stdout.trim().split('\n').pop().slice(0, 100)}”`);
  check('the command: nothing in a file can write on the screen by itself', !UNPRINTABLE.test(both.stdout) && !UNPRINTABLE.test(both.stderr));
  const [gone, bare] = [node([join(bench, 'not-there.json')]), node([])];
  check('the command: a file that is not there, and no file at all, are said in words', [gone, bare].every((r) => r.status !== 0 && r.status !== null && /[a-z] [a-z]/i.test(r.stdout + r.stderr) && !JARGON.test(r.stdout + r.stderr)) && (gone.stdout + gone.stderr).includes('not-there.json'), `left ${gone.status} and ${bare.status}`);
  const slow = node(['--json', ...NOT_OURS.map(([, t]) => asFile(t))]);
  check('the command: the biggest and the deepest are answered in ten seconds', slow.ms < 10_000, `${Math.round(slow.ms)} ms`);
});

// ── The examples ──────────────────────────────────────────────────────

/** What a file says, without what it calls itself: each place and its value. */
const says = (o) => new Set([...places(o)].filter(([p, v]) => !isObj(v) && !/^(format|kind|version|id|name|description|createdAt|notes|\$schema)$/.test(p[p.length - 1]) && !p.includes('made')).map(([p, v]) => `${at(p)}=${JSON.stringify(v)}`));
const HOW_TO = `${FILES}/README.md`;

group('examples', 'the examples', [HOW_TO], () => {
  const names = readdirSync(FILES).filter((f) => f.endsWith('.json')), text = readFileSync(HOW_TO, 'utf8');
  const sets = new Set(PRESETS.map((p) => p.id)), builtIn = new Set(builtInSequences().map((s) => s.id));
  const read = names.map((name) => {
    const body = readFileSync(join(FILES, name), 'utf8');
    let o; try { o = JSON.parse(body); } catch { /* said below, as a file no reader opens */ }
    // The set list's door opens a look and a sequence as well, so each file is asked by its own name for itself.
    const kind = KINDS.find((k) => o && (k.good.format ? o.format === k.good.format : o.kind === k.good.kind));
    return { name, body, o, kind, kept: kind ? ask(kind, body).kept : null };
  });
  const each = KINDS.map((k) => [k, read.filter((r) => r.kind === k && r.kept)]);
  check('the examples: two of each kind, or more, and the app opens every one', each.every(([, l]) => l.length >= 2) && read.every((r) => r.kept), `${each.map(([k, l]) => `${k.id} ${l.length}`).join(', ')}; not opened ${some(read.filter((r) => !r.kept).map((r) => r.name))}`);
  const dropped = read.filter((r) => r.kept).flatMap((r) => lost(r.o, r.kept).filter((p) => p[0] !== '$schema' && !p.includes('made')).map((p) => `${r.name}: ${at(p)}`));
  check('the examples: the app keeps everything they say', !dropped.length, some(dropped));
  if (existsSync(COMMAND)) {
    const r = node(names.map((n) => join(process.cwd(), FILES, n)));
    check('the examples: the command finds nothing wrong with them', r.status === 0, `left ${r.status}${r.status ? `, ${(r.stdout + r.stderr).trim().slice(0, 200)}` : ''}`);
  }
  const big = read.filter((r) => r.body.length > 8000 || r.body.split('\n').length > 250);
  check('the examples: each is short enough to read', !big.length, `longest ${Math.max(0, ...read.map((r) => r.body.length))} letters; over 8,000 letters or 250 lines ${some(big.map((r) => r.name))}`);
  const alike = each.flatMap(([k, l]) => l.flatMap((a, i) => l.slice(i + 1).map((b) => {
    const [x, y] = [says(a.o), says(b.o)], same = [...x].filter((s) => y.has(s)).length;
    return [`${k.id}: ${a.name} and ${b.name}`, same / Math.max(1, Math.min(x.size, y.size))];
  })));
  check('the examples: no two of a kind are the same thing twice', alike.length > 0 && alike.every(([, s]) => s <= 0.5), alike.map(([n, s]) => `${n} share ${Math.round(s * 100)}%`).join('; '));
  // Enough in it to learn from: a look with one setting is a file, and no example.
  const enough = { look: (o) => Object.keys(o.settings).filter((k) => JSON.stringify(o.settings[k]) !== JSON.stringify(DEFAULT_SETTINGS[k])).length >= 6, sequence: (o) => o.sequence.stages.length >= 3, setlist: (o) => o.items.length >= 3, liquid: (o) => o.liquids.some((l) => Object.keys(l.behaviour ?? {}).length >= 2), songshow: (o) => o.shows.some((s) => (s.actions ?? []).length >= 3) };
  const thin = read.filter((r) => r.kept && !enough[r.kind.id](r.o));
  check('the examples: each has enough in it to learn from', !thin.length, `too little in ${some(thin.map((r) => r.name))}`);
  // A look, saved look or sequence the file names has to be ours or in the file: the reader has nothing of the maker's.
  const strays = read.filter((r) => r.kept).flatMap((r) => {
    const mine = new Set([...(r.o.presets ?? []), ...(r.o.looks ?? []), ...(r.o.sequences ?? [])].map((x) => x.id));
    return [...places(r.o)].filter(([p, v]) => typeof v === 'string' && (['presetId', 'look', 'saved', 'sequence', 'fromPreset'].includes(p[p.length - 1]) || (p[p.length - 1] === 'id' && p[p.length - 2] === 'look'))).filter(([, v]) => !mine.has(v) && !sets.has(v) && !builtIn.has(v)).map(([p, v]) => `${r.name}: ${at(p)} is ${v}`);
  });
  check('the examples: everything they name is in the file or in ChromaGlass', !strays.length, some(strays));

  /*
    The line on what to change first. It is only help if the place is there and
    turning it does something, so the first place each line names is turned here:
    a number to somewhere else between its ends, a word or a switch to another.
  */
  const idle = [], turned = [];
  for (const r of read.filter((x) => x.kept)) {
    const line = text.split('\n').find((l) => l.includes(r.name));
    const path = [...(line ?? '').matchAll(/`([^`]+)`/g)].map((m) => m[1].split('.').map((k) => (/^\d+$/.test(k) ? Number(k) : k))).find((p) => { const v = get(r.o, p); return v !== undefined && !isObj(v) && !/^(format|kind|version|id|name|description|createdAt|notes)$/.test(p[p.length - 1]); });
    if (!path) { idle.push(`${r.name}: ${line ? 'no place in the file is named on its line' : 'no line'}`); continue; }
    const v = get(r.o, path), tries = typeof v === 'number' ? [v / 2, v * 2, v + 1, v - 1] : typeof v === 'boolean' ? [!v] : ['#123456', 'bass', 'none', 'classic', 'gate', 'follow', 'hold', 'time', 'thick', 'thin'];
    const moved = tries.some((t) => { const { kept } = ask(r.kind, write(put(r.o, path, t))); return t !== v && kept && get(kept, path) === t; });
    (moved ? turned : idle).push(moved ? `${r.name} ${at(path)}` : `${r.name}: nothing else can be put at ${at(path)}`);
  }
  check('the examples: each has a line on what to change first, and changing it changes the file the app keeps', turned.length > 0 && !idle.length, `${some(turned, 10)}; not so ${some(idle)}`);
});

console.log(failed ? `\n${failed} of ${passed + failed} failed` : `\nall ${passed} passed${waiting ? `, ${waiting} owed` : ''}`);
process.exit(failed ? 1 : 0);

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
 *          ends; for a word it does not know, a word it does; for a text or a
 *          list that is too long, how many. All of them are listed, never the
 *          first few or the first of each list.
 *
 * Without it, a person is told the same: each place and each sentence, under the
 * name of the file.
 *
 * What a file leaves out is not wrong, unless it does not open without it or
 * the thing around it is dropped (a song with no artist). A `$schema` line at
 * the top is for editors and is never wrong. A version older than the app's is
 * not wrong; a newer one is. A `lock` anywhere docs/link.md puts one refuses
 * the file, and `made` is held to the lengths there.
 *
 * The schemas are draft-07 or 2020-12, may point at one another by file name, and
 * may carry the words an editor shows (`markdownDescription` and its like). The
 * page has a `## ` part for each kind, and puts in `backticks` only fields and
 * words the app has.
 *
 * It stands on its own: Node and the files in `kit/`, no packages, from any
 * folder. The way that stays true as the app gains settings is for the build to
 * write the schemas from the app's own tables, as it writes kit/dials.json, and
 * for the command to read the schemas.
 *
 * How it is judged. Nothing here says what a file may hold. The app opens every
 * file too (scripts/filekeeps.mjs; the files are made in scripts/filecases.mjs), and the command, the schema and the page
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
import Ajv2020 from 'ajv/dist/2020.js';
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PRESETS } from '../src/presets.ts';
import { DEFAULT_SETTINGS } from '../src/types.ts';
import { builtInSequences } from '../src/lib/sequencer.ts';
import { EVERY_WORD, NOT_OURS, WORDS, byHand, cases, ends, lengths, settingEnds, settingWords, shortLists } from './filecases.mjs';
import { KINDS, ask, at, get, isObj, lost, places, put, write } from './filekeeps.mjs';
import { COUNTS, LETTERS_IN_AN_ID } from './strangerlimits.mjs';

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

const right = cases.filter((c) => c.good && !c.wrong).length;
check('the good files are kept by the app as they were written, or nothing below means anything', right === KINDS.length, `${right} of ${KINDS.length}${cases.filter((c) => c.good && c.wrong).map((c) => `; ${c.kind.name} loses ${c.places[0]}`).join('')}`);
check('the app opens none of the files that are not ours', NOT_OURS.every(([, t]) => KINDS.every((k) => !ask(k, t).kept)), `${NOT_OURS.length} files, ${KINDS.length} doors each`);
{
  // The harness's own reach: a reader that stopped holding numbers would leave this with nothing to ask, and every row below green.
  const wrong = cases.filter((c) => c.wrong).length, dials = settingEnds.size;
  check('there is plenty wrong in the spoilt files, and plenty right', cases.length > 1500 && wrong > 1000 && cases.length - wrong > 200 && dials > 250 && shortLists.length > 3, `${cases.length} files, ${wrong} with something wrong, ${cases.length - wrong} without; ${dials} settings with two ends, ${shortLists.length} lists the app cuts short`);
  check('there are words to ask about, and every good value it was given is one the app keeps', settingWords.size > 15 && EVERY_WORD.size > 200 && cases.filter((c) => c.fine).every((c) => !c.wrong), `${settingWords.size} settings with a list of words, ${EVERY_WORD.size} words, ${cases.filter((c) => c.fine).length} files of good values, lost ${some(cases.filter((c) => c.fine && c.wrong).map((c) => `${c.what}: ${c.places[0] ?? 'refused'}`))}`);
  const spread = cases.filter((c) => c.spots);
  check('the files with several things wrong lose just those', spread.length === KINDS.length && spread.every((c) => c.opens && c.places.length === c.spots.length && c.spots.every((p) => c.places.includes(p))), some(spread.filter((c) => c.places.length !== c.spots.length || c.spots.some((p) => !c.places.includes(p))).map((c) => `${c.kind.id}: ${c.places.join(', ')}`)));
  const pairs = cases.filter((c) => c.pair);
  check('the fields that do not go together are still kept apart by the app', pairs.length > 5 && pairs.every((c) => c.opens && c.wrong), some(pairs.filter((c) => !c.wrong || !c.opens).map((c) => c.what)));
}

// ── The schemas ───────────────────────────────────────────────────────

/** The five, ready to be asked, by name; and what is wrong with any that is none. */
function compiled() {
  // One may point at another by its file name (a set list holds looks), as an editor follows it.
  // Strict about a keyword it does not know, which an editor passes over in silence and the rule with it. Its other
  // three kinds of strictness are taste: that a branch says again which type it is about, or lists a field again.
  const read = SCHEMAS.map((f) => [f.split('/').pop(), JSON.parse(readFileSync(f, 'utf8'))]);
  const ajv = new (read.some(([, s]) => /2020-12/.test(s.$schema ?? '')) ? Ajv2020 : Ajv)({ allErrors: false, strict: true, strictTypes: false, strictRequired: false, strictTuples: false });
  // What an editor shows and no rule hangs on: the words beside a field, and what it offers to type.
  for (const word of ['markdownDescription', 'enumDescriptions', 'markdownEnumDescriptions', 'defaultSnippets', 'deprecationMessage', 'errorMessage', 'patternErrorMessage']) ajv.addKeyword(word);
  const bad = [], checks = new Map();
  for (const [name, schema] of read) try { ajv.addSchema(schema, schema.$id ? undefined : name); } catch (e) { bad.push(`${name}: ${e.message}`); }
  for (const [name, schema] of read) try { checks.set(name.split('.')[0], ajv.getSchema(schema.$id ?? name)); } catch (e) { bad.push(`${name}: ${e.message}`); }
  return { checks, bad };
}

group('schema', 'the schemas', SCHEMAS, () => {
  const { checks, bad } = compiled();
  check('the schemas: each is one an editor can use', !bad.length && [...checks.values()].every(Boolean), some(bad));
  if (bad.length) return;
  // Whether a number lands on a step is arithmetic a schema does badly (0.1 is not a whole number of 0.01 to it), and it cannot
  // say that one number is under another at all, so those are the command's alone.
  for (const kind of KINDS) {
    const fits = checks.get(kind.schema);
    const asked = [...cases.filter((c) => c.kind === kind && !c.step && !c.opensOnly && !c.commandOnly).map((c) => [c.what, c.text, !c.wrong]), ...byHand.filter((c) => c.kind === kind).map((c) => [c.what, c.text, c.where === null])];
    const missed = [], fussy = [];
    for (const [what, text, good] of asked) { const ok = fits(JSON.parse(text.replace(/^\ufeff/, ''))); if (ok !== good) (ok ? missed : fussy).push(good ? `${what} (${fits.errors?.[0]?.instancePath} ${fits.errors?.[0]?.message})` : what); }
    check(`the schemas: ${kind.name}, everything the app would not keep is marked`, !missed.length, `${asked.filter((a) => !a[2]).length} files, missed ${some(missed)}`);
    check(`the schemas: ${kind.name}, nothing the app keeps is`, !fussy.length, `${asked.filter((a) => a[2]).length} files, marked ${some(fussy)}`);
  }
});

// ── The page ──────────────────────────────────────────────────────────

/** Whether a line says a number: "86,400", "0–60", "−0.5" and "±1" are all said, and −100 does not say 100. */
function saysNumber(line, n) {
  const plain = line.replace(/[−‒]/g, '-').replace(/(\d),(?=\d{3}\b)/g, '$1');
  // A dash with a number before it is a "to", not a minus.
  return [...plain.matchAll(/(±|(?<!\d ?)-)?(\d+(?:\.\d+)?)/g)].some(([, sign, digits]) => Number(digits) === Math.abs(n) && (n === 0 || sign === '±' || (n < 0) === (sign === '-')));
}

group('page', 'the page', [PAGE], () => {
  const page = readFileSync(PAGE, 'utf8'), lines = page.split('\n');
  const about = (field) => lines.filter((l) => l.includes(`\`${field}\``));
  const inSettings = (path) => path.some((k, i) => (k === 'settings' || k === 'controls') && i < path.length - 1) && !path.includes('sceneMappings');
  const all = KINDS.flatMap((kind) => [...places(kind.good)].filter(([p]) => typeof p[p.length - 1] === 'string' && !inSettings(p)).map(([p]) => [kind, p]));
  /** The part of the page about one kind: from its `## ` heading to the next. */
  const HEADS = { look: /^## .*\blooks?\b/i, sequence: /^## .*\bsequences?\b/i, setlist: /^## .*\bset ?lists?\b/i, liquid: /^## .*\bliquids?\b/i, songshow: /^## .*\bsong ?shows?\b/i };
  const part = (id) => { const from = lines.findIndex((l) => HEADS[id].test(l)), to = lines.findIndex((l, i) => i > from && l.startsWith('## ')); return from < 0 ? [] : lines.slice(from, to < 0 ? undefined : to); };
  const parts = KINDS.filter((k) => !part(k.id).length).map((k) => k.id);
  check('the page: each kind has a part of its own, with its name in the heading', !parts.length, `missing ${some(parts)}`);
  const names = [...new Set(all.map(([, p]) => p[p.length - 1])), 'made', 'by', 'about', 'terms', 'maker', 'lock'];
  const unsaid = names.filter((n) => !about(n).length);
  check('the page: every field has its name on it', !unsaid.length, `${names.length} fields, missing ${some(unsaid, 12)}`);

  // Where a song show's `value` stops is a matter of the dial its `key` names, so it has no two ends to print.
  const numbers = new Set(all.flatMap(([kind, p]) => { const e = p[p.length - 1] !== 'value' && ends.get(`${kind.id} ${at(p)}`); return e ? [`${p[p.length - 1]} ${e.join(' ')}`] : []; }));
  const endless = [...numbers].filter((s) => { const [f, lo, hi] = s.split(' '); return !about(f).some((l) => saysNumber(l, Number(lo)) && saysNumber(l, Number(hi))); });
  check('the page: a number has both its ends on the line that names it', numbers.size > 20 && !endless.length, `${numbers.size} numbers, missing ${some(endless, 12)}`);

  const texts = new Set(all.flatMap(([kind, p]) => { const n = lengths.get(`${kind.id} ${at(p)}`); return n ? [`${p[p.length - 1]} ${n}`] : []; }));
  texts.add(`id ${LETTERS_IN_AN_ID}`);
  for (const [name, , path, most] of COUNTS) if (KINDS.some((k) => k.name === name)) texts.add(`${path[path.length - 1]} ${most}`);
  for (const [field, most] of shortLists) texts.add(`${field} ${most}`);
  /*
    A name is 200 letters on a look and 40 on a liquid, and a page that says
    both in one place has not said which. Where a field ends in different places
    in different kinds, each kind's part has to say its own.
  */
  const differ = [];
  for (const [table, of, both] of [[ends, (v) => v, 'ends'], [lengths, (v) => [v], 'letters']]) {
    const by = new Map();
    for (const [kind, p] of all) { const v = table.get(`${kind.id} ${at(p)}`), f = p[p.length - 1]; if (v && f !== 'value') { if (!by.has(f)) by.set(f, new Map()); if (!by.get(f).has(String(v))) by.get(f).set(String(v), [kind.id, of(v)]); } }
    for (const [f, ranges] of by) if (new Set([...ranges.values()].map(([k]) => k)).size > 1) for (const [id, v] of ranges.values()) differ.push([f, id, v, both]);
  }
  const unclear = differ.filter(([f, id, v]) => !part(id).some((l) => l.includes(`\`${f}\``) && v.every((n) => saysNumber(l, n))));
  check('the page: a field that ends in different places in different kinds is told in each', differ.length > 3 && !unclear.length, `${differ.length} of them, missing ${some(unclear.map(([f, id, v, both]) => `${f} in ${id}, ${v.join(' to ')} ${both}`))}`);
  const longer = [...texts].filter((s) => { const [f, n] = s.split(' '); return !about(f).some((l) => saysNumber(l, Number(n))); });
  check('the page: how long a text may be and how many a list may hold, on the line that names it', texts.size > 12 && !longer.length, `${texts.size} limits, missing ${some(longer, 12)}`);

  const words = Object.entries(WORDS).flatMap(([f, list]) => list.split(' ').map((w) => [f, w])).filter(([, w]) => !page.includes(`\`${w}\``));
  check('the page: every word a field takes is on it', !words.length, `missing ${some(words.map(([f, w]) => `${f} ${w}`), 12)}`);

  // A field or a word the app does not have is worse than one left out: a maker writes it and nothing happens.
  const known = new Set([...names, ...EVERY_WORD, ...Object.keys(DEFAULT_SETTINGS), ...KINDS.flatMap((k) => [k.good.format, k.good.kind]), 'id', '$schema', 'all', 'true', 'false', 'null', 'node', 'json']);
  const invented = [...new Set([...page.replace(/```[\s\S]*?```/g, '').matchAll(/`([$a-zA-Z][a-zA-Z-]*[a-zA-Z])`/g)].map((m) => m[1]))].filter((w) => !known.has(w));
  check('the page: no field and no word on it is one the app does not have', !invented.length, some(invented, 12));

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
  const NAMES_IT = new Set(['format', 'kind']);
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
        fussy.push(...named.filter((p) => p !== c.under && !want.includes(p) && c.block[p.slice(c.under.length + 1)] !== '').map((p) => `${p}, ${c.what.split(', ').pop()}`));
      } else if (!c.wrong) { if (named.length) fussy.push(`${c.what}: ${named[0]} “${a.wrong[0].says.slice(0, 60)}”`); } else {
        /*
          The place that was spoilt, or a place the app dropped for it, and
          nowhere else. With `advance` taken out it is `advanceSection` that is
          lost, and either is a fair thing to name. Something that is there and
          bad has to be named itself, though: "shows.0.actions.2" for a wrong
          `nth` in it leaves a person looking. One of a pair of numbers may be
          told of by the pair, and a file with no format to go by is told of
          as a whole: nobody can say which kind it was meant to be.
        */
        const path = c.where, own = [at(path), ...(typeof path[path.length - 1] === 'number' ? [at(path.slice(0, -1))] : [])];
        const here = (n) => own.includes(n) || n.startsWith(`${at(path)}.`), near = (n) => here(n) || c.places.includes(n) || (c.gone && n === at(path.slice(0, -1))) || (n === '' && NAMES_IT.has(at(path)));
        if (!named.length) missed.push(c.what);
        else if (!named.every(near) || !(c.gone || named.some(here) || named.includes(''))) elsewhere.push(`${c.what} → ${named.find((n) => !near(n)) ?? named[0]}`);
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
  const unhelped = cases.flatMap((c, i) => {
    const said = answers[i].wrong, quotes = (w, list) => list.some((x) => new RegExp(`(^|[^a-zA-Z-])${x}($|[^a-zA-Z-])`).test(w.says.replaceAll('nope', '')));
    return said.filter((w) => c.words?.[w.at]?.length && !quotes(w, c.words[w.at])).map((w) => `${w.at}: “${w.says.slice(0, 80)}”`);
  });
  check('the command: a word it does not know is told a word it does', !unhelped.length, some(unhelped));
  const long = cases.map((c, i) => [c, answers[i]]).filter(([c]) => c.most), unsized = long.filter(([c, a]) => !a.wrong.some((w) => saysNumber(w.says, c.most)));
  check('the command: a text too long and a list with too many in it are told how many', long.length > 40 && !unsized.length, `${long.length} files, bad ${some(unsized.map(([c, a]) => `${c.what}: “${a.wrong[0]?.says.slice(0, 80)}”`))}`);
  // A setting that is not there at all and one with the wrong thing in it are mended differently, so they are not one sentence.
  const shape = (w) => w.says.replaceAll(w.at.split('.').pop() || w.says, '…').replace(/["“”'`].*?["“”'`]/g, '…');
  // Asked of a look, which carries every setting: on a stage, the room's are nobody's.
  const shapes = (test) => new Set(cases.flatMap((c, i) => (c.kind === KINDS[0] && test(c) ? answers[i].wrong.map(shape) : [])));
  const strangers = shapes((c) => c.what.endsWith('junk nobody knows')), others = shapes((c) => c.what.endsWith(' true') || c.what.endsWith('as text'));
  check('the command: a field nobody knows and a field with the wrong thing in it are not told the same', strangers.size > 0 && others.size > 0 && ![...strangers].some((s) => others.has(s)), `“${[...strangers][0]?.slice(0, 80)}”, “${[...others][0]?.slice(0, 80)}”`);
  const vague = cases.flatMap((c, i) => (c.far ? answers[i].wrong.filter((w) => { const e = ends.get(`${c.kind.id} ${w.at}`); return e && !(saysNumber(w.says, e[0]) && saysNumber(w.says, e[1])); }) : []));
  const far = cases.reduce((n, c, i) => n + (c.far ? answers[i].wrong.filter((w) => ends.has(`${c.kind.id} ${w.at}`)).length : 0), 0);
  check('the command: a number past its end is told both ends', far > 900 && !vague.length, `${far} numbers, bad ${some(vague.map((w) => `${w.at}: “${w.says.slice(0, 90)}”`))}`);

  /*
    What a person sees, without --json. The same faults in the same words: a
    build that counted a locked file as good here would pass everything above.
    A run for each file, so a line can be laid at its file's door.
  */
  const plainly = [...cases.map((c, i) => [c, answers[i]]).filter(([c], i, l) => i % Math.ceil(l.length / 12) === 0 || c.spots || c.what === 'every setting in settings, a number as text'), ...byHand.map((c, i) => [c, hand[i]]).filter(([c]) => c.what.includes('locked (false)') || c.mark), ...NOT_OURS.slice(0, 4).map(([what, text], i) => [{ what, text }, none[i]])];
  const silent = plainly.flatMap(([c, a]) => {
    const r = node([asFile(c.text)]), clean = !a.wrong.length && a.opens;
    const unsaid = a.wrong.find((w) => !r.stdout.includes(w.says) || (!UNPRINTABLE.test(w.at) && !r.stdout.includes(w.at)));
    return (r.status === 0) === clean && !unsaid ? [] : [`${c.what}: left ${r.status}${unsaid ? `, nothing on ${unsaid.at || 'the file'}` : ''}`];
  });
  check('the command: it says to a person everything it says to a program, and leaves the same', plainly.length > 25 && !silent.length, `${plainly.length} files, bad ${some(silent)}`);
  const good = asFile(cases[0].text), bad = asFile(write(put(put(put(KINDS[0].good, ['settings', 'glwo'], 1), ['name'], '\u001b[31mRed\u202e'), ['settings', '\u001b[2Jx'], 1)));
  const fine = node([good]), both = node([good, bad]);
  check('the command: a good file leaves 0, and says so', fine.status === 0 && fine.stdout.includes(good.split('/').pop()) && !fine.stderr, `left ${fine.status}, “${fine.stdout.trim().slice(0, 80)}”`);
  check('the command: a file with a misspelt setting leaves 1, with the file and the setting named', both.status === 1 && both.stdout.includes(bad.split('/').pop()) && both.stdout.includes('glwo'), `left ${both.status}, “${both.stdout.trim().split('\n').pop().slice(0, 100)}”`);
  check('the command: nothing in a file can write on the screen by itself', !UNPRINTABLE.test(both.stdout) && !UNPRINTABLE.test(both.stderr));
  /*
    A field's name is the file's own writing too, and the place a fault is at is
    made of those names. The sentences were held to 240 letters and the place in
    front of them to nothing, so one name of three million letters filled the
    screen (a reviewer's file, 61b-2). Only the screen's copy is cut.
  */
  const book = node([asFile(write(put(KINDS[0].good, ['settings', 'k'.repeat(100_000)], 1)))]), widest = Math.max(...book.stdout.split('\n').map((l) => l.length));
  check('the command: a field with a name as long as a book is still told in one short line', book.status === 1 && book.stdout.includes('settings.kkk') && widest < 450, `longest line ${widest}`);
  // A look or a sequence with everything but the line that says what it is: the app refuses it, and the maker needs to be told which line.
  const unnamed = KINDS.slice(0, 2).map((k) => { const o = JSON.parse(write(k.good)); const { format } = o; delete o.format; return [k, format, node([asFile(write(o))])]; });
  check('the command: a look or a sequence without its format line is told the line to add', unnamed.every(([, format, r]) => r.status === 1 && r.stdout.includes(`"format": "${format}"`)), unnamed.map(([k, , r]) => `${k.id}: “${r.stdout.trim().split('\n').pop().slice(0, 100)}”`).join(', '));
  const twice = answers.flatMap((a, i) => (new Set(a.wrong.map((w) => `${w.at} ${w.says}`)).size === a.wrong.length ? [] : [cases[i].what]));
  const three = node(['--json', asFile(write(put(KINDS[0].good, ['settings', 'sceneMappings'], [{ feature: 'bass', setting: 'glow', depth: 3, band: [20, 30, 40] }])))]);
  const bands = JSON.parse(three.stdout)[0].wrong.filter((w) => w.at.endsWith('.band')).length;
  check('the command: nothing is told twice', !twice.length && bands === 1, `${answers.length} files, twice in ${some(twice)}; a band of three numbers is told ${bands} time${bands === 1 ? '' : 's'}`);
  const [gone, bare] = [node([join(bench, 'not-there.json')]), node([])];
  check('the command: a file that is not there, and no file at all, are said in words', [gone, bare].every((r) => r.status !== 0 && r.status !== null && /[a-z] [a-z]/i.test(r.stdout + r.stderr) && !JARGON.test(r.stdout + r.stderr)) && (gone.stdout + gone.stderr).includes('not-there.json'), `left ${gone.status} and ${bare.status}`);
  const slow = node(['--json', ...NOT_OURS.map(([, t]) => asFile(t))]);
  check('the command: the biggest and the deepest are answered in ten seconds', slow.ms < 10_000, `${Math.round(slow.ms)} ms`);
});

// ── The examples ──────────────────────────────────────────────────────

/** What a file says, without what it calls itself: each place and its value. */
const says = (o) => new Map([...places(o)].filter(([p, v]) => !isObj(v) && !/^(format|kind|version|id|name|description|createdAt|notes|\$schema)$/.test(p[p.length - 1]) && !p.includes('made')).map(([p, v]) => [at(p), v]));
/** The same thing said: a number within a tenth of the other is, or a copy with every dial nudged would be a new example. */
const same = (a, b) => (typeof a === 'number' && typeof b === 'number' ? Math.abs(a - b) <= 0.1 * Math.max(Math.abs(a), Math.abs(b)) : a === b);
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
  if (SCHEMAS.every((f) => existsSync(f))) {
    const fits = compiled().checks, unfit = read.filter((r) => r.kind && !fits.get(r.kind.schema)?.(r.o)).map((r) => r.name);
    check('the examples: they fit the schemas', !unfit.length, some(unfit));
  }
  if (existsSync(COMMAND)) {
    const r = node(names.map((n) => join(process.cwd(), FILES, n)));
    check('the examples: the command finds nothing wrong with them', r.status === 0, `left ${r.status}${r.status ? `, ${(r.stdout + r.stderr).trim().slice(0, 200)}` : ''}`);
  }
  const big = read.filter((r) => r.body.length > 8000 || r.body.split('\n').length > 250);
  check('the examples: each is short enough to read', !big.length, `longest ${Math.max(0, ...read.map((r) => r.body.length))} letters; over 8,000 letters or 250 lines ${some(big.map((r) => r.name))}`);
  const alike = each.flatMap(([k, l]) => l.flatMap((a, i) => l.slice(i + 1).map((b) => {
    const [x, y] = [says(a.o), says(b.o)], both = [...x].filter(([p, v]) => y.has(p) && same(v, y.get(p))).length;
    return [`${k.id}: ${a.name} and ${b.name}`, both / Math.max(1, Math.min(x.size, y.size))];
  })));
  check('the examples: no two of a kind are the same thing twice', alike.length > 0 && alike.every(([, s]) => s <= 0.5), alike.map(([n, s]) => `${n} share ${Math.round(s * 100)}%`).join('; '));
  // Enough in it to learn from: a look with one setting is a file, and no example.
  const enough = { look: (o) => Object.keys(o.settings).filter((k) => JSON.stringify(o.settings[k]) !== JSON.stringify(DEFAULT_SETTINGS[k])).length >= 6, sequence: (o) => o.sequence.stages.length >= 3 && new Set(o.sequence.stages.map((s) => s.presetId)).size >= 2, setlist: (o) => o.items.length >= 3, liquid: (o) => o.liquids.some((l) => Object.keys(l.behaviour ?? {}).length >= 2), songshow: (o) => o.shows.some((s) => (s.actions ?? []).length >= 3) };
  const thin = read.filter((r) => r.kept && !enough[r.kind.id](r.o));
  check('the examples: each has enough in it to learn from', !thin.length, `too little in ${some(thin.map((r) => r.name))}`);
  // A look, saved look or sequence the file names has to be ours or in the file: the reader has nothing of the maker's.
  const strays = read.filter((r) => r.kept).flatMap((r) => {
    const mine = new Set([...(r.o.presets ?? []), ...(r.o.looks ?? []), ...(r.o.sequences ?? [])].map((x) => x.id));
    return [...places(r.o)].filter(([p, v]) => typeof v === 'string' && (['presetId', 'look', 'saved', 'sequence', 'fromPreset'].includes(p[p.length - 1]) || (p[p.length - 1] === 'id' && p[p.length - 2] === 'look'))).filter(([, v]) => !mine.has(v) && !sets.has(v) && !builtIn.has(v)).map(([p, v]) => `${r.name}: ${at(p)} is ${v}`);
  });
  check('the examples: everything they name is in the file or in ChromaGlass', !strays.length, some(strays));

  // A step does its one thing and stays done, so an example that goes in has to come back out: a zoom left in or a mirror
  // left on is a mistake a copy would carry, and Fade to black takes the room's own dimmer down, into the next song too.
  // For the same reason each show opens with the light up. And only a step that does something new each time is counted by kicks.
  const stuck = read.filter((r) => r.kept && r.o.shows).flatMap((r) => r.o.shows.flatMap(({ actions }) => {
    const does = (what, ok) => actions.some((a) => a.what.do === what && ok(a));
    return [
      does('kaleidoscope', (a) => a.what.folds > 1) && !does('kaleidoscope', (a) => a.what.folds < 2) && 'the mirror stays on',
      does('zoom', (a) => a.what.zoom > 1) && !does('zoom', (a) => a.what.zoom <= 1) && 'the zoom stays in',
      !does('lights-up', (a) => a.when.at === 'start') && 'it does not start with the light up',
      actions.some((a) => a.when.at === 'kick' && !['dyes', 'burst', 'pour', 'seed'].includes(a.what.do)) && 'a step counted by kicks does nothing the second time',
    ].filter(Boolean).map((why) => `${r.name}: ${why}`);
  }));
  check('the examples: a song show puts back what it changes, and starts with the light up', !stuck.length, some(stuck));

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

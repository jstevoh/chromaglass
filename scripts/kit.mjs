/**
 * The kit for outside builders, held to its contract (`npm run kit`, PLAN 61a-1).
 *
 * docs/link.md says how a gadget talks to ChromaGlass. This holds the four
 * things a builder gets with it, and the two that travel with a shared file,
 * to what that page says. It was written before any of them, so that each can
 * be made by someone who has only the page and this command. A group that is
 * not built yet is named in `--owed=…` in scripts/checks.json, prints one line
 * with its number, and fails nothing. Whoever builds it takes its id out of
 * that list in the same PR; and if they forget, the line fails, because a
 * check that is owed and passes is a check nobody is holding.
 *
 *   stand-in  kit/pretend.mjs, the pretend ChromaGlass (61a-7; scripts/kitstand.mjs)
 *   dials     kit/dials.json, every dial a gadget may turn (61a-5; here)
 *   byline    `by` and `about` kept through the five files (61b-3; scripts/kitfiles.mjs)
 *   made      the rest of the `made` block, and other makers' things inside a file (61b-3)
 *   lock      a locked file refused whole (61b-3)
 *   examples  the web page, the strip and the knobs (61a-8; scripts/kitexamples.mjs)
 *   page      kit/paste.md, the one page to build from (61a-9; here)
 *
 * What is owed for is told apart from what is broken. `stand-in`, `dials`,
 * `examples` and `page` are owed while their files are not there: a file that
 * is there is asked everything. `byline`, `made` and `lock` are owed while
 * exactly as many lines hold as held on the day this was written (0, 3 and 0:
 * a set list and a song-show file already pass on what they carry untouched),
 * so a reader that changes in between is noticed either way.
 *
 * `--only=dials,page` asks for those groups alone, for whoever is building one. CI
 * asks in two halves that way, because `stand-in` and `examples` open a page and
 * the shard the rest runs in has no Chromium (61a-7 went red there on its first
 * run); the first line below fails if a group is in neither half.
 *
 * Proved before it was merged with a throwaway build of each part, since a
 * check nobody has seen pass may be asking for something impossible: the
 * numbers are in docs/plan/log/2026-12/26-61a-1-link-contract.md. Node, and
 * Chromium for the two pages; no WebGPU and no build of the app.
 */
import { build } from 'esbuild';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright';
import { launchChromium } from './chromium.mjs';
import { port } from './ports.mjs';
import { DENIED, REFUSED, roomKeys, wordsMissingFrom } from './linkscript.mjs';
import { APP_FILES, fileRows } from './kitfiles.mjs';
import { standRows } from './kitstand.mjs';
import { EXAMPLES, exampleRows } from './kitexamples.mjs';

const PORTS = [port(5751, 'KIT_PORT'), port(5752, 'KIT_PORT_B'), port(5753, 'KIT_PORT_C')];
const IDS = ['stand-in', 'dials', 'byline', 'made', 'lock', 'examples', 'page'];
const listed = (flag) => new Set((process.argv.find((a) => a.startsWith(`--${flag}=`))?.slice(flag.length + 3) ?? '').split(',').filter(Boolean));
const owed = listed('owed'), only = listed('only');
for (const id of [...owed, ...only]) if (!IDS.includes(id)) { console.error(`${id}: not one of ${IDS.join(', ')}`); process.exit(2); }
const wanted = (id) => !only.size || only.has(id);

let passed = 0, failed = 0, waiting = 0;
const check = (name, ok, detail = '') => { ok ? passed++ : failed++; console.log(`${ok ? ' ok  ' : ' FAIL'} ${name}${detail ? ` — ${detail}` : ''}`); };

const asked = JSON.parse(readFileSync('scripts/checks.json', 'utf8')).checks.map((c) => c.run).filter((r) => /^npm run kit\b/.test(r));
const left = IDS.filter((id) => !asked.some((r) => { const o = r.match(/--only=(\S+)/); return !o || o[1].split(',').includes(id); }));
check('every part of the kit is asked for by a check in scripts/checks.json', !left.length, left.length ? `no check asks for ${left.join(', ')}` : `${IDS.length} parts, ${asked.length} checks`);

/**
 * One group's rows. Not owed, every row is a line. Owed, it is one line with
 * its number; `asBefore` says whether the miss is the one it is owed for, and
 * any other miss is printed whole and fails, as is a group with nothing left
 * to owe.
 */
function group(id, what, rows, asBefore) {
  const right = rows.filter((r) => r[1]).length;
  if (owed.has(id) && right < rows.length && asBefore) { waiting++; console.log(` owed  ${what} — ${right} of ${rows.length}: ${rows.find((r) => !r[1])[0]} (${rows.find((r) => !r[1])[2]})`); return; }
  for (const [name, ok, detail] of rows) check(`${what}: ${name}`, ok, detail);
  if (owed.has(id)) check(`${what} is owed`, false, right === rows.length ? `all ${right} pass, so nothing is: take "${id}" out of --owed` : 'but this is not the miss it is owed for: finish it, and take it out of --owed');
}
/** A group that is owed for as long as its files are not there. */
async function filesGroup(id, what, files, rows) {
  if (!wanted(id)) return;
  const missing = files.filter((f) => !existsSync(f));
  if (missing.length === files.length) return group(id, what, files.map((f) => [`${f} is there`, false, 'missing']), true);
  group(id, what, await rows(), false);
}

// The app's own readers and tables, as Node can run them.
const appFile = 'node_modules/.cache/kit-app.mjs';
mkdirSync('node_modules/.cache', { recursive: true });
await build({
  stdin: { contents: `${APP_FILES}\nexport { PIN_RANGE } from './src/lib/deskPins';`, resolveDir: process.cwd(), loader: 'ts' },
  bundle: true, platform: 'node', format: 'esm', logLevel: 'warning', outfile: appFile,
});
const app = await import(pathToFileURL(resolve(appFile)).href);

const doc = readFileSync('docs/link.md', 'utf8');
const missing = wordsMissingFrom(doc);
check("the contract's page has every refusal, in the words these checks ask for", !missing.length, missing[0] ?? 'every row of its two tables, and the lock');

// ── The dials ─────────────────────────────────────────────────────────

const UNITS = ['level', 'switch', 'steps', 'degrees', 'seconds', 'minutes', 'beats', 'bars', 'turns a minute', 'hertz', 'millilitres', 'nanometres', 'millimetres'];
/**
 * The dials whose unit is not a matter of taste, read off the desk's own label
 * and help line for each ("Minutes per step", "in degrees", "How many bars").
 * Everything else about a dial can be compared with the app's table; its unit
 * is the one thing the app does not hold as data, so a file that called every
 * dial a `level` would match the table perfectly and tell a knob-builder
 * nothing. A new dial with a unit goes in the list it belongs to.
 */
const UNIT_OF = {
  degrees: 'analyserAngle cellophaneAngle colorizerTurn cometAngle cutHue dropLight feedbackGlassTurn feedbackHue feedbackTurn glassSmearAngle moireAngle prismAngle rheinbergInner rheinbergOuter sideLightAngle sideLightHue soapFilmAngle soapFilmTilt tankHue tiltDirection vortexAngle vortexHueA vortexHueB',
  seconds: 'dryTime glowRecharge macroHold',
  minutes: 'hueJourney',
  beats: 'spinBeats',
  bars: 'lfo1Bars lfo2Bars lfo3Bars lfo4Bars',
  'turns a minute': 'gelSpeed moireSpin spinRpm',
  hertz: 'faradayHz faradayHz2 faradayRock',
  millilitres: 'liquidMl',
  nanometres: 'soapFilmThin',
  millimetres: 'moireGap',
  steps: 'lensType cellophaneLayers colorizerBands kaleidoscope spinAuto',
  level: 'oilTension advection beatSqueeze exposure',
};
const room = new Set(roomKeys());
const dialKeys = [...app.PIN_RANGE.keys()].filter((k) => !room.has(k)).sort();

await filesGroup('dials', 'the dials', ['kit/dials.json'], () => {
  const dials = JSON.parse(readFileSync('kit/dials.json', 'utf8'));
  const has = Object.keys(dials);
  const lost = dialKeys.filter((k) => !(k in dials)), extra = has.filter((k) => !dialKeys.includes(k));
  const both = dialKeys.filter((k) => k in dials);
  const rows = [['every dial the app has is in the file, and nothing else', !lost.length && !extra.length, `${both.length} of ${dialKeys.length}${lost.length ? `, missing ${lost.slice(0, 5).join(', ')}` : ''}${extra.length ? `, not a dial: ${extra.slice(0, 5).join(', ')}` : ''}`]];
  const leak = has.filter((k) => room.has(k));
  rows.push(["none of the room's settings is", !leak.length, leak.length ? leak.slice(0, 5).join(', ') : `${room.size} looked for`]);
  const want = (k) => { const s = app.PIN_RANGE.get(k); return { words: s.label, min: s.min, max: s.max, default: app.DEFAULT_SETTINGS[k], ...(s.step === undefined ? {} : { step: s.step }) }; };
  for (const [field, what] of [['words', "each is called what the desk calls it"], ['min', 'each starts where the desk does'], ['max', 'each ends where the desk does'], ['default', "each default is the app's"], ['step', 'each has the step the desk has, or none']]) {
    const off = both.filter((k) => dials[k][field] !== want(k)[field]);
    rows.push([what, both.length > 0 && !off.length, `${both.length - off.length} of ${both.length}${off.length ? `; ${off[0]} says ${JSON.stringify(dials[off[0]][field])}, the app ${JSON.stringify(want(off[0])[field])}` : ''}`]);
  }
  const odd = both.filter((k) => !UNITS.includes(dials[k].unit) || Object.keys(dials[k]).some((f) => !['words', 'min', 'max', 'default', 'unit', 'step'].includes(f)));
  rows.push(["each has one of the page's units, and no field the page does not name", !odd.length, odd.length ? `${odd[0]}: ${JSON.stringify(dials[odd[0]])}` : `${new Set(both.map((k) => dials[k].unit)).size} units used`]);
  const toggles = both.filter((k) => { const s = want(k); return (s.min === 0 && s.max === 1 && s.step === 1) !== (dials[k].unit === 'switch'); });
  rows.push(['a switch is a dial with only 0 and 1, and every such dial is one', !toggles.length, toggles.join(', ') || `${both.filter((k) => dials[k].unit === 'switch').length} switches`]);
  const pairs = Object.entries(UNIT_OF).flatMap(([unit, keys]) => keys.split(' ').map((k) => [k, unit]));
  const wrong = pairs.filter(([k, unit]) => dials[k]?.unit !== unit);
  rows.push(['the ones whose unit the desk says are in it', !wrong.length, `${pairs.length - wrong.length} of ${pairs.length}${wrong.length ? `; ${wrong[0][0]} says ${dials[wrong[0][0]]?.unit}, the desk ${wrong[0][1]}` : ''}`]);
  return rows;
});

// ── Who made it, and the lock ─────────────────────────────────────────

if (['byline', 'made', 'lock'].some(wanted)) {
  const rows = fileRows(app);
  for (const [name, ok, detail] of rows.plain) check(`a file as it is today: ${name}`, ok, detail);
  // Before anybody starts, no reader keeps any of the block and every locked
  // file opens. Counting the rows that pass would not say that: a reader that
  // kept `by` and lost `about`, or refused a lock in words of its own, passes
  // no more of them than today's does, and would go on being called owed.
  const today = (id, held, words) => rows[id].filter((r) => r[1]).length === held && rows[id].every((r) => r[1] || words.test(r[2]));
  if (wanted('byline')) group('byline', 'who made it', rows.byline, today('byline', 0, /^nothing( and nothing)?$/));
  if (wanted('made')) group('made', 'the rest of the made block', rows.made, today('made', 3, /^(nothing|by 81, about 401, .*)$/));
  if (wanted('lock')) group('lock', 'the lock', rows.lock, today('lock', 0, /^(0 of \d+ refused; )?it opened$/));
}

// ── The page to build from ────────────────────────────────────────────

await filesGroup('page', 'the page to build from', ['kit/paste.md'], () => {
  const page = readFileSync('kit/paste.md', 'utf8');
  // What a gadget's builder is given is the contract without its first note,
  // which is about this repository, and without the show's own side.
  const from = doc.indexOf('A gadget is anything on the same network'), to = doc.indexOf('## Inside the laptop');
  const open = doc.slice(from, to).trim();
  const lines = open.split('\n').filter((l) => l.trim());
  const gone = lines.filter((l) => !page.includes(l));
  const rows = [['it holds the contract, word for word and in one piece', from > 0 && to > from && page.includes(open), `${lines.length - gone.length} of ${lines.length} lines${gone.length ? `; the first missing: ${gone[0].slice(0, 80)}` : page.includes(open) ? '' : ', but not together'}`]];
  const said = (k) => { const s = app.PIN_RANGE.get(k); return page.split('\n').some((l) => l.includes(`\`${k}\``) && l.includes(s.label) && [s.min, s.max].every((v) => new RegExp(`(^|[^\\d.])${String(v).replace('-', '[-−]').replace('.', '\\.')}([^\\d.]|\\.?$|\\.\\s)`).test(l))); };
  const silent = dialKeys.filter((k) => !said(k));
  rows.push(['it has a line for every dial, with its name on the desk and its range', !silent.length, `${dialKeys.length - silent.length} of ${dialKeys.length}${silent.length ? `; no line for ${silent.slice(0, 4).join(', ')}` : ''}`]);
  // The line above asks only for a name and a range, so a page left behind by a
  // changed default passed it: Oil Beads written as 0.99 degrees (the app says
  // 0.07, no unit) and every line here was still ok (61a-9b). It had happened to
  // `kit/dials.json` a day earlier, when a default moved and nobody ran a build.
  // The table's own columns are read by their headings, so a column that moves is
  // followed and one that goes missing is a failure, not a pass.
  const cells = (l) => l.trim().split('|').slice(1, -1).map((c) => c.trim());
  const table = page.split('\n').filter((l) => l.trim().startsWith('|')).map(cells);
  const head = table.find((c) => c.includes('Default') && c.includes('Unit')) ?? [];
  const at = [head.indexOf('Default'), head.indexOf('Unit')];
  const filed = JSON.parse(readFileSync('kit/dials.json', 'utf8'));
  const stale = dialKeys.filter((k) => {
    const row = table.find((c) => c[0] === `\`${k}\``);
    const { step } = app.PIN_RANGE.get(k);
    const unit = `${filed[k]?.unit}${step === undefined ? '' : ` (step ${step})`}`;
    return !row || at[0] < 0 || row[at[0]] !== String(app.DEFAULT_SETTINGS[k]) || row[at[1]] !== unit;
  });
  rows.push(["each default is the app's, and each unit and step the file of dials'", !stale.length, `${dialKeys.length - stale.length} of ${dialKeys.length}${stale.length ? `; not so for ${stale.slice(0, 4).join(', ')}` : ''}`]);
  // The page is read away from this repository, so a link to a file beside
  // `docs/link.md` leads nowhere (it had one, to osc.md). A link may go to the
  // web, to a heading on the page itself, or to a file the kit carries.
  const heads = new Set([...page.matchAll(/^#+ (.+)$/gm)].map((m) => m[1].toLowerCase().replace(/[^\p{L}\p{N} _-]/gu, '').replace(/ /g, '-')));
  const links = [...page.matchAll(/\]\(([^)\s]+)\)/g)].map((m) => m[1]);
  const lost = links.filter((l) => !(/^https:\/\//.test(l) || (l.startsWith('#') ? heads.has(l.slice(1)) : existsSync(`kit/${l}`))));
  rows.push(['every link in it leads somewhere without this repository', links.length > 0 && !lost.length, `${links.length - lost.length} of ${links.length}${lost.length ? `; nowhere: ${lost.join(', ')}` : ''}`]);
  // 61a-9's cold build gave this page and nothing else to fresh readers. Each
  // stopped to guess what to do when a message was refused: the table named
  // seventeen refusals and what to do about none of them.
  const deeds = ['## Joining', '### What is refused'].map((h) => { const t = page.slice(page.indexOf(`\n${h}`)).split('\n'); const i = t.findIndex((l) => /^\| `reason` \| `words` \|/.test(l)); const rowsOf = []; for (let n = i + 2; i >= 0 && t[n]?.startsWith('|'); n++) rowsOf.push(cells(t[n])); return { h, what: i < 0 ? -1 : cells(t[i]).indexOf('What to do'), rowsOf }; });
  const asked = deeds.flatMap((d) => d.rowsOf.map((c) => ({ reason: c[0], does: d.what > 0 && /^[A-Z].{3,}/.test(c[d.what] ?? '') })));
  const idle = asked.filter((r) => !r.does);
  // Every one the contract has, and `pace` twice: a table cut short by a blank line must not pass on the rows above it.
  const due = Object.keys(DENIED).length + Object.keys(REFUSED).length + 1;
  rows.push(['every refusal says what the gadget should do', asked.length === due && !idle.length, `${asked.length - idle.length} of ${due}${idle.length ? `; not ${idle.slice(0, 4).map((r) => r.reason).join(', ')}` : ''}`]);
  // An example is what an assistant copies. One that is not JSON, or an answer
  // that leaves out what the contract says it carries, is copied all the same.
  const shown = [...page.matchAll(/```json\n([\s\S]*?)```/g)].flatMap((m) => m[1].trim().split(/\n(?=\{)/)).map((t) => { try { return JSON.parse(t.startsWith('{') ? t : `{${t}}`); } catch { return { broken: t.slice(0, 50) }; } });
  const broken = shown.filter((m) => m.broken);
  rows.push(['every example on it is JSON', shown.length > 9 && !broken.length && page.split('\n').filter((l) => l === '```json').length * 2 === page.split('\n').filter((l) => l.startsWith('```')).length, `${shown.length - broken.length} of ${shown.length}${broken.length ? `; not: ${broken[0].broken}` : ''}`]);
  const asks = shown.filter((m) => m.type === 'dial' && m.id), told = (m) => shown.find((r) => r.type === 'answer' && r.id === m.id);
  const apart = asks.filter((m) => JSON.stringify(told(m)?.dials) !== JSON.stringify(m.dials));
  rows.push(['the answer it shows to a dial carries the dials that were asked for', asks.length > 0 && !apart.length, `${asks.length - apart.length} of ${asks.length}${apart.length ? `; to ${JSON.stringify(apart[0].dials)} it shows ${JSON.stringify(told(apart[0])?.dials ?? null)}` : ''}`]);
  const inside = ['## Inside the laptop', 'CHROMAGLASS_DEVICES_FILE', 'device-list', 'device-allow', 'device-forget', 'PLAN '].filter((w) => page.includes(w));
  const rooms = [...room].filter((k) => page.includes(`\`${k}\``));
  rows.push(["it says nothing of the show's own side or the room's settings", !inside.length && !rooms.length, [...inside, ...rooms].slice(0, 4).join(', ') || 'none of it'], ['it is short enough to paste', page.length < 100_000, `${Math.round(page.length / 1000)} thousand letters, the most is 100`]);
  return rows;
});

// ── The stand-in and the examples ─────────────────────────────────────

let browser = null;
const inBrowser = async (run) => { browser ??= await launchChromium(chromium); return run(browser); };
await filesGroup('stand-in', 'the pretend ChromaGlass', ['kit/pretend.mjs'], () => inBrowser((b) => standRows(b, PORTS)));
await filesGroup('examples', 'the examples', EXAMPLES, () => inBrowser((b) => exampleRows(b, PORTS[0])));
await browser?.close();

console.log(`\n${failed ? `${failed} of ${passed + failed} failed` : `all ${passed} passed`}${waiting ? `, ${waiting} owed` : ''}`);
process.exit(failed ? 1 : 0);

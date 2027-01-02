/**
 * The add-on panel, held to what it has to do (`npm run addonpanel`, PLAN
 * 61c-2), and written before it was built.
 *
 * An add-on is a stranger's script, and until this piece nothing in the app
 * turned one on: 61c-1 built the wall it runs behind and the doors
 * (`addonOn`, `addonOff`, `addonsOff`, `subscribeAddons` in
 * src/app/addonsNow.ts). What is missing is all that a performer sees of it.
 * Each part is a group here:
 *
 *   file      one file, `*.chromaglass-addon.json`, opened by `readAddonFile(text)`
 *             in src/lib/addonFile.ts, which gives `{ addon, warnings }` or throws a
 *             plain Error whose message is a sentence (docs/addons.md, "The file")
 *   desk      the panel on the laptop: a row each, a switch, its dials, stop them all
 *   phone     the same on the app's phone layout
 *   midi      an add-on's dial learned from a knob, as any other dial is
 *   opening   every one off when a show opens, and still there
 *   set       a set list's item turns on the ones it was given, and the next one off
 *
 * A group that is not built yet is named in `--owed=…` in scripts/checks.json,
 * prints one line, and fails nothing. Whoever builds it takes its id out of
 * that list in the same PR; if they forget, the group fails for it. A group is
 * owed for as long as the one name it cannot do without (`MARK` below) is
 * nowhere in the app: after that, or once its id is out of the list, it is
 * asked everything, so half a panel is red and not owed.
 *
 * What the check looks for on the screen (`data-testid`, unless it says otherwise):
 *
 *   `addons`                  the desk panel's id: "Add-ons" in the panel browser
 *   `addons-panel`            the panel itself, on either layout
 *   `phone-addons`            on the phone, the card under More that holds it
 *   `addon-file`              the file picker's own input
 *   `addon-error`             why a file was not taken; gone when one is
 *   `addon-row`               one a file, `data-addon` its made id. In it:
 *     `addon-switch`            role switch, `aria-checked`
 *     `addon-words`             why one ended, when it was not the performer
 *     `addon-waiting`           what it waits for, while the performer has a dial it wants
 *     `addon-remove`            takes it out
 *     `[data-dial="<key>"]`     holds that dial's `input[type=range]`
 *   `addons-stop-all`         on the desk and on the phone's own screen, while one runs
 *   `midi-tab-addons`         the MIDI panel's tab
 *   `midi-learn-addon:<made id>:<dial key>`   its learn button
 *   `cue-menu-addons`         in a set item's menu: keep the ones that are on now
 *
 * And three shapes that travel: a MIDI map's target `{ kind: 'addon', addon:
 * <made id>, dial: <key> }`; a set item's `addons: [<made id>, …]`, four at
 * most; and an add-on's luck (`Math.random`), which starts from `seedOf(made
 * id)` whatever shorter name the show server knows it by, because `kit try`
 * (61c-4) has only the file to go on and has to make the same moves.
 *
 * The phone remote, a phone that controls a laptop over the network, has no
 * add-ons in it yet and is not asked for any (61c-6).
 *
 * `--only=file,desk` asks for those groups alone. Node for `file`; the rest
 * need `npm run build` first, and Chromium with no GPU. Proved before it was
 * merged against a throwaway build of the panel, whole and with one rule at a
 * time taken out: docs/plan/log/2026-12/27-61c-2-addon-checks.md.
 */
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { DICE, fileRows, fromApp, swirl } from './addonfiles.mjs';
import { KNOB, THREE, deskRows, midiRows, openShow, openingRows, phoneRows, setRows } from './addondesk.mjs';
import { launchChromium } from './chromium.mjs';
import { port } from './ports.mjs';

const PORTS = { desk: port(5781, 'ADDONPANEL_PORT'), phone: port(5782, 'ADDONPANEL_PORT_B'), midi: port(5783, 'ADDONPANEL_PORT_C'), opening: port(5784, 'ADDONPANEL_PORT_D'), set: port(5785, 'ADDONPANEL_PORT_E') };
/** What each group is called, and the one name it cannot be built without: a file, or a name on the screen. */
const MARK = {
  file: ['the add-on’s file', 'readAddonFile'], desk: ['the panel on the desk', 'addons-panel'], phone: ['the panel on the phone', 'phone-addons'],
  midi: ['its dials on a knob', "kind: 'addon'"], opening: ['a show opens with them off', 'addons-panel'], set: ['a set list turns them on', 'cue-menu-addons'],
};
const IDS = Object.keys(MARK);
const listed = (flag) => new Set((process.argv.find((a) => a.startsWith(`--${flag}=`))?.slice(flag.length + 3) ?? '').split(',').filter(Boolean));
const owed = listed('owed'), only = listed('only');
for (const id of [...owed, ...only]) if (!IDS.includes(id)) { console.error(`${id}: not one of ${IDS.join(', ')}`); process.exit(2); }

const source = readdirSync('src', { recursive: true }).filter((f) => /\.tsx?$/.test(f)).map((f) => readFileSync(join('src', f), 'utf8')).join('\n');
const there = (name) => source.includes(name);

let passed = 0, failed = 0, waiting = 0;
const check = (name, ok, detail = '') => { ok ? passed++ : failed++; console.log(`${ok ? ' ok  ' : ' FAIL'} ${name}${detail ? ` — ${detail}` : ''}`); };
function group(id, rows) {
  const [what, mark] = MARK[id];
  if (!rows) { waiting++; console.log(` owed  ${what} — ${mark} is nowhere in src/`); return; }
  for (const [name, ok, detail] of rows) check(`${what}: ${name}`, ok, detail);
  if (owed.has(id)) check(`${what} is owed`, false, rows.every((r) => r[1]) ? `all ${rows.length} pass, so nothing is: take "${id}" out of --owed` : 'but it has been started: finish it, and take it out of --owed');
}

/** The reader's rows, or the one that says there is no reader. */
async function readerRows() {
  if (!existsSync('src/lib/addonFile.ts')) return [['src/lib/addonFile.ts is there', false, 'missing']];
  const { readAddonFile } = await fromApp('addon-file', "export { readAddonFile } from './src/lib/addonFile';");
  return readAddonFile ? fileRows(readAddonFile) : [['it exports readAddonFile', false, 'missing']];
}

// ── What travels: read in Node ────────────────────────────────────────

const ID = swirl().made.id;
async function mapRows() {
  const { parseMidiMap, serializeMidiMap } = await fromApp('addon-midi', "export { parseMidiMap, serializeMidiMap } from './src/lib/midi';");
  const map = (...targets) => JSON.stringify({ format: 'chromaglass-midi', version: 1, name: 'one', bindings: targets.map((target, i) => ({ id: `b${i}`, source: { kind: 'cc', channel: 0, number: 20 + i }, target, mode: 'absolute' })) });
  const target = { kind: 'addon', addon: ID, dial: 'amount' }, back = parseMidiMap(serializeMidiMap(parseMidiMap(map(target)))).bindings[0]?.target;
  const bad = parseMidiMap(map({ kind: 'addon' }, { kind: 'addon', addon: 5, dial: 'amount' }, { kind: 'addon', addon: ID }, { kind: 'addon', addon: 'Two Words', dial: 'amount' }, { kind: 'addon', addon: ID, dial: '__proto__' }, { kind: 'addon', addon: ID, dial: { a: 1 } }));
  return [
    ['a MIDI map that is saved and opened keeps it', JSON.stringify(back) === JSON.stringify(target), JSON.stringify(back)],
    ['and one with a target that is no dial leaves that one out', !bad.bindings.length, `${bad.bindings.length} of 6 were let in`],
  ];
}
async function listRows() {
  const { readSetListFile, writeSetListFile } = await fromApp('addon-set', "export { readSetListFile, writeSetListFile } from './src/lib/setList';");
  const file = (addons) => JSON.stringify({ format: 'chromaglass-setlist', version: 1, name: 'One', items: [{ look: 'classic', addons }] });
  const known = () => true, read = (addons) => { const r = readSetListFile(file(addons), known); return { is: r.list?.items[0]?.addons, warns: (r.warnings ?? []).length, r }; };
  const good = read([ID, 'b.c']), again = readSetListFile(writeSetListFile(good.r.list, [], []), known).list?.items[0]?.addons;
  const none = read(undefined), junk = read([ID, 5, 'Two Words', '__proto__', null]), five = read(['a', 'b', 'c', 'd', 'e']);
  return [
    ['a set list’s file keeps which', JSON.stringify([good.is, again]) === JSON.stringify([[ID, 'b.c'], [ID, 'b.c']]) && !good.warns, `${JSON.stringify(good.is)}, and saved again ${JSON.stringify(again)}`],
    ['and says nothing of them when there are none', none.is === undefined && !writeSetListFile(none.r.list, [], []).includes('addons'), JSON.stringify(none.is)],
    ['what is no id is left out of it, and that is said', JSON.stringify(junk.is) === JSON.stringify([ID]) && junk.warns > 0, `${JSON.stringify(junk.is)}, ${junk.warns} warnings`],
    ['no more than four', five.is?.length === 4 && five.warns > 0, `${five.is?.length} of 5, ${five.warns} warnings`],
  ];
}

// ── The app ───────────────────────────────────────────────────────────

/** Where `DICE` lands for its own id, from the same sandbox and the same seed rule as the app's. */
async function luckOf(id) {
  const { createSandbox, seedOf } = await fromApp('addon-box', "export { createSandbox } from './src/addons/sandbox'; export { seedOf } from './src/addons/words';");
  const engine = await WebAssembly.compile(readFileSync('node_modules/@jitl/quickjs-wasmfile-release-sync/dist/emscripten-module.wasm'));
  const box = await createSandbox({ engine, seed: seedOf(id) });
  box.start(DICE);
  const said = box.tick('{"t":0}').out[0];
  box.dispose();
  return JSON.parse(said).dials.spinRpm;
}

const SCREENS = {
  desk: [{}, (s) => deskRows(s)],
  phone: [{ phone: true }, (s) => phoneRows(s)],
  midi: [{ init: KNOB }, async (s) => [...await mapRows(), ...await midiRows(s)]],
  opening: [{}, async (s) => openingRows(s, await luckOf('studio.dice'))],
  set: [{ init: THREE }, async (s) => [...await listRows(), ...await setRows(s)]],
};
const asked = IDS.filter((id) => !only.size || only.has(id)), built = asked.filter((id) => !owed.has(id) || there(MARK[id][1]));
if (asked.includes('file')) group('file', built.includes('file') ? await readerRows() : null);

const screens = built.filter((id) => SCREENS[id]);
const browser = screens.length ? await launchChromium(chromium) : null;
const results = {};
/*
  Two shows at a time. Each is a server and a page that draws the plate without
  a GPU; three on a four-core machine had the slowest at two pictures a second,
  and a line that fails there has measured the machine.
*/
const queue = [...screens];
await Promise.all([0, 1].map(async () => {
  for (let id; (id = queue.shift());) {
    const [how, rows] = SCREENS[id];
    const s = await openShow(browser, PORTS[id], how);
    try { results[id] = await rows(s); } catch (e) { results[id] = [['it can be gone through to the end', false, String(e.message).split('\n').slice(0, 3).join(' ').slice(0, 300)]]; } finally { await s.end(); }
  }
}));
await browser?.close();
for (const id of asked) if (id !== 'file') group(id, results[id] ?? null);

console.log(`\n${failed ? `${failed} of ${passed + failed} failed` : `all ${passed} passed`}${waiting ? `, ${waiting} owed` : ''}`);
process.exit(failed ? 1 : 0);

#!/usr/bin/env node
/**
 * A small script that runs beside a cartridge's shader (PLAN 34a-31).
 *
 *   npm run cartridgescript                       every line, about a quarter of a minute
 *   npm run cartridgescript -- --owed=hears,…     the lines that wait for the feature print without failing
 *
 * What is missing. A cartridge is a shader, and a shader sees one frame: how loud it is now, where the
 * beat is now. It cannot count eight kicks and then open, or remember that the last chorus was the third.
 *
 * What is built against this. The file carries `"script": { "code": "…", "values": [{ "name": "swell",
 * "min": 0, "max": 1, "value": 0.2 }] }`. The script is handed the music about twenty times a second
 * (`tick({ t, sound, bands, bpm })`) and every kick (`beat({ t, n })`), reads the cartridge's own dials in
 * `dials`, and answers with `send({ swell: 0.4 })`. `n` is the kicks so far, so a page that was too busy
 * to say each of three says one and the count is still right. The shader reads `cg_values.swell`. That is all it can
 * do: numbers it declared, held to the ends it declared, to the one cartridge it came with.
 *
 * Whose script it is. A stranger's. It runs where an add-on's does (src/addons/: an interpreter of its own
 * in a worker of its own, which the browser refuses the network), and the page believes nothing that comes
 * out. So half of these lines are about scripts that loop, throw, flood, fall silent or lie, and every one
 * of them has to end the same way: the script is over, the row says why, and the picture plays on.
 *
 *   file    the app's reader takes the script and its values, and refuses a wrong one in a sentence
 *   studio  the Studio's reader keeps the script, so opening and saving a file there does not delete it
 *   where   every script ran in the add-ons' own worker behind the add-ons' own wall, and none in the page
 *   starts  the script starts when the GPU has taken the shader, and never for one it refused; until then,
 *           and until it says otherwise, every value stands where the file put it
 *   hears   what it is handed, how often, that kicks are counted, and that a dial moved is a dial it reads
 *   sets    its own values, held to their ends, and nothing else it can write moves anything
 *   late    an engine opened afterwards (a second projector) is told where the values stand now
 *   ends    a script that loops, throws, floods, takes memory, falls silent or never starts is ended, and
 *           the cartridge plays on with its last values and a row that says what happened
 *   stops   off, another cartridge, the file taken away or opened again, a shader refused after all: each
 *           ends the script, and nothing it says afterwards reaches the next one
 *   shader  the shader reads each value bit for bit, new ones with no recompile
 *   passes  and reads them the same in a pass (34a-30)
 *   swap    while the next cartridge compiles, and when it will not, the one playing keeps its own values
 *   wired   the values go from the file by the shelf to the frame the pass is handed, and the app says what
 *           it hears: `setCartridgeHearing(() => hearingFor(features, bpm, kicks))`, both from cartridgeShelf.ts
 *   sealed  the site sends the worker's own rule with the worker's file, and with no other
 *
 * What may not move. A cartridge without a script starts no worker, loads none of this, and is compiled
 * from the text it is compiled from today behind the same one group.
 *
 * How the app's half is run. The real shelf, the real bridge and the real wall are bundled and run in
 * Node, each scene in an instance of its own, with a second instance standing for the engine's thread and
 * fed by JSON as that one is. Only `Worker` is ours: it holds the real sandbox in this process, or plays a
 * worker that has been taken over and says what it likes. What the real worker refuses is
 * `npm run addons` (its show half is scripts/addonshow.mjs).
 */
import { readdirSync, readFileSync, rmSync } from 'node:fs';
import { mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'esbuild';
import { openLab } from './lab.mjs';
import { FLOOD, GRAB, LOOP } from './addonscripts.mjs';
import { ADDON_CSP } from '../server/addons.js';
import { SOUND_OUT } from '../src/lib/oscOut.ts';
import { readCartridgeFile } from '../src/lib/cartridgeFile.ts';
import { validateCartridge } from '../public/cartridges/schema.mjs';

const IDS = ['file', 'studio', 'where', 'starts', 'hears', 'sets', 'late', 'ends', 'stops', 'shader', 'passes', 'swap', 'wired', 'sealed'];
const owed = new Set((process.argv.find((a) => a.startsWith('--owed='))?.slice(7) ?? '').split(',').filter(Boolean));
for (const id of owed) if (!IDS.includes(id)) { console.error(`--owed=${id}: not one of ${IDS.join(', ')}`); process.exit(2); }
let passed = 0; let failed = 0; let waiting = 0;
const check = (name, ok, detail = '') => { if (ok) passed += 1; else failed += 1; console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` (${detail})` : ''}`); };
/** `asBefore`: it misses the way it does with nothing built. A half-built feature misses some other way, and that fails. */
const owing = (id, name, ok, detail, asBefore) => {
  if (!owed.has(id)) { check(name, ok, detail); return; }
  if (ok) { check(name, false, `${detail}; it passes, so it is no longer owed: take "${id}" out of --owed`); return; }
  if (!asBefore) { check(name, false, `${detail}; owed, but this is not the miss it is owed for`); return; }
  waiting += 1; console.log(`  owed ${name} (${detail})`);
};
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
/** Waits for `is` and says whether it came. Long, because a busy machine is not a fault: what has to be quick is measured where it is claimed. */
const until = async (is, ms = 8000) => { for (const end = performance.now() + ms; performance.now() < end; await sleep(5)) if (is()) return true; return false; };

const SWELL = { name: 'swell', min: 0, max: 1, value: 0.25 };
const DRIFT = { name: 'drift', min: -2, max: 2, value: 1 };
const SHADER = 'fn cartridge(uv: vec2f) -> vec4f { return vec4f(cg_values.swell); }';
const PLAIN = 'fn cartridge(uv: vec2f) -> vec4f { return vec4f(0.5); }';
const fileOf = (script, more = {}) => ({
  schema: 'chromaglass-cartridge', version: 2, id: 'script-file', name: 'Script file', renderer: 'wgsl', looks: [], code: SHADER,
  panels: [{ id: 'p', title: 'P', controls: [{ key: 'depth', label: 'Depth', type: 'knob', min: 0, max: 1, value: 0.5 }] }], script, ...more,
});
const plainFile = fileOf(undefined, { id: 'plain-file', code: PLAIN });

// ── The file, in plain Node ─────────────────────────────────────────
console.log('\nthe file');
const open = (input) => { try { return { ...readCartridgeFile(JSON.stringify(input)), error: null }; } catch (e) { return { cartridge: null, warnings: [], error: e instanceof Error ? e.message : String(e) }; } };
const TICK = 'function tick() {}';
/** Every script leaves its mark on the world it runs in. In QuickJS that is a world of its own; the day it is this one, a stranger's code ran in the page. */
const MARK = 'globalThis.cartridgeScriptRanHere = true;';
/** A script's values as rows, so the order a reader writes an entry's keys in is its own. */
const rows = (s) => s?.values?.map((v) => [v.name, v.min, v.max, v.value]);
{
  const good = open(fileOf({ code: 'let n = 0;\nfunction tick() {}', values: [SWELL, DRIFT, { name: 'constructor', min: 0, max: 4 }, { name: 'far_9', min: 0, max: 1, value: 7 }] }));
  const script = good.cartridge?.script;
  const lines = open(fileOf({ code: ['let n = 0;', TICK], values: [SWELL] })).cartridge?.script?.code;
  const values = (list) => fileOf({ code: TICK, values: list });
  const sixteen = Array.from({ length: 16 }, (_, i) => ({ name: `v${i}`, min: 0, max: 1 }));
  const BAD = [
    ['a number for a script', fileOf(5)], ['a list for a script', fileOf([])], ['null for a script', fileOf(null)],
    ['no code', fileOf({ values: [SWELL] })], ['empty code', fileOf({ code: '  ', values: [SWELL] })], ['code that is a number', fileOf({ code: 7, values: [SWELL] })],
    ['a line of code that is a number', fileOf({ code: [TICK, 7], values: [SWELL] })], ['200,001 letters of code', fileOf({ code: `${TICK}//${'x'.repeat(200_001 - TICK.length - 2)}`, values: [SWELL] })],
    ['no values', fileOf({ code: TICK })], ['an empty list of values', values([])], ['values that are no list', values({ swell: SWELL })], ['a value that is a word', values(['swell'])],
    ['17 values', values([...sixteen, { name: 'more', min: 0, max: 1 }])],
    ['a value with no name', values([{ min: 0, max: 1 }])], ['a name with a space', values([{ ...SWELL, name: 'my swell' }])], ['a name that is code', values([{ ...SWELL, name: 'a: f32, b' }])],
    ['a name of 33 letters', values([{ ...SWELL, name: 'a'.repeat(33) }])], ['a name that starts with a digit', values([{ ...SWELL, name: '9a' }])],
    // `send` numbers what it is given in a field called id, so a value of that name would be set to the number.
    ['a value called id', values([{ ...SWELL, name: 'id' }])],
    ['the same name twice', values([SWELL, SWELL])], ['no ends', values([{ name: 'swell' }])], ['an end that is a word', values([{ ...SWELL, max: '1' }])],
    ['ends that meet', values([{ ...SWELL, min: 1, max: 1 }])], ['ends the wrong way round', values([{ ...SWELL, min: 1, max: 0 }])], ['ends further apart than a number goes', values([{ ...SWELL, min: -1.7e308, max: 1.7e308 }])],
    // The values are read as `cg_values`, which is what a pass of that name would be read as.
    ['a pass called values beside it', fileOf({ code: TICK, values: [SWELL] }, { code: `fn values(uv: vec2f) -> vec4f { return vec4f(1.0); }\n${SHADER}`, passes: [{ name: 'values', size: 'full' }] })],
  ];
  const opened = BAD.filter(([, f]) => open(f).error === null).map(([n]) => n);
  // A sentence: a capital, a full stop, and not what the JavaScript engine says when it trips.
  const rude = BAD.map(([n, f]) => [n, open(f).error]).filter(([, e]) => e !== null && (!/^[A-Z“"].*\.$/s.test(e) || /undefined|is not a function|Cannot read|\bNaN\b/.test(e)));
  const long = open(fileOf({ code: `${TICK}//${'x'.repeat(200_000 - TICK.length - 2)}`, values: sixteen }));
  // The app says which level it reads, and a file of that level opens. Passes made it 2; this makes it one more, as does 34a-33, in whichever order they come.
  // No higher than both: an app that says it reads a level nobody has made would open those files and play them wrong. Whatever makes the next level raises the 4.
  const level = (await import('../src/lib/cartridgeFile.ts')).CARTRIDGE_LEVEL;
  const own = open({ ...fileOf({ code: TICK, values: [SWELL] }), level });
  const ok = script?.code === 'let n = 0;\nfunction tick() {}' && same(rows(script), [['swell', 0, 1, 0.25], ['drift', -2, 2, 1], ['constructor', 0, 4, 0], ['far_9', 0, 1, 1]])
    && good.warnings.some((w) => w.includes('far_9')) && lines === `let n = 0;\n${TICK}` && long.cartridge?.script?.code.length === 200_000 && long.cartridge.script.values.length === 16
    && opened.length === 0 && rude.length === 0 && level >= 3 && level <= 4 && own.error === null;
  owing('file', 'the reader takes the script and its values, and refuses a wrong one in a sentence', ok,
    `read ${JSON.stringify(rows(script)) ?? 'no script'}; the app reads level ${level ?? 'nothing it names'}; ${BAD.length - opened.length} of ${BAD.length} wrong scripts refused${opened.length && opened.length < BAD.length ? `, not: ${opened.join(', ')}` : ''}${rude.length ? `; not a sentence: ${rude.map(([n, e]) => `${n}: ${e}`).join(' | ')}` : ''}${good.error ?? long.error ?? own.error ?? ''}`,
    script === undefined && good.error === null && opened.length === BAD.length);
  const none = open(plainFile);
  check('a file with no script reads as it did, with no word of one', !!none.cartridge && !('script' in none.cartridge) && !none.warnings.some((w) => /script/i.test(w)), none.error ?? Object.keys(none.cartridge).join(', '));
  const code = `${MARK}\n${TICK}`;
  const s = validateCartridge(fileOf({ code, values: [SWELL] }));
  owing('studio', 'the Studio’s reader keeps the script of a file it opens', s.ok && s.cartridge.script?.code === code && same(rows(s.cartridge.script), [['swell', 0, 1, 0.25]]), s.ok ? `kept ${JSON.stringify(s.cartridge.script) ?? 'nothing'}` : s.errors.join(' '), s.ok && s.cartridge.script === undefined);
}

// ── The app's half, in Node ─────────────────────────────────────────
console.log('\nthe script');
const wasm = `data:application/wasm;base64,${readFileSync('node_modules/@jitl/quickjs-wasmfile-release-sync/dist/emscripten-module.wasm').toString('base64')}`;
const out = await build({
  entryPoints: ['scripts/cartridgescript-entry.ts'], bundle: true, write: false, metafile: true, platform: 'node', format: 'esm', logLevel: 'error', outfile: 'shelf.mjs',
  // React is CommonJS and asks for its parts by `require`. `Worker` and the timers are this copy of the app's own, found by the address it was loaded from.
  banner: { js: 'import { createRequire as __r } from "node:module"; const require = __r(import.meta.url); const Worker = globalThis.cartridgeWorkers(import.meta.url); const { setTimeout, clearTimeout, setInterval, clearInterval } = globalThis.cartridgeTimers(import.meta.url);' },
  define: { 'process.env.NODE_ENV': '"production"', 'import.meta.env': '{}' },
  plugins: [{ name: 'wasm', setup(b) { b.onResolve({ filter: /\/wasm\?url$/ }, () => ({ path: 'wasm', namespace: 'wasm' })); b.onLoad({ filter: /.*/, namespace: 'wasm' }, () => ({ contents: `export default ${JSON.stringify(wasm)};` })); } }],
});
const scratch = await mkdtemp(join(tmpdir(), 'cartridgescript-'));
process.on('exit', () => rmSync(scratch, { recursive: true, force: true }));
// In the repository's own folder it could find react; in a scratch one it has to have been bundled, and is.
const bundle = join(scratch, 'shelf.mjs');
await writeFile(bundle, out.outputFiles[0].text);

/** Each copy's workers: how they behave, every one that was made, and the timers the page has running. */
const stages = new Map();
const stageOf = (url) => { if (!stages.has(url)) stages.set(url, { made: [], threw: [], timers: new Set(), as: 'honest', lie: null, createSandbox: null }); return stages.get(url); };
// A script that was ended and is started again from a timer is not ended, and no wait here is long enough to see every such timer out. So they are counted.
globalThis.cartridgeTimers = (url) => {
  const { timers } = stageOf(url);
  const clear = (t) => { timers.delete(t); clearTimeout(t); };
  return {
    setTimeout: (f, ms, ...a) => { const t = setTimeout(() => { timers.delete(t); f(...a); }, ms); timers.add(t); return t; },
    setInterval: (f, ms, ...a) => { const t = setInterval(f, ms, ...a); timers.add(t); return t; },
    clearTimeout: clear, clearInterval: clear,
  };
};
globalThis.cartridgeWorkers = (url) => {
  const stage = stageOf(url);
  return class {
    onmessage = null; onmessageerror = null; onerror = null;
    boot = null; turns = []; terminated = false; sandbox = null;
    constructor(at, options) { this.name = options?.name; this.at = String(at); stage.made.push(this); }
    terminate() { this.terminated = true; }
    /** Told on a turn of its own, as a message is, and not once it has been ended. A page that throws on one is written down: in a browser that is a red line in the console and the next message, not the end of the page. */
    tell(data) { setImmediate(() => { try { if (!this.terminated) this.onmessage?.({ data: structuredClone(data) }); } catch (e) { stage.threw.push(e instanceof Error ? e.message : String(e)); } }); }
    async postMessage(m) {
      if (this.terminated) return;
      if ('source' in m) {
        this.boot = m;
        if (stage.as === 'dead') return;
        if (stage.as === 'unsealed') { this.tell({ n: -1, out: [], end: { reason: 'unsealed', detail: '' } }); return; }
        if (stage.as === 'honest') this.sandbox = await stage.createSandbox(m);
        this.tell({ n: -1, out: [], end: null });
        this.tell({ n: 0, ...(this.sandbox?.start(m.source) ?? { out: [], end: null }) });
        return;
      }
      this.turns.push({ kind: m.kind, json: m.json, at: performance.now() });
      if (stage.as === 'mute') return;
      if (stage.as === 'honest') { this.tell({ n: m.n, ...this.sandbox[m.kind](m.json) }); return; }
      const say = stage.lie; stage.lie = null;
      this.tell({ n: m.n, out: say === null ? [] : [say], end: null });
    }
  };
};

let copies = 0;
/** One page with a shelf, and the engine's thread it carries its asks to. */
async function setUp(as = 'honest') {
  const load = async () => { const url = `${pathToFileURL(bundle)}?${copies += 1}`; const mod = await import(url); const stage = stages.get(url); stage.createSandbox = mod.createSandbox; return { mod, stage }; };
  const { mod: page, stage } = await load();
  stage.as = as;
  const asks = [];
  const engine = async () => {
    const { mod } = await load();
    page.bridge.carryCartridge((ask) => mod.bridge.applyCartridgeAsk(JSON.parse(JSON.stringify(ask))));
    return mod.bridge.readLiveCartridgeState();
  };
  const first = await engine();
  page.bridge.carryCartridge((ask) => asks.push(JSON.parse(JSON.stringify(ask))));
  const valuesOf = (state) => (state.values ? Object.fromEntries(state.values.map((v) => [v.name, v.value])) : null);
  return {
    page, stage, asks, engine, valuesOf, first, shelf: page.shelf,
    values: () => valuesOf(first),
    row: (id = 'script-file') => page.shelf.readCartridgeShelf().rows.find((r) => r.id === id),
    add: (file) => { page.shelf.addCartridgeFile(JSON.stringify(file)); const { error } = page.shelf.readCartridgeShelf(); if (error) throw new Error(error); },
    report: (id, ok = true) => page.bridge.hearCartridgeReport({ id, ok, error: ok ? '' : 'no' }),
    /** Play it, the GPU takes it, and its worker has started. Three seconds for one to be made: thirty of these compile the interpreter at once. */
    async run(file, id = file.id) { this.add(file); page.shelf.playCartridge(id); this.report(id); return this.up(); },
    async up() { const n = this.live().length; return n ? until(() => this.live().some((w) => w.turns.length > 0), 4000) : (await until(() => this.live().length > 0, 3000)) && until(() => this.live().some((w) => w.turns.length > 0), 4000); },
    live: () => stage.made.filter((w) => !w.terminated),
  };
}
const scripted = (code, values = [SWELL, DRIFT], more = {}) => fileOf({ code: `${MARK}\n${code}`, values }, more);
/** Where a stage stands when nothing is built: no worker was made and no value was ever anywhere. */
const untouched = (s) => s.stage.made.length === 0 && s.values() === null;
/** A miss is a list of what was wrong. Every scene runs to its end, so one fault says all it broke. */
const faultsOf = () => { const list = []; return { list, want: (name, ok, got) => { if (!ok) list.push(`${name}${got === undefined ? '' : `: ${typeof got === 'string' ? got : JSON.stringify(got)}`}`); } }; };

// Alone, because it is the one that counts ticks a second.
{
  const { list, want } = faultsOf();
  const s = await setUp();
  const WIDE = (name) => ({ name, min: -1000, max: 1000, value: -500 });
  const code = `function tick(m) { send({ kick: m.sound ? m.sound.kick : -1, band: m.sound ? m.bands[1] : -1, bpm: m.bpm, depth: dials.depth }); }
function beat(m) { send({ beats: m.n, when: m.t }); }`;
  const began = performance.now();
  const ran = await s.run(scripted(code, ['kick', 'band', 'bpm', 'depth', 'beats', 'when'].map(WIDE), { looks: [{ name: 'Low', values: { depth: 0.125 } }] }));
  if (ran) {
    const w = s.stage.made[0];
    const settles = async (name, wanted) => { const is = () => Object.entries(wanted).every(([k, v]) => s.values()?.[k] === v); want(name, await until(is, 1500), s.values()); };
    // Before the app has said how it hears there is nothing to hear, and the script runs all the same.
    await settles('with nothing heard', { kick: -1, band: -1, depth: 0.5, beats: -500 });
    want('the app can say what it hears (setCartridgeHearing)', typeof s.shelf.setCartridgeHearing === 'function');
    // What the app says is made here and not in App.tsx, where nothing but a browser could ask for it: its six sounds under the names the rig has them by, and none of the rest of what it listens with.
    const six = { level: 0.4, kick: 0.9, bass: 0.3, snare: 0.1, hats: 0.2, note: 0.5 };
    const made = s.shelf.hearingFor?.({ ...six, centroid: 9, bands: new Float32Array([0.5, 0.25]) }, 97.5, 7);
    const none = s.shelf.hearingFor?.(null, 120, 0);
    want('hearingFor(features, bpm, kicks)', made && SOUND_OUT.length === 6 && same(Object.keys(made.sound).sort(), [...SOUND_OUT].sort()) && SOUND_OUT.every((k) => made.sound[k] === six[k]) && same(made.bands, [0.5, 0.25]) && made.bpm === 97.5 && made.kicks === 7 && none?.sound === null && none.kicks === 0, [made ?? 'not there', none ?? 'not there']);
    const heard = { sound: { level: 0.4, kick: 0.9, bass: 0.3, snare: 0.1, hats: 0.2, note: 0.5 }, bands: [0.1, 0.25, 0.3], bpm: 97.5, kicks: 41 };
    s.shelf.setCartridgeHearing?.(() => heard);
    await settles('with a song', { kick: 0.9, band: 0.25, bpm: 97.5, beats: -500 });
    const from = w.turns.length; const t0 = performance.now();
    await sleep(1000);
    const ticks = w.turns.slice(from).filter((t) => t.kind === 'tick'); const rate = ticks.length / ((performance.now() - t0) / 1000);
    want('ticks a second, of about 20', rate >= 12 && rate <= 30, rate.toFixed(1));
    const given = ticks.map((t) => JSON.parse(t.json));
    want('a tick is t, sound, bands and bpm', given.every((g) => same(Object.keys(g).sort(), ['bands', 'bpm', 'sound', 't'])), Object.keys(given[0] ?? {}));
    want('the sound is all six', given.every((g) => same(g.sound, heard.sound)), given[0]?.sound);
    want('t is whole milliseconds since it started, going up', given.every((g, i) => Number.isInteger(g.t) && g.t >= 0 && g.t <= performance.now() - began && (i === 0 || g.t > given[i - 1].t)) && given.at(-1).t - given[0].t > 600, given.map((g) => g.t).slice(0, 4));
    heard.kicks = 42; await settles('the first kick', { beats: 1 });
    heard.kicks = 43; await settles('the second', { beats: 2 });
    want('a kick says when', s.values()?.when > 0, s.values()?.when);
    // The wall's count starts again when a projector is opened again. That is not a kick, and the next one is.
    heard.kicks = 0; await sleep(200); want('a count that starts again is no kick', s.values()?.beats === 2, s.values()?.beats);
    heard.kicks = 1; await settles('and the next is', { beats: 3 });
    heard.kicks = 4; await settles('three kicks between two ticks are three', { beats: 6 });
    s.shelf.setCartridgeDial('script-file', 0, 0.75); await settles('a dial moved', { depth: 0.75 });
    s.shelf.setCartridgeLook('script-file', 0); await settles('a look chosen', { depth: 0.125 });
    heard.sound = null; await settles('the song over', { kick: -1, band: -1 });
    s.shelf.setCartridgeHearing?.(null); await sleep(150);
    want('it is still running', s.live().length === 1 && s.row().state === 'playing' && !s.row().words, s.row().words);
  } else want('the script runs', false);
  owing('hears', 'the script hears the music, every kick, and its own dials', list.length === 0, list.join('; ') || 'six sounds, the bands, the tempo, six kicks, a dial and a look, about twenty times a second', !ran && untouched(s));
  s.shelf.stopCartridge();
}

const starts = async () => {
  const { list, want } = faultsOf();
  const s = await setUp(); const refused = await setUp();
  const file = scripted('function tick() { send({ swell: 0.5 }); }');
  s.add(file); s.shelf.playCartridge('script-file');
  refused.add(file); refused.shelf.playCartridge('script-file');
  const asked = s.values();
  want('the values stand where the file put them', same(asked, { swell: 0.25, drift: 1 }), asked ?? 'none');
  await sleep(250);
  want('nothing starts while the shader compiles', s.stage.made.length === 0);
  refused.report('script-file', false);
  s.report('script-file');
  // The second projector's engine says so too, and that is not a second script.
  s.report('script-file');
  const ran = await s.up();
  want('it starts once the GPU has taken it', ran && await until(() => s.values()?.swell === 0.5, 1000), s.values() ?? 'no values');
  await sleep(100);
  want('one worker', s.stage.made.length === 1, s.stage.made.length);
  want('a value it says nothing of stays', s.values()?.drift === 1, s.values() ?? 'none');
  want('the row is playing', s.row().state === 'playing' && !s.row().words, s.row());
  // The tunnel is on the same shelf with nine dials of its own, which are none of a stranger's business.
  want('it is handed its own dials and no others', same(s.stage.made[0]?.boot.dials, { depth: 0.5 }), s.stage.made[0]?.boot.dials ?? 'none');
  want('a refused shader starts none', refused.stage.made.length === 0 && refused.row().state === 'failed', refused.row().state);
  // The same number every night: a show rehearsed is the show that is played (src/addons/words.ts `seedOf`).
  s.shelf.stopCartridge(); s.shelf.playCartridge('script-file'); s.report('script-file');
  const again = ran && await until(() => s.stage.made[1]?.boot, 2000);
  want('its dice fall the same each time', again && Number.isInteger(s.stage.made[0].boot.seed) && s.stage.made[0].boot.seed === s.stage.made[1].boot.seed, s.stage.made.map((w) => w.boot?.seed));
  s.shelf.stopCartridge();
  return () => owing('starts', 'the script starts when its shader is playing, from the values in the file', list.length === 0, list.join('; ') || 'one worker, none for a refused shader', untouched(s) && untouched(refused));
};

const sets = async () => {
  const { list, want } = faultsOf();
  const s = await setUp('lies');
  const ran = await s.run(scripted(TICK, [SWELL, DRIFT, { name: 'constructor', min: 0, max: 4, value: 2 }]));
  if (ran) {
    const row = s.shelf.readCartridgeShelf(); const { revision } = s.first;
    const say = async (raw) => { s.stage.lie = raw; await until(() => s.stage.lie === null, 2000); await sleep(15); };
    for (const [raw, swell, drift = 1] of [['{"swell":0.4}', 0.4], ['{"swell":9}', 1], ['{"swell":-9}', 0], ['{"swell":0.5,"drift":-1.5}', 0.5, -1.5], ['{"swell":0.7,"drift":"2"}', 0.7, -1.5], ['{"swell":0.625,"drift":1,"other":3,"id":9}', 0.625]]) {
      await say(raw); want(raw, same(s.values(), { swell, drift, constructor: 2 }), s.values());
    }
    const before = s.asks.length;
    for (const raw of ['not json', '', '[]', '[1]', 'null', '7', '"swell"', '{}', '{"swell":"0.9"}', '{"swell":null}', '{"swell":true}', '{"swell":{}}', '{"swell":1e999}', '{"swell":-1e999}', '{"other":0.9}', '{"__proto__":{"swell":0.9}}', '{"constructor":{"prototype":{"swell":1}}}', '{"type":"drop","x":0.5,"y":0.5}', '{"stop":true}', '{"params":[1],"mix":0}', '{"values":[{"name":"swell","value":0.9}]}', '{"swell":0.625}']) {
      await say(raw); want(raw, same(s.values(), { swell: 0.625, drift: 1, constructor: 2 }), s.values());
    }
    want('what changes nothing is not sent on', s.asks.length === before, `${s.asks.length - before} asks`);
    want('nothing it says throws in the page', s.stage.threw.length === 0, s.stage.threw.slice(0, 2));
    want('it is carried on for all that', s.live().length === 1 && s.row().state === 'playing' && !s.row().words, s.row().words);
    want('a value is no reason to compile', s.first.revision === revision, `${s.first.revision - revision} more`);
    // Twenty times a second: a shelf that told every row of it would draw both panels twenty times a second.
    want('nor to draw the panel', s.shelf.readCartridgeShelf() === row);
    want('an ask with values carries no dial', s.asks.filter((a) => a.set?.values).every((a) => !('params' in a.set) && !('mix' in a.set)) && same(Array.from(s.first.params.slice(0, 2)), [0.5, 0]), s.asks.at(-1));
  } else want('the script runs', false);
  s.shelf.stopCartridge();
  return () => owing('sets', 'it sets its own values, held to their ends, and nothing else', list.length === 0, list.join('; ') || '6 that set and 22 that may not', !ran && untouched(s));
};

const late = async () => {
  const { list, want } = faultsOf();
  const s = await setUp();
  const ran = await s.run(scripted('let n = 0; function tick() { n += 1; if (n === 1) send({ swell: 0.4 }); if (n === 3) send({ drift: -1 }); }'));
  await until(() => s.values()?.drift === -1, ran ? 3000 : 50);
  s.shelf.setCartridgeDial('script-file', 0, 0.75); s.shelf.setCartridgeMix('script-file', 0.5);
  const second = await s.engine();
  want('its values', same(s.valuesOf(second), { swell: 0.4, drift: -1 }), s.valuesOf(second) ?? 'none');
  want('its dial and its mix', second.params[0] === 0.75 && second.mix === 0.5, [second.params[0], second.mix]);
  s.shelf.stopCartridge();
  return () => owing('late', 'an engine opened later is told where the values stand', list.length === 0, list.join('; ') || 'two values, a dial and the mix', !ran && untouched(s) && s.valuesOf(second) === null && second.params[0] === 0.75);
};

const ends = async () => {
  // Each sets a value twice before it goes wrong, so what is held afterwards is the script's and not the file's.
  const after = (bad) => `let n = 0; const go = (() => { ${bad}; return tick; })(); globalThis.tick = (m) => { if (n++ < 2) send({ swell: 0.75 }); else go(m); };`;
  const SAYS = 'function tick() { send({ swell: 0.75 }); }';
  const WAYS = [
    ['loops', 'honest', after(LOOP), true], ['throws', 'honest', after('function tick() { throw new Error("out of\\n\\u202eink"); }'), true, /out of +ink/],
    ['takes memory', 'honest', after(GRAB), true], ['floods', 'honest', after(FLOOD), true],
    ['floods with its own values', 'honest', after('let k = 0; function tick() { for (let i = 0; i < 12; i++) send({ drift: (k++ % 9) / 9 }); }'), true],
    ['will not read', 'honest', 'function tick( {', false, /SyntaxError/], ['has nothing to call', 'honest', 'let a = 1;', false],
    ['falls silent', 'mute', SAYS, false], ['never starts', 'dead', SAYS, false], ['is not sealed', 'unsealed', SAYS, false],
  ];
  // These three never get as far as running it, so a value that moves was moved by a script running somewhere it should not.
  const { list, want } = faultsOf();
  let untouchedAll = true; const said = [];
  await Promise.all(WAYS.map(async ([name, as, code, moved, mentions]) => {
    const s = await setUp(as);
    await s.run(scripted(code));
    if (untouched(s)) { want(`one that ${name}`, false, 'no script runs'); return; }
    untouchedAll = false;
    const over = await until(() => s.stage.made.length > 0 && s.live().length === 0 && s.row().words, 16_000);
    const words = s.row().words ?? '';
    said.push(words);
    want(`one that ${name} is ended`, over, `${s.live().length} running, ${words || 'no words'}`);
    want(`one that ${name}: the cartridge plays on`, s.row().state === 'playing' && s.first.active && !s.asks.some((a) => a.stop), s.row().state);
    want(`one that ${name}: a sentence about its script`, /^[A-Z].*\.$|^[A-Z].*: .+/.test(words) && /script/i.test(words) && !/add-?on|undefined/i.test(words) && words.length < 300 && !/[\p{Cc}\p{Cf}]/u.test(words) && (!mentions || mentions.test(words)), words);
    want(`one that ${name}: its last values hold`, s.values()?.swell === (moved ? 0.75 : 0.25), s.values());
    const n = s.stage.made.length; const turns = s.stage.made[0].turns.length;
    s.report('script-file');
    s.shelf.setCartridgeDial('script-file', 0, 0.75);
    await sleep(250);
    want(`one that ${name} stays ended`, s.stage.made.length === n && s.stage.made[0].turns.length === turns && s.first.params[0] === 0.75, `${s.stage.made.length} workers, its dial at ${s.first.params[0]}`);
    want(`one that ${name}: nothing is left to start it again`, await until(() => s.stage.timers.size === 0, 1000), `${s.stage.timers.size} timers`);
    s.shelf.stopCartridge(); s.shelf.playCartridge('script-file');
    want(`one that ${name}: off and on starts it afresh`, s.values()?.swell === 0.25 && !s.row().words, s.values());
    s.report('script-file');
    want(`one that ${name}: and its script with it`, await until(() => s.stage.made.length === n + 1, 2000), s.stage.made.length);
    s.shelf.stopCartridge();
  }));
  const nine = new Set(said).size;
  // Loops, throws, memory, flood, start, silence and the seal are told apart; the two floods, the two that will not start and the two silences may share words.
  if (!untouchedAll) want('what happened is told apart', nine >= 6, [...new Set(said)]);
  return () => owing('ends', 'a script that does harm or falls over is ended, and the cartridge plays on', list.length === 0, list.slice(0, 8).join('; ') || `${WAYS.length} ways, ${nine} different sentences`, untouchedAll);
};

const stops = async () => {
  const { list, want } = faultsOf();
  const mine = scripted('function tick() { send({ swell: 0.5 }); }');
  const other = scripted('function tick() {}', [{ ...SWELL, value: 0.125 }], { id: 'other-file' });
  let bare = true;
  // The app's own are kept by the engine, which this bundle is not, so only their script is asked about there.
  const WAYS = [
    ['off', (s) => s.shelf.stopCartridge(), 0], ['another cartridge', (s) => s.shelf.playCartridge('plain-file'), 0, null],
    ['one of the app’s own', (s) => { s.shelf.playCartridge('fractal-tunnel'); s.report('fractal-tunnel'); }, 0],
    ['another with a script', (s) => { s.shelf.playCartridge('other-file'); s.report('other-file'); }, 1, { swell: 0.125 }],
    ['the file taken away', (s) => s.shelf.removeCartridge('script-file'), 0], ['the file opened again', (s) => s.add(mine), 0], ['its shader refused after all', (s) => s.report('script-file', false), 0],
    ['started again', (s) => { s.shelf.playCartridge('script-file'); s.report('script-file'); }, 1],
  ];
  await Promise.all(WAYS.map(async ([name, act, live, values]) => {
    const s = await setUp();
    s.add(other); s.add(plainFile);
    await s.run(mine);
    if (untouched(s)) { want(name, false, 'no script runs'); return; }
    bare = false;
    await until(() => s.values()?.swell === 0.5, 2000);
    const w = s.stage.made[0];
    act(s);
    want(`${name}: its worker is ended at once`, w.terminated);
    const asks = s.asks.length; const turns = w.turns.length;
    await sleep(300);
    want(`${name}: nothing is asked of it or for it after`, w.turns.length === turns && (live > 0 || s.asks.length === asks), s.asks.at(-1));
    want(`${name}: ${live} running after`, s.live().length === live, s.live().length);
    if (live === 0) want(`${name}: and no timer`, s.stage.timers.size === 0, s.stage.timers.size);
    if (values !== undefined) want(`${name}: its values are not the next one’s`, same(s.values(), values), s.values());
  }));
  // Off before the wall has even been fetched: the worker that was on its way never comes, or goes.
  const quick = await setUp();
  quick.add(mine); quick.shelf.playCartridge('script-file'); quick.report('script-file'); quick.shelf.stopCartridge();
  await sleep(400);
  want('off at once: none is left', quick.live().length === 0, quick.live().length);
  return () => owing('stops', 'whatever ends the cartridge ends its script', list.length === 0, list.slice(0, 8).join('; ') || `${WAYS.length + 1} ways`, bare && untouched(quick));
};

const quiet = async () => {
  const s = await setUp();
  s.add(plainFile); s.shelf.playCartridge('plain-file'); s.report('plain-file'); s.shelf.setCartridgeDial('plain-file', 0, 0.75);
  await sleep(400);
  const play = s.asks.find((a) => a.play)?.play ?? {};
  return () => check('a cartridge with no script starts no worker and is asked for as it is today', s.stage.made.length === 0 && s.values() === null && !('values' in play) && !('script' in play) && s.row('plain-file').state === 'playing' && s.first.params[0] === 0.75, `${s.stage.made.length} workers; the ask holds ${Object.keys(play).join(', ')}`);
};

// Side by side, since they are mostly waiting, and told in order.
for (const line of await Promise.all([starts(), sets(), late(), ends(), stops(), quiet()])) line();

/** Where each of those scripts ran. Only the file's name can be told here; that it seals itself before it reads a script is `npm run addons`, and that the browser holds it to that is the site's rule below. */
{
  const made = [...stages.values()].flatMap((s) => s.made);
  const names = [...new Set(made.map((w) => w.at.split('/').pop()))];
  const here = globalThis.cartridgeScriptRanHere === true;
  owing('where', 'every script ran in the add-ons’ own worker, and none in the page', made.length > 0 && same(names, ['addonWorker.ts']) && !!out.metafile.inputs['src/addons/wall.ts'] && !here, `${made.length} workers${names.length ? ` of ${names.join(', ')}` : ''}${here ? '; one ran in the page' : ''}`, made.length === 0 && !here);
}

/** What the shelf brings in as it loads: an add-on's wall, and the interpreter behind it, only when a script starts. */
{
  const seen = new Set(); const walk = (f) => { if (seen.has(f)) return; seen.add(f); for (const i of out.metafile.inputs[f]?.imports ?? []) if (i.kind === 'import-statement') walk(i.path); };
  walk('src/app/cartridgeShelf.ts');
  const wall = [...seen].filter((f) => /src\/addons\/(wall|sandbox|addonWorker)\.ts|quickjs|^wasm:/.test(f));
  check('the shelf loads none of the add-on wall until a script starts', seen.size > 3 && wall.length === 0, wall.join(', ') || `${seen.size} modules, none of them`);
}

// ── The site's rule for the worker's file ───────────────────────────
{
  const { headers } = JSON.parse(readFileSync('firebase.json', 'utf8')).hosting;
  // Firebase's own matching, as far as this file uses it: `**` any depth, `*` within a name, `@(a|b)` one of them. Later rules win a key.
  const glob = (g) => new RegExp(`^${g.replace(/@\(([^)]*)\)|\*\*|\*|[.+^${}()|[\]\\?]/g, (m, one) => (one ? `(?:${one})` : m === '**' ? '.*' : m === '*' ? '[^/]*' : `\\${m}`))}$`);
  const sent = (path) => { let v; for (const h of headers) if (glob(h.source).test(path)) for (const { key, value } of h.headers) if (key.toLowerCase() === 'content-security-policy') v = value; return v; };
  const page = sent('/index.html');
  const worker = ['/assets/addonWorker-Ab_c-1.js', '/latest/assets/addonWorker-Ab_c-1.js'].map(sent);
  const others = ['/', '/index.html', '/latest/', '/latest/index.html', '/assets/index-Ab.js', '/assets/wall-Ab.js', '/latest/assets/wall-Ab.js', '/assets/index-addonWorker.js', '/cartridges.html'].filter((p) => sent(p) !== page);
  owing('sealed', 'the site sends the worker’s file with its own rule, and no other file', worker.every((v) => v === ADDON_CSP) && others.length === 0 && !!page && page !== ADDON_CSP, `the worker’s file is sent with ${worker.every((v) => v === page) ? 'the page’s rule' : [...new Set(worker)].join(' and ')}${others.length ? `; so are ${others.join(', ')}` : ''}`, worker.every((v) => v === page) && others.length === 0);
}

// ── Drawn ───────────────────────────────────────────────────────────
console.log('\nthe values in the shader');
const W = 160; const H = 24;
/** A number as its own 32 bits, in the four bytes of one pixel. */
const BITS = 'fn bits(v: f32) -> vec4f { let b = bitcast<u32>(v); return vec4f(f32(b & 255u), f32((b >> 8u) & 255u), f32((b >> 16u) & 255u), f32(b >> 24u)) / 255.0; }';
/** A lens whose pixel i, in every row, is the i-th expression's value. */
const readout = (exprs, before = '') => `${BITS}\n${before}\nfn cartridge(uv: vec2f) -> vec4f {\n  let i = u32(uv.x * f32(textureDimensions(plateTex).x));\n  var v = -12345.0;\n  switch i {\n${exprs.map((e, i) => `    case ${i}u: { v = ${e}; }`).join('\n')}\n    default: {}\n  }\n  return bits(v);\n}`;
const floats = (r, count) => { if (!r.rgba) return []; const b = Buffer.from(r.rgba, 'base64'); return Array.from({ length: count }, (_, i) => b.readFloatLE(i * 4)); };
const plain = (r) => r.errors.length === 0 && r.drew;
const why = (r) => (!r.compiled?.ok && r.compiled ? `its shader did not compile: ${r.compiled.error.split('\n')[0].slice(0, 110)}` : r.errors.length ? `GPU error: ${r.errors[0].slice(0, 140)}` : r.drew ? '' : 'nothing was drawn');
/** With nothing built a shader that reads `cg_values` names something that is not there, and that is the whole miss. */
const unbuilt = (r) => r.compiled?.ok === false && /unresolved value 'cg_values/.test(r.compiled.error) && r.errors.length === 0;
const list = (names, at) => names.map((name, i) => ({ name, value: at(i) }));

const lab = await openLab({ entry: 'scripts/cartridgepasses-entry.ts' });
try {
  const steps = async (all) => (await lab.page.evaluate((s) => window.cartridgePasses.steps(s), all.map((s, i) => ({ revision: i + 1, width: W, height: H, draws: 1, ...s })))).results;
  const sixteen = Array.from({ length: 16 }, (_, i) => `v${i}`);
  {
    // Numbers a 32-bit float does not hold exactly, and ones a clamp to 0..1 or a half float would spoil.
    const at = (i) => [0.1, -3.7, 1000.3, 1e-7, 65537.5, 2 / 3][i] ?? i + 0.3;
    const next = (i) => at(i) * -2.5 + 0.01;
    const code = readout(sixteen.map((n) => `cg_values.${n}`));
    const five = ['one', 'two', 'three', 'four', 'five'];
    const r = await steps([
      { revision: 1, wgsl: code, values: list(sixteen, at), draws: 2 },
      { revision: 1, wgsl: code, values: list(sixteen, next), settle: 6 },
      { revision: 2, wgsl: readout(five.map((n) => `cg_values.${n}`)), values: list(five, at) },
      // One that writes its own entry point, and a name that means something else to JavaScript.
      { revision: 3, wgsl: `${BITS}\n@fragment fn fs(@location(0) uv: vec2f) -> @location(0) vec4f { return bits(cg_values.toString); }`, values: [{ name: 'toString', value: 0.3 }] },
    ]);
    const wants = [sixteen.map((_, i) => at(i)), sixteen.map((_, i) => next(i)), five.map((_, i) => at(i)), [0.3]].map((l) => l.map(Math.fround));
    const faults = [];
    r.forEach((x, k) => { if (why(x)) { faults.push(why(x)); return; } const got = floats(x, wants[k].length); const o = got.findIndex((v, i) => v !== wants[k][i]); if (o >= 0) faults.push(`value ${o} of step ${k + 1} is ${got[o]}, not ${wants[k][o]}`); });
    if (r[1].shaders.length) faults.push('new values were a recompile');
    if (Object.values(r[1].settled).some((n) => n > 0)) faults.push(`six more frames asked for ${JSON.stringify(r[1].settled)}`);
    owing('shader', 'the shader reads each value bit for bit, and new ones with no recompile', faults.length === 0, [...new Set(faults)].join('; ') || '16 values, set twice, five, and one of a shader with its own entry point', r.every((x, k) => k === 1 || unbuilt(x)));
  }
  {
    const pass = 'fn held(uv: vec2f) -> vec4f { return vec4f(cg_values.swell, cg_values.drift, 0.0, 1.0); }';
    const code = readout(['textureLoad(cg_held, vec2i(0), 0).x', 'textureLoad(cg_held, vec2i(0), 0).y', 'cg_values.swell'], pass);
    const both = (a, b) => [{ name: 'swell', value: a }, { name: 'drift', value: b }]; const passes = [{ name: 'held', size: 'half' }];
    const r = await steps([
      { revision: 1, wgsl: code, passes, values: both(0.375, -1.5) }, { revision: 1, wgsl: code, passes, values: both(0.625, 1.25) },
      { revision: 1, wgsl: code, passes, values: both(0.875, 0.5), width: 96, height: 40 },
    ]);
    const got = r.map((x) => floats(x, 3));
    owing('passes', 'a pass reads the same values, in the same frame', r.every(plain) && same(got, [[0.375, -1.5, 0.375], [0.625, 1.25, 0.625], [0.875, 0.5, 0.875]]), r.map(why).find(Boolean) || got.map((g) => g.join(' ')).join(', '), unbuilt(r[0]) || (r[0].compiled?.ok === false && /unresolved value 'cg_/.test(r[0].compiled.error) && r[0].errors.length === 0));
  }
  {
    // The next one has the same names the other way round and a value more, so a picture drawn with the wrong list is seen.
    const on = readout(['cg_values.swell', 'cg_values.drift']);
    const mine = [{ name: 'swell', value: 0.375 }, { name: 'drift', value: -1.5 }];
    const theirs = [{ name: 'drift', value: 9 }, { name: 'swell', value: 8 }, { name: 'more', value: 7 }];
    const r = await steps([
      { wgsl: on, values: mine }, { wgsl: 'fn cartridge(uv: vec2f) -> vec4f { return cg_values.more; }', values: theirs },
      { wgsl: 'fn cartridge(uv: vec2f) -> vec4f { return 1; }' },
      { wgsl: readout(['cg_values.more', 'cg_values.swell']), values: theirs }, { wgsl: PLAIN },
    ]);
    const [a, bad, badPlain, b, none] = r;
    const held = (x) => x.compiled?.ok === false && x.errors.length === 0 && x.during.drew === x.during.frames && x.during.frames > 0 && x.after.drew === 3 && same(floats(x, 2), [0.375, -1.5]);
    const faults = [];
    if (why(a)) faults.push(why(a));
    for (const [n, x] of [['one with a mistake in it', bad], ['one with a mistake and no script', badPlain]]) if (!held(x)) faults.push(`beside ${n}: ${x.errors[0]?.slice(0, 120) ?? `${floats(x, 2).join(', ')}, on in ${x.during.drew} of ${x.during.frames}`}`);
    if (why(b) || !same(floats(b, 2), [7, 8])) faults.push(`the next reads ${why(b) || floats(b, 2).join(', ')}`);
    if (!plain(none)) faults.push(`one without a script after it: ${why(none)}`);
    owing('swap', 'what plays keeps its own values while the next compiles, and when it will not', faults.length === 0, faults.join('; ') || 'its two values held beside two that would not compile', unbuilt(a) && unbuilt(bad) && unbuilt(b) && plain(none));
  }
  {
    // A text each: one that has compiled is kept and not compiled again (34a-rev-3), and then there is nothing to hold against today's.
    const TEXTS = [PLAIN, PLAIN.replace('0.5', '0.25')];
    const r = await steps([{ wgsl: TEXTS[0] }, { wgsl: TEXTS[1], values: [] }]);
    const texts = await lab.page.evaluate((all) => all.map((w) => window.cartridgePasses.wrapped(w)), TEXTS);
    check('a cartridge with no values is compiled from today’s text behind one group', r.every((x, i) => plain(x) && same(x.shaders, [texts[i]])) && r.at(-1).pipelineGroups.every((n) => n === 1) && !texts.some((t) => /cg_values/.test(t)), `${r.at(-1).pipelineGroups.join(', ')} group(s), ${r.at(-1).groupEntries.join(', ')} places`);
  }

  console.log('\nfrom the file to the picture');
  {
    const code = readout(['cg_values.swell', 'cg_values.drift']);
    const s = await lab.page.evaluate((t) => window.cartridgePasses.shelf(t), JSON.stringify(scripted(TICK, [SWELL, DRIFT], { code })));
    const [r] = await steps([{ live: true, wgsl: '' }]);
    await lab.page.evaluate(() => window.cartridgePasses.unshelve());
    const got = floats(r, 2);
    // The frame itself is drawn in no harness here (the whole app on software WebGPU loses the device, 19ak-a9b), so its two lines and the app's one are read.
    const draw = readFileSync('src/engine/frame/draw.ts', 'utf8');
    // Each in its own branch: the values after the cartridge's shader and before the built-in's, and taken off after that.
    const [cartridge, builtIn] = [/CARTRIDGE_FRAME\.wgsl = cs\.wgsl;/, /CARTRIDGE_FRAME\.wgsl = builtIn\.wgsl;/].map((x) => draw.search(x));
    const sets = [...draw.matchAll(/CARTRIDGE_FRAME\.values = ([^;]*);/g)].map((m) => [m.index > builtIn ? 'built-in' : m.index > cartridge ? 'cartridge' : 'neither', m[1]]);
    const frame = [sets.length === 2 && sets[0][0] === 'cartridge' && /^cs\.values\b/.test(sets[0][1]), sets.length === 2 && sets[1][0] === 'built-in' && sets[1][1] === 'undefined'];
    const app = ['src/App.tsx', ...readdirSync('src/app').map((f) => `src/app/${f}`), ...readdirSync('src/hooks').map((f) => `src/hooks/${f}`)].filter((f) => /\.tsx?$/.test(f));
    const says = app.filter((f) => /^(?!\s*(\*|\/\/)).*\bsetCartridgeHearing\(\s*\(\) => (?:\{\s*return )?hearingFor\([^;]*\.features[^;]*\bbpm\b[^;]*\.kicks\b/m.test(readFileSync(f, 'utf8')));
    owing('wired', 'the values go from the file to the frame, and the app says what it hears', !s.error && plain(r) && same(got, [0.25, 1]) && frame.every(Boolean) && says.length > 0,
      `${s.error ?? (why(r) || `the picture reads ${got.join(' and ')}`)}; draw.ts hands them over: ${frame[0]}, and takes them off for a built-in: ${frame[1]}; what it hears is said in ${says.join(', ') || 'no file'}`,
      !s.error && unbuilt(r) && sets.length === 0 && says.length === 0);
  }
} finally { await lab.close(); }

console.log(`\n${failed ? 'FAIL' : 'ok'}: ${passed} passed, ${failed} failed, ${waiting} owed`);
process.exit(failed ? 1 : 0);

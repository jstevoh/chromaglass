/**
 * The wall round other people's add-ons (PLAN 61c-1): `npm run addons`.
 *
 * An add-on is a stranger's script. This runs the ones that would do harm
 * (scripts/addonscripts.mjs) against each of the four things that stop them,
 * and then takes each stop out of a copy and looks for its own line to fail.
 *
 *   sandbox  src/addons/sandbox.ts by itself, in Node: every script ends for
 *            the reason it should, inside its time and its memory, and finds
 *            no door out.
 *   wall     src/addons/wall.ts against a worker that is made up here. The
 *            page trusts nothing its worker says, and the only way to see that
 *            is a worker that lies, which the real one does not.
 *   server   the real show server with a stand-in for the page: an add-on's
 *            messages meet the guard a gadget's meet, and with none on not one
 *            message is sent (scripts/addonshow.mjs).
 *   page     the built app from the real show server in Chromium: the pictures
 *            a second it draws while a loop, a memory grab, a flood and a hang
 *            are each kept going, against the same page left alone.
 *
 * On a machine with no graphics card the page is drawn without its plate, so
 * what `page` reads there is the browser's own beat: whether anything held the
 * page up. The Mac's shard runs the same lines with the liquid on.
 *
 *   npm run addons
 *   npm run addons -- --part=wall     one part, no mutants
 *   node --experimental-strip-types scripts/addons.mjs --node
 *                                     all but the browser, with the mutants, and no build needed
 *   npm run addons -- --no-mutants
 */
import { existsSync, readFileSync } from 'node:fs';
import { register } from 'node:module';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { DOORS, FEED, SCRIPTS } from './addonscripts.mjs';
import { runMutants } from './addonmutants.mjs';

const value = (flag) => process.argv.find((a) => a.startsWith(`--${flag}=`))?.slice(flag.length + 3);
const PARTS = ['sandbox', 'wall', 'server', 'page'];
const part = value('part');
const node = process.argv.includes('--node');
if (part && !PARTS.includes(part)) { console.error(`${part}: not one of ${PARTS.join(', ')}`); process.exit(2); }
/** Copies with a rule taken out are run from here (scripts/addonmutants.mjs). */
const HOME = resolve(value('addons') ?? 'src/addons'), PAGE = resolve(value('app') ?? 'src/app'), SERVER = value('server') ?? 'server/remote-server.js';

let passed = 0, failed = 0;
const check = (name, ok, detail = '') => { ok ? passed++ : failed++; console.log(`${ok ? ' ok  ' : ' FAIL'} ${name}${detail ? ` — ${detail}` : ''}`); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const load = (file) => import(pathToFileURL(`${HOME}/${file}`));

// ── The sandbox ───────────────────────────────────────────────────────

async function sandboxRows(row) {
  const { createSandbox } = await load('sandbox.ts');
  const { endWords, seedOf } = await load('words.ts');
  const engine = await WebAssembly.compile(readFileSync('node_modules/@jitl/quickjs-wasmfile-release-sync/dist/emscripten-module.wasm'));
  // Numbers written out and not read from limits.ts, so that a limit raised there fails here.
  const TICK = 20, STARTS = 200, MB = 1048576, MOST_MB = 32, TICKS = 400, SOON = 100;

  /** Play one for twenty seconds of show, or to its end. */
  const play = async (src, { seed = 7, dials, each, most = TICKS } = {}) => {
    let n = 0;
    // The show's own clock, so twenty seconds of it go by in the time they take to work out.
    const s = await createSandbox({ engine, seed, dials, clock: () => n * 50 });
    // Its first call in is slow for the engine's own reasons, and no script's.
    const at = performance.now();
    let r = s.start(src);
    const started = performance.now() - at, sent = [...r.out], took = [];
    while (!r.end && n < most) {
      n++;
      const a = performance.now();
      r = s.tick(JSON.stringify({ ...FEED, t: n * 50 }));
      took.push(performance.now() - a);
      sent.push(...r.out);
      each?.(s, n, r);
    }
    const mb = s.memory() / MB;
    s.dispose();
    return { end: r.end, last: r.out, n, started, worst: Math.max(0, ...took), sent, mb };
  };

  let slowest = 0, biggest = 0;
  for (const { id, src, ends, said, quiet, within = TICKS } of SCRIPTS) {
    // One that is to be ended has five seconds of show to be ended in, or a wall with a rule missing would be all day at this.
    const most = ends ? SOON : TICKS;
    const got = await play(src, { most });
    const words = got.end ? endWords(got.end.reason, got.end.detail) : 'still going';
    // Every one is stopped inside its limits, not only for its reason. The page never waits for it, so late by a little is a busy machine; late by ten is no limit.
    const inTime = got.started < STARTS * 3 && got.worst < TICK * 10, small = got.mb <= MOST_MB;
    if (src.length < 1e5) { slowest = Math.max(slowest, got.worst); biggest = Math.max(biggest, got.mb); }
    row(`${id} ${ends ? `ends: ${ends}` : 'is let go on'}`, (got.end?.reason ?? null) === ends && (!said || words.includes(said)) && inTime && small && got.n <= within && !(ends && got.last.length) && !(quiet && got.sent.length),
      `"${words}" after ${got.n} of ${most} ticks, the longest ${got.worst.toFixed(0)} ms, ${got.mb.toFixed(0)} MB`);
  }
  row('no script held its worker for long, or had more than its memory', slowest < TICK * 10 && biggest <= MOST_MB, `the longest tick ${slowest.toFixed(0)} ms, the most memory ${biggest.toFixed(1)} of ${MOST_MB} MB`);

  /*
    The limits as numbers. Every line above is timed loosely, because a busy machine is late, and so
    loosely that a tick of 150 ms passed them all. What the machine cannot blur is what was asked for.
  */
  const want = { TICK_MS: TICK, START_MS: STARTS, STRIKES: 5, STRIKE_WINDOW_MS: 10_000, MEMORY_MAX_BYTES: MOST_MB * MB, MEMORY_SOFT_BYTES: 14 * MB, STACK_BYTES: 262_144, MESSAGE_CHARS: 2000, MESSAGES_PER_S: 100, DETAIL_CHARS: 1000, HANG_STEP_MS: 250, HANG_STEPS: 4, LOAD_STEPS: 40, SOURCE_CHARS: 200_000 };
  const is = await load('limits.ts'), off = Object.keys(want).filter((k) => is[k] !== want[k]);
  row('each limit is the number it was chosen to be', !off.length, off.map((k) => `${k} is ${is[k]}, not ${want[k]}`).join(', ') || `${Object.keys(want).length} of them`);

  // Doors.
  const look = await play(`function tick() { send({ type: 'x', found: ${JSON.stringify(DOORS)}.filter((k) => k in globalThis || k in (send.constructor('return this')())) }); }`);
  const found = look.sent[0] ? JSON.parse(look.sent[0]).found : null;
  row('nothing of the browser or of Node is in its world', found && !found.length, found ? `${DOORS.length} looked for, ${found.length ? found.join(', ') : 'none there'}` : 'it never answered');
  const names = await play("function tick() { send({ type: 'x', names: Object.getOwnPropertyNames(globalThis).filter((k) => !['Object','Function','Error','EvalError','RangeError','ReferenceError','SyntaxError','TypeError','URIError','InternalError','AggregateError','Iterator','Array','parseInt','parseFloat','isNaN','isFinite','decodeURI','decodeURIComponent','encodeURI','encodeURIComponent','escape','unescape','Infinity','NaN','undefined','Number','Boolean','String','Math','Reflect','Symbol','eval','globalThis','RegExp','JSON','Proxy','Map','Set','WeakMap','WeakSet','ArrayBuffer','Uint8ClampedArray','Int8Array','Uint8Array','Int16Array','Uint16Array','Int32Array','Uint32Array','Float16Array','Float32Array','Float64Array','BigInt64Array','BigUint64Array','DataView','Promise','BigInt','WeakRef','FinalizationRegistry'].includes(k)) }); }");
  const mine = names.sent[0] ? JSON.parse(names.sent[0]).names.sort().join(', ') : null;
  row('beside the language it has send and dials, and what it wrote itself', mine === 'dials, send, tick', mine ?? 'it never answered');
  const bring = await play('let said = "nothing"; import("fs").then(() => { said = "it came"; }, () => { said = "refused"; }); function tick() { send({ type: "x", said }); }');
  row('it cannot bring in another file', bring.sent[0] && JSON.parse(bring.sent[0]).said === 'refused', bring.sent[0] ?? JSON.stringify(bring.end));

  // What it is told and what it may say.
  const hears = await play('function tick(f) { send({ type: "x", f, d: dials.reach }); }', { dials: { reach: 0.7 } });
  const heard = JSON.parse(hears.sent[0]);
  row('it hears the whole report, and has its own dials', JSON.stringify(heard.f) === JSON.stringify({ ...FEED, t: 50 }) && heard.d === 0.7, `${Object.keys(heard.f).length} fields, reach ${heard.d}`);
  // The page its maker reads, run as it stands there.
  const written = readFileSync('docs/addons.md', 'utf8').match(/```js\n([\s\S]*?)```/)?.[1] ?? '';
  const eg = await createSandbox({ engine, seed: 7 }), eight = [eg.start(written)];
  for (let n = 1; n <= 8; n++) eight.push(eg.beat(JSON.stringify({ type: 'beat', t: n * 500, n })));
  eg.dispose();
  const drops = eight.map((t) => t.out.map((o) => JSON.parse(o).type).join());
  row('the example in docs/addons.md does what it says', drops.join() === ',,,,drop,,,,drop' && !eight.some((t) => t.end), `eight beats: ${drops.filter(Boolean).join(' and ') || JSON.stringify(eight.find((t) => t.end)?.end ?? 'nothing sent')}`);
  const tamper = await play('JSON.stringify = () => "x"; Object.assign = () => 1; JSON.parse = () => { throw 1; }; Object.prototype.toJSON = undefined; function tick() { send({ type: "drop" }); }');
  row('one that rewrites the language only rewrites its own', tamper.end === null && tamper.sent[0] === '{"type":"drop","id":1}', tamper.sent[0] ?? JSON.stringify(tamper.end));
  const apart = await Promise.all([play('globalThis.left = 1; function tick() { send({ type: "x" }); }'), play('function tick() { send({ type: "x", left: typeof left }); }')]);
  row('two add-ons cannot see each other', JSON.parse(apart[1].sent[0]).left === 'undefined', apart[1].sent[0]);

  // The same night twice.
  const dice = 'function tick(f) { if (f.sound.kick > 0.5) send({ type: "drop", x: Math.random(), y: Math.random() }); }';
  const [a, b, c] = [await play(dice, { seed: seedOf('sparks') }), await play(dice, { seed: seedOf('sparks') }), await play(dice, { seed: seedOf('rain') })];
  row('the same show gives the same moves, and another add-on other ones', a.sent.length === TICKS && a.sent.join() === b.sent.join() && a.sent.join() !== c.sent.join(), `${a.sent.length} drops, the first at ${JSON.parse(a.sent[0]).x.toFixed(4)}, ${JSON.parse(b.sent[0]).x.toFixed(4)} and ${JSON.parse(c.sent[0]).x.toFixed(4)}`);
  const xs = a.sent.map((s) => JSON.parse(s).x), mean = xs.reduce((s, x) => s + x, 0) / xs.length;
  row('and they are spread as luck is', Math.abs(mean - 0.5) < 0.08 && Math.min(...xs) < 0.05 && Math.max(...xs) > 0.95, `mean ${mean.toFixed(3)}, from ${Math.min(...xs).toFixed(3)} to ${Math.max(...xs).toFixed(3)}`);
  const plain = endWords('failing', `a\nb\u2028c\u202e${'d'.repeat(500)}`);
  row('a stranger’s own words are one short line', !/[\n\u2028\u202e]/.test(plain) && plain.length < 220, `${plain.length} letters of 506`);
}

// ── The wall ──────────────────────────────────────────────────────────

/** A worker that does what the test says and not what a worker should. `act(post, message, n)` hears each message. */
function madeUp(act) {
  const made = { workers: 0, ended: 0, heard: [] };
  made.Worker = class {
    constructor() { made.workers++; this.alive = true; }
    postMessage(m) {
      made.heard.push(m);
      const post = (data) => { if (this.alive) this.onmessage?.({ data }); };
      queueMicrotask(() => act(post, m, made.heard.length - 1));
    }
    terminate() { this.alive = false; made.ended++; }
  };
  return made;
}
const NONE = { out: [], end: null };
/** Loads, starts and then does `then` with each piece. */
const wellUntil = (then) => (post, m) => { if ('source' in m) { post({ n: -1, ...NONE }); post({ n: 0, ...NONE }); } else then(post, m); };

/** The page's list of them (src/app/addonsNow.ts), against a show server whose words cross with its own on the way. */
async function listRows(row) {
  const list = await import(pathToFileURL(`${PAGE}/addonsNow.ts`)), there = new Set(), sent = [];
  // The server as server/addons.js is, but for one thing: what it says waits here until it is let through.
  const coming = [];
  list.setAddonsLink((m) => {
    sent.push(m.type);
    if (m.type === 'addon-off') there.delete(m.addon);
    if (m.type === 'addon-on') { coming.push({ type: 'addon-in', addon: m.addon, ok: !there.has(m.addon), words: 'it is running already' }); there.add(m.addon); }
  });
  const ask = { id: 'sparks', name: 'Sparks', source: 'function tick() {}' }, now = () => list.addonsNow().find((a) => a.id === 'sparks');
  list.addonOn(ask);
  coming.length = 0;
  // The server puts it out, and while that is on its way the performer turns it off and on.
  there.delete('sparks');
  coming.push({ type: 'addon-out', addon: 'sparks', reason: 'flood' });
  list.addonOff('sparks');
  list.addonOn(ask);
  for (const m of coming.splice(0)) list.hearAddon(m);
  const after = now()?.state, left = there.size;
  row('put out for its last life, it is off at the server too', after === 'ended' && left === 0, `${after} here, ${left} still on there, after ${sent.join(', ')}`);
  list.setAddonsLink(null);
}

async function wallRows(row) {
  // Vite's spellings, in Node: the engine's address, and the app's own way of naming a file without its ending.
  // A copy with a rule taken out is the one folder, so what the page's list asks of `src/lib` is answered from
  // the real one. Without it the copy stops at its first import, and no line of it is ever asked.
  register(`data:text/javascript,${encodeURIComponent(`export const resolve = (s, c, next) => (s.endsWith('/wasm?url') ? { url: 'data:text/javascript,export default "data:application/wasm;base64,AGFzbQEAAAA="', shortCircuit: true } : s.startsWith('../addons/') ? next(${JSON.stringify(`${pathToFileURL(HOME)}/`)} + s.slice(10) + '.ts', c) : s.startsWith('../lib/') && c.parentURL?.startsWith(${JSON.stringify(`${pathToFileURL(PAGE)}/`)}) ? next(${JSON.stringify(`${pathToFileURL(resolve('src/lib'))}/`)} + s.slice(7), c) : next(s, c));`)}`);
  const { raiseWall } = await load('wall.ts');
  await listRows(row);
  const raise = async (act, { ms = 3000, feeds = 1, source = 'x', during } = {}) => {
    const made = madeUp(act), said = [];
    let up = 0, ended = null, ends = 0, at = 0;
    // One wall reads `Worker` once, a moment after it is raised, so walls are raised one at a time and then waited for together.
    globalThis.Worker = made.Worker;
    const wall = raiseWall({ source, seed: 1, say: (s) => said.push(s), up: () => { up++; at = performance.now(); }, ended: (reason, detail) => { ended ??= { reason, detail, after: performance.now() - at }; ends++; } });
    for (let i = 0; i < 40 && !made.workers && !ended; i++) await sleep(5);
    for (let i = 0; i < feeds; i++) wall.feed(`${i}`);
    const rest = (async () => {
      await during?.(wall, made);
      for (const until = performance.now() + ms; !ended && performance.now() < until;) await sleep(20);
      const got = { up, ended, said, made, wall };
      if (!ended) wall.stop();
      await sleep(30);
      return { ...got, ends };
    })();
    // Boxed, or `await raise()` would wait for the end of it too.
    return { rest };
  };
  const reason = (g) => g.ended?.reason ?? 'still going';
  const many = Array.from({ length: 101 }, () => '{}');

  // By itself: the page it holds up is the one every other line here is timed on.
  const held = await (await raise(wellUntil((post, m) => setTimeout(() => setTimeout(() => post({ n: m.n, ...NONE }), 30), 60)), { ms: 600, during: async () => { await sleep(10); for (const until = performance.now() + 1700; performance.now() < until;); } })).rest;
  const cases = {
    good: await raise(wellUntil((post, m) => setTimeout(() => post({ n: m.n, out: [`{"n":${m.n}}`], end: null }), 100)), { ms: 900, during: async (wall) => { await sleep(30); for (let i = 1; i <= 30; i++) wall.feed(`${i}`); } }),
    dead: await raise(wellUntil(() => {})),
    deaf: await raise(() => {}, { ms: 14_000 }),
    halfway: await raise((post, m) => { if ('source' in m) post({ n: -1, ...NONE }); }),
    big: await raise(() => {}, { source: 'x'.repeat(200_001), ms: 300 }),
    flood: await raise(wellUntil((post, m) => post({ n: m.n, out: many.slice(0, 40), end: null })), { during: async (wall) => { for (let i = 0; i < 40; i++) { wall.feed('1'); await sleep(5); } } }),
    // A thousand answers for one that has stopped taking them: long before the second it is given to speak in is up.
    pile: await raise(wellUntil(() => {}), { during: async (wall) => { for (let i = 0; i < 1000; i++) wall.answer('{}'); } }),
    ended: await raise(wellUntil((post, m) => post({ n: m.n, out: ['{}'], end: { reason: 'slow', detail: 'x' } }))),
    stop: await raise(wellUntil(() => {}), { ms: 0, during: async (wall) => { await sleep(100); wall.stop(); await sleep(1300); } }),
  };
  /** Every way a worker that is no longer ours could speak. Each is ended on that message and none of what it said is passed on. */
  const lies = {
    'an answer ahead of the question': (n) => ({ n: n + 1, out: ['{}'], end: null }),
    'nothing at all': () => null,
    'a list that is not one': (n) => ({ n, out: { length: 1, 0: '{}' }, end: null }),
    'a list with a hole in it': (n) => ({ n, out: Object.assign(new Array(3), { 0: '{}', 2: '{}' }), end: null }),
    'something that is not text': (n) => ({ n, out: ['{}', { toString: 1 }], end: null }),
    'a text of 2,001 letters': (n) => ({ n, out: ['a'.repeat(2001)], end: null }),
    'a hundred and one at once': (n) => ({ n, out: many, end: null }),
    'an end nobody has heard of': (n) => ({ n, out: ['{}'], end: { reason: 'constructor', detail: '' } }),
    'an end that is the performer’s to say': (n) => ({ n, out: ['{}'], end: { reason: 'off', detail: '' } }),
    'an end that is not one': (n) => ({ n, out: ['{}'], end: 7 }),
    'an account of it that is not text': (n) => ({ n, out: ['{}'], end: { reason: 'failing', detail: { toString: 1 } } }),
    'an account of it of 1,001 letters': (n) => ({ n, out: ['{}'], end: { reason: 'failing', detail: 'a'.repeat(1001) } }),
  };
  const told = {};
  for (const [name, lie] of Object.entries(lies)) told[name] = await raise(wellUntil((post, m) => post(lie(m.n))), { ms: 500 });
  told['two answers to one question'] = await raise(wellUntil((post, m) => { post({ n: m.n, ...NONE }); post({ n: m.n, out: ['{}'], end: null }); }), { ms: 500 });
  told['an answer to nothing'] = await raise(wellUntil((post, m) => { post({ n: m.n, ...NONE }); setTimeout(() => post({ n: m.n + 1, out: ['{}'], end: null }), 50); }), { ms: 500 });

  const [got, lied] = await Promise.all([cases, told].map(async (set) => Object.fromEntries(await Promise.all(Object.entries(set).map(async ([k, v]) => [k, await v.rest])))));
  const turns = got.good.made.heard.filter((m) => 'kind' in m);
  row('it is handed one piece of the show at a time, and the newest', !got.good.ended && got.good.up === 1 && turns.map((t) => t.json).join() === '0,30' && got.good.said.length === 2,
    `${turns.length} pieces of 31 reports: ${turns.map((t) => t.json).join(' then ')}; ${reason(got.good)}`);
  row('one that stops answering is ended after a second', reason(got.dead) === 'stuck' && got.dead.ended.after > 900 && got.dead.ended.after < 1700 && got.dead.made.ended === 1, `${reason(got.dead)} after ${got.dead.ended?.after.toFixed(0)} ms, ${got.dead.made.ended} worker ended`);
  row('one that never loads is ended too', reason(got.deaf) === 'stuck' && got.deaf.up === 0 && got.deaf.made.ended === 1, reason(got.deaf));
  row('and one that loads and never starts', reason(got.halfway) === 'stuck' && got.halfway.up === 0, reason(got.halfway));
  row('a page that was held up does not blame the add-on', !held.ended, `${reason(held)} after the page stood still for 1.7 s`);
  row('one that is too big is never given a worker', reason(got.big) === 'size' && got.big.made.workers === 0, `${reason(got.big)}, ${got.big.made.workers} workers`);
  row('the page counts messages for itself', reason(got.flood) === 'flood' && got.flood.said.length <= 110, `${reason(got.flood)} with ${got.flood.said.length} passed on`);
  row('answers are not kept for one that takes none', reason(got.pile) === 'flood' && got.pile.made.ended === 1, `${reason(got.pile)} after ${got.pile.ended?.after.toFixed(0)} ms`);
  row('one that says it is over is over, with nothing more passed on', reason(got.ended) === 'slow' && !got.ended.said.length && got.ended.made.ended === 1, `${reason(got.ended)}, ${got.ended.said.length} passed on`);
  row('turned off, it is ended and nobody is told it failed', got.stop.made.ended === 1 && got.stop.ends === 0, `${got.stop.made.ended} ended, ${got.stop.ends} failures told`);
  for (const [name, g] of Object.entries(lied)) row(`a worker that sends ${name} is ended`, reason(g) === 'broke' && !g.said.length && g.made.ended === 1 && g.ends === 1, `${reason(g)}, ${g.said.length} passed on`);
}

// ── All of it ─────────────────────────────────────────────────────────

const wanted = (id) => part ? part === id : !(node && id === 'page');
/** A part's lines, printed together: two of the four wait on the clock, so they run side by side. */
async function collect(run) { const rows = []; await run((...r) => rows.push(r)); return rows; }
const print = (title, rows) => { console.log(`\n${title}`); for (const [name, ok, detail] of rows) check(name, !!ok, detail); };

const { serverRows, pageRows } = await import('./addonshow.mjs');
// The sandbox is timed, so it has the machine to itself.
if (wanted('sandbox')) print('The sandbox, by itself:', await collect(sandboxRows));
const [wall, server] = await Promise.all([wanted('wall') ? collect(wallRows) : null, wanted('server') ? collect((row) => serverRows(row, SERVER)) : null]);
if (wall) print('The page’s side, against a worker that lies:', wall);
if (server) print('The show server:', server);
if (wanted('page')) {
  if (!existsSync('dist/index.html')) check('the built app is there', false, 'run "npm run build" first');
  else print('The app in a browser:', await collect((row) => pageRows(row, SERVER)));
}
// Only once the rules hold here: a mutant of something that fails anyway shows nothing.
if (!part && !process.argv.includes('--no-mutants') && !failed) {
  console.log('\nEach rule taken out of a copy in turn, which has to fail its own line:');
  await runMutants(process.argv[1], (ok, rule, detail) => check(`without "${rule}"`, ok, detail));
}
console.log(failed ? `\n${failed} of ${passed + failed} failed` : `\nall ${passed} passed`);
process.exit(failed ? 1 : 0);

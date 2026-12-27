/**
 * The link's script: what a gadget says, and what the contract says comes back
 * (docs/link.md, PLAN 61a-1).
 *
 * Two things have to answer a gadget alike: the show server, and the pretend
 * ChromaGlass a stranger builds against with no app (`kit/pretend.mjs`). If
 * they differ, a gadget that works at home fails at the show, and the person
 * who finds out is standing in the dark. The obvious check sends the same
 * messages to both and compares, but then neither can be built until the
 * other exists. So the answers are written once, here, from the contract, and
 * each side is held to them by its own command: `npm run kit` plays this to
 * the stand-in and `npm run devicelink` plays it to the real server. Two
 * things that both match a third match each other.
 *
 * Nothing here is a check on its own. Each part returns rows of
 * `[what, right, what was read]` for its caller to print, so a part that
 * could not run says so with a wrong row and never with an empty list.
 */
import WebSocket from 'ws';
import { readFileSync } from 'node:fs';
import { feedMessages } from '../server/osc.js';

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Every refusal's words, as docs/link.md's two tables say them; `wordsInDoc` holds the page to this list. */
export const DENIED = {
  version: 'this show speaks version 1 of the link',
  off: 'gadgets are switched off on the laptop',
  licence: 'gadgets need a Home or Pro licence on the laptop',
  key: "this gadget's key does not open this show: pair it again",
  refused: 'the performer said no',
  expired: 'nobody answered on the laptop: ask again',
  locked: 'too many wrong tries: wait and try again',
  busy: 'another gadget is being paired: try again',
  full: '16 gadgets are connected, the most a show takes',
  hello: 'not a hello this show understands',
};
export const REFUSED = {
  listen: () => 'this gadget only listens: the performer can let it play',
  message: () => 'not a message: send JSON with a type',
  type: (t) => `not something a gadget can send: ${t}`,
  dials: (...k) => `not dials a gadget can turn: ${k.join(', ')}`,
  empty: () => 'no dials named',
  number: (...k) => `a dial takes a number: ${k.join(', ')}`,
  many: () => 'at most 32 dials in one message',
  place: () => 'x and y go from 0 to 1',
  tilt: () => 'a tilt goes from -1 to 1',
  colour: () => 'a colour is written #rrggbb',
  action: (a) => `no such action: ${a}`,
  pace: (what = 'dial') => (what === 'dial' ? 'too fast: at most 4 setting changes a second' : 'too fast: at most 10 gestures a second'),
  look: () => 'a look change at most every 4 s',
  armed: () => 'nothing is armed: arm a look first',
  hand: (...k) => `the performer moved ${k.join(', ')} in the last 10 s; their hand wins`,
  plate: () => 'no plate is open on the laptop',
};
export const LOCKED_FILE = 'this file is locked, and this ChromaGlass cannot open locked files';

/** The words of the tables that docs/link.md does not hold, letter for letter. */
export function wordsMissingFrom(doc) {
  const rows = [
    ...Object.entries(DENIED).map(([k, w]) => `| \`${k}\` | \`${w}\` |`),
    ...Object.entries({
      listen: REFUSED.listen(), message: REFUSED.message(), type: REFUSED.type('<type>'), dials: REFUSED.dials('<names>'), empty: REFUSED.empty(),
      number: REFUSED.number('<names>'), many: REFUSED.many(), place: REFUSED.place(), tilt: REFUSED.tilt(), colour: REFUSED.colour(),
      action: REFUSED.action('<action>'), pace: REFUSED.pace(), look: REFUSED.look(), armed: REFUSED.armed(), hand: REFUSED.hand('<names>'), plate: REFUSED.plate(),
    }).map(([k, w]) => `| \`${k}\` | \`${w}\` |`),
    `| \`pace\` | \`${REFUSED.pace('gesture')}\` |`,
    `\`${LOCKED_FILE}\``,
  ];
  return rows.filter((r) => !doc.includes(r));
}

// ── A gadget ──────────────────────────────────────────────────────────

/**
 * One gadget's connection. `host` is the Host header it asks with: a gadget on
 * the venue's network asks for the laptop by its address, and the server tells
 * the laptop's own pages from everyone else by that header as well as by the
 * socket (server/laptop.js), so a harness that has only loopback says where it
 * is calling from here.
 */
export function gadget(port, { host = `show.local:${port}`, origin, readSlowly = false } = {}) {
  const ws = new WebSocket(`ws://127.0.0.1:${port}/remote-ws`, { headers: { Host: host }, ...(origin === undefined ? {} : { origin }), ...(readSlowly ? { perMessageDeflate: false } : {}) });
  const got = [];
  const waiters = new Set();
  let closed = null, status = null, asked = 1000;
  const settle = () => { for (const w of waiters) w(); };
  ws.on('message', (d) => {
    let m; try { m = JSON.parse(String(d)); } catch { m = { type: '(not JSON)', raw: String(d) }; }
    got.push({ at: performance.now(), m, bytes: d.length });
    settle();
  });
  ws.on('unexpected-response', (_q, res) => { status = res.statusCode; closed ??= `http ${status}`; res.destroy(); settle(); });
  ws.on('open', settle);
  ws.on('close', (code) => { closed ??= `closed ${code}`; settle(); });
  ws.on('error', (e) => { closed ??= e.message; settle(); });
  const until = (find, ms) => new Promise((resolve) => {
    const look = () => { const hit = find(); if (hit === undefined) return false; clearTimeout(timer); waiters.delete(look); resolve(hit); return true; };
    const timer = setTimeout(() => { waiters.delete(look); resolve(null); }, ms);
    waiters.add(look);
    look();
  });
  const g = {
    ws, got,
    get closed() { return closed; },
    get status() { return status; },
    open: () => until(() => (ws.readyState === 1 ? true : closed ? false : undefined), 5000),
    send: (m) => { if (ws.readyState === 1) ws.send(typeof m === 'string' ? m : JSON.stringify(m)); },
    /** The first message of `type` from `from` on (an index in `got`), or null after `ms`. */
    next: (type, ms = 3000, from = got.length) => until(() => got.slice(from).find((r) => (typeof type === 'function' ? type(r.m) : r.m.type === type))?.m ?? undefined, ms),
    ended: (ms = 3000) => until(() => closed ?? undefined, ms),
    of: (type) => got.filter((r) => r.m.type === type),
    /** Send one message with an id and wait for the answer that carries it. */
    ask: async (m, ms = 3000) => { const id = asked++; const from = got.length; g.send({ ...m, id }); return (await g.next((r) => r.type === 'answer' && r.id === id, ms, from)) ?? { ok: null, words: closed ?? 'no answer' }; },
    close: () => ws.close(),
    drop: () => ws.terminate(),
  };
  return g;
}

export const HELLO = { type: 'hello', role: 'device', v: 1, name: 'Check strip', wants: 'play' };

/** Open a connection and say hello; `came` is the first of code, welcome or denied (null if none came). */
export async function hello(port, extra, opts) {
  const g = gadget(port, opts);
  await g.open();
  g.send({ ...HELLO, ...extra });
  const came = await g.next((m) => ['device-code', 'welcome', 'denied'].includes(m.type), 3000, 0);
  return { g, came };
}

/** One answer against the contract's: the reason, the words, and that a refusal carries nothing else the gadget could act on. */
const refusedAs = (a, reason, words) => a.type === 'answer' && a.ok === false && a.reason === reason && a.words === words && a.dials === undefined;
const saw = (a) => (a.ok === true ? `ok${a.dials ? ` ${JSON.stringify(a.dials)}` : ''}` : `${a.reason ?? '-'}: ${a.words ?? '-'}`);
const near = (a, b, eps = 0.011) => typeof a === 'number' && Math.abs(a - b) <= eps;

// ── The script ────────────────────────────────────────────────────────

/**
 * The hands `playPart` is let play, in order, as `type x y colour`: what the
 * show has to have had when it is done, and all it has to have had. A refused
 * hand that was passed on as well as refused is one too many here, whatever
 * was wrong with it. A place is a hundredth, since a third of these are sums.
 */
export const handSaid = (m) => [m.type, ...(m.type === 'dye' ? [] : [m.x, m.y].map((v) => (typeof v === 'number' ? Math.round(v * 100) / 100 : JSON.stringify(v)))), ...(m.type === 'dye' || m.color !== undefined ? [String(m.color).toLowerCase()] : [])].join(' ');
export const HANDS_PLAYED = [
  'drop 0.5 0.5', 'drop 0.2 0.8 #33aaff', 'blow 0.5 0.5', 'press 0 1', 'finger 0.4 0.4', 'spin 0.9 0.5', 'rings 0.5 0.1', 'dye #ff8800', 'tilt 0.5 -0.5', 'tilt 0 0',
  ...Array.from({ length: 10 }, (_, i) => `drop ${Math.round(5 * i) / 100} 0.5`), 'drop 0.5 0.5',
];

/** A gadget that may only listen: it reads, and nothing it sends does anything. */
export async function listenPart(g) {
  const rows = [];
  const a = await g.ask({ type: 'read', dials: ['spinRpm'] });
  rows.push(['a listener may read a dial', a.ok === true && Number.isFinite(a.dials?.spinRpm), saw(a)]);
  for (const m of [{ type: 'dial', dials: { spinRpm: 3 } }, { type: 'drop', x: 0.5, y: 0.5 }, { type: 'tilt', x: 0.2, y: 0 }, { type: 'dye', color: '#ff0000' }, { type: 'action', action: 'go' }]) {
    const b = await g.ask(m);
    rows.push([`a listener's ${m.type} is refused`, refusedAs(b, 'listen', REFUSED.listen()), saw(b)]);
  }
  const c = await g.ask({ type: 'patch', settings: { spinRpm: 1 } });
  rows.push(["a listener's unknown message is refused as unknown", refusedAs(c, 'type', REFUSED.type('patch')), saw(c)]);
  const d = await g.ask({ type: 'read', dials: ['spinRpm'] });
  rows.push(['and the dial has not moved', d.ok === true && d.dials?.spinRpm === a.dials?.spinRpm, `${a.dials?.spinRpm} then ${d.dials?.spinRpm}`]);
  return rows;
}

/** The names a gadget might guess at: another role's messages and the room's buttons. */
const NOT_A_GADGETS = ['patch', 'preset', 'cue', 'cue-look', 'state', 'lights', 'beat', 'blackout', 'hello', 'display-pin', 'liquid', 'stirbar', 'assistant-undo', 'assistant-live', 'assistant-outputs', 'device-allow', 'device-mode', 'devices-on', 'constructor', '__proto__'];
const NOT_A_GADGETS_ACTION = ['blackout-toggle', 'live-start', 'live-stop', 'record-toggle', 'clear', 'drain', 'preset-next', 'back', 'standby-on', 'seq-play', 'constructor', ''];

/**
 * A gadget that may play, all the way through the contract's tables. `room` is
 * a room setting's key, which has to be refused in the very words an unknown
 * name is. Waits stand where the pace would otherwise blur what is being asked:
 * a refused message costs nothing, so only the accepted ones need spacing.
 */
export async function playPart(g, { room }) {
  const rows = [];
  const row = (what, ok, a) => rows.push([what, !!ok, typeof a === 'string' ? a : saw(a)]);
  const read = async (k) => (await g.ask({ type: 'read', dials: [k] }));
  const fresh = () => sleep(1100);

  // Dials.
  let a = await g.ask({ type: 'dial', dials: { spinRpm: 10, oilTension: 0.25 }, glide: 0.5 });
  row('two dials turned at once say where they are going', a.ok === true && a.dials?.spinRpm === 10 && a.dials?.oilTension === 0.25, a);
  await sleep(1200);
  a = await read('spinRpm');
  row('and they get there', a.ok === true && near(a.dials?.spinRpm, 10), a);
  a = await g.ask({ type: 'dial', dials: { spinRpm: 1e6 }, glide: 0.5 });
  row('a number past the end is taken to the end', a.ok === true && a.dials?.spinRpm === 45, a);
  await fresh();
  a = await g.ask({ type: 'dial', dials: { spinRpm: -20 }, glide: 2 });
  await sleep(700);
  const mid = await read('spinRpm');
  row('a dial glides, it does not jump', a.ok === true && mid.ok === true && mid.dials.spinRpm < 44 && mid.dials.spinRpm > -19, mid);
  await sleep(1800);
  a = await read('spinRpm');
  row('and the glide lands', a.ok === true && near(a.dials?.spinRpm, -20), a);
  await fresh();
  for (const [what, k] of [['an unknown name', 'noSuchDial'], ["a room setting", room], ['a name every object has', 'constructor']]) {
    a = await g.ask({ type: 'dial', dials: { spinRpm: 5, [k]: 1 }, glide: 0.5 });
    row(`${what} (${k}) is refused, and in the same words`, refusedAs(a, 'dials', REFUSED.dials(k)), a);
    a = await g.ask({ type: 'read', dials: [k] });
    row(`and cannot be read (${k})`, refusedAs(a, 'dials', REFUSED.dials(k)), a);
  }
  await sleep(700);
  a = await read('spinRpm');
  row('the good dial beside a refused one has not moved: no halves', a.ok === true && near(a.dials?.spinRpm, -20), a);
  for (const bad of ['fast', null, true, [1]]) {
    a = await g.ask({ type: 'dial', dials: { spinRpm: bad } });
    row(`a dial of ${JSON.stringify(bad)} is refused`, refusedAs(a, 'number', REFUSED.number('spinRpm')), a);
  }
  a = await g.ask({ type: 'dial', dials: {} });
  row('no dials is refused', refusedAs(a, 'empty', REFUSED.empty()), a);
  a = await g.ask({ type: 'dial', dials: Object.fromEntries(Array.from({ length: 33 }, (_, i) => [`d${i}`, 0])) });
  row('thirty-three is refused', refusedAs(a, 'many', REFUSED.many()), a);

  // The dials' pace. The first four are read together with the fifth, so a
  // guard that counted nothing, or everything, is caught either way.
  await fresh();
  let many = await Promise.all([1, 2, 3, 4, 5].map((v) => g.ask({ type: 'dial', dials: { spinRpm: v }, glide: 0.5 })));
  row('four dial messages in a second go through and the fifth does not', many.slice(0, 4).every((r) => r.ok === true) && refusedAs(many[4], 'pace', REFUSED.pace()), many.map(saw).join(' · '));
  a = await g.ask({ type: 'drop', x: 0.5, y: 0.5 });
  row('the hands have their own pace: a drop still lands', a.ok === true, a);
  // All four programs of 61a-9's cold build sent a message for each dial, since
  // the page did not say that a message is one change whatever it names. It says
  // so now, and a guard that counted dials would refuse the third of these.
  await fresh();
  many = await Promise.all([1, 2, 3, 4, 5].map((v) => g.ask({ type: 'dial', dials: { spinRpm: v, oilTension: 0.3 + v / 50 }, glide: 0.5 })));
  row('nor does naming two dials in each cost any more', many.slice(0, 4).every((r) => r.ok === true) && refusedAs(many[4], 'pace', REFUSED.pace()), many.map(saw).join(' · '));
  // Its answer says no; this says it did not turn the dial all the same. The
  // wait is the glide and then the time a page takes to say where a dial is.
  await sleep(1200);
  a = await read('spinRpm');
  row('and the fifth turned nothing: the dial is where the fourth put it', a.ok === true && near(a.dials?.spinRpm, 4), a);
  await fresh();

  // Hands.
  for (const m of [
    { type: 'drop', x: 0.2, y: 0.8, amount: 0.5, color: '#33aaff' }, { type: 'blow', x: 0.5, y: 0.5, amount: 1, dx: 0.5, dy: 0 }, { type: 'press', x: 0, y: 1 },
    { type: 'finger', x: 0.4, y: 0.4, dx: 0.1, dy: 0.2 }, { type: 'spin', x: 0.9, y: 0.5, hand: 1 }, { type: 'rings', x: 0.5, y: 0.1, dx: 0, dy: 1 }, { type: 'dye', color: '#FF8800' },
    { type: 'tilt', x: 0.5, y: -0.5 }, { type: 'tilt', x: 0, y: 0 },
  ]) {
    a = await g.ask(m);
    row(`${m.type} ${m.type === 'tilt' ? `to ${m.x}, ${m.y} ` : ''}is taken`, a.ok === true, a);
  }
  for (const [what, m, reason, words] of [
    ['a drop off the picture', { type: 'drop', x: 1.5, y: 0.5 }, 'place', REFUSED.place()],
    ['a drop with no place', { type: 'drop', x: 0.5 }, 'place', REFUSED.place()],
    ['a place in words', { type: 'press', x: 'left', y: 0.5 }, 'place', REFUSED.place()],
    ['a tilt too far', { type: 'tilt', x: 2, y: 0 }, 'tilt', REFUSED.tilt()],
    ['a colour by name', { type: 'drop', x: 0.5, y: 0.5, color: 'red' }, 'colour', REFUSED.colour()],
    ['a dye with no colour', { type: 'dye' }, 'colour', REFUSED.colour()],
  ]) {
    a = await g.ask(m);
    row(`${what} is refused`, refusedAs(a, reason, words), a);
  }
  await fresh();
  many = await Promise.all(Array.from({ length: 11 }, (_, i) => g.ask({ type: 'drop', x: 0.05 * i, y: 0.5 })));
  row('ten gestures in a second go through and the eleventh does not', many.slice(0, 10).every((r) => r.ok === true) && refusedAs(many[10], 'pace', REFUSED.pace('gesture')), `${many.filter((r) => r.ok === true).length} of 11 taken, the last: ${saw(many[10])}`);
  a = await read('spinRpm');
  row('and a dial can still be read', a.ok === true, a);

  // Buttons.
  await fresh();
  a = await g.ask({ type: 'action', action: 'go' });
  row('go with nothing armed is refused', refusedAs(a, 'armed', REFUSED.armed()), a);
  a = await g.ask({ type: 'action', action: 'next' });
  row('next is taken', a.ok === true, a);
  a = await g.ask({ type: 'action', action: 'previous' });
  row('and a second look change at once is not', refusedAs(a, 'look', REFUSED.look()), a);
  a = await g.ask({ type: 'action', action: 'pause' });
  row('pause is no look change: taken', a.ok === true, a);
  await fresh();
  const wrong = [];
  for (const action of NOT_A_GADGETS_ACTION) { const r = await g.ask({ type: 'action', action }); if (!refusedAs(r, 'action', REFUSED.action(action))) wrong.push(`${action}: ${saw(r)}`); }
  row(`${NOT_A_GADGETS_ACTION.length} buttons that are not a gadget's are refused by name`, !wrong.length, wrong.join(' · ') || 'blackout, stream, recording, clear and the rest');

  // Everything else.
  const through = [];
  for (const type of NOT_A_GADGETS) { const r = await g.ask({ type }); if (!refusedAs(r, 'type', REFUSED.type(type))) through.push(`${type}: ${saw(r)}`); }
  row(`${NOT_A_GADGETS.length} messages that are not a gadget's are refused by name`, !through.length, through.join(' · ') || 'the page\'s, the phone\'s and the pairing\'s own');
  for (const junk of ['{', '[]', '3', 'null', '{"no":"type"}']) {
    const from = g.got.length;
    g.send(junk);
    const r = await g.next('answer', 2000, from);
    row(`${junk} is answered, with no id`, !!r && r.id === null && refusedAs(r, 'message', REFUSED.message()), r ?? 'no answer');
  }
  const from = g.got.length;
  g.send({ type: 'drop', x: 0.5, y: 0.5 });
  const r = await g.next('answer', 2000, from);
  row('a message without an id is answered with id null', !!r && r.ok === true && r.id === null, r ? JSON.stringify(r) : 'no answer');
  row('the gadget is still connected after all of it', g.closed === null, String(g.closed ?? 'connected'));
  return rows;
}

// ── The feed ──────────────────────────────────────────────────────────

const r4 = (v) => Math.round(v * 1e4) / 1e4;

/**
 * The feed a display's `lights` report has to become, made from what OSC out
 * makes of the same report (`feedMessages`), so "one for one" is measured
 * against the code the VJ apps already read and not against a second copy of
 * its sums. `t` is left out: it is the show's own clock.
 */
export function feedOf(report) {
  const osc = Object.fromEntries(feedMessages(report).map(([a, [v]]) => [a.replace('/chromaglass/out/', ''), r4(v)]));
  const layers = [];
  for (let n = 1; `layer/${n}/red` in osc; n++) layers.push({ red: osc[`layer/${n}/red`], green: osc[`layer/${n}/green`], blue: osc[`layer/${n}/blue`], fill: osc[`layer/${n}/fill`] });
  const pick = (head, names) => Object.fromEntries(names.map((k) => [k, osc[`${head}/${k}`]]));
  const bands = [];
  for (let n = 1; `band/${n}` in osc; n++) bands.push(osc[`band/${n}`]);
  const m = report.motion;
  return {
    layers, colour: pick('colour', ['red', 'green', 'blue', 'hue', 'brightness']), master: osc.master,
    sound: 'sound/level' in osc ? pick('sound', ['level', 'kick', 'bass', 'snare', 'hats', 'note']) : null, bands, bpm: osc.bpm,
    motion: m ? { speed: r4(m.speed), turning: r4(m.turning), driftX: r4(m.driftX), driftY: r4(m.driftY) } : null,
  };
}

/** What is wrong with one feed message, by the contract's table: a missing field, a number outside its range or not rounded, or one the table does not have. */
export function feedFaults(f) {
  const bad = [];
  const num = (v, path, lo, hi) => { if (typeof v !== 'number' || !Number.isFinite(v)) bad.push(`${path} is ${JSON.stringify(v)}`); else if (v < lo || v > hi) bad.push(`${path} ${v} is outside ${lo}..${hi}`); else if (Math.abs(v - r4(v)) > 1e-12) bad.push(`${path} ${v} is not rounded`); };
  // A field only the pretend show sends is one a stranger builds on and never hears again.
  const only = (o, path, names) => { for (const k of Object.keys(o)) if (!names.includes(k)) bad.push(`${path}${k} is not in the table`); };
  const all = (o, path, names, lo = 0, hi = 1, also = []) => { if (!o || typeof o !== 'object') { bad.push(`${path} is ${JSON.stringify(o)}`); return; } only(o, `${path}.`, [...names, ...also]); for (const k of names) num(o[k], `${path}.${k}`, lo, hi); };
  only(f ?? {}, '', ['type', 't', 'layers', 'colour', 'master', 'sound', 'bands', 'bpm', 'motion']);
  if (!Number.isInteger(f?.t) || f.t < 0) bad.push(`t is ${JSON.stringify(f?.t)}`);
  if (!Array.isArray(f?.layers) || f.layers.length < 1 || f.layers.length > 8) bad.push(`layers: ${JSON.stringify(f?.layers)?.slice(0, 40)}`); else f.layers.forEach((l, i) => all(l, `layers[${i}]`, ['red', 'green', 'blue', 'fill']));
  all(f?.colour, 'colour', ['red', 'green', 'blue', 'hue', 'brightness']);
  num(f?.master, 'master', 0, 1);
  if (f?.sound !== null) all(f?.sound, 'sound', ['level', 'kick', 'bass', 'snare', 'hats', 'note']);
  if (!Array.isArray(f?.bands) || f.bands.length > 32) bad.push('bands'); else f.bands.forEach((v, i) => num(v, `bands[${i}]`, 0, 1));
  num(f?.bpm, 'bpm', 0, 400);
  if (f?.motion !== null) { all(f?.motion, 'motion', ['turning', 'driftX', 'driftY'], -1e4, 1e4, ['speed']); num(f?.motion?.speed, 'motion.speed', 0, 1e4); }
  return bad;
}

/** The names of the settings only the room may move, for the lines that try each of them. */
export const roomKeys = () => JSON.parse(readFileSync('server/assistant-room-keys.json', 'utf8'));

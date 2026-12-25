#!/usr/bin/env node
/**
 * Decks played from the APC40 (PLAN 51c-5, on 51h's Projectors layout and 30c-5's give-back).
 *
 *   npm run apcdecks                                                 (every line; red on main until it is built)
 *   npm run apcdecks -- --owed=cross,back,pad,led,dark,readout       (as checks.json runs it until then)
 *
 * With Decks on (51c-2, lib/deckDissolve.ts) each Go goes to the projector
 * that is dark and the A/B crossfade carries the light to it. On a real rig
 * that is two hands on one fader and an eye on which lamp is out. The APC40 has
 * the fader, the crossfader, and on main it tips the plate instead (Tilt,
 * lib/midi.ts); nothing on the board turns Decks on, and nothing anywhere, on
 * the board or on a screen, says which projector the next look will go to. An
 * operator who guesses wrong loads the look onto the lit wall. The item asks for
 * three things, and this holds six lines for them:
 *
 *   A. [cross]    A layout of the pads (Bank ◀ ▶ steps them) on which the
 *                 crossfader is the A/B crossfade, end to end, and does not
 *                 also tip the plate. Which layout is not named here: it is
 *                 found by sweeping the crossfader on each one Bank ▶ reaches.
 *   B. [back]     The crossfader is only lent to it. Stepped off it, by the
 *                 board or by Settings, the crossfader is what it was: Tilt,
 *                 or whatever the operator had learned it to, and every other
 *                 control too, on every bank; also when the app was closed on
 *                 that layout and opened again, or the show opened on another
 *                 machine, since the map is what is saved and what travels.
 *   C. [pad]      One of the forty pads there turns Decks on, and a second
 *                 press turns it off, also after a screen has changed it. It
 *                 does that and sets nothing else.
 *   D. [led]      That pad is lit with Decks on and reads another way with it
 *                 off, whoever changed it, the pad or a screen; and a pad that
 *                 does nothing on this layout is not left lit from the last.
 *   E. [dark]     Some light on the board follows which deck is dark, by
 *                 deckDissolve's own `darkDeck` (B up to and at the middle, A
 *                 past it), as the crossfade moves from the screen or a glide.
 *   F. [readout]  So does the projector bank (components/ProjectorBank.tsx):
 *                 with two projectors and Decks on it draws an element with
 *                 the test id `<testId>-dark`, `data-deck="A"` or `"B"`, and
 *                 words that say that projector is dark; with one projector
 *                 there is none. The bank is one component on the desk's Mixer,
 *                 in Settings, on the phone's Mix sheet and on the remote, so
 *                 it is drawn here both ways it is used, for a mouse and
 *                 (`touch`) for a thumb.
 *
 * Nothing is read from the source and no table is compared with a copy of
 * itself. The app's own hook (hooks/useMidi.ts) is mounted by React in node on a
 * made Web MIDI port: every press and fader here is the three bytes the board
 * sends, every light is the bytes it would be sent, and what the hook does to
 * the app is what it asks its host to set. A map that binds the right control to
 * the right setting and still does nothing when pressed reads as nothing here,
 * and that is not a made-up case: a note bound to a setting goes through soft
 * takeover like a fader (a press is a jump from 0 to the top, so it is held for
 * a pickup that never comes), so on main a pad learned to Decks is dead, and a
 * layout that only adds the binding would ship a dead pad.
 *
 * What a build has to take as given, since the harness is its host: `projDeck`
 * and `projCross` are read through the host's `getSetting`, as every ring's
 * value is now (the hook looks every 100 ms), and Decks is turned on and off
 * through its `setSetting`, as every screen does it. A new field on
 * `MidiFeedback`, or a new action, would be one this host does not know: the
 * light would stay dark here and the pad would fire a name into nothing (which
 * is then said, and is red, not owed). And the readout's words are searched for
 * a capital A or B standing alone, so an "A" that is an article would read as
 * the projector's name.
 *
 * What it leaves open: what a board or the bank shows of the dark deck with
 * Decks off, which pad it is, and the colours. What it cannot see is the board
 * itself: whether an LED level is told from another across a dark room is the
 * owner's hands on the real one.
 *
 * Each line is owed only while what it asks for is measured absent (no layout
 * sends the crossfade, no pad reaches Decks, no light moves). A PR that builds
 * one takes its id out of `--owed` in checks.json and never edits a line here.
 */
import { spawnSync } from 'node:child_process';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

const checks = [];
let failed = 0;
const check = (name, ok, detail = '') => {
  checks.push(name);
  if (!ok) failed += 1;
  console.log(`${ok ? ' ok ' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
};

const IDS = ['cross', 'back', 'pad', 'led', 'dark', 'readout'];
/** Set below, by measuring: true while the thing a line asks for is nowhere to be found. */
const absent = Object.fromEntries(IDS.map((id) => [id, false]));
const flag = process.argv.find((a) => a.startsWith('--owed='));
const owed = new Set(flag ? flag.slice('--owed='.length).split(',').filter(Boolean) : []);
const unknown = [...owed].filter((id) => !IDS.includes(id));
if (unknown.length) check('every id in --owed is a line of this check', false, `unknown: ${unknown.join(', ')} (known: ${IDS.join(', ')})`);
const owedCheck = (id, name, ok, detail) => {
  if (!owed.has(id)) return check(name, ok, detail);
  if (ok) return check(name, false, `${detail}; it passes, so it is no longer owed: take "${id}" out of --owed`);
  if (!absent[id]) return check(name, false, `${detail}; owed, but what it is owed for has been built and misses`);
  console.log(` owed  ${name} — ${detail}`);
};

// ── The browser the hook needs, and no more ──────────────────────────
/*
  The hook draws nothing, so its page is a root React can hang on and the four
  things the hook asks a browser for: storage (the saved map and that MIDI is
  on), the MIDI ports, a clock, and events nobody sends. Set before React's DOM
  half is imported, which looks for a window once, when it loads; so the app's
  modules are imported below, not at the top.
*/
const none = () => {};
const node = (more) => ({ addEventListener: none, removeEventListener: none, ...more });
const HTML = 'http://www.w3.org/1999/xhtml';
const doc = node({ nodeType: 9, nodeName: '#document', visibilityState: 'visible', hidden: false, activeElement: null });
doc.documentElement = node({ nodeType: 1, nodeName: 'HTML', tagName: 'HTML', namespaceURI: HTML, ownerDocument: doc });
doc.body = node({ nodeType: 1, nodeName: 'BODY', tagName: 'BODY', namespaceURI: HTML, ownerDocument: doc });
const store = new Map();
const define = (k, value) => Object.defineProperty(globalThis, k, { value, configurable: true, writable: true });
define('localStorage', { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => { store.set(k, String(v)); }, removeItem: (k) => { store.delete(k); } });
define('document', doc);
define('window', globalThis);
define('addEventListener', none);
define('removeEventListener', none);
define('HTMLIFrameElement', class {});
define('location', { protocol: 'http:', host: 'localhost', hostname: 'localhost', origin: 'http://localhost', href: 'http://localhost/', search: '', hash: '' });

/** Every message the board has been sent, in order. */
const sent = [];
let sentAt = 0;
const board = { id: 'apc-in', name: 'APC40 mkII', onmidimessage: null };
const lights = { id: 'apc-out', name: 'APC40 mkII', send: (d) => { sent.push([...d]); sentAt = performance.now(); } };
const access = { inputs: new Map([[board.id, board]]), outputs: new Map([[lights.id, lights]]), onstatechange: null };
define('navigator', { requestMIDIAccess: async () => access, userAgent: 'node', platform: 'node' });

const { createRoot } = await import('react-dom/client');
const { useMidi } = await import('../src/hooks/useMidi.ts');
const { LEARNABLE_SETTINGS } = await import('../src/lib/midi.ts');
const { darkDeck } = await import('../src/lib/deckDissolve.ts');
const { DEFAULT_SETTINGS } = await import('../src/types.ts');
const { ProjectorBank } = await import('../src/components/ProjectorBank.tsx');
const { bankHasTwo } = await import('../src/lib/projectorBank.ts');

// ── The app round the hook ───────────────────────────────────────────
const settings = { ...DEFAULT_SETTINGS };
/** What the hook asked to be set, `[key, value]`, since `writes.length = 0`. */
const writes = [];
/** What it asked to be done by name, since `fired.length = 0`. */
const fired = [];
const toggles = { play: true, automate: false, overlays: false, sequencer: false, blackout: false, record: false, standby: false };
const host = {
  getSetting: (k) => settings[k],
  setSetting: (k, v) => { settings[k] = v; writes.push([k, v]); redraw(); },
  action: (a) => { fired.push(a); }, applyPreset: none, selectDye: none,
};
let midi = null;
let root = null;
/* Forty looks for the Looks layout to lay: with none it lays no pad, and the map reads as on no layout at all. */
const LOOKS = Array.from({ length: 40 }, (_, i) => `look-${i}`);
const Seat = () => {
  midi = useMidi(host, { activePresetId: null, dyeIndex: -1, presetColor: () => null, paletteColor: () => null, toggles: { ...toggles } }, LOOKS);
  return null;
};
/* App() draws again on every setting that changes, so the harness does too: a build may lean on either the draw or the hook's own clock. */
const redraw = () => root?.render(createElement(Seat));
const open = () => {
  root = createRoot(node({ nodeType: 1, nodeName: 'DIV', tagName: 'DIV', namespaceURI: HTML, ownerDocument: doc }));
  redraw();
};
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (f, ms = 3000) => {
  for (const t = performance.now(); performance.now() - t < ms;) { if (f()) return true; await wait(10); }
  return !!f();
};
/**
 * The board has been sent all it is going to be. The hook leaves a control
 * alone for 400 ms after a hand was on it and looks at the settings every
 * 100 ms, so a light is read 550 ms after the last message from the board, 250
 * after a change on a screen, and once nothing has been sent for a quarter of
 * a second.
 */
let heardAt = -1e9;
const settled = async () => {
  await wait(Math.max(250, heardAt + 550 - performance.now()));
  await until(() => performance.now() - sentAt > 250);
};

// ── The board's own bytes (APC40 mkII Communications Protocol) ───────
const CROSSFADER = 0x0f, BANK_PREV = 0x3c, BANK_NEXT = 0x3d, GRID = 40;
const play = async (...data) => { heardAt = performance.now(); board.onmidimessage?.({ data: new Uint8Array(data), timeStamp: performance.now() }); await wait(2); };
const press = async (num, ch = 0) => { await play(0x90 | ch, num, 127); await play(0x80 | ch, num, 0); };
/**
 * A hand on the crossfader, end to end and back, every fourth step of its 128. It starts
 * and ends at the bottom, so it crosses the setting's value wherever that is
 * and picks it up (soft takeover), as a hand does. The crossfade is put at the
 * bottom first, so what the fader writes of it is the whole of its travel and
 * not the part above its default, the middle.
 */
const sweep = async () => {
  settings.projCross = 0;
  writes.length = 0;
  const up = [];
  for (let v = 0; v <= 124; v += 4) await play(0xb0, CROSSFADER, v);
  await play(0xb0, CROSSFADER, 127);
  up.push(...writes);
  for (let v = 124; v >= 0; v -= 4) await play(0xb0, CROSSFADER, v);
  return { up, all: [...writes], keys: [...new Set(writes.map(([k]) => k))] };
};
const crossfaderKeys = async () => (await sweep()).keys.join('+') || 'nothing';
/** Bank ▶ until the layout shows; the board's own way there. */
const goTo = async (layout) => { for (let i = 0; i < 12 && midi.padLayout !== layout; i++) { await press(BANK_NEXT); await wait(40); } return midi.padLayout === layout; };
/*
  What each light was last told. A pad of the grid is one lamp whose message
  channel is how it lights (0 solid, the rest pulse and blink), so its state is
  the channel and the level together; a button below the grid is one lamp a
  track, the channel its column. A lamp never written is out, which is level 0
  whatever the channel says.
*/
const lamps = () => {
  const m = new Map();
  for (const [status, num, level] of sent) {
    if ((status & 0xf0) !== 0x90 && (status & 0xf0) !== 0x80) continue;
    const ch = status & 0x0f, lit = (status & 0xf0) === 0x90 ? level : 0;
    if (num < GRID) m.set(`pad ${num}`, lit ? `${lit}${ch ? `/${ch}` : ''}` : '0');
    else m.set(`button ${num}/${ch}`, String(lit));
  }
  return m;
};
const lampOf = (snap, key) => snap.get(key) ?? '0';
const ring = (num, ch = 0) => sent.findLast(([s, n]) => s === (0xb0 | ch) && n === num)?.[2] ?? null;

/** A screen, a glide or another desk sets it: the setting changes and the app draws. */
const screen = async (patch) => { Object.assign(settings, patch); redraw(); await settled(); };

// ── The two verdicts, kept apart so they can be shown wrong answers ──
/** The lamps that are one thing in every reading with A dark, another in every one with B dark. */
const followers = (readings) => {
  const keys = new Set(readings.flatMap((r) => [...r.lamps.keys()]));
  return [...keys].filter((k) => {
    const of = (deck) => new Set(readings.filter((r) => darkDeck(r.cross) === deck).map((r) => lampOf(r.lamps, k)));
    const a = of(0), b = of(1);
    return a.size === 1 && b.size === 1 && [...a][0] !== [...b][0];
  });
};
const movers = (readings) => [...new Set(readings.flatMap((r) => [...r.lamps.keys()]))]
  .filter((k) => new Set(readings.map((r) => lampOf(r.lamps, k))).size > 1);
/**
 * What the bank says is dark: null when it draws no such element, otherwise
 * its attribute and the words in it. The words have to say "dark" and name the
 * one projector: an attribute nobody can read is not a readout.
 */
const darkReadout = (html, testId) => {
  const at = html.indexOf(`data-testid="${testId}-dark"`);
  if (at < 0) return null;
  const start = html.lastIndexOf('<', at), tagEnd = html.indexOf('>', at);
  const tag = html.slice(start, tagEnd + 1), name = /^<([a-z0-9]+)/i.exec(tag)[1];
  // To its own closing tag, counting any of the same name inside it.
  const tags = new RegExp(`<(/?)${name}(?=[\\s>])[^>]*>`, 'gi');
  tags.lastIndex = tagEnd + 1;
  let depth = 1, end = html.length;
  for (let m; depth > 0 && (m = tags.exec(html));) { depth += m[1] ? -1 : 1; if (!depth) end = m.index; }
  const words = html.slice(tagEnd + 1, end).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
  const named = [...new Set(words.match(/\b[AB]\b/g) ?? [])];
  return { deck: /\sdata-deck="([^"]*)"/.exec(tag)?.[1] ?? '', words, says: /\bdark\b/i.test(words) && named.length === 1 ? named[0] : '' };
};
const saysDark = (r, cross) => { const want = darkDeck(cross) === 0 ? 'A' : 'B'; return r?.deck === want && r.says === want; };

console.log('The harness: what it can see today');
check('darkDeck, the rule the board and the bank are held to: B at 0 and at the middle, A past it',
  darkDeck(0) === 1 && darkDeck(0.5) === 1 && darkDeck(0.51) === 0 && darkDeck(1) === 0);
{
  const at = (cross, o) => ({ cross, lamps: new Map(Object.entries(o)) });
  const right = [at(0, { x: '5' }), at(0.6, { x: '9' }), at(0.5, { x: '5' }), at(1, { x: '9' })];
  const stuck = right.map((r) => ({ ...r, lamps: new Map([['x', '5']]) }));
  const level = right.map((r) => ({ ...r, lamps: new Map([['x', String(Math.round(r.cross * 127))]]) }));
  const tie = [...right.slice(0, 2), at(0.5, { x: '9' }), right[3]];
  const out = [at(0, {}), at(0.6, { x: '9' }), at(0.5, { x: '0' }), at(1, { x: '9' })];
  check('The light verdict: a lamp that follows the dark deck is found, one that is stuck, dims with the fader or swaps at the wrong side of the middle is not',
    followers(right).join() === 'x' && followers(out).join() === 'x' && !followers(stuck).length && !followers(level).length && !followers(tie).length);
  const el = (deck, words) => `<div><p data-testid="t-dark" data-deck="${deck}" class="x"><span>${words}</span></p><p>A 80 · B 20</p></div>`;
  check('The readout verdict: the right words pass; the lit one named, both named, no words, or no attribute do not',
    saysDark(darkReadout(el('B', 'B is dark'), 't'), 0.2) && !saysDark(darkReadout(el('A', 'A is dark'), 't'), 0.2) && !saysDark(darkReadout(el('B', 'A is dark'), 't'), 0.2)
    && !saysDark(darkReadout(el('B', 'A lit, B dark'), 't'), 0.2) && !saysDark(darkReadout(el('B', ''), 't'), 0.2) && !saysDark(darkReadout(el('', 'B is dark'), 't'), 0.2)
    && darkReadout('<div>A 80 · B 20</div>', 't') === null);
}

/*
  The app closed and opened again. What a page keeps when it closes is its
  storage and nothing else, so the second opening is a second process given this
  one's: taking the hook down and putting it up again here would keep the
  module's own variables, and a build that held the lent crossfader's old job in
  one of those would pass and lose it in the room (tried: it did pass). Of the
  storage it is given the map and that MIDI is on, not all of it: the map is
  what a signed-in account carries to the next machine (lib/cloudSync.ts) and
  what a show kit packs (lib/showKit.ts), so an old job kept under a key of its
  own comes back here at home and is gone at the venue.
*/
const CARRIED = ['chromaglass-midi-map', 'chromaglass-midi-enabled'];
/** Every control's job, on every bank, in no order. */
const mapKey = () => midi.map.bindings.map((b) => JSON.stringify([b.source, b.target, b.mode, b.bank ?? null])).sort().join('\n');
const REOPEN = '--reopen';
if (process.argv.includes(REOPEN)) {
  for (const [k, v] of JSON.parse(process.env.APCDECKS_STORE)) store.set(k, v);
  open();
  await until(() => midi?.open && board.onmidimessage); await wait(100);
  const out = { layout: midi?.padLayout, there: await crossfaderKeys() };
  midi.setPadLayout('tools-colours'); await wait(80);
  out.off = await crossfaderKeys();
  out.map = mapKey();
  console.log(`REOPENED ${JSON.stringify(out)}`);
  process.exit(0);
}
const reopened = () => {
  const run = spawnSync(process.execPath, [process.argv[1], REOPEN], { encoding: 'utf8', timeout: 30000, env: { ...process.env, APCDECKS_STORE: JSON.stringify([...store].filter(([k]) => CARRIED.includes(k))) } });
  const said = /^REOPENED (.*)$/m.exec(run.stdout ?? '')?.[1];
  return said ? JSON.parse(said) : { layout: 'nothing', there: 'it did not open', off: `it did not open: ${(run.stderr ?? '').trim().split('\n')[0]}` };
};

store.set('chromaglass-midi-enabled', '1');
open();
const up = await until(() => midi?.open && board.onmidimessage);
check('The app\'s own hook runs here on a made APC40', up, up ? `${midi.outputs.length} board` : `open ${midi?.open}, error ${midi?.error}`);
if (!up) { console.log('Nothing below can be read without it.'); process.exit(1); }
midi.loadFactory('apc40-mk2');
await until(() => midi.padLayout === 'tools-colours');
await settled();
{
  const stop = midi.map.bindings.find((b) => b.target.kind === 'action' && b.target.action === 'blackout-toggle')?.source;
  const read = () => lampOf(lamps(), `button ${stop.number}/${stop.channel}`);
  const off = read();
  toggles.blackout = true; redraw(); await settled();
  const on = read();
  toggles.blackout = false; redraw(); await settled();
  check('Its lights are read: Blackout\'s button lights with Blackout and goes out with it', on !== off && read() === off, `${off}, ${on}, ${read()}`);
  // Stand By is on no factory layout, so it is learned to Blackout's own button here (PLAN 54r-0c-2a): the lamp has to say the card is up, because the
  // card is on the wall and the hand is on the board.
  {
    const kept = midi.map.bindings;
    midi.learn({ kind: 'action', action: 'standby-toggle' });
    await until(() => midi.learning);
    await press(stop.number, stop.channel);
    await until(() => !midi.learning);
    const bound = midi.map.bindings.some((b) => b.target.kind === 'action' && b.target.action === 'standby-toggle');
    await settled();
    const dark = read();
    toggles.standby = true; redraw(); await settled();
    const lit = read();
    toggles.standby = false; redraw(); await settled();
    check('A button learned to Stand By lights while the card is up and goes out with it', bound && lit !== dark && read() === dark, `bound ${bound}; ${dark}, ${lit}, ${read()}`);
    midi.setMap({ ...midi.map, bindings: kept });
    await settled();
  }
  const v0 = ring(14);
  await screen({ dimmer: 0.25 });
  const v1 = ring(14);
  await screen({ dimmer: DEFAULT_SETTINGS.dimmer });
  check('And a setting changed on a screen reaches the board by itself: the master fader\'s ring', v0 !== null && v1 !== v0 && ring(14) === v0, `${v0}, ${v1}, ${ring(14)}`);
}

// ── The layouts Bank ▶ reaches, each with a hand on its crossfader ───
const OLD = ['looks', 'tools-colours', 'liquids-colours', 'liquids-tools'];
const walk = [];
const first = midi.padLayout;
const before = mapKey();
do {
  walk.push({ layout: midi.padLayout, map: mapKey(), ...await sweep() });
  await press(BANK_NEXT);
  await until(() => midi.padLayout !== walk.at(-1).layout, 500);
} while (midi.padLayout !== first && walk.length < 12);
const home = midi.padLayout === first;
check('Bank ▶ walks the layouts and comes round to the first, the four of today among them', home && OLD.every((l) => walk.some((w) => w.layout === l)), walk.map((w) => w.layout).join(' → '));
const olds = walk.filter((w) => OLD.includes(w.layout));
check('On today\'s four the crossfader still tips the plate side to side, and nothing else', olds.length === 4 && olds.every((w) => w.keys.join() === 'plateTiltX'),
  olds.map((w) => `${w.layout}: ${w.keys.join('+') || 'nothing'}`).join(', '));

console.log('\nThe crossfader');
const decks = walk.find((w) => w.keys.includes('projCross'));
const DECKS = decks?.layout ?? null;
/*
  Where the pad and the lights are looked for: the layout the crossfade is
  played from, or, when the pads are built before the crossfader is lent, the
  new layout there is. Read only on the first, a dead Decks pad in a layout
  without the crossfade would be "not built yet" and stay owed.
*/
const SEAT = DECKS ?? walk.find((w) => !OLD.includes(w.layout))?.layout ?? null;
absent.cross = !decks;
{
  const rise = decks?.up.filter(([k]) => k === 'projCross').map(([, v]) => v) ?? [];
  const last = decks?.all.at(-1)?.[1];
  const ends = rise.length > 20 && Math.min(...rise) <= 0.01 && Math.max(...rise) >= 0.99 && last <= 0.01;
  const steady = rise.every((v, i) => !i || v >= rise[i - 1]);
  owedCheck('cross', '[cross] On one more layout the crossfader is the A/B crossfade, end to end, and tips nothing', !!decks && !OLD.includes(DECKS) && decks.keys.length === 1 && ends && steady,
    decks ? `${DECKS}: ${decks.keys.join('+')}, up to ${Math.max(...rise).toFixed(2)} over ${rise.length} steps, back to ${last?.toFixed(2)}` : `none of ${walk.length} layouts sends projCross`);
}

{
  /* The control first: today's round trip through today's layouts keeps a learned crossfader. */
  const learn = async (key, touch) => {
    const { min, max } = LEARNABLE_SETTINGS.find((x) => x.key === key);
    midi.learn({ kind: 'setting', key, min, max });
    await until(() => midi.learning);
    await touch();
    await until(() => !midi.learning);
    await wait(40);
  };
  const learned = () => learn('dimmer', sweep);
  /*
    A board an operator has made their own: the crossfader learned, a second job
    for it on bank 2, and the first track fader learned too. A layout that
    borrows only the crossfader, or gives back only its first job, is caught by
    the whole map not being what it was, not by the one fader this check plays.
  */
  const theirs = async () => {
    await learned();
    await learn('plateTiltY', () => play(0xb0, 7, 64));
    midi.setBank(1); await wait(40);
    await learn('globalSpeed', () => play(0xb0, CROSSFADER, 64));
    midi.setBank(0); await wait(40);
  };
  const round = home && mapKey() === before;
  check('A round of the layouts leaves every control as it was', round, round ? `${midi.map.bindings.length} bindings` : 'the map changed');
  await goTo('looks');
  await learned();
  const now = await crossfaderKeys();
  await press(BANK_NEXT); await wait(60);
  const next = await crossfaderKeys();
  // The restart's own control: a board made the operator's own comes back with the app today, so the second process does read this one's map.
  await theirs();
  midi.setPadLayout('tools-colours'); await wait(700);
  const own = mapKey();
  const kept = reopened();
  const jobs = midi.map.bindings.filter((b) => b.source.kind === 'cc' && b.source.number === CROSSFADER && b.source.channel === 0).length;
  check('A crossfader the operator learned to something else stays learned as today\'s layouts step, and when the app is closed and opened', now === 'dimmer' && next === 'dimmer' && jobs === 2 && kept.there === 'dimmer' && kept.off === 'dimmer' && kept.map === own,
    `${now}, ${next}, then ${kept.there} and ${kept.off} opened again on ${kept.layout}, its ${jobs} banks and the rest of the map ${kept.map === own ? 'as they were' : 'changed'}`);

  absent.back = !decks;
  const said = [];
  if (decks) {
    // The factory's Tilt, by the board (◀) and by Settings' own row.
    midi.loadFactory('apc40-mk2'); await wait(80);
    await goTo(DECKS); await press(BANK_PREV); await wait(60);
    said.push(['stepped back off, it is Tilt', midi.padLayout !== DECKS ? await crossfaderKeys() : 'still there', 'plateTiltX']);
    await goTo(DECKS); midi.setPadLayout('tools-colours'); await wait(80);
    said.push(['picked away in Settings, Tilt', await crossfaderKeys(), 'plateTiltX']);
    // The operator's own.
    await theirs(); midi.setPadLayout('tools-colours'); await wait(80);
    const mine = mapKey();
    const whole = () => (mapKey() === mine ? 'as it was' : 'changed');
    await goTo(DECKS);
    said.push(['over a learned one it is still the crossfade', await crossfaderKeys(), 'projCross']);
    await press(BANK_NEXT); await wait(60);
    said.push(['stepped on, the learned one', await crossfaderKeys(), 'dimmer']);
    midi.setPadLayout('tools-colours'); await wait(80);
    said.push(['and every control on every bank', whole(), 'as it was']);
    // Picked twice, as a second tap on the row in Settings does: the second must not take the lent job for the old one.
    midi.setPadLayout(DECKS); await wait(80); midi.setPadLayout(DECKS); await wait(80);
    midi.setPadLayout('tools-colours'); await wait(80);
    said.push(['picked twice and left, the learned one', await crossfaderKeys(), 'dimmer']);
    said.push(['and every control then', whole(), 'as it was']);
    // Closed there and opened again on the same storage.
    await goTo(DECKS); await wait(700);
    const again = reopened();
    said.push(['closed and opened there, the crossfade', again.layout === DECKS ? again.there : `came up on ${again.layout}`, 'projCross']);
    said.push(['and stepped off after, the learned one', again.off, 'dimmer']);
    said.push(['and every control on every bank there', again.map === mine ? 'as it was' : 'changed', 'as it was']);
  }
  const wrong = said.filter(([, got, want]) => got !== want);
  owedCheck('back', '[back] Off it, the crossfader is what it was, Tilt or a learned one, also after a restart', !!decks && round && !wrong.length,
    !decks ? 'no layout borrows it' : wrong.length ? wrong.map(([what, got, want]) => `${what}: ${got}, want ${want}`).join('; ') : `${said.length} ways off and back`);
}

console.log('\nThe pad and the lights');
let deckPad = null, bound = 0, named = null;
if (SEAT) {
  midi.loadFactory('apc40-mk2'); await wait(80);
  await goTo(SEAT);
  bound = midi.map.bindings.filter((b) => b.source.kind === 'note' && b.source.number < GRID && b.target.kind === 'setting' && b.target.key === 'projDeck').length;
  for (let pad = 0; pad < GRID && deckPad === null; pad++) {
    Object.assign(settings, { projDeck: 0 }); writes.length = 0; fired.length = 0;
    await press(pad);
    if (writes.some(([k]) => k === 'projDeck')) deckPad = pad;
    named ??= fired.find((a) => /deck/i.test(a)) ? `pad ${pad} fires the action ${fired.find((a) => /deck/i.test(a))}` : null;
  }
  // The other pads were pressed on the way to it, and what they did is not left standing under the readings below.
  Object.assign(settings, DEFAULT_SETTINGS); redraw();
}
absent.pad = deckPad === null && !bound && !named;
{
  const got = [];
  let others = [];
  if (deckPad !== null) {
    await screen({ projDeck: 0 });
    writes.length = 0;
    const tap = async () => { await press(deckPad); got.push(settings.projDeck); };
    for (let i = 0; i < 4; i++) await tap();
    // A screen turns it on, and the pad's next press has to turn it off, not do what it did last.
    await screen({ projDeck: 1 }); await tap();
    await screen({ projDeck: 0 }); await tap();
    others = [...new Set(writes.map(([k]) => k))].filter((k) => k !== 'projDeck');
  }
  owedCheck('pad', '[pad] A pad there turns Decks on, the next press off, whoever changed it last, and does nothing else', got.join() === '1,0,1,0,0,1' && !others.length,
    deckPad !== null ? `pad ${deckPad}: ${got.join(', ')}, want 1, 0, 1, 0, then 0 after a screen's on and 1 after its off${others.length ? `; it also sets ${others.join(', ')}` : ''}`
      : named ? `${named}, and Decks is a setting: set projDeck through setSetting, as the screens do`
        : bound ? `${bound} pad bound to projDeck, and pressing it sets nothing` : 'no pad of the forty reaches projDeck');
}
{
  const NAME = '[led] That pad is lit with Decks on and another way with it off, set by a screen or by the pad, and no pad is left lit from the last layout';
  const seen = [];
  if (SEAT) {
    const key = `pad ${deckPad}`;
    const read = async () => { await settled(); seen.push(lamps()); };
    /*
      Onto it from Looks, which lights four rows of it. The hook writes the lights the
      map has a job for, and a layout of a few pads has none for the rest, so
      nothing puts them out: thirty pads glow with looks they no longer
      play, and the one that matters is lost among them.
    */
    midi.setPadLayout('looks'); await settled();
    const lit = [...lamps()].filter(([k, l]) => k.startsWith('pad ') && l !== '0').length;
    const step = sent.length;
    Object.assign(settings, { projDeck: 0, projCross: 0 });
    midi.setPadLayout(SEAT); await read();
    const jobs = new Set(midi.map.bindings.filter((b) => b.source.kind === 'note' && b.source.channel === 0).map((b) => b.source.number));
    const told = new Set(sent.slice(step).map(([, n]) => n));
    const stale = [...seen[0]].filter(([k, l]) => k.startsWith('pad ') && l !== '0').map(([k]) => Number(k.slice(4))).filter((n) => !jobs.has(n) && !told.has(n));
    await screen({ projDeck: 1 }); await read();
    await screen({ projDeck: 0 }); await read();
    if (deckPad !== null) { await press(deckPad); await read(); await press(deckPad); await read(); }
    const any = movers(seen.map((l) => ({ lamps: l }))).length;
    const at = seen.map((l) => lampOf(l, key));
    const ok = deckPad !== null && at.length === 5 && at[1] !== '0' && at[1] !== at[0] && at[2] === at[0] && at[3] === at[1] && at[4] === at[0] && lit >= GRID / 2 && !stale.length;
    absent.led = !any;
    owedCheck('led', NAME, ok,
      deckPad === null ? `no pad to light; ${any} lights move with Decks`
        : `pad ${deckPad}: ${at.join(', ')} for off, on, off on a screen, on, off by the pad; ${stale.length} of Looks' ${lit} still lit with nothing to do`);
  } else {
    absent.led = true;
    owedCheck('led', NAME, false, 'no pad to light');
  }
}
{
  // Out of order, so a light that latches, or lags one change behind, cannot come out right.
  const CROSS = [0, 0.55, 0.45, 1, 0.5, 0.7, 0.3, 0.51];
  const readings = [];
  /* On the layout Decks is played from; before it is built, on every one there is, so "nothing moves" is said of the whole board. */
  for (const layout of SEAT ? [SEAT] : ['tools-colours', 'looks']) {
    await goTo(layout);
    const here = [];
    await screen({ projDeck: 1 });
    for (const cross of CROSS) { await screen({ projCross: cross }); here.push({ cross, lamps: lamps() }); }
    readings.push(here);
  }
  const moved = [...new Set(readings.flatMap(movers))], follow = [...new Set(readings.flatMap(followers))];
  absent.dark = !moved.length;
  owedCheck('dark', '[dark] A light on the board says which deck is dark as the crossfade moves: B up to the middle, A past it', !!SEAT && follow.length > 0,
    follow.length ? `${follow.join(', ')} over ${CROSS.length} places` : moved.length ? `${moved.join(', ')} move with the crossfade, but not as darkDeck does` : `no light moves over ${CROSS.length} places of the crossfade`);
}
root.unmount();

console.log('\nThe projector bank');
{
  const TWO = { ...DEFAULT_SETTINGS, twoProjectors: 1, layerCount: 2, lampGround: 1, backBlend: 'own', renderStyle: 'light', projDeck: 1 };
  const draw = (s, testId, touch) => renderToStaticMarkup(createElement(ProjectorBank, { settings: s, onSetting: none, touch, testId }));
  const has = (html, id) => html.includes(`data-testid="${id}"`);
  const seats = [['desk', false], ['phone', true]];
  /* One picture on the wall, each way it comes about: the second projector off, one layer, or no lamp behind the ground. */
  const ones = [{ ...TWO, twoProjectors: 0 }, { ...TWO, layerCount: 1 }, { ...TWO, lampGround: 0 }];
  const two = (s) => bankHasTwo(s, s.layerCount, s.lampGround);
  check('Drawn here, the bank has Decks and the crossfade with two projectors and neither with one', two(TWO) && !ones.some(two)
    && seats.every(([id, touch]) => has(draw(TWO, id, touch), `${id}-projDeck`) && has(draw(TWO, id, touch), `${id}-projCross`) && !ones.some((s) => has(draw(s, id, touch), `${id}-projDeck`))));
  const CROSS = [0, 0.3, 0.5, 0.51, 0.7, 1];
  const rows = seats.flatMap(([id, touch]) => CROSS.map((cross) => ({ id, cross, r: darkReadout(draw({ ...TWO, projCross: cross }, id, touch), id) })));
  const alone = seats.filter(([id, touch]) => ones.some((s) => darkReadout(draw(s, id, touch), id)));
  const wrong = rows.filter((x) => !saysDark(x.r, x.cross));
  absent.readout = rows.every((x) => !x.r) && !alone.length;
  owedCheck('readout', '[readout] With two projectors and Decks on the bank says which one is dark, on the desk and the phone; with one, nothing', !wrong.length && !alone.length,
    absent.readout ? 'nothing in it with the test id <testId>-dark' : wrong.length ? `at ${wrong[0].cross} on the ${wrong[0].id}: ${wrong[0].r ? `data-deck "${wrong[0].r.deck}", "${wrong[0].r.words}"` : 'none'}` : alone.length ? `drawn with one projector on the ${alone[0][0]}` : `${rows.length} readings, "${rows[0].r.words}" at 0 and "${rows[5].r.words}" at 1`);
}

console.log(`\n${checks.length - failed}/${checks.length} checks passed${owed.size ? ` (${[...owed].join(', ')} owed)` : ''}`);
process.exit(failed ? 1 : 0);

/**
 * The real show server's side of the link (`npm run devicelink`, PLAN 61a-1).
 *
 * docs/link.md says how a gadget joins the show, what it is sent and what it
 * may do. `npm run kit` holds the pretend ChromaGlass to that page; this holds
 * the real server to it, with the same script (scripts/linkscript.mjs), so a
 * gadget that works at a stranger's desk works at the show. It was written
 * before the role was, and what is not built is named in `--owed=…` in
 * scripts/checks.json, prints one line with its number and fails nothing.
 * Whoever builds it takes its id out of that list in the same PR; if they
 * forget, the line fails.
 *
 *   role  the `device` role: the switch, pairing, the keys, what each mode
 *         may do, and what the performer can take back (61a-2)
 *   feed  the show's colour, sound and motion twenty times a second, and the
 *         beat the moment it lands (61a-3)
 *   hand  the performer's hand on a dial somewhere on a glide's own way, which
 *         stops it (61a-10, 44d-4: scripts/handrows.mjs, which says what is to
 *         be built; the page's half is `npm run handglide`)
 *
 * The server is the real one, started with an empty dist/ and its own files in
 * a temporary folder. The page on the laptop is a stand-in: it joins with the
 * display's key, echoes what it is sent back as its state 150 ms late as the
 * app does, and keeps everything it receives. What a gadget did to the show is
 * read there and not from the answer the gadget got, because a server that
 * said no and passed the message on would answer perfectly.
 *
 * A gadget calls from `show.local`, so the server sees it as it would see one
 * on the venue's network, unless a line is about the laptop itself. Five
 * shows run side by side: the role, what the role does over time and on a bad
 * link, the feed, a hand on a glide, and a free show with the tiers enforced. They share nothing but this process.
 *
 * Not measured here: a code nobody answers (two minutes), and the wait after
 * too many wrong tries, which is the server's own lockout and is held by the
 * checks that hold it for phones. `--server=path/to/remote-server.js` runs the
 * same lines against a copy. After the role's own lines each of its rules is
 * taken out of a copy in turn (scripts/devicemutants.mjs) and has to fail its
 * line; `--no-mutants` leaves them out while something is being built. The
 * feed's come with the feed (61a-3).
 *
 * Node alone: no browser, no build, no GPU.
 */
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import WebSocket from 'ws';
import { port } from './ports.mjs';
import { createGadgetsHeard } from '../src/lib/gadgetsHeard.ts';
import { runMutants } from './devicemutants.mjs';
import { handRows } from './handrows.mjs';
import { DENIED, HANDS_PLAYED, REFUSED, feedFaults, feedOf, gadget, handSaid, hello, listenPart, playPart, roomKeys, sleep } from './linkscript.mjs';

const PORTS = [port(5761, 'DEVICELINK_PORT'), port(5762, 'DEVICELINK_PORT_B'), port(5763, 'DEVICELINK_PORT_C'), port(5764, 'DEVICELINK_PORT_D'), port(5765, 'DEVICELINK_PORT_E')];
const IDS = ['role', 'feed', 'hand'];
const value = (flag) => process.argv.find((a) => a.startsWith(`--${flag}=`))?.slice(flag.length + 3);
const listed = (flag) => new Set((value(flag) ?? '').split(',').filter(Boolean));
const owed = listed('owed'), only = listed('only');
for (const id of [...owed, ...only]) if (!IDS.includes(id)) { console.error(`${id}: not one of ${IDS.join(', ')}`); process.exit(2); }
const SERVER = value('server') ?? 'server/remote-server.js';
/** One of the role's shows by itself, which is what a mutant runs (scripts/devicemutants.mjs). */
const part = value('part');
if (part && !['role', 'free', 'rest', 'hand'].includes(part)) { console.error(`${part}: not one of role, free, rest, hand`); process.exit(2); }
const SHOW_KEY = '24681357';
const KEY = /^device-[0-9a-f]{32}$/;

let passed = 0, failed = 0, waiting = 0;
const check = (name, ok, detail = '') => { ok ? passed++ : failed++; console.log(`${ok ? ' ok  ' : ' FAIL'} ${name}${detail ? ` — ${detail}` : ''}`); };
/** One group's rows, as scripts/kit.mjs prints them: every row a line, or one owed line when the miss is the one it is owed for. */
function group(id, what, rows, asBefore) {
  const right = rows.filter((r) => r[1]).length, miss = rows.find((r) => !r[1]);
  if (owed.has(id) && miss && asBefore) { waiting++; console.log(` owed  ${what} — ${right} of ${rows.length}: ${miss[0]} (${miss[2]})`); return; }
  for (const [name, ok, detail] of rows) check(`${what}: ${name}`, ok, detail);
  if (owed.has(id)) check(`${what} is owed`, false, miss ? 'but this is not the miss it is owed for: finish it, and take it out of --owed' : `all ${right} pass, so nothing is: take "${id}" out of --owed`);
}
const said = (m) => (m ? JSON.stringify(m).slice(0, 170) : 'nothing came');
const near = (a, b, eps = 0.011) => typeof a === 'number' && Math.abs(a - b) <= eps;

// ── One show ──────────────────────────────────────────────────────────

// A run that throws takes its servers with it: one left behind on the port is the one the next run would be talking to.
const running = new Set();
process.on('exit', () => { for (const p of running) p.kill('SIGKILL'); });

/** The real server on `at`, keeping its files in `dir`, so a second start in the same folder is the same laptop switched on again. */
async function startServer(at, dir, extra = {}) {
  mkdirSync(join(dir, 'dist'), { recursive: true });
  const env = {
    ...process.env, REMOTE_DIST: join(dir, 'dist'), PORT: String(at), SHOW_KEY, SHOW_KEY_FILE: join(dir, 'key'), OSC_PORT: '0', CHROMAGLASS_OSC_PORT: '0',
    CHROMAGLASS_ASSISTANT_FILE: join(dir, 'assistant'), CHROMAGLASS_MUSIC_DIR: join(dir, 'music'), CHROMAGLASS_MEDIA_DIR: join(dir, 'media'),
    CHROMAGLASS_DEVICES_FILE: join(dir, 'devices.json'), ...extra,
  };
  const proc = spawn(process.execPath, [SERVER], { env, stdio: ['ignore', 'pipe', 'pipe'] });
  let log = '', info = null;
  running.add(proc);
  proc.once('exit', () => running.delete(proc));
  proc.stdout.on('data', (d) => { log += d; });
  proc.stderr.on('data', (d) => { log += d; });
  for (let i = 0; i < 100 && !info && proc.exitCode === null; i++) { await sleep(100); try { info = await (await fetch(`http://127.0.0.1:${at}/remote-info.json`)).json(); } catch { /* not yet */ } }
  // One that stopped at once found the port taken, and what answered there is somebody else's.
  await sleep(100);
  if (!info?.displayKey || proc.exitCode !== null) { proc.kill(); throw new Error(`the show server did not start on ${at}:\n${log.slice(-600)}`); }
  return { info, log: () => log, stop: () => new Promise((r) => { if (proc.exitCode !== null || proc.signalCode) return r(); proc.once('exit', r); proc.kill(); }) };
}

/** The stand-in for the page on the laptop. `moved` is the performer's own hand on the desk: a dial that changes with no patch asking for it. */
async function openPage(at, displayKey, more = {}) {
  const settings = { spinRpm: 6, oilTension: 0.5, dimmer: 1, sensitivity: 0.4, ...more };
  const got = [];
  const ws = new WebSocket(`ws://127.0.0.1:${at}/remote-ws`, { headers: { Host: `127.0.0.1:${at}` } });
  // While nobody listens the real page says nothing of a dial that moves (src/app/useRemote.ts), and by the same reading as this.
  const gadgets = createGadgetsHeard(() => {});
  let phones = 0;
  const send = (m) => { if (ws.readyState === 1) ws.send(JSON.stringify(m)); };
  const report = () => send({ type: 'state', state: { settings: { ...settings }, activePresetId: 'calm', cuedPresetId: null, isActive: true, blackout: false, fadeSeconds: 2, sequencer: { running: false, stages: [], sequences: [] } } });
  ws.on('message', (d, binary) => {
    if (binary) return;
    const m = JSON.parse(String(d));
    got.push({ at: performance.now(), m });
    if (m.type === 'device-list') gadgets.connected(m.devices.filter((d) => d.connected).length);
    if (m.type === 'controllers') phones = m.count;
    if (m.type === 'patch' && m.settings) { Object.assign(settings, m.settings); const snap = { ...settings }; setTimeout(() => send({ type: 'state', state: { settings: snap, activePresetId: 'calm', cuedPresetId: null, isActive: true, blackout: false, fadeSeconds: 2, sequencer: { running: false, stages: [], sequences: [] } } }), 150); }
    if (m.type === 'request-state') report();
  });
  await new Promise((r, x) => { ws.once('open', r); ws.once('error', x); });
  send({ type: 'hello', role: 'display', key: displayKey });
  await sleep(150);
  report();
  const until = async (find, ms = 3000) => { for (const end = performance.now() + ms; ;) { const hit = find(); if (hit) return hit; if (performance.now() > end) return null; await sleep(10); } };
  const page = {
    got, send, settings, tell: report, waiting: () => ws.bufferedAmount,
    since: (n) => got.slice(n).map((r) => r.m),
    list: () => got.filter((r) => r.m.type === 'device-list').at(-1)?.m ?? null,
    listed: (find, ms) => until(() => { const l = page.list(); return l && find(l) ? l : null; }, ms),
    moved: (k, v) => { settings[k] = v; if (phones || gadgets.heard()) report(); },
    close: () => { gadgets.end(); ws.close(); },
  };
  return page;
}

/** A phone at the desk, to try what only the laptop's page may do. */
async function openPhone(at, page) {
  const g = gadget(at);
  await g.open();
  g.send({ type: 'hello', role: 'controller', key: SHOW_KEY });
  await sleep(200);
  page.tell();
  await g.next(() => true, 3000, 0);
  // Every line that says a phone cannot, or is not sent, is only worth something from a phone that was let in, so the page says how it is and the phone has to hear it.
  if (g.closed !== null || g.of('denied').length || !g.got.length) throw new Error(`the phone was not let in on ${at}: ${said(g.got[0]?.m)}`);
  return g;
}

/** Pair one gadget from its hello to its welcome, the performer allowing `mode`. Null when it is not asked for on the page. */
async function pairOne(at, page, mode, extra = {}, opts) {
  const { g, came } = await hello(at, { pair: true, ...extra }, opts);
  if (came?.type !== 'device-code') return { g, came, ask: null, key: null, welcome: null };
  const ask = (await page.listed((l) => l.asks?.some((a) => a.code === came.code)))?.asks.find((a) => a.code === came.code) ?? null;
  if (ask) page.send({ type: 'device-allow', id: ask.id, mode });
  const welcome = await g.next('welcome', 3000, 0);
  return { g, came, ask, key: g.of('device-key')[0]?.m.key ?? null, welcome };
}

/** How the server with no such role answers: it takes the hello for a phone's with a wrong key, and has no word for a gadget being off. A role that says `off` without its words is one half built, not one not started. */
const noRole = (came) => came?.type === 'denied' && !came.words && came.reason === 'key';

// ── The role ──────────────────────────────────────────────────────────

async function roleRows(at) {
  const rows = [];
  const row = (what, ok, detail) => rows.push([what, !!ok, String(detail)]);
  const deniedAs = (m, reason) => m?.type === 'denied' && m.reason === reason && m.words === DENIED[reason];
  const dir = mkdtempSync(join(tmpdir(), 'devicelink-'));
  let show = await startServer(at, dir), page = await openPage(at, show.info.displayKey);
  const phone = await openPhone(at, page);
  try {
    // Off until the performer turns it on.
    const cold = await hello(at, { pair: true });
    row('gadgets are off until the performer turns them on', deniedAs(cold.came, 'off') && cold.came.retryMs === 5000 && !!(await cold.g.ended()), said(cold.came));
    if (!deniedAs(cold.came, 'off')) return { rows, asBefore: noRole(cold.came) };
    row('the page is told they are off', page.list()?.on === false && page.list().devices?.length === 0, said(page.list()));
    phone.send({ type: 'devices-on', on: true });
    await sleep(300);
    row('a phone cannot turn them on', page.list()?.on === false, said(page.list()));
    page.send({ type: 'devices-on', on: true });
    row('the page can', await page.listed((l) => l.on === true), said(page.list()));

    // Pairing. The performer allows less than it asked for.
    const made = { id: 'strip', version: '1', by: 'A. Maker', about: 'Stairs.' };
    const one = await hello(at, { pair: true, name: 'Stairs LED strip', made, mode: 'play', role2: 'display' });
    row('a gadget with no key gets a code of four digits', one.came?.type === 'device-code' && /^\d{4}$/.test(one.came.code), said(one.came));
    const asked = await page.listed((l) => l.asks?.length === 1), ask = asked?.asks[0];
    row('the page shows the same code, its name, what it wants and who made it', ask && ask.code === one.came?.code && ask.name === 'Stairs LED strip' && ask.wants === 'play' && ask.made?.by === 'A. Maker', said(ask));
    const before = page.got.length;
    one.g.send({ type: 'drop', x: 0.5, y: 0.5 }); one.g.send({ type: 'dial', dials: { spinRpm: 40 } });
    phone.send({ type: 'device-allow', id: ask?.id, mode: 'play' });
    await sleep(400);
    row('until it is allowed it reaches nothing, and a phone cannot allow it', !one.g.of('welcome').length && !one.g.of('device-key').length && !page.since(before).some((m) => ['drop', 'patch'].includes(m.type)), `${one.g.got.map((r) => r.m.type).join(', ')}; the page had ${page.since(before).map((m) => m.type).join(', ') || 'nothing'}`);
    page.send({ type: 'device-allow', id: ask?.id, mode: 'listen' });
    const welcome = await one.g.next('welcome', 3000, 0), key = one.g.of('device-key')[0]?.m.key;
    row('allowed, it gets a key of its own', KEY.test(key ?? ''), key ? 'device- and 32 digits' : 'no key');
    row('and a welcome that says what it may do: listen, though it asked to play', welcome?.v === 1 && welcome.mode === 'listen' && welcome.name === 'Stairs LED strip' && !!welcome.device && welcome.feedHz === 20 && welcome.dialsPerSecond === 4 && welcome.gesturesPerSecond === 10 && welcome.lookEverySeconds === 4, said(welcome));
    if (!welcome || !key) return { rows, asBefore: false };
    const id = welcome.device;
    const inList = await page.listed((l) => l.devices?.some((d) => d.id === id && d.connected));
    row('the page lists it, connected, without its key', inList && !inList.asks.length && inList.devices[0].mode === 'listen' && inList.devices[0].wants === 'play' && !JSON.stringify(page.got.map((r) => r.m)).includes(key), said(inList));

    // Listening.
    let from = page.got.length;
    for (const [what, ok, detail] of await listenPart(one.g)) row(what, ok, detail);
    await sleep(300);
    const touched = page.since(from).filter((m) => m.type !== 'device-list' && m.type !== 'request-state');
    row('nothing a listener sent reached the page', !touched.length, touched.map((m) => m.type).join(', ') || 'nothing');

    // Playing, on the same connection.
    phone.send({ type: 'device-mode', id, mode: 'play' });
    await sleep(300);
    row('a phone cannot let it play', !one.g.of('mode').length, `${one.g.of('mode').length} mode messages`);
    page.send({ type: 'device-mode', id, mode: 'play' });
    const mode = await one.g.next('mode', 3000, 0);
    row('the page can, and the gadget is told', mode?.mode === 'play', said(mode));
    from = page.got.length;
    const room = roomKeys();
    for (const [what, ok, detail] of await playPart(one.g, { room: 'dimmer' })) row(what, ok, detail);
    // The gadget's answer and the page's copy travel on two sockets, and on a busy machine the answer can win: read at once, the last hand was missing one run in eleven.
    await sleep(300);
    const reached = page.since(from);
    const hands = reached.filter((m) => ['drop', 'blow', 'press', 'finger', 'spin', 'rings', 'dye', 'tilt'].includes(m.type));
    const kinds = new Set(hands.map((m) => m.type));
    row('all eight hands reached the page, marked as aimed at the picture', kinds.size === 8 && hands.every((m) => m.wall === true), `${kinds.size} kinds, ${hands.filter((m) => m.wall === true).length} of ${hands.length} marked`);
    const drop = hands.find((m) => m.type === 'drop' && m.x === 0.2);
    row('a drop is where it was put, in the colour asked for', drop && drop.y === 0.8 && drop.amount === 0.5 && String(drop.color).toLowerCase() === '#33aaff', said(drop));
    const heard = hands.map(handSaid), astray = heard.findIndex((h, i) => h !== HANDS_PLAYED[i]);
    row('the hands that were taken did, in order, and none that was refused', heard.length === HANDS_PLAYED.length && astray < 0, `${heard.length} of ${HANDS_PLAYED.length} hands${astray < 0 ? '' : `; number ${astray + 1} is ${heard[astray]}, not ${HANDS_PLAYED[astray] ?? 'there at all'}`}`);
    const acts = reached.filter((m) => m.type === 'action').map((m) => m.action);
    row('next and pause reached it as the sequence’s own, and nothing else did', acts.length === 2 && acts[0] === 'seq-next' && acts[1] === 'seq-pause', acts.join(', ') || 'none');
    const steps = reached.filter((m) => m.type === 'patch').map((m) => m.settings?.spinRpm).filter((v) => v !== undefined);
    row('the dials moved in steps, by patches of those two alone', steps.length > 20 && reached.filter((m) => m.type === 'patch').every((m) => Object.keys(m.settings ?? { none: 0 }).every((k) => k === 'spinRpm' || k === 'oilTension')), `${steps.length} steps`);
    const strays = [...new Set(reached.map((m) => m.type))].filter((t) => !['drop', 'blow', 'press', 'finger', 'spin', 'rings', 'dye', 'tilt', 'action', 'patch', 'device-list', 'request-state'].includes(t));
    row('no other kind of message did', !strays.length, strays.join(', ') || 'none');

    // Every one of the room's settings, by name, asked for and turned.
    from = page.got.length;
    const open = [];
    for (const k of room) {
      const a = await one.g.ask({ type: 'dial', dials: { [k]: 1 } }), b = await one.g.ask({ type: 'read', dials: [k] });
      if (![a, b].every((r) => r.ok === false && r.reason === 'dials' && r.words === REFUSED.dials(k))) open.push(k);
    }
    await sleep(300);
    row(`all ${room.length} of the room's settings are refused, to turn and to read`, room.length > 50 && !open.length && !page.since(from).some((m) => m.type === 'patch'), open.slice(0, 5).join(', ') || 'in the words an unknown name gets');

    // The performer's hand wins, on the desk and on the phone.
    await sleep(1200);
    page.moved('spinRpm', 12); await sleep(200);
    let a = await one.g.ask({ type: 'dial', dials: { spinRpm: 3 } });
    row('a dial the performer has just moved at the desk is left to them', a.ok === false && a.reason === 'hand' && a.words === REFUSED.hand('spinRpm'), said(a));
    phone.send({ type: 'patch', settings: { oilTension: 0.9 } }); await sleep(400);
    a = await one.g.ask({ type: 'dial', dials: { oilTension: 0.1 } });
    row('and one moved on the phone', a.ok === false && a.reason === 'hand' && a.words === REFUSED.hand('oilTension'), said(a));

    // Another gadget: its own pace, and nothing it says in the hello raises it.
    const two = await pairOne(at, page, 'play', { name: 'Knobs' });
    row('a second gadget pairs beside the first', two.welcome?.mode === 'play' && two.key !== key && two.welcome.device !== id, said(two.welcome));
    await sleep(1100);
    const both = await Promise.all([one.g, two.g].flatMap((g) => Array.from({ length: 10 }, () => g.ask({ type: 'press', x: 0.5, y: 0.5 }))));
    row('each has a pace of its own: ten gestures from both in one second all land', both.every((r) => r.ok === true), `${both.filter((r) => r.ok === true).length} of 20`);

    // The keys. One wrong key is tried from the network and the rest from the
    // laptop: three from one address is where the server stops listening to it
    // at all, and these lines are about the key.
    const local = { host: `127.0.0.1:${at}` };
    for (const [what, extra, reason] of [
      ['no key and no asking', {}, 'key'], ['a key nobody was given', { key: `device-${'0'.repeat(32)}` }, 'key'], ["the show's own key", { key: SHOW_KEY }, 'key'], ["the page's key", { key: show.info.displayKey }, 'key'],
      ['version 2', { v: 2, pair: true }, 'version'], ['no name', { name: '', pair: true }, 'hello'], ['a name of 41 letters', { name: 'x'.repeat(41), pair: true }, 'hello'], ['wanting something else', { wants: 'everything', pair: true }, 'hello'],
    ]) {
      const { g, came } = await hello(at, extra, what === 'a key nobody was given' ? {} : local);
      row(`${what} is turned away`, deniedAs(came, reason) && (reason !== 'version' || JSON.stringify(came.versions) === '[1]') && !!(await g.ended()), said(came));
    }
    // The guests are let in first: while they are not, a guest is turned away whatever key it brings.
    page.send({ type: 'guests-set', open: true }); await sleep(200);
    const other = [];
    for (const role of ['display', 'controller', 'mirror', 'tv', 'guest']) {
      const g = gadget(at, local);
      await g.open(); g.send({ type: 'hello', role, key });
      const no = await g.next('denied', 1500, 0);
      if (no?.reason !== 'key') other.push(no ? `${role} (${no.reason})` : role);
      g.drop();
    }
    row("a gadget's key opens no other role", !other.length, other.length ? `not refused for its key: ${other.join(', ')}` : 'the page, a phone, a screen, a TV and a guest');
    const evil = gadget(at, { origin: 'https://example.com' });
    await evil.ended();
    row('a page from another site is turned away at the door', evil.status === 403, evil.closed);
    // What the most used Arduino WebSocket library sends unless it is told not to:
    // docs/link.md says it is refused here, and what to call (61a-9's cold build).
    const board = gadget(at, { origin: 'file://' });
    await board.ended();
    row('so is a board whose library sends Origin: file://', board.status === 403, board.closed);

    // Let go in the middle of something.
    page.send({ type: 'device-mode', id, mode: 'listen' }); await one.g.next((m) => m.type === 'mode' && m.mode === 'listen', 2000, 0);
    await one.g.ask({ type: 'read', dials: ['spinRpm'] });
    a = await one.g.ask({ type: 'drop', x: 0.5, y: 0.5 });
    row('what it may do can be taken back, at once', a.ok === false && a.reason === 'listen', said(a));
    await sleep(1100);
    await two.g.ask({ type: 'tilt', x: 0.7, y: -0.4 });
    from = page.got.length;
    two.g.drop(); await sleep(500);
    const level = page.since(from).filter((m) => m.type === 'tilt').at(-1);
    row('a gadget that goes away with the plate tilted leaves it level', level && level.x === 0 && level.y === 0, said(level));
    row('and the page sees it is gone', page.list()?.devices.find((d) => d.id === two.welcome?.device)?.connected === false, said(page.list()?.devices));

    // Back with its key; and nothing in the hello raises what it may do.
    one.g.drop(); await sleep(200);
    const back = await hello(at, { key, mode: 'play', wants: 'play', made: { by: 'The owner', mode: 'play' }, full: true });
    row('with its key it comes straight back, still only listening', back.came?.type === 'welcome' && back.came.mode === 'listen' && back.came.device === id && !back.g.of('device-key').length, said(back.came));

    // No.
    const three = await hello(at, { pair: true, name: 'Stranger' });
    const no = (await page.listed((l) => l.asks?.some((q) => q.code === three.came?.code)))?.asks.find((q) => q.code === three.came?.code);
    page.send({ type: 'device-refuse', id: no?.id });
    const refused = await three.g.next('denied', 3000, 0);
    row('refused, it is told so and closed', deniedAs(refused, 'refused') && !!(await three.g.ended()), said(refused));

    // The laptop switched off and on again.
    page.close(); await show.stop();
    show = await startServer(at, dir); page = await openPage(at, show.info.displayKey);
    const after = await page.listed((l) => l.on === true && l.devices.length === 2);
    row('after a restart the switch and the gadgets are as they were', after && after.devices.find((d) => d.id === id)?.mode === 'listen' && after.devices.find((d) => d.id === two.welcome?.device)?.mode === 'play', said(after ?? page.list()));
    const again = await hello(at, { key: two.key });
    row('and a key still opens it', again.came?.type === 'welcome' && again.came.mode === 'play', said(again.came));

    // Forgotten.
    const idle = await hello(at, { key });
    page.send({ type: 'device-forget', id });
    row('a gadget that is forgotten is closed', !!(await idle.g.ended()), idle.g.closed);
    const late = await hello(at, { key });
    row('and its key opens nothing', deniedAs(late.came, 'key'), said(late.came));

    // The switch, in the middle of a glide.
    const glide = await again.g.ask({ type: 'dial', dials: { spinRpm: 40 }, glide: 10 });
    await sleep(1000);
    page.send({ type: 'devices-on', on: false });
    const off = await again.g.next('denied', 3000, 0);
    row('switched off, every gadget is told and closed', deniedAs(off, 'off') && !!(await again.g.ended()), said(off));
    await sleep(200);
    const stopped = page.settings.spinRpm; from = page.got.length;
    await sleep(700);
    row('and what it was gliding stops where it is', glide.ok === true && stopped > 7 && stopped < 30 && !page.since(from).some((m) => m.type === 'patch'), `stopped at ${stopped} on its way to 40`);

    // With no page there is nothing to play.
    page.send({ type: 'devices-on', on: true });
    await page.listed((l) => l.on === true);
    const alone = await hello(at, { key: two.key });
    page.close(); await sleep(400);
    a = await alone.g.ask({ type: 'drop', x: 0.5, y: 0.5 });
    row('with no plate open a hand is refused', a.ok === false && a.reason === 'plate' && a.words === REFUSED.plate(), said(a));
    page = await openPage(at, show.info.displayKey);

    // Sixteen, from the laptop itself, where the limit on one address does not come first.
    const crowd = [];
    for (let i = 0; i < 15; i++) crowd.push(await pairOne(at, page, 'listen', { name: `Lamp ${i + 1}` }, local));
    const inside = crowd.filter((c) => c.welcome).length + (alone.g.closed ? 0 : 1);
    row('sixteen fit, and one on the laptop pairs like any other', inside === 16, `${inside} in`);
    const seventeenth = await hello(at, { pair: true, name: 'One too many' }, local);
    row('the seventeenth does not', deniedAs(seventeenth.came, 'full'), said(seventeenth.came));
    row('no phone was ever told any of this', !phone.got.some((r) => /^device/.test(r.m.type)), [...new Set(phone.got.map((r) => r.m.type))].join(', '));
    for (const c of [...crowd, alone, seventeenth]) c.g.drop();

    // A stranger's script that asks and hangs up, over and over.
    await sleep(600);
    const began = performance.now(), told = page.got.length, hearing = [];
    for (let i = 0; i < 14; i++) { const h = await hello(at, { pair: true, name: 'Again' }); hearing.push(h.came?.type === 'device-code' ? 'code' : h.came?.reason); h.g.drop(); await sleep(20); }
    await sleep(300);
    const took = performance.now() - began, lists = page.since(told).filter((m) => m.type === 'device-list').length;
    row('one that asks and hangs up in a loop is told to wait', hearing.slice(0, 8).every((h) => h === 'code') && hearing.slice(-3).every((h) => h === 'busy'), hearing.join(', '));
    row('and the page hears of it four times a second at most', lists > 0 && lists <= Math.ceil(took / 250) + 1, `${lists} times in ${Math.round(took)} ms`);
    return { rows, asBefore: false };
  } finally { page.close(); phone.drop(); await show.stop(); rmSync(dir, { recursive: true, force: true }); }
}

/** A show with no licence and the tiers enforced, as the released app is: the switch may be on, and a gadget is still told why not. */
async function freeRows(at) {
  const dir = mkdtempSync(join(tmpdir(), 'devicelink-'));
  const show = await startServer(at, dir, { CHROMAGLASS_ENFORCE_TIERS: '1' }), page = await openPage(at, show.info.displayKey);
  try {
    page.send({ type: 'devices-on', on: true });
    await sleep(400);
    const { came } = await hello(at, { pair: true });
    return [['with no Home or Pro licence a gadget is told so', came?.type === 'denied' && came.reason === 'licence' && came.words === DENIED.licence, said(came)]];
  } finally { page.close(); await show.stop(); rmSync(dir, { recursive: true, force: true }); }
}

// ── What happens over time, and on a bad link ─────────────────────────
//
// Added with the role (61a-2): what building it turned up that the script
// above does not come to. A show of its own, since half of it needs a page
// that nobody has been listening to.

async function restRows(at) {
  const rows = [];
  const row = (what, ok, detail) => rows.push([what, !!ok, String(detail)]);
  const dir = mkdtempSync(join(tmpdir(), 'devicelink-'));
  const show = await startServer(at, dir), page = await openPage(at, show.info.displayKey);
  const turn = (g, spinRpm, glide = 0.5) => g.ask({ type: 'dial', dials: { spinRpm }, glide });
  const steps = (from) => page.got.slice(from).filter((r) => r.m.type === 'patch' && r.m.settings?.spinRpm !== undefined);
  try {
    page.send({ type: 'devices-on', on: true });
    await page.listed((l) => l.on === true);
    // The page says nothing while nobody listens, so what moved meanwhile is news when it is next asked, and not a hand on the desk now.
    page.moved('spinRpm', 20);
    const one = await pairOne(at, page, 'play', { wants: 'play' }), id = one.welcome?.device;
    await sleep(300);
    const read = await one.g.ask({ type: 'read', dials: ['spinRpm'] });
    const after = await turn(one.g, 0);
    row('a dial that moved while nobody was listening is where it is now, and may be turned', read.dials?.spinRpm === 20 && after.ok === true, `${said(read)}, then ${said(after)}`);
    await sleep(900);
    one.g.drop();
    await page.listed((l) => l.devices.every((d) => !d.connected));
    // The performer's hand in the moment a gadget is calling again, its report still on the way when the gadget is let in.
    page.settings.oilTension = 0.9;
    let two = await hello(at, { key: one.key, wants: 'play' });
    await sleep(300);
    const over = await two.g.ask({ type: 'dial', dials: { oilTension: 0.1 } });
    row('a hand moved while a gadget was calling again is still left alone', over.ok === false && over.reason === 'hand', said(over));

    // What would break a reader that turned whatever it was given into words. Each took the server down, from a gadget that only listens.
    const deep = `${'['.repeat(100_000)}${']'.repeat(100_000)}`;
    const answers = [
      await two.g.ask({ type: 'read', dials: [{ toString: 1 }] }),
      await two.g.ask({ type: 'action', action: { toString: 1 } }),
    ];
    two.g.send(`{"type":"read","id":77,"dials":[${deep}]}`);
    answers.push(await two.g.next((m) => m.id === 77, 2000, 0));
    row('a message made to break the reader is refused like any other', answers.map((a) => a?.reason).join() === 'dials,action,dials' && (await two.g.ask({ type: 'drop', x: 0.5, y: 0.5 })).ok === true, answers.map((a) => a?.reason ?? 'no answer').join(', '));

    // A knob sends where it is four times a second, and each time the dial sets off again from where it has got to. The page's steps, over windows of 100 ms once it is under way.
    let from = page.got.length;
    for (let i = 1; i <= 12; i++) { await turn(two.g, i, 0.5); await sleep(258); }
    const moved = steps(from), began = moved[0]?.at ?? 0;
    const where = (t) => { const i = moved.findIndex((p) => p.at >= t); if (i < 1) return NaN; const [a, b] = [moved[i - 1], moved[i]]; return a.m.settings.spinRpm + (b.m.settings.spinRpm - a.m.settings.spinRpm) * (t - a.at) / (b.at - a.at); };
    const rates = [];
    for (let t = began + 1200; t < began + 2700; t += 25) rates.push((where(t + 100) - where(t)) / 0.1);
    const mean = rates.reduce((s, r) => s + r, 0) / rates.length, least = Math.min(...rates), most = Math.max(...rates);
    row('a dial following a knob goes at an even rate, not in four pulses a second', rates.length > 50 && least > 0.75 * mean && most < 1.25 * mean, `${least.toFixed(2)} to ${most.toFixed(2)} a second, ${mean.toFixed(2)} on the whole`);

    // The same key on a second link: a board that was reset before its old link was missed. One gadget, one link and one pace.
    await sleep(1100);
    let taken = 0;
    for (let i = 0; i < 10; i++) taken += (await two.g.ask({ type: 'drop', x: 0.5, y: 0.5 })).ok ? 1 : 0;
    const again = await hello(at, { key: one.key, wants: 'play' });
    const extra = await again.g.ask({ type: 'drop', x: 0.5, y: 0.5 });
    row('a gadget back on a new link is in, and the older one is hung up on', again.came?.type === 'welcome' && !!(await two.g.ended(1500)), `${again.came?.type}, the older ${two.g.closed ?? 'still open'}`);
    row('and calling again does not start a new second', taken === 10 && extra.reason === 'pace', `${taken} drops, then ${said(extra)}`);
    row('the page still sees one gadget, connected', page.list()?.devices.length === 1 && page.list().devices[0].connected === true, said(page.list()?.devices));
    two = again;

    // What it was gliding, when the link drops and when the performer takes it off the plate.
    await sleep(1000);
    await turn(two.g, 0, 0.5); await sleep(800);
    await turn(two.g, 10, 2); await sleep(400);
    two.g.drop(); await sleep(2100);
    row('a glide under way when its gadget drops off finishes', page.settings.spinRpm === 10, `at ${page.settings.spinRpm} of 10`);
    two = await hello(at, { key: one.key, wants: 'play' });
    await sleep(300);
    await turn(two.g, 40, 5); await sleep(700);
    page.send({ type: 'device-mode', id, mode: 'listen' });
    await two.g.next('mode', 1000, 0); await sleep(100);
    from = page.got.length;
    const at1 = page.settings.spinRpm;
    await sleep(600);
    row('one made to listen in the middle of a glide leaves the dial where it is', at1 > 11 && at1 < 39 && !steps(from).length, `at ${at1} on its way to 40, ${steps(from).length} steps after`);

    // A glide goes on after its gadget has gone, and the performer takes the dial meanwhile.
    page.send({ type: 'device-mode', id, mode: 'play' });
    await two.g.next((m) => m.type === 'mode' && m.mode === 'play', 1000, 0);
    await turn(two.g, -40, 10); await sleep(300);
    two.g.drop(); await sleep(400);
    const going = page.settings.spinRpm;
    page.moved('spinRpm', 30); await sleep(200);
    from = page.got.length;
    await sleep(600);
    row('a hand on a dial wins over a glide whose gadget has gone', going < at1 && page.settings.spinRpm === 30 && !steps(from).length, `at ${page.settings.spinRpm} where the hand put it, ${steps(from).length} steps after`);

    // A lean of its own is levelled when it goes (above), and not the one a phone has made since.
    const phone = await openPhone(at, page);
    two = await hello(at, { key: one.key, wants: 'play' });
    await two.g.ask({ type: 'tilt', x: 0.5, y: 0 });
    phone.send({ type: 'tilt', x: -0.3, y: 0 }); await sleep(150);
    two.g.drop(); await sleep(300);
    const lean = page.got.filter((r) => r.m.type === 'tilt').map((r) => r.m.x);
    row('a plate the performer has tilted since stays as they left it when the gadget goes', lean.join() === '0.5,-0.3', lean.join(', '));
    phone.drop();

    // Messages by the hundred. 900 at once are answered, every one; past 1,000 in the second it is out.
    await sleep(1000);
    two = await hello(at, { key: one.key, wants: 'play' });
    for (let i = 0; i < 900; i++) two.g.send({ type: 'x', id: 5000 + i });
    await two.g.next((m) => m.id === 5899, 2000, 0);
    const answered = two.g.got.filter((r) => r.m.id >= 5000).length, stillIn = two.g.closed === null;
    for (let i = 0; i < 1100; i++) two.g.send({ type: 'x', id: 6000 + i });
    row('one that sends more than 1,000 messages in a second is put out', answered === 900 && stillIn && !!(await two.g.ended(1500)), `${answered} of 900 answered, then ${two.g.closed ?? 'still in'}`);

    // A board that was reset while it was asking, then a stranger who will not take No.
    const asked = await hello(at, { pair: true }), reset = await hello(at, { pair: true });
    const late = await asked.g.next('denied', 1500, 0);
    row('a board that was reset asks again, and its first ask is closed', reset.came?.type === 'device-code' && late?.reason === 'expired' && late.words === DENIED.expired && !!(await page.listed((l) => l.asks.length === 1 && l.asks[0].code === reset.came.code)), `${said(late)}; ${page.list()?.asks.length} on the page`);
    let gone = reset, noes = 0;
    for (let i = 0; i < 3 && gone.came?.type === 'device-code'; i++) {
      const ask = (await page.listed((l) => l.asks.some((a) => a.code === gone.came.code)))?.asks.find((a) => a.code === gone.came.code);
      page.send({ type: 'device-refuse', id: ask?.id });
      if (await gone.g.next('denied', 1500, 0)) noes++;
      gone = await hello(at, { pair: true });
    }
    row('told No three times, a stranger is not heard again for a while', noes === 3 && gone.came?.reason === 'locked' && gone.came.words === DENIED.locked && gone.came.retryMs > 0, `${noes} Noes, then ${said(gone.came)}`);
    return rows;
  } finally { page.close(); await show.stop(); rmSync(dir, { recursive: true, force: true }); }
}

// ── The feed ──────────────────────────────────────────────────────────

const hex = (n) => `#${[0, 1, 2].map((i) => Math.floor(127.5 + 127 * Math.sin(n * (0.11 + 0.07 * i) + i)).toString(16).padStart(2, '0')).join('')}`;
/**
 * The page's `lights` report number `n`: never the same twice, and through it
 * go the shapes that catch a reader out. A show that hears nothing has no
 * sound, a plate that cannot tell has no motion, a layer can be empty, and a
 * number can be past its end.
 */
function report(n) {
  const w = (k, a = 0.5, b = 0.5) => a + b * Math.sin(n * k);
  return {
    type: 'lights', layers: Array.from({ length: 1 + (Math.floor(n / 10) % 9) }, (_, i) => ({ colour: hex(n + 17 * i), fill: i === 1 ? 0 : w(0.05 + i / 50) })), master: n % 13 === 0 ? 1.2 : (n % 997) / 1000,
    ...(Math.floor(n / 25) % 3 === 2 ? {} : { sound: { level: w(0.3), kick: w(0.7), bass: w(0.2), snare: w(0.9), hats: w(1.1), note: w(0.13) }, bands: Array.from({ length: 40 }, (_, i) => w(0.1 + i / 70)) }),
    bpm: n % 50 < 5 ? 0 : 128, ...(n % 40 < 8 ? {} : { motion: { speed: w(0.21, 0.04, 0.04), turning: w(0.17, 0, 8), driftX: w(0.3, 0, 0.02), driftY: w(0.4, 0, 0.02) } }),
  };
}
const flat = (v) => (Array.isArray(v) ? v.map(flat) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, flat(v[k])])) : v);
const alike = (a, b) => JSON.stringify(flat(a)) === JSON.stringify(flat(b));
const bare = ({ type: _type, t: _t, ...rest }) => rest;

async function feedRows(at) {
  const rows = [];
  const row = (what, ok, detail) => rows.push([what, !!ok, String(detail)]);
  const dir = mkdtempSync(join(tmpdir(), 'devicelink-'));
  const show = await startServer(at, dir), page = await openPage(at, show.info.displayKey), phone = await openPhone(at, page);
  const opened = [];
  try {
    page.send({ type: 'devices-on', on: true });
    await sleep(300);
    const ear = await pairOne(at, page, 'listen', { name: 'Ear' }), player = await pairOne(at, page, 'play', { name: 'Player' }), slow = await pairOne(at, page, 'listen', { name: 'Slow' });
    opened.push(ear, player, slow);
    if (!ear.welcome || !player.welcome || !slow.welcome) { row('two that listen and one that plays are let in to hear it', false, said(ear.came)); return { rows, asBefore: noRole(ear.came) || ear.came?.reason === 'off' }; }

    // At the page's own pace, twenty a second for six seconds.
    let n = 1;
    const sent = [];
    const tell = () => { const r = report(n++); sent.push({ at: performance.now(), want: feedOf(r) }); page.send(r); };
    const pace = async (ms) => { const start = performance.now(); for (let i = 0; i * 50 < ms; i++) { const wait = start + i * 50 - performance.now(); if (wait > 0) await sleep(wait); tell(); } await sleep(150); };
    await pace(6000);
    const feeds = ear.g.of('feed');
    row('a report from the page is a report to the gadget, one for one', feeds.length === sent.length, `${feeds.length} of ${sent.length} in six seconds`);
    // Nobody is sent a feed, and a beat goes nowhere either: anything else is a feed half built.
    if (!feeds.length) { page.send({ type: 'beat' }); await sleep(300); return { rows, asBefore: ![ear, player, slow].some((o) => o.g.of('feed').length || o.g.of('beat').length) }; }
    const faults = [...new Set(feeds.flatMap((f) => feedFaults(f.m)))];
    // The page gives a board's maker one number to make room for. The longest there
    // is: eight layers, a hearing show, and every number at its longest.
    const long = JSON.stringify({ type: 'feed', t: 86_400_000, ...feedOf({ type: 'lights', layers: Array.from({ length: 8 }, () => ({ colour: '#7b7c7d', fill: 0.12345 })), master: 0.12345, bpm: 127.1234, sound: Object.fromEntries(['level', 'kick', 'bass', 'snare', 'hats', 'note'].map((k) => [k, 0.12345])), bands: Array(40).fill(0.12345), motion: { speed: 1.12345, turning: -7.12345, driftX: -0.12345, driftY: -0.12345 } }) }).length;
    const longest = Math.max(long, ...feeds.map((f) => f.bytes)), room = 1000 * Number(readFileSync('docs/link.md', 'utf8').match(/under (\d+),000 letters at its longest/)?.[1]);
    row('none is longer than the page says to make room for', longest < room, `${longest} letters, the page says under ${room}`);
    row('every one is what the contract’s table allows', !faults.length, faults[0] ?? 'six seconds of layers, silence, no motion and numbers past their ends');
    const differ = feeds.findIndex((f, i) => !sent[i] || !alike(bare(f.m), sent[i].want));
    row('and says what OSC out says of the same report, field for field', differ < 0, differ < 0 ? `${feeds.length} reports` : `the first that differs is ${differ}: ${said(feeds[differ].m)}, wanted ${said(sent[differ]?.want)}`);
    const clock = feeds.slice(1).map((f, i) => ({ said: f.m.t - feeds[i].m.t, real: f.at - feeds[i].at }));
    const span = (feeds.at(-1).m.t - feeds[0].m.t) / (feeds.at(-1).at - feeds[0].at);
    row('its clock goes forwards, a second for a second', clock.every((c) => c.said >= 0) && Math.abs(span - 1) < 0.02, `${span.toFixed(3)} of a second a second`);
    const lag = feeds.map((f, i) => f.at - sent[i]?.at).sort((x, y) => x - y);
    row('it is passed on as it comes', lag[lag.length >> 1] < 10, `half of them within ${lag[lag.length >> 1].toFixed(1)} ms, the latest ${lag.at(-1).toFixed(1)} ms`);
    row('a gadget that plays hears it too', player.g.of('feed').length === feeds.length, `${player.g.of('feed').length} reports`);

    // Beats with no report being sent, so one that waited for the next report would never come.
    let from = ear.g.got.length;
    const struck = [];
    for (let i = 0; i < 20; i++) { struck.push(performance.now()); page.send({ type: 'beat' }); await sleep(120 + (i % 3) * 30); }
    await sleep(200);
    const beats = ear.g.got.slice(from).filter((r) => r.m.type === 'beat');
    row('every beat is passed on', beats.length === struck.length, `${beats.length} of ${struck.length}`);
    const late = beats.map((b, i) => b.at - struck[i]).sort((x, y) => x - y);
    // One may be late for this machine's own reasons; two are the server's.
    row('the moment it lands, with no report to wait for', late.length === struck.length && late[late.length >> 1] < 10 && late.at(-2) < 50, late.length ? `half within ${late[late.length >> 1].toFixed(1)} ms, the latest ${late.at(-1).toFixed(1)} ms` : 'none came');
    row('counted one by one, on the same clock as the reports', beats.length > 1 && beats.slice(1).every((b, i) => b.m.n === beats[i].m.n + 1) && beats.every((b) => Number.isInteger(b.m.t)) && beats[0].m.t >= feeds.at(-1).m.t && Math.abs((beats[0].m.t - feeds.at(-1).m.t) - (beats[0].at - feeds.at(-1).at)) < 50, beats.slice(0, 4).map((b) => `${b.m.n} at ${b.m.t}`).join(', '));

    // Only the page speaks for the plate.
    from = ear.g.got.length;
    phone.send(report(1)); phone.send({ type: 'beat' }); player.g.send({ type: 'beat' }); player.g.send(report(2));
    await sleep(300);
    row('a phone or another gadget cannot say what the plate is doing', !ear.g.got.slice(from).some((r) => r.m.type === 'feed' || r.m.type === 'beat'), ear.g.got.slice(from).map((r) => r.m.type).join(', ') || 'nothing came');
    const kinds = [...new Set(ear.g.got.map((r) => r.m.type))].filter((t) => !['device-code', 'device-key', 'welcome', 'mode', 'feed', 'beat', 'answer', 'denied'].includes(t));
    row('a gadget is sent nothing that is not in the contract', !kinds.length, kinds.join(', ') || 'no settings, no track, no other gadget');
    row('and no phone is sent the feed', !phone.got.some((r) => r.m.type === 'feed' || r.m.type === 'lights'), [...new Set(phone.got.map((r) => r.m.type))].join(', '));

    // One gadget stops reading. Twenty reports a second would take an hour to
    // fill what the two ends of a socket hold by themselves, so the hour is
    // sent in a few seconds: far more than they can hold, or a server that
    // queued it all would look the same as one that let it go.
    slow.g.ws.pause();
    from = slow.g.got.length;
    let bytes = 0;
    const flood = JSON.stringify(feedOf(report(85))).length, most = 60_000_000;
    while (bytes < most) { for (let i = 0; i < 200; i++) { page.send(report(85)); bytes += flood; } await sleep(1); while (page.waiting() > 4_000_000) await sleep(5); }
    // Counting starts when the last of it has come, which a busy machine takes its own time over.
    for (let had = -1, end = performance.now() + 15_000; had !== ear.g.got.length && performance.now() < end;) { had = ear.g.got.length; await sleep(400); }
    const quick = ear.g.got.length;
    await pace(2000);
    const during = ear.g.got.slice(quick).filter((r) => r.m.type === 'feed').length;
    row('beside one that has stopped reading, another misses nothing', during === 40, `${during} of 40 in two seconds`);
    slow.g.ws.resume();
    await sleep(1500);
    const had = slow.g.got.slice(from).filter((r) => r.m.type === 'feed'), took = had.reduce((s, r) => s + r.bytes, 0);
    row('what it did not take was let go, not kept for it', took < bytes / 3, `${(took / 1e6).toFixed(1)} MB came when it read again, of ${(bytes / 1e6).toFixed(0)} MB`);
    const seen = slow.g.got.length;
    await pace(1000);
    const fresh = slow.g.got.slice(seen).filter((r) => r.m.type === 'feed');
    row('and it is back at now', fresh.length >= 19 && alike(bare(fresh.at(-1).m), sent.at(-1).want), `${fresh.length} of 20 in the next second, the last ${fresh.length && alike(bare(fresh.at(-1).m), sent.at(-1).want) ? 'the newest' : 'not the newest'}`);
    return { rows, asBefore: false };
  } finally { for (const o of opened) o.g.drop(); page.close(); phone.drop(); await show.stop(); rmSync(dir, { recursive: true, force: true }); }
}

const wanted = (id) => (part ? id === (part === 'hand' ? 'hand' : 'role') : !only.size || only.has(id));
const parted = (id) => wanted('role') && (!part || part === id);
const none = { rows: [], asBefore: false };
const [role, free, rest, feed, hand] = await Promise.all([parted('role') ? roleRows(PORTS[0]) : none, parted('free') ? freeRows(PORTS[2]) : [], parted('rest') ? restRows(PORTS[3]) : [], wanted('feed') ? feedRows(PORTS[1]) : none, wanted('hand') ? handRows(PORTS[4], { startServer, openPage, openPhone, pairOne, showKey: SHOW_KEY }) : none]);
if (wanted('role')) group('role', 'the gadget role', [...role.rows, ...free, ...rest], role.asBefore);
if (wanted('feed')) group('feed', 'the feed', feed.rows, feed.asBefore);
if (wanted('hand')) group('hand', 'a hand on a glide', hand.rows, hand.asBefore);
// Only once the rules hold here: a mutant of a server that fails anyway shows nothing.
if (wanted('role') && !part && !value('server') && !process.argv.includes('--no-mutants') && !failed) {
  console.log('\nEach rule taken out of a copy in turn, which has to fail its own line:');
  await runMutants(process.argv[1], (ok, rule, detail) => check(`without "${rule}"`, ok, detail));
}
console.log(failed ? `\n${failed} of ${passed + failed} failed${waiting ? `, ${waiting} owed` : ''}` : `\nall ${passed} passed${waiting ? `, ${waiting} owed` : ''}`);
process.exit(failed ? 1 : 0);

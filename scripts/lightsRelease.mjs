/**
 * Does the rig go dark when we stop driving it, and only then?
 *
 * Section 15 of `npm run lights` (scripts/lights.mjs), in its own file because that
 * one is past the size where a file stops growing. It holds the faults the review of
 * the week of 2026-12-27 found in Stage Lights, each as the thing a person in the room
 * would see:
 *
 *  - Stage Lights off, the server quit, the node's address changed, Pro gone: the room
 *    stayed lit in the last colour (B1). A lighting node holds the last frame it heard,
 *    so "stopped sending" has to be said with a dark frame, and on sACN with the three
 *    Stream_Terminated packets the standard asks for.
 *  - The display closed and its last colours were resent for good (B4).
 *  - Blinders fired at full through a blackout fade (B2).
 *  - A colour-mixing head with no dimmer went to open white at blackout (B3).
 *  - A rig on universes 0 and 1 sent both to sACN universe 1 (B7).
 *  - The rig the server echoed blanked a group in the patch editor (B12).
 *
 * The quit checks start the real server twice, the two ways it is really ended: as
 * `node server/remote-server.js` told to stop by SIGTERM, and under the Mac app's
 * `serve.mjs`, which ends when the app closes its end of stdin. Both read the bytes off
 * a real socket, because the fault that made this file was invisible to a mock: Node's
 * `send()` followed by `close()` in the same tick drops the packet.
 */

import { createSocket } from 'node:dgram';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { port } from './ports.mjs';
import { createLightsOut, decodeArtDmx, decodeArtSync } from '../server/artnet.js';
import { synthesizeFrames } from '../server/lightsEngine.js';
import { releaseFrames, releaseOnSignals } from '../server/lightsRelease.js';
import { decodeSacnDmx, sacnShift, sacnUniverse } from '../server/sacn.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const dark = (data) => data.every((b) => b === 0);
/** Wait for something to be true instead of sleeping a guessed time: a busy runner's timers run late. */
const until = async (pred, ms = 3000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (pred()) return true; await sleep(10); } return false; };
const RED = { layers: [{ colour: '#ff0000', fill: 1 }], master: 1 };

/** A socket that records what it is handed, and when it was closed, in one list. */
const mockUdp = (log) => () => ({
  on() {}, bind(cb) { cb?.(); }, setBroadcast() {}, setMulticastTTL() {},
  send(buf, p, host, cb) { log.push({ buf: Buffer.from(buf), port: p, host }); cb?.(); },
  close() { log.push({ closed: true }); },
});
const artOf = (log) => log.filter((e) => e.buf).map((e) => ({ ...decodeArtDmx(e.buf), host: e.host, port: e.port })).filter((e) => e.data);
const sacnOf = (log) => log.filter((e) => e.buf).map((e) => ({ ...decodeSacnDmx(e.buf), host: e.host })).filter((e) => e.data);

export async function releaseChecks({ check, CAPTURE_CLUB_RIG, rigFromEcho, parseSlotList, formatSlotList }) {
  console.log('\n15. Letting go of the rig, and the review\'s faults');

  // ── The sender, on a socket that records ───────────────────────────
  {
    const log = [];
    let pro = true;
    const lo = createLightsOut({ initial: null, proLinks: () => pro, getPlate: () => RED, createUdp: mockUdp(log) });
    const on = { on: true, host: '127.0.0.1', universe: 0, count: 2, start: 1, order: 'rgb', rate: 40, ceiling: 1 };

    const litNow = (host = '127.0.0.1', universe = 0) => until(() => artOf(log).some((p) => p.host === host && p.universe === universe && p.data[0] === 255));
    lo.configure(on);
    const litFirst = await litNow();
    log.length = 0;
    lo.configure({ on: false });
    const afterOff = artOf(log);
    const closeAt = log.findIndex((e) => e.closed);
    const darkAt = log.findIndex((e) => e.buf && decodeArtDmx(e.buf) && dark(decodeArtDmx(e.buf).data));
    check('Stage Lights off sends the rig one dark frame, and closes the socket after it',
      litFirst && afterOff.length === 1 && dark(afterOff[0].data) && afterOff[0].host === '127.0.0.1' && darkAt >= 0 && closeAt > darkAt,
      `${afterOff.filter((p) => dark(p.data)).length} dark frame(s) after off, was lit ${litFirst}`);

    lo.configure(on);
    await litNow();
    log.length = 0;
    lo.configure({ host: '10.0.0.9' });
    await litNow('10.0.0.9');
    const oldHost = artOf(log).filter((p) => p.host === '127.0.0.1');
    const newHost = artOf(log).filter((p) => p.host === '10.0.0.9');
    check('a new node address leaves the old node dark and lights the new one',
      oldHost.length === 1 && dark(oldHost[0].data) && newHost.length > 0 && newHost.every((p) => p.data[0] === 255),
      `old node: ${oldHost.length} frame(s), ${oldHost.filter((p) => dark(p.data)).length} dark; new node: ${newHost.length} lit`);

    log.length = 0;
    lo.configure({ universe: 3 });
    await litNow('10.0.0.9', 3);
    const left = artOf(log).filter((p) => p.universe === 0);
    check('a new universe leaves the old universe dark',
      left.length === 1 && dark(left[0].data) && artOf(log).some((p) => p.universe === 3 && p.data[0] === 255),
      `universe 0: ${left.length} frame(s), ${left.filter((p) => dark(p.data)).length} dark`);

    log.length = 0;
    lo.configure({ rate: 30 });
    await litNow('10.0.0.9', 3);
    await sleep(80);
    const blink = artOf(log).filter((p) => dark(p.data)).length;
    check('a new frame rate reopens the socket without a dark frame between', blink === 0 && artOf(log).length > 0, `${blink} dark frame(s)`);

    log.length = 0;
    pro = false;
    await sleep(120);
    const gone = artOf(log);
    pro = true;
    await until(() => artOf(log).length > gone.length);
    const back = artOf(log).slice(gone.length);
    check('Pro gone mid-show sends one dark frame and then nothing; Pro back lights the rig again',
      gone.length === 1 && dark(gone[0].data) && back.length > 0 && back.every((p) => p.data[0] === 255),
      `${gone.length} frame(s) with Pro gone (${gone.filter((p) => dark(p.data)).length} dark), ${back.length} lit after`);

    log.length = 0;
    let told = 0;
    lo.stop(() => { told++; });
    const stopped = artOf(log);
    check('stop() sends the dark frame, closes, and calls back once',
      stopped.length === 1 && dark(stopped[0].data) && log.some((e) => e.closed) && told === 1, `${stopped.length} frame(s), told ${told}`);
  }

  // ── Two universes, then one; sACN's goodbye; universes 0 and 1 apart ──
  {
    const log = [];
    const lo = createLightsOut({ initial: null, proLinks: () => true, getPlate: () => RED, createUdp: mockUdp(log) });
    const two = { name: 'Two rooms', fixtures: [
      { id: 'a', role: 'wash', universe: 0, start: 1, count: 2, slots: ['r', 'g', 'b'] },
      { id: 'b', role: 'wash', universe: 1, start: 1, count: 2, slots: ['r', 'g', 'b'] },
    ] };
    lo.configure({ on: true, protocol: 'artnet', host: '127.0.0.1', rate: 40, ceiling: 1, rig: two });
    await until(() => artOf(log).some((p) => p.universe === 1 && p.data[0] === 255));
    log.length = 0;
    lo.configure({ rig: { ...two, fixtures: two.fixtures.slice(0, 1) } });
    await until(() => artOf(log).some((p) => p.universe === 0 && p.data[0] === 255));
    await sleep(60);
    const second = artOf(log).filter((p) => p.universe === 1);
    const synced = log.findIndex((e) => e.buf && decodeArtSync(e.buf));
    check('a rig edit that takes a universe away leaves that universe dark, latched by an ArtSync',
      second.length === 1 && dark(second[0].data) && synced >= 0, `universe 1: ${second.length} frame(s), ${second.filter((p) => dark(p.data)).length} dark`);

    lo.configure({ rig: two, protocol: 'sacn', sacnMulticast: true });
    await until(() => [1, 2].every((u) => sacnOf(log).some((p) => p.universe === u && p.data[0] === 255)));
    const wire = [...new Set(sacnOf(log).filter((p) => !dark(p.data)).map((p) => p.universe))].sort();
    const hosts = [...new Set(sacnOf(log).filter((p) => !dark(p.data)).map((p) => p.host))].sort();
    check('a rig on universes 0 and 1 reaches two sACN universes, 1 and 2, each at its own multicast address',
      wire.join() === '1,2' && hosts.join() === '239.255.0.1,239.255.0.2' && lo.state().says.includes('universes 1, 2'),
      `sACN universes ${wire.join(', ')} at ${hosts.join(', ')}; says "${lo.state().says}"`);
    check('a rig that never names universe 0 goes out as written, and 0 alone is still sACN 1',
      sacnShift([1, 2]) === 0 && sacnUniverse(1, 0) === 1 && sacnUniverse(2, 0) === 2 && sacnShift([0]) === 1 && sacnUniverse(0, 1) === 1
      && sacnShift([3]) === 0 && sacnUniverse(3, 0) === 3 && sacnUniverse(70000, 1) === 63999);

    log.length = 0;
    lo.configure({ on: false });
    const bye = sacnOf(log);
    const per = [1, 2].map((u) => bye.filter((p) => p.universe === u));
    check('sACN off: each universe gets a dark frame and three Stream_Terminated packets, in rising sequence',
      per.every((ps) => ps.length === 4 && ps.every((p) => dark(p.data)) && ps.filter((p) => p.terminated).length === 3 && !ps[0].terminated
        && ps.every((p, i) => i === 0 || p.sequence === (ps[i - 1].sequence % 255) + 1)),
      per.map((ps, i) => `universe ${i + 1}: ${ps.length} packets, ${ps.filter((p) => p.terminated).length} terminated`).join('; '));
    lo.stop();
  }

  // ── What dark is ───────────────────────────────────────────────────
  {
    const rig = { fixtures: [
      { id: 'mover', role: 'mover', universe: 0, start: 1, count: 1, slots: ['pan', 'panFine', 'tilt', 'tiltFine', 'd', 'c', 'm', 'y', 'fixed:200', 'shutter'] },
      { id: 'flags', role: 'wash', universe: 0, start: 21, count: 1, slots: ['c', 'm', 'y'] },
      { id: 'haze', role: 'hold', universe: 0, start: 31, count: 1, slots: ['d', 'd'], hold: 0.3 },
      { id: 'bar', role: 'bar', universe: 0, start: 41, count: 1, cells: 2, slots: ['r', 'g', 'b'] },
    ] };
    const lit = synthesizeFrames(rig, { ...RED }, 1 / 30).universes;
    lit.set(7, new Uint8Array(512).fill(99));
    const out = releaseFrames(rig, lit);
    const f = out.get(0);
    const was = lit.get(0);
    check('the dark frame keeps a moving head where it points, closes its dimmer and shutter, and keeps its pinned channel',
      [0, 1, 2, 3].every((i) => f[i] === was[i]) && (was[0] > 0 || was[2] > 0) && f[4] === 0 && f[5] === 0 && f[6] === 0 && f[7] === 0 && f[8] === 200 && f[9] === 0 && was[4] > 0,
      `pan/tilt ${[...f.subarray(0, 4)]} (were ${[...was.subarray(0, 4)]}), d ${was[4]}→${f[4]}, fixed ${f[8]}, shutter ${was[9]}→${f[9]}`);
    check('the dark frame pushes the colour flags of a head with no dimmer fully in', f[20] === 255 && f[21] === 255 && f[22] === 255, `c m y ${f[20]} ${f[21]} ${f[22]}`);
    check('the dark frame leaves a hold group (the hazer, the house lights) holding', f[30] === was[30] && f[31] === was[31] && f[30] === 77, `${f[30]}, ${f[31]}`);
    check('the dark frame zeroes every colour cell and a universe the rig no longer names',
      [...f.subarray(40, 46)].every((b) => b === 0) && [...was.subarray(40, 46)].some((b) => b > 0) && out.has(7) && dark(out.get(7)));
  }

  // ── Blackout: accents and colour flags ─────────────────────────────
  {
    // The engine never advances more than a quarter second in one call, so the fade is walked
    // at the sender's own pace: 22 frames of a thirtieth of a second are 0.73 s of a 1.5 s
    // fade, and the beat lands on the last of them.
    const rig = { ceiling: 1, fadeMs: 1500, energy: 1, fixtures: [
      { id: 'wash', role: 'wash', universe: 0, start: 1, count: 1, slots: ['r', 'g', 'b'] },
      { id: 'blind', role: 'accent', universe: 0, start: 11, count: 1, slots: ['d'], trigger: 'any' },
    ] };
    const full = synthesizeFrames(rig, { ...RED, beat: true }, 1 / 30);
    let fading = full;
    for (let i = 1; i <= 22; i++) fading = synthesizeFrames(rig, { ...RED, master: 0, beat: i === 22 }, 1 / 30, fading.memory);
    const a0 = full.universes.get(0);
    const a1 = fading.universes.get(0);
    const washRatio = a1[0] / a0[0];
    const accentRatio = a1[10] / a0[10];
    check('halfway through a 1.5 s blackout fade a beat fires the blinders at half, as the wash beside them is at half',
      a0[10] > 200 && Math.abs(washRatio - 0.5) < 0.05 && Math.abs(accentRatio - washRatio) < 0.05,
      `wash ${a0[0]}→${a1[0]} (${washRatio.toFixed(2)}), blinder ${a0[10]}→${a1[10]} (${accentRatio.toFixed(2)})`);

    const flags = { ceiling: 1, fadeMs: 0, vivid: false, fixtures: [
      { id: 'bare', role: 'wash', universe: 0, start: 1, count: 1, slots: ['c', 'm', 'y'] },
      { id: 'dimmed', role: 'wash', universe: 0, start: 11, count: 1, slots: ['d', 'c', 'm', 'y'] },
    ] };
    const black = synthesizeFrames(flags, { ...RED, master: 0 }, 1 / 30).universes.get(0);
    const half = synthesizeFrames(flags, { ...RED, master: 0.5 }, 1 / 30).universes.get(0);
    const redFull = synthesizeFrames(flags, { ...RED }, 1 / 30).universes.get(0);
    check('at blackout a colour-mixing head with no dimmer has all three flags in (black), not out (open white)',
      black[0] === 255 && black[1] === 255 && black[2] === 255, `c m y ${black[0]} ${black[1]} ${black[2]}`);
    check('with no dimmer the flags carry the level: red at full is 0 255 255, at half about 128 255 255',
      redFull[0] === 0 && redFull[1] === 255 && redFull[2] === 255 && Math.abs(half[0] - 127) <= 2 && half[1] === 255 && half[2] === 255,
      `full ${redFull[0]} ${redFull[1]} ${redFull[2]}, half ${half[0]} ${half[1]} ${half[2]}`);
    check('with a dimmer the flags still carry hue only and the dimmer the level',
      half[10] >= 126 && half[10] <= 129 && half[11] === 0 && half[12] === 255 && half[13] === 255 && black[10] === 0,
      `half: d ${half[10]}, c m y ${half[11]} ${half[12]} ${half[13]}; black: d ${black[10]}`);
  }

  // ── The rig the server echoes, back in the editor ──────────────────
  {
    const lo = createLightsOut({ initial: null, proLinks: () => true, getPlate: () => RED, createUdp: mockUdp([]) });
    const sentRig = { ...CAPTURE_CLUB_RIG, fixtures: [...CAPTURE_CLUB_RIG.fixtures, { id: 'pinned', name: 'Pinned', role: 'wash', universe: 0, start: 400, count: 1, slots: ['d', 'fixed:200', 'r', 'g', 'b'], stride: 5 }] };
    const echo = JSON.parse(JSON.stringify(lo.configure({ rig: sentRig }).rig));
    const back = rigFromEcho(echo, null);
    const kept = sentRig.fixtures.filter((g, i) => {
      const slots = back?.fixtures[i]?.slots;
      return Array.isArray(slots) && slots.every((s) => typeof s === 'string')
        && parseSlotList(formatSlotList(slots)).join() === g.slots.join();
    }).length;
    check('every group of the rig the server echoes reads back in the patch editor with the slots it was sent with',
      kept === sentRig.fixtures.length && back.fixtures.length === sentRig.fixtures.length,
      `${kept}/${sentRig.fixtures.length} groups; first reads "${formatSlotList(back?.fixtures[0]?.slots ?? [])}"`);
    check('the echoed rig keeps its name', back?.name === CAPTURE_CLUB_RIG.name && Boolean(CAPTURE_CLUB_RIG.name), `"${back?.name}"`);
    check('no rig echoed is no rig, and a server that does not say keeps the one wanted',
      rigFromEcho(null, sentRig) === null && rigFromEcho(undefined, sentRig) === sentRig && rigFromEcho('nonsense', sentRig) === null);
    lo.stop();
  }

  // ── A signal: release, then die of that signal ─────────────────────
  {
    const heard = new Map();
    const killed = [];
    const proc = {
      pid: 4242,
      on(s, fn) { heard.set(s, fn); },
      removeListener(s, fn) { if (heard.get(s) === fn) heard.delete(s); },
      kill(pid, s) { killed.push(`${pid} ${s} ${heard.size}`); },
    };
    let stops = 0;
    releaseOnSignals((done) => { stops++; setTimeout(done, 10); }, proc);
    const armed = ['SIGINT', 'SIGTERM', 'SIGHUP'].every((s) => heard.has(s));
    heard.get('SIGTERM')();
    const early = killed.length;
    await sleep(40);
    check('on SIGTERM the server lets go of the rig first, then ends by the same signal with its own listeners gone',
      armed && early === 0 && stops === 1 && killed.join() === '4242 SIGTERM 0', `armed ${armed}, stops ${stops}, killed "${killed.join()}"`);
    const stuck = [];
    releaseOnSignals(() => { /* never calls back */ }, { ...proc, kill: (pid, s) => stuck.push(s) });
    heard.get('SIGINT')();
    await sleep(700);
    check('a release that never calls back does not hold the quit past half a second', stuck.join() === 'SIGINT', `killed "${stuck.join()}"`);
  }

  // ── The packed apps carry the new module ───────────────────────────
  // Both Mac apps copy the server from one list (`desktop/electron-builder.config.cjs`, read
  // by `scripts/macpack.mjs` too), and no cloud check builds either app. A module the server
  // imports that is not on it leaves the packed server unable to start at all, which this
  // change nearly shipped: `lightsRelease.js` was imported and not listed.
  {
    const config = createRequire(import.meta.url)(path.join(ROOT, 'desktop', 'electron-builder.config.cjs'));
    const listed = new Set((config.files ?? []).find((f) => typeof f === 'object' && f.from === '../server')?.filter ?? []);
    const seen = new Set();
    const walk = (file) => {
      if (seen.has(file)) return;
      seen.add(file);
      const text = readFileSync(path.join(ROOT, 'server', file), 'utf8');
      for (const m of text.matchAll(/^\s*(?:import|export)\b[^'"]*?from\s*['"]\.\/([^'"]+)['"]|^\s*import\s*['"]\.\/([^'"]+)['"]|\bimport\(\s*['"]\.\/([^'"]+)['"]\s*\)/gm)) {
        const next = m[1] ?? m[2] ?? m[3];
        if (existsSync(path.join(ROOT, 'server', next))) walk(next);
      }
    };
    walk('remote-server.js');
    const missing = [...seen].filter((f) => !listed.has(f));
    check('every module the show server imports is on the list both Mac apps pack the server from',
      seen.has('lightsRelease.js') && seen.size > 10 && missing.length === 0, `${seen.size} modules reached, missing: ${missing.join(', ') || 'none'}`);
  }

  // ── A real socket: the dark frame has to leave before the close ────
  // The lines above read a socket that only records. This one is Node's own, because a
  // dark frame handed to `send()` with the `close()` beside it never leaves (measured
  // 2027-01-01 with a plain socket: 0 of 20 arrived, 20 of 20 with the close in the
  // send's callback), and no recording socket can tell the two apart.
  {
    const ROUNDS = 10;
    let lit = 0;
    let darkLast = 0;
    for (let i = 0; i < ROUNDS; i++) {
      const got = [];
      const rx = createSocket('udp4');
      rx.on('message', (buf) => { const d = decodeArtDmx(buf); if (d) got.push(d.data); });
      await new Promise((r) => rx.bind(0, '127.0.0.1', r));
      const lo = createLightsOut({ initial: null, proLinks: () => true, getPlate: () => RED, createUdp: () => createSocket({ type: 'udp4', reuseAddr: true }) });
      lo.configure({ on: true, host: '127.0.0.1', port: rx.address().port, universe: 0, count: 2, start: 1, order: 'rgb', rate: 40, ceiling: 1 });
      if (await until(() => got.some((d) => d[0] === 255))) lit++;
      await new Promise((done) => lo.stop(done));
      await sleep(40);
      if (got.length && dark(got[got.length - 1])) darkLast++;
      rx.close();
    }
    check('on a real socket the last frame a node hears after stop() is the dark one, every time',
      lit === ROUNDS && darkLast === ROUNDS, `${darkLast}/${ROUNDS} rounds ended dark, ${lit}/${ROUNDS} were lit first`);
  }

  // ── The real server, ended the two ways it is ended ────────────────
  const udpPort = port(6480);
  const frames = [];
  const rx = createSocket({ type: 'udp4', reuseAddr: true });
  rx.on('message', (buf) => { const d = decodeArtDmx(buf); if (d) frames.push({ at: Date.now(), r: d.data[0], dark: dark(d.data) }); });
  await new Promise((r) => rx.bind(udpPort, '127.0.0.1', r));
  const lastFrame = () => frames[frames.length - 1] ?? null;

  const drive = async (wsPort) => {
    const info = await fetch(`http://127.0.0.1:${wsPort}/remote-info.json`).then((r) => r.json());
    const ws = new WebSocket(`ws://127.0.0.1:${wsPort}/remote-ws`);
    await new Promise((resolve, reject) => { ws.addEventListener('open', resolve); ws.addEventListener('error', reject); });
    ws.send(JSON.stringify({ type: 'hello', role: 'display', key: info.displayKey }));
    ws.send(JSON.stringify({ type: 'lights-out-config', host: '127.0.0.1', port: udpPort, on: true, ceiling: 1, count: 1, start: 1, order: 'rgb', rate: 40, fadeMs: 0, rig: null }));
    const feed = setInterval(() => { if (ws.readyState === 1) ws.send(JSON.stringify({ type: 'lights', ...RED })); }, 50);
    return { ws, stop: () => clearInterval(feed) };
  };
  const exited = (child) => new Promise((resolve) => child.once('exit', (code, signal) => resolve({ code, signal })));
  const env = { ...process.env, SHOW_KEY: '12345678', OSC_PORT: '0', DAW_BRIDGE_PORT: '0', CHROMAGLASS_BONJOUR: '0', REMOTE_DIST: path.join(ROOT, 'public') };

  try {
    // 1. `node server/remote-server.js`: the display closes, then SIGTERM.
    const wsPort = port(3895);
    const srv = spawn(process.execPath, ['server/remote-server.js'], { cwd: ROOT, env: { ...env, PORT: String(wsPort) }, stdio: ['ignore', 'pipe', 'pipe'] });
    const end = exited(srv);
    try {
      let said = '';
      srv.stdout.on('data', (d) => { said += String(d); });
      srv.stderr.on('data', (d) => { said += String(d); });
      if (!await until(() => said.includes('Show key'), 8000)) throw new Error(`the server did not start: ${said.slice(-300)}`);
      let display = await drive(wsPort);
      const litOnce = await until(() => lastFrame()?.r === 255);
      display.stop();
      display.ws.close();
      const wentDark = await until(() => lastFrame()?.dark === true, 1500);
      await sleep(200);
      check('the display closed: the rig fades to black instead of keeping its last colours',
        litOnce && wentDark && lastFrame()?.dark === true, `lit ${litOnce}, last frame red ${lastFrame()?.r}`);

      display = await drive(wsPort);
      const litAgain = await until(() => lastFrame()?.r === 255);
      await sleep(100);
      srv.kill('SIGTERM');
      const how = await end;
      await sleep(150);
      display.stop();
      check('SIGTERM: the last frame the rig hears from the server is dark, and the server still ends by SIGTERM',
        litAgain && lastFrame()?.dark === true && how.signal === 'SIGTERM',
        `lit ${litAgain}, last frame red ${lastFrame()?.r}, exit ${how.code ?? how.signal}`);
    } finally {
      if (srv.exitCode === null && srv.signalCode === null) srv.kill('SIGKILL');
    }

    // 2. The Mac app's helper: it ends when the app closes stdin.
    const helperPort = port(3897);
    const helper = spawn(process.execPath, ['mac/Sources/ChromaGlassShellCore/Resources/serve.mjs'], {
      cwd: ROOT,
      env: { ...env, CHROMAGLASS_SERVER_ROOT: path.join(ROOT, 'server'), CHROMAGLASS_PORT_FIRST: String(helperPort), CHROMAGLASS_PORT_EXACT: '1' },
      stdio: ['pipe', 'pipe', 'pipe'],
    });
    const helperEnd = exited(helper);
    try {
      let said = '';
      helper.stdout.on('data', (d) => { said += String(d); });
      helper.stderr.on('data', (d) => { said += String(d); });
      if (!await until(() => said.includes('"event":"ready"'), 20000)) throw new Error(`the Mac helper did not start: ${said.slice(-300)}`);
      frames.length = 0;
      const display = await drive(helperPort);
      const lit = await until(() => lastFrame()?.r === 255);
      await sleep(100);
      const t0 = Date.now();
      helper.stdin.end();
      const how = await Promise.race([helperEnd, sleep(3000).then(() => null)]);
      const took = Date.now() - t0;
      await sleep(150);
      display.stop();
      check('the Mac app quits (its helper\'s stdin closes): the last frame the rig hears is dark, and the helper is gone well inside the app\'s two seconds',
        lit && lastFrame()?.dark === true && how?.code === 0 && took < 1000,
        `lit ${lit}, last frame red ${lastFrame()?.r}, exit ${how?.code ?? how?.signal ?? 'none'} in ${took} ms`);
    } finally {
      if (helper.exitCode === null && helper.signalCode === null) helper.kill('SIGKILL');
    }
  } catch (err) {
    check('the real server starts for the quit checks', false, String(err?.message ?? err));
  } finally {
    try { rx.close(); } catch { /* already */ }
  }
}

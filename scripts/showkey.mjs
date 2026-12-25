#!/usr/bin/env node
/**
 * Who can drive the show: the show server's key, its doors and its limits
 * (PLAN.md 14m).
 *
 *   npm run showkey   (builds, then about a minute; no GPU needed)
 *
 * `npm run show` on a venue's Wi-Fi puts the laptop's show server on a
 * network full of strangers' phones, and `npm run tunnel` puts it on the
 * internet. Before 14m the key was four digits (9,000 guesses, no count of
 * wrong ones), `/remote-info.json` handed it to any request that had not come
 * through a proxy (every phone in the room), the key that let a phone in also
 * let it take the display's role and push the wall, frames were read up to
 * `ws`'s 100 MiB default, a socket that said nothing was kept for ever, and a
 * restart picked a new key and told every phone `denied`.
 *
 * Each of those is asked of the real server (`server/remote-server.js`, the
 * one `npm run show` starts), over real sockets, from the outside, the way a
 * phone or a stranger reaches it. Nothing here reads the server's source:
 *
 * - The key goes to the laptop only. A request from this machine's LAN
 *   address is what any other device on the Wi-Fi looks like to the server
 *   (a non-loopback `remoteAddress`), and gets none; nor does a loopback
 *   request that came through the tunnel (`cf-connecting-ip`), nor one whose
 *   Host is somebody else's name (a page that rebound its DNS to 127.0.0.1).
 * - The phone's key is eight digits or more, saved where only the owner's
 *   account can read it, and the display has a key of its own that the
 *   phone's key does not stand in for.
 * - A page from another site is turned away at the door (its Origin), and a
 *   page served by the show itself, the iPhone app and the laptop are not.
 * - Three wrong keys from one address lock that address out, the right key
 *   included, and only that address. The laptop is never locked out.
 * - One address may hold sixteen sockets, and the server two hundred.
 * - A 1 MB frame closes its socket (1009, too big) without the server's
 *   memory growing by it, and a socket that has not said hello in 5 s is
 *   closed.
 * - A guest (PLAN 14m-guest) has a key of its own, off until the show turns it
 *   on. Its socket may drop, blow and finger and nothing else: a `patch` from
 *   it, and every other thing a phone may say, reaches nobody. The show picks
 *   its plate, scales it with one level, holds its rate, and puts every guest
 *   out at once.
 * - A restart keeps the phone's key, and a real phone page and the real
 *   laptop page find each other again on their own: a look changed on the
 *   laptop after the restart reaches the phone.
 *
 * The lockout and the caps are asked as if through the tunnel: a loopback
 * socket carrying `cf-connecting-ip`, which is what cloudflared delivers, so
 * each check has its own made-up address and no check's lockout spills into
 * the next.
 */
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, statSync, existsSync, rmSync } from 'node:fs';
import { request } from 'node:http';
import { networkInterfaces, tmpdir } from 'node:os';
import { join } from 'node:path';
import WebSocket from 'ws';
import { launchChromium, port } from './chromium.mjs';
import { createGuests } from '../server/guests.js';

const PORT = port(4197, 'SHOWKEY_PORT');
const DIR = mkdtempSync(join(tmpdir(), 'showkey-'));
const KEY_FILE = join(DIR, 'show-key');
const LAN = Object.values(networkInterfaces()).flat()
  .filter((n) => n && n.family === 'IPv4' && !n.internal).map((n) => n.address)[0];

let failed = 0;
let total = 0;
const check = (name, ok, detail = '') => {
  total++;
  if (!ok) failed++;
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

function startServer() {
  // No SHOW_KEY: the server makes its own, the way `npm run show` does, and
  // keeps it in a file this run owns rather than the one beside the server.
  const env = { ...process.env, PORT: String(PORT), OSC_PORT: '0', SHOW_KEY_FILE: KEY_FILE };
  delete env.SHOW_KEY;
  delete env.ARTNET_HOST;
  const proc = spawn(process.execPath, ['server/remote-server.js'], { env, stdio: ['ignore', 'pipe', 'pipe'], detached: true });
  return new Promise((resolve, reject) => {
    const bail = setTimeout(() => reject(new Error('the show server did not start')), 30_000);
    let said = '';
    proc.said = () => said;
    proc.stdout.on('data', (d) => { said += String(d); if (said.includes('Show key')) { clearTimeout(bail); resolve(proc); } });
    proc.stderr.on('data', (d) => { said += String(d); });
    proc.on('exit', (c) => { clearTimeout(bail); reject(new Error(`the show server exited ${c}: ${said.slice(0, 300)}`)); });
  });
}
const stop = (proc) => new Promise((resolve) => {
  if (proc.exitCode !== null) { resolve(); return; }
  proc.once('exit', () => resolve());
  try { process.kill(-proc.pid, 'SIGTERM'); } catch { proc.kill('SIGTERM'); }
});

/** `/remote-info.json`, from `host`, with whatever headers a phone, the tunnel or a rebinding page would send. */
const info = (host, headers = {}) => new Promise((resolve, reject) => {
  const req = request({ host, port: PORT, path: '/remote-info.json', headers }, (res) => {
    let body = '';
    res.on('data', (d) => { body += d; });
    res.on('end', () => { try { resolve(JSON.parse(body)); } catch (e) { reject(e); } });
  });
  req.on('error', reject);
  req.end();
});

/**
 * A socket, opened the way a client would: `{ ws }` once open, `{ refused:
 * status }` when the server answered the upgrade with an HTTP error.
 */
const open = (host, { headers = {}, origin } = {}) => new Promise((resolve) => {
  const ws = new WebSocket(`ws://${host}:${PORT}/remote-ws`, { headers, ...(origin ? { origin } : {}) });
  ws.once('open', () => resolve({ ws }));
  ws.once('unexpected-response', (_req, res) => { resolve({ refused: res.statusCode }); ws.terminate(); });
  ws.once('error', (e) => resolve({ refused: e.message }));
});

/**
 * Say hello and see what the server makes of it within `ms`: `denied` (with
 * its reason), `closed`, or `in` (still open, nothing refused). A display
 * that is let in is sent the phone count, which is kept as `first`.
 */
const hello = (ws, role, key, ms = 800) => new Promise((resolve) => {
  let first = null;
  const done = (r) => { clearTimeout(t); ws.removeAllListeners('message'); resolve({ ...r, first }); };
  const t = setTimeout(() => done({ verdict: ws.readyState === WebSocket.OPEN ? 'in' : 'closed' }), ms);
  ws.on('message', (d) => {
    let m; try { m = JSON.parse(String(d)); } catch { return; }
    if (m.type === 'denied') done({ verdict: 'denied', reason: m.reason, retryMs: m.retryMs });
    else first ??= m;
  });
  ws.once('close', () => done({ verdict: 'closed' }));
  ws.send(JSON.stringify({ type: 'hello', role, key }));
});

/**
 * `n` sockets from `ip` that join as phones, the way a room of them does: four
 * at a time, each saying hello with the key as soon as it opens (the server
 * holds an address to four that have not said hello yet).
 */
const joinMany = async (ip, n, key) => {
  const out = [];
  for (let i = 0; i < n; i += 4) {
    const batch = await Promise.all(Array.from({ length: Math.min(4, n - i) }, () => open('127.0.0.1', { headers: { 'cf-connecting-ip': ip } })));
    for (const s of batch) s.ws?.send(JSON.stringify({ type: 'hello', role: 'controller', key }));
    out.push(...batch);
    await wait(60);
  }
  return out;
};

/** Open a socket as if through the tunnel from `ip`, and say hello. */
const tunnelHello = async (ip, role, key) => {
  const s = await open('127.0.0.1', { headers: { 'cf-connecting-ip': ip } });
  if (!s.ws) return { verdict: `refused ${s.refused}` };
  const r = await hello(s.ws, role, key);
  s.ws.terminate();
  return r;
};

let server = await startServer();
// The phone is opened at this machine's Wi-Fi address, which a session behind
// an outbound proxy would hand to the proxy (it answers 502): the show is on
// this machine, so the browser goes to it directly.
const browser = await launchChromium(chromium, { headless: true, args: ['--no-proxy-server'] });
const errors = [];
try {
  // ── Who is given the key ─────────────────────────────────────────
  const laptop = await info('127.0.0.1');
  const KEY = laptop.key;
  const DISPLAY = laptop.displayKey;
  check('the laptop is given the phone\'s key, eight digits or more', /^\d{8,}$/.test(String(KEY)), `key ${KEY}`);
  check('and a display key of its own, long and not the phone\'s', typeof DISPLAY === 'string' && DISPLAY.length >= 32 && DISPLAY !== KEY,
    `displayKey ${DISPLAY === undefined ? 'absent' : String(DISPLAY).slice(0, 8) + '…'}`);
  if (!LAN) {
    check('a device on the Wi-Fi is given no key', false, 'this machine has no LAN address to ask from, so the case cannot be asked');
  } else {
    const wifi = await info(LAN);
    check('a device on the Wi-Fi is given no key', wifi.key == null && wifi.displayKey == null, `from ${LAN}: key ${wifi.key}, displayKey ${wifi.displayKey}`);
  }
  const tunnel = await info('127.0.0.1', { 'cf-connecting-ip': '203.0.113.1' });
  check('nor a request through the tunnel', tunnel.key == null && tunnel.displayKey == null, `key ${tunnel.key}`);
  const rebound = await info('127.0.0.1', { host: `evil.example:${PORT}` });
  check('nor a page whose name rebinds to this machine', rebound.key == null && rebound.displayKey == null, `key ${rebound.key}`);

  // ── The key, kept ────────────────────────────────────────────────
  const saved = existsSync(KEY_FILE) ? readFileSync(KEY_FILE, 'utf8').trim() : null;
  const mode = existsSync(KEY_FILE) ? statSync(KEY_FILE).mode & 0o777 : null;
  check('the phone\'s key is saved, readable by the owner\'s account alone', saved === String(KEY) && mode !== null && (mode & 0o077) === 0,
    `file ${saved === null ? 'absent' : saved === String(KEY) ? 'holds the key' : 'holds something else'}, mode ${mode?.toString(8)}`);

  // ── Roles ────────────────────────────────────────────────────────
  {
    const asDisplay = await tunnelHello('203.0.113.2', 'display', KEY);
    check('the phone\'s key does not take the display\'s role', asDisplay.verdict === 'denied', asDisplay.verdict);
    const phone = await tunnelHello('203.0.113.3', 'controller', KEY);
    check('it does let a phone in', phone.verdict === 'in', phone.verdict);
    const s = await open('127.0.0.1');
    const display = s.ws ? await hello(s.ws, 'display', DISPLAY) : { verdict: `refused ${s.refused}` };
    s.ws?.terminate();
    check('the display key lets the display in', display.verdict === 'in' && display.first?.type === 'controllers', `${display.verdict}, first ${JSON.stringify(display.first)}`);
  }

  // ── The door ─────────────────────────────────────────────────────
  {
    const foreign = await open('127.0.0.1', { origin: 'http://evil.example' });
    check('a page from another site is turned away at the door', foreign.refused === 403, foreign.ws ? 'opened' : `answered ${foreign.refused}`);
    foreign.ws?.terminate();
    const allowed = [
      ['the laptop\'s page', '127.0.0.1', `http://localhost:${PORT}`],
      ['the iPhone app', '127.0.0.1', 'capacitor://localhost'],
      ...(LAN ? [['a page the show served to a phone', LAN, `http://${LAN}:${PORT}`]] : []),
    ];
    for (const [who, host, origin] of allowed) {
      const s = await open(host, { origin });
      check(`${who} is let through it`, Boolean(s.ws), s.ws ? origin : `answered ${s.refused}`);
      s.ws?.terminate();
    }
    // A phone through the tunnel: cloudflared hands the server the tunnel's
    // own name as Host and the page's Origin is that same name, which is the
    // same-host rule, not the local one. (Whether cloudflared really passes
    // Host through unchanged is for the Mac: PLAN 14m-tunnel.)
    const tunnelled = await open('127.0.0.1', {
      headers: { 'cf-connecting-ip': '203.0.113.30', host: 'show-example.trycloudflare.com' },
      origin: 'https://show-example.trycloudflare.com',
    });
    check('a phone through the tunnel is let through it', Boolean(tunnelled.ws), tunnelled.ws ? 'opened' : `answered ${tunnelled.refused}`);
    tunnelled.ws?.terminate();
  }

  // ── Wrong keys ───────────────────────────────────────────────────
  {
    const ip = '203.0.113.10';
    const tries = [];
    for (let i = 0; i < 3; i++) tries.push((await tunnelHello(ip, 'controller', '00000000')).reason ?? 'none');
    const right = await tunnelHello(ip, 'controller', KEY);
    check('three wrong keys lock the address out, the right key included', tries.join(' ') === 'key key key' && right.verdict === 'denied' && right.reason === 'locked',
      `wrong: ${tries.join(' ')}; then the right key: ${right.verdict}${right.reason ? ` (${right.reason})` : ''}`);
    check('and the phone is told for how long, a few minutes', right.retryMs >= 60_000 && right.retryMs <= 600_000, `retryMs ${right.retryMs}`);
    const other = await tunnelHello('203.0.113.11', 'controller', KEY);
    check('another address is not locked by it', other.verdict === 'in', other.verdict);
    // The laptop's page opened at its Wi-Fi address is a display with no key
    // (the relay gives the display key to localhost alone). It is refused, but
    // it is not a guess, or an old page left open would lock out the room's
    // address, the phones behind the same router with it.
    const keyless = [];
    for (let i = 0; i < 4; i++) keyless.push((await tunnelHello('203.0.113.12', 'display', undefined)).reason ?? 'none');
    const after = await tunnelHello('203.0.113.12', 'controller', KEY);
    check('a display with no key is refused but not counted as a guess', keyless.join(' ') === 'key key key key' && after.verdict === 'in',
      `keyless: ${keyless.join(' ')}; then a phone from the same address: ${after.verdict}${after.reason ? ` (${after.reason})` : ''}`);
    // And a good key does not wipe an address's wrong ones: two wrong, one
    // right (the guest beside a stranger), then one more wrong locks it.
    const shared = '203.0.113.13';
    const two = [await tunnelHello(shared, 'controller', '00000001'), await tunnelHello(shared, 'controller', '00000002')];
    const guest = await tunnelHello(shared, 'controller', KEY);
    const third = await tunnelHello(shared, 'controller', '00000003');
    const next = await tunnelHello(shared, 'controller', KEY);
    check('a phone joining from an address does not hand it three fresh guesses',
      two.every((r) => r.reason === 'key') && guest.verdict === 'in' && third.reason === 'key' && next.reason === 'locked',
      `wrong, wrong: ${two.map((r) => r.reason).join(' ')}; the guest ${guest.verdict}; a third wrong ${third.reason}; then ${next.verdict}${next.reason ? ` (${next.reason})` : ''}`);
    const laptopTries = [];
    for (let i = 0; i < 4; i++) {
      const s = await open('127.0.0.1');
      laptopTries.push((await hello(s.ws, 'display', 'wrong')).reason ?? 'none');
      s.ws.terminate();
    }
    const s = await open('127.0.0.1');
    const back = await hello(s.ws, 'display', DISPLAY);
    s.ws.terminate();
    check('the laptop itself is never locked out', back.verdict === 'in', `wrong: ${laptopTries.join(' ')}; then its own key: ${back.verdict}${back.reason ? ` (${back.reason})` : ''}`);
  }

  // ── How many ─────────────────────────────────────────────────────
  {
    const one = await joinMany('198.51.100.9', 20, KEY);
    const opened = one.filter((s) => s.ws).length;
    check('one address holds sixteen sockets and no more', opened === 16 && one.filter((s) => s.refused === 429).length === 4,
      `${opened} of 20 opened; refusals ${[...new Set(one.filter((s) => !s.ws).map((s) => s.refused))].join(', ')}`);
    one.forEach((s) => s.ws?.terminate());
    await wait(300);
    const many = (await Promise.all(Array.from({ length: 20 }, (_, a) => joinMany(`198.51.101.${a}`, 11, KEY)))).flat();
    const all = many.filter((s) => s.ws).length;
    check('and the server two hundred', all === 200, `${all} of 220 opened from 20 addresses`);
    many.forEach((s) => s.ws?.terminate());
    await wait(300);
    // Sockets that never say hello hold their address's slots for five
    // seconds each; four at once is all an address gets of those, so a few
    // dozen addresses opening nothing else cannot fill the server's two
    // hundred, and the address's own phone still joins beside them.
    const silent = await Promise.all(Array.from({ length: 6 }, () => open('127.0.0.1', { headers: { 'cf-connecting-ip': '198.51.102.1' } })));
    const held = silent.filter((s) => s.ws).length;
    check('an address holds four sockets that have not said hello, and no more', held === 4 && silent.filter((s) => s.refused === 429).length === 2,
      `${held} of 6 opened; refusals ${[...new Set(silent.filter((s) => !s.ws).map((s) => s.refused))].join(', ')}`);
    silent.forEach((s) => s.ws?.terminate());
    await wait(300);
  }

  // ── Guests ───────────────────────────────────────────────────────
  // The guest key (PLAN 14m-guest, server/guests.js). The laptop here is a
  // real display socket that writes down everything it is sent, because the
  // claim is about what reaches the show: a guest's socket is let in, says
  // everything a phone may say, and the display hears the three gestures.
  {
    const heard = [];
    const phoneHeard = [];
    const listen = (ws, into) => ws.on('message', (d) => { try { into.push(JSON.parse(d.toString())); } catch { /* binary */ } });
    const last = (list, type) => list.filter((m) => m.type === type).at(-1);
    const laptop = await open('127.0.0.1');
    listen(laptop.ws, heard);
    laptop.ws.send(JSON.stringify({ type: 'hello', role: 'display', key: DISPLAY }));
    const phone = await open('127.0.0.1', { headers: { 'cf-connecting-ip': '203.0.115.1' } });
    listen(phone.ws, phoneHeard);
    phone.ws.send(JSON.stringify({ type: 'hello', role: 'controller', key: KEY }));
    // A network display is a screen in the room, so what it hears is public.
    const mirror = await open('127.0.0.1', { headers: { 'cf-connecting-ip': '203.0.115.12' } });
    const mirrorHeard = [];
    listen(mirror.ws, mirrorHeard);
    mirror.ws.send(JSON.stringify({ type: 'hello', role: 'mirror', key: KEY }));
    await wait(400);
    /** A guest that stays: its socket, what it hears, and how it was let in or closed. */
    const guestIn = async (ip, key) => {
      const s = await open('127.0.0.1', { headers: { 'cf-connecting-ip': ip } });
      const got = [];
      const g = { ws: s.ws, got, closed: false };
      if (!s.ws) return g;
      s.ws.on('close', () => { g.closed = true; });
      s.ws.on('error', () => {});
      listen(s.ws, got);
      s.ws.send(JSON.stringify({ type: 'hello', role: 'guest', key }));
      // Long enough for its first drop: a guest starts with none in hand.
      await wait(400);
      return g;
    };
    const say = (g, message) => { if (g.ws?.readyState === 1) g.ws.send(JSON.stringify(message)); };
    const gestures = () => heard.filter((m) => m.type === 'guest');

    // Off until somebody at the show turns it on, and asking then is not a guess.
    const early = [];
    for (let i = 0; i < 4; i++) early.push((await tunnelHello('203.0.115.2', 'guest', '12345678')).reason ?? 'let in');
    const beside = await tunnelHello('203.0.115.2', 'controller', KEY);
    check('no guest gets in until guests are turned on, and asking is not a guess at the key',
      early.every((r) => r === 'guests-closed') && beside.verdict === 'in', `${early.join(' ')}; then a phone from the same address: ${beside.verdict}`);

    laptop.ws.send(JSON.stringify({ type: 'guests-set', open: true, level: 1, plate: 1 }));
    await wait(300);
    const gkey = last(heard, 'guests')?.key ?? '';
    check('turning guests on makes a key of their own, told to the laptop and the phone',
      /^\d{8}$/.test(gkey) && gkey !== KEY && last(phoneHeard, 'guests')?.key === gkey, `laptop ${gkey ? `${gkey.length} digits` : 'told nothing'}, phone ${last(phoneHeard, 'guests')?.key === gkey && gkey ? 'the same' : 'not told'}`);
    const roomInfo = LAN ? JSON.stringify(await info(LAN)) : '';
    check('and nobody else is told it', !!gkey && !!roomInfo && !roomInfo.includes(gkey), LAN ? 'not in what the room is told' : 'no LAN address to ask from');

    const asPhone = await tunnelHello('203.0.115.3', 'controller', gkey);
    const asDisplay = await tunnelHello('203.0.115.4', 'display', gkey);
    const asMirror = await tunnelHello('203.0.115.5', 'mirror', gkey);
    const showAsGuest = await tunnelHello('203.0.115.6', 'guest', KEY);
    check('the guest key opens no other role, and the show key is not a guest key',
      !!gkey && [asPhone, asDisplay, asMirror, showAsGuest].every((r) => r.verdict === 'denied' && r.reason === 'key'),
      `phone ${asPhone.verdict}, laptop ${asDisplay.verdict}, network display ${asMirror.verdict}, show key as guest ${showAsGuest.verdict}`);

    // A key this server never made: last night's card, after a restart has
    // forgotten it. Three of those from one address must not shut out the
    // show's own phone standing behind the same router.
    const stale = [];
    for (let i = 0; i < 5; i++) stale.push((await tunnelHello('203.0.115.13', 'guest', gkey === '10000001' ? '10000002' : '10000001')).reason ?? 'let in');
    const host = await tunnelHello('203.0.115.13', 'controller', KEY);
    check("a guest code from another night locks out nobody at its address", stale.every((r) => r === 'key') && host.verdict === 'in',
      `${stale.join(' ')}; then the show's phone from there: ${host.verdict}${host.reason ? ` (${host.reason})` : ''}`);
    // Guessing at it is still slow: past a dozen a minute an address's guests wait.
    const guessed = [];
    for (let i = 0; i < 12; i++) guessed.push((await tunnelHello('203.0.115.13', 'guest', String(20000000 + i))).reason ?? 'let in');
    const right = await tunnelHello('203.0.115.13', 'guest', gkey);
    check('and an address that keeps guessing is told to wait, even with the right code', guessed.at(-1) === 'busy' && right.reason === 'busy',
      `17 wrong: the last ${guessed.at(-1)}; then the right one: ${right.reason ?? right.verdict}`);

    // Everything a phone may say, from a guest's socket, among its gestures.
    const g1 = await guestIn('203.0.115.7', gkey);
    heard.length = 0; phoneHeard.length = 0;
    say(g1, { type: 'drop', x: 0.25, y: 0.75, layer: 4, amount: 0.5, dye: 3, color: '#123456', extra: 'x' });
    const forbidden = [
      { type: 'patch', patch: { viscosity: 0.9 } }, { type: 'preset', id: 'classic' }, { type: 'action', action: 'clear' },
      { type: 'press', x: 0.5, y: 0.5, layer: 0 }, { type: 'pour', x: 0.5, y: 0.5, layer: 0 }, { type: 'tilt', x: 1, y: 1 },
      { type: 'state', state: { presets: [] } }, { type: 'request-state' }, { type: 'resync' }, { type: 'clock-ping', t0: 1 },
      { type: 'guests-set', open: true, level: 1, plate: 4 }, { type: 'guest-plate', id: 1, plate: 4 },
      { type: 'guest', guest: 9, do: 'drop', x: 0.5, y: 0.5, layer: 0, amount: 1 }, { type: 'tv-allow', id: '1' },
      { type: 'hello', role: 'controller', key: KEY },
    ];
    for (const m of forbidden) { say(g1, m); await wait(40); }
    await wait(300);
    const drop = gestures()[0];
    check("a guest's drop reaches the laptop", !!drop && drop.do === 'drop' && drop.x === 0.25 && drop.y === 0.75, drop ? `at ${drop.x}, ${drop.y}` : 'nothing arrived');
    const leaked = heard.filter((m) => m !== drop).map((m) => m.type);
    const leakedPhone = phoneHeard.map((m) => m.type);
    check("a guest's patch is dropped, and everything else a phone may say", !!drop && leaked.length === 0 && leakedPhone.length === 0,
      `${forbidden.length} sent; the laptop heard ${leaked.join(', ') || 'none'}, the phone ${leakedPhone.join(', ') || 'none'}`);
    const toGuest = [...new Set(g1.got.map((m) => m.type))];
    check('and nothing it asks for is answered: a guest is told only who it is', toGuest.length === 1 && toGuest[0] === 'guest-you' && !JSON.stringify(g1.got).includes(gkey),
      `the guest heard ${toGuest.join(', ') || 'nothing'}`);
    laptop.ws.send(JSON.stringify({ type: 'cast', n: 1 }));
    await wait(150);
    check('and a network display, which hears the show, never hears the guest key', mirrorHeard.some((m) => m.type === 'cast') && !JSON.stringify(mirrorHeard).includes(gkey),
      `it heard ${mirrorHeard.map((m) => m.type).join(', ') || 'nothing'}`);
    check('it lands on the plate the show chose, in one of its dyes, not where or what the guest said',
      !!drop && drop.layer === 1 && drop.dye === 3 && drop.color === undefined && drop.extra === undefined, drop ? JSON.stringify(drop) : '');
    const bad = [
      { type: 'drop', x: 'a', y: 0.5 }, { type: 'drop', x: 0.5 }, { type: 'drop', x: null, y: 0.5 }, { type: 'drop', x: 0.5, y: 0.5, dye: '#ff0000' },
      { type: 'blow', x: 7, y: -3, amount: 1e9, dx: 1e9, dy: 'up' },
    ];
    heard.length = 0;
    for (const m of bad) { say(g1, m); await wait(320); }
    await wait(200);
    const tame = gestures();
    const wild = tame.filter((m) => !(m.x >= 0 && m.x <= 1 && m.y >= 0 && m.y <= 1 && m.amount >= 0 && m.amount <= 1
      && (m.dx === undefined || Math.abs(m.dx) <= 1) && (m.dy === undefined || Math.abs(m.dy) <= 1) && (m.dye === undefined || Number.isInteger(m.dye))));
    check('a gesture with no place is dropped, and one off the glass is brought back onto it', tame.length === 2 && wild.length === 0,
      `${tame.length} of ${bad.length} arrived (two have a place), ${wild.length} out of range`);

    // A plate of each performer's own (36f), chosen by the show.
    const g2 = await guestIn('203.0.115.8', gkey);
    const list = last(heard, 'guests')?.list ?? [];
    const second = list.at(-1)?.id;
    phone.ws.send(JSON.stringify({ type: 'guest-plate', id: second, plate: 3 }));
    await wait(250);
    heard.length = 0;
    say(g1, { type: 'finger', x: 0.5, y: 0.5, dx: 0.1, dy: 0 });
    say(g2, { type: 'finger', x: 0.5, y: 0.5, dx: 0.1, dy: 0 });
    await wait(250);
    const plates = gestures().map((m) => m.layer).sort().join(' ');
    check('two guests play a plate each', list.length === 2 && plates === '1 3', `${list.length} listed; fingers on plates ${plates || 'none'}`);

    // The level: how hard every guest's hand lands, and nothing at 0.
    phone.ws.send(JSON.stringify({ type: 'guests-set', level: 0.5 }));
    await wait(1200);
    heard.length = 0;
    say(g1, { type: 'drop', x: 0.5, y: 0.5, amount: 0.8 });
    await wait(250);
    const half = gestures()[0]?.amount;
    phone.ws.send(JSON.stringify({ type: 'guests-set', level: 0 }));
    await wait(1200);
    heard.length = 0;
    say(g1, { type: 'drop', x: 0.5, y: 0.5, amount: 0.8 });
    await wait(250);
    check('the Guests level scales every gesture, and holds them all at 0', Math.abs((half ?? -1) - 0.4) < 1e-6 && gestures().length === 0 && !g1.closed && !!g1.ws,
      `0.8 at half: ${half}; at 0: ${gestures().length} arrived, the guest ${g1.closed ? 'thrown out' : 'still in'}`);
    phone.ws.send(JSON.stringify({ type: 'guests-set', level: 1 }));
    await wait(1200);

    // How fast, each limit alone: together the drops' limit hid a missing
    // stroke limit (the review of this item). Fifty strokes a second is over
    // the twenty it may have and under the sixty that puts it out, and what
    // may arrive is counted from the seconds that really passed.
    const pelt = async (message, n, every) => {
      await wait(1200);
      heard.length = 0;
      const t0 = performance.now();
      for (let i = 0; i < n; i++) { say(g1, message); await wait(every); }
      const secs = (performance.now() - t0) / 1000;
      await wait(200);
      return { n, secs, got: gestures().length };
    };
    const strokes = await pelt({ type: 'finger', x: 0.5, y: 0.5, dx: 0.1 }, 150, 20);
    const drops = await pelt({ type: 'drop', x: 0.5, y: 0.5 }, 30, 100);
    const held = ({ secs, got }, rate) => got <= rate * (secs + 1) + 2 && got >= rate * secs * 0.7;
    check('a guest is held to about twenty strokes a second, and to four drops', held(strokes, 20) && held(drops, 4),
      `${strokes.got} of ${strokes.n} strokes in ${strokes.secs.toFixed(1)} s, ${drops.got} of ${drops.n} drops in ${drops.secs.toFixed(1)} s`);
    for (let i = 0; i < 600; i++) say(g2, { type: 'finger', x: 0.5, y: 0.5 });
    await wait(500);
    check('and one that floods is put out', g2.closed && last(g2.got, 'denied')?.reason === 'busy', g2.closed ? `denied: ${last(g2.got, 'denied')?.reason}` : 'still in after 600 at once');

    // The kill: from the phone, every guest out at once and the key dead.
    const g3 = await guestIn('203.0.115.9', gkey);
    phone.ws.send(JSON.stringify({ type: 'guests-set', open: false }));
    await wait(400);
    const told = last(phoneHeard, 'guests');
    check('the kill puts every guest out and forgets the key', !!g3.ws && g1.closed && g3.closed && told?.open === false && !told?.key && told?.list?.length === 0,
      `guests ${g1.closed && g3.closed ? 'closed' : 'still in'}; key ${told?.key ? 'still shown' : 'gone'}`);
    const after = [];
    for (let i = 0; i < 4; i++) after.push((await tunnelHello('203.0.115.10', 'guest', gkey)).reason ?? 'let in');
    laptop.ws.send(JSON.stringify({ type: 'guests-set', open: true }));
    await wait(250);
    const fresh = last(heard, 'guests')?.key;
    const old = [];
    for (let i = 0; i < 4; i++) old.push((await tunnelHello('203.0.115.10', 'guest', gkey)).reason ?? 'let in');
    const calm = await tunnelHello('203.0.115.10', 'guest', fresh);
    // Forty phones left open after a party all knock with the dead key. If
    // that counted, the thirtieth would shut the door on everybody.
    check('the old key stays dead when guests come back on, and knocking with it locks nobody out',
      after.every((r) => r === 'guests-closed') && old.every((r) => r === 'guests-closed') && !!fresh && fresh !== gkey && calm.verdict === 'in',
      `closed: ${after.join(' ')}; reopened: ${old.join(' ')}; then the new key: ${calm.verdict}`);

    // The performer's phone and a room of guests can come through one router
    // or one tunnel address, and the phone must still find a place.
    const crowd = [];
    for (let i = 0; i < 14; i++) crowd.push(await guestIn('203.0.115.11', fresh));
    const stayed = crowd.filter((g) => g.ws && !g.closed).length;
    const full = crowd.filter((g) => last(g.got, 'denied')?.reason === 'guests-full').length;
    const mine = await tunnelHello('203.0.115.11', 'controller', KEY);
    check("a crowd of guests leaves room at its address for the show's own phone", stayed === 12 && full === 2 && mine.verdict === 'in',
      `${stayed} of 14 guests in, ${full} told it is full; the phone: ${mine.verdict}`);
    crowd.forEach((g) => g.ws?.terminate());
    laptop.ws.send(JSON.stringify({ type: 'guests-set', open: false }));
    await wait(200);
    [laptop, phone, mirror, g1, g2, g3].forEach((s) => s.ws?.terminate());
    await wait(300);
  }

  // A roomful, on a clock of the check's own: forty guests at real pace would
  // be a minute of sockets to learn what the rules say in a millisecond.
  {
    let t = 0;
    const room = (n) => {
      t = 0;
      const guests = createGuests({ now: () => t });
      guests.set({ open: true });
      const people = Array.from({ length: n }, (_, i) => ({ i }));
      people.forEach((p) => guests.admit(p, `10.0.0.${p.i}`));
      t = 1000;
      return { guests, people };
    };
    /** Ten seconds of the first `playing` people stirring at the guest page's own pace: how far the liquid was told each moved, of how far they did. */
    const stir = (n, playing) => {
      const { guests, people } = room(n);
      const moved = people.map(() => 0);
      let landed = 0;
      for (let k = 0; k < 182; k++) {
        t += 55;
        for (const p of people.slice(0, playing)) {
          const out = guests.gesture(p, { type: 'finger', x: 0.5, y: 0.5, dx: 0.01, dy: 0 });
          if (out) { landed++; moved[p.i] += out.dx; }
        }
      }
      return { landed, share: Math.min(...moved.slice(0, playing)) / 1.82 };
    };
    const alone = stir(40, 1);
    check('a guest playing alone in a full room keeps a whole hand', alone.landed >= 175, `${alone.landed} of 182 strokes land with 39 guests standing by`);
    const all = stir(40, 40);
    check('forty playing at once are held to what one plate takes, and nobody loses their path', all.landed <= 120 * 11 && all.share > 0.9,
      `${(all.landed / 10).toFixed(0)} strokes a second in all; the worst-off guest's travel ${(all.share * 100).toFixed(0)}% there`);

    const own = room(3);
    const plateOf = (i) => own.guests.you(own.people[i]).plate;
    own.guests.setPlate({ id: 2, plate: 2 });
    own.guests.setPlate({ id: 3, plate: 0 });
    own.guests.set({ plate: 2 });
    own.guests.set({ plate: 3 });
    check('a guest given a plate keeps it when the common one moves, even through theirs', plateOf(0) === 3 && plateOf(1) === 2 && plateOf(2) === 0,
      `common 0 to 2 to 3: plates ${[0, 1, 2].map(plateOf).join(' ')}, wanted 3 2 0`);

    const { guests, people: [p] } = room(1);
    let rained = 0;
    for (let k = 0; k < 200; k++) {
      guests.drop(p);
      guests.admit(p, '10.0.0.1');
      t += 50;
      if (guests.gesture(p, { type: 'drop', x: 0.5, y: 0.5 })) rained++;
    }
    check('leaving and coming back is no way round the rate', rained <= 42, `${rained} drops in 10 s of rejoining twenty times a second`);
  }

  // ── Big frames, silent sockets ───────────────────────────────────
  {
    const s = await open('127.0.0.1', { headers: { 'cf-connecting-ip': '203.0.113.20' } });
    const code = await new Promise((resolve) => {
      const t = setTimeout(() => resolve('still open after 3 s'), 3000);
      s.ws.once('close', (c) => { clearTimeout(t); resolve(c); });
      s.ws.on('error', () => {});
      s.ws.send('x'.repeat(1024 * 1024));
    });
    check('a 1 MB frame closes its socket as too big', code === 1009, `close ${code}`);
    // Thirty at once, from thirty addresses so the per-address cap is not
    // what stops them: every one must be closed as too big. This replaced a
    // reading of the server's resident memory before and after, which passed
    // on the old server too (it grew 13 MB reading every frame whole and
    // throwing it away) and then read 30 MB on the fixed one, which stops
    // each frame at half a megabyte: resident memory is what the allocator
    // has not handed back yet, not what the frames cost. What bounds the
    // memory is that each socket is cut off at `maxPayload` and that there
    // are at most two hundred of them, and those are what is checked.
    const socks = await Promise.all(Array.from({ length: 30 }, (_, i) => open('127.0.0.1', { headers: { 'cf-connecting-ip': `203.0.114.${i}` } })));
    const codes = await Promise.all(socks.map((k) => new Promise((resolve) => {
      if (!k.ws) { resolve(`refused ${k.refused}`); return; }
      const t = setTimeout(() => resolve('open'), 3000);
      k.ws.once('close', (c) => { clearTimeout(t); resolve(c); });
      k.ws.on('error', () => {});
      k.ws.send(JSON.stringify({ type: 'patch', settings: { pad: 'x'.repeat(1024 * 1024) } }));
    })));
    socks.forEach((k) => k.ws?.terminate());
    const cut = codes.filter((c) => c === 1009).length;
    check('and thirty at once are every one closed as too big', cut === 30,
      `${cut} of 30 closed 1009${cut < 30 ? `; the rest: ${[...new Set(codes.filter((c) => c !== 1009))].join(', ')}` : ''}`);

    const quiet = await open('127.0.0.1', { headers: { 'cf-connecting-ip': '203.0.113.21' } });
    const t0 = Date.now();
    const gone = await new Promise((resolve) => {
      const t = setTimeout(() => resolve(null), 9000);
      quiet.ws.once('close', () => { clearTimeout(t); resolve(Date.now() - t0); });
      quiet.ws.on('error', () => {});
    });
    check('a socket that never says hello is closed at 5 s', gone !== null && gone >= 4500 && gone <= 6500, gone === null ? 'still open at 9 s' : `closed at ${(gone / 1000).toFixed(1)} s`);
  }

  // ── A restart, with a real phone and the real laptop page ───────
  {
    const display = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
    display.on('pageerror', (e) => errors.push(`display: ${e.message}`));
    // The laptop's page with no key in its address: it is given one by the
    // relay, which is how `npm run show`'s printed laptop address works.
    await display.goto(`http://localhost:${PORT}/?debug&look=classic&dpr=0.35`, { waitUntil: 'networkidle' });
    const shown = () => display.evaluate(() => window.chromaglassSettings?.());
    for (let i = 0; i < 40 && !(await shown()); i++) await display.waitForTimeout(250);

    const remote = await (await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })).newPage();
    remote.on('pageerror', (e) => errors.push(`remote: ${e.message}`));
    await remote.goto(`http://${LAN ?? 'localhost'}:${PORT}/?remote=1&key=${KEY}`, { waitUntil: 'networkidle' });
    await remote.getByTestId('draw-controls').tap();
    let up = false;
    for (let i = 0; i < 60 && !up; i++) { up = (await remote.getByTestId('remote-mixer').count()) > 0; if (!up) await remote.waitForTimeout(250); }
    check('a phone on the Wi-Fi joins with the key the laptop shows', up);
    if (up) {
      await remote.getByTestId('remote-mixer').locator('summary').evaluate((el) => el.click());
      const readRows = () => remote.$$eval('[data-testid="remote-mixer-panel"] [data-row]', (els) => els.map((e) => e.getAttribute('data-row')).join(' '));
      // A look changed on the laptop must come out on the phone: that needs
      // the display in, the phone in, and the state relayed between them.
      const reaches = async (order) => {
        await display.evaluate((o) => window.chromaglassSettings({ mixOrder: o }), order);
        const want = order.split(' ').reverse().join(' ');
        for (let i = 0; i < 100; i++) { if ((await readRows()) === want) return true; await remote.waitForTimeout(250); }
        return false;
      };
      check('and a change on the laptop reaches it', await reaches('gel led front lumia film back mark'));
      await stop(server);
      // Down for a few seconds, as a Mac app relaunching its server is: long
      // enough for the laptop's page to find no relay behind its origin at all.
      // Restarted at once, the laptop's first retry (half a second) found the new
      // server and this line passed whether or not the page ever looked again.
      await wait(4000);
      server = await startServer();
      const again = await info('127.0.0.1');
      check('a restart keeps the phone\'s key', again.key === KEY, `${KEY} → ${again.key}`);
      const t0 = Date.now();
      // The look's default order: the mixer keeps some layers in their place
      // (an order with `front` moved down came back with it moved up again),
      // so the order asked for has to be one the mixer keeps as asked.
      const rejoined = await reaches('led gel lumia front back film mark');
      check('and the phone and the laptop find each other again on their own', rejoined,
        rejoined ? `in ${((Date.now() - t0) / 1000).toFixed(1)} s`
          : `the change on the laptop never reached the phone in 25 s (its rows read "${await readRows()}"); the server heard: ${server.said().split('\n').filter((l) => /connected|refused/.test(l)).map((l) => l.trim()).join(', ') || 'no one'}`);
    }
  }

  // ── Everyone's wrong keys ───────────────────────────────────────
  // Last, since it shuts the door on every new phone for a minute. Twelve
  // addresses, three wrong keys each: each address is locked on its own, but
  // a script with a /48 has tens of thousands of them, so past thirty wrong
  // keys in a minute the server takes no key from anyone new. The laptop is
  // the show and is never shut out.
  {
    const wrongs = [];
    for (let a = 0; a < 12; a++) for (let i = 0; i < 3; i++) wrongs.push((await tunnelHello(`192.0.2.${a + 1}`, 'controller', '00000000')).reason ?? 'none');
    const fresh = await tunnelHello('192.0.2.200', 'controller', KEY);
    check('past thirty wrong keys a minute from everyone, a new address with the right key is held off too',
      wrongs.every((r) => r === 'key' || r === 'locked') && fresh.verdict === 'denied' && fresh.reason === 'locked' && fresh.retryMs > 0 && fresh.retryMs <= 60_000,
      `${wrongs.filter((r) => r === 'key').length} wrong keys taken; then a new address: ${fresh.verdict}${fresh.reason ? ` (${fresh.reason}, retry ${Math.round((fresh.retryMs ?? 0) / 1000)} s)` : ''}`);
    const s = await open('127.0.0.1');
    const own = await hello(s.ws, 'display', (await info('127.0.0.1')).displayKey);
    s.ws.terminate();
    check('and the laptop is not', own.verdict === 'in', `${own.verdict}${own.reason ? ` (${own.reason})` : ''}`);
  }
} catch (e) {
  check('the run finished', false, e.message);
} finally {
  check('no page threw', errors.length === 0, errors.slice(0, 3).join('; '));
  await browser.close();
  await stop(server);
  rmSync(DIR, { recursive: true, force: true });
}

console.log(`\n${total - failed}/${total} checks passed`);
process.exit(failed ? 1 : 0);

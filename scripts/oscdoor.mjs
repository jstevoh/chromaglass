#!/usr/bin/env node
/**
 * `npm run oscdoor`: who the show server describes its OSC addresses to
 * (OSCQuery, `server/oscquery.js`; PLAN 63-rev-oscdoor).
 *
 * What was found. A review of a week's merges read the OSCQuery answer in
 * `server/remote-server.js` and found it given to every caller, with a header
 * that lets any web page read it. Run on main (2027-01-02): a bare
 * `GET /?HOST_INFO` came back 200 with `Access-Control-Allow-Origin: *`, the
 * machine's name and its address on the network; the same request carrying the
 * tunnel's forwarding header, a foreign `Host` and a foreign `Origin` came
 * back the same, while `/remote-info.json` beside it withholds that name from
 * the same caller; and it answered with OSC In off, and on a free copy, where
 * the OSC socket hears nobody.
 *
 * What is held. The description is answered where the OSC door itself listens
 * and to nobody else, so the programs it is for (VDMX, vvvv, TouchDesigner,
 * Chataigne, a desk's own software) still find the show and nothing else does:
 *
 *   the rule    `oscQueryAnswers` put to every kind of caller, in node
 *   Pro, open   a Pro show with OSC In open to the network: a program on this
 *               machine is answered at each address the standard names, with
 *               the port OSC really listens on and no cross-origin header;
 *               what the tunnel carried, a foreign Host and a foreign Origin
 *               are turned away and told nothing about the machine; a caller
 *               at the network address is answered exactly when the OSC socket
 *               would hear a packet from it
 *   Pro, local  OSC In on this machine only: this machine is answered, the
 *               network address is not
 *   OSC off     nobody is answered
 *   free        a copy without Pro, its OSC socket open: nobody is answered
 *   the door    on each of the four, an OSC message sent to the socket from
 *               this machine reaches the show's page exactly where the
 *               description was answered: the two doors are one
 *   the rest    the app's page and `/remote-info.json` answer as they did,
 *               for the tunnel's callers too: only the description moved
 *
 * Four real servers, each with its own build folder and licence file in a
 * temporary folder; node only, about five seconds.
 */
import { spawn } from 'node:child_process';
import { createSocket } from 'node:dgram';
import { request } from 'node:http';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { hostname, tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import WebSocket from 'ws';
import { signLicenseKey } from '../server/license-key.js';
import { oscQueryAnswers } from '../server/oscquery.js';
import { port } from './ports.mjs';

const root = resolve(process.env.INIT_CWD ?? process.cwd());
const PORTS = [port(5351, 'OSCDOOR_PORT'), port(5352, 'OSCDOOR_PORT_B'), port(5353, 'OSCDOOR_PORT_C'), port(5354, 'OSCDOOR_PORT_D')];

let failed = 0, total = 0;
const check = (name, ok, detail = '') => {
  total++;
  if (!ok) failed++;
  console.log(`${ok ? ' ok ' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ── The rule ───────────────────────────────────────────────────────────
// Each row is one kind of caller and whether it is answered. The rows that
// say yes are the desks; every row that says no differs from a yes in one
// thing, so a rule that dropped a test would turn exactly that row.
{
  const desk = { door: 'network', loopback: false, near: true, forwarded: false, host: '192.168.1.20:3000', origin: undefined, names: ['studio-mac.lan', 'studio-mac'] };
  const rows = [
    ['a desk on the network, by address', desk, true],
    ['a desk on the network, by the Bonjour name', { ...desk, host: 'Studio-Mac.local:3000' }, true],
    ['by the machine\'s own name', { ...desk, host: 'studio-mac.lan:3000' }, true],
    ['by its short name', { ...desk, host: 'studio-mac' }, true],
    ['by an IPv6 address', { ...desk, host: '[fe80::1c2d]:3000' }, true],
    ['a program on this machine', { ...desk, loopback: true, near: true, host: 'localhost:3000' }, true],
    ['on this machine, the door local', { ...desk, door: 'local', loopback: true, host: '127.0.0.1:3000' }, true],
    ['the show\'s own page asking', { ...desk, origin: 'http://192.168.1.20:3000' }, true],
    ['the door off', { ...desk, door: 'off' }, false],
    ['the door off, on this machine', { ...desk, door: 'off', loopback: true }, false],
    ['a door that is not one', { ...desk, door: 'udp 0.0.0.0:9000' }, false],
    ['the network, the door local', { ...desk, door: 'local' }, false],
    ['a caller from outside the network', { ...desk, near: false }, false],
    ['carried by the tunnel', { ...desk, loopback: true, forwarded: true }, false],
    ['a Host that is not this machine', { ...desk, host: 'show.elsewhere.example:3000' }, false],
    ['a Host that only starts like it', { ...desk, host: 'studio-mac.elsewhere.example' }, false],
    ['a Host that only ends like a local one', { ...desk, host: 'elsewhere.localx' }, false],
    ['a page at another address', { ...desk, origin: 'https://elsewhere.example' }, false],
    ['a page with no address', { ...desk, origin: 'null' }, false],
    ['a page at another port here', { ...desk, origin: 'http://192.168.1.20:8080' }, false],
    ['nothing said at all', undefined, false],
  ];
  const wrong = rows.filter(([, who, want]) => oscQueryAnswers(who) !== want).map(([name]) => name);
  check('the rule: the desks are answered and each stranger is not', wrong.length === 0, wrong.length ? `wrong for: ${wrong.join('; ')}` : `${rows.filter((r) => r[2]).length} answered, ${rows.filter((r) => !r[2]).length} turned away, of ${rows.length}`);
}

// ── The servers ────────────────────────────────────────────────────────
const temp = mkdtempSync(join(tmpdir(), 'cg-oscdoor-'));
const distDir = join(temp, 'dist');
mkdirSync(distDir);
writeFileSync(join(distDir, 'index.html'), '<!doctype html><title>oscdoor</title>');
const pair = await crypto.subtle.generateKey({ name: 'Ed25519' }, true, ['sign', 'verify']);
const proKey = await signLicenseKey({ tier: 'pro', email: 'oscdoor@example.com', id: 'lic-oscdoor-check' }, await crypto.subtle.exportKey('jwk', pair.privateKey));
const publicKey = JSON.stringify(await crypto.subtle.exportKey('jwk', pair.publicKey));

const freeUdpPort = async () => {
  const s = createSocket('udp4');
  await new Promise((r) => s.bind(0, '127.0.0.1', r));
  const p = s.address().port;
  await new Promise((r) => s.close(r));
  return p;
};

const running = new Set();
async function start(at, name, extra) {
  const dir = join(temp, name);
  mkdirSync(dir);
  const env = {
    ...process.env, PORT: String(at), HTTPS_PORT: '0', REMOTE_DIST: distDir, SHOW_KEY_FILE: join(dir, 'show-key'),
    CHROMAGLASS_LICENSE_FILE: join(dir, 'license.json'), LICENSE_PUBLIC_KEY: publicKey, CHROMAGLASS_BONJOUR: '0', OSC_OUT: '', ...extra,
  };
  delete env.CHROMAGLASS_ENFORCE_TIERS;
  delete env.CHROMAGLASS_LICENSE_KEY;
  delete env.OSC_BIND;
  Object.assign(env, extra);
  const proc = spawn(process.execPath, [join(root, 'server/remote-server.js')], { env, stdio: ['ignore', 'pipe', 'pipe'] });
  running.add(proc);
  let log = '', info = null;
  proc.stdout.on('data', (d) => { log += d; });
  proc.stderr.on('data', (d) => { log += d; });
  for (let end = Date.now() + 15_000; Date.now() < end && !info && proc.exitCode === null;) {
    try { const r = await fetch(`http://127.0.0.1:${at}/remote-info.json`); if (r.ok) info = await r.json(); } catch { /* not yet */ }
    if (!info) await sleep(100);
  }
  if (!info) throw new Error(`the ${name} show server did not start on ${at}: ${log.slice(-400)}`);
  return { at, info, log: () => log };
}
const finish = (code) => {
  for (const p of running) { try { p.kill('SIGTERM'); } catch { /* gone */ } }
  rmSync(temp, { recursive: true, force: true });
  process.exit(code);
};

/**
 * One GET as a program sends it, not as a browser does: node's `fetch` will
 * not set `Host`, and Host is one of the things the rule reads. `to` is the
 * address the socket opens, which is where the server sees the caller from.
 */
const get = (at, path, { to = '127.0.0.1', headers = {} } = {}) => new Promise((done) => {
  const req = request({ host: to, port: at, path, method: 'GET', headers: { Host: `${to}:${at}`, ...headers }, timeout: 5000 }, (res) => {
    let text = '';
    res.setEncoding('utf8');
    res.on('data', (d) => { text += d; });
    res.on('end', () => { let body = null; try { body = JSON.parse(text); } catch { /* not JSON */ } done({ status: res.statusCode, headers: res.headers, text, body }); });
  });
  req.on('timeout', () => req.destroy(new Error('timed out')));
  req.on('error', (e) => done({ status: 0, headers: {}, text: String(e.message), body: null }));
  req.end();
});
/**
 * Whether the OSC socket itself hears this machine: one message to its port,
 * and the show's page (a socket in the display's role) either gets the patch
 * it becomes or does not. This is the door the description is said to follow,
 * asked directly, so "answered" below is never compared with a guess.
 */
async function hears(server, oscPort, to = '127.0.0.1') {
  const ws = new WebSocket(`ws://127.0.0.1:${server.at}/remote-ws`);
  const got = [];
  await new Promise((res, rej) => { ws.once('open', res); ws.once('error', rej); });
  ws.on('message', (raw) => { try { got.push(JSON.parse(String(raw))); } catch { /* not ours */ } });
  ws.send(JSON.stringify({ type: 'hello', role: 'display', key: server.info.displayKey }));
  await sleep(200);
  const pad4 = (b) => Buffer.concat([b, Buffer.alloc((4 - (b.length % 4)) % 4)]);
  const str = (t) => pad4(Buffer.concat([Buffer.from(t, 'utf8'), Buffer.alloc(1)]));
  const value = Buffer.alloc(4);
  value.writeFloatBE(0.25);
  const udp = createSocket('udp4');
  const heard = () => got.some((m) => m.type === 'patch' && m.settings && 'oscdoorMark' in m.settings);
  for (let i = 0; i < 12 && !heard(); i++) {
    await new Promise((r) => udp.send(Buffer.concat([str('/chromaglass/setting/oscdoorMark'), str(',f'), value]), oscPort, to, () => r()));
    await sleep(100);
  }
  udp.close();
  ws.close();
  return heard();
}
/**
 * Whether anything holds the UDP port: a second socket asking for it alone is
 * refused while the server's is there. It is what tells a free copy that hears
 * nobody (its socket open, its packets dropped) from one that never listened.
 */
const held = (oscPort) => new Promise((done) => {
  const s = createSocket('udp4');
  s.once('error', (e) => { try { s.close(); } catch { /* never opened */ } done(e.code === 'EADDRINUSE'); });
  s.bind(oscPort, '127.0.0.1', () => s.close(() => done(false)));
});
const said = (r) => `${r.status}${r.headers['access-control-allow-origin'] ? `, cross-origin header "${r.headers['access-control-allow-origin']}"` : ''}`;

try {
  const oscOpen = await freeUdpPort(), oscLocal = await freeUdpPort(), oscOff = await freeUdpPort(), oscFree = await freeUdpPort();
  const [open, local, off, free] = await Promise.all([
    start(PORTS[0], 'open', { CHROMAGLASS_LICENSE_KEY: proKey, OSC_PORT: String(oscOpen), OSC_BIND: '0.0.0.0' }),
    start(PORTS[1], 'local', { CHROMAGLASS_LICENSE_KEY: proKey, OSC_PORT: String(oscLocal), OSC_BIND: '127.0.0.1' }),
    start(PORTS[2], 'off', { CHROMAGLASS_LICENSE_KEY: proKey, OSC_PORT: '0', CHROMAGLASS_OSC_PORT: String(oscOff) }),
    start(PORTS[3], 'free', { CHROMAGLASS_ENFORCE_TIERS: '1', OSC_PORT: String(oscFree), OSC_BIND: '0.0.0.0' }),
  ]);
  const lan = open.info.hosts?.[0] ?? null;
  const machine = hostname();
  // What a refusal must not carry: the machine's name or its address, in the body or a header.
  // As a whole word: a machine called Mac is not named by the word "machine".
  const word = (w) => new RegExp(`(^|[^a-z0-9])${String(w).toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}($|[^a-z0-9])`);
  const tells = (r) => [machine, machine.split('.')[0], lan].filter((w) => w && w.length > 1).filter((w) => word(w).test(`${r.text} ${JSON.stringify(r.headers)}`.toLowerCase()));
  const shut = (r) => r.status === 403 && !r.headers['access-control-allow-origin'] && r.body?.NAME === undefined && r.body?.OSC_IP === undefined && tells(r).length === 0;

  // ── Pro, OSC In open to the network ──────────────────────────────────
  {
    const at = open.at;
    const info = await get(at, '/?HOST_INFO');
    check('Pro, open: a program on this machine gets the host\'s description, with the port OSC listens on', info.status === 200 && typeof info.body?.NAME === 'string' && info.body.NAME.length > 0 && info.body?.OSC_PORT === oscOpen && info.body?.OSC_TRANSPORT === 'UDP',
      `${said(info)}, OSC_PORT ${info.body?.OSC_PORT} of ${oscOpen}, ${info.body?.OSC_TRANSPORT}`);
    const tree = await get(at, '/oscquery');
    const node = await get(at, '/oscquery/chromaglass/setting/dimmer');
    const range = await get(at, '/oscquery/chromaglass/setting/dimmer?RANGE');
    const none = await get(at, '/oscquery/chromaglass/no-such-place');
    check('Pro, open: and the address space, a node of it, one attribute, and a plain 404 for a place that is not there',
      tree.status === 200 && !!tree.body?.CONTENTS?.chromaglass && node.status === 200 && node.body?.FULL_PATH === '/chromaglass/setting/dimmer' && range.status === 200 && Array.isArray(range.body?.RANGE) && none.status === 404,
      `tree ${tree.status}, node ${node.status} ${node.body?.FULL_PATH}, RANGE ${range.status}, unknown ${none.status}`);
    const answers = [info, tree, node, range, none];
    check('Pro, open: no answer carries a cross-origin header', answers.every((r) => !r.headers['access-control-allow-origin']), answers.map(said).join(' | '));
    const byName = await get(at, '/?HOST_INFO', { headers: { Host: `localhost:${at}` } });
    const byLocal = await get(at, '/?HOST_INFO', { headers: { Host: `${machine.split('.')[0]}.local:${at}` } });
    const byOwn = await get(at, '/?HOST_INFO', { headers: { Host: machine } });
    // The short name is neither an address nor a `.local` one, so only the server's own list of its names lets it in.
    const byShort = await get(at, '/?HOST_INFO', { headers: { Host: `${machine.split('.')[0]}:${at}` } });
    check('Pro, open: asked for by localhost, by the Bonjour name, by the machine\'s own name and by its short name alike', byName.status === 200 && byLocal.status === 200 && byOwn.status === 200 && byShort.status === 200, `${byName.status}, ${byLocal.status}, ${byOwn.status}, ${byShort.status}`);

    const tunnel = await get(at, '/?HOST_INFO', { headers: { 'cf-connecting-ip': '203.0.113.9' } });
    const proxy = await get(at, '/oscquery/chromaglass/setting/dimmer', { headers: { 'x-forwarded-for': '203.0.113.9' } });
    check('Pro, open: what the tunnel or a proxy carried in is turned away, and told nothing about this machine', shut(tunnel) && shut(proxy), `${said(tunnel)}, ${said(proxy)}${tells(tunnel).length + tells(proxy).length ? `, names ${[...tells(tunnel), ...tells(proxy)].join(', ')}` : ''}`);
    const elsewhere = await get(at, '/?HOST_INFO', { headers: { Host: 'show.elsewhere.example' } });
    check('Pro, open: so is a request addressed to a name that is not this machine\'s', shut(elsewhere), said(elsewhere));
    const page = await get(at, '/?HOST_INFO', { headers: { Origin: 'https://elsewhere.example' } });
    const noPlace = await get(at, '/oscquery', { headers: { Origin: 'null' } });
    const ownPage = await get(at, '/?HOST_INFO', { headers: { Origin: `http://127.0.0.1:${at}` } });
    check('Pro, open: and a web page at another address, or at none; the show\'s own page is answered', shut(page) && shut(noPlace) && ownPage.status === 200, `${said(page)}, ${said(noPlace)}, own ${said(ownPage)}`);

    // From the network address the socket is asked, not a list of ranges: a
    // message sent from there is heard or it is not, and the description is
    // told to the same caller or it is not. Which way it goes depends on the
    // machine (a private address is heard, any other is not), so one machine
    // holds one direction of it and the rule's rows above hold both.
    if (lan) {
      const heard = await hears(open, oscOpen, lan);
      const far = await get(at, '/?HOST_INFO', { to: lan });
      check('Pro, open: a caller at the network address is answered exactly when the OSC socket hears a message from there', (far.status === 200) === heard && (heard || shut(far)), `from ${lan}: OSC ${heard ? 'heard' : 'not heard'}, description ${far.status}`);
    } else {
      console.log(' --   Pro, open: this machine has no network address, so the caller on the network is the rule\'s rows alone');
    }
  }

  // ── Pro, OSC In on this machine only ─────────────────────────────────
  {
    const here = await get(local.at, '/?HOST_INFO');
    check('Pro, local: this machine is answered', here.status === 200 && here.body?.OSC_PORT === oscLocal && !here.headers['access-control-allow-origin'], `${said(here)}, OSC_PORT ${here.body?.OSC_PORT}`);
    if (lan) {
      const heard = await hears(local, oscLocal, lan);
      const far = await get(local.at, '/?HOST_INFO', { to: lan });
      check('Pro, local: the network address is not, as its OSC message is not heard', shut(far) && heard === false, `from ${lan}: OSC ${heard ? 'heard' : 'not heard'}, description ${said(far)}`);
    } else {
      console.log(' --   Pro, local: no network address here either');
    }
  }

  // ── OSC In off, and a free copy ──────────────────────────────────────
  {
    const a = await get(off.at, '/?HOST_INFO');
    const b = await get(off.at, '/oscquery/chromaglass/setting/dimmer');
    check('OSC off: nobody is answered, this machine included', shut(a) && shut(b), `${said(a)}, ${said(b)}`);
    const c = await get(free.at, '/?HOST_INFO');
    const d = await get(free.at, '/oscquery');
    check('free: a copy without Pro is not described, its OSC socket open or not', shut(c) && shut(d), `${said(c)}, ${said(d)}`);
  }

  // ── The two doors are one ────────────────────────────────────────────
  // The claim in one line per server: a program on this machine is told the
  // addresses exactly where a message from it would be heard. The four differ
  // in what the socket does (open, local, shut, open but deaf to a free copy),
  // and the first two against the last two are what keeps either column from
  // being all one answer. Every one of the four is sent a real message, the
  // shut one at the port it would open on; and the free copy's socket is
  // shown to be there, so "not heard" is the tier and not a socket that
  // never opened.
  {
    const rows = [];
    for (const [name, s, oscPort] of [['Pro, open', open, oscOpen], ['Pro, local', local, oscLocal], ['OSC off', off, oscOff], ['free', free, oscFree]]) {
      const socket = await held(oscPort);
      const heard = await hears(s, oscPort);
      const told = (await get(s.at, '/?HOST_INFO')).status === 200;
      rows.push({ name, socket, heard, told });
    }
    const want = { 'Pro, open': [true, true], 'Pro, local': [true, true], 'OSC off': [false, false], free: [true, false] };
    check('the door: the description is answered exactly where an OSC message from the same place is heard', rows.every((r) => r.heard === r.told && r.socket === want[r.name][0] && r.heard === want[r.name][1]),
      rows.map((r) => `${r.name}: socket ${r.socket ? 'open' : 'shut'}, ${r.heard ? 'heard' : 'not heard'}, ${r.told ? 'told' : 'not told'}`).join(' | '));
  }

  // ── The rest answers as it did ───────────────────────────────────────
  {
    const carried = { 'cf-connecting-ip': '203.0.113.9' };
    const pages = [];
    for (const s of [open, off]) {
      const home = await get(s.at, '/', { headers: carried });
      const relay = await get(s.at, '/remote-info.json', { headers: carried });
      pages.push(home.status === 200 && /oscdoor/.test(home.text) && relay.status === 200 && relay.body?.chromaglass === 'relay' && relay.body?.name === null);
    }
    check('the rest: the app\'s page and the relay\'s own answer reach the tunnel\'s callers as before, OSC on or off', pages.every(Boolean), `${pages.filter(Boolean).length} of ${pages.length} servers`);
  }
} catch (err) {
  check('the check ran to its end', false, String(err?.message ?? err).slice(0, 400));
}

console.log(`\n${total - failed}/${total} passed`);
finish(failed ? 1 : 0);

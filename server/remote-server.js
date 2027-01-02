#!/usr/bin/env node
/**
 * Local show server: serves the built app on the LAN and relays control
 * messages between the laptop (display) and any phones (controllers).
 *
 *   npm run build && npm run remote
 *
 * Then open the printed URL on the laptop, and the /?remote=1 URL on the
 * phone. Both must be on the same network.
 *
 * Why local rather than a cloud relay: a control surface wants its slider to
 * move the visuals immediately, and a LAN round-trip is a couple of
 * milliseconds against a hundred or more through a datacentre. It also means
 * the show keeps working when the internet doesn't. The tradeoff is that this
 * serves the app over plain http on the LAN — a page loaded from
 * https://chromaglass.web.app cannot open a ws:// socket to your laptop
 * (mixed content), so for remote control you run the show from here.
 */

import { createServer } from 'node:http';
import { createServer as createTlsServer } from 'node:https';
import { execFileSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { createHash, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import { extname, join, normalize, resolve } from 'node:path';
import { hostname } from 'node:os';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { createSocket } from 'node:dgram';
import { startLink } from './abletonLink.js';
import { encodeBundle, encodeOsc, feedMessages, makeOscLine, oscHandAt, oscLeadOf, oscOutTarget, oscToMessage, parseOscInMap, readOsc } from './osc.js';
import { oscQueryAnswers, oscQueryRespond } from './oscquery.js';
import { startDawBridge } from './dawBridge.js';
import { artnetConfig, artnetInPort, artnetInUniverse, createLightsOut, decodeArtDmx, parseInMap, patchFromUniverse } from './artnet.js';
import { releaseOnSignals } from './lightsRelease.js';
import { ACCOUNT_SHOWS_PATH, createAccountShowsHandler } from './account-shows.js';
import { createServerLicenseManager, LICENSE_ACTIVATE_PATH, LICENSE_DEACTIVATE_PATH, LICENSE_INFO_PATH } from './server-license.js';
import { createSignInHandoff, SIGNIN_HANDOFF_PATH } from './signin-handoff.js';
import { LOOPBACK, isLaptop } from './laptop.js';
import { DEVICES_MAX, LINK_VERSION, createDevices, deniedMessage, readHello } from './devices.js';
import { DEVICE_PACE, GADGET_LINGER_MS, createDeviceGuard } from './deviceGuard.js';
import { createDeviceFeed } from './deviceFeed.js';
import { addonHeaders, createAddons } from './addons.js';
import { ipv6Caller, lanAddresses, nearbyIpv6, watchLocalName } from './ownAddresses.js';
import { createAssistantGuard, readAssistantMode } from './assistant.js';
import { assistantLicensed, assistantRefusal, effectiveAssistantMode, writeAssistantSwitch } from './assistantLicence.js';
import { serveMusicFile } from './assistantMusic.js';
import { sendFile } from './sendFile.js';
import { updatesCall } from './assistantUpdates.js';
import { OSC_IN_BINDS, RELAY_OUTPUTS, oscInMode, outputsCall } from './assistantOutputs.js';
import { createTvPairing, TV_KEY } from './tv-pairing.js';
import { createTvRemote } from './tv-remote.js';
import { createGuests, GUEST_FRAME_MAX } from './guests.js';
import { OSCQUERY_SERVICE_TYPE, advertise, instanceLabel } from './bonjour.js';

const HERE = fileURLToPath(new URL('.', import.meta.url));
const DIST = resolve(process.env.REMOTE_DIST ?? join(HERE, '..', 'dist'));
const PORT = Number(process.env.PORT ?? 3000);
// The show key: a phone or a network display must present it to join. It
// matters once the server is reachable beyond the room (through a tunnel,
// across buildings) where anyone with the address could otherwise drive the
// show, and it matters on a venue's Wi-Fi, which is a room full of strangers.
//
// It used to be four digits, new at every launch: ten thousand guesses, with
// nothing to stop a script making all of them in a few seconds (PLAN 14m). Now
// it is eight, so a guess is one in ninety million, and three wrong ones lock
// that address out for five minutes (`wrongKey` below). An address is not a
// person, though: one IPv6 customer is handed a /48, sixty-five thousand of the
// /64s counted below as one address each, so the lock is backed by a budget for
// the whole server, thirty wrong keys a minute from everyone but the laptop
// (`WRONG_BUDGET`). Past that the server takes no keys from anyone new for a
// minute, so a script with any number of addresses makes about twenty thousand
// guesses a day and needs years to find the key. It is also kept, in
// `server/.show-key` (readable by the owner's account alone, and ignored by
// git), because a key that changes at
// every launch means every phone at the gig has to be re-scanned after a
// restart in the middle of a set. SHOW_KEY in the environment still wins, for
// a key the owner chooses; SHOW_KEY_FILE moves the file (the `showkey` check
// keeps its own). If the file cannot be written the key lasts this launch.
const KEY_FILE = process.env.SHOW_KEY_FILE ?? join(HERE, '.show-key');
const keptKey = () => {
  try {
    const k = readFileSync(KEY_FILE, 'utf8').trim();
    // A shorter key from an older build is exactly what this replaces.
    return /^\d{8,}$/.test(k) ? k : null;
  } catch { return null; }
};
const newKey = () => {
  const k = String(randomInt(10_000_000, 100_000_000));
  try {
    writeFileSync(KEY_FILE, `${k}\n`, { mode: 0o600 });
    // `mode` only applies when the file is created; one left by an older
    // build keeps whatever it had, so it is set again.
    chmodSync(KEY_FILE, 0o600);
  } catch { /* read-only checkout: the key is for this launch only */ }
  return k;
};
const SHOW_KEY = String(process.env.SHOW_KEY ?? keptKey() ?? newKey());
// The display's key. The display is the one role that can do anything with a
// phone's say-so (it is what phones talk to), so a phone's key must not open
// it: a guest with the show key could otherwise sign in as the display and be
// sent every phone's touches, or answer them. It is given only to the laptop
// itself (`isLaptop`), is long because nobody ever types it, and is new at
// every launch because nothing outside this machine ever holds it: the laptop's
// page asks for it again when a restart turns its old one away.
const DISPLAY_KEY = randomBytes(16).toString('hex');
const digest = (s) => createHash('sha256').update(String(s)).digest();
/** Compared by digest so the time taken says nothing about how much of a guess was right. */
const keyIs = (given, key) => timingSafeEqual(digest(given ?? ''), digest(key));

// `LOOPBACK` and `isLaptop`, the laptop itself: server/laptop.js.
/**
 * Who a request is, for counting wrong keys and sockets. Through the tunnel
 * every request arrives from loopback and the caller is in cf-connecting-ip
 * (or x-forwarded-for, behind another proxy); those headers are believed only
 * from loopback, where nothing but our own tunnel can be. Anyone else could
 * write them to pose as a fresh address at every guess. An IPv6 caller can
 * hold a whole /64, so it is counted by its /64, unless it is on this very link
 * or network and asked straight (`ipv6Caller`, server/ownAddresses.js).
 */
const clientAddress = (req) => {
  const direct = req.socket.remoteAddress ?? '';
  const forwarded = LOOPBACK.test(direct)
    ? req.headers['cf-connecting-ip'] ?? String(req.headers['x-forwarded-for'] ?? '').split(',')[0]
    : '';
  const a = String(forwarded || direct).trim().replace(/^::ffff:/, '').replace(/%.*$/, '').toLowerCase();
  return a.includes(':') ? ipv6Caller(a, !forwarded && nearbyIpv6(a)) : a;
};
const WS_PATH = '/remote-ws';
/**
 * OSC: Resolume, TouchDesigner, Max, Ableton (via Connection Kit) and the
 * phone OSC apps all speak it over UDP. Messages arrive here and drive the
 * display like a phone would; see oscToMessage for the address space.
 * OSC_PORT=0 turns it off. UDP has no show key, so anyone on the same network
 * who can send a packet drives the show (the security audit of 2026-10-28,
 * finding 4): the terminal server keeps hearing the LAN, as it always has, and
 * OSC_BIND=127.0.0.1 narrows it to this machine. The Mac app starts with it
 * off and turns it on from its Show menu, on this Mac or on the network, by
 * `setOsc` below (desktop/main.js).
 */
const OSC_PORT = Number(process.env.OSC_PORT ?? 9000);
const OSC_BIND = process.env.OSC_BIND ?? '0.0.0.0';
const OSC_IN = parseOscInMap(process.env.OSC_IN);
const DAW_BRIDGE_PORT = Number(process.env.DAW_BRIDGE_PORT ?? 9024);
const INFO_PATH = '/remote-info.json';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.map': 'application/json; charset=utf-8',
  // The films a TV plays while the show is off (PLAN 12-tv), and a video
  // served to the assistant's film or pour: a TV's WebView is stricter about a video sent as
  // octet-stream than a desktop browser, which sniffs it.
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  // The music shelf. Sent as octet-stream until 54r-1n-s6.
  '.mp3': 'audio/mpeg',
};

if (!existsSync(DIST)) {
  console.error(`No build found at ${DIST}\nRun "npm run build" first.`);
  process.exit(1);
}

// The addresses and the name a phone or a wired iPad reaches this machine by:
// server/ownAddresses.js, with why a name and not a number over a cable.
const localName = watchLocalName();

const handleAccountShows = createAccountShowsHandler();
const licenseManager = createServerLicenseManager();
// The Mac app's Google or Apple sign-in, carried from the browser to its window (PLAN.md 23.17f).
const signInHandoff = createSignInHandoff();

/*
  OSC and Art-Net are Pro (PLAN.md §23's table, the Pro page, the Settings
  tiles), and until PLAN.md 34a-7a nothing here asked: a Home key, or no key
  at all in the Mac app, drove the show over OSC and fed a lighting rig. The
  gate is here rather than in the Mac app's menu because this is where the
  packets arrive and leave, so a Home key that sets OSC_PORT or ARTNET_HOST by
  hand meets it too, and the menu cannot drift from it.

  The tier is the page's own rule (`getEffectiveTier` in src/lib/tierGates.ts):
  a verified key gives its tier; with no key, an enforced launch (the packed
  Mac app, `CHROMAGLASS_REQUIRE_SIGNIN` or `CHROMAGLASS_ENFORCE_TIERS`) is free,
  and a bare `npm run show` on a developer's machine is Pro, as every local
  build of the page is, so working on the server and its checks needs no key.

  It is asked per packet, against a copy kept fresh: `currentStatus` reads the
  licence file and verifies the key's signature, which is too much for every
  OSC message at a controller's rate and too slow for the Art-Net tick. The
  copy is renewed as soon as this server files or removes a key, and every two
  seconds besides, because the Mac app's main process files keys through its
  own manager on the same file (desktop/main.js). Until the first answer
  arrives nothing passes: a refusal for a few milliseconds at start is cheaper
  than a free launch that drives the rig before its tier is known.
*/
let showTier = null;
// The assistant's mode put right as soon as a new tier is read (PLAN 44l-1),
// not at the switch's next second: set below, beside the switch's watch.
let onTierRead = () => {};
const refreshTier = async () => {
  const prevTier = showTier;
  try {
    const s = await licenseManager.currentStatus();
    showTier = s.valid ? s.tier : s.enforced ? 'free' : 'pro';
  } catch { /* keep the last answer */ }
  // A key taken out, or a Pro key swapped for a Home one, closes Link as it
  // closes OSC and Art-Net: the session is left, not kept on (13.5-link-gate).
  if (link && !proLinks()) setLink(false);
  dawBridge?.onTierChange();
  if (showTier !== prevTier) lightsOut?.onTierChange();
  onTierRead();
  return showTier;
};
const proLinks = () => showTier === 'pro';
const homeLinks = () => showTier === 'home' || showTier === 'pro';
/** For the Mac app's menu and Show Server Details: the tier the server last read, and whether OSC and Art-Net are open to it. */
export const linkTier = () => ({ tier: showTier, pro: proLinks() });
let tierRead = false;
const firstTier = licenseManager.initFromEnv().then(refreshTier).finally(() => { tierRead = true; });
setInterval(refreshTier, 2000).unref?.();

// ── Static files, with SPA fallback ────────────────────────────────────
// One handler for both the http and the https server (PLAN 14m-https, below).
const handle = (req, res) => {
  const url = new URL(req.url ?? '/', 'http://localhost');
  if (url.pathname === ACCOUNT_SHOWS_PATH) {
    void handleAccountShows(req, res, url);
    return;
  }
  if (url.pathname === SIGNIN_HANDOFF_PATH) {
    void signInHandoff.handleRequest(req, res, url, isLaptop(req));
    return;
  }
  // A music file the owner's assistant named by its path (PLAN 44k-2), to the laptop alone.
  if (serveMusicFile(req, res, url, isLaptop(req))) return;
  if (
    url.pathname === LICENSE_INFO_PATH ||
    url.pathname === LICENSE_ACTIVATE_PATH ||
    url.pathname === LICENSE_DEACTIVATE_PATH
  ) {
    void licenseManager.handleRequest(req, res, url.pathname, isLaptop(req)).then(refreshTier);
    return;
  }
  // OSCQuery 1.0 discovery (`GET /?HOST_INFO`, `GET /oscquery`, `GET /oscquery/...`, PLAN 54x-5).
  // It is answered where the OSC door itself listens and to nobody else
  // (`oscQueryAnswers`, PLAN 63-rev-oscdoor): a Pro show with OSC In on, a caller on
  // this machine or, when the door is open to the network, on it; never what
  // the tunnel carried in, and never a web page at another address. There is no
  // `Access-Control-Allow-Origin` here on purpose: the programs this is for are
  // not pages and need none, and with it any page could read this machine's
  // name and address. A caller turned away is told so, and nothing else.
  if (req.method === 'GET') {
    const oscq = oscQueryRespond(url, {
      name: instanceLabel(hostname()),
      oscIp: lanAddresses()[0] ?? '127.0.0.1',
      oscPort: oscSocket ? OSC_PORT : 0,
    });
    if (oscq) {
      const from = req.socket.remoteAddress ?? '';
      const answered = oscQueryAnswers({
        door: proLinks() ? oscInMode(oscStatus) : 'off',
        loopback: LOOPBACK.test(from),
        near: isPrivateAddress(from),
        forwarded: !!(req.headers['x-forwarded-for'] || req.headers['cf-connecting-ip']),
        host: req.headers.host,
        origin: req.headers.origin,
        names: [hostname(), localName.name()],
      });
      const headers = { 'Cache-Control': 'no-store' };
      if (!answered) {
        res.writeHead(403, { ...headers, 'Content-Type': MIME['.json'] });
        res.end(JSON.stringify({ error: 'OSCQuery answers programs on this machine or this network while OSC In is on (Pro).' }));
        return;
      }
      if (oscq.status === 204) { res.writeHead(204, headers); res.end(); return; }
      res.writeHead(oscq.status, { ...headers, 'Content-Type': MIME['.json'] });
      res.end(JSON.stringify(oscq.body));
      return;
    }
  }
  // The display asks for this before opening a socket, so a page served from
  // anywhere else knows not to try. Static hosts answer with index.html.
  if (url.pathname === INFO_PATH) {
    res.writeHead(200, { 'Content-Type': MIME['.json'], 'Cache-Control': 'no-store' });
    // The LAN addresses let the show print the URL a network display opens.
    // The keys go to the laptop alone: anyone on the Wi-Fi can ask this, and
    // a key it gave them would be the key to the show. So does its name, often
    // its owner's: this is also what the tunnel answers to the internet, and
    // only the laptop's own page draws the code that carries it.
    const laptop = isLaptop(req);
    res.end(JSON.stringify({ chromaglass: 'relay', path: WS_PATH, port: PORT, httpsPort: tlsServer ? HTTPS_PORT : null, hosts: lanAddresses(), name: laptop ? localName.name() : null, key: laptop ? SHOW_KEY : null, displayKey: laptop ? DISPLAY_KEY : null }));
    return;
  }
  // normalize() collapses any ../ before it can escape dist
  let decoded;
  try { decoded = decodeURIComponent(url.pathname); } catch { res.writeHead(400).end('Bad path'); return; }
  const requested = normalize(decoded).replace(/^(\.\.[/\\])+/, '');
  let filePath = join(DIST, requested);

  if (!filePath.startsWith(DIST)) {
    res.writeHead(403).end('Forbidden');
    return;
  }
  // Looked at once, and allowed to fail: a build replaces dist under a running
  // server, and a file gone between two looks threw here and took the show down.
  const look = (p) => { try { const s = statSync(p); return s.isFile() ? s : null; } catch { return null; } };
  let found = look(filePath);
  if (!found) {
    filePath = join(DIST, 'index.html');   // SPA fallback, same as Firebase
    found = look(filePath);
  }
  if (!found) { res.writeHead(503, { 'Retry-After': '1' }).end('The show is being rebuilt'); return; }

  sendFile(req, res, filePath, {
    type: MIME[extname(filePath)] ?? 'application/octet-stream',
    size: found.size,
    cache: 'no-cache',
    headers: addonHeaders(filePath),
  });
};
const server = createServer(handle);

/*
  ── https on the Wi-Fi, for network displays (PLAN 14m-https) ──────────

  What was found (2026-10-24, measured in Chromium): a network display could
  not start at all. Browsers give WebGPU only to a secure page, which is https
  or the machine's own localhost, and the address this server printed for a
  projector's browser or a second computer was http on the Wi-Fi, so the page
  stopped at its first shader module ("GPUTextureUsage is not defined"). The
  phone's remote needs no GPU and was never affected.

  So the same files and the same relay are served over https too, on
  HTTPS_PORT (PORT + 443 by default: 3443 beside 3000), with a certificate made
  on the first launch and kept in server/.tls (ignored by git). It is
  self-signed, so each display's browser warns once ("Your connection is not
  private"; Advanced, then Proceed), and from then on the page is a secure
  context with the GPU: Chromium treats a page whose certificate warning was
  accepted as secure, which is what the check asks of it. Why not the other
  ways: a certificate the browsers trust outright needs a public name and a
  certificate authority, which a room's Wi-Fi does not have; a home-made
  authority installed on every display is the same warning made into a setup
  step per device; the tunnel's https works but leaves the room and needs the
  internet; and a WebGL copy of the plate for displays would be a second
  renderer to keep in step. The warning once per display is the least of them.

  The certificate is made with the system's openssl (on every Mac, and on any
  Linux); where there is none, or HTTPS_PORT=0, the server runs as before,
  http only, and says so. It names localhost, this machine's .local name and
  the addresses it has now; a display on an address added later still opens
  it, since the warning it accepts is the same one.
*/
const HTTPS_PORT = Number(process.env.HTTPS_PORT ?? PORT + 443);
const TLS_DIR = process.env.TLS_DIR ?? join(HERE, '.tls');
const tlsFiles = () => {
  const key = join(TLS_DIR, 'key.pem');
  const cert = join(TLS_DIR, 'cert.pem');
  if (!existsSync(key) || !existsSync(cert)) {
    mkdirSync(TLS_DIR, { recursive: true });
    const names = ['DNS:localhost', `DNS:${hostname()}`, `DNS:${hostname().replace(/\.local$/, '')}.local`, 'IP:127.0.0.1', ...lanAddresses().map((a) => `IP:${a}`)];
    execFileSync('openssl', [
      'req', '-x509', '-newkey', 'ec', '-pkeyopt', 'ec_paramgen_curve:prime256v1', '-nodes',
      '-keyout', key, '-out', cert, '-days', '825', '-subj', '/CN=ChromaGlass show',
      '-addext', `subjectAltName=${[...new Set(names)].join(',')}`,
    ], { stdio: 'ignore' });
    try { chmodSync(key, 0o600); } catch { /* the key still works; it is only less private */ }
  }
  return { key: readFileSync(key), cert: readFileSync(cert) };
};
let tlsServer = null;
let tlsWhyNot = '';
if (HTTPS_PORT > 0) {
  try {
    tlsServer = createTlsServer(tlsFiles(), handle);
  } catch (e) {
    tlsWhyNot = /ENOENT/.test(String(e?.code ?? e)) ? 'no openssl on this machine to make a certificate' : String(e?.message ?? e).split('\n')[0];
  }
}

// ── Control relay ──────────────────────────────────────────────────────
// Displays and controllers each broadcast to the other side. There is no
// state here at all: the display is authoritative and re-sends a snapshot
// whenever a controller joins, which keeps this process restartable
// mid-show without anything getting out of sync. The one exception is the
// assistant's guard (`assistant.js`): its pace, its Undo and who moved what
// last, all of which a restart forgets, which leaves the show itself intact.
//
// The door, before any of that (PLAN 14m). A browser lets any web page open a
// socket to any address, this machine's included, and sends the page's Origin
// with it, so a site the laptop or a phone happens to have open could reach
// the show. What is let in: no Origin (the native apps' own sockets, and the
// checks), a page this server served (its Origin names the Host it asked),
// the iPhone app (capacitor://localhost) and a page on this machine under any
// port (`npm run dev`, the Mac app). Everything else is answered 403.
//
// How many: sixteen sockets an address and two hundred in all, answered 429
// beyond. A phone holds one, the laptop's tabs a few; a venue's phones
// through the tunnel all share the venue's one public address, so sixteen is
// a limit on a busy room's guests too, which is the right side to err on for
// a show (the owner can raise it in a later item if a gig needs it). The
// laptop is counted by neither.
const MAX_PER_ADDRESS = 16;
const MAX_SOCKETS = 200;
// And four an address that have not said who they are yet. A socket that
// never says hello is closed at five seconds (HELLO_MS), but the two hundred
// count it until then, and from a few dozen /64s a script could open nothing
// but those and keep every new phone out (the review of PLAN 14m). A phone says
// hello the moment its socket opens, so four is slack for a room full of
// phones joining through one address at once; a fifth waits for its backoff.
const MAX_UNNAMED = 4;
const unnamedBy = new Map();
const MAX_FRAME = 512 * 1024;
const openBy = new Map();
let openTotal = 0;
const LOCAL_ORIGIN = /^(capacitor|ionic):\/\/localhost$|^https?:\/\/(localhost|127\.\d+\.\d+\.\d+|\[::1\])(:\d+)?$/;
const originAllowed = (req) => {
  const origin = req.headers.origin;
  if (!origin) return true;
  if (LOCAL_ORIGIN.test(origin)) return true;
  try { return new URL(origin).host === String(req.headers.host ?? ''); } catch { return false; }
};
const verifyClient = ({ req }, done) => {
  if (!originAllowed(req)) { done(false, 403, 'Not from this show'); return; }
  req.laptop = isLaptop(req);
  req.address = clientAddress(req);
  if (req.laptop) { done(true); return; }
  const mine = openBy.get(req.address) ?? 0;
  const unnamed = unnamedBy.get(req.address) ?? 0;
  if (mine >= MAX_PER_ADDRESS || unnamed >= MAX_UNNAMED || openTotal >= MAX_SOCKETS) { done(false, 429, 'Too many connections'); return; }
  openBy.set(req.address, mine + 1);
  unnamedBy.set(req.address, unnamed + 1);
  req.unnamed = true;
  openTotal++;
  // Counted down when the TCP socket goes, however it goes: a refused
  // upgrade, a close, a terminate, or a phone that walked out of range.
  req.socket.once('close', () => {
    named(req);
    openTotal--;
    const n = (openBy.get(req.address) ?? 1) - 1;
    if (n > 0) openBy.set(req.address, n); else openBy.delete(req.address);
  });
  done(true);
};
// `maxPayload`: a frame over half a megabyte closes its socket (1009) as it
// arrives, rather than being read whole into memory and then thrown away,
// which is what the old length check after `toString()` did. The biggest
// thing the show sends is a cast frame, well under it.
/** A socket that has said hello, or gone, no longer counts against its address's four. */
const named = (req) => {
  if (!req.unnamed) return;
  req.unnamed = false;
  const n = (unnamedBy.get(req.address) ?? 1) - 1;
  if (n > 0) unnamedBy.set(req.address, n); else unnamedBy.delete(req.address);
};
/*
  One relay for both servers: a socket that came in over https (a network
  display) and one over http (the laptop, a phone) are clients of the same
  WebSocketServer, so every count and broadcast below sees them all. With
  `noServer` the socket server no longer refuses another path itself, so the
  upgrade does that here, as it did (400).
*/
const wss = new WebSocketServer({ noServer: true, maxPayload: MAX_FRAME, verifyClient });
const upgrade = (req, socket, head) => {
  let path = '';
  try { path = new URL(req.url ?? '/', 'http://localhost').pathname; } catch { /* refused below */ }
  if (path !== WS_PATH) { socket.end('HTTP/1.1 400 Bad Request\r\nConnection: close\r\n\r\n'); return; }
  wss.handleUpgrade(req, socket, head, (ws) => wss.emit('connection', ws, req));
};
server.on('upgrade', upgrade);
tlsServer?.on('upgrade', upgrade);
const roles = new WeakMap();

/**
 * Wrong keys, by address. Three, each within five minutes of the last, lock
 * the address out for five minutes, and while it is locked even the right
 * key is refused, or the lock would only slow a script down to the pace of
 * its own retries. The laptop is
 * never locked out: a stale display key after a restart is a wrong key, and
 * the show must not lock itself out of its own relay.
 */
const WRONG_KEYS = 3;
const LOCKOUT_MS = 5 * 60_000;
const wrongKeys = new Map();
/**
 * And the whole server's: past thirty wrong keys in a minute, from however
 * many addresses, nobody new is let in for a minute (the key comment at the top
 * says why). What that costs the show: a script with a dozen addresses can keep
 * new phones out, a phone that drops can't rejoin until it clears, and the
 * phones already in, the laptop and its display are never touched. A show being
 * driven by a stranger is the worse of the two.
 */
const WRONG_BUDGET = 30;
const BUDGET_MS = 60_000;
const budget = { start: 0, count: 0, until: 0 };
const lockedFor = (address, now = Date.now()) =>
  Math.max(0, (wrongKeys.get(address)?.until ?? 0) - now, budget.until - now);
const wrongKey = (address, now = Date.now()) => {
  const entry = wrongKeys.get(address) ?? { count: 0, until: 0, at: now };
  if (now - entry.at > LOCKOUT_MS) entry.count = 0;
  entry.count++;
  entry.at = now;
  if (entry.count >= WRONG_KEYS) { entry.count = 0; entry.until = now + LOCKOUT_MS; }
  wrongKeys.set(address, entry);
  if (now - budget.start > BUDGET_MS) { budget.start = now; budget.count = 0; }
  if (++budget.count > WRONG_BUDGET) {
    budget.until = now + BUDGET_MS;
    console.log(`  more than ${WRONG_BUDGET} wrong keys in a minute: taking none for a minute`);
  }
};
// A socket must say who it is within five seconds. One that never does is
// either a scanner or something that will hold a slot until the heartbeat
// notices, and sixteen of those would lock an address's phones out.
const HELLO_MS = 5_000;

const broadcastTo = (role, raw, except) => {
  for (const client of wss.clients) {
    if (client !== except && client.readyState === 1 && roles.get(client) === role) {
      // A network display that has stopped reading (Wi-Fi gone, TCP not yet
      // noticed) must not pile up thirty frames a second in memory: drop
      // the show frames for it until it drains, keep the small messages.
      if (client.bufferedAmount > 1_000_000 && raw.length > 512) continue;
      client.send(raw);
    }
  }
};

// Ping every client twice a minute; one that never pongs is gone.
const heartbeat = setInterval(() => {
  for (const client of wss.clients) {
    if (client.isAlive === false) { client.terminate(); continue; }
    client.isAlive = false;
    try { client.ping(); } catch { /* closing */ }
  }
  const now = Date.now();
  for (const [address, entry] of wrongKeys) {
    if (entry.until < now && now - entry.at > LOCKOUT_MS) wrongKeys.delete(address);
  }
}, 30_000);
heartbeat.unref();

/** Messages only the relay itself may send; a client sending one is ignored. */
const RELAY_ONLY = new Set(['clock-pong', 'denied', 'request-state', 'request-cast', 'mirrors', 'controllers', 'displays', 'assistants', 'hello', 'link', 'osc-out', 'lights-out', 'daw', 'daw-slot', 'daw-transport', 'assistant-mode', 'assistant-reply', 'tv-join', 'tv-leave', 'tv-show', 'tv-code', 'tv-key', 'tv-pairing', 'tv-looks', 'guests', 'guest', 'guest-you', 'device-list', 'device-code', 'device-key', 'welcome', 'mode', 'answer', 'feed', 'addon-in', 'addon-out', 'addon-answer', 'addon-feed', 'addon-beat']);
/** Last full `RemoteState` and version received from each display socket, so deltas merge cleanly for legacy peers and late joiners. */
const displayStates = new Map();
/** Controller sockets whose `hello` advertised support for versioned incremental `state` deltas. */
const deltaControllers = new WeakSet();
/** Each controller socket's page, the random word its `hello` gave, so a page that came back is known for the same one. */
const controllerPage = new WeakMap();
/** Delta controllers that skipped a frame under backpressure and need one full state next to resync. */
const needsFullState = new WeakSet();
/** When each phone's last `resync` was answered, so a phone asks at most once a second. */
const resyncAskedAt = new WeakMap();
/** Phones whose `resync` came inside the second and waits for it to be up. */
const resyncPending = new WeakSet();

// ── TVs at home (PLAN 12-tv) ───────────────────────────────────────────
// A TV plays the display's plate as a WebRTC video (src/lib/tvFeed.ts); the
// relay only carries the handshake. Each TV gets an id, so the display can
// answer it alone, and is paired with one display: the laptop's page that was
// here when it joined (or the next to arrive), so two of the laptop's tabs do
// not both make it an offer. When that display goes, the TV moves to another
// if there is one, and otherwise hears that the show is gone, and plays films.
const tvIds = new WeakMap();
const tvDisplay = new WeakMap();
let tvSeq = 0;
const sendTo = (client, message) => { if (client.readyState === 1) client.send(JSON.stringify(message)); };
const clientsOf = (role, except) => [...wss.clients].filter(c => c !== except && c.readyState === 1 && roles.get(c) === role);
/** Pair a TV with a display (the newest, which is the laptop's page as it is now), or tell it there is none. */
const pairTv = (tv, except) => {
  const display = clientsOf('display', except).at(-1) ?? null;
  tvDisplay.set(tv, display);
  sendTo(tv, { type: 'tv-show', here: display !== null });
  if (display) sendTo(display, { type: 'tv-join', id: tvIds.get(tv) });
};
/** A TV in: by the show key, its own key, or the laptop's Allow. */
const admitTv = (tv) => {
  roles.set(tv, 'tv');
  tvIds.set(tv, `tv${++tvSeq}`);
  pairTv(tv);
  // The presets its remote picks from (PLAN 12-tv-remote, `tv-remote.js`):
  // the last list the laptop sent, or ask the laptop for its state.
  const looks = tvRemote.looks();
  if (looks) sendTo(tv, looks);
  else broadcastTo('display', JSON.stringify({ type: 'request-state' }));
};
/** The TV remote's rules (PLAN 12-tv-remote): which presets a TV may pick, and how often. */
const tvRemote = createTvRemote();

// Pairing by four digits (PLAN 12-tv-2, `tv-pairing.js` says why): a TV with
// no key waits as `pairing`, hears nothing and relays nothing, while the
// laptop's page shows its digits with Allow and No.
const pairing = createTvPairing({ file: process.env.CHROMAGLASS_TV_FILE ?? join(HERE, '.tvs.json') });
/** The sockets let in by a TV key, closed when the laptop forgets the paired TVs. */
const pairedTvs = new WeakSet();
const pairingMessage = () => ({ type: 'tv-pairing', asks: pairing.list(), paired: pairing.paired() });
const tellPairing = () => { for (const d of clientsOf('display')) sendTo(d, pairingMessage()); };
const refuseTv = (socket, reason) => { sendTo(socket, { type: 'denied', reason }); try { socket.close(); } catch { /* gone */ } };

// ── Guests (PLAN 14m-guest) ────────────────────────────────────────────
// A key that opens three gestures and nothing else (`guests.js` holds the
// rules and says why). The key and the list go to the desk and to the show's
// own phones, which draw the card a guest scans; a guest hears only its own
// number, its plate and the level.
const guests = createGuests({ same: keyIs, taken: SHOW_KEY });
const tellGuests = () => {
  const now = JSON.stringify(guests.message());
  broadcastTo('display', now);
  broadcastTo('controller', now);
};
/*
  Somebody coming or going, told four times a second at most. Each of these
  redraws the desk and every phone of the show, and a phone that joins and
  leaves in a loop would have them do nothing else. What the performer does
  (the kill, the level, a plate) is told at once, by `tellGuests` itself.
*/
const GUESTS_TOLD_MS = 250;
let guestsTold = 0;
let guestsToTell = null;
const tellGuestsSoon = () => {
  if (guestsToTell) return;
  const say = () => { guestsToTell = null; guestsTold = Date.now(); tellGuests(); };
  const left = guestsTold + GUESTS_TOLD_MS - Date.now();
  if (left <= 0) { say(); return; }
  guestsToTell = setTimeout(say, left);
  guestsToTell.unref();
};
const tellGuestsThemselves = () => { for (const g of guests.sockets()) sendTo(g, guests.you(g)); };
/** Told why, asked to close, and cut off a second later: `close()` alone waits half a minute for a phone that does not answer, and hears whatever it sends meanwhile. */
const refuseGuest = (socket, reason) => {
  sendTo(socket, { type: 'denied', reason });
  try { socket.close(); } catch { /* gone */ }
  setTimeout(() => socket.terminate(), 1000).unref();
};
const pairingWatch = setInterval(() => {
  const old = pairing.expire();
  for (const s of old) refuseTv(s, 'expired');
  if (old.length) tellPairing();
}, 5000);
pairingWatch.unref?.();

// ── The assistant (PLAN 44b) ───────────────────────────────────────────
// The owner's own AI assistant, joined from this Mac (`mcp/chromaglass-mcp.js`).
// Dormant unless the owner's switch says otherwise (`readAssistantMode`): every
// other show refuses the role. Its rules are `assistant.js`; the relay only
// holds the door, re-reads the switch every second, and closes a connected
// assistant the moment the switch goes off.
const ASSISTANT_FILE = process.env.CHROMAGLASS_ASSISTANT_FILE ?? join(HERE, '.assistant');
const ASSISTANT_ONLY = new Set(['assistant-ear', 'cue-look', 'assistant-outputs', 'assistant-live', 'assistant-sound', 'assistant-updates', 'assistant-undo', 'assistant-record', 'assistant-still', 'assistant-media', 'song-action', 'assistant-tempo', 'assistant-link', 'assistant-seq', 'assistant-set', 'assistant-songs', 'assistant-music', 'assistant-projector', 'assistant-desk', 'assistant-edit']);
// The switch's own word, and the mode the show acts on: off below a Home or
// Pro key (PLAN 44l-1, assistantLicence.js), so a key taken out closes the
// assistant down the same road as the switch turned off, below.
const assistantSwitch = () => readAssistantMode(process.env, ASSISTANT_FILE);
let assistantNow = effectiveAssistantMode(assistantSwitch(), showTier);
/** For the Mac app's Show menu: the switch's word, the mode the show acts on, and whether the key allows one. */
export const assistantSwitchState = () => ({ mode: assistantSwitch(), live: assistantNow, licensed: assistantLicensed(showTier) });
/** The Show menu's choice, written as the switch; refused below Home (assistantLicence.js). Read within a second. */
export const setAssistantSwitch = (mode) => (process.env.CHROMAGLASS_ASSISTANT !== undefined
  // The environment's word wins over the file (assistant.js), so a menu choice written there would never be read.
  ? { ok: false, why: 'CHROMAGLASS_ASSISTANT is set, and wins over the menu' }
  : writeAssistantSwitch(ASSISTANT_FILE, mode, showTier));
/** The Mac app's updater, when main.js hands it over (PLAN 44k-18); null in a show run from a terminal. */
let appUpdates = null;
export function setAppUpdates(hook) { appUpdates = hook && typeof hook.state === 'function' ? hook : null; }
/*
  OSC in and Syphon for the assistant (PLAN 44k-14, assistantOutputs.js): the
  Mac app hands its own doors (`setAppOutputs`), so a change made by the
  assistant is the Show menu's choice, kept in show.json and ticked in the
  menu. A show run from a terminal has only this server's socket, so OSC in
  is opened here, on the port it was started with (or CHROMAGLASS_OSC_PORT,
  9000, when it started with OSC off), and is gone at the next restart; it
  has no Syphon.
*/
let appOutputs = null;
export function setAppOutputs(hook) { appOutputs = hook && typeof hook.state === 'function' ? hook : null; }
const OSC_ON_PORT = OSC_PORT > 0 ? OSC_PORT : Number(process.env.CHROMAGLASS_OSC_PORT) || 9000;
const serverOutputs = {
  state: () => ({ oscIn: { mode: oscInMode(oscStatus), port: OSC_ON_PORT, socket: oscStatus, kept: false }, syphon: null }),
  setOscIn: (mode) => setOsc(mode === 'off' ? 0 : OSC_ON_PORT, OSC_IN_BINDS[mode]),
};
// The tier asked on every call too, so nothing a linked assistant sends passes in the moment between a key removed and the watch below.
const assistantMode = () => effectiveAssistantMode(assistantNow, showTier);
/*
  OSC in opened to the whole network by the assistant closes again when the
  switch goes off (the owner's choice, 2026-11-13). The security review found
  that Full mode's osc_in network, asked by an assistant a page or a title had
  talked round, bound unauthenticated OSC on 0.0.0.0 and kept it in show.json,
  so anyone on the venue's Wi-Fi could drive the show long after the assistant
  was switched off. This is the mode it was in before the assistant opened it,
  or null when the assistant has not (or the owner had it open already); the
  Mac app does not keep the assistant's network choice in show.json either.
*/
let assistantOpenedOsc = null;
const guard = createAssistantGuard((m) => {
  if (m.type === 'tilt') deviceGuard.tilted();
  broadcastTo('display', JSON.stringify(m));
});
// A picture of the plate goes to an assistant only while it has asked in the
// last three seconds, the same lease a remote's Draw holds (lib/padPicture.ts).
let assistantWantsPicture = -Infinity;
/** The display's answers still owed: the relay's number for each, to the assistant and the message id that asked (PLAN 44f-4). */
const answerTo = new Map();
let answerSeq = 0;
let assistantWantsStill = -Infinity;
const applyAssistantMode = () => {
  const word = assistantSwitch();
  const mode = effectiveAssistantMode(word, showTier);
  if (mode === assistantNow) return;
  assistantNow = mode;
  // Off by the tier with the switch still on: said, so the assistant can tell its user why.
  const licence = mode === 'off' && word !== 'off';
  console.log(`  assistant switch: ${mode}${licence ? ' (needs a Home or Pro key)' : ''}`);
  broadcastTo('assistant', JSON.stringify({ type: 'assistant-mode', mode, ...(licence ? { reason: 'assistant-needs-licence' } : {}) }));
  // Whatever the assistant set gliding stops where it is: a glide begun in
  // Full must not carry a room setting on into Suggest, or past Off.
  guard.stop();
  // Cut, not a closing handshake a stalled socket could sit in for half a minute.
  if (mode === 'off') for (const c of wss.clients) if (roles.get(c) === 'assistant') c.terminate();
  if (mode === 'off' && assistantOpenedOsc !== null) {
    const back = assistantOpenedOsc;
    assistantOpenedOsc = null;
    const outs = appOutputs ?? serverOutputs;
    // The owner picked it in the Show menu since (the Mac app keeps that choice): theirs, left open.
    if (!(appOutputs && outs.state()?.oscIn?.kept)) {
      console.log(`  assistant switch off: OSC in back to ${back}`);
      void Promise.resolve(outs.setOscIn(back)).catch(() => {});
    }
  }
};

// ── Gadgets (PLAN 61a-2, docs/link.md) ─────────────────────────────────
// Things other people make, let in one at a time by the performer. The door is
// `devices.js`, what one may say is `deviceGuard.js`, and here are the sockets.
const devices = createDevices({ file: process.env.CHROMAGLASS_DEVICES_FILE ?? join(HERE, '.devices.json') });
const deviceFeed = createDeviceFeed({ devices });
const deviceGuard = createDeviceGuard({
  dials: guard.dials,
  send: (m) => broadcastTo('display', JSON.stringify(m)),
  showing: () => clientsOf('display').length > 0,
});
const tellDevices = () => broadcastTo('display', JSON.stringify(devices.list()));
/** The same for gadgets asking, coming and going, four times a second at most, as `tellGuestsSoon`. What the performer does is told at once. */
let devicesToTell = null, devicesTold = 0;
const tellDevicesSoon = () => {
  devicesToTell ??= setTimeout(() => { devicesToTell = null; devicesTold = Date.now(); tellDevices(); }, Math.max(0, devicesTold + 250 - Date.now()));
};
/** When the last gadget left the show with none. */
let gadgetsLeftAt = -Infinity;
/** A gadget's socket has gone, or is being closed: what it held is let go of. What `devices.drop` says. */
const deviceGone = (socket) => {
  const was = devices.drop(socket);
  if (typeof was !== 'string') return was;
  deviceGuard.letGo(was);
  if (!devices.connected().length) gadgetsLeftAt = Date.now();
  return was;
};
/** Told why and closed, as a guest is (`refuseGuest`), and heard no more from this moment. */
const turnAway = (socket, reason, more) => {
  deviceGone(socket);
  roles.set(socket, 'gone');
  sendTo(socket, deniedMessage(reason, more));
  try { socket.close(); } catch { /* gone */ }
  setTimeout(() => socket.terminate(), 1000).unref();
};
/** Every gadget, in or asking, out: the switch, or a licence that no longer allows them. */
const turnAllAway = (reason) => {
  for (const s of devices.endAsks()) turnAway(s, reason);
  for (const id of devices.connected()) turnAway(devices.socketOf(id), reason);
  guard.dials.stop();
};
/** With nobody listening the page has been saying nothing, so what the guard holds may be old (`newcomer`, assistant.js). Not when a gadget has only just gone: what changed since is the performer's hand. */
const joining = () => {
  if (Date.now() - gadgetsLeftAt > GADGET_LINGER_MS && !addons.count() && ![...wss.clients].some((c) => ['controller', 'assistant', 'device'].includes(roles.get(c)))) guard.dials.newcomer();
};
/** Other people's scripts, walled off in the laptop's page and heard here as gadgets are (PLAN 61c-1). */
const addons = createAddons({ guard: deviceGuard, send: (socket, m) => sendTo(socket, m), allowed: () => homeLinks(), joining, left: () => { gadgetsLeftAt = Date.now(); } });
const letIn = (socket, device) => {
  joining();
  const old = devices.connect(device.id, socket);
  if (old) { deviceGuard.letGo(device.id); roles.set(old, 'gone'); old.terminate(); }
  roles.set(socket, 'device');
  console.log(`  gadget ${device.id} connected, to ${device.mode} (${devices.connected().length} now)`);
  sendTo(socket, { type: 'welcome', v: LINK_VERSION, device: device.id, name: device.name, mode: device.mode, ...DEVICE_PACE });
  broadcastTo('display', JSON.stringify({ type: 'request-state' }));
};
/** A gadget's hello: in, asked about, or turned away. The order is the contract's: what is wrong with the hello first. */
const greetDevice = (socket, message, address, laptop) => {
  if (message.v !== LINK_VERSION) return turnAway(socket, 'version');
  const said = readHello(message);
  if (!said) return turnAway(socket, 'hello');
  if (!devices.on()) return turnAway(socket, 'off');
  if (!homeLinks()) return turnAway(socket, 'licence');
  if (message.pair === true && !message.key) {
    if (devices.full()) return turnAway(socket, 'full');
    const ask = devices.ask(socket, address, laptop, said);
    if (ask.replaced) turnAway(ask.replaced, 'expired');
    if (ask.busy) turnAway(socket, 'busy');
    else {
      roles.set(socket, 'device-pairing');
      console.log(`  a gadget asks to pair: ${ask.code}`);
      sendTo(socket, { type: 'device-code', code: ask.code });
    }
    return tellDevicesSoon();
  }
  const device = devices.byKey(message.key);
  if (!device) return turnAway(socket, 'key');
  if (devices.full(device.id)) return turnAway(socket, 'full');
  devices.describe(device.id, said);
  letIn(socket, device);
  return tellDevicesSoon();
};
/** What the laptop's page may say about gadgets, and only it: a phone is lent, and this hands out keys. */
const DEVICE_DESK = {
  'devices-on'({ on }) {
    // One switch stops everything that is not the performer's own, whether or not a gadget was let in.
    if (on === false) addons.end('off');
    if (typeof on !== 'boolean' || !devices.setOn(on)) return;
    if (!on) turnAllAway('off');
  },
  'device-allow'({ id, mode }) {
    const yes = devices.allow(id, mode);
    if (!yes) return;
    // Gone in the moment between: nobody would hold the key.
    if (yes.socket.readyState !== 1) { devices.forget(yes.device.id); return; }
    sendTo(yes.socket, { type: 'device-key', key: yes.device.key });
    // The last place went to another while this one was asking: it has its key, and can come back.
    if (devices.connected().length >= DEVICES_MAX) turnAway(yes.socket, 'full');
    else letIn(yes.socket, yes.device);
  },
  'device-refuse'({ id }) {
    const no = devices.refuse(id);
    if (!no) return;
    // As a TV's No does: a stranger asking again and again is locked out, never the laptop itself.
    if (no.address) wrongKey(no.address);
    turnAway(no.socket, 'refused');
  },
  'device-mode'({ id, mode }) {
    const d = devices.setMode(id, mode);
    if (!d) return;
    if (mode === 'listen') deviceGuard.stop(id);
    const socket = devices.socketOf(id);
    if (socket) sendTo(socket, { type: 'mode', mode });
  },
  'device-forget'({ id }) {
    const socket = devices.socketOf(id);
    if (!devices.forget(id)) return;
    deviceGuard.stop(id);
    deviceGuard.forget(id);
    if (socket) turnAway(socket, 'key');
  },
};
const askWatch = setInterval(() => {
  const old = devices.expire();
  for (const s of old) turnAway(s, 'expired');
  if (old.length) tellDevices();
}, 5000);
askWatch.unref?.();

onTierRead = () => {
  applyAssistantMode();
  if (!homeLinks()) addons.end('licence');
  // A key taken out closes the gadgets as it closes the assistant (the owner, 2026-12-26: they need Home or Pro).
  if (!homeLinks() && (devices.connected().length || devices.list().asks.length)) { turnAllAway('licence'); tellDevices(); }
};
const assistantWatch = setInterval(applyAssistantMode, 1000);
assistantWatch.unref?.();

wss.on('connection', (socket, req) => {
  roles.set(socket, 'unknown');
  socket.isAlive = true;
  const { laptop, address } = req;
  // The laptop is exempt: `npm run phonelink` holds a quiet socket open from
  // it on purpose, and the laptop's own tabs are not strangers.
  const deadline = laptop ? null : setTimeout(() => { if (roles.get(socket) === 'unknown') socket.terminate(); }, HELLO_MS);
  deadline?.unref?.();
  socket.on('pong', () => { socket.isAlive = true; });
  // A protocol violation from a client is that client's problem, not the show's.
  socket.on('error', (err) => { console.log(`  socket error: ${err.message}`); });

  socket.on('message', (data) => {
    // A guest's frame is counted before it is read, so a flood costs a
    // subtraction and not a parse, and nothing below this block ever sees a
    // guest: what it may say is `guests.gesture`'s whole answer.
    if (roles.get(socket) === 'guest') {
      if (!guests.frame(socket)) {
        console.log('  a guest was put out: too many messages');
        const was = guests.drop(socket);
        roles.set(socket, 'gone');
        refuseGuest(socket, 'busy');
        if (was) tellGuestsSoon();
        return;
      }
      if (data.length > GUEST_FRAME_MAX) return;
      let hand;
      try { hand = JSON.parse(data.toString()); } catch { return; }
      const out = hand && typeof hand === 'object' ? guests.gesture(socket, hand) : null;
      if (out) broadcastTo('display', JSON.stringify(out));
      return;
    }
    // Put out for flooding, with its close still on the way: heard no more.
    if (roles.get(socket) === 'gone') return;
    // A gadget: like a guest, nothing below this ever sees what it says. It is
    // answered even when it is not JSON, and hung up on when it floods, or
    // asks for answers without ever reading them.
    if (roles.get(socket) === 'device') {
      const device = devices.byId(devices.idOf(socket));
      if (socket.bufferedAmount > 1_000_000) { console.log(`  gadget ${device?.id} was put out: it does not read its answers`); socket.terminate(); return; }
      if (device && !deviceGuard.counted(device.id)) { console.log(`  gadget ${device.id} was put out: too many messages a second`); roles.set(socket, 'gone'); if (deviceGone(socket)) tellDevicesSoon(); socket.terminate(); return; }
      if (device) sendTo(socket, deviceGuard.hear(device, data.toString()));
      return;
    }
    const raw = data.toString();
    let message;
    try {
      message = JSON.parse(raw);
    } catch {
      return;
    }
    if (!message || typeof message !== 'object' || typeof message.type !== 'string') return;

    if (message.type === 'hello') {
      // One hello a socket: a second would be a free guess past the lock.
      if (roles.get(socket) !== 'unknown') return;
      const role = message.role === 'display' ? 'display' : message.role === 'mirror' ? 'mirror' : message.role === 'assistant' ? 'assistant' : message.role === 'tv' ? 'tv' : message.role === 'guest' ? 'guest' : message.role === 'device' ? 'device' : 'controller';
      // Only from this Mac, and only while the owner's switch is on. Not a
      // guess at the key, so it never counts towards a lockout.
      // And only with a Home or Pro key (PLAN 44l-1, assistantLicence.js).
      // assistantNow, not the switch's word, decides "off": a switch turned
      // on less than a second ago is not yet the show's mode.
      const notHere = role !== 'assistant' ? null
        : assistantRefusal({ laptop, tier: showTier, switchMode: assistantNow === 'off' ? 'off' : assistantSwitch() });
      if (notHere) {
        console.log(`  assistant refused: ${notHere}`);
        socket.send(JSON.stringify({ type: 'denied', reason: notHere }));
        socket.close();
        return;
      }
      const locked = laptop ? 0 : lockedFor(address);
      if (locked > 0) {
        console.log(`  ${role} refused: ${address} is locked out for ${Math.ceil(locked / 60_000)} min`);
        if (role === 'device') { turnAway(socket, 'locked', { retryMs: locked }); return; }
        socket.send(JSON.stringify({ type: 'denied', reason: 'locked', retryMs: locked }));
        socket.close();
        return;
      }
      if (role === 'device') {
        // A show just switched on has not read its licence yet, and "no
        // licence" tells a gadget to stop for good: the hello waits for it.
        if (!tierRead) { void firstTier.then(() => { if (socket.readyState === 1) socket.emit('message', data); }); return; }
        named(req);
        clearTimeout(deadline);
        greetDevice(socket, message, address, laptop);
        return;
      }
      // A guest: its own key, and never the show's (nor its key any other
      // role's: those compare with SHOW_KEY below). Closed is not a guess, so
      // a card scanned before the desk opened the guests, or after the kill,
      // locks nobody out. And a wrong one is counted by `guests` for guests
      // alone, never here with the show's own (`WRONG_GUESTS` says why).
      if (role === 'guest') {
        const say = guests.checkKey(message.key, address, laptop);
        const you = say === 'ok' ? guests.admit(socket, address, laptop) : null;
        if (!you) {
          const reason = say === 'closed' ? 'guests-closed' : say === 'wrong' ? 'key' : say === 'busy' ? 'busy' : 'guests-full';
          console.log(`  guest refused: ${reason}`);
          refuseGuest(socket, reason);
          return;
        }
        named(req);
        clearTimeout(deadline);
        roles.set(socket, 'guest');
        console.log(`  guest ${you.n} connected (${guests.sockets().length} now)`);
        sendTo(socket, you);
        tellGuestsSoon();
        return;
      }
      // A TV asking to pair has no key to be wrong: it waits for the
      // laptop's Allow, and asking is never a guess.
      if (role === 'tv' && message.pair === true && !message.key) {
        clearTimeout(deadline);
        const ask = pairing.ask(socket, address);
        if (ask.replaced) refuseTv(ask.replaced, 'expired');
        if (ask.busy) {
          console.log('  tv refused: too many TVs asking to pair');
          refuseTv(socket, 'busy');
          if (ask.replaced) tellPairing();
          return;
        }
        roles.set(socket, 'pairing');
        console.log(`  a TV asks to pair: ${ask.code}`);
        sendTo(socket, { type: 'tv-code', code: ask.code });
        tellPairing();
        return;
      }
      // A TV's own key is 128 random bits, never a guess at the show's
      // eight digits: one this show does not hold (forgotten, or another
      // Mac's) is told so, and the TV asks to pair again.
      const tvKey = role === 'tv' && typeof message.key === 'string' && TV_KEY.test(message.key);
      if (tvKey && !pairing.isTvKey(message.key)) {
        console.log('  tv refused: a TV key this show does not hold');
        refuseTv(socket, 'unpaired');
        return;
      }
      if (!tvKey && !keyIs(message.key, role === 'display' ? DISPLAY_KEY : SHOW_KEY)) {
        // A display with no key is not a guess: it is the laptop's own page
        // opened at an address the relay does not give the display key to
        // (its Wi-Fi address, say), which the page no longer even sends
        // (useRemoteLink). An old page that does must not lock the room out.
        const guess = !(role === 'display' && (message.key === undefined || message.key === null || message.key === ''));
        if (!laptop && guess) wrongKey(address);
        console.log(`  ${role} refused: wrong ${role === 'display' ? 'display' : 'show'} key`);
        socket.send(JSON.stringify({ type: 'denied', reason: 'key' }));
        socket.close();
        return;
      }
      // A good key does not wipe the address's wrong ones: an address can be a
      // venue's whole Wi-Fi behind one router, and a guest joining must not
      // hand the stranger beside them three fresh guesses. They lapse instead,
      // five minutes after the last (`wrongKey`).
      named(req);
      clearTimeout(deadline);
      // The same phone back on a new socket (PLAN 54n-4b). A link that died in
      // silence leaves the old one open here until the heartbeat, up to a
      // minute: the laptop said two phones, and whatever the old one still had
      // on its way could land after the hand on the new one. A page has one
      // hand and one socket, so the old one is put out first. Only after the
      // key: a stranger who heard the word could not use it to hang up on a phone.
      if (role === 'controller' && typeof message.page === 'string' && message.page.length > 0 && message.page.length <= 64) {
        for (const old of wss.clients) {
          if (old === socket || roles.get(old) !== 'controller' || controllerPage.get(old) !== message.page) continue;
          roles.set(old, 'gone');
          old.terminate();
        }
        controllerPage.set(socket, message.page);
      }
      roles.set(socket, role);
      const count = [...wss.clients].filter(c => roles.get(c) === role).length;
      console.log(`  ${role} connected (${count} now)`);
      // A joining phone needs the current state before it can show anything;
      // a joining network display needs the show itself.
      if (role === 'controller') {
        if (message.deltas === true) deltaControllers.add(socket);
        const hasFullPeer = clientsOf('controller', socket).length > 0 || clientsOf('assistant').length > 0;
        const cached = hasFullPeer ? [...displayStates.values()].at(-1) : undefined;
        if (cached) {
          sendTo(socket, { type: 'state', state: cached.state, v: cached.v ?? undefined });
        } else {
          if (!hasFullPeer) displayStates.clear();
          broadcastTo('display', JSON.stringify({ type: 'request-state' }));
        }
        broadcastTo('display', JSON.stringify({ type: 'controllers', count }));
        sendTo(socket, guests.message());
        if (socket.readyState === 1) socket.send(lightsOut.message());
      }
      if (role === 'mirror') {
        broadcastTo('display', JSON.stringify({ type: 'request-cast' }));
        broadcastTo('display', JSON.stringify({ type: 'mirrors', count }));
      }
      if (role === 'tv') {
        if (tvKey) pairedTvs.add(socket);
        admitTv(socket);
      }
      if (role === 'assistant') {
        socket.send(JSON.stringify({ type: 'assistant-mode', mode: assistantMode() }));
        broadcastTo('display', JSON.stringify({ type: 'request-state' }));
        broadcastTo('display', JSON.stringify({ type: 'assistants', count }));
      }
      if (role === 'display') {
        const phoneCount = [...wss.clients].filter(c => roles.get(c) === 'controller').length;
        const assistantCount = [...wss.clients].filter(c => roles.get(c) === 'assistant').length;
        if (socket.readyState === 1) {
          socket.send(JSON.stringify({ type: 'controllers', count: phoneCount }));
          socket.send(JSON.stringify({ type: 'assistants', count: assistantCount }));
          // Tells the page Link is here to switch on, which a page with no
          // show server behind it never hears, so it never offers the switch.
          socket.send(linkMessage());
          // And OSC out's and Stage Lights' states, which offer their switches the same way.
          socket.send(oscOutMessage());
          socket.send(lightsOut.message());
          const dawState = dawBridge?.state();
          // Locked too: a display joining a Free show heard nothing until the plugin's
          // next hello, so its DAW switch read as off rather than locked (review of #694).
          if (dawState && (dawState.on || dawState.error || dawState.locked || dawState.instances?.length)) socket.send(JSON.stringify(dawState));
          // And the TVs asking to pair, and how many are paired.
          socket.send(JSON.stringify(pairingMessage()));
          socket.send(JSON.stringify(guests.message()));
          socket.send(JSON.stringify(devices.list()));
        }
        // TVs waiting with no show (the laptop's page reloaded, or the app
        // just opened) are this display's now.
        for (const tv of clientsOf('tv')) if (!tvDisplay.get(tv) || tvDisplay.get(tv).readyState !== 1) pairTv(tv);
      }
      return;
    }

    const from = roles.get(socket);
    // Nothing is relayed for a socket that never said hello with the key.
    if (from === 'unknown' || from === 'pairing' || from === 'device-pairing' || RELAY_ONLY.has(message.type)) return;
    // The relay clock (PLAN 54i-2b, src/lib/relayClock.ts): a display or a
    // phone asks this clock's time and keeps the offset from its quickest
    // answer, so a phone's hand stamped on its own clock can be laid on the
    // display's. Answered to the asker alone, before anything is relayed, as
    // fast as the socket allows: every millisecond spent here before t1 is
    // read counts against the half-RTT the estimate is good to.
    if (message.type === 'clock-ping') {
      if (Number.isFinite(message.t0)) sendTo(socket, { type: 'clock-pong', t0: message.t0, t1: performance.now() });
      return;
    }
    if (addons.hear(from === 'display' ? socket : null, message)) return;
    if (Object.hasOwn(DEVICE_DESK, message.type)) {
      if (from !== 'display') return;
      DEVICE_DESK[message.type](message);
      tellDevices();
      return;
    }
    // The laptop's answer to a TV asking to pair, and its Forget. From the
    // laptop's own page only: a phone remote is a guest's as often as not.
    if (message.type === 'tv-allow' || message.type === 'tv-refuse' || message.type === 'tv-forget') {
      if (from !== 'display') return;
      if (message.type === 'tv-forget') {
        pairing.forget();
        console.log('  paired TVs forgotten');
        for (const c of clientsOf('tv')) if (pairedTvs.has(c)) refuseTv(c, 'unpaired');
      } else if (message.type === 'tv-allow') {
        const ok = pairing.allow(String(message.id));
        if (ok && ok.socket.readyState === 1) {
          console.log('  a TV paired');
          sendTo(ok.socket, { type: 'tv-key', key: ok.key });
          pairedTvs.add(ok.socket);
          admitTv(ok.socket);
        }
      } else {
        const no = pairing.refuse(String(message.id));
        if (no) {
          // Counted as a wrong key: No three times locks the address out,
          // so a stranger's asks cannot keep the laptop's screen busy.
          if (!LOOPBACK.test(no.address ?? '')) wrongKey(no.address);
          console.log('  a TV was refused');
          refuseTv(no.socket, 'refused');
        }
      }
      tellPairing();
      return;
    }
    // The guests' level, plate and kill (PLAN 14m-guest), from the desk or a
    // phone with the show's key: the performer is as often at the phone as at
    // the laptop, and a kill has to be within reach of both. From any other
    // role it falls through to that role's own rules, which refuse it.
    if ((message.type === 'guests-set' || message.type === 'guest-plate') && (from === 'display' || from === 'controller')) {
      if (message.type === 'guest-plate') {
        if (!guests.setPlate(message)) return;
      } else {
        const { changed, out } = guests.set(message);
        for (const g of out) { roles.set(g, 'gone'); refuseGuest(g, 'guests-closed'); }
        if (out.length) console.log(`  guests closed: ${out.length} put out`);
        if (!changed) return;
      }
      tellGuests();
      tellGuestsThemselves();
      return;
    }
    // A TV's remote picks a look (PLAN 12-tv-remote): only a preset the
    // laptop listed, at most one every TV_PICK_MS (`tv-remote.js` says why),
    // handed to the laptop as the `preset` a phone sends, through the guard
    // as a phone's message goes. From anyone but a TV it is dropped: a phone
    // has `preset` already.
    if (message.type === 'tv-pick') {
      const pick = from === 'tv' ? tvRemote.pick(socket, message) : null;
      if (pick) {
        guard.onPerformer(pick);
        broadcastTo('display', JSON.stringify(pick));
      }
      return;
    }
    // A TV's handshake: display → the one TV it names, TV → its own display
    // with its id added. A TV says nothing else but its pick (above): it
    // watches, and a patch from it must never reach the show as a phone's would.
    if (message.type === 'tv-signal' && (from === 'display' || from === 'tv')) {
      const signal = message.signal;
      if (!signal || typeof signal !== 'object' || typeof signal.kind !== 'string') return;
      if (from === 'display') {
        const tv = clientsOf('tv').find(c => tvIds.get(c) === message.to && tvDisplay.get(c) === socket);
        if (tv) sendTo(tv, { type: 'tv-signal', signal });
      } else {
        const display = tvDisplay.get(socket);
        if (display) sendTo(display, { type: 'tv-signal', from: tvIds.get(socket), signal });
      }
      return;
    }
    if (from === 'tv') return;
    // The assistant's every message goes through the guard, and only what it
    // passes reaches the display. A picture request is looking, not touching,
    // so any mode on may ask.
    if (from === 'assistant') {
      let reply;
      if (assistantMode() === 'off') {
        reply = { ok: false, reason: 'the assistant is switched off' };
      } else if (message.type === 'pad-picture') {
        assistantWantsPicture = Date.now();
        broadcastTo('display', JSON.stringify({ type: 'pad-picture', width: Number(message.width) || 480 }));
        reply = { ok: true };
      } else if (message.type === 'assistant-still') {
        // One frame up to 1280 wide (PLAN 44c-4): looking too, so any mode.
        assistantWantsStill = Date.now();
        broadcastTo('display', JSON.stringify({ type: 'assistant-still', width: Number(message.width) || 1280 }));
        reply = { ok: true };
      } else if (message.type === 'assistant-updates') {
        // The Mac app's updates (PLAN 44k-18): the main process's, answered here and never sent to the display.
        reply = updatesCall(message, assistantMode(), appUpdates);
      } else if (message.type === 'assistant-outputs' && RELAY_OUTPUTS.includes(message.do)) {
        // OSC in, Syphon and their status (PLAN 44k-14): the relay's own, answered once the socket has bound.
        const outs = appOutputs ?? serverOutputs;
        const oscBefore = message.do === 'osc-in' ? outs.state()?.oscIn?.mode ?? 'off' : null;
        void outputsCall(message, assistantMode(), outs).catch((err) => ({ ok: false, reason: `the show could not: ${String(err?.message ?? err)}` })).then((r) => {
          if (oscBefore !== null && r?.ok) {
            if (message.mode !== 'network') assistantOpenedOsc = null;
            else if (oscBefore !== 'network' && assistantOpenedOsc === null) assistantOpenedOsc = oscBefore;
          }
          if (message.id !== undefined && socket.readyState === 1) socket.send(JSON.stringify({ type: 'assistant-reply', id: message.id, ...r }));
        });
        return;
      } else {
        // The guard hands the display the number its answer comes back under
        // (PLAN 44f-4): one of the relay's own, since each assistant numbers
        // its messages from 1, and two connected at once would otherwise be
        // settled by each other's answers.
        const n = ++answerSeq;
        if (message.id !== undefined) {
          answerTo.set(n, { socket, id: message.id, at: Date.now() });
          if (answerTo.size > 64) for (const [k, v] of answerTo) if (Date.now() - v.at > 10_000) answerTo.delete(k);
        }
        reply = guard.handle({ ...message, id: n }, assistantMode());
      }
      if (message.id !== undefined && socket.readyState === 1) socket.send(JSON.stringify({ type: 'assistant-reply', id: message.id, ...reply }));
      return;
    }
    // The display's word on an assistant's call (PLAN 44f-4, 44k-3, 44k-5):
    // to the assistant alone, and only from the display, so a phone cannot
    // tell the assistant a call was done that was not.
    if (message.type === 'assistant-answer') {
      const to = from === 'display' ? answerTo.get(message.answer) : undefined;
      if (to) {
        answerTo.delete(message.answer);
        if (to.socket.readyState === 1) to.socket.send(JSON.stringify({ ...message, answer: to.id }));
      }
      return;
    }
    // What only the guard may hand the display: a look the assistant made, and
    // the live stream. From a phone or a page they are dropped.
    if (ASSISTANT_ONLY.has(message.type)) return;
    if (from === 'display' && message.type === 'state') {
      let fullState = message.state;
      if (message.base !== undefined) {
        const prev = displayStates.get(socket);
        if (!prev || prev.v !== message.base) {
          sendTo(socket, { type: 'request-state' });
          return;
        }
        const nextSettings = message.state?.settings && prev.state?.settings
          ? { ...prev.state.settings, ...message.state.settings }
          : (message.state?.settings ?? prev.state?.settings);
        fullState = { ...prev.state, ...message.state, settings: nextSettings };
        displayStates.set(socket, { state: fullState, v: message.v ?? null });
      } else {
        displayStates.set(socket, { state: message.state, v: message.v ?? null });
      }
      guard.onDisplayState(fullState);
      let fullRaw = null;
      const getFullRaw = () => (fullRaw ??= message.base === undefined ? raw : JSON.stringify({ type: 'state', state: fullState, v: message.v }));
      if (clientsOf('assistant').length > 0) broadcastTo('assistant', getFullRaw());
      for (const client of clientsOf('controller', socket)) {
        const frame = (deltaControllers.has(client) && !needsFullState.has(client)) ? raw : getFullRaw();
        if (client.bufferedAmount > 1_000_000 && frame.length > 512) {
          needsFullState.add(client);
          continue;
        }
        needsFullState.delete(client);
        client.send(frame);
      }
      // The TVs hear the presets and the live one, and only when they change.
      const looks = tvRemote.onDisplayState(fullState);
      if (looks) for (const tv of clientsOf('tv')) sendTo(tv, looks);
      return;
    }
    // A still is the assistant's alone: a pad on Draw paints the stream, and
    // a 1280 picture a phone would drop unpainted is half a megabyte on its Wi-Fi.
    if (from === 'display' && message.type === 'picture' && message.still === true) {
      if (Date.now() - assistantWantsStill < 5000) broadcastTo('assistant', raw);
      return;
    }
    if (from === 'display' && message.type === 'picture' && Date.now() - assistantWantsPicture < 3000) broadcastTo('assistant', raw);
    // The show itself — settings and audio bands, thirty times a second —
    // goes only to the network displays; phones never see it.
    if (from === 'display' && message.type === 'cast') {
      broadcastTo('mirror', raw, socket);
      return;
    }
    // What colour the plate is. It goes to the lighting rig, not to phones —
    // twenty of these a second is noise on a control surface.
    if (from === 'display' && message.type === 'lights') {
      plate = {
        layers: Array.isArray(message.layers) ? message.layers.slice(0, 64) : [],
        master: typeof message.master === 'number' ? message.master : 1,
        sound: message.sound && typeof message.sound === 'object' ? message.sound : null,
        bands: Array.isArray(message.bands) ? message.bands.slice(0, 32) : null,
        bpm: typeof message.bpm === 'number' && Number.isFinite(message.bpm) ? message.bpm : 0,
        motion: message.motion && typeof message.motion === 'object' ? message.motion : null,
        zones: message.zones && typeof message.zones === 'object' ? message.zones : null,
      };
      if (oscOut) sendOscOut(encodeBundle(feedMessages(message)));
      deviceFeed.feed(message);
      addons.report(socket, message);
      return;
    }
    // A beat the plate pressed on, out to lights, gadgets and the VJ app at once: OSC
    // sends 1 now and 0 a twentieth of a second later, a button's press and release.
    if (message.type === 'beat') {
      if (from !== 'display') return;
      lightsOut.beat();
      deviceFeed.beat();
      addons.beat(socket);
      if (!oscOut) return;
      sendOscOut(encodeOsc('/chromaglass/out/beat', [1]));
      clearTimeout(beatRelease);
      beatRelease = setTimeout(() => { beatRelease = null; sendOscOut(encodeOsc('/chromaglass/out/beat', [0])); }, 50);
      beatRelease.unref?.();
      return;
    }
    // OSC out on, off or somewhere else, from the laptop's own page only, as
    // Link is: a phone pointing the show's feed at another machine is not a
    // remote's job.
    if (message.type === 'osc-out-enable') {
      if (from === 'display') setOscOut(message.on === true ? oscOutTarget(message.target) : null);
      return;
    }
    if (message.type === 'lights-out-config') {
      if (from === 'display') lightsOut.configure(message);
      else if (from === 'controller') {
        const live = {};
        if (message.ceiling !== undefined) live.ceiling = message.ceiling;
        if (message.energy !== undefined) live.energy = message.energy;
        if (Object.keys(live).length > 0) lightsOut.configure(live);
      }
      return;
    }
    if (message.type === 'lights-out-locate') {
      if (from === 'display' || from === 'controller') lightsOut.locate(message.on, undefined, message.groupId);
      return;
    }
    // Link on or off, from the laptop's own page only: a phone switching the
    // room's clock source is not a remote's job.
    if (message.type === 'link-enable') {
      if (from === 'display') setLink(message.on === true);
      return;
    }
    if (message.type === 'daw-names') {
      if (from === 'display') dawBridge.setNames(message.names);
      return;
    }
    if (message.type === 'daw-follow') {
      if (from === 'display') dawBridge.follow(message.instance);
      return;
    }
    if (from === 'mirror') return;   // a display only listens
    // A phone that dropped a delta it could not lay on what it holds (PLAN
    // 46p, the 12-06 review of #1205) asks for one whole snapshot. The relay
    // already keeps the last whole state of each display, laid up to the
    // version it last passed on, so it answers from that and the laptop does
    // nothing. Only with no copy (the first phone, a display just back) does
    // the laptop hear a request-state, and then at most once a second per
    // phone, so a phone stuck asking cannot make the laptop build a snapshot
    // every frame. The copy is answered at most once a second per phone as
    // well: a whole state is tens of kilobytes, and a phone looping on
    // resync (with two displays open, each numbering its own versions, every
    // delta from the other one misses: PLAN 46p-3) would otherwise pull one
    // every frame, which is what 46p took away.
    // An ask inside the second is not dropped but answered when the second
    // is up, since the phone asks once and then waits.
    if (message.type === 'resync') {
      if (from !== 'controller' || resyncPending.has(socket)) return;
      const answer = () => {
        resyncPending.delete(socket);
        if (socket.readyState !== 1) return;
        resyncAskedAt.set(socket, Date.now());
        const cached = [...displayStates.values()].at(-1);
        if (cached) {
          needsFullState.delete(socket);
          sendTo(socket, { type: 'state', state: cached.state, v: cached.v ?? undefined });
        } else {
          broadcastTo('display', JSON.stringify({ type: 'request-state' }));
        }
      };
      const wait = 1000 - (Date.now() - (resyncAskedAt.get(socket) ?? 0));
      if (wait <= 0) answer();
      else { resyncPending.add(socket); setTimeout(answer, wait).unref?.(); }
      return;
    }
    // Displays talk to phones; phones talk to displays. A phone's patch is
    // the performer's hand, which the assistant then leaves alone.
    if (from === 'controller') { guard.onPerformer(message); if (message.type === 'tilt') deviceGuard.tilted(); }
    broadcastTo(from === 'display' ? 'controller' : 'display', raw, socket);
  });

  socket.on('close', () => {
    clearTimeout(deadline);
    const role = roles.get(socket);
    if (role && role !== 'unknown') console.log(`  ${role} disconnected`);
    if (role === 'controller') {
      const count = [...wss.clients].filter(c => c !== socket && roles.get(c) === 'controller').length;
      if (count === 0 && clientsOf('assistant', socket).length === 0) displayStates.clear();
      broadcastTo('display', JSON.stringify({ type: 'controllers', count }));
    }
    if (role === 'mirror') {
      const count = [...wss.clients].filter(c => c !== socket && roles.get(c) === 'mirror').length;
      broadcastTo('display', JSON.stringify({ type: 'mirrors', count }));
    }
    if (role === 'pairing' && pairing.drop(socket)) tellPairing();
    if (role === 'guest' && guests.drop(socket)) tellGuestsSoon();
    if (role === 'device' || role === 'device-pairing') {
      if (deviceGone(socket)) tellDevicesSoon();
    }
    if (role === 'tv') {
      const display = tvDisplay.get(socket);
      if (display) sendTo(display, { type: 'tv-leave', id: tvIds.get(socket) });
    }
    // A display gone: its TVs move to another, or hear the show is off.
    if (role === 'display') {
      displayStates.delete(socket);
      addons.gone(socket);
      // No plate, no light: the last colours a closed display sent were resent to the rig for good (review 2026-12-27, B4).
      if (![...wss.clients].some(c => c !== socket && roles.get(c) === 'display')) plate = { layers: [], master: 0 };
      for (const tv of clientsOf('tv')) if (tvDisplay.get(tv) === socket) pairTv(tv, socket);
      // The phones are told too. Nothing else says it: their own link is to this server and stays up, so the last thing the show
      // said would stand on the phone as if it were still being said (the Ready list kept its green lines with the laptop's lid shut).
      const count = [...wss.clients].filter(c => c !== socket && roles.get(c) === 'display').length;
      broadcastTo('controller', JSON.stringify({ type: 'displays', count }));
    }
    // The last assistant gone: nothing it started keeps gliding.
    if (role === 'assistant') {
      const count = [...wss.clients].filter(c => c !== socket && roles.get(c) === 'assistant').length;
      if (count === 0 && clientsOf('controller', socket).length === 0) displayStates.clear();
      broadcastTo('display', JSON.stringify({ type: 'assistants', count }));
      if (count === 0) guard.stop();
    }
  });
});

// ── OSC in ─────────────────────────────────────────────────────────────
// The reader and the address space are `osc.js`, beside the writer OSC out uses.
const isPrivateAddress = (a) => /^(127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|::1$|fe80:|fc|fd)/.test(a) || a === '::ffff:127.0.0.1' || /^::ffff:(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(a);

let oscStatus = 'off';
let oscSocket = null;
/**
 * Listen for OSC on `port` at `host`, or stop listening (port 0). Closing and
 * opening the socket here, not restarting the server, is what lets the Mac
 * app's menu change who can drive the show without dropping the phones that
 * are already connected to it. Resolves to `oscState()` once the socket has bound or failed.
 */
/** One OSC message, read and stamped, to the display. */
const passOsc = (out) => { guard.onPerformer(out); broadcastTo('display', JSON.stringify(out)); };
/** The OSC messages waiting for their time tag, in its order (PLAN 54i-2e; server/osc.js makeOscLine). */
const oscLine = makeOscLine(passOsc);
export function setOsc(port, host = '127.0.0.1') {
  const old = oscSocket;
  oscSocket = null;
  oscStatus = 'off';
  try { old?.close(); } catch { /* already closed */ }
  if (!(port > 0)) return Promise.resolve(oscStatus);
  const udp = createSocket({ type: 'udp4', reuseAddr: true });
  oscSocket = udp;
  let bound = () => {};
  udp.on('error', (err) => {
    if (oscSocket === udp) { oscStatus = `off (${err.code ?? err.message})`; oscSocket = null; }
    try { udp.close(); } catch { /* already */ }
    bound();
  });
  udp.on('message', (buf, rinfo) => {
    if (!isPrivateAddress(rinfo.address) || !proLinks()) return;
    // Read the clocks first: the hands below are stamped on this server's
    // clock (PLAN 54i-2b), from the bundle's time tag when it has one young
    // enough to trust and from this moment when not (server/osc.js oscHandAt).
    const receivedAt = performance.now();
    const unixNow = Date.now();
    let msgs;
    try { msgs = readOsc(buf); } catch { return; }
    // Collect every valid message in the datagram before asking the line for
    // room (PLAN 54i-2e-straddle). Asking message by message split any bundle
    // that arrived with fewer places left than it had messages: the first part
    // waited for its tag while the rest went at arrival, so a drop could land
    // before the colour change beside it in the same bundle. Asking once via
    // `holdAll` keeps the whole bundle together: either all of its future-
    // tagged messages wait (each at its own tag, so a nested bundle keeps its
    // own time), or none do and the whole datagram goes at arrival in written
    // order. Held items carry `receivedAt + lead` on a copy so a refused bundle
    // keeps `e.out` clean for `oscHandAt` (which stamps future tags at arrival,
    // never with the later time they could not wait for).
    const ready = [];
    for (const m of msgs) {
      const out = oscToMessage(m, OSC_IN);
      if (!out) continue;
      // A tag ahead of now is a time to act, not a time that has passed
      // (PLAN 54i-2e, server/osc.js oscLeadOf): the message waits here for its
      // lead and its hand is stamped with the moment it was due, which is
      // when it goes. Every message is held, settings and cues too, so a
      // bundle that sets a colour and then drops keeps its order.
      const lead = oscLeadOf(m.time, unixNow);
      // Hands and setting patches carry the sender's time on the server's clock
      // (PLAN 54i-2b, 54i-2d-osc); tilt stays unstamped as a held pose.
      const stamped = out.type === 'blow' || out.type === 'drop' || out.type === 'press' || out.type === 'patch';
      ready.push({ time: m.time, lead, out, stamped });
    }
    const toHold = ready.filter((e) => e.lead > 0);
    const held = toHold.length > 0 && oscLine.holdAll(toHold.map((e) => {
      const due = receivedAt + e.lead;
      return { time: e.time, due, item: e.stamped ? { ...e.out, at: due } : e.out };
    }));
    for (const e of ready) {
      if (held && e.lead > 0) continue;
      if (e.stamped) e.out.at = oscHandAt(e.time, receivedAt, unixNow);
      passOsc(e.out);
    }
  });
  return new Promise((done) => {
    bound = () => done(oscStatus);
    udp.bind(port, host, () => { if (oscSocket === udp) oscStatus = `udp ${host}:${port}`; bound(); });
  });
}
/** What the OSC socket is doing (`setOsc` resolves to the same words once it has bound or failed), for the Mac app's menu: `off`, `off (EADDRINUSE)` or `udp host:port`. */
export const oscState = () => oscStatus;
setOsc(OSC_PORT, OSC_BIND);

// ── Art-Net ─────────────────────────────────────────────
//
// Out: the display tells us what colour each layer of the plate is, twenty
// times a second, and that becomes a universe of DMX. The par cans wash the
// room in whatever the dye is doing rather than in whatever somebody set
// before the doors opened. See `artnet.js` for why this lives here and not in
// the browser.
//
// In: a lighting desk drives settings, the same way OSC does, for a show
// where the desk is the thing with the running order in it.
const ARTNET_IN = parseInMap(process.env.ARTNET_IN);
const ARTNET_IN_UNIVERSE = artnetInUniverse();
const ARTNET_IN_PORT = artnetInPort();
/** The last thing the display said about the plate, resent at the frame rate. */
let plate = { layers: [], master: 0 };

const lightsOut = createLightsOut({
  initial: artnetConfig(),
  proLinks,
  getPlate: () => plate,
  onState: (msg) => { broadcastTo('display', msg); broadcastTo('controller', msg); },
  createUdp: () => createSocket({ type: 'udp4', reuseAddr: true }),
});

if (ARTNET_IN.size > 0) {
  const seen = new Map();
  const listen = createSocket({ type: 'udp4', reuseAddr: true });
  listen.on('error', () => { try { listen.close(); } catch { /* already */ } });
  listen.on('message', (buf, rinfo) => {
    if (!isPrivateAddress(rinfo.address) || !proLinks()) return;
    // Art-Net carries no timetag, so stamp its setting patch on arrival on the
    // server's clock (PLAN 54i-2d-osc).
    const receivedAt = performance.now();
    const packet = decodeArtDmx(buf);
    // Our own output, if we are broadcasting into the same universe we listen
    // on: taking it back in would be a loop that slowly walks every mapped
    // setting to whatever the fixture channel happens to hold.
    const outUni = lightsOut.activeUniverse();
    if (!packet || (outUni !== null && packet.universe === outUni)) return;
    // A lighting network carries every universe its desk drives, and each of
    // them would otherwise be read as ours: a dimmer rack's universe on
    // channel 1 walking audioImpact to whatever the house lights are at.
    // ARTNET_IN_UNIVERSE names the one the desk sends us; unset, any universe
    // is heard, as before, for a desk that drives nothing else.
    if (ARTNET_IN_UNIVERSE !== null && packet.universe !== ARTNET_IN_UNIVERSE) return;
    const settings = patchFromUniverse(packet.data, ARTNET_IN, seen);
    if (settings) {
      const msg = { type: 'patch', settings, at: receivedAt };
      guard.onPerformer(msg);
      broadcastTo('display', JSON.stringify(msg));
    }
  });
  listen.bind(ARTNET_IN_PORT, '0.0.0.0');
}

// ── Ableton Link ───────────────────────────────────────────────────────
//
// The music's tempo and bar from Live, Bitwig, Traktor or an iPad's AUM, on
// the network the show server is already on (`abletonLink.js`, PLAN.md
// 13.5-link). Off until the laptop's page switches it on, so a show server
// never shows up in somebody's Link session uninvited.
//
// The reading goes to the displays twenty times a second: the beat as Link
// counts it at the moment of sending, which the page stamps on arrival. On
// the one machine the socket is well under a millisecond and the page keeps
// the earliest-arriving stamp (`TempoSource.linkReading`), so a late frame
// does not drag the phase. A beat at 200 bpm is 300 ms; a twentieth of a
// second between readings is only how fast a tempo change is heard.
//
// Pro, beside OSC and Art-Net (PLAN.md 13.5-link-gate, 34a-7a): asked below
// Pro, the server stays out of the session and says why (`locked`), so the
// page's switch can say "needs Pro" rather than "off" with no reason. The
// Mac app's menu hears every change (`onLinkChange`), so its tick is the
// server's state and never a guess.
let link = null;
let linkTimer = null;
let linkListener = null;
const linkMessage = () => JSON.stringify(link ? { type: 'link', on: true, ...link.reading() } : { type: 'link', on: false, peers: 0, bpm: 0, beat: null, playing: false, ...(proLinks() ? {} : { locked: true }) });
/** Whether the show server is in a Link session's room now, for the Mac app's Show menu. */
export const linkOn = () => link !== null;
/** One listener (the Mac app's menu), told on/off whenever Link opens or closes. */
export function onLinkChange(fn) { linkListener = typeof fn === 'function' ? fn : null; }
const tellLink = () => { try { linkListener?.(link !== null); } catch { /* the menu's trouble is not the server's */ } };
function setLink(on) {
  if (on && !proLinks()) on = false;
  // Told even when nothing changed: the Mac app's checkbox ticks itself on a
  // click, and a refusal below Pro has to untick it.
  if (on === (link !== null)) { broadcastTo('display', linkMessage()); tellLink(); return; }
  if (on) {
    link = startLink({ onError: (err) => console.log(`  Ableton Link: ${err.code ?? err.message}`) });
    linkTimer = setInterval(() => broadcastTo('display', linkMessage()), 50);
    linkTimer.unref?.();
    console.log('  Ableton Link:       on (following the session on this network)');
  } else {
    clearInterval(linkTimer);
    link.stop();
    link = null;
    console.log('  Ableton Link:       off');
  }
  broadcastTo('display', linkMessage());
  tellLink();
}

const DAW_RELAY_MS = 10;
const sendToDisplays = (raw, opts) => {
  for (const c of wss.clients) {
    if (c.readyState === 1 && roles.get(c) === 'display' && c.bufferedAmount <= 1_000_000) {
      c.send(raw, opts);
    }
  }
};
const dawSlotSentAt = new Map();
const dawPendingSlots = new Map();
let dawSlotTimer = null;
let dawTransportSentAt = -Infinity;
let dawPendingTransport = null;
let dawTransportTimer = null;
let dawFollowedInstance = null;
const flushDawSlots = () => {
  dawSlotTimer = null;
  const now = Date.now();
  for (const [slot, msg] of dawPendingSlots) {
    dawSlotSentAt.set(slot, now);
    sendToDisplays(JSON.stringify(msg));
  }
  dawPendingSlots.clear();
};
const flushDawTransport = () => {
  dawTransportTimer = null;
  const msg = dawPendingTransport;
  dawPendingTransport = null;
  if (!msg) return;
  dawTransportSentAt = Date.now();
  sendToDisplays(JSON.stringify(msg));
};

const dawBridge = startDawBridge({
  port: DAW_BRIDGE_PORT,
  homeLinks,
  onMessage: (m) => {
    if (m.type === 'daw-slot') {
      const now = Date.now();
      const last = dawSlotSentAt.get(m.slot) ?? -Infinity;
      if (now - last >= DAW_RELAY_MS && !dawPendingSlots.has(m.slot)) {
        dawSlotSentAt.set(m.slot, now);
        sendToDisplays(JSON.stringify(m));
      } else {
        dawPendingSlots.set(m.slot, m);
        if (!dawSlotTimer) {
          dawSlotTimer = setTimeout(flushDawSlots, Math.max(1, DAW_RELAY_MS - (now - last)));
          dawSlotTimer.unref?.();
        }
      }
      return;
    }
    if (m.type === 'daw-transport') {
      const now = Date.now();
      if (now - dawTransportSentAt >= DAW_RELAY_MS && !dawPendingTransport) {
        dawTransportSentAt = now;
        sendToDisplays(JSON.stringify(m));
      } else {
        dawPendingTransport = m;
        if (!dawTransportTimer) {
          dawTransportTimer = setTimeout(flushDawTransport, Math.max(1, DAW_RELAY_MS - (now - dawTransportSentAt)));
          dawTransportTimer.unref?.();
        }
      }
      return;
    }
    if (!m.on || m.instance !== dawFollowedInstance) {
      if (dawSlotTimer) { clearTimeout(dawSlotTimer); dawSlotTimer = null; }
      if (dawTransportTimer) { clearTimeout(dawTransportTimer); dawTransportTimer = null; }
      dawPendingSlots.clear();
      dawPendingTransport = null;
      dawSlotSentAt.clear();
      dawTransportSentAt = -Infinity;
    }
    dawFollowedInstance = m.on ? (m.instance ?? null) : null;
    broadcastTo('display', JSON.stringify(m));
  },
  onBinary: (frame) => sendToDisplays(frame, { binary: true }),
});

// ── OSC out (PLAN.md 13.5-osc) ─────────────────────────────────────────
//
// The plate's colour, the ear's readings and the beat, out to a VJ app, the
// way Art-Net sends the colour to the rig: the page reports them in its
// `lights` message twenty times a second and each beat as it lands (`beat`),
// and they leave here as OSC because a page cannot send UDP. Off until the
// laptop's own page switches it on (Settings, Sound: OSC out) or OSC_OUT names
// a target at launch; Pro, like OSC in, and asked per packet the same way.
//
// One bundle per report, not thirty packets: thirty-odd addresses twenty
// times a second is six hundred datagrams a second on a venue's Wi-Fi if sent
// apart, and every receiver we name (Resolume, VDMX, TouchDesigner, Max,
// TouchOSC) unpacks a bundle. The beat goes alone and at once, so it is not
// held for the next report: a strobe on the kick that lands up to 50 ms late
// is a strobe off the kick.
let oscOut = null;   // { host, port, socket }
let oscOutSays = 'off';
// Switched off on purpose (by the page or the Mac app), as against off because
// this server has just started: the page re-asks only in the second case, so a
// relaunched server comes back on and an operator's "off" stays off.
let oscOutStopped = false;
let beatRelease = null;
const oscOutMessage = () => JSON.stringify({
  type: 'osc-out', on: oscOut !== null, target: oscOut ? `${oscOut.host}:${oscOut.port}` : null,
  pro: proLinks(), says: oscOutSays, stopped: oscOutStopped,
});
const sendOscOut = (packet, o = oscOut) => {
  if (!o || !proLinks()) return;
  // A send's own failure (EHOSTUNREACH, ENETUNREACH: the VJ machine's Wi-Fi
  // gone) comes to this callback and not to 'error', so it is treated here as
  // the socket's error is, and said, rather than streaming on into nothing.
  // ECONNREFUSED, a port with nobody listening yet, is not one: Resolume opened
  // after the show is the ordinary order.
  o.socket.send(packet, o.port, o.host, (err) => { if (err && err.code !== 'ECONNREFUSED') o.fail(err); });
};
/** Send OSC out to `{ host, port }`, or stop (null). Exported for the Mac app, beside `setOsc`. */
export function setOscOut(target) {
  const old = oscOut;
  // A beat's 1 already sent is released on the target that got it, or a VJ
  // app's button switched off inside those 50 ms stays pressed.
  // The socket closes once that 0 has left: closed straight after a send, the
  // datagram is dropped (the first run of `npm run oscout` caught a lone 1).
  const close = () => { try { old?.socket.close(); } catch { /* already */ } };
  if (beatRelease && old && proLinks()) {
    clearTimeout(beatRelease); beatRelease = null;
    old.socket.send(encodeOsc('/chromaglass/out/beat', [0]), old.port, old.host, close);
  } else close();
  oscOut = null;
  oscOutSays = 'off';
  oscOutStopped = !target;
  if (target) {
    const socket = createSocket({ type: 'udp4' });
    const mine = { ...target, socket };
    mine.fail = (err) => {
      if (oscOut === mine) { oscOut = null; oscOutSays = `off (${err.code ?? err.message})`; broadcastTo('display', oscOutMessage()); }
      try { socket.close(); } catch { /* already */ }
    };
    socket.on('error', mine.fail);
    // A target like 192.168.1.255 reaches every VJ machine on the network,
    // which a socket has to ask for.
    socket.bind(() => { try { socket.setBroadcast(true); } catch { /* unicast only */ } });
    oscOut = mine;
    oscOutSays = `udp ${target.host}:${target.port}`;
  }
  broadcastTo('display', oscOutMessage());
  return oscOutSays;
}
/** What OSC out is doing: `off`, `off (EHOSTUNREACH)` or `udp host:port`. */
export const oscOutState = () => oscOutSays;
const OSC_OUT_AT_LAUNCH = oscOutTarget(process.env.OSC_OUT);
if (OSC_OUT_AT_LAUNCH) setOscOut(OSC_OUT_AT_LAUNCH);

// ── Startup banner ─────────────────────────────────────────────────────

/**
 * A port that is already taken is the ordinary way this fails — a show server
 * still running in another window, or a `npm run dev` on the same port — and
 * without a handler here it arrives as an unhandled 'error' event: twelve
 * lines of Node stack ending in EADDRINUSE. That is a poor thing to have to
 * read in a dark room five minutes before a set, so it says what happened and
 * what to do about it instead. The OSC socket already degrades to "off" rather
 * than taking the show down with it.
 */
const portTaken = (err) => {
  if (err.code !== 'EADDRINUSE') throw err;
  console.error(`\n  Port ${PORT} is already in use, so the show server did not start.\n`);
  console.error('  Something is already listening there — most likely a show server still');
  console.error('  running in another window (look for the one printing a show key), or a');
  console.error('  "npm run dev".\n');
  console.error(`  Take the port back:   lsof -ti tcp:${PORT} | xargs kill`);
  console.error(`  Or use another one:   PORT=${PORT + 1} npm run remote\n`);
  console.error('  Nothing else was changed, and anything already deployed is unaffected.\n');
  process.exit(1);
};
// Both of them: `ws` attaches to the http server and re-emits its listen error
// on itself, and it is that copy which goes unhandled and prints the stack.
// Handling only the http server looks right and changes nothing.
server.on('error', portTaken);
wss.on('error', portTaken);

/*
  The https port is taken first and is never a reason to stop the show: if
  something else holds it, the server says why and runs http only, as before.
  The http port is listened on once that is settled, so the addresses printed
  below are only ones that answer.
*/
const tlsReady = new Promise((settle) => {
  if (!tlsServer) { settle(); return; }
  tlsServer.once('error', (e) => {
    tlsWhyNot = e?.code === 'EADDRINUSE' ? `port ${HTTPS_PORT} is in use (HTTPS_PORT=<another> moves it)` : String(e?.message ?? e);
    tlsServer = null;
    settle();
  });
  tlsServer.listen(HTTPS_PORT, '0.0.0.0', () => settle());
});
await Promise.all([tlsReady, dawBridge.ready]);
// The Bonjour advert, so a TV app finds this show by itself (PLAN 12-tv-2,
// `bonjour.js`). CHROMAGLASS_BONJOUR=0 keeps it quiet.
let bonjour = null;
let oscQueryBonjour = null;
/** Send the rig its dark frame and stop, for a quit (`lightsRelease.js`); `done` when it has left. Electron ends by its own quit, so only a plain Node process takes the signals. */
export const stopLights = (done) => lightsOut.stop(done);
if (!process.versions.electron) releaseOnSignals(stopLights);
/** Say goodbye on the network, for the Mac app's quit. */
export const stopBonjour = () => {
  bonjour?.stop(); bonjour = null;
  oscQueryBonjour?.stop(); oscQueryBonjour = null;
};
/**
 * The same show on IPv6, for the cable. An iPad plugged in by USB-C has its
 * link-local IPv6 address the moment the link is up, while the 169.254 address
 * IPv4 falls back on takes many seconds to settle and changes when the cable
 * is jogged; a browser given the laptop's name tries both and takes the first
 * that answers. Until 2026-12-25 only IPv4 was listened on, so the quick one
 * was always refused.
 *
 * A second listener and not one dual-stack socket on `::`, so that nothing
 * about the IPv4 door changes, and so that this one failing (a machine with
 * IPv6 turned off, a container) costs a line in the log and not the show. It
 * opens to this link and network only (`nearbyIpv6`). `CHROMAGLASS_IPV6=0`
 * leaves it closed.
 */
const listenIpv6 = () => {
  if (process.env.CHROMAGLASS_IPV6 === '0') return;
  const server6 = createServer(handle);
  server6.on('upgrade', upgrade);
  server6.on('connection', (socket) => { if (!nearbyIpv6(socket.remoteAddress)) socket.destroy(); });
  server6.on('error', (error) => console.log(`  IPv6:               off (${error.code ?? error.message}); a wired iPad still connects over IPv4, a little later`));
  server6.listen({ port: PORT, host: '::', ipv6Only: true });
};
server.listen(PORT, '0.0.0.0', () => {
  if (process.env.CHROMAGLASS_BONJOUR !== '0') {
    const label = instanceLabel(hostname());
    bonjour = advertise({ port: PORT, id: pairing.showId(), name: label });
    oscQueryBonjour = advertise({ port: PORT, id: pairing.showId(), name: label, serviceType: OSCQUERY_SERVICE_TYPE, txt: { path: '/oscquery' } });
  }
  const hosts = lanAddresses();
  console.log('\n  ChromaGlass show server\n');
  console.log(`  Show key:           ${SHOW_KEY}${process.env.SHOW_KEY ? '' : '  (kept between launches; delete server/.show-key for a new one)'}`);
  console.log(`  Laptop (the show):  http://localhost:${PORT}/`);
  if (oscOut) console.log(`  OSC out:            ${oscOutSays}  (/chromaglass/out/colour, /sound, /band, /bpm, /beat; docs/osc.md)`);
  if (lightsOut.config().on) { const a = lightsOut.config(); console.log(`  Art-Net out:        ${lightsOut.status()}  (${a.count} x ${a.order} from channel ${a.start}, ${a.rate} fps)`); }
  if (ARTNET_IN.size > 0) console.log(`  Art-Net in:         udp port ${ARTNET_IN_PORT}${ARTNET_IN_UNIVERSE === null ? '' : ` universe ${ARTNET_IN_UNIVERSE}`}  (${[...ARTNET_IN].map(([c, m]) => `${c}->${m.key}`).join(', ')})`);
  if (OSC_PORT > 0) console.log(`  OSC in:             udp port ${OSC_PORT}${OSC_BIND === '0.0.0.0' ? '' : ` on ${OSC_BIND}`}  (/chromaglass/setting/<key> <n>, /chromaglass/action/<name>, /chromaglass/preset <id>, /blow /drop /press /wall/blow /wall/drop /wall/press /tilt /dye; every address: docs/osc.md)`);
  if (OSC_IN.size > 0) console.log(`  OSC in map:         ${[...OSC_IN].map(([from, m]) => `${from}->${m.to}${m.range ? ` (${m.range.inLo}..${m.range.inHi}->${m.range.outLo}..${m.range.outHi})` : ''}`).join(', ')}`);
  if (DAW_BRIDGE_PORT > 0) {
    const bridgeSays = dawBridge.status();
    if (bridgeSays.startsWith('udp ')) console.log(`  DAW bridge:         ${bridgeSays}  (/chromaglass/bridge/hello, /slot, /transport, /pcm, /bye; docs/dawbridge.md)`);
    else console.log(`  DAW bridge:         ${bridgeSays}  (port ${DAW_BRIDGE_PORT} did not bind)`);
  }
  if (hosts.length === 0) {
    console.log('  No LAN address found — is this machine on a network?');
  } else {
    for (const host of hosts) {
      console.log(`  Phone (the remote): http://${host}:${PORT}/?remote=1&key=${SHOW_KEY}`);
      if (tlsServer) console.log(`  Network display:    https://${host}:${HTTPS_PORT}/?cast=true&key=${SHOW_KEY}`);
      console.log(`  TV at home:         http://${host}:${PORT}/tv?key=${SHOW_KEY}`);
    }
  }
  void localName.ready.then((ownName) => {
    if (ownName) console.log(`  By name:            http://${ownName}:${PORT}/?remote=1&key=${SHOW_KEY}  (over a USB-C cable or the Wi-Fi, whichever is there)`);
  });
  listenIpv6();
  if (tlsServer) console.log('  (A network display\'s browser warns once that the connection is not private: Advanced, then Proceed.)');
  else console.log(`  Network displays need https, which is off: ${tlsWhyNot || 'HTTPS_PORT=0'}.`);
  console.log('\n  Same Wi-Fi: use the addresses above. Across buildings, other access points');
  console.log('  or the internet: run "npm run tunnel" in another window and use the https');
  console.log(`  address it prints, with ?cast=true&key=${SHOW_KEY} or ?remote=1&key=${SHOW_KEY}.\n`);
});

// The show server as the native Mac app's helper (PLAN.md 13-native-1).
//
// The Electron app imports `server/remote-server.js` into its own main process, so a
// fault in the server is a fault in the app, and the popup that follows lands on the
// performer's screen. The native app runs the same file, unchanged, in a process of
// its own: this wrapper is all that process adds. It does four things the server was
// never asked to do, because a terminal does them for `npm run show`:
//
//  - **Picks the port.** 3000, which is what `npm run show` uses and so what a phone
//    set up before already has, or the next free of twenty (desktop/main.js's rule,
//    and its probe: listen on every interface, the way the server will). A restart
//    after a crash is told to wait for the *same* port (`CHROMAGLASS_PORT_EXACT`),
//    because the page's storage belongs to its origin, port included: coming back on
//    3001 would be coming back to an empty set of looks.
//  - **Says when it is up**, on stdout, as one line the app parses: `cgshell {json}`.
//    Everything else the server prints (its banner, which holds the show key) is left
//    for the app to drop.
//  - **Reads the licence** the way desktop/main.js does before the server starts, so
//    the page's door (AppLicenceGate.tsx) is told at once what the Mac holds.
//  - **Dies with the app.** The app holds the other end of stdin and never writes to
//    it. When the app goes, however it goes (quit, crash, `kill -9`), that end closes
//    and this process stops, so no orphan keeps port 3000 from the next launch.
//
// Node only, no dependencies beyond the server's own. Where the files are comes in
// by environment, as everything else the server reads does.

import { createServer } from 'node:net';
import { networkInterfaces } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const say = (o) => process.stdout.write(`cgshell ${JSON.stringify(o)}\n`);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const root = process.env.CHROMAGLASS_SERVER_ROOT;
if (!root) {
  say({ event: 'failed', why: 'no CHROMAGLASS_SERVER_ROOT' });
  process.exit(2);
}

// The app is gone when this ends. Asked for before anything slow, so a parent that
// dies while the server is still starting is noticed too.
let server = null;
// The stage lights are let go of first (`server/lightsRelease.js`): `process.exit` would
// close the lights' socket with the room still lit, and a lighting node holds the last
// frame it heard for good. The server calls back when its dark frame has left, within a
// tick on a working network; the timer is for one that never answers, well inside the two
// seconds the app waits before it stops asking nicely.
let leaving = false;
const leave = () => {
  if (leaving) return;
  leaving = true;
  try { server?.stopBonjour?.(); } catch { /* going anyway */ }
  const out = () => process.exit(0);
  try {
    if (!server?.stopLights) { out(); return; }
    setTimeout(out, 500);
    server.stopLights(out);
  } catch { out(); }
};
process.stdin.on('end', leave);
process.stdin.on('close', leave);
process.stdin.on('error', leave);
process.stdin.resume();

// The same pipe carries what the app asks of the server (PLAN.md 13-native-2): one
// line of JSON a question, answered below once the server is up. In the Electron app
// the menu calls the server's exports directly, being in its process; here the menu
// is in another one, and this is the whole of what crosses.
const asked = [];
let answer = null;
let unread = '';
process.stdin.on('data', (chunk) => {
  unread += String(chunk);
  for (let at = unread.indexOf('\n'); at >= 0; at = unread.indexOf('\n')) {
    const line = unread.slice(0, at);
    unread = unread.slice(at + 1);
    let said = null;
    try { said = JSON.parse(line); } catch { /* not ours */ }
    if (!said || typeof said !== 'object') continue;
    if (answer) void answer(said); else asked.push(said);
  }
});

const portFree = (port) => new Promise((done) => {
  const probe = createServer();
  probe.once('error', () => done(false));
  probe.listen(port, '0.0.0.0', () => probe.close(() => done(true)));
});

const first = Number(process.env.CHROMAGLASS_PORT_FIRST) || 3000;
let port = 0;
if (process.env.CHROMAGLASS_PORT_EXACT === '1') {
  // The helper that held this port a moment ago may still be letting go of it.
  for (let i = 0; i < 50 && !port; i++) {
    if (await portFree(first)) port = first; else await sleep(100);
  }
} else {
  for (let p = first; p < first + 20 && !port; p++) if (await portFree(p)) port = p;
}
if (!port) {
  say({ event: 'failed', why: 'port', first });
  process.exit(3);
}
process.env.PORT = String(port);

let license = { valid: false, tier: 'free', email: null, id: null, exp: null, packs: [], error: null, enforced: false };
try {
  const { createServerLicenseManager } = await import(pathToFileURL(join(root, 'server-license.js')).href);
  const mgr = createServerLicenseManager({ filePath: process.env.CHROMAGLASS_LICENSE_FILE });
  await mgr.initFromEnv();
  const st = await mgr.currentStatus();
  let error = null;
  if (process.env.CHROMAGLASS_LICENSE_KEY && !st.valid) {
    const { verifyLicenseKey } = await import(pathToFileURL(join(root, 'license-key.js')).href);
    error = (await verifyLicenseKey(process.env.CHROMAGLASS_LICENSE_KEY)).error ?? 'invalid-signature';
  }
  license = { valid: st.valid, tier: st.tier, email: st.email, id: st.id, exp: st.exp, packs: st.packs ?? [], error, enforced: st.enforced };
} catch (err) {
  say({ event: 'note', what: `licence not read: ${String(err?.message ?? err)}` });
}

try {
  server = await import(pathToFileURL(join(root, 'remote-server.js')).href);
} catch (err) {
  say({ event: 'failed', why: `server: ${String(err?.message ?? err)}` });
  process.exit(4);
}

// Up means it answers, not that the import returned: the app opens its window on this line.
let info = null;
for (let i = 0; i < 150 && !info; i++) {
  try {
    const res = await fetch(`http://127.0.0.1:${port}/remote-info.json`, { cache: 'no-store' });
    if (res.ok) info = await res.json();
  } catch { /* not listening yet */ }
  if (!info) await sleep(100);
}
if (!info) {
  say({ event: 'failed', why: 'the show server did not answer', port });
  process.exit(5);
}
say({
  event: 'ready',
  port,
  httpsPort: typeof info.httpsPort === 'number' && info.httpsPort > 0 ? info.httpsPort : null,
  pid: process.pid,
  license,
});

// What the Show menu is drawn from, said whenever it changes (the core's ShowMenu).
// `pro` is desktop/main.js `isProTier`, word for word: the server's own reading of the
// key it holds when it has one, the key read at launch when it has not, and with
// neither, open only where no sign-in was asked for. Looked at every second because a
// key can be put in or taken out from the page at any time, and the addresses change
// when the laptop joins the venue's Wi-Fi.
const asksSignIn = Boolean(process.env.CHROMAGLASS_REQUIRE_SIGNIN);
const lan = () => Object.values(networkInterfaces()).flat().filter((n) => n && n.family === 'IPv4' && !n.internal).map((n) => n.address);
// `assistant` is the switch's own word (the file in the data folder, or
// CHROMAGLASS_ASSISTANT over it), which is what the Electron menu ticks; whether the
// tier lets it act is the server's business, and the menu greys itself below Home.
// A switch the server cannot read is null, never 'off': the menu then keeps the tick
// it had rather than claiming Off, and a check cannot mistake a broken read for a
// refused write.
const assistantNow = () => {
  try { return server.assistantSwitchState?.()?.mode ?? null; } catch { return null; }
};
const stateNow = () => {
  let lt = null;
  try { lt = server.linkTier?.() ?? null; } catch { /* the server's own trouble */ }
  const known = lt && lt.tier !== null && lt.tier !== undefined;
  return {
    event: 'state',
    pro: known ? Boolean(lt.pro) : license.valid ? license.tier === 'pro' : !asksSignIn,
    tier: known ? String(lt.tier) : license.valid ? String(license.tier) : 'free',
    link: Boolean(server.linkOn?.()),
    osc: String(server.oscState?.() ?? 'off'),
    assistant: assistantNow(),
    hosts: lan(),
  };
};
let told = '';
const tell = () => {
  const now = stateNow();
  const text = JSON.stringify(now);
  if (text === told) return;
  told = text;
  say(now);
};
server.onLinkChange?.(() => tell());
setInterval(tell, 1000);
tell();

// Questions: `{ id, do: 'osc', port, bind }` opens, moves or closes the OSC socket
// (the server's own `setOsc`, which answers with the socket's state: "udp …" when it
// is listening, or why not). `{ id, do: 'assistant', mode }` sets the assistant switch
// through the server's own `setAssistantSwitch` (PLAN.md 44l-1c), which refuses any
// mode but off below Home and everything while CHROMAGLASS_ASSISTANT is set; the
// answer carries its `ok` and `why` and the switch as it now stands. Nothing else is
// askable; an unknown word is answered so, never run.
answer = async (said) => {
  const id = said.id ?? null;
  try {
    if (said.do === 'osc') {
      const port = Number(said.port) > 0 ? Number(said.port) : 0;
      const bind = said.bind === '0.0.0.0' ? '0.0.0.0' : '127.0.0.1';
      const state = await server.setOsc?.(port, bind);
      say({ event: 'answer', id, osc: String(state ?? 'off') });
      tell();
    } else if (said.do === 'assistant') {
      const done = server.setAssistantSwitch?.(String(said.mode ?? '')) ?? { ok: false, why: 'This show server has no assistant switch' };
      // `tier` is the server's own (null until its first read of the licence), so a
      // refusal can be told apart: Free refused, or no tier read yet.
      let tier = null;
      try { tier = server.linkTier?.()?.tier ?? null; } catch { /* the server's own trouble */ }
      say({ event: 'answer', id, ok: Boolean(done.ok), why: done.ok ? null : String(done.why ?? 'refused'), assistant: assistantNow(), tier });
      tell();
    } else {
      say({ event: 'answer', id, error: `unknown: ${String(said.do)}` });
    }
  } catch (err) {
    say({ event: 'answer', id, error: String(err?.message ?? err) });
  }
};
for (const said of asked.splice(0)) void answer(said);

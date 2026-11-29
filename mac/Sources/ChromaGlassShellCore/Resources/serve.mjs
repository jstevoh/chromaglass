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
const leave = () => {
  try { server?.stopBonjour?.(); } catch { /* going anyway */ }
  process.exit(0);
};
process.stdin.on('end', leave);
process.stdin.on('close', leave);
process.stdin.on('error', leave);
process.stdin.resume();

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

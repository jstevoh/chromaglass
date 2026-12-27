// Three Gate A rows the native Mac app had no line for (PLAN 54n-11 rows 4 and 7, 54n-10
// row 22).
//
// Part of `npm run macshell`: `gateInTheApp` is part 3's (a Mac only, under the film
// lock), `gateCore` is part 2's and runs wherever Node does. The Gate A list
// (docs/plan/54-gig-instrument-product-2.md, 54n-A) names, row by row, the line that
// proves a thing in the Electron app and the line that proves it in this one. Three
// rows had the code and no proof here:
//
//   row 4   the Mac stays awake through a show. AppDelegate.swift begins an activity
//           that forbids display sleep ("A show is on"); nothing had ever asked macOS
//           whether it holds. Electron has no line either (`powerSaveBlocker`), so this
//           is the first reading of it in either app.
//   row 7   closing the show's window, with a projector open, quits the app and frees
//           the show server's port. `npm run desktop` proves it for Electron ("quits");
//           the native check had only proved the helper follows an app that is killed.
//   row 22  the show's window joins the show server as the display, and a phone's change
//           reaches the plate. `npm run desktop` reads the server's own "display
//           connected"; the native app's server is a helper process whose output the
//           check never sees, and no native line had a phone in it at all.
//
// One launch answers all three, in an order the last one forces: a show that closes
// its own window never prints its answer (the app leaves with code 0 from
// `windowWillClose`, before the page's question returns), so the page hands what it
// gathered to this script over the door first, then asks for the close, and the close
// is judged from outside: the exit code, the time from the request, the port.
//
// How each is read, and why that way:
//
// Awake. `pmset -g assertions` lists what each process holds against sleep. The app's
// pid comes from the app (`check-pid`, ShowWindowCheck.swift), and only lines of that
// pid count: WebKit's media assertions mostly belong to its helper processes, which
// have their own. Mostly is not always (a web view can take a hold in the app's name),
// so of the pid's lines only a display hold under AppDelegate's reason counts
// (`holdsShow`): a display held awake by sound playing in the page cannot pass for
// the show's own. The reading has a control with a known answer on both sides: `caffeinate
// -d`, started here, must show a display assertion under its pid, and this script's
// own pid must show none. Without it a `pmset` whose layout had changed would read
// "none" for everything, and a bar that only ever sees "none" proves nothing when it
// later sees "none" for the app.
//
// Display and phone. A stand-in phone (a WebSocket of this script's, with the key the
// server tells the laptop) joins as a controller. The relay answers a joining phone
// with a display's state only when a display is joined and answers its request
// (server/remote-server.js: `request-state`, then the display's `state` forwarded), and
// only a display's own `state` ever writes that copy. So the join line is that state
// arriving; the phone line is the phone's patch showing in the page's own settings; and
// the two are tied to this page, not some other display, by the state the phone hears
// next carrying the patched value back. The setting is Audio Impact (a plain number;
// `npm run rig` and `npm run desktop` move the same one), set to a value it does not
// hold. This runs before any projector is opened, so the show's window is the only
// display there can be.
//
// Quits. Electron's server runs inside the app, so its port is free the moment the
// process is gone. Here the server is a helper the app stops on its way out
// (`AppDelegate.finish`, `ShowServer.stop`), so the same bind is tried for up to five
// seconds after the app's exit and the time it took is printed. The bind has its own
// control: tried while the show is open, it must be refused, or a bind that succeeds
// afterwards says nothing.
//
// What a session with no Mac can still prove (`gateCore`). Part 3's lines are read only
// when a Mac runs them, and a bar nobody has seen fail is a bar nobody knows can. So the
// two readings that are this script's own, not the app's, are played here against known
// answers: the `pmset` reader against a listing with two processes whose ids share
// their first digits, and the phone against the real show server
// (server/remote-server.js, started here) with a display that is absent, honest, deaf to
// the phone's change, or not the page being asked about, and with a wrong key. The same
// `phoneOf` and `displayLine` judge the app in part 3, so what passes there is what
// could have failed here. What this cannot reach is the app itself: that the activity
// holds, that the window's close ends the process, that the page is the display.

import { spawn, spawnSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { createServer as createTcp } from 'node:net';
import { join } from 'node:path';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
/** Electron's bar for "quits" (scripts/desktop.mjs): gone within fifteen seconds of the close. */
const QUIT_MS = 15_000;
/** How long the helper's port may take to come free after the app's exit. */
const PORT_MS = 5_000;

/**
 * The lines of `pmset -g assertions` one process owns, as `{ type, named }`.
 *
 * The listing "by owning process" reads
 *   `   pid 123(name): [0x…] 00:00:05 PreventUserIdleDisplaySleep named: "reason"`
 * A pid's line is matched on `pid <n>(` so 123 never reads 1234's.
 */
export const assertionsOf = (listing, pid) => listing.split('\n')
  .filter((l) => l.includes(`pid ${pid}(`))
  .map((l) => {
    const m = /\]\s+\S+\s+(\S+)\s+named:\s*"([^"]*)"/.exec(l);
    return m ? { type: m[1], named: m[2] } : { type: '', named: '', raw: l.trim() };
  });
const holdsDisplay = (rows) => rows.find((r) => /DisplaySleep/i.test(r.type)) ?? null;
/**
 * The reason AppDelegate gives macOS when a show starts (`beginActivity(..., reason:)`),
 * and the display hold that carries it.
 *
 * A display hold under the app's process is not yet the show's. The app's page is a web
 * view, and a web view that plays sound or video can take a display hold of its own, in
 * the app's name, for as long as it plays: with `holdsDisplay` alone the line read ok on
 * that one, with AppDelegate's hold deleted (the check's review, 2026-12-19). So the
 * line asks for the hold whose name carries the app's reason. "Carries", not "is": macOS
 * may print a reason with words of its own around it, and what tells the show's hold
 * from another's is the reason, not the rest.
 */
const SHOW_REASON = 'A show is on';
const holdsShow = (rows) => rows.find((r) => /DisplaySleep/i.test(r.type) && r.named.includes(SHOW_REASON)) ?? null;
const said = (rows) => (rows.length ? rows.map((r) => r.raw ?? `${r.type} "${r.named}"`).join('; ') : 'nothing');
const pmset = () => {
  const r = spawnSync('pmset', ['-g', 'assertions'], { encoding: 'utf8' });
  return r.status === 0 ? r.stdout : '';
};

/** Can this port be taken on every address, as the show server takes it? */
const bindable = (port) => new Promise((done) => {
  const s = createTcp();
  s.once('error', (err) => done({ ok: false, why: err.code ?? String(err) }));
  s.listen(port, '0.0.0.0', () => s.close(() => done({ ok: true, why: '' })));
});

/**
 * A stand-in phone: the laptop's own key (the server tells it only to this machine), a
 * controller's hello, then every `state` it is sent, kept in order.
 *
 * `join` waits for the first state and, only if one came, sends the phone's change:
 * a phone that was refused, or that no display answered, changes nothing, so a later
 * "the setting moved" cannot be this phone's doing.
 */
export const phoneOf = () => {
  let ws = null;
  let denied = null;
  const states = [];
  const near = (want) => (s) => typeof s.audioImpact === 'number' && Math.abs(s.audioImpact - want) <= 0.005;
  return {
    async join(port, want, { waitMs = 10_000, key = undefined } = {}) {
      const info = await fetch(`http://127.0.0.1:${port}/remote-info.json`, { cache: 'no-store' }).then((r) => r.json());
      ws = new WebSocket(`ws://127.0.0.1:${port}${info.path ?? '/remote-ws'}`);
      ws.onmessage = (event) => {
        let m = null;
        try { m = JSON.parse(String(event.data)); } catch { return; }
        if (m?.type === 'denied') denied = m.reason ?? 'denied';
        if (m?.type === 'state') states.push({ at: Date.now(), audioImpact: m.state?.settings?.audioImpact });
      };
      await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = () => no(new Error('the phone could not reach the show server')); });
      ws.send(JSON.stringify({ type: 'hello', role: 'controller', key: key ?? info.key }));
      for (const end = Date.now() + waitMs; Date.now() < end && !states.length && !denied; await sleep(50));
      const first = states[0] ?? null;
      if (first) ws.send(JSON.stringify({ type: 'patch', settings: { audioImpact: want } }));
      return { relay: info.chromaglass, key: !!info.key, denied, first: first?.audioImpact ?? null, joined: !!first };
    },
    async heard(want, { waitMs = 5_000 } = {}) {
      for (const end = Date.now() + waitMs; Date.now() < end && !states.some(near(want)); await sleep(50));
      return { heard: states.some(near(want)), states: states.length, last: states.at(-1)?.audioImpact ?? null };
    },
    close() { try { ws?.close(); } catch { /* gone */ } },
  };
};

/**
 * "The show window joined the show server as the display", from what the phone heard
 * and what the page holds: a display answered the phone's join, the state it sent is
 * this page's (its Audio Impact is the page's own), and the phone's change came back
 * in a later state. Any one of the three alone is some display; all three is this one.
 */
export const displayLine = (a) => {
  const p = a.phone ?? {};
  const same = typeof p.first === 'number' && typeof a.before === 'number' && Math.abs(p.first - a.before) <= 0.005;
  return {
    ok: p.joined === true && same && a.heard?.heard === true,
    detail: p.error ?? (p.denied ? `the phone was refused: ${p.denied}`
      : !p.joined ? `a phone joined ${p.relay ?? 'no relay'} on ${a.port} and no display answered it`
        : `the phone heard Audio Impact ${p.first} (the page holds ${a.before}), then ${a.heard?.heard ? a.want : `never ${a.want}`} back after its change (${a.heard?.states ?? 0} states, the last ${a.heard?.last})`),
  };
};

/** What the page runs. Each step that needs the world outside the page asks the harness for it. */
const question = (ctlPort) => `
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const ctl = (path) => fetch('http://127.0.0.1:${ctlPort}/' + path, { cache: 'no-store' }).then((r) => r.json(), (e) => ({ error: String(e) }));
  const app = (name, body = null) => window.webkit.messageHandlers.chromaglass.postMessage({ name, body });
  const out = {};
  try {
    const dbg = () => (window.chromaglassDebug ? window.chromaglassDebug() : null);
    for (let end = performance.now() + 60000; performance.now() < end; await sleep(250)) {
      out.frames = (dbg() && dbg().webgpu && dbg().webgpu.frames) || 0;
      if (out.frames > 120 && typeof window.chromaglassCastState === 'function') break;
    }
    const setting = (k) => window.chromaglassCastState().settings[k];

    // Row 4: what macOS says this process holds against sleep.
    out.pid = await app('check-pid');
    out.awake = await ctl('awake?pid=' + out.pid);

    // Row 22: a phone joins, hears the plate's state, changes a setting, hears it back.
    out.port = Number(location.port);
    out.before = setting('audioImpact');
    out.want = Math.abs(out.before - 0.63) < 0.05 ? 0.21 : 0.63;
    out.phone = await ctl('phone?port=' + out.port + '&want=' + out.want);
    for (let end = performance.now() + 5000; performance.now() < end; await sleep(100)) {
      out.after = setting('audioImpact');
      if (typeof out.after === 'number' && Math.abs(out.after - out.want) <= 0.005) break;
    }
    out.heard = await ctl('heard?want=' + out.want);

    // Row 7: a projector open, then the show's window closed as its red button closes it.
    window.open(location.origin + '/remote-info.json', 'cg-check-projector', 'popup,left=' + (screen.availLeft || 0) + ',top=' + (screen.availTop || 0) + ',width=800,height=450');
    await sleep(800);
    const seen = await app('check-windows');
    out.projectors = { listed: seen.projectors.length, open: seen.open };
    // The app that closes its show prints no answer: everything so far goes out by the door.
    await ctl('out?j=' + encodeURIComponent(JSON.stringify(out)));
    await ctl('closing?port=' + out.port);
    await app('check-close-show');
    await sleep(${QUIT_MS + 5000});
    out.stillOpen = true;
  } catch (e) { out.error = String(e && e.stack || e); }
  return JSON.stringify(out);`;

export async function gateInTheApp({ ask, check }) {
  // The awake reading's control, before the app is opened: a known holder and a known non-holder.
  const coffee = spawn('caffeinate', ['-d', '-t', '30'], { stdio: 'ignore' });
  await sleep(600);
  const listing = pmset();
  const held = holdsDisplay(assertionsOf(listing, coffee.pid));
  const mine = holdsDisplay(assertionsOf(listing, process.pid));
  coffee.kill();
  check('gate: the awake reading sees a display kept awake by caffeinate, and none kept by this script',
    !!held && !mine,
    `caffeinate (pid ${coffee.pid}): ${held ? `${held.type} "${held.named}"` : 'nothing listed'}; this script: ${mine ? `${mine.type} "${mine.named}"` : 'nothing'}`);

  let handed = null;
  let closingAt = 0;
  let busyWhileOpen = null;
  let helperPort = 0;
  const phone = phoneOf();
  const door = createServer(async (req, res) => {
    const url = new URL(req.url, 'http://127.0.0.1');
    let body = { ok: true };
    try {
      if (url.pathname === '/awake') {
        body = { rows: assertionsOf(pmset(), Number(url.searchParams.get('pid'))) };
      } else if (url.pathname === '/phone') {
        body = await phone.join(Number(url.searchParams.get('port')), Number(url.searchParams.get('want')));
      } else if (url.pathname === '/heard') {
        body = await phone.heard(Number(url.searchParams.get('want')));
        phone.close();
      } else if (url.pathname === '/out') {
        handed = JSON.parse(url.searchParams.get('j'));
      } else if (url.pathname === '/closing') {
        helperPort = Number(url.searchParams.get('port'));
        busyWhileOpen = await bindable(helperPort);
        closingAt = Date.now();
      }
    } catch (err) { body = { error: String(err?.message ?? err) }; }
    res.writeHead(200, { 'content-type': 'application/json', 'access-control-allow-origin': '*' });
    res.end(JSON.stringify(body));
  });
  await new Promise((r) => door.listen(0, '127.0.0.1', r));

  let got = null;
  let exitedAt = 0;
  try {
    got = await ask(question(door.address().port), { offline: false, timeoutMs: 240_000, extra: { CHROMAGLASS_QUERY: '?debug&look=classic&play=0' } });
    exitedAt = Date.now();
  } finally {
    phone.close();
    door.close();
  }

  // The answer is what the page handed over before the close, or, if the app never
  // closed, what it printed after waiting.
  const a = handed ?? got?.answer ?? null;
  check('gate: the app opens and answers up to the close', !!a && !a.error,
    a?.error ?? (a ? '' : `exit ${got?.code}; the app said: ${got?.said}`));
  if (!a || a.error) return;

  const rows = a.awake?.rows ?? [];
  // The show's own hold, by its reason: another display hold in the app's name (a web
  // view playing sound) is said in the detail and is not this line's ok.
  const display = holdsShow(rows);
  const other = holdsDisplay(rows);
  check('gate: awake: macOS lists the app as keeping the display awake through a show', !!display,
    display ? `pid ${a.pid}: ${display.type} "${display.named}"`
      : other ? `pid ${a.pid} keeps the display awake, but not under the app's reason "${SHOW_REASON}": it holds ${said(rows)}`
        : `pid ${a.pid} holds ${said(rows)}${a.awake?.error ? ` (${a.awake.error})` : ''}`);

  const p = a.phone ?? {};
  const line = displayLine(a);
  check('gate: show server: the show window joined it as the display', line.ok, line.detail);
  check('gate: show server: a phone\'s change reaches the plate',
    p.joined === true && typeof a.after === 'number' && Math.abs(a.after - a.want) <= 0.005,
    `Audio Impact ${a.before} → ${a.after}, the phone asked for ${a.want}`);

  // The close, judged from outside the app.
  const tookMs = closingAt ? exitedAt - closingAt : null;
  const closed = !!handed && closingAt > 0 && got?.code === 0 && !got?.answer && tookMs <= QUIT_MS;
  let free = { ok: false, why: 'not tried' };
  let freeMs = 0;
  if (closed) {
    const from = Date.now();
    for (const end = from + PORT_MS; ; await sleep(100)) {
      free = await bindable(helperPort);
      freeMs = Date.now() - from;
      if (free.ok || Date.now() > end) break;
    }
  }
  const refusedOpen = busyWhileOpen && !busyWhileOpen.ok;
  check('gate: quits: closing the show, with the projector open, quits the app and frees its port',
    a.projectors?.open >= 1 && closed && refusedOpen && free.ok,
    !(a.projectors?.open >= 1) ? `no projector was open at the close (${JSON.stringify(a.projectors ?? null)})`
      : !closed ? (got?.answer?.stillOpen ? `the show's window was asked to close and the app was still answering ${(QUIT_MS + 5000) / 1000} s later`
        : `exit ${got?.code}${tookMs == null ? '' : ` ${tookMs} ms after the close was asked`}; the app said: ${got?.said}`)
        : !refusedOpen ? `port ${helperPort} could be taken while the show was open, so taking it afterwards says nothing`
          : `${a.projectors.open} projector open, gone in ${tookMs} ms with code 0, port ${helperPort} ${free.ok ? `free ${freeMs} ms after` : `still taken ${freeMs} ms after (${free.why})`} (refused with ${busyWhileOpen.why} while the show was open)`);
}

/** A port nobody holds, asked of the system and given back. */
const freePort = () => new Promise((done, no) => {
  const s = createTcp();
  s.once('error', no);
  s.listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => done(port)); });
});

/**
 * A display that is not the app: it joins the relay with the display's key, answers
 * `request-state` with one setting, and (unless `deaf`) takes a phone's patch and says
 * its state again, as the page does (src/app/useRemote.ts).
 */
const standIn = async (port, { value, deaf = false }) => {
  const info = await fetch(`http://127.0.0.1:${port}/remote-info.json`, { cache: 'no-store' }).then((r) => r.json());
  const ws = new WebSocket(`ws://127.0.0.1:${port}${info.path}`);
  const self = { value, patches: 0, close: () => { try { ws.close(); } catch { /* gone */ } } };
  const say = () => ws.send(JSON.stringify({ type: 'state', state: { settings: { audioImpact: self.value } } }));
  ws.onmessage = (event) => {
    let m = null;
    try { m = JSON.parse(String(event.data)); } catch { return; }
    if (m?.type === 'request-state') say();
    if (m?.type === 'patch' && typeof m.settings?.audioImpact === 'number') {
      self.patches++;
      if (!deaf) { self.value = m.settings.audioImpact; say(); }
    }
  };
  await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = () => no(new Error('the stand-in display could not reach the show server')); });
  ws.send(JSON.stringify({ type: 'hello', role: 'display', key: info.displayKey }));
  await sleep(150);
  return self;
};

/**
 * Part 2: the gate's own two readings against known answers (see the header). Runs
 * wherever Node does; nothing here opens the app.
 */
export async function gateCore({ check, root, scratch }) {
  // ── the pmset reader ──
  {
    // The layout `pmset -g assertions` prints on macOS: a system-wide table, then one
    // line per assertion under its owner, each followed by indented detail lines. Two
    // owners whose ids share their first digits, one legacy type name and one current.
    const listing = [
      'Assertion status system-wide:',
      '   PreventUserIdleDisplaySleep    1',
      '   PreventUserIdleSystemSleep     1',
      'Listed by owning process:',
      '   pid 412(coreaudiod): [0x0000a1f600018a3c] 00:01:42 PreventUserIdleSystemSleep named: "com.apple.audio.context.preventuseridlesleep"',
      '\tCreated for PID: 4127.',
      '   pid 4127(ChromaGlassNative): [0x0000a20100058b11] 00:00:09 NoDisplaySleepAssertion named: "A show is on"',
      '   pid 41(powerd): [0x0000a1f60008012f] 00:01:42 PreventUserIdleSystemSleep named: "Powerd - Prevent sleep while display is on"',
      '   pid 9003(caffeinate): [0x0000a20a00058b40] 00:00:01 PreventUserIdleDisplaySleep named: "caffeinate command-line tool"',
      '\tDetails: caffeinate asserting for 30 secs',
      '\tTimeout will fire in 29 secs Action=TimeoutActionRelease',
      // An app whose own hold is gone and whose web view is playing: a display hold in
      // the app's name that is not the show's.
      '   pid 5210(ChromaGlassNative): [0x0000a20b00058b52] 00:00:04 PreventUserIdleDisplaySleep named: "WebKit Media Playback"',
      '   pid 5210(ChromaGlassNative): [0x0000a20b00018b53] 00:00:04 PreventUserIdleSystemSleep named: "A show is on"',
      // And one whose reason macOS printed with words of its own around it.
      '   pid 6001(ChromaGlassNative): [0x0000a20c00058b60] 00:00:02 NoDisplaySleepAssertion named: "ChromaGlassNative: A show is on"',
      '',
    ].join('\n');
    const app = assertionsOf(listing, 4127);
    const audio = assertionsOf(listing, 412);
    const coffee = assertionsOf(listing, 9003);
    const playing = assertionsOf(listing, 5210);
    const wrong = [
      app.length === 1 && app[0].type === 'NoDisplaySleepAssertion' && app[0].named === 'A show is on' && holdsDisplay(app) && holdsShow(app) ? '' : `the app's line read ${JSON.stringify(app)}`,
      playing.length === 2 && holdsDisplay(playing)?.named === 'WebKit Media Playback' && holdsShow(playing) === null
        ? '' : `a web view's display hold, beside a system hold under the show's reason, read as the show's: ${JSON.stringify(playing)}`,
      holdsShow(assertionsOf(listing, 6001)) ? '' : 'the show\'s reason with words around it was not read as the show\'s',
      holdsShow(coffee) === null ? '' : 'caffeinate\'s hold read as the show\'s',
      audio.length === 1 && !holdsDisplay(audio) ? '' : `pid 412 read ${JSON.stringify(audio)} (it holds the system awake, not the display, and 4127's line is not its own)`,
      holdsDisplay(coffee)?.named === 'caffeinate command-line tool' ? '' : `caffeinate's line read ${JSON.stringify(coffee)}`,
      assertionsOf(listing, 4).length === 0 && assertionsOf(listing, 77).length === 0 ? '' : 'a pid with no line was given one',
      holdsDisplay(assertionsOf('', 4127)) === null ? '' : 'an empty listing held a display awake',
    ].filter(Boolean);
    check('gate: the awake reading takes one process\'s lines from a pmset listing, and a display hold from a system one',
      wrong.length === 0, wrong.join('; ') || 'the app\'s display hold under its own pid and the show\'s reason; 412 is not 4127; a system-sleep hold is not a display\'s; a web view\'s display hold is not the show\'s; no line, no hold');
  }

  // ── the phone, on the real show server ──
  const port = await freePort();
  const home = join(scratch, 'gate-relay');
  mkdirSync(join(home, 'dist'), { recursive: true });
  // The server's kept files go to the scratch folder, never to server/ in the checkout. So does
  // the folder it serves: it will not start without one ("No build found … Run "npm run build"
  // first"), and this part's first run stopped there, because the core run has no build and must
  // not need one. The phone's reading asks the server for two things only, /remote-info.json and
  // the socket, and both are the server's own, not the built page's, so an empty folder is every
  // file this reading takes from it.
  const relay = spawn(process.execPath, [join(root, 'server/remote-server.js')], {
    env: {
      ...process.env, PORT: String(port), SHOW_KEY: 'gate-check-key', OSC_PORT: '0', CHROMAGLASS_BONJOUR: '0',
      SHOW_KEY_FILE: join(home, 'show-key'), TLS_DIR: join(home, 'tls'), CHROMAGLASS_TV_FILE: join(home, 'tvs.json'), CHROMAGLASS_DEVICES_FILE: join(home, 'devices.json'), CHROMAGLASS_ASSISTANT_FILE: join(home, 'assistant'),
      REMOTE_DIST: join(home, 'dist'),
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let said = '';
  relay.stdout.on('data', (d) => { said += String(d); });
  relay.stderr.on('data', (d) => { said += String(d); });
  const phones = [];
  const displays = [];
  try {
    for (const end = Date.now() + 30_000; Date.now() < end && !said.includes('Show key') && relay.exitCode === null; await sleep(100));
    if (!said.includes('Show key')) throw new Error(`the show server did not start: ${said.slice(0, 400)}`);
    const reading = async ({ display, before, want, key }) => {
      const phone = phoneOf();
      phones.push(phone);
      const a = { port, before, want };
      a.phone = await phone.join(port, want, { waitMs: 2_000, key }).catch((err) => ({ error: String(err?.message ?? err) }));
      a.heard = await phone.heard(want, { waitMs: 1_500 });
      a.after = display?.value ?? null;
      phone.close();
      await sleep(150);
      return { a, line: displayLine(a) };
    };

    // No display at all: the phone is let in and nothing answers it.
    const none = await reading({ display: null, before: 0.6, want: 0.63 });
    // A wrong key: refused, and no change sent.
    const refused = await reading({ display: null, before: 0.6, want: 0.63, key: 'not-the-key' });
    // An honest display: answers, takes the change, says it back.
    const honest = await standIn(port, { value: 0.6 });
    displays.push(honest);
    const good = await reading({ display: honest, before: 0.6, want: 0.63 });
    // The same display, when the page asked about holds something else: some display, not this one.
    const other = await reading({ display: honest, before: 0.4, want: 0.21 });
    honest.close();
    await sleep(150);
    // A display that answers and never takes the change.
    const deaf = await standIn(port, { value: 0.6, deaf: true });
    displays.push(deaf);
    const unheard = await reading({ display: deaf, before: 0.6, want: 0.63 });

    const wrong = [
      !none.line.ok && none.a.phone.joined === false && !none.a.phone.denied ? '' : `with no display the line read ${none.line.ok ? 'ok' : 'FAIL'} (${none.line.detail})`,
      !refused.line.ok && refused.a.phone.denied === 'key' ? '' : `a wrong key read ${refused.line.ok ? 'ok' : 'FAIL'} (${refused.line.detail})`,
      good.line.ok && good.a.after === 0.63 ? '' : `an honest display read ${good.line.ok ? 'ok' : 'FAIL'} (${good.line.detail}; it holds ${good.a.after})`,
      !other.line.ok && other.a.phone.joined === true ? '' : `a display that is not the page asked about read ${other.line.ok ? 'ok' : 'FAIL'} (${other.line.detail})`,
      !unheard.line.ok && unheard.a.phone.joined === true && deaf.patches === 1 && deaf.value === 0.6 ? '' : `a display deaf to the change read ${unheard.line.ok ? 'ok' : 'FAIL'} (${unheard.line.detail}; ${deaf.patches} patches reached it)`,
    ].filter(Boolean);
    check('gate: the phone\'s reading says a display joined only when one answers it, is the page asked about, and takes its change',
      wrong.length === 0, wrong.join('; ') || `on the real show server: no display, a wrong key, another display and a deaf one all FAIL; an honest one passes (${good.line.detail})`);
  } finally {
    for (const p of phones) p.close();
    for (const d of displays) d.close();
    relay.kill();
  }
}

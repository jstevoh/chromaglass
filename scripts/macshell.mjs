#!/usr/bin/env node
// The native Mac app (mac/, PLAN.md 13-native-1): its core, its bridge, and on a Mac the show lit inside it.
//
// `npm run macshell`. Three parts, each judged from outside the thing it judges.
//
// 1. THE BRIDGE IS ONE CONTRACT WITH TWO HOSTS. The page talks to a Mac app through
//    `window.__CHROMAGLASS_NATIVE__`. Electron's preload (desktop/preload.cjs) makes it
//    today; the Swift app injects mac/…/Resources/bridge.js. While both apps ship,
//    `src/` must not have to ask which one it is in, so this part runs both files (the
//    preload against a stand-in `electron`, the bridge exactly as `cgshell-probe
//    bridge` prints it, which is what the app injects) and compares what each exposes,
//    member by member and kind by kind. A member Electron has and the native app does
//    not is red unless it is in OWED below with the plan's step that brings it; an
//    owed member that has arrived is red too, until it is taken off the list. Then the
//    native bridge is used: each call must reach the app's wire with the right name,
//    each channel the app speaks on must reach its listener and stop when the listener
//    is removed, and a page that is not the app's own must get no bridge at all.
//
// 2. THE SHOW SERVER IS A HELPER THAT COMES BACK. The reason the app exists (the
//    owner, 2026-11-28) is Electron's error dialog over a show. The native app runs
//    `server/remote-server.js` in a process of its own (mac/…/ShowServer.swift,
//    Resources/serve.mjs). `cgshell-probe serve` starts it through that class, and
//    this script, not the probe, decides what happened: it asks the server for its
//    key with its own request, reads show.json and its mode from disk, kills the
//    helper with its own `kill -9` and waits for the same port to answer again,
//    closes the probe's stdin and binds the port itself to see it free, takes the
//    preferred port away, kills the probe outright and watches the helper follow, and
//    gives it a Node that is not there.
//
// 3. THE SHOW, LIT, IN THE APP (a Mac only; `--core` leaves it out). Builds the app,
//    opens it on the built site with the network guarded off, and reads the plate
//    through the page's own `chromaglassDebug().grabFrame()`. The bars are
//    `npm run desktop`'s for the Electron app, unchanged (brightest over 64, over half
//    lit, over 5 % in colour, no one colour over 90 %, and a second frame a second
//    later that differs), because "the native app matches it" has to mean the same
//    test. It also calls the bridge from the real page, so the app's own answers
//    (not a stand-in's) are read, yes and no both; reads the app's own note of what
//    was there when the document began, so "before the page's code" is measured; and
//    proves the offline guard against a listener of its own beyond localhost, with a
//    second, unguarded opening as the control. Under the Mac's film lock, as every
//    check that draws there is.
//
// Where part 3 runs: GitHub's macOS 15 runners have no WebGPU in the web engine, so it is
// run on the owner's Macs (macOS 26). The packed app (13-native-4) has its own check,
// `node scripts/macpack.mjs --check`, on GitHub's macOS 26 runner in desktop.yml.
//
// Not a skip when Swift is missing: a machine without it cannot prove parts 1 and 2,
// and saying so in red is the only answer that does not read as a pass (as tvswift).

import { spawn, spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { existsSync, lstatSync, mkdtempSync, readFileSync, realpathSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createServer as createHttpServer } from 'node:http';
import { createServer } from 'node:net';
import { networkInterfaces, tmpdir } from 'node:os';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { hostCore, hostQuestion, judgeHost, playTone } from './macshell-host.mjs';
import { judgeWindows, windowsCore, windowsQuestion } from './macshell-windows.mjs';
import { liveCore, liveInTheApp } from './macshell-live.mjs';
import { updatesCore } from './macshell-updates.mjs';
import { rigInTheApp } from './macshell-rig.mjs';
import { gateCore, gateInTheApp } from './macshell-gate.mjs';
import { handoverCore } from './macshell-handover.mjs';
import { plateCore } from './macshell-plate.mjs';
import { asksCore } from './macshell-plateasks.mjs';
import { cameraRateCore } from './macshell-camerarate.mjs';
import { lostCore } from './macshell-lost.mjs';
import { startsCore } from './macshell-starts.mjs';
import { linesCore } from './macshell-lines.mjs';
import { rungCore } from './macshell-platerung.mjs';
import { wallsCore, stageCore, clockCore, pageCore, wallInTheApp } from './macshell-platewall.mjs';
import { pageAskCore } from './macshell-pageask.mjs';
import { coveredCore, coveredInTheApp } from './macshell-covered.mjs';
import { windowedCore, windowedInTheApp } from './macshell-windowed.mjs';
import { modeChangeCore, modeChangeInTheApp } from './macshell-modechange.mjs';
import { minuteCore } from './macshell-plateminute.mjs';
import { projectorCore } from './macshell-projector.mjs';
import { plateSeenCore } from './macshell-plateseen.mjs';
import { plateWatchCore } from './macshell-platewatch.mjs';
import { wallCore, projectorInTheApp } from './macshell-wall.mjs';
import { showModeCore, showModeOnThisMac } from './macshell-showmode.mjs';
import { ambientCore, ambientInTheApp } from './macshell-ambient.mjs';
import { ndiCore } from './macshell-ndi.mjs';
import { dawnNodeCore, withBuiltDawnNode } from './macshell-dawnnode.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const pkg = join(root, 'mac');
const CORE_ONLY = process.argv.includes('--core');
// The Projector menu pressed on the projector plugged into this Mac, and nothing else of part 3 (scripts/macshell-wall.mjs).
const PROJECTOR = process.argv.includes('--projector');
// Show mode on this Mac's own settings, put back after a switch-off and after a kill, and nothing else of part 3 (scripts/macshell-showmode.mjs).
const SHOWMODE = process.argv.includes('--showmode');
const NO_BUILD = process.argv.includes('--no-build');
/*
  `--covered` runs, of part 3, only the covered show (scripts/macshell-covered.mjs,
  PLAN 13-native-1u): the reading that found the cause is one a session wants by
  itself, twice in a row, without the six minutes of the guard, the stream and the
  rig before it. Parts 1 and 2 still run, so the judge's own lines are in the count.
*/
const COVERED_ONLY = process.argv.includes('--covered');
/** `--windowed`: of part 3, only the window dragged and minimised (scripts/macshell-windowed.mjs, 13-native-6b-27c, 54n-11g). */
const WINDOWED_ONLY = process.argv.includes('--windowed');
/** `--modechange`: only the projector's mode changed under a wall the helper feeds (13-native-1h-2l). It changes a real screen, so no other run does it. */
const MODECHANGE_ONLY = process.argv.includes('--modechange');
// How long part 3 streams the plate (scripts/macshell-live.mjs): 10 s in the check, 600 for PLAN 13-native-5's ten minutes.
const LIVE_SECONDS = (() => { const at = process.argv.indexOf('--live-seconds'); const n = at > 0 ? Number(process.argv[at + 1]) : NaN; return n > 0 ? n : 10; })();
const isMac = process.platform === 'darwin';

// The look `npm run desktop` opens the Electron app on: the same plate under the same bars.
const QUERY = '?debug&look=classic';
/*
  What part 3b adds to the address, for the Mac's A/B runs only (PLAN
  13-native-1c): `--metal-query '&sim=512&ahead=0'` holds the plate at 512²
  with the frames-in-flight cap off, the Air's GPU-bound case where the copy
  mapped ~205 ms late. The check itself runs with nothing added.
*/
const METAL_QUERY = (() => { const at = process.argv.indexOf('--metal-query'); return at > 0 ? String(process.argv[at + 1] ?? '') : ''; })();

/**
  Members of Electron's bridge the native app does not have yet, and the step of PLAN.md
  13-native that brings each. Empty since 13.3-7 brought `ndi` (scripts/macshell-ndi.mjs
  asks it); a member Electron gains goes here, with its step, until the native app has it.
*/
const OWED = {};

/**
  Members only the native bridge has, which Electron's never will, and the step of PLAN.md
  13-native that brought each. Electron has no plate drawn by Metal and is fixes-only since
  12-19, so a door that exists because the page's canvas is empty under that plate has no
  Electron half to match. Named one by one, by path, so the shape check below still holds
  every other member equal, and checked both ways (each is in the native bridge and absent
  from Electron's), so the list cannot hide a member that drifted or outlive one that went.
*/
const NATIVE_ONLY = {
  'live.video': '13-native-9c: the app encodes the Metal plate\'s own picture for the stream',
  'live.videoStop': '13-native-9c: ends the app\'s encode',
  'live.overlay': '13-native-9c: the caption, warnings and stand-by card laid over that picture',
  // A count and not a door: Electron is fixes-only, and its page counts in its own storage.
  startsBefore: '55-4: how often this app had started, so the how-to-press hints stop after three (StartCount.swift)',
};
const pathIn = (o, path) => path.split('.').reduce((v, k) => (v && typeof v === 'object' && k in v ? v[k] : undefined), o);
const withoutNativeOnly = (o) => {
  const copy = JSON.parse(JSON.stringify(o));
  for (const path of Object.keys(NATIVE_ONLY)) {
    const keys = path.split('.');
    const parent = pathIn(copy, keys.slice(0, -1).join('.')) ?? (keys.length === 1 ? copy : undefined);
    if (parent && typeof parent === 'object') delete parent[keys[keys.length - 1]];
  }
  return copy;
};

const results = [];
const check = (name, ok, detail = '') => {
  results.push(!!ok);
  console.log(`${ok ? ' ok ' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
};
const note = (text) => console.log(`      ${text}`);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (fn, ms, every = 50) => {
  const end = Date.now() + ms;
  for (;;) {
    const got = await fn();
    if (got) return got;
    if (Date.now() > end) return null;
    await sleep(every);
  }
};
const alive = (pid) => {
  try { process.kill(pid, 0); } catch { return false; }
  // A process that has ended but has no parent left to collect it still answers a signal
  // where nothing reaps orphans (a container); on Linux its state says it is gone.
  try { return readFileSync(`/proc/${pid}/stat`, 'utf8').split(') ').pop()[0] !== 'Z'; } catch { return true; }
};
/** Can this script itself listen there, on every interface, as the server does? */
const canBind = (port) => new Promise((done) => {
  const s = createServer();
  s.once('error', () => done(false));
  s.listen(port, '0.0.0.0', () => s.close(() => done(true)));
});
const hold = (port) => new Promise((done, fail) => {
  const s = createServer();
  s.once('error', fail);
  s.listen(port, '0.0.0.0', () => done(s));
});
/** A port with room above it and for the server's https port (port + 443), below Linux's own range for outgoing sockets (32768 up), which this script's requests use. */
async function freeBase() {
  for (let tries = 0; tries < 50; tries++) {
    const base = 20000 + Math.floor(Math.random() * 11000);
    if (await canBind(base) && await canBind(base + 1) && await canBind(base + 443) && await canBind(base + 444)) return base;
  }
  throw new Error('no free port found');
}
const info = (port) => fetch(`http://127.0.0.1:${port}/remote-info.json`, { cache: 'no-store', signal: AbortSignal.timeout(2000) }).then((r) => (r.ok ? r.json() : null), () => null);

// ── 0. the Metal wall the app links ────────────────────────────────────────
// SwiftPM takes no source from outside the package, so the app's CGMetalWall target
// (mac/Package.swift, PLAN 13-native-1b) holds symbolic links to native/metal, the one
// library the Electron app's binding wraps too. A copy put there in place of a link
// would build, and drift: the next fix to native/metal would reach one app and not the
// other. So each must be a link, and must land on native/metal's own file.
// CGWallQueue.h (PLAN 13-native-1h-2n) is the wall's waiting-frame rule, which the .mm
// includes by name: it sits beside the .mm in the target, not under include/, because
// Swift has no use for it and a C++ template in the public headers would not import.
// CGWallShrink.h (13-native-1h-2b, how a picture is drawn smaller) sits there for the same reason.
for (const [inApp, library] of [['Sources/CGMetalWall/CGMetalWall.mm', 'native/metal/CGMetalWall.mm'], ['Sources/CGMetalWall/include/CGMetalWall.h', 'native/metal/CGMetalWall.h'], ['Sources/CGMetalWall/CGWallQueue.h', 'native/metal/CGWallQueue.h'], ['Sources/CGMetalWall/CGWallShrink.h', 'native/metal/CGWallShrink.h']]) {
  const at = join(pkg, inApp);
  let link = false, lands = '';
  try { link = lstatSync(at).isSymbolicLink(); lands = realpathSync(at); } catch { /* not there */ }
  check(`the app's ${inApp.split('/').pop()} is a link to ${library}, not a copy`, link && lands === realpathSync(join(root, library)), link ? `lands on ${relative(root, lands)}` : 'not a symbolic link');
}

// ── 0b. the questions macOS puts to the person ────────────────────────────
// macOS shows an app's own sentence when it first asks for the microphone, a camera,
// the system's sound or the local network, and an app that has no sentence for one is
// not asked: it is refused, or ended. Electron's build declares its sentences in
// desktop/electron-builder.config.cjs (`extendInfo`); the native app's are in its
// Info.plist, written into the binary (mac/Package.swift). The native plist had three
// of Electron's four until PLAN 54n-8: no NSLocalNetworkUsageDescription, so the
// helper's sockets (the phone's page, OSC, Art-Net, Link's multicast, the TVs'
// Bonjour) were never put to the person in ChromaGlass's words. So every
// `…UsageDescription` Electron's build declares must be in the native plist with a
// sentence of its own that names the app. Read from the two files, not a list written
// here, so a sentence Electron gains next is red here until the native app has it too.
// The reader is proven on a copy with the local network's sentence cut out: it must
// name exactly that one as missing, or a reader that finds nothing would pass.
{
  const electron = createRequire(import.meta.url)(join(root, 'desktop', 'electron-builder.config.cjs'));
  const wanted = Object.keys(electron?.mac?.extendInfo ?? {}).filter((k) => k.endsWith('UsageDescription')).sort();
  /** The `<key>…</key><string>…</string>` pairs of a plist's top dictionary, as a map. */
  const sentences = (text) => new Map([...text.matchAll(/<key>([^<]+)<\/key>\s*<string>([^<]*)<\/string>/g)].map((m) => [m[1], m[2].trim()]));
  const lacking = (have) => wanted.filter((k) => !/ChromaGlass/.test(have.get(k) ?? ''));
  // Comments out first: a key written in one is not a key macOS reads.
  const plist = readFileSync(join(pkg, 'Sources', 'ChromaGlassNative', 'Info.plist'), 'utf8').replace(/<!--[\s\S]*?-->/g, '');
  const missing = lacking(sentences(plist));
  const cut = lacking(sentences(plist.replace(/<key>NSLocalNetworkUsageDescription<\/key>\s*<string>[^<]*<\/string>/, '')));
  check('the native app asks macOS every question Electron\'s build asks, each in a sentence naming ChromaGlass',
    wanted.length >= 4 && missing.length === 0 && JSON.stringify(cut) === '["NSLocalNetworkUsageDescription"]',
    missing.length ? `missing: ${missing.join(', ')}` : `${wanted.join(', ')}; with the local network's cut out, the reader names ${JSON.stringify(cut)}`);
}

if (spawnSync('swift', ['--version'], { stdio: 'ignore' }).status !== 0) {
  check('Swift is installed (the Command Line Tools on a Mac, the runner image on Linux)', false);
  process.exit(1);
}
// A cold build on a runner is minutes; a stuck one must not hold the shard for its whole budget.
const built = spawnSync('swift', ['build', '--package-path', pkg, '--product', 'cgshell-probe'], { encoding: 'utf8', timeout: 600_000 });
check('the shell\'s core and its probe build', built.status === 0, built.status === 0 ? '' : `${built.stdout}\n${built.stderr}`.split('\n').filter((l) => /error/.test(l)).slice(0, 8).join(' | '));
if (built.status !== 0) process.exit(1);
const binDir = spawnSync('swift', ['build', '--package-path', pkg, '--show-bin-path'], { encoding: 'utf8', timeout: 120_000 }).stdout.trim();
const PROBE = join(binDir, 'cgshell-probe');
const probeSays = (...args) => spawnSync(PROBE, args, { encoding: 'utf8', timeout: 30_000 });

// ── 1. the bridge ──────────────────────────────────────────────────────────

/** What a bridge exposes, as a tree of kinds: { shell: 'string', live: { start: 'function', … }, … }. */
const shape = (o) => Object.fromEntries(Object.keys(o).sort().map((k) => {
  const v = o[k];
  return [k, v && typeof v === 'object' && k !== 'license' ? shape(v) : typeof v];
}));

// Electron's, from its own file: run with a stand-in `electron` that only remembers.
let electronApi = null;
{
  const sent = [];
  const fake = {
    contextBridge: { exposeInMainWorld: (name, api) => { if (name === '__CHROMAGLASS_NATIVE__') electronApi = api; } },
    ipcRenderer: { on: () => {}, removeListener: () => {}, send: (...a) => sent.push(a), invoke: async (...a) => { sent.push(a); return null; } },
  };
  const source = readFileSync(join(root, 'desktop', 'preload.cjs'), 'utf8');
  try {
    vm.runInNewContext(`(function (require, process) {${source}\n})`, {}, { filename: 'desktop/preload.cjs' })(
      (id) => { if (id === 'electron') return fake; throw new Error(`preload asked for ${id}`); },
      { argv: [], platform: 'darwin' },
    );
  } catch (err) {
    note(`the preload threw: ${err.message}`);
  }
}
check('Electron\'s bridge is read from desktop/preload.cjs itself', !!electronApi && electronApi.shell === 'desktop', electronApi ? `${Object.keys(electronApi).length} members` : 'nothing exposed');

/** The native bridge as the app injects it, run in a stand-in page whose wire only remembers. */
function nativePage({ hostname = 'localhost', license = { valid: true, tier: 'pro', email: null, id: 'check', exp: null, error: null, enforced: true }, signIn = true } = {}) {
  const args = ['bridge', '--license', JSON.stringify(license)];
  if (signIn) args.push('--require-signin');
  const out = probeSays(...args);
  const posted = [];
  const window = {
    location: { hostname },
    webkit: { messageHandlers: { chromaglass: { postMessage: (m) => { posted.push(m); return Promise.resolve(`answer to ${m.name}`); } } } },
  };
  const context = vm.createContext({ window });
  let threw = null;
  try { vm.runInContext(out.stdout, context, { filename: 'bridge.js (as injected)' }); } catch (err) { threw = err; }
  return { window, posted, context, threw, status: out.status, source: out.stdout };
}

const page = nativePage();
const nativeApi = page.window.__CHROMAGLASS_NATIVE__ ?? null;
check('the native bridge, as the app injects it, runs and exposes itself', page.status === 0 && !page.threw && !!nativeApi, page.threw ? page.threw.message : `${nativeApi ? Object.keys(nativeApi).length : 0} members`);

if (electronApi && nativeApi) {
  const want = shape(electronApi);
  const fullHave = shape(nativeApi);
  const have = withoutNativeOnly(fullHave);
  const missing = Object.keys(want).filter((k) => !(k in have) && !(k in OWED));
  const extra = Object.keys(have).filter((k) => !(k in want));
  const arrived = Object.keys(OWED).filter((k) => k in have);
  const stale = Object.keys(OWED).filter((k) => !(k in want));
  const differ = Object.keys(want).filter((k) => k in have && JSON.stringify(want[k]) !== JSON.stringify(have[k]));
  check('every member of Electron\'s bridge is in the native one, or written down as owed', missing.length === 0, missing.length ? `missing: ${missing.join(', ')}` : `owed: ${Object.entries(OWED).map(([k, v]) => `${k} → ${v}`).join('; ')}`);
  check('the native bridge has nothing Electron\'s lacks', extra.length === 0, extra.join(', '));
  check('each shared member is the same kind of thing in both', differ.length === 0, differ.map((k) => `${k}: ${JSON.stringify(want[k])} vs ${JSON.stringify(have[k])}`).join('; '));
  const notNative = Object.keys(NATIVE_ONLY).filter((p) => pathIn(fullHave, p) === undefined);
  const inElectron = Object.keys(NATIVE_ONLY).filter((p) => pathIn(want, p) !== undefined);
  check('the native-only list names only what the native bridge alone has', notNative.length === 0 && inElectron.length === 0, [...notNative.map((p) => `${p} is not in the native bridge: take it off NATIVE_ONLY`), ...inElectron.map((p) => `${p} is in Electron's bridge too: take it off NATIVE_ONLY`)].join('; ') || Object.entries(NATIVE_ONLY).map(([k, v]) => `${k} → ${v}`).join('; '));
  check('the owed list names only what is really owed', arrived.length === 0 && stale.length === 0, [...arrived.map((k) => `${k} has arrived: take it off OWED`), ...stale.map((k) => `${k} is not in Electron's bridge`)].join('; '));

  check('the bridge carries the licence and the sign-in word it was started with', nativeApi.license?.tier === 'pro' && nativeApi.license?.valid === true && nativeApi.requireSignIn === true && nativeApi.platform === 'darwin', JSON.stringify({ tier: nativeApi.license?.tier, signIn: nativeApi.requireSignIn, platform: nativeApi.platform }));
  const bare = nativePage({ license: {}, signIn: false }).window.__CHROMAGLASS_NATIVE__;
  check('started with no sign-in asked, it does not ask', bare?.requireSignIn === false);
  // A Mac with no licence: Electron hands the page a whole "none" (preload.cjs), every field
  // there to be read. The page must get the same fields here, not an empty object.
  const wantFields = Object.keys(electronApi.license ?? {}).sort();
  const lacks = wantFields.filter((k) => !(k in (bare?.license ?? {})));
  check('with no licence on the Mac, the page is told so field for field as Electron tells it', wantFields.length > 0 && lacks.length === 0 && bare?.license?.valid === false && bare?.license?.tier === 'free', lacks.length ? `missing: ${lacks.join(', ')}` : wantFields.join(', '));

  // Calls: each must reach the wire under its own name, with its argument made plain, and hand back the app's answer.
  const before = page.posted.length;
  const answers = await Promise.all([
    nativeApi.openInBrowser('http://localhost:3000/show?macSignIn=1'),
    nativeApi.bringToFront(),
    nativeApi.fillProjector(),
    // What the tap of the system's sound has heard (PLAN.md 13-native-3a): a question with no argument, answered by the app.
    nativeApi.systemAudioStats(),
    // The silence notice's button (PLAN.md 13-native-3a-3): opens the Screen & System Audio Recording pane, no argument.
    nativeApi.openSystemAudioSettings(),
    // The show kit the last Electron release left at hand-over (PLAN.md 54n-2c, Handover.swift):
    // asked once at the page's start, answered with the kit's text or null.
    nativeApi.handoverKit(),
    // The host log's last lines for a feedback note (PLAN.md 54n item 6, 39e restated): asked only
    // with the sender's logs tick (feedback.ts), answered with the lines or null.
    nativeApi.hostLog(),
  ]);
  nativeApi.setAmbient(1);
  const got = page.posted.slice(before).map((m) => `${m.name}:${JSON.stringify(m.body)}`);
  const wantCalls = ['open-browser:"http://localhost:3000/show?macSignIn=1"', 'bring-to-front:null', 'fill-projector:null', 'system-audio-stats:null', 'open-system-audio-settings:null', 'handover-kit:null', 'host-log:null', 'set-ambient:true'];
  check('each call reaches the app under its own name, and the app\'s answer comes back', JSON.stringify(got) === JSON.stringify(wantCalls) && JSON.stringify(answers) === JSON.stringify(['answer to open-browser', 'answer to bring-to-front', 'answer to fill-projector', 'answer to system-audio-stats', 'answer to open-system-audio-settings', 'answer to handover-kit', 'answer to host-log']), got.join(' '));
  // Writing the kit is Electron's alone: the native app is the one that reads it. Its member is
  // there so the bridges match, and must answer "not written" without ever reaching the app.
  const quiet = page.posted.length;
  const wrote = await nativeApi.saveHandoverKit('{"format":"chromaglass-show"}');
  check('the native app never writes a hand-over kit, and says so', wrote === false && page.posted.length === quiet, `answered ${JSON.stringify(wrote)}, ${page.posted.length - quiet} posted`);

  // The Film panel's Window (PLAN 13-native-3e): only the native app captures it itself, and
  // says so; Electron's member says it is not there, so the page asks its browser
  // (src/lib/filmAppWindow.ts reads `available`). The pick reaches the app under its channel.
  const pickedAt = page.posted.length;
  const pickAnswer = await nativeApi.filmWindow?.pick();
  const pickSent = page.posted.slice(pickedAt).map((m) => `${m.name}:${JSON.stringify(m.body)}`);
  check('the window picker is the native app\'s own, and Electron\'s bridge says it has none', nativeApi.filmWindow?.available === true && electronApi.filmWindow?.available === false && JSON.stringify(pickSent) === JSON.stringify(['film-window:{"op":"pick"}']) && pickAnswer === 'answer to film-window', `native ${nativeApi.filmWindow?.available}, Electron ${electronApi.filmWindow?.available}; sent ${pickSent.join(' | ') || 'nothing'}; answered ${JSON.stringify(pickAnswer)}`);

  // Channels the app speaks on: the JavaScript is the app's own (`cgshell-probe emit`), run in the page.
  const speak = (channel, payload) => vm.runInContext(probeSays('emit', channel, ...(payload === undefined ? [] : [JSON.stringify(payload)])).stdout, page.context);
  const channels = [
    ['onAmbientChange', 'ambient', true, '[true]'],
    ['onLinkMenu', 'link', false, '[false]'],
    ['onOpenAccount', 'open-account', undefined, '[]'],
    ['onSystemAudioPcm', 'system-audio-pcm', { samples: [0.25, -0.5], sampleRate: 48000 }, '[[0.25,-0.5],48000,1]'],
    // Two channels to a frame, as the app's own tap sends since 13-native-3b: the count reaches the page.
    ['onSystemAudioPcm', 'system-audio-pcm', { samples: [0.25, -0.5], sampleRate: 48000, channels: 2 }, '[[0.25,-0.5],48000,2]'],
    // And stamped with when the tap heard it (54i-13a): the page gets host ns and the wall ms it maps to.
    ['onSystemAudioPcm', 'system-audio-pcm', { samples: [0.25, -0.5], sampleRate: 48000, channels: 2, host: 5000000000, hostToWallMs: 1000 }, '[[0.25,-0.5],48000,2,{"host":5000000000,"wall":6000}]'],
  ];
  for (const [member, channel, payload, wantArgs] of channels) {
    const heard = [];
    const off = nativeApi[member]((...a) => heard.push(JSON.stringify(a)));
    speak(channel, payload);
    const once = heard.slice();
    off();
    speak(channel, payload);
    check(`${member} hears the app on "${channel}"${payload && payload.channels ? ` (${payload.channels} channels to a frame)` : ''}, and stops when removed`, once.length === 1 && once[0] === wantArgs && heard.length === 1, `heard ${JSON.stringify(heard)}, wanted one ${wantArgs}`);
  }
  // The updater (PLAN 13-native-4): the profile sheet's three calls reach the app as one
  // message with its op, and what the app's updater says reaches onChange on "update".
  {
    const before = page.posted.length;
    await Promise.all([nativeApi.updates.state(), nativeApi.updates.act(), nativeApi.updates.setAuto('yes')]);
    const sent = page.posted.slice(before).map((m) => `${m.name}:${JSON.stringify(m.body)}`);
    check('updates: state, act and setAuto reach the app as its "updates" message, the switch made a plain true only for true', JSON.stringify(sent) === JSON.stringify(['updates:{"op":"state"}', 'updates:{"op":"act"}', 'updates:{"op":"auto","on":false}']), sent.join(' '));
    const heard = [];
    const off = nativeApi.updates.onChange((st) => heard.push(st?.status));
    speak('update', { status: 'ready', version: '1.3.99' });
    off();
    speak('update', { status: 'none' });
    check('updates.onChange hears the app on "update", and stops when removed', JSON.stringify(heard) === '["ready"]', JSON.stringify(heard));
  }
  // A listener that throws must not take the others with it: the app speaks to all of them.
  {
    const heard = [];
    const offA = nativeApi.onAmbientChange(() => { throw new Error('the page\'s own error'); });
    const offB = nativeApi.onAmbientChange((on) => heard.push(on));
    let threw = false;
    try { speak('ambient', true); } catch { threw = true; }
    offA(); offB();
    check('a listener that throws does not silence the next one', !threw && heard.length === 1 && heard[0] === true);
  }
  // The touch screen's fingers (PLAN 13-native-touch): the page says where its plates are, the
  // app reads that with its own parser (`cgshell-probe fingers`, FingerRegion.swift) and catches
  // only fingers that land there, and the fingers come back on the "fingers" channel as the
  // app's own emit. A rectangle with no area, a Bool or a string for a coordinate is dropped,
  // never read as zero: a zero would catch fingers at the window's corner.
  {
    const before = page.posted.length;
    nativeApi.fingers.region([{ x: 10, y: 20, w: 100, h: 50 }, { x: 1, y: 2, w: 0, h: 5 }, { x: true, y: 0, w: 10, h: 10 }, { x: '5', y: 0, w: 10, h: 10 }]);
    const sent = page.posted.slice(before);
    const body = sent[0]?.body;
    const read = probeSays('fingers', JSON.stringify(body ?? null), '10,20', '110,70', '110.5,70', '5,5');
    let parsed = null; try { parsed = JSON.parse(read.stdout); } catch { /* reported below */ }
    check('fingers: the page\'s plate rectangles reach the app, which keeps only the real ones and catches fingers on them, edges in',
      sent.length === 1 && sent[0].name === 'fingers' && body?.op === 'region'
        && JSON.stringify(parsed?.rects) === JSON.stringify([{ h: 50, w: 100, x: 10, y: 20 }])
        && JSON.stringify(parsed?.hits) === JSON.stringify([true, true, false, false]),
      `${JSON.stringify(sent.map((m) => m.name))} ${read.stdout.trim()}`);
    check('fingers: a finger 10 points down a flipped view is 10 down the page, and 90 down in an unflipped view of 100 (AppKit counts up)', JSON.stringify(parsed?.flip) === '[10,90]', JSON.stringify(parsed?.flip));
    check('fingers: anything but a region is refused', probeSays('fingers', '{"op":"other","rects":[]}').stdout.trim() === 'nil'
      && probeSays('fingers', '[1,2]').stdout.trim() === 'nil');
    check('fingers: the batch the app sends is rounded to a hundredth', JSON.stringify(parsed?.batch) === JSON.stringify({ fingers: [{ id: 3, x: 10.12, y: 20.46 }], phase: 'move' }), JSON.stringify(parsed?.batch));
    /*
      The pointer's press on its way to the helper (PLAN 13-native-6b-4b, MousePress.swift).
      What the helper and the page make of the phases is `npm run nativefingers`; this is
      which phases are sent.
    */
    const press = (...events) => { const r = probeSays('mousepress', ...events); try { return JSON.parse(r.stdout); } catch { return { phases: [r.stdout + r.stderr] }; } };
    for (const [what, events, want, down] of [
      ['a press on the plate goes as start, moves and end', ['down+plate', 'drag+plate', 'drag+plate', 'up+plate'], 'start move move end', false],
      ['one that began elsewhere is not the plate\'s when it is dragged onto it', ['down', 'drag+plate', 'up+plate'], '- - -', false],
      ['dragged off the plate it is silent, comes back, and is let go wherever it ends', ['down+plate', 'drag', 'drag+plate', 'drag', 'up'], 'start - move - end', false],
      ['with Option it is the closeup\'s camera', ['down+plate+option', 'drag+plate+option', 'up+plate+option'], '- - -', false],
      ['Option pressed during it changes nothing', ['down+plate', 'drag+plate+option', 'up+plate+option'], 'start move end', false],
      ['with a finger on the glass it is that finger\'s echo', ['down+plate+fingers', 'drag+plate', 'up+plate'], '- - -', false],
      ['a finger landing during it cancels it, once', ['down+plate', 'drag+plate+fingers', 'drag+plate', 'up+plate'], 'start cancel - -', false],
      ['a finger on the glass as it lifts cancels it too', ['down+plate', 'up+plate+fingers'], 'start cancel', false],
      ['a second press starts afresh after a let-go that never came', ['down+plate', 'down+plate'], 'start start', true],
    ]) {
      const got = press(...events);
      check(`the pointer's press: ${what}`, got.id === -1 && got.phases.join(' ') === want && got.down === down, `${got.phases.join(' ')}, id ${got.id}`);
    }
    // Compared with keys in order: the app's emit writes them in whatever order its dictionary keeps.
    const plain = (v) => JSON.stringify(v, (_, x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => (a < b ? -1 : 1))) : x));
    const heard = [];
    const off = nativeApi.fingers.onTouch((b) => heard.push(plain(b)));
    speak('fingers', parsed?.batch);
    off();
    speak('fingers', parsed?.batch);
    check('fingers: the page hears the app\'s batch on "fingers", and stops when removed', heard.length === 1 && heard[0] === plain(parsed?.batch) && !!parsed?.batch, JSON.stringify(heard));
  }
  const stranger = nativePage({ hostname: 'example.com' });
  check('a page that is not the app\'s own gets no bridge', !stranger.threw && stranger.window.__CHROMAGLASS_NATIVE__ === undefined && stranger.posted.length === 0);
}

/*
 * 13-native-6b-14: under the page, the app reads the canvas's box from the same `rect`
 * line the page posts its worker (src/engine/macWire.ts lets it cross) and puts its Metal
 * layer there, its drawable and the helper's surfaces at the box times the scale. The
 * pixels must be the helper's own rounding (surfacePixels in scripts/dawnplate-host.mjs,
 * here as `helperPixels`): a surface a pixel off the engine's canvas is a frame the helper
 * refuses (`misfit`). 100.25 × 2 is the half pixel where a floor or a banker's rounding
 * would part from Math.round.
 */
{
  const helperPixels = (w, h, s) => [Math.max(1, Math.round(w * s)), Math.max(1, Math.round(h * s))];
  const box = { left: 12.5, top: 40, width: 100.25, height: 499.75 };
  const read = probeSays('underpage', JSON.stringify({ type: 'rect', rect: box }), '2', '800');
  let parsed = null; try { parsed = JSON.parse(read.stdout); } catch { /* reported below */ }
  check('place: the canvas\'s box is the Metal layer\'s frame, in the page\'s points from the same top-left',
    JSON.stringify(parsed?.frame) === JSON.stringify([box.left, box.top, box.width, box.height]), read.stdout.trim());
  // The same box in AppKit's bottom-left container 800 points tall: its y is the height less
  // the top and the box (800 - 40 - 499.75 = 260.25), never the page's top. A frame that
  // ignored the flip would put the plate's top where its bottom should be, and this is the
  // line that sees it (the flipped one above cannot: there the two coordinates agree).
  check('place: in an unflipped container the layer\'s y is the height less the top and the box (260.25 of 800)',
    JSON.stringify(parsed?.unflipped) === JSON.stringify([box.left, 800 - box.top - box.height, box.width, box.height]) && parsed?.unflipped?.[1] === 260.25, JSON.stringify(parsed?.unflipped));
  check('place: the surfaces are the box at the scale, rounded as the helper rounds (201 × 1000 at 2, not 200)',
    JSON.stringify(parsed?.pixels) === JSON.stringify(helperPixels(box.width, box.height, 2)) && parsed?.pixels?.[0] === 201, JSON.stringify(parsed?.pixels));
  const refused = [
    { type: 'rect', rect: { ...box, width: 0 } }, { type: 'rect', rect: { ...box, height: -5 } },
    { type: 'rect', rect: { ...box, left: '12' } }, { type: 'rect', rect: { ...box, top: true } },
    { type: 'frame', rect: box }, { type: 'rect' }, [1, 2],
  ].map((b) => probeSays('underpage', JSON.stringify(b), '2').stdout.trim());
  check('place: a box with no area, a side that is not a number, or a line that is not a rect is refused',
    refused.every((r) => r === 'nil'), refused.join(' '));
}

// Whose page is it: the one question behind every message, permission and address opened.
{
  const cases = [
    ['http://localhost:3000/', true], ['http://127.0.0.1:3000/show?macSignIn=1', true],
    ['http://localhost:3001/', false], ['https://localhost:3000/', false],
    ['http://localhost.example.com:3000/', false], ['http://example.com/?http://localhost:3000/', false],
    ['http://localhost:3000@example.com/', false], ['file:///etc/hosts', false], ['javascript:alert(1)', false],
  ];
  const said = probeSays('ours', '3000', ...cases.map((c) => c[0])).stdout.trim().split('\n');
  const wrong = cases.filter(([, want], i) => said[i] !== String(want)).map(([url]) => url);
  check('only http on this Mac at the show\'s own port counts as the app\'s page', said.length === cases.length && wrong.length === 0, wrong.length ? `wrong on: ${wrong.join(' ')}` : `${cases.length} addresses`);
}

// ── 2. the show server as a helper ──────────────────────────────────────────

const scratch = mkdtempSync(join(tmpdir(), 'cg-macshell-'));
// The server only needs a site to exist to start; what it serves is not this part's question.
const standIn = join(scratch, 'dist');
spawnSync('mkdir', ['-p', standIn]);
writeFileSync(join(standIn, 'index.html'), '<!doctype html><title>stand-in</title>');
const probes = new Set();

/** Start `cgshell-probe serve` and collect what it says, line by line. */
function serve({ data, port, node, packed = false, extra = {}, log = null }) {
  const args = ['serve', '--server', join(root, 'server'), '--dist', standIn, '--data', data, '--port', String(port)];
  if (node) args.push('--node', node);
  if (log) args.push('--log', log);
  if (packed) args.push('--packed');
  const env = { ...process.env, CHROMAGLASS_BONJOUR: '0' };
  delete env.SHOW_KEY; delete env.PORT; delete env.CHROMAGLASS_USER_DATA;
  // The licence door's own names never leak in from whoever runs the check.
  for (const name of ['CHROMAGLASS_REQUIRE_SIGNIN', 'CHROMAGLASS_ENFORCE_TIERS', 'CHROMAGLASS_LICENSE_KEY', 'CHROMAGLASS_LICENSE_FILE', 'LICENSE_PUBLIC_KEY', 'LICENSE_BUILD_CHECK_KEY', 'OSC_PORT', 'OSC_BIND', 'CHROMAGLASS_ASSISTANT', 'CHROMAGLASS_ASSISTANT_FILE']) delete env[name];
  Object.assign(env, extra);
  const child = spawn(PROBE, args, { env, stdio: ['pipe', 'pipe', 'inherit'] });
  probes.add(child);
  const events = [];
  let buffer = '';
  child.stdout.on('data', (d) => {
    buffer += d.toString();
    let nl;
    while ((nl = buffer.indexOf('\n')) >= 0) {
      const line = buffer.slice(0, nl); buffer = buffer.slice(nl + 1);
      const sp = line.indexOf(' ');
      const kind = sp < 0 ? line : line.slice(0, sp);
      let body = {};
      try { if (sp >= 0) body = JSON.parse(line.slice(sp + 1)); } catch { /* not ours */ }
      events.push({ kind, ...body });
    }
  });
  const exited = new Promise((done) => child.once('exit', (code) => { probes.delete(child); done(code); }));
  const next = (kind, from, ms) => until(() => events.slice(from).find((e) => e.kind === kind), ms);
  return { child, events, exited, next };
}
const stopProbe = async (p) => { p.child.stdin.end(); return Promise.race([p.exited, sleep(8000).then(() => 'still running')]); };

try {
  const base = await freeBase();
  const dataA = join(scratch, 'a');

  // With the host log kept as the app keeps it (Gate A row 32): the kill below must be
  // written there by name, which is the line a note about a lost show would carry.
  const logA = join(scratch, 'a-host.log');
  const a = serve({ data: dataA, port: base, log: logA });
  const first = await a.next('ready', 0, 30_000);
  const said = first ? await info(first.port) : null;
  let kept = null;
  try { kept = JSON.parse(readFileSync(join(dataA, 'show.json'), 'utf8')).key; } catch { /* judged below */ }
  check('the helper starts the real show server on the port asked for, and it answers', !!first && first.port === base && said?.chromaglass === 'relay', first ? `port ${first.port}, helper pid ${first.pid}` : `no ready line: ${JSON.stringify(a.events)}`);
  check('the server\'s show key is the one the app keeps in show.json: eight digits, the file readable by its owner only',
    !!said && /^\d{8}$/.test(said.key ?? '') && said.key === kept && said.key === first?.key && (statSync(join(dataA, 'show.json')).mode & 0o777) === 0o600,
    said ? `mode ${(statSync(join(dataA, 'show.json')).mode & 0o777).toString(8)}` : '');

  // The helper dies. Nothing is asked of anyone; the same port, the same key, a new process.
  if (first) {
    const seen = a.events.length;
    const killedAt = Date.now();
    process.kill(first.pid, 'SIGKILL');
    // The port is free the moment the helper is dead, so a helper that merely took the
    // first free port would land on it too, by luck. This script takes the port first
    // and keeps it for a second: only a helper told to wait for its own port comes back
    // on it; one that scans moves up, and the page would find an empty set of looks there.
    const taken = await until(() => hold(first.port).catch(() => null), 2000, 10);
    if (taken) { await sleep(1000); await new Promise((r) => taken.close(r)); }
    const second = await a.next('ready', seen, 20_000);
    const back = second ? await info(second.port) : null;
    check('killed outright, the helper waits for its own port and is back on it with the same key',
      !!taken && !!second && second.port === first.port && second.pid !== first.pid && second.restarts === 1 && !alive(first.pid) && back?.key === said?.key,
      !taken ? 'the script could not take the port after the kill' : second ? `port ${second.port} again ${Date.now() - killedAt} ms after the kill, a second of that with the port held from it; helper pid ${second.pid}` : `no second ready: ${JSON.stringify(a.events.slice(seen))}`);
    // The app's own word, not the script's: the line names the signal that ended the
    // helper, which a bare exit status (what the log said before, "status 9") did not.
    const killedLine = (existsSync(logA) ? readFileSync(logA, 'utf8') : '').split('\n').find((l) => / helper .*killed by signal 9 \(SIGKILL\)/.test(l));
    check('the host log says the helper was killed, and by which signal', !!killedLine, killedLine ?? (existsSync(logA) ? readFileSync(logA, 'utf8').slice(-300) : 'no log file'));

    // The app quits: the helper goes, and the port is the next launch's to take.
    const helper = second?.pid ?? first.pid;
    // Closing the pipe is the way the helper is built to leave, and it leaves in
    // milliseconds. The signals behind it take two seconds to be tried, so the time
    // says which one worked.
    const asked = Date.now();
    const code = await stopProbe(a);
    const stopMs = Date.now() - asked;
    const gone = await until(() => !alive(helper), 3000);
    const free = await until(() => canBind(first.port), 3000);
    check('told to stop, the helper leaves by its pipe, at once, and the port is free', code === 0 && a.events.at(-1)?.kind === 'stopped' && stopMs < 1500 && !!gone && !!free, `exit ${code} in ${stopMs} ms, helper ${gone ? 'gone' : 'still there'}, port ${free ? 'free' : 'held'}`);
  } else {
    check('killed outright, the helper waits for its own port and is back on it with the same key', false, 'never started');
    check('told to stop, the helper leaves by its pipe, at once, and the port is free', false, 'never started');
    await stopProbe(a);
  }

  // The next launch: the same key, so a phone linked at soundcheck is still linked. A fresh Mac: its own.
  const b = serve({ data: dataA, port: base });
  const again = await b.next('ready', 0, 30_000);
  const c = serve({ data: join(scratch, 'c'), port: base + 5 });
  const other = await c.next('ready', 0, 30_000);
  check('the key is kept between launches, and a different Mac\'s folder gets a different one',
    !!again && !!other && again.key === kept && (await info(again.port))?.key === kept && /^\d{8}$/.test(other.key) && other.key !== kept,
    again && other ? '' : JSON.stringify([b.events, c.events]));
  await stopProbe(c);

  // The app is killed, not quit: the helper must not be left holding the port.
  if (again) {
    b.child.kill('SIGKILL');
    await b.exited;
    const gone = await until(() => !alive(again.pid), 5000);
    const free = await until(() => canBind(again.port), 5000);
    check('when the app itself is killed, the helper follows it and frees the port', !!gone && !!free, `helper ${gone ? 'gone' : 'still running'}, port ${free ? 'free' : 'held'}`);
  } else {
    check('when the app itself is killed, the helper follows it and frees the port', false, 'never started');
  }

  // 3000 taken (a terminal show, a dev server): the next one up, and said.
  {
    const squatter = await hold(base);
    const d = serve({ data: join(scratch, 'd'), port: base });
    const moved = await d.next('ready', 0, 30_000);
    check('with the preferred port taken, the helper takes the next free one', !!moved && moved.port === base + 1 && (await info(moved.port))?.chromaglass === 'relay', moved ? `port ${moved.port}` : JSON.stringify(d.events));
    await stopProbe(d);
    await new Promise((r) => squatter.close(r));
  }

  // A helper that fails at its start: what it wrote to stderr is the only account of
  // why, and it must reach the log, with the show key taken out (the key is the room's
  // door, and a log is a file a person attaches to a note). The stand-in is a shell
  // script in Node's place that prints the key it was handed and leaves with code 3.
  {
    const fake = join(scratch, 'failing-node.sh');
    writeFileSync(fake, '#!/bin/sh\necho "starting with key $SHOW_KEY" >&2\necho "Error: the stand-in fails on purpose" >&2\nexit 3\n', { mode: 0o755 });
    const logF = join(scratch, 'f-host.log');
    const f = serve({ data: join(scratch, 'f'), port: base + 15, node: fake, log: logF });
    await f.next('gaveup', 0, 30_000);
    // The helper's stderr is read on its own queue, apart from its exit, so the last try's
    // lines can reach the file just after "gave up": wait for all five (or five seconds)
    // before stopping the probe, rather than judge a file half written.
    const errorLines = () => (existsSync(logF) ? readFileSync(logF, 'utf8') : '').split('\n').filter((l) => / stderr Error: the stand-in fails on purpose$/.test(l)).length;
    await until(() => errorLines() >= 5, 5000);
    await stopProbe(f);
    const text = existsSync(logF) ? readFileSync(logF, 'utf8') : '';
    let key = '';
    try { key = JSON.parse(readFileSync(join(scratch, 'f', 'show.json'), 'utf8')).key; } catch { /* judged below */ }
    const said = text.split('\n').filter((l) => / stderr Error: the stand-in fails on purpose$/.test(l)).length;
    check('a helper\'s stderr reaches the host log line by line, with the show key taken out',
      said === 5 && /^\d{8}$/.test(key) && !text.includes(key) && / stderr starting with key \[show key\]$/m.test(text),
      `${said} of 5 tries' error lines; key ${/^\d{8}$/.test(key) ? (text.includes(key) ? 'IN THE LOG' : 'kept out') : 'not found'}`);
    const why = text.split('\n').filter((l) => / helper the show server did not start: it exited with code 3$/.test(l)).length;
    check('the host log says the helper exited with code 3 on each try, and that it gave up', why === 5 && / helper gave up: /.test(text), `${why} of 5`);
  }

  // The host log on its own: a crash is written by the signal handler and the app still
  // dies of it; a SIGTERM is written and quits like Quit; the file rolls at its cap; a
  // new run reads the last lines back (what a feedback note carries, 39e).
  {
    const logH = join(scratch, 'h-host.log');
    const crashed = spawnSync(PROBE, ['hostlog', '--log', logH, 'crash', '5'], { encoding: 'utf8', timeout: 10_000 });
    const crashText = existsSync(logH) ? readFileSync(logH, 'utf8') : '';
    check('a crash is written to the host log by name, and the app still dies of it (so macOS writes its own report)',
      crashed.signal === 'SIGTRAP' && !/survived/.test(crashed.stdout) && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ crash the app stopped on signal 5 \(SIGTRAP\)$/m.test(crashText),
      `ended by ${crashed.signal ?? `code ${crashed.status}`}; ${crashText.trim().split('\n').at(-1) ?? 'no line'}`);
    const term = spawn(PROBE, ['hostlog', '--log', logH, 'term'], { stdio: ['ignore', 'pipe', 'inherit'] });
    probes.add(term);
    let termOut = '';
    term.stdout.on('data', (d) => { termOut += d; });
    const termExit = new Promise((done) => term.once('exit', (code, sig) => { probes.delete(term); done(sig ?? code); }));
    await until(() => termOut.includes('waiting'), 5000);
    term.kill('SIGTERM');
    const termEnd = await Promise.race([termExit, sleep(5000).then(() => 'still running')]);
    const termLine = readFileSync(logH, 'utf8').trim().split('\n').at(-1) ?? '';
    check('sent SIGTERM, the app writes why and quits as Quit does (exit 0, not killed)', termEnd === 0 && / quit the app was sent SIGTERM/.test(termLine), `ended ${termEnd}; ${termLine}`);
    const back = JSON.parse(probeSays('hostlog', '--log', logH, 'lines').stdout || '{}').lines ?? [];
    check('a new run reads the last run\'s lines back from the file', back.length === 3 && / start probe /.test(back[0]) && / crash /.test(back[1]) && / quit /.test(back[2]), JSON.stringify(back.map((l) => l.replace(/^\S+ /, '').slice(0, 36))));
    // What rides in a feedback note: the same lines, with the home folder written as ~
    // (a helper's stack names the login, which the note's scrub cannot know by shape).
    probeSays('hostlog', '--log', logH, 'write', 'stderr', 'at file:///Users/someone/app/x.js:3');
    const noted = JSON.parse(probeSays('hostlog', '--log', logH, 'note', '/Users/someone').stdout || '{}').lines ?? [];
    const last = noted.at(-1) ?? '';
    check('the lines a feedback note carries write the home folder as ~, never the login', noted.length === 4 && / stderr at file:\/\/~\/app\/x\.js:3$/.test(last) && !noted.some((l) => l.includes('/Users/someone')), last.replace(/^\S+ /, ''));
    const logG = join(scratch, 'g-host.log');
    probeSays('hostlog', '--log', logG, 'fill', '1200000');
    const size = existsSync(logG) ? statSync(logG).size : -1;
    const rolled = existsSync(`${logG}.1`) ? statSync(`${logG}.1`).size : -1;
    check('the host log rolls once past a megabyte, keeping the run before as .1', rolled > 1_000_000 && rolled < 1_001_000 && size > 0 && size < 300_000, `host.log ${size} bytes, host.log.1 ${rolled}`);
  }

  // No Node at all: tried a few times, then said once, and never a claim of ready.
  {
    const e = serve({ data: join(scratch, 'e'), port: base + 10, node: join(scratch, 'no-such-node') });
    const gaveUp = await e.next('gaveup', 0, 30_000);
    const downs = e.events.filter((x) => x.kind === 'down').length;
    check('with no Node to run, it tries five times, gives up once and never says ready', !!gaveUp && downs === 5 && !e.events.some((x) => x.kind === 'ready') && e.events.filter((x) => x.kind === 'gaveup').length === 1, gaveUp ? `${downs} tries; "${gaveUp.why}"` : JSON.stringify(e.events));
    await stopProbe(e);
  }
} catch (err) {
  check('the helper\'s part ran to its end', false, String(err?.stack ?? err));
} finally {
  for (const child of probes) child.kill('SIGKILL');
}

// ── 2b. the Show menu, the licence door, the controller and the system's sound ──
// (scripts/macshell-host.mjs says what each line proves and how.)
try {
  await hostCore({ check, note, probeSays, serve, stopProbe, root, scratch, freeBase, until, sleep });
} catch (err) {
  check('the menu, door, MIDI and sound part ran to its end', false, String(err?.stack ?? err));
} finally {
  for (const child of probes) child.kill('SIGKILL');
}

// ── 2b'. NDI® Out: the sender, its grey line, the page's road (scripts/macshell-ndi.mjs, PLAN 13.3-7) ──
try {
  await ndiCore({ check, probeSays, root, scratch });
} catch (err) {
  check('the NDI Out part ran to its end', false, String(err?.stack ?? err));
}

// ── 2c. the screens, the projector window, saved files (scripts/macshell-windows.mjs) ──
try {
  await windowsCore({ check, probeSays, root, scratch });
} catch (err) {
  check('the screens, projector and saved files part ran to its end', false, String(err?.stack ?? err));
}

// ── 2e. the updater's rules (scripts/macshell-updates.mjs, PLAN 13-native-4) ──
try {
  updatesCore({ check, PROBE });
} catch (err) {
  check('the updater part ran to its end', false, String(err?.stack ?? err));
}

// ── 2g. the hand-over from the Electron app, on throwaway folders (scripts/macshell-handover.mjs, PLAN 54n-2c) ──
try {
  handoverCore({ check, probeSays, scratch });
} catch (err) {
  check('the hand-over part ran to its end', false, String(err?.stack ?? err));
}

// ── 2h. which plate a launch plays: Metal by default, a refusal per build, each data folder its own (scripts/macshell-plate.mjs, PLAN 13-native-6g) ──
try {
  plateCore({ check, probeSays, scratch, root });
} catch (err) {
  check('the plate choice part ran to its end', false, String(err?.stack ?? err));
}

// ── 2h-1c. a plate the page has closed asks its helper for no frame (scripts/macshell-plateasks.mjs, PLAN 13-native-6c-10) ──
try {
  asksCore({ check, root });
} catch (err) {
  check('the put-away plate part ran to its end', false, String(err?.stack ?? err));
}

// ── 2h-1. who says a lost helper, the page or the app over the picture (scripts/macshell-lost.mjs, PLAN 13-native-6b-14n) ──
try {
  await lostCore({ check, probeSays, scratch, root });
} catch (err) {
  check('the lost helper part ran to its end', false, String(err?.stack ?? err));
}

// ── 2h-1b. how often a camera on the plate is asked for a frame (scripts/macshell-camerarate.mjs, PLAN 13-native-6b-3k) ──
try {
  cameraRateCore({ check, probeSays, root });
} catch (err) {
  check('the camera rate part ran to its end', false, String(err?.stack ?? err));
}

// ── 2h-2. how often the app has started, for the page's how-to-press hints (scripts/macshell-starts.mjs) ──
try {
  startsCore({ check, probeSays, scratch, root });
} catch (err) {
  check('the start count part ran to its end', false, String(err?.stack ?? err));
}

// ── 2h-3. the plate helper's output, cut into lines (scripts/macshell-lines.mjs) ──
try {
  linesCore({ check, probeSays, root });
} catch (err) {
  check('the helper lines part ran to its end', false, String(err?.stack ?? err));
}

// ── 2h-2. the plate's own reading: the light in the surface on screen, what the page paints
// over it, and the one word a release check goes by, each on made inputs with known answers
// (scripts/macshell-plateseen.mjs, PLAN 13-native-1h-13) ──
try {
  plateSeenCore({ check, probeSays, root });
} catch (err) {
  check('the plate reading part ran to its end', false, String(err?.stack ?? err));
}

// ── 2h-3. a helper that answers nothing, an open with no surfaces and a resize that failed: when
// each is given up, and what the note then says (scripts/macshell-platewatch.mjs, PLAN
// 13-native-6b-29b, 29h, 27h) ──
try {
  plateWatchCore({ check, probeSays, root });
} catch (err) {
  check('the silent plate part ran to its end', false, String(err?.stack ?? err));
}

// ── 2i. which surface the helper draws into next when its frames go to two walls (scripts/macshell-platewall.mjs, PLAN 13-native-1h) ──
try {
  wallsCore({ check, probeSays });
  stageCore({ check, probeSays, root });
  // 2i, the same surfaces while the governor holds a lowered rung (13-native-1h-2d).
  rungCore({ check, probeSays, root });
  clockCore({ check, probeSays, root });
  pageAskCore({ check, probeSays, root });
  minuteCore({ check, probeSays, root });
  await pageCore({ check, root, scratch });
} catch (err) {
  check('the plate walls part ran to its end', false, String(err?.stack ?? err));
}

// ── 2j. the judge of the covered show, against made readings (scripts/macshell-covered.mjs, PLAN 13-native-1u) ──
try {
  coveredCore({ check });
} catch (err) {
  check('the covered show\'s judge ran to its end', false, String(err?.stack ?? err));
}

// ── 2k. the judges of the show window dragged and minimised, against made readings (scripts/macshell-windowed.mjs, PLAN 13-native-6b-27c, 54n-11g) ──
try {
  windowedCore({ check });
} catch (err) {
  check('the windowed show\'s judges ran to their end', false, String(err?.stack ?? err));
}

// ── 2l. the judge of the projector's mode changed under a fed wall (13-native-1h-2l) ─────
try {
  modeChangeCore({ check });
} catch (err) {
  check('the mode change known answers ran to their end', false, String(err?.stack ?? err));
}

// ── 2i. where View → Projector Drawn by Metal is kept: each data folder's show.json (scripts/macshell-projector.mjs, PLAN 13-native-6g-3) ──
try {
  projectorCore({ check, probeSays, scratch, root });
} catch (err) {
  check('the projector choice part ran to its end', false, String(err?.stack ?? err));
}

// ── 2i-2. a projector nobody has met: mirrored, slow, 4:3, one of two, moved (scripts/macshell-wall.mjs, PLAN 13-native-1i) ──
try {
  await wallCore({ check, probeSays, scratch, root });
} catch (err) {
  check('the unknown projector part ran to its end', false, String(err?.stack ?? err));
}

// ── 2i-3. Show mode: every Mac setting it changes comes back, a killed app's too (scripts/macshell-showmode.mjs, PLAN 13-native-1v) ──
try {
  await showModeCore({ check, probeSays, probe: PROBE, scratch });
} catch (err) {
  check('the Show mode part ran to its end', false, String(err?.stack ?? err));
}

// ── 2j. Ambient TV's bar on known answers (scripts/macshell-ambient.mjs, PLAN 54n-12) ──
try {
  await ambientCore({ check });
  await dawnNodeCore({ check, root });
} catch (err) {
  check('the ambient part ran to its end', false, String(err?.stack ?? err));
}

// ── 2d. the live stream: the bridge's packets through the helper (scripts/macshell-live.mjs) ──
try {
  await liveCore({ check, note, PROBE, root, bridgeSource: nativePage().source, isMac });
} catch (err) {
  check('the live stream part ran to its end', false, String(err?.stack ?? err));
}

// ── 2f. the Gate A lines' own readings, on known answers (scripts/macshell-gate.mjs) ──
try {
  await gateCore({ check, root, scratch });
} catch (err) {
  check('the gate part ran to its end', false, String(err?.stack ?? err));
}

/*
  3b. The projector drawn by Metal (PLAN 13-native-1b: MetalProjector.swift,
  FrameDoor.swift, src/lib/metalProjector.ts). The app is opened with the View
  menu's choice on (`CG_METAL_PROJECTOR=1`) and the show sent to the wall the
  way an operator does it, from the palette. Then, over ten seconds of the
  show drawing: the frames the page drew, the frames it sent, the frames the
  app took into the wall's surfaces, the frames the wall presented, and what
  the wall last drew, read back from the wall itself, not from the page. A
  wall that opened and presented black, or presented nothing new (the wall
  counts a present only for a frame it had not shown), or a page that sent
  while the app took nothing, is red; so is a show that lost more
  than a sixth of its rate to the copy. Then the wall closed from the page,
  and the page's hook gone with it.

  Declared here, above part 3's top-level `await litInTheApp()`, not beside
  judgeMetal below: a `const` is not there until its line has run, and the
  Air's first run of this check stopped at part 3 on exactly that
  ("Cannot access 'METAL_QUESTION' before initialization").
*/
const METAL_QUESTION = `
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const out = {};
  const dbg = () => (window.chromaglassDebug ? window.chromaglassDebug() : null);
  const frames = () => (dbg() && dbg().webgpu && dbg().webgpu.frames) || 0;
  for (let end = performance.now() + 60000; performance.now() < end && frames() < 120; ) await sleep(250);
  const m = window.__CHROMAGLASS_NATIVE__ && window.__CHROMAGLASS_NATIVE__.metalProjector;
  if (!m) return JSON.stringify({ error: 'no metalProjector on the bridge' });
  out.before = await m.state();
  const rate = async (ms) => { const a = frames(), t = performance.now(); await sleep(ms); return (frames() - a) * 1000 / (performance.now() - t); };
  out.showFpsBefore = await rate(5000);
  const key = (k, o) => window.dispatchEvent(new KeyboardEvent('keydown', Object.assign({ key: k, bubbles: true }, o)));
  key('k', { ctrlKey: true });
  await sleep(400);
  if (!document.querySelector('[data-testid="palette-input"]')) { key('k', { metaKey: true }); await sleep(400); }
  const input = document.querySelector('[data-testid="palette-input"]');
  if (!input) return JSON.stringify({ error: 'the palette did not open' });
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, 'send the show');
  input.dispatchEvent(new Event('input', { bubbles: true }));
  await sleep(400);
  const row = document.querySelector('[data-testid="palette-row-open-wall"]');
  if (!row) return JSON.stringify({ error: 'the palette has no Send the show row' });
  row.click();
  for (let end = performance.now() + 10000; performance.now() < end; await sleep(200)) { out.opened = await m.state(); if (out.opened.open) break; }
  await sleep(3000);
  await m.stats(true);
  const page0 = window.__cgMetalProjector ? window.__cgMetalProjector() : null;
  out.showFpsDuring = await rate(10000);
  const page1 = window.__cgMetalProjector ? window.__cgMetalProjector() : null;
  out.page = page1;
  // The governor's rung beside the size drawn: the canvas is that share of the size asked (PLAN 13-native-1g).
  out.rung = (dbg() && dbg().governor && dbg().governor.rung) || null;
  // How far the show ran ahead of the GPU over those ten seconds (PLAN 13-native-1c, lib/framesAhead.ts), and the governor's lag.
  out.ahead = (dbg() && dbg().drawGate && dbg().drawGate.ahead) || null;
  out.lagMs = (dbg() && dbg().status && dbg().status.gpuLagMs) || 0;
  out.grid = (dbg() && dbg().status && dbg().status.grid) || 0;
  out.pageDrawn = page1 && page0 ? page1.drawn - page0.drawn : 0;
  // The copy's map time over these ten seconds alone, not since the wall opened (13-native-1c).
  out.mapWindowMs = page1 && page0 && page1.mapped > page0.mapped ? (page1.mapSum - page0.mapSum) / (page1.mapped - page0.mapped) : 0;
  out.pageSent = page1 && page0 ? page1.sent - page0.sent : 0;
  out.app = await m.stats(false);
  await m.stats(false);
  let look = null;
  for (let tries = 0; tries < 20 && !look; tries++) { look = (await window.webkit.messageHandlers.chromaglass.postMessage({ name: 'metal-projector', body: { op: 'look' } })).look; if (!look) await sleep(100); }
  out.look = look;
  /*
    PLAN 54r-0c-2: the stand-by card over this wall. The app plays the clip itself in a
    layer above the wall's, so the wall's own picture (the look read above) cannot say whether it is
    up: the app is asked whether its layer is uncovered with a decoded picture in it, and
    where the clip is, twice, a second and a half apart, so a card stuck on one frame is
    not counted as one playing. The wall's own presents are counted under it, because the
    show has to be where it has got to when the card comes down, not started again.
  */
  const card = async () => (await m.state()).standby || {};
  out.card = { before: await card() };
  if (m.standby) {
    const asked = performance.now();
    await m.standby(true);
    for (let end = asked + 8000; performance.now() < end; await sleep(50)) { out.card.up = await card(); if (out.card.up.showing) break; }
    out.card.upMs = performance.now() - asked;
    await m.stats(true);
    await sleep(1500);
    out.card.later = await card();
    const under = await m.stats(false);
    out.card.presentedUnder = (under && under.projector && under.projector.wall && under.projector.wall.presented) || 0;
    await m.standby(false);
    await sleep(300);
    out.card.down = await card();
  }
  out.closedFromPage = await m.close();
  await sleep(800);
  out.after = await m.state();
  out.hookAfter = typeof window.__chromaglassMirror;
  return JSON.stringify(out);
`;

// ── 3. the show, lit, in the app ────────────────────────────────────────────

if (isMac && !CORE_ONLY) {
  await litInTheApp();
} else {
  note(isMac ? 'the app itself was left out (--core)' : 'the app itself (part 3) is a Mac\'s to run: WebKit and AppKit are not here. Parts 1 and 2 above are whole.');
}

async function litInTheApp() {
  if (!NO_BUILD && !SHOWMODE) {
    const site = spawnSync('npm', ['run', 'build'], { cwd: root, encoding: 'utf8', timeout: 600_000 });
    check('the site builds', site.status === 0, site.status === 0 ? '' : String(site.stderr).split('\n').slice(-5).join(' | '));
    if (site.status !== 0) return;
  }
  // Show mode's reading opens no window, so it needs no site.
  if (!SHOWMODE) check('there is a built site to open', existsSync(join(root, 'dist', 'index.html')));
  const app = spawnSync('swift', ['build', '--package-path', pkg, '--product', 'ChromaGlassNative'], { encoding: 'utf8', timeout: 600_000 });
  check('the app builds', app.status === 0, app.status === 0 ? '' : `${app.stdout}\n${app.stderr}`.split('\n').filter((l) => /error/.test(l)).slice(0, 8).join(' | '));
  if (app.status !== 0) return;
  // Before the Mac's one GPU lock: nothing is drawn, so nobody has to wait for it.
  if (SHOWMODE) { await showModeOnThisMac({ check, note, program: join(binDir, 'ChromaGlassNative'), scratch, overFocus: process.argv.includes('--over-focus') }); return; }
  if (!existsSync(join(root, 'dist', 'index.html'))) return;

  /*
    The guard's proof. "A request to the outside failed" is what a Mac with its
    Wi-Fi off says too, guard or no guard. So the outside is brought here: a listener
    of this script's on the Mac's own network address, which is not localhost and so
    is beyond the guard, and which counts who reaches it. Guarded, the page's request
    must fail and the listener must hear nothing; then the app is opened once more
    with no guard, and the same request must arrive. Without that second run the
    first would pass on a listener nobody could have reached anyway.
  */
  const lan = Object.values(networkInterfaces()).flat().find((n) => n && n.family === 'IPv4' && !n.internal)?.address ?? null;
  let knocks = 0;
  const outside = createHttpServer((req, res) => { knocks++; res.writeHead(200, { 'access-control-allow-origin': '*' }); res.end('outside'); });
  if (lan) await new Promise((r) => outside.listen(0, lan, r));
  const lanUrl = lan ? `http://${lan}:${outside.address().port}/` : null;
  check('this Mac has a network address to stand in for the outside', !!lan, lan ?? 'none: the guard cannot be proven here');

  // What the app runs in the show and hands back. The page's own measures, the same
  // ones scripts/desktop.mjs reads through Playwright; only numbers leave the page.
  const reach = `await fetch(${JSON.stringify(lanUrl ?? 'http://192.0.2.1/')}, { mode: 'no-cors', cache: 'no-store' }).then(() => 'reached', () => 'blocked')`;
  const question = `
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const out = { gpu: !!navigator.gpu, bridge: null, frames: 0, start: window.__cgCheckAtStart || null };
    const native = window.__CHROMAGLASS_NATIVE__;
    out.bridge = native ? { shell: native.shell, platform: native.platform, members: Object.keys(native).sort(), tier: native.license && native.license.tier } : null;
    const end = performance.now() + 60000;
    while (performance.now() < end) {
      out.frames = (window.chromaglassDebug && window.chromaglassDebug().webgpu && window.chromaglassDebug().webgpu.frames) || 0;
      if (out.frames > 120) break;
      await sleep(250);
    }
    const grab = async () => {
      let g = null;
      for (let tries = 0; tries < 20; tries++) {
        g = await window.chromaglassDebug().grabFrame();
        if (!g || g.painted !== false) break;
        await new Promise((r) => requestAnimationFrame(r));
      }
      if (!g || g.painted === false) return null;
      let max = 0, lit = 0, colour = 0;
      const buckets = new Map();
      const sample = [];
      for (let i = 0; i < g.pixels.length; i += 4) {
        const hi = Math.max(g.pixels[i], g.pixels[i + 1], g.pixels[i + 2]);
        const lo = Math.min(g.pixels[i], g.pixels[i + 1], g.pixels[i + 2]);
        if (hi > max) max = hi;
        if (hi > 8) lit++;
        if (hi > 40 && (hi - lo) / hi > 0.25) colour++;
        const k = ((g.pixels[i] >> 4) << 8) | ((g.pixels[i + 1] >> 4) << 4) | (g.pixels[i + 2] >> 4);
        buckets.set(k, (buckets.get(k) || 0) + 1);
        if (i % 64 === 0) sample.push(g.pixels[i], g.pixels[i + 1], g.pixels[i + 2]);
      }
      const n = g.pixels.length / 4;
      return { width: g.width, height: g.height, max, lit: lit / n, colour: colour / n, top: Math.max(...buckets.values()) / n, sample };
    };
    if (out.frames > 120) {
      const first = await grab();
      if (first) await sleep(1000);
      const second = first ? await grab() : null;
      out.moved = first && second && first.sample.length === second.sample.length
        ? first.sample.filter((v, i) => Math.abs(v - second.sample[i]) > 4).length / first.sample.length : 0;
      if (first) { delete first.sample; out.plate = first; }
    }
    const debug = window.chromaglassDebug ? window.chromaglassDebug() : null;
    out.engine = debug ? debug.engine : null;
    const st = debug && debug.status;
    out.status = st ? { label: st.label, grid: st.grid, dpr: st.dpr, frameMs: st.frameMs, simMs: st.simMs, stepsPerSec: st.stepsPerSec } : null;
    // The app's own answers, from the real page. No and yes both: nothing to fill
    // before a window is open, an outside address not the app's to open, a message it
    // does not know refused; its own window brought forward, a message it does know
    // taken, and a window the page opens on the app's own address made.
    const wire = window.webkit.messageHandlers.chromaglass;
    out.fill = native ? await native.fillProjector().catch((e) => 'threw ' + e) : null;
    out.outsideOpen = native ? await native.openInBrowser('https://example.com/').catch((e) => 'threw ' + e) : null;
    out.front = native ? await native.bringToFront().catch((e) => 'threw ' + e) : null;
    out.ambient = await wire.postMessage({ name: 'set-ambient', body: true }).then(() => 'taken', () => 'refused');
    out.unknown = await wire.postMessage({ name: 'no-such-message', body: null }).then(() => 'taken', () => 'refused');
    const child = window.open(location.origin + '/remote-info.json', '_blank', 'left=60,top=60,width=640,height=360');
    out.opened = !!child;
    await sleep(300);
    if (child) child.close();
    ${hostQuestion}
    ${windowsQuestion}
    // The guard: this Mac's own server answers, and the listener beyond localhost is not reached.
    out.own = await fetch('/remote-info.json', { cache: 'no-store' }).then((r) => r.ok, () => false);
    out.lan = ${reach};
    return JSON.stringify(out);
  `;
  const control = `return JSON.stringify({ lan: ${reach} });`;

  /** Open the app on the built site, run one question in the show, and bring back its answer. */
  const ask = async (text, { offline, extra = {}, keep = false, timeoutMs = 150_000 }) => {
    const data = mkdtempSync(join(tmpdir(), 'cg-macshell-app-'));
    const file = join(data, 'question.js');
    writeFileSync(file, text);
    const env = { ...process.env, CHROMAGLASS_REPO: root, CHROMAGLASS_USER_DATA: data, CHROMAGLASS_QUERY: QUERY, CHROMAGLASS_BONJOUR: '0' };
    // The assistant's variables too: a pinned CHROMAGLASS_ASSISTANT makes the server refuse every pick while it
    // answers the pinned mode (so a Suggest pick would tick with nothing written), and a CHROMAGLASS_ASSISTANT_FILE
    // in the shell would point the menu's picks at a real switch file instead of this throwaway data folder.
    delete env.SHOW_KEY; delete env.PORT; delete env.CHROMAGLASS_OFFLINE; delete env.CHROMAGLASS_ASSISTANT; delete env.CHROMAGLASS_ASSISTANT_FILE;
    if (offline) env.CHROMAGLASS_OFFLINE = '1';
    // The app keeps a check off the projector by itself (WallPermit.swift). The Projector
    // menu's trial is about the wall, so it asks; the full run asks only when its caller did.
    if (PROJECTOR) env.CHROMAGLASS_WALL = '1';
    Object.assign(env, extra);
    let output = '';
    try {
      const child = spawn(join(binDir, 'ChromaGlassNative'), ['--check-eval', file], { env, stdio: ['ignore', 'pipe', 'pipe'] });
      child.stdout.on('data', (d) => { output += d.toString(); });
      child.stderr.on('data', (d) => { output += d.toString(); });
      const code = await Promise.race([new Promise((done) => child.once('exit', done)), sleep(timeoutMs).then(() => 'timeout')]);
      if (code === 'timeout') child.kill('SIGKILL');
      const line = output.split('\n').find((l) => l.startsWith('RESULT '));
      let answer = null;
      try { answer = line ? JSON.parse(line.slice(7)) : null; } catch { answer = null; }
      // `keep`: the folder (the take saved in it) stays until the judge calls `cleanup`.
      return { code, answer, said: output.split('\n').slice(-6).join(' | '), cleanup: keep ? () => rmSync(data, { recursive: true, force: true }) : null };
    } finally {
      if (!keep) rmSync(data, { recursive: true, force: true });
    }
  };

  const { acquireFilmLock } = await import('./maclock.mjs');
  const release = await acquireFilmLock({ label: 'macshell.mjs (the native app, lit)' });
  if (WINDOWED_ONLY) {
    try {
      await withBuiltDawnNode({ root, note }, () => windowedInTheApp({ ask, check, note, root, byName: true }).catch((err) => check('windowed show: its lines ran to their end', false, String(err?.stack ?? err))));
    } finally {
      release();
      outside.close();
    }
    return;
  }
  if (MODECHANGE_ONLY) {
    try {
      await withBuiltDawnNode({ root, note }, () => modeChangeInTheApp({ ask, check, note, root }).catch((err) => check('mode change: its lines ran to their end', false, String(err?.stack ?? err))));
    } finally { release(); outside.close(); }
    return;
  }
  if (COVERED_ONLY) {
    try {
      await withBuiltDawnNode({ root, note }, () => coveredInTheApp({ ask, check, note, root }).catch((err) => check('covered show: the covered show\'s lines ran to their end', false, String(err?.stack ?? err))));
    } finally {
      release();
      outside.close();
    }
    return;
  }
  if (PROJECTOR) {
    try { await projectorInTheApp({ ask, check, note }); } finally { release(); outside.close(); }
    return;
  }
  let guarded = null;
  let open = null;
  let knocksGuarded = 0;
  // A quiet tone for the system's sound to be heard in (macshell-host.mjs), for the guarded run only.
  const quiet = playTone(scratch);
  let metal = null;
  try {
    // 180 s, not the default 150: the windows part's cast (13-native-2c, 2f) adds about 20 s of waits.
    guarded = await ask(question, { offline: true, timeoutMs: 180_000 }).finally(quiet);
    knocksGuarded = knocks;
    open = await ask(control, { offline: false });
    // Offline as a show is: the frames' door must be inside the guard too.
    metal = await ask(METAL_QUESTION, { offline: true, extra: { CG_METAL_PROJECTOR: '1', ...(METAL_QUERY ? { CHROMAGLASS_QUERY: QUERY + METAL_QUERY } : {}) } });
    // The stream and a take (13-native-5), judged as it goes: its listener is this script's.
    await liveInTheApp({ ask, check, note, seconds: LIVE_SECONDS }).catch((err) => check('the stream and the take ran to their end', false, String(err?.stack ?? err)));
    // The rig (54n-9): OSC, Art-Net out and in, MIDI and Link, played at the app as `npm run rig` and `npm run link` play them.
    await rigInTheApp({ ask, check, note, lan }).catch((err) => check('rig: the rig\'s lines ran to their end', false, String(err?.stack ?? err)));
    // Ambient TV's caps read in this app's page (54n-12), as `npm run desktop` reads them in Electron's.
    await ambientInTheApp({ ask, check }).catch((err) => check('ambient TV: the ambient lines ran to their end', false, String(err?.stack ?? err)));
    // The three helper-plate parts read CG_DAWN_NODE: build.sh's own dawn.node when none is named (13-native-1h-12, macshell-dawnnode.mjs).
    await withBuiltDawnNode({ root, note }, async () => {
      // The projector wall under the helper's plate (13-native-1h): a launch of its own, on a Mac that has a dawn.node.
      await wallInTheApp({ ask, check, note, root }).catch((err) => check('plate walls: the wall\'s lines ran to their end', false, String(err?.stack ?? err)));
      // The wall while another app's window covers the show window (13-native-1u): two launches of its own, and a cover app.
      await coveredInTheApp({ ask, check, note, root }).catch((err) => check('covered show: the covered show\'s lines ran to their end', false, String(err?.stack ?? err)));
      // The show window dragged and in the Dock (13-native-6b-27c, 54n-11g): three launches of its own.
      await windowedInTheApp({ ask, check, note, root }).catch((err) => check('windowed show: its lines ran to their end', false, String(err?.stack ?? err)));
    });
    // Gate A's own lines (54n-10, 54n-11): kept awake, joined as the display, quits on close. Last, because it closes the show.
    await gateInTheApp({ ask, check }).catch((err) => check('gate: the gate\'s lines ran to their end', false, String(err?.stack ?? err)));
  } finally {
    release();
    outside.close();
  }
  const answer = guarded.answer;
  check('the app opens the show and answers the check', guarded.code === 0 && !!answer && !answer.error, answer?.error ?? (answer ? '' : `exit ${guarded.code}; the app said: ${guarded.said}`));
  if (!answer || answer.error) return;

  const members = Object.keys(nativePage().window.__CHROMAGLASS_NATIVE__ ?? {}).sort();
  check('the real page has the bridge, whole, when its document begins, before any script of its own',
    answer.start?.bridge === true && answer.start?.scripts === 0 && answer.bridge?.shell === 'desktop' && JSON.stringify(answer.bridge?.members) === JSON.stringify(members),
    JSON.stringify({ start: answer.start, members: answer.bridge?.members?.length }));
  check('the Mac\'s own web engine gives the page WebGPU', answer.gpu === true && answer.frames > 120, `${answer.frames} frames drawn; ${answer.engine ?? 'no engine named'}`);
  const p = answer.plate;
  const lit = !!p && p.max > 64 && p.lit > 0.5 && p.colour > 0.05 && p.top < 0.9 && answer.moved > 0.01;
  check('lit plate: the plate draws, lit, in colour and moving, in the native app', lit,
    p ? `${p.width}×${p.height}, brightest ${p.max}, ${(p.lit * 100).toFixed(0)}% lit, ${(p.colour * 100).toFixed(0)}% in colour, the commonest colour ${(p.top * 100).toFixed(0)}%, ${(answer.moved * 100).toFixed(0)}% of samples moved in a second` : 'no painted frame was read back');
  const said = { fill: answer.fill, outsideOpen: answer.outsideOpen, unknown: answer.unknown, front: answer.front, ambient: answer.ambient, opened: answer.opened };
  check('the app answers the page itself: no to what is not its to do, yes to what is',
    said.fill === false && said.outsideOpen === false && said.unknown === 'refused' && said.front === true && said.ambient === 'taken' && said.opened === true, JSON.stringify(said));
  check('guarded, the page reaches this Mac\'s server and not the listener beyond localhost', answer.own === true && answer.lan === 'blocked' && knocksGuarded === 0, `own ${answer.own}, beyond ${answer.lan}, ${knocksGuarded} knocks heard`);
  check('control: unguarded, the same request arrives, so the guard is what stopped it', open.answer?.lan === 'reached' && knocks > knocksGuarded, `beyond ${open.answer?.lan ?? `no answer (${open.said})`}, ${knocks - knocksGuarded} knocks heard`);
  judgeHost(answer, { check, note });
  judgeWindows(answer, { check, note });
  if (answer.status) note(`the engine said: ${JSON.stringify(answer.status)}`);
  judgeMetal(metal);
}

function judgeMetal(metal) {
  const a = metal?.answer;
  check('the projector drawn by Metal: the app opens the show with it chosen, and answers', metal?.code === 0 && !!a && !a.error, a?.error ?? (a ? '' : `exit ${metal?.code}; the app said: ${metal?.said}`));
  if (!a || a.error) return;
  check('the View menu\'s choice reaches the page: Metal here, chosen, nothing open yet', a.before?.available === true && a.before?.chosen === true && a.before?.open === false, JSON.stringify(a.before));
  const stage = a.opened?.open ? `${a.opened.width}x${a.opened.height}` : null;
  check('Send to wall opens the Metal projector, and the show draws at the size it asked for', !!stage && a.page?.size === stage && a.page?.format === 'bgra8unorm', `asked ${stage ?? 'nothing open'} (${a.opened?.fills ? 'over a projector screen' : 'a window on this screen'}, out ${JSON.stringify(a.opened?.output)}), drawn ${a.page?.size ?? 'none'} ${a.page?.format ?? ''}; the governor's rung after ten seconds: ${a.rung ? `${a.rung.dpr} of the size asked, grid ${a.rung.grid}` : 'not read'}`);
  /*
    13-native-1f: a screen with headroom gives the show a half-float canvas
    (PLAN 52-3), and the wall takes BGRA. The Air's run of 2026-12-04 had
    every such frame refused (drawn 596, sent 0) and the line above read
    "drawn  rgba16float". So the canvas's own format is said, and a canvas in
    any other format than the wall's must have had its frames drawn into
    BGRA, not dropped: the copy's frames counted against those drawn.
  */
  const canvas = a.page?.canvasFormat ?? null;
  const converted = a.page?.converted ?? 0;
  check('a canvas in another format than the wall\'s (half floats on a screen with headroom) has its frames drawn into BGRA, not dropped', !!canvas && (canvas === 'bgra8unorm' ? converted === 0 : converted > 0 && converted >= a.page.drawn / 3),
    `canvas ${canvas ?? 'unread'}; drawn into BGRA ${converted} of ${a.page?.drawn ?? 0} drawn since the wall opened`);
  const r = a.app?.projector?.receiver ?? {};
  const w = a.app?.projector?.wall ?? {};
  const secs = 10;
  // Sent is the page's own count, received the app's: a door that lost frames would show between them.
  check('the frames go: of those the show drew, at least a third were sent, and the app took nine in ten of those sent', a.pageDrawn > 0 && a.pageSent >= a.pageDrawn / 3 && r.received >= a.pageSent * 0.9 && (r.bad ?? 0) === 0,
    `in ${secs} s: drawn ${a.pageDrawn}, sent ${a.pageSent}, taken ${r.received} (refused, all surfaces busy: ${r.refused}; bad: ${r.bad}); map ${a.page?.mapMs} ms, send ${a.page?.sendMs} ms, copy in the app ${r.copyMsMean?.toFixed?.(2)} ms, page to app ${r.latencyMsMean?.toFixed?.(1)} ms (worst ${r.latencyMsMax?.toFixed?.(1)})`);
  check('the wall presents them, on the GPU without error, through MetalFX where it enlarges', w.presented >= secs * 10 && (w.gpuErrors ?? 0) === 0 && (a.opened?.output?.[0] > a.opened?.width ? w.presentedMetalFX > 0 : true),
    `presented ${w.presented} (${(w.presented / secs).toFixed(1)}/s, MetalFX ${w.presentedMetalFX}), repeats ${w.repeats}, dropped ${w.dropped}, link ${(w.vsyncs / secs).toFixed(1)} refreshes/s, GPU errors ${w.gpuErrors}, pool full ${w.poolFull}, GPU ${Number(w.gpuMsMean ?? 0).toFixed(2)} ms, latency ${Number(w.latencyMsMean ?? 0).toFixed(1)} ms`);
  const l = a.look;
  check('lit wall: what the wall drew, read back from the wall, is the plate and not black', !!l && l.max > 64 && l.lit > 0.3, l ? `${l.width}×${l.height}, brightest ${l.max}, ${(l.lit * 100).toFixed(0)}% lit` : 'no picture read back');
  /*
    13-native-1c: the copy is submitted right after a frame's draw, so the
    time it takes to map is how far the GPU was behind the show: before the
    cap, 93.8 ms at 56.6 frames a second on the Air (12-05), five of the
    show's frames, and ~205 ms at 512² (26 a second). With the show held to
    two frames ahead of the GPU the copy waits for those two and its own,
    so it maps within three of the show's frame intervals (and a frame's
    own 17 ms at 60). The cap's count rides along: never more than two
    unfinished when one was sent, and the offers it held.
  */
  const fps = a.showFpsDuring > 0 ? a.showFpsDuring : 60;
  const mapBar = 3 * Math.max(1000 / fps, 1000 / 60);
  // The count must have counted (the engine's draw calls it, and the queue answered): an
  // empty or refused count passes the depth on nothing, and a GPU that keeps up maps quickly
  // with no cap at all.
  const ah = a.ahead;
  const mapMs = a.mapWindowMs;
  check('the show runs at most two frames ahead of the GPU: the copy maps within three of its frames', !!ah && ah.sent > 0 && !ah.off && (ah.cap === 0 || ah.deepest <= ah.cap) && mapMs > 0 && mapMs <= mapBar,
    `map ${Number(mapMs).toFixed(1)} ms over the ten seconds (since the wall opened ${a.page?.mapMs}; bar ${mapBar.toFixed(0)} at ${fps.toFixed(1)}/s), grid ${a.grid}², GPU lag ${Number(a.lagMs).toFixed(1)} ms; frames ahead: ${ah ? `cap ${ah.cap}, counted ${ah.sent}, deepest ${ah.deepest}, mean ${(ah.waiting / Math.max(1, ah.sent)).toFixed(2)} already waiting at a send, ${ah.held} offers held${ah.off ? ', the queue would not say (off)' : ''}` : 'not read'}${METAL_QUERY ? `; asked ${METAL_QUERY}` : ''}`);
  check('the show keeps five sixths of its rate with the copy running', a.showFpsBefore > 0 && a.showFpsDuring >= a.showFpsBefore * 5 / 6, `${a.showFpsBefore?.toFixed?.(1)} frames/s before, ${a.showFpsDuring?.toFixed?.(1)} during`);
  const c = a.card ?? {};
  /*
    Where the card is, not only that the app says it is up: over the whole wall and on top of
    it, with the clip's 4:3 picture whole and centred in the black. Two points of slack for a
    wall whose size is not a round number. What it looks like on the glass is still an eye's
    to read (docs/plan/needs/54r-0c-2-card-on-the-wall.md).
  */
  const near = (p, q) => Math.abs(p - q) <= 2;
  const laid = ({ wall: w, card: k, picture: p, top } = {}) => {
    if (!w || !k || !p || !(w[2] > 0) || !(w[3] > 0)) return false;
    const h = Math.min(w[3], w[2] * 3 / 4), across = h * 4 / 3;
    return top === true && w.every((v, i) => near(v, k[i])) && near(p[2], across) && near(p[3], h)
      && near(p[0] + p[2] / 2, w[0] + w[2] / 2) && near(p[1] + p[3] / 2, w[1] + w[3] / 2);
  };
  // Two seconds for the first press, which opens the file: past that the operator has pressed again.
  check('Stand by lays the card over the Metal wall: off before, up within two seconds, and the clip running', c.before?.on === false && c.before?.covers === false && c.up?.showing === true && c.upMs <= 2000 && c.later?.showing === true && c.later?.seconds > c.up?.seconds + 0.75,
    `before ${JSON.stringify(c.before)}; up ${JSON.stringify(c.up)} after ${Number(c.upMs).toFixed(0)} ms; 1.5 s on ${JSON.stringify(c.later)}`);
  check('the card covers the whole wall, on top of the plate, with its picture whole and centred', laid(c.up) && laid(c.later),
    `wall ${c.later?.wall?.map((v) => v.toFixed(0))}, black ${c.later?.card?.map((v) => v.toFixed(0))}, picture ${c.later?.picture?.map((v) => v.toFixed(0))}, on top ${c.later?.top}`);
  check('the show goes on being presented under the card, and the card comes down when asked', c.presentedUnder >= 15 && c.down?.on === false && c.down?.covers === false,
    `presented under it ${c.presentedUnder} in 1.5 s; after ${JSON.stringify(c.down)}`);
  check('closed from the page, the wall goes and the page stops copying', a.after?.open === false && a.hookAfter === 'undefined', `open ${a.after?.open}, hook ${a.hookAfter}`);
}

rmSync(scratch, { recursive: true, force: true });
const failed = results.filter((ok) => !ok).length;
console.log(`\n${results.length - failed} of ${results.length} passed`);
process.exit(failed ? 1 : 0);

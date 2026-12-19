#!/usr/bin/env node
/**
 * The hand-over from the Electron Mac app to the native one (PLAN.md 54n-1,
 * 54n-2c; Gate A rows 9, 29 and 30), measured in Node.
 *
 *   npm run handover              the checks
 *   npm run handover -- --break   the same checks against the pieces as they
 *                                 were before 54n-1: the feed as electron-builder
 *                                 writes it (no floor), no macOS gate, a kit
 *                                 written with a plain writeFile. The gate, feed
 *                                 and kit lines must go red.
 *
 * What the owner would be hurt by on the day the last Electron release goes
 * out, in the order it would happen:
 *
 *   1. a Mac on macOS 15 takes the native app's zip and is left with an app
 *      that does not open and no Electron to go back to (row 9). So the feed
 *      file scripts/handoverfeed.mjs writes is read back the way the two gates
 *      read it: electron-updater 6.8.10's own rule (AppUpdater.
 *      checkIfUpdateSupported: semver.lt(os.release(), minimumSystemVersion)),
 *      mirrored below because the Electron copies already installed honour
 *      only that one, and desktop/updates.js's macOSHold, through startUpdates
 *      with a stand-in updater that calls isUpdateSupported where the real one
 *      does (isUpdateAvailable), so what the menu says is what is checked;
 *   2. the page's own storage (presets, set list, song maps) stays behind,
 *      because WebKit keeps the native app's per bundle id (row 30). So the
 *      page's writer (src/lib/handoverKit.ts) is driven with the states the
 *      updater sends, the kit goes through updates.js's saveHandoverKit into a
 *      folder, and the native side's reader imports it once: every carried
 *      store on the far side is the near side's, byte for byte. The native
 *      app's own half, the first-launch copy (row 29), runs on the real Swift
 *      code in `npm run macshell -- --core`'s hand-over part;
 *   3. a kit written outside a hand-over, or by a page gone wrong: refused.
 */
import { EventEmitter } from 'node:events';
import * as fs from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import semver from 'semver';
import { macOSHold as realHold, saveHandoverKit as realSave, startUpdates, HANDOVER_KIT, HANDOVER_KIT_MAX } from '../desktop/updates.js';
import { handoverFeed as realFeed, darwinFor, HANDOVER_MACOS } from './handoverfeed.mjs';
import { handoverPending, startHandoverWriter, takeHandoverKit, HANDOVER_KIT_EVERY_MS } from '../src/lib/handoverKit.ts';
import { exportShowKit, importShowKit, BACKUP_KEYS } from '../src/lib/showKit.ts';

// Node has no IndexedDB, so the show kit's music read (src/lib/musicDb.ts)
// logs four stack traces each export and gives none, which is what the kit
// then carries: the music side is the showkit check's. Those lines only are
// kept off the output so a real error reads.
for (const k of ['error', 'warn']) {
  const was = console[k];
  console[k] = (...a) => { if (!/^musicDb\./.test(String(a[0]))) was(...a); };
}

const BREAK = process.argv.includes('--break');
let failed = 0;
let ran = 0;
const check = (name, ok, detail = '') => {
  ran++;
  if (!ok) failed++;
  console.log(`${ok ? ' ok ' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
};

// --break: the pieces before 54n-1.
const handoverFeed = BREAK
  ? (o) => realFeed(o).split('\n').filter((l) => !/^(minimumSystemVersion|minimumMacOS):/.test(l)).join('\n')
  : realFeed;
const saveHandoverKit = BREAK
  ? (f, j, dir, text) => { try { f.mkdirSync(dir, { recursive: true }); f.writeFileSync(j(dir, HANDOVER_KIT), String(text)); return true; } catch { return false; } }
  : realSave;
const macOSHold = BREAK ? () => null : realHold;

/** The top-level scalars of a latest-mac.yml as electron-updater's js-yaml reads them (quoted strings, true, numbers). */
function readFeed(text) {
  const out = {};
  for (const line of text.split('\n')) {
    const m = /^([A-Za-z]+):\s*(.*)$/.exec(line);
    if (!m || m[2] === '') continue;
    const v = m[2];
    out[m[1]] = /^'.*'$/.test(v) ? v.slice(1, -1) : v === 'true' ? true : v === 'false' ? false : /^\d+(\.\d+)?$/.test(v) ? Number(v) : v;
  }
  return out;
}

/** electron-updater 6.8.10's own rule, AppUpdater.checkIfUpdateSupported, for a Mac whose kernel is `osRelease`. */
function libraryRule(osRelease) {
  return (info) => {
    const min = info?.minimumSystemVersion;
    if (!min) return true;
    try { return !semver.lt(osRelease, min); } catch { return true; }
  };
}

// The macOS each Mac runs, its kernel (uname -r), and whether it runs the native app.
const MACS = [
  { macos: '14.7.2', darwin: '23.6.0', runs: false },
  { macos: '15.5', darwin: '24.5.0', runs: false },
  { macos: '15.7.3', darwin: '24.6.0', runs: false },
  { macos: '26.0', darwin: '25.0.0', runs: true },
  { macos: '26.2', darwin: '25.2.0', runs: true },
  { macos: '27.0', darwin: '26.0.0', runs: true },
];

// ── 1. The feed and the two gates (row 9, 54n-1) ──────────────────────────
const yml = handoverFeed({ version: '2.0.0', zip: 'ChromaGlass-2.0.0-arm64-mac.zip', sha512: 'c2hhNTEy', size: 123456, releaseDate: '2027-01-10T18:00:00.000Z' });
const info = readFeed(yml);
check('the hand-over feed says it is the hand-over, for 2.0.0', info.handover === true && info.version === '2.0.0' && info.path === 'ChromaGlass-2.0.0-arm64-mac.zip', JSON.stringify(info));
check(`darwinFor: macOS 11 → 20, 15 → 24, 26 → 25, 27 → 26; 10.15 and "x" → none`,
  darwinFor('11') === '20.0.0' && darwinFor('15.5') === '24.0.0' && darwinFor('26.0') === '25.0.0' && darwinFor('27') === '26.0.0' && darwinFor('10.15') === null && darwinFor('x') === null);
check(`the feed's floor is macOS ${HANDOVER_MACOS} for both gates`, info.minimumMacOS === HANDOVER_MACOS && info.minimumSystemVersion === '25.0.0', `${info.minimumMacOS} / ${info.minimumSystemVersion}`);

// The copies already installed: only electron-updater's rule.
const old = MACS.map((m) => ({ ...m, takes: libraryRule(m.darwin)(info) }));
check('an Electron copy already installed (its updater\'s own rule only) holds every Mac below 26 and lets every Mac on 26 or newer through',
  old.every((m) => m.takes === m.runs), old.map((m) => `${m.macos}:${m.takes ? 'takes' : 'held'}`).join(' '));
check('a release with no floor (every Electron release before it) holds nobody', MACS.every((m) => libraryRule(m.darwin)(readFeed(realFeed({ version: '1.4.0', zip: 'a.zip', sha512: 'x', size: 1 }).replace(/^(minimumSystemVersion|minimumMacOS):.*$/gm, ''))) && macOSHold({ version: '1.4.0' }, m.macos) === null));

// The copies from here on: macOSHold first, the library's rule after it.
check('macOSHold: 15.5 is held, and the reason names both versions', /needs macOS 26 or newer; this Mac has macOS 15\.5/.test(macOSHold(info, '15.5') ?? ''), macOSHold(info, '15.5'));
check('macOSHold: 26.0, 26.1 and 27 are not held', ['26.0', '26.1', '27.0'].every((v) => macOSHold(info, v) === null));
check('macOSHold: a Mac whose version cannot be read is held (fails closed)', [undefined, '', 'Sequoia'].every((v) => /could not be read/.test(macOSHold(info, v) ?? '')));
check('macOSHold: a floor it cannot read holds every Mac', /cannot read/.test(macOSHold({ ...info, minimumMacOS: 'next year' }, '26.1') ?? ''));

/** electron-updater's autoUpdater as far as updates.js and the gate touch it: isUpdateSupported is called where isUpdateAvailable calls it. */
function fakeUpdater(osRelease) {
  const u = new EventEmitter();
  // The kernel is read at each look, so a test can update the Mac under it.
  u.kernel = osRelease;
  let supported = (info) => libraryRule(u.kernel)(info);
  Object.defineProperty(u, 'isUpdateSupported', { get: () => supported, set: (f) => { if (f) supported = f; }, configurable: true });
  u.feed = null;
  u.checkForUpdates = async () => {
    u.emit('checking-for-update');
    const ok = await Promise.resolve(u.isUpdateSupported(u.feed));
    u.emit(ok ? 'update-available' : 'update-not-available', u.feed);
    return null;
  };
  u.downloadUpdate = async () => [];
  u.quitAndInstall = () => {};
  u.setFeedURL = () => {};
  return u;
}
function mac(m, feed = info) {
  const h = { dialogs: [], pushed: [] };
  h.updater = fakeUpdater(m.darwin);
  h.updater.feed = feed;
  // Kept, so a test can change the macOS updates.js reads at the next look.
  h.deps = {
    autoUpdater: h.updater, off: null, version: '1.3.2808', signed: true, feed: null, auto: false,
    systemVersion: BREAK ? undefined : m.macos,
    notify: () => {}, openExternal: () => {}, quiet: () => false, dialog: (d) => h.dialogs.push(d),
    onChange: (s) => h.pushed.push(s), save: () => {}, busy: () => null, confirm: async () => false,
    setTimer: () => ({}), clearTimer: () => {},
  };
  h.u = startUpdates(h.deps);
  return h;
}
for (const m of MACS) {
  const h = mac(m);
  await h.u.check(true);
  const s = h.u.state;
  if (m.runs) {
    check(`the app on macOS ${m.macos}: the hand-over is found, and the page is told it is the hand-over`, s.status === 'available' && s.handover === true && s.held === null, JSON.stringify({ status: s.status, handover: s.handover, held: s.held }));
  } else {
    check(`the app on macOS ${m.macos}: nothing is found, the menu keeps why, and Check for Updates says it plainly`,
      s.status === 'none' && s.handover === false && /needs macOS 26/.test(s.held ?? '') && h.dialogs.length === 1 && /stays on this version/.test(h.dialogs[0].message) && /keep 1\.3\.2808, which goes on working/.test(h.dialogs[0].detail),
      JSON.stringify({ status: s.status, held: s.held, said: h.dialogs[0]?.detail }));
  }
}
{
  // A held Mac whose macOS and kernel become 26's: the next look, through the
  // same wrapped gate (both halves of it), finds it, and the old reason goes.
  const h = mac(MACS[1]);
  await h.u.check(false);
  const wasHeld = /needs macOS 26/.test(h.u.state.held ?? '');
  h.deps.systemVersion = BREAK ? undefined : '26.1';
  h.updater.kernel = '25.1.0';
  await h.updater.checkForUpdates();
  check('a held Mac updated to 26 finds the hand-over at the next look, and the reason is gone', wasHeld && h.u.state.status === 'available' && h.u.state.held === null && h.u.state.handover === true, JSON.stringify({ wasHeld, status: h.u.state.status, held: h.u.state.held }));
}
{
  // A feed with only the library's floor (minimumSystemVersion, no
  // minimumMacOS): macOSHold lets it by, and the library's rule, still run
  // after it, holds a Mac below 26, with a reason for the menu.
  const floorOnly = readFeed(yml.split('\n').filter((l) => !/^minimumMacOS:/.test(l)).join('\n'));
  const lo = mac(MACS[1], floorOnly);
  await lo.u.check(false);
  const hi = mac(MACS[3], floorOnly);
  await hi.u.check(false);
  check('a feed with only the library\'s floor: macOSHold passes it, the library still holds macOS 15.5 and lets 26.0 through',
    floorOnly.minimumMacOS === undefined && macOSHold(floorOnly, '15.5') === null && lo.u.state.status === 'none' && /newer macOS/.test(lo.u.state.held ?? '') && hi.u.state.status === 'available',
    JSON.stringify({ lo: [lo.u.state.status, lo.u.state.held], hi: hi.u.state.status }));
}
{
  // An ordinary release after the hand-over is not one: the page stops writing.
  const h = mac(MACS[3]);
  h.updater.feed = { version: '2.0.1', files: [{ url: 'b.zip' }] };
  await h.u.check(false);
  check('an ordinary release is not taken for the hand-over', h.u.state.status === 'available' && h.u.state.handover === false);
}

// ── 2. The kit on its way out (row 30, 54n-2c) ───────────────────────────
const tmp = fs.mkdtempSync(join(tmpdir(), 'cg-handover-'));
try {
  const dir = join(tmp, 'userData');
  check('a file that is not a show kit is not kept', !saveHandoverKit(fs, join, dir, '{"format":"something-else"}') && !saveHandoverKit(fs, join, dir, 'not json') && !saveHandoverKit(fs, join, dir, 42) && !fs.existsSync(join(dir, HANDOVER_KIT)));
  // The cap counts what updates.js counts (the string's length): one past it
  // is refused, the cap itself is kept.
  const padded = (len) => { const head = '{"format":"chromaglass-show","pad":"'; return head + 'x'.repeat(len - head.length - 2) + '"}'; };
  check(`one past the cap (${HANDOVER_KIT_MAX / 1024 / 1024} MB) is not kept`, padded(HANDOVER_KIT_MAX + 1).length === HANDOVER_KIT_MAX + 1 && !saveHandoverKit(fs, join, dir, padded(HANDOVER_KIT_MAX + 1)) && !fs.existsSync(join(dir, HANDOVER_KIT)));
  check('a kit of exactly the cap is kept', saveHandoverKit(fs, join, dir, padded(HANDOVER_KIT_MAX)) && fs.statSync(join(dir, HANDOVER_KIT)).size === HANDOVER_KIT_MAX);
  fs.rmSync(dir, { recursive: true, force: true });
  const first = '{"format":"chromaglass-show","n":1}';
  check('a show kit is kept, readable by this user only, with no temporary file left', saveHandoverKit(fs, join, dir, first) && fs.readFileSync(join(dir, HANDOVER_KIT), 'utf8') === first && (fs.statSync(join(dir, HANDOVER_KIT)).mode & 0o777) === 0o600 && fs.readdirSync(dir).length === 1,
    `${(fs.statSync(join(dir, HANDOVER_KIT)).mode & 0o777).toString(8)}; ${fs.readdirSync(dir).join(', ')}`);
  // A write that cannot finish (the disk full, here a rename that throws) leaves the last good kit.
  const failing = { ...fs, renameSync: () => { throw new Error('ENOSPC'); } };
  check('a write that fails part way leaves the last good kit, and no temporary file', !saveHandoverKit(failing, join, dir, '{"format":"chromaglass-show","n":2}') && fs.readFileSync(join(dir, HANDOVER_KIT), 'utf8') === first && fs.readdirSync(dir).length === 1, fs.readdirSync(dir).join(', '));
  fs.rmSync(dir, { recursive: true, force: true });

  // The writer, driven by the states updates.js sends.
  const S = (status, handover = true) => ({ status, handover, current: '1.3.2808', signed: true, version: '2.0.0', url: null, percent: 0, error: null });
  check('handoverPending: found, downloading and ready are pending; checking, none, an error and an ordinary release are not',
    ['available', 'downloading', 'ready'].every((st) => handoverPending(S(st))) && !['checking', 'none', 'error', 'idle'].some((st) => handoverPending(S(st))) && !handoverPending(S('ready', false)) && !handoverPending(null));
  const listeners = new Set();
  const saved = [];
  let state = S('idle', false);
  let gate = null; // when set, each save waits on it: a slow disk
  const bridge = {
    saveHandoverKit: async (text) => { saved.push(text); if (gate) await gate; return saveHandoverKit(fs, join, dir, text); },
    updates: { state: async () => state, onChange: (fn) => { listeners.add(fn); return () => listeners.delete(fn); } },
  };
  const send = async (s) => { state = s; for (const fn of listeners) fn(s); await new Promise((r) => setTimeout(r, 5)); };
  const timers = [];
  let n = 0;
  globalThis.localStorage = (() => { const m = new Map(); return { m, getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), clear: () => m.clear() }; })();
  const A = globalThis.localStorage;
  // Every carried store holds its own value, so the far side's compare cannot
  // pass on two empties; four of them in the shape the app writes.
  BACKUP_KEYS.forEach(({ key }, i) => A.setItem(key, JSON.stringify({ store: key, n: i })));
  A.setItem('chromaglass-user-presets', JSON.stringify([{ id: 'user-1', name: 'Fillmore Night', version: 3 }]));
  A.setItem('chromaglass-setlist', JSON.stringify({ name: 'Dec 30', items: [{ preset: 'clock-glass' }] }));
  A.setItem('chromaglass-song-shows', '[{"id":"s1","song":{"title":"Dark Star"},"actions":[]}]');
  A.setItem('chromaglass-desk-tabs', '{"v":1,"tabs":[{"id":"setup","name":"Setup"}]}');
  A.setItem('chromaglass:license-key', 'licence-token-a8d7');
  const stop = startHandoverWriter(bridge, {
    exportKit: async () => { n++; return (await exportShowKit('1.3.2808')).text; },
    every: HANDOVER_KIT_EVERY_MS,
    setTimer: (fn, ms) => { const t = { fn, ms }; timers.push(t); return t; },
    clearTimer: (t) => { const i = timers.indexOf(t); if (i >= 0) timers.splice(i, 1); },
  });
  await send(S('checking', false));
  await send(S('available', false));
  check('an ordinary update writes no kit', saved.length === 0 && timers.length === 0);
  await send(S('available'));
  // Work done while the download runs must reach the next kit, not the first one again.
  A.setItem('chromaglass-setlist', JSON.stringify({ name: 'Dec 30, encore added', items: [{ preset: 'clock-glass' }, { preset: 'lava-lamp' }] }));
  check('the hand-over found: the kit is written at once, and again every five minutes', saved.length === 1 && timers.length === 1 && timers[0].ms === 5 * 60 * 1000, `${saved.length} written, timers ${timers.map((t) => t.ms).join(',')}`);
  for (let p = 0; p < 20; p++) await send({ ...S('downloading'), percent: p * 5 });
  check('a download\'s progress writes it once more, not once a percent', saved.length === 2 && timers.length === 1, `${saved.length} written`);
  check('that second kit carries what changed after the first', !saved[0].includes('encore added') && saved[1].includes('encore added') && fs.readFileSync(join(dir, HANDOVER_KIT), 'utf8').includes('encore added'));
  gate = new Promise(() => {}); // the next save never finishes
  await send(S('ready'));
  timers[0].fn(); timers[0].fn(); timers[0].fn();
  await new Promise((r) => setTimeout(r, 5));
  check('ready to restart: written again, and one write at a time while the disk is slow', saved.length === 3, `${saved.length} started`);
  gate = null;
  stop();
  await send(S('none'));
  check('stopped: nothing more, and its timer is cleared', timers.length === 0);

  // The far side: the native app's page, after Handover.swift carried the file (row 29, macshell's part).
  const written = fs.readFileSync(join(dir, HANDOVER_KIT), 'utf8');
  const kit = (await exportShowKit('1.3.2808')).text;
  const sameButTime = (a, b) => a.replace(/"made": "[^"]*"/, '') === b.replace(/"made": "[^"]*"/, '');
  // Three exports: found, the first progress tick, ready (the timer's calls
  // while ready's save hung were turned away, so they exported nothing).
  check('the file on disk is the page\'s show kit as it stands, from three exports', sameButTime(written, kit) && n === 3, `${n} exports, ${written.length} and ${kit.length} bytes`);
  const carried = BACKUP_KEYS.map((k) => k.key);
  const before = Object.fromEntries(carried.map((k) => [k, A.getItem(k)]));
  check(`all ${carried.length} carried stores had a value on the Electron side`, carried.every((k) => before[k] !== null), carried.filter((k) => before[k] === null).join(', '));
  globalThis.localStorage = (() => { const m = new Map(); return { m, getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), clear: () => m.clear() }; })();
  const B = globalThis.localStorage;
  B.setItem('chromaglass:license-key', 'licence-token-native');
  let handed = written;
  const native = { handoverKit: async () => { const t = handed; handed = null; return t; } };
  const summary = await takeHandoverKit(native, importShowKit);
  const differ = carried.filter((k) => B.getItem(k) !== before[k]);
  check('the native page imports it, and every carried store is the Electron page\'s, byte for byte', typeof summary === 'string' && differ.length === 0, differ.join(', ') || summary);
  check('the licence token did not ride in the kit, and the native side\'s own is left alone (the licence file carries it)', B.getItem('chromaglass:license-key') === 'licence-token-native' && !written.includes('licence-token-a8d7'));
  B.setItem('chromaglass-setlist', '{"name":"changed on the native app"}');
  check('a second launch is handed nothing, so later work is not imported over', (await takeHandoverKit(native, importShowKit)) === null && B.getItem('chromaglass-setlist') === '{"name":"changed on the native app"}');
  // takeHandoverKit logs the refusal, as it should in the app; here it is the line's subject, so it is kept off the output.
  const err = console.error; console.error = () => {};
  const newer = await takeHandoverKit({ handoverKit: async () => '{"format":"chromaglass-show","version":99}' }, importShowKit);
  console.error = err;
  check('a kit from a newer ChromaGlass is dropped, and nothing is written', newer === null && B.getItem('chromaglass-setlist') === '{"name":"changed on the native app"}');
  check('the Electron app hands its own page no kit', (await takeHandoverKit({ handoverKit: async () => null }, importShowKit)) === null);
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}

// ── 3. The wiring, read from the source ───────────────────────────────────
{
  // Comments taken out first, so a line that only mentions the wiring does
  // not pass for it (JS and Swift share // and /* */).
  const read = (p) => fs.readFileSync(p, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"\\])\/\/.*$/gm, '$1');
  const main = read('desktop/main.js');
  const preload = read('desktop/preload.cjs');
  const bridge = read('mac/Sources/ChromaGlassShellCore/Resources/bridge.js');
  check('Electron keeps a kit only while the hand-over is on its way (main.js asks updates.state.handover)', /ipcMain\.handle\('chromaglass:handover-kit-save',[^\n]*state\.handover === true && saveHandoverKit\(/.test(main));
  check('Electron is told the Mac\'s macOS version', /systemVersion:\s*process\.getSystemVersion\(\)/.test(main));
  check('both bridges carry handoverKit and saveHandoverKit, and the native one asks the app for the kit', ['handoverKit', 'saveHandoverKit'].every((k) => new RegExp(`\\b${k}\\s*[(:]`).test(preload) && new RegExp(`\\b${k}\\s*[(:]`).test(bridge)) && /ipcRenderer\.invoke\('chromaglass:handover-kit-save'/.test(preload) && /handoverKit:\s*\(\)\s*=>\s*invoke\('handover-kit'\)/.test(bridge) && /case "handover-kit":/.test(read('mac/Sources/ChromaGlassNative/ShowHost.swift')));
  check('the page starts the writer and the reader (src/main.tsx)', /startHandoverWriter\(/.test(read('src/main.tsx')) && /takeHandoverKit\(/.test(read('src/main.tsx')));
}

console.log(`\n${ran - failed} of ${ran} hand-over checks passed${BREAK ? ' (--break: the gate, feed and kit lines must be red)' : ''}`);
process.exit(failed ? 1 : 0);

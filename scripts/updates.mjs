#!/usr/bin/env node
/**
 * The Mac app finds, offers and installs its new versions the way it says it
 * does (PLAN.md 13-update; desktop/updates.js).
 *
 *   npm run updates
 *
 * Asked 2026-10-25: a download link on the site and the profile, a new app on
 * every release, and updating from inside the app. What a performer would be
 * hurt by is the app doing something on its own in the middle of a set, so
 * most of what is asked here is what it must NOT do: never restart itself,
 * never open the browser or a box unasked, never notify over a projector. And
 * what an owner would be hurt by is a release that the installed apps cannot
 * find: the .dmg's name, the feed and the site's link have to agree across
 * three files, so the check reads all three rather than trusting a constant.
 *
 * Plain Node, no Electron: updates.js is handed everything Electron it uses,
 * and here those are stand-ins that record each call, with electron-updater's
 * events sent in the orders it sends them. The real updater against a real
 * feed is `npm run desktop -- --packaged`'s "updates" line, on the packed app.
 */
import { EventEmitter } from 'node:events';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'esbuild';

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const { startUpdates, updateMenuItem, autoMenuItem, updatesHook, updatesOff, downloadUrl, RELEASES, DMG, FIRST_CHECK_MS, RECHECK_MS, BUSY_RETRY_MS } =
  await import(pathToFileURL(join(REPO, 'desktop', 'updates.js')).href);
const { updatesCall } = await import(pathToFileURL(join(REPO, 'server', 'assistantUpdates.js')).href);

const tmp = mkdtempSync(join(tmpdir(), 'cg-updates-'));
const out = join(tmp, 'macApp.mjs');
await build({ entryPoints: [join(REPO, 'src', 'lib', 'macApp.ts')], bundle: true, format: 'esm', platform: 'node', outfile: out, logLevel: 'warning' });
const { macAppRow, onMacComputer, MAC_DOWNLOAD_URL, MAC_FIRST_OPEN, MAC_APP_NOTARISED } = await import(pathToFileURL(out).href);
rmSync(tmp, { recursive: true, force: true });

let failed = 0;
const check = (name, ok, detail = '') => {
  if (!ok) failed++;
  console.log(`${ok ? ' ok ' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
};

/** electron-updater's autoUpdater, as far as updates.js touches it, recording each call. */
function fakeUpdater() {
  const u = new EventEmitter();
  u.calls = { check: 0, install: 0, feed: null, download: 0, autoDownloadAtCheck: [] };
  u.checkForUpdates = async () => { u.calls.check++; u.calls.autoDownloadAtCheck.push(u.autoDownload); return null; };
  u.downloadUpdate = async () => { u.calls.download++; return []; };
  u.quitAndInstall = () => { u.calls.install++; };
  u.setFeedURL = (f) => { u.calls.feed = f; };
  return u;
}

/** Everything else: timers held until fired, and every outward call written down. */
function harness({ signed = false, feed = null, off = null, quiet = false, squirrel = false, auto, busy = null, yes = false } = {}) {
  const h = { timers: [], notes: [], opened: [], dialogs: [], changes: 0, pushed: [], quiet, busy, saved: [], asked: [], yes };
  h.updater = off ? null : fakeUpdater();
  // Squirrel.Mac (Electron's own autoUpdater), which says when macOS has the update.
  h.native = squirrel ? new EventEmitter() : undefined;
  h.u = startUpdates({
    autoUpdater: h.updater,
    off,
    version: '1.3.0',
    signed,
    feed,
    notify: (title, body) => h.notes.push({ title, body }),
    openExternal: (url) => { h.opened.push(url); },
    quiet: () => h.quiet,
    dialog: (d) => h.dialogs.push(d),
    onChange: (st) => { h.changes++; h.pushed.push(st); },
    nativeUpdater: h.native,
    auto,
    save: (on) => h.saved.push(on),
    busy: () => h.busy,
    confirm: async (d) => { h.asked.push(d); return h.yes; },
    setTimer: (fn, ms) => { const t = { fn, ms }; h.timers.push(t); return t; },
    clearTimer: (t) => { h.timers = h.timers.filter((x) => x !== t); },
  });
  h.fire = async () => { const t = h.timers.shift(); t.fn(); await new Promise((r) => setImmediate(r)); return t; };
  return h;
}

const RELEASE = {
  version: '1.3.99',
  files: [{ url: 'ChromaGlass-1.3.99-arm64-mac.zip' }, { url: 'ChromaGlass-mac-arm64.dmg' }],
};

// --- When it looks at all -------------------------------------------------
check('a copy run from the repo does not look', !!updatesOff({ packaged: false, env: {} }));
check('the packed app looks', updatesOff({ packaged: true, env: {} }) === null);
check('under the check with the network off it does not look', !!updatesOff({ packaged: true, env: { CHROMAGLASS_OFFLINE: '1' } }));
check('under the check with a feed of its own it looks', updatesOff({ packaged: true, env: { CHROMAGLASS_OFFLINE: '1', CHROMAGLASS_UPDATE_FEED: 'http://127.0.0.1:1/' } }) === null);
check('CHROMAGLASS_NO_UPDATES switches it off', !!updatesOff({ packaged: true, env: { CHROMAGLASS_NO_UPDATES: '1' } }));

// --- Where the new .dmg is ---------------------------------------------------
check('the GitHub feed gives the newest release\'s .dmg', downloadUrl(RELEASE, null) === `${RELEASES}ChromaGlass-mac-arm64.dmg`, downloadUrl(RELEASE, null));
check('a feed of its own gives that feed\'s .dmg', downloadUrl(RELEASE, 'http://127.0.0.1:9/feed') === 'http://127.0.0.1:9/feed/ChromaGlass-mac-arm64.dmg');
check('a release that lists no .dmg still gives the fixed name', downloadUrl({ version: '2.0.0', files: [{ url: 'a.zip' }] }, null) === `${RELEASES}${DMG}`);
for (const bad of ['https://example.com/ChromaGlass.dmg', 'http://github.com/jstevoh/chromaglass-releases/releases/x.dmg', 'file:///Applications/x.dmg', 'https://github.com/someone/else/releases/x.dmg', 'https://github.com/jstevoh/chromaglass/releases/x.dmg']) {
  check(`a release that names another address opens the fixed link instead (${bad.split(':')[0]}, ${new URL(bad).host || 'no host'})`, downloadUrl({ version: '2.0.0', files: [{ url: bad }] }, null) === `${RELEASES}${DMG}`, downloadUrl({ version: '2.0.0', files: [{ url: bad }] }, null));
}
check('a whole address under the downloads repository\'s releases is kept', downloadUrl({ version: '2.0.0', files: [{ url: 'https://github.com/jstevoh/chromaglass-releases/releases/download/desktop-v2.0.0/ChromaGlass-mac-arm64.dmg' }] }, null).endsWith('desktop-v2.0.0/ChromaGlass-mac-arm64.dmg'));
check('with the check\'s feed, an address off the feed gives the feed\'s fixed link', downloadUrl({ files: [{ url: 'https://example.com/x.dmg' }] }, 'http://127.0.0.1:9/') === `http://127.0.0.1:9/${DMG}`);

// --- Ad hoc (today): it says so, and the performer downloads -----------------
{
  const h = harness();
  check('ad hoc: nothing downloads by itself', h.updater.autoDownload === false && h.updater.autoInstallOnAppQuit === false);
  check('ad hoc: nothing is asked of the network before the first check is due', h.updater.calls.check === 0 && h.timers.length === 1 && h.timers[0].ms === FIRST_CHECK_MS, `first check at ${h.timers[0]?.ms} ms`);
  await h.fire();
  check('ad hoc: the first check runs, and the next is set', h.updater.calls.check === 1 && h.timers.length === 1 && h.timers[0].ms === RECHECK_MS, `next in ${h.timers[0]?.ms} ms`);
  h.updater.emit('checking-for-update');
  h.updater.emit('update-available', RELEASE);
  check('ad hoc: a new version is offered as a download', h.u.state.status === 'available' && h.u.state.version === '1.3.99' && h.u.state.url === `${RELEASES}${DMG}`, JSON.stringify({ status: h.u.state.status, url: h.u.state.url }));
  check('ad hoc: one notification on the laptop', h.notes.length === 1 && /1\.3\.99/.test(h.notes[0].title), h.notes.map((n) => n.title).join(' | '));
  check('ad hoc: no box and no browser that nobody asked for', h.dialogs.length === 0 && h.opened.length === 0);
  check('ad hoc: the menu says what a click does', updateMenuItem(h.u.state)?.label === 'Download ChromaGlass 1.3.99…', updateMenuItem(h.u.state)?.label);
  h.updater.emit('update-available', RELEASE);
  check('ad hoc: the same version found again is not news again', h.notes.length === 1);
  h.u.act();
  check('ad hoc: the click opens the new .dmg in the browser', h.opened.length === 1 && h.opened[0] === `${RELEASES}${DMG}`);
  check('ad hoc: and never tries to install in place, which macOS refuses for it', h.updater.calls.install === 0);
  const last = h.pushed.at(-1);
  check('ad hoc: the page is told what was found', last?.status === 'available' && last?.version === '1.3.99' && last?.url === `${RELEASES}${DMG}` && last?.current === '1.3.0', JSON.stringify(last));
  check('only a newer, stable version is offered', h.updater.allowDowngrade === false && h.updater.allowPrerelease === false);

  // The 6 h re-check, at a venue with no network: what was found stays found.
  await h.fire();
  h.updater.emit('checking-for-update');
  h.updater.emit('error', new Error('net::ERR_INTERNET_DISCONNECTED'));
  check('ad hoc: a later check that fails keeps the download on offer', h.u.state.status === 'available' && updateMenuItem(h.u.state)?.label === 'Download ChromaGlass 1.3.99…', `${h.u.state.status}, ${updateMenuItem(h.u.state)?.label}`);
  h.updater.emit('update-not-available', { version: '1.3.0' });
  check('ad hoc: and one that finds nothing new keeps it too', h.u.state.status === 'available');
}

// --- Over a projector: the room is not told ----------------------------------
{
  const h = harness({ quiet: true });
  await h.fire();
  h.updater.emit('update-available', RELEASE);
  check('with a projector open: no notification', h.notes.length === 0);
  check('with a projector open: still in the menu and the profile sheet', h.u.state.status === 'available' && updateMenuItem(h.u.state)?.label.startsWith('Download'));
}

// --- Signed (once the owner's Developer ID is in): downloads, installs on quit --
{
  const h = harness({ signed: true });
  check('signed: downloads by itself and installs when quit', h.updater.autoDownload === true && h.updater.autoInstallOnAppQuit === true);
  await h.fire();
  h.updater.emit('update-available', RELEASE);
  check('signed: a new version downloads, with no browser', h.u.state.status === 'downloading' && h.opened.length === 0);
  h.updater.emit('download-progress', { percent: 49.6 });
  check('signed: the menu shows how far, and is not a button', updateMenuItem(h.u.state)?.label === 'Downloading ChromaGlass 1.3.99 (50%)' && updateMenuItem(h.u.state)?.enabled === false, updateMenuItem(h.u.state)?.label);
  h.updater.emit('update-downloaded', RELEASE);
  check('signed: ready, said once', h.u.state.status === 'ready' && h.notes.length === 1 && /ready/.test(h.notes[0].title));
  await h.fire();
  h.updater.emit('checking-for-update');
  h.updater.emit('update-available', RELEASE);
  h.updater.emit('error', new Error('net::ERR_INTERNET_DISCONNECTED'));
  check('signed: a later check (found again, then offline) keeps Restart to Update', h.u.state.status === 'ready' && updateMenuItem(h.u.state)?.label === 'Restart to Update to 1.3.99', `${h.u.state.status}`);
  check('signed: never restarts on its own', h.updater.calls.install === 0);
  check('signed: the menu offers the restart', updateMenuItem(h.u.state)?.label === 'Restart to Update to 1.3.99');
  h.u.act();
  check('signed: the click restarts into it', h.updater.calls.install === 1);
  h.u.act();
  check('signed: a second click does not ask twice', h.updater.calls.install === 1);
}

// --- Signed on a Mac: Restart only once Squirrel.Mac has it --------------------
{
  const h = harness({ signed: true, squirrel: true, quiet: false });
  await h.fire();
  h.updater.emit('update-available', RELEASE);
  h.updater.emit('update-downloaded', RELEASE);
  check('signed, Squirrel still taking it: no Restart yet', h.u.state.status === 'downloading' && h.notes.length === 0, h.u.state.status);
  h.u.act();
  check('signed, Squirrel still taking it: a click does not queue a quit for later', h.updater.calls.install === 0);
  h.native.emit('update-downloaded');
  check('signed, Squirrel has it: Restart is offered', h.u.state.status === 'ready' && h.notes.length === 1);
}

// --- Signed, a download that fails: the browser download instead ---------------
{
  const h = harness({ signed: true });
  await h.fire();
  h.updater.emit('update-available', RELEASE);
  h.updater.emit('error', new Error('HttpError: 404'));
  check('signed, the download fails: it offers the .dmg instead', h.u.state.status === 'available' && updateMenuItem(h.u.state)?.label === 'Download ChromaGlass 1.3.99…');
}

// --- Signed over a projector: ready is not said either ---------------------------
{
  const h = harness({ signed: true, quiet: true });
  await h.fire();
  h.updater.emit('update-available', RELEASE);
  h.updater.emit('update-downloaded', RELEASE);
  check('signed, with a projector open: ready, not notified', h.u.state.status === 'ready' && h.notes.length === 0);
}

// --- A check that rejects without an event (a feed that cannot be read) --------
{
  const h = harness();
  h.updater.checkForUpdates = async () => { throw new Error('ERR_UPDATER_INVALID_RELEASE_FEED'); };
  await h.u.check(true);
  check('a check that throws is an error, said when asked, and never unhandled', h.u.state.status === 'error' && /INVALID/.test(h.u.state.error) && h.dialogs.length === 1);
}

// --- Check for Updates…: the only time it answers in a box -------------------
{
  const h = harness();
  await h.u.check(true);
  h.updater.emit('update-not-available', { version: '1.3.0' });
  check('asked: up to date is said', h.dialogs.length === 1 && /up to date/.test(h.dialogs[0].message));
  await h.u.check(true);
  h.updater.emit('error', new Error('net::ERR_INTERNET_DISCONNECTED\n at somewhere'));
  check('asked, offline: says it could not reach the releases', h.dialogs.length === 2 && /Could not/.test(h.dialogs[1].message) && h.u.state.status === 'error');
  await h.fire();
  h.updater.emit('error', new Error('net::ERR_INTERNET_DISCONNECTED'));
  check('by itself, offline (a venue): says nothing', h.dialogs.length === 2 && h.notes.length === 0);
  check('after an error the menu offers to look again', updateMenuItem(h.u.state)?.label === 'Check for Updates…');
}

// --- Off: no updater, no menu item ------------------------------------------
{
  const h = harness({ off: 'run from the repo, not a packed app' });
  check('off: nothing is scheduled, no menu item', h.timers.length === 0 && updateMenuItem(h.u.state) === null && h.u.state.status === 'off');
  await h.u.check(true);
  check('off: asked anyway, it says why', h.dialogs.length === 1 && /off/.test(h.dialogs[0].message));
}

// --- The test feed: the check's own server replaces GitHub -------------------
{
  const h = harness({ feed: 'http://127.0.0.1:9/' });
  check('a feed of its own is a generic one', h.updater.calls.feed?.provider === 'generic' && h.updater.calls.feed?.url === 'http://127.0.0.1:9/');
}

// --- Install Updates Automatically, off (13-update-auto) -------------------------
// The owner, 2026-11-11: "can we have turn on/off auto updates? so people
// aren't surprised by an update?" Off, the app looks and says, and nothing
// downloads or installs until the performer chooses Install.
{
  const h = harness({ signed: true, squirrel: true, auto: false });
  check('auto off: nothing downloads by itself, nothing installs on quit', h.updater.autoDownload === false && h.updater.autoInstallOnAppQuit === false && h.u.state.auto === false);
  await h.fire();
  h.updater.emit('update-available', RELEASE);
  check('auto off: a new version is available, to install in place, and nothing is fetched', h.u.state.status === 'available' && h.u.state.inPlace === true && h.updater.calls.download === 0, `${h.u.state.status} inPlace ${h.u.state.inPlace}`);
  check('auto off: one notification says it is available', h.notes.length === 1 && /available/.test(h.notes[0].title), h.notes.map((n) => n.title).join(' | '));
  check('auto off: the menu offers Install, with the switch unticked beneath it', updateMenuItem(h.u.state)?.label === 'Install ChromaGlass 1.3.99…' && autoMenuItem(h.u.state)?.checked === false, `${updateMenuItem(h.u.state)?.label} / ${autoMenuItem(h.u.state)?.checked}`);
  await h.fire();
  h.updater.emit('update-available', RELEASE);
  check('auto off: found again six hours on, still not fetched and not news again', h.updater.calls.download === 0 && h.notes.length === 1 && h.updater.calls.autoDownloadAtCheck.every((x) => x === false));
  await h.u.act();
  check('auto off: Install downloads it, and only then is Squirrel to be handed it', h.updater.calls.download === 1 && h.u.state.status === 'downloading' && h.updater.autoInstallOnAppQuit === true, `${h.updater.calls.download} ${h.u.state.status} ${h.updater.autoInstallOnAppQuit}`);
  check('auto off: Install opens no browser', h.opened.length === 0);
  h.updater.emit('update-downloaded', RELEASE);
  h.native.emit('update-downloaded');
  check('auto off: then Restart to Update, and still no restart by itself', h.u.state.status === 'ready' && h.updater.calls.install === 0);
}
{
  const h = harness({ signed: true });
  check('the switch is on unless it was saved off: today\'s behaviour by default', h.u.state.auto === true && autoMenuItem(h.u.state)?.checked === true);
  h.u.setAuto(false);
  check('switched off: kept, and electron-updater told', h.saved.at(-1) === false && h.updater.autoDownload === false && h.updater.autoInstallOnAppQuit === false && h.pushed.at(-1)?.auto === false);
  await h.fire();
  h.updater.emit('update-available', RELEASE);
  check('switched off: found, not fetched', h.u.state.status === 'available' && h.updater.calls.download === 0);
  h.u.setAuto(true);
  check('switched on again with one waiting: fetched now, as the switch would have', h.saved.at(-1) === true && h.updater.calls.download === 1 && h.u.state.status === 'downloading');
}
{
  // Switched off mid-download: the zip arrives, Squirrel was never handed it.
  const h = harness({ signed: true, squirrel: true });
  await h.fire();
  h.updater.emit('update-available', RELEASE);
  h.u.setAuto(false);
  h.updater.emit('update-downloaded', RELEASE);
  check('switched off mid-download: offered as Install, not a Restart that would never come', h.u.state.status === 'available' && h.u.state.inPlace === true && updateMenuItem(h.u.state)?.label === 'Install ChromaGlass 1.3.99…', `${h.u.state.status}`);
  await h.u.act();
  h.updater.emit('update-downloaded', RELEASE);
  h.native.emit('update-downloaded');
  check('switched off mid-download: Install hands it over, then Restart to Update', h.updater.calls.download === 1 && h.u.state.status === 'ready');
}
{
  const h = harness({ auto: false });
  check('ad hoc: no switch in the menu (nothing ever installs in place there)', autoMenuItem(h.u.state) === null && h.updater.autoDownload === false);
  await h.fire();
  h.updater.emit('update-available', RELEASE);
  check('ad hoc, auto off: still the .dmg in the browser', h.u.state.inPlace === false && updateMenuItem(h.u.state)?.label === 'Download ChromaGlass 1.3.99…');
}

// --- Never in the middle of a show ------------------------------------------------
{
  const h = harness({ signed: true, busy: 'the show is live' });
  await h.fire();
  check('during a show: the check runs with no download by itself (a live stream\'s upload is not shared)', h.updater.calls.autoDownloadAtCheck.at(-1) === false);
  h.updater.emit('update-available', RELEASE);
  check('during a show: found and held, nothing fetched', h.u.state.status === 'available' && h.u.state.inPlace === true && h.updater.calls.download === 0);
  check('during a show: looked at again ten minutes on, not six hours', h.timers.length === 1 && h.timers[0].ms === BUSY_RETRY_MS, `${h.timers[0]?.ms} ms`);
  check('during a show, auto on: no notification', h.notes.length === 0);
  h.busy = null;
  await h.fire();
  check('the show over: the next look downloads by itself', h.updater.calls.autoDownloadAtCheck.at(-1) === true);
  h.updater.emit('update-available', RELEASE);
  check('the show over: the same version found again now downloads', h.u.state.status === 'downloading', h.u.state.status);
  check('the show over: back to six hours', h.timers.length === 1 && h.timers[0].ms === RECHECK_MS, `${h.timers[0]?.ms} ms`);
}
{
  const h = harness({ signed: true });
  await h.fire();
  h.updater.emit('update-available', RELEASE);
  h.updater.emit('update-downloaded', RELEASE);
  h.busy = 'the show is on the projector';
  await h.u.act();
  check('Restart to Update clicked during a show: asks first, and Later restarts nothing', h.asked.length === 1 && /projector/.test(h.asked[0].detail) && h.asked[0].ok === 'Restart Now' && h.updater.calls.install === 0);
  h.yes = true;
  await h.u.act();
  check('Restart to Update clicked during a show: Restart Now restarts', h.asked.length === 2 && h.updater.calls.install === 1);
}
{
  const h = harness({ signed: true });
  await h.fire();
  h.updater.emit('update-available', RELEASE);
  h.updater.emit('update-downloaded', RELEASE);
  h.busy = 'the show is live';
  const why = h.u.install();
  check('the assistant\'s restart during a show: refused, with why, and no question to the room', /never restarts in the middle of a show/.test(why ?? '') && h.updater.calls.install === 0 && h.asked.length === 0, why);
  h.busy = null;
  check('the assistant\'s install after the show: restarts', h.u.install() === null && h.updater.calls.install === 1);
}

{
  // Found with the switch off, during a show: the assistant's Install waits too.
  const h = harness({ signed: true, auto: false, busy: 'the show is live' });
  await h.fire();
  h.updater.emit('update-available', RELEASE);
  const why = h.u.install();
  check('the assistant\'s install during a show: no download either', /downloads nothing/.test(why ?? '') && h.updater.calls.download === 0, why);
  h.u.setAuto(true);
  check('switched on during a show with one waiting: not fetched, looked at again in ten minutes', h.updater.calls.download === 0 && h.timers.length === 1 && h.timers[0].ms === BUSY_RETRY_MS, `${h.updater.calls.download} ${h.timers[0]?.ms}`);
}
{
  // Ready with the switch on, then switched off: found again, it is not news.
  const h = harness({ signed: true, squirrel: true });
  await h.fire();
  h.updater.emit('update-available', RELEASE);
  h.updater.emit('update-downloaded', RELEASE);
  h.native.emit('update-downloaded');
  const notes = h.notes.length;
  h.u.setAuto(false);
  await h.fire();
  h.updater.emit('update-available', RELEASE);
  check('switched off once ready: a re-check keeps Restart to Update and says nothing new', h.u.state.status === 'ready' && h.notes.length === notes && updateMenuItem(h.u.state)?.label === 'Restart to Update to 1.3.99', `${h.u.state.status}, ${h.notes.length - notes} new`);
  h.busy = 'the show is on the projector';
  await h.fire();
  h.updater.emit('update-available', RELEASE);
  check('ready during a show: not looked for again every ten minutes', h.timers[0]?.ms === RECHECK_MS, `${h.timers[0]?.ms}`);
}
{
  // An Install clicked for one version does not hand the next one to Squirrel.
  const h = harness({ signed: true, squirrel: true, auto: false });
  await h.fire();
  h.updater.emit('update-available', RELEASE);
  await h.u.act();
  h.updater.emit('error', new Error('HttpError: 404'));
  h.u.setAuto(true);
  await h.fire();
  h.updater.emit('update-available', { ...RELEASE, version: '1.3.100' });
  h.u.setAuto(false);
  check('a later version switched off mid-download is not installed on quit for an old click', h.updater.autoInstallOnAppQuit === false, String(h.updater.autoInstallOnAppQuit));
}

// --- The owner's assistant (PLAN 44k-18): the relay's rules, on the real updater --
{
  const h = harness({ signed: true });
  const hook = updatesHook(h.u);
  const r1 = updatesCall({ do: 'status' }, 'suggest', hook);
  check('assistant: status in any mode, with the switch and the version', r1.ok && r1.updates?.auto === true && r1.updates?.current === '1.3.0' && !('history' in (r1.updates ?? {}) && r1.updates.history !== undefined), JSON.stringify(r1).slice(0, 120));
  const r2 = updatesCall({ do: 'auto', on: false }, 'play', hook);
  check('assistant: the switch needs Full, and Play changes nothing', !r2.ok && /Full mode is needed/.test(r2.reason) && h.u.state.auto === true && h.saved.length === 0, r2.reason);
  const r3 = updatesCall({ do: 'auto', on: 'no' }, 'full', hook);
  check('assistant: the switch takes true or false only', !r3.ok && h.u.state.auto === true, r3.reason);
  const r4 = updatesCall({ do: 'auto', on: false }, 'full', hook);
  check('assistant: in Full, auto off is the same switch the menu ticks (kept, and read back)', r4.ok && r4.updates?.auto === false && h.saved.at(-1) === false && autoMenuItem(h.u.state)?.checked === false);
  const before = h.updater.calls.check;
  const r5 = updatesCall({ do: 'check' }, 'full', hook);
  await new Promise((r) => setImmediate(r));
  check('assistant: check looks now, with no box for the room', r5.ok && h.updater.calls.check === before + 1 && h.dialogs.length === 0);
  h.updater.emit('update-available', RELEASE);
  const r6 = updatesCall({ do: 'install' }, 'full', hook);
  check('assistant: install fetches the available version', r6.ok && h.updater.calls.download === 1 && r6.updates?.status === 'downloading');
  const r7 = updatesCall({ do: 'install' }, 'full', null);
  check('assistant: a show not in the Mac app says so', !r7.ok && /not running in it/.test(r7.reason));
  check('assistant: anything else is refused with the list', !updatesCall({ do: 'downgrade' }, 'full', hook).ok);
  const relay = readFileSync(join(REPO, 'server', 'remote-server.js'), 'utf8');
  check('the relay answers assistant-updates itself, and a phone\'s is dropped', /message\.type === 'assistant-updates'\) \{[\s\S]{0,200}updatesCall\(message, assistantMode\(\), appUpdates\)/.test(relay) && /const ASSISTANT_ONLY = new Set\(\[[^\]]*'assistant-updates'/.test(relay));
  const main = readFileSync(join(REPO, 'desktop', 'main.js'), 'utf8');
  check('the Mac app hands the show server its updater, and keeps the switch in show.json', /setAppUpdates\?\.\(updatesHook\(updates\)\)/.test(main) && /writeShowFile\(\{ autoUpdate: /.test(main) && /readShowFile\(\)\.autoUpdate !== false/.test(main));
}

// --- The profile sheet's Mac app row -----------------------------------------
const MAC = { userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15', maxTouchPoints: 0 };
const IPAD = { ...MAC, maxTouchPoints: 5 };
const IPHONE = { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)', maxTouchPoints: 5 };
const PC = { userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)', maxTouchPoints: 0 };
check('a Mac is a Mac', onMacComputer(MAC) === true);
check('an iPad asking for the desktop site is not', onMacComputer(IPAD) === false);
check('an iPhone and a PC are not', onMacComputer(IPHONE) === false && onMacComputer(PC) === false);
check('Pro on a Mac: the download', macAppRow('pro', true, null, false).kind === 'download' && macAppRow('pro', true, null, false).href === MAC_DOWNLOAD_URL);
check('Pro on a phone: where to get it (the phone version)', macAppRow('pro', false, null, false).kind === 'on-a-mac');
check('Free: it comes with Home and Pro, no button', macAppRow('free', true, null, false).kind === 'with-a-licence');
check('Home on a Mac: the download, as for Pro (the app opens on Home, 23.17d)', macAppRow('home', true, null, false).kind === 'download');
const inApp = (status, extra = {}) => macAppRow('free', true, { status, current: '1.3.0', signed: false, version: '1.3.99', url: 'x', percent: 40, error: null, ...extra }, true);
check('in the app: an update is a Download button', inApp('available').button === 'Download 1.3.99');
check('in the app: a ready one is Restart to Update', inApp('ready').button === 'Restart to Update');
check('in the app: downloading has no button', inApp('downloading').button === null && /40%/.test(inApp('downloading').line));
check('in the app: the version is shown', inApp('none').current === '1.3.0');
check('in the app, auto off: an update to install in place is an Install button, and says nothing installs until chosen', inApp('available', { signed: true, inPlace: true, auto: false }).button === 'Install 1.3.99' && /until you choose/.test(inApp('available', { signed: true, inPlace: true, auto: false }).line));
check('in the app, auto off: idle says it asks first', /asks before installing/.test(inApp('idle', { auto: false }).line));
const card = readFileSync(join(REPO, 'src', 'components', 'MacAppCard.tsx'), 'utf8');
check('the profile sheet has the switch, the menu\'s own, for a signed copy', /data-cg-mac-update-auto/.test(card) && /updates\.setAuto\?\.\(e\.currentTarget\.checked\)/.test(card) && /state\?\.signed/.test(card));
// macOS 15 took right-click → Open away for an app it cannot check (the owner's
// Mac refused 1.3.622, 2026-10-25): the words point at the one way left.
check('the first-open words name Settings\' Open Anyway, not right-click', /Privacy & Security/.test(MAC_FIRST_OPEN) && /Open Anyway/.test(MAC_FIRST_OPEN) && !/right-click|control-click/i.test(MAC_FIRST_OPEN), MAC_FIRST_OPEN);

// 1.3.692 (2026-10-27) is the first release Apple notarised: the way round the
// warning is gone from the profile sheet and the landing page, and both still
// gate it on the flag, so a build the notary ever refuses can turn it back on.
check('the flag says the download is notarised, and both pages gate the first-open words on it',
  MAC_APP_NOTARISED === true
    && /\{!MAC_APP_NOTARISED && .*MAC_FIRST_OPEN/.test(readFileSync(join(REPO, 'src', 'components', 'MacAppCard.tsx'), 'utf8'))
    && /\{!MAC_APP_NOTARISED && .*MAC_FIRST_OPEN/.test(readFileSync(join(REPO, 'src', 'components', 'Landing.tsx'), 'utf8')));

// --- The three files agree on where a release is ------------------------------
const require = createRequire(import.meta.url);
const prevVersion = process.env.DESKTOP_VERSION;
process.env.DESKTOP_VERSION = '1.3.777';
const cfgPath = join(REPO, 'desktop', 'electron-builder.config.cjs');
delete require.cache[cfgPath];
const cfg = require(cfgPath);
if (prevVersion === undefined) delete process.env.DESKTOP_VERSION; else process.env.DESKTOP_VERSION = prevVersion;
const dmgName = cfg.dmg?.artifactName?.replace('${arch}', 'arm64').replace('${ext}', 'dmg');
check('the build names the .dmg as the app and the site expect', dmgName === DMG && MAC_DOWNLOAD_URL === `${RELEASES}${DMG}`, `${dmgName} · ${MAC_DOWNLOAD_URL}`);
check('the build points the app at the public downloads repository\'s releases', cfg.publish?.provider === 'github' && cfg.publish.owner === 'jstevoh' && cfg.publish.repo === 'chromaglass-releases' && RELEASES.startsWith(`https://github.com/${cfg.publish.owner}/${cfg.publish.repo}/releases/`));
check('a release\'s version is the one the workflow gives', cfg.extraMetadata?.version === '1.3.777');
check('the build says whether it was signed', typeof cfg.extraMetadata?.chromaglass?.signed === 'boolean');
check('updates.js is packed', cfg.files.includes('updates.js'));
check('both a zip (what an update downloads) and a dmg are built', ['zip', 'dmg'].every((t) => cfg.mac.target.some((x) => x.target === t)));
const dpkg = JSON.parse(readFileSync(join(REPO, 'desktop', 'package.json'), 'utf8'));
check('electron-updater ships in the app, not only in the build', !!dpkg.dependencies?.['electron-updater']);
check('a build never uploads by itself', /--publish never/.test(dpkg.scripts.dist) && /--publish never/.test(dpkg.scripts.pack));

// --- The workflow: a release only when asked, after the check, with the feed ----
const wf = readFileSync(join(REPO, '.github', 'workflows', 'desktop.yml'), 'utf8');
const jobAt = (name) => wf.indexOf(`\n  ${name}:\n`);
const buildJob = wf.slice(jobAt('build'), jobAt('release'));
const releaseJob = wf.slice(jobAt('release'));
const create = /gh release create[^\n]*\\\n[^\n]*/.exec(releaseJob)?.[0] ?? '';
// Through homelock.sh since 19ak-98: it runs the command after it as it is on
// GitHub's machines, and in the Mac's lock on one of ours (`npm run homeruns`
// holds it to handing on the command's own exit code).
check('the build job runs the check on the packed app', jobAt('build') > 0 && /\n\s+run: bash scripts\/homelock\.sh "desktop app check" \d+ node scripts\/desktop\.mjs --packaged\n/.test(buildJob));
check('the release job waits for the build job, check and all', jobAt('release') > jobAt('build') && /\n    needs: build\n/.test(releaseJob));
// Main only, since 2026-10-28: a pushed desktop-v tag no longer releases (its run
// is the tag's own copy of the workflow, which no environment rule can trust;
// `npm run cisecrets` holds the trigger).
// And, since 2027-01-01 (PLAN.md 13-electron-off), only while the owner's switch is on:
// new Electron builds were stopped by a third clause on this condition, the repository
// variable ELECTRON_BUILDS, which is unset and so reads off. This line compared the old
// condition whole, so it went red on the pull request that added the clause (the
// workflow had changed; nothing published that should not have). The claim is the same
// and a little stronger: the line is still compared whole, so the release still needs
// the box ticked and a run on main, and the switch can only take releases away, never
// add one (an `||` in place of any `&&` is a different line and reads red here).
// `npm run macguard` holds the same line from the switch's side (scripts/macretry.mjs).
check('it publishes only when asked, from main, and only while the owner\'s switch is on', /\n    if: \$\{\{ inputs\.release && github\.ref == 'refs\/heads\/main' && vars\.ELECTRON_BUILDS == 'on' \}\}\n/.test(releaseJob));
// What each job's token may do: its own permissions block, or else the
// workflow's, or else (neither) the repository's default, which can be write.
const top = wf.slice(0, wf.indexOf('\njobs:\n'));
const topPerms = /\npermissions:\n((?:  \S.*\n)+)/.exec(top)?.[1] ?? null;
const jobPerms = (job) => /\n    permissions:\n((?:      \S.*\n)+)/.exec(job)?.[1] ?? null;
const contents = (block) => (block === null ? null : /contents: (\w+)/.exec(block)?.[1] ?? 'none');
const effective = (job) => contents(jobPerms(job) ?? topPerms);
check('the workflow\'s token is read-only unless a job says otherwise', contents(topPerms) === 'read' && !/write/.test(topPerms ?? ''), topPerms === null ? 'no top-level permissions: the repository default applies' : topPerms.trim());
check('only the release job may write', effective(releaseJob) === 'write' && effective(buildJob) === 'read', `release ${effective(releaseJob)}, build ${effective(buildJob) ?? 'the repository default'}`);
const onlyMain = releaseJob.indexOf('git merge-base --is-ancestor "$GITHUB_SHA" origin/main');
check('a release (a tag too) is published only from a commit on main, before anything is uploaded', onlyMain > 0 && /fetch-depth: 0/.test(releaseJob.slice(0, onlyMain)) && onlyMain < releaseJob.indexOf('gh release create'));
check('a run on main or a tag is never cancelled by another; a pull request\'s newer push replaces its older run',
  /\nconcurrency:\n  group: desktop-\$\{\{ github\.event_name == 'pull_request' && github\.ref \|\| github\.run_id \}\}\n  cancel-in-progress: \$\{\{ github\.event_name == 'pull_request' \}\}\n/.test(top));
// The notes tell the first open whenever Gatekeeper refuses the built app, and
// that is asked of the app (spctl), not read off which secrets were set: a
// Developer ID that signed but failed to notarise is refused all the same.
const notesIf = releaseJob.indexOf('if [ "$GATEKEEPER" != accepted ]');
check('the release notes say how to open a build Gatekeeper refuses, before it is published',
  /\n        id: build\n/.test(buildJob) && /spctl --assess --type execute -vv desktop\/release\/mac-arm64\/ChromaGlass\.app/.test(buildJob) && /grep -q 'source=Notarized Developer ID'/.test(buildJob)
    && /\n      gatekeeper: \$\{\{ steps\.build\.outputs\.gatekeeper \}\}\n/.test(buildJob)
    && /GATEKEEPER: \$\{\{ needs\.build\.outputs\.gatekeeper \}\}/.test(releaseJob)
    && notesIf > 0 && /Open Anyway[^\n]*>> notes\.md/.test(releaseJob.slice(notesIf)) && notesIf < releaseJob.indexOf('gh release create'));
// Since 13-train-1 a release may be held: published as a draft, which no
// installed app sees, until the promote job makes it live. So "marked latest"
// is now two facts, both read here: an unheld run marks the release latest as
// it is made (the old behaviour, a hand release or a hotfix), and promote marks
// a held one latest as it undrafts it. Either missing, an installed app never
// learns of the build, which is what this line was written to catch.
const promoteJob = jobAt('promote') > 0 ? wf.slice(jobAt('promote')) : '';
const liveFlag = /if \[ -n "\$HOLD" \]; then live=--draft; else live=--latest; fi\n\s+gh release create /.test(releaseJob) && /\$live \\$/m.test(create);
const promoteLatest = /gh release edit "\$d" --draft=false --latest\n/.test(promoteJob) && /d="desktop-v\$VERSION"/.test(promoteJob);
check('gh release create uploads the feed, the zip, the blockmaps and the fixed-name dmg, and the release goes out as latest (at once, or held and then promoted)',
  ['latest-mac.yml', '*.zip', '*.blockmap', DMG].every((f) => create.includes(f)) && (create.includes('--latest') || (liveFlag && promoteLatest)),
  `${create.replace(/\s+/g, ' ')} | held flag ${liveFlag ? 'ok' : 'missing'}, promote marks latest ${promoteLatest ? 'ok' : 'missing'}`);

console.log(`\n${failed ? `FAIL  ${failed} line(s)` : 'ok    every line'}`);
process.exit(failed ? 1 : 0);

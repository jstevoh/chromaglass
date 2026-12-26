#!/usr/bin/env node
/**
 * The phone controller apps (PLAN.md 12-ctl): the iPhone and Android apps as
 * the show's controller, written before their builds.
 *
 *   npm run controller                 # every line built (12-ctl-2, 2026-11-12)
 *   npm run controller -- --owed=<ids>  # a line written before its build
 *   npm run controller -- --head    # watch it
 *
 * Asked for on 2026-11-08: "shouldn't we have 2 apps on each platform? tv apps
 * to just show the visuals, and android and ios apps to control the show?",
 * then "lets get antigravity to build those apps". The TV apps are 12-tv. The
 * phone apps are one app per phone that does both: it plays the show itself
 * (a pocket plate) and it is the Mac's controller, with the dials, the songs
 * and the looks. Most of that is already built for the iPhone (12 step 4a,
 * `npm run applink`): the remote has Draw, the dials, the sequencer and the
 * looks. What it does not have, and what these lines are owed for:
 *
 *   setlist   the Mac's set list on the phone: the Perform desk's own cue
 *             list, in its order, named as the desk names it, the live item
 *             marked, a tap arming an item for the next Go (12-ctl-1)
 *   songs     the Mac's song shows on the phone: run one, stop it, Follow
 *             songs on and off (12-ctl-1; the desk's `songs-follow` switch in
 *             SongsPanel, not the `songFollow` dial the remote already has)
 *   display   the laptop's half of both: the real app, as the Mac runs it,
 *             sends a controller its set list and its song shows from what
 *             it has saved, and acts on what the phone sends (12-ctl-1)
 *   scan      no typing: the app's Laptop remote form reads the QR code the
 *             Phone · iPad panel already draws (lib/qr.ts, PLAN 8f) and links
 *             with it; anything not http(s) is refused (12-ctl-2)
 *   android   the Android app exists, as the iPhone's does: a Capacitor
 *             project beside `ios/`, with the same app id, the microphone
 *             and camera, and plain ws:// allowed to the LAN, which is the
 *             whole reason it is not the Trusted Web Activity step 3 first
 *             planned (12-ctl-3)
 *   nogpu     the Android app on a phone whose web view has no WebGPU says
 *             so, offers the Laptop remote, and opens the show in Chrome,
 *             which has it (12-ctl-3)
 *
 * Each id's line is printed as owed while main's state holds, and is red the
 * moment it passes (take its id out of `--owed` in scripts/checks.json) or
 * once what it is owed for exists and misses (the convention of
 * `deskreach.mjs` and `soundowed.mjs`). The lines with no id hold on main:
 * the remote still lists the looks, the laptop answers a controller, the
 * website has no Scan, the iPhone app is not told to open Chrome.
 *
 * The seams, fixed here so the builds and this check agree:
 *
 *  - Protocol (`src/lib/remoteProtocol.ts`): `RemoteState.setList` is
 *    `{ name, items: [{ id, name }], liveId, cuedId }` and `RemoteState.songs`
 *    is `{ shows: [{ id, title }], runningId, follow }`. The phone sends
 *    `{ type: 'cue-set-item', id }`, `{ type: 'song-run', id }`,
 *    `{ type: 'song-stop' }` and `{ type: 'song-follow', on }`.
 *    Marks on the phone follow the Mac's state, never the phone's own tap:
 *    the lines send a different armed item and running show than the ones
 *    tapped. On the laptop, an armed item also arms its look as the desk's
 *    row does, so the state's existing `cuedPresetId` names it.
 *  - The remote: `remote-to-songs` on Draw and on Controls opens
 *    `remote-songs`; a set item's row is `remote-set-item-<id>` (with
 *    `data-live` and `data-cued`), a song show's row `remote-song-<id>` (with
 *    `data-running`) holding `remote-song-run-<id>`; `remote-song-stop` and
 *    `remote-song-follow` (a switch with `aria-checked`). A scan refused
 *    says why in the form's existing `laptop-error`.
 *  - The app: `laptop-scan` on the Laptop remote form. The native scanner is
 *    replaced here by `window.__cgScan` (declared in lib/checkHooks.ts, "Set
 *    by a check, read by the app"), which resolves to the code's text; the
 *    Android app's way out to Chrome by `window.__cgOpenExternal(url)`, which
 *    is handed the plain https address of the show on the site (the app turns
 *    it into whatever intent opens Chrome after the hook's point). With
 *    neither hook set, the app calls its plugins.
 *  - The Android permissions are in the app's own AndroidManifest.xml, not
 *    only a plugin's merged one, so the line can read them.
 *  - The no-WebGPU notice: `app-no-webgpu`, holding `app-open-in-chrome` and
 *    `app-no-webgpu-remote`, which goes to the remote (`?remote=1`, the
 *    Laptop remote form when no laptop is remembered).
 *
 * The app is recognised by `window.Capacitor.isNativePlatform()` and told
 * which phone it is on by `getPlatform()`; an init script plays the shell, as
 * `applink.mjs` does. No line needs the plate, so this runs on a runner
 * without WebGPU, which is also what `nogpu` needs.
 */
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { connect, createServer } from 'node:net';
import { WebSocket } from 'ws';
import { launchChromium, port } from './chromium.mjs';
import { DEFAULT_SETTINGS } from '../src/types';
import { PRESETS } from '../src/presets';
import { SETLIST_KEY } from '../src/lib/setList';
import { SHOWS_KEY } from '../src/lib/songShows';
import { SHOW_PATH } from '../src/lib/showPath';
import { LINK_LATE_MS, LINK_METER_WINDOW, linkReadingPoor, linkReadingText, makeLinkMeter } from '../src/lib/linkMeter';
import { RELAY_PING_MS, RELAY_RTT_TRUST_MS } from '../src/lib/relayClock';
import { LINK_DEAD_MS, LINK_DEAD_PINGS, createLinkWatch } from '../src/lib/linkWatch';
import { guestAddress, phoneAddresses } from '../src/lib/phoneAddress';
import { ipv6Caller, nearbyIpv6 } from '../server/ownAddresses.js';

const APP_PORT = port(4291, 'CONTROLLER_PORT');
const RELAY_PORT = APP_PORT + 1;
const KEY = '4321';
const HEADED = process.argv.includes('--head');
/** Where the Android app may send someone for the plate: the site itself (firebase.json's hosting, its domain). */
const SITE_HOSTS = ['chromaglass.web.app', 'chromaglass.art', 'www.chromaglass.art'];
const IDS = ['setlist', 'songs', 'display', 'scan', 'android', 'nogpu'];

const results = [];
const check = (name, ok, detail = '') => {
  results.push({ name, ok: !!ok });
  console.log(`${ok ? ' ok ' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
};
const flag = process.argv.find((a) => a.startsWith('--owed='));
const owed = new Set(flag ? flag.slice('--owed='.length).split(',').filter(Boolean) : []);
const unknown = [...owed].filter((id) => !IDS.includes(id));
if (unknown.length) check('every id in --owed is a line of this check', false, `unknown: ${unknown.join(', ')} (known: ${IDS.join(', ')})`);
/** An owed line: excused only while main's state holds (`mainState`), red once it passes. */
const owedCheck = (id, name, ok, detail, mainState = true) => {
  if (!owed.has(id)) return check(name, ok, detail);
  if (ok) return check(name, false, `${detail}; it passes, so it is no longer owed: take "${id}" out of --owed`);
  if (!mainState) return check(name, false, `${detail}; owed, but what it is owed for has been built and misses`);
  results.push({ name, ok: true });
  console.log(` owed  ${name} — ${detail}`);
};
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// ── The Android project: read from its files ───────────────────────
// Nothing in a browser can show these, as the iPhone's Info.plist lines in
// applink.mjs. Without them the app never reaches the Mac (Android blocks
// cleartext and a page from https://localhost may not open ws://), or never
// hears the room.
{
  const manifestPath = 'android/app/src/main/AndroidManifest.xml';
  const built = existsSync(manifestPath);
  const manifest = built ? readFileSync(manifestPath, 'utf8') : '';
  const perms = ['INTERNET', 'RECORD_AUDIO', 'CAMERA'].filter((p) => !manifest.includes(`android.permission.${p}`));
  // Cleartext by the attribute, or by a network security config that permits
  // it (read from the file it names, not taken on trust from the attribute).
  const nsc = manifest.match(/android:networkSecurityConfig="@xml\/([\w]+)"/)?.[1];
  const nscFile = nsc ? `android/app/src/main/res/xml/${nsc}.xml` : null;
  const cleartext = /android:usesCleartextTraffic="true"/.test(manifest)
    || (!!nscFile && existsSync(nscFile) && /cleartextTrafficPermitted="true"/.test(readFileSync(nscFile, 'utf8')));
  const gradle = ['android/app/build.gradle', 'android/app/build.gradle.kts'].filter(existsSync).map((f) => readFileSync(f, 'utf8')).join('\n');
  const appId = /applicationId\s*=?\s*["']app\.chromaglass["']/.test(gradle);
  const cap = JSON.parse(readFileSync('capacitor.config.json', 'utf8'));
  const ws = cap.android?.allowMixedContent === true || cap.server?.androidScheme === 'http';
  owedCheck('android', 'the Android app is a Capacitor project beside ios/: app id app.chromaglass, the microphone, the camera and the network asked for, and plain ws:// to the LAN allowed (cleartext, and mixed content or an http scheme)',
    built && perms.length === 0 && cleartext && appId && ws,
    built ? `missing: ${[...perms, cleartext ? null : 'cleartext', appId ? null : 'applicationId', ws ? null : 'ws:// from the page'].filter(Boolean).join(', ') || 'nothing'}` : `no ${manifestPath}`,
    !built);
}

// ── In a browser, against a real relay ─────────────────────────────
const procs = [];
const stopAll = () => { for (const p of procs) { try { process.kill(-p.pid, 'SIGTERM'); } catch { p.kill('SIGTERM'); } } };
process.on('exit', stopAll);
const start = (args, env, ready) => new Promise((resolve, reject) => {
  const proc = spawn(process.execPath, args, { stdio: ['ignore', 'pipe', 'pipe'], detached: true, env: { ...process.env, ...env } });
  procs.push(proc);
  const notes = [];
  const bail = setTimeout(() => reject(new Error(`${args[0]} did not start: ${notes.join(' ').slice(0, 300)}`)), 30_000);
  const read = (d) => { notes.push(String(d)); if (ready(String(d))) { clearTimeout(bail); resolve(proc); } };
  proc.stdout.on('data', read);
  proc.stderr.on('data', read);
  proc.on('exit', (c) => { clearTimeout(bail); reject(new Error(`${args[0]} exited ${c}: ${notes.join(' ').slice(0, 300)}`)); });
});

// The app's page from its own origin, as the shell serves it; the Mac's show
// server, relay and all, on another (the point applink.mjs makes).
await start(['node_modules/vite/bin/vite.js', 'preview', '--port', String(APP_PORT), '--strictPort'], {}, (s) => s.includes('localhost'));
await start(['server/remote-server.js'], { PORT: String(RELAY_PORT), SHOW_KEY: KEY, OSC_PORT: '0' }, (s) => s.includes('Show key'));
const APP = `http://localhost:${APP_PORT}`;
const RELAY = `http://127.0.0.1:${RELAY_PORT}`;
const PRINTED = `${RELAY}/?remote=1&key=${KEY}`;
const DISPLAY_KEY = (await (await fetch(`${RELAY}/remote-info.json`)).json()).displayKey;

const browser = await launchChromium(chromium, { headless: !HEADED });
const pageErrors = [];
/** A phone: the app on `platform` ('ios' or 'android'), or the website when null. */
const phone = async (platform, init = null) => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  if (platform) await ctx.addInitScript((p) => { window.Capacitor = { isNativePlatform: () => true, getPlatform: () => p }; }, platform);
  if (init) await ctx.addInitScript(init.fn, init.arg);
  const page = await ctx.newPage();
  page.setDefaultTimeout(30_000);
  page.on('pageerror', (e) => { pageErrors.push(e.message); console.log('  [pageerror]', e.message.slice(0, 200)); });
  return { ctx, page };
};
const until = async (page, fn, ms = 10_000) => {
  for (let t = 0; t < ms; t += 200) { if (await fn()) return true; await page.waitForTimeout(200); }
  return false;
};
const visible = (page, id) => page.getByTestId(id).first().isVisible().catch(() => false);
const linked = async (page) => (await page.locator('[data-testid="remote-draw"][data-linked="true"]').count()) > 0
  || page.locator('header').getByText('Linked', { exact: true }).isVisible().catch(() => false);
const part = async (name, fn) => {
  try { await fn(); } catch (e) { check(`${name}: ran to the end`, false, String(e?.message ?? e).split('\n')[0].slice(0, 200)); }
};

// ── The phone's half: a stand-in Mac ───────────────────────────────
// The display end of the relay, answering with a state that carries a set
// list and song shows, and writing down everything a controller sends.
const heard = [];
const mac = new WebSocket(`ws://127.0.0.1:${RELAY_PORT}/remote-ws`);
const SET = { name: 'Friday', items: [{ id: 'set-a', name: 'Opening wash' }, { id: 'set-b', name: 'Dark Star' }, { id: 'set-c', name: 'Encore' }], liveId: 'set-b', cuedId: null };
const SONGS = { shows: [{ id: 'song-1', title: 'Dark Star' }, { id: 'song-2', title: 'Ripple' }], runningId: null, follow: false };
let snapshot = { settings: DEFAULT_SETTINGS, activePresetId: null, isActive: true, isAutomated: false, overlaysVisible: true, setList: SET, songs: SONGS };
const tell = () => mac.send(JSON.stringify({ type: 'state', state: snapshot }));
await new Promise((resolve, reject) => { mac.once('open', resolve); mac.once('error', reject); });
mac.send(JSON.stringify({ type: 'hello', role: 'display', key: DISPLAY_KEY }));
tell();
mac.on('message', (raw) => {
  const m = JSON.parse(String(raw));
  if (m.type === 'request-state') { tell(); return; }
  heard.push(m);
});
const sent = async (page, tap, match) => {
  const n = heard.length;
  await tap();
  await until(page, async () => heard.slice(n).some(match), 5000);
  return heard.slice(n).find(match) ?? heard.slice(n)[0] ?? null;
};

await part('the remote\'s songs', async () => {
  const { ctx, page } = await phone('ios');
  await page.goto(`${APP}/?remote=1&relay=${encodeURIComponent(RELAY)}&key=${KEY}`, { waitUntil: 'load' });
  check('the app\'s remote links to the stand-in Mac', await until(page, () => linked(page), 15_000));
  // The remote opens on Draw (PLAN §8-draw); Songs is one tap from it and
  // from Controls. Today's looks stay on Controls: the control for the lines below.
  const onDraw = await visible(page, 'remote-to-songs');
  await page.getByTestId('draw-controls').tap();
  check('Controls still lists the looks, tap to arm', await until(page, () => visible(page, 'remote-presets-light-show'), 5000));
  const onControls = await visible(page, 'remote-to-songs');
  const built = onControls || onDraw;
  if (built) await page.getByTestId('remote-to-songs').first().tap();
  const open = built && await until(page, () => visible(page, 'remote-songs'), 5000);
  owedCheck('setlist', 'the remote has a Songs screen, from Controls and from Draw', onDraw && onControls && open, `remote-to-songs on Draw ${onDraw}, on Controls ${onControls}, opens remote-songs ${open}`, !built);

  // The set list: rows in the Mac's order, named, the live one marked.
  const rows = open ? await page.locator('[data-testid^="remote-set-item-"]').evaluateAll((els) => els.map((e) => ({ id: e.dataset.testid.slice('remote-set-item-'.length), name: e.textContent?.trim() ?? '', live: e.dataset.live === 'true' }))) : [];
  const order = rows.map((r) => r.id);
  owedCheck('setlist', 'the Mac\'s set list, in its order, each item named as the desk names it, the live one marked',
    same(order, SET.items.map((i) => i.id)) && SET.items.every((i, k) => rows[k]?.name.includes(i.name)) && rows.map((r) => r.live).join() === 'false,true,false',
    JSON.stringify(rows).slice(0, 200), !open);
  const cue = open && rows.length ? await sent(page, () => page.getByTestId('remote-set-item-set-b').tap(), (m) => m.type === 'cue-set-item') : null;
  owedCheck('setlist', 'tapping an item arms it on the Mac (cue-set-item)', cue?.type === 'cue-set-item' && cue.id === 'set-b', JSON.stringify(cue), !open);
  // The Mac, not the tap, says what is armed: here another item than the one
  // tapped (the desk armed it meanwhile), so a remote that marks its own tap fails.
  snapshot = { ...snapshot, setList: { ...SET, cuedId: 'set-c' } };
  tell();
  const cuedAttr = async (id) => page.getByTestId(`remote-set-item-${id}`).getAttribute('data-cued').catch(() => null);
  const cuedShown = rows.length ? await until(page, async () => (await cuedAttr('set-c')) === 'true', 5000) : false;
  const tappedNot = rows.length ? (await cuedAttr('set-b')) !== 'true' : false;
  owedCheck('setlist', 'the item the Mac says is armed is marked, and only that one', cuedShown && tappedNot, `set-c cued ${cuedShown}, set-b not cued ${tappedNot}`, !open);

  // The song shows: run, stop, follow.
  const songRows = open ? await page.locator('[data-testid^="remote-song-song-"]').evaluateAll((els) => els.map((e) => ({ id: e.dataset.testid.slice('remote-song-'.length), name: e.textContent?.trim() ?? '' }))) : [];
  owedCheck('songs', 'the Mac\'s song shows, each named by its song', same(songRows.map((r) => r.id), SONGS.shows.map((s) => s.id)) && SONGS.shows.every((s, k) => songRows[k]?.name.includes(s.title)), JSON.stringify(songRows).slice(0, 200), !open);
  const run = songRows.length ? await sent(page, () => page.getByTestId('remote-song-run-song-2').tap(), (m) => m.type === 'song-run') : null;
  owedCheck('songs', 'Run sends song-run for that show', run?.type === 'song-run' && run.id === 'song-2', JSON.stringify(run), !open);
  // As above: the Mac says which show runs, here not the one just tapped.
  snapshot = { ...snapshot, songs: { ...SONGS, runningId: 'song-1' } };
  tell();
  const runAttr = async (id) => page.getByTestId(`remote-song-${id}`).getAttribute('data-running').catch(() => null);
  const running = songRows.length ? await until(page, async () => (await runAttr('song-1')) === 'true', 5000) : false;
  const tappedIdle = songRows.length ? (await runAttr('song-2')) !== 'true' : false;
  const stop = running ? await sent(page, () => page.getByTestId('remote-song-stop').tap(), (m) => m.type === 'song-stop') : null;
  owedCheck('songs', 'the show the Mac says runs is marked, only that one, and Stop sends song-stop', running && tappedIdle && stop?.type === 'song-stop', `song-1 running ${running}, song-2 idle ${tappedIdle}, ${JSON.stringify(stop)}`, !open);
  const followBefore = open ? await page.getByTestId('remote-song-follow').getAttribute('aria-checked').catch(() => null) : null;
  const follow = followBefore !== null ? await sent(page, () => page.getByTestId('remote-song-follow').tap(), (m) => m.type === 'song-follow') : null;
  snapshot = { ...snapshot, songs: { ...snapshot.songs, follow: true } };
  tell();
  const followAfter = followBefore !== null && await until(page, async () => (await page.getByTestId('remote-song-follow').getAttribute('aria-checked').catch(() => null)) === 'true', 5000);
  owedCheck('songs', 'Follow songs, off on the Mac, shows off, sends song-follow on, and shows on once the Mac says so', followBefore === 'false' && follow?.type === 'song-follow' && follow.on === true && followAfter, `aria-checked ${followBefore}, ${JSON.stringify(follow)}, then on ${followAfter}`, !open);
  await ctx.close();
});

// ── Scan the laptop's code ─────────────────────────────────────────
// While the stand-in Mac is still connected: written after the laptop's side,
// this part ran once `mac.close()` had hung the stand-in up, so a correct scan
// reached the right address and read Offline with no laptop there (measured
// 2026-11-12, the socket closed before the scan). A scan has to meet a
// laptop, as the typed address in the songs part does.
await part('scan', async () => {
  // The Phone · iPad panel's QR code says exactly the Phone line (lib/qr.ts,
  // read back by `npm run qr`), so a scan hands the form that line.
  const { ctx, page } = await phone('ios', { fn: (text) => { window.__cgScan = async () => text; }, arg: PRINTED });
  await page.goto(`${APP}/?remote=1`, { waitUntil: 'load' });
  await until(page, () => visible(page, 'laptop-link'));
  const has = await visible(page, 'laptop-scan');
  if (has) await page.getByTestId('laptop-scan').tap();
  const went = has && await page.waitForURL(/relay=/, { timeout: 10_000 }).then(() => true, () => false);
  const url = new URL(page.url());
  owedCheck('scan', 'the app\'s Laptop remote form has Scan, and a scanned Phone line links with its key', went && url.searchParams.get('relay') === RELAY && url.searchParams.get('key') === KEY && await until(page, () => linked(page)), url.search, !has);
  await ctx.close();

  const bad = await phone('ios', { fn: () => { window.__cgScan = async () => 'javascript:alert(1)'; } });
  await bad.page.goto(`${APP}/?remote=1`, { waitUntil: 'load' });
  await until(bad.page, () => visible(bad.page, 'laptop-link'));
  const hasBad = await visible(bad.page, 'laptop-scan');
  if (hasBad) await bad.page.getByTestId('laptop-scan').tap();
  await bad.page.waitForTimeout(1000);
  const stayed = !new URL(bad.page.url()).searchParams.has('relay') && await visible(bad.page, 'laptop-link');
  const said = hasBad && await visible(bad.page, 'laptop-error') && ((await bad.page.getByTestId('laptop-error').first().textContent().catch(() => '')) ?? '').trim().length > 10;
  owedCheck('scan', 'a code that is not a laptop\'s address is refused, in words, and goes nowhere', hasBad && stayed && said, `stayed ${stayed}, said ${said}`, !hasBad);
  await bad.ctx.close();

  const web = await phone(null);
  // ── Local Network Access (PLAN.md 54n-4, docs/venue-wifi.md) ──────
  // What this line is for: a show in a room whose network nobody on the
  // crew has seen before. Two things go wrong there and both come down to
  // where the phone's page reaches. Chrome sorts every address into public,
  // local (a LAN's 192.168.x.x and its kin) or loopback, and since Chrome 142
  // a page that reaches from a more public space into a more private one is
  // stopped for a permission prompt ("look for and connect to any device on
  // your local network"), web sockets included since Chrome 147. A prompt
  // nobody expects, on a guest's phone, in the dark, is a remote that does
  // not link. And a page that reaches the other way, out to the internet for
  // a font, a script or a sign-in, hangs on a travel router that has no
  // uplink, which is the network docs/venue-wifi.md tells the crew to bring.
  //
  // The page a QR opens is the laptop's own copy, at the laptop's address, so
  // the rule that keeps both away is one fact that can be counted: every
  // request and every socket that page makes goes back to the origin it came
  // from. Same origin is same host, same host is same address space, so
  // Chrome has nothing to ask; and nothing leaves the room. The count is of
  // requests, taken on the context and not the page so that a service worker's
  // fetches would be in it too (127.0.0.1 is a secure context and may register
  // one; a phone on plain http at a LAN address does not, which only makes the
  // phone's list shorter), and of the page's own sockets. What neither
  // listener hears is a peer connection's own traffic: the remote opens none,
  // and the two the app has elsewhere name no server to find a route through.
  //
  // Why not classify addresses here: the stand-in laptop is on loopback, so
  // every address in this run is loopback and a classifier would pass
  // whatever the page did. "Its own origin and nothing else" is the stronger
  // claim and needs no table of ranges. What it cannot see is a real phone's
  // Chrome on a real LAN; that reading is docs/plan/needs/54n-4-venue-wifi-mac.md.
  //
  // The control: a list that hears nothing passes for the wrong reason, so
  // after the count the page is made to fetch from the app's origin (another
  // host and port), and the line fails unless that one request is heard and
  // told apart. The document itself and the relay's socket must be in the
  // list too, or the listener was attached too late to count anything.
  const reached = [];
  web.ctx.on('request', (r) => reached.push(r.url()));
  web.page.on('websocket', (ws) => reached.push(ws.url()));
  await web.page.goto(PRINTED, { waitUntil: 'load' });
  await until(web.page, () => linked(web.page));
  check('the website\'s remote has no Scan (it has no camera plugin, and needs no address)', !(await visible(web.page, 'laptop-scan')));
  // Controls and its looks, then Songs, so what the remote loads on a tap is
  // in the count. Each visit is part of the verdict: a tap that missed would
  // leave only Draw counted under a line that says "the page", so the line is
  // red unless both screens were seen open.
  await web.page.getByTestId('draw-controls').tap();
  const sawControls = await until(web.page, () => visible(web.page, 'remote-presets-light-show'), 5000);
  await web.page.waitForTimeout(1500);
  await web.page.getByTestId('remote-to-songs').first().tap();
  const sawSongs = await until(web.page, () => visible(web.page, 'remote-songs'), 5000);
  await web.page.waitForTimeout(1000);
  const HOME = new URL(PRINTED).host;
  // data: and blob: never leave the page; anything else that will not parse
  // counts as elsewhere, so an odd address cannot slip through as "home".
  const elsewhere = (u) => { try { const x = new URL(u); return /^(data|blob|about):$/.test(x.protocol) ? false : x.host !== HOME; } catch { return true; } };
  const outside = reached.filter(elsewhere);
  const counted = reached.length;
  const sawPage = reached.some((u) => u.startsWith(`${RELAY}/?remote=1`));
  const sawSocket = reached.some((u) => u.startsWith(`ws://${HOME}/`));
  const PLANT = `${APP}/favicon.svg?planted`;
  await web.page.evaluate((u) => fetch(u, { mode: 'no-cors' }).then(() => {}, () => {}), PLANT);
  const heardPlant = await until(web.page, async () => reached.filter(elsewhere).includes(PLANT), 5000);
  check('Local Network Access: the page a QR opens reaches the laptop and nothing else, so Chrome has nothing to ask and no internet is needed',
    outside.length === 0 && sawPage && sawSocket && sawControls && sawSongs && heardPlant,
    `${counted} requests and sockets across Draw, Controls (opened ${sawControls}) and Songs (opened ${sawSongs}), ${outside.length} elsewhere${outside.length ? ` (${[...new Set(outside.map((u) => { try { return new URL(u).host; } catch { return u.slice(0, 40); } }))].slice(0, 4).join(', ')})` : ''}; page heard ${sawPage}, socket heard ${sawSocket}, planted request elsewhere heard ${heardPlant}`);
  await web.ctx.close();
});

// ── The app's own half on an iPhone or iPad (ios/App/App/ShowShell.swift) ──
// Two things only the app can do: hold the screen on at a plain-http remote,
// where a browser gives no wake lock, and find the show on the network, which
// a page cannot do at all. The Swift is stood in for here by the one function
// Capacitor gives a page, so what is measured is everything on this side of
// it: what the page asks, when, and what it does with the answer. The key is
// the part to be careful of: it is asked for once and must never be sent to
// some other show that happens to be on the same network, so the rows are
// tried against a remembered show that has moved and one that is another's.
await part('the app finds the show', async () => {
  const HOST = RELAY.replace('http://', '');
  const shell = (answer) => ({
    fn: ({ answer: a, key }) => {
      window.__asked = [];
      window.Capacitor.nativePromise = async (plugin, method, options) => {
        window.__asked.push({ plugin, method, options });
        if (plugin === 'ShowShell' && method === 'findShows') return a;
        return {};
      };
      if (key && !sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); localStorage.setItem('chromaglass-laptop', JSON.stringify(key)); }
    },
    arg: answer,
  });
  const open = async (platform, answer, key = null) => {
    const got = await phone(platform, shell({ answer, key }));
    await got.page.goto(`${APP}/?remote=1`, { waitUntil: 'load' });
    await until(got.page, () => visible(got.page, 'laptop-link'));
    return got;
  };
  const awake = (page) => page.evaluate(() => window.__asked.filter((c) => c.plugin === 'ShowShell' && c.method === 'keepAwake').map((c) => c.options?.on));
  const looked = (page) => page.evaluate(() => window.__asked.filter((c) => c.method === 'findShows').length);
  const row = (page) => page.getByTestId('found-show').first();
  const one = { shows: [{ name: 'The show laptop', id: 'show-1', address: HOST }] };
  const at = (page) => new URL(page.url()).searchParams;

  // First time on this network: the address is known, the key is not.
  const first = await open('ios', one);
  const listed = await until(first.page, () => visible(first.page, 'found-show'));
  check('a show on the network is listed by name', listed && /The show laptop/.test((await row(first.page).textContent()) ?? ''));
  check('the form lets the screen sleep', (await awake(first.page)).at(-1) === false, JSON.stringify(await awake(first.page)));
  if (listed) await row(first.page).tap();
  await first.page.waitForTimeout(500);
  const filled = await first.page.getByTestId('laptop-address').inputValue();
  const focus = await first.page.evaluate(() => document.activeElement?.getAttribute('data-testid'));
  check('a tap on one it has no key for fills the address and asks for the key', listed && filled === RELAY && focus === 'laptop-key' && !at(first.page).has('relay'), `${filled}, focus ${focus}`);
  await first.page.getByTestId('laptop-key').fill(KEY);
  await first.page.getByTestId('laptop-connect').tap();
  check('and the key links it', await first.page.waitForURL(/relay=/, { timeout: 10_000 }).then(() => true, () => false) && await until(first.page, () => linked(first.page)));
  check('a linked remote holds the screen on', await until(first.page, async () => (await awake(first.page)).at(-1) === true), JSON.stringify(await awake(first.page)));
  await first.page.goto(`${APP}/?remote=1`, { waitUntil: 'load' });
  await until(first.page, () => visible(first.page, 'found-show'));
  if (await visible(first.page, 'found-show')) await row(first.page).tap();
  check('the second time, one tap links', await first.page.waitForURL(/relay=/, { timeout: 10_000 }).then(() => true, () => false) && at(first.page).get('key') === KEY && await until(first.page, () => linked(first.page)));
  await first.ctx.close();

  // The same show, given another address by the router since.
  const moved = await open('ios', one, { relay: 'http://10.0.0.9:3000', key: KEY, id: 'show-1' });
  if (await until(moved.page, () => visible(moved.page, 'found-show'))) await row(moved.page).tap();
  check('a show whose address changed still links in one tap', await moved.page.waitForURL(/relay=/, { timeout: 10_000 }).then(() => true, () => false) && at(moved.page).get('relay') === RELAY && at(moved.page).get('key') === KEY, moved.page.url());
  await moved.ctx.close();

  // Somebody else's show: at an address this one once had, and at its own.
  for (const [what, relay] of [['another show', 'http://10.0.0.9:3000'], ['another show at the old one\'s address', RELAY]]) {
    const other = await open('ios', one, { relay, key: '9999', id: 'show-2' });
    const there = await until(other.page, () => visible(other.page, 'found-show'));
    if (there) await row(other.page).tap();
    await other.page.waitForTimeout(700);
    const left = at(other.page).has('relay') ? 'went there' : await other.page.getByTestId('laptop-key').inputValue();
    check(`${what} is never sent the remembered key`, there && left === '', left);
    await other.ctx.close();
  }

  const none = await open('ios', { shows: [], denied: true });
  const told = await until(none.page, () => visible(none.page, 'found-denied'));
  check('a refused Local Network permission is said, with where to allow it', told && /Settings/.test((await none.page.getByTestId('found-denied').textContent()) ?? ''));
  await none.ctx.close();

  // Android's shell has no such plugin: asking would only log a failure.
  const droid = await open('android', one);
  await droid.page.waitForTimeout(700);
  check('the Android app does not ask for what it has not got', (await looked(droid.page)) === 0 && (await awake(droid.page)).length === 0 && !(await visible(droid.page, 'found-show')));
  await droid.ctx.close();
});
// ── The link meter (PLAN 54n-5, src/lib/linkMeter.ts) ──────────────
// The remote prints its round trip to the laptop and how many answers came
// late, beside "Linked", so a bad room is seen at soundcheck and not felt in
// the set (docs/venue-wifi.md). Two halves, because a meter can be wrong two
// ways. The arithmetic is held with made pings and answers worked out by
// hand: the module is pure and this script is bundled, so these lines run the
// module itself. The wiring is held on the real page against the real show
// server, and it is the half a unit test cannot see: that the pings the link
// already sends are the ones counted, and their answers the ones matched.
// Its controls are wires this script makes slow: a phone's socket goes
// through Playwright's own relay, which holds every `clock-pong` before
// handing it on. Three wires, because each can be told from the others only
// by a meter that reads the answers' arrival. A good one prints a millisecond
// or two. One held 20 ms past what the relay clock trusts and short of late
// has to print at least the hold and be amber for the round trip alone, which
// is the line a halved round trip or a different trust bar turns red. One held
// for twice the late bar has to say every answer was late.
// Then that wire is let go, which gives the longest words the readout has, a
// round trip and a share, and they are measured where they were first found
// not to fit: on Draw's narrow header the share stays alone, on the Controls
// page both are drawn, and neither makes the banner taller than a good wire
// does. Last the page is told it was hidden and shown, as a locked phone is:
// hidden, nothing may be counted, and shown again the meter has to start its
// minute over and read a clean link within a few seconds. Without that, the
// late answers would stay in the window for a minute and the last line would
// be red.
await part('The link meter', async () => {
  const fed = (pairs, window, lateMs) => {
    const m = makeLinkMeter(window, lateMs);
    for (const [t0, back] of pairs) { m.sent(t0); if (back !== null) m.answered(t0, t0 + back); }
    return m;
  };
  const text = (m, now) => linkReadingText(m.read(now));
  const none = makeLinkMeter();
  none.sent(0); none.sent(250); none.sent(500);
  check('link meter: no answer yet is no reading, not "100% late" (a laptop from before the clock never answers)',
    none.read(5000).known === false && text(none, 5000) === '', JSON.stringify(none.read(5000)));
  const steady = fed([[0, 8], [2000, 8], [4000, 8], [6000, 8], [8000, 8]]);
  const rs = steady.read(8100);
  check('link meter: five answers back in 8 ms read "8 ms", none late',
    rs.known && rs.pings === 5 && rs.late === 0 && rs.rtt === 8 && text(steady, 8100) === '8 ms' && !linkReadingPoor(rs, RELAY_RTT_TRUST_MS),
    `${JSON.stringify(rs)} → "${text(steady, 8100)}"`);
  const mid = fed([[0, 5], [2000, 50], [4000, 7], [6000, 9]]);
  check('link meter: the round trip is the median (5, 7, 9, 50 read 8 ms), so one slow answer does not move it',
    mid.read(6100).rtt === 8 && text(mid, 6100) === '8 ms', `${mid.read(6100).rtt}`);
  // Eighteen in time, one answered after 400 ms, one never answered, and one
  // sent 50 ms before the reading: that last is neither late nor counted.
  const rough = fed([...Array.from({ length: 18 }, (_, i) => [i * 2000, 6]), [36000, 400], [38000, null], [40250, null]]);
  const rr = rough.read(40300);
  check('link meter: an answer after 400 ms and one that never came are 2 late of 20; a ping 50 ms old is not counted',
    rr.pings === 20 && rr.late === 2 && rr.rtt === 6 && text(rough, 40300) === '6 ms · 10% late' && linkReadingPoor(rr, RELAY_RTT_TRUST_MS),
    `${JSON.stringify(rr)} → "${text(rough, 40300)}"`);
  const edge = fed([[0, LINK_LATE_MS], [2000, LINK_LATE_MS + 1]]);
  check(`link meter: ${LINK_LATE_MS} ms is in time and ${LINK_LATE_MS + 1} ms is late`,
    edge.read(2300).late === 1 && edge.read(2300).rtt === LINK_LATE_MS, JSON.stringify(edge.read(2300)));
  const dead = fed([[0, 4], [2000, null], [4000, null], [6000, null]]);
  check('link meter: a link that answered once and then went quiet counts the silence (3 late of 4), and with nothing in time prints only the share',
    dead.read(7000).late === 3 && dead.read(7000).pings === 4
      && text(fed([[0, 300], [2000, null]]), 3000) === '100% late', `${JSON.stringify(dead.read(7000))} → "${text(fed([[0, 300], [2000, null]]), 3000)}"`);
  const rolled = fed([...Array.from({ length: 10 }, (_, i) => [i * 2000, 900]), ...Array.from({ length: LINK_METER_WINDOW }, (_, i) => [20000 + i * 2000, 3])]);
  const rw = rolled.read(20000 + LINK_METER_WINDOW * 2000);
  check(`link meter: the window is the last ${LINK_METER_WINDOW} pings, so ten late ones followed by ${LINK_METER_WINDOW} good ones read clean`,
    rw.pings === LINK_METER_WINDOW && rw.late === 0 && rw.rtt === 3, JSON.stringify(rw));
  const slow = fed([[0, 150], [2000, 150], [4000, 150]]);
  check('link meter: 150 ms with nothing late is still one to worry about (past the 100 ms the relay clock trusts), and 8 ms is not',
    linkReadingPoor(slow.read(4200), RELAY_RTT_TRUST_MS) && slow.read(4200).late === 0 && !linkReadingPoor(steady.read(8100), RELAY_RTT_TRUST_MS), JSON.stringify(slow.read(4200)));
  rough.reset();
  check('link meter: a reset forgets every ping, and an answer to a forgotten ping is not counted',
    (rough.answered(36000, 36005), rough.read(50000).known === false && rough.read(50000).pings === 0), JSON.stringify(rough.read(50000)));
  const tiny = fed([[0, 0.2], [2000, 0.3]]);
  const once = fed([...Array.from({ length: 29 }, (_, i) => [i * 2000, 4]), [58000, 500]]);
  check('link meter: a round trip under a millisecond prints "1 ms", and 1 late in 30 prints "3% late", never 0',
    text(tiny, 2100) === '1 ms' && text(once, 58600) === '4 ms · 3% late', `"${text(tiny, 2100)}", "${text(once, 58600)}"`);

  // The two numbers the readout's words lean on, held as numbers: its title
  // says "in the last minute", which is thirty pings only while the link pings
  // every two seconds, and the lines above take the late bar from the module,
  // so without this one a bar moved to a second would pass them all.
  check('link meter: thirty pings two seconds apart are the minute the readout promises, and late is past 200 ms, twice what the relay clock trusts',
    LINK_METER_WINDOW * RELAY_PING_MS === 60_000 && LINK_LATE_MS === 200 && RELAY_RTT_TRUST_MS === 100,
    `window ${LINK_METER_WINDOW} × ${RELAY_PING_MS} ms, late past ${LINK_LATE_MS} ms, trusted to ${RELAY_RTT_TRUST_MS} ms`);

  // What the page shows, read whole each time: the words, the two attributes,
  // whether the colour drawn is the theme's amber (the attribute and the class
  // are two expressions in the component, so the attribute alone would stay
  // true with the colour gone), and where the readout sits. "On the line" is
  // the readout's middle within 3 px of the middle of "Linked": the banner's
  // row wraps, so a readout pushed to a line of its own is still inside the
  // banner and would pass a test of the box alone.
  const meter = async (page) => page.evaluate(() => {
    const el = document.querySelector('[data-testid="remote-link-meter"]');
    if (!el) return null;
    const probe = document.createElement('span');
    probe.style.color = 'var(--color-warn)';
    document.body.appendChild(probe);
    const amber = getComputedStyle(probe).color;
    probe.remove();
    const m = el.getBoundingClientRect();
    const l = document.querySelector('[data-testid="remote-link-label"]')?.getBoundingClientRect();
    const b = el.closest('[data-testid="remote-link-banner"]')?.getBoundingClientRect();
    return {
      text: el.textContent, shows: el.innerText, late: Number(el.getAttribute('data-late')), poor: el.getAttribute('data-poor'),
      amber: getComputedStyle(el).color === amber,
      inside: !!b && m.left >= b.left && m.right <= b.right && m.top >= b.top && m.bottom <= b.bottom,
      onLine: !!l && Math.abs((m.top + m.bottom) / 2 - (l.top + l.bottom) / 2) <= 3,
      w: Math.round(m.width), h: Math.round(m.height), banner: b ? Math.round(b.height) : -1,
      row: Math.round(el.parentElement.getBoundingClientRect().width),
      address: (() => {
        const a = el.parentElement.querySelector('[data-testid="remote-desk-address"]')?.getBoundingClientRect();
        return a ? { w: Math.round(a.width), onLine: !!l && Math.abs((a.top + a.bottom) / 2 - (l.top + l.bottom) / 2) <= 3 } : null;
      })(),
    };
  });
  // A phone whose answers this script holds: its socket goes through
  // Playwright's own relay, which hands every `clock-pong` on `holdMs` late
  // while `wire.holding` is true. Everything else passes at once, so the
  // remote links and draws as on any wire.
  const slowPhone = async (holdMs) => {
    const p = await phone(null);
    const wire = { holding: true, held: 0 };
    await p.page.routeWebSocket(/\/remote-ws/, (ws) => {
      const server = ws.connectToServer();
      ws.onMessage((m) => server.send(m));
      server.onMessage((m) => {
        if (wire.holding && typeof m === 'string' && m.includes('"clock-pong"')) { wire.held++; setTimeout(() => { try { ws.send(m); } catch { /* the page went */ } }, holdMs); }
        else ws.send(m);
      });
    });
    await p.page.goto(PRINTED, { waitUntil: 'load' });
    await until(p.page, () => linked(p.page));
    return { ...p, wire };
  };

  const good = await phone(null);
  await good.page.goto(PRINTED, { waitUntil: 'load' });
  await until(good.page, () => linked(good.page));
  await until(good.page, async () => (await meter(good.page)) !== null, 8000);
  const g = await meter(good.page);
  check('link meter: the remote prints its round trip beside "Linked", in milliseconds, nothing late and not amber on this machine\'s own wire',
    !!g && /^\d+ ms$/.test(g.text) && Number.parseInt(g.text, 10) <= RELAY_RTT_TRUST_MS && g.late === 0 && g.poor === 'false' && !g.amber, JSON.stringify(g));
  check('link meter: the readout is whole, inside the banner and on the "Linked" line on a phone 390 px wide',
    !!g && g.inside && g.onLine && g.w > 20 && g.h <= 20, JSON.stringify(g));
  await good.ctx.close();

  // The number itself. The lines above and below would all pass with half the
  // round trip printed (an answer's one-way time, say): a good wire reads a
  // millisecond or two either way, and a wire held far past the bar is late
  // either way. So one wire is held between the two bars, 20 ms past what the
  // relay clock trusts and 80 ms short of late. The readout has to print at
  // least the hold, count nothing late, and be amber for the round trip alone,
  // which is also the only place the trusted bar the page passes is seen: on
  // every other wire here "poor" is decided by lateness, whatever that bar is.
  // A machine so loaded that it adds 80 ms to a timer turns this red with the
  // number printed, which is the right answer to give about such a run.
  const NEAR = RELAY_RTT_TRUST_MS + 20;
  const near = await slowPhone(NEAR);
  await until(near.page, async () => (await meter(near.page)) !== null && near.wire.held >= 4, 10_000);
  await near.page.waitForTimeout(1200);
  const n = await meter(near.page);
  const nearMs = n ? Number.parseInt(n.text, 10) : NaN;
  check(`link meter: on a wire that holds every answer ${NEAR} ms the readout prints at least ${NEAR} ms, nothing late, and is amber for the round trip alone`,
    !!n && /^\d+ ms$/.test(n.text) && nearMs >= NEAR && nearMs <= LINK_LATE_MS && n.late === 0 && n.poor === 'true' && n.amber && near.wire.held >= 4,
    `${JSON.stringify(n)}, ${near.wire.held} answers held`);
  await near.ctx.close();

  const HOLD = LINK_LATE_MS * 2;
  const bad = await slowPhone(HOLD);
  await until(bad.page, async () => ((await meter(bad.page))?.late ?? 0) >= 3, 10_000);
  const b = await meter(bad.page);
  check(`link meter: on a wire that holds every answer ${HOLD} ms the remote says so, in amber`,
    !!b && b.late >= 3 && /\d+% late$/.test(b.text) && b.poor === 'true' && b.amber && bad.wire.held >= 3, `${JSON.stringify(b)}, ${bad.wire.held} answers held`);
  // The wire is let go with the late answers still in the window, so the next
  // answers in time give the longest thing the readout ever says, a round trip
  // and a share: four times the width of "1 ms". Draw's header on an upright
  // phone is where the banner is narrowest, and this line was red there when it
  // was first written: the whole of "6 ms · 63% late" is 108 px on a line of
  // 147, it dropped to a line of its own and the banner grew from 54 to 58 px.
  // So the rule read here is the one the page now follows on a narrow block:
  // the share stays, in amber, the round trip steps aside (`shows` is what is
  // drawn, `text` what is in the page), and the banner is no taller than on a
  // good wire.
  bad.wire.holding = false;
  const long = await until(bad.page, async () => /^\d+ ms · \d+% late$/.test((await meter(bad.page))?.text ?? ''), 8000);
  const w = await meter(bad.page);
  check('link meter: with a round trip and a share to say, Draw\'s narrow header shows the share alone, on the "Linked" line, and the banner is no taller',
    long && !!w && !!g && /^\d+% late$/.test(w.shows.trim()) && w.amber && w.inside && w.onLine && w.h <= 20 && w.banner <= g.banner, `${JSON.stringify(w)}; the banner on a good wire is ${g?.banner} px`);
  // And where there is room both are said. The Controls page's banner runs the
  // width of the phone, so there the same reading is drawn whole; its height
  // is held against the same banner a few lines down, once the phone has woken
  // to a clean wire. The height alone would not have caught what the long
  // readout did there: this banner is taller than two lines of its words, so
  // when the desk's address was pushed off the "Linked" line it dropped under
  // it and the banner stayed 54 px (read with the page's rule switched off:
  // the address 101 px wide and off the line). So the address is read too: it
  // has to be on the line, and some of it still drawn.
  await bad.page.getByTestId('draw-controls').tap();
  await until(bad.page, async () => (await bad.page.locator('[data-testid="remote-presets-light-show"]').count()) > 0, 5000);
  await until(bad.page, async () => ((await meter(bad.page))?.row ?? 0) > 200, 3000);
  const wide = await meter(bad.page);
  // A phone that is locked and woken. While the page is hidden its timers are
  // throttled and its answers arrive whenever the phone next runs, so nothing
  // sent then is counted, and showing the page again starts the minute over.
  // Both halves are read: hidden for longer than a ping, the readout has to be
  // gone (the late answers forgotten and nothing new counted), and shown again
  // it has to read the wire as it now is within a few seconds, where without
  // the start-over the late answers would sit in the window for a minute.
  const hide = (hidden) => bad.page.evaluate((h) => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => h });
    document.dispatchEvent(new Event('visibilitychange'));
  }, hidden);
  await bad.page.waitForTimeout(HOLD + 200);
  await hide(true);
  await bad.page.waitForTimeout(RELAY_PING_MS + 800);
  const asleep = await meter(bad.page);
  await hide(false);
  const clean = await until(bad.page, async () => { const r = await meter(bad.page); return !!r && r.late === 0 && /^\d+ ms$/.test(r.text); }, 8000);
  const after = await meter(bad.page);
  check('link meter: on the Controls page, where the banner is the phone\'s width, the round trip and the share are both drawn on the "Linked" line, the desk\'s address stays on it, cut short, and the banner is no taller',
    !!wide && !!after && /^\d+ ms · \d+% late$/.test(wide.shows.trim()) && wide.row > 200 && wide.amber && wide.inside && wide.onLine && wide.h <= 20 && wide.address?.onLine === true && wide.address.w > 0 && wide.banner <= after.banner, `${JSON.stringify(wide)}; woken, the banner is ${after?.banner} px`);
  check('link meter: a locked phone counts nothing, and woken it starts its minute over and reads the wire as it now is',
    asleep === null && clean && after?.poor === 'false' && !after?.amber, `asleep ${JSON.stringify(asleep)}; woken ${JSON.stringify(after)}`);
  await bad.ctx.close();
});

// ── The link that dies without saying so (54n-4b) ──────────────────
// The owner's case: a large iPad on a USB-C cable. A pulled cable, or a USB
// network link that macOS drops for half a minute and brings back under a new
// address, closes nothing. The socket stays "open" and nobody is told, so the
// remote went on saying "Linked" over a Mac it could not reach until the
// system gave up on the socket, which can be minutes. The rule that notices is
// plain arithmetic over made pings (src/lib/linkWatch.ts), so its lines need
// no browser. Which address to offer is a rule too (src/lib/phoneAddress.ts),
// and so is who counts as nearby (server/ownAddresses.js).
//
// Then the remote is run through a small TCP proxy, because that fault cannot
// be made by closing anything: a close is exactly what a pulled cable does not
// send. `dead` keeps every socket open and passes nothing, and takes a new
// connection without ever answering it, which is what a phone sees when the
// address is routed nowhere. Back on, only new connections pass; the old ones
// stay dead, as they do when the link returns with another address.
await part('The link that dies', async () => {
  const pings = (w, from, n) => { for (let i = 0; i < n; i++) w.sent(from + i * RELAY_PING_MS); return from + n * RELAY_PING_MS; };
  const w = createLinkWatch();
  w.opened();
  const never = pings(w, 0, 10);
  check('link watch: a laptop that has never answered a ping is not called dead (one from before the clock never does)', w.dead(never) === false, `at ${never} ms, 10 pings unanswered`);
  w.opened(); w.sent(0); w.heard(true);
  const two = pings(w, 2000, LINK_DEAD_PINGS - 1);
  const twoDead = w.dead(two + 60_000);
  w.sent(two);
  const three = w.dead(two + RELAY_PING_MS);
  check(`link watch: once it has answered, ${LINK_DEAD_PINGS - 1} pings into silence are not a dead link and ${LINK_DEAD_PINGS} over more than ${LINK_DEAD_MS} ms are`,
    twoDead === false && three === true, `${LINK_DEAD_PINGS - 1}: ${twoDead}, ${LINK_DEAD_PINGS}: ${three}`);
  w.opened(); w.sent(0); w.heard(true);
  for (let i = 0; i < 5; i++) w.sent(2000 + i);
  check('link watch: five pings in five milliseconds are not silence, however many they are', w.dead(2010) === false);
  w.opened(); w.sent(0); w.heard(true); w.opened();
  const again = w.dead(pings(w, 0, LINK_DEAD_PINGS));
  check('link watch: a connection that dies before its first answer is dead too, from a laptop that has answered before', again === true);
  w.opened(); w.sent(0); w.heard(true); pings(w, 2000, 3); w.heard();
  check('link watch: any message is a sign of life, not only the answer to a ping', w.dead(9000) === false);
  w.opened(); w.sent(0); w.heard(true); pings(w, 2000, 3); w.woke();
  check('link watch: a page shown again starts its count over, so a locked iPad does not wake to a link it killed itself', w.dead(600_000) === false);

  const list = (hosts, name = null) => phoneAddresses({ hosts, name }).map((a) => `${a.label}=${a.host}`).join(' ');
  const rules = [
    ['one network and no name', ['192.168.1.20'], null, '192.168.1.20=192.168.1.20'],
    ['one network and a name: the number first, as before', ['192.168.1.20'], 'mac.local', '192.168.1.20=192.168.1.20 By name=mac.local'],
    ['a cable listed before the Wi-Fi: the name, which is right on both', ['169.254.7.9', '192.168.1.20'], 'mac.local', 'By name=mac.local 192.168.1.20=192.168.1.20 Cable=169.254.7.9'],
    ['the same with no name: the Wi-Fi before the cable', ['169.254.7.9', '192.168.1.20'], null, '192.168.1.20=192.168.1.20 Cable=169.254.7.9'],
    ['a cable and nothing else', ['169.254.7.9'], 'mac.local', 'By name=mac.local Cable=169.254.7.9'],
    ['a name and no number yet, a cable that has not settled', [], 'mac.local', 'By name=mac.local'],
    ['no network at all', [], null, ''],
  ].map(([what, hosts, name, want]) => ({ what, got: list(hosts, name), want }));
  const wrong = rules.filter((r) => r.got !== r.want);
  check(`phone address: ${rules.length} networks a laptop can be on each offer the right address first`, wrong.length === 0, wrong.map((r) => `${r.what}: ${r.got} (want ${r.want})`).join('; ') || rules.map((r) => r.what).join('; '));
  check('phone address: guests are given the Wi-Fi, never the performer\'s cable', guestAddress({ hosts: ['169.254.7.9', '192.168.1.20'], name: 'mac.local' }) === '192.168.1.20' && guestAddress({ hosts: [], name: 'mac.local' }) === 'mac.local');

  const nics = { en0: [{ family: 'IPv6', address: '2001:db8:1:2::10', internal: false }, { family: 'IPv6', address: 'fe80::1', internal: false }] };
  const near = ['::1', 'fe80::a1%en7', '2001:db8:1:2:9::9'].map((a) => nearbyIpv6(a, nics));
  const far = ['2001:db8:1:3::10', '2607:f8b0::1'].map((a) => nearbyIpv6(a, nics));
  check('IPv6: this machine, this cable and this network may ask for the remote; the internet may not', near.every(Boolean) && !far.some(Boolean), `near ${near}, far ${far}`);

  const counts = [ipv6Caller('2001:db8:1:2::a', true), ipv6Caller('2001:db8:1:2::b', true), ipv6Caller('2001:db8:9:9::a'), ipv6Caller('2001:db8:9:9::b')];
  check('IPv6: two phones in the room are counted apart, and a household out on the internet as one', counts[0] !== counts[1] && counts[2] === counts[3], counts.join(' '));

  let dead = false;
  const pairs = new Set();
  let swallowed = 0;
  const proxy = createServer((phoneEnd) => {
    phoneEnd.on('error', () => {});
    if (dead) { swallowed += 1; pairs.add({ phoneEnd, cut: true }); phoneEnd.resume(); return; }
    const macEnd = connect(RELAY_PORT, '127.0.0.1');
    const pair = { phoneEnd, macEnd, cut: false };
    pairs.add(pair);
    macEnd.on('error', () => {});
    phoneEnd.on('data', (d) => { if (!pair.cut) macEnd.write(d); });
    macEnd.on('data', (d) => { if (!pair.cut) phoneEnd.write(d); });
    phoneEnd.on('close', () => { if (!pair.cut) macEnd.destroy(); });
    macEnd.on('close', () => { if (!pair.cut) phoneEnd.destroy(); });
  });
  await new Promise((resolve) => proxy.listen(0, '127.0.0.1', resolve));
  const { ctx, page } = await phone('ios');
  try {
    await page.goto(`${APP}/?remote=1&relay=${encodeURIComponent(`http://127.0.0.1:${proxy.address().port}`)}&key=${KEY}`, { waitUntil: 'load' });
    const up = await until(page, () => linked(page), 15_000);
    // A ping has to have been answered before silence means anything.
    await page.waitForTimeout(RELAY_PING_MS * 2);
    check('through the proxy the remote links, and stays linked while it passes', up && await linked(page));
    for (const pair of pairs) pair.cut = true;
    dead = true;
    let t = Date.now();
    const said = await until(page, async () => !(await linked(page)), 20_000);
    const noticed = Date.now() - t;
    check('the link goes silent with nothing closed: within 9 s the remote stops saying Linked', said && noticed < 9000, said ? `${(noticed / 1000).toFixed(1)} s` : 'still "Linked" after 20 s');
    // Long enough to be caught inside a connection that will never answer.
    await until(page, async () => swallowed > 0, 5000);
    await page.waitForTimeout(3000);
    check('and while it is gone it keeps trying', swallowed > 0 && !(await linked(page)), `${swallowed} connection${swallowed === 1 ? '' : 's'} swallowed`);
    dead = false;
    t = Date.now();
    const back = await until(page, () => linked(page), 30_000);
    const took = Date.now() - t;
    check('the link comes back: within 9 s the remote is Linked again by itself, though its last try was swallowed', back && took < 9000, back ? `${(took / 1000).toFixed(1)} s` : 'not after 30 s');
    // The old socket is still open at the show server's end (this proxy never
    // told it), which is what a pulled cable leaves behind.
    const linkedNow = heard.filter((m) => m.type === 'controllers').at(-1)?.count;
    check('and the laptop counts one phone, not the dead one beside it', linkedNow === 1, `${linkedNow} linked`);
    // Linked is a word; the show answering is the point. A tap has to land.
    const n = heard.length;
    await page.getByTestId('draw-controls').tap();
    await until(page, () => visible(page, 'remote-presets-light-show'), 5000);
    await page.locator('[data-testid="remote-presets-light-show"] button').first().tap();
    check('and a tap reaches the Mac again', await until(page, async () => heard.length > n, 5000), JSON.stringify(heard[n] ?? null).slice(0, 120));
  } finally {
    await ctx.close();
    for (const { phoneEnd, macEnd } of pairs) { phoneEnd.destroy(); macEnd?.destroy(); }
    proxy.close();
  }
});

mac.close();

// ── The laptop's half: the real app, as the Mac runs it ────────────
// The display page at the show server's own origin, with a set and two song
// shows saved, and a controller that is this script.
await part('the laptop\'s side', async () => {
  const [lookA, lookB] = PRESETS.slice(0, 2);
  const set = { name: 'Friday', items: [{ id: 'set-1', kind: 'look', ref: lookA.id }, { id: 'set-2', kind: 'look', ref: lookB.id, name: 'Second' }] };
  const shows = [
    { id: 'song-x', song: { title: 'Dark Star', artist: 'Grateful Dead' }, look: { kind: 'preset', id: lookA.id }, actions: [] },
    { id: 'song-y', song: { title: 'Ripple', artist: 'Grateful Dead' }, look: { kind: 'preset', id: lookB.id }, actions: [] },
  ];
  // A laptop's window, not a phone's: the desk, not the phone layout.
  const lap = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await lap.addInitScript(([k1, v1, k2, v2]) => { try { localStorage.setItem(k1, v1); localStorage.setItem(k2, v2); } catch { /* checked below */ } }, [SETLIST_KEY, JSON.stringify(set), SHOWS_KEY, JSON.stringify(shows)]);
  const desk = await lap.newPage();
  desk.on('pageerror', (e) => { pageErrors.push(e.message); console.log('  [pageerror]', e.message.slice(0, 200)); });
  await desk.goto(`${RELAY}${SHOW_PATH}?debug&dpr=0.35`, { waitUntil: 'load' });

  const states = [];
  const ctl = new WebSocket(`ws://127.0.0.1:${RELAY_PORT}/remote-ws`);
  await new Promise((resolve, reject) => { ctl.once('open', resolve); ctl.once('error', reject); });
  ctl.on('message', (raw) => { const m = JSON.parse(String(raw)); if (m.type === 'state') states.push(m.state); });
  ctl.send(JSON.stringify({ type: 'hello', role: 'controller', key: KEY }));
  const answered = await until(desk, async () => states.length > 0, 30_000);
  check('the laptop answers a controller with its state', answered && !!states.at(-1)?.settings, `${states.length} states`);
  const last = () => states.at(-1) ?? {};
  const sl = last().setList;
  owedCheck('display', 'its state carries the set list it has saved: the items\' ids in order, each with the name the desk shows',
    same(sl?.items?.map((i) => i.id), ['set-1', 'set-2']) && sl?.items?.[0]?.name === lookA.name && sl?.items?.[1]?.name === 'Second' && sl?.liveId === null && sl?.cuedId === null,
    JSON.stringify(sl ?? null).slice(0, 200), !sl);
  const sg = last().songs;
  owedCheck('display', 'and the song shows it has saved, by title, none running, with Follow songs as the desk has it',
    same(sg?.shows?.map((s) => [s.id, s.title]), [['song-x', 'Dark Star'], ['song-y', 'Ripple']]) && sg?.runningId === null && typeof sg?.follow === 'boolean',
    JSON.stringify(sg ?? null).slice(0, 200), !sg);
  const n = states.length;
  ctl.send(JSON.stringify({ type: 'cue-set-item', id: 'set-2' }));
  // Armed for real: the desk's own armed look (`cuedPresetId`, what Go will
  // send, which predates this work) is that item's look, not only the echo.
  const armed = await until(desk, async () => states.slice(n).some((s) => s.setList?.cuedId === 'set-2' && s.cuedPresetId === lookB.id), 8000);
  owedCheck('display', 'a phone\'s cue-set-item arms that item, as tapping its row on the desk does (its look is what Go will send)', armed, `cuedId ${last().setList?.cuedId ?? null}, cuedPresetId ${last().cuedPresetId ?? null}`, !sl);
  const r = states.length;
  ctl.send(JSON.stringify({ type: 'song-run', id: 'song-y' }));
  const ran = await until(desk, async () => states.slice(r).some((s) => s.songs?.runningId === 'song-y'), 8000);
  owedCheck('display', 'song-run starts that song\'s show', ran, `runningId ${last().songs?.runningId ?? null}`, !sg);
  const q = states.length;
  ctl.send(JSON.stringify({ type: 'song-stop' }));
  const stopped = ran && await until(desk, async () => states.slice(q).some((s) => s.songs && s.songs.runningId === null), 8000);
  owedCheck('display', 'and song-stop stops it', stopped, `runningId ${last().songs?.runningId ?? null}`, !sg);
  const before = !!last().songs?.follow;
  const m = states.length;
  ctl.send(JSON.stringify({ type: 'song-follow', on: !before }));
  const flipped = await until(desk, async () => states.slice(m).some((s) => s.songs?.follow === !before), 8000);
  owedCheck('display', 'and song-follow turns Follow songs over', flipped, `follow ${before} → ${last().songs?.follow ?? null}`, !sg);
  ctl.close();
  await lap.close();
});

// ── The Android app on a phone without WebGPU ──────────────────────
await part('no WebGPU', async () => {
  const opened = [];
  // A phone's web view with no WebGPU, made so here even on a runner that has
  // it (PW_WEBGPU=1, a Mac), so the line measures the notice, not the runner.
  const opener = { fn: () => { try { Object.defineProperty(Navigator.prototype, 'gpu', { get: () => undefined, configurable: true }); } catch { /* read below */ } window.__cgOpened = []; window.__cgOpenExternal = (url) => { window.__cgOpened.push(String(url)); }; } };
  const { ctx, page } = await phone('android', opener);
  await page.goto(`${APP}/?debug&look=classic&dpr=0.35&play=0`, { waitUntil: 'load' });
  const notice = await until(page, () => visible(page, 'app-no-webgpu'), 15_000);
  if (notice && await visible(page, 'app-open-in-chrome')) {
    await page.getByTestId('app-open-in-chrome').tap();
    await page.waitForTimeout(500);
    opened.push(...await page.evaluate(() => window.__cgOpened ?? []));
  }
  const target = opened[0] ? new URL(opened[0]) : null;
  owedCheck('nogpu', 'the Android app with no WebGPU says so and opens the show in Chrome (the site\'s own https address, the show\'s path)',
    notice && target?.protocol === 'https:' && SITE_HOSTS.includes(target.hostname) && target.pathname.startsWith(SHOW_PATH), `notice ${notice}, opened ${opened.join(', ') || 'nothing'}`, !notice);
  const remote = notice && await visible(page, 'app-no-webgpu-remote');
  if (remote) await page.getByTestId('app-no-webgpu-remote').tap();
  const toRemote = remote && await page.waitForURL(/remote=1/, { timeout: 10_000 }).then(() => true, () => false);
  owedCheck('nogpu', 'and offers the Laptop remote instead', toRemote, `remote ${remote}`, !notice);
  await ctx.close();

  const ios = await phone('ios', opener);
  await ios.page.goto(`${APP}/?debug&look=classic&dpr=0.35&play=0`, { waitUntil: 'load' });
  await ios.page.waitForTimeout(3000);
  check('the iPhone app is never told to open Chrome', !(await visible(ios.page, 'app-open-in-chrome')));
  await ios.ctx.close();
});

await browser.close();
check('no page errors', pageErrors.length === 0, pageErrors.slice(0, 3).join(' | '));
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
stopAll();
process.exit(failed.length ? 1 : 0);

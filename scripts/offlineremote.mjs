#!/usr/bin/env node
/**
 * With no show to answer, the phone remote's controls switch off, all of them (PLAN 54r-6h, 54r-6i).
 *
 *   npm run offlineremote   (builds, then about half a minute; no GPU needed)
 *   (bundled by esbuild first: the app's modules import without extensions)
 *
 * When the last show page closes, the phone's socket stays open, so the remote used to say it was
 * linked and take presses nobody heard. 54r-6h made it say Offline and greyed most of it. Six panels
 * were never handed that news: Build a look, the cut gels, the slit-scan, the video loop, the video
 * signal and the mixer, the song score on the Songs page and Logo hold beside them. A finger moves a
 * slider there, the number changes under it, and nothing on the wall does.
 *
 * A real display and three phone pages (Controls, Songs, Draw) go through the show server. The panels
 * are opened while it is linked, and every button, slider, box and menu that can be used is listed.
 * Then the display is closed and the list is read again. What only opens a panel, explains a name or
 * goes to another page may stay; anything that would change the show may not. The panels have to be
 * there still, since the rest of the page greys and stays where it was, and all of it has to come
 * back when the show does. A second display that closes while the first is up changes nothing.
 *
 * `disabled`, a `fieldset disabled` around it and `inert` all count as off: which one is the fix's
 * choice. `aria-disabled` does not, since the slider under it still moves, nor does a cover that only
 * stops a finger, since a keyboard goes under it.
 *
 * `--owed=…` prints a line that is still red without failing the run, and fails it once that line
 * passes, so it comes out with the fix.
 */
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { launchChromium, port } from './chromium.mjs';
import { pseudoIsrc } from '../src/lib/evolution.ts';
import { FOLLOW_RATE } from '../src/lib/songFollow.ts';

const IDS = ['looks', 'mixer', 'hold', 'score'];
const owed = new Set((process.argv.find((a) => a.startsWith('--owed='))?.slice(7) ?? '').split(',').filter(Boolean));
for (const id of owed) if (!IDS.includes(id)) { console.error(`--owed=${id}: not one of ${IDS.join(', ')}`); process.exit(2); }
let passed = 0, failed = 0, waiting = 0;
const check = (name, ok, detail = '') => { ok ? passed++ : failed++; console.log(`${ok ? ' ok  ' : ' FAIL'} ${name}${detail ? ` — ${detail}` : ''}`); };
/** `asBefore`: the miss is the one it is owed for, a panel on the page with live controls in it. Any other miss fails. */
const owing = (id, name, ok, detail, asBefore) => {
  if (!owed.has(id)) return check(name, ok, detail);
  if (ok) return check(name, false, `${detail}; it passes, so it is no longer owed: take "${id}" out of --owed`);
  if (!asBefore) return check(name, false, `${detail}; owed, but not the miss it is owed for`);
  waiting++; console.log(` owed ${name} — ${detail}`);
};

const PORT = port(4231, 'OFFLINEREMOTE_PORT');
const KEY = '4321';
const BASE = `http://localhost:${PORT}`;
const ARTIST = 'Offline Remote Check';
const TITLE = 'Alpha';
const SONG = {
  isrc: pseudoIsrc(ARTIST, TITLE), title: TITLE, artist: ARTIST, durationSec: 120, frameRate: FOLLOW_RATE, generatedAt: Date.now(),
  sections: [{ start: 0, end: 60, label: 'verse', energy: 0.5 }, { start: 60, end: 120, label: 'chorus', energy: 0.9 }],
  pitchCurve: new Array(Math.round(120 * FOLLOW_RATE)).fill(0), energyCurve: new Array(Math.round(120 * FOLLOW_RATE)).fill(0.5),
};
/** The song's map, stored as `musicDb.ts` stores it (version 3 is its DB_VERSION; raised there, this open fails loudly). */
const seed = (map) => new Promise((resolve, reject) => {
  const req = indexedDB.open('chromaglass-music', 3);
  req.onupgradeneeded = () => {
    for (const [name, key] of [['songMaps', 'isrc'], ['tracks', 'isrc'], ['fingerprints', 'isrc'], ['performances', 'id']]) {
      if (!req.result.objectStoreNames.contains(name)) req.result.createObjectStore(name, { keyPath: key });
    }
  };
  req.onsuccess = () => {
    const tx = req.result.transaction(['songMaps', 'fingerprints'], 'readwrite');
    tx.objectStore('songMaps').put(map);
    tx.objectStore('fingerprints').put({ isrc: map.isrc, title: map.title, artist: map.artist, hashes: [1, 2, 3] });
    tx.oncomplete = () => { req.result.close(); resolve(); };
    tx.onerror = () => reject(tx.error);
  };
  req.onerror = () => reject(req.error);
});

/**
 * Every control under `root` that a finger or a key could still use, by name, but for those that
 * change nothing on the wall: what opens a panel or explains a name (`aria-expanded` with no menu
 * behind it), the picks of what a panel shows, the page's own ways about, and Try again. `there` is
 * how many controls there are at all, on or off, so a panel taken away does not read as switched off.
 */
const read = (page, root, not = '') => page.evaluate(([root, not]) => {
  const LOCAL = /^(remote-retry|remote-pad-fullscreen|remote-pour-text-input|remote-songs-card|remote-to-|remote-nav-|remote-jump-|guests-open$|score-lane$|score-pick-|score-pin-(this|every)$|score-section-\d+$|score-open-sound$)/;
  const on = [], all = [...document.querySelectorAll(root)].flatMap((r) => [...r.querySelectorAll('button, input, select, textarea, [role="slider"], [role="switch"], [contenteditable="true"]')])
    .filter((e) => !(not && e.closest(not)));
  for (const e of all) {
    if (e.matches(':disabled') || e.closest('[inert]')) continue;
    const id = e.dataset.testid ?? '';
    if (LOCAL.test(id) || e.closest('nav') || (e.hasAttribute('aria-expanded') && !e.hasAttribute('aria-haspopup')) || (e.getAttribute('role') === 'tab')) continue;
    on.push(id || e.getAttribute('aria-label') || e.textContent.trim().slice(0, 24) || e.id || e.tagName);
  }
  return { on, there: all.length, own: [...document.querySelectorAll(root)].length };
}, [root, not]);
const until = async (get, ok, ms = 15_000) => { const t = Date.now(); let v; do { v = await get(); if (ok(v)) return v; await new Promise((r) => setTimeout(r, 150)); } while (Date.now() - t < ms); return v; };
const names = (r) => `${r.on.length} of ${r.there} can be used${r.on.length ? `: ${[...new Set(r.on)].slice(0, 6).join(', ')}${r.on.length > 6 ? '…' : ''}` : ''}`;

const LOOKS = '[data-testid="remote-sec-looks"]', MIXER = '[data-testid="remote-mixer"]', SCORE = '[data-testid="remote-score"]', HOLD = '[data-testid="remote-ink-title-hold"]';
const server = spawn(process.execPath, ['server/remote-server.js'], { env: { ...process.env, PORT: String(PORT), SHOW_KEY: KEY, OSC_PORT: '0' }, stdio: ['ignore', 'pipe', 'inherit'] });
let browser;
try {
  await new Promise((resolve, reject) => {
    server.stdout.on('data', (d) => String(d).includes('Show key') && resolve());
    server.on('exit', (c) => reject(new Error(`the show server stopped (${c})`)));
    setTimeout(() => reject(new Error('the show server did not start')), 15_000).unref();
  });
  browser = await launchChromium(chromium);
  const errors = [];
  const openDisplay = async (ctx) => {
    const page = await ctx.newPage();
    page.on('pageerror', (e) => errors.push(`display: ${e.message}`));
    await page.goto(`${BASE}/?debug&look=comet&dpr=0.35&key=${KEY}`, { waitUntil: 'networkidle' });
    await page.waitForFunction(() => typeof window.__tagSong === 'function');
    return page;
  };
  const desk = async () => {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    await ctx.addInitScript(() => { sessionStorage.setItem('chromaglass-audio-source', 'simulated'); localStorage.setItem('chromaglass-desk-mode', 'perform'); });
    return ctx;
  };
  const tag = (page) => page.evaluate(([a, t]) => window.__tagSong(a, t), [ARTIST, TITLE]);
  const phone = async (view) => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    await ctx.addInitScript((v) => localStorage.setItem('chromaglass-remote-view', v), view);
    const page = await ctx.newPage();
    page.on('pageerror', (e) => errors.push(`phone: ${e.message}`));
    await page.goto(`${BASE}/?remote=1&key=${KEY}`, { waitUntil: 'networkidle' });
    return page;
  };

  const ctxA = await desk();
  let showA = await openDisplay(ctxA);
  await showA.evaluate(seed, SONG);
  await tag(showA);
  const [controls, songs, draw] = await Promise.all([phone('controls'), phone('songs'), phone('draw')]);

  // What is folded away is opened first: a control nobody could see is no proof, and one that opens after the show has gone is the same fault.
  await controls.getByTestId('remote-sec-looks').waitFor({ timeout: 20_000 });
  await controls.getByTestId('phone-look-build-toggle').click();
  await controls.getByTestId('remote-mixer').evaluate((d) => { d.open = true; });
  for (const row of ['mark', 'film', 'back']) await controls.getByTestId(`remote-mixer-panel-${row}-open`).click();
  await songs.getByTestId('remote-score').getByTestId('score-lane').waitFor({ timeout: 20_000 });
  const everywhere = async () => ({
    build: await read(controls, '[data-testid="phone-look-build"]'), looks: await read(controls, LOOKS), mixer: await read(controls, MIXER), hold: await read(controls, HOLD),
    rest: await read(controls, 'body', `${LOOKS}, ${MIXER}, ${HOLD}`), score: await read(songs, SCORE), songsRest: await read(songs, 'body', SCORE),
    banner: await controls.getByTestId('remote-link-banner').evaluateAll((b) => b.map((e) => e.dataset.phase).join()),
    draw: await draw.locator('[data-linked]').first().getAttribute('data-linked'), picture: await draw.getByTestId('draw-picture').filter({ visible: true }).count(),
  });
  const linked = await until(everywhere, (v) => v.draw === 'true' && v.score.on.length > 3 && v.rest.on.length > 40);
  const PANELS = ['Cut Gels', 'Slit-Scan', 'Video Feedback', 'Worn Tape'];
  const slidersOf = (live) => controls.evaluate(([root, live]) => [...document.querySelectorAll(`${root} input`)].filter((e) => !live || !e.matches(':disabled')).map((e) => e.getAttribute('aria-label')), [LOOKS, live]);
  const fields = await slidersOf(true);
  check('control: with a show up, every one of the panels has controls to use', PANELS.every((n) => fields.includes(n)) && linked.build.on.length > 3 && linked.mixer.on.length > 10 && linked.hold.on.length === 1 && linked.score.on.length > 3,
    `Build a look ${linked.build.on.length}, looks ${linked.looks.on.length}, mixer ${linked.mixer.on.length}, Logo hold ${linked.hold.on.length}, score ${linked.score.on.length}`);

  await showA.close();
  await until(everywhere, (v) => v.banner === 'offline' && v.draw === 'false', 10_000);
  await new Promise((r) => setTimeout(r, 1000));
  const off = await everywhere(), still = await slidersOf(false);
  const gone = [...PANELS.filter((n) => !still.includes(n)), ...(off.build.there < linked.build.there * 0.8 ? ['Build a look'] : [])];
  check('the last one closed: Controls says Offline, and Draw is unlinked with no picture on it (54r-6h)', off.banner === 'offline' && off.draw === 'false' && off.picture === 0, `banner "${off.banner}", draw linked ${off.draw}, ${off.picture} pictures`);
  check('control: the rest of the page is switched off, and still there', off.rest.on.length === 0 && off.rest.there >= linked.rest.there * 0.8 && off.songsRest.on.length === 0 && linked.songsRest.on.length > 0 && off.songsRest.there >= linked.songsRest.there * 0.8, `Controls ${names(off.rest)}; Songs ${names(off.songsRest)}`);
  const line = (id, name, was, now, missing = []) => owing(id, name, now.on.length === 0 && now.there >= was.there * 0.8 && !missing.length, `${names(now)} (${was.on.length} of ${was.there} with a show up)${missing.length ? `; no longer there: ${missing.join(', ')}` : ''}`, now.on.length > 0 && now.there > 0);
  line('looks', 'so are Build a look, the cut gels, the slit-scan, the video loop and the video signal (54r-6i)', linked.looks, off.looks, gone);
  line('mixer', 'and the mixer (54r-6i)', linked.mixer, off.mixer);
  line('hold', 'and Logo hold (54r-6i)', linked.hold, off.hold);
  line('score', 'and the song score on the Songs page (54r-6i)', linked.score, off.score);

  showA = await openDisplay(ctxA);
  await tag(showA);
  const back = await until(everywhere, (v) => v.draw === 'true' && v.looks.on.length >= linked.looks.on.length && v.score.on.length >= linked.score.on.length && v.rest.on.length > 40, 20_000);
  check('the show comes back, and so does every one of them', !/offline/.test(back.banner) && back.draw === 'true' && back.looks.on.length === linked.looks.on.length && back.mixer.on.length === linked.mixer.on.length && back.hold.on.length === 1 && back.score.on.length === linked.score.on.length && back.rest.on.length > 40,
    `looks ${back.looks.on.length}, mixer ${back.mixer.on.length}, Logo hold ${back.hold.on.length}, score ${back.score.on.length}, the rest ${back.rest.on.length}`);
  // Last, since a page that closes may take the song it was playing off the phone with it.
  const second = await openDisplay(ctxA);
  await new Promise((r) => setTimeout(r, 1500));
  await second.close();
  await new Promise((r) => setTimeout(r, 2500));
  const one = await everywhere();
  check('one of two show pages closed: the phone is still linked and nothing on Controls is switched off', !/offline/.test(one.banner) && one.draw === 'true' && one.looks.on.length === linked.looks.on.length && one.mixer.on.length === linked.mixer.on.length && one.rest.on.length >= linked.rest.on.length - 3,
    `banner "${one.banner}", looks ${one.looks.on.length}, mixer ${one.mixer.on.length}, the rest ${one.rest.on.length} of ${linked.rest.on.length}`);
  check('no page threw', errors.length === 0, errors.slice(0, 3).join(' | ') || 'none');
} catch (e) {
  check('the run finished', false, String(e?.message ?? e).split('\n').slice(0, 4).join(' '));
} finally {
  await browser?.close().catch(() => {});
  server.removeAllListeners('exit'); server.kill();
}
console.log(`\n${failed ? `${failed} of ${passed + failed} failed` : `all ${passed} passed`}${waiting ? `, ${waiting} owed` : ''}`);
process.exit(failed ? 1 : 0);

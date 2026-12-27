#!/usr/bin/env node
/*
  A cable knocked out mid-show, and a decode that fails: what the app does about it
  (PLAN 14g, 14ad-1, 24.2; PLAN 14s). No GPU is read: the plate's pixels are not what
  these behaviours are about, so the lab runs on the app's own logic, as inputpick does.

  Why this exists. Three behaviours were shipped for the rehearsal show with no check
  behind them (docs/plan/needs/14g-check.md, now deleted with this file's landing):

    1. The audio cable. A USB interface knocked out of the laptop ends the microphone's
       track and drops the device from the list; the show used to sit silent, and look
       fine, until someone noticed the plate had stopped breathing. Now the source falls
       to none, a loud warning says so (the desk's chip and the Sound panel's note, the
       phone's chip and its Sound sheet's note), the dropped input's id is remembered,
       and when the device returns (`devicechange`) it is opened again by that id and the
       warning clears. Picking a different source by hand clears the warning for good: a
       device coming back later must not steal the sound from the source the operator chose.
       An interface can also be missing before the app has opened (PLAN 14g-1): the Mac app
       brings back the microphone it closed on, and with that input not plugged in it says
       so by name and waits for it. And it can come back under another id, which is what macOS
       gives an interface with no serial number in a different USB port: it is known by its
       name then, unless the one of that name was there all along (two of one model).
    2. The projector's HDMI. A cable knocked out takes the second screen away and the
       browser moves the projector window onto the laptop's own screen; when the cable
       comes back nothing put it on the projector again. Now the screen list is watched
       (`screenschange`) and a live window is moved back, and sized to fill the projector's
       available area. With the second screen gone it is left alone: there is nowhere
       better to put it.
    3. A failed decode. `songMap.ts` makes an AudioContext to decode a recording, and a
       recording the browser cannot decode used to leave the context open: the browser
       allows a handful, so a few bad recordings in a night and no audio could start at all.
       The close now runs in a `finally`.

  How each is knocked, and why that is the real thing.

    - The cable. Chromium's fake devices are real MediaStreamTracks; nothing in them can
      be unplugged. What a real unplug does to the page is three events: the track is
      stopped by the system and fires `ended`, `enumerateDevices` stops listing the device,
      and `devicechange` fires on `navigator.mediaDevices`. The harness does exactly those
      three: `track.stop()` and an `ended` event on it (`__knock`), a filter on `enumerateDevices`
      (`__knock` too), and a `devicechange` event (sent by `__announce` and `__putBack`, so
      the lines that need it send it). The app's code is not touched, and `getUserMedia` is wrapped
      only to write down every ask and every stream, as inputpick does; for the missing
      interface it also refuses an id that is out, with the browser's own OverconstrainedError.
    - The relaunch. The Mac app quit and opened again is stood in for by a new page in one
      browser context: the storage is kept, and so must be the ids the browser gives the inputs, since the kept
      id is what the app asks for. Which build of Chromium runs decides that. Full Chromium
      gives an origin the same ids on every load; the headless shell, which is what Playwright
      launches for a plain headless run, makes new ones on every load, so there the interface
      the app was closed on no longer exists by the time it is "reopened". Seven lines of 37
      were red on GitHub for that and no fault of the app's, while a cloud session, where
      scripts/chromium.mjs finds the full build by its path, read 37 of 37. So this check asks
      for the full build by name, and a line of its own reads the ids again after the first
      page has closed. What WebKit gives the Mac app after a real quit is not read here: that
      takes the hardware (docs/plan/needs/14g-1-interface-mac.md, reading 2).
    - The projector. `window.open` returns a stand-in window that writes down `moveTo` and
      `resizeTo`, and `getScreenDetails` an event target holding the screens, which the
      harness edits and fires `screenschange` on. The window is opened the operator's way,
      the palette's Send the show to a window. A real popup would do nothing visible to
      read in a headless browser (a window cannot be moved there), and the app's only act
      is the call, so the call is what is read.
    - The decode. `songMap.ts` is bundled for Node and run with a stand-in AudioContext
      that counts `close()`; a recording that cannot decode must give null and one close.
      A copy with the `finally`'s close taken out must count none: that is the control that
      shows the count is what is being read.

  Controls, so no line passes on a flat wire: in the cable part the device is first
  announced back while it is still gone (no reopen: the event alone must not do it), and
  the reopen on return is the same event with the device present, so a reopen that never
  happens would show; in the projector part the same `screenschange` that moves the window
  back is fired with the second screen gone (no move) and with the window closed (no
  move); in the decode part the source with the close removed is red. For the relaunch, run it
  with PW_CHROMIUM set to the headless shell: the line on the ids must go red, 0 of 2.

  Run: `npm run knocked` (builds dist/ unless CI has, then serves it). About 2 minutes.
*/
import { chromium } from 'playwright';
import { spawn, spawnSync } from 'node:child_process';
import { launchChromium, port } from './chromium.mjs';

const PORT = port(4195, 'KNOCKED_PORT');
const URL = `http://localhost:${PORT}/?debug&gpu=mid&tier=local&look=classic`;
const results = [];
const check = (name, ok, detail = '') => {
  results.push({ name, ok: !!ok });
  console.log(`${ok ? ' ok ' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
};

// ── 3. songMap.ts: a failed decode still closes its context ───────────────
//
// Bundled with esbuild the way scripts/analyzer.mjs bundles the analyser, and loaded
// from a data URL so nothing is written. `patch` edits the source on its way in, which
// is how the control takes the close out.
async function decodeRun(patch, { rejectClose = false, decodes = false } = {}) {
  const { build } = await import('esbuild');
  const out = await build({
    entryPoints: ['src/lib/songMap.ts'], bundle: true, write: false, platform: 'node', format: 'esm', logLevel: 'silent',
    plugins: [{
      name: 'patch',
      setup(b) {
        b.onLoad({ filter: /songMap\.ts$/ }, async (args) => {
          const { readFile } = await import('node:fs/promises');
          const text = await readFile(args.path, 'utf8');
          return { contents: patch ? patch(text) : text, loader: 'ts' };
        });
      },
    }],
  });
  const code = out.outputFiles[0].text;
  const mod = await import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`);
  const counts = { made: 0, closed: 0 };
  const g = globalThis;
  const keep = { AudioContext: g.AudioContext, OfflineAudioContext: g.OfflineAudioContext, warn: console.warn };
  g.AudioContext = class {
    constructor() { counts.made += 1; }
    async decodeAudioData() { if (!decodes) throw new Error('EncodingError: the audio cannot be decoded'); return { duration: 1, length: 1, getChannelData: () => new Float32Array(1) }; }
    async close() { counts.closed += 1; if (rejectClose) throw new Error('InvalidStateError: already closed'); }
  };
  // Past the decode: the offline render is not what is asked, so it fails at once.
  g.OfflineAudioContext = class { constructor() { throw new Error('no offline render here'); } };
  console.warn = () => {};
  let result;
  let thrown = null;
  try { result = await mod.generateSongMap('XX0000000001', new Blob([new Uint8Array(64)])); } catch (e) { thrown = String(e); }
  finally { g.AudioContext = keep.AudioContext; g.OfflineAudioContext = keep.OfflineAudioContext; console.warn = keep.warn; }
  return { result, thrown, ...counts };
}

try {
  const bad = await decodeRun(null);
  check('songMap: a recording that cannot be decoded gives no map, and its context is closed once',
    bad.result === null && bad.thrown === null && bad.made === 1 && bad.closed === 1,
    `result ${bad.result === null ? 'null' : typeof bad.result}${bad.thrown ? `, threw ${bad.thrown}` : ''}; ${bad.made} context made, closed ${bad.closed}`);
  const good = await decodeRun(null, { decodes: true });
  check('songMap: a recording that does decode closes its probe context once too, before anything else is done with it',
    good.made === 1 && good.closed === 1 && good.thrown === null, `${good.made} made, closed ${good.closed}`);
  const stuck = await decodeRun(null, { rejectClose: true });
  check('songMap: a close that is refused (the context already gone) is not an error the map is lost to',
    stuck.result === null && stuck.thrown === null && stuck.closed === 1, `result ${stuck.result === null ? 'null' : typeof stuck.result}${stuck.thrown ? `, threw ${stuck.thrown}` : ''}, closed ${stuck.closed}`);
  const strip = (t) => t.replace(/await probeCtx\.close\(\)\.catch\(\(\) => \{\}\);/, '/* control: the close is gone */');
  const src = (await import('node:fs')).readFileSync('src/lib/songMap.ts', 'utf8');
  check('songMap control: the source this edits still has the close to take out', strip(src) !== src, strip(src) === src ? 'pattern not found: the control would test nothing' : '');
  const open = await decodeRun(strip);
  check('songMap control: the same decode with the close taken out leaves the context open (count 0), so the count is what is read',
    open.made === 1 && open.closed === 0, `${open.made} made, closed ${open.closed}`);
} catch (err) {
  check('the songMap part completed', false, String(err).split('\n').slice(0, 3).join(' | '));
}

// On CI an earlier step has built dist/; anywhere else build it, so a stale
// build is never what is measured.
if (!process.env.CI) {
  const b = spawnSync('npm', ['run', 'build'], { stdio: ['ignore', 'ignore', 'inherit'] });
  if (b.status !== 0) { check('the site builds', false, `exit ${b.status}`); process.exit(1); }
}

const notes = [];
const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--port', String(PORT), '--strictPort'],
  { stdio: ['ignore', 'pipe', 'pipe'], detached: true });
const stop = () => { try { process.kill(-server.pid, 'SIGKILL'); } catch { /* gone */ } };
process.on('exit', stop);
await new Promise((resolve, reject) => {
  const bail = setTimeout(() => reject(new Error('preview server did not start')), 30_000);
  server.stdout.on('data', (d) => { if (String(d).includes('localhost')) { clearTimeout(bail); resolve(); } });
  server.stderr.on('data', (d) => { notes.push(String(d).trim()); });
  server.on('exit', (c) => { clearTimeout(bail); reject(new Error(`preview exited ${c}: ${notes.join(' ').slice(0, 200)}`)); });
});

/**
 * In every page: the cable that can be knocked. `__gone` holds the ids `enumerateDevices`
 * no longer lists ('*' for every audio input), `__asks` every `getUserMedia` ask and
 * `__streams` every stream it answered with.
 */
const knockable = () => {
  sessionStorage.setItem('chromaglass-audio-source', 'microphone');
  localStorage.setItem('chromaglass-desk-mode', 'perform');
  window.__gone = new Set();
  window.__asks = [];
  window.__streams = [];
  // Ids an input is listed under in place of its own (an interface moved to another port), and the way back for an ask.
  window.__moved = {};
  // Inputs that are listed but will not open, as one another app holds.
  window.__held = new Set();
  // Before any input has been opened WebKit lists each with no id and no name; `__blank` does the same.
  window.__blank = false;
  const md = navigator.mediaDevices;
  const gum = md.getUserMedia.bind(md);
  md.getUserMedia = async (c) => {
    const audio = c && typeof c.audio === 'object' ? c.audio : null;
    const id = audio?.deviceId?.exact ?? audio?.deviceId ?? null;
    window.__asks.push({ deviceId: id });
    const real = Object.keys(window.__moved).find((k) => window.__moved[k] === id);
    if (window.__refuse && (window.__gone.has(id) || window.__moved[id])) throw new OverconstrainedError('deviceId', 'no such input');
    if (window.__held.has(id)) throw new DOMException('in use', 'NotReadableError');
    const s = await gum(real ? { audio: { deviceId: { exact: real } } } : c);
    window.__streams.push(s);
    return s;
  };
  const list = md.enumerateDevices.bind(md);
  md.enumerateDevices = async () => (await list())
    .filter((d) => !(d.kind === 'audioinput' && (window.__gone.has('*') || window.__gone.has(d.deviceId))))
    .map((d) => (d.kind !== 'audioinput' ? d
      : window.__blank ? { kind: d.kind, deviceId: '', label: '', groupId: '' }
        : { kind: d.kind, deviceId: window.__moved[d.deviceId] ?? d.deviceId, label: window.__name?.[d.deviceId] ?? d.label, groupId: d.groupId }));
  // What a knocked cable does to the page, in the order it does it.
  window.__knock = (id) => {
    window.__gone.add(id || '*');
    for (const s of window.__streams) {
      for (const t of s.getAudioTracks()) {
        if (t.readyState !== 'live') continue;
        if (id && t.getSettings().deviceId !== id) continue;
        t.stop();
        t.dispatchEvent(new Event('ended'));
      }
    }
  };
  window.__putBack = (id) => { window.__gone.delete(id || '*'); md.dispatchEvent(new Event('devicechange')); };
  window.__announce = () => md.dispatchEvent(new Event('devicechange'));
};

const mediaOf = (page) => () => page.evaluate(() => ({
  asks: window.__asks.map((a) => a.deviceId),
  live: window.__streams.flatMap((s) => s.getAudioTracks()).filter((t) => t.readyState === 'live').map((t) => t.getSettings().deviceId ?? '?'),
}));
const seen = (page, id) => page.locator(`[data-testid="${id}"]`).count();

// The full build, not the headless shell: a relaunch has to find the inputs under the ids it
// left them with ("The relaunch", at the top). `npx playwright install chromium` fetches both,
// and scripts/webgpu-smoke.mjs asks for the same one.
const browser = await launchChromium(chromium, { channel: 'chromium' });
try {
  // ── 1a. The desk ───────────────────────────────────────────────────────
  {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, permissions: ['microphone'] });
    const page = await context.newPage();
    page.setDefaultTimeout(30_000);
    page.on('pageerror', (e) => console.log('  [pageerror]', e.message.slice(0, 200)));
    await page.addInitScript(knockable);
    await page.goto(URL, { waitUntil: 'load' });
    await page.waitForFunction(() => window.__streams.length > 0, null, { timeout: 60_000 }).catch(() => {});
    const media = mediaOf(page);
    const inputs = await page.evaluate(async () => (await navigator.mediaDevices.enumerateDevices())
      .filter((d) => d.kind === 'audioinput' && d.deviceId && d.deviceId !== 'default' && d.deviceId !== 'communications')
      .map((d) => ({ id: d.deviceId, label: d.label })));
    check('desk: the fake devices offer a named input to knock out', inputs.length >= 1, inputs.map((d) => d.label || d.id.slice(0, 8)).join(', ') || 'none');
    if (inputs.length < 1) throw new Error('no input to knock');
    const one = inputs[0];
    const dotText = () => page.evaluate(() => (document.querySelector('[data-testid="dot-sound"]')?.textContent || '').replace(/\s+/g, ' ').trim());

    // The input is picked by hand, so the id it is reopened by is one the operator chose.
    await page.click('[data-testid="dot-sound"]');
    const picker = page.locator('[data-testid="audio-input"]');
    await picker.waitFor({ state: 'visible' });
    await page.waitForFunction((id) => [...document.querySelectorAll('[data-testid="audio-input"] option')].some((o) => o.value === id), one.id, { timeout: 10_000 });
    await picker.selectOption(one.id);
    await page.waitForTimeout(1500);
    const open = await media();
    check('desk: the microphone is open on the input picked, and no warning is up', open.live.length === 1 && open.live[0] === one.id && (await seen(page, 'input-lost-chip')) === 0,
      `${open.live.length} live (${open.live[0]?.slice(0, 8) ?? 'none'}), chip ${await seen(page, 'input-lost-chip')}`);

    const asksBefore = (await media()).asks.length;
    await page.evaluate((id) => window.__knock(id), one.id);
    await page.waitForSelector('[data-testid="input-lost-chip"]', { timeout: 10_000 }).catch(() => {});
    const lostDot = await dotText();
    check('desk, cable knocked: the header says "Input lost", where it used to say nothing', (await seen(page, 'input-lost-chip')) === 1 && /Input lost/.test(lostDot), `chip ${await seen(page, 'input-lost-chip')}, dot "${lostDot}"`);
    if (!(await page.locator('[data-testid="sound-input-lost"]').isVisible().catch(() => false))) await page.click('[data-testid="dot-sound"]');
    await page.locator('[data-testid="sound-input-lost"]').waitFor({ state: 'visible', timeout: 10_000 }).catch(() => {});
    const note = await page.locator('[data-testid="sound-input-lost"]').first().innerText().catch(() => '');
    // The words fall back to "Audio input" when the device has no label, so the name is asked for only when the
    // fake device has one (it does: the line above printed it), and a nameless one would fail the first check.
    check('desk, cable knocked: the Sound panel carries the note, and it names what was lost', !!one.label.trim() && note.includes(one.label.trim()), `"${note.replace(/\s+/g, ' ').trim().slice(0, 140)}"`);
    const dropped = await media();
    check('desk, cable knocked: the show asked for nothing in the meantime (the harness stopped the track itself, so "no microphone open" is the knock, not the app)', dropped.live.length === 0 && dropped.asks.length === asksBefore,
      `${dropped.live.length} live, ${dropped.asks.length - asksBefore} new asks`);

    // Control: the event alone, with the device still gone, reopens nothing.
    await page.evaluate(() => window.__announce());
    await page.waitForTimeout(1200);
    const still = await media();
    check('desk control: `devicechange` with the cable still out reopens nothing and the warning stays', still.asks.length === asksBefore && still.live.length === 0 && (await seen(page, 'input-lost-chip')) === 1,
      `${still.asks.length - asksBefore} new asks, ${still.live.length} live, chip ${await seen(page, 'input-lost-chip')}`);

    await page.evaluate((id) => window.__putBack(id), one.id);
    await page.waitForFunction(() => document.querySelector('[data-testid="input-lost-chip"]') === null, null, { timeout: 15_000 }).catch(() => {});
    await page.waitForTimeout(800);
    const back = await media();
    const newAsks = back.asks.slice(asksBefore);
    check('desk, cable back: the input is opened again by its id, once', newAsks.length === 1 && newAsks.every((id) => id === one.id) && back.live.length === 1 && back.live[0] === one.id,
      `new asks ${newAsks.map((id) => (id ? id.slice(0, 8) : 'no id')).join(', ') || 'none'}; ${back.live.length} live`);
    const backDot = await dotText();
    check('desk, cable back: the warning is gone from the header and the Sound panel, and the header hears the microphone again',
      (await seen(page, 'input-lost-chip')) === 0 && (await seen(page, 'sound-input-lost')) === 0 && /Sound: Input/.test(backDot), `chip ${await seen(page, 'input-lost-chip')}, note ${await seen(page, 'sound-input-lost')}, dot "${backDot}"`);

    // Knocked again; this time a hand picks another source before the cable is back.
    const asksAgain = (await media()).asks.length;
    await page.evaluate((id) => window.__knock(id), one.id);
    await page.waitForSelector('[data-testid="input-lost-chip"]', { timeout: 10_000 }).catch(() => {});
    check('desk, knocked a second time: the warning comes up again', (await seen(page, 'input-lost-chip')) === 1);
    if (!(await page.locator('[data-testid="sound-source-simulated"]').isVisible().catch(() => false))) await page.click('[data-testid="dot-sound"]');
    await page.click('[data-testid="sound-source-simulated"]');
    await page.waitForTimeout(1200);
    check('desk, another source picked by hand: the warning clears', (await seen(page, 'input-lost-chip')) === 0 && (await seen(page, 'sound-input-lost')) === 0,
      `chip ${await seen(page, 'input-lost-chip')}, note ${await seen(page, 'sound-input-lost')}, dot "${await dotText()}"`);
    await page.evaluate((id) => window.__putBack(id), one.id);
    await page.waitForTimeout(1500);
    const kept = await media();
    check('desk, the cable back after that pick: the microphone is NOT taken up again, the operator chose the band', kept.asks.length === asksAgain && kept.live.length === 0 && (await seen(page, 'input-lost-chip')) === 0,
      `${kept.asks.length - asksAgain} new asks, ${kept.live.length} live`);
    await context.close();
  }

  // ── 1b. The phone ──────────────────────────────────────────────────────
  {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2, permissions: ['microphone'] });
    const page = await context.newPage();
    page.setDefaultTimeout(30_000);
    page.on('pageerror', (e) => console.log('  [pageerror]', e.message.slice(0, 200)));
    await page.addInitScript(knockable);
    await page.goto(`${URL}&play=0`, { waitUntil: 'load' });
    await page.waitForFunction(() => window.__streams.length > 0, null, { timeout: 60_000 }).catch(() => {});
    await page.waitForTimeout(1500);
    const media = mediaOf(page);
    const open = await media();
    check('phone: the microphone is open on load, and no warning is up', open.live.length === 1 && (await seen(page, 'phone-input-lost-chip')) === 0, `${open.live.length} live, chip ${await seen(page, 'phone-input-lost-chip')}`);
    const asksBefore = open.asks.length;
    await page.evaluate(() => window.__knock(''));
    await page.waitForSelector('[data-testid="phone-input-lost-chip"]', { timeout: 10_000 }).catch(() => {});
    check('phone, cable knocked: the stage carries the "Input lost" chip', (await seen(page, 'phone-input-lost-chip')) === 1, `chip ${await seen(page, 'phone-input-lost-chip')}`);
    await page.locator('[data-testid="phone-input-lost-chip"]').tap().catch(() => {});
    await page.locator('[data-testid="phone-sound-input-lost"]').waitFor({ state: 'attached', timeout: 10_000 }).catch(() => {});
    const note = await page.locator('[data-testid="phone-sound-input-lost"]').first().innerText().catch(() => '');
    check('phone, the chip opens the Sound sheet, which carries the note', /Input lost: .+ disconnected/.test(note.replace(/\s+/g, ' ')), `"${note.replace(/\s+/g, ' ').trim().slice(0, 140)}"`);
    await page.evaluate(() => window.__announce());
    await page.waitForTimeout(1200);
    const still = await media();
    check('phone control: `devicechange` with the cable still out reopens nothing', still.asks.length === asksBefore && still.live.length === 0 && (await seen(page, 'phone-sound-input-lost')) === 1,
      `${still.asks.length - asksBefore} new asks, ${still.live.length} live`);
    await page.evaluate(() => window.__putBack(''));
    await page.waitForFunction(() => document.querySelector('[data-testid="phone-sound-input-lost"]') === null, null, { timeout: 15_000 }).catch(() => {});
    await page.waitForTimeout(800);
    const back = await media();
    check('phone, cable back: the microphone is opened again and both warnings are gone', back.asks.length > asksBefore && back.live.length === 1
      && (await seen(page, 'phone-input-lost-chip')) === 0 && (await seen(page, 'phone-sound-input-lost')) === 0,
      `${back.asks.length - asksBefore} new asks, ${back.live.length} live, chip ${await seen(page, 'phone-input-lost-chip')}, note ${await seen(page, 'phone-sound-input-lost')}`);
    await context.close();
  }

  // ── 1c. The interface that is not there when the app opens, and the one that comes back as another ──
  {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, permissions: ['microphone'] });
    const launch = async (init, arg) => {
      const page = await context.newPage();
      page.setDefaultTimeout(30_000);
      page.on('pageerror', (e) => console.log('  [pageerror]', e.message.slice(0, 200)));
      // The Mac app is this page with its bridge, as opensource.mjs stands it in; a new page is a relaunch.
      await page.addInitScript(() => { window.__CHROMAGLASS_NATIVE__ = { shell: 'desktop', platform: 'darwin', onSystemAudioPcm: () => () => {} }; });
      await page.addInitScript(knockable);
      await page.addInitScript(() => { sessionStorage.removeItem('chromaglass-audio-source'); window.__refuse = true; });
      if (init) await page.addInitScript(init, arg);
      await page.goto(URL, { waitUntil: 'load' });
      await page.waitForSelector('[data-testid="dot-sound"]', { timeout: 60_000 });
      return page;
    };
    const chip = async (page) => ((await seen(page, 'input-lost-chip')) ? (await page.locator('[data-testid="input-lost-chip"]').first().getAttribute('title')) || 'up' : '');
    const lostNote = async (page) => {
      if (!(await page.locator('[data-testid="sound-input-lost"]').first().isVisible().catch(() => false))) await page.click('[data-testid="dot-sound"]');
      await page.locator('[data-testid="sound-input-lost"]').first().waitFor({ state: 'visible', timeout: 5000 }).catch(() => {});
      return (await page.locator('[data-testid="sound-input-lost"]').first().innerText({ timeout: 1000 }).catch(() => '')).replace(/\s+/g, ' ').trim();
    };

    /** The interface as the one kept for the next launch, after a line that changed it. */
    const keepUsb = (page) => page.evaluate((mic) => {
      localStorage.setItem('chromaglass-audio-input', mic.id);
      localStorage.setItem('chromaglass-mac-microphone', JSON.stringify(mic));
    }, { id: usb.id, name: usb.label });

    // The app is used once with an interface, and quit.
    const first = await launch();
    await first.click('[data-testid="dot-sound"]');
    await first.click('[data-testid="sound-source-microphone"]');
    const picker = first.locator('[data-testid="audio-input"]');
    await picker.waitFor({ state: 'visible' });
    await first.waitForFunction(() => document.querySelectorAll('[data-testid="audio-input"] option').length > 2, null, { timeout: 10_000 });
    const [usb, other] = await first.evaluate(async () => (await navigator.mediaDevices.enumerateDevices())
      .filter((d) => d.kind === 'audioinput' && d.deviceId && d.deviceId !== 'default' && d.deviceId !== 'communications').map((d) => ({ id: d.deviceId, label: d.label })));
    await picker.selectOption(usb.id);
    await first.waitForTimeout(1200);
    await first.close();

    // What every line below stands on: the next page is given the same inputs under the same ids.
    // Read on a file of the same origin, so the app is not opened an extra time to ask.
    const next = await context.newPage();
    await next.goto(`http://localhost:${PORT}/favicon.svg`);
    const kept = await next.evaluate(async () => (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'audioinput').map((d) => d.deviceId));
    await next.close();
    check('a relaunch is given the inputs under the ids they had before it', [usb, other].every((d) => d && kept.includes(d.id)),
      `${[usb, other].filter((d) => d && kept.includes(d.id)).length} of 2 ids still listed`);

    // Reopened with the cable out, the list blank as WebKit's is before a first capture.
    const cold = await launch((id) => { window.__gone.add(id); window.__blank = true; }, usb.id);
    await cold.waitForFunction(() => window.__asks.length > 0, null, { timeout: 10_000 }).catch(() => {});
    // Two of the app's looks round, three seconds apart: over one, a default opened at every look reads as opened once.
    await cold.waitForTimeout(7500);
    const waiting = await mediaOf(cold)();
    const coldNote = await lostNote(cold);
    check('Mac app opened with its interface unplugged: it says which input is missing, by name, where it used to open on Off and say nothing',
      waiting.live.length === 0 && !!usb.label && coldNote.includes(usb.label), `chip ${(await chip(cold)) ? 'up' : 'none'}, note "${coldNote.slice(0, 120)}"`);
    // Until 14g-1b every ask had to be for the interface. WebKit names no input until one has opened,
    // so an interface moved to another socket could never be told from one left at home; the app may
    // now open the default input (an ask with no id) once in a loss to read the names, which the owner
    // allowed 2026-12-26. A second one, or any other input by its id, still fails, as does an app that
    // asks for nothing at all, which this line used to pass (14g-1e). That the default is stopped at
    // once is the line above: nothing is live.
    const unlocks = waiting.asks.filter((id) => id === null).length;
    const strays = waiting.asks.filter((id) => id !== null && id !== usb.id).length;
    check('and it asks for no other input in the meantime, but for the default opened once at most to learn the names', waiting.asks.includes(usb.id) && unlocks <= 1 && strays === 0,
      `${waiting.asks.length} asks, ${unlocks} for the default, ${strays} for another`);
    // Plugged in, and no event sent: WebKit does not promise one to a page that has opened nothing.
    await cold.evaluate((id) => { window.__gone.delete(id); }, usb.id);
    await cold.waitForFunction(() => window.__streams.some((s) => s.getAudioTracks().some((t) => t.readyState === 'live')) && !document.querySelector('[data-testid="input-lost-chip"]'), null, { timeout: 12_000 }).catch(() => {});
    await cold.waitForTimeout(800);
    const heard = await mediaOf(cold)();
    check('plugged in afterwards: that input is opened and the warning clears, with no event to go by', heard.live.length === 1 && heard.live[0] === usb.id && (await chip(cold)) === '',
      `${heard.live.length} live${heard.live[0] === usb.id ? ', the right one' : ''}, chip ${(await chip(cold)) ? 'up' : 'none'}`);
    await cold.close();

    // The same launch, and the interface left at home: another input is chosen from the desk.
    const without = await launch((id) => { window.__gone.add(id); }, usb.id);
    await without.waitForSelector('[data-testid="input-lost-chip"]', { timeout: 10_000 }).catch(() => {});
    await lostNote(without);
    const way = without.locator('[data-testid="audio-input"]').first();
    const wayShown = await way.isVisible().catch(() => false);
    const reads = wayShown ? await way.evaluate((s) => s.selectedOptions[0]?.text ?? '') : '';
    if (wayShown) await way.selectOption(other.id).catch(() => {});
    await without.waitForTimeout(1500);
    const chose = await mediaOf(without)();
    check('with the interface missing, another input can be chosen from the desk and is heard', chose.live.length === 1 && chose.live[0] === other.id && (await chip(without)) === '',
      `picker ${wayShown ? `drawn, reads "${reads}"` : 'not drawn'}; ${chose.live.length} live${chose.live[0] === other.id ? ', the one chosen' : ''}`);
    check('and the picker reads the missing one by its name, not Default input', !!usb.label && reads.includes(usb.label), `"${reads}"`);
    await keepUsb(without);
    await without.close();

    // Listed, but it will not open (another app has it): the warning stays up while the app keeps trying.
    const held = await launch((id) => { window.__gone.add(id); }, usb.id);
    await held.waitForSelector('[data-testid="input-lost-chip"]', { timeout: 10_000 }).catch(() => {});
    await held.evaluate((id) => {
      window.__held.add(id); window.__gone.delete(id);
      window.__blinks = 0;
      new MutationObserver(() => { if (!document.querySelector('[data-testid="input-lost-chip"]')) window.__blinks++; }).observe(document.body, { childList: true, subtree: true });
    }, usb.id);
    const heldAsks = (await mediaOf(held)()).asks.length;
    await held.waitForTimeout(7500);
    const tries = (await mediaOf(held)()).asks.length - heldAsks;
    const blinks = await held.evaluate(() => window.__blinks);
    check('an interface that is back but will not open yet: tried again, with the warning steady', tries >= 2 && blinks === 0 && (await chip(held)) !== '', `${tries} tries in 7.5 s, the warning gone ${blinks} times`);
    await held.evaluate((id) => window.__held.delete(id), usb.id);
    await held.waitForFunction(() => !document.querySelector('[data-testid="input-lost-chip"]'), null, { timeout: 8000 }).catch(() => {});
    await held.waitForTimeout(500);
    const let_go = await mediaOf(held)();
    check('and it is heard once it does open', let_go.live.length === 1 && let_go.live[0] === usb.id, `${let_go.live.length} live`);
    await held.close();

    // Knocked out, and put back in another port: the same name under a new id.
    const moved = await launch();
    await moved.waitForFunction(() => window.__streams.length > 0, null, { timeout: 10_000 }).catch(() => {});
    await moved.waitForTimeout(1200);
    await moved.evaluate((id) => window.__knock(id), usb.id);
    await moved.waitForSelector('[data-testid="input-lost-chip"]', { timeout: 10_000 }).catch(() => {});
    const beforeMove = (await mediaOf(moved)()).asks.length;
    await moved.evaluate((id) => { window.__moved[id] = 'another-port'; window.__putBack(id); }, usb.id);
    await moved.waitForFunction(() => !document.querySelector('[data-testid="input-lost-chip"]'), null, { timeout: 8000 }).catch(() => {});
    await moved.waitForTimeout(800);
    const after = await mediaOf(moved)();
    check('an interface put back in another USB port, so under a new id: known by its name and opened again', after.asks.at(-1) === 'another-port' && after.asks.length === beforeMove + 1 && after.live.length === 1 && (await chip(moved)) === '',
      `${after.asks.length - beforeMove} new asks, last for ${after.asks.at(-1) === 'another-port' ? 'the new id' : 'the old id'}; ${after.live.length} live, chip ${(await chip(moved)) ? 'up' : 'none'}`);
    const keptId = await moved.evaluate(() => localStorage.getItem('chromaglass-audio-input'));
    check('and the new id is the one kept for the next launch', keptId === 'another-port', keptId === usb.id ? 'the old id is still kept' : String(keptId));
    await keepUsb(moved);
    await moved.close();

    // Two of one model: the one still plugged in must not be taken for the one pulled out.
    const twins = await launch(([a, b, name]) => { window.__name = { [a]: name, [b]: name }; }, [usb.id, other.id, usb.label]);
    await twins.waitForFunction(() => window.__streams.length > 0, null, { timeout: 10_000 }).catch(() => {});
    await twins.waitForTimeout(1200);
    const beforeTwin = (await mediaOf(twins)()).asks.length;
    await twins.evaluate((id) => window.__knock(id), usb.id);
    await twins.evaluate(() => window.__announce());
    await twins.waitForTimeout(4000);
    const twin = await mediaOf(twins)();
    check('control: a second interface of the same name, plugged in all along, is not opened in its place', beforeTwin === 1 && twin.asks.length === beforeTwin && twin.live.length === 0 && (await chip(twins)) !== '',
      `${twin.asks.length - beforeTwin} new asks, ${twin.live.length} live, chip ${(await chip(twins)) ? 'up' : 'none'}`);
    await twins.close();

    // The same pair, and the kept one already out when the app opens.
    const twinCold = await launch(([a, b, name]) => { window.__name = { [a]: name, [b]: name }; window.__gone.add(a); }, [usb.id, other.id, usb.label]);
    await twinCold.waitForSelector('[data-testid="input-lost-chip"]', { timeout: 10_000 }).catch(() => {});
    await twinCold.evaluate(() => window.__announce());
    await twinCold.waitForTimeout(4000);
    const twinLate = await mediaOf(twinCold)();
    const twinKept = await twinCold.evaluate(() => localStorage.getItem('chromaglass-audio-input'));
    check('control: the same when the app opens with one of the pair missing', twinLate.asks.length > 0 && twinLate.live.length === 0 && twinLate.asks.every((id) => id === usb.id) && twinKept === usb.id && (await chip(twinCold)) !== '',
      `${twinLate.live.length} live, ${twinLate.asks.filter((id) => id !== usb.id).length} asks for the other, the choice ${twinKept === usb.id ? 'kept' : 'overwritten'}`);
    await context.close();
  }

  // ── 2. The projector's HDMI ────────────────────────────────────────────
  {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();
    page.setDefaultTimeout(30_000);
    page.on('pageerror', (e) => console.log('  [pageerror]', e.message.slice(0, 200)));
    await page.addInitScript(() => {
      localStorage.setItem('chromaglass-desk-mode', 'perform');
      const here = { label: 'Built-in display', left: 0, top: 0, availLeft: 0, availTop: 25, availWidth: 1440, availHeight: 875, isInternal: true };
      const wall = { label: 'Projector', left: 1440, top: 0, availLeft: 1440, availTop: 0, availWidth: 1920, availHeight: 1080, isInternal: false };
      const details = new EventTarget();
      details.screens = [here, wall];
      details.currentScreen = here;
      window.__details = details;
      window.__wall = wall;
      window.getScreenDetails = async () => details;
      window.__calls = [];
      window.__opened = null;
      window.open = () => {
        const w = {
          closed: false,
          moveTo: (x, y) => window.__calls.push(['moveTo', x, y]),
          resizeTo: (width, height) => window.__calls.push(['resizeTo', width, height]),
          focus: () => {}, close() { this.closed = true; }, postMessage: () => {},
          addEventListener: () => {}, removeEventListener: () => {},
        };
        window.__opened = w;
        return w;
      };
    });
    await page.goto(URL, { waitUntil: 'load' });
    await page.waitForSelector('[data-testid="dot-sound"]', { timeout: 60_000 });
    // The operator's way: the palette's Send the show to a window.
    await page.keyboard.press('Control+k');
    await page.waitForSelector('[data-testid="palette-input"]', { timeout: 10_000 });
    await page.evaluate(() => {
      const input = document.querySelector('[data-testid="palette-input"]');
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, 'send the show');
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.focus();
    });
    await page.waitForSelector('[data-testid="palette-row-open-wall"]', { timeout: 10_000 });
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => window.__opened !== null && window.__calls.length >= 2, null, { timeout: 10_000 }).catch(() => {});
    const calls = () => page.evaluate(() => window.__calls.slice());
    const first = await calls();
    check('projector: the window opens on the projector, at its full available area', JSON.stringify(first) === JSON.stringify([['moveTo', 1440, 0], ['resizeTo', 1920, 1080]]), JSON.stringify(first));

    // The cable is knocked out: the second screen goes. The app must not drag the window about.
    await page.evaluate(() => { window.__calls.length = 0; window.__details.screens = [window.__details.currentScreen]; window.__details.dispatchEvent(new Event('screenschange')); });
    await page.waitForTimeout(800);
    const gone = await calls();
    check('projector control: `screenschange` with the second screen gone moves nothing', gone.length === 0, JSON.stringify(gone));

    // And back: onto the projector, at its size.
    await page.evaluate(() => { window.__details.screens = [window.__details.currentScreen, window.__wall]; window.__details.dispatchEvent(new Event('screenschange')); });
    await page.waitForFunction(() => window.__calls.length >= 2, null, { timeout: 5000 }).catch(() => {});
    const back = await calls();
    check('projector, cable back: the window is moved onto the projector and sized to its available area, once',
      JSON.stringify(back) === JSON.stringify([['moveTo', 1440, 0], ['resizeTo', 1920, 1080]]), JSON.stringify(back));

    // The projector comes back as a different mode on a different place: the window follows what is there now.
    await page.evaluate(() => {
      window.__calls.length = 0;
      const wall = { label: 'Projector', left: 1440, top: 0, availLeft: 1440, availTop: 0, availWidth: 3840, availHeight: 2160, isInternal: false };
      window.__details.screens = [window.__details.currentScreen, wall];
      window.__details.dispatchEvent(new Event('screenschange'));
    });
    await page.waitForFunction(() => window.__calls.length >= 2, null, { timeout: 5000 }).catch(() => {});
    const resized = await calls();
    check('projector, back at another size: the window takes the size the screen has now', JSON.stringify(resized) === JSON.stringify([['moveTo', 1440, 0], ['resizeTo', 3840, 2160]]), JSON.stringify(resized));

    // A window the operator closed is let go: a screen change must not call into it.
    await page.evaluate(() => { window.__calls.length = 0; window.__opened.closed = true; });
    await page.waitForTimeout(900);
    await page.evaluate(() => { window.__details.screens = [window.__details.currentScreen]; window.__details.dispatchEvent(new Event('screenschange')); window.__details.screens = [window.__details.currentScreen, window.__wall]; window.__details.dispatchEvent(new Event('screenschange')); });
    await page.waitForTimeout(800);
    const closed = await calls();
    check('projector control: a window that has been closed is not moved when the cable comes back', closed.length === 0, JSON.stringify(closed));
    await context.close();
  }
} catch (err) {
  check('the run completed', false, String(err).split('\n').slice(0, 4).join(' | '));
} finally {
  await browser.close();
  stop();
}

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} knocked-cable checks passed`);
process.exit(failed.length ? 1 : 0);

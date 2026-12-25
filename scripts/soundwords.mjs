#!/usr/bin/env node
/**
 * Do the words for what the show hears follow the source, on every surface
 * that says them?
 *
 *   npm run soundwords       # builds, then about a minute
 *
 * PLAN 14ae-4. The desk header's Sound dot, the Record panel's Sound switch
 * and the phone Record sheet's Sound switch all name the active source
 * ("Sound: Band", "Sound in the video: Band", "Adds what the plate is
 * hearing (A band in a box) to the video file"), and all three take those
 * words from two functions in src/app/soundNow.ts, `soundSourceShort` and
 * `soundSourceWords`. `npm run record` checks that the one Record button and
 * the switch exist and `npm run switches` that the switch flips and lifts,
 * but nothing read what the switch SAYS: a source added to AudioSource with
 * no case (the compiler catches that), a surface that kept its own wording
 * and went stale, or a source change that never reached a surface (the
 * header listening to the holder, the sheet to an older copy) would all have
 * passed. Four parts, each one failing alone:
 *
 *   1. The two functions, for every AudioSource, on the web and in the Mac
 *      app (a tab is "Tab" and "Another tab" there, the system is "System"
 *      and "System audio" here), with and without the input's or the file's
 *      name. Pure; no browser.
 *   2. The three surfaces' source text: each imports both functions and
 *      builds its words from them, rather than a literal of its own. The
 *      recording status line ("with sound: Band") is only on screen while a
 *      video records, which a cloud run cannot make (the encoder needs a real
 *      plate), so its template is what is read, for the one thing that can
 *      go wrong there: that it uses `soundShort`.
 *   3. The desk, in the browser: Silent says the bare words; picking Band,
 *      then the Plate drone, in the Sound panel changes the dot's label and
 *      title and the Record panel's switch label (its aria-label too) and
 *      description, at once and back to bare on Silent; the microphone with
 *      an input chosen names the input.
 *   4. The phone, in a phone-sized page: the Sound sheet's tile changes what
 *      the Record sheet's switch says.
 *
 * Every browser part has its control: the words must differ between the
 * sources, or a surface that said the same thing for all would pass.
 *
 * No GPU: it reads the page's text, not the plate.
 */
import { chromium } from 'playwright';
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import { launchChromium, port } from './chromium.mjs';
import { soundSourceShort, soundSourceWords } from '../src/app/soundNow.ts';

const PORT = port(4194, 'SOUNDWORDS_PORT');
const results = [];
const check = (name, ok, detail = '') => {
  results.push({ name, ok: !!ok });
  console.log(`${ok ? ' ok ' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
};

// ── 1. The two functions ────────────────────────────────────────────────
const SOURCES = ['none', 'microphone', 'system', 'file', 'simulated', 'drone', 'daw'];
{
  const short = (s, d) => soundSourceShort(s, d);
  const words = (s, d, extra = {}) => soundSourceWords({ source: s, file: null, input: null, ...extra }, d);
  const want = {
    none: [null, 'silent'], microphone: ['Input', 'Default input'], file: ['File', 'Your file'], simulated: ['Band', 'A band in a box'],
    drone: ['Plate', 'The plate'], daw: ['DAW', 'DAW'],
  };
  for (const s of Object.keys(want)) {
    check(`${s}: the short word is ${want[s][0]} and the words ${want[s][1]}, on the web and in the Mac app`,
      short(s, false) === want[s][0] && short(s, true) === want[s][0] && words(s, false) === want[s][1] && words(s, true) === want[s][1],
      `web ${short(s, false)} / ${words(s, false)}; app ${short(s, true)} / ${words(s, true)}`);
  }
  check('system: a tab on the web, the whole system in the Mac app',
    short('system', false) === 'Tab' && words('system', false) === 'Another tab' && short('system', true) === 'System' && words('system', true) === 'System audio',
    `web ${short('system', false)} / ${words('system', false)}; app ${short('system', true)} / ${words('system', true)}`);
  check('the microphone names its input, and the file its name, and only those two do',
    words('microphone', false, { input: 'Scarlett 2i2' }) === 'Input (Scarlett 2i2)'
    && words('file', false, { file: 'beat.wav' }) === 'File (beat.wav)'
    && words('simulated', false, { input: 'Scarlett 2i2', file: 'beat.wav' }) === 'A band in a box'
    && words('drone', true, { input: 'Scarlett 2i2', file: 'beat.wav' }) === 'The plate',
    `${words('microphone', false, { input: 'Scarlett 2i2' })} / ${words('file', false, { file: 'beat.wav' })}`);
  const shorts = SOURCES.map((s) => short(s, false));
  check('control: every source but the Silent has its own short word (a function that said one thing for all would fail)',
    new Set(shorts.filter(Boolean)).size === SOURCES.length - 1 && shorts[0] === null, shorts.join(', '));
}

// ── 2. The three surfaces' text ─────────────────────────────────────────
{
  const surfaces = {
    'the desk header': 'src/components/desk/DeskHeader.tsx',
    'the Record panel': 'src/components/RecordPanel.tsx',
    'the phone Record sheet': 'src/components/phone/PhoneRecordExtras.tsx',
  };
  for (const [name, file] of Object.entries(surfaces)) {
    const src = fs.readFileSync(file, 'utf8');
    check(`${name} takes its words from soundNow's two functions`,
      /import \{[^}]*soundSourceShort[^}]*\} from '[^']*app\/soundNow'/.test(src)
      && /import \{[^}]*soundSourceWords[^}]*\} from '[^']*app\/soundNow'/.test(src)
      && /soundSourceShort\(soundNow\.source, desktop\)/.test(src) && /soundSourceWords\(soundNow, desktop\)/.test(src));
  }
  const panel = fs.readFileSync('src/components/RecordPanel.tsx', 'utf8');
  check('the recording status line says the source from the same short word', /with sound: \$\{soundShort\}/.test(panel));
}

// ── 3 and 4. The page ───────────────────────────────────────────────────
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

const URL = `http://localhost:${PORT}/?debug&gpu=mid&tier=local&look=classic`;
const browser = await launchChromium(chromium);
try {
  // ── The desk ──
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, permissions: ['microphone'] });
  const page = await context.newPage();
  page.setDefaultTimeout(30_000);
  page.on('pageerror', (e) => console.log('  [pageerror]', e.message.slice(0, 200)));
  await page.addInitScript(() => { localStorage.setItem('chromaglass-desk-mode', 'perform'); });
  await page.goto(URL, { waitUntil: 'load' });
  await page.waitForSelector('[data-testid="dot-sound"]', { timeout: 60_000 });

  const dot = () => page.evaluate(() => {
    const el = document.querySelector('[data-testid="dot-sound"]');
    return el ? { text: (el.textContent || '').trim(), title: el.getAttribute('title') || '' } : null;
  });
  // The Record panel's switch, its label and description. Opened from the
  // Record cluster's options button, then read from the DOM while the
  // settings are still open behind it: the text is what is compared.
  const sw = () => page.evaluate(() => {
    const b = document.querySelector('[data-testid="record-audio-toggle"]');
    if (!b) return null;
    const row = b.parentElement;
    return { aria: b.getAttribute('aria-label') || '', on: b.getAttribute('aria-checked') === 'true', row: (row?.textContent || '').replace(/\s+/g, ' ').trim() };
  });
  // The Record panel is a sheet over a scrim, so the dot behind it cannot be
  // clicked until it is closed; Escape closes a sheet, and the scrim going away
  // is what is waited for.
  const closeRecord = async () => {
    if (!(await page.locator('[data-testid="record-panel-scrim"]').count())) return;
    await page.keyboard.press('Escape');
    await page.locator('[data-testid="record-panel-scrim"]').waitFor({ state: 'detached' });
  };
  const pickSource = async (id) => {
    await closeRecord();
    if (!(await page.locator('[data-testid="sound-source-simulated"]').isVisible().catch(() => false))) {
      await page.click('[data-testid="dot-sound"]');
      await page.locator('[data-testid="sound-source-simulated"]').waitFor({ state: 'visible' });
    }
    await page.click(`[data-testid="sound-source-${id}"]`);
    await page.waitForTimeout(1200);
  };
  const openRecord = async () => {
    if (await page.locator('[data-testid="record-audio-toggle"]').isVisible().catch(() => false)) return;
    await page.click('[data-testid="record-options-button"]');
    await page.locator('[data-testid="record-audio-toggle"]').waitFor({ state: 'visible' });
  };

  const bare = await dot();
  check('desk, Silent: the dot says it has no sound and offers a source, and says no source', !!bare && /No sound/.test(bare.text) && !/Sound: /.test(bare.text),
    JSON.stringify(bare));
  await openRecord();
  const bareSw = await sw();
  check('desk, Silent: the Record switch is bare ("Sound in the video") and says nothing is listening',
    !!bareSw && bareSw.aria === 'Sound in the video' && /Nothing is listening/.test(bareSw.row), JSON.stringify(bareSw)?.slice(0, 220));
  if (bareSw && !bareSw.on) await page.click('[data-testid="record-audio-toggle"]');
  await closeRecord();

  const seen = {};
  for (const [id, short, words] of [['simulated', 'Band', 'A band in a box'], ['drone', 'Plate', 'The plate']]) {
    await pickSource(id);
    const d = await dot();
    await openRecord();
    const s = await sw();
    seen[id] = { d, s };
    check(`desk, ${id}: the dot reads "Sound: ${short}" and its title names ${words}`,
      !!d && d.text.includes(`Sound: ${short}`) && d.title.includes(`(${words})`), JSON.stringify(d));
    check(`desk, ${id}: the Record switch reads "Sound in the video: ${short}" (aria-label too) and its description names ${words}`,
      !!s && s.aria === `Sound in the video: ${short}` && s.row.includes(`Sound in the video: ${short}`) && s.row.includes(`(${words})`), JSON.stringify(s)?.slice(0, 220));
  }
  check('control: Band and the Plate drone read differently on the dot and on the switch (a surface saying one thing for all would fail)',
    !!seen.simulated?.d && !!seen.drone?.d && seen.simulated.d.title !== seen.drone.d.title && seen.simulated.s?.aria !== seen.drone.s?.aria);

  await pickSource('none');
  const back = await dot();
  await openRecord();
  const backSw = await sw();
  check('desk, back to Silent: the dot and the switch lose the source again',
    !!back && !/Sound: /.test(back.text) && !!backSw && backSw.aria === 'Sound in the video', `${JSON.stringify(back)} / ${backSw?.aria}`);

  // The microphone, with an input picked: the words name it.
  await closeRecord();
  const inputs = await page.evaluate(async () => {
    try { const s = await navigator.mediaDevices.getUserMedia({ audio: true }); s.getTracks().forEach((t) => t.stop()); } catch { /* none */ }
    return (await navigator.mediaDevices.enumerateDevices())
      .filter((d) => d.kind === 'audioinput' && d.deviceId && d.deviceId !== 'default' && d.deviceId !== 'communications')
      .map((d) => ({ id: d.deviceId, label: d.label }));
  });
  check('the fake devices offer an input to name', inputs.length >= 1 && !!inputs[0].label, inputs.map((i) => i.label).join(', ') || 'none');
  if (inputs.length >= 1 && inputs[0].label) {
    await pickSource('microphone');
    const picker = page.locator('[data-testid="audio-input"]');
    await picker.waitFor({ state: 'visible' });
    await picker.selectOption(inputs[0].id);
    await page.waitForTimeout(1800);
    const m = await dot();
    await openRecord();
    const ms = await sw();
    check(`desk, the audio input with ${inputs[0].label} picked: the dot reads "Sound: Input" and its title names the input`,
      !!m && m.text.includes('Sound: Input') && m.title.includes(`(Input (${inputs[0].label}))`), JSON.stringify(m));
    check('desk, the audio input with the input picked: the Record switch description names the input',
      !!ms && ms.aria === 'Sound in the video: Input' && ms.row.includes(`(Input (${inputs[0].label}))`), JSON.stringify(ms)?.slice(0, 220));
  }
  await context.close();

  // ── The phone ──
  const own = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  const p = await own.newPage();
  p.setDefaultTimeout(30_000);
  await p.goto(`${URL}&play=0`, { waitUntil: 'load' });
  for (let i = 0; i < 60 && !(await p.getByTestId('phone-stage').count()); i++) await p.waitForTimeout(250);
  await p.waitForTimeout(800);
  const tap = async (id) => { await p.getByTestId(id).first().tap(); await p.waitForTimeout(300); };
  const psw = () => p.evaluate(() => {
    const b = document.querySelector('[data-testid="phone-record-audio-toggle"]');
    if (!b) return null;
    return { aria: b.getAttribute('aria-label') || '', on: b.getAttribute('aria-checked') === 'true', row: (b.parentElement?.textContent || '').replace(/\s+/g, ' ').trim() };
  });
  const closeSheet = () => p.getByTestId('phone-sheet-scrim').tap({ position: { x: 20, y: 20 } }).catch(() => {}).then(() => p.waitForTimeout(400));
  const phoneSees = async (id, short, words) => {
    await tap('phone-open-sound');
    await tap(id);
    await p.waitForTimeout(1200);
    await closeSheet();
    await tap('phone-open-more');
    await tap('phone-open-record');
    let s = await psw();
    if (s && !s.on) { await tap('phone-record-audio-toggle'); s = await psw(); }
    check(`phone, ${short}: the Record sheet's switch reads "Sound in the video: ${short}" (aria-label too) and its description names ${words}`,
      !!s && s.aria === `Sound in the video: ${short}` && s.row.includes(`Sound in the video: ${short}`) && s.row.includes(`(${words})`), JSON.stringify(s)?.slice(0, 220));
    await closeSheet();
    return s;
  };
  const band = await phoneSees('phone-sound-band', 'Band', 'A band in a box');
  const plate = await phoneSees('phone-sound-drone', 'Plate', 'The plate');
  check('control: the phone switch reads differently for Band and for the Plate drone', !!band && !!plate && band.aria !== plate.aria && band.row !== plate.row);
  await own.close();
} catch (err) {
  check('the run completed', false, String(err).split('\n').slice(0, 40).join(' / ').slice(0, 2500));
} finally {
  await browser.close();
  stop();
}

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} sound-words checks passed`);
process.exit(failed.length ? 1 : 0);

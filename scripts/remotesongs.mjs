#!/usr/bin/env node
/**
 * The phone's wall test, song score, automation lanes and "Hear it again", driven against a
 * real display through the show server.
 *
 *   npm run remotesongs   (builds, then about a minute; no GPU needed)
 *   (bundled by esbuild first: the app's modules import without extensions)
 *
 * Four features reached the phone without a check that drives them there
 * (PLAN 8e-1, 28h-5, 28h-11, 34e), and each was only ever looked at on the desk:
 *
 * - The wall test (8e-1). The phone's button and a MIDI binding both reach
 *   the display's action list (`runAction`), and its `wall-test` case flips
 *   the projector's test pattern. The phone's button lights from what the
 *   display publishes (`projector.wall.test`, from `publishWall`), never from
 *   its own press, so a press that lights it is a press the display took.
 *   The MIDI side is the same action list reached as a binding reaches it
 *   (`chromaglassAction`, the harness's door onto `runAction`), and the
 *   action must stay off a beat (`triggerable`): a test pattern flashing on
 *   every kick is not a test pattern.
 * - The song score on the phone (28h-5). A song with a stored map is tagged
 *   on the display, so its score is ready; the phone draws it from the state
 *   the display publishes, and its nudge, its pinned cue and its removed cue
 *   go back as `song-score` messages. Each is read on the display's side:
 *   the nudge as the display's nudge coming back in the published score, the
 *   cue as an action in the song's show in the display's own storage, and the
 *   removal as that action gone from it.
 * - "Hear it again" (28h-11). Three songs have a stored map and fingerprint
 *   in the display's IndexedDB. The desk's button forgets one song's pair,
 *   the phone's forgets another's, and the third song's pair, the one being
 *   played, has to be there after both. Each tap is read in the database
 *   itself, the records before and after, not from the button's label.
 * - The automation lanes (34e, `remoteLanes.mjs`). Drawn on the desk, stored on
 *   the song, shown and switched on the phone, each step read at all three.
 *
 * No GPU is needed: without one the display shows its "needs WebGPU" screen,
 * and its desk, its socket, its song memory and its score run all the same.
 */
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { launchChromium, port } from './chromium.mjs';
import { remoteLaneLines } from './remoteLanes.mjs';
import { pseudoIsrc } from '../src/lib/evolution.ts';
import { FOLLOW_RATE } from '../src/lib/songFollow.ts';
import { ACTION_LABELS, triggerable } from '../src/lib/midi.ts';

const PORT = port(4197, 'REMOTESONGS_PORT');
const KEY = '4321';
const BASE = `http://localhost:${PORT}`;

let failed = 0;
let total = 0;
const check = (name, ok, detail = '') => {
  total++;
  if (!ok) failed++;
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};

// ── The wall test stays off a beat (no browser) ──────────────────────
//
// The control is an action that is on the beat list, so a `triggerable` that
// said false to everything would fail it.
check('the wall test is not on a beat (MIDI)', triggerable('wall-test') === false,
  `wall-test ${triggerable('wall-test')}, seed ${triggerable('seed')}`);
check('Stand by is in the action list, and not on a beat either', triggerable('standby-toggle') === false && ACTION_LABELS['standby-toggle'] === 'Stand By',
  `standby-toggle ${triggerable('standby-toggle')}, labelled ${ACTION_LABELS['standby-toggle']}`);
check('…while a drum\'s action is (the control)', triggerable('seed') === true);

// ── The songs ───────────────────────────────────────────────────────
const ARTIST = 'Remote Songs Check';
const PLAYED = 'Alpha';     // tagged on the display: its score is the one the phone draws
const DESK = 'Bravo';       // forgotten from the desk
const PHONE = 'Charlie';    // forgotten from the phone
const DURATION = 120;
const SECTIONS = [
  { start: 0, end: 20, label: 'intro', energy: 0.3 },
  { start: 20, end: 60, label: 'verse', energy: 0.5 },
  { start: 60, end: 90, label: 'chorus', energy: 0.9 },
  { start: 90, end: 120, label: 'outro', energy: 0.3 },
];
const isrcOf = (title) => pseudoIsrc(ARTIST, title);
const mapOf = (title) => {
  const frames = Math.round(DURATION * FOLLOW_RATE);
  return {
    isrc: isrcOf(title), title, artist: ARTIST, durationSec: DURATION, sections: SECTIONS,
    pitchCurve: new Array(frames).fill(0), energyCurve: new Array(frames).fill(0.5),
    frameRate: FOLLOW_RATE, generatedAt: Date.now(),
  };
};
const fingerprintOf = (title) => ({ isrc: isrcOf(title), title, artist: ARTIST, hashes: [1, 2, 3] });
const SONGS = [PLAYED, DESK, PHONE];
const SHOWS = SONGS.map((title) => ({
  id: `rs-${title.toLowerCase()}`, song: { title, artist: ARTIST },
  look: { kind: 'preset', id: 'comet' }, actions: [],
}));
const showId = (title) => `rs-${title.toLowerCase()}`;

/** Store each song's map and fingerprint as `musicDb.ts` does. */
// The version is musicDb.ts's DB_VERSION (not exported). Raised there, this open fails
// loudly (a VersionError, "the run finished" red) rather than seeding a stale shape.
const seed = ([maps, fps]) => new Promise((resolve, reject) => {
  const req = indexedDB.open('chromaglass-music', 3);
  req.onupgradeneeded = () => {
    const db = req.result;
    for (const [name, key] of [['songMaps', 'isrc'], ['tracks', 'isrc'], ['fingerprints', 'isrc'], ['performances', 'id']]) {
      if (!db.objectStoreNames.contains(name)) db.createObjectStore(name, { keyPath: key });
    }
  };
  req.onsuccess = () => {
    const tx = req.result.transaction(['songMaps', 'fingerprints'], 'readwrite');
    for (const m of maps) tx.objectStore('songMaps').put(m);
    for (const f of fps) tx.objectStore('fingerprints').put(f);
    tx.oncomplete = () => { req.result.close(); resolve(); };
    tx.onerror = () => reject(tx.error);
  };
  req.onerror = () => reject(req.error);
});
/**
 * Which of these songs still have a map and a fingerprint stored, read from the database itself.
 * A store gone or a read that never answers rejects, under a time limit, rather than leaving
 * the run hung (page.evaluate itself has none).
 */
const stored = (page) => Promise.race([
  page.evaluate((isrcs) => new Promise((resolve, reject) => {
    const req = indexedDB.open('chromaglass-music');
    req.onsuccess = () => {
      try {
        const db = req.result;
        const tx = db.transaction(['songMaps', 'fingerprints'], 'readonly');
        const out = {};
        let left = isrcs.length * 2;
        if (left === 0) { db.close(); resolve(out); return; }
        for (const isrc of isrcs) {
          out[isrc] = { map: false, fp: false };
          for (const [store, k] of [['songMaps', 'map'], ['fingerprints', 'fp']]) {
            const g = tx.objectStore(store).get(isrc);
            g.onsuccess = () => { out[isrc][k] = !!g.result; if (--left === 0) { db.close(); resolve(out); } };
            g.onerror = () => reject(g.error);
          }
        }
      } catch (e) { reject(e); }
    };
    req.onerror = () => reject(req.error);
  }), SONGS.map(isrcOf)),
  new Promise((_, reject) => setTimeout(() => reject(new Error('reading the song memory took over 10 s')), 10_000)),
]);
const both = (s, title) => s[isrcOf(title)].map && s[isrcOf(title)].fp;
const neither = (s, title) => !s[isrcOf(title)].map && !s[isrcOf(title)].fp;
const says = (s) => SONGS.map(t => `${t} ${s[isrcOf(t)].map ? 'map' : '-'}/${s[isrcOf(t)].fp ? 'fp' : '-'}`).join(', ');

/** The song shows the display keeps, read from its own storage. */
const showsOn = (page) => page.evaluate(() => { try { return JSON.parse(localStorage.getItem('chromaglass-song-shows') ?? '[]'); } catch { return []; } });
const actionsOf = (shows, title) => shows.find(s => s.song?.title === title)?.actions ?? [];

function startServer() {
  const proc = spawn(process.execPath, ['server/remote-server.js'], {
    env: { ...process.env, PORT: String(PORT), SHOW_KEY: KEY, OSC_PORT: '0' },
    stdio: ['ignore', 'pipe', 'pipe'], detached: true,
  });
  return new Promise((resolve, reject) => {
    const bail = setTimeout(() => reject(new Error('the show server did not start')), 30_000);
    let said = '';
    proc.stdout.on('data', d => { said += String(d); if (said.includes('Show key')) { clearTimeout(bail); resolve(proc); } });
    proc.stderr.on('data', d => { said += String(d); });
    proc.on('exit', c => { clearTimeout(bail); reject(new Error(`the show server exited ${c}: ${said.slice(0, 300)}`)); });
  });
}
const stop = (proc) => { try { process.kill(-proc.pid, 'SIGTERM'); } catch { proc.kill('SIGTERM'); } };
/** Poll `read` until `ok` says yes or the time is up; the last reading either way. */
const until = async (read, ok, ms = 8000) => {
  const t0 = Date.now();
  let v = await read();
  while (!ok(v) && Date.now() - t0 < ms) { await new Promise(r => setTimeout(r, 150)); v = await read(); }
  return v;
};

const server = await startServer();
const browser = await launchChromium(chromium, { headless: true });
const errors = [];
try {
  // ── The display: the Perform desk, the band as its sound, three songs known ──
  const dctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await dctx.addInitScript((shows) => {
    sessionStorage.setItem('chromaglass-audio-source', 'simulated');
    localStorage.setItem('chromaglass-desk-mode', 'perform');
    if (!sessionStorage.getItem('remotesongs-seeded')) {
      localStorage.setItem('chromaglass-song-shows', JSON.stringify(shows));
      sessionStorage.setItem('remotesongs-seeded', '1');
    }
  }, SHOWS);
  const display = await dctx.newPage();
  display.setDefaultTimeout(30_000);
  display.on('pageerror', e => errors.push(`display: ${e.message}`));
  const DISPLAY = `${BASE}/?debug&look=comet&dpr=0.35&key=${KEY}`;
  await display.goto(DISPLAY, { waitUntil: 'networkidle' });
  await display.evaluate(seed, [SONGS.map(mapOf), SONGS.map(fingerprintOf)]);
  await display.waitForFunction(() => typeof window.__tagSong === 'function' && typeof window.chromaglassAction === 'function');
  await display.mouse.click(720, 450);
  const before = await stored(display);
  check('all three songs start with a map and a fingerprint stored', SONGS.every(t => both(before, t)), says(before));

  // ── The phone, on its Controls page (where the wall test is) ──
  const phoneCtx = (view) => browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })
    .then(async (ctx) => { await ctx.addInitScript((v) => localStorage.setItem('chromaglass-remote-view', v), view); return ctx; });
  const controls = await (await phoneCtx('controls')).newPage();
  controls.on('pageerror', e => errors.push(`phone: ${e.message}`));
  await controls.goto(`${BASE}/?remote=1&key=${KEY}`, { waitUntil: 'networkidle' });
  const press = async (page, loc) => {
    await loc.evaluate(el => el.scrollIntoView({ block: 'center' }));
    await page.waitForTimeout(120);
    const b = await loc.boundingBox();
    if (!b) throw new Error('nothing to press');
    await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2);
    await page.waitForTimeout(150);
  };

  // ── 8e-1: the wall test from the phone and from the action list MIDI reaches ──
  {
    const btn = controls.getByTestId('remote-wall-test');
    await btn.waitFor({ state: 'visible', timeout: 20_000 });
    await controls.waitForFunction(() => !document.querySelector('[data-testid="remote-wall-test"]')?.disabled, null, { timeout: 20_000 });
    const lit = () => btn.getAttribute('aria-pressed');
    const at0 = await lit();
    await press(controls, btn);
    const on = await until(lit, v => v === 'true');
    await press(controls, btn);
    const off = await until(lit, v => v === 'false');
    // aria-pressed is the display's own published wall (projector.wall.test), not the
    // phone's guess: a round trip. Whether the pattern is drawn needs a GPU and is not read.
    check('the phone\'s wall test sets the display\'s wall test, and a second tap clears it',
      at0 === 'false' && on === 'true' && off === 'false', `lit ${at0} → ${on} → ${off} (from the display's published wall)`);
    await display.evaluate(() => window.chromaglassAction('wall-test'));
    const midiOn = await until(lit, v => v === 'true');
    await display.evaluate(() => window.chromaglassAction('wall-test'));
    const midiOff = await until(lit, v => v === 'false');
    // chromaglassAction runs runAction, the list a MIDI pad dispatches to; a pad's
    // binding to it is held by the type (ACTION_LABELS) and not driven here.
    check('the same action from the list MIDI dispatches to toggles it too', midiOn === 'true' && midiOff === 'false', `lit ${midiOn} → ${midiOff}`);
  }

  // ── 54r-6a: the Ready list on the phone, worked out by the display ──
  {
    const card = controls.getByTestId('remote-ready');
    const drawn = await card.waitFor({ state: 'visible', timeout: 20_000 }).then(() => true, () => false);
    const ids = drawn ? await card.locator('[data-testid^="ready-line-"]').evaluateAll(els => els.map(e => e.dataset.testid.slice('ready-line-'.length))) : [];
    check('the phone\'s Controls page has the Ready list, all seven lines', ids.join() === 'sound,projector,card,awake,cache,midi,gpu', ids.join() || 'no card');
    // The display's own list, on the Setup tab, is the one the phone's has to match. Both are read
    // together until they agree, because the frame rate in the last line moves by itself.
    await display.getByRole('tab', { name: 'Setup', exact: true }).click();
    const listOf = (page, root) => page.evaluate((id) => [...document.querySelectorAll(`[data-testid="${id}"] [data-testid="ready-headline"], [data-testid="${id}"] [data-testid^="ready-line-"]:not([data-testid="ready-line-gpu"])`)]
      .map(e => `${e.dataset.state ?? ''} ${e.textContent.trim()}`).join('\n'), root);
    const pair = await until(async () => [await listOf(display, 'ready'), await listOf(controls, 'remote-ready')], ([a, b]) => a !== '' && a === b);
    check('its headline and lines are the display\'s own', pair[0] !== '' && pair[0] === pair[1], pair[0] === pair[1] ? pair[0].split('\n')[0].trim() : `display:\n${pair[0]}\nphone:\n${pair[1]}`);
    await display.getByRole('tab', { name: 'Perform', exact: true }).click();
    // A fault put up on the display is said on the phone, and taken down again.
    const wall = () => controls.evaluate(() => document.querySelector('[data-testid="remote-ready"] [data-testid="ready-line-card"]')?.dataset.state ?? 'none');
    const w0 = await until(wall, v => v === 'ok');
    await display.evaluate(() => window.chromaglassAction('wall-test'));
    const w1 = await until(wall, v => v !== w0);
    await display.evaluate(() => window.chromaglassAction('wall-test'));
    const w2 = await until(wall, v => v === w0);
    check('the test card left up on the display turns the phone\'s Wall line, and taking it down turns it back',
      w0 === 'ok' && w1 === 'fail' && w2 === 'ok', `${w0} → ${w1} → ${w2}`);
  }

  // ── 54r-0c-2a: Stand by from the action list MIDI reaches ──
  {
    const pill = () => controls.evaluate(() => document.querySelector('[data-testid="remote-standby"]')?.getAttribute('aria-pressed') ?? 'not shown');
    // The laptop's own Stand by on its Setup tab, read beside the phone's pill: the pill goes away when there is nothing to offer, and gone is not "down".
    await display.getByRole('tab', { name: 'Setup', exact: true }).click();
    const desk = display.getByTestId('plate-standby');
    const card = async () => (await desk.getAttribute('aria-pressed')) === 'true';
    const s0 = [await card(), await pill()];
    await display.evaluate(() => window.chromaglassAction('standby-toggle'));
    const s1 = [await until(card, v => v === true), await until(pill, v => v === 'true')];
    await display.evaluate(() => window.chromaglassAction('standby-toggle'));
    const s2 = [await until(card, v => v === false), await until(pill, v => v !== 'true')];
    // The pill reads the display's own published stand-by, so this is a round trip. That a pad's
    // binding reaches the action is held by the type, as the wall test's is.
    check('the MIDI map\'s Stand by puts the card up, and pressed again takes it down',
      s0[0] === false && s1.join() === 'true,true' && s2[0] === false && s2[1] !== 'true', `${s0} → ${s1} → ${s2}`);
    // Put up by something else (the desk's switch here; the phone's button ends in the same call), one press of the pad still takes it down:
    // a pad with a flag of its own would ask for "on" here, and the card would stay over the wall.
    await desk.click();
    const o0 = await until(card, v => v === true);
    await display.evaluate(() => window.chromaglassAction('standby-toggle'));
    const o1 = await until(card, v => v === false);
    check('a card put up from somewhere else comes down on one press of the pad', o0 === true && o1 === false, `${o0} → ${o1}`);
    await display.getByRole('tab', { name: 'Perform', exact: true }).click();
  }

  // ── 28h-5: the song score on the phone ──
  await display.evaluate(([a, t]) => window.__tagSong(a, t), [ARTIST, PLAYED]);
  const songs = await (await phoneCtx('songs')).newPage();
  songs.on('pageerror', e => errors.push(`phone songs: ${e.message}`));
  await songs.goto(`${BASE}/?remote=1&key=${KEY}`, { waitUntil: 'networkidle' });
  {
    const lane = songs.getByTestId('remote-score').getByTestId('score-lane');
    const drawn = await lane.waitFor({ state: 'visible', timeout: 20_000 }).then(() => true, () => false);
    // `score-section-<n>` is a section on the lane; `score-section-now` is a nudge button, not one.
    const sections = drawn ? await songs.getByTestId('remote-score').evaluate(el =>
      [...el.querySelectorAll('[data-testid^="score-section-"]')].filter(s => /^score-section-\d+$/.test(s.dataset.testid)).length) : 0;
    check('the phone draws the played song\'s score from the display', drawn && sections === SECTIONS.length,
      `${drawn ? 'lane drawn' : 'no lane'}, ${sections} of ${SECTIONS.length} sections`);

    // The nudge: read back as the display's nudge in the score it publishes.
    const reset = songs.getByTestId('score-nudge-reset');
    const nudged0 = await reset.count();
    if (drawn) await press(songs, songs.getByTestId('score-nudge-later'));
    const nudged = await until(() => reset.count(), n => n === 1);
    const label = nudged ? (await reset.textContent())?.trim() : '';
    check('the phone\'s nudge moves the display\'s song clock', nudged0 === 0 && nudged === 1 && /^\+0\.5 s\b/.test(label),
      `nudge ${nudged0 ? 'already there' : 'none'} → ${label || 'none'}`);
    if (nudged) await press(songs, reset);
    const back = await until(() => reset.count(), n => n === 0);
    check('…and its reset takes the nudge back out', nudged === 1 && back === 0);

    // A cue pinned on the chorus: read back in the display's own song shows.
    const box = drawn ? await lane.boundingBox() : null;
    if (box) {
      // The chorus runs 60–90 s of 120: 0.62 of the way along (74 s) is inside it.
      await songs.touchscreen.tap(box.x + box.width * 0.62, box.y + box.height / 2);
      await songs.waitForTimeout(200);
    }
    const shows0 = await showsOn(display);
    const n0 = actionsOf(shows0, PLAYED).length;
    const all = (shows) => shows.reduce((n, s) => n + (s.actions?.length ?? 0), 0);
    const pin = songs.getByTestId('score-pin-burst');
    const canPin = await pin.count();
    if (canPin) await press(songs, pin);
    const pinned = await until(() => showsOn(display), s => actionsOf(s, PLAYED).length === n0 + 1);
    const cue = actionsOf(pinned, PLAYED).at(-1);
    check('a cue pinned on the phone lands in the display\'s show for the song',
      actionsOf(pinned, PLAYED).length === n0 + 1 && cue?.what?.do === 'burst' && cue?.when?.at === 'section' && cue?.when?.section === 'chorus',
      `${n0} → ${actionsOf(pinned, PLAYED).length} actions${cue ? `, ${cue.what.do} at ${cue.when.at} ${cue.when.section ?? ''}` : ''}`);
    // Only once the cue has landed: with no pin at all, every other show is trivially untouched.
    const others = SHOWS.filter(s => s.song.title !== PLAYED).every(s => actionsOf(pinned, s.song.title).length === 0);
    // And the shows hold one cue more in all, so a second copy in a new show is red too.
    check('…and in no other song\'s show', actionsOf(pinned, PLAYED).length === n0 + 1 && others && all(pinned) === all(shows0) + 1,
      `${all(shows0)} → ${all(pinned)} cues in all`);

    // The cue drawn back on the phone, and removed from there.
    const row = songs.getByTestId('score-section-cue');
    const rows = await until(() => row.count(), n => n === 1);
    if (rows) await press(songs, songs.getByTestId('score-cue-remove').first());
    const gone = await until(() => showsOn(display), s => actionsOf(s, PLAYED).length === n0);
    check('the phone shows the pinned cue, and its × takes it out of the display\'s show',
      rows === 1 && actionsOf(gone, PLAYED).length === n0, `cue rows ${rows}, actions after ${actionsOf(gone, PLAYED).length}`);
  }

  // ── 34e: the automation lanes, drawn on the desk and switched from the phone (remoteLanes.mjs) ──
  await remoteLaneLines({
    display, songs, isrc: isrcOf(PLAYED), press, until, check,
    tag: () => display.evaluate(([a, t]) => window.__tagSong(a, t), [ARTIST, PLAYED]),
  });

  // ── 28h-11: "Hear it again" forgets only that song ──
  {
    // The desk: song shows from the set's menu, the second song picked.
    await display.getByTestId('set-menu').click();
    await display.getByTestId('set-song-shows').click();
    await display.getByTestId('songs-panel').waitFor({ timeout: 15_000 });
    await display.getByTestId(`songs-item-${showId(DESK)}`).click();
    const hear = display.getByTestId('songs-hear-again');
    await display.waitForFunction(() => !document.querySelector('[data-testid="songs-hear-again"]')?.disabled, null, { timeout: 10_000 }).catch(() => {});
    await hear.click();
    const afterDesk = await until(() => stored(display), s => neither(s, DESK));
    check('the desk\'s "Hear it again" forgets that song\'s map and fingerprint',
      both(before, DESK) && neither(afterDesk, DESK), says(afterDesk));
    // "Keeps" counts only after the forget happened: a button that does nothing keeps everything.
    check('…and keeps the other songs\' (the played one included)',
      neither(afterDesk, DESK) && both(afterDesk, PLAYED) && both(afterDesk, PHONE), says(afterDesk));

    // The phone: the third song's own button.
    const forget = songs.getByTestId(`remote-hear-again-${showId(PHONE)}`);
    const listed = await forget.waitFor({ state: 'visible', timeout: 10_000 }).then(() => true, () => false);
    if (listed) await press(songs, forget);
    const afterPhone = await until(() => stored(display), s => neither(s, PHONE));
    check('the phone\'s "Hear it again" forgets that song\'s map and fingerprint on the display',
      listed && both(before, PHONE) && neither(afterPhone, PHONE), `${listed ? '' : 'no button; '}${says(afterPhone)}`);
    check('…and keeps the played song\'s', neither(afterPhone, PHONE) && both(afterPhone, PLAYED), says(afterPhone));
  }

  // ── 54r-6a: a list from a laptop that has gone is not left up as now ──
  {
    const card = () => controls.evaluate(() => !!document.querySelector('[data-testid="remote-ready"]'));
    const here = await until(card, v => v);
    await display.close();
    const gone = await until(card, v => !v);
    check('the phone\'s Ready list goes when the show\'s page is closed', here === true && gone === false, `${here} → ${gone}`);
    const again = await dctx.newPage();
    again.on('pageerror', e => errors.push(`display again: ${e.message}`));
    await again.goto(DISPLAY, { waitUntil: 'domcontentloaded' });
    const back = await until(card, v => v);
    check('…and is back when the show is', back === true, String(back));
    stop(server);
    const cut = await until(card, v => !v);
    check('…and goes when the phone\'s own link is cut', back === true && cut === false, `${back} → ${cut}`);
  }

  check('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
} catch (e) {
  check('the run finished', false, String(e?.message ?? e).slice(0, 300));
} finally {
  await browser.close().catch(() => {});
  stop(server);
}

console.log(`\n${failed ? 'FAIL' : 'ok'}: ${total - failed} of ${total} checks passed`);
process.exit(failed ? 1 : 0);

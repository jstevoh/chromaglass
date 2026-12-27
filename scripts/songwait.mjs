#!/usr/bin/env node
/**
 * Does a song named in a quiet room wait for the band?
 *
 *   npm run songwait
 *
 * PLAN.md 54r-6k. Before a show the room is silent, and that is when a person has a hand free to type the first
 * song's name. The song was gone half a second later, with its score and its lanes: the show ends a song after five
 * seconds of silence, the silence was counted from the last sound the room made, and naming a song did not enter
 * into it. So a song named into a silence of six seconds was already over when it was named.
 *
 * The rule is `src/lib/songSilence.ts`: a silence ends a song that has been heard, and one named into a silence
 * begins at its first sound. This holds it twice.
 *
 *   the rule      a night played through it at the show's own half-second tick, and beside it the two rules it could
 *                 be mistaken for (the one before it, and "count again from the name", which only gives the band five
 *                 seconds to begin). Each of those has to come out wrong here, or the night asks nothing.
 *   the app       the show's own page on its own band, with the band's track switched off until it is to begin, which
 *                 is a microphone in a quiet room: the ear runs all the while and hears nothing. A page nobody has
 *                 touched is not that room, though a browser is said to hold its sound back: a harness's calls count
 *                 as a touch, and the first version of this read the band at 75% in what it took for silence. So the
 *                 page's own reading of its sound is asked every time, and nothing here takes the silence on trust.
 *
 * In the app a song's show and its sequence are asked about too, since they are what a song that waits could get
 * wrong: cues that ran in the wait have to come again, and the sequence goes back to its opening.
 * And what the song learns: a first listen is recorded into its map, once, for good, so a map must not open with the
 * wait, and a name taken back before the band played must leave no map and no listen behind.
 *
 * No GPU: the ear, the clock and the desk's words, not the plate.
 */
import { spawn } from 'node:child_process';
import { chromium } from 'playwright';
import { launchChromium, port } from './chromium.mjs';
import { pseudoIsrc } from '../src/lib/evolution.ts';
import { SILENCE_END_MS, songHearing } from '../src/lib/songSilence.ts';

const results = [];
const check = (name, ok, detail = '') => {
  results.push(!!ok);
  console.log(`${ok ? ' ok ' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
};

// ── The rule ───────────────────────────────────────────────────────────
/**
 * A night at the hook's tick: `sound` is the spans of it that are loud, `names` the moments a song is named, all in
 * seconds. What happened to the songs, in order: "starts 20.0", "over 45.5".
 */
function night(rule, seconds, sound, names) {
  const said = [];
  let song = null, lastLoud = 0;
  for (let ms = 0; ms <= seconds * 1000; ms += 500) {
    if (names.includes(ms / 1000)) song = ms;
    const loud = sound.some(([a, b]) => ms >= a * 1000 && ms < b * 1000);
    const h = rule(loud, ms, song ?? ms, lastLoud);
    if (loud) lastLoud = ms;
    if (song === null) continue;
    if (h === 'starts') { said.push(`starts ${(ms / 1000).toFixed(1)}`); song = ms; }
    if (h === 'over') { said.push(`over ${(ms / 1000).toFixed(1)}`); song = null; }
  }
  return said.join(', ') || 'nothing';
}
const NIGHTS = [
  ['named after six seconds of silence, the band six seconds later', 60, [[12, 40]], [6], 'starts 12.0, over 45.0'],
  ['named into a silence, the band ten minutes later', 700, [[606, 640]], [6], 'starts 606.0, over 645.0'],
  ['named into a silence, and no band', 700, [], [6], 'nothing'],
  ['named while the band plays, and it stops', 60, [[0, 30]], [10], 'over 35.0'],
  ['four seconds of silence inside a song', 60, [[0, 20], [24, 60]], [10], 'nothing'],
  // Two songs of a set: the first has not ended when the second is named in the gap, and the second is not begun again.
  ['the next song named in a three-second gap', 60, [[0, 20], [23, 60]], [5, 21], 'nothing'],
];
const heldBy = (rule) => NIGHTS.map(([name, s, sound, names, want]) => ({ name, want, got: night(rule, s, sound, names) }));
const said = heldBy(songHearing), wrong = said.filter((n) => n.got !== n.want);
check(`the rule: ${NIGHTS.length} nights come out as they should`, !wrong.length, wrong.map((n) => `${n.name}: ${n.got}, not ${n.want}`).join('; ') || said.map((n) => n.got).join(' | '));
const OTHERS = {
  'the rule before it': (loud, now, _named, lastLoud) => (!loud && now - lastLoud > SILENCE_END_MS ? 'over' : 'playing'),
  'counting again from the name': (loud, now, named, lastLoud) => (!loud && now - Math.max(named, lastLoud) > SILENCE_END_MS ? 'over' : 'playing'),
};
for (const [name, rule] of Object.entries(OTHERS)) {
  const missed = heldBy(rule).filter((n) => n.got !== n.want);
  check(`control: ${name} loses a song named into a silence`, missed.some((n) => /no band/.test(n.name) && /^over/.test(n.got)), `${missed.length} of ${NIGHTS.length} nights wrong; with no band: ${missed.find((n) => /no band/.test(n.name))?.got ?? 'nothing'}`);
}

// ── The app ────────────────────────────────────────────────────────────
const PORT = port(4951, 'SONGWAIT_PORT'), ORIGIN = `http://localhost:${PORT}`;
const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--port', String(PORT), '--strictPort'], { stdio: ['ignore', 'pipe', 'pipe'], detached: true });
const stop = () => { try { process.kill(-server.pid, 'SIGKILL'); } catch { /* gone */ } };
process.on('exit', stop);
await new Promise((resolve, reject) => {
  const bail = setTimeout(() => reject(new Error('preview server did not start')), 30_000);
  server.stdout.on('data', (d) => { if (String(d).includes('localhost')) { clearTimeout(bail); resolve(); } });
  server.on('exit', (c) => { clearTimeout(bail); reject(new Error(`preview exited ${c}`)); });
});

const ARTIST = 'The Test Band';
const SHOWN = 'Named Before The Band', LEARNED = 'Learned From Its Start', TAKEN_BACK = 'Taken Back', NEXT = 'The Next One';
// Two cues that leave a mark each: 6 folds two seconds in and 3 folds at eight. After a wait longer than that the
// plate has 3, and only a show that begins again puts it back to 6.
const fold = (id, sec, folds) => ({ id, when: { at: 'time', sec }, what: { do: 'kaleidoscope', folds } });
const SHOWS = [{ id: 'wait-show', song: { title: SHOWN, artist: ARTIST }, look: { kind: 'preset', id: 'comet' }, actions: [fold('wait-a', 2, 6), fold('wait-b', 8, 3)] }];
const stage = (id, name, seconds) => ({ id, name, seconds, advance: 'time', transition: 0 });
const SEQUENCES = [{ id: 'wait-seq', name: 'Wait sequence', loop: false, song: { title: LEARNED, artist: ARTIST }, stages: [stage('w1', 'Opening', 6), stage('w2', 'Later', 300)] }];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (read, done, ms) => {
  const end = Date.now() + ms;
  let v = await read();
  while (!done(v) && Date.now() < end) { await sleep(150); v = await read(); }
  return v;
};
const browser = await launchChromium(chromium);
const errors = [];
try {
  const open = async () => {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    await ctx.addInitScript(([shows, sequences]) => {
      sessionStorage.setItem('chromaglass-audio-source', 'simulated');
      localStorage.setItem('chromaglass-desk-mode', 'perform');
      localStorage.setItem('chromaglass-song-shows', JSON.stringify(shows));
      localStorage.setItem('chromaglass-sequences', JSON.stringify(sequences));
      // The band's own stream, switched off as it is made: silence to everything that listens to it.
      const tracks = [], make = AudioContext.prototype.createMediaStreamDestination;
      let on = false;
      AudioContext.prototype.createMediaStreamDestination = function () {
        const node = make.call(this);
        for (const t of node.stream.getAudioTracks()) { t.enabled = on; tracks.push(t); }
        return node;
      };
      // Reading a recording back is where a song's map is waited for; held for three seconds, so that a song can be
      // named while the one before it is still being learned however fast the machine is.
      const decode = AudioContext.prototype.decodeAudioData;
      AudioContext.prototype.decodeAudioData = function (...a) {
        window.__learning = true;
        return new Promise((r) => setTimeout(r, 3000)).then(() => decode.apply(this, a));
      };
      window.__bandPlays = (v) => { on = v; for (const t of tracks) t.enabled = v; };
    }, [SHOWS, SEQUENCES]);
    const page = await ctx.newPage();
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(`${ORIGIN}/?debug&look=comet&dpr=0.35`, { waitUntil: 'load' });
    await page.waitForFunction(() => typeof window.__tagSong === 'function' && typeof window.chromaglassSettings === 'function' && window.__band?.() != null);
    await page.mouse.click(640, 400);   // the sound is let run now, so that the band's start is the track's and nothing else's
    return page;
  };
  /** How loud the desk says the band is, or null when it says nothing of a band. */
  const heard = async (page) => { const m = /band\s+(\d+)%/.exec(await page.getByTestId('status-hearing').innerText()); return m ? Number(m[1]) : null; };
  const name = (page, title) => page.evaluate(([a, t]) => window.__tagSong(a, t), [ARTIST, title]);
  const song = (page) => page.evaluate(() => window.__followed());
  const isUp = (f, title) => f?.isrc === pseudoIsrc(ARTIST, title);
  const folds = (page) => page.evaluate(() => window.chromaglassSettings().kaleidoscope);
  /**
   * Six seconds and more of a room the page itself hears nothing in; the loudest it said. Begun once the page says
   * it is listening: "not hearing · band 0%" is an ear that is not running, and silence to nobody.
   */
  const silence = async (page) => {
    await page.waitForFunction(() => { const t = document.querySelector('[data-testid="status-hearing"]')?.textContent ?? ''; return /band\s+\d+%/.test(t) && !/not hearing/.test(t); }, null, { timeout: 20_000 });
    let most = 0;
    for (const end = Date.now() + 6_500; Date.now() < end; await sleep(200)) most = Math.max(most, (await heard(page)) ?? 100);
    return most;
  };
  const bandBegins = async (page) => {
    await page.evaluate(() => window.__bandPlays(true));
    return until(() => heard(page), (v) => v > 5, 20_000);
  };
  /** What the show knows of a song: how many listens it counts, and how long its map is. */
  const known = (page, title) => page.evaluate((isrc) => new Promise((resolve, reject) => {
    const req = indexedDB.open('chromaglass-music');
    req.onerror = () => reject(req.error);
    req.onsuccess = () => {
      const db = req.result, tx = db.transaction(['tracks', 'songMaps']), t = tx.objectStore('tracks').get(isrc), m = tx.objectStore('songMaps').get(isrc);
      tx.oncomplete = () => { db.close(); resolve({ listens: t.result?.listenCount ?? 0, map: m.result?.durationSec ?? null }); };
    };
  }), pseudoIsrc(ARTIST, title));

  // The three pages run side by side: most of each is waiting.
  const waits = async () => {
    const page = await open(), quiet = await silence(page);
    await name(page, SHOWN);
    const first = await until(() => song(page), (f) => isUp(f, SHOWN), 10_000);
    await sleep(12_000);
    const held = await song(page), foldsHeld = await folds(page), still = await heard(page);
    check('named after six seconds of silence, the song is still there twelve seconds later', quiet === 0 && still === 0 && isUp(first, SHOWN) && isUp(held, SHOWN),
      `the room at ${quiet}% before and ${still}% after; the song ${isUp(first, SHOWN) ? 'came up' : 'never came up'} and ${isUp(held, SHOWN) ? `is at ${held.at.toFixed(1)} s` : 'is gone'}`);
    const loud = await bandBegins(page);
    const begun = await until(() => song(page), (f) => !f || f.at < 6, 5_000);
    check('the band begins, and so does the song', loud > 5 && isUp(begun, SHOWN) && begun.at < 6 && held?.at > 11, `the band at ${loud}%; the song from ${held ? held.at.toFixed(1) : '–'} s to ${begun ? begun.at.toFixed(1) : '–'} s`);
    const again = await until(() => folds(page), (v) => v === 6, 6_000);
    check('… with its show: a cue that ran in the wait comes again', foldsHeld === 3 && again === 6, `${foldsHeld} folds at the end of the wait (3 is both cues run), ${again} after the band began (6 is the first one again)`);
    await sleep(7_000);
    const playing = await song(page);
    check('… and it plays on', isUp(playing, SHOWN) && playing.at > begun?.at + 5, playing ? `at ${playing.at.toFixed(1)} s` : 'the song is gone');
    await page.evaluate(() => window.__bandPlays(false));
    const stopped = Date.now();
    await until(() => song(page), (f) => !f, 15_000);
    const took = (Date.now() - stopped) / 1000, after = await song(page);
    check('the band stops, and five seconds of silence end the song as they did', !after && took > 4 && took < 9, after ? 'still there after fifteen seconds' : `gone ${took.toFixed(1)} s after`);
  };
  const learns = async () => {
    const page = await open();
    await silence(page);
    await name(page, LEARNED);
    await sleep(12_000);
    const line = () => page.getByTestId('status-hearing').innerText();
    const before = await line();
    await bandBegins(page);
    const began = Date.now();
    const after = await until(line, (t) => /Opening/.test(t), 4_000);
    check('its sequence goes back to its opening with it', /Later/.test(before) && /Opening/.test(after), `“${before}”, then “${after}”`);
    await sleep(64_000 - (Date.now() - began));
    await page.evaluate(() => window.__bandPlays(false));
    const played = (Date.now() - began) / 1000;
    await page.waitForFunction(() => window.__learning === true, null, { timeout: 15_000 });
    await name(page, NEXT);
    const k = await until(() => known(page, LEARNED), (v) => v.map !== null && v.listens > 0, 60_000);
    // Twelve seconds of wait would show: the map is of what was played, to within the second or two a tick and the first note take.
    check('its map is of the song and not of the wait before it, and the listen is counted', k.listens === 1 && k.map !== null && Math.abs(k.map - played) < 4, `a map of ${k.map === null ? 'nothing' : `${k.map.toFixed(1)} s`} for ${played.toFixed(1)} s played after a 12 s wait; ${k.listens} listen${k.listens === 1 ? '' : 's'}`);
    await sleep(2_000);
    const next = await song(page), n = await known(page, NEXT), once = await known(page, LEARNED);
    check('the next song, named while that map was being made, stays, and the listen is counted once and not to it', isUp(next, NEXT) && once.listens === 1 && n.listens === 0,
      `${isUp(next, NEXT) ? `the next song at ${next.at.toFixed(1)} s` : 'the next song is gone'}; ${once.listens} for the one played, ${n.listens} for the next`);
  };
  const takenBack = async () => {
    const page = await open(), quiet = await silence(page);
    await name(page, TAKEN_BACK);
    await sleep(64_000);
    const held = await song(page);
    await name(page, NEXT);
    const next = await until(() => song(page), (f) => isUp(f, NEXT), 5_000);
    // The next song only comes up once this one's listen is finished, so its record is final here. (A minute of silence
    // is too small a recording to be mapped at all; the line above holds what a map is made from.)
    const k = await known(page, TAKEN_BACK);
    check('a song named for a minute and never played counts no listen, and leaves no map', quiet === 0 && isUp(held, TAKEN_BACK) && isUp(next, NEXT) && k.map === null && k.listens === 0,
      `${isUp(held, TAKEN_BACK) ? `held to ${held.at.toFixed(0)} s` : 'gone before the minute was up'}; map ${k.map === null ? 'none' : `of ${k.map.toFixed(1)} s`}, ${k.listens} listens`);
  };
  for (const r of await Promise.allSettled([waits(), learns(), takenBack()])) {
    if (r.status === 'rejected') check('the run finished', false, String(r.reason?.message ?? r.reason).split('\n').slice(0, 3).join(' '));
  }
  check('no page threw', !errors.length, errors.slice(0, 3).join(' | ') || 'none');
} finally {
  await browser.close();
  stop();
}
const failed = results.filter((ok) => !ok).length;
console.log(`\n${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);

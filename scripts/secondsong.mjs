#!/usr/bin/env node
/**
 * A set played from files: is the second song heard?
 *
 *   npm run secondsong              # builds, then about a minute
 *   npm run secondsong -- --break   # the fix taken away: must go red
 *
 * PLAN.md 14s, row 14 of the Gate A list (54n-A). The show hears a music
 * file through the element that plays it. In Chromium (the site, the Electron
 * app) that is the element's own `captureStream()`, a new stream each time it
 * is asked for. WebKit has no `captureStream` on a media element, so in the
 * native Mac app and on an iPhone `musicStream` (src/app/useSoundSource.ts)
 * takes the other road: the element through an AudioContext to a stream
 * destination, made once and kept, because an element may be given to
 * `createMediaElementSource` only once.
 *
 * What was wrong, read in the code and then measured here (2026-12-19): the
 * kept destination's stream was handed out again for every song, and
 * `startMusic` stops the tracks of the stream the show was hearing before it
 * loads the next file. A stopped track is ended for good. So song one was
 * heard, and every song after it played aloud to a show that heard nothing:
 * before the fix this harness read the second file at energy 0.0000 with the
 * first at well over 0.1.
 *
 * So this plays three files the way a hand does (the file input the Sound
 * panel's "Play a file" opens), with `captureStream` taken off the element
 * so Chromium walks WebKit's road, and asks what the show hears
 * (`chromaglassCastState().audio`, the reading the plate is driven by):
 *
 *   - the first file is heard (the control: else the rest is a reading of nothing)
 *   - the second file is heard once it starts
 *   - and a third, so "the second" is not a special case of a fix that
 *     works once
 *   - paused, the show hears nothing: the level read is the file's and not
 *     some other source's
 *
 * The same three files again on that road with the music's context
 * suspended as it is made (WebKit does not run a context made outside a tap
 * until it is resumed): the page's `resume()` is what makes any file heard
 * there, and without it the first file reads nothing.
 *
 * And the same three files with `captureStream` left alone, the road the
 * site and the Electron app take, so the fix for one road is not paid for by
 * the other.
 *
 * The controls: with `captureStream` off, the page really did make a media
 * element source and a stream destination (else the fallback was not the
 * road walked and the pass means nothing); with it on, it made none.
 *
 * What this cannot say: that WKWebView's own AudioContext behaves as
 * Chromium's does here (a context made outside a tap may start suspended
 * there). That reading is the Mac's: docs/plan/needs/14s-2-mac.md.
 *
 * No GPU: it reads what the show hears, not the plate.
 */
import { chromium } from 'playwright';
import { spawn, spawnSync } from 'node:child_process';
import { launchChromium, port } from './chromium.mjs';

const PORT = port(4931, 'SECONDSONG_PORT');
/**
 * `--break` takes the fix away from under the page, to show the lines go red
 * without it. It cannot edit the built page, so it makes the browser behave
 * as if the fix's two calls did nothing: on the first road a later
 * `createMediaStreamDestination` hands back the first one (whose track the
 * page stopped when the file changed, which is the deafness reported), and on
 * the suspended road `resume()` on the music's context resolves without
 * resuming. The road with `captureStream` is left alone and stays green.
 */
const BREAK = process.argv.includes('--break');
const results = [];
const check = (name, ok, detail = '') => {
  results.push({ name, ok: !!ok });
  console.log(`${ok ? ' ok ' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
};

// On CI an earlier step has built dist/; anywhere else build it, so a stale
// build is never what is measured.
if (!process.env.CI) {
  const b = spawnSync('npm', ['run', 'build'], { stdio: ['ignore', 'ignore', 'inherit'] });
  if (b.status !== 0) { check('the site builds', false, `exit ${b.status}`); process.exit(1); }
}

/**
 * A steady tone as a WAV file: sixteen-bit mono, loud from its first sample,
 * so a song is "heard" or not within a second of starting and the reading
 * does not wait on a track's quiet opening. Half a minute, longer than a
 * pass spends on one file, so a file never ends under the reading.
 */
function tone(hz, seconds = 30, rate = 16000) {
  const n = seconds * rate;
  const buf = Buffer.alloc(44 + n * 2);
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + n * 2, 4); buf.write('WAVEfmt ', 8);
  buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(rate, 24); buf.writeUInt32LE(rate * 2, 28); buf.writeUInt16LE(2, 32); buf.writeUInt16LE(16, 34);
  buf.write('data', 36); buf.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) buf.writeInt16LE(Math.round(Math.sin(2 * Math.PI * hz * i / rate) * 0.5 * 32767), 44 + i * 2);
  return buf;
}
const SONGS = [
  { name: 'first.wav', mimeType: 'audio/wav', buffer: tone(220) },
  { name: 'second.wav', mimeType: 'audio/wav', buffer: tone(330) },
  { name: 'third.wav', mimeType: 'audio/wav', buffer: tone(440) },
];
/** Louder than this is a song heard; the tone reads far above it and silence at zero. */
const HEARD = 0.02;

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

const browser = await launchChromium(chromium);

/**
 * One road: three files played one after another, what the show heard of each.
 * `suspended` is WebKit's other difference: a context made outside a tap does
 * not run until it is resumed. Here the music's context is suspended by hand
 * in the same call that makes its element source, before the page's own code
 * goes on, so the page meets a context that will not run unless the page
 * resumes it. Without the page's `resume()` this road hears no file at all.
 */
async function road(label, withCapture, suspended = false) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  page.setDefaultTimeout(30_000);
  page.on('pageerror', (e) => console.log('  [pageerror]', e.message.slice(0, 200)));
  await page.addInitScript(({ keep, suspended, broken }) => {
    localStorage.setItem('chromaglass-desk-mode', 'perform');
    // WebKit's road: no stream of the element's own to take.
    if (!keep) {
      delete HTMLMediaElement.prototype.captureStream;
      delete HTMLMediaElement.prototype.mozCaptureStream;
    }
    // What the page built to hear the element, counted as it is built.
    window.__made = { sources: 0, destinations: 0 };
    // The music's context is the one an element source is made on: marked, so
    // only it is suspended or (under --break) left unresumed, and the show's
    // own listening context is never touched.
    const music = new WeakSet();
    const src = AudioContext.prototype.createMediaElementSource;
    AudioContext.prototype.createMediaElementSource = function (...a) {
      window.__made.sources++;
      music.add(this);
      window.__musicCtx = this;
      if (suspended) { window.__made.suspends = (window.__made.suspends ?? 0) + 1; void this.suspend(); }
      return src.apply(this, a);
    };
    const dest = AudioContext.prototype.createMediaStreamDestination;
    let first = null;
    AudioContext.prototype.createMediaStreamDestination = function (...a) {
      if (broken && !keep && !suspended && first) return first;
      window.__made.destinations++;
      const made = dest.apply(this, a);
      first = first ?? made;
      return made;
    };
    if (broken && suspended) {
      const resume = AudioContext.prototype.resume;
      AudioContext.prototype.resume = function (...a) { return music.has(this) ? Promise.resolve() : resume.apply(this, a); };
    }
  }, { keep: withCapture, suspended, broken: BREAK });
  await page.goto(`http://localhost:${PORT}/?debug&gpu=mid&tier=local&look=classic`, { waitUntil: 'load' });
  await page.waitForFunction(() => typeof window.chromaglassCastState === 'function'
    && !!document.querySelector('[data-testid="music-file-input"]'), null, { timeout: 60_000 });
  const has = await page.evaluate(() => typeof document.createElement('audio').captureStream === 'function');
  check(`${label}: the element ${withCapture ? 'has a' : 'has no'} stream of its own to give`, has === withCapture,
    has ? 'captureStream is there' : 'captureStream is gone');

  /** The loudest and the quietest the show heard over `ms`, and how many readings that was. */
  const listen = async (ms) => {
    let loudest = 0, quietest = Infinity, reads = 0;
    for (let t = 0; t < ms; t += 200) {
      await page.waitForTimeout(200);
      const e = await page.evaluate(() => window.chromaglassCastState().audio?.energy ?? null);
      if (e === null) continue;
      reads++;
      loudest = Math.max(loudest, e);
      quietest = Math.min(quietest, e);
    }
    return { loudest, quietest, reads };
  };
  const said = (r) => `loudest energy ${r.loudest.toFixed(4)} over ${r.reads} reads`;
  const playing = () => page.evaluate(() => {
    const el = [...document.querySelectorAll('audio')].find((a) => a.src);
    return el ? { paused: el.paused, t: el.currentTime } : null;
  });

  // The door the native soak reads (src/app/soundDoor.ts, PLAN 54r-1n-s6), held
  // here to a page whose sound is known: it has to read a song that is heard as
  // running, live and above zero, or its word on a silent soak means nothing.
  // The loudest of ten looks over half a second, as the soak takes the loudest of
  // a minute's: the first look only hangs the meter and answers null.
  const door = () => page.evaluate(async () => {
    let said = window.chromaglassSound(), peak = null;
    for (let i = 0; i < 10; i++) {
      await new Promise((r) => { setTimeout(r, 50); });
      said = window.chromaglassSound();
      if (said.road?.peak != null) peak = Math.max(peak ?? 0, said.road.peak);
    }
    if (said.road) said.road.peak = peak;
    return said;
  });
  const heard = [];
  let atThird = null;
  for (const [i, song] of SONGS.entries()) {
    await page.setInputFiles('[data-testid="music-file-input"]', song);
    // The player's own word that this file is the one on, before listening.
    await page.waitForFunction((n) => (document.querySelector('[data-testid="music-player"]')?.textContent ?? '').includes(n),
      song.name.replace('.wav', ''), { timeout: 15_000 });
    // Let the song before it fall out of the reading: what is asked is what
    // the show hears once this one has started, not the tail of the last.
    await page.waitForTimeout(1500);
    const r = await listen(3000);
    const el = await playing();
    atThird = await door();
    heard.push(r);
    const which = ['the first file is heard (the control)', 'the second file is heard once it starts', 'and the third'][i];
    check(`${label}: ${which}`, r.reads > 0 && r.loudest > HEARD && !!el && !el.paused && el.t > 0,
      `${said(r)}; the element ${el ? (el.paused ? 'is paused' : `plays, at ${el.t.toFixed(1)} s`) : 'is not there'}`);
  }

  // Paused, nothing: the level above was the file's.
  await page.click('[data-testid="music-play"]');
  await page.waitForTimeout(2500);
  const quiet = await listen(1500);
  check(`${label}: paused, the show hears nothing, so the level read was the file's`,
    quiet.reads > 0 && quiet.loudest < HEARD / 4,
    `loudest energy ${quiet.loudest.toFixed(4)} over ${quiet.reads} reads`);

  const still = await door();
  const r = atThird.road;
  check(`${label}: the sound door says the same, playing and paused`,
    atThird.element?.d > 0 && !atThird.element.paused && !atThird.element.muted && atThird.element.error === null
      && atThird.ear.stream === 'live' && atThird.ear.context?.state === 'running' && still.element?.paused === true
      && (withCapture ? r === null : r?.state === 'running' && r.track === 'live' && r.peak > 0.01 && atThird.ear.same === true && still.road.peak !== null && still.road.peak < 0.001),
    JSON.stringify({ playing: atThird, pausedPeak: still.road?.peak ?? null }));

  // A context that stops under a playing song keeps its last samples, and the
  // meter on it hands them back for as long as anybody asks: a dead road that
  // reads loud. The door has to say null there, and the state beside it why.
  if (!withCapture) {
    await page.click('[data-testid="music-play"]');
    await page.waitForTimeout(1000);
    const before = await door();
    await page.evaluate(() => window.__musicCtx.suspend());
    const cut = await door();
    check(`${label}: its context stopped mid-song, the door gives no level and says it is suspended`,
      before.road?.peak > 0.01 && cut.road?.state === 'suspended' && cut.road.peak === null,
      `${before.road?.peak ?? null} before, ${cut.road?.peak ?? null} and ${cut.road?.state} after`);
  }

  const made = await page.evaluate(() => window.__made);
  if (withCapture) {
    check(`${label}: the page built nothing to hear it with (the element's own stream was the road)`,
      made.sources === 0, `${made.sources} element sources, ${made.destinations} stream destinations`);
  } else {
    // One source for the one element, and a destination for every file: the
    // page stops the stream's track when the file changes, so a destination
    // kept from the file before is a dead one (before the fix: 1; now: 3).
    check(`${label}: the page really walked the other road, one element source and a destination for each file`,
      made.sources === 1 && made.destinations >= SONGS.length, `${made.sources} element source${made.sources === 1 ? '' : 's'}, ${made.destinations} stream destination${made.destinations === 1 ? '' : 's'} for ${SONGS.length} files`);
    if (suspended) {
      check(`${label}: the music's context really was suspended under the page`, made.suspends === 1,
        `suspended ${made.suspends ?? 0} time${made.suspends === 1 ? '' : 's'}, as its element source was made`);
    }
  }
  await context.close();
  return heard;
}

try {
  await road('no captureStream (the native app, an iPhone)', false);
  await road('no captureStream, and a context that does not run until resumed', false, true);
  await road('captureStream (the site, the Electron app)', true);
} catch (err) {
  check('the run completed', false, String(err).split('\n')[0]);
} finally {
  await browser.close();
  stop();
}

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} second-song checks passed`);
process.exit(failed.length ? 1 : 0);

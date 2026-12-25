#!/usr/bin/env node
/**
 * The gig soak, headless (PLAN.md 54r-1a): the Mac app played for three
 * hours with the stream on, and every pass mark printed, red ones included.
 *
 *   npm run soak                          # three hours (builds first)
 *   npm run soak -- --minutes 20          # a short one: the slopes are skipped, said so
 *   npm run soak -- --packaged            # the app as packed in desktop/release (the show's candidate)
 *   npm run soak -- --out ~/cg-scratch/soak-1
 *
 * On the Air, under the film lock, since it holds the GPU for hours:
 *
 *   node ~/cg-scratch/bin/maclock.mjs run --timeout 12600 --label soak -- npm run soak -- --out ~/cg-scratch/soak/<run>
 *
 * Why it exists: nothing before it ran longer than fourteen seconds a rung,
 * cold, in Chromium (54r-1's "today"), and the longest stream seen was 42
 * minutes (37x-4h). A show is three hours of one window, one GPU and one
 * socket, and what goes wrong in hour two (a heap that grows, a frame that
 * gets slower, an ear that goes deaf on the fourth song, a Mac that gets hot
 * and slows) is never seen by a check that opens the app, reads it once and
 * shuts it.
 *
 * What it does, as a show does: opens the app (desktop/, or the packed app)
 * on a Pro licence with the network refused, as `npm run desktop` does; plays
 * the songs that ship with the show one after another (four, about 46 minutes
 * a round, so the run plays about sixteen songs and every change of song is a
 * chance for 14s's deafness); changes the look every few minutes with Go, the
 * show's own fade, through five looks that cover the solvers (dye, film, oil,
 * the chemical clock, the ferrofluid; the lamp, the sixth, is on hold, PLAN
 * 54r-1n-n); and streams the plate and the
 * show's sound at 1080p30 to a local RTMP listener (scripts/rtmpListener.mjs,
 * told to keep nothing, since three hours of tags is tens of gigabytes).
 *
 * What it reads, each minute, written as a line to `minutes.jsonl` as it goes
 * (so a run cut short, or a session swept while it runs, still leaves what it
 * saw):
 *
 *   frames      every frame's time, from the page's own requestAnimationFrame,
 *               which the plate draws on: the minute's median, 99th percentile
 *               and worst; the look and the grid the governor had it on
 *   memory      the working set of every Electron process (app.getAppMetrics),
 *               and the page's JavaScript heap
 *   reloads     the show window loading again, a renderer or the GPU process
 *               gone (main process events), the page crashing
 *   the ear     four reads a second of the app's own ear (chromaglassCastState:
 *               its deaf flag, its spectrum), against the song's <audio>
 *   temperature Electron's thermal state, and `pmset -g therm` on a Mac
 *   the stream  frames and sound at the listener, its longest gap, and the
 *               client's own readings: each destination's skew of sound
 *               against picture (avSkewSeconds), seconds behind, drops and
 *               reconnects, and the audio encoder's queue (audioQueue)
 *
 * The marks themselves are sums in scripts/soakmarks.mjs, checked against
 * hand-made series by `npm run soakmarks`; their comment says what each
 * means. At the end: `report.json` (the marks, the counts), then a file `done`
 * written last, so whoever reads the folder knows the run finished.
 *
 * What it does not do (54r-1b, the pass on a projector): a phone linked, MIDI
 * clock in, Record on for an hour, Wi-Fi off for ten minutes. And headless
 * means nobody is watching: the window is open on the Mac's screen, but no
 * one judges the plate, only its numbers.
 *
 * Needs `npm --prefix desktop install` once. On Linux with no display it runs
 * itself under xvfb-run, where the plate is software WebGPU (CLAUDE.md): the
 * plumbing runs, the numbers are not a Mac's.
 */
import { _electron as electron } from 'playwright';
import { untilMacDeployDone } from './macdeploy.mjs';
import { acquireFilmLock } from './maclock.mjs';
import { spawnSync } from 'node:child_process';
import { appendFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { createServer } from 'node:net';
import { createSocket } from 'node:dgram';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { signLicenseKey } from '../server/license-key.js';
import { startRtmpListener } from './rtmpListener.mjs';
import { describeTag } from '../desktop/rtmp.js';
import { judge, minuteOfFrames, gaps, STREAM_GAP_SECONDS, WARMUP_MINUTES } from './soakmarks.mjs';

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const DESKTOP = join(REPO, 'desktop');
const isMac = process.platform === 'darwin';
const arg = (name, d) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : d; };
const PACKAGED = process.argv.includes('--packaged');
const MINUTES = Number(arg('--minutes', 180));
const OUT = resolve(arg('--out', join(REPO, 'scratch', `soak-${new Date().toISOString().replace(/[:.]/g, '-')}`)));
const [WIDTH, HEIGHT] = arg('--size', '1920x1080').split('x').map(Number);
const FPS = Number(arg('--fps', 30));
/** Minutes a look holds before Go fades to the next. */
const LOOK_MINUTES = Number(arg('--look-minutes', 6));
/*
  Five looks, one for each kind of solver the show leans on, so a leak or a
  slowing that only one of them has is played into: the dye (classic), the
  thin film (soap-film), the oil (oil-and-water), the chemical clock and the
  ferrofluid (ferro-paint). The lamp's heat (lava-lamp) was the sixth until
  the look went on hold on 2026-12-25 (src/lib/lavaHold.ts); put it back here
  when it comes off hold. Checked against
  src/presets.ts below, so a renamed look fails the run before it starts
  rather than playing three hours of the wrong one.
*/
const LOOKS = arg('--looks', 'classic,soap-film,oil-and-water,chemical-clock,ferro-paint').split(',');
const SONGS = ['/music/ambisphere-c.mp3', '/music/rainy-days.mp3', '/music/ambisphere-d.mp3', '/music/ambisphere-e.mp3'];
const QUERY = '?debug&look=classic';
const KEY = 'soak-stream-key';

// A Linux box with no display: the same run, under a virtual one (as `npm run desktop`).
if (process.platform === 'linux' && !process.env.DISPLAY && !process.env.SOAK_UNDER_XVFB) {
  const r = spawnSync('xvfb-run', ['-a', '-s', '-screen 0 1440x900x24', process.execPath, ...process.argv.slice(1)], {
    stdio: 'inherit', env: { ...process.env, SOAK_UNDER_XVFB: '1' },
  });
  if (r.error) { console.error(`FAIL  no display, and xvfb-run could not be started: ${r.error.message}`); process.exit(1); }
  process.exit(r.status ?? 1);
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
/*
  Every question to the page or the main process is given twenty seconds.
  The first cloud run hung for good on one: the plate in software WebGPU
  holds the page's thread for many seconds, and an answer that never came
  stopped the run with no marks printed. On the Mac a page that does not
  answer in twenty seconds is a frozen show, which is what the soak is for:
  each one is written down (`hangs`) and counted with the reloads, and so
  is a question refused (check-skeptic: a refusal read as "nothing
  happened" hid a closed window).
*/
const ASK_MS = 20_000;
const hangs = [];
const ask = (what, p) => {
  let timer;
  const late = new Promise((r) => { timer = setTimeout(() => { hangs.push({ at: Date.now(), what: `no answer in ${ASK_MS / 1000} s (${what})` }); r(null); }, ASK_MS); });
  // A refusal (a context destroyed, a window closed, a hook that threw) is no answer either, and is counted as one.
  const answered = Promise.resolve(p).catch((e) => { hangs.push({ at: Date.now(), what: `${what} refused: ${String(e?.message ?? e).split('\n')[0].slice(0, 120)}` }); return null; });
  return Promise.race([answered, late]).finally(() => clearTimeout(timer));
};
const fmt = (n, d = 1) => (n === null || n === undefined || !Number.isFinite(n) ? '?' : Number(n).toFixed(d));

// The looks are spread over src/presets*.ts (Soap Film moved to presetsSoap.ts on 12-23), so every file of the family is read.
const presets = readdirSync(join(REPO, 'src')).filter((f) => /^presets\w*\.ts$/.test(f)).map((f) => readFileSync(join(REPO, 'src', f), 'utf8')).join('\n');
const unknown = LOOKS.filter((l) => !presets.includes(`id: '${l}'`));
if (unknown.length) { console.error(`FAIL  no such look in src/presets*.ts: ${unknown.join(', ')}`); process.exit(1); }
/*
  Lava Lamp and the looks made from it are on hold (src/lib/lavaHold.ts, PLAN 54r-1n-n): a
  show cannot reach them, and asked for by name the app plays a stand-in. So a soak asked to
  play one would read hours of the stand-in under the held look's name; it stops here instead,
  and the default cycle above plays the five looks a show can reach. The held ids are read
  from the file's own table, so a look put on or taken off hold needs no edit here.
*/
const holdText = readFileSync(join(REPO, 'src', 'lib', 'lavaHold.ts'), 'utf8');
const holdTable = holdText.match(/LAVA_HELD[^{]*\{([^}]*)\}/)?.[1] ?? '';
const held = [...holdTable.matchAll(/'([\w-]+)':/g)].map((m) => m[1]);
const onHold = !/export const LAVA_ON_HOLD = false\b/.test(holdText);
if (!held.length) { console.error('FAIL  no held looks read from src/lib/lavaHold.ts: its table moved, so this check reads nothing'); process.exit(1); }
const heldAsked = onHold ? LOOKS.filter((l) => held.includes(l)) : [];
if (heldAsked.length) { console.error(`FAIL  on hold, a show cannot play: ${heldAsked.join(', ')} (src/lib/lavaHold.ts)`); process.exit(1); }
if (!existsSync(join(REPO, 'dist', 'index.html'))) { console.error('FAIL  no build in dist/: run "npm run build" first (npm run soak does)'); process.exit(1); }

/** The Electron to run: as `npm run desktop` finds it (scripts/desktop.mjs, whichApp). */
function whichApp() {
  if (PACKAGED) {
    const release = join(DESKTOP, 'release');
    const found = [];
    if (existsSync(release)) {
      for (const d of readdirSync(release)) {
        const app = join(release, d, 'ChromaGlass.app', 'Contents', 'MacOS', 'ChromaGlass');
        if (isMac && existsSync(app)) found.push(app);
        const bin = join(release, d, 'chromaglass-desktop');
        if (!isMac && existsSync(bin)) found.push(bin);
      }
    }
    if (!found.length) { console.error(`FAIL  no packed app in ${release}: run "npm --prefix desktop run pack" first`); process.exit(1); }
    return { executablePath: found[0], args: [], label: `packed: ${found[0].slice(REPO.length + 1)}` };
  }
  try {
    return { executablePath: createRequire(join(DESKTOP, 'package.json'))('electron'), args: [DESKTOP], label: 'from the repo: desktop/ with dist/' };
  } catch {
    console.error('FAIL  Electron is not installed for desktop/: run "npm --prefix desktop install" once');
    process.exit(1);
  }
}
const freePort = (type) => new Promise((done, fail) => {
  if (type === 'udp') {
    const s = createSocket('udp4');
    s.once('error', fail);
    s.bind(0, '0.0.0.0', () => { const { port } = s.address(); s.close(() => done(port)); });
    return;
  }
  const s = createServer();
  s.once('error', fail);
  s.listen(0, '0.0.0.0', () => { const { port } = s.address(); s.close(() => done(port)); });
});

/*
  The licence, as `npm run desktop` holds one (its comment says why): from
  the repo a key signed with a pair made here, which the app is told to trust;
  packed, a key signed with the build's own check key, whose private half is
  DESKTOP_CHECK_PRIVATE_KEY_FILE. Pro, since the stream is a Home feature and
  the show is a Pro one.
*/
const licPair = await crypto.subtle.generateKey({ name: 'Ed25519' }, true, ['sign', 'verify']);
const LIC_PUBLIC = JSON.stringify(await crypto.subtle.exportKey('jwk', licPair.publicKey));
const LIC_PAYLOAD = { id: 'soak-check-pro', tier: 'pro', email: 'soak-check@example.com' };
let LIC_KEY = await signLicenseKey(LIC_PAYLOAD, await crypto.subtle.exportKey('jwk', licPair.privateKey));
if (PACKAGED) {
  const file = process.env.DESKTOP_CHECK_PRIVATE_KEY_FILE;
  if (!file || !existsSync(file)) {
    console.error('FAIL  the packed app opens only on a key it trusts: pack with CHROMAGLASS_BUILD_CHECK_KEY and pass its private half as DESKTOP_CHECK_PRIVATE_KEY_FILE');
    process.exit(1);
  }
  LIC_KEY = await signLicenseKey(LIC_PAYLOAD, readFileSync(file, 'utf8'));
}

const app = whichApp();
const PORT = await freePort('tcp');
const OSC_PORT = await freePort('udp');
const profile = mkdtempSync(join(tmpdir(), 'cg-soak-'));
mkdirSync(OUT, { recursive: true });
for (const f of ['minutes.jsonl', 'report.json', 'done']) rmSync(join(OUT, f), { force: true });
const env = {
  ...process.env,
  PORT: String(PORT),
  OSC_PORT: String(OSC_PORT),
  CHROMAGLASS_USER_DATA: profile,
  CHROMAGLASS_OFFLINE: '1',
  CHROMAGLASS_QUERY: QUERY,
  CHROMAGLASS_REQUIRE_SIGNIN: '1',
  ...(PACKAGED ? {} : { LICENSE_PUBLIC_KEY: LIC_PUBLIC }),
  CHROMAGLASS_LICENSE_KEY: LIC_KEY,
  ...(isMac ? {} : { CHROMAGLASS_SOFTWARE_WEBGPU: '1' }),
};
delete env.SHOW_KEY;

console.log(`The soak: ${MINUTES} minutes of the app ${app.label}, streaming ${WIDTH}x${HEIGHT} at ${FPS} fps to a local listener;`);
console.log(`looks ${LOOKS.join(', ')}, ${LOOK_MINUTES} minutes each; songs ${SONGS.map((s) => s.split('/').pop()).join(', ')} in turn. Out: ${OUT}\n`);

await untilMacDeployDone('npm run soak');
// Held for the whole run and a half hour past it: a lock that went stale mid-soak would let a film take the GPU.
const release = await acquireFilmLock({ label: 'npm run soak', timeoutSec: MINUTES * 60 + 1800 });

// ── The listener: counted as it lands, nothing kept ─────────────────────
const listener = await startRtmpListener({ keep: false });
const stream = { frames: 0, audio: 0, keyframes: 0, arrivals: [], lastVideoTs: null, lastAudioTs: null, minuteFrames: 0, minuteAudio: 0, publishes: 0, ended: 0 };
let firstArrival = null, lastArrival = null, longestGapMs = 0, gapsOver = 0;
listener.on('publish', (s) => { if (s.key === KEY) stream.publishes++; });
listener.on('end', (s) => { if (s.key === KEY) stream.ended++; });
listener.on('tag', (conn, tag) => {
  if (conn.key !== KEY) return;
  const d = describeTag(tag.type, tag.body);
  if (d.header) return;
  if (d.kind === 'video') {
    stream.frames++; stream.minuteFrames++;
    if (d.key) stream.keyframes++;
    stream.lastVideoTs = tag.timestamp;
    if (firstArrival === null) firstArrival = tag.at;
    if (lastArrival !== null) {
      const g = tag.at - lastArrival;
      if (g > longestGapMs) longestGapMs = g;
      if (g > STREAM_GAP_SECONDS * 1000) gapsOver++;
    }
    lastArrival = tag.at;
  } else if (d.kind === 'audio') {
    stream.audio++; stream.minuteAudio++;
    stream.lastAudioTs = tag.timestamp;
  }
});

// ── The app ─────────────────────────────────────────────────────────────
const electronApp = await electron.launch({
  executablePath: app.executablePath,
  args: [...app.args, ...(process.platform === 'linux' ? ['--no-sandbox'] : [])],
  env,
  timeout: 60_000,
});
const reloads = [];
const t0 = Date.now();
const sinceStart = () => (Date.now() - t0) / 1000;
let exitCode = 1;
let stopping = false;
const finish = async (why) => {
  if (stopping) return;
  stopping = true;
  console.log(`\nstopping: ${why}`);
};
for (const s of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(s, () => { void finish(s); });

/*
  The page's half: frame times from requestAnimationFrame, and the ear four
  times a second, each kept until the run drains it once a minute. Installed
  now and on every later load (addInitScript), so a reload is counted and
  the reading carries on after it rather than going quiet.
*/
const PAGE_SAMPLER = () => {
  if (window.__soak) return;
  const s = { dts: [], secs: [], cur: null, last: null };
  window.__soak = s;
  const frame = (now) => {
    if (s.last !== null) s.dts.push(now - s.last);
    s.last = now;
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  setInterval(() => {
    const el = document.querySelector('audio');
    const cs = window.chromaglassCastState?.();
    const sec = Math.floor(performance.timeOrigin / 1000 + performance.now() / 1000);
    const playing = !!el && !el.paused && !el.ended && el.readyState >= 2;
    const fd = cs?.audio?.frequencyData;
    let silent = !!fd;
    if (fd) for (let i = 0; i < fd.length; i++) if (fd[i] !== 0) { silent = false; break; }
    const deaf = !!cs?.ear?.deaf;
    // No hook, no reading, no spectrum: the ear was not read, which is never the same as an ear that heard.
    const heard = !!(cs && cs.ear && fd);
    if (!s.cur || s.cur.t !== sec) {
      if (s.cur) s.secs.push(s.cur);
      s.cur = { t: sec, playing: false, deaf: false, silent: true, heard: true, reads: 0, pos: null, dur: null, song: null };
    }
    const c = s.cur;
    c.reads++;
    if (playing) { c.playing = true; c.pos = el.currentTime; c.dur = el.duration; c.song = (el.currentSrc || el.src).split('/').pop(); }
    if (playing && deaf) c.deaf = true;
    if (playing && !heard) c.heard = false;
    if (!(playing && silent)) c.silent = false;
  }, 250);
};

let page;
try {
  page = await electronApp.firstWindow({ timeout: 60_000 });
  await page.addInitScript(PAGE_SAMPLER);
  await page.waitForSelector('#liquid-canvas', { state: 'attached', timeout: 120_000 });
  // The first load done before listening, so every 'load' heard after it is a reload.
  await page.waitForLoadState('load');
  page.on('load', () => reloads.push({ t: sinceStart(), what: 'the show window loaded again' }));
  page.on('crash', () => reloads.push({ t: sinceStart(), what: 'the page crashed' }));
  page.on('close', () => { if (!stopping) reloads.push({ t: sinceStart(), what: 'the show window closed' }); });
  await page.evaluate(PAGE_SAMPLER);
  // The main process's own word on lost processes (a GPU process restart is seconds of dark even when the window stays).
  await electronApp.evaluate(({ app: a }) => {
    globalThis.__soakGone = [];
    a.on('child-process-gone', (_e, d) => globalThis.__soakGone.push({ at: Date.now(), what: `the ${d.type} process gone (${d.reason})` }));
    a.on('render-process-gone', (_e, _wc, d) => globalThis.__soakGone.push({ at: Date.now(), what: `a renderer gone (${d.reason})` }));
  });

  // The plate drawing, then the stream started on a key kept by name where the machine keeps one.
  await page.waitForFunction(() => typeof window.chromaglassGo === 'function' && typeof window.chromaglassMusic === 'function' && !!window.__cgLive, null, { timeout: 120_000 });
  await page.evaluate((src) => window.chromaglassMusic(src), SONGS[0]);
  let songIndex = 0;
  // The dark before the first frame and after the last are gaps too (check-skeptic): timed from here and to the end.
  const goLiveAt = Date.now();
  const started = await page.evaluate(async ({ url, key, w, h, fps }) => {
    const live = window.__cgLive;
    let dest = { name: 'soak', url, key };
    try { await live.keys.set('soak', key); dest = { name: 'soak', url, keyName: 'soak' }; } catch { /* a box with no keyring: the repo's app takes the key itself */ }
    try { return { state: await live.start({ destinations: [dest], width: w, height: h, fps }) }; } catch (e) { return { error: e.message }; }
  }, { url: listener.url, key: KEY, w: WIDTH, h: HEIGHT, fps: FPS });
  if (started.error) console.log(`FAIL  the stream did not start: ${started.error}`);
  const streamStartedAt = Date.now();

  const minutes = [];
  const seconds = [];
  let lookIndex = 0, lookSince = Date.now();
  let lastMinuteAt = Date.now();
  let lastThermal = null;
  let lastLive = null;
  const thermalOf = async () => {
    let state = null;
    state = await ask('the thermal state', electronApp.evaluate(({ powerMonitor }) => powerMonitor.getCurrentThermalState?.() ?? null));
    let pmset = null;
    if (isMac) {
      const r = spawnSync('pmset', ['-g', 'therm'], { encoding: 'utf8', timeout: 5000 });
      const limit = /CPU_Speed_Limit\s*=\s*(\d+)/.exec(r.stdout ?? '');
      pmset = limit ? `speed limit ${limit[1]}%` : null;
    }
    /*
      A reading is the thermal state Electron gives, or a speed limit pmset
      printed. On Apple silicon pmset often prints only "No thermal warning
      level has been recorded", which is not a reading (check-skeptic): with
      no state from Electron that minute is unknown. A speed limit under 100%
      with no state is the Mac slowing itself for heat: 'fair'.
    */
    const real = state && state !== 'unknown' ? state : null;
    return { state: real ?? (pmset ? (/speed limit 100%/.test(pmset) ? 'nominal' : 'fair') : 'unknown'), pmset, raw: state ?? null };
  };

  console.log(' min    p50    p99  worst  frames  look            grid   memory  heap   thermal   stream f/s  skew   aq');
  while (!stopping && sinceStart() < MINUTES * 60) {
    await sleep(5000);
    // The song: when one ends (or stops), the next, as a show's set plays on.
    const audio = await ask('the song asked after', page.evaluate(() => { const el = document.querySelector('audio'); return el ? { ended: el.ended, paused: el.paused, t: el.currentTime } : null; }));
    // A song paused at its very start is one still loading or refused autoplay, not one finished: not skipped past.
    if (audio && (audio.ended || (audio.paused && audio.t > 0))) {
      songIndex = (songIndex + 1) % SONGS.length;
      await ask('the next song', page.evaluate((src) => window.chromaglassMusic(src), SONGS[songIndex]));
    }
    // The look: Go to the next every few minutes, with the show's own four-second fade.
    if (LOOK_MINUTES > 0 && Date.now() - lookSince >= LOOK_MINUTES * 60_000) {
      lookIndex = (lookIndex + 1) % LOOKS.length;
      lookSince = Date.now();
      await ask('Go to the next look', page.evaluate((id) => window.chromaglassGo(id, 4), LOOKS[lookIndex]));
    }
    if (Date.now() - lastMinuteAt < 60_000) continue;
    lastMinuteAt = Date.now();

    const drained = await ask('the minute drained', page.evaluate(() => {
      const s = window.__soak;
      if (!s) return null;
      const out = { dts: s.dts, secs: s.secs, heapMB: performance.memory ? performance.memory.usedJSHeapSize / 1048576 : null };
      s.dts = []; s.secs = [];
      const g = window.chromaglassGovernor?.();
      out.grid = g?.rung?.grid ?? null;
      out.stepRate = g?.stepRate ?? null;
      return out;
    }));
    const metrics = await ask('the app metrics', electronApp.evaluate(({ app: a }) => {
      const m = a.getAppMetrics();
      const gone = globalThis.__soakGone.splice(0);
      // A process with no reading makes the minute's total no reading, not a smaller one.
      const whole = m.length > 0 && m.every((p) => Number.isFinite(p.memory?.workingSetSize));
      return { kb: whole ? m.reduce((s, p) => s + p.memory.workingSetSize, 0) : null, byType: m.map((p) => [p.type, p.memory?.workingSetSize ?? 0]), gone };
    }));
    for (const g of metrics?.gone ?? []) reloads.push({ t: (g.at - t0) / 1000, what: g.what });
    const live = await ask('the stream state', page.evaluate(() => window.__cgLive?.state?.()));
    if (live) lastLive = live;
    const dest = live?.transport?.destinations?.[0] ?? null;
    const thermal = await thermalOf();
    lastThermal = thermal;
    const fr = minuteOfFrames(drained?.dts ?? []);
    for (const s of drained?.secs ?? []) seconds.push({ ...s, t: s.t - t0 / 1000 });
    const row = {
      t: Math.round(sinceStart()), ...fr, look: LOOKS[lookIndex], grid: drained?.grid ?? null, stepRate: drained?.stepRate ?? null,
      memoryMB: Number.isFinite(metrics?.kb) ? metrics.kb / 1024 : null, heapMB: drained?.heapMB ?? null,
      byType: metrics ? Object.fromEntries(metrics.byType.reduce((m, [k, v]) => m.set(k, (m.get(k) ?? 0) + v / 1024), new Map())) : null,
      thermal: thermal.state, pmset: thermal.pmset,
      video: stream.minuteFrames, audio: stream.minuteAudio,
      skew: dest?.avSkewSeconds ?? null, behind: dest?.secondsBehind ?? null, dropped: dest?.videoDropped ?? null, reconnects: dest?.reconnects ?? null,
      audioQueue: live?.audioQueue ?? null, encodeQueue: live?.encodeQueue ?? null, skipped: live?.skipped ?? null, phase: live?.phase ?? null,
      deafSeconds: (drained?.secs ?? []).filter((s) => s.playing && s.deaf).length,
    };
    stream.minuteFrames = 0; stream.minuteAudio = 0;
    minutes.push(row);
    appendFileSync(join(OUT, 'minutes.jsonl'), `${JSON.stringify(row)}\n`);
    console.log(`${String(Math.round(row.t / 60)).padStart(4)} ${fmt(row.p50).padStart(6)} ${fmt(row.p99).padStart(6)} ${fmt(row.worst, 0).padStart(6)} ${String(row.frames).padStart(7)}  ${row.look.padEnd(15)} ${String(row.grid ?? '?').padStart(4)} ${fmt(row.memoryMB, 0).padStart(8)} ${fmt(row.heapMB, 0).padStart(5)}   ${String(row.thermal).padEnd(9)} ${fmt(row.video / 60, 1).padStart(10)} ${fmt(row.skew, 2).padStart(5)} ${String(row.audioQueue ?? '?').padStart(4)}`);
  }

  // ── The marks ─────────────────────────────────────────────────────────
  const final = await ask('the stream state at the end', page.evaluate(() => window.__cgLive?.state?.()));
  const dest = (final ?? lastLive)?.transport?.destinations?.[0] ?? null;
  const streamEndedAt = Date.now();
  const streamSeconds = (streamEndedAt - streamStartedAt) / 1000;
  await ask('the stream stopped', page.evaluate(() => window.__cgLive?.stop?.()));
  await ask('the key removed', page.evaluate(() => window.__cgLive?.keys?.remove?.('soak')));
  const marks = judge({
    minutes, seconds, runSeconds: sinceStart(), reloads: [...reloads, ...hangs.map((h) => ({ t: (h.at - t0) / 1000, what: h.what }))].sort((a, b) => a.t - b.t),
    stream: {
      fps: FPS, seconds: streamSeconds, frames: stream.frames, longestGapMs, gapsOver,
      firstFrameMs: firstArrival === null ? null : firstArrival - goLiveAt, tailMs: lastArrival === null ? null : streamEndedAt - lastArrival,
      reconnects: dest?.reconnects ?? null, phase: (final ?? lastLive)?.phase ?? null,
      error: started.error ?? (final ?? lastLive)?.error ?? (stream.publishes !== 1 ? `${stream.publishes} publishes at the listener` : null),
    },
  });
  console.log('');
  for (const m of marks) console.log(`${m.skipped ? 'skip' : m.ok ? ' ok ' : 'FAIL'}  ${m.name} — ${m.detail}`);
  console.log(`\n${fmt(sinceStart() / 60, 1)} minutes; ${stream.frames} frames and ${stream.audio} sound packets at the listener; the last thermal reading ${lastThermal?.raw ?? '?'}${lastThermal?.pmset ? ` (${lastThermal.pmset})` : ''}; warm-up ${WARMUP_MINUTES} min not fitted`);
  writeFileSync(join(OUT, 'report.json'), JSON.stringify({
    app: app.label, minutes: MINUTES, ranMinutes: sinceStart() / 60, size: `${WIDTH}x${HEIGHT}`, fps: FPS, looks: LOOKS, songs: SONGS,
    marks, reloads, hangs, stream: { frames: stream.frames, audio: stream.audio, keyframes: stream.keyframes, longestGapMs, gapsOver, publishes: stream.publishes },
    finalLive: final ?? lastLive, deaf: seconds.filter((s) => s.playing && (s.deaf || s.silent)).slice(0, 50),
  }, null, 1));
  exitCode = marks.some((m) => !m.ok && !m.skipped) ? 1 : 0;
} catch (e) {
  console.log(`FAIL  the soak stopped: ${e.stack ?? e.message}`);
  exitCode = 1;
} finally {
  if (await ask('the app closed', electronApp.close().then(() => true)) === null) { try { electronApp.process().kill('SIGKILL'); } catch { /* gone */ } }
  await listener.close().catch(() => {});
  release();
  rmSync(profile, { recursive: true, force: true });
  // Last, so a folder with `done` in it is a finished run (the Mac sessions' rule).
  writeFileSync(join(OUT, 'done'), `${new Date().toISOString()} exit ${exitCode}\n`);
}
process.exit(exitCode);

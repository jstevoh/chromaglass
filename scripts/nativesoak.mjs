#!/usr/bin/env node
/**
 * The native app's soak: the Swift app (mac/) plays the show for hours with the
 * stream on, and every minute the stream that lands is opened and listened to.
 *
 *   npm run nativesoak -- --minutes 180 --out ~/cg-scratch/release-train/<ver>
 *   node scripts/nativesoak.mjs --minutes 2 --no-build      (a trial: the plumbing only)
 *
 * Why a new script and not `npm run soak`: soak.mjs drives the Electron app
 * through Playwright, which can ask the page a question whenever it likes. The
 * native app has no such door. Its one way in is `--check-eval <file>`
 * (ShowWindow.swift `runCheck`): the file runs once in the page as the body of
 * an async function, the app prints `RESULT <string>` and quits. So the page's
 * half of the soak is one long question that plays the whole set (songs in
 * turn, Go through the looks, the stream's state read each minute) and gives
 * its minutes back at the end, and this side watches everything that can be
 * watched from outside while it runs: the stream as it lands, and the app's
 * processes. If the app dies or the page hangs, this side sees the stream stop
 * within the minute, and minutes.jsonl says when, even though the page's own
 * rows never come back.
 *
 * What it was made for (12-23): the first native release cut for a show. The
 * stream's sound had a header no player could open (59-24a: WebKit's AAC
 * encoder hands over the whole ES descriptor where the FLV header wants only
 * the AudioSpecificConfig inside it), and soak.mjs and macshell's 10 s stream
 * both counted audio packets, which arrived on time and were unplayable. So
 * here the count is not the check: every minute the sound header and the last
 * five seconds of audio are written as a small FLV, ffprobe must find a sample
 * rate and channels in it, ffmpeg must decode it, and the decoded sound must
 * be louder than silence. A minute that fails any of the three is a failed
 * minute, whatever the packet count says.
 *
 * Which plate: a check launch plays the page plate (WebGPU in the web view)
 * unless CG_METAL_PLATE=1 (PlateChoice.swift, PlateUnderPage.swift
 * `plays(forced:check:)`), and this script sets CG_METAL_PLATE=0 as well, so
 * that a later change of that default cannot quietly move the soak onto the
 * Metal plate. On the Metal plate the stream's picture is the page's empty
 * canvas until 13-native-9c lands, so a soak there would stream black.
 *
 * It builds the site and the app as macshell does (`--no-build` skips that),
 * runs from source (a packed release cannot be driven: the check key is
 * CI-only, release-train brief), and holds the film lock for the run so no
 * film or reading takes the GPU from under it.
 *
 * Writes to --out: minutes.jsonl (a row a minute, as it goes), page.json (the
 * page's own rows, at the end), report.json (the verdict) and `done`.
 * Exit 0 only when the verdict passes.
 */
import { spawn, spawnSync } from 'node:child_process';
import { appendFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { startRtmpListener } from './rtmpListener.mjs';
import { describeTag, flvFile } from '../desktop/rtmp.js';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const pkg = join(root, 'mac');
const arg = (name, d) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : d; };
const MINUTES = Number(arg('--minutes', 180));
const OUT = resolve(arg('--out', join(homedir(), 'cg-scratch', 'nativesoak', new Date().toISOString().replace(/[:.]/g, '-'))));
const [WIDTH, HEIGHT] = arg('--size', '1920x1080').split('x').map(Number);
const FPS = Number(arg('--fps', 30));
const LOOK_MINUTES = Number(arg('--look-minutes', 6));
const NO_BUILD = process.argv.includes('--no-build');
const NO_LOCK = process.argv.includes('--no-lock');
// The same five looks soak.mjs plays, one for each kind of solver the show leans on (Lava Lamp, the sixth, is on hold).
const LOOKS = arg('--looks', 'classic,soap-film,oil-and-water,chemical-clock,ferro-paint').split(',');
const SONGS = ['/music/ambisphere-c.mp3', '/music/rainy-days.mp3', '/music/ambisphere-d.mp3', '/music/ambisphere-e.mp3'];
const QUERY = '?debug&look=classic';
/*
  Silence, for the decoded sound: -60 dBFS RMS over five seconds. The songs'
  quietest passages measure around -35 to -45 dBFS; an encoder fed a silent
  track gives digital zero (-inf) or dither near -90. Sixty sits well clear of
  both, so a quiet bar of music passes and a dead track does not.
*/
const SILENT_DBFS = -60;
// The first minute is the stream starting (the plate warming, the encoder's first keyframe): counted, not judged.
const WARMUP = 1;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/*
  The looks are spread over src/presets*.ts: Soap Film moved to presetsSoap.ts
  on 12-23 (59-15), and the first trial on the MacBook Pro stopped at once with
  "no such look: soap-film" because this read presets.ts alone. Every file of
  the family is read, so a look that moves between them is still found.
*/
const presets = readdirSync(join(root, 'src')).filter((f) => /^presets\w*\.ts$/.test(f)).map((f) => readFileSync(join(root, 'src', f), 'utf8')).join('\n');
const unknown = LOOKS.filter((l) => !presets.includes(`id: '${l}'`));
if (unknown.length) { console.error(`FAIL  no such look in src/presets*.ts: ${unknown.join(', ')}`); process.exit(1); }
/*
  Lava Lamp and the looks made from it are on hold (src/lib/lavaHold.ts, PLAN 54r-1n-n): a
  show cannot reach them, and asked for by name the app plays a stand-in. So a soak asked to
  play one would read hours of the stand-in under the held look's name; it stops here instead,
  and the default cycle above plays the five looks a show can reach. The held ids are read
  from the file's own table, so a look put on or taken off hold needs no edit here.
*/
const holdText = readFileSync(join(root, 'src', 'lib', 'lavaHold.ts'), 'utf8');
const holdTable = holdText.match(/LAVA_HELD[^{]*\{([^}]*)\}/)?.[1] ?? '';
const held = [...holdTable.matchAll(/'([\w-]+)':/g)].map((m) => m[1]);
const onHold = !/export const LAVA_ON_HOLD = false\b/.test(holdText);
if (!held.length) { console.error('FAIL  no held looks read from src/lib/lavaHold.ts: its table moved, so this check reads nothing'); process.exit(1); }
const heldAsked = onHold ? LOOKS.filter((l) => held.includes(l)) : [];
if (heldAsked.length) { console.error(`FAIL  on hold, a show cannot play: ${heldAsked.join(', ')} (src/lib/lavaHold.ts)`); process.exit(1); }
if (process.platform !== 'darwin') { console.error('FAIL  the native app runs on a Mac only'); process.exit(1); }
mkdirSync(OUT, { recursive: true });
const row = (o) => appendFileSync(join(OUT, 'minutes.jsonl'), JSON.stringify(o) + '\n');

// ── Build, as macshell's litInTheApp does ───────────────────────────────
if (!NO_BUILD) {
  for (const [what, cmd, args] of [['the site', 'npm', ['run', 'build']], ['the app', 'swift', ['build', '--package-path', pkg, '--product', 'ChromaGlassNative']]]) {
    console.log(`building ${what}…`);
    const r = spawnSync(cmd, args, { cwd: root, stdio: 'inherit' });
    if (r.status !== 0) { console.error(`FAIL  ${what} did not build`); process.exit(1); }
  }
}
const binDir = spawnSync('swift', ['build', '--package-path', pkg, '--show-bin-path'], { encoding: 'utf8' }).stdout.trim();
const appBin = join(binDir, 'ChromaGlassNative');
if (!existsSync(appBin)) { console.error(`FAIL  no app at ${appBin}: build it (drop --no-build)`); process.exit(1); }
if (!existsSync(join(root, 'dist', 'index.html'))) { console.error('FAIL  no build in dist/ (drop --no-build)'); process.exit(1); }
const sha = spawnSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).stdout.trim();

let release = async () => {};
if (!NO_LOCK) {
  const { acquireFilmLock } = await import('./maclock.mjs');
  // Held for the run and a half hour past it: a lock gone stale mid-soak would let a film take the GPU.
  release = await acquireFilmLock({ label: 'nativesoak.mjs (the native app, 3 h with the stream)', timeoutSec: MINUTES * 60 + 1800 });
}

// ── The stream, as it lands ─────────────────────────────────────────────
/*
  keep:false, so three hours of 1080p is not held in memory: each tag is
  counted as it arrives. What the minute's sound check needs is kept by hand:
  the audio header (sent once, at the start) and a rolling five seconds of
  audio tags; and for the picture, the video header and the newest keyframe.
*/
const listener = await startRtmpListener({ keep: false });
const KEY = 'nativesoak';
const s = { publishes: 0, firstPublishAt: null, ends: 0, video: 0, keyframes: 0, audio: 0, mVideo: 0, mAudio: 0, mKeys: 0, mGapMs: 0, lastTs: null, longestGapMs: 0, gapsOver2s: 0 };
let aHeader = null, vHeader = null, lastKey = null, aCodec = null;
const recentAudio = [];
listener.on('publish', (c) => { if (c.key !== KEY) return; s.publishes++; s.firstPublishAt ??= Date.now(); });
listener.on('end', (c) => { if (c.key === KEY) s.ends++; });
listener.on('tag', (conn, tag) => {
  if (conn.key !== KEY) return;
  const d = describeTag(tag.type, tag.body);
  // `at` is when the tag landed here: the sound and picture checks use only what landed in the last few seconds, so a stream that stopped cannot pass on what it sent before.
  const kept = { type: tag.type, timestamp: tag.timestamp, body: Buffer.from(tag.body), at: tag.at ?? Date.now() };
  if (d.kind === 'audio') {
    aCodec = d.codec;
    if (d.header) { aHeader = kept; return; }
    s.audio++; s.mAudio++;
    recentAudio.push(kept);
    while (recentAudio.length && tag.timestamp - recentAudio[0].timestamp > 5000) recentAudio.shift();
  } else if (d.kind === 'video') {
    if (d.header) { vHeader = kept; return; }
    s.video++; s.mVideo++;
    if (d.key) { s.keyframes++; s.mKeys++; lastKey = kept; }
    /*
      The gap is read from the stream's own clock (the RTMP timestamp the app
      stamps on each frame), not from when the frame landed here. This script
      runs ffmpeg synchronously once a minute, which holds Node's loop for a
      few hundred milliseconds; frames that arrived meanwhile are read in a
      burst, and an arrival clock would show a gap the app never made. A frame
      the app failed to send leaves a hole in its own timestamps either way.
    */
    if (s.lastTs !== null) {
      const g = tag.timestamp - s.lastTs;
      if (g > s.mGapMs) s.mGapMs = g;
      if (g > s.longestGapMs) s.longestGapMs = g;
      if (g > 2000) s.gapsOver2s++;
    }
    s.lastTs = tag.timestamp;
  }
});

/** The last five seconds of sound, opened and decoded as a player would. */
function listen(dir) {
  if (!aHeader) return { ok: false, why: 'no audio header has arrived' };
  // Only packets that landed in the last six seconds: kept ones from before the sound stopped would be heard as if it still played.
  const fresh = recentAudio.filter((t) => Date.now() - t.at < 6000);
  if (fresh.length < 10) return { ok: false, why: `${fresh.length} audio packets landed in the last 6 s` };
  const file = join(dir, 'sound.flv');
  writeFileSync(file, flvFile([aHeader, ...fresh], { video: false }));
  const p = spawnSync('ffprobe', ['-v', 'error', '-show_streams', '-select_streams', 'a', '-of', 'json', file], { encoding: 'utf8', timeout: 20_000 });
  let st = null;
  try { st = JSON.parse(p.stdout).streams?.[0] ?? null; } catch { /* below */ }
  const rate = Number(st?.sample_rate) || 0, channels = Number(st?.channels) || 0;
  if (!(rate > 0 && channels > 0)) return { ok: false, why: `the header does not open: ${st ? `rate ${st.sample_rate}, channels ${st.channels}, profile ${st.profile}` : (p.stderr || 'no stream').trim().split('\n')[0]}` };
  const f = spawnSync('ffmpeg', ['-v', 'error', '-i', file, '-f', 's16le', '-ac', '1', '-ar', '48000', '-'], { maxBuffer: 64 << 20, timeout: 20_000 });
  const pcm = f.stdout ?? Buffer.alloc(0);
  const n = Math.floor(pcm.length / 2);
  /*
    The bar is what the packets hold, not a fixed second. AAC carries 1024
    samples a packet, so the packets sent hold packets·1024/rate seconds; a
    player must get nine tenths of that back, with nothing said on ffmpeg's
    error stream. The review's control: a stream with every packet's body
    scrambled still decoded 1.11 s (ffmpeg exits 0, concealing the rest), which
    a one-second bar passed.
  */
  const expect = Math.floor((fresh.length * 1024 / rate) * 48000);
  const err = (f.stderr ?? Buffer.alloc(0)).toString().trim();
  if (n < 0.9 * expect || err) return { ok: false, rate, channels, why: `decoded ${(n / 48000).toFixed(2)} of ${(expect / 48000).toFixed(2)} s${err ? `: ${err.split('\n')[0]}` : ''}` };
  let sum = 0;
  for (let i = 0; i < n; i++) { const v = pcm.readInt16LE(i * 2) / 32768; sum += v * v; }
  const dbfs = 20 * Math.log10(Math.sqrt(sum / n) || 1e-10);
  return { ok: dbfs > SILENT_DBFS, rate, channels, seconds: n / 48000, dbfs: Math.round(dbfs * 10) / 10, why: dbfs > SILENT_DBFS ? null : `silent (${dbfs.toFixed(1)} dBFS)` };
}

/** The newest keyframe, decoded: the lit plate's bars (macshell part 3), so a black stream cannot pass. */
function look(dir) {
  if (!vHeader || !lastKey) return null;
  // A keyframe that landed long ago is a picture of then: a stream that froze or stopped sending keyframes fails here.
  if (Date.now() - lastKey.at > 10_000) return { ok: false, why: `the newest keyframe landed ${Math.round((Date.now() - lastKey.at) / 1000)} s ago` };
  const file = join(dir, 'frame.flv');
  writeFileSync(file, flvFile([vHeader, { ...lastKey, timestamp: 0 }], { audio: false }));
  const f = spawnSync('ffmpeg', ['-v', 'error', '-i', file, '-frames:v', '1', '-vf', 'scale=160:90', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { maxBuffer: 1 << 20, timeout: 20_000 });
  const px = f.stdout ?? Buffer.alloc(0);
  if (px.length < 160 * 90 * 3) return { ok: false, why: 'the keyframe did not decode' };
  let max = 0, lit = 0, sum = 0, sum2 = 0; const n = px.length / 3;
  for (let i = 0; i < px.length; i += 3) { const hi = Math.max(px[i], px[i + 1], px[i + 2]); const y = 0.2126 * px[i] + 0.7152 * px[i + 1] + 0.0722 * px[i + 2]; if (hi > max) max = hi; if (hi > 8) lit++; sum += y; sum2 += y * y; }
  const spread = Math.sqrt(Math.max(0, sum2 / n - (sum / n) ** 2));
  const ok = max > 64 && lit / n > 0.5 && spread > 4;
  return { ok, max, lit: Math.round((lit / n) * 100) / 100, spread: Math.round(spread * 10) / 10 };
}

/*
  The app's memory and CPU: the app and everything under it, and WebKit's own
  processes (the page runs in one, which macOS starts under launchd, not under
  the app). Only WebKit processes that were not running before the app
  started are counted, so Safari or Mail open on the Mac do not join the sum.
*/
const psRows = () => (spawnSync('ps', ['-axo', 'pid=,ppid=,rss=,pcpu=,comm='], { encoding: 'utf8' }).stdout || '').trim().split('\n').map((l) => { const m = l.trim().match(/^(\d+)\s+(\d+)\s+(\d+)\s+([\d.]+)\s+(.*)$/); return m && { pid: +m[1], ppid: +m[2], rssMB: +m[3] / 1024, cpu: +m[4], comm: m[5] }; }).filter(Boolean);
const webkitBefore = new Set(psRows().filter((p) => /com\.apple\.WebKit\./.test(p.comm)).map((p) => p.pid));
function processes(appPid) {
  const rows = psRows();
  const tree = new Set([appPid]);
  for (let grew = true; grew;) { grew = false; for (const p of rows) if (!tree.has(p.pid) && tree.has(p.ppid)) { tree.add(p.pid); grew = true; } }
  const app = rows.filter((p) => tree.has(p.pid));
  const webkit = rows.filter((p) => /com\.apple\.WebKit\./.test(p.comm) && !webkitBefore.has(p.pid));
  const total = (ps) => ({ rssMB: Math.round(ps.reduce((a, p) => a + p.rssMB, 0)), cpu: Math.round(ps.reduce((a, p) => a + p.cpu, 0)) });
  return { alive: rows.some((p) => p.pid === appPid), app: total(app), webkit: total(webkit), count: app.length };
}

// ── The page's half: one long question ──────────────────────────────────
const question = `
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const out = { rows: [], songs: [], looks: [] };
  for (let i = 0; i < 150 && !(window.__cgLive && window.chromaglassMusic && window.chromaglassGo); i++) await sleep(200);
  const live = window.__cgLive;
  if (!live || !window.chromaglassMusic || !window.chromaglassGo) return JSON.stringify({ error: 'the page has no __cgLive, chromaglassMusic or chromaglassGo' });
  const dbg = () => { try { return window.chromaglassDebug && window.chromaglassDebug(); } catch { return null; } };
  for (let i = 0; i < 240; i++) { const d = dbg(); out.plateFrames = (d && d.webgpu && d.webgpu.frames) || 0; if (out.plateFrames > 60) break; await sleep(250); }
  if (!(out.plateFrames > 60)) return JSON.stringify({ ...out, error: 'the plate did not draw 60 frames in a minute' });
  const SONGS = ${JSON.stringify(SONGS)}, LOOKS = ${JSON.stringify(LOOKS)};
  let song = 0, lookAt = 0;
  try { out.songs.push({ t: 0, song: window.chromaglassMusic(SONGS[0]).src }); } catch (e) { out.songs.push({ t: 0, error: String(e) }); }
  try { await live.keys.set('nativesoak', ${JSON.stringify(KEY)}); out.keychain = 'kept'; } catch (e) { out.keychain = 'refused: ' + e.message; }
  try {
    out.started = await live.start({ destinations: [{ name: 'soak', url: ${JSON.stringify(listener.url)}, keyName: 'nativesoak' }], width: ${WIDTH}, height: ${HEIGHT}, fps: ${FPS} });
  } catch (e) { out.startError = e.message; return JSON.stringify(out); }
  const t0 = performance.now();
  const since = () => (performance.now() - t0) / 1000;
  let nextMinute = 60, lastFrames = (dbg()?.webgpu?.frames) || 0, lastSent = 0;
  // Ninety seconds past the soak: the host counts its minutes from the first publish, a moment after start(), and its last minute must land while the stream still runs.
  while (since() < ${MINUTES * 60 + 90}) {
    await sleep(5000);
    // The song: when one ends (or stops after it began), the next, as a set plays on.
    const el = document.querySelector('audio');
    if (el && (el.ended || (el.paused && el.currentTime > 0))) {
      song = (song + 1) % SONGS.length;
      try { window.chromaglassMusic(SONGS[song]); out.songs.push({ t: Math.round(since()), song: SONGS[song] }); } catch (e) { out.songs.push({ t: Math.round(since()), error: String(e) }); }
    }
    if (${LOOK_MINUTES} > 0 && since() - lookAt >= ${LOOK_MINUTES * 60}) {
      lookAt = since();
      const id = LOOKS[(out.looks.length + 1) % LOOKS.length];
      try { window.chromaglassGo(id, 4); out.looks.push({ t: Math.round(since()), id }); } catch (e) { out.looks.push({ t: Math.round(since()), id, error: String(e) }); }
    }
    if (since() < nextMinute) continue;
    nextMinute += 60;
    const st = await live.state().catch((e) => ({ error: e.message }));
    if (!st) { out.rows.push({ t: Math.round(since()), error: 'state() said nothing is live' }); continue; }
    const dest = (st && st.transport && st.transport.destinations || [])[0] || {};
    const d = dbg();
    const frames = (d && d.webgpu && d.webgpu.frames) || 0;
    out.rows.push({
      t: Math.round(since()), plateFps: Math.round((frames - lastFrames) / 6) / 10, encoded: (st.frames || 0) - lastSent, skipped: st.skipped,
      phase: dest.phase, kbps: dest.kbps, dropped: dest.videoDropped, dropRuns: dest.dropRuns, reconnects: dest.reconnects, skew: dest.avSkewSeconds, behind: dest.secondsBehind,
      audioCodec: st.audioCodec, audioPackets: dest.audioPackets, audioQueue: st.audioQueue, song: el ? { t: Math.round(el.currentTime), paused: el.paused, src: el.currentSrc.split('/').pop() } : null,
      heapMB: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : null, plate: d && d.plate, error: st.error,
    });
    lastFrames = frames; lastSent = st.frames || 0;
  }
  out.stopped = await live.stop().then(() => true, (e) => e.message);
  out.removed = await live.keys.remove('nativesoak').then(() => true, () => false);
  return JSON.stringify(out);
`;

const data = mkdtempSync(join(tmpdir(), 'cg-nativesoak-'));
const file = join(data, 'question.js');
writeFileSync(file, question);
const env = { ...process.env, CHROMAGLASS_REPO: root, CHROMAGLASS_USER_DATA: data, CHROMAGLASS_QUERY: QUERY, CHROMAGLASS_BONJOUR: '0', CG_METAL_PLATE: '0' };
// As macshell's ask: a show key, port or assistant from the shell would change what the app opens on.
for (const k of ['SHOW_KEY', 'PORT', 'CHROMAGLASS_OFFLINE', 'CHROMAGLASS_ASSISTANT', 'CHROMAGLASS_ASSISTANT_FILE']) delete env[k];
// Online, unlike macshell's offline stream: the soak is the show as played, and the songs load from the app's own server either way.
writeFileSync(join(OUT, 'run.json'), JSON.stringify({ sha, minutes: MINUTES, size: `${WIDTH}x${HEIGHT}`, fps: FPS, looks: LOOKS, plate: 'page (CG_METAL_PLATE=0)', started: new Date().toISOString() }, null, 2));

const t0 = Date.now();
let output = '';
// Under caffeinate -dimsu, so the Mac neither sleeps nor dims nor locks its display for three hours; it exits with the app.
const child = spawn('caffeinate', ['-dimsu', appBin, '--check-eval', file], { env, stdio: ['ignore', 'pipe', 'pipe'] });
child.stdout.on('data', (d) => { output += d.toString(); if (output.length > 4e6) output = output.slice(-2e6); });
child.stderr.on('data', (d) => { output += d.toString(); if (output.length > 4e6) output = output.slice(-2e6); });
let exited = null;
child.once('exit', (code, signal) => { exited = { code, signal, at: Date.now() }; });
const deadline = t0 + (MINUTES * 60 + 900) * 1000;

/*
  The minutes count from the stream's first publish, not from the app's
  start: the build of the page, the plate's first sixty frames and the
  encoder's start take a minute or two, and a clock started at the spawn
  judged that start-up as the stream's first minutes (and ended the soak
  that much short of three hours of streaming).
*/
while (!exited && !s.publishes && Date.now() - t0 < 300_000) await sleep(500);
const tStream = s.firstPublishAt ?? Date.now();
console.log(` min  video  keys  audio  gap ms  sound                    picture          app MB  cpu  webkit MB`);
const minutes = [];
let minute = 0;
while (!exited && Date.now() < deadline) {
  await sleep(1000);
  if (Date.now() - tStream < (minute + 1) * 60_000) continue;
  minute++;
  const sound = s.publishes ? listen(data) : { ok: false, why: 'not publishing' };
  const picture = minute % 5 === 1 || minute <= 2 ? look(data) : null;
  const procs = processes(child.pid);
  const r = { minute, at: new Date().toISOString(), video: s.mVideo, keyframes: s.mKeys, audio: s.mAudio, gapMs: s.mGapMs, codec: aCodec, sound, picture, ...procs };
  s.mVideo = 0; s.mAudio = 0; s.mKeys = 0; s.mGapMs = 0;
  minutes.push(r); row(r);
  const snd = sound.ok ? `${sound.dbfs} dBFS ${sound.rate}/${sound.channels}` : `FAIL ${sound.why}`;
  const pic = picture ? (picture.ok ? `lit ${picture.lit} max ${picture.max}` : `FAIL ${picture.why ?? `lit ${picture.lit} max ${picture.max}`}`) : '';
  console.log(`${String(minute).padStart(4)} ${String(r.video).padStart(6)} ${String(r.keyframes).padStart(5)} ${String(r.audio).padStart(6)} ${String(r.gapMs).padStart(7)}  ${snd.slice(0, 24).padEnd(24)} ${pic.slice(0, 16).padEnd(16)} ${String(procs.app.rssMB).padStart(7)} ${String(procs.app.cpu).padStart(4)} ${String(procs.webkit.rssMB).padStart(10)}`);
}
if (!exited) { child.kill('SIGKILL'); await sleep(1000); }
await listener.close();

const line = output.split('\n').find((l) => l.startsWith('RESULT '));
let page = null;
try { page = line ? JSON.parse(line.slice(7)) : null; } catch { page = null; }
writeFileSync(join(OUT, 'page.json'), JSON.stringify(page ?? { said: output.split('\n').slice(-40) }, null, 2));
rmSync(data, { recursive: true, force: true });

// ── The verdict ─────────────────────────────────────────────────────────
const judged = minutes.filter((m) => m.minute > WARMUP && m.minute <= MINUTES);
const need = 0.9 * FPS * 60;
const short = judged.filter((m) => m.video < need);
const unheard = judged.filter((m) => !m.sound.ok);
const dark = judged.filter((m) => m.picture && !m.picture.ok);
const mem = (from, to) => { const xs = judged.filter((m) => m.minute > from && m.minute <= to).map((m) => m.app.rssMB + m.webkit.rssMB); return xs.length ? Math.round(xs.reduce((a, b) => a + b, 0) / xs.length) : null; };
const early = mem(10, 40), late = mem(MINUTES - 30, MINUTES);
const growth = early && late ? Math.round(((late - early) / early) * 100) : null;
const reconnects = page?.rows?.at(-1)?.reconnects;
// The page plate's own pace, every minute after the first: the stream can carry a steady 30 while the plate behind it drops to 20 and the encoder repeats frames.
const pageRows = (page?.rows ?? []).filter((r) => r.t > WARMUP * 60);
const slowPlate = pageRows.filter((r) => !(r.plateFps >= 0.9 * FPS));
const stateless = pageRows.filter((r) => r.error);
// Each look the soak went to, read back off the glass before the next one: a Go that did nothing would otherwise leave six looks played as one.
const looks = (page?.looks ?? []).map((l, i, all) => {
  const until = all[i + 1]?.t ?? Infinity;
  return { ...l, seen: !l.error && pageRows.some((r) => r.t > l.t + 10 && r.t <= until && r.plate === l.id) };
});
const unseen = looks.filter((l) => !l.seen);
const marks = [
  ['the app ran the whole soak and answered', !!page && !page.error && !page.startError && minutes.length >= MINUTES, page?.error ?? page?.startError ?? (page ? `${minutes.length} of ${MINUTES} minutes` : `no answer; exit ${JSON.stringify(exited)}; the app said: ${output.split('\n').slice(-4).join(' | ')}`)],
  ['the plate drawn was the page plate', env.CG_METAL_PLATE === '0', 'CG_METAL_PLATE=0'],
  [`every minute brought at least ${need} frames`, judged.length > 0 && short.length === 0, `${short.length} of ${judged.length} short${short.length ? `, first at minute ${short[0].minute} (${short[0].video})` : ''}`],
  ['no gap in the picture longer than 2 s', s.gapsOver2s === 0, `longest ${s.longestGapMs} ms, ${s.gapsOver2s} over 2 s`],
  [`every minute's sound opened, decoded and was louder than ${SILENT_DBFS} dBFS`, judged.length > 0 && unheard.length === 0, `${unheard.length} of ${judged.length} failed${unheard.length ? `, first at minute ${unheard[0].minute}: ${unheard[0].sound.why}` : ''}`],
  ['the picture was a lit plate', dark.length === 0 && judged.some((m) => m.picture?.ok), `${dark.length} dark of ${judged.filter((m) => m.picture).length} looked at`],
  [`the page plate drew at least ${0.9 * FPS} fps every minute`, pageRows.length > 0 && slowPlate.length === 0 && stateless.length === 0, `${slowPlate.length} slow, ${stateless.length} without a state, of ${pageRows.length}${slowPlate.length ? `, first at ${slowPlate[0].t} s (${slowPlate[0].plateFps})` : ''}`],
  ['every look the soak went to was on the glass', MINUTES < 2 * LOOK_MINUTES || (looks.length > 0 && unseen.length === 0), `${looks.length - unseen.length} of ${looks.length} seen${unseen.length ? `; not ${unseen[0].id} at ${unseen[0].t} s` : ''}`],
  ['the stream never reconnected or restarted', s.publishes === 1 && typeof reconnects === 'number' && reconnects === 0, `${s.publishes} publishes, ${reconnects ?? '?'} reconnects`],
  ['memory held (last 30 min within 25% of minutes 10–40)', MINUTES < 60 || (growth !== null && growth <= 25), growth === null ? 'too short to judge' : `${early} → ${late} MB (${growth}%)`],
];
for (const [what, ok, why] of marks) console.log(`${ok ? 'ok  ' : 'FAIL'}  ${what}: ${why}`);
const pass = marks.every(([, ok]) => ok);
const dbfs = judged.filter((m) => m.sound.ok).map((m) => m.sound.dbfs).sort((a, b) => a - b);
writeFileSync(join(OUT, 'report.json'), JSON.stringify({
  pass, sha, minutes: minutes.length, marks: marks.map(([what, ok, why]) => ({ what, ok, why })),
  sound: { codec: aCodec, rate: judged.find((m) => m.sound.rate)?.sound.rate ?? null, channels: judged.find((m) => m.sound.channels)?.sound.channels ?? null, quietestDbfs: dbfs[0] ?? null, medianDbfs: dbfs[Math.floor(dbfs.length / 2)] ?? null },
  totals: { video: s.video, keyframes: s.keyframes, audio: s.audio, longestGapMs: s.longestGapMs }, memory: { early, late, growth },
  songs: page?.songs?.length ?? null, looks: page?.looks?.length ?? null, exited, finished: new Date().toISOString(),
}, null, 2));
writeFileSync(join(OUT, 'done'), pass ? 'pass\n' : 'fail\n');
await release();
console.log(`${pass ? 'PASS' : 'FAIL'}  ${OUT}`);
process.exit(pass ? 0 : 1);

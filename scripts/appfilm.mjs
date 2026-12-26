#!/usr/bin/env node
/**
 * Looks filmed to real songs in the native Mac app, for judging side by side (PLAN 59-23).
 *
 *   npm run appfilm -- --jobs films.json --songs <dir> --out <dir>
 *                      [--size 2560x1440] [--fps 60] [--only a,b] [--no-build]
 *
 * films.json is a list of `{ "id", "look", "song", "seed"?, "set"?, "cords"?, "pull"? }`; `song` is a
 * file in --songs. The last three film a look as it might be, before anyone writes it: `set` is
 * settings laid over it, `pull` cords taken out ("kickHit>platePressure") and `cords` cords added.
 * They are laid as a hand on the desk would lay them, before the film's clock starts. Each
 * film is the whole song file, played by its look, with the song in it. A film already in --out
 * is kept, so a run that was stopped carries on where it was.
 *
 * What was reported (the owner, 2026-12-23): takes for a rating round were made with the Record
 * button in Chromium on the smallest Mac, and the quality was plainly lower than the app's on the
 * MacBook Pro. docs/filming.md already said so, but neither of its two ways fits a round: `npm run
 * nativefilm` films the app with no sound, so a look never hears the song it is judged with, and
 * `npm run sitefilms` hears the song but opens Chromium.
 *
 * So this opens the debug build of the native app on a look (`--check-eval`, the door `npm run
 * macshell` asks through) and has it make its own Song film: the show steps by the film's clock,
 * hears the song at that clock, and every frame is drawn and encoded however long it takes. No
 * frame can be dropped or doubled, and the same commit, look, seed and song make the same film
 * whatever else the Mac is doing. The app saves the film as it saves any take, and the file is
 * moved to --out from there.
 *
 * Each film gets a <id>.json beside it: the engine, the solver's grid, the size it was drawn at,
 * how long it took, and the commit. The bars: the film is exactly the song's length at the rate
 * asked, at the size asked, with the song's sound in it, no free-tier mark, a picture that is
 * neither black nor one flat colour, and no run of frames where a picture comes back (flicker,
 * PLAN 59-19j: read the same way `npm run videoloop` reads it).
 */
import { spawn, spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { acquireFilmLock } from './maclock.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

// Runs of frames are read the way `scripts/videoloop-entry.ts` and `scripts/videoloop.mjs`
// measure a flicker (PLAN 59-19h, 59-19j): fourteen frames at 320x180 (or the same box with
// the film's aspect ratio), comparing the change to the next frame against the least change to
// any frame two to ten on, over the wall and in every block of 20 pixels. The three windows
// fall at 5, 10 and 15 s on a 20 s film, where the alternating Screen Maze takes were read.
const FLICKER_MAX_W = 320;
const FLICKER_MAX_H = 180;
const FLICKER_BLOCK = 20;
const FLICKER_FRAMES = 14;
const FLICKER_REACH = 10;
const FLICKER_AT = [0.25, 0.5, 0.75];

// Light and spread are read at five points across the film rather than one frame at 70%: a dark
// look that works (Fractal Dream dipped to brightest 38 there, PLAN 59-45) can sit just under the
// bar at one moment and still carry a lit picture elsewhere. Both bars stay unchanged, and they
// are asked differently, because only one of them was wrong about that film. A frame is lit when its
// brightest pixel reaches 40 and its spread reaches 3 on the same frame, and more than half of the
// frames must be lit: that is what lets a dim moment by. But a dim moment still has a picture in it.
// A frame whose spread is under 3 is one colour from edge to edge, black or not, and one such frame
// fails the film wherever it falls. Without that line a film that went black at 55% and stayed black
// passed (three frames of five were lit before it died), and the one frame at 70% had caught it. A
// frame that cannot be read is counted the same way, since the old gate failed a film for that too.
const LIGHT_AT = [0.1, 0.3, 0.5, 0.7, 0.9];
const LIGHT_BRIGHT_MIN = 40;
const LIGHT_SPREAD_MIN = 3;

const seconds = (f) => Number(spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f], { encoding: 'utf8' }).stdout);

/**
 * How far apart consecutive and nearby frames are: the change of a pixel between two frames
 * `j` apart, as the channel of it that changed most (255ths), averaged over the wall and over
 * each block of 20 pixels for `j` from 1 to `reach`. Mirrors `apartOf` in
 * `scripts/videoloop-entry.ts`, defaulting to stride 3 for ffmpeg's `rgb24` frames.
 */
export function apartOf(frames, w, h, reach = FLICKER_REACH, stride = 3) {
  const bw = Math.ceil(w / FLICKER_BLOCK), size = new Float64Array(bw * Math.ceil(h / FLICKER_BLOCK));
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) size[Math.floor(y / FLICKER_BLOCK) * bw + Math.floor(x / FLICKER_BLOCK)]++;
  const wall = [], blocks = [];
  for (let j = 1; j <= reach && j < frames.length; j++) {
    const sum = new Float64Array(size.length), pairs = frames.length - j;
    for (let i = j; i < frames.length; i++) {
      const a = frames[i], b = frames[i - j];
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const at = (y * w + x) * stride;
        sum[Math.floor(y / FLICKER_BLOCK) * bw + Math.floor(x / FLICKER_BLOCK)] += Math.max(Math.abs(a[at] - b[at]), Math.abs(a[at + 1] - b[at + 1]), Math.abs(a[at + 2] - b[at + 2]));
      }
    }
    blocks.push(Array.from(sum, (v, k) => v / pairs / size[k]));
    wall.push(sum.reduce((t, v) => t + v, 0) / pairs / (w * h));
  }
  return { wall, blocks };
}

/** The wall's and the worst block's change to the next frame against the least to one 2..reach on. */
export function comesBack(far) {
  const least = (rows, k) => Math.min(...rows.slice(1).map((r) => r[k]));
  const wall = { next: far.wall[0], back: Math.min(...far.wall.slice(1)) };
  let block = { next: 0, back: 0, over: -Infinity };
  far.blocks[0].forEach((next, k) => {
    const back = least(far.blocks, k), over = next - back * 1.25;
    if (over > block.over) block = { next, back, over };
  });
  return { wall, block, on: far.wall.indexOf(wall.back, 1) + 1 };
}

/** Whether a window shows a picture coming back, using `scripts/videoloop.mjs`'s exact bars. */
export function cameBack(res) {
  return res.wall.next >= res.wall.back * 1.25 + 0.5 || res.block.next >= res.block.back * 1.25 + 1.5;
}

/** Downscale inside 320x180 with even dimensions, preserving aspect ratio for portrait films. */
export function flickerFrameSize(w, h) {
  const scale = Math.min(FLICKER_MAX_W / (w || FLICKER_MAX_W), FLICKER_MAX_H / (h || FLICKER_MAX_H));
  return {
    w: Math.max(2, Math.round(((w || FLICKER_MAX_W) * scale) / 2) * 2),
    h: Math.max(2, Math.round(((h || FLICKER_MAX_H) * scale) / 2) * 2),
  };
}

/** Sample starts at 25%, 50% and 75%, clamped so a full run fits inside the video and deduplicated. */
export function flickerWindows(dur, rate) {
  const safeDur = Number.isFinite(dur) && dur > 0 ? dur : 0;
  const maxStart = Math.max(0, safeDur - (FLICKER_FRAMES + 1) / rate);
  const times = [];
  for (const frac of FLICKER_AT) {
    const at = Math.min(maxStart, Math.max(0, safeDur * frac));
    if (!times.some((prev) => Math.abs(prev - at) < 0.5 / rate)) times.push(at);
  }
  return times;
}

/** Read runs of consecutive frames across the film and flag any where a picture comes back. */
export function judgeFlicker(f, { dur, fps, width, height }) {
  const { w: fw, h: fh } = flickerFrameSize(width, height);
  const frameBytes = fw * fh * 3;
  const windows = [], bad = [];
  for (const at of flickerWindows(dur, fps)) {
    const r = spawnSync('ffmpeg', [
      '-nostdin', '-v', 'error', '-ss', String(at), '-i', f, '-an',
      '-frames:v', String(FLICKER_FRAMES), '-vf', `scale=${fw}:${fh}`,
      '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-',
    ], { maxBuffer: frameBytes * FLICKER_FRAMES + 1024 * 1024 });
    if (r.error || r.status !== 0) {
      const reason = r.error ? r.error.message : `ffmpeg exit ${r.status}`;
      windows.push({ at, frames: 0, error: reason });
      bad.push(`flicker check failed at ${at.toFixed(1)} s (${reason})`);
      continue;
    }
    const buf = r.stdout ?? Buffer.alloc(0);
    const count = Math.floor(buf.length / frameBytes);
    if (count < 3) {
      windows.push({ at, frames: count });
      bad.push(`too few frames to check flicker at ${at.toFixed(1)} s (${count})`);
      continue;
    }
    const frames = [];
    for (let i = 0; i < count; i++) frames.push(buf.subarray(i * frameBytes, (i + 1) * frameBytes));
    const res = comesBack(apartOf(frames, fw, fh, FLICKER_REACH, 3));
    const hit = cameBack(res);
    windows.push({ at, frames: count, ...res, bad: hit });
    if (hit) bad.push(`flicker at ${at.toFixed(1)} s: a pixel changes by ${res.wall.next.toFixed(1)} to the next frame and by ${res.wall.back.toFixed(1)} at the least to one ${res.on} on (worst block ${res.block.next.toFixed(1)} and ${res.block.back.toFixed(1)})`);
  }
  return { size: `${fw}x${fh}`, windows, bad };
}

/** Sample starts for the light and spread check, clamped before the last frame and deduplicated. */
function lightTimes(dur, rate) {
  const safeDur = Number.isFinite(dur) && dur > 0 ? dur : 0;
  const safeRate = Number.isFinite(rate) && rate > 0 ? rate : 1;
  const maxAt = Math.max(0, safeDur - 1 / safeRate);
  const times = [];
  for (const frac of LIGHT_AT) {
    const at = Math.min(maxAt, Math.max(0, safeDur * frac));
    if (!times.some((prev) => Math.abs(prev - at) < 0.5 / safeRate)) times.push(at);
  }
  return times;
}

/** Read light and spread at several points across the film: more than half must clear both bars on the same frame, and none may be bare (one colour, or unreadable). */
function judgeLight(f, { dur, fps }) {
  const samples = [];
  for (const at of lightTimes(dur, fps)) {
    const r = spawnSync('ffmpeg', [
      '-nostdin', '-v', 'error', '-ss', String(at), '-i', f,
      '-frames:v', '1', '-vf', 'scale=64:36', '-f', 'rawvideo', '-pix_fmt', 'gray', '-',
    ]);
    if (r.error || r.status !== 0 || !r.stdout?.length) {
      const reason = r.error ? r.error.message : r.status !== 0 ? `ffmpeg exit ${r.status}` : 'no frame';
      samples.push({ at, brightest: 0, mean: 0, spread: 0, ok: false, error: reason });
      continue;
    }
    const px = r.stdout;
    let sum = 0, brightest = 0;
    for (let i = 0; i < px.length; i++) {
      const x = px[i];
      sum += x;
      if (x > brightest) brightest = x;
    }
    const mean = sum / px.length;
    let sq = 0;
    for (let i = 0; i < px.length; i++) sq += (px[i] - mean) ** 2;
    const spread = Math.sqrt(sq / px.length);
    const ok = brightest >= LIGHT_BRIGHT_MIN && spread >= LIGHT_SPREAD_MIN;
    samples.push({ at, brightest, mean, spread, ok });
  }
  const lit = samples.filter((s) => s.ok).length;
  const needed = Math.floor(samples.length / 2) + 1;
  const bare = samples.filter((s) => s.error || s.spread < LIGHT_SPREAD_MIN).length;
  const decoded = samples.filter((s) => !s.error);
  const mean = decoded.length ? decoded.reduce((t, s) => t + s.mean, 0) / decoded.length : 0;
  const spread = decoded.length ? decoded.reduce((t, s) => t + s.spread, 0) / decoded.length : 0;
  const detail = samples.map((s) => (s.error ? `${s.at.toFixed(1)}s:${s.error}` : `${s.at.toFixed(1)}s:${s.brightest}/${s.spread.toFixed(1)}`)).join(' ');
  const bad = lit < needed || bare > 0 ? [`black or flat (${lit}/${samples.length} frames lit, ${bare} with no picture, brightest/spread ${detail})`] : [];
  return { samples, lit, needed, bare, mean, spread, bad };
}

/** What the file itself holds: frames, size, the sound's loudness, light and spread across several frames, and runs of frames for flicker. */
export function judge(f, song, { fps, width, height }) {
  const p = JSON.parse(spawnSync('ffprobe', ['-v', 'error', '-count_packets', '-show_entries', 'stream=codec_type,codec_name,nb_read_packets,width,height,duration', '-of', 'json', f], { encoding: 'utf8' }).stdout || '{}').streams ?? [];
  const v = p.find((s) => s.codec_type === 'video') ?? {}, a = p.find((s) => s.codec_type === 'audio');
  const vol = Number(/mean_volume: (-?[\d.]+)/.exec(spawnSync('ffmpeg', ['-nostdin', '-hide_banner', '-i', f, '-vn', '-af', 'volumedetect', '-f', 'null', '-'], { encoding: 'utf8' }).stderr)?.[1] ?? -99);
  const vDur = Number(v.duration);
  const dur = Number.isFinite(vDur) && vDur > 0 ? vDur : seconds(f);
  const want = Math.round(seconds(song) * fps), frames = Number(v.nb_read_packets ?? 0), bad = [];
  if (Math.abs(frames - want) > 2) bad.push(`${frames} frames, not ${want}`);
  if (v.width !== width || v.height !== height) bad.push(`${v.width}x${v.height}, not ${width}x${height}`);
  if (!a || vol < -50) bad.push(`no sound (${vol} dB)`);
  const light = judgeLight(f, { dur, fps });
  bad.push(...light.bad);
  const flicker = judgeFlicker(f, { dur, fps, width: v.width || width, height: v.height || height });
  bad.push(...flicker.bad);
  return {
    frames, codec: v.codec_name, volume: vol, mean: light.mean, spread: light.spread,
    light: { samples: light.samples, lit: light.lit, needed: light.needed, bare: light.bare, bad: light.bad },
    flicker, bad,
  };
}

const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const args = process.argv.slice(2);
  const opt = (name, d) => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : d; };
  if (process.platform !== 'darwin') { console.log('appfilm: the native app is a Mac app; run this on the MacBook Pro'); process.exit(1); }

  const fps = Number(opt('fps', 60)), [width, height] = opt('size', '2560x1440').split('x').map(Number);
  const songs = resolve(opt('songs', '.')), out = resolve(opt('out', join(root, 'scratch', 'appfilm')));
  const only = opt('only', '') ? opt('only', '').split(',') : null;
  const jobs = JSON.parse(readFileSync(resolve(opt('jobs', 'films.json')), 'utf8')).filter((j) => !only || only.includes(j.id));
  if (!(fps >= 1 && fps <= 120) || !(width > 0 && height > 0)) throw new Error('appfilm: --fps from 1 to 120, --size as 2560x1440');
  for (const j of jobs) if (!/^[\w-]+$/.test(j.id) || !existsSync(join(songs, j.song))) throw new Error(`appfilm: ${j.id} needs a plain id and a song in ${songs} (${j.song})`);
  mkdirSync(out, { recursive: true });

  const run = (cmd, a) => { const r = spawnSync(cmd, a, { stdio: 'inherit', cwd: root }); if (r.status !== 0) throw new Error(`${cmd} ${a.join(' ')} failed (${r.status})`); };
  if (!args.includes('--no-build')) { run('npm', ['run', 'build']); run('swift', ['build', '--package-path', join(root, 'mac'), '--product', 'ChromaGlassNative']); }
  const binDir = spawnSync('swift', ['build', '--package-path', join(root, 'mac'), '--show-bin-path'], { encoding: 'utf8' }).stdout.trim();
  const commit = spawnSync('git', ['rev-parse', '--short', 'HEAD'], { encoding: 'utf8', cwd: root }).stdout.trim();

  // The page fetches the song from the app's own server, which serves dist/: a folder there for the
  // run, taken away at the end, so nothing of a film is left in a build.
  const served = join(root, 'dist', 'appfilm-songs');
  mkdirSync(served, { recursive: true });
  for (const s of new Set(jobs.map((j) => j.song))) copyFileSync(join(songs, s), join(served, basename(s)));

  const question = (j) => `
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const dbg = () => window.chromaglassDebug && window.chromaglassDebug();
    let d = null;
    for (let i = 0; i < 480; i++) { d = dbg(); if (d && window.chromaglassRender && ((d.webgpu && d.webgpu.frames) || 0) > 60) break; await sleep(250); }
    if (!d || !window.chromaglassRender) return JSON.stringify({ error: 'the plate never drew, or the render hook is missing' });
    const change = ${JSON.stringify({ set: j.set ?? {}, cords: j.cords ?? [], pull: j.pull ?? [] })};
    if (Object.keys(change.set).length || change.cords.length || change.pull.length) {
      const had = window.chromaglassSettings().sceneMappings || [], left = had.filter((m) => !change.pull.includes(m.feature + '>' + m.setting));
      // Each cord asked out must be on the look, each by its own name: a count would let one name that matches two cords cover for one that matches none.
      const missing = change.pull.filter((name) => !had.some((m) => m.feature + '>' + m.setting === name));
      if (missing.length) return JSON.stringify({ error: 'a cord to pull is not on the look: ' + missing.join(', ') });
      window.chromaglassSettings({ ...change.set, sceneMappings: [...left, ...change.cords] });
      await sleep(500);
      /*
        The look now holds what was left and what was added, each added cord by its source, what it
        reads, what it moves and how deep. Looking only for the setting passed a film whose cord
        never landed, because nearly every look already carries a cord on that setting (the bass's
        Press, where the clap's was the one being tried): its after would have been a second before.
      */
      const now = window.chromaglassSettings().sceneMappings || [];
      const same = (a, b) => a.source === b.source && a.feature === b.feature && a.setting === b.setting && a.depth === b.depth;
      if (now.length !== left.length + change.cords.length) return JSON.stringify({ error: 'the look holds ' + now.length + ' cords, not the ' + (left.length + change.cords.length) + ' asked' });
      for (const m of change.cords) if (now.filter((n) => same(n, m)).length < change.cords.filter((n) => same(n, m)).length + left.filter((n) => same(n, m)).length) return JSON.stringify({ error: 'a cord did not take: ' + m.feature + ' on ' + m.setting });
    }
    const res = await fetch('/appfilm-songs/${basename(j.song)}');
    const song = await res.arrayBuffer();
    if (!res.ok || song.byteLength < 1000) return JSON.stringify({ error: 'the song was not served: ' + res.status + ', ' + song.byteLength + ' bytes' });
    const t0 = performance.now();
    const r = await window.chromaglassRender({ song, width: ${width}, height: ${height}, fps: ${fps}, seed: ${Number(j.seed ?? 1)}, hashFrames: false, raw: true });
    const bytes = window.chromaglassRenderBytes;
    const st = (dbg() || {}).status || {};
    const said = { phase: r.phase, message: r.message, format: r.format, length: r.length, watermarked: r.watermarked, renderedWidth: r.renderedWidth, renderedHeight: r.renderedHeight,
      drawnWidth: r.drawnWidth, drawnHeight: r.drawnHeight, seconds: (performance.now() - t0) / 1000, engine: (dbg() || {}).engine, grid: st.grid, label: st.label };
    if (!bytes || !bytes.length) return JSON.stringify({ ...said, error: 'the render gave no film' });
    // Saved the way any take is: a download the app takes and keeps in its folder.
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([bytes], { type: 'video/mp4' })); a.download = '${j.id}.mp4';
    document.body.appendChild(a); a.click();
    for (let i = 0; i < 300; i++) {
      const got = await window.webkit.messageHandlers.chromaglass.postMessage({ name: 'check-saved', body: null });
      said.saved = (got || []).find((s) => s.bytes === bytes.length) || null;
      if (said.saved) break;
      await sleep(200);
    }
    return JSON.stringify(said);
  `;

  /** Opens the app on one look, has it make the film, and brings back what it said. */
  async function film(j) {
    const data = mkdtempSync(join(tmpdir(), 'cg-appfilm-')), file = join(data, 'question.js');
    writeFileSync(file, question(j));
    const env = { ...process.env, CHROMAGLASS_REPO: root, CHROMAGLASS_USER_DATA: data, CHROMAGLASS_BONJOUR: '0', CHROMAGLASS_CHECK_ON_TOP: '1',
      CHROMAGLASS_QUERY: `?debug&gpu=strong&tier=local&look=${encodeURIComponent(j.look)}&seed=${Number(j.seed ?? 1)}` };
    for (const k of ['SHOW_KEY', 'PORT', 'CHROMAGLASS_OFFLINE', 'CHROMAGLASS_ASSISTANT', 'CHROMAGLASS_ASSISTANT_FILE']) delete env[k];
    let said = '';
    const child = spawn(join(binDir, 'ChromaGlassNative'), ['--check-eval', file], { env, stdio: ['ignore', 'pipe', 'pipe'] });
    child.stdout.on('data', (d) => { said += d; }); child.stderr.on('data', (d) => { said += d; });
    const cap = setTimeout(() => child.kill('SIGKILL'), 20 * 60e3);
    await new Promise((done) => child.once('exit', done));
    clearTimeout(cap);
    const line = said.split('\n').find((l) => l.startsWith('RESULT '));
    let a = null;
    try { a = line ? JSON.parse(line.slice(7)) : null; } catch { a = null; }
    if (a?.saved?.path) { copyFileSync(a.saved.path, join(out, `${j.id}.part.mp4`)); rmSync(a.saved.path, { force: true }); }
    rmSync(data, { recursive: true, force: true });
    return a ?? { error: `no answer; the app said: ${said.split('\n').slice(-6).join(' | ').slice(0, 600)}` };
  }

  let failed = 0;
  const release = await acquireFilmLock({ label: 'appfilm.mjs (looks filmed in the native app)' });
  try {
    for (const j of jobs) {
      const kept = join(out, `${j.id}.mp4`), part = join(out, `${j.id}.part.mp4`);
      if (existsSync(kept)) { console.log(`kept ${j.id}`); continue; }
      const a = await film(j);
      const f = existsSync(part) ? judge(part, join(songs, j.song), { fps, width, height }) : { bad: [a.error ?? 'no film was saved'] };
      if (a.watermarked) f.bad.push('the free tier\'s mark is on it');
      writeFileSync(join(out, `${j.id}.json`), JSON.stringify({ ...j, commit, ...a, saved: undefined, file: f }, null, 1));
      if (f.bad.length) { failed++; console.log(`FAIL ${j.id}: ${f.bad.join('; ')}`); }
      else { renameSync(part, kept); console.log(`ok   ${j.id}: ${f.frames} frames, ${a.engine}, grid ${a.grid}, ${a.seconds.toFixed(0)} s to make`); }
    }
  } finally { release(); rmSync(served, { recursive: true, force: true }); }
  console.log(failed ? `appfilm: ${failed} failed` : 'appfilm: all ok');
  process.exit(failed ? 1 : 0);
}

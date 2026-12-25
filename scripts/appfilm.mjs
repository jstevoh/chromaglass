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
 * asked, at the size asked, with the song's sound in it, no free-tier mark, and a picture that is
 * neither black nor one flat colour.
 */
import { spawn, spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { acquireFilmLock } from './maclock.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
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

const seconds = (f) => Number(spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f], { encoding: 'utf8' }).stdout);
/** What the file itself holds: frames, size, the sound's loudness, and how lit and how varied one frame is. */
function judge(f, song) {
  const p = JSON.parse(spawnSync('ffprobe', ['-v', 'error', '-count_packets', '-show_entries', 'stream=codec_type,codec_name,nb_read_packets,width,height,duration', '-of', 'json', f], { encoding: 'utf8' }).stdout || '{}').streams ?? [];
  const v = p.find((s) => s.codec_type === 'video') ?? {}, a = p.find((s) => s.codec_type === 'audio');
  const vol = Number(/mean_volume: (-?[\d.]+)/.exec(spawnSync('ffmpeg', ['-nostdin', '-hide_banner', '-i', f, '-vn', '-af', 'volumedetect', '-f', 'null', '-'], { encoding: 'utf8' }).stderr)?.[1] ?? -99);
  const px = spawnSync('ffmpeg', ['-nostdin', '-v', 'error', '-ss', String(seconds(f) * 0.7), '-i', f, '-frames:v', '1', '-vf', 'scale=64:36', '-f', 'rawvideo', '-pix_fmt', 'gray', '-']).stdout ?? Buffer.alloc(0);
  const mean = px.reduce((s, x) => s + x, 0) / (px.length || 1), spread = Math.sqrt(px.reduce((s, x) => s + (x - mean) ** 2, 0) / (px.length || 1));
  const want = Math.round(seconds(song) * fps), frames = Number(v.nb_read_packets ?? 0), bad = [];
  if (Math.abs(frames - want) > 2) bad.push(`${frames} frames, not ${want}`);
  if (v.width !== width || v.height !== height) bad.push(`${v.width}x${v.height}, not ${width}x${height}`);
  if (!a || vol < -50) bad.push(`no sound (${vol} dB)`);
  if (Math.max(0, ...px) < 40 || spread < 3) bad.push(`black or flat (spread ${spread.toFixed(1)})`);
  return { frames, codec: v.codec_name, volume: vol, mean, spread, bad };
}

let failed = 0;
const release = await acquireFilmLock({ label: 'appfilm.mjs (looks filmed in the native app)' });
try {
  for (const j of jobs) {
    const kept = join(out, `${j.id}.mp4`), part = join(out, `${j.id}.part.mp4`);
    if (existsSync(kept)) { console.log(`kept ${j.id}`); continue; }
    const a = await film(j);
    const f = existsSync(part) ? judge(part, join(songs, j.song)) : { bad: [a.error ?? 'no film was saved'] };
    if (a.watermarked) f.bad.push('the free tier\'s mark is on it');
    writeFileSync(join(out, `${j.id}.json`), JSON.stringify({ ...j, commit, ...a, saved: undefined, file: f }, null, 1));
    if (f.bad.length) { failed++; console.log(`FAIL ${j.id}: ${f.bad.join('; ')}`); }
    else { renameSync(part, kept); console.log(`ok   ${j.id}: ${f.frames} frames, ${a.engine}, grid ${a.grid}, ${a.seconds.toFixed(0)} s to make`); }
  }
} finally { release(); rmSync(served, { recursive: true, force: true }); }
console.log(failed ? `appfilm: ${failed} failed` : 'appfilm: all ok');
process.exit(failed ? 1 : 0);

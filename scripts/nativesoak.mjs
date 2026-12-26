#!/usr/bin/env node
/**
 * The native app's soak: the Swift app (mac/) plays the show for hours with the
 * stream on, and every minute the stream that lands is opened and listened to.
 *
 *   npm run nativesoak -- --minutes 180 --out ~/cg-scratch/release-train/<ver>
 *   npm run nativesoak -- --show --metal --wall --wall-size 3840x2160 --wall-hz 60     (the show as played: see "The Metal plate and the wall")
 *   node scripts/nativesoak.mjs --minutes 2 --no-build      (a trial: the plumbing only)
 *   npm run nativesoak -- --help                            (this text, and nothing started)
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
 * `plays(forced:check:)`), and this script says which outright in every run,
 * 0 or 1, so that a later change of that default cannot quietly move a soak
 * from one plate to the other. On the Metal plate the stream's picture is the
 * page's empty canvas until 13-native-9c lands, so a soak there would stream
 * black: `--metal` turns the stream off.
 *
 * It builds the site and the app as macshell does (`--no-build` skips that),
 * runs from source (a packed release cannot be driven: the check key is
 * CI-only, release-train brief), and holds the film lock for the run so no
 * film or reading takes the GPU from under it.
 *
 * With the stream off (`--no-stream`, 54r-1n-g): the owner's first show and the
 * 12-30 rehearsal are played live in a room on a projector, neither streamed
 * nor recorded, and memory that grows only while streaming (the stand-by
 * picture every tick, 13-native-9c-2; the sound path, PR 2082) could not be
 * told apart from memory the show itself keeps, because this soak always
 * streamed. With `--no-stream` the page never asks for the key or the stream
 * (scripts/nativesoakPage.mjs), no listener is opened, and the minutes count
 * from the launch: the first minute (WARMUP) and the early memory window
 * (minutes 10 to 40) both lie past the start-up, which takes a minute or two.
 * The marks that read the stream (frames, gaps, sound, picture, reconnects)
 * say "not judged" and are left out of the verdict; the app ran, page plate,
 * plate fps, looks and memory marks are judged exactly as with the stream on.
 *
 * Show mode (`--show`, 54r-1n-s) is the soak that stands for the show as it
 * is played: no stream, and no recorder (the soak never starts one; run.json
 * says so). Taking the stream away took away every mark that would notice a
 * picture that froze for a few seconds or a room with no sound, because both
 * were read off the stream: what was left was the minute's average frame
 * rate, and a four second freeze in a minute still averages 28 fps against a
 * bar of 27. So in show mode two marks read the page instead. The page keeps
 * a watch that wakes every half second (scripts/nativesoakPage.mjs) and each
 * minute's row carries the longest time it saw no new frame and how the level
 * the plate's ear reports behaved; no minute past the warm-up may hold a
 * stall over 2 s (the bar the stream's gap mark uses), and every minute's
 * level must be above zero and moving. Both readings are printed in every
 * mode and judged only in this one: a `--no-stream` arm of the leak hunt
 * changes looks every minute and is read for its memory, and its verdict
 * should not start failing on a mark it never asked for. Memory is judged as
 * always, and over a soak shorter than an hour it is not judged at all, so a
 * short show run is a trial of the marks and only the three hour one is the
 * proof. What show mode alone does not stand for: it plays the page plate,
 * and a normal launch plays the Metal plate, which is what the next part is
 * for; the level is what the plate's ear hears, not what leaves the Mac's
 * speakers.
 *
 * Memory is judged on what the app has in use (54r-1n-u): the footprint of the
 * app, everything under it and its own WebKit processes, over the last 30
 * minutes, may be at most 25% above minutes 10 to 40. It was resident memory
 * until 2026-12-26, which also counts what a process has freed and macOS has
 * not taken back; two three hour runs of one build read +17% and +35% by it
 * while the page and its GPU process grew about 22% and 8% in use. Resident is
 * still printed, in the table and on the mark's line, and decides nothing. A
 * minute whose footprint could not be read fails the mark, in a short run too.
 * See memoryMark in scripts/nativesoakOwn.mjs.
 *
 * The Metal plate and the wall (`--metal`, `--wall`, 54r-1n-s2). A show is
 * drawn by the Metal plate (a helper process that draws with Dawn and hands
 * its surfaces to the app) and thrown on a projector by the app's Metal wall,
 * and a soak of the page plate proved neither: three hours could pass here
 * while the plate the room sees stalled, leaked or fell to half its size.
 * `--metal` launches with CG_METAL_PLATE=1 and judges the helper; `--wall`
 * (which implies `--metal`) also sets CG_METAL_PROJECTOR=1 and has the page
 * open the wall as a performer does, with Send the show. Under the helper the
 * page draws nothing, so its own frame count stays at zero and every reading
 * comes from the app: once a minute the page asks the bridge's `plate-minute`
 * (PlateMinuteReport.swift) for the frames the helper handed over, the
 * longest gap between two of them and the helper's memory, and asks the Metal
 * projector's own counters for the wall's presents, the size it drew at and
 * its display's refresh. The marks (metalMarks in scripts/nativesoakPage.mjs,
 * told there one by one, with a known-answer test for each):
 *   - the plate was the Metal plate: the launch asked for it and every minute
 *     a live helper handed frames over, in as many minutes as the run asked
 *     for (a run that answered 45 of its 180 minutes does not pass on the 45);
 *   - the helper's pace, at least nine tenths of --fps (60 under --metal, the
 *     plate's own rate, where the page plate's soak asks 30), and no gap
 *     between two of its frames over 2 s in any minute past the warm-up;
 *   - with --wall: the wall put up at least 95% of its display's refreshes in
 *     every minute, counted as the fewer of what it presented and the plate's
 *     surfaces it was handed (a wall the rays own presents sixty a second of
 *     something else), and its picture was never drawn under the wall's size.
 *     The second is the fall this arm was asked to catch: on 12-24 a plate
 *     asked for frames at the laptop's 120 a second fell from 3840x2160 to
 *     1920x1080 within twenty seconds and stayed there, at a perfectly good
 *     frame rate;
 *   - memory, per process and not as one sum: WebContent, WebKit's GPU
 *     process and the helper each fitted with a line past minute 10, each at
 *     most 50 MB an hour (the bar and the fit are soakmarks.mjs's, as the
 *     Electron soak uses them). A sum hides a helper that grows behind a web
 *     page that shrinks. A run asked for under 40 minutes has too few
 *     readings for a slope and says "too short to judge". Each process owes
 *     a reading in nine tenths of the minutes past minute 10, and must be the
 *     same process throughout: one that was replaced starts small again, and
 *     a line through both reads a leak as flat.
 * The wall's size bar is `--wall-size` when given. Without it the bar is the
 * second display's pixels as macOS reports them at the launch, and that is
 * weaker than it sounds: a projector that came up at 1080p (a bad cord, a
 * mode macOS chose) sets a 1080p bar and passes it. So a reader who knows the
 * projector gives both `--wall-size` and `--wall-hz`, and the run then fails
 * a wall that is merely whatever the link fell back to. The refresh bar is
 * `--wall-hz`, else the display's refresh at the launch, else the highest
 * the wall reports in the run, so a display that falls from 60 Hz to 30
 * part way fails either way. `--wall` refuses to start without a second
 * display that is not a mirror (wallDisplay), or with no size to hold the
 * wall to (macOS gave none and `--wall-size` does not read as one);
 * `--wall-size` and `--wall-hz` without `--wall` are refused, since a bar
 * that is typed and never judged reads as one that was held; and `--metal`
 * refuses without CG_DAWN_NODE (the helper's Dawn, mac/dawn/build.sh).
 * Sound in this arm is judged as show mode judges it, by the plate's ear in
 * the page, and in every Metal run, `--show` or not (a soak of the show's
 * plate that passed a silent show would be the old hole again); whether
 * that ear still reports while the helper draws has not been read on a Mac
 * (the plan's 54r-1n-s2a).
 *
 * Writes to --out: minutes.jsonl (a row a minute, as it goes), page.json (the
 * page's own rows, at the end), report.json (the verdict) and `done`.
 * Exit 0 only when the verdict passes.
 *
 * Memory probes (PLAN 54r-1n-e). `heap` and `vmmap` suspend the process they
 * read while they walk its memory. Aimed at the app or its WebContent they
 * hold the page for three to six seconds: nothing is drawn, the stream gets
 * no frames, and this soak used to count a short minute and a gap in the
 * picture, a FAIL the app had not earned (minutes 75, 90 and 178 of the three
 * hours of 2026-12-23, each one a probe from a leak hunt in another terminal).
 * The soak never runs a probe itself. It now looks for one once a second
 * (scripts/nativesoakProbe.mjs: heap, vmmap, leaks, stringdups or
 * malloc_history aimed at the app, a process under it, or one of the app's
 * own WebKit page or GPU processes), stamps each minute with the
 * seconds a probe was alive in it (`probe` in minutes.jsonl and on the
 * page's rows), and
 * judges the frames a minute, the gap in the picture, the plate's pace and
 * show mode's stall on the seconds no probe held. It writes what it saw to
 * probes.json, and the verdict has a mark for it.
 *
 * What that costs, so still do not probe a soak that is meant to pass:
 *   - the allowance is the probe's whole life, not its pause (the soak cannot
 *     see the pause), so a real stall while a probe is alive is not seen;
 *   - a minute's stall is one number, its longest, so a real stall in the
 *     same minute as a longer one a probe made is not seen;
 *   - the sound and picture reads and the reconnect count get no allowance: a
 *     probe that lands on a minute's sound or picture read can still fail it;
 *   - a probe that starts and ends between two looks is never seen, and its
 *     pause FAILs as before;
 *   - probes that held more than a twentieth of the judged minutes FAIL the
 *     run on their own mark: past that it measured the probes, not the app;
 *   - so does any one hold longer than twenty seconds, the warm-up included
 *     (two probes run back to back are one hold): that is room for a freeze,
 *     not for a probe's pause;
 *   - the Metal arm's marks take no allowance yet (`--metal`, `--wall`): the
 *     helper's pace and stall and the wall's frames are judged whole, because
 *     the app's answer does not say when its longest gap was, so a probe on
 *     the helper or the page FAILs a Metal soak as it used to fail this one
 *     (PLAN 54r-1n-e5). The probe is still seen, stamped and written down.
 */
import { spawn, spawnSync } from 'node:child_process';
import { appendFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { framesShort, gapsRead, plateSlow, probeMark, probeReport, probeWatcher, stampMinutes, stampPageRows } from './nativesoakProbe.mjs';
import { startRtmpListener } from './rtmpListener.mjs';
import { describeTag, flvFile } from '../desktop/rtmp.js';
import { readMacDisplays } from './display.mjs';
import { looksMark, metalMarks, pageQuestion, sizeOf, soakMode, streamMark, verdict, wallDisplay, watchMarks } from './nativesoakPage.mjs';
import { appWebKit, askFootprint, domainListing, footprintReading, goneProcesses, memoryMark, ownProcessMark } from './nativesoakOwn.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const pkg = join(root, 'mac');
/*
  --help prints the text at the top of this file and starts nothing. Until 54r-1n-e the soak had
  no help to ask for: every flag was read by position, so `npm run nativesoak -- --help` on a Mac
  took the Mac's lock and began three hours of show, and what a memory probe does to a run was
  written where only a reader of the source would find it. The header is the help, printed as it
  stands, so there is one text to keep true; it is asked for before the Mac-only stop below, so
  any machine can read it.
*/
if (process.argv.includes('--help')) {
  const text = readFileSync(fileURLToPath(import.meta.url), 'utf8');
  const from = text.indexOf('/**'), to = text.indexOf('\n */', from);
  console.log(text.slice(from + 3, to).split('\n').map((l) => l.replace(/^ \* ?/, '')).join('\n').trim());
  process.exit(0);
}
const arg = (name, d) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : d; };
const MINUTES = Number(arg('--minutes', 180));
const OUT = resolve(arg('--out', join(homedir(), 'cg-scratch', 'nativesoak', new Date().toISOString().replace(/[:.]/g, '-'))));
const [WIDTH, HEIGHT] = arg('--size', '1920x1080').split('x').map(Number);
const LOOK_MINUTES = Number(arg('--look-minutes', 6));
const NO_BUILD = process.argv.includes('--no-build');
const NO_LOCK = process.argv.includes('--no-lock');
// MODE is what the lock's label, run.json and the report call this run, so a reader of any of them knows which soak it was.
const { show: SHOW, stream: STREAM, metal: METAL, wall: WALL, mode: MODE } = soakMode(process.argv);
// The pace the plate is held to (nine tenths of it, every minute). With the stream it is the stream's 30. The Metal
// plate has no stream and draws at the display's sixty or more, so thirty there would pass a helper that had fallen to
// half its pace (27 fps reads as "at least 27"): its default is 60, and a reader with a slower Mac says so with --fps.
const FPS = Number(arg('--fps', METAL ? 60 : 30));
// The size and refresh the wall must hold, when the reader knows the projector's own (the top of this file says why they are worth giving).
const WALL_SIZE = arg('--wall-size', null);
const WALL_HZ = arg('--wall-hz', null) === null ? null : Number(arg('--wall-hz', null));
if (WALL_SIZE !== null && !sizeOf(WALL_SIZE)) { console.error(`FAIL  --wall-size takes a size in pixels such as 3840x2160, not "${WALL_SIZE}"`); process.exit(1); }
if (WALL_HZ !== null && !(WALL_HZ > 0)) { console.error(`FAIL  --wall-hz takes a refresh rate such as 60, not "${arg('--wall-hz', null)}"`); process.exit(1); }
// A size or a refresh for a wall this run will not open would be a bar nobody judges: the reader meant --wall, so say so before the lock is taken.
if (!WALL && (WALL_SIZE !== null || WALL_HZ !== null)) { console.error('FAIL  --wall-size and --wall-hz are the projector wall\'s bars and this run opens no wall: add --wall'); process.exit(1); }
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

/*
  What the Metal arm and the wall arm need before anything is built, asked
  here so that a run that cannot start says so in its first second and not
  after a build, under the Mac's lock, a minute into the page's question.

  The wall: a second display that is not a mirror of the laptop's (wallDisplay
  in nativesoakPage.mjs says why, and its test holds the wording). The one
  found is named in run.json with its pixels and refresh as macOS reports
  them at this moment.

  The helper: the Metal plate is drawn by a helper process that needs a
  dawn.node built with the IOSurface import (mac/dawn/build.sh, twenty
  minutes the first time, which prints the path), named by CG_DAWN_NODE as
  macshell's wall check and `npm run dawnplate -- --app` take it. It is not
  built here: a soak that quietly spent twenty minutes compiling Dawn under
  the lock would be a surprise, and the path it lands at carries Dawn's
  version, which this script should not have to know.
*/
const wallAt = WALL ? wallDisplay(readMacDisplays()) : null;
if (wallAt && !wallAt.ok) { console.error(`FAIL  ${wallAt.why}`); process.exit(1); }
const dawnNode = METAL && process.env.CG_DAWN_NODE ? resolve(root, process.env.CG_DAWN_NODE) : '';
if (METAL && (!dawnNode || !existsSync(dawnNode))) { console.error(`FAIL  --metal needs the helper's Dawn: set CG_DAWN_NODE to the dawn.node that bash mac/dawn/build.sh prints${dawnNode ? ` (nothing at ${dawnNode})` : ''}`); process.exit(1); }
// The size the wall must hold: the reader's word first, then the one wall display's pixels. With neither (two displays
// besides the laptop's, or one whose mode macOS did not print) the only bar left would be the largest size the wall
// itself reports, which a wall that came up small sets for itself and passes: so the run does not start without one.
const wallSize = WALL ? (WALL_SIZE ?? wallAt.display?.pixels ?? null) : null;
if (WALL && !sizeOf(wallSize)) { console.error(`FAIL  --wall has no size to hold the wall to (${wallAt.why}): pass --wall-size, the projector's own pixels, such as 3840x2160`); process.exit(1); }
// The refresh it must hold, the same way; with neither, the highest the display reports during the run (wallFramesMark).
const wallHz = WALL ? (WALL_HZ ?? wallAt.display?.hz ?? null) : null;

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
  release = await acquireFilmLock({ label: `nativesoak.mjs (the native app, ${MINUTES} min, ${MODE})`, timeoutSec: MINUTES * 60 + 1800 });
}

// ── The stream, as it lands ─────────────────────────────────────────────
/*
  keep:false, so three hours of 1080p is not held in memory: each tag is
  counted as it arrives. What the minute's sound check needs is kept by hand:
  the audio header (sent once, at the start) and a rolling five seconds of
  audio tags; and for the picture, the video header and the newest keyframe.
*/
// No listener with the stream off: the page never publishes, and an open port would only wait.
const listener = STREAM ? await startRtmpListener({ keep: false }) : null;
const KEY = 'nativesoak';
const s = { publishes: 0, firstPublishAt: null, ends: 0, video: 0, keyframes: 0, audio: 0, mVideo: 0, mAudio: 0, mKeys: 0, mGapMs: 0, lastTs: null, longestGapMs: 0, gapsOver2s: 0 };
// Each gap over two seconds, with when the frame that ended it landed here, so the verdict can tell a gap that lay inside a memory probe's hold from one the app made (54r-1n-e). The count above is of every such gap; this list stops at a thousand, and a gap it does not hold is never let off.
const gaps = [];
let aHeader = null, vHeader = null, lastKey = null, aCodec = null;
const recentAudio = [];
listener?.on('publish', (c) => { if (c.key !== KEY) return; s.publishes++; s.firstPublishAt ??= Date.now(); });
listener?.on('end', (c) => { if (c.key === KEY) s.ends++; });
listener?.on('tag', (conn, tag) => {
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
      if (g > 2000) { s.gapsOver2s++; if (gaps.length < 1000) gaps.push({ at: kept.at, ms: g }); }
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
  The app's memory and CPU: the app and everything under it, and the WebKit
  processes that are its own (the page runs in one, which macOS starts under
  launchd, not under the app). Another app's, running on the Mac beside the
  soak, are left out: see appWebKit in nativesoakOwn.mjs for how the two are
  told apart and why.
*/
const psRows = () => (spawnSync('ps', ['-axo', 'pid=,ppid=,rss=,pcpu=,comm='], { encoding: 'utf8' }).stdout || '').trim().split('\n').map((l) => { const m = l.trim().match(/^(\d+)\s+(\d+)\s+(\d+)\s+([\d.]+)\s+(.*)$/); return m && { pid: +m[1], ppid: +m[2], rssMB: +m[3] / 1024, cpu: +m[4], comm: m[5] }; }).filter(Boolean);
const launchctl = (pid) => spawnSync('launchctl', ['print', `pid/${pid}`], { encoding: 'utf8', timeout: 5_000 });
// Only the app's own listing's failure is kept: a process under it can exit between `ps` and `launchctl`.
let listingError = '';
const isAlive = (pid) => { try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; } };
async function processes(appPid) {
  const rows = psRows();
  const { app, webkit } = appWebKit(rows, appPid, (pid) => {
    const { text, error } = domainListing(launchctl, pid);
    if (error && pid === appPid) listingError = error;
    return text;
  });
  const total = (ps) => ({ rssMB: Math.round(ps.reduce((a, p) => a + p.rssMB, 0)), cpu: Math.round(ps.reduce((a, p) => a + p.cpu, 0)) });
  // WebKit's two processes on their own (the Metal arm's memory mark fits a slope to each): null when there is none, so a minute without one is a missing reading and not a zero.
  const one = (re) => { const ps = webkit.filter((p) => re.test(p.comm)); return ps.length ? Math.round(ps.reduce((a, p) => a + p.rssMB, 0) * 10) / 10 : null; };
  // And which processes each sum was of: one that is replaced mid-run starts small again, and a slope across the two would read a leak as a fall (processMemoryMark fails a reading whose process is gone).
  const ids = (re) => webkit.filter((p) => re.test(p.comm)).map((p) => p.pid);
  const inUse = await footprintReading(askFootprint, { must: [appPid, ...webkit.map((p) => p.pid)], others: app.map((p) => p.pid).filter((pid) => pid !== appPid), alive: isAlive });
  return { alive: rows.some((p) => p.pid === appPid), footprintMB: inUse.mb, footprintWhy: inUse.error, app: total(app), webkit: total(webkit), count: app.length, webContentMB: one(/WebKit\.WebContent/), webGpuMB: one(/WebKit\.GPU/), webContentIds: ids(/WebKit\.WebContent/), webGpuIds: ids(/WebKit\.GPU/) };
}

// ── The page's half: one long question (scripts/nativesoakPage.mjs) ────
const question = pageQuestion({ minutes: MINUTES, lookMinutes: LOOK_MINUTES, looks: LOOKS, songs: SONGS, stream: STREAM, key: KEY, url: listener?.url ?? '', width: WIDTH, height: HEIGHT, fps: FPS, metal: METAL, wall: WALL });

const data = mkdtempSync(join(tmpdir(), 'cg-nativesoak-'));
const file = join(data, 'question.js');
writeFileSync(file, question);
/*
  Which plate, said outright in both arms (the top of this file): 0 is the
  page's, 1 the helper's, whatever the data folder or a later default would
  choose. The helper's bundle is built here as macshell's wall check builds it
  (a second's work), so the helper plays this checkout's solver and not a
  bundle left by an older one. CG_METAL_PROJECTOR=1 only makes the Metal
  projector the one the app opens; the page opens the wall itself, as a
  performer does, with Send the show.
*/
let plateBundle = '';
if (METAL) {
  const { buildPlateBundle } = await import('./dawnplate-pack.mjs');
  plateBundle = join(root, 'node_modules/.cache/dawnplate/plate.mjs');
  await buildPlateBundle(plateBundle);
}
const env = { ...process.env, CHROMAGLASS_REPO: root, CHROMAGLASS_USER_DATA: data, CHROMAGLASS_QUERY: QUERY, CHROMAGLASS_BONJOUR: '0', CG_METAL_PLATE: METAL ? '1' : '0', ...(METAL ? { CG_DAWN_NODE: dawnNode, CG_DAWNPLATE_BUNDLE: plateBundle } : {}), ...(WALL ? { CG_METAL_PROJECTOR: '1', CHROMAGLASS_WALL: '1' } : {}) };
// A projector choice left in the shell would open a wall the run did not ask for.
// CHROMAGLASS_WALL is the word the app's WallPermit asks for (PLAN 13-native-1i): a launch
// that carries a check's question keeps off the projector unless the command sets it, and
// this run is such a launch that wants the wall.
if (!WALL) { delete env.CG_METAL_PROJECTOR; delete env.CHROMAGLASS_WALL; }
// As macshell's ask: a show key, port or assistant from the shell would change what the app opens on.
for (const k of ['SHOW_KEY', 'PORT', 'CHROMAGLASS_OFFLINE', 'CHROMAGLASS_ASSISTANT', 'CHROMAGLASS_ASSISTANT_FILE']) delete env[k];
// Online, unlike macshell's offline stream: the soak is the show as played, and the songs load from the app's own server either way.
writeFileSync(join(OUT, 'run.json'), JSON.stringify({ sha, minutes: MINUTES, size: `${WIDTH}x${HEIGHT}`, fps: FPS, looks: LOOKS, mode: MODE, show: SHOW, stream: STREAM, recorder: 'never started by the soak', plate: METAL ? 'Metal (CG_METAL_PLATE=1, the Dawn helper)' : 'page (CG_METAL_PLATE=0)', wall: WALL ? { display: wallAt.display?.name ?? null, pixels: wallAt.display?.pixels ?? null, hz: wallAt.display?.hz ?? null, found: wallAt.why, sizeBar: wallSize, hzBar: wallHz ?? 'the highest refresh the display reports in the run' } : null, started: new Date().toISOString() }, null, 2));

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
  that much short of three hours of streaming). With the stream off there
  is no publish to wait for, so the clock starts at the launch; the page
  plays ninety seconds past its minutes, which covers the start-up.
*/
while (STREAM && !exited && !s.publishes && Date.now() - t0 < 300_000) await sleep(500);
const tStream = STREAM ? (s.firstPublishAt ?? Date.now()) : t0;
// The watch for somebody else's heap or vmmap on the app (see "Memory probes" at the top). `child` is caffeinate, and the app is under it.
const probes = probeWatcher({ appPid: child.pid, appBin });
console.log(` min  video  keys  audio  gap ms  sound                    picture          app MB  cpu  webkit MB  in use MB`);
const minutes = [];
let minute = 0;
while (!exited && Date.now() < deadline) {
  await sleep(1000);
  probes.look();
  if (Date.now() - tStream < (minute + 1) * 60_000) continue;
  minute++;
  const sound = !STREAM ? { ok: null, why: 'no stream' } : s.publishes ? listen(data) : { ok: false, why: 'not publishing' };
  const picture = STREAM && (minute % 5 === 1 || minute <= 2) ? look(data) : null;
  // The stream's counts are taken and set back before the memory is read, so a slow reading does not hand one minute's frames to another.
  const counted = { minute, at: new Date().toISOString(), video: s.mVideo, keyframes: s.mKeys, audio: s.mAudio, gapMs: s.mGapMs, codec: aCodec, sound, picture };
  s.mVideo = 0; s.mAudio = 0; s.mKeys = 0; s.mGapMs = 0;
  const looking = setInterval(() => probes.look(), 1000);
  const procs = await processes(child.pid);
  clearInterval(looking);
  const r = { ...counted, ...procs };
  // The stamp written here is what was known as the minute turned; the look in flight may still find a probe in its last second, so the verdict stamps every minute again from the finished list, and probes.json holds that.
  stampMinutes([...minutes, r], probes.spans(), tStream);
  minutes.push(r); row(r);
  const snd = sound.ok === null ? 'no stream' : sound.ok ? `${sound.dbfs} dBFS ${sound.rate}/${sound.channels}` : `FAIL ${sound.why}`;
  const pic = picture ? (picture.ok ? `lit ${picture.lit} max ${picture.max}` : `FAIL ${picture.why ?? `lit ${picture.lit} max ${picture.max}`}`) : '';
  console.log(`${String(minute).padStart(4)} ${String(r.video).padStart(6)} ${String(r.keyframes).padStart(5)} ${String(r.audio).padStart(6)} ${String(r.gapMs).padStart(7)}  ${snd.slice(0, 24).padEnd(24)} ${pic.slice(0, 16).padEnd(16)} ${String(procs.app.rssMB).padStart(7)} ${String(procs.app.cpu).padStart(4)} ${String(procs.webkit.rssMB).padStart(10)} ${String(procs.footprintMB ?? '--').padStart(10)}`);
  if (procs.footprintMB === null) console.log(`       memory in use was not read in minute ${minute}, which fails the memory mark: ${procs.footprintWhy}`);
  if (r.probe) console.log(`       ${r.probe.tools.join(', ')} on the app was alive for ${r.probe.seconds} s of minute ${minute}: the minute is judged on the rest`);
}
if (!exited) { child.kill('SIGKILL'); await sleep(1000); }
await listener?.close();

const line = output.split('\n').find((l) => l.startsWith('RESULT '));
let page = null;
try { page = line ? JSON.parse(line.slice(7)) : null; } catch { page = null; }
// Every probe seen, now that the last look has answered: the minutes are stamped again from the whole list, and the page's rows (which only arrive now) for the first time, before page.json is written, so the file shows what each row was judged with.
await probes.settled();
const probeSpans = probes.spans();
stampMinutes(minutes, probeSpans, tStream);
stampPageRows(page?.rows, probeSpans);
writeFileSync(join(OUT, 'page.json'), JSON.stringify(page ?? { said: output.split('\n').slice(-40) }, null, 2));
rmSync(data, { recursive: true, force: true });

// ── The verdict ─────────────────────────────────────────────────────────
const judged = minutes.filter((m) => m.minute > WARMUP && m.minute <= MINUTES);
const need = 0.9 * FPS * 60;
const short = judged.filter((m) => framesShort(m, FPS));
const gapRead = gapsRead(gaps, probeSpans, s.gapsOver2s);
const unheard = judged.filter((m) => !m.sound.ok);
const dark = judged.filter((m) => m.picture && !m.picture.ok);
const inUse = memoryMark(judged, MINUTES);
// Said on the memory mark's line, and not judged: a replaced process takes its growth out of the sum (54r-1n-s12).
const gone = goneProcesses(judged);
const replaced = gone.length ? `; ${gone.length} WebKit process(es) replaced, the first ${gone[0].kind} at minute ${gone[0].minute}, so growth before it is not in this figure` : '';
const reconnects = page?.rows?.at(-1)?.reconnects;
// The page plate's own pace, every minute after the first: the stream can carry a steady 30 while the plate behind it drops to 20 and the encoder repeats frames.
const pageRows = (page?.rows ?? []).filter((r) => r.t > WARMUP * 60);
const slowPlate = pageRows.filter((r) => plateSlow(r, FPS));
const stateless = pageRows.filter((r) => r.error);
/*
  A mark that reads the stream is not judged when there is none: null, not
  true, so the report says "not judged" and no one reads a pass into a stream
  that never ran. The verdict (verdict() in nativesoakPage.mjs) takes only a
  real true as a pass, and null only with the stream off.
*/
const stream = (ok) => streamMark(STREAM, ok);
// The page's own watch (show mode's two marks): read in every mode, judged only with --show (see the top of this file).
const showMarks = watchMarks(page?.rows ?? [], WARMUP);
/*
  The Metal arm's marks (metalMarks in nativesoakPage.mjs, where each is told
  at length): the plate was the helper's, its pace, its longest stall, the
  wall's refreshes and size, and memory fitted per process. They stand where
  the page plate's two marks stood, since under the helper the page draws
  nothing and its frame count stays at zero. The watch's stall mark is left
  out of this arm because it would be the same reading twice: a Metal row's
  stall is already the helper's longest gap as the app timed it, and it is
  judged once, under the helper's name. WebKit's two processes come from this side's minute rows (ps, as
  the sums above), the helper's from the app's own answer in the page's rows,
  which is the footprint macOS charges it and so counts the GPU memory ps
  cannot see.
*/
const memory = [
  { name: 'WebContent', points: minutes.map((m) => ({ t: m.minute * 60, v: m.webContentMB, ids: m.webContentIds ?? [] })) },
  { name: 'the WebKit GPU process', points: minutes.map((m) => ({ t: m.minute * 60, v: m.webGpuMB, ids: m.webGpuIds ?? [] })) },
  { name: 'the helper', points: (page?.rows ?? []).map((r) => ({ t: r.t, v: r.helper?.footprintMB, ids: typeof r.helper?.pid === 'number' ? [r.helper.pid] : [] })) },
];
const watch = METAL ? showMarks.filter(([what]) => !/^no stall/.test(what)) : showMarks;
const metal = METAL ? metalMarks({ rows: page?.rows ?? [], warmup: WARMUP, fps: FPS, asked: env.CG_METAL_PLATE === '1', wall: WALL, wallSize, wallHz, memory, minutes: MINUTES }) : [];
const own = ownProcessMark(judged, listingError);
const marks = [
  ['the app ran the whole soak and answered', !!page && !page.error && !page.startError && minutes.length >= MINUTES, page?.error ?? page?.startError ?? (page ? `${minutes.length} of ${MINUTES} minutes` : `no answer; exit ${JSON.stringify(exited)}; the app said: ${output.split('\n').slice(-4).join(' | ')}`)],
  ...(METAL ? [] : [['the plate drawn was the page plate', env.CG_METAL_PLATE === '0', 'CG_METAL_PLATE=0']]),
  [`every minute brought at least ${need} frames`, stream(judged.length > 0 && short.length === 0), `${short.length} of ${judged.length} short${short.length ? `, first at minute ${short[0].minute} (${short[0].video})` : ''}`],
  ['no gap in the picture longer than 2 s', stream(gapRead.left === 0), `longest ${s.longestGapMs} ms, ${s.gapsOver2s} over 2 s${gapRead.excused.length ? `, ${gapRead.excused.length} of them inside a memory probe's hold` : ''}`],
  probeMark(judged, probes.state, gapRead, probeSpans),
  [`every minute's sound opened, decoded and was louder than ${SILENT_DBFS} dBFS`, stream(judged.length > 0 && unheard.length === 0), `${unheard.length} of ${judged.length} failed${unheard.length ? `, first at minute ${unheard[0].minute}: ${unheard[0].sound.why}` : ''}`],
  ['the picture was a lit plate', stream(dark.length === 0 && judged.some((m) => m.picture?.ok)), `${dark.length} dark of ${judged.filter((m) => m.picture).length} looked at`],
  ...(METAL ? [] : [[`the page plate drew at least ${0.9 * FPS} fps every minute`, pageRows.length > 0 && slowPlate.length === 0 && stateless.length === 0, `${slowPlate.length} slow, ${stateless.length} without a state, of ${pageRows.length}${slowPlate.length ? `, first at ${slowPlate[0].t} s (${slowPlate[0].plateFps})` : ''}`]]),
  // Each look the soak went to, read back off the glass before the next one: a Go that did nothing would otherwise leave six looks played as one.
  looksMark(page?.looks ?? [], pageRows, MINUTES, LOOK_MINUTES),
  ['the stream never reconnected or restarted', stream(s.publishes === 1 && typeof reconnects === 'number' && reconnects === 0), `${s.publishes} publishes, ${reconnects ?? '?'} reconnects`],
  // The sound is judged in every run the Metal plate draws, --show or not: that arm has no stream to hear it by, so without this a silent show passed.
  ...(SHOW || METAL ? watch : []),
  ...metal,
  // Without this the two memory marks would pass over a sum that had lost the page: see ownProcessMark.
  ['the app\'s own WebKit page and GPU processes were found every minute', own.ok, own.why],
  ['memory in use held (last 30 min within 25% of minutes 10–40)', inUse.ok, inUse.why + replaced],
];
for (const [what, ok, why] of marks) console.log(`${ok === null ? '--  ' : ok ? 'ok  ' : 'FAIL'}  ${what}: ${ok === null ? 'not judged: no stream' : why}`);
if (!SHOW) for (const [what, ok, why] of watch) console.log(`--    ${what}: ${ok ? 'would pass' : 'would FAIL'}, read but judged only with --show: ${why}`);
const pass = verdict(marks, STREAM);
writeFileSync(join(OUT, 'probes.json'), JSON.stringify(probeReport(probes.state, probeSpans, minutes, page?.rows, gapRead), null, 2));
const dbfs = judged.filter((m) => m.sound.ok).map((m) => m.sound.dbfs).sort((a, b) => a - b);
writeFileSync(join(OUT, 'report.json'), JSON.stringify({
  pass, sha, minutes: minutes.length, mode: MODE, show: SHOW, stream: STREAM, metal: METAL, wall: WALL, recorder: 'never started by the soak', marks: marks.map(([what, ok, why]) => ({ what, ok, why: ok === null ? 'not judged: no stream' : why })),
  sound: { codec: aCodec, rate: judged.find((m) => m.sound.rate)?.sound.rate ?? null, channels: judged.find((m) => m.sound.channels)?.sound.channels ?? null, quietestDbfs: dbfs[0] ?? null, medianDbfs: dbfs[Math.floor(dbfs.length / 2)] ?? null },
  totals: { video: s.video, keyframes: s.keyframes, audio: s.audio, longestGapMs: s.longestGapMs }, memory: { early: inUse.early, late: inUse.late, growth: inUse.growth, resident: inUse.resident },
  watch: { judged: SHOW, marks: watch.map(([what, ok, why]) => ({ what, ok, why })) },
  songs: page?.songs?.length ?? null, looks: page?.looks?.length ?? null, exited, finished: new Date().toISOString(),
}, null, 2));
writeFileSync(join(OUT, 'done'), pass ? 'pass\n' : 'fail\n');
await release();
console.log(`${pass ? 'PASS' : 'FAIL'}  ${OUT}`);
process.exit(pass ? 0 : 1);

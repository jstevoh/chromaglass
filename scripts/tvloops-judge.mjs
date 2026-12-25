/**
 * The judge of `npm run tvloops`: what a calm loop for the TV is read by, and
 * the lines it has to hold (its length, no sound, the seam, the crossfade's
 * end, that it keeps moving, its light and pattern, its first minute kept).
 *
 * A pure move out of scripts/tvloops.mjs (PLAN 50c-2l, 2026-12-25), which was
 * 76 bytes over the 40 KB a session can read in one go. The judge is the part
 * read apart: `--judge=<file>` and `--controls` use it and nothing of the
 * rendering, and the header of tvloops.mjs says what each line is and why its
 * bar is where it is. `check` and its two counts come with it because the
 * judge's report speaks through them, and `ff` because the judge reads every
 * film with it; tvloops.mjs takes all of them from here. The one change in the
 * move: the film of `--against` is handed in, where it was read from the
 * command's own words.
 */
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { readSamples, minutesOf, holdTo, LINES as KEEPS } from './halfhourmarks.mjs';
import { TV_LOOP_FPS as FPS } from '../src/lib/tvLoops.ts';

const SEAM_OVER_KEY = 3;
const MOVES_OVER_KEY = 3;
const KEEP_SHARE = 0.5;
const THUMB = 16;

export let failed = 0, passed = 0;
export const check = (name, ok, detail = '') => {
  if (ok) passed++; else failed++;
  console.log(`${ok ? ' ok ' : ' FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
};

function findFfmpeg() {
  for (const t of [process.env.FFMPEG, 'ffmpeg'].filter(Boolean)) if (spawnSync(t, ['-version'], { stdio: 'ignore' }).status === 0) return t;
  return null;
}
const ffmpeg = findFfmpeg();
if (!ffmpeg) { check('ffmpeg is here to make and read the films', false, 'none on the path and $FFMPEG unset'); process.exit(1); }
export const ff = (args, input) => {
  const r = spawnSync(ffmpeg, ['-v', 'error', '-y', ...args], { input, maxBuffer: 1 << 30 });
  if (r.status !== 0) throw new Error(`ffmpeg ${args.slice(0, 6).join(' ')}…: ${r.stderr.toString().slice(0, 400)}`);
  return r;
};

// ─── the judge ───────────────────────────────────────────────────────────────

const dist = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += Math.abs(a[i] - b[i]); return s / a.length; };
const median = (xs) => { const s = [...xs].sort((a, b) => a - b); const m = s.length >> 1; return s.length ? (s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2) : NaN; };
const meanOf = (f) => { let s = 0; for (const v of f) s += v; return s / f.length; };
const spreadOf = (f) => { const m = meanOf(f); let s = 0; for (const v of f) s += (v - m) ** 2; return Math.sqrt(s / f.length); };

/** Every frame ffmpeg finds in the file, as stored, 16x16 grey. */
function frames(file) {
  const r = ff(['-i', file, '-fps_mode', 'passthrough', '-vf', `scale=${THUMB}:${THUMB}:flags=area,format=gray`, '-f', 'rawvideo', '-']);
  const n = THUMB * THUMB, out = [];
  for (let i = 0; i + n <= r.stdout.length; i += n) out.push(r.stdout.subarray(i, i + n));
  return out;
}
/** The frame numbers of the keyframes, from ffmpeg's showinfo over the keyframes alone. */
function keyframes(file) {
  const r = spawnSync(ffmpeg, ['-v', 'info', '-skip_frame', 'nokey', '-i', file, '-vf', 'showinfo', '-f', 'null', '-'], { maxBuffer: 1 << 28 });
  const times = [...r.stderr.toString().matchAll(/pts_time:\s*([-\d.]+)/g)].map((m) => Number(m[1]));
  const t0 = times.length ? Math.min(...times) : 0;
  return times.map((t) => Math.round((t - t0) * FPS));
}
/** Length and track kinds, from ffmpeg's own reading of the container. */
function facts(file) {
  const r = spawnSync(ffmpeg, ['-hide_banner', '-i', file], { encoding: 'utf8' });
  const d = /Duration:\s*(\d+):(\d+):([\d.]+)/.exec(r.stderr);
  return {
    seconds: d ? Number(d[1]) * 3600 + Number(d[2]) * 60 + Number(d[3]) : NaN,
    audio: (r.stderr.match(/Stream #\d+:\d+[^:]*: Audio:/g) ?? []).length,
  };
}

export function judge(file, loopSeconds, seamSeconds, against = null) {
  const f = facts(file);
  const fr = frames(file);
  const steps = [];
  for (let i = 1; i < fr.length; i++) steps.push(dist(fr[i - 1], fr[i]));
  const keys = keyframes(file).filter((k) => k > 0 && k < fr.length);
  const keySteps = keys.map((k) => steps[k - 1]);
  const keyMed = median(keySteps);
  const seam = dist(fr[fr.length - 1], fr[0]);
  const largest = Math.max(...steps);
  // The step into the first frame the film plays alone, after the crossfade.
  const fadeFrames = Math.round(seamSeconds * FPS);
  const joint = seamSeconds > 0 ? steps[fadeFrames - 1] : null;
  const window = Math.round(Math.min(60, loopSeconds / 6) * FPS);
  const travels = [];
  for (let i = 0; i + window < fr.length; i += window) travels.push(dist(fr[i], fr[i + window]));
  // Each window's light and pattern: the mean over its frames of each frame's mean and spread.
  const light = [], pattern = [];
  for (let i = 0; i + window <= fr.length; i += window) {
    let m = 0, s = 0, n = 0;
    for (let j = i; j < i + window; j += Math.max(1, window >> 4)) { m += meanOf(fr[j]); s += spreadOf(fr[j]); n++; }
    light.push(m / n); pattern.push(s / n);
  }
  // Lines 7 and 8 on the keyframes (the controls' minutes are sixths); every minute due, each nearly whole.
  const span = window / FPS, need = Math.floor((loopSeconds - seamSeconds) / span), per = Math.floor(span / 2) - 1;
  const read = (src) => minutesOf(readSamples(ffmpeg, src, { keys: true }), { from: seamSeconds, span });
  const minutes = read(file);
  const whole = minutes.length >= Math.max(2, need) && minutes.every((m) => m.samples >= per);
  const first = whole ? holdTo(minutes.slice(1), minutes[0]) : null;
  const againstRead = against ? holdTo(minutes, read(against)) : null;
  return {
    file: path.basename(file), seconds: f.seconds, audio: f.audio, frames: fr.length, first, against: againstRead, againstFile: against && path.basename(against),
    medianStep: median(steps), keyMedian: keyMed, keyframes: keys.length + 1, seam, joint, largest,
    minTravel: Math.min(...travels), medianTravel: median(travels), windowSeconds: window / FPS,
    minLight: Math.min(...light), medianLight: median(light), minPattern: Math.min(...pattern), medianPattern: median(pattern),
  };
}
export const lines = (j, loopSeconds) => ({
  length: Math.abs(j.seconds - loopSeconds) <= 1 / FPS + 1e-3,
  audio: j.audio === 0,
  seam: j.seam <= SEAM_OVER_KEY * j.keyMedian,
  joint: j.joint === null || j.joint <= SEAM_OVER_KEY * j.keyMedian,
  // Strictly more: a picture the codec holds perfectly still has a travel and a keyframe step of 0.
  moves: j.minTravel > MOVES_OVER_KEY * j.keyMedian,
  light: j.minLight >= KEEP_SHARE * j.medianLight && j.minPattern >= KEEP_SHARE * j.medianPattern,
  first: !!j.first && KEEPS.every((k) => j.first[k].ok),
  firstLight: !!j.first && j.first.light.ok,
  firstColour: !!j.first && j.first.colour.ok,
  against: !j.against || KEEPS.every((k) => j.against[k].ok),
});
export const held = (h) => KEEPS.map((k) => (h[k].why ? `${k}: ${h[k].why}` : `${k} ${h[k].least.toFixed(2)} (minute ${h[k].at})`)).join(', ');
export function report(name, j, loopSeconds) {
  const l = lines(j, loopSeconds);
  const r = (x, y) => (y > 0 ? (x / y).toFixed(1) : '∞');
  check(`${name}: ${loopSeconds} s long, to a frame`, l.length, `${j.seconds.toFixed(3)} s, ${j.frames} frames`);
  check(`${name}: no audio track`, l.audio, `${j.audio} audio track(s)`);
  check(`${name}: the seam is one step across a keyframe, not a cut`, l.seam, `last to first ${j.seam.toFixed(2)}, ${r(j.seam, j.keyMedian)}x the median keyframe step ${j.keyMedian.toFixed(2)} (at most ${SEAM_OVER_KEY}x; median step ${j.medianStep.toFixed(2)})`);
  check(`${name}: the crossfade's end is one step too`, l.joint, j.joint === null ? 'no crossfade' : `${j.joint.toFixed(2)}, ${r(j.joint, j.keyMedian)}x the median keyframe step (at most ${SEAM_OVER_KEY}x); the largest step anywhere ${j.largest.toFixed(2)}, ${r(j.largest, j.keyMedian)}x, for the eye`);
  check(`${name}: it keeps moving, every ${j.windowSeconds} s`, l.moves, `least travel ${j.minTravel.toFixed(2)}, ${r(j.minTravel, j.keyMedian)}x the keyframe step (at least ${MOVES_OVER_KEY}x; median ${j.medianTravel.toFixed(2)})`);
  check(`${name}: it keeps its light and its pattern`, l.light, `least light ${j.minLight.toFixed(1)} of median ${j.medianLight.toFixed(1)}, least spread ${j.minPattern.toFixed(1)} of median ${j.medianPattern.toFixed(1)} (at least ${KEEP_SHARE} of each)`);
  check(`${name}: every minute keeps its first minute's light, colour, pattern and motion`, l.first, j.first ? `least of the first minute: ${held(j.first)} (at least ${j.first.light.bar} of each)` : 'a minute missing or thin');
  if (j.against) check(`${name}: every minute keeps the light, colour, pattern and motion of ${j.againstFile}`, l.against, `least of its median minute: ${held(j.against)} (at least ${j.against.light.bar} of each)`);
  return l;
}

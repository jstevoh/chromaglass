#!/usr/bin/env node
/**
 * Known answers for the flicker and light gates of the native app's films (`scripts/appfilm.mjs`,
 * PLAN 59-19j, 59-45).
 *
 *   npm run appfilmtest
 *
 * `npm run appfilm` itself opens the Mac app and takes minutes a film, so nothing in CI ever ran
 * its judge. That is how it came to pass three Screen Maze takes that showed two pictures by
 * turns, sixty times a second: it read one frame at 70%, and one frame of a flicker is a good
 * picture. The gate now reads three runs of fourteen frames, and this holds it to films whose
 * answer is known because they are made here.
 *
 * Two halves. The sums first, on frames made in memory: a ring of pictures of every length the
 * gate reaches (two to ten) comes back, and what a plate honestly does (drift, rest, grain, one
 * cut) does not. Then the whole judge on real files, encoded with ffmpeg as H.264 with a song in
 * them, because a gate can be right about frames and still seek to the wrong second, read the
 * wrong size or lose its verdict on the way out. Those films flicker in one stretch alone, always
 * clear of the frame at 70% the old gate read, and the verdict has to name that stretch and no
 * other: a gate that had lost one of its three windows, or looked at one second three times,
 * would pass a film that is only wrong there. Every bad film must be bad for the flicker and for
 * nothing else, or a clip that merely came out black would count as a flicker found.
 */
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { apartOf, cameBack, comesBack, flickerFrameSize, flickerWindows, judge } from './appfilm.mjs';

let failed = 0;
const check = (ok, what, got) => {
  if (!ok) failed++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}${got !== undefined ? ` (${got})` : ''}`);
};
const f1 = (x) => x.toFixed(1);

/** One frame of a plate, rgb24: a lit disc over a slope of light, both moved along by `t` seconds, coloured by `tint`. */
function plate(w, h, t, tint = [230, 140, 90]) {
  const px = Buffer.alloc(w * h * 3), cx = w * (0.3 + 0.08 * t), cy = h * (0.4 + 0.05 * t), r = h * 0.28;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const lit = Math.min(1, Math.max(0.12 + 0.2 * (x / w), 1.2 - Math.hypot(x - cx, y - cy) / r));
    for (let c = 0; c < 3; c++) px[(y * w + x) * 3 + c] = tint[c] * lit;
  }
  return px;
}
/** A square of `side` pixels painted over a frame, its corner at (x0, y0). */
function square(px, w, x0, y0, side, rgb) {
  for (let y = y0; y < y0 + side; y++) for (let x = x0; x < x0 + side; x++) for (let c = 0; c < 3; c++) px[(y * w + x) * 3 + c] = rgb[c];
  return px;
}

// (a) The sums, on fourteen frames in memory.
const W = 160, H = 100, FPS = 30, fourteen = (draw) => Array.from({ length: 14 }, (_, k) => draw(k));
const read = (frames) => comesBack(apartOf(frames, W, H));
const said = (r) => `wall ${f1(r.wall.next)} next, ${f1(r.wall.back)} least on ${r.on}; block ${f1(r.block.next)} and ${f1(r.block.back)}`;
for (let n = 2; n <= 10; n++) {
  // n discs spaced round the frame, shown in turn: every neighbour differs, and the nth on is the same picture.
  const r = read(fourteen((k) => plate(W, H, (k % n) * (6 / n))));
  check(cameBack(r) && r.on === n && r.wall.back === 0, `(a) ${n} pictures shown in turn come back, ${n} frames on`, said(r));
}
/*
  A small patch is a fortieth of this frame and cannot move the wall's mean past its bar, so
  only the blocks can see it. The patch sits across four blocks, as a real one would.
*/
const patch = read(fourteen((k) => square(plate(W, H, 0), W, 110, 50, 20, k % 2 ? [60, 60, 60] : [76, 76, 76])));
check(cameBack(patch) && patch.wall.next < patch.wall.back * 1.25 + 0.5, '(a) a small patch by turns comes back in its block where the wall reads calm', said(patch));
// One channel at a time: a sum that read red alone passed a red and blue pair, whose red changes too.
for (const [c, name] of ['red', 'green', 'blue'].entries()) {
  const r = read(fourteen((k) => plate(W, H, 0, [120, 120, 120].map((v, i) => (i === c && k % 2 ? 220 : v)))));
  check(cameBack(r) && r.on === 2, `(a) a picture by turns in its ${name} alone comes back`, said(r));
}
let noise = 1;
const grain = () => (noise = (noise * 48271) % 2147483647) / 2147483647;
for (const [name, frames] of [
  ['a drifting plate', fourteen((k) => plate(W, H, k / FPS))],
  ['a plate moving ten times as fast', fourteen((k) => plate(W, H, k / 3))],
  ['a still one', fourteen(() => plate(W, H, 1))],
  ['a still one under fresh grain', fourteen(() => plate(W, H, 1).map((v) => Math.min(255, v + 24 * grain())))],
  ['one cut to another picture', fourteen((k) => plate(W, H, k < 7 ? 0 : 5, k < 7 ? undefined : [90, 140, 230]))],
]) { const r = read(frames); check(!cameBack(r), `(a) ${name} does not come back`, said(r)); }
/*
  The bars are the video loop's own (`scripts/videoloop.mjs`, its flicker lines): a quarter over,
  and half a step on the wall or one and a half in a block. Held at both sides, so that a gate
  and the loop's check cannot come to disagree about what a flicker is by a quiet edit here.
*/
const at = (wn, wb, bn, bb) => cameBack({ wall: { next: wn, back: wb }, block: { next: bn, back: bb } });
check(at(13, 10, 0, 0) && !at(12.99, 10, 0, 0), '(a) the wall\'s bar is a quarter over and half a step');
check(at(0, 0, 14, 10) && !at(0, 0, 13.99, 10), '(a) a block\'s bar is a quarter over and a step and a half');

// (b) Where it looks, and at what size.
const win = (d, r) => flickerWindows(d, r).map(f1).join(', ');
check(win(20, 60) === '5.0, 10.0, 15.0', '(b) a 20 s film is read at 5, 10 and 15 s', win(20, 60));
const short = flickerWindows(0.6, 30);
check(short.length >= 1 && short.every((t) => t >= 0 && t + 14 / 30 <= 0.6), '(b) a film hardly longer than a run is read inside its end', short.map((t) => t.toFixed(2)).join(', '));
const size = (w, h) => { const s = flickerFrameSize(w, h); return `${s.w}x${s.h}`; };
check(size(2560, 1440) === '320x180' && size(1080, 1920) === '102x180', '(b) a wide film is read at 320x180 and an upright one in its own shape', `${size(2560, 1440)}, ${size(1080, 1920)}`);

// (c) The whole judge, on files.
const dir = mkdtempSync(join(tmpdir(), 'cg-appfilmtest-')), LONG = 4;
const ff = (a, input) => { const r = spawnSync('ffmpeg', ['-nostdin', '-v', 'error', '-y', ...a], { input, maxBuffer: 1 << 28 }); if (r.error || r.status !== 0) throw new Error(`appfilmtest: ffmpeg could not make a clip: ${r.error?.message ?? r.stderr}`); };
try {
  const song = join(dir, 'song.wav');
  ff(['-f', 'lavfi', '-i', `sine=frequency=220:duration=${LONG}`, song]);
  /** Encodes a film of `draw(k, seconds)` with the song in it, and has the gate judge it. */
  const judged = (name, w, h, draw) => {
    const file = join(dir, `${name}.mp4`), frames = Buffer.concat(Array.from({ length: LONG * FPS }, (_, k) => draw(k, k / FPS)));
    ff(['-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', `${w}x${h}`, '-r', String(FPS), '-i', '-', '-i', song, '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18', '-pix_fmt', 'yuv420p', '-c:a', 'aac', file], frames);
    return judge(file, song, { fps: FPS, width: w, height: h });
  };
  const w = 320, h = 180, told = (r) => r.bad.join('; ') || 'nothing bad';
  const solid = (rgb) => { const px = Buffer.alloc(w * h * 3); for (let i = 0; i < px.length; i += 3) { px[i] = rgb[0]; px[i + 1] = rgb[1]; px[i + 2] = rgb[2]; } return px; };
  const splitDim = () => { const px = Buffer.alloc(w * h * 3); for (let y = 0; y < h; y++) for (let x = w >> 1; x < w; x++) { const i = (y * w + x) * 3; px[i] = 34; px[i + 1] = 34; px[i + 2] = 34; } return px; };
  const lightSaid = (r) => `${r.light.lit}/${r.light.samples.length} lit (need ${r.light.needed}): ${r.light.samples.map((s) => `${f1(s.at)}s:${s.brightest}/${f1(s.spread)}`).join(' ')}`;
  const clean = judged('clean', w, h, (k, t) => plate(w, h, t));
  check(clean.bad.length === 0 && clean.flicker.windows.length === 3 && clean.flicker.windows.every((x) => x.frames === 14 && x.wall.next > 0.1),
    '(c) a drifting film passes, its three runs of fourteen frames read and moving', `${told(clean)}; ${clean.flicker.windows.map((x) => `${x.frames} at ${f1(x.at)} s`).join(', ')}`);
  check(clean.light.samples.length === 5 && clean.light.lit === 5 && clean.light.needed === 3 && clean.light.samples.every((s) => s.ok),
    '(c) a drifting film is lit and varied at all five sampled frames', lightSaid(clean));
  // Dark dips stay clear of the flicker runs at 1, 2 and 3 s (each 0.47 s long) while covering the sampled points (0.4, 2.8 s).
  const dip70 = judged('dip70', w, h, (k, t) => plate(w, h, t, t >= 2.55 && t <= 2.95 ? [36, 36, 36] : undefined));
  const at70 = dip70.light.samples.find((s) => Math.abs(s.at - 2.8) < 0.05);
  check(dip70.bad.length === 0 && Boolean(at70) && at70.brightest < 40 && !at70.ok && dip70.light.lit === 4 && dip70.light.samples.length === 5,
    '(c) a film that dips below 40 at 70% alone still passes', `${told(dip70)}; ${lightSaid(dip70)}`);
  const flat70 = judged('flat70', w, h, (k, t) => (t >= 2.55 && t <= 2.95 ? solid([120, 120, 120]) : plate(w, h, t)));
  const flatAt70 = flat70.light.samples.find((s) => Math.abs(s.at - 2.8) < 0.05);
  check(flat70.bad.length === 1 && flat70.bad[0].startsWith('black or flat') && Boolean(flatAt70) && flatAt70.spread < 3 && flat70.light.lit === 4 && flat70.light.bare === 1,
    '(c) a film that is one flat colour at 70% alone fails, as it did when that was the only frame read', `${told(flat70)}; ${lightSaid(flat70)}`);
  const dipTwo = judged('dipTwo', w, h, (k, t) => plate(w, h, t, (t >= 0.15 && t <= 0.65) || (t >= 2.55 && t <= 2.95) ? [36, 36, 36] : undefined));
  check(dipTwo.bad.length === 0 && dipTwo.light.lit === 3 && dipTwo.light.needed === 3,
    '(c) a film with three of five frames lit passes', `${told(dipTwo)}; ${lightSaid(dipTwo)}`);
  const black = judged('black', w, h, () => solid([0, 0, 0]));
  check(black.bad.length === 1 && black.bad[0].startsWith('black or flat') && black.light.lit === 0,
    '(c) a black film fails', `${told(black)}; ${lightSaid(black)}`);
  const dim = judged('dim', w, h, () => splitDim());
  check(dim.bad.length === 1 && dim.bad[0].startsWith('black or flat') && dim.light.lit === 0 && dim.light.samples.every((s) => s.brightest < 40 && s.spread >= 3),
    '(c) a varied film below 40 everywhere still fails the bar of 40', `${told(dim)}; ${lightSaid(dim)}`);
  const flat = judged('flat', w, h, () => solid([120, 120, 120]));
  check(flat.bad.length === 1 && flat.bad[0].startsWith('black or flat') && flat.light.lit === 0 && flat.light.samples.every((s) => s.brightest >= 40 && s.spread < 3),
    '(c) a flat bright film fails', `${told(flat)}; ${lightSaid(flat)}`);
  const oneLit = judged('oneLit', w, h, (k, t) => (t >= 1.75 && t <= 2.25 ? plate(w, h, t) : solid([0, 0, 0])));
  check(oneLit.bad.length === 1 && oneLit.bad[0].startsWith('black or flat') && oneLit.light.lit === 1 && oneLit.light.needed === 3,
    '(c) a mostly black film with one lit frame still fails', `${told(oneLit)}; ${lightSaid(oneLit)}`);
  const twoLit = judged('twoLit', w, h, (k, t) => (t < 1.6 ? plate(w, h, t) : solid([0, 0, 0])));
  check(twoLit.bad.length === 1 && twoLit.bad[0].startsWith('black or flat') && twoLit.light.lit === 2 && twoLit.light.needed === 3,
    '(c) a film that goes black before halfway fails', `${told(twoLit)}; ${lightSaid(twoLit)}`);
  // The film that dies: lit at 10, 30 and 50%, so a count of lit frames alone passes it.
  const dies = judged('dies', w, h, (k, t) => (t < 2.2 ? plate(w, h, t) : solid([0, 0, 0])));
  check(dies.bad.length === 1 && dies.bad[0].startsWith('black or flat') && dies.light.lit === 3 && dies.light.bare === 2,
    '(c) a film that goes black just past halfway and stays black fails', `${told(dies)}; ${lightSaid(dies)}`);
  // One black moment at each of the five places, the rest of the film lit.
  for (const frac of [0.1, 0.3, 0.5, 0.7, 0.9]) {
    const r = judged(`out${frac}`, w, h, (k, t) => (Math.abs(t - LONG * frac) < 0.1 ? solid([0, 0, 0]) : plate(w, h, t)));
    check(r.light.bad.length === 1 && r.light.lit === 4 && r.light.bare === 1, `(c) a film black at ${frac * 100}% alone fails`, `${told(r)}; ${lightSaid(r)}`);
  }
  const mixedBad = judged('mixedBad', w, h, (k, t) => ((t >= 0.8 && t < 1.6) || (t >= 2.4 && t < 3.2) ? solid([120, 120, 120]) : splitDim()));
  check(mixedBad.bad.length === 1 && mixedBad.bad[0].startsWith('black or flat') && mixedBad.light.lit === 0
    && mixedBad.light.samples.some((s) => s.brightest >= 40) && mixedBad.light.samples.some((s) => s.spread >= 3),
    '(c) dim varied frames mixed with bright flat frames still fail because no frame clears both bars', `${told(mixedBad)}; ${lightSaid(mixedBad)}`);
  // Each flicker covers one run (fourteen frames are 0.47 s) with a tenth of a second to spare either side; the old gate's frame is at 2.8 s.
  for (const from of [1, 2, 3]) {
    const r = judged(`turns${from}`, w, h, (k, t) => plate(w, h, t, t >= from - 0.1 && t < from + 0.6 && k % 2 ? [90, 140, 230] : undefined));
    check(r.bad.length === 1 && r.bad[0].startsWith(`flicker at ${f1(from)} s`), `(c) two pictures by turns round ${from} s alone fail the film, there and nowhere else`, told(r));
  }
  const small = judged('patch', w, h, (k, t) => square(plate(w, h, t), w, 230, 100, 24, k % 2 ? [40, 40, 40] : [120, 120, 120]));
  check(small.bad.length === 3 && small.bad.every((b) => b.startsWith('flicker at')), '(c) a small patch by turns all through fails at all three', told(small));
  const tall = judged('upright', 180, 320, (k, t) => plate(180, 320, t, k % 2 ? [90, 140, 230] : undefined));
  check(tall.bad.length === 3 && tall.bad.every((b) => b.startsWith('flicker at')) && tall.flicker.size === '102x180', '(c) an upright film by turns fails at all three', `${tall.flicker.size}; ${told(tall)}`);
} finally { rmSync(dir, { recursive: true, force: true }); }

/*
  (d) Importing the judge must not start a film, and asking for one must still do something: a
  guard that never opened would leave `npm run appfilm` printing nothing and passing. Off a Mac it
  says where to run it; on one, a list of films that is not there stops it before anything is built.
*/
const cli = spawnSync(process.execPath, [join(dirname(fileURLToPath(import.meta.url)), 'appfilm.mjs'), '--jobs', join(dir, 'none.json')], { encoding: 'utf8' });
check(cli.status === 1 && /run this on the MacBook Pro|none\.json/.test(cli.stdout + cli.stderr), '(d) the command itself still answers when it is run', `exit ${cli.status}`);

console.log(failed ? `appfilmtest: ${failed} failed` : 'appfilmtest: all ok');
process.exit(failed ? 1 : 0);

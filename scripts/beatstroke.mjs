#!/usr/bin/env node
/**
 * `npm run beatstroke`: the bass level comes down with the kick, at once
 * (lib/soundLevels.ts smoothLevels, PLAN 57-16).
 *
 * What was asked: the owner wanted the liquid locked tighter to the kicks and
 * answering them harder. What was measured on the music films (57-12's, the
 * plate's motion folded on the song's kicks at 30 fps) was an answer on time,
 * one film frame after the kick on every look, but weak and soft: the press,
 * every beat-riding look's hand, follows the bass level, and that level rose
 * through the same one-pole smoothing it fell through, on top of the
 * analyser's own. The squeeze film under a pressed glass flows at r/(2h) times
 * dh/dt, so a glass brought down over five frames pushes the liquid over five
 * frames: a drift, not a hit. The level now takes a louder reading at once and
 * falls at the old pace.
 *
 * How: the show's own band (`renderBand`, the simulated band's score rendered
 * to samples, its kicks' times known) heard through the render's ear
 * (`SongEar`, the analyser emulated, the levels and their smoothing exactly
 * as the plate gets them) at 60 fps (the show) and 30 (a film). The press's
 * depth is the shipped arithmetic (`bassPressFor` on `bassRouteValue`, Sound
 * Drive 0.6) on that level. Folded on the kicks from the fifth second:
 *
 *   1. The down-stroke is on the kick: of the depth the glass gains between a
 *      kick and the next, at least 0.9 in the readings of the first 20 ms
 *      from the one that first holds the kick at 60 fps (two readings), and
 *      0.7 at 30 (one reading, a 30th, which a kick's attack can straddle).
 *   2. The control: the same readings through the old smoothing (the level
 *      rising at 0.35 a frame, as it falls; the raw level recovered from the
 *      shipped one exactly, since a rise is taken whole) gain at most 0.6 in
 *      those readings at 60 (it gains 0.51). If it did not, the band's kicks
 *      would be too slow or the fold too coarse to tell a ramp from a hit,
 *      and (1) would say nothing.
 *   3. The stroke is the hand it was: the depth gained per kick within 25%
 *      of the old smoothing's, and the depth given back from 100 ms after
 *      the kick to the next within 25% too. Taking the rise whole reaches the
 *      peak the smoothing used to cut off, 14% deeper on the band; a level
 *      that sat higher between kicks (a peak held, the frame-to-frame
 *      scatter rectified into a deeper press) would go well past that.
 *   4. Its fastest frame, the squeeze film's push at its strongest, is at
 *      least twice the old one's at 60 fps.
 *
 * Arithmetic only, about ten seconds: the `sound` shard.
 */
import { renderBand } from './band.mjs';
import { SongEar } from '../src/lib/songTrack.ts';
import { LEVEL_SMOOTHING } from '../src/lib/soundLevels.ts';
import { bassPressFor, bassRouteValue } from '../src/lib/squish.ts';

let failed = 0;
const check = (name, ok, detail = '') => {
  if (!ok) failed++;
  console.log(`${ok ? ' ok  ' : ' FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};

const SR = 48000, SECONDS = 40, FROM = 5;
const { pcm, kicks } = renderBand(SECONDS, SR);
const depthOf = (bass) => bassPressFor(bassRouteValue(bass, 1), false, 0.6, 1);

/** The press's depth each frame, as shipped and through the old smoothing (the rise smoothed as the fall). */
function strokes(fps) {
  const ear = new SongEar(pcm, SR, fps);
  const k = 1 - Math.pow(1 - LEVEL_SMOOTHING.bass, 60 / fps);
  const now = [], old = [];
  let prevNow = null, prevOld = null;
  for (let i = 0; i < ear.frames; i++) {
    const b = ear.next().bass;
    // The shipped level takes a rise whole, so the raw reading is the shipped one on a rise;
    // on a fall the shipped level is prev + (raw - prev)·k, so raw = prev + (b - prev)/k.
    const raw = prevNow === null || b >= prevNow ? b : prevNow + (b - prevNow) / k;
    const o = prevOld === null ? raw : prevOld + (raw - prevOld) * k;
    now.push(depthOf(b));
    old.push(depthOf(o));
    prevNow = b;
    prevOld = o;
  }
  return { now, old };
}

/** Folded on the kicks: the share of the depth gained in the first 20 ms, per kick, the fastest frame's gain, and what is given back from 100 ms to the next kick. */
function fold(depth, fps) {
  let n = 0, first = 0, all = 0, fastest = 0, back = 0;
  const early = Math.floor(0.02 * fps), b0 = Math.round(0.1 * fps);
  for (let q = 0; q < kicks.length - 1; q++) {
    const kick = kicks[q];
    if (kick.t < FROM || kick.t > SECONDS - 1) continue;
    // The reading that first holds the kick: frame i reads the samples up to i/fps.
    const f0 = Math.ceil(kick.t * fps);
    // To the frame before the next kick's (a beat is 0.49 s at the band's 122 bpm; the window
    // reaching the next kick counted its stroke as this one's), and at most 0.45 s.
    const end = Math.min(Math.round(0.45 * fps), Math.ceil(kicks[q + 1].t * fps) - f0 - 1);
    n++;
    for (let j = 0; j <= end; j++) {
      const d = depth[f0 + j] - depth[f0 + j - 1];
      if (d > 0) { all += d; if (j <= early) first += d; fastest = Math.max(fastest, d); }
      else if (j >= b0) back -= d;
    }
  }
  return { kicks: n, share: first / all, perKick: all / n, fastest: fastest, back: back / n };
}

const f = (x, d = 2) => x.toFixed(d);
for (const fps of [60, 30]) {
  const { now, old } = strokes(fps);
  const a = fold(now, fps), b = fold(old, fps), early = Math.floor(0.02 * fps);
  console.log(`${fps} fps, ${a.kicks} kicks: down-stroke in its first ${early + 1} reading(s) ${f(a.share)} (old ${f(b.share)}), per kick ${f(a.perKick * 1e3, 3)} (old ${f(b.perKick * 1e3, 3)}), fastest frame ${f(a.fastest * 1e3, 3)} (old ${f(b.fastest * 1e3, 3)}), let up from 100 ms ${f(a.back * 1e3, 3)} (old ${f(b.back * 1e3, 3)}) ×1e-3`);
  const bar = fps === 60 ? 0.9 : 0.7;
  check(`${fps} fps: the down-stroke lands on the kick`, a.kicks >= 60 && a.share >= bar, `${f(a.share)} of it in its first ${early + 1} reading(s) over ${a.kicks} kicks, at least ${bar}`);
  if (fps === 60) {
    check('60 fps control: the old smoothing spreads the stroke over more readings', b.share <= 0.6, `${f(b.share)}`);
    check('60 fps: its fastest frame is at least twice the old one', a.fastest >= 2 * b.fastest, `${f(a.fastest / b.fastest)}x`);
  }
  check(`${fps} fps: as deep a stroke as before`, Math.abs(a.perKick / b.perKick - 1) <= 0.25, `${f(a.perKick / b.perKick)}x`);
  check(`${fps} fps: let up as before`, Math.abs(a.back / b.back - 1) <= 0.25, `${f(a.back / b.back)}x`);
}

if (failed) { console.log(`\nbeatstroke: ${failed} FAILED`); process.exit(1); }
console.log('\nbeatstroke: all ok');

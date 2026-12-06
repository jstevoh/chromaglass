#!/usr/bin/env node
/**
 * Known answers for the jitter run's sums (`scripts/jittermarks.mjs`,
 * `npm run jittermarks`, PLAN.md 47p-7c). Node only, no ffmpeg: the films are
 * made here as reelreader's cadence read takes them (a 64×36 grey frame and
 * its timestamp each), so every line knows exactly what was planted.
 *
 * The film is a travelling wave across the frame, one twentieth of a cycle a
 * frame at 60 fps: every frame steps by about the same amount, as a liquid
 * plate drifting does, and nothing wraps (a wrap is a cut). What is planted:
 * a frame left out of the clock with the motion kept to time (the page missed
 * a refresh, the step clock caught up: what a take from the Record button
 * holds), a picture shown twice, a gap at the take's first frame (the
 * encoder starting), a long gap, and many misses (more than the read lists).
 */
import { cadenceFromFrames } from 'reelreader/scripts/watchcadence.mjs';
import { JITTER, dropsOf, rafMisses, verdict } from './jittermarks.mjs';

let failed = 0;
const check = (ok, what, got) => {
  if (!ok) failed++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}${got !== undefined ? ` (${got})` : ''}`);
};

const W = 64, H = 36, P = 1 / 60;
const near = (t, list) => list.some(x => Math.abs(t - x) < P / 2);
/** `gaps`: frames after which one (or `long`: four) frames are missing from the clock, motion kept to time; `holds`: frames that show the picture before. */
function film({ seconds = 20, gaps = [], long = [], holds = [] } = {}) {
  const times = [], frames = [];
  for (let t = 0; t < seconds;) {
    const ct = near(t, holds) ? t - P : t;
    const f = new Uint8Array(W * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) f[y * W + x] = Math.round(128 + 90 * Math.sin(2 * Math.PI * (x / 24 + y / 40 - ct * 0.6)));
    times.push(t); frames.push(f);
    t += near(t, gaps) ? 2 * P : near(t, long) ? 5 * P : P;
  }
  return { times, frames };
}
const read = o => cadenceFromFrames(film(o));

// (a) A smooth take: nothing.
const smooth = dropsOf(read({}));
check(smooth && smooth.count === 0 && smooth.perMin === 0, '(a) a smooth 20 s take has no hitch', smooth && `${smooth.count}`);
check(verdict(smooth, null).pass, '(a) and passes the bar');

// (b) One missed refresh with the motion kept to time: one hitch, at its time.
const gapRaw = read({ gaps: [6] });
const gap = dropsOf(gapRaw);
check(gap.count === 1 && gap.hitches[0].kind === 'gap' && Math.abs(gap.hitches[0].t - 6) < P / 2,
  '(b) one missed refresh reads as one hitch at 6.00 s, a gap', `${gap.count}: ${gap.hitches.map(h => `${h.kind} ${h.t}`).join(', ')}; the read alone listed ${gapRaw.hitchCount}`);
check(gap.worstMs >= 15 && gap.worstMs <= 19, '(b) its size is one refresh, about 16.7 ms', `${gap.worstMs} ms`);

// (c) Three misses, as the Chromium take planted them: three.
const three = dropsOf(read({ gaps: [3, 9, 15] }));
check(three.count === 3, '(c) three missed refreshes read as three hitches', `${three.count}: ${three.hitches.map(h => `${h.kind} ${h.t}`).join(', ')}`);

// (d) A picture shown twice with the clock even (the page drew, the step did not move): kept.
const held = dropsOf(read({ holds: [10] }));
check(held.count === 1 && held.hitches[0].kind !== 'gap', '(d) a picture shown twice on an even clock is one hitch, not a gap', `${held.count}: ${held.hitches.map(h => `${h.kind} ${h.t}`).join(', ')}`);

// (e) The recorder's start: a gap after the first frame is not the show's.
const startRaw = read({ gaps: [0] });
const start = dropsOf(startRaw);
check(startRaw.hitchCount >= 1 && start.count === 0, `(e) a gap at the take's first frame is the recorder starting, left out (first ${JITTER.start} s)`, `read ${startRaw.hitchCount}, kept ${start.count}`);

// (f) A long hitch: four refreshes missed is one hitch of about 67 ms, and in
// a minute's take (one a minute, inside the rate) fails the bar on its size alone.
const longOne = dropsOf(read({ seconds: 61, long: [8] }));
const vLong = verdict(longOne, null);
check(longOne.count === 1 && longOne.worstMs > 60 && longOne.worstMs < 72, '(f) four missed refreshes are one hitch of about 67 ms', `${longOne.count}, ${longOne.worstMs} ms`);
check(!vLong.pass && vLong.lines.find(l => /over 34 ms/.test(l.what)).ok === false && vLong.lines[0].ok, '(f) which fails on its size, not its rate');

// (g) The rate against the control: a control's floor is subtracted, the bar is one a minute above it.
const ctl = { perMin: 3 };
check(verdict({ ...three, perMin: 3.9 }, ctl).pass, '(g) 3.9/min over a control at 3/min passes (0.9 above)');
check(!verdict({ ...three, perMin: 4.2 }, ctl).pass, '(g) 4.2/min over the same control fails (1.2 above)');
check(!verdict(three, null).pass && verdict(three, { perMin: 9 }).pass, '(g) three in 20 s fails with no floor, passes over a control that drops as many');

// (h) Uneven clock: the bar's third line reads intervalCV.
check(!verdict({ ...smooth, intervalCV: 0.08 }, null).pass && verdict({ ...smooth, intervalCV: 0.02 }, null).pass, '(h) a frame clock 8% uneven fails, 2% passes');

// (i) More misses than the read lists (it keeps 50): the count is the read's own, less what was folded.
const many = Array.from({ length: 70 }, (_, i) => 1 + i * 0.25);
const lotsRaw = read({ seconds: 20, gaps: many });
const lots = dropsOf(lotsRaw);
check(lots.estimated && lots.count >= 65 && lots.count <= 75, '(i) seventy missed refreshes count about seventy, past the read\'s list of 50, an estimate said so', `${lots.count} (read ${lotsRaw.hitchCount}, listed ${lotsRaw.hitches.length})`);

// (j) The page's refreshes: stamps at 60 Hz with 1, then 3 missed.
const stamps = [];
for (let t = 0, k = 0; k < 600; k++) { stamps.push(t); t += k === 100 ? 2 * 1000 / 60 : k === 300 ? 4 * 1000 / 60 : 1000 / 60; }
const rm = rafMisses(stamps);
check(rm.missed === 4 && Math.round(rm.hz) === 60, '(j) the page\'s stamps: 1 and 3 missed refreshes count 4, at 60 Hz', `${rm.missed} at ${rm.hz.toFixed(1)} Hz`);
const rmPart = rafMisses(stamps, 0, 3000);
check(rmPart.missed === 1, '(j) only the take\'s seconds are counted', `${rmPart.missed}`);

console.log(failed ? `\n${failed} FAILED` : '\nall passed');
process.exit(failed ? 1 : 0);

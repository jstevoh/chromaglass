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
import { JITTER, dropsOf, gpuDoneRead, presentsRead, rafMisses, verdict } from './jittermarks.mjs';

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

// (c) Three misses, as the Chromium take planted them: three gaps, each where it was planted.
const three = dropsOf(read({ gaps: [3, 9, 15] }));
check(three.count === 3 && [3, 9, 15].every((t, i) => three.hitches[i]?.kind === 'gap' && Math.abs(three.hitches[i].t - t) < P / 2),
  '(c) three missed refreshes read as three gaps at 3, 9 and 15 s', `${three.count}: ${three.hitches.map(h => `${h.kind} ${h.t}`).join(', ')}`);

// (d) A picture shown twice with the clock even (the page drew, the step did not move): kept.
const held = dropsOf(read({ holds: [10] }));
check(held.count === 1 && held.hitches[0].kind !== 'gap' && Math.abs(held.hitches[0].t - 10) < P / 2, '(d) a picture shown twice on an even clock is one hitch at 10.00 s, not a gap', `${held.count}: ${held.hitches.map(h => `${h.kind} ${h.t}`).join(', ')}`);

// (e) The recorder's start: a gap in the first quarter second is not the show's. Until reelreader
// 0.9.0 the read itself listed the interval after the very first frame, and this line planted its
// gap there. 0.9.0 leaves that one out (reelreader R-196), so a gap at 0 no longer reaches
// `dropsOf` and planting it would test nothing here. The gap is planted at 0.1 s instead, still
// inside the start this file leaves out, where the read does list it; the first frame's own gap
// must come to nothing as well, whichever of the two drops it.
const startRaw = read({ gaps: [0.1] });
const start = dropsOf(startRaw);
check(startRaw.hitchCount >= 1 && start.count === 0, `(e) a gap at 0.1 s is the recorder starting, left out (first ${JITTER.start} s)`, `read ${startRaw.hitchCount}, kept ${start.count}`);
const first = dropsOf(read({ gaps: [0] }));
check(first.count === 0, "(e) and so is one at the take's first frame", `kept ${first.count}`);

// (f) A long hitch: four refreshes missed is one hitch of about 67 ms, and in
// a minute's take (one a minute, inside the rate) fails the bar on its size alone.
const longOne = dropsOf(read({ seconds: 61, long: [8] }));
const vLong = verdict(longOne, null);
check(longOne.count === 1 && longOne.worstMs > 60 && longOne.worstMs < 72, '(f) four missed refreshes are one hitch of about 67 ms', `${longOne.count}, ${longOne.worstMs} ms`);
check(!vLong.pass && vLong.lines.find(l => /over 34 ms/.test(l.what)).ok === false && vLong.lines[0].ok, '(f) which fails on its size, not its rate');

// (g) The rate against the control: its floor is taken off, the bar is one a minute
// above it, and a floor counts for at most floorMax (a recorder that drops frames
// cannot excuse a look's).
check(verdict({ ...three, perMin: 1.4 }, { perMin: 0.5 }).pass, '(g) 1.4/min over a control at 0.5/min passes (0.9 above)');
check(!verdict({ ...three, perMin: 1.6 }, { perMin: 0.5 }).pass, '(g) 1.6/min over the same control fails (1.1 above)');
check(verdict({ ...three, perMin: 1.9 }, { perMin: 9 }).pass && !verdict({ ...three, perMin: 2.1 }, { perMin: 9 }).pass,
  `(g) a control at 9/min excuses only ${JITTER.floorMax}: 1.9/min passes, 2.1 fails`);
check(!verdict(three, null).pass, '(g) three in 20 s fails with no control');

// (h) Uneven clock, through the read: intervals alternating 15 and 18 ms (9% off
// their mean, the motion kept to time) fail the clock line; an even film passes it.
const uneven = (() => {
  const f = film({}), times = [];
  for (let k = 0, t = 0; k < f.frames.length; k++) { times.push(t); t += k % 2 ? 0.018 : 0.015; }
  // Re-make each frame at its own time so the picture keeps to the clock.
  const frames = times.map(t => { const g = new Uint8Array(W * H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) g[y * W + x] = Math.round(128 + 90 * Math.sin(2 * Math.PI * (x / 24 + y / 40 - t * 0.6))); return g; });
  return dropsOf(cadenceFromFrames({ times, frames }));
})();
const clockLine = v => v.lines.find(l => /frame clock/.test(l.what));
check(uneven && !clockLine(verdict(uneven, null)).ok && clockLine(verdict(smooth, null)).ok, '(h) a clock alternating 15 and 18 ms fails the clock line, an even one passes', uneven && `${(uneven.intervalCV * 100).toFixed(1)}% against ${(smooth.intervalCV * 100).toFixed(1)}%`);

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

// (k) The fold is only the frame that closes a gap: a picture held four frames
// after a gap is a second hitch of its own, not folded in.
const twoRaw = read({ gaps: [6], holds: [6 + 4 * P] });
const two = dropsOf(twoRaw);
check(two.count === 2 && two.hitches[0].kind === 'gap' && two.hitches[1].kind !== 'gap' && Math.abs(two.hitches[1].t - (6 + 4 * P)) < P / 2,
  '(k) a gap at 6 s and a held picture four frames on stay two hitches', `${two.count}: ${two.hitches.map(h => `${h.kind} ${h.t}`).join(', ')}; read ${twoRaw.hitches.map(h => `${h.kind} ${h.t}`).join(', ')}`);
// And a folded hitch keeps the larger size of the two.
const rawSkip = gapRaw.hitches.find(h => h.kind === 'skip');
check(!rawSkip || gap.hitches[0].ms >= rawSkip.ms, '(k) the folded gap keeps the larger of its own size and the skip\'s', rawSkip ? `${gap.hitches[0].ms} ms against the skip's ${rawSkip.ms}` : 'no skip read');

// (l) Only the start is left out: a gap at 0.5 s is kept.
const early = dropsOf(read({ gaps: [0.5] }));
check(early.count === 1 && Math.abs(early.hitches[0].t - 0.5) < P / 2, `(l) a gap at 0.50 s, past the ${JITTER.start} s start, is kept`, `${early.count}`);

// (m) Presents a refresh, binned by the frame they were drawn in: one in every
// frame reads 1.00 with none missing; a frame left without one and a frame
// given two are each counted, presents outside the take's seconds are not, and
// a refresh the page missed (an interval of two periods) is one given none.
{
  const st = Array.from({ length: 601 }, (_, k) => k * 1000 / 60);
  const every = st.slice(0, -1);
  const one = presentsRead(st, every);
  check(one.refreshes === 600 && one.presents === 600 && one.none === 0 && one.extra === 0, '(m) a present in every frame reads 1 a refresh, none missing', `${one.presents}/${one.refreshes}, ${one.none} none, ${one.extra} extra`);
  const odd = every.filter((_, i) => i !== 100).concat([every[200], -50, 99999]);
  const r = presentsRead(st, odd);
  check(r.none === 1 && r.extra === 1 && r.presents === 600, '(m) one frame left bare and one given two read 1 none and 1 extra; presents outside the take are left out', `${r.presents}/${r.refreshes}, ${r.none} none, ${r.extra} extra`);
  const part = presentsRead(st, every, 0, 5000);
  check(part.refreshes === 300 && part.presents === 300, '(m) only the take\'s seconds are counted', `${part.presents}/${part.refreshes}`);
  const gapped = st.filter((_, i) => i !== 300);
  const g = presentsRead(gapped, gapped.slice(0, -1));
  check(g.refreshes === 600 && g.presents === 599 && g.none === 1 && g.extra === 0, '(m) a refresh the page missed is a refresh given none, not a frame on time', `${g.presents}/${g.refreshes}, ${g.none} none`);
}

// (n) GPU done: 90 frames done in 5 ms and 10 in 80 ms read p50 5, p90 80 (4.8
// refreshes behind), a tenth over a refresh; an unsettled frame is left out and counted.
{
  const rows = Array.from({ length: 100 }, (_, k) => ({ sub: k * 16.7, done: k % 10 === 9 ? 80 : 5 })).concat([{ sub: 1700, done: null }]);
  const g = gpuDoneRead(rows);
  check(g.p50 === 5 && g.p90 === 80 && g.max === 80 && Math.abs(g.overRefresh - 0.1) < 1e-9 && g.unsettled === 1 && Math.abs(g.behind - 4.8) < 1e-9,
    '(n) 90 frames done in 5 ms and 10 in 80: p50 5, p90 80 (4.8 refreshes), a tenth over a refresh, one unsettled', `p50 ${g.p50}, p90 ${g.p90}, over ${g.overRefresh}, unsettled ${g.unsettled}, behind ${g.behind.toFixed(2)}`);
  check(gpuDoneRead(rows.slice(0, 5)) === null, '(n) too few frames to say is no read');
  const refusedAll = gpuDoneRead(rows.map(r => ({ ...r, done: -1 })));
  const someRefused = gpuDoneRead(rows.concat([{ sub: 1710, done: -1 }]));
  check(refusedAll === null && someRefused.refused === 1 && someRefused.unsettled === 1 && someRefused.p90 === 80, '(n) a frame the queue refused is left out and counted apart; all refused is no read', someRefused && `refused ${someRefused.refused}, unsettled ${someRefused.unsettled}`);
}

console.log(failed ? `\n${failed} FAILED` : '\nall passed');
process.exit(failed ? 1 : 0);

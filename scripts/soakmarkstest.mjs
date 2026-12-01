#!/usr/bin/env node
/**
 * The soak's marks against series with known answers (PLAN.md 54r-1a).
 *
 *   npm run soakmarks   (node, under a second)
 *
 * `npm run soak` runs three hours on the Air and prints its marks once, at
 * the end. A mark that summed wrongly would be found three hours later, or
 * never, so each is asked here of minutes made by hand, whose answer is
 * worked out in this file rather than by the code under test:
 *
 * - a frame time that grows 2% an hour fails, one that grows 0.5% passes,
 *   and a set that builds from a cheap look to a dear one, with no drift in
 *   any, passes (a slope fitted straight through it reads the set's order,
 *   +13% an hour, which is why the fit is within each look);
 * - memory rising 60 MB an hour fails, 20 passes, and a warm-up's one-time
 *   growth of 400 MB in the first ten minutes followed by nothing passes;
 * - one reload fails;
 * - one second the app called deaf fails, a second of zeros mid-song fails,
 *   a second of zeros in a song's first second passes, and a run whose ear
 *   was never asked fails (it measured nothing);
 * - a run with no thermal reading fails "temperature logged";
 * - the stream: a 2.5 s gap, 90% of the frames, a reconnect or a skew of
 *   0.6 s each fail it, and a steady stream passes;
 * - a run too short to fit an hour's slope skips both slopes and passes
 *   neither;
 * - and runs that measured nothing pass nothing (check-skeptic's controls,
 *   each of which passed before): the frame sampler dead after minute 12,
 *   three frames a minute, memory read as 0 MB, thirty seconds of song heard
 *   in three hours, songs playing with no ear to read, the last eight
 *   minutes of the stream dark, a first frame 30 s late, reconnects never
 *   read, a skew read in one minute of 180, and a run with no minutes.
 */
import {
  percentile, slopePerHour, slopeWithinPerHour, deafSeconds, gaps, judge, minuteOfFrames,
} from './soakmarks.mjs';

let failed = 0, total = 0;
const check = (name, ok, detail = '') => {
  total++;
  if (!ok) failed++;
  console.log(`${ok ? ' ok ' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
};
const near = (a, b, tol) => a !== null && a !== undefined && Math.abs(a - b) <= tol;

// ── The sums ────────────────────────────────────────────────────────────
{
  const v = Array.from({ length: 100 }, (_, i) => i + 1);
  check('percentile: nearest rank', percentile(v, 0.99) === 99 && percentile(v, 0.5) === 50 && percentile([7], 0.99) === 7 && percentile([], 0.5) === null,
    `${percentile(v, 0.99)}, ${percentile(v, 0.5)}`);
  const line = Array.from({ length: 61 }, (_, i) => ({ t: i * 60, v: 5 + 2 * (i / 60) }));   // +2 an hour
  check('slope: a straight line of +2 an hour reads +2', near(slopePerHour(line), 2, 1e-9), String(slopePerHour(line)));
  // Two groups, each flat, one 10 above the other, the dear one second: straight through reads a rise, within reads none.
  const pts = [...Array.from({ length: 30 }, (_, i) => ({ t: i * 60, v: 10, k: 'a' })), ...Array.from({ length: 30 }, (_, i) => ({ t: (30 + i) * 60, v: 20, k: 'b' }))];
  check('slope within groups: two flat looks read flat, though straight through they rise',
    near(slopeWithinPerHour(pts, (p) => p.k), 0, 1e-9) && slopePerHour(pts) > 10, `within ${slopeWithinPerHour(pts, (p) => p.k)}, straight ${slopePerHour(pts)?.toFixed(1)}`);
  const m = minuteOfFrames([16, 16, 17, 16, 50]);
  check('a minute of frames: its count, median, 99th percentile and worst', m.frames === 5 && m.p50 === 16 && m.p99 === 50 && m.worst === 50, JSON.stringify(m));
  const g = gaps([0, 33, 66, 2600, 2633], 2000);
  check('gaps: the longest and how many over the bar', g.longest === 2534 && g.over === 1, JSON.stringify(g));
}

// ── The marks, on three hours made by hand ──────────────────────────────
const LOOKS = [['classic', 16.7], ['ferro-paint', 22], ['soap-film', 18], ['lava-lamp', 20]];
/** 180 minutes, six a look, the looks in turn; p99 grows `drift` (a share) an hour on each look's own cost. */
function show({ drift = 0, memPerHour = 0, warmupGrowth = 0, thermal = 'nominal', skew = 0.04, minutes = 180 } = {}) {
  return Array.from({ length: minutes }, (_, i) => {
    const t = i * 60;
    const [look, cost] = LOOKS[Math.floor(i / 6) % LOOKS.length];
    return {
      t, look, grid: 512, frames: 3600, p50: cost * 0.9, p99: cost * (1 + drift * t / 3600), worst: cost * 3,
      memoryMB: 1800 + memPerHour * t / 3600 + warmupGrowth * Math.min(1, t / 600), thermal, skew, audioQueue: 1,
    };
  });
}
const ear = (n, f = () => ({})) => Array.from({ length: n }, (_, i) => ({ t: i, playing: true, deaf: false, silent: false, pos: 10 + (i % 200), dur: 300, song: 'ambisphere-c', ...f(i) }));
const steady = { fps: 30, seconds: 10800, frames: 10800 * 30 - 40, firstFrameMs: 1800, longestGapMs: 120, gapsOver: 0, tailMs: 40, reconnects: 0, phase: 'live', error: null };
const markOf = (marks, start) => marks.find((x) => x.name.startsWith(start));
const run = (o = {}) => judge({ minutes: (o.edit ?? ((m) => m))(show(o)), seconds: o.seconds ?? ear(10800), reloads: o.reloads ?? [], stream: o.stream ?? steady, runSeconds: 10800 });

{
  const clean = run();
  check('a clean three hours passes every mark', clean.every((x) => x.ok), clean.filter((x) => !x.ok).map((x) => `${x.name}: ${x.detail}`).join('; '));
  const fast = markOf(run({ drift: 0.02 }), 'frame time');
  check('frame time growing 2% an hour fails', !fast.ok && !fast.skipped, fast.detail);
  const slow = markOf(run({ drift: 0.005 }), 'frame time');
  check('frame time growing 0.5% an hour passes', slow.ok, slow.detail);
  // A show that builds: an hour of classic, an hour of soap film, an hour of ferrofluid, none drifting.
  // A straight fit through these minutes reads the set's order as a large rise.
  const builds = show().map((x, i) => ({ ...x, look: LOOKS[[0, 2, 1][Math.floor(i / 60)]][0], p99: LOOKS[[0, 2, 1][Math.floor(i / 60)]][1] }));
  const m = builds.filter((x) => x.t >= 600);
  const straight = slopePerHour(m.map((x) => ({ t: x.t, v: x.p99 }))) / (m.reduce((a, x) => a + x.p99, 0) / m.length);
  const within = markOf(judge({ minutes: builds, seconds: ear(10800), reloads: [], stream: steady }), 'frame time');
  // Worked by hand (least squares over minutes 10 to 179: 50 of 16.7 ms, 60 of 18, 60 of 22): +2.506 ms an hour on a mean of 19.03, +13.17%.
  check('a set that builds from cheap looks to dear ones, none drifting, passes (fitted within each look)', within.ok && near(straight, 0.1317, 0.0005),
    `straight through it would read +${(straight * 100).toFixed(1)}% an hour; ${within.detail}`);
}
{
  const leak = markOf(run({ memPerHour: 60 }), 'memory');
  check('memory rising 60 MB an hour fails', !leak.ok && !leak.skipped, leak.detail);
  const ok20 = markOf(run({ memPerHour: 20 }), 'memory');
  check('memory rising 20 MB an hour passes', ok20.ok, ok20.detail);
  const warm = markOf(run({ warmupGrowth: 400 }), 'memory');
  check('400 MB grown once in the warm-up, then nothing, passes', warm.ok, warm.detail);
}
{
  const r = markOf(run({ reloads: [{ t: 4000, what: 'the show window loaded again' }] }), 'no reloads');
  check('one reload fails', !r.ok, r.detail);
  const deaf = markOf(run({ seconds: ear(10800, (i) => (i === 5000 ? { deaf: true } : {})) }), 'no deaf');
  check('one second the app called deaf fails', !deaf.ok, deaf.detail);
  const zeros = markOf(run({ seconds: ear(10800, (i) => (i === 5000 ? { silent: true, pos: 150 } : {})) }), 'no deaf');
  check('one second of zeros mid-song fails', !zeros.ok, zeros.detail);
  const edge = markOf(run({ seconds: ear(10800, (i) => (i === 5000 ? { silent: true, pos: 0.5 } : {})) }), 'no deaf');
  check("a second of zeros in a song's first second passes (the song's own silence)", edge.ok, edge.detail);
  const never = markOf(run({ seconds: ear(10800, () => ({ playing: false })) }), 'no deaf');
  check('an ear never asked fails: it measured nothing', !never.ok, never.detail);
  const d = deafSeconds(ear(10, (i) => (i === 3 ? { deaf: true } : i === 4 ? { silent: true } : {})));
  check('deaf seconds counted by kind', d.flagged === 1 && d.silent === 1 && d.playing === 10, JSON.stringify(d));
}
{
  const cold = markOf(run({ thermal: 'unknown' }), 'temperature');
  check('no thermal reading fails "temperature logged"', !cold.ok, cold.detail);
  const hot = markOf(run({ thermal: 'serious' }), 'temperature');
  check('a hot Mac is logged and said, not failed', hot.ok && /serious/.test(hot.detail), hot.detail);
}
{
  const cases = [
    ['a 2.5 s gap', { stream: { ...steady, longestGapMs: 2500, gapsOver: 1 } }],
    ['90% of the frames', { stream: { ...steady, frames: Math.round(10800 * 30 * 0.9) } }],
    ['a reconnect', { stream: { ...steady, reconnects: 1 } }],
    ['sound 0.6 s off its picture', { skew: -0.6 }],
  ];
  for (const [what, o] of cases) {
    const s = markOf(run(o), 'the stream');
    check(`the stream with ${what} fails`, !s.ok, s.detail);
  }
}
// ── Runs that measured nothing must not pass (check-skeptic's controls, 2026-11-29) ──
{
  const deadAfter12 = markOf(run({ edit: (ms) => ms.map((m) => (m.t > 12 * 60 ? { ...m, p99: null, frames: 0 } : m)) }), 'frame time');
  check('the frame sampler dead after minute 12 fails the frame mark', !deadAfter12.ok && !deadAfter12.skipped, deadAfter12.detail);
  const threeFrames = markOf(run({ edit: (ms) => ms.map((m) => ({ ...m, frames: 3 })) }), 'frame time');
  check('three frames a minute fails the frame mark', !threeFrames.ok, threeFrames.detail);
  const zeroMem = markOf(run({ edit: (ms) => ms.map((m) => ({ ...m, memoryMB: 0 })) }), 'memory');
  check('memory read as 0 MB every minute fails', !zeroMem.ok && !zeroMem.skipped, zeroMem.detail);
  const halfSong = markOf(run({ seconds: ear(30) }), 'no deaf');
  check('thirty seconds of song heard in three hours fails', !halfSong.ok, halfSong.detail);
  const unheard = markOf(run({ seconds: ear(10800, (i) => (i % 3 === 0 ? {} : { heard: false })) }), 'no deaf');
  check('songs playing with no ear to read fail (unmeasured, not heard)', !unheard.ok, unheard.detail);
  const darkEnd = markOf(run({ stream: { ...steady, frames: Math.round(10800 * 30 * 0.956), tailMs: 8 * 60_000 } }), 'the stream');
  check('the last eight minutes dark fails the stream, though 95.6% of the frames came', !darkEnd.ok, darkEnd.detail);
  const lateStart = markOf(run({ stream: { ...steady, firstFrameMs: 30_000 } }), 'the stream');
  check('the first frame 30 s after Go live fails the stream', !lateStart.ok, lateStart.detail);
  const noFrames = markOf(run({ stream: { ...steady, frames: 0, firstFrameMs: null, tailMs: null, longestGapMs: 0 } }), 'the stream');
  check('a stream that never sent a frame fails', !noFrames.ok, noFrames.detail);
  const unreadReconnects = markOf(run({ stream: { ...steady, reconnects: null } }), 'the stream');
  check('reconnects never read fails the stream', !unreadReconnects.ok, unreadReconnects.detail);
  const oneSkew = markOf(run({ edit: (ms) => ms.map((m, i) => ({ ...m, skew: i === 0 ? 0.01 : null })) }), 'the stream');
  check('a skew read in one minute of 180 fails the stream', !oneSkew.ok, oneSkew.detail);
  const empty = judge({ minutes: [], seconds: [], reloads: [], stream: { ...steady, frames: 0, seconds: 0, firstFrameMs: null, tailMs: null }, runSeconds: 10800 });
  check('a run with no minutes at all passes nothing', empty.every((x) => !x.ok), empty.map((x) => `${x.name}: ${x.ok ? 'ok' : x.skipped ? 'skip' : 'FAIL'}`).join('; '));
}
{
  const short = judge({ minutes: show({ minutes: 20, drift: 0.5, memPerHour: 900 }), seconds: ear(1200), reloads: [], stream: { ...steady, seconds: 1200, frames: 36000 }, runSeconds: 1200 });
  const f = markOf(short, 'frame time'), m = markOf(short, 'memory');
  check('a 20-minute run skips both slopes and passes neither', f.skipped && m.skipped && !f.ok && !m.ok, `${f.detail}; ${m.detail}`);
}

console.log(`\n${total - failed} of ${total} ok`);
process.exit(failed ? 1 : 0);

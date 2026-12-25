#!/usr/bin/env node
/**
 * The Mac line's grade of the engine's draw gate (`scripts/dawnplate-gate.mjs`,
 * PLAN 13-native-7b), against known answers, in node:
 *
 *   npm run dawnplategate
 *
 * `npm run dawnplate -- --app --page` reads the engine's draw gate through
 * the lane on a Mac and grades it with `gateGrade`: the gate's refresh
 * within 1% of the display link's, and no offer turned down as a second
 * frame in one refresh. That reading is the Mac's (docs/plan/needs/). What
 * can be proved here is that the grade tells a gate fed the link's grid from
 * one fed scattered times, and that it never passes on nothing. So the
 * counts graded below are not made up: each run feeds the real gate
 * (src/lib/drawGate.ts, bundled in) the times the real frame clock
 * (scripts/dawnplate-clock.mjs) hands out for a made-up run of refreshes,
 * the same run scripts/dawnplateclocktest.mjs makes (a link that wakes a
 * little after each refresh, a pipe that takes 0.2 to 3 ms, an ask passed by
 * now and then), and reads the gate as the debug report does.
 *
 * Each run reads the gate `GATE_READS` times (nine), evenly through its
 * twenty seconds, as the Mac line does (the app asks the lane again every
 * few seconds), and the grade takes the refresh from the median of them.
 * Nine and not five: with five, one grid run in twenty at 60 Hz had three
 * of its five readings caught two refreshes long and failed on times that
 * were exactly on the grid, and one control run in twenty at 120 Hz landed
 * within 1% by chance. With nine neither happens in these sixty and forty
 * runs.
 *
 *   grid      120, 240 and 60 Hz, stamped asks, the solver at sixty steps:
 *             every one of twenty seeded runs passes both bars. At 120 and
 *             240 Hz the gate says it is drawing once an image in most of
 *             its readings (the rule `gateImageEvery` works out from the
 *             link and the step rate is the one the real gate is in), and
 *             it has turned down more than half of what the rule allows and
 *             not one more;
 *   one read  the same grid runs graded on their last reading alone: how
 *             many of the sixty fail on the refresh is printed and must be
 *             at least one. This is why the line reads more than once: an
 *             eight-gap median asked at one instant is doubled when the app
 *             has just passed refreshes by, on times exactly on the grid;
 *   control   the same runs with unstamped asks (the old frame clock, each
 *             frame given the helper's now on arrival): at 120 Hz every run
 *             fails on the refresh, and in three runs in four or more the
 *             gate says "not once an image" in most readings, which is
 *             printed. This is the line that
 *             says the bar sees what 13-native-7 fixed. At 60 Hz one clock
 *             alone is never turned down, so only the refresh bar can fail
 *             there, and it fails in most runs (the count is printed);
 *   short     stamped 120 Hz runs in which one time in twenty is handed
 *             4 ms early (the frame clock never does this; it is the fault
 *             the skip bar is for, made by hand), with the app passing no
 *             refresh by: the refresh still reads within 1%, since a median
 *             of eight does not move for one short gap, and every run fails
 *             on offers turned down as second frames. Each bar bites alone
 *             on the real gate. The app passes none by here because the
 *             skip bar is a ceiling (a skip for each drawn frame), and every
 *             refresh the app passes by is room under it: the same fault
 *             with 15% passed by turned 928 down against a ceiling of 1104
 *             and passed in all twenty runs. That limit is written in the
 *             grade's own header and in the needs file;
 *   double    a stamped 60 Hz run in which one refresh in twelve is handed
 *             to the engine twice, 3 ms apart, with the app passing none
 *             by: a 60 Hz screen turns nothing down, so both frames are
 *             drawn and neither the refresh nor the skips move; the count
 *             of offers against the link's refreshes fails alone in every
 *             run, and the same runs without the doubles pass;
 *   busy      a stamped 120 Hz run whose app passes four refreshes in ten
 *             by (asks still unanswered): fewer are turned down than the
 *             rule allows and the skip bar passes in every run, since a
 *             refresh the app never offered is not one the gate skipped.
 *             How many fail on the refresh is printed, not barred: with
 *             that many passed by the gate's median is two refreshes long
 *             as often as one, and the line then says so on the Mac;
 *   fast      a stamped 120 Hz run with the solver at 120 steps: the gate
 *             is not drawing once an image, draws every refresh, and passes
 *             with none turned down;
 *   nothing   no gate in the read, a gate with a field missing, no refresh
 *             rate, no step rate, half a second of offers, a second clock's
 *             offers, counts that ran backwards between two readings,
 *             readings without the time of their last drawn frame or with
 *             none drawn between them, a step rate that changed mid-run,
 *             and a show that has all but stopped (the real gate offered a
 *             frame every 300 ms: its refresh is then its default, exactly
 *             a 60 Hz link's, and it is a control because every reading is
 *             that default): each is "not graded" and fails;
 *   wrong     known counts that must fail: a refresh 2% off; three readings
 *             in five two refreshes long; on a 120 Hz gate at sixty steps,
 *             30 more turned down than drawn in 1200; on a 60 Hz gate, or a
 *             120 Hz one at 120 steps, 5 turned down; a gate whose own
 *             word on the rule is against it in three readings of five (or
 *             in its only one); 49 offers more than the link made refreshes
 *             in the window. And the edges that must pass: a refresh 0.9%
 *             off, one reading in five doubled, the gate's word against the
 *             rule in two of five, skips and offers exactly at their slack.
 *             A pass whose rule count had room says so in its text.
 *
 * No GPU, no app, no browser; a few tenths of a second.
 */
import { makeFrameClock } from './dawnplate-clock.mjs';
import { gateGrade, gateImageEvery, GATE_READS, GATE_SKIP_SLACK } from './dawnplate-gate.mjs';
import { DrawGate } from '../src/lib/drawGate';

let failed = 0;
const line = (ok, what, got) => { if (!ok) failed++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}${got !== undefined ? ` (${got})` : ''}`); };

// A seeded generator, so a failure is the same failure again.
function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/*
 * One run: `secs` of a `hz` link on the app's clock, each ask sent a little
 * after its refresh began and aimed at the next one, arriving at the helper
 * a trip later (dawnplateclocktest.mjs's run, kept in step with it by hand:
 * that file runs its lines when it is loaded, so it cannot be imported).
 * Each arrival is given its time by the real frame clock and offered to the
 * real gate as the show's own frame, exactly as src/engine/frame/run.ts
 * offers it. The gate is read `READS` times, evenly through the run, as the
 * debug report hands it to the lane. `short` is the share of times pulled
 * 4 ms early by hand, for the line that needs a time short of the grid, and
 * `twice` the share of refreshes offered a second time 3 ms later, for the
 * line that needs a frame handed twice in one refresh.
 */
const READS = GATE_READS;
function run(hz, secs, { seed = 1, skip = 0.15, stamp = true, steps = 60, short = 0, twice = 0 } = {}) {
  const r = rng(seed), period = 1000 / hz, skew = 52341.25;
  const clock = makeFrameClock();
  const gate = new DrawGate();
  gate.stepRate = () => steps;
  const reads = [];
  const read = (t) => reads.push({ refreshMs: gate.refreshMs(t), lastDraw: gate.lastDraw, drawn: { ...gate.drawn }, skipped: { ...gate.skipped }, onceAnImage: gate.onceAnImage(), stepRate: steps });
  const total = secs * hz;
  let k = 0, t = 0;
  for (let n = 0; n < total; n++) {
    const start = 1000 + n * period;
    if (!(n > 3 && r() < skip)) {
      const wake = start + 0.1 + 1.4 * r();
      const sent = wake + 0.05;
      const arrive = sent + skew + 0.2 + 2.8 * r();
      t = clock.time(stamp ? { draw: k % 3, vsync: start + period, sent } : { draw: k % 3 }, arrive);
      if (short && n > 3 && r() < short) t -= 4;
      gate.offer('frame', t);
      // The fault the count bar is for, made by hand: the same refresh
      // handed to the engine a second time, 3 ms on.
      if (twice && n > 3 && r() < twice) gate.offer('frame', t + 3);
      k++;
    }
    if (n + 1 === Math.round(((reads.length + 1) * total) / READS)) read(t);
  }
  return { reads, displayHz: hz, stepRate: steps };
}

const SEEDS = 20;
const many = (hz, opts) => Array.from({ length: SEEDS }, (_, i) => { const got = run(hz, 20, { seed: 100 * hz + i, ...opts }); return { got, last: got.reads[READS - 1], grade: gateGrade(got) }; });
const why = (g) => (!g.graded ? 'not graded' : [g.refreshOk ? '' : 'refresh', g.skipsOk ? '' : 'second frames', g.ruleOk ? '' : 'the gate\'s word on its rule', g.countOk ? '' : 'offers past the link\'s refreshes'].filter(Boolean).join(' and ') || 'passed');
const tally = (grades) => { const m = {}; for (const g of grades) m[why(g)] = (m[why(g)] ?? 0) + 1; return Object.entries(m).map(([k, v]) => `${v} ${k}`).join(', '); };
const tallyOf = (runs) => tally(runs.map((x) => x.grade));

let oneReadFails = 0, oneReadRuns = 0, oneReadSkips = 0;
for (const hz of [120, 240, 60]) {
  const runs = many(hz, {});
  const passed = runs.filter((x) => x.grade.ok).length;
  const every = gateImageEvery(hz, 60);
  // The real gate is in the rule the grade worked out: once an image in most
  // of a run's readings where the rule says so, never where it does not.
  const agrees = runs.filter((x) => (every > 1 ? x.grade.once > READS / 2 : x.grade.once === 0)).length;
  const most = Math.max(...runs.map((x) => x.grade.second ?? Infinity));
  const near = every === 1 || runs.every((x) => x.last.skipped.frame > 0.5 * (every - 1) * x.last.drawn.frame);
  const windowed = runs.filter((x) => x.grade.windowed).length;
  const outran = Math.max(...runs.map((x) => x.grade.outran ?? Infinity));
  line(passed === SEEDS && windowed === SEEDS && agrees === SEEDS && near && every === (hz === 120 ? 2 : hz === 240 ? 4 : 1),
    `grid ${hz} Hz: a gate fed the frame clock's times passes every bar in every run${every > 1 ? `, drawing once an image (${every} refreshes each)` : ''}`,
    `${passed} of ${SEEDS} pass, the gate's own word agrees with the rule in ${agrees}, at most ${most} second frames and ${outran} offers past the link's refreshes; the first: ${runs[0].grade.text}`);
  for (const x of runs) {
    const g = gateGrade({ drawGate: x.last, displayHz: hz, stepRate: 60 });
    oneReadRuns++;
    if (!g.refreshOk) oneReadFails++;
    if (!g.skipsOk) oneReadSkips++;
  }
}
line(oneReadFails >= 1 && oneReadFails <= 0.25 * oneReadRuns && oneReadSkips === 0,
  'one read: the same grid runs graded on their last reading alone fail on the refresh now and then, which is why the line takes the median of several',
  `${oneReadFails} of ${oneReadRuns} fail on the refresh on one reading, ${oneReadSkips} on skips; none on the median of ${READS}`);

{
  const runs = many(120, { stamp: false });
  const failedRuns = runs.filter((x) => x.grade.graded && !x.grade.refreshOk).length;
  const notOnce = runs.filter((x) => x.grade.once < READS / 2).length;
  line(failedRuns === SEEDS && notOnce >= 0.75 * SEEDS, 'control 120 Hz: a gate fed arrival times (the old frame clock) fails on the refresh in every run, and mostly cannot tell it is on a 120 Hz screen',
    `${failedRuns} of ${SEEDS} fail: ${tallyOf(runs)}; the gate said "not once an image" in most readings of ${notOnce} runs; the first: ${runs[0].grade.text}`);
}
{
  const runs = many(60, { stamp: false });
  const failedRuns = runs.filter((x) => x.grade.graded && !x.grade.ok).length;
  const skips = runs.filter((x) => !x.grade.skipsOk).length;
  line(failedRuns >= 0.75 * SEEDS && skips === 0, 'control 60 Hz: arrival times fail on the refresh in most runs, and never on skips (one clock alone is not turned down)',
    `${failedRuns} of ${SEEDS} fail: ${tallyOf(runs)}; the first: ${runs[0].grade.text}`);
}

{
  const runs = many(120, { short: 0.05, skip: 0 });
  const alone = runs.filter((x) => x.grade.graded && x.grade.refreshOk && x.grade.ruleOk && x.grade.countOk && !x.grade.skipsOk).length;
  const least = Math.min(...runs.map((x) => x.grade.second ?? 0));
  line(alone === SEEDS, 'short 120 Hz: one time in twenty handed 4 ms early is turned down as a second frame, and the skip bar fails alone in every run',
    `${alone} of ${SEEDS} fail on second frames with the refresh within its bar: ${tallyOf(runs)}; at least ${least} second frames a run; the first: ${runs[0].grade.text}`);
}

{
  // A 60 Hz screen turns nothing down, so a frame handed twice in one refresh
  // is drawn and the two bars of the item see nothing: the refresh is a
  // median of eight gaps and does not move for one short one, and no offer
  // is skipped. The count of offers against the link's refreshes is what
  // fails. The app passes no refresh by here, for the reason the short line
  // gives: a refresh passed by is room for one double to hide in.
  const runs = many(60, { twice: 0.08, skip: 0 });
  const alone = runs.filter((x) => x.grade.graded && x.grade.refreshOk && x.grade.skipsOk && x.grade.ruleOk && !x.grade.countOk).length;
  const least = Math.min(...runs.map((x) => x.grade.outran ?? 0));
  line(alone === SEEDS, 'double 60 Hz: one refresh in twelve handed to the engine twice is drawn twice, not turned down, and the count of offers against the link\'s refreshes fails alone in every run',
    `${alone} of ${SEEDS} fail on the count alone: ${tallyOf(runs)}; at least ${least} offers past the link's refreshes a run; the first: ${runs[0].grade.text}`);
  const clean = many(60, { skip: 0 });
  const cleanOk = clean.filter((x) => x.grade.ok && x.grade.outran <= 1).length;
  line(cleanOk === SEEDS, 'double 60 Hz, control: the same runs with no frame handed twice pass, with the offers within one of the link\'s refreshes', `${cleanOk} of ${SEEDS}; the first: ${clean[0].grade.text}`);
}

{
  const runs = many(120, { skip: 0.4 });
  const passed = runs.filter((x) => x.grade.graded && x.grade.skipsOk).length;
  const under = runs.filter((x) => x.last.skipped.frame < x.last.drawn.frame).length;
  line(passed === SEEDS && under === SEEDS, 'busy 120 Hz: an app that passes four refreshes in ten by has fewer turned down than the rule allows, and the skip bar passes',
    `${passed} of ${SEEDS} pass the skip bar, ${under} under the rule's count; on the refresh: ${tallyOf(runs)}; the first: ${runs[0].grade.text}`);
}

{
  const runs = many(120, { steps: 120 });
  const passed = runs.filter((x) => x.grade.ok && x.grade.every === 1 && x.last.skipped.frame === 0 && x.grade.once === 0).length;
  line(passed === SEEDS, 'fast 120 Hz: with the solver at 120 steps the gate draws every refresh, none turned down, and passes', `${passed} of ${SEEDS}; the first: ${runs[0].grade.text}`);
}

const good = { refreshMs: 1000 / 120, drawn: { frame: 1200, ask: 0 }, skipped: { frame: 1200, ask: 0 }, onceAnImage: true };
// Readings in a row, made by hand: `n` of them twenty seconds apart, each
// with twenty seconds more of a clean show's counts (a 120 Hz link at sixty
// steps draws 1200 and turns 1200 down; a 60 Hz one draws 1200), so the
// window between the first and the last holds exactly the link's refreshes.
const series = (n, hz, over = () => ({})) => Array.from({ length: n }, (_, i) => ({
  refreshMs: 1000 / hz, lastDraw: 20000 * (i + 1), drawn: { frame: 1200 * (i + 1), ask: 0 }, skipped: { frame: hz === 120 ? 1200 * (i + 1) : 0, ask: 0 }, onceAnImage: hz === 120, stepRate: 60, ...over(i),
}));
// A show that has all but stopped, on the real gate: an offer every 300 ms,
// read between offers as the Mac line reads it. The gate answers with its
// default, a sixtieth of a second, since no clock offered in the last
// quarter second: on a 60 Hz link that is a perfect refresh with nothing
// measured, and the first version of the grade passed it.
const stalled = (() => {
  const gate = new DrawGate();
  gate.stepRate = () => 60;
  const reads = [];
  for (let n = 0; n < 180; n++) {
    const t = 1000 + 300 * n;
    gate.offer('frame', t);
    if ((n + 1) % 20 === 0) reads.push({ refreshMs: gate.refreshMs(t + 280), lastDraw: gate.lastDraw, drawn: { ...gate.drawn }, skipped: { ...gate.skipped }, onceAnImage: gate.onceAnImage(), stepRate: 60 });
  }
  return { reads, displayHz: 60, stepRate: 60 };
})();
{
  const cases = [
    ['no read at all', undefined],
    ['no gate in the read', { drawGate: null, displayHz: 120, stepRate: 60 }],
    ['an empty list of readings', { reads: [], displayHz: 120, stepRate: 60 }],
    ['a field missing', { drawGate: { ...good, onceAnImage: undefined }, displayHz: 120, stepRate: 60 }],
    ['counts that are not numbers', { drawGate: { ...good, skipped: { frame: 'many', ask: 0 } }, displayHz: 120, stepRate: 60 }],
    ['no refresh rate', { drawGate: good, displayHz: 0, stepRate: 60 }],
    ['no step rate', { drawGate: good, displayHz: 120 }],
    ['half a second of offers', { drawGate: { ...good, drawn: { frame: 30, ask: 0 }, skipped: { frame: 30, ask: 0 } }, displayHz: 120, stepRate: 60 }],
    ['a second clock offering', { drawGate: { ...good, drawn: { frame: 1200, ask: 40 } }, displayHz: 120, stepRate: 60 }],
    ['a second clock turned down', { drawGate: { ...good, skipped: { frame: 1200, ask: 3 } }, displayHz: 120, stepRate: 60 }],
    ['counts that ran backwards', { reads: [{ ...good, lastDraw: 20000 }, { ...good, lastDraw: 40000, drawn: { frame: 900, ask: 0 } }], displayHz: 120, stepRate: 60 }],
    ['readings with no time of their last drawn frame', { reads: series(5, 120, () => ({ lastDraw: undefined })), displayHz: 120, stepRate: 60 }],
    ['no frame drawn between the first reading and the last', { reads: [{ ...good, lastDraw: 20000 }, { ...good, lastDraw: 20000 }], displayHz: 120, stepRate: 60 }],
    ['a step rate that changed between readings', { reads: series(5, 120, (i) => ({ stepRate: i < 2 ? 60 : 120 })), displayHz: 120, stepRate: 120 }],
    ['a step rate in the readings that is not the one handed in', { reads: series(5, 120), displayHz: 120, stepRate: 120 }],
    ['a show that has all but stopped, on a 60 Hz link', stalled],
  ];
  // The stalled gate is a control only if it would have passed: every one of
  // its readings is the gate's default, exactly the link's refresh, with
  // nothing turned down, and it holds more than two seconds of offers.
  const still = stalled.reads.length === GATE_READS && stalled.reads.every((r) => Math.abs(r.refreshMs - 1000 / 60) < 1e-9) && stalled.reads.at(-1).skipped.frame === 0 && stalled.reads.at(-1).drawn.frame === 180;
  line(still, 'nothing: the stalled gate is a real control, every reading exactly a sixtieth of a second with all 180 offers drawn', `${stalled.reads.length} readings, ${stalled.reads.map((r) => r.refreshMs.toFixed(3)).join(', ')} ms`);
  const got = cases.map(([name, read]) => [name, gateGrade(read)]);
  const bad = got.filter(([, g]) => g.ok || g.graded || !g.text.startsWith('not graded: '));
  line(bad.length === 0, `nothing: ${cases.length} reads with nothing to grade are each "not graded" and fail`, bad.length ? `passed or graded: ${bad.map(([n]) => n).join(', ')}` : got.map(([n]) => n).join('; '));
}

{
  const g120 = (over, stepRate = 60) => ({ drawGate: { ...good, ...over }, displayHz: 120, stepRate });
  const g60 = (over) => ({ drawGate: { refreshMs: 1000 / 60, drawn: { frame: 1200, ask: 0 }, skipped: { frame: 0, ask: 0 }, onceAnImage: false, ...over }, displayHz: 60, stepRate: 60 });
  const five = (doubled) => ({ reads: series(5, 120, (i) => ({ refreshMs: (i < doubled ? 2 : 1) * (1000 / 120) })), displayHz: 120, stepRate: 60 });
  const notOnce = (k) => ({ reads: series(5, 120, (i) => ({ onceAnImage: i >= k })), displayHz: 120, stepRate: 60 });
  // Five 60 Hz readings whose last holds `more` offers than the link made
  // refreshes in the window (4800 of them, so the bar is 48).
  const sixty = (more) => ({ reads: series(5, 60, (i) => (i === 4 ? { drawn: { frame: 6000 + more, ask: 0 } } : {})), displayHz: 60, stepRate: 60 });
  const slack120 = Math.max(GATE_SKIP_SLACK, Math.ceil(0.01 * 1200));
  const rows = [
    ['clean 120 Hz', gateGrade(g120({})), true],
    ['clean 60 Hz', gateGrade(g60({})), true],
    ['a refresh 2% long', gateGrade(g120({ refreshMs: (1000 / 120) * 1.02 })), false],
    ['a refresh 2% short', gateGrade(g60({ refreshMs: (1000 / 60) * 0.98 })), false],
    ['a refresh 0.9% off', gateGrade(g120({ refreshMs: (1000 / 120) * 1.009 })), true],
    ['one reading in five two refreshes long', gateGrade(five(1)), true],
    ['three readings in five two refreshes long', gateGrade(five(3)), false],
    ['120 Hz, 30 more turned down than drawn', gateGrade(g120({ skipped: { frame: 1230, ask: 0 } })), false],
    [`120 Hz, the slack's ${slack120} more`, gateGrade(g120({ skipped: { frame: 1200 + slack120, ask: 0 } })), true],
    ['120 Hz, one past the slack', gateGrade(g120({ skipped: { frame: 1201 + slack120, ask: 0 } })), false],
    ['60 Hz, 5 turned down in 300 drawn', gateGrade(g60({ drawn: { frame: 300, ask: 0 }, skipped: { frame: 5, ask: 0 } })), false],
    ['120 Hz at 120 steps, 5 turned down in 2400 drawn', gateGrade(g120({ drawn: { frame: 2400, ask: 0 }, skipped: { frame: 30, ask: 0 }, onceAnImage: false }, 120)), false],
    ['120 Hz at sixty steps, the gate\'s word "not once an image" in its only reading', gateGrade(g120({ onceAnImage: false })), false],
    ['120 Hz at sixty steps, "not once an image" in two readings of five', gateGrade(notOnce(2)), true],
    ['120 Hz at sixty steps, "not once an image" in three readings of five', gateGrade(notOnce(3)), false],
    ['60 Hz, the gate\'s word "once an image" in its only reading', gateGrade(g60({ onceAnImage: true })), false],
    ['60 Hz, five readings with the link\'s 4800 refreshes of offers between them', gateGrade(sixty(0)), true],
    ['60 Hz, 48 offers more than the link made refreshes, the bar', gateGrade(sixty(48)), true],
    ['60 Hz, 49 more', gateGrade(sixty(49)), false],
    ['240 Hz, three turned down for each drawn', gateGrade({ drawGate: { refreshMs: 1000 / 240, drawn: { frame: 600, ask: 0 }, skipped: { frame: 1800, ask: 0 }, onceAnImage: true }, displayHz: 240, stepRate: 60 }), true],
    ['240 Hz, four turned down for each drawn', gateGrade({ drawGate: { refreshMs: 1000 / 240, drawn: { frame: 600, ask: 0 }, skipped: { frame: 2400, ask: 0 }, onceAnImage: true }, displayHz: 240, stepRate: 60 }), false],
  ];
  const bad = rows.filter(([, g, want]) => g.ok !== want || !g.graded);
  line(bad.length === 0, `wrong: ${rows.length} known counts, each graded as it should be`, bad.length ? `wrong: ${bad.map(([n, g]) => `${n} (${g.text})`).join(' | ')}` : rows.map(([n, g]) => `${n} ${g.ok ? 'passes' : 'fails'}`).join('; '));
  const refreshOnly = gateGrade(g120({ refreshMs: (1000 / 120) * 1.02 }));
  const skipsOnly = gateGrade(g120({ skipped: { frame: 1230, ask: 0 } }));
  const ruleOnly = gateGrade(notOnce(3));
  const countOnly = gateGrade(sixty(49));
  const alone = (g, bar) => ['refreshOk', 'skipsOk', 'ruleOk', 'countOk'].every((b) => g[b] === (b !== bar));
  line(alone(refreshOnly, 'refreshOk') && alone(skipsOnly, 'skipsOk') && skipsOnly.second === 30 && alone(ruleOnly, 'ruleOk') && alone(countOnly, 'countOk') && countOnly.outran === 49 && countOnly.windowed && !skipsOnly.windowed,
    'wrong: each of the four bars fails alone, the count of second frames is the 30 that were added and the offers past the link\'s refreshes the 49',
    `second ${skipsOnly.second} (bar ${skipsOnly.slack}), past the link ${countOnly.outran} (bar ${countOnly.countSlack}), once an image in ${ruleOnly.once} of 5`);
  // What a pass cannot promise is said in its own text: with a tenth of the
  // refreshes passed by, the rule's count has room, and the text names it.
  const roomy = gateGrade({ reads: series(5, 120, (i) => ({ drawn: { frame: 1080 * (i + 1), ask: 0 }, skipped: { frame: 1000 * (i + 1), ask: 0 } })), displayHz: 120, stepRate: 60 });
  line(roomy.ok && roomy.room === 400 && roomy.text.includes('room for 400 more') && !gateGrade(five(0)).text.includes('room for'),
    'wrong: a pass whose rule count had room says how many second frames that room could hide, and a pass on the full count does not', `room ${roomy.room}`);
}

console.log(failed ? `\n${failed} FAILED` : '\nall ok');
process.exit(failed ? 1 : 0);

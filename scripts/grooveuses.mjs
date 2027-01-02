/**
 * `npm run grooveuses`: what the hands on the plate do with the kind of bar and
 * beat a song has (PLAN.md 57-95, 57-96, 57-97).
 *
 * ## What was asked
 *
 * The owner, of the films of the looks landing on the beats that matter: "These
 * look good. Let's expand the menu of music types and time signatures that we
 * can detect and take advantage of". The detecting is `src/lib/groove.ts` and
 * its check `npm run groove` (57-90 to 57-94). This is the taking advantage:
 * a bar of five turned once a bar and pressed on its one, a shuffle's answer
 * met on the swung "and", a two-beat rocked twice as often as a rock song, a
 * house kick pressed alike four times a bar and a tresillo's three strikes
 * pressed where they are.
 *
 * ## How the hands are told
 *
 * The ears are being built one after another, so nothing here waits for them:
 * each made song (`scripts/groovesongs.mjs`) is played through the real
 * analyser and the real bar grid, and the grid is told the song's true groove
 * every frame, as an ear that had it right would say it. The seam is one
 * method, `BarGrid.heed(groove)`, called after `update` and before anything
 * reads the grid. It does not exist yet, which is why every answer below is
 * red: the check calls it only where it is there, and the rest of the frame is
 * the three calls `src/engine/frame/stepDish.ts` makes today, in their shapes
 * of today (`Accent.kick(grid, at, amount)`, `hearRock(rock, shape, grid.now,
 * style)`, `kickRock(rock, bass, accent, grid.weighAt(at), grid.now.period)`),
 * so that what passes here is what the engine does once it heeds too. A line
 * at the end reads the engine's source for that, and another holds the three
 * calls to the shapes this file plays them in.
 *
 * Whatever the grid needs to carry to the hands it carries in `grid.now`
 * (`hearRock` is handed it every frame) and in what `weighAt` answers.
 *
 * ## What is measured
 *
 * From 25 s to 55 s of each song, by which time today's grid has settled.
 *
 * - **count** (57-95): the grid counts the made fives and sevens in five and
 *   seven and names their one. Today it counts four and names nothing.
 * - **press**: asked what a kick at each beat would be pressed with, the one's
 *   is the hardest and the start of the second group's (the fourth beat of a
 *   three and two, the fifth of a four and three) the next.
 * - **round**: a Swirl goes round once a true bar and is at the same place on
 *   every one; a Sway is out to one side on a one and the other on the next.
 *   Counted in four a five's swirl goes round 1.25 times a bar and is somewhere
 *   else on every one.
 * - **line**: the line the phone prints under Accent the One (`barLine`) says
 *   "in five" or "in seven".
 * - **lapse**: told nothing from 30 s on, the grid goes on counting five (or
 *   seven) for `COUNT_KEPT_BARS` bars (`src/lib/groove.ts`, four), or up to the
 *   next one after them, the one still pressed hardest, and then lets go: it counts as it
 *   would have with no ear, presses as it would have, and does not take the
 *   count up again. Both ends are asked because each half alone is the build
 *   somebody would write first: dropping the count with the ear's first null,
 *   or keeping the last answer for good. Up to a bar over, since whether the
 *   four are timed or end at a one is the builder's; not a bar under, where a
 *   hold of so many seconds passed on all four songs. The ear is unsure twice
 *   before that, once for longer than four bars and once for a bar and a half,
 *   and sure again after each: a grid that lets go once and never listens
 *   again, or adds its silences up, passed when 30 s was the first of them.
 * - **wired**: the engine listens for the groove and the grid heeds it.
 * - **swing** (57-96): on a shuffle whose answer is a chop on the swung "and"
 *   (a ska's or a reggae shuffle's upstroke, louder than its drums), the
 *   off-beat hand's hits begin from 0.03 s before each "and" to 0.12 s after,
 *   `npm run barweight`'s SOON and LATE. What was thought: that the off-beat
 *   ear listens half way through the beat and so misses. What was measured:
 *   its windows already reach two thirds; the same song played straight is
 *   answered on every "and", and swung on none of 56, because the grid takes
 *   the chop for the beat (its beat sits two thirds of the way along the true
 *   one), the kick then falls in no window and the bar is never found. Told
 *   the swing, the grid can tell the long step from the short one.
 * - **pace** (57-97): a rock's leans are a backbeat apart. On a two-beat that
 *   is every beat (0.58 s) where today it is every two.
 * - **level**: on a four-on-the-floor every kick of the bar is pressed within
 *   5 % of every other, and pressed (0.95 or more of an unaccented press).
 * - **strikes**: on a tresillo and a half-time the strikes are the hardest
 *   presses of the bar's eight half beats, the one's the hardest of them.
 * - **hold**: after a drop the rock swings wide for as many backbeats in a
 *   half-time and a two-beat as in a rock song (2.4 to half its height: the
 *   swell of `rockStyles.ts`, a bar and a fifth of four). It is the one drop
 *   move on main; the others (57-70 to 57-83) owe the same line in their own
 *   check (`scripts/dropmoves.mjs`, the script `dropmoves`), once it is there
 *   (docs/plan/needs/57-97-drop-moves-read-the-groove.md).
 *
 * `--owed=<groups>` names the groups not built yet: a red answer in one prints
 * as owed and does not fail, a group with no red answer left fails until it is
 * taken out of the list in scripts/checks.json, and the lines under "What must
 * not move" are never owed, nor are the lines main already meets (`KEPT`).
 * `--only=<song>` plays one song.
 *
 * What a review of the first draft found, and what was done. A build that
 * counted blind from the first sound, fired the off-beat hand from a clock,
 * kept the last groove it was told for good and had its wiring in a comment
 * passed all sixty lines. So: every song has a stretch cut out after its first
 * kick; the chop goes silent at the end; a hit is timed when the hand moves;
 * a level kick asks the "and"s clearly under the beats; the one is clearly the
 * hardest strike; the swell has its height asked as well as its length; a
 * half-time with a kick on three is added, since the other two lean a bar
 * apart whatever the hand thinks; a song told nothing from 40 s on goes back
 * to today's presses; and the wiring is read from the frame's own lines with
 * the comments taken out. Not asked, because nobody has said what is wanted:
 * what the hands do with a groove that is wrong (a level kick told of a rock
 * song). Whether a count of five is kept once the ear stops saying it was not
 * asked either, until it was settled: about four bars, and then no longer
 * (`lapse`).
 */
import fs from 'node:fs';
import { analysePcm } from '../src/lib/audioFeatures.ts';
import { Accent, BarGrid, barLine } from '../src/lib/barGrid.ts';
import { BACKBEAT_BEATS, COUNT_KEPT_BARS } from '../src/lib/groove.ts';
import { HitSource } from '../src/lib/hitSource.ts';
import { hearRock, kickRock, restingHand, stepRock } from '../src/lib/plateRock.ts';
import { SR } from './arrangement.mjs';
import { playRow, SONGS } from './groovesongs.mjs';
import { BAR_LINE } from './rhythmstyles.mjs';

const FPS = 60, DT = 1 / FPS;
/** Seconds of each song that are judged, and when its made drop is told to the hand that waits for one. */
const FROM = 25, TO = 55, DROP = 36;
/** As `npm run groove`: an answer is right for this share of the time, wrong for no more than this. */
const SAID = 0.7, WRONG = 0.05, NEAR_PACE = 0.06;
/** `npm run barweight`'s: how long before the answer a hit may begin, and how long after. */
const SOON = 0.03, LATE = 0.12;
/** How far one press must stand over another to be the harder, of presses that run from 0 to 1.25. */
const CLEAR = 0.1;
/** The swell's length to half its height, in backbeats, as a rock song has it today; and how near. */
const HOLD = 2.4, NEAR_HOLD = 0.2;
/** How wide the swing gets after a drop, over its steady width: `SIZE_DROP` of `src/lib/rockStyles.ts`; and how near. */
const SWELL = 1.35, NEAR_SWELL = 0.05;
/*
  No song here begins on its one and runs on a ruler. A build that called the
  first sound "one" and counted on from there, or fired the off-beat hand from a
  clock set going at the first sound, passed every line of this check's first
  draft: all sixty. So each song has 1.4 beats cut out of it straight after its
  first kick: that kick is a pickup, the beat after it is somewhere else and
  the bar somewhere else again, and only a hand that goes by the sound is
  right. The truth is cut the same way.

  The cut is that early because today's hands do not get over a later one, and
  the lines that say nothing moves have to be green today. Measured on the chop
  played straight, which the off-beat hand meets on 98 % of its "and"s: with
  the same cut nine seconds in it meets none of 56 from 25 s to the end, with
  one whole beat cut there 43 %, with two 18 % (and the rock song's press on
  the one falls from 100 % of bars to 69 %). That is a fault of its own, filed
  in this check's plan entry, and not one this check asks its builders to mend.
*/
const CUT_AT = 0.7, CUT_BEATS = 1.4;
/*
  The chop and its straight twin fall silent here, to the end of what is
  judged, and a hand that goes by a clock is caught playing on. Nothing is
  asked after a silence: with one from 40 to 44.5 s today's hand met every
  "and" before it and none of the 20 after.
*/
const QUIET = [50, 56], QUIET_GRACE = 0.5;
/** For the lines that ask what happens when the ear stops being sure: told the truth to here, nothing after, and judged this long after that. */
const LOST = 40, FORGOTTEN = 5;
/** The same for the songs in five and seven (`lapse`): sooner, so that five bars of seven and two more to judge are over by the end of the song, `ENDED`; and how far under and over `COUNT_KEPT_BARS`, in bars. */
const LAPSED = 30, ENDED = 57, UNDER_KEPT = 0.25, NEAR_KEPT = 1;
/** When the ear is unsure before that, and sure again after: from 4 s for longer than the count is kept, and for a bar and a half that ends 1.5 s before `LAPSED`. */
const unsure = (song) => [[4, 4 + (COUNT_KEPT_BARS + 1.2) * song.bar], [LAPSED - 1.5 - 1.5 * song.bar, LAPSED - 1.5]];

const GROUPS = ['count', 'press', 'round', 'line', 'lapse', 'wired', 'swing', 'pace', 'level', 'strikes', 'hold'];
const listed = (flag) => new Set((process.argv.find((a) => a.startsWith(`--${flag}=`))?.split('=')[1] ?? '').split(',').filter(Boolean));
const owed = listed('owed'), only = listed('only');
for (const id of owed) if (!GROUPS.includes(id)) { console.error(`${id}: not one of ${GROUPS.join(', ')}`); process.exit(2); }

const every = (beats, offsets, strength = 1) => Array.from({ length: beats }, (_, b) => offsets.map((o) => [b + o, strength])).flat();
/*
  Three songs of this check's own. The chop: the made shuffle with its snare
  taken off two and four and put on every swung "and", as loud as the kick, and
  the same played straight, which is the song today's hand already answers. A
  plain rock song is the usual thing, for the lines that say nothing moves.
*/
const CHOP = { ...SONGS.shuffle, quiet: QUIET, snare: every(4, [2 / 3], 0.9), truth: { beats: 4, split: 3, swing: 2 / 3, floor: false, phrase: 8 } };
const STRAIGHT = { ...CHOP, snare: every(4, [0.5], 0.9), hat: every(4, [0, 0.5], 0.45), bass: [...every(4, [0], 0.8), ...every(4, [0.5], 0.5)].map(([p, v]) => [p, v, 0.3]), truth: { beats: 4, split: 2, swing: 0.5, floor: false, phrase: 8 } };
const ROCK = {
  bpm: 112, beats: 4,
  kick: [[0, 1], [2, 0.9], [2.5, 0.7]], snare: [[1, 1], [3, 1]], hat: every(4, [0, 0.5], 0.45),
  bass: [[0, 1, 0.9], [2, 0.9, 0.9]],
  truth: { beats: 4, split: 2, swing: 0.5, backbeat: 2, floor: false, strikes: [0, 2], phrase: 4 },
};
/*
  Half-time with a kick under its snare, on beat three. The two half-time songs
  of `npm run groove` have one kick on a beat in each bar, so the rock leans a
  bar apart whatever it thinks the pace is: a build that leant on every beat in
  half-time still read 100 % and 82 % on them. Here a hand that goes by two
  beats leans on the one and on three, and one that goes by the backbeat on the
  one alone.
*/
const KICKED = { ...SONGS['half-time-84'], kick: [[0, 1], [2, 0.8], [3.5, 0.6]], bass: [[0, 1, 1.8], [2, 0.8, 0.9]], truth: { ...SONGS['half-time-84'].truth, strikes: [0, 2, 3.5] } };
/** Song to the groups it is asked. The last three are asked nothing new: they are what must not move. */
const ASKED = {
  five: ['count', 'press', 'round', 'line', 'lapse'], 'five-two-three': ['count', 'press', 'round', 'line', 'lapse'],
  seven: ['count', 'press', 'round', 'line', 'lapse'], 'seven-three-four': ['count', 'press', 'round', 'line', 'lapse'],
  'shuffle-chop': ['swing'],
  'half-time': ['pace', 'hold'], 'half-time-84': ['pace', 'hold', 'strikes'], 'half-time-kicked': ['pace'], 'two-beat': ['pace', 'hold', 'level'],
  house: ['level'], tresillo: ['strikes'],
  'shuffle-straight': [], shuffle: [], rock: [],
};
/*
  Lines that are green on main already, by how those songs' kicks happen to
  fall. They are never owed: a line that is owed prints its red and fails
  nothing, and a build that broke one of these (the swell at 140 measured 4.79
  backbeats in a trial) would have gone through as " owed".
*/
const KEPT = { 'half-time': ['pace', 'hold'], 'half-time-84': ['pace'] };
const ROWS = { ...SONGS, 'shuffle-chop': CHOP, 'shuffle-straight': STRAIGHT, 'half-time-kicked': KICKED, rock: ROCK };
for (const name of only) if (!(name in ASKED)) { console.error(`${name}: not one of ${Object.keys(ASKED).join(', ')}`); process.exit(2); }

const pct = (x) => `${(100 * x).toFixed(0)} %`;
const within = (t) => t >= FROM && t < TO;
const share = (list, good) => (list.length ? list.filter(good).length / list.length : 0);
const median = (list) => (list.length ? [...list].sort((a, b) => a - b)[list.length >> 1] : NaN);

function make(name) {
  const row = ROWS[name], { pcm: whole, truth } = playRow(row, { seconds: 58 });
  const beat = truth.beat, cut = CUT_BEATS * beat, a = Math.round(CUT_AT * SR), n = Math.round(cut * SR);
  const pcm = new Float32Array(whole.length - n);
  pcm.set(whole.subarray(0, a));
  pcm.set(whole.subarray(a + n), a);
  if (row.quiet) pcm.fill(0, Math.round(row.quiet[0] * SR), Math.round(row.quiet[1] * SR));
  // A moment of the whole song, in the cut one: gone if it was in the stretch taken out.
  const move = (t) => (t < CUT_AT ? t : t >= CUT_AT + cut ? t - cut : null);
  const kept = truth.beats.map((t, i) => [move(t), truth.beatInBar[i]]).filter(([t]) => t !== null);
  const beats = kept.map(([t]) => t), beatInBar = kept.map(([, q]) => q), ones = beats.filter((_, i) => beatInBar[i] === 0);
  const sounding = (t) => !row.quiet || t < row.quiet[0] || t >= row.quiet[1];
  return {
    name, row, truth: row.truth, beat, bar: row.beats * beat, ones, beats, beatInBar, sounding,
    kicks: truth.beats.filter((_, i) => truth.beatInBar[i] === 0).flatMap((one) => row.kick.map(([place]) => move(one + place * beat))).filter((t) => t !== null && sounding(t)),
    readings: analysePcm(pcm, SR, FPS),
  };
}

/** The song's true groove, as an ear that had it right would say it at this frame: `npm run groove`'s `told`. */
function told(song, period) {
  const t = song.truth, seconds = (t.backbeat ?? 0) * song.beat;
  const feel = t.backbeat && period > 0 ? Object.keys(BACKBEAT_BEATS).find((f) => Math.abs(period * BACKBEAT_BEATS[f] - seconds) <= NEAR_PACE * seconds) ?? null : null;
  const strikes = t.strikes && period > 0 ? t.strikes.map((p) => (p * song.beat) / period) : null;
  return { beats: t.beats ?? null, groups: t.groups ?? null, split: t.split ?? null, swing: t.swing ?? null, feel, floor: t.floor ?? null, strikes, phrase: t.phrase ?? null };
}
const NOTHING = { beats: null, groups: null, split: null, swing: null, feel: null, floor: null, strikes: null, phrase: null };
/** Whether the grid can be told at all. Until it can, the three ways of playing a song are one. */
const HEEDS = typeof new BarGrid().heed === 'function';

/**
 * One song through the frame as the engine runs it. `mode` is what the grid is
 * told: 'told' the truth, 'nothing' a groove of nulls, 'unheard' not told,
 * 'lost' the truth until `until`, but for the `gaps` (from, to), and a groove of nulls after.
 * `bars`, where given, stands in for the grid's own count: `made(song)`, below.
 */
function play(song, mode, bars = null, until = LOST, gaps = []) {
  const grid = new BarGrid(), ear = new HitSource(), asks = new Accent(), presses = new Accent();
  const hands = { rock: restingHand(), sway: restingHand(), swirl: restingHand(), drop: restingHand() };
  const run = { frames: [], hits: [], leans: [], bars: song.ones.map(() => ({ gains: [], named: [] })), swirl: [], sway: [], size: [] };
  // Every half beat of the song, in order: what a kick there would be pressed with is asked as its moment passes.
  const halves = song.ones.flatMap((one, b) => Array.from({ length: 2 * song.row.beats }, (_, q) => ({ at: one + (q * song.beat) / 2, b, q })));
  let h = 0, k = 0, lastUp = 0, lastAt = null;
  for (const reading of song.readings) {
    const t = reading.time;
    grid.update(reading, t);
    if (HEEDS && mode !== 'unheard') grid.heed(mode === 'told' || (mode === 'lost' && t < until && !gaps.some(([from, to]) => t >= from && t < to)) ? told(song, grid.now.period) : NOTHING);
    ear.update(reading, t, grid);
    const up = ear.value('offbeatHit');
    // When the hand begins to move, not when the ear says its answer was: a hit handed on 0.4 s late is late.
    if (up > lastUp && grid.offbeat.at !== lastAt) { lastAt = grid.offbeat.at; run.hits.push(t); }
    lastUp = up;
    const now = bars ? bars(t) : grid.now;
    for (; h < halves.length && halves[h].at <= t; h++) {
      const { at, b, q } = halves[h];
      run.bars[b].gains[q] = asks.kick(grid, at, 1);
      if (q % 2 === 0) run.bars[b].named[q / 2] = grid.weighAt(at);
    }
    for (const style of ['rock', 'sway', 'swirl']) hearRock(hands[style], { section: 'steady', intensity: 1, action: 0, tension: 0, lastDrop: null, time: t }, now, style, false);
    hearRock(hands.drop, { section: 'steady', intensity: 1, action: 0, tension: 0, lastDrop: t >= DROP ? DROP : null, time: t }, now, 'rock', false);
    for (; k < song.kicks.length && song.kicks[k] <= t; k++) {
      const at = song.kicks[k], accent = presses.kick(grid, at, 0);
      const place = bars ? bars(at).place : grid.weighAt(at);
      for (const style of ['rock', 'sway', 'swirl', 'drop']) if (kickRock(hands[style], 1, accent, place, now.period) && style === 'rock') run.leans.push(at);
    }
    for (const hand of Object.values(hands)) stepRock(hand, DT);
    if (within(t)) {
      run.frames.push({ t, beats: grid.now.beats, line: barLine(grid.now), now: { ...grid.now } });
      run.swirl.push([t, hands.swirl.x, hands.swirl.y]);
      run.sway.push([t, hands.sway.x, hands.sway.y]);
    }
    if (t >= DROP) run.size.push([t, hands.drop.size ?? 1]);
  }
  return run;
}

/** A grid that counts the song's own bar, for the one line that asks what the round hands do once it does. */
function made(song) {
  return (t) => {
    let i = 0;
    while (i + 1 < song.beats.length && song.beats[i + 1] <= t) i++;
    const place = song.beatInBar[i], beats = song.row.beats;
    return { period: song.beat, beatAt: song.beats[i], place, half: beats === 4 ? place % 2 : Math.min(1, place), beatConfidence: 1, beats, heavy: null, weighed: false, barConfidence: 1 };
  };
}

/** How a Swirl and a Sway go round, against the song's true bar. */
function round(song, run) {
  const at = (path, t) => path[Math.min(path.length - 1, Math.max(0, Math.round((t - path[0][0]) * FPS)))];
  let turned = 0, back = 0;
  for (let i = 1; i < run.swirl.length; i++) {
    const [, x0, y0] = run.swirl[i - 1], [, x, y] = run.swirl[i];
    if (Math.hypot(x, y) < 1e-3 || Math.hypot(x0, y0) < 1e-3) continue;
    const d = Math.atan2(x0 * y - y0 * x, x0 * x + y0 * y);
    turned += d;
    if (d < -1e-6) back++;
  }
  const ones = song.ones.filter((t) => t >= FROM && t < TO - DT);
  let cx = 0, cy = 0, n = 0;
  for (const t of ones) { const [, x, y] = at(run.swirl, t), r = Math.hypot(x, y); if (r > 1e-3) { cx += x / r; cy += y / r; n++; } }
  const reach = Math.max(1e-9, ...run.sway.map(([, x, y]) => Math.hypot(x, y)));
  const sides = ones.slice(1).map((t, i) => {
    const [, x0, y0] = at(run.sway, ones[i]), [, x, y] = at(run.sway, t);
    return x0 * x + y0 * y < 0 && Math.hypot(x0, y0) >= 0.6 * reach && Math.hypot(x, y) >= 0.6 * reach;
  });
  return { turns: turned / (2 * Math.PI) / ((TO - FROM) / song.bar), back, same: n ? Math.hypot(cx, cy) / n : 0, sides: share(sides, Boolean) };
}

/** How wide the swing gets after the drop, over its steady width, and how long it stays so, to half its height, in the song's backbeats. */
function hold(song, run) {
  const steady = run.size[run.size.length - 1][1], peak = Math.max(...run.size.map(([, s]) => s)), swell = peak / steady;
  if (!(swell > 1.05)) return { swell, held: 0 };
  const wide = run.size.filter(([, s]) => s > steady + 0.5 * (peak - steady));
  return { swell, held: (wide[wide.length - 1][0] - wide[0][0] + DT) / (song.truth.backbeat * song.beat) };
}
const holds = (h) => Math.abs(h.held - HOLD) <= NEAR_HOLD && Math.abs(h.swell - SWELL) <= NEAR_SWELL;

/** In a bar of five or seven: a kick on the one pressed clearly hardest, and one where the second group starts clearly next. */
function pressedAsTold(song, b) {
  const start = song.truth.groups[1], g = b.gains.filter((_, q) => q % 2 === 0), rest = Math.max(...g.filter((_, q) => q !== 0 && q !== start));
  return g[0] >= g[start] + CLEAR && g[start] >= rest + CLEAR;
}

/**
 * What becomes of a count of five or seven once the ear says nothing: how many
 * of the song's bars it is kept with no gap, whether a five or a seven is taken up again, the
 * presses of the whole bars it should surely still be kept for, and those of
 * the bars by which it should surely be gone, against `plain`, the same song
 * with no ear at all.
 */
function lapse(song, run, plain) {
  const n = song.truth.beats, after = run.frames.filter((f) => f.t >= LAPSED), end = after.findIndex((f) => f.beats !== n);
  const kept = (end < 0 ? TO - LAPSED : end === 0 ? 0 : after[end].t - LAPSED) / song.bar;
  const between = (from, to) => run.bars.map((b, i) => [b, plain.bars[i], song.ones[i]]).filter(([, , one]) => one >= LAPSED + from * song.bar && one + song.bar < Math.min(ENDED, LAPSED + to * song.bar));
  const during = between(0, COUNT_KEPT_BARS - NEAR_KEPT), since = between(COUNT_KEPT_BARS + NEAR_KEPT, Infinity);
  const late = new Map(plain.frames.map((f) => [f.t, f]));
  return {
    kept, again: end >= 0 && after.slice(end).some((f) => f.beats > 4),
    during: during.length, pressed: share(during, ([b]) => pressedAsTold(song, b)),
    since: since.length, todays: share(since, ([b, p]) => b.gains.every((g, q) => Math.abs(g - p.gains[q]) <= CLEAR / 2)),
    lines: share(after.filter((f) => f.t >= LAPSED + (COUNT_KEPT_BARS + NEAR_KEPT) * song.bar), (f) => f.line === late.get(f.t).line),
  };
}

const inQuiet = (t) => t >= QUIET[0] + QUIET_GRACE && t < QUIET[1];

function judge(song, run) {
  const lines = [], t = song.truth, asked = ASKED[song.name];
  const says = (group, name, ok, detail) => lines.push({ group, kind: KEPT[song.name]?.includes(group) ? 'never' : 'says', name: `${song.name}: ${name}`, ok, detail });
  const never = (group, name, ok, detail) => lines.push({ group, kind: 'never', name: `${song.name}: ${name}`, ok, detail });
  const bars = run.bars.filter((_, b) => within(song.ones[b]) && song.ones[b] + song.bar < TO);
  const word = { 5: 'five', 7: 'seven' }[t.beats];

  if (asked.includes('count')) {
    const counted = share(run.frames, (f) => f.beats === t.beats), named = share(bars, (b) => b.named[0] === 0);
    const beats = bars.flatMap((b) => b.named.slice(1));
    says('count', `the grid counts it in ${word}`, counted >= SAID, `${pct(counted)} of the time`);
    says('count', 'and names the one', named >= SAID, `${pct(named)} of bars`);
    never('count', 'no other beat is named the one', share(beats, (p) => p === 0) <= WRONG, `${pct(share(beats, (p) => p === 0))} of the other beats`);
  }
  if (asked.includes('press')) {
    const start = t.groups[1], hard = (b) => pressedAsTold(song, b);
    const mean = (q) => bars.reduce((sum, b) => sum + b.gains[2 * q], 0) / Math.max(1, bars.length);
    says('press', `a kick on the one is pressed hardest and one on beat ${start + 1}, where the second group starts, next`, share(bars, hard) >= SAID, `${pct(share(bars, hard))} of bars; the beats' presses ${Array.from({ length: t.beats }, (_, q) => mean(q).toFixed(2)).join(' ')}`);
  }
  if (asked.includes('round')) {
    const r = round(song, run);
    says('round', 'a Swirl goes round once a bar, never back', Math.abs(r.turns - 1) <= 0.05 && r.back === 0, `${r.turns.toFixed(2)} turns a bar, ${r.back} frames back`);
    says('round', 'and is at the same place on every one', r.same >= 0.9, `${r.same.toFixed(2)} of 1 (0 is a different place each time)`);
    says('round', 'a Sway is out to one side on a one and the other on the next', r.sides >= SAID, `${pct(r.sides)} of ones`);
  }
  if (asked.includes('line')) {
    const right = share(run.frames, (f) => f.line.startsWith(`Counting the one, in ${word}`));
    const other = share(run.frames, (f) => / in (two|three|five|six|seven)/.test(f.line) && !f.line.includes(` in ${word}`));
    says('line', `the phone's line says "in ${word}"`, right >= SAID, `${pct(right)} of the time; most often "${[...run.frames.reduce((m, f) => m.set(f.line, (m.get(f.line) ?? 0) + 1), new Map())].sort((a, b) => b[1] - a[1])[0]?.[0]}"`);
    never('line', 'it names no other count', other <= WRONG, pct(other));
  }
  if (asked.includes('lapse')) {
    // Until the grid can be told, a song told and then not is the song played already.
    const l = HEEDS ? lapse(song, play(song, 'lost', null, LAPSED, unsure(song)), play(song, 'unheard')) : lapse(song, run, run);
    says('lapse', `told nothing from ${LAPSED} s on, the count of ${word} is kept about ${COUNT_KEPT_BARS} bars, then let go for good`, l.kept >= COUNT_KEPT_BARS - UNDER_KEPT && l.kept <= COUNT_KEPT_BARS + NEAR_KEPT && !l.again, `kept ${l.kept.toFixed(1)} bars${l.again ? ', and taken up again' : ''}`);
    says('lapse', 'the one is pressed hardest while it is kept', l.during >= 2 && l.pressed === 1, `${pct(l.pressed)} of ${l.during} bars`);
    // Nothing is gone back from where nothing was kept: today's presses are today's, and that is not this line's pass.
    says('lapse', 'and after it the presses and the line are those of a song with no ear', l.kept > 0 && l.since >= 2 && l.todays >= 0.9 && l.lines >= 0.9, `${pct(l.todays)} of ${l.since} bars pressed so, the same line ${pct(l.lines)} of the time`);
  }
  if (asked.includes('swing')) {
    const ands = song.beats.filter(within).map((b) => b + t.swing * song.beat).filter(song.sounding), hits = run.hits.filter(within);
    const near = (hit, and) => hit - and >= -SOON && hit - and <= LATE;
    const met = share(ands, (and) => hits.some((hit) => near(hit, and))), stray = share(hits, (hit) => !ands.some((and) => near(hit, and)));
    says('swing', 'the off-beat hand meets the swung "and"', met >= SAID, `${pct(met)} of ${ands.length} (${hits.length} hits)`);
    never('swing', 'and lands nowhere else', stray <= WRONG, `${pct(stray)} of its hits`);
    never('swing', 'nor in the silence', !hits.some(inQuiet), `${hits.filter(inQuiet).length} hits from ${QUIET[0] + QUIET_GRACE} s on`);
  }
  if (asked.includes('pace')) {
    const want = t.backbeat * song.beat, leans = run.leans.filter(within), gaps = leans.slice(1).map((at, i) => at - leans[i]);
    const kept = share(gaps, (g) => Math.abs(g - want) <= NEAR_PACE * want);
    says('pace', `the rock leans a backbeat apart (${want.toFixed(2)} s)`, kept >= SAID, `${pct(kept)} of ${gaps.length} leans; the usual gap ${median(gaps).toFixed(2)} s`);
  }
  if (asked.includes('level')) {
    // Alike on the beats, and the "and"s clearly under them: pressing everything at one, off-beats too, is not a level kick.
    const beats = (b) => b.gains.filter((_, q) => q % 2 === 0), ands = (b) => b.gains.filter((_, q) => q % 2 === 1);
    const level = (b) => Math.min(...beats(b)) >= 0.95 && Math.max(...beats(b)) <= 1.05 * Math.min(...beats(b)) && Math.max(...ands(b)) <= Math.min(...beats(b)) - CLEAR;
    const mean = (q) => bars.reduce((sum, b) => sum + b.gains[q], 0) / Math.max(1, bars.length);
    says('level', 'every kick on a beat is pressed alike, and one between them clearly less', share(bars, level) >= SAID, `${pct(share(bars, level))} of bars; the half beats' presses ${Array.from({ length: 8 }, (_, q) => mean(q).toFixed(2)).join(' ')}`);
  }
  if (asked.includes('strikes')) {
    const at = t.strikes.map((p) => Math.round(2 * p)), struck = (b) => {
      const on = at.map((q) => b.gains[q]), off = b.gains.filter((_, q) => !at.includes(q));
      return Math.min(...on) >= Math.max(...off) + CLEAR && b.gains[0] >= Math.max(...on.slice(1)) + CLEAR;
    };
    const mean = (q) => bars.reduce((sum, b) => sum + b.gains[q], 0) / Math.max(1, bars.length);
    says('strikes', `the strikes (beats ${t.strikes.map((p) => p + 1).join(', ')}) are the bar's hardest presses, the one's clearly the hardest`, share(bars, struck) >= SAID, `${pct(share(bars, struck))} of bars; the half beats' presses ${Array.from({ length: 8 }, (_, q) => mean(q).toFixed(2)).join(' ')}`);
  }
  if (asked.includes('hold')) {
    const h = hold(song, run);
    says('hold', `after a drop the swing is ${SWELL} times as wide and stays so for ${HOLD} backbeats, as a rock song's does`, holds(h), `${h.swell.toFixed(2)} times, ${h.held.toFixed(2)} backbeats (${(h.held * t.backbeat * song.beat).toFixed(1)} s)`);
  }
  return lines;
}

let passed = 0, failed = 0, waiting = 0, unmeasured = 0;
/** A line that has nothing to measure yet says so and counts as nothing: not a pass. */
const cannot = (name, detail) => { unmeasured++; console.log(` wait ${name} — ${detail}`); };
const check = (name, ok, detail) => {
  if (ok) passed++; else failed++;
  console.log(`${ok ? '   ok' : ' FAIL'} ${name} — ${detail}`);
};
const red = new Map(GROUPS.map((g) => [g, 0])), askedOf = new Map(GROUPS.map((g) => [g, 0]));
const tally = (line) => {
  askedOf.set(line.group, askedOf.get(line.group) + 1);
  if (!line.ok) red.set(line.group, red.get(line.group) + 1);
  if (!line.ok && line.kind === 'says' && owed.has(line.group)) { waiting++; console.log(` owed ${line.name} — ${line.detail} [${line.group}]`); }
  else check(line.name, line.ok, line.detail);
};

const songs = Object.keys(ASKED).filter((name) => !only.size || only.has(name)).map(make);
const runs = new Map(songs.map((song) => [song.name, play(song, 'told')]));
console.log(`What the hands do, told each song's true groove${HEEDS ? '' : ' (the grid cannot be told yet: BarGrid.heed is not there)'}`);
for (const song of songs) for (const line of judge(song, runs.get(song.name))) tally(line);

if (!only.size) {
  // The frame's own lines, comments taken out (a call in a comment passed the first draft): the grid heeds between
  // its own update and the first thing that reads it, and the groove has listened before that. Read from the source,
  // so a call in a branch that never runs still passes: the frame itself is the Mac's to run.
  const tick = fs.readFileSync('src/engine/frame/tick.ts', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
  const from = tick.indexOf('barGridRef.current.update('), to = tick.indexOf('hitSourceRef.current.update(', from);
  const heeds = from >= 0 && to > from && /barGridRef\.current\.heed\(/.test(tick.slice(from, to)), listens = to > 0 && /[gG]roove\w*(\.current)?\.listen\(/.test(tick.slice(0, to));
  tally({ group: 'wired', kind: 'says', name: 'the engine listens for the groove and the grid heeds it every frame', ok: heeds && listens, detail: `src/engine/frame/tick.ts: ${from >= 0 && to > from ? '' : 'the grid\'s update and the hits\' update are not where they were; '}a groove's .listen( ${listens ? 'is' : 'is not'} before the hits' update, barGridRef.current.heed( ${heeds ? 'is' : 'is not'} between the grid's update and it` });
  for (const group of owed) if (!red.get(group)) check(`${group} is owed`, false, `every line of it passes: take "${group}" out of --owed in scripts/checks.json`);
}
if (owed.size) console.log(`\nStill owed: ${GROUPS.filter((g) => owed.has(g)).map((g) => `${g} ${red.get(g)} of ${askedOf.get(g)} lines`).join(', ')}`);

console.log('\nWhat must not move');
const has = (name) => runs.has(name);
if (has('shuffle-straight')) {
  // The chop's own control: the same song with a straight "and" is answered today, so a red swing line is the swing's and not the song's.
  const song = songs.find((s) => s.name === 'shuffle-straight'), hits = runs.get(song.name).hits.filter(within);
  const ands = song.beats.filter(within).map((b) => b + 0.5 * song.beat).filter(song.sounding), met = share(ands, (and) => hits.some((hit) => hit - and >= -SOON && hit - and <= LATE));
  check('the chop played straight is met on its "and", and the hand is still in the silence', met >= SAID && !hits.some(inQuiet), `${pct(met)} of ${ands.length}, ${hits.filter(inQuiet).length} hits in the silence`);
}
if (has('shuffle')) {
  // A shuffle whose answer is its snare keeps it there: the swing moves the "and", not the hand's choice of place.
  const song = songs.find((s) => s.name === 'shuffle'), hits = runs.get(song.name).hits.filter(within);
  const snares = song.ones.flatMap((one) => [one + song.beat, one + 3 * song.beat]).filter(within), met = share(snares, (at) => hits.some((hit) => hit - at >= -SOON && hit - at <= LATE));
  const stray = share(hits, (hit) => !snares.some((at) => hit - at >= -SOON && hit - at <= LATE));
  check('a shuffle with its snare on two and four is answered there and nowhere else', met >= SAID && stray <= WRONG, `${pct(met)} of ${snares.length} snares, ${pct(stray)} of hits elsewhere`);
}
if (has('rock')) {
  // The usual thing, told that it is the usual thing: four, straight, a backbeat every two beats, no floor, the weight on one and three.
  const song = songs.find((s) => s.name === 'rock'), run = runs.get(song.name);
  const bars = run.bars.filter((_, b) => within(song.ones[b]) && song.ones[b] + song.bar < TO);
  const gaps = run.leans.filter(within).slice(1).map((at, i) => at - run.leans.filter(within)[i]), want = 2 * song.beat;
  const usual = (b) => b.gains[0] >= b.gains[4] + CLEAR && b.gains[4] >= Math.max(...b.gains.filter((_, q) => q !== 0 && q !== 4)) + CLEAR;
  check('a rock song keeps its count of four and its line', share(run.frames, (f) => f.beats === 4 && !/ in (two|three|five|six|seven)/.test(f.line)) >= 0.95, pct(share(run.frames, (f) => f.beats === 4 && !/ in (two|three|five|six|seven)/.test(f.line))));
  check('its press on the one, a lighter one on three and none between', share(bars, usual) >= SAID, `${pct(share(bars, usual))} of bars`);
  check('its lean every two beats', share(gaps, (g) => Math.abs(g - want) <= NEAR_PACE * want) >= SAID, `${pct(share(gaps, (g) => Math.abs(g - want) <= NEAR_PACE * want))} of ${gaps.length} leans; the usual gap ${median(gaps).toFixed(2)} s against ${want.toFixed(2)}`);
  const h = hold(song, run);
  check(`and its swing ${SWELL} times as wide for ${HOLD} backbeats after a drop`, holds(h), `${h.swell.toFixed(2)} times, ${h.held.toFixed(2)} backbeats`);
}
if (has('five')) {
  // What the round hands do once the grid counts five: this is asked of today's hands with a grid that has it right, so a red round line is the grid's.
  const song = songs.find((s) => s.name === 'five'), r = round(song, play(song, 'unheard', made(song)));
  check('given a grid that counts the five, a Swirl goes round once a bar at the same place and a Sway side to side', Math.abs(r.turns - 1) <= 0.05 && r.back === 0 && r.same >= 0.9 && r.sides >= SAID, `${r.turns.toFixed(2)} turns a bar, ${r.back} frames back, ${r.same.toFixed(2)} the same place, ${pct(r.sides)} of ones side to side`);
}
{
  // Every line the grid ever says is one the phone's check knows (`npm run phone` holds the phone to BAR_LINE, with the full stop the phone adds).
  const lines = new Set([...runs.values()].flatMap((run) => run.frames.map((f) => f.line))), odd = [...lines].filter((l) => l && !BAR_LINE.test(`${l}.`));
  check('every line said is one the phone knows', !odd.length, odd.length ? odd.join(' | ') : `${lines.size} different lines`);
}
if (!only.size) {
  // Told nothing, nothing moves: a song played with a groove of nulls gives the numbers of a song not told at all, to the last digit.
  const flat = (run) => JSON.stringify([run.frames, run.hits, run.leans, run.bars, run.swirl, run.sway, run.size]);
  if (!HEEDS) {
    cannot('a groove of nulls leaves every number as it is', 'the grid cannot be told yet, so there is nothing to compare: this line begins to measure when BarGrid.heed lands');
    cannot(`told nothing from ${LOST} s on, the presses are today's again within ${FORGOTTEN} s`, 'the same');
  } else {
    const unheard = new Map(songs.map((song) => [song.name, play(song, 'unheard')]));
    const moved = songs.filter((song) => flat(play(song, 'nothing')) !== flat(unheard.get(song.name))).map((s) => s.name);
    check('a groove of nulls leaves every number as it is', !moved.length, moved.length ? `moved on ${moved.join(', ')}` : `${songs.length} songs, every frame, the grid's whole answer`);
    // An ear that stops being sure says nulls, and the hands go back to what they do unsure. A grid that kept the last
    // groove it was told for good passed the first draft. Asked of the songs in four, whose count the grid has by itself.
    const kept = songs.filter((song) => ASKED[song.name].some((g) => g === 'level' || g === 'strikes')).map((song) => {
      const lost = play(song, 'lost'), plain = unheard.get(song.name);
      const late = lost.bars.map((b, i) => [b, plain.bars[i], song.ones[i]]).filter(([, , one]) => one >= LOST + FORGOTTEN && one + song.bar < TO);
      return [song.name, share(late, ([a, b]) => a.gains.every((g, q) => Math.abs(g - b.gains[q]) <= CLEAR / 2))];
    });
    check(`told nothing from ${LOST} s on, the presses are today's again within ${FORGOTTEN} s`, kept.every(([, s]) => s >= 0.9), kept.map(([name, s]) => `${name} ${pct(s)} of bars`).join(', '));
  }
  // The frame this file plays is the engine's: if these three calls change shape, the lines above are about a frame nobody runs.
  const dish = fs.readFileSync('src/engine/frame/stepDish.ts', 'utf8');
  const shapes = [/accentRef\.current\.kick\(barGridRef\.current, accentAt, /, /hearRock\(rock, songShapeRef\.current\.now, barGridRef\.current\.now, currentSettings\.rockStyle, /, /kickRock\(rock, bass01, accent, barGridRef\.current\.weighAt\(accentAt\), barGridRef\.current\.now\.period\)/];
  check('the engine makes the three calls this check plays, in the same shapes', shapes.every((s) => s.test(dish)), `${shapes.filter((s) => s.test(dish)).length} of 3 in src/engine/frame/stepDish.ts`);
  // And the phone prints the grid's own line.
  const line = /barLine\(report\.bar\)/.test(fs.readFileSync('src/app/useSongLine.ts', 'utf8')) && /p\.barLine \? `\$\{p\.barLine\}\.`/.test(fs.readFileSync('src/components/phone/PhoneStage.tsx', 'utf8'));
  check('the phone prints the grid\'s line', line, 'src/app/useSongLine.ts and src/components/phone/PhoneStage.tsx');
}

console.log(`\n${failed ? `${failed} of ${passed + failed} failed` : `all ${passed} passed`}${waiting ? `, ${waiting} owed` : ''}${unmeasured ? `, ${unmeasured} with nothing to measure yet` : ''}`);
process.exit(failed ? 1 : 0);

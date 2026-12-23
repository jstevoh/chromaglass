#!/usr/bin/env node
/**
 * Does a song's show do what its list says, when it says?
 *
 *   npm run songs
 *
 * Drives whole songs through the pure scheduler in `lib/songShows.ts`, second
 * by second, with a song map and a kick clock, and checks each action fires
 * when and as often as its "when" says: the first note once, a time once,
 * every chorus once each, the second chorus only on the second, every fourth
 * kick on the fourth, eighth and twelfth, and the countdown to the end once.
 * Then files: a show and an action set survive the trip out and back in, and a
 * file that is not one is refused with a sentence. Then the two places a song's
 * clock can be wrong: a section cue held while the follower is unsure of the
 * place (PLAN 28g-7), and a take that carries the listen's nudge (PLAN 28h-7).
 */

import {
  dueActions, showFor, parseFile, showsFile, setFile, parseShows,
  COMMON_ACTIONS, BUILT_IN_SETS, actionFrom, describeWhen, describeWhat,
  parseSongAction, pourGesture, sectionsAt, SONG_SHOW_TICK_MS, songShowTime,
} from '../src/lib/songShows.ts';
import { songStartMs, finishTake, replayPosition } from '../src/lib/performanceTake.ts';
import {
  shouldAdvanceSectionStage, stageWindowsOnSong, stageAtSongOffset, stageAtOffset, describeStageAdvance,
} from '../src/lib/sequencer.ts';
import { scoreStages } from '../src/lib/songScore.ts';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { SongScore } from '../src/components/SongScore.tsx';
import { readFileSync } from 'node:fs';

const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ name, ok: !!ok });
  console.log(`${ok ? ' ok ' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
};

/*
  Owed lines (PLAN 28g-7): `--owed=<id>` marks a line the plan asked for and nothing yet builds,
  as checks.json runs it until then. An owed line is excused only while its old literal is still
  in the source (absent decided from the exact text, never from a miss alone, so a regression
  cannot hide as owed) and prints as owed; the PR that builds it takes its id out of --owed in
  scripts/checks.json. If an owed line passes it fails (take the id out), and if it misses with
  the old literal gone it fails too (built, and misses).
*/
const OWED_IDS = ['sure-wiring', 'sure-phone'];
const owedFlag = process.argv.find((a) => a.startsWith('--owed='));
const owed = new Set(owedFlag ? owedFlag.slice('--owed='.length).split(',').filter(Boolean) : []);
const unknownOwed = [...owed].filter((id) => !OWED_IDS.includes(id));
if (unknownOwed.length) check('every id in --owed is a line of this check', false, `unknown: ${unknownOwed.join(', ')} (known: ${OWED_IDS.join(', ')})`);
const owedCheck = (id, name, ok, detail, absent) => {
  if (!owed.has(id)) return check(name, ok, detail);
  if (ok) return check(name, false, `${detail}; it passes, so it is no longer owed: take "${id}" out of --owed`);
  if (!absent) return check(name, false, `${detail}; owed, but what it is owed for has been built and misses`);
  console.log(` owed  ${name} — ${detail}`);
};

/** A three-minute song: intro, verse, chorus, verse, chorus, bridge, chorus, outro. */
const MAP = [
  [0, 12, 'intro'], [12, 40, 'verse'], [40, 62, 'chorus'], [62, 90, 'verse'],
  [90, 112, 'chorus'], [112, 134, 'bridge'], [134, 164, 'chorus'], [164, 180, 'outro'],
];
const DURATION = 180, BPM = 120;

/**
 * Run a show through the song and say, for each action, the times it fired.
 * `sureAt(t)` is what the song follower says of the place at `t`: undefined
 * (a song with no follower, every run before 28g-7), true, or false while the
 * follower has lost the place and `t` is only its guess clock running on.
 */
function play(show, sureAt = () => undefined) {
  const fired = new Map();
  const log = new Map(show.actions.map((a) => [a.id, []]));
  const counts = {};
  let lastIndex = -1;
  for (let t = 0; t <= DURATION; t += 0.25) {
    const index = MAP.findIndex(([s, e]) => t >= s && t < e);
    if (index !== lastIndex && index >= 0) {
      const kind = MAP[index][2];
      counts[kind] = (counts[kind] ?? 0) + 1;
      lastIndex = index;
    }
    const clock = {
      t, duration: DURATION,
      section: index >= 0 ? { label: MAP[index][2], index } : null,
      sectionCounts: { ...counts },
      kicks: Math.floor(t * BPM / 60),
      sure: sureAt(t),
    };
    for (const a of dueActions(show, clock, fired)) log.get(a.id).push(t);
  }
  return log;
}

const act = (when, what) => ({ id: `a${Math.random().toString(36).slice(2, 8)}`, when, what });

// ── 1. Each kind of "when" fires when it says, as often as it says ───
{
  const A = {
    start: act({ at: 'start' }, { do: 'title' }),
    time: act({ at: 'time', sec: 60 }, { do: 'drain' }),
    choruses: act({ at: 'section', section: 'chorus' }, { do: 'zoom', zoom: 4, over: 3 }),
    second: act({ at: 'section', section: 'chorus', nth: 2 }, { do: 'kaleidoscope', folds: 6 }),
    every: act({ at: 'section', section: 'any' }, { do: 'dyes' }),
    kicks: act({ at: 'kick', every: 4 }, { do: 'burst' }),
    end: act({ at: 'before-end', sec: 6 }, { do: 'signoff' }),
  };
  const show = { id: 's', song: { title: 'T', artist: 'A' }, look: { kind: 'preset', id: 'classic' }, actions: Object.values(A) };
  const log = play(show);
  const at = (k) => log.get(A[k].id);
  check('the first note fires once, at the start', at('start').length === 1 && at('start')[0] === 0, JSON.stringify(at('start')));
  check('a time fires once, at that time', at('time').length === 1 && at('time')[0] === 60, JSON.stringify(at('time')));
  check('"every chorus" fires once at each of the three', JSON.stringify(at('choruses')) === '[40,90,134]', JSON.stringify(at('choruses')));
  check('"the second chorus" fires only there', JSON.stringify(at('second')) === '[90]', JSON.stringify(at('second')));
  check('"every new section" fires at each of the eight', at('every').length === 8, `${at('every').length}`);
  // 120 bpm: a kick every half second, so every fourth kick is every two seconds.
  check('"every 4th kick" fires on the 4th, 8th, 12th…', at('kicks').length === 90 && at('kicks')[0] === 2 && at('kicks')[1] === 4,
    `${at('kicks').length} times, first at ${at('kicks')[0]} s`);
  check('the countdown fires once, six seconds before the end', JSON.stringify(at('end')) === '[174]', JSON.stringify(at('end')));
}

// ── 2. A song finds its show, and only its show ───────────────────────
{
  const shows = [
    { id: 'a', song: { title: 'Wish You Were Here', artist: 'Pink Floyd' }, look: { kind: 'preset', id: 'classic' }, actions: [] },
    { id: 'b', song: { title: 'Comfortably Numb', artist: 'Pink Floyd' }, look: { kind: 'preset', id: 'galaxy' }, actions: [] },
  ];
  check('a song finds its show through the usual noise in a title',
    showFor(shows, { title: 'Wish You Were Here (Remastered 2011)', artist: 'Pink Floyd' })?.id === 'a');
  check('and another song does not', showFor(shows, { title: 'Money', artist: 'Pink Floyd' }) === null);
}

// ── 3. Files: out and back in, and a file that is not one ─────────────
{
  const show = {
    id: 'x', song: { title: 'Hey Jude', artist: 'The Beatles' }, look: { kind: 'saved', id: 'user-1', name: 'My look' },
    actions: COMMON_ACTIONS.map(actionFrom),
  };
  const back = parseFile(showsFile([show])).shows;
  check('a song and all its actions survive a file', back?.length === 1 && back[0].actions.length === COMMON_ACTIONS.length
    && JSON.stringify(back[0].actions.map((a) => a.what)) === JSON.stringify(show.actions.map((a) => a.what)));
  const set = BUILT_IN_SETS[1];
  const sb = parseFile(setFile(set)).set;
  check('an action set survives a file, as a new set of your own', !!sb && sb.name === set.name && sb.actions.length === set.actions.length && sb.id !== set.id && !sb.builtIn);
  let msg = '';
  try { parseFile('{"kind":"something-else"}'); } catch (e) { msg = e.message; }
  check('a file that is not one is refused with a sentence', /not a ChromaGlass/.test(msg), msg);
  const junk = parseShows([{ song: { title: 'A', artist: 'B' }, look: { kind: 'preset', id: 'classic' }, actions: [{ when: { at: 'never' }, what: { do: 'drain' } }] }]);
  check('an action with a "when" this build does not know is dropped, not guessed', junk.length === 1 && junk[0].actions.length === 0);
}

// ── 4. A pour on the drop (PLAN 44f) ──────────────────────────────────
// The owner's assistant cannot hit a beat; it programs one, and the show's
// own clock fires it. So the pour must fire on the very frame the second
// drop begins, and on no frame before, at sixty frames a second, with the
// sections found the way the runtime finds them (`sectionsAt`), at starts
// that are not on any whole frame.
{
  const SECTIONS = [
    { start: 0, end: 15.37, label: 'intro' }, { start: 15.37, end: 30.81, label: 'build' },
    { start: 30.81, end: 46.2, label: 'drop' }, { start: 46.2, end: 61.66, label: 'break' },
    { start: 61.66, end: 77.03, label: 'build 2' }, { start: 77.03, end: 92.5, label: 'drop 2' },
    { start: 92.5, end: 110, label: 'outro' },
  ];
  const pour = parseSongAction({ when: { at: 'section', section: 'drop', nth: 2 }, what: { do: 'pour', color: '#2244FF', amount: 0.8, x: 0.3, y: 0.6, wall: true } });
  check('a pour programmed from outside is read as a song action', pour?.what.do === 'pour' && pour.what.color === '#2244ff' && pour.what.amount === 0.8 && pour.what.wall === true && pour.when.nth === 2, JSON.stringify(pour));
  const show = { id: 'p', song: { title: 'T', artist: 'A' }, look: { kind: 'preset', id: 'classic' }, actions: [pour] };
  const fired = new Map();
  const at = [];
  for (let f = 0; f <= 110 * 60; f++) {
    const t = f / 60;
    const clock = { t, duration: 110, ...sectionsAt(SECTIONS, t), kicks: Math.floor(t * 2) };
    if (dueActions(show, clock, fired).length) at.push(f);
  }
  const first = Math.ceil(77.03 * 60);
  check('a pour on the second drop fires on the frame the section starts, once, and not before', at.length === 1 && at[0] === first,
    `fired on frame ${JSON.stringify(at)}; the drop starts on frame ${first} (${(first / 60).toFixed(3)} s)`);
  /*
    The same drop through the runtime's own reading (hooks/useSongShows.ts
    calls songShowTime on every tick): a tick every SONG_SHOW_TICK_MS of
    wall time, at forty phases against the song, the song's live position
    behind `positionNow` and the music hook's twice-a-second position
    behind `positionSec`, as the app has them. How late the pour lands
    after the drop begins, at worst, must be under a frame. The old reading
    (no positionNow, a 100 ms tick) is played the same way and printed. The
    runtime's own wiring of these is React and is read as text below.
  */
  const lateness = (tickMs, withNow) => {
    let worst = 0;
    for (let k = 0; k < 40; k++) {
      const f2 = new Map();
      for (let wall = (k / 40) * 500; wall <= 110_000; wall += tickMs) {
        const stale = Math.floor(wall / 500) * 0.5;
        const t = songShowTime({ manual: false, startedAt: 0 }, wall, stale, withNow ? () => wall / 1000 : undefined);
        if (dueActions(show, { t, duration: 110, ...sectionsAt(SECTIONS, t), kicks: 0 }, f2).length) { worst = Math.max(worst, wall / 1000 - 77.03); break; }
      }
    }
    return worst;
  };
  const now = lateness(SONG_SHOW_TICK_MS, true), was = lateness(100, false);
  check('through the runtime\'s reading the pour lands within a frame of the drop', now <= 1 / 60 + 1e-9,
    `worst ${(now * 1000).toFixed(1)} ms late at a tick of ${SONG_SHOW_TICK_MS.toFixed(1)} ms (the old reading: ${(was * 1000).toFixed(0)} ms)`);
  const src = (f) => readFileSync(f, 'utf8');   // npm runs this from the root, and the bundle lives elsewhere
  const shows = src('src/hooks/useSongShows.ts'), score = src('src/app/useSongScore.ts'), intel = src('src/hooks/useMusicIntelligence.ts');
  check('and the app is wired to it: the show ticks at SONG_SHOW_TICK_MS on songShowTime, handed the music hook\'s positionNow',
    /songShowTime\(run, showNow\(\), x\.positionSec, x\.positionNow\)/.test(shows) && /\}, SONG_SHOW_TICK_MS, 'song-show'\)/.test(shows)
    && /positionNow: musicIntel\.positionNow/.test(score) && /resetNudge, positionNow,\n/.test(intel), '');
  const g = pourGesture(pour.what, (x, y) => ({ x: 1 - x, y }));
  check('it lays a drop of that dye, its wall point turned onto the plate when it fires', g.tool === 'drop' && g.color === '#2244ff' && g.amount === 0.8 && Math.abs(g.x - 0.7) < 1e-9 && g.y === 0.6, JSON.stringify(g));
  const mid = pourGesture(parseSongAction({ when: { at: 'start' }, what: { do: 'pour', color: '#ff0000' } }).what);
  check('a pour with no point lands in the middle, at the default amount', mid.x === 0.5 && mid.y === 0.5 && mid.amount === 0.6, JSON.stringify(mid));
  const bad = [
    parseSongAction({ when: { at: 'start' }, what: { do: 'pour', color: 'blue' } }),
    parseSongAction({ when: { at: 'start' }, what: { do: 'pour', color: 'url(javascript:x)' } }),
    parseSongAction({ when: { at: 'soon' }, what: { do: 'pour', color: '#ff0000' } }),
    parseSongAction({ when: { at: 'start' }, what: { do: 'explode' } }),
  ];
  check('a pour without a #rrggbb colour, or an unknown when or what, is refused, not guessed', bad.every((b) => b === null), JSON.stringify(bad));
  const big = parseSongAction({ when: { at: 'start' }, what: { do: 'pour', color: '#ff0000', amount: 40, x: -3, y: 9 } }).what;
  check('a pour\'s numbers are held to their ranges', big.amount === 1 && big.x === 0 && big.y === 1, JSON.stringify(big));
  const back = parseFile(showsFile([show])).shows?.[0]?.actions?.[0]?.what;
  check('a pour survives a file', JSON.stringify(back) === JSON.stringify(pour.what), JSON.stringify(back));
  check('and reads as a sentence', /^Pour #2244ff at 30%, 60%$/.test(describeWhat(pour.what)), describeWhat(pour.what));
}

// ── 5. Every common action reads as a sentence ────────────────────────
{
  const bad = COMMON_ACTIONS.filter((c) => !describeWhen(c.when) || !describeWhat(c.what));
  check('every common action says when and what in words', bad.length === 0, bad.map((c) => c.label).join(', '));
  check('the built-in sets are made of common actions', BUILT_IN_SETS.every((s) => s.actions.length > 0));
}

// ── 6. A section cue waits while the follower is unsure (PLAN 28g-7) ──
{
  /*
    While the song follower has lost the place, the show's clock is a guess
    running on from the last sure place. A time cue is still right on that
    clock (it only needs seconds), but a section cue fired on a guess lands in
    the wrong part of the song, which on a projected plate is the one mistake
    the audience sees. So a section cue holds while unsure and fires once when
    the follower is sure again inside that section; if the section has ended
    by then, it is dropped, never fired late. The second chorus here runs
    90–112 s. Lost 88–95 s, it fires once at 95; lost 88–115 s, never. A time
    cue at 92 s and the six-second countdown (at 174 s, lost 170–178 s) still
    fire on time. Without the hold in `dueActions` the first two read [90].
  */
  const mk = () => ({
    second: act({ at: 'section', section: 'chorus', nth: 2 }, { do: 'kaleidoscope', folds: 6 }),
    choruses: act({ at: 'section', section: 'chorus' }, { do: 'zoom', zoom: 4, over: 3 }),
    time: act({ at: 'time', sec: 92 }, { do: 'drain' }),
    end: act({ at: 'before-end', sec: 6 }, { do: 'signoff' }),
  });
  const run = (A, sureAt) => {
    const log = play({ id: 's', song: { title: 'T', artist: 'A' }, look: { kind: 'preset', id: 'classic' }, actions: Object.values(A) }, sureAt);
    return (k) => JSON.stringify(log.get(A[k].id));
  };
  const lost = (...spans) => (t) => !spans.some(([a, b]) => t >= a && t < b);
  const back = run(mk(), lost([88, 95]));
  check('a second-chorus cue lost across its start fires once, when sure again in it', back('second') === '[95]', back('second'));
  check('and "every chorus" the same: 40, then 95 not 90, then 134', back('choruses') === '[40,95,134]', back('choruses'));
  const gone = run(mk(), lost([88, 115], [170, 178]));
  check('a cue still unsure when its section ends never fires', gone('second') === '[]', gone('second'));
  check('a time cue still fires on time while unsure', gone('time') === '[92]', gone('time'));
  check('the countdown still fires on time while unsure', gone('end') === '[174]', gone('end'));
  // Control: a follower that is sure all the way through changes nothing.
  const sure = run(mk(), () => true);
  check('control: sure throughout, the cues fire as with no follower', sure('second') === '[90]' && sure('choruses') === '[40,90,134]',
    `${sure('second')} ${sure('choruses')}`);
}

// ── 7. A take carries the listen's nudge (PLAN 28h-7) ─────────────────
{
  /*
    The owner nudges the song clock when it runs behind what is heard: +1.5 s
    says the song is 1.5 s further along than the clock thought. A take made
    then must be stored in the song's real time, or its replay lands every
    gesture 1.5 s early. So the song's 0:00 sits 1.5 s earlier on the clock,
    the stored gestures move 1.5 s later into the song, and a replay under
    the same nudge reads 1.5 s further along. With no nudge nothing moves.
    Song heard at clock 100 s, 20 s in; the take runs 130–150 s.
  */
  const track = { isrc: 'ISRC1', identifiedAtMs: 100_000, offsetSec: 20 };
  const plain = songStartMs(track), nudged = songStartMs(track, 1.5);
  check('a +1.5 s nudge puts the song\'s start 1.5 s earlier', plain === 80_000 && nudged === 78_500, `${plain} → ${nudged}`);
  const gestures = [{ t: 2, kind: 'pour' }, { t: 7.5, kind: 'pour' }];
  const take = (startMs) => finishTake(gestures, 130_000, 150_000, { isrc: 'ISRC1', startMs }, 'p', '2026-12-21');
  const ts = (p) => JSON.stringify(p.gestures.map((g) => g.t));
  const a = take(plain), b = take(nudged);
  check('unnudged, a take\'s gestures sit at 52 and 57.5 s into the song', ts(a) === '[52,57.5]', ts(a));
  check('nudged, the same gestures are stored 1.5 s later', ts(b) === '[53.5,59]', ts(b));
  const at = (p, nudge) => replayPosition(p, 0, 140_000, track, nudge);
  check('a replay under the nudge reads 1.5 s further along', at(b, 1.5) === 61.5 && at(a, 0) === 60, `${at(a, 0)} → ${at(b, 1.5)}`);
  check('control: no nudge, the replay is where it always was', at(a) === 60, `${at(a)}`);
}

// ── 8. Sequence stages on the song's sections (PLAN 28h-4) ────────────
{
  /*
    A stage can hand over on a named section ("the second chorus") rather
    than after so many seconds. Two places carry that rule: the sequencer's
    tick (`useShowSequencer`, which asks `shouldAdvanceSectionStage` every
    250 ms) and the lane on the Score (`stageWindowsOnSong`, laid ahead of
    time so the owner sees where each stage will land). If the two disagree,
    the lane shows a stage ending at the second chorus while the plate moves
    on at the first, which is the bug 28h-4 was opened for. So one played map
    is walked both ways and both must land at 90 s.

    The map: intro 0–12, verse 12–40, chorus 40–60, verse 60–90, chorus
    90–110, outro 110–130. The wrong answers are distinct: 12 s is the first
    section change (what "any section" does), 40 s the first chorus (what a
    target that drops its `nth` does). The two controls walk exactly those
    targets on the same walk, so a walk that ignored the target would show it.
  */
  const sections = [
    { start: 0, end: 12, label: 'intro' }, { start: 12, end: 40, label: 'verse' },
    { start: 40, end: 60, label: 'chorus' }, { start: 60, end: 90, label: 'verse' },
    { start: 90, end: 110, label: 'chorus' }, { start: 110, end: 130, label: 'outro' },
  ];
  const walk = (stage) => {
    // The tick, as the hook runs it: the section entered in, then 250 ms steps.
    const entry = sectionsAt(sections, 0).section;
    for (let t = 0; t <= 130; t += 0.25) {
      if (shouldAdvanceSectionStage(stage, t, entry, sectionsAt(sections, t))) return t;
    }
    return null;
  };
  const second = { id: 'a', name: 'Build', seconds: 10, advance: 'section', advanceSection: { section: 'chorus', nth: 2 } };
  const anyChange = { ...second, advanceSection: { section: 'any' } };
  const firstChorus = { ...second, advanceSection: { section: 'chorus' } };
  const ticked = walk(second);
  const laid = stageWindowsOnSong([second, { id: 'b', name: 'Drop', seconds: 15, advance: 'time' }], sections, 130, false);
  check('a stage set to advance on "the 2nd chorus" hands over at 90 s on the tick and on the lane, not at the first change (12 s) or first chorus (40 s) (28h-4)',
    ticked === 90 && laid[0]?.end === 90 && describeStageAdvance(second) === '2nd chorus',
    `tick ${ticked} s, lane ${laid[0]?.end} s, label "${describeStageAdvance(second)}"`);
  const a = walk(anyChange), c = walk(firstChorus);
  check('control: the same walk with "any section" fires at 12 s and with "chorus" at 40 s', a === 12 && c === 40, `any ${a} s, chorus ${c} s`);

  /*
    Started for a song (`startAt(id, position, true)`), the sequencer finds
    its stage with `stageAtSongOffset` against the map's sections, on every
    tick, at the song's position (the hook hands it `songPos`, read from
    the follower's `positionNow`, which is where a nudge lands). So the
    same sequence stands in Build at 85 s, in Drop 2 s in at 92 s, and back
    in Build when the position goes back to 85 s: the stage is a function
    of the position alone, so moving the position (a nudge does) moves the
    stage as playing there would. That the hook feeds it that position, and
    not its own seconds, is read from its source below. Laid by
    seconds alone (what a sequence with no map does) the same 85 s is long
    past Build and Drop: that is the control, the sections must be what
    places it.
  */
  const seq = [second, { id: 'b', name: 'Drop', seconds: 15, advance: 'time' }, { id: 'c', name: 'Afterglow', seconds: 20, advance: 'hold' }];
  const at = (pos) => stageAtSongOffset(seq, pos, false, sections, 130);
  const s85 = at(85), s92 = at(92), s95 = at(95), sBack = at(85);
  check('started for a song, the stage follows the song\'s position over the sections: Build at 85 s, Drop 2 s in at 92 s, 5 s in at 95 s, and Build again when the position goes back to 85 s (28h-4)',
    s85.index === 0 && s92.index === 1 && Math.abs(s92.into - 2) < 1e-9 && s95.index === 1 && Math.abs(s95.into - 5) < 1e-9
      && sBack.index === 0 && Math.abs(sBack.into - 85) < 1e-9 && Math.abs(s85.duration - 90) < 1e-9,
    `85 s → ${s85.index} (${s85.duration} s long), 92 s → ${s92.index} +${s92.into}, 95 s → ${s95.index} +${s95.into}, back to 85 s → ${sBack.index} +${sBack.into}`);
  const seqHook = readFileSync('src/hooks/useShowSequencer.ts', 'utf8');
  check('and the sequencer\'s tick places a song\'s stage at the follower\'s position (where a nudge lands), not at its own seconds',
    /const songPos = run\.forSong \? \(src\?\.positionNow\?\.\(\) \?\? a\.songPositionNow\?\.\(\) \?\? null\)/.test(seqHook)
      && /stageAtSongOffset\(seq\.stages, songPos, seq\.loop, sections, songDur\)/.test(seqHook));
  const bySeconds = stageAtOffset(seq, 85, false);
  check('control: laid by seconds alone, 85 s is in the last stage, so the sections are what place it', bySeconds.index === 2, `by seconds → stage ${bySeconds.index}`);

  /*
    The lane draws those same windows on the Score, on the desk and on the
    phone: `SongScore` reads `scoreStages`, and both the desk panel and the
    phone's Stage hand it the one `scoreProps` (from `useSongScore`, which
    puts the running or bound sequence in `sequence`). The component is
    rendered here as markup, plain and touch, so a lane that dropped a stage
    or its name, or a phone that rendered no lane, shows. Stage names are
    printed only where the window is wider than 5% of the song (narrower
    ones keep a title), so every stage here is wide.
  */
  const lane = scoreStages({ loop: false, stages: seq }, { durationSec: 130, sections }, 130);
  const edges = lane.map((w) => `${w.start}–${w.end}`).join(', ');
  check('scoreStages lays Build 0–90, Drop 90–105, Afterglow 105–130 on the Score\'s timeline (28h-4)',
    edges === '0–90, 90–105, 105–130' && Math.abs(lane[0].x1 - 90 / 130) < 1e-9, edges);
  // The Score shades each section by its `energy`, so the map's sections carry one.
  const props = {
    songName: 'Test song', map: { isrc: 'X', durationSec: 130, sections: sections.map((x, i) => ({ ...x, energy: 0.2 + 0.1 * i })), energyCurve: new Array(64).fill(0.5) },
    phase: 'ready', positionSec: 95, nudgeSec: 0, bpm: 120, durationSec: 130, show: null,
    sequence: { name: 'Night set', loop: false, running: true, activeStageIndex: 1, stages: seq },
    onNudge() {}, onNudgeToSection() {}, onResetNudge() {}, onPin() {}, onRemoveCue() {},
  };
  const drawn = (html) => ({
    lane: html.includes('data-testid="score-stages"'),
    stages: [0, 1, 2].filter((i) => html.includes(`data-testid="score-stage-${i}"`)).length,
    names: ['Build', 'Drop', 'Afterglow'].filter((n) => html.includes(`>${n}<`)).length,
    active: /data-testid="score-stage-1" data-active="true"/.test(html),
    seqLine: html.includes('Night set') && html.includes(' · Drop'),
  });
  // React reports a bad style (a NaN opacity) through console.error and
  // renders on, so a render that warned is caught here, not passed.
  const warned = [];
  const realError = console.error;
  console.error = (...a) => warned.push(a.map(String).join(' ').slice(0, 160));
  let desk, phone, none;
  try {
    desk = drawn(renderToStaticMarkup(createElement(SongScore, props)));
    phone = drawn(renderToStaticMarkup(createElement(SongScore, { ...props, touch: true })));
    none = drawn(renderToStaticMarkup(createElement(SongScore, { ...props, sequence: null })));
  } finally { console.error = realError; }
  check('the Score renders without a warning from React', warned.length === 0, warned.join(' | '));
  const ok = (d) => d.lane && d.stages === 3 && d.names === 3 && d.active && d.seqLine;
  check('SongScore draws the three stages with their names, the running one marked, on the desk and the phone (touch) (28h-4)',
    ok(desk) && ok(phone), `desk ${JSON.stringify(desk)}, phone ${JSON.stringify(phone)}`);
  check('control: with no sequence the lane draws no stages', !none.lane && none.stages === 0, JSON.stringify(none));
  const deskPanels = readFileSync('src/components/desk/DeskPanels.tsx', 'utf8');
  const phoneStage = readFileSync('src/components/phone/PhoneStage.tsx', 'utf8');
  const songScore = readFileSync('src/app/useSongScore.ts', 'utf8');
  check('and both are handed it: the desk\'s Score panel and the phone\'s Stage spread the one scoreProps, which carries the lane\'s sequence',
    /<SongScore \{\.\.\.p\.score\}/.test(deskPanels) && /<SongScore \{\.\.\.p\.score\} touch \/>/.test(phoneStage) && /sequence: laneSequence,/.test(songScore));

  /*
    A song's show started by hand from the Songs sheet (no track heard, or
    the owner pressed Start) keeps its own clock: `songShowTime` reads the
    wall clock from the press and never the song's position, and the hook
    reads no sections for it, so a cue on "the 2nd chorus" cannot fire on a
    section the clock does not know and a nudge (which moves the song's
    position) leaves it alone. Started 30 s ago, with the song said to be at
    75 s, nudged to 80 s: the manual clock reads 30 either way. The control
    is the same run not manual, which must follow the nudge.
  */
  const manual = { manual: true, startedAt: 1_000 };
  const mNow = songShowTime(manual, 31_000, 75, () => 80);
  const mPlain = songShowTime(manual, 31_000, 75);
  const following = songShowTime({ manual: false, startedAt: 1_000 }, 31_000, 75, () => 80);
  const shows = readFileSync('src/hooks/useSongShows.ts', 'utf8');
  check('a show started by hand keeps its own clock (30 s, nudge or no nudge) and reads no sections, so the nudge leaves it alone (28h-4)',
    mNow === 30 && mPlain === 30 && /sectionsAt\(run\.manual \? undefined : x\.songMap\?\.sections, t\)/.test(shows)
      && sectionsAt(undefined, 95).section === null,
    `manual ${mPlain} s, nudged ${mNow} s`);
  check('control: the same show following the song reads the nudged 80 s', following === 80, `${following} s`);
}

// ── 8. The app tells the show whether the follower is sure, and says so on the phone (PLAN 28g-7) ──
{
  /*
    §6 above proves `dueActions` holds a section cue while `sure` is false, and `useSongShows`
    forwards a `sure` to the clock. Nothing in the app hands it one: `useSongScore` builds
    `useSongShows({...})` without `sure`, so on the plate the hold never sees the follower and a
    section cue still fires on a guess. The desk's Songs panel already says "Section cues wait
    until the song's place is sure." under Follow songs (data-testid songs-sure-note); the
    phone's own Songs view (RemoteSongs, the remote phone's copy) does not, so a performer on
    the phone is not told why a chorus cue waited. Two lines, each read from the source the way
    §7 reads useSongShows: the call passes `sure` from the follower (and true where there is no
    follower, as useSongShows documents), and RemoteSongs carries the same sentence under Follow
    songs. The control is the desk's panel, which carries the sentence, so the read can see it.
  */
  const SENTENCE = /Section cues wait until the song(?:&apos;|&#39;|')s place is sure\./;
  // The source as the compiler reads it: comments out (a line in a comment is not on the screen
  // or in the call), and runs of white space one space, so a line the editor wrapped still reads.
  const code = (file) => readFileSync(file, 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/(^|[^:'"`\\])\/\/[^\n]*/g, '$1')
    .replace(/\s+/g, ' ');
  const panel = code('src/components/SongsPanel.tsx');
  check('control: the desk\'s Songs panel says section cues wait until the place is sure, in a songs-sure-note line under Follow songs',
    SENTENCE.test(panel) && /data-testid="songs-sure-note"/.test(panel) && panel.indexOf('Follow songs') < panel.search(SENTENCE));

  // The useSongShows({...}) call, cut where its own brackets close (not at the first `});` an inline
  // callback happens to hold). A call that cannot be found fails the line; it is never "owed".
  const score = code('src/app/useSongScore.ts');
  const open = score.indexOf('useSongShows(');
  let call = '', depth = 0;
  if (open >= 0) for (let i = open + 'useSongShows'.length; i < score.length; i++) {
    const ch = score[i];
    if (ch === '(' || ch === '{' || ch === '[') depth++;
    else if (ch === ')' || ch === '}' || ch === ']') { depth--; if (depth === 0) { call = score.slice(open, i + 1); break; } }
  }
  check('control: the useSongShows call is found in useSongScore.ts, with its follow and songMap', /\bfollow:/.test(call) && /\bsongMap:/.test(call), call ? `${call.length} characters` : 'not found');
  const WIRED = /\bsure:\s*musicIntel\.state\.follow\s*(?:\?\s*musicIntel\.state\.follow\.sure\s*:|\?\.sure\s*\?\?)\s*(?:true|!canFollow\(musicIntel\.state\.songMap\))\s*[,}]/;
  const wired = WIRED.test(call);
  // Absent only while the call holds no `sure` at all (the shorthand, a variable or any other form
  // is something built, so it is read, and a misread is red): the old call is the one without it.
  owedCheck('sure-wiring', 'the song score passes useSongShows whether the follower is sure (sure: musicIntel.state.follow ? musicIntel.state.follow.sure : !canFollow(musicIntel.state.songMap)), so the plate\'s section cues hold on a guess, not only the lab\'s',
    wired, wired ? 'passed' : 'useSongShows({...}) in src/app/useSongScore.ts is not handed the follower\'s sure in that form', call !== '' && !/\bsure\b/.test(call));

  // The phone's Songs view: a songs-sure-note element carrying the sentence, after the Follow songs
  // switch (remote-song-follow) and before the empty-list line, as the desk's panel puts it.
  const remote = code('src/components/RemoteSongs.tsx');
  const at = remote.indexOf('data-testid="remote-song-follow"'), end = remote.indexOf('data-testid="remote-songs-empty"');
  const note = remote.indexOf('data-testid="songs-sure-note"');
  const said = at >= 0 && end > at && note > at && note < end && SENTENCE.test(remote.slice(note, end)) && remote.slice(note, end).search(SENTENCE) < 400;
  owedCheck('sure-phone', 'the phone\'s own Songs view (RemoteSongs) says "Section cues wait until the song\'s place is sure." in a songs-sure-note line under its Follow songs switch, as the desk\'s panel does',
    said, said ? 'said' : 'RemoteSongs.tsx has no songs-sure-note line with that sentence between the Follow songs switch and the empty list', at >= 0 && end > at && !SENTENCE.test(remote) && note < 0);
}

console.log('');
const failed = checks.filter((c) => !c.ok);
console.log(`${checks.length - failed.length}/${checks.length} checks passed${owed.size ? ` (${[...owed].join(', ')} owed)` : ''}`);
process.exit(failed.length ? 1 : 0);

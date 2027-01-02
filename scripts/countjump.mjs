#!/usr/bin/env node
/**
 * Does the off-beat hand come back after a song skips, or falls silent?
 *
 *   npm run countjump             every song, every cut
 *   npm run countjump -- waltz    the songs named
 *
 * PLAN 57-96b. A DJ's cut, a seek, a band that drops a beat or stops for a few
 * bars: after any of them the hand that answers the weight (`offbeatHit`:
 * the reggae chop, the backbeat's snare, the waltz's two and three) stood
 * still, in most songs until the end. Why, and what was done about it, is the
 * header of `src/lib/barRecount.ts`.
 *
 * Five songs made from their bars, so every beat and every answer is known to
 * the sample: a chop on every "and" over four kicks, a rock beat, a one-drop, a
 * funk beat and a waltz. Each is played through the real analyser, grid and
 * hit source as the render loop does, whole, and then with one, two, a half and
 * 1.4 beats cut out, with one and two cut out twice, fourteen seconds apart,
 * and with its sound gone for four and a half seconds. The cut is made at two
 * places, which fall on different parts of the bar, because what is left on
 * either side of a cut is what has to be told apart. What is asked:
 *
 *   back    from so long after the jump to the end, the hand meets at least
 *           MET of the song's answers, or all but one of a few. BACK_WHOLE
 *           after whole beats, where the beat never stopped and only the count
 *           is out. After a part of one, and from when the sound is back after
 *           a silence, the beat itself has to be found again over the grid's
 *           window (BACK_BEAT) and then the answers heard in BACK_BARS bars
 *           before they are believed, as they are in a song's opening: thirteen
 *           seconds of a waltz and twenty-one of a one-drop. The chop is also
 *           cut at nine seconds, before its bar was ever sure, and asked from
 *           YOUNG.
 *   stray   in the same seconds, hits that are on no answer: STRAY at most. A
 *           hand that struck every half beat would meet every answer.
 *   the one in the last part of the song (from LAST) it is given by ONE_GIVEN
 *           of the estimates and is the song's own in ONE_RIGHT of those. After
 *           a second cut, from BACK_ONE after it, and only that it is not
 *           wrong: where the halves of a bar are as alike as a rock beat's, two
 *           cuts of two beats leave the ear unsure to the end, and it says so
 *           by giving none. Not asked of the chop:
 *           its bar is four beats alike and its one is heard a beat out on the
 *           song as it was made, cut or not.
 *   alike   on the funk beat, whose bars are the most alike of the five, beats
 *           two bars apart are still heard to be (`beatLike`, which is how a
 *           five or a seven is known from a four) after two beats are cut out:
 *           a count that moved and went on comparing with beats under their old
 *           numbers halved it.
 *   still   while there is no sound, no hit.
 *
 * The whole song is the control: what is asked after a jump is what the ear
 * does with no jump, and a song the ear could not follow at all would fail
 * there and say so. What the cut ear must not do to songs that never jumped is
 * held elsewhere: a five and a seven by `npm run groove`, whose bar line every
 * seven beats looks like a skip to a count of four, and a song whose bar was
 * never known by `npm run barweight`, where the hand has to stay at rest.
 *
 * On the code before the change 82 of the 224 lines were red. Each part of the change taken out
 * alone turns some red again, but two: that a turn must fit better than every
 * other (JUMP_ALONE in barRecount), which was measured on recordings of real
 * drummers and no song made here is uneven enough to need, and that a grid of a
 * few beats is not read again (GUESS_BEATS in barGrid), which is for a song's
 * opening.
 */
import { analysePcm } from '../src/lib/audioFeatures.ts';
import { BarGrid } from '../src/lib/barGrid.ts';
import { HitSource } from '../src/lib/hitSource.ts';
import { SR } from './arrangement.mjs';
import { playRow, SONGS } from './groovesongs.mjs';
import { playStyle, STYLES } from './rhythmstyles.mjs';

const SECONDS = 64, LAST = 46;
/**
 * Where the song is cut: at FIRST seconds, after the ear has known the bar for
 * some seven; and about CUT_APART later, in whole bars and CUT_ON beats more, so
 * that it falls on another part of the bar in every song. And where it is cut
 * once more after the first, AGAIN seconds on, when its count is just back.
 */
const FIRST = 24.1, CUT_APART = 4, CUT_ON = 1.3, AGAIN = 14;
const MET = 0.9, STRAY = 1, ONE_RIGHT = 0.9, ONE_GIVEN = 0.75;
const BACK_WHOLE = 7, BACK_BEAT = 8, BACK_BARS = 4, BACK_ONE = 14, YOUNG = 30, LIKE_KEPT = 0.55, LIKE_FOR = 20;
/** How early a hit may be, and how late, of the answer it is taken for: barweight's. */
const SOON = 0.03, LATE = 0.12;
const HUSH = 4.5;
/** A player's own fade across a cut: a bare splice is a click, which is a hit of its own. */
const FADE = Math.round(0.005 * SR);
/** Answers there must be to ask about: the slowest song's last jump leaves seven. */
const LEAST = 6;

const every = (beats, offs, vel) => Array.from({ length: beats }, (_, i) => offs.map((o) => [i + o, vel])).flat();
/** The shuffle of `npm run groove`, played straight, with a chop (a snare's sound) on every "and": the song the fault was found on. */
const CHOP = {
  ...SONGS.shuffle,
  snare: every(4, [0.5], 0.9), hat: every(4, [0, 0.5], 0.45),
  bass: [...every(4, [0], 0.8), ...every(4, [0.5], 0.5)].map(([p, v]) => [p, v, 0.3]),
};

/** A song: its sound, its beats with their place in the bar, its answers, all in seconds. */
function make(name) {
  if (name === 'chop') {
    const { pcm, truth } = playRow(CHOP, { seconds: SECONDS });
    return { pcm, beat: truth.beat, beats: truth.beats.map((t, i) => ({ t, place: truth.beatInBar[i] })), answers: truth.beats.map((t) => t + truth.beat / 2) };
  }
  const style = STYLES[name], beat = 60 / style.bpm;
  const { pcm, truth } = playStyle(name, { bars: Math.ceil(SECONDS / (style.beats * beat)) });
  const beats = truth.beats.map((t, i) => ({ t, place: truth.beatInBar[i] }));
  const answers = beats.flatMap(({ t, place }) => [[2 * place, t], [2 * place + 1, t + style.swing * beat]])
    .filter(([slot]) => style.answers.includes(slot)).map(([, t]) => t);
  return { pcm, beat, beats, answers };
}

/** The song with `cut` beats taken out at `at`, or its sound gone for `hush` seconds from there; its truth moved with it. */
function jump(song, { at, cut = 0, hush = 0 }) {
  const from = Math.round(at * SR), gone = Math.round(cut * song.beat * SR);
  const pcm = new Float32Array(song.pcm.length - gone);
  pcm.set(song.pcm.subarray(0, from));
  pcm.set(song.pcm.subarray(from + gone), from);
  for (let i = 0; i < FADE; i++) { pcm[from + i] *= i / FADE; pcm[from - 1 - i] *= i / FADE; }
  if (hush) pcm.fill(0, from, from + Math.round(hush * SR));
  const moved = (t) => (t < at ? t : t >= at + gone / SR ? t - gone / SR : null);
  return {
    pcm,
    beat: song.beat,
    answers: song.answers.map(moved).filter((t) => t !== null),
    beats: song.beats.map(({ t, place }) => ({ t: moved(t), place })).filter(({ t }) => t !== null),
  };
}

/** The song through the ear: when the off-beat hand was sent, and at each estimate whether the one it gives is the song's. */
function listen({ pcm, beats }) {
  const grid = new BarGrid(), source = new HitSource(), hits = [], ones = [], likes = [];
  let up = 0, last = null, estimated = -1, b = 0;
  for (const reading of analysePcm(pcm, SR, 60)) {
    const t = reading.time;
    grid.update(reading, t);
    source.update(reading, t, grid);
    const value = source.value('offbeatHit');
    if (value > up && grid.offbeat.at !== last) { last = grid.offbeat.at; hits.push(last); }
    up = value;
    if (grid.estimates === estimated) continue;
    estimated = grid.estimates;
    likes.push({ t, like: grid.beatLike(8) });
    const { beatAt, place } = grid.now;
    if (beatAt === null || beatAt > beats[beats.length - 1].t) continue;
    if (place === null) { ones.push({ t, given: false, right: false }); continue; }
    while (b + 1 < beats.length && Math.abs(beats[b + 1].t - beatAt) <= Math.abs(beats[b].t - beatAt)) b++;
    ones.push({ t, given: true, right: place === beats[b].place });
  }
  return { hits, ones, likes };
}

let passed = 0, failed = 0;
const check = (name, ok, detail) => { if (ok) passed++; else failed++; console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${name}: ${detail}`); };
const pct = (x) => `${Math.round(100 * x)} %`;
const on = (hit, answer) => hit - answer >= -SOON && hit - answer <= LATE;

const SONG_NAMES = ['chop', 'rock', 'one-drop', 'funk', 'waltz'];
const asked = process.argv.slice(2);
for (const name of asked) if (!SONG_NAMES.includes(name)) { console.error(`no song "${name}": ${SONG_NAMES.join(', ')}`); process.exit(2); }

for (const name of asked.length ? asked : SONG_NAMES) {
  const song = make(name), end = song.beats[song.beats.length - 1].t - 1;
  const found = BACK_BEAT + BACK_BARS * (STYLES[name]?.beats ?? 4) * song.beat;
  const ask = (what, played, from, until, oneFrom = LAST, given = ONE_GIVEN) => {
    const { hits, ones, likes } = listen(played), stop = until - 0.2;
    const due = played.answers.filter((t) => t >= from && t < stop), met = due.filter((t) => hits.some((h) => on(h, t))).length;
    const stray = hits.filter((h) => h >= from && h < stop && !played.answers.some((t) => on(h, t))).length;
    check(`${what}, the hand is back`, due.length >= LEAST && due.length - met <= Math.max(1, (1 - MET) * due.length), `${met} of ${due.length} answers met from ${from.toFixed(1)} s, at least ${pct(MET)} or all but one`);
    check(`${what}, and on nothing else`, stray <= STRAY && met > 0, `${stray} hits on no answer, at most ${STRAY}`);
    if (name !== 'chop') {
      const all = ones.filter(({ t }) => t >= oneFrom), told = all.filter((o) => o.given), right = told.filter((o) => o.right).length;
      check(`${what}, the one is the song's`, all.length >= 20 && told.length >= given * all.length && right >= ONE_RIGHT * told.length, `right in ${right} of the ${told.length} estimates that gave one, of ${all.length} from ${oneFrom.toFixed(1)} s`);
    }
    return { hits, likes };
  };
  console.log(`\n${name}`);
  ask('nothing cut', jump(song, { at: FIRST }), FIRST, end);
  if (name === 'chop') ask('1.4 beats cut at 9 s', jump(song, { at: 9, cut: 1.4 }), YOUNG, end - 1.4 * song.beat);
  const bar = (STYLES[name]?.beats ?? 4) * song.beat;
  const second = Number((FIRST + Math.round(CUT_APART / bar) * bar + CUT_ON * song.beat).toFixed(1));
  for (const at of [FIRST, second]) {
    for (const cut of [1, 2, 0.5, 1.4]) {
      const back = Number.isInteger(cut) ? BACK_WHOLE : found;
      const { likes } = ask(`${cut} beat${cut === 1 ? '' : 's'} cut at ${at} s`, jump(song, { at, cut }), at + back, end - cut * song.beat);
      if (name !== 'funk' || cut !== 2) continue;
      const was = likes.filter(({ t }) => t <= at).at(-1).like, least = Math.min(...likes.filter(({ t }) => t > at && t < at + LIKE_FOR).map(({ like }) => like));
      check(`2 beats cut at ${at} s, its bars are still heard to be alike`, was > 0.5 && least >= LIKE_KEPT * was, `beats two bars apart alike by ${was.toFixed(2)} before, ${least.toFixed(2)} at the least in the ${LIKE_FOR} s after, at least ${LIKE_KEPT} of it`);
    }
    for (const cut of [1, 2]) {
      const again = at + AGAIN;
      ask(`${cut} beat${cut === 1 ? '' : 's'} cut at ${at} s and at ${again.toFixed(1)} s`, jump(jump(song, { at, cut }), { at: again, cut }), again + BACK_WHOLE, end - 2 * cut * song.beat, again + BACK_ONE, 0);
    }
    const { hits } = ask(`silent from ${at} s`, jump(song, { at, hush: HUSH }), at + HUSH + found, end);
    const still = hits.filter((t) => t > at + LATE && t < at + HUSH).length;
    check(`silent from ${at} s, and the hand is still`, still === 0, `${still} hits in the silence`);
  }
}

console.log(`\n${failed ? `${failed} of ${passed + failed} FAILED` : `all ${passed} passed`}`);
process.exit(failed ? 1 : 0);

/**
 * The groove, heard on made songs with known answers (PLAN.md 57-90):
 * `npm run groove`.
 *
 * `src/lib/groove.ts` is to hear what kind of bar and beat a song has: a bar
 * of five or seven and its groups, a beat split in three, how far the "and"
 * is swung, the backbeat's pace, a kick level on every beat, the places the
 * low end strikes, the phrase's length. This plays nineteen songs through the
 * real ear (the analyser, the bar grid, then the groove), fifteen of them
 * `scripts/groovesongs.mjs`'s and four borrowed from `scripts/rhythmstyles.mjs`
 * for what must not be heard in them, and asks two things of every answer.
 *
 *   says    the reading holds the right answer for at least SAID of the
 *           song from FROM seconds in. These are the lines a field's ear is
 *           built to: each belongs to a group (five, seven, three, four,
 *           split, swing, feel, floor, strikes, phrase, five-fast), and a
 *           group whose ear is not built yet is named in `--owed=` in
 *           scripts/checks.json. An owed group's red lines print as owed and
 *           do not fail the run; an owed group with no red line left fails
 *           it, so the name comes out of the list in the pull request that
 *           builds it.
 *   never   the reading holds a wrong answer for no more than WRONG of the
 *           song, and where the truth is "not this" (no groups in a bar of
 *           four, no bar of five in six-eight, nothing at all in a song with
 *           no beat) for no more than QUIET. These are never owed: an
 *           ear that says nothing passes them all, and an ear that guesses
 *           does not. They are what keeps a hand off the wrong beat.
 *
 * And of today's grid, which every answer above stands on: that it finds the
 * beat of each song at all. It does on every song but the fast five, whose
 * half tempo is inside its range (57-91).
 *
 * Three made ears say what the lines are worth. One told the truth passes
 * every line, so none asks the impossible of the songs as played. One that
 * says nothing fails every `says` line and no `never` line. One that always
 * says "four, straight, backbeat on two and four, no level kick" fails a
 * `says` line in every group but four's, and `never` lines on the songs that
 * are something else: so no group passes by saying the usual thing.
 *
 * Nor by a rule of thumb, which is why some songs come in pairs: a five
 * grouped three and two and one grouped two and three, a seven each way, a
 * half-time song the grid may count at half speed and one it cannot, a
 * phrase of eight with a level kick and one without. Every field a song
 * makes plain is asked of it, so an ear cannot be right where it is asked
 * and say anything it likes elsewhere.
 *
 * How the ear does on recordings is not here: the recordings are other
 * people's and are not in this repository.
 */
import { analysePcm } from '../src/lib/audioFeatures.ts';
import { BarGrid } from '../src/lib/barGrid.ts';
import { BACKBEAT_BEATS, Groove } from '../src/lib/groove.ts';
import { SR } from './arrangement.mjs';
import { playSong, SONGS } from './groovesongs.mjs';
import { playStyle, STYLES } from './rhythmstyles.mjs';

/** Seconds a song has played before its answers are asked: the grid needs about fifteen for the bar, and a bar of seven is twice a bar of four. */
const FROM = 25;
/** Least share of the song the right answer is held; most a wrong one is; most a "not this" is said. */
const SAID = 0.7, WRONG = 0.05, QUIET = 0.02;
/** How near a swing must be (straight is 0.5, a light swing 0.6, a triplet 0.667: at 0.03 no one number passes for two of them), and a backbeat's seconds, and the beat's, and a strike's place in beats. */
const NEAR_SWING = 0.03, NEAR_PACE = 0.06, NEAR_BEAT = 0.04, NEAR_PLACE = 0.13;

const GROUPS = ['five', 'five-fast', 'seven', 'three', 'four', 'split', 'swing', 'feel', 'floor', 'strikes', 'phrase'];
const listed = (flag) => new Set((process.argv.find((a) => a.startsWith(`--${flag}=`))?.split('=')[1] ?? '').split(',').filter(Boolean));
const owed = listed('owed'), only = listed('only');
for (const id of owed) if (!GROUPS.includes(id)) { console.error(`${id}: not one of ${GROUPS.join(', ')}`); process.exit(2); }

/*
  What is asked of the four borrowed styles, read off their rows in
  scripts/rhythmstyles.mjs. Rock and funk are straight fours with a backbeat
  on two and four and a kick that is not on every beat; funk's low end comes
  down on the one, the "and" of two and the "and" of three, and rock's bass
  plays every eighth, so only its heaviest place is asked. A one-drop's
  heaviest place is three (its bass plays elsewhere too, lighter). A waltz is
  three; nothing in it plays between the beats, so its split is not asked.
  All four change chord every bar and go round four chords.
*/
const BORROWED = {
  rock: { beats: 4, split: 2, swing: 0.5, backbeat: 2, floor: false, heaviest: 0, phrase: 4 },
  funk: { beats: 4, split: 2, swing: 0.5, backbeat: 2, floor: false, strikes: [0, 2.5, 1.5], phrase: 4 },
  'one-drop': { beats: 4, floor: false, heaviest: 2, phrase: 4 },
  waltz: { beats: 3, floor: false, heaviest: 0, phrase: 4 },
};
/** The group a song's bar length belongs to. */
const BEATS_GROUP = { five: 'five', 'five-two-three': 'five', 'five-fast': 'five-fast', seven: 'seven', 'seven-three-four': 'seven', waltz: 'three' };
/** Tempos the grid may fairly count a song at, as multiples of its own: half-time's 140 is 70 to many players. */
const COUNTED = { 'half-time': [1, 0.5] };

const pct = (x) => `${(100 * x).toFixed(0)} %`;
const byNumber = (list) => [...list].sort((x, y) => x - y);
/** The same numbers, in any order, each within `near`. */
const same = (a, b, near) => a.length === b.length && byNumber(a).every((x, i) => Math.abs(x - byNumber(b)[i]) < near);

/** One song through the real ear: the seconds of a beat as the grid has it, and the reading, at every frame from FROM on. */
function listen(name) {
  const mine = name in SONGS;
  const { pcm, truth } = mine ? playSong(name) : playStyle(name, { bars: Math.ceil((56 * STYLES[name].bpm) / 60 / STYLES[name].beats) });
  const beat = mine ? truth.beat : 60 / STYLES[name].bpm;
  const end = mine ? 56 : truth.beats[truth.beats.length - 1];
  const grid = new BarGrid(), groove = new Groove(), frames = [];
  for (const reading of analysePcm(pcm, SR, 60)) {
    grid.update(reading, reading.time);
    groove.listen(reading, reading.time, grid);
    if (reading.time < FROM || reading.time > end) continue;
    const g = groove.now;
    frames.push({ period: grid.now.period, now: { ...g, groups: g.groups && [...g.groups], strikes: g.strikes && [...g.strikes] } });
  }
  return { name, beat, truth: mine ? SONGS[name].truth : BORROWED[name], frames };
}

/**
 * Every line a song asks, judged on `readings` (one a frame, beside the
 * song's frames for the grid's beat): `{ group, kind, name, ok, detail }`.
 */
function judge(song, readings) {
  const { name, truth, frames, beat } = song, n = frames.length, lines = [];
  const share = (test) => readings.reduce((a, r, i) => a + (test(r, frames[i]) ? 1 : 0), 0) / n;
  // One answer: held right for SAID of the song, and wrong for no more than WRONG of it.
  const ask = (group, what, right, said) => {
    const yes = share(right), no = share((r, f) => said(r) && !right(r, f));
    lines.push({ group, kind: 'says', name: `${name}: ${what}`, ok: yes >= SAID, detail: `for ${pct(yes)} of the song (at least ${pct(SAID)})` });
    lines.push({ group, kind: 'never', name: `${name}: nothing else is said in place of ${what}`, ok: no <= WRONG, detail: `something else for ${pct(no)} (at most ${pct(WRONG)})` });
  };
  // What a song is not: said for no more than QUIET of it.
  const not = (group, what, said) => {
    const no = share(said);
    lines.push({ group, kind: 'never', name: `${name}: ${what}`, ok: no <= QUIET, detail: `said for ${pct(no)} (at most ${pct(QUIET)})` });
  };
  const bars = BEATS_GROUP[name] ?? 'four';
  if (truth.beats) ask(bars, `a bar of ${truth.beats}`, (r) => r.beats === truth.beats, (r) => r.beats !== null);
  else not(bars, 'no bar of three, five or seven', (r) => r.beats !== null && r.beats !== 4);
  // In order, the one first: [3, 0] is not three and two.
  if (truth.groups) ask(bars, `grouped from beats ${truth.groups.map((b) => b + 1).join(' and ')}`, (r) => r.groups !== null && r.groups.length === truth.groups.length && r.groups.every((b, i) => b === truth.groups[i]), (r) => r.groups !== null);
  else not(bars, 'no groups in a bar that is not five or seven', (r) => r.groups !== null);
  if (truth.split) ask('split', `the beat in ${truth.split}`, (r) => r.split === truth.split, (r) => r.split !== null);
  if (truth.swing) ask('swing', `the "and" at ${truth.swing.toFixed(2)} of the beat`, (r) => r.swing !== null && Math.abs(r.swing - truth.swing) <= NEAR_SWING, (r) => r.swing !== null);
  if (truth.backbeat) {
    const seconds = truth.backbeat * beat;
    ask('feel', `a backbeat every ${seconds.toFixed(2)} s`, (r, f) => r.feel !== null && Math.abs(f.period * BACKBEAT_BEATS[r.feel] - seconds) <= NEAR_PACE * seconds, (r) => r.feel !== null);
  }
  if (truth.floor !== undefined) ask('floor', truth.floor ? 'the kick level on every beat' : 'the kick not level on every beat', (r) => r.floor === truth.floor, (r) => r.floor !== null);
  // Strikes are judged in seconds from the one, so a song the grid counts at
  // half its speed is asked for the same places. The first is the heaviest,
  // unless they are level; where the song makes only the heaviest plain,
  // only that is asked.
  const places = truth.strikes ?? (truth.heaviest !== undefined ? [truth.heaviest] : null);
  if (places) {
    const want = places.map((p) => p * beat), near = NEAR_PLACE * beat, whole = !!truth.strikes;
    const right = (r, f) => {
      if (r.strikes === null || !r.strikes.length) return false;
      const got = r.strikes.map((p) => p * f.period);
      return (truth.floor === true || Math.abs(got[0] - want[0]) < near) && (!whole || same(got, want, near));
    };
    ask('strikes', whole ? `the low end on ${places.join(', ')} beats from the one${truth.floor ? '' : ', heaviest first'}` : `the low end heaviest ${places[0]} beats from the one`, right, (r) => r.strikes !== null);
  }
  if (truth.phrase) ask('phrase', `a phrase of ${truth.phrase} bars`, (r) => r.phrase === truth.phrase, (r) => r.phrase !== null);
  if (!Object.keys(truth).length) not('four', 'nothing at all, in a song with no beat', (r) => Object.values(r).some((v) => v !== null));
  return lines;
}

/** The reading an ear told the truth would hold: the song's answers, and the feel that fits the beat the grid counts. */
function told(song, frame) {
  const t = song.truth, seconds = (t.backbeat ?? 0) * song.beat;
  const feel = t.backbeat ? Object.keys(BACKBEAT_BEATS).find((f) => Math.abs(frame.period * BACKBEAT_BEATS[f] - seconds) <= NEAR_PACE * seconds) ?? null : null;
  const places = t.strikes ?? (t.heaviest !== undefined ? [t.heaviest] : null);
  const strikes = places && frame.period > 0 ? places.map((p) => (p * song.beat) / frame.period) : null;
  return { beats: t.beats ?? null, groups: t.groups ?? null, split: t.split ?? null, swing: t.swing ?? null, feel, floor: t.floor ?? null, strikes, phrase: t.phrase ?? null };
}
const NOTHING = { beats: null, groups: null, split: null, swing: null, feel: null, floor: null, strikes: null, phrase: null };
const USUAL = { beats: 4, groups: null, split: 2, swing: 0.5, feel: 'even', floor: false, strikes: [0], phrase: 4 };

let passed = 0, failed = 0, waiting = 0;
const check = (name, ok, detail) => {
  if (ok) passed++; else failed++;
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name} — ${detail}`);
};

const names = [...Object.keys(SONGS), ...Object.keys(BORROWED)];
for (const name of only) if (!names.includes(name)) { console.error(`${name}: not one of ${names.join(', ')}`); process.exit(2); }
const songs = names.filter((name) => !only.size || only.has(name)).map(listen);

const red = new Map(GROUPS.map((g) => [g, 0])), asked = new Map(GROUPS.map((g) => [g, 0]));
console.log('The grid finds the beat the groove is counted on');
for (const song of songs) {
  if (!song.beat) continue;
  const fair = COUNTED[song.name] ?? [1];
  const found = song.frames.filter((f) => fair.some((k) => Math.abs(f.period * k - song.beat) <= NEAR_BEAT * song.beat)).length / song.frames.length;
  const group = song.name === 'five-fast' ? 'five-fast' : null, ok = found >= 0.9;
  const name = `${song.name}: the beat is counted at ${(60 / song.beat).toFixed(0)}${fair.length > 1 ? ' or half of it' : ''}`, detail = `for ${pct(found)} of the song (at least 90 %)`;
  if (group) asked.set(group, asked.get(group) + 1);
  if (!ok && group) red.set(group, red.get(group) + 1);
  if (!ok && group && owed.has(group)) { waiting++; console.log(` owed ${name} — ${detail}`); } else check(name, ok, detail);
}

console.log('\nWhat the groove says of each song');
for (const song of songs) {
  for (const line of judge(song, song.frames.map((f) => f.now))) {
    asked.set(line.group, asked.get(line.group) + 1);
    if (!line.ok) red.set(line.group, red.get(line.group) + 1);
    if (!line.ok && line.kind === 'says' && owed.has(line.group)) { waiting++; console.log(` owed ${line.name} — ${line.detail} [${line.group}]`); }
    else check(line.name, line.ok, line.detail);
  }
}
if (!only.size) for (const group of owed) if (!red.get(group)) check(`${group} is owed`, false, `every line of it passes: take "${group}" out of --owed in scripts/checks.json`);
// What is still waiting, group by group, so that a line that passed and went red again inside an owed group shows as a number that fell.
if (owed.size) console.log(`\nStill owed: ${GROUPS.filter((g) => owed.has(g)).map((g) => `${g} ${red.get(g)} of ${asked.get(g)} lines`).join(', ')}`);

if (!only.size) {
  console.log('\nThe made ears: what the lines are worth');
  const all = (make) => songs.flatMap((song) => judge(song, song.frames.map((f) => make(song, f))));
  const truth = all(told).filter((l) => !l.ok);
  check('an ear told the truth passes every line', !truth.length, truth.length ? truth.map((l) => l.name).join('; ') : 'none asks the impossible of the songs as played');
  const silent = all(() => NOTHING), says = silent.filter((l) => l.kind === 'says');
  check('an ear that says nothing fails every line that asks for an answer', says.every((l) => !l.ok), `${says.filter((l) => !l.ok).length} of ${says.length}`);
  check('and passes every line that asks for silence', silent.every((l) => l.kind === 'says' || l.ok), `${silent.filter((l) => l.kind === 'never' && l.ok).length} of ${silent.length - says.length}`);
  const usual = all(() => USUAL);
  const kept = GROUPS.filter((g) => g !== 'four' && !usual.some((l) => l.group === g && l.kind === 'says' && !l.ok));
  check('an ear that always says the usual thing fails an answer in every group but four', !kept.length, kept.length ? `it passes all of ${kept.join(', ')}` : `${usual.filter((l) => l.kind === 'says' && !l.ok).length} answers wrong`);
  // Every song that is not the usual thing: one line of silence broken on each.
  const guessed = usual.filter((l) => l.kind === 'never' && !l.ok), unusual = ['five', 'five-two-three', 'five-fast', 'seven', 'seven-three-four', 'waltz', 'shuffle', 'swing', 'twelve-eight', 'six-eight', 'half-time-84', 'two-beat', 'house', 'tresillo', 'free'];
  const missed = unusual.filter((name) => !guessed.some((l) => l.name.startsWith(`${name}: `)));
  check('and is caught saying it on every song where it is not so', !missed.length, missed.length ? `not on ${missed.join(', ')}` : `${guessed.length} lines on ${unusual.length} songs`);
}

console.log(`\n${failed ? `${failed} of ${passed + failed} failed` : `all ${passed} passed`}${waiting ? `, ${waiting} owed` : ''}`);
process.exit(failed ? 1 : 0);

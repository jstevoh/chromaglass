/**
 * Made songs for the groove check (`npm run groove`, scripts/groove.mjs): one
 * row a song, each with a known answer for something `src/lib/groove.ts` is
 * to hear that the bar grid does not: a bar of five or of seven and how it is
 * grouped, a beat split in three (a shuffle, a twelve-eight blues, six-eight),
 * how far the "and" is swung, the pace of the backbeat against the beat
 * (half-time, a two-beat), a kick level on every beat, and the three strikes
 * of a tresillo.
 *
 * These are beside `scripts/rhythmstyles.mjs` and not rows of it for two
 * reasons. Its places are half beats, and a triplet or a swung "and" does not
 * fall on one: here a place is any number of beats from the one (1.5 is the
 * "and" of two, 2 + 2/3 the last triplet of three). And another piece of work
 * is adding rows to that table (PLAN.md 57-36); two tables do not collide.
 *
 * The drums and the bass are `scripts/arrangement.mjs`'s, as every made song
 * here uses. Nothing is perfectly on the grid: each hit is up to 8 ms early
 * or late and a little harder or softer than the last, as a drummer is.
 *
 * What each row says of itself:
 *   bpm      the beat a listener taps, and the one the ear's range (70 to 180) holds
 *   beats    beats in the bar as it is played
 *   kick, snare, hat, bass   lists of [place, strength]; bass may add a length
 *            in beats and what to multiply the chord's root by (1.5 is the fifth)
 *   chordBars  bars a chord is held (1 unless said): four chords go round, so
 *            the song repeats every 4 × chordBars bars, which is its phrase
 *   truth    the answers, each field as in `GrooveNow`. A field is left out
 *            only where the song as played has no one fair answer (which of
 *            five bass notes a bar is a strike; the bars of a phrase when the
 *            ear may count the song at half its speed), and then nothing is
 *            asked. `heaviest` is `strikes` where only the first place is
 *            plain; with `floor` true the strikes are level and their order
 *            is not asked. `backbeat` is beats of this table from one
 *            backbeat to the next.
 */
import { bassNote, CHORDS, hat, kick, rng, snare, SR } from './arrangement.mjs';

/** `[place, strength]` at each of `offsets` in every one of `beats` beats. */
const every = (beats, offsets, strength = 1) => Array.from({ length: beats }, (_, b) => offsets.map((o) => [b + o, strength])).flat();

export const SONGS = {
  // Five as three and two, the way most fives in pop and jazz are counted
  // (the vamp of a famous jazz five; a film theme in five). The kick starts
  // each group and the bass says which of the two starts is the one.
  five: {
    bpm: 132, beats: 5,
    kick: [[0, 1], [3, 0.85]], snare: [[1, 0.6], [2, 0.7], [4, 0.8]], hat: every(5, [0, 0.5], 0.45),
    bass: [[0, 1, 0.9], [1, 0.5, 0.45, 1.5], [2, 0.5, 0.45, 1.5], [3, 0.8, 0.9], [4, 0.5, 0.45, 1.5]],
    truth: { beats: 5, groups: [0, 3], split: 2, swing: 0.5, floor: false, heaviest: 0 },
  },
  // The same five at the speed that famous one is played. Half its beat is
  // inside the ear's range, so the ear may count it at 86 and find a bar of
  // two and a half: a line of its own, so that it can stay owed by itself.
  'five-fast': {
    bpm: 172, beats: 5,
    kick: [[0, 1], [3, 0.85]], snare: [[1, 0.6], [2, 0.7], [4, 0.8]], hat: every(5, [0, 0.5], 0.45),
    bass: [[0, 1, 0.9], [1, 0.5, 0.45, 1.5], [2, 0.5, 0.45, 1.5], [3, 0.8, 0.9], [4, 0.5, 0.45, 1.5]],
    truth: { beats: 5, groups: [0, 3] },
  },
  // Five as two and three, the other way round: the same instruments, so an
  // ear that answers "three and two" to every five is wrong here.
  'five-two-three': {
    bpm: 120, beats: 5,
    kick: [[0, 1], [2, 0.85]], snare: [[1, 0.7], [3, 0.6], [4, 0.8]], hat: every(5, [0, 0.5], 0.45),
    bass: [[0, 1, 0.9], [1, 0.5, 0.45, 1.5], [2, 0.8, 0.9], [3, 0.5, 0.45, 1.5], [4, 0.5, 0.45, 1.5]],
    truth: { beats: 5, groups: [0, 2], split: 2, swing: 0.5, floor: false, heaviest: 0 },
  },
  // Seven as four and three: a bar of rock and then one short of it.
  seven: {
    bpm: 126, beats: 7,
    kick: [[0, 1], [2, 0.6], [4, 0.85]], snare: [[1, 0.8], [3, 0.8], [5, 0.7], [6, 0.7]], hat: every(7, [0, 0.5], 0.45),
    bass: [[0, 1, 0.9], [1, 0.5, 0.45], [2, 0.6, 0.9, 1.5], [3, 0.5, 0.45], [4, 0.85, 0.9], [5, 0.5, 0.45, 1.5], [6, 0.5, 0.45]],
    truth: { beats: 7, groups: [0, 4], split: 2, swing: 0.5, floor: false, heaviest: 0 },
  },
  // Seven as three and four, for the same reason as the second five.
  'seven-three-four': {
    bpm: 138, beats: 7,
    kick: [[0, 1], [3, 0.85], [5, 0.6]], snare: [[1, 0.6], [2, 0.7], [4, 0.8], [6, 0.8]], hat: every(7, [0, 0.5], 0.45),
    bass: [[0, 1, 0.9], [1, 0.5, 0.45], [2, 0.5, 0.45, 1.5], [3, 0.85, 0.9], [4, 0.5, 0.45], [5, 0.6, 0.9, 1.5], [6, 0.5, 0.45]],
    truth: { beats: 7, groups: [0, 3], split: 2, swing: 0.5, floor: false, heaviest: 0 },
  },
  // A shuffle: the "and" two thirds of the way through the beat, the middle
  // triplet left out. Blues-rock, boogie, a great deal of glam. A chord every
  // two bars: a phrase of eight in a song whose kick is not level, so "eight
  // when the kick is level" is not an answer.
  shuffle: {
    bpm: 112, beats: 4, chordBars: 2,
    kick: [[0, 1], [2, 0.9]], snare: [[1, 0.8], [3, 0.8]], hat: every(4, [0, 2 / 3], 0.45),
    bass: [...every(4, [0], 0.8), ...every(4, [2 / 3], 0.5)].map(([p, v]) => [p, v, 0.3]),
    truth: { beats: 4, split: 3, swing: 2 / 3, backbeat: 2, floor: false, phrase: 8 },
  },
  // A jazz ride: "ding, ding-a ding, ding-a", the skip note lighter than a
  // shuffle's and nearer the middle (0.6 of the beat; a true triplet is
  // 0.667, straight 0.5), a bass that walks, the hat's foot on two and four.
  // The skip is neither half way nor a third, so the split is not asked; the
  // foot is too light to call a backbeat, so the feel is not either.
  swing: {
    bpm: 140, beats: 4,
    kick: [[0, 0.35]], snare: [], hat: [[0, 0.5], [1, 0.6], [1.6, 0.4], [2, 0.5], [3, 0.6], [3.6, 0.4]],
    bass: [[0, 0.8, 0.9], [1, 0.7, 0.9, 1.25], [2, 0.7, 0.9, 1.5], [3, 0.7, 0.9, 1.25]],
    truth: { beats: 4, swing: 0.6, floor: false, phrase: 4 },
  },
  // A slow blues in twelve-eight: all three triplets of every beat on the hat.
  'twelve-eight': {
    bpm: 76, beats: 4,
    kick: [[0, 1], [1 + 2 / 3, 0.5], [2, 0.9]], snare: [[1, 0.8], [3, 0.8]], hat: every(4, [0, 1 / 3, 2 / 3], 0.45),
    bass: [...every(4, [0], 0.8), ...every(4, [2 / 3], 0.5)].map(([p, v]) => [p, v, 0.3]),
    truth: { beats: 4, split: 3, swing: 2 / 3, backbeat: 2, floor: false, phrase: 4 },
  },
  // Six-eight in two slow beats: kick, then snare, three hats to each. The
  // grid counts two of its bars as one of four, which lands in the same
  // places, so the bar's length is not asked: only that the beat is in three.
  'six-eight': {
    bpm: 84, beats: 2,
    kick: [[0, 1]], snare: [[1, 0.8]], hat: every(2, [0, 1 / 3, 2 / 3], 0.45),
    bass: [[0, 0.9, 0.6], [2 / 3, 0.5, 0.3], [1, 0.7, 0.6, 1.5]],
    truth: { split: 3, swing: 2 / 3, backbeat: 2, floor: false },
  },
  // Half-time: the hats say 140 and the snare comes once a bar, on three.
  // Trap, dubstep, a rock song's heavy middle. The ear may count it at 140 or
  // at 70, and either is a fair count: what is asked is the seconds from one
  // backbeat to the next, which is the same number both ways.
  'half-time': {
    bpm: 140, beats: 4,
    kick: [[0, 1], [2.5, 0.6]], snare: [[2, 1]], hat: [...every(4, [0, 0.5], 0.45), [3.25, 0.3], [3.75, 0.3]],
    bass: [[0, 1, 1.8], [2.5, 0.6, 0.9]],
    truth: { split: 2, swing: 0.5, backbeat: 4, floor: false, strikes: [0, 2.5] },
  },
  // The same at 84, where the ear's range holds only one count (42 is under
  // it): here the answer has to be "half", which the faster one never needs.
  'half-time-84': {
    bpm: 84, beats: 4,
    kick: [[0, 1], [2.5, 0.6]], snare: [[2, 1]], hat: [...every(4, [0, 0.5], 0.45), [3.25, 0.3], [3.75, 0.3]],
    bass: [[0, 1, 1.8], [2.5, 0.6, 0.9]],
    truth: { beats: 4, split: 2, swing: 0.5, backbeat: 4, floor: false, strikes: [0, 2.5], phrase: 4 },
  },
  // A two-beat at 208: boom on the beat, chick on every "and". Polka, punk,
  // bluegrass, ska. 208 is past the ear's range, so it counts 104, and at
  // 104 there is a backbeat to every beat.
  'two-beat': {
    bpm: 104, beats: 4,
    kick: every(4, [0], 0.9), snare: every(4, [0.5], 0.8), hat: every(4, [0, 0.5], 0.4),
    bass: [[0, 0.9, 0.4], [1, 0.8, 0.4, 1.5], [2, 0.9, 0.4], [3, 0.8, 0.4, 1.5]],
    truth: { beats: 4, split: 2, swing: 0.5, backbeat: 1, floor: true, strikes: [0, 1, 2, 3], phrase: 4 },
  },
  // Four on the floor: a kick as hard on every beat, a clap on two and four,
  // an open hat on each "and", a chord every two bars. House, disco, techno.
  house: {
    bpm: 124, beats: 4, chordBars: 2,
    kick: every(4, [0], 1), snare: [[1, 0.7], [3, 0.7]], hat: every(4, [0.5], 0.55),
    bass: every(4, [0], 0.8).map(([p, v]) => [p, v, 0.4]),
    truth: { beats: 4, split: 2, swing: 0.5, backbeat: 2, floor: true, strikes: [0, 1, 2, 3], phrase: 8 },
  },
  // A tresillo a bar long: three, three and two eighths, the bass and the
  // kick together on the one, the "and" of two and four. New Orleans, son,
  // afrobeats, half the bass lines in reggaeton.
  tresillo: {
    bpm: 100, beats: 4,
    kick: [[0, 1], [1.5, 0.9], [3, 0.9]], snare: [[1, 0.6], [3, 0.6]], hat: every(4, [0, 0.5], 0.45),
    bass: [[0, 1, 1.2], [1.5, 0.9, 1.2], [3, 0.9, 0.8]],
    truth: { beats: 4, split: 2, swing: 0.5, backbeat: 2, floor: false, strikes: [0, 1.5, 3], phrase: 4 },
  },
  // No beat at all: chords struck when the player feels like it, between
  // 0.9 and 2.7 seconds apart, a low note under each. Every answer is "unsure".
  free: { bpm: 0, beats: 0, free: true, truth: {} },
};

/** A chord held from `t0`: three voices of four partials, as `rhythmstyles.mjs`'s pad is (it does not export it). */
function pad(out, t0, dur, notes, vel) {
  const s0 = Math.max(0, Math.round(t0 * SR)), len = Math.round(dur * SR);
  for (let i = 0; i < len && s0 + i < out.length; i++) {
    const t = i / SR, env = Math.min(1, t / 0.006) * Math.min(1, (len - i) / (0.02 * SR));
    let s = 0;
    for (const f of notes) for (let h = 1; h <= 4; h++) s += Math.sin(2 * Math.PI * f * h * t) / h;
    out[s0 + i] += 0.045 * vel * env * s;
  }
}

/**
 * One song, about `seconds` long. Returns the samples and the truth: `row`,
 * the seconds of a beat (`beat`), when each beat fell (`beats`) and its place
 * in the bar (`beatInBar`).
 */
export function playSong(name, options) {
  return playRow(SONGS[name], options);
}

/**
 * The same for a row that is not in the table: a check that needs one more
 * song (`npm run grooveuses` has a shuffle whose chop is on the swung "and")
 * makes it here without adding a song to every run of `npm run groove`.
 */
export function playRow(s, { seconds = 56, seed = 1 } = {}) {
  const rand = rng(seed);
  const truth = { row: s, beat: s.free ? 0 : 60 / s.bpm, beats: [], beatInBar: [] };
  const out = new Float32Array(Math.ceil((seconds + 3) * SR));
  if (s.free) {
    for (let t = 0.6, i = 0; t < seconds; t += 0.9 + 1.8 * rand(), i++) {
      const c = CHORDS[Math.floor(rand() * CHORDS.length)];
      pad(out, t, 0.8 + rand(), c.notes, 0.6 + 0.4 * rand());
      bassNote(out, t, 0.7, c.root, 0.5 + 0.3 * rand());
    }
    return { pcm: out, truth };
  }
  const beat = truth.beat, held = s.chordBars ?? 1;
  const loose = () => (rand() - 0.5) * 0.016, hard = () => 0.85 + 0.15 * rand();
  for (let b = 0, t0 = 0.6; t0 < seconds; b++, t0 += s.beats * beat) {
    const c = CHORDS[Math.floor(b / held) % CHORDS.length];
    const at = (place) => t0 + place * beat + loose();
    if (b % held === 0) pad(out, t0, held * s.beats * beat, c.notes, 0.35);
    for (let q = 0; q < s.beats; q++) { truth.beats.push(t0 + q * beat); truth.beatInBar.push(q); }
    for (const [place, vel] of s.kick) kick(out, at(place), vel * hard());
    for (const [place, vel] of s.snare) snare(out, at(place), vel * hard(), rand);
    for (const [place, vel] of s.hat) hat(out, at(place), vel * (0.85 + 0.3 * rand()), rand);
    for (const [place, vel, len = 0.45, times = 1] of s.bass) bassNote(out, at(place), len * beat, c.root * times, vel * hard());
  }
  return { pcm: out, truth };
}

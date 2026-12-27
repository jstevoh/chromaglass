/**
 * Songs in styles whose weight falls in different places, made from their
 * bars, so where each lands is known to the sample (PLAN 57-33).
 *
 * `arrangement.mjs` plays two grooves, both in four and both landing on the
 * one. The owner asked about the others: other time signatures, and music
 * that leans somewhere else ("reggae"). Each style here is one bar written
 * down: which half beats carry a kick, a snare, a hat, a bass note and a
 * chord, and how hard, as the drumming books give it.
 *
 *   one-drop    the one left empty, kick and cross-stick together on three,
 *               the guitar's chop on two and four. Reggae's own beat.
 *   steppers    reggae again, the kick on all four: level, so the one.
 *   rock        kick on one, three and the "and" of three, snare on two and
 *               four.
 *   half-time   kick on the one, one snare a bar, on three.
 *   shuffle     the "and"s late, two thirds into the beat; blues.
 *   tumbao      the bass on the "and" of two and on four, nothing on the one:
 *               salsa and son. The bass is the low end; the kick goes with it.
 *   funk        the one, and the "and"s.
 *   waltz       three beats, the low end on the one, chords on two and three.
 *   six-eight   a slow ballad's, felt as two beats of three: kick on the
 *               first, snare on the second, two bars of it to a bar of four.
 *
 * `heavy` is the half beat of the bar the low end lands hardest on, counted
 * from the one, which is where a hand on the glass belongs. Written with each
 * bar and not worked out from it, so a bar changed without its answer is a
 * red line and not a quiet agreement.
 *
 * `answers` is where the middle of the band strikes back at that weight, which
 * is what a second hand plays (PLAN 57-34, `src/lib/offbeat.ts`): the chop or
 * the snare, whichever the style is known by. In tumbao it is the slap on two,
 * just before the bass; the piano's one is there too, softer than its own
 * "and"s once the bass has rung over it, and the ear does not tell of it. The
 * beat half a bar on from the weight is not one where the kick lands again.
 *
 * A live band has no click: `drift` wanders the tempo by that share either
 * side, slowly, as players do.
 *
 * A new style is a row in STYLES; `npm run barweight` asks every row.
 */
import { SR, rng, kick, snare, hat, bassNote, CHORDS } from './arrangement.mjs';

/*
  One bar each: half beat to loudness. `swing` is where in the beat the "and"
  falls.
*/
export const STYLES = {
  'one-drop': { beats: 4, heavy: 4, answers: [2, 6], bpm: 76, swing: 0.6, kick: { 4: 1 }, snare: { 4: 0.6 }, hat: 'eighths', bass: { 3: 0.5, 4: 1, 6: 0.6, 7: 0.5 }, chop: { 2: 1, 6: 1 } },
  steppers: { beats: 4, heavy: 0, answers: [2, 6], bpm: 138, swing: 0.5, kick: { 0: 1, 2: 1, 4: 1, 6: 1 }, snare: { 4: 0.6 }, hat: 'eighths', bass: { 0: 1, 3: 0.6, 4: 0.8, 6: 0.6 }, chop: { 2: 1, 6: 1 } },
  rock: { beats: 4, heavy: 0, answers: [2, 6], bpm: 112, swing: 0.5, kick: { 0: 1, 4: 0.9, 5: 0.7 }, snare: { 2: 1, 6: 1 }, hat: 'eighths', bass: { 0: 1, 1: 0.7, 2: 0.7, 3: 0.7, 4: 0.9, 5: 0.7, 6: 0.7, 7: 0.7 }, chop: {} },
  'half-time': { beats: 4, heavy: 0, answers: [4], bpm: 140, swing: 0.5, kick: { 0: 1, 3: 0.6 }, snare: { 4: 1 }, hat: 'eighths', bass: { 0: 1, 3: 0.6 }, chop: {} },
  shuffle: { beats: 4, heavy: 0, answers: [2, 6], bpm: 120, swing: 0.67, kick: { 0: 1, 4: 0.9 }, snare: { 2: 1, 6: 1 }, hat: 'eighths', bass: { 0: 1, 1: 0.6, 2: 0.8, 3: 0.6, 4: 0.9, 5: 0.6, 6: 0.8, 7: 0.6 }, chop: {} },
  tumbao: { beats: 4, heavy: 3, answers: [2], bpm: 96, swing: 0.5, kick: { 3: 1, 6: 0.5 }, snare: { 2: 0.4 }, hat: 'beats', bass: { 3: 1, 6: 0.6 }, chop: { 0: 0.8, 3: 0.6, 5: 0.6, 7: 0.6 } },
  funk: { beats: 4, heavy: 0, answers: [2, 6], bpm: 104, swing: 0.5, kick: { 0: 1, 3: 0.6, 5: 0.7 }, snare: { 2: 1, 6: 1 }, hat: 'eighths', bass: { 0: 1, 3: 0.6, 5: 0.7 }, chop: { 3: 0.8 } },
  waltz: { beats: 3, heavy: 0, answers: [2, 4], bpm: 150, swing: 0.5, kick: { 0: 1 }, snare: { 2: 0.35, 4: 0.35 }, hat: 'beats', bass: { 0: 1 }, chop: { 2: 0.8, 4: 0.8 } },
  'six-eight': { beats: 4, heavy: 0, answers: [2, 6], bpm: 84, swing: 0.67, kick: { 0: 1, 4: 0.9 }, snare: { 2: 0.9, 6: 0.9 }, hat: 'thirds', bass: { 0: 1, 3: 0.5, 4: 0.8, 7: 0.5 }, chop: {} },
};

/** A chord held from `t0`: three voices of four partials, as the pads elsewhere are. */
function chord(out, t0, dur, notes, vel) {
  const s0 = Math.max(0, Math.round(t0 * SR)), len = Math.round(dur * SR);
  for (let i = 0; i < len && s0 + i < out.length; i++) {
    const t = i / SR, env = Math.min(1, t / 0.006) * Math.min(1, (len - i) / (0.02 * SR));
    let s = 0;
    for (const f of notes) for (let h = 1; h <= 4; h++) s += Math.sin(2 * Math.PI * f * h * t) / h;
    out[s0 + i] += 0.045 * vel * env * s;
  }
}

/**
 * One song of `bars` bars, a chord a bar. Returns the samples and the truth: `beats`
 * and `beatInBar`; `kicks`, each `{ t, slot }`, its half beat from the one.
 */
export function playStyle(name, { bars = 40, seed = 1, drift = 0, bpm } = {}) {
  const s = STYLES[name], rand = rng(seed), beat0 = 60 / (bpm ?? s.bpm);
  const perBar = s.beats;
  // Two slow waves that never line up, a quarter of a minute and two thirds of one.
  const wander = (t) => 1 + drift * (0.6 * Math.sin(2 * Math.PI * t / 41 + seed) + 0.4 * Math.sin(2 * Math.PI * t / 15 + 2 * seed));
  const starts = [0.6];
  for (let i = 0; i < bars * perBar; i++) starts.push(starts[i] + beat0 * wander(starts[i]));
  const out = new Float32Array(Math.ceil((starts[starts.length - 1] + 2) * SR));
  const truth = { beats: [], beatInBar: [], kicks: [], style: s };
  const loose = () => (rand() - 0.5) * 0.016, hard = () => 0.85 + 0.15 * rand();
  for (let b = 0; b < bars; b++) {
    const first = b * perBar, c = CHORDS[b % CHORDS.length];
    const at = (slot) => { const i = first + (slot >> 1); return starts[i] + (slot % 2 ? s.swing * (starts[i + 1] - starts[i]) : 0); };
    chord(out, starts[first], starts[first + perBar] - starts[first], c.notes, 0.35);
    for (let q = 0; q < perBar; q++) { truth.beats.push(starts[first + q]); truth.beatInBar.push(q % s.beats); }
    for (let slot = 0; slot < 2 * perBar; slot++) {
      const len = (starts[first + 1] - starts[first]) / 2;
      if (s.kick[slot]) { const t = at(slot) + loose(); kick(out, t, s.kick[slot] * hard()); truth.kicks.push({ t, slot: slot % (2 * s.beats) }); }
      if (s.snare[slot]) snare(out, at(slot) + loose(), s.snare[slot] * hard(), rand);
      if (s.hat === 'thirds' && slot % 2 === 0) for (const third of [1, 2]) hat(out, at(slot) + third * (at(slot + 2) - at(slot)) / 3 + loose(), 0.3 + 0.15 * rand(), rand);
      if (s.hat === 'eighths' || slot % 2 === 0) hat(out, at(slot) + loose(), 0.4 + 0.2 * rand(), rand);
      if (s.bass[slot]) bassNote(out, at(slot) + loose(), 0.9 * len, c.root, s.bass[slot] * hard());
      if (s.chop[slot]) chord(out, at(slot) + loose(), 0.25 * len, c.notes, s.chop[slot] * hard());
    }
  }
  return { pcm: out, truth };
}

/** Every line the grid may print of the bar (`barLine`), for a check that reads it off a screen. */
export const BAR_LINE = /^(Counting the one(, in (two|three|five|six|seven))?(, the weight on [a-z" ]+)?|Hearing where the weight falls, not yet the one|Hearing the backbeat, not yet the one|Hearing the beat, not yet the bar|Listening for the beat)\.$/;

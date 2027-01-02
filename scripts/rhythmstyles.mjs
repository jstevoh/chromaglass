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
 *   five-four   five beats grouped three and two (kick on one and four, snare
 *               on three and five), after Take Five's 3+2 pulse and 176 bpm.
 *   seven-eight seven eighth-note beats grouped 2+2+3 (kick on 1 and 5, snare
 *               on 3 and 7, steady eighths on the hat); `bpm` counts eighths.
 *   samba       two beats (2/4): the lighter segunda surdo on one and the
 *               deeper primeira on two, so the weight falls on the second.
 *   dembow      four beats with a 3-3-2 sixteenth-note snare pattern (the
 *               "a" of one and three sit in `sixteenths`; the "&" of two and
 *               four sit on half beats) over a level four-on-the-floor kick.
 *   drum-and-bass  two-step at 174 bpm: kick on one and the "and" of three,
 *               snare on two and four, sub-bass following the kick.
 *   slow-six-eight one 6/8 bar of two dotted-quarter beats at 56 a dotted
 *               beat (168 eighths): kick on count 1 and push on 6, snare on 4.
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
  // 5/4 (3+2): Wikipedia "Take Five" (https://en.wikipedia.org/wiki/Take_Five,
  // opened) gives 5/4 split 3+2 with main accents and chord changes on 1 and 4
  // at 176 bpm; Wikipedia "Quintuple meter" (opened) describes 5/4 as 3+2/2+3.
  // Swung jazz feel; snare on 3 and 5 gives the odd-bar backbeat pattern.
  'five-four': { beats: 5, heavy: 0, answers: [4, 8], bpm: 176, swing: 0.67, kick: { 0: 1, 6: 0.85 }, snare: { 4: 0.8, 8: 0.9 }, hat: 'eighths', bass: { 0: 1, 2: 0.5, 4: 0.5, 6: 0.8, 8: 0.5 }, chop: {} },
  // 7/8 (2+2+3): here a "beat" is one eighth note (bpm counts eighth notes:
  // 160 eighths/min = 80 quarter-note pairs/min, inside 70–180). Wikipedia
  // "Aksak" (https://en.wikipedia.org/wiki/Aksak, opened) and "Septuple meter"
  // (https://en.wikipedia.org/wiki/Septuple_meter, opened) list 2+2+3 as the
  // common grouping (Račenica / Devr-i Turan); kick/snare/hat placements
  // follow the standard 2+2+3 rock/fusion groove (kick 1, 5; snare 3, 7).
  // No third-party drum-tab page was opened.
  'seven-eight': { beats: 7, heavy: 0, answers: [4, 12], bpm: 160, swing: 0.5, kick: { 0: 1, 8: 0.85 }, snare: { 4: 0.85, 12: 0.85 }, hat: 'beats', bass: { 0: 1, 4: 0.55, 8: 0.8 }, chop: {} },
  // Samba (2/4): Wikipedia "Surdo" (https://en.wikipedia.org/wiki/Surdo,
  // opened) and "Samba" (https://en.wikipedia.org/wiki/Samba, opened) place
  // samba in 2/4 with the deepest surdo (primeira/marcação) on beat 2 and the
  // lighter, higher surdo (segunda/resposta) on beat 1. Because a 2/4 bar has
  // two beats, in a 4-beat grid beats 2 and 4 are alike. Off-beat cross-stick
  // and chop model the caixa/tamborim response; no drum-tab page was opened.
  samba: { beats: 2, heavy: 2, answers: [1, 3], bpm: 100, swing: 0.5, kick: { 0: 0.65, 2: 1 }, snare: { 1: 0.4, 3: 0.4 }, hat: 'eighths', bass: { 0: 0.65, 2: 1 }, chop: { 1: 0.7, 3: 0.7 } },
  // Dembow (4/4): Wikipedia "Dembow beat" (https://en.wikipedia.org/wiki/Dembow,
  // opened) describes reggaeton's "boom-ch-boom-chick" 3+3+2 tresillo rhythm
  // with syncopation on every other half-beat; it does not print a step grid.
  // The 16-step reggaeton dembow pattern is standard practice (no third-party
  // tutorial page was opened): level kick on 1, 2, 3, 4; snare on the "a" of 1
  // and 3 (sixteenths 3, 11, placed via `sixteenths`) and the "&" of 2 and 4
  // (half beats 3, 7). Beat 1 carries the chord change and strongest bass.
  dembow: { beats: 4, heavy: 0, answers: [3, 7], bpm: 94, swing: 0.5, kick: { 0: 1, 2: 1, 4: 1, 6: 1 }, snare: { 3: 0.9, 7: 0.9 }, hat: 'eighths', bass: { 0: 1, 3: 0.65, 4: 0.85, 7: 0.65 }, chop: {}, sixteenths: { snare: { 3: 0.9, 11: 0.9 } } },
  // Drum and bass (4/4 two-step): Wikipedia "Drum and bass"
  // (https://en.wikipedia.org/wiki/Drum_and_bass, opened) gives 170–180 bpm
  // since ~1996 and deep sub-bass; Wikipedia "2-step garage" (opened) notes
  // syncopated kicks skipping beats. Neither prints a step grid; the basic
  // two-step bar (kick on 1 and the "&" of 3, snare on 2 and 4) is standard
  // practice (no third-party tutorial page was opened).
  'drum-and-bass': { beats: 4, heavy: 0, answers: [2, 6], bpm: 174, swing: 0.5, kick: { 0: 1, 5: 0.9 }, snare: { 2: 1, 6: 1 }, hat: 'eighths', bass: { 0: 1, 5: 0.85 }, chop: {} },
  // Slow 6/8: here a "beat" is one dotted quarter note (2 beats per 6/8 bar,
  // each divided into 3 eighths; 56 dotted beats/min = 168 eighths/min, below
  // BarGrid's 70 bpm floor). Wikipedia "Metre (music)"
  // (https://en.wikipedia.org/wiki/Metre_(music), opened) and "Drum beat"
  // (opened) define 6/8 as two dotted-quarter beats of three eighths each.
  // The ballad kick (count 1, light push on 6) and snare (count 4) follow
  // standard practice; no third-party drum-tab page was opened.
  'slow-six-eight': { beats: 2, heavy: 0, answers: [2], bpm: 56, swing: 0.67, kick: { 0: 1, 3: 0.6 }, snare: { 2: 0.9 }, hat: 'thirds', bass: { 0: 1, 2: 0.7, 3: 0.5 }, chop: {} },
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
      // Optional straight-sixteenth hits for rows whose drums fall between
      // half beats (dembow's "a" of 1 and 3); untouched rows draw no extra rng.
      if (s.sixteenths) {
        const odd = 2 * slot + 1, bi = first + (odd >> 2);
        const t16 = starts[bi] + ((odd % 4) / 4) * (starts[bi + 1] - starts[bi]);
        if (s.sixteenths.kick?.[odd]) { const t = t16 + loose(); kick(out, t, s.sixteenths.kick[odd] * hard()); truth.kicks.push({ t, slot: odd / 2 }); }
        if (s.sixteenths.snare?.[odd]) snare(out, t16 + loose(), s.sixteenths.snare[odd] * hard(), rand);
        if (s.sixteenths.hat?.[odd]) hat(out, t16 + loose(), s.sixteenths.hat[odd] * hard(), rand);
        if (s.sixteenths.bass?.[odd]) bassNote(out, t16 + loose(), 0.45 * len, c.root, s.sixteenths.bass[odd] * hard());
        if (s.sixteenths.chop?.[odd]) chord(out, t16 + loose(), 0.25 * len, c.notes, s.sixteenths.chop[odd] * hard());
      }
    }
  }
  return { pcm: out, truth };
}

/** Every line the grid may print of the bar (`barLine`), for a check that reads it off a screen. */
export const BAR_LINE = /^(Counting the one(, in (two|three|five|six|seven))?(, the weight on [a-z" ]+)?|Hearing where the weight falls, not yet the one|Hearing the backbeat, not yet the one|Hearing the beat, not yet the bar|Listening for the beat)\.$/;

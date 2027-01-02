/**
 * A made band in a made room: what a live feed has and a studio record lacks.
 *
 * The songs are `rhythmstyles.mjs`'s, whose every beat is known, and over them
 * goes what ten recordings of bar bands had: a tempo that wanders, the hall's
 * echo as a microphone at the back hears it, a crowd that never stops, and,
 * once the song is over, somebody talking 20 dB under it. Nobody's recording
 * is kept in the repository, so these stand in for them, and how near they
 * come was read on the recordings: PLAN 14z-15 has both tables.
 */
import { playStyle } from './rhythmstyles.mjs';
import { SR, rng } from './arrangement.mjs';

const rms = (x, a, b) => {
  let s = 0;
  for (let i = Math.round(a * SR); i < b * SR; i++) s += x[i] * x[i];
  return Math.sqrt(s / ((b - a) * SR));
};

/**
 * A hall with the microphone at the back: four delays feeding one another, so
 * an early slap thickens into a tail 60 dB down after `rt` seconds, the top
 * gone first as it is in a room of people. `wet` is how much of it is heard.
 */
export function room(x, { rt = 1.4, wet = 0.9 }) {
  const len = [0.0297, 0.0371, 0.0411, 0.0437].map((s) => Math.round(s * SR));
  const line = len.map((n) => new Float32Array(n));
  const keep = len.map((n) => 10 ** (-3 * n / SR / rt));
  const dull = [0, 0, 0, 0], out = new Float32Array(x.length);
  for (let i = 0; i < x.length; i++) {
    const o = line.map((l, k) => l[i % len[k]]), sum = o[0] + o[1] + o[2] + o[3];
    for (let k = 0; k < 4; k++) {
      dull[k] += 0.35 * (o[k] - sum / 2 - dull[k]);
      line[k][i % len[k]] = x[i] * 0.5 + keep[k] * dull[k];
    }
    out[i] = x[i] * (1 - wet * 0.6) + wet * sum * 0.5;
  }
  return out;
}

/** A crowd: noise with the top and the bottom off it, its loudness wandering. */
function crowd(n, seed) {
  const r = rng(seed), out = new Float32Array(n);
  let a = 0, b = 0, env = 0.5;
  for (let i = 0; i < n; i++) {
    a += 0.12 * (r() * 2 - 1 - a);
    b += 0.02 * (a - b);
    if (i % 4410 === 0) env += 0.3 * (r() - env);
    out[i] = (a - b) * (0.6 + env);
  }
  return out;
}

/**
 * Somebody at the microphone from `from` to `to`: a buzzing voice, a syllable
 * every `per` seconds, every other one leaned on, a breath after each dozen.
 * Speech is looser than this. It is the talker the beat grid is likeliest to
 * believe, which is the one worth checking.
 */
function voice(n, seed, from, to, per) {
  const r = rng(seed), out = new Float32Array(n);
  let syllable = 0;
  for (let t = from; t < to; t += per) {
    if (++syllable % 16 > 12) continue;
    const f = 110 + 30 * r(), s0 = Math.round((t + 0.1 * per * (r() - 0.5)) * SR), L = Math.round(0.14 * SR);
    const v = syllable % 2 ? 1 : 0.45;
    for (let i = 0; i < L && s0 + i < n; i++) {
      const u = i / SR, e = Math.exp(-u / 0.05) * Math.min(1, i / 200);
      let s = 0;
      for (let h = 1; h < 20; h++) s += Math.sin(2 * Math.PI * f * h * u) / (1 + ((f * h - 600) / 250) ** 2);
      out[s0 + i] += v * e * s;
    }
  }
  return out;
}

/**
 * One song of `style` as the show would be fed it: `pcm`, `beats` (when each
 * of its beats is, in seconds) and `end`. `drift` is how far the tempo
 * wanders, `wet` the room (0 is the mixer's feed), `noise` the crowd against
 * the song, `talk` how many seconds of talking follow, `talkDb` how far under,
 * `rest` how many seconds of nothing follow, and
 * `gain` how far, in dB, the mixer's fader is from right: past full scale the
 * peaks are cut flat, as an input cuts them.
 */
export function gig(style, { drift = 0.03, wet = 0.9, seed = 1, bars = 36, noise = 0.1, talk = 0, talkDb = -20, per = 0.4, rest = 0, gain = 0 } = {}) {
  const { pcm, truth } = playStyle(style, { bars, seed, drift });
  const end = truth.beats.at(-1);
  const dry = new Float32Array(pcm.length + Math.round((talk + rest) * SR));
  dry.set(pcm);
  const x = wet ? room(dry, { wet }) : dry, total = x.length / SR, loud = rms(x, 20, end - 2);
  const mix = (y, level, from, to) => {
    const g = loud * level / rms(y, from, to);
    for (let i = 0; i < x.length; i++) x[i] += y[i] * g;
  };
  if (noise) mix(crowd(x.length, seed + 5), noise, 5, 30);
  if (talk) mix(voice(x.length, seed + 9, end + 3, total, per), 10 ** (talkDb / 20), end + 3, total - 1);
  const g = 0.16 / loud * 10 ** (gain / 20);
  for (let i = 0; i < x.length; i++) x[i] = Math.max(-1, Math.min(1, x[i] * g));
  return { pcm: x, beats: truth.beats, end };
}

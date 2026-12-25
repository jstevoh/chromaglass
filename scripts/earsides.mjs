#!/usr/bin/env node
/**
 * `npm run earsides`: which side of a stereo input the ear listens to
 * (lib/earSides.ts, PLAN 14g-1a), on signals whose answer is known.
 *
 * What was found: the ear is the mean of the two inputs, so one cable in one
 * socket was heard at half its level, and two sides of opposite polarity at
 * nothing. The rule leans to the louder side in those two cases only. So half
 * of what is measured here is that it does lean, and the other half that it
 * does not: stereo music, however wide, keeps exactly the mean it had.
 *
 * The rule runs on made windows, read as the app reads them (4096 samples
 * every 50 ms). Then the show's own band is played on one input through the
 * lean, as the gains glide, into the worklet's own reader: the glide must not
 * be taken for a hit. That it is wired in front of both ears is
 * `npm run inputpick`, in a browser.
 */
import { SideBalance, SIDES_GLIDE_S, SIDES_READ_S } from '../src/lib/earSides.ts';
import { EarHopReader } from '../src/lib/earHopReader.ts';
import { renderBand } from './band.mjs';
import { stream } from '../src/lib/rng.ts';

const SR = 48000, WINDOW = 4096;
let failed = 0;
const check = (name, ok, detail = '') => {
  if (!ok) failed++;
  console.log(`${ok ? ' ok  ' : 'FAIL '} ${name}${detail ? ` — ${detail}` : ''}`);
};
const db = (v) => Math.pow(10, v / 20);
const show = ([l, r]) => `left ${l.toFixed(3)}, right ${r.toFixed(3)}`;

/** Runs `left(t)` and `right(t)` past the rule and returns every pair of gains it asked for. */
function run(left, right, seconds, { read = SIDES_READ_S, balance = new SideBalance(), from = 0 } = {}) {
  const l = new Float32Array(WINDOW), r = new Float32Array(WINDOW), gains = [];
  for (let t = from + read; t <= from + seconds; t += read) {
    const end = Math.round(t * SR);
    for (let i = 0; i < WINDOW; i++) { const n = end - WINDOW + i; l[i] = n < 0 ? 0 : left(n); r[i] = n < 0 ? 0 : right(n); }
    balance.hear(l, r, read);
    gains.push(balance.gains);
  }
  return { gains, last: gains.at(-1), balance };
}
const same = (g, l, r) => g[0] === l && g[1] === r;
/** The furthest any pair got from the plain mean. */
const strayed = (gains) => Math.max(...gains.flat().map((g) => Math.abs(g - 0.5)));

const { pcm, kicks } = renderBand(24, SR);
const band = (n) => pcm[n] ?? 0;
const later = (n) => pcm[n + SR * 11 + 1234] ?? 0;
const none = () => 0;
const noises = new Map();
const noise = (seed, amp) => {
  if (!noises.has(seed)) { const rng = stream(seed); noises.set(seed, Float32Array.from({ length: SR * 2 }, () => rng.signed())); }
  const table = noises.get(seed);
  return (n) => table[((n % table.length) + table.length) % table.length] * amp;
};

console.log('One input alone');
{
  const a = run(band, none, 8), b = run(none, band, 8);
  check('sound on the left alone: the left side is heard whole', same(a.last, 1, 0.5), show(a.last));
  check('sound on the right alone: the right side is heard whole', same(b.last, 0.5, 1), show(b.last));
  // A line input's own noise with nothing plugged in, about -75 dBFS on a cheap interface; the band at -20.
  const quiet = run((n) => band(n) * 0.3, noise('earsides-hiss', db(-70)), 8);
  check('and an empty input that hisses at -75 dBFS still counts as empty', quiet.last[0] > 0.99, show(quiet.last));
  const dc = run((n) => band(n) * 0.3, () => 0.05, 8);
  check('as does one with a DC offset and no sound', same(dc.last, 1, 0.5), show(dc.last));
  const first = a.gains.findIndex((g) => g[0] === 1);
  check('it leans on a second of sound, no sooner and no later', Math.abs((first + 1) * SIDES_READ_S - 1) < 0.06, `${((first + 1) * SIDES_READ_S).toFixed(2)} s`);
  const slow = run(band, none, 8, { read: 0.2 });
  check('and at the five reads a second of a hidden window', same(slow.last, 1, 0.5), show(slow.last));
}

console.log('Both sides: the plain mean, exactly');
{
  const both = run(band, band, 20);
  check('the same sound in both (a mono microphone)', strayed(both.gains) === 0, `furthest from the mean ${strayed(both.gains)}`);
  const wide = run(band, later, 12);
  check('two different parts of the band, one a side (correlation about 0)', strayed(wide.gains) === 0, `furthest ${strayed(wide.gains)}`);
  const lopsided = run(band, (n) => later(n) * db(-10), 12);
  check('one side 10 dB under the other', strayed(lopsided.gains) === 0, `furthest ${strayed(lopsided.gains)}`);
  // A wide mix: what is unlike between the ears 3 dB under what they share, correlation about 0.3.
  const mix = (side) => run((n) => band(n) + side * later(n), (n) => band(n) - side * later(n), 20);
  const wideMix = mix(0.7);
  check('a wide mix', strayed(wideMix.gains) === 0, `furthest ${strayed(wideMix.gains)}`);
  // Past that the shared part drops out for a beat at a time, and there the mean does lose the sound: leaning is right.
  console.log(`      (widened until the ears share less than they differ by, it leans at times: furthest ${strayed(mix(1.2).gains).toFixed(3)})`);
}

console.log('Sides that cancel');
{
  const flipped = run(band, (n) => -band(n), 8);
  const [l, r] = flipped.last;
  check('one side the opposite of the other: one side is heard, not their sum', Math.abs(l - r) === 1, show(flipped.last));
  const picks = new Set(flipped.gains.filter((g) => g[0] !== g[1]).map((g) => g[0] > g[1]));
  check('and it stays the same one', picks.size === 1, `${picks.size} side(s) picked in 8 s`);
  const near = run(band, (n) => -band(n) * db(-1) + noise('earsides-near', db(-50))(n), 8);
  check('also a dB apart with some noise between them', Math.abs(near.last[0] - near.last[1]) > 0.98, show(near.last));
  // The two sides' level crossing back and forth by a dB each second must not swap the one listened to.
  const wobble = run((n) => band(n) * db(Math.sin(n / SR * 6)), (n) => -band(n) * db(-Math.sin(n / SR * 6)), 12);
  const swaps = wobble.gains.filter((g) => g[0] !== g[1]).filter((g, i, a) => i && (g[0] > g[1]) !== (a[i - 1][0] > a[i - 1][1])).length;
  check('nor does it hop between them as their levels cross', swaps === 0, `${swaps} swaps`);
}

console.log('Changes during a show');
{
  // Two microphones, one a side, the right one quiet for ten seconds and then struck.
  const pause = run(band, (n) => (n > 6 * SR && n < 16 * SR ? 0 : later(n)), 16);
  check('a side quiet for ten seconds is still heard at its half when it comes back', Math.min(...pause.gains.map((g) => g[1])) === 0.5, show(pause.last));
  const one = run(band, none, 6);
  // Both inputs' own hiss, which is alike in level and would read as a second side come alive.
  const rest = run(noise('earsides-rest-l', db(-70)), noise('earsides-rest-r', db(-70)), 20, { balance: one.balance, from: 6 });
  check('a rest between songs holds what was found', same(rest.last, 1, 0.5), show(rest.last));
  const joined = run(band, later, 8, { balance: one.balance, from: 6 });
  check('the second cable plugged in: back to the mean', same(joined.last, 0.5, 0.5), show(joined.last));
  const at = joined.gains.findIndex((g) => same(g, 0.5, 0.5));
  check('within two seconds', at >= 0 && (at + 1) * SIDES_READ_S <= 2, `${((at + 1) * SIDES_READ_S).toFixed(2)} s`);
  const moved = run(none, band, 8, { balance: run(band, none, 6).balance, from: 6 });
  check('the cable moved to the other socket is followed', same(moved.last, 0.5, 1), show(moved.last));
}

/*
  The glide in the samples. The band on the left input alone, its gain moving
  as the audio node moves it (towards the rule's answer at SIDES_GLIDE_S), into
  the worklet's own reader; beside it the same band at full level all along,
  the mean the ear had when both cables were in. After the half second or so
  of the lean the two must hear the same kicks, and while it leans the rise
  must not be heard as a kick the band did not play. The control is the same
  rise made in one step, which the reader does take for hits when it lands in
  a held note: a detector that heard nothing would pass everything above.
*/
console.log('The lean is not heard as a hit');
{
  const kicksOf = (gainAt, src = band, seconds = 24) => {
    const reader = new EarHopReader(SR), block = new Float32Array(128), hits = [];
    for (let f = 0; f + 128 <= seconds * SR; f += 128) {
      for (let i = 0; i < 128; i++) block[i] = src(f + i) * gainAt(f + i);
      const m = reader.push([block], f);
      if (m) for (const k of Object.keys(m.reading.onsets)) if (m.reading.onsets[k].hit) hits.push({ k, t: m.t });
    }
    return hits;
  };
  /** The gain of the side with the sound on it, as setTargetAtTime plays the rule's answers. */
  const glide = (src, seconds, start = 0) => {
    const { gains } = run((n) => (n < start * SR ? 0 : src(n)), none, seconds);
    const out = new Float32Array(seconds * SR);
    const k = 1 - Math.exp(-1 / (SIDES_GLIDE_S * SR));
    let g = 0.5;
    for (let n = 0; n < out.length; n++) {
      const heard = Math.floor(n / SR / SIDES_READ_S) - 1;
      const want = heard < 0 ? 0.5 : gains[Math.min(heard, gains.length - 1)][0];
      g += (want - g) * k;
      out[n] = g;
    }
    return out;
  };
  const curve = glide(band, 24);
  const kicksIn = (hits) => hits.filter((h) => h.k === 'kick').map((h) => h.t);
  const full = kicksIn(kicksOf(() => 1)), leant = kicksIn(kicksOf((n) => curve[n]));
  const near = (a, list) => list.some((b) => Math.abs(a - b) < 0.03);
  const extra = leant.filter((t) => !near(t, full)), lost = full.filter((t) => !near(t, leant));
  check('the band has kicks to hear', full.length > 20, `${full.length} heard at full level of ${kicks.length} played`);
  check('on one input the same kicks are heard as at full level', extra.length === 0 && lost.length <= 1,
    `${leant.length} heard, ${extra.length} extra, ${lost.length} lost`);

  // A held chord, the hardest case: nothing in it moves, so whatever is heard after it starts is the gain.
  const chord = (n) => 0.12 * (Math.sin(n * 2 * Math.PI * 55 / SR) + Math.sin(n * 2 * Math.PI * 330 / SR) + Math.sin(n * 2 * Math.PI * 2200 / SR));
  const after = (hits) => hits.filter((h) => h.t > 2.05).length;
  // Held at the mean for 2 s, then leaning: the second cable pulled out of a held chord.
  const rise = glide(chord, 6);
  const leaning = after(kicksOf((n) => (n < 2 * SR ? 0.5 : rise[n - 2 * SR]), chord, 6));
  const stepped = kicksOf((n) => (n < 2 * SR ? 0.5 : 1), chord, 6).filter((h) => h.t > 1.98).length;
  check('control: the same rise in one step is heard as a hit', stepped > 0, `${stepped} hits`);
  check('leaning under a held chord is heard as none', leaning === 0, `${leaning} hits`);
  check('and gets there: within 0.3 dB of full level 2.5 s after the sound starts', curve[2.5 * SR] > db(-0.3), `gain ${curve[2.5 * SR].toFixed(3)}`);
}

console.log(failed ? `earsides: ${failed} check(s) failed` : 'earsides: all checks passed');
process.exit(failed ? 1 : 0);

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
 * be taken for a hit. The gains in that part are the ones `connectSides` itself
 * schedules, on a stand-in for the audio context that plays them as the Web
 * Audio specification says. That it is wired in front of both ears is
 * `npm run inputpick`, in a browser.
 */
import { SideBalance, ClipWatch, connectSides, CLIP_HOLD_S, SIDES_GLIDE_S, SIDES_READ_S } from '../src/lib/earSides.ts';
import { inputFacts, inputFactsWords } from '../src/hooks/useInputFacts.ts';
import { EarHopReader } from '../src/lib/earHopReader.ts';
import { renderBand } from './band.mjs';
import { setShowSeed, stream } from '../src/lib/rng.ts';

const SR = 48000, WINDOW = 4096;
// The band and the hisses are drawn from the show's seed, which is new every run: the same show each time here.
setShowSeed(1);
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

// Long enough that `later`, the same band 11 s on, never runs out inside a run.
const { pcm, kicks } = renderBand(36, SR);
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
  const dcLeft = run(() => 0.05, (n) => band(n) * 0.3, 8);
  check('as does one with a DC offset and no sound, on either side', same(dc.last, 1, 0.5) && same(dcLeft.last, 0.5, 1), `${show(dc.last)}; ${show(dcLeft.last)}`);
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
  The glide in the samples. The band on the left input alone goes through
  `connectSides` on a stand-in audio context: its meters read the band, and its
  gains follow what is written to them the way the specification says a gain
  does (`value =` and setValueAtTime at once, setTargetAtTime towards the
  target at its time constant). The gain that comes out is then put on the band
  and into the worklet's own reader; beside it the same band held at each end
  of the lean, the mean and the full level.

  The first form of this part moved a gain of its own and looked at kicks only,
  so the lean could have been made a step in `connectSides`, or been heard as
  snares, with every line green. Both were true of it: the detectors compare a
  band with its own recent past, and while the level climbs a note the band
  does play can also pass for a snare or a hat. That is a note struck, heard
  under one name more, and slower glides (2, 3, 4 and 6 s were tried) hear as
  many. What must never happen is a hit where nothing was struck, so every
  extra one, of any kind, has to land on an onset the ear hears without the
  lean. The control is the same rise in one step under a held note, which the
  reader does take for hits: a detector that heard nothing would pass it all.
*/
console.log('The lean is not heard as a hit');
{
  const ONSET_S = 0.03;
  const hitsOf = (gainAt, src = band, seconds = 24) => {
    const reader = new EarHopReader(SR), block = new Float32Array(128), hits = [];
    for (let f = 0; f + 128 <= seconds * SR; f += 128) {
      for (let i = 0; i < 128; i++) block[i] = src(f + i) * gainAt(f + i);
      const m = reader.push([block], f);
      if (m) for (const k of Object.keys(m.reading.onsets)) if (m.reading.onsets[k].hit) hits.push({ k, t: m.t });
    }
    return hits;
  };
  /**
   * `connectSides` listening to `src` on the left input alone, 60 frames a
   * second from `start` s in. Returns the left gain at every sample, and what
   * was asked of both gains.
   */
  const lean = (src, seconds, start = 0) => {
    const ctx = { currentTime: 0 }, asked = [], gains = [], meters = [];
    const node = (more) => ({ connect() {}, disconnect() {}, ...more });
    const param = (side) => {
      const p = { v: 1, target: 1, k: 1 };
      const set = (how, target, tau) => { asked.push({ side, how, target, tau, t: ctx.currentTime }); p.target = target; p.k = tau > 0 ? 1 - Math.exp(-1 / (tau * SR)) : 1; };
      p.api = {
        set value(v) { set('value', v, 0); p.v = v; },
        get value() { return p.v; },
        cancelScheduledValues() {},
        setValueAtTime(v) { set('setValueAtTime', v, 0); },
        setTargetAtTime(v, _at, tau) { set('setTargetAtTime', v, tau); },
      };
      return p;
    };
    ctx.createGain = () => { const p = param(gains.length); gains.push(p); return node({ gain: p.api }); };
    ctx.createChannelSplitter = () => node();
    ctx.createAnalyser = () => {
      const right = meters.length === 1;
      const m = node({ getFloatTimeDomainData(out) {
        const end = Math.round(ctx.currentTime * SR);
        for (let i = 0; i < out.length; i++) { const n = end - out.length + i; out[i] = right || n < start * SR ? 0 : src(n); }
      } });
      meters.push(m);
      return m;
    };
    const ear = connectSides(ctx, node());
    // The two gains the sides go through are the ones that were given a half to start from.
    const sides = [...new Set(asked.map((a) => a.side))];
    const FRAME = SR / 60, at = new Float32Array(seconds * SR), left = gains[sides[0]];
    for (let n = 0; n < at.length; n++) {
      if (n % FRAME === 0) { ctx.currentTime = n / SR; ear.listen(1 / 60); }
      left.v += (left.target - left.v) * left.k;
      at[n] = left.v;
    }
    return { at, asked, sides };
  };

  const { at: curve, asked, sides } = lean(band, 24);
  const start = asked.filter((a) => a.t === 0), moves = asked.filter((a) => a.t > 0);
  check('both sides start at a half', sides.length === 2 && start.length === 2 && start.every((a) => a.target === 0.5),
    start.map((a) => a.target).join(', '));
  check('the lean is asked for once, of the side with the sound, as a glide',
    moves.length === 1 && moves[0].side === sides[0] && moves[0].target === 1 && moves[0].how === 'setTargetAtTime' && moves[0].tau === SIDES_GLIDE_S,
    moves.slice(0, 3).map((a) => `${a.how} ${a.target} over ${a.tau} s at ${a.t.toFixed(2)} s`).join('; ') || 'never');
  check('and gets there: within 0.3 dB of full level 2.5 s after the sound starts', curve[2.5 * SR] > db(-0.3), `gain ${curve[2.5 * SR].toFixed(3)}`);

  const full = hitsOf(() => 1), mean = hitsOf(() => 0.5), leant = hitsOf((n) => curve[n]);
  const kick = (hits) => hits.filter((h) => h.k === 'kick');
  const hasKind = (h, list) => list.some((b) => b.k === h.k && Math.abs(h.t - b.t) < ONSET_S);
  const hasAny = (h, list) => list.some((b) => Math.abs(h.t - b.t) < ONSET_S);
  const lost = kick(full).filter((h) => !hasKind(h, leant)), more = kick(leant).filter((h) => !hasKind(h, full));
  check('the band has kicks to hear', kick(full).length > 20, `${kick(full).length} heard at full level of ${kicks.filter((k) => k.t < 24).length} played`);
  check('on one input the same kicks are heard as at full level', more.length === 0 && lost.length <= 1,
    `${kick(leant).length} heard, ${more.length} extra, ${lost.length} lost`);
  const extra = leant.filter((h) => !hasKind(h, full) && !hasKind(h, mean));
  const nowhere = extra.filter((h) => !hasAny(h, full) && !hasAny(h, mean));
  check('and no hit of any kind where nothing was struck', nowhere.length === 0,
    `${leant.length} hits against ${full.length}; ${extra.length} a second name for a note heard anyway`
    + `${extra.length ? ` (${extra.map((h) => `${h.k} ${h.t.toFixed(2)}`).join(', ')})` : ''}; ${nowhere.length} on nothing`
    + `${nowhere.length ? ` (${nowhere.map((h) => `${h.k} ${h.t.toFixed(2)}`).join(', ')})` : ''}`);

  // A held chord, the hardest case: nothing in it moves, so whatever is heard after it starts is the gain.
  const chord = (n) => 0.12 * (Math.sin(n * 2 * Math.PI * 55 / SR) + Math.sin(n * 2 * Math.PI * 330 / SR) + Math.sin(n * 2 * Math.PI * 2200 / SR));
  // Held at the mean for 2 s, then leaning: the second cable pulled out of a held chord.
  const rise = lean(chord, 6).at;
  const leaning = hitsOf((n) => (n < 2 * SR ? 0.5 : rise[n - 2 * SR]), chord, 6).filter((h) => h.t > 2.05).length;
  const stepped = hitsOf((n) => (n < 2 * SR ? 0.5 : 1), chord, 6).filter((h) => h.t > 1.98).length;
  check('control: the same rise in one step is heard as a hit', stepped > 0, `${stepped} hits`);
  check('leaning under a held chord is heard as none', leaning === 0, `${leaning} hits`);
}

console.log('Clipping, on either side as it arrives (PLAN 14g-1c)');
{
  const sine = (hz, peak) => (n) => peak * Math.sin(n * 2 * Math.PI * hz / SR);
  const flat = (f, ceiling = 1) => (n) => Math.max(-ceiling, Math.min(ceiling, f(n)));
  const window = (f) => Float32Array.from({ length: WINDOW }, (_, n) => f(n));
  const clips = (l, r = l) => { const w = new ClipWatch(); w.hear(window(l), window(r), SIDES_READ_S); return w.clipping; };
  const over = flat(sine(440, 2));
  check('a tone driven 6 dB over full scale is clipping', clips(over), 'peak 2.0 cut at 1.0');
  check('on the left alone and on the right alone too', clips(over, none) && clips(none, over));
  check('as is one cut at a 16-bit full scale', clips(flat(sine(440, 2), 32767 / 32768)));
  check('a tone just under full scale is not', !clips(sine(100, 0.99)) && !clips(sine(440, 0.99)), '-0.09 dBFS, at 100 and 440 Hz');
  // The whole band, turned up to 0.99 of full scale and read window after
  // window, not its first tenth of a second as it was made, which peaks at a
  // quarter and could not have come near the warning however it was written.
  let top = 0;
  for (const v of pcm) top = Math.max(top, Math.abs(v));
  const loud = new ClipWatch();
  let said = 0, windows = 0;
  for (let at = 0; at + WINDOW <= pcm.length; at += WINDOW, windows++) {
    const block = window((n) => pcm[at + n] * (0.99 / top));
    loud.hear(block, block, SIDES_READ_S);
    if (loud.clipping) said++;
  }
  check('nor is the band, all of it turned up to just under full scale', windows > 50 && said === 0,
    `${said} of ${windows} windows; its peak ${top.toFixed(3)} played at 0.99`);
  const spikes = (length) => (n) => (n % 500 < length ? 1 : 0.3);
  check('nor a single sample at full scale, or two', !clips(spikes(1)) && !clips(spikes(2)));
  check('three in a row are', clips(spikes(3)));
  check('nor full scale that swaps sign at every sample', !clips((n) => (n % 2 ? 1 : -1)));
  check('a flat bottom alone counts', clips((n) => Math.max(-1, sine(440, 2)(n) * 0.5 - 0.4)));

  // Two flat tops two seconds apart: the hold counts from the last one, and
  // against a literal 3 s, so changing the constant is a change to this line.
  const w = new ClipWatch(), bad = window(over), good = window(sine(440, 0.5));
  const quiet = (seconds) => { for (let t = 0; t < seconds - 1e-9; t += SIDES_READ_S) w.hear(good, good, SIDES_READ_S); };
  w.hear(bad, bad, SIDES_READ_S);
  quiet(2);
  const between = w.clipping;
  w.hear(bad, bad, SIDES_READ_S);
  let stood = 0;
  while (w.clipping && stood < 10) { w.hear(good, good, SIDES_READ_S); stood += SIDES_READ_S; }
  check('the warning stands its few seconds after the last flat top, then goes',
    between && Math.abs(stood - 3) < 2 * SIDES_READ_S && CLIP_HOLD_S === 3, `${stood.toFixed(2)} s after the second, against 3 s`);
}

console.log('The words for the input\'s rate and channels');
{
  const stream = (settings) => ({ getAudioTracks: () => [{ getSettings: () => settings }] });
  const said = (settings) => inputFactsWords(inputFacts(stream(settings), false));
  const a = said({ sampleRate: 48000, channelCount: 2 }), b = said({ sampleRate: 44100, channelCount: 1 });
  check('48 kHz, two channels', a === 'Input: 48 kHz, 2 channels', a);
  check('44.1 kHz, one', b === 'Input: 44.1 kHz, 1 channel (mono)', b);
  const c = said({ channelCount: 2 }), d = said({});
  check('what the browser leaves out is said to be missing, not made up', c === 'Input: rate not reported, 2 channels' && d === 'Input: rate and channels not reported', `${c}; ${d}`);
  check('and a stream with no audio track has no facts', inputFacts({ getAudioTracks: () => [] }, false) === null);
}

console.log(failed ? `earsides: ${failed} check(s) failed` : 'earsides: all checks passed');
process.exit(failed ? 1 : 0);

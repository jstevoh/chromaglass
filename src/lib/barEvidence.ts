/**
 * What the bar grid weighs a song's bars by: three beats or four, which beat
 * is the one, and where in the bar the low end lands heaviest.
 *
 * ## What was asked, and what was wrong
 *
 * The owner asked whether the plate's moves fall on the beats that matter in
 * the music being played: other time signatures, and styles whose weight is
 * not on the one ("reggae"). They did not. The grid folded every song by
 * four, and the accent pressed hardest on the one in all of them. Measured on
 * a thousand half-minute recordings of ten styles whose bars people have
 * marked, and 350 takes of drummers playing to no fixed tempo: of the beats
 * whose tempo the grid had right, on songs in four it named the one rightly
 * for 15 %, wrongly for 12 %, and said nothing for the rest; on songs in three
 * it was never sure of anything. And on a reggae song whose low end lands on
 * three, under half of the full presses fell where the low end does.
 * With what is below: 33 % and 3 % in four, 27 % and 1 % in three. And of the
 * full presses in the 153 songs in four whose low end plainly lands somewhere
 * other than the one, 90 % fall where it does, from 50 % (82 %, from 43 %, in
 * the 31 of those that are reggae), with nearly three times as many of them.
 *
 * ## Three beats or four (`BeatEar`)
 *
 * A song says how long its bar is by repeating itself. Each beat is written
 * down as when, in its four quarters, the kick, the snare, the hats, the bass
 * and the low middle struck (twenty numbers), and each new beat is compared
 * with the twelve before it. In a song in three the beats three, six and nine
 * back are the most like it; in four, those two, four, eight and ten back.
 * The difference between those two averages tells them apart on 99 pairs of
 * songs in a hundred, and needs no idea of which beat is the one. Four is
 * assumed until three is heard, and four is what most songs are, so the mark
 * is set high: of 933 songs in four, four were called three. A song in six
 * counted in eighths reads as three with every other bar's one a little
 * stronger, which it is; counted in its two slow beats it reads as four. Five
 * and seven are not listened for, and stay unsure.
 *
 * ## The one (`BarFold`)
 *
 * The evidence, beat by beat, is the grid's (barGrid.ts, "The one"), with one
 * thing added that turned out to matter most: the *notes* change at the bar
 * line. The harmony was read from how loud four broad bands are, which a new
 * chord on the same instrument hardly moves. How much each of the twelve
 * notes sounds does move. On the recordings, the evidence over a whole clip
 * put the one on the right beat of four in 47 % of songs before and in 73 %
 * with the notes; of three, 39 % and 88 %. The weights (`barGrid.ts`) were
 * chosen by hand and round, on the flat of that measurement: each can be
 * halved or doubled for about three songs in a hundred.
 *
 * ## Where the weight falls (`BeatEar.heft4`, `heft3`)
 *
 * Styles have names and the plate does not need them. In a one-drop the kick
 * leaves the one empty and lands on three; under a tumbao the bass lands on
 * the "and" of two; a funk drummer leans on the "and" of three. What they
 * share is that the low end rises more at one place in the bar than at the
 * others, and that can be measured: how far the kick's band rises, as an
 * amplitude, in the first quarter of each beat and around its "and" (late
 * enough to take in a shuffle's). Telling the styles apart from the sound was
 * tried first, by which beats carry a kick and which a snare, and could not be
 * done: of 99 reggae recordings two looked like the textbook's one-drop, and
 * the rest were spread over every other pattern. The heft is another matter:
 * over the two halves of one song its eight numbers agree at a correlation of
 * 0.92 or better in every style. So the weight is where this song puts it,
 * whatever it is called, and a song nobody has a name for is served as well.
 *
 * A song whose low end is level (four on the floor; rock's one and three)
 * has no heaviest place, and the accent stays the grid's: the one.
 *
 * `npm run barweight` holds all three on made songs whose bars are known.
 */
import type { AudioReading } from './audioFeatures.ts';
import type { BarRecount } from './barRecount.ts';
import { OffbeatEar } from './offbeat.ts';

/** `i` in 0..m-1, for any whole `i`. */
export const mod = (i: number, m: number): number => ((i % m) + m) % m;

/**
 * Evidence folded over a bar of `places`: each place's fading sum, and for
 * each pair of places the fading sum of the later one's evidence less the
 * earlier's, of its square, and how many. Kept as pairs so that what
 * neighbours share cancels (barGrid.ts, "The one"). `decay` is per addition.
 */
export class BarFold {
  readonly places: number;
  private readonly decay: number;
  private readonly sum: Float64Array;
  private readonly pairSum: Float64Array;
  private readonly pairSquares: Float64Array;
  private readonly pairs: Float64Array;
  private readonly recentAt: Float64Array;
  private readonly recentX: Float64Array;
  private recentHead = 0;
  private recentCount = 0;

  constructor(places: number, decay: number) {
    this.places = places;
    this.decay = decay;
    this.sum = new Float64Array(places);
    this.pairSum = new Float64Array(places * places);
    this.pairSquares = new Float64Array(places * places);
    this.pairs = new Float64Array(places * places);
    this.recentAt = new Float64Array(places - 1);
    this.recentX = new Float64Array(places - 1);
  }

  /** Becomes a copy of another fold of as many places. */
  take(from: BarFold): void {
    this.sum.set(from.sum);
    this.pairSum.set(from.pairSum);
    this.pairSquares.set(from.pairSquares);
    this.pairs.set(from.pairs);
    this.recentAt.set(from.recentAt);
    this.recentX.set(from.recentX);
    this.recentHead = from.recentHead;
    this.recentCount = from.recentCount;
  }

  forget(): void {
    this.sum.fill(0);
    this.pairSum.fill(0);
    this.pairSquares.fill(0);
    this.pairs.fill(0);
    this.recentHead = 0;
    this.recentCount = 0;
  }

  /** The evidence `x` of the moment numbered `at`. */
  add(at: number, x: number): void {
    const m = this.places, keep = m - 1, d = this.decay, p = mod(at, m);
    for (let q = 0; q < m; q++) this.sum[q] *= d;
    for (let i = 0; i < m * m; i++) { this.pairSum[i] *= d; this.pairSquares[i] *= d; this.pairs[i] *= d; }
    this.sum[p] += x;
    for (let r = 0; r < this.recentCount; r++) {
      const i = (this.recentHead + r) % keep;
      if (at - this.recentAt[i] > keep) continue;
      const q = mod(this.recentAt[i], m), dx = x - this.recentX[i];
      const pq = p * m + q, qp = q * m + p;
      this.pairSum[pq] += dx; this.pairSquares[pq] += dx * dx; this.pairs[pq] += 1;
      this.pairSum[qp] -= dx; this.pairSquares[qp] += dx * dx; this.pairs[qp] += 1;
    }
    const slot = this.recentCount === keep ? this.recentHead : (this.recentHead + this.recentCount) % keep;
    this.recentAt[slot] = at;
    this.recentX[slot] = x;
    if (this.recentCount === keep) this.recentHead = (this.recentHead + 1) % keep; else this.recentCount++;
  }

  /** The place with the most evidence. */
  best(): number {
    let b = 0;
    for (let q = 1; q < this.places; q++) if (this.sum[q] > this.sum[b]) b = q;
    return b;
  }

  /** How far place `p` stands over place `q`: the paired t. */
  over(p: number, q: number): number {
    const i = p * this.places + q, n = this.pairs[i];
    if (!(n > 2)) return 0;
    const mean = this.pairSum[i] / n;
    const spread = Math.sqrt(Math.max(1e-12, this.pairSquares[i] / n - mean * mean));
    return mean / (spread / Math.sqrt(n));
  }

  /** The least it stands over any of the others. */
  stands(p: number): number {
    let t = Infinity;
    for (let q = 0; q < this.places; q++) if (q !== p) t = Math.min(t, this.over(p, q));
    return t;
  }

  /** Of a fold of eight, the two places half a bar apart that hold the most. */
  bestPair(): number {
    let p = 0;
    for (let q = 1; q < 4; q++) if (this.sum[q] + this.sum[q + 4] > this.sum[p] + this.sum[p + 4]) p = q;
    return p;
  }

  /** That pair, where both of it stand over the other six by `sure` and outweigh them by `heavier`, or -1. */
  pair(sure: number, heavier: number): number {
    const p = this.bestPair();
    for (let a = p; a < 8; a += 4) for (let q = 0; q < 8; q++) {
      if (q % 4 !== p && !(this.over(a, q) >= sure && this.lighter(q, a) >= heavier)) return -1;
    }
    return p;
  }

  /** How much less place `q` has than place `p`, as a share of p's own. */
  lighter(q: number, p: number): number {
    const i = p * this.places + q, n = this.pairs[i];
    // Each pair of places meets twice a bar, once as each arrives, and p's own
    // sum has it once.
    return n > 0 && this.sum[p] > 0 ? this.pairSum[i] / (2 * this.sum[p]) : 0;
  }

  /** The fading evidence sum collected at place `p`. */
  sumAt(p: number): number { return this.sum[p]; }
}

/*
  The numbers.

  STRUCK: the bands whose strikes a beat is written down by (reading.db: kick,
  snare, hats, band2 the bass at 85 to 180 Hz, band4 the low middle at 380 to
  800), in QUARTERS of the
  beat. LAGS 14: far enough back for two bars of seven as well as three of
  four and four of three (groove.ts reads lags 5, 7, 10 and 14). METRE_LAGS
  stays 12 so three-or-four starts deciding on the exact same beat it always
  did, and lags 1 to 12 hold the exact same numbers as before.

  LIKE_DECAY 0.985 a beat: the likeness's half-life is about 46 beats, a verse.
  THREE_ON 0.08, THREE_OFF 0: the likeness at three, six and nine over that at
  two, four, eight and ten, to call it three and to give that up. At 0.12 the
  recordings in three had their one named for 26 % of beats, at 0.08 for 31 %,
  and no more of those in four were taken for three (under one in 200 either
  way). LIKE_LEAST 4: how many pairs twelve apart must have been compared.

  HEFT_DECAY 0.9965 a half beat, which is 0.993 a beat, the evidence's own.
  HEFT_TOP: one strike counts for no more than eight times the usual, so a
  dropped microphone does not set the bar.

  The windows, as shares of a beat: a beat's own strike from 30 ms before it to
  a quarter after; the "and" from 0.44 to 0.77, which holds a straight one
  (0.5) and a shuffle's (0.67) and stops short of the last quarter, where a
  pickup to the next beat falls.
*/
const STRUCK = [1, 2, 3, 10, 12];
const QUARTERS = 4;
const DIMS = QUARTERS * STRUCK.length;
const METRE_LAGS = 12;
const LAGS = 14;
const LIKE_DECAY = 0.985;
const LIKE_LEAST = 4;
const THREE_ON = 0.08, THREE_OFF = 0;
export const HEFT_DECAY = 0.9965, HEFT_TOP = 8;
const KICK = 1;
const NOTES = 12;
/** The middle of the band, where an off-beat's chord or snare is heard (offbeat.ts): 800 Hz to 3.6 kHz. */
const MIDDLE = [13, 14];
const LOW_AT = 1, STRIKES_AT = 2, NOTES_AT = STRIKES_AT + STRUCK.length, MIDDLE_AT = NOTES_AT + NOTES, STRIDE = MIDDLE_AT + 1;

/** A reading's amplitude in the middle of the band. */
export const middleOf = (db: ArrayLike<number>): number => 10 ** (db[MIDDLE[0]] / 20) + 10 ** (db[MIDDLE[1]] / 20);

export class BeatEar {
  /** Beats in the bar: 4 until 3 is heard. */
  metre: 3 | 4 = 4;
  /** The low end's rise at each half beat, folded over a bar of four and over one of three. */
  readonly heft4 = new BarFold(8, HEFT_DECAY);
  readonly heft3 = new BarFold(6, HEFT_DECAY);
  private heftMean = 0;
  /** The last beat weighed, for the recount (barRecount.ts): the low end's rise on it and on its "and", and the middle's. */
  readonly told = new Float64Array(4);
  /** Where the song answers its own weight (offbeat.ts), told each half beat as the heft is. */
  readonly offbeat = new OffbeatEar();

  // The recent frames, STRIDE numbers each: the time, the kick band's
  // amplitude, how far each struck band rose, and the twelve notes.
  private frames = new Float64Array(256 * STRIDE);
  private cap = 256;
  private head = 0;
  private count = 0;
  private readonly was = new Float64Array(STRUCK.length).fill(Infinity);

  // Each beat of the grid's window: its notes, at unit length.
  private notes = new Float64Array(64 * NOTES);

  // The last LAGS + 1 beats as struck, by number; each dimension's fading
  // mean and square; and the fading likeness at each lag.
  private readonly struck = new Float64Array((LAGS + 1) * DIMS);
  private readonly struckAt = new Float64Array(LAGS + 1).fill(-Infinity);
  private readonly dimSum = new Float64Array(DIMS);
  private readonly dimSquares = new Float64Array(DIMS);
  private dimCount = 0;
  private readonly like = new Float64Array(LAGS + 1);
  private readonly likes = new Float64Array(LAGS + 1);

  reset(): void {
    this.head = 0;
    this.count = 0;
    this.was.fill(Infinity);
    this.forget();
    this.offbeat.reset();
  }

  /** A new grid: what was heard on the old one's beats is let go. */
  forget(): void {
    this.metre = 4;
    this.heft4.forget();
    this.heft3.forget();
    this.heftMean = 0;
    this.offbeat.forget();
    this.struckAt.fill(-Infinity);
    this.dimSum.fill(0);
    this.dimSquares.fill(0);
    this.dimCount = 0;
    this.like.fill(0);
    this.likes.fill(0);
  }

  /**
   * Whether the song goes round in bars of `beats` (four, or three) and in none
   * of five or seven: its beats are like those one, two and three such bars
   * back, more than those one and two odd bars back. A bar of seven counted in
   * fours is out by one at each of its bar lines, which is what a skipped beat
   * looks like (barRecount.ts).
   */
  goesRoundIn(beats: number): boolean {
    let own = 0, bars = 0;
    for (let lag = beats; lag <= METRE_LAGS; lag += beats) { own += this.likeAt(lag); bars++; }
    own /= bars;
    return own > Math.max(0, (this.likeAt(5) + this.likeAt(10)) / 2, (this.likeAt(7) + this.likeAt(14)) / 2);
  }

  /**
   * The count moved by some beats (barRecount.ts): the beats kept to compare the
   * next ones with go by the old numbers, and would be taken for ones another
   * distance back. They are let go; what was learned of how alike beats are stays.
   */
  renumber(): void { this.struckAt.fill(-Infinity); }

  /** The count was wrong (barRecount.ts): what the last bars alone say, in place of all that was heard. */
  retell(r: BarRecount): void {
    this.heft4.take(r.last.heft4);
    this.heft3.take(r.last.heft3);
    this.offbeat.forget();
    r.tellOffbeat(this.offbeat);
  }

  /** One frame; those older than `keep` seconds are let go. */
  push(time: number, reading: AudioReading, keep: number): void {
    if (this.count === this.cap) this.grow();
    const f = this.frames, o = this.at(this.count), db = reading.db, notes = reading.chroma;
    f[o] = time;
    f[o + LOW_AT] = 10 ** (db[KICK] / 20);
    for (let b = 0; b < STRUCK.length; b++) {
      const v = db[STRUCK[b]];
      f[o + STRIKES_AT + b] = v > this.was[b] ? v - this.was[b] : 0;
      this.was[b] = v;
    }
    for (let k = 0; k < NOTES; k++) f[o + NOTES_AT + k] = notes ? notes[k] : 0;
    f[o + MIDDLE_AT] = middleOf(db);
    this.count++;
    while (this.count > 0 && time - f[this.head * STRIDE] > keep) { this.head = (this.head + 1) % this.cap; this.count--; }
  }

  private grow(): void {
    const next = new Float64Array(2 * this.cap * STRIDE);
    for (let i = 0; i < this.count; i++) {
      const o = this.at(i);
      for (let k = 0; k < STRIDE; k++) next[i * STRIDE + k] = this.frames[o + k];
    }
    this.frames = next;
    this.cap *= 2;
    this.head = 0;
  }

  private at(i: number): number { return ((this.head + i) % this.cap) * STRIDE; }

  /** The first frame at `t` or after. */
  private seek(t: number): number {
    let a = 0, b = this.count;
    while (a < b) {
      const m = (a + b) >> 1;
      if (this.frames[this.at(m)] < t) a = m + 1; else b = m;
    }
    return a;
  }

  /** The notes sounding through the window's beat `j`, from just after its strike to the next. */
  readNotes(j: number, beatAt: number, period: number): void {
    if ((j + 1) * NOTES > this.notes.length) {
      const next = new Float64Array(2 * this.notes.length);
      next.set(this.notes);
      this.notes = next;
    }
    const n = this.notes, f = this.frames, to = j * NOTES;
    for (let k = 0; k < NOTES; k++) n[to + k] = 0;
    for (let i = this.seek(beatAt + 0.04); i < this.count; i++) {
      const o = this.at(i);
      if (f[o] >= beatAt + period) break;
      for (let k = 0; k < NOTES; k++) n[to + k] += f[o + NOTES_AT + k];
    }
    let length = 0;
    for (let k = 0; k < NOTES; k++) length += n[to + k] ** 2;
    length = Math.sqrt(length) || 1;
    for (let k = 0; k < NOTES; k++) n[to + k] /= length;
  }

  /** How far the notes of the `beats` beats from `j` on are from those of as many before it. */
  notesChange(j: number, beats: number): number {
    let sum = 0;
    for (let k = 0; k < NOTES; k++) {
      let d = 0;
      for (let u = 1; u <= beats; u++) d += this.notes[(j + u - 1) * NOTES + k] - this.notes[(j - u) * NOTES + k];
      sum += Math.abs(d / beats);
    }
    return sum;
  }

  /**
   * One whole beat, once: the beat numbered `at`, which fell at `beatAt`.
   * `kicked` is whether there was a kick within two beats of it: a breakdown's
   * pad holds the heft still, as it does the evidence of the one.
   */
  beat(at: number, beatAt: number, period: number, kicked: boolean): void {
    this.compare(at, beatAt, period);
    if (!kicked) return;
    this.weigh(2 * at, beatAt - 0.03, beatAt + 0.25 * period);
    this.weigh(2 * at + 1, beatAt + 0.44 * period, beatAt + 0.77 * period);
  }

  private compare(at: number, beatAt: number, period: number): void {
    const f = this.frames, s = this.struck, row = mod(at, LAGS + 1), to = row * DIMS;
    for (let d = 0; d < DIMS; d++) s[to + d] = 0;
    // The quarters are centred on where they fall: a strike an instant before
    // the beat is the beat's, not the last quarter's of the one before.
    const from = beatAt - period / 24;
    for (let i = this.seek(from); i < this.count; i++) {
      const o = this.at(i), share = (f[o] - from) / period;
      if (share >= 1) break;
      const q = Math.min(QUARTERS - 1, Math.floor(share * QUARTERS));
      for (let b = 0; b < STRUCK.length; b++) s[to + b * QUARTERS + q] += f[o + STRIKES_AT + b];
    }
    this.dimCount = this.dimCount * LIKE_DECAY + 1;
    for (let d = 0; d < DIMS; d++) {
      const x = Math.log1p(s[to + d]);
      s[to + d] = x;
      this.dimSum[d] = this.dimSum[d] * LIKE_DECAY + x;
      this.dimSquares[d] = this.dimSquares[d] * LIKE_DECAY + x * x;
    }
    this.struckAt[row] = at;
    for (let lag = 1; lag <= LAGS; lag++) {
      const other = mod(at - lag, LAGS + 1);
      if (this.struckAt[other] !== at - lag) continue;
      let sum = 0;
      for (let d = 0; d < DIMS; d++) {
        const mean = this.dimSum[d] / this.dimCount;
        const spread = this.dimSquares[d] / this.dimCount - mean * mean;
        sum += ((s[to + d] - mean) * (s[other * DIMS + d] - mean)) / Math.max(spread, 0.01);
      }
      this.like[lag] = this.like[lag] * LIKE_DECAY + sum / DIMS;
      this.likes[lag] = this.likes[lag] * LIKE_DECAY + 1;
    }
    if (this.likes[METRE_LAGS] < LIKE_LEAST) return;
    const three = (this.likeAt(3) + this.likeAt(6) + this.likeAt(9)) / 3
      - (this.likeAt(2) + this.likeAt(4) + this.likeAt(8) + this.likeAt(10)) / 4;
    this.metre = three > (this.metre === 3 ? THREE_OFF : THREE_ON) ? 3 : 4;
  }

  /** How like each beat is to the one `lag` beats earlier (1 to 14), faded across the song. */
  likeAt(lag: number): number { return lag >= 1 && lag <= LAGS && this.likes[lag] > 0 ? this.like[lag] / this.likes[lag] : 0; }

  /** The fading count of beat pairs behind `likeAt(lag)` (0 until two beats that far apart are compared). */
  likeCount(lag: number): number { return lag >= 1 && lag <= LAGS ? this.likes[lag] : 0; }

  /** How far one of a frame's amplitudes rises between two moments, over how low it stood at the first. */
  private rise(what: number, from: number, to: number): number {
    const f = this.frames;
    let low = Infinity, rise = 0;
    for (let i = this.seek(from - 0.05); i < this.count; i++) {
      const o = this.at(i);
      if (f[o] > to) break;
      if (f[o] < from + 0.02) low = Math.min(low, f[o + what]);
      if (f[o] >= from) rise = Math.max(rise, f[o + what] - low);
    }
    return rise;
  }

  /** The low end's rise between two moments, folded as half beat `half`; and the middle's, for the off-beat. */
  private weigh(half: number, from: number, to: number): void {
    const rise = this.rise(LOW_AT, from, to);
    // Against the usual rise, so a louder chorus does not outvote the verse.
    this.heftMean = this.heftMean > 0 ? 0.98 * this.heftMean + 0.02 * rise : rise;
    const x = this.heftMean > 0 ? Math.min(HEFT_TOP, rise / this.heftMean) : 0;
    this.heft4.add(half, x);
    this.heft3.add(half, x);
    const mid = this.rise(MIDDLE_AT, from, to);
    this.offbeat.learn(half, mid);
    this.told[half & 1] = x;
    this.told[2 + (half & 1)] = mid;
  }
}

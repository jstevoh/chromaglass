/**
 * Where the beats fall, and which of them is the one.
 *
 * PLAN §10 step 3 asks for the accents a projectionist plays: a squeeze on
 * the downbeat, not on every kick. That needs the one, and nothing in the
 * show knew it. The beat clock (`beatClock.ts`) runs ahead of the microphone
 * on the kick and knows nothing of bars; sound learn's "Every bar" used to
 * fire on every fourth beat counted from whenever the clock happened to lock,
 * which is the one a quarter of the time, and now follows `place` here while
 * it is known (PLAN 57-35). So this listens for the bar on its own.
 *
 * ## The beats: tempo and phase from the last eight seconds
 *
 * Every frame gives an onset strength: how far each of the analyser's
 * thirteen levels rose since the last frame, in decibels, summed (a rise
 * anywhere in the spectrum, the usual measure). Four times a second the last
 * BEAT_WINDOW seconds of it, spread into bins at GRID_HZ, are autocorrelated
 * over the lags for 70 to 180 bpm, weighted toward 120 (a log-normal an
 * octave and a bit wide, so a tempo and its double are told apart the way a
 * listener would), and the best lag refined between bins. The phase is the
 * offset whose comb of beats back through the window collects the most onset
 * strength, the recent beats counting most.
 *
 * A lag is scored by how well the onsets repeat at it, at twice it and at
 * four times it, and not at it alone, as it first was. A pattern of threes
 * against the beat (a kick on the one and the "and" of two; a dotted hat)
 * repeats as strongly at three quarters or one and a half of the beat as at
 * the beat itself, and by one lag alone that was the tempo named for a third
 * of the time on 350 takes of drummers playing by hand. But two beats and four
 * beats on the music repeats again, and two and four of those do not land on
 * anything. Measured: the wrong tempo that is no octave of the right one, 38
 * to 15 % of those takes' time and 21 to 14 % of a thousand recordings'; the
 * right one 38 to 51 % and 51 to 56 %. And the tempo being counted is kept
 * while it scores KEEP_TEMPO of the best, because a groove whose two
 * readings are close swapped them as the window's edge passed each kick, and
 * the bar is forgotten at every swap: a funk beat at 104 bpm was heard at 70
 * on every other beat, and its one was known half the time.
 *
 * How sure it is of the beat is how well the onsets repeat at the beat, or at
 * the three lags together where that is more. A salsa bass skips most beats,
 * so its onsets hardly repeat from one beat to the next and repeat to the hair
 * from one bar to the next: by the beat alone it stood under
 * MIN_BEAT_CONFIDENCE in the whole song, with every beat named right, and
 * nothing was read of its bar. With the three together its one is known on 98
 * % of estimates, and the drummers' on 29 % of all their beats, from 26.
 *
 * Not the beat clock, which was tried first and measured: on
 * `npm run downbeat`'s songs, fed the kick onsets, it was locked on the beat
 * for about a third of the groove (four on the floor at 128 bpm: 59 of 96
 * beats locked, 12 of those off the beat). A bass line on the root under a
 * kick keeps the kick region from ever falling back under the clock's onset
 * threshold. The comb over eight seconds names a real beat within 70 ms on
 * every tick of every groove of the eight songs, once its lag is refined
 * between bins (whole bins at 60 Hz put 96 bpm at 94.7 and the phase slid a
 * tenth of a second across the window) and each frame's onset is spread over
 * the bins it stands for and smoothed across a frame at 30 fps. At 30 fps, a
 * frame to every third bin, the comb found 91 % of beats, the rest half a
 * beat out on the rock song's eighth-note hats; spread over its bins, 94 %;
 * smoothed as well, every one, and at 60 fps the beats it names moved 8 ms
 * nearer the truth.
 *
 * ## The one: evidence, beat by beat, kept across the song
 *
 * Each beat of the last BAR_WINDOW seconds is read for four things:
 *
 *   - **the notes change** (NOTES1_W, NOTES2_W): how loud each of the twelve
 *     notes sounds in this beat against the last, and in these two beats
 *     against the two before. A chord and its bass note change on the bar
 *     line more than anywhere else. The strongest single thing there is, on
 *     recordings (barEvidence.ts, "The one");
 *   - **the harmony moves** (HARMONY_W): the same in the four bands from 40
 *     to 800 Hz, two beats against two, each band's median over its beat so a
 *     drum's transient does not count. Across two beats a fill's toms on
 *     three and four (which are in those bands) weigh half what they did
 *     across one;
 *   - **the backbeat is not the one** (SNARE_W, against): a snare on two and
 *     four;
 *   - **the kick is on it** (KICK_W): the loudest kick of the beat's first
 *     quarter.
 *
 * Each standardised against the window's own, with a floor under the notes',
 * the snare's and the kick's spread so a song with none does not have its
 * noise blown up into evidence; and a beat where the kick comes back after two
 * beats without it (the end of a fill, or of a break) is given FILL_W more,
 * because a drummer's fill lands on the one. Unless a bar before it was the
 * same: a one-drop's kick, on three alone, comes back after two beats without
 * it in every bar, and by the rule as it first stood every three was a fill's
 * end and was taken for the one. A break is a thing the bar before did not do.
 *
 * The first version scored the four places in the bar afresh over each
 * sixteen seconds, and its pick was right 97 to 100 % of the time on these
 * songs. But how sure it was could not be told: a loop of kicks on one chord
 * scored as confidently as a rock song, because a sixteen-second window of
 * noise, standardised, always has a winner. So the beats are numbered (the
 * latest is the last estimate's latest, moved on by whole beats) and each
 * beat's evidence is kept, once, against its number modulo four, and modulo
 * three beside it (`BeatEar.metre` says which of the two is read), fading by
 * DECAY a beat. Kept as pairs: each beat against each of the three before it,
 * so what neighbouring beats share (a louder chorus, a fill's snare run, the
 * chord) cancels, which is what let the rock songs' one stand out (its
 * paired t reached 3 in a verse where the unpaired one stayed under 2). And
 * kept only where there is a kick within two beats: a breakdown's pad and
 * hats, and a build's snare roll, hold the evidence still rather than
 * wash it out. (Within one beat, at first, which left a one-drop's one unread
 * for the whole song: its only kick is two beats away.)
 *
 * The place with the most evidence is the one once it stands over each of
 * the other three by BAR_SURE_ON in the paired t (and stays so until it falls
 * under BAR_SURE_OFF), a mark set over what a bar-less loop reaches by
 * chance. Where it does not, but the two places two beats apart
 * stand over the other two (the backbeat is heard, the one is not yet told
 * from three), the grid is sure of the half bar only: the strong beats and
 * the weak. On four on the floor with a chord a bar, the one is told from
 * three by the chord alone, faintly, and the half bar is what is known for
 * the first bars of each section (on the slowest song, at 90 bpm, for half
 * of each sixteen-bar section).
 *
 * A grid that moves off its numbering (a fifth of a beat, or its tempo by
 * 4 %) for SLIP_HOLD seconds is a new one, and everything heard is
 * forgotten; for less, it is unsure while it lasts and picks up where it
 * was (a build's thirty-second roll can pull the tempo to its double for a
 * second or two).
 *
 * ## Where the weight falls (PLAN 57-33)
 *
 * The one is where the count starts, not always where the music lands: a
 * one-drop's kick is on three, a tumbao's bass on the "and" of two. So the
 * accent does not go by the one but by the place where this song's low end
 * comes down hardest, wherever that is heard to be somewhere else
 * (`weighAt`; how it is heard, and what was measured, is in barEvidence.ts).
 * A song whose low end is level, or not yet told, is weighed from the one.
 *
 * ## What it does not know
 *
 * Bars of five or seven; a song whose chord changes land between bar lines.
 * On a thousand recordings whose bars people have marked it does not name the
 * one for two thirds of the beats whose tempo it has right, and the accent
 * then goes by the weight, the half bar, or not at all.
 *
 * Pure: readings and their times in, the grid out. `npm run downbeat` feeds
 * it the songs of `scripts/arrangement.mjs`, whose bars are known to the
 * sample, and `npm run barweight` the styles of `scripts/rhythmstyles.mjs`.
 */
import type { AudioReading } from './audioFeatures.ts';
import type { TempoReading } from './tempo.ts';
import { BarFold, BeatEar, HEFT_DECAY, middleOf, mod } from './barEvidence.ts';
import { BarRecount } from './barRecount.ts';
import type { Offbeat } from './offbeat.ts';

export interface BarNow {
  /** Seconds a beat, 0 while there is no tempo. */
  period: number;
  /** When the latest beat fell, on the readings' clock, seconds; null while there is none. */
  beatAt: number | null;
  /** That beat's place in the bar: 0 is the one. Null while unsure. */
  place: number | null;
  /**
   * Whether that beat is a strong one (the one or three: 0) or a weak one
   * (two or four: 1). Known sooner than `place`; null while unsure.
   */
  half: number | null;
  /** 0..1: how sure of the beat (how well the onsets repeat at the beat, two and four of them, against their spread). */
  beatConfidence: number;
  /** Beats in the bar: 3, or 4, which it is until three is heard (barEvidence.ts). */
  beats: number;
  /**
   * Where in the bar the low end lands heaviest, in half beats from the one
   * (0 the one, 4 three, 3 the "and" of two); null where it is level, or the
   * one is not known.
   */
  heavy: number | null;
  /**
   * Whether the accent goes by the weight now (`weighAt`): true as well where
   * the heaviest place is heard before the one is, when `heavy` has no one to
   * be counted from.
   */
  weighed: boolean;
  /** 0..1: how far the one stands over the next best place, as a share of twice the sure mark. */
  barConfidence: number;
}

/** `placeAt`'s answer for a moment the grid is sure of that falls between beats. */
export const OFF_THE_BEAT = -1;
/** `placeAt`'s answer for the one or three, where the grid knows only the half bar. */
export const STRONG_BEAT = -2;
/** `placeAt`'s answer for two or four, where the grid knows only the half bar. */
export const WEAK_BEAT = -3;

/*
  The numbers.

  GRID_HZ: onset strength is binned at 100 a second, whatever the frame rate
  (a render reads at 30, a ProMotion display at 120), so the lags are the
  same length in time for all of them. SMOOTH 4 bins: 40 ms either side,
  about a frame at 30 fps.

  BEAT_WINDOW 8 s: sixteen beats at 120, enough for the comb to settle and
  short enough to follow a tempo change within a phrase. BAR_WINDOW 16 s:
  the beats read for the bar, and the spread each feature is standardised
  against; the evidence itself is kept across the song.

  PREFER_BPM / PREFER_OCTAVES: the log-normal the tempo is weighted by.
  KEEP_TEMPO 0.85: the share of the best score the tempo being counted may
  fall to and still be kept.

  HARMONY_W, NOTES1_W, NOTES2_W, SNARE_W, KICK_W, FILL_W: see "The one"
  above. The backbeat stood at twice the harmony while the harmony was all
  there was to hear a chord by. With the notes read as well it is worth no
  more than the kick. The notes across two beats at twice the rest is the flat
  top of a sweep over the recordings (barEvidence.ts). SNARE_FLOOR, KICK_FLOOR,
  NOTES_FLOOR: the least spread each is standardised by, in its own units: on
  a pad with a hat on each beat the snare's spread was 0.03 and the kick's
  0.7 dB, against 0.17 and 4.3 in a rock verse.

  KERNEL 2: beats either side for the harmony's change.

  DECAY 0.993 a beat: the evidence's half-life is about 100 beats, a verse
  and a chorus. With a sure mark of 2, at 0.985 (half-life 46) the
  four-on-the-floor songs were sure of the one on their eight-bar sections
  33 to 67 % of the time, at 0.993 33 to 89 %; longer still gained little
  and cost a slower change of mind.

  BAR_SURE_ON 2.2, BAR_SURE_OFF 1.5: the paired t. Three loops of kicks,
  hats and a bass on one chord (118, 126 and 132 bpm), where no one could say
  which beat is the one, reach 1.02, 1.51 and 1.65 at their worst over 48
  bars each, and the half bar's t 0.9 at most; a pulse with no kick, 0. The
  mark was 2.6 at first, set over 2.3 on the loops and blamed on a detuned
  pad's slow beating. It was not the pad: the loops' bass played its octave
  on the "and" of four, a pickup into every one, which is a bar line. Under
  a mark of 1 the loop at 126 with its pickup was sure on 91 ticks of 216,
  every one at the same place, and its t reached 2.62 (2.31 before the lag
  and the bins were mended, below), against 1.51 with the pickup gone
  (`arrangement.mjs`). So the mark came down, measured on the way
  (`npm run downbeat`: the one known at its kick, of 230 ones on eight
  songs; no other kick taken for it at any mark, no loop ever sure): 2.6,
  67 %; 2.4, 74 %; 2.2, 78 %; 2.0, 81 %, but at 2.0 the same song 20 dB
  down was placed alike on only 93 % of its kicks, a grid on a knife's edge.
  2.2 stands a third over the worst loop. The songs' one reaches 3 to 5, the
  half bar's t 4 to 12. An accent on the wrong beat is worse than none. OFF
  keeps the ratio to ON it had.

  MIN_READ 12: the beats a window must hold before its evidence counts. A
  window just after a new grid began is a few beats long, and standardised
  against so few its noise is kept for a hundred beats.

  KICK_THERE_DB: a beat has a kick when its kick is within 12 dB of the
  window's loudest and over KICK_FLOOR_DB.

  SLIP, TEMPO_SLIP, SLIP_HOLD: see "The one", last paragraph. SLIP_HEARD: how
  long before the slip was seen the song had jumped, half of BEAT_WINDOW,
  because the beat is found over that window and goes with whichever side of the
  jump fills more of it. It was one beat at first, and threw away the eight
  the new count most needs: on recordings cut by half a beat the off-beat hand
  was right 117 times in the next sixteen seconds, and 205 with this.
  GUESS_BEATS 8: a grid that lasted no longer than two bars was a first guess.

  AND_FROM, AND_TO: a moment is on the "and" between these shares of a beat.
  Late as well as at the half, because a shuffle's "and" is two thirds in and
  a hard swing's three quarters.

  HEAVY_SURE_*, HEAVIER_*: where the one is known, another place takes the
  accent from it when it outweighs it by this paired t and the one has at
  least this share less. ALONE_*: where the one is not known the place has to
  stand over every other by more, because nothing else speaks for it. At the
  lower marks a loop at 132 bpm with the same kick on every beat was given a
  heavy place on 24 of its 157 kicks (`npm run downbeat`), at these none is.
  Higher marks for both cost the reggae songs whose weight is off the one a
  quarter of what they gain. In three with no one known nothing is weighed:
  three is itself only heard, and on that same loop, taken for three for a
  while, a place stood over the other two by chance.

  ON_BEAT: a moment is on a beat when it is within this share of a period of
  one; a kick further off (the "and") is OFF_THE_BEAT.

  MIN_BEAT_CONFIDENCE: under it there is no beat to speak of and nothing is
  placed.
*/
const GRID_HZ = 100;
const SMOOTH = 4;
const BEAT_WINDOW = 8;
const BAR_WINDOW = 16;
const TICK_S = 0.25;
const MIN_BPM = 70, MAX_BPM = 180;
const PREFER_BPM = 120, PREFER_OCTAVES = 0.9, KEEP_TEMPO = 0.85;
const HARMONY_BANDS = [9, 10, 11, 12];    // reading.db: band1..band4, 40–800 Hz
const KICK = 1;
const HARMONY_W = 1, NOTES1_W = 1, NOTES2_W = 2, SNARE_W = 1, KICK_W = 1, FILL_W = 3;
const SNARE_FLOOR = 0.08, KICK_FLOOR = 2, NOTES_FLOOR = 0.05;
const KERNEL = 2;
const MIN_READ = 12;
const DECAY = 0.993;
const BAR_SURE_ON = 2.2, BAR_SURE_OFF = 1.5;
const KICK_THERE_DB = 12, KICK_FLOOR_DB = -70;
const SLIP = 0.2, TEMPO_SLIP = 0.04, SLIP_HOLD = 4;
const SLIP_HEARD = BEAT_WINDOW / 2, GUESS_BEATS = 8;
const ON_BEAT = 0.2;
const AND_FROM = 0.38, AND_TO = 0.8;
const HEAVY_SURE_ON = 2.2, HEAVY_SURE_OFF = 1.5;
const HEAVIER_ON = 0.1, HEAVIER_OFF = 0.06;
const ALONE_SURE_ON = 3, ALONE_SURE_OFF = 2;
const ALONE_HEAVIER_ON = 0.15, ALONE_HEAVIER_OFF = 0.1;
/** The beat half a bar on is the weight a second time while it is lighter by no more than this share: on the made styles it is under 0.2 where a kick lands there and over 0.8 where none does. */
const SECOND = 0.5;
export const MIN_BEAT_CONFIDENCE = 0.15;

const EMPTY: BarNow = { period: 0, beatAt: null, place: null, half: null, beatConfidence: 0, barConfidence: 0, beats: 4, heavy: null, weighed: false };
/*
  How long a place told from outside (`tell`) stands after the last telling,
  seconds. The teller is Ableton Link (PLAN.md 13.5-link-one), whose readings
  reach the page twenty times a second and which the tempo source itself
  holds for a second when they stop (`LINK_HOLD` in tempo.ts); the grid
  holds as long, and then the ear's own count is the one again.
*/
const TOLD_HOLD = 1;

/**
 * The k-th smallest of a[0..n), found by partitioning in place, so `medianSelect`
 * finds the same element `slice().sort()` puts at `n >> 1` with no copy or sort
 * allocation (same pattern as `audioFeatures.ts` `select`).
 */
function select(a: Float64Array, n: number, k: number): number {
  let lo = 0, hi = n - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (a[mid] < a[lo]) { const t = a[mid]; a[mid] = a[lo]; a[lo] = t; }
    if (a[hi] < a[lo]) { const t = a[hi]; a[hi] = a[lo]; a[lo] = t; }
    if (a[hi] < a[mid]) { const t = a[hi]; a[hi] = a[mid]; a[mid] = t; }
    const pivot = a[mid];
    let i = lo, j = hi;
    while (i <= j) {
      while (a[i] < pivot) i++;
      while (a[j] > pivot) j--;
      if (i <= j) { const t = a[i]; a[i] = a[j]; a[j] = t; i++; j--; }
    }
    if (k <= j) hi = j; else if (k >= i) lo = i; else return a[k];
  }
  return a[k];
}

const medianSelect = (a: Float64Array, n: number): number => (n > 0 ? select(a, n, n >> 1) : -120);

const standardiseInto = (src: Float64Array, dst: Float64Array, n: number, floor: number): void => {
  const d = n || 1;
  let sum = 0;
  for (let i = 0; i < n; i++) sum += src[i];
  const m = sum / d;
  let sq = 0;
  for (let i = 0; i < n; i++) sq += (src[i] - m) ** 2;
  const sd = Math.max(floor, Math.sqrt(sq / d)) || 1;
  for (let i = 0; i < n; i++) dst[i] = (src[i] - m) / sd;
};

const growF64 = (a: Float64Array, minCap = a.length * 2): Float64Array => {
  const next = new Float64Array(minCap);
  next.set(a);
  return next;
};

const mod4 = (i: number): number => ((i % 4) + 4) % 4;

export class BarGrid {
  // Growable ring buffer of recent frames, avoiding per-frame Frame/harmony[] objects and shift().
  private frameT = new Float64Array(256);
  private frameOnset = new Float64Array(256);
  private frameH0 = new Float64Array(256);
  private frameH1 = new Float64Array(256);
  private frameH2 = new Float64Array(256);
  private frameH3 = new Float64Array(256);
  private frameSnare = new Float64Array(256);
  private frameKick = new Float64Array(256);
  private frameHead = 0;
  private frameCount = 0;
  private lastDb: number[] | null = null;
  private tickAt = -Infinity;
  private readonly state: BarNow = { ...EMPTY };
  // The numbering (see "The one").
  private anchorAt: number | null = null;
  private anchorPeriod = 0;
  private anchorIndex = 0;
  private slipSince: number | null = null;
  private grooveFrom = -Infinity;
  // The evidence: each place's decayed sum, and for each pair of places the
  // decayed sum of the later beat's score less the earlier's, of its square,
  // and how many.
  private heardTo = -Infinity;
  private readonly fours = new BarFold(4, DECAY);
  private readonly threes = new BarFold(3, DECAY);
  private readonly ear = new BeatEar();
  private readonly recount = new BarRecount(DECAY, HEFT_DECAY);
  private estPeriod = 0;
  private estBeatAt = 0;
  private estBeatConf = 0;
  private readonly tempoScore = new Float64Array(Math.ceil((GRID_HZ * 60) / MIN_BPM) + 2);
  // The heaviest half beat of the numbering, held through a slip; and the
  // same while the grid stands by it, -1 where there is none.
  private heavy = -1;
  private paired = -1;
  // The bar has been known in this song, at this tempo.
  private knew = false;
  private landing = -1;
  private sureOfOne = false;
  private sureOfHalf = false;
  private estimated = 0;
  // Reused scratch buffers for `estimate` (PLAN 46j: no typed arrays, closures or .slice().sort() per call).
  private readonly bins = new Float64Array(Math.round(BEAT_WINDOW * GRID_HZ));
  private readonly rawBins = new Float64Array(Math.round(BEAT_WINDOW * GRID_HZ));
  private readonly centered = new Float64Array(Math.round(BEAT_WINDOW * GRID_HZ));
  private readonly ac = new Float64Array(4 * Math.ceil((GRID_HZ * 60) / MIN_BPM) + 8);
  private starts = new Float64Array(64);
  private bandBuf0 = new Float64Array(128);
  private bandBuf1 = new Float64Array(128);
  private bandBuf2 = new Float64Array(128);
  private bandBuf3 = new Float64Array(128);
  private beatH0 = new Float64Array(64);
  private beatH1 = new Float64Array(64);
  private beatH2 = new Float64Array(64);
  private beatH3 = new Float64Array(64);
  private beatSnare = new Float64Array(64);
  private beatKick = new Float64Array(64);
  private beatT = new Float64Array(64);
  private c1Buf = new Float64Array(64);
  private c2Buf = new Float64Array(64);
  private changeBuf = new Float64Array(64);
  private snareBuf = new Float64Array(64);
  private kickBuf = new Float64Array(64);
  private zcBuf = new Float64Array(64);
  private zsBuf = new Float64Array(64);
  private zkBuf = new Float64Array(64);
  // The bar told from outside, and until when it stands (see `tell`).
  private readonly told: BarNow = { ...EMPTY };
  private toldUntil = -Infinity;
  private clockAt = -Infinity;

  private clearState(): void {
    const s = this.state;
    s.period = 0; s.beatAt = null; s.place = null; s.half = null;
    s.beatConfidence = 0; s.barConfidence = 0; s.beats = 4; s.heavy = null; s.weighed = false;
    this.landing = -1;
    this.ear.offbeat.places = 0;
  }

  private setState(period: number, beatAt: number | null, place: number | null, half: number | null, beatConfidence: number, barConfidence: number): void {
    const s = this.state;
    s.period = period; s.beatAt = beatAt; s.place = place; s.half = half;
    s.beatConfidence = beatConfidence; s.barConfidence = barConfidence; s.heavy = null; s.weighed = false;
    this.landing = -1;
    this.ear.offbeat.places = 0;
  }

  private growFrames(): void {
    const cap = this.frameT.length;
    const nextCap = cap * 2;
    const ft = new Float64Array(nextCap), fo = new Float64Array(nextCap);
    const h0 = new Float64Array(nextCap), h1 = new Float64Array(nextCap);
    const h2 = new Float64Array(nextCap), h3 = new Float64Array(nextCap);
    const fs = new Float64Array(nextCap), fk = new Float64Array(nextCap);
    for (let i = 0; i < this.frameCount; i++) {
      const idx = (this.frameHead + i) % cap;
      ft[i] = this.frameT[idx]; fo[i] = this.frameOnset[idx];
      h0[i] = this.frameH0[idx]; h1[i] = this.frameH1[idx];
      h2[i] = this.frameH2[idx]; h3[i] = this.frameH3[idx];
      fs[i] = this.frameSnare[idx]; fk[i] = this.frameKick[idx];
    }
    this.frameT = ft; this.frameOnset = fo;
    this.frameH0 = h0; this.frameH1 = h1; this.frameH2 = h2; this.frameH3 = h3;
    this.frameSnare = fs; this.frameKick = fk;
    this.frameHead = 0;
  }

  private growBandBufs(): void {
    this.bandBuf0 = growF64(this.bandBuf0);
    this.bandBuf1 = growF64(this.bandBuf1);
    this.bandBuf2 = growF64(this.bandBuf2);
    this.bandBuf3 = growF64(this.bandBuf3);
  }

  private growBeats(): void {
    this.beatH0 = growF64(this.beatH0);
    this.beatH1 = growF64(this.beatH1);
    this.beatH2 = growF64(this.beatH2);
    this.beatH3 = growF64(this.beatH3);
    this.beatSnare = growF64(this.beatSnare);
    this.beatKick = growF64(this.beatKick);
    this.beatT = growF64(this.beatT);
  }

  private growScoreBufs(need: number): void {
    let cap = this.changeBuf.length;
    while (cap < need) cap *= 2;
    this.changeBuf = new Float64Array(cap);
    this.snareBuf = new Float64Array(cap);
    this.kickBuf = new Float64Array(cap);
    this.zcBuf = new Float64Array(cap);
    this.zsBuf = new Float64Array(cap);
    this.zkBuf = new Float64Array(cap);
    this.c1Buf = new Float64Array(cap);
    this.c2Buf = new Float64Array(cap);
  }

  reset(): void {
    this.frameHead = 0;
    this.frameCount = 0;
    this.lastDb = null;
    this.tickAt = -Infinity;
    this.clearState();
    this.anchorAt = null;
    this.slipSince = null;
    this.grooveFrom = -Infinity;
    this.toldUntil = -Infinity;
    this.clockAt = -Infinity;
    this.ear.reset();
    this.forget();
    this.knew = false;
  }

  private forget(): void {
    this.heardTo = -Infinity;
    this.fours.forget();
    this.threes.forget();
    this.ear.forget();
    this.recount.forget();
    this.paired = -1;
    this.sureOfOne = false;
    this.sureOfHalf = false;
    this.heavy = -1;
  }

  get now(): Readonly<BarNow> { return this.clockAt <= this.toldUntil ? this.told : this.state; }

  /**
   * The bar from a source that knows it rather than hears it: Ableton Link,
   * whose session's beat zero is every peer's bar line (PLAN.md 13.5-link-one).
   * `beatAt` is when the latest beat fell and `time` is now, both seconds on
   * the readings' clock; `period` is seconds a beat; `place` that beat's place
   * in the bar, 0 the one; `beats` how many the bar has, four from Link and
   * what the DAW's time signature says from a DAW.
   *
   * By ear the one takes bars to find (the evidence has to stand over each of
   * the other three places), and on a loop of kicks on one chord it may never
   * be found at all. Live already knows it, so while Link speaks its place is
   * the grid's from the first bar, and the song's bar-counted moves land on
   * Live's downbeat even where the onsets would put it on three. The ear goes
   * on listening underneath, so when the telling stops (`TOLD_HOLD` later) its
   * own count is back with all it heard.
   *
   * What Link does not know is where the song's weight falls: a one-drop
   * played in Live has its kick on three of Live's bar. So the accent still
   * goes to the place the ear hears it, counted from the told one, for as long
   * as the ear is counting the same beats (`sameBeats`).
   *
   * Called every frame while Link is the tempo: the one object is filled in
   * place, never a new one a frame.
   */
  tell(beatAt: number, period: number, place: number, time: number, beats = 4): void {
    if (!(period > 0) || !Number.isFinite(beatAt)) return;
    const t = this.told;
    t.period = period;
    t.beatAt = beatAt;
    t.beats = Math.max(1, Math.round(beats) || 4);
    t.place = mod(Math.round(place), t.beats);
    // The half bar is a thing of four beats, as by ear.
    t.half = t.beats === 4 ? t.place % 2 : Math.min(1, t.place);
    t.weighed = this.landing >= 0 && this.sameBeats(t);
    t.heavy = null;
    if (t.weighed && this.state.beatAt !== null) {
      const at = this.anchorIndex + Math.round((beatAt - this.state.beatAt) / this.state.period);
      t.heavy = mod(this.landing - 2 * (at - t.place), 2 * t.beats);
    }
    t.beatConfidence = 1;
    t.barConfidence = 1;
    this.toldUntil = time + TOLD_HOLD;
    if (time > this.clockAt) this.clockAt = time;
  }

  /**
   * Whether the ear is counting the beats `n` counts: the same bar length and
   * tempo, and in step. A teller's beats are its own, and the ear is on a wrong
   * tempo for one beat in seven of a thousand recordings. Then where the ear
   * hears the weight is not a place in the told bar at all: with Link at one
   * and a half times the ear's tempo, the told ones were pressed at 0.4 or not
   * at all until this was asked.
   */
  private sameBeats(n: Readonly<BarNow>): boolean {
    const s = this.state;
    if (n === s) return true;
    if (s.beatAt === null || n.beatAt === null || !(s.period > 0) || n.beats !== s.beats) return false;
    const apart = (n.beatAt - s.beatAt) / s.period;
    return Math.abs(n.period - s.period) <= TEMPO_SLIP * s.period && Math.abs(apart - Math.round(apart)) <= SLIP;
  }

  /**
   * How many estimates it has made. The estimate is the costly part, four a
   * second on the render loop's thread, and `npm run downbeat` times each one
   * by watching this move; timing every frame and dividing, as it did first,
   * averaged the estimates' spikes into the frames between them.
   */
  get estimates(): number { return this.estimated; }

  /**
   * One frame, at `time` seconds on the readings' clock; null when nothing is
   * heard. A clock that goes back, or jumps on by more than five seconds,
   * starts it afresh.
   *
   * With nothing heard the grid is kept for a beat window and then let go:
   * no estimate runs on a null reading, so without this the last grid stood
   * for as long as the show was paused, `placeAt` extrapolating it along the
   * advancing clock and the phone saying "Counting the one" to silence.
   */
  update(reading: AudioReading | null, time: number): void {
    const cap = this.frameT.length;
    const newest = this.frameCount > 0 ? this.frameT[(this.frameHead + this.frameCount - 1) % cap] : null;
    if (newest !== null && (time < newest - 0.5 || time > newest + 5)) this.reset();
    this.clockAt = time;
    if (!reading || !reading.db) {
      this.lastDb = null;
      if (this.state.beatAt !== null && time - this.state.beatAt > BEAT_WINDOW) this.clearState();
      return;
    }
    const db = reading.db;
    let onset = 0;
    if (this.lastDb) for (let i = 0; i < db.length; i++) onset += Math.max(0, db[i] - this.lastDb[i]);
    this.lastDb = db;
    if (this.frameCount === this.frameT.length) this.growFrames();
    const curCap = this.frameT.length;
    const tail = (this.frameHead + this.frameCount) % curCap;
    this.frameT[tail] = time;
    this.frameOnset[tail] = onset;
    this.frameH0[tail] = db[HARMONY_BANDS[0]];
    this.frameH1[tail] = db[HARMONY_BANDS[1]];
    this.frameH2[tail] = db[HARMONY_BANDS[2]];
    this.frameH3[tail] = db[HARMONY_BANDS[3]];
    this.frameSnare[tail] = reading.snare;
    this.frameKick[tail] = db[KICK];
    this.frameCount++;
    this.ear.push(time, reading, BAR_WINDOW + 1);
    const s = this.state;
    this.ear.offbeat.listen(time, middleOf(db), s.beatAt !== null && s.period > 0 ? (time - s.beatAt) / s.period : 0, this.anchorIndex);
    while (this.frameCount > 0 && time - this.frameT[this.frameHead] > BAR_WINDOW + 1) {
      this.frameHead = (this.frameHead + 1) % curCap;
      this.frameCount--;
    }
    if (time - this.tickAt >= TICK_S) { this.tickAt = time; this.estimate(time); }
  }

  /**
   * The place in the bar of a moment `t` (seconds, the readings' clock): 0 on
   * the one, 1 to 3 the other beats; STRONG_BEAT or WEAK_BEAT where only the
   * half bar is known; OFF_THE_BEAT between beats (the "and"); null while the
   * grid is unsure.
   */
  placeAt(t: number): number | null {
    const s = this.now;
    if (s.half === null || s.beatAt === null || !(s.period > 0)) return null;
    const k = Math.round((t - s.beatAt) / s.period);
    if (Math.abs(t - (s.beatAt + k * s.period)) > ON_BEAT * s.period) return OFF_THE_BEAT;
    if (s.place !== null) return mod(s.place + k, s.beats);
    return mod4(s.half + k) % 2 === 0 ? STRONG_BEAT : WEAK_BEAT;
  }

  /**
   * The place a moment has for the accent and the rocking hand: `placeAt`'s
   * answer counted from where the song's weight falls rather than from the
   * one, where the two differ (PLAN 57-33). The heaviest place answers 0, as
   * the one does; half a bar from it, and the one itself, answer 2, as three
   * does: felt, not pressed. The rest are let go. So a one-drop is pressed on
   * three, a tumbao on the "and" of two. Where the low end is level or not
   * yet heard it is `placeAt`'s, but that the third beat of a bar of three (or
   * five, or seven, where a DAW says so) is not four's three: it is let go, as
   * the second is.
   */
  weighAt(t: number): number | null {
    const place = this.placeAt(t), s = this.state, now = this.now;
    if (this.landing < 0 || s.beatAt === null || !(s.period > 0) || !this.sameBeats(now)) return now.beats !== 4 && place === 2 ? 1 : place;
    const x = (t - s.beatAt) / s.period, on = Math.round(x), down = Math.floor(x), half = 2 * s.beats;
    let slot: number;
    if (Math.abs(x - on) <= ON_BEAT) slot = mod(2 * (this.anchorIndex + on), half);
    else if (x - down > AND_FROM && x - down < AND_TO) slot = mod(2 * (this.anchorIndex + down) + 1, half);
    else return OFF_THE_BEAT;
    if (slot === this.landing) return 0;
    if (place === 0 || (s.beats === 4 && slot === mod(this.landing + 4, half))) return 2;
    return slot % 2 === 1 ? OFF_THE_BEAT : 1;
  }

  /** The song's last off-beat, the hit that answers its weight (offbeat.ts): when, and how hard. */
  get offbeat(): Readonly<Offbeat> { return this.ear.offbeat.hit; }

  /** The off-beats' places in the bar, a bit for each half beat from the one; 0 while there are none or the one is not known. */
  get offbeats(): number {
    const s = this.state, places = this.ear.offbeat.places, half = 2 * s.beats;
    if (!places || s.place === null) return 0;
    let from = 0;
    for (let q = 0; q < half; q++) if (places & (1 << q)) from |= 1 << mod(q - 2 * (this.anchorIndex - s.place), half);
    return from;
  }

  /** Likeness of each beat to the one `lag` beats before it (1 to 14), for `Groove`. */
  beatLike(lag: number): number { return this.ear.likeAt(lag); }

  /** Fading count of beat pairs behind `beatLike(lag)` (zero after a reset or slip). */
  beatLikeCount(lag: number): number { return this.ear.likeCount(lag); }

  private kickedAt(j: number, last: number, kickFloor: number): boolean {
    return j >= 0 && j <= last && this.beatKick[j] >= kickFloor;
  }

  private binOnsets(from: number): number {
    const bins = this.bins;
    const n = bins.length;
    const frameCap = this.frameT.length;
    const frameHead = this.frameHead;
    const frameCount = this.frameCount;
    if (frameCount === 0 || this.frameT[frameHead] > from + 1) return 0;
    bins.fill(0);
    for (let k = 0; k < frameCount; k++) {
      const idx = (frameHead + k) % frameCap;
      const ft = this.frameT[idx];
      // A millionth of a bin over, so a frame that falls exactly on a bin's
      // edge lands in the same bin whatever the clock reads. On the page's
      // clock (an hour and more of seconds) the subtraction rounds a frame
      // exactly 3.05 s into the window to bin 304.99999…, and the floor put
      // it one bin early:
      // measured, the same song on a clock at 4321 s was placed alike on
      // 93 to 98 % of its kicks at sure marks of 2.0 and 2.4, and on 100 %
      // with this. A real clock seldom lands on an edge; a render's does.
      const i0 = Math.floor((ft - from) * GRID_HZ + 1e-6);
      const prevT = k > 0 ? this.frameT[(frameHead + k - 1) % frameCap] : 0;
      const span = k > 0 ? Math.max(1, Math.min(8, Math.round((ft - prevT) * GRID_HZ))) : 1;
      const add = this.frameOnset[idx] / span;
      for (let i = i0 - span + 1; i <= i0; i++) if (i >= 0 && i < n) bins[i] += add;
    }
    // And smoothed, a triangle SMOOTH bins either side (see "The beats").
    const raw = this.rawBins;
    raw.set(bins);
    for (let i = 0; i < n; i++) {
      let s = 0, w = 0;
      for (let k = -SMOOTH; k <= SMOOTH; k++) {
        const j = i + k;
        if (j < 0 || j >= n) continue;
        const wk = SMOOTH + 1 - Math.abs(k);
        s += wk * raw[j]; w += wk;
      }
      bins[i] = s / w;
    }
    let mean = 0;
    for (let i = 0; i < n; i++) mean += bins[i];
    mean /= n;
    const x = this.centered;
    let zero = 0;
    for (let i = 0; i < n; i++) { const xi = bins[i] - mean; x[i] = xi; zero += xi * xi; }
    return zero;
  }

  private pickTempoAndPhase(from: number, zero: number): boolean {
    const bins = this.bins, x = this.centered, n = bins.length;
    const lo = Math.floor((GRID_HZ * 60) / MAX_BPM), hi = Math.ceil((GRID_HZ * 60) / MIN_BPM);
    const ac = this.ac, score = this.tempoScore;
    for (let lag = lo - 1; lag <= 4 * hi + 4; lag++) {
      let s = 0;
      for (let i = lag; i < n; i++) s += x[i] * x[i - lag];
      // As if the overlap were the whole window, so that a long lag is not
      // the weaker for having less to be compared with.
      ac[lag] = (s * n) / (n - lag);
    }
    let best = lo;
    for (let lag = lo; lag <= hi; lag++) {
      const bpm = (GRID_HZ * 60) / lag;
      const w = Math.exp(-0.5 * (Math.log2(bpm / PREFER_BPM) / PREFER_OCTAVES) ** 2);
      score[lag] = w * (ac[lag] + this.peakNear(2 * lag, 1) + this.peakNear(4 * lag, 3));
      if (score[lag] > score[best]) best = lag;
    }
    // The tempo already being counted keeps its place while it is nearly as
    // good (see "The beats").
    if (this.anchorAt !== null) {
      const at = Math.round(this.anchorPeriod * GRID_HZ);
      let held = Math.max(lo, Math.min(hi, at));
      for (let lag = Math.max(lo, at - 2); lag <= Math.min(hi, at + 2); lag++) if (score[lag] > score[held]) held = lag;
      if (score[held] >= KEEP_TEMPO * score[best]) best = held;
    }
    // Refined between bins at the autocorrelation's own peak, and only there.
    //
    // What was reported: the parabola through the best lag and its two
    // neighbours was fitted wherever it curved downward, and the best lag is
    // the best of the autocorrelation *weighted toward 120*, which is often
    // on the flank of a peak of the autocorrelation itself, not on the peak.
    // On a flank that is nearly straight the parabola's vertex is anywhere:
    // measured on `npm run downbeat`'s songs, 12 to 147 estimates a song were
    // refined from a flank, the worst 28.7 bins off (the grid named 393 bpm in
    // a song at 128, and 194 in one at 96), and a fuzzed onset stream drove
    // the lag to thousands of bins, or below zero, where the beat walk below
    // never ends (the render loop hangs). So: climb from the weighted best to
    // the top of the peak it stands on (within the lags searched), and fit the
    // parabola only there, where its vertex is within half a bin. Not just
    // "refine only at a peak, else keep the whole bin", which was measured
    // too: on a flank the whole bin put the period up to 1.3 % off the song's
    // (the phase then slides across the window, see "The beats"), where the
    // climb keeps it within 0.5 %, as it was before on the estimates that
    // were on a peak. The lag named is therefore always within half a bin of
    // the range searched: 32.5 to 86.5 bins, 69 to 185 bpm.
    let top = best;
    while (top < hi && ac[top + 1] > ac[top]) top++;
    while (top > lo && ac[top - 1] > ac[top]) top--;
    let lag = top;
    const a = ac[top - 1], b = ac[top], c = ac[top + 1], d = a - 2 * b + c;
    if (d < 0 && b >= a && b >= c) lag += (0.5 * (a - c)) / d;
    // The climb keeps the lag in range; this is the second lock on the door.
    // Both the phase's comb and the beat walk below step by the lag: a lag of
    // a hair over zero steps a comb of millions of teeth, one at or under
    // zero walks the beats forever, on the render loop's thread. With the
    // refinement as it was and this lock off, `npm run downbeat`'s fuzzed
    // streams never returned (killed at its two-minute deadline). Nothing
    // known is better than that.
    if (!(lag >= lo - 0.5 && lag <= hi + 0.5)) { this.clearState(); return false; }
    const together = (ac[best] + this.peakNear(2 * best, 1) + this.peakNear(4 * best, 3)) / 3;
    const beatConfidence = Math.max(0, Math.min(1, Math.max(ac[best], together) / zero));

    // Phase: the comb back from now collecting the most onset, recent beats first.
    let phase = 0, phaseV = -Infinity;
    for (let ph = 0; ph < lag; ph += 0.5) {
      let s = 0, w = 1;
      for (let p = n - 1 - ph; p >= 1; p -= lag) {
        const i = Math.round(p);
        s += w * (bins[i] + 0.5 * (i > 0 ? bins[i - 1] : 0) + 0.5 * (i + 1 < n ? bins[i + 1] : 0));
        w *= 0.9;
      }
      if (s > phaseV) { phaseV = s; phase = ph; }
    }
    this.estPeriod = lag / GRID_HZ;
    this.estBeatAt = from + (n - 1 - phase + 0.5) / GRID_HZ;
    this.estBeatConf = beatConfidence;
    return true;
  }

  /** The best the onsets repeat within `near` bins of `lag`, or nothing. */
  private peakNear(lag: number, near: number): number {
    let m = 0;
    for (let j = lag - near; j <= lag + near; j++) if (this.ac[j] > m) m = this.ac[j];
    return m;
  }

  private collectBeats(now: number, period: number, beatAt: number): number {
    const frameCap = this.frameT.length, frameHead = this.frameHead, frameCount = this.frameCount;
    let startsCount = 0;
    const first = Math.max(now - BAR_WINDOW, this.grooveFrom, this.frameT[frameHead]);
    for (let t = beatAt; t >= first; t -= period) {
      if (startsCount === this.starts.length) this.starts = growF64(this.starts);
      this.starts[startsCount++] = t;
    }
    let beatCount = 0;
    let k0 = 0;
    for (let si = startsCount - 1; si >= 0; si--) {
      const t0 = this.starts[si];
      while (k0 < frameCount && this.frameT[(frameHead + k0) % frameCap] < t0 - 0.02) k0++;
      let bandCount = 0;
      let snare = 0, kick = -120;
      for (let k = k0; k < frameCount; k++) {
        const idx = (frameHead + k) % frameCap;
        const ft = this.frameT[idx];
        if (!(ft < t0 + period - 0.02)) break;
        if (bandCount === this.bandBuf0.length) this.growBandBufs();
        this.bandBuf0[bandCount] = this.frameH0[idx];
        this.bandBuf1[bandCount] = this.frameH1[idx];
        this.bandBuf2[bandCount] = this.frameH2[idx];
        this.bandBuf3[bandCount] = this.frameH3[idx];
        bandCount++;
        if (ft < t0 + period / 2) { const sv = this.frameSnare[idx]; if (sv > snare) snare = sv; }
        if (ft < t0 + period / 4 + 0.02) { const kv = this.frameKick[idx]; if (kv > kick) kick = kv; }
      }
      if (beatCount === this.beatH0.length) this.growBeats();
      this.beatH0[beatCount] = medianSelect(this.bandBuf0, bandCount);
      this.beatH1[beatCount] = medianSelect(this.bandBuf1, bandCount);
      this.beatH2[beatCount] = medianSelect(this.bandBuf2, bandCount);
      this.beatH3[beatCount] = medianSelect(this.bandBuf3, bandCount);
      this.beatSnare[beatCount] = snare;
      this.beatKick[beatCount] = kick;
      this.beatT[beatCount] = t0;
      this.ear.readNotes(beatCount, t0, period);
      beatCount++;
    }
    return beatCount;
  }

  private scoreBeats(beatCount: number, period: number, beatAt: number, beatConfidence: number): void {
    const last = beatCount - 1;
    // The evidence of each beat not yet heard whose neighbours are all in:
    // the harmony's change wants KERNEL beats on either side, and the latest
    // is still going.
    const jsCount = Math.max(0, last - 2 * KERNEL + 1);
    if (jsCount > this.changeBuf.length) this.growScoreBufs(jsCount);
    const bh0 = this.beatH0, bh1 = this.beatH1, bh2 = this.beatH2, bh3 = this.beatH3;
    for (let i = 0; i < jsCount; i++) {
      const j = KERNEL + i;
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0;
      for (let u = j - KERNEL; u < j; u++) { b0 += bh0[u]; b1 += bh1[u]; b2 += bh2[u]; b3 += bh3[u]; }
      let a0 = 0, a1 = 0, a2 = 0, a3 = 0;
      for (let u = j; u < j + KERNEL; u++) { a0 += bh0[u]; a1 += bh1[u]; a2 += bh2[u]; a3 += bh3[u]; }
      this.changeBuf[i] = Math.abs(b0 / KERNEL - a0 / KERNEL)
        + Math.abs(b1 / KERNEL - a1 / KERNEL)
        + Math.abs(b2 / KERNEL - a2 / KERNEL)
        + Math.abs(b3 / KERNEL - a3 / KERNEL);
      this.snareBuf[i] = this.beatSnare[j];
      this.kickBuf[i] = this.beatKick[j];
      this.c1Buf[i] = this.ear.notesChange(j, 1);
      this.c2Buf[i] = this.ear.notesChange(j, 2);
    }
    standardiseInto(this.changeBuf, this.zcBuf, jsCount, 0);
    standardiseInto(this.snareBuf, this.zsBuf, jsCount, SNARE_FLOOR);
    standardiseInto(this.kickBuf, this.zkBuf, jsCount, KICK_FLOOR);
    standardiseInto(this.c1Buf, this.c1Buf, jsCount, NOTES_FLOOR);
    standardiseInto(this.c2Buf, this.c2Buf, jsCount, NOTES_FLOOR);
    let kickMax = -Infinity;
    for (let i = 0; i < beatCount; i++) if (this.beatKick[i] > kickMax) kickMax = this.beatKick[i];
    const kickFloor = Math.max(KICK_FLOOR_DB, kickMax - KICK_THERE_DB);
    let fresh = false;
    if (jsCount >= MIN_READ) {
      const m = this.ear.metre;
      for (let i = 0; i < jsCount; i++) {
        const j = KERNEL + i;
        const at = this.anchorIndex - (last - j);
        if (at <= this.heardTo) continue;
        this.heardTo = at;
        const kicked = this.kickedAt(j, last, kickFloor) || this.kickedAt(j - 1, last, kickFloor) || this.kickedAt(j + 1, last, kickFloor)
          || this.kickedAt(j - 2, last, kickFloor) || this.kickedAt(j + 2, last, kickFloor);
        this.ear.beat(at, this.beatT[j], period, kicked);
        if (!kicked) continue;
        const fillEnd = this.kickedAt(j, last, kickFloor) && !this.kickedAt(j - 1, last, kickFloor) && !this.kickedAt(j - 2, last, kickFloor)
          && (this.kickedAt(j - m - 1, last, kickFloor) || this.kickedAt(j - m - 2, last, kickFloor)) ? FILL_W : 0;
        const score = HARMONY_W * this.zcBuf[i] + NOTES1_W * this.c1Buf[i] + NOTES2_W * this.c2Buf[i]
          - SNARE_W * this.zsBuf[i] + KICK_W * this.zkBuf[i] + fillEnd;
        this.fours.add(at, score);
        this.threes.add(at, score);
        this.recount.add(at, score, this.ear.told);
        fresh = true;
      }
    }

    // How far place p stands over place q: the paired t.
    const beats = this.ear.metre, inThree = beats === 3;
    // A bar of another length is another count: nothing is sure of it yet.
    if (beats !== this.state.beats) { this.sureOfOne = false; this.sureOfHalf = false; this.heavy = -1; }
    const fold = inThree ? this.threes : this.fours;
    if (fresh) this.mendCount(beats, fold);
    const one = fold.best(), tOne = fold.stands(one);
    this.sureOfOne = tOne >= (this.sureOfOne ? BAR_SURE_OFF : BAR_SURE_ON);
    // The half bar is a thing of four beats: in three there is the one, or nothing.
    if (inThree) this.sureOfHalf = this.sureOfOne;
    else {
      const s1 = mod4(one + 2), w0 = mod4(one + 1), w1 = mod4(one + 3);
      const tHalf = Math.min(fold.over(one, w0), fold.over(one, w1), fold.over(s1, w0), fold.over(s1, w1));
      this.sureOfHalf = this.sureOfOne || tHalf >= (this.sureOfHalf ? BAR_SURE_OFF : BAR_SURE_ON);
    }
    const place = mod(this.anchorIndex - one, beats);
    this.state.beats = beats;
    this.setState(
      period, beatAt,
      this.sureOfOne ? place : null,
      this.sureOfHalf ? (inThree ? Math.min(1, place) : place % 2) : null,
      beatConfidence,
      Math.max(0, Math.min(1, tOne / (2 * BAR_SURE_ON))),
    );
    this.findHeavy(2 * one);
  }

  /**
   * Where the low end lands heaviest (barEvidence.ts, "Where the weight
   * falls"), as a half beat of the numbering. Where the one is known, the
   * place has only to outweigh the one, which is where the accent would
   * otherwise go; where it is not, it must stand over every other place,
   * because then the accent goes by the weight alone. Both by the sure mark,
   * and by a share of its own weight: over a few minutes a paired t grows
   * large on a difference no one could hear.
   */
  private findHeavy(one: number): void {
    const fold = this.state.beats === 3 ? this.ear.heft3 : this.ear.heft4;
    const best = fold.best(), held = this.heavy === best;
    let t = 0, lighter = 0;
    if (!this.sureOfOne) {
      if (this.state.beats === 3) { this.heavy = -1; return; }
      t = fold.stands(best);
      lighter = 1;
      for (let q = 0; q < fold.places; q++) if (q !== best) lighter = Math.min(lighter, fold.lighter(q, best));
    } else if (best !== one) {
      t = fold.over(best, one);
      lighter = fold.lighter(one, best);
    }
    const heavier = this.sureOfOne
      ? t >= (held ? HEAVY_SURE_OFF : HEAVY_SURE_ON) && lighter >= (held ? HEAVIER_OFF : HEAVIER_ON)
      : t >= (held ? ALONE_SURE_OFF : ALONE_SURE_ON) && lighter >= (held ? ALONE_HEAVIER_OFF : ALONE_HEAVIER_ON);
    this.heavy = heavier ? best : -1;
    this.landing = this.heavy;
    this.state.weighed = heavier;
    if (this.sureOfOne) this.state.heavy = heavier ? mod(best - one, fold.places) : null;
    /*
      What the off-beat answers (offbeat.ts): the place the press goes to, or,
      where only the half bar is known, both the beats it could be. Counted by
      the ear's own grid, so a teller's bar (Link, a DAW) moves nothing here:
      the chop is where it is heard. The beat half a bar on goes with it where
      the low end comes down there too (SECOND).
    */
    const at = heavier ? best : mod(one, fold.places), again = mod(at + 4, 8);
    let on = heavier || this.sureOfOne || this.sureOfHalf ? 1 << at : 0;
    if (on && fold.places === 8 && (heavier || this.sureOfOne ? fold.lighter(again, at) < SECOND : true)) on |= 1 << again;
    /*
      Neither the one nor the half known, but the low end comes down on one
      pair of places half a bar apart, and nowhere else so hard: the answer to
      it is the same whichever of the two is the one, so the off-beat's ear need
      not wait to be told. It waited, at first, and after a cut of two beats or
      a silence, which leave the two halves of the bar mixed, it stood idle for
      as long as the one took (57-96b).

      Only in a song whose bar was known before, at this tempo (`knew`): that
      is a count being found again. A song whose bar was never known keeps its
      hand at rest, as it always did. Let in there too, it was right on the made
      drum-and-bass (40 hits of 40), but it moved before the bar was known,
      which `npm run barweight` does not allow in any song.
    */
    if (on) this.knew = true;
    else if (this.knew && fold.places === 8) {
      const held = this.paired;
      this.paired = fold.pair(ALONE_SURE_OFF, ALONE_HEAVIER_OFF);
      if (this.paired !== held) this.paired = fold.pair(ALONE_SURE_ON, ALONE_HEAVIER_ON);
      if (this.paired >= 0) on = (1 << this.paired) | (1 << (this.paired + 4));
    }
    this.ear.offbeat.place(this.state.beats, on);
  }

  /** The song skipped beats, or the last bars count another way than all that was heard: put the count right (barRecount.ts). */
  private mendCount(beats: number, fold: BarFold): void {
    const jump = this.ear.goesRoundIn(beats) ? this.recount.jumped(beats) : 0;
    if (jump) {
      this.anchorIndex += jump;
      this.heardTo += jump;
      this.ear.renumber();
      this.recount.again(this.fours, this.threes, this.ear);
    }
    if (!this.recount.wants(beats, fold.best(), this.sureOfOne, this.ear.heft4)) return;
    this.fours.take(this.recount.last.fours);
    this.threes.take(this.recount.last.threes);
    this.ear.retell(this.recount);
    this.sureOfOne = false;
    this.sureOfHalf = false;
    this.heavy = -1;
  }

  private estimate(now: number): void {
    this.estimated++;
    const from = now - BEAT_WINDOW;
    const zero = this.binOnsets(from);
    if (!(zero > 0)) { this.clearState(); return; }
    if (!this.pickTempoAndPhase(from, zero)) return;
    const period = this.estPeriod, beatAt = this.estBeatAt, beatConfidence = this.estBeatConf;
    if (beatConfidence < MIN_BEAT_CONFIDENCE) { this.setState(period, beatAt, null, null, beatConfidence, 0); return; }

    // The beats of the bar window, read one by one: the frames are in time
    // order, so one walk through them serves every beat.
    let beatCount = this.collectBeats(now, period, beatAt);
    if (beatCount < 2 * KERNEL + 2) { this.setState(period, beatAt, null, null, beatConfidence, 0); return; }

    // Number the beats (see "The one", last paragraph).
    const moved = this.anchorAt === null ? NaN : (beatAt - this.anchorAt) / this.anchorPeriod;
    const agrees = Number.isFinite(moved) && Math.abs(moved - Math.round(moved)) <= SLIP && Math.abs(period - this.anchorPeriod) <= TEMPO_SLIP * period;
    if (this.anchorAt !== null && !agrees) {
      if (this.slipSince === null) this.slipSince = now;
      if (now - this.slipSince < SLIP_HOLD) { this.setState(period, beatAt, null, null, beatConfidence, 0); return; }
      // A new grid: forget the old one's evidence, and read no beat from
      // before this one began (what came before is on another grid, at
      // another tempo, perhaps another song, and its kicks would set the
      // mark this one's are measured against).
      if (Math.abs(period - this.anchorPeriod) > TEMPO_SLIP * period) this.knew = false;
      this.forget();
      this.anchorAt = null;
      this.grooveFrom = this.slipSince - SLIP_HEARD;
      /*
        The beats of this very estimate were read before that was known, back
        across the jump, and told to the new count as its own: a song cut by
        half a beat was counted on two grids at once, and its off-beat hand
        stood still to the end of the minute (57-96b). So they are read again. Not where
        the grid that fell was only a few beats old: that one was a first guess
        put right, the song did not jump, and its opening beats are good.
      */
      if (this.anchorIndex >= GUESS_BEATS) beatCount = this.collectBeats(now, period, beatAt);
    }
    this.slipSince = null;
    this.anchorIndex = this.anchorAt === null ? 0 : this.anchorIndex + Math.round(moved);
    this.anchorAt = beatAt;
    this.anchorPeriod = period;

    this.scoreBeats(beatCount, period, beatAt, beatConfidence);
  }
}

/**
 * The frame loop's one call for Link's bar (PLAN.md 13.5-link-one): a tempo
 * reading that knows the bar (`TempoReading.bar`: Link's and a DAW's do) tells the
 * grid its one, and how many beats the bar has where that is not four. The reading's beat is on the page's milliseconds (`nowMs`)
 * and the grid counts on the readings' seconds (`songClock`); the two run
 * together, so the beat is carried across by how far apart they stand this
 * frame. Here rather than in the visualizer, which is over its size budget
 * and may not grow (`npm run sizes`).
 */
export function tellBar(grid: BarGrid, reading: TempoReading | null, nowMs: number, songClock: number): void {
  if (!reading || reading.bar === undefined || reading.beatAt === null) return;
  grid.tell(reading.beatAt / 1000 + songClock - nowMs / 1000, reading.period / 1000, reading.bar, songClock, reading.barLen);
}

/** How a bar that is not of four is said. */
const BAR_NAMES: Record<number, string> = { 2: ', in two', 3: ', in three', 5: ', in five', 6: ', in six', 7: ', in seven' };
/** The half beats of a bar from the one, as a musician says them. */
const PLACE_NAMES = ['one', '"and" of one', 'two', '"and" of two', 'three', '"and" of three', 'four', '"and" of four'];

/**
 * What the grid knows, in the words the phone's Sound sheet prints beside
 * Accent the One: the setting does nothing until the bar is known, and a
 * performer turning it up should see why the plate has not changed yet.
 * And where the accent goes somewhere other than the one, where that is:
 * a kick pressed hard on three looks like a mistake to someone told only
 * that the one is being counted.
 */
export function barLine(now: Readonly<BarNow>): string {
  if (now.place !== null) {
    const bar = BAR_NAMES[now.beats] ?? '';
    return now.weighed && now.heavy ? `Counting the one${bar}, the weight on the ${PLACE_NAMES[now.heavy]}`.replace(/on the (two|three|four)$/, 'on $1') : `Counting the one${bar}`;
  }
  if (now.weighed) return 'Hearing where the weight falls, not yet the one';
  if (now.half !== null) return 'Hearing the backbeat, not yet the one';
  if (now.beatAt !== null && now.beatConfidence > 0) return 'Hearing the beat, not yet the bar';
  // Nothing yet: the phone says "Listening for the beat." itself, as it does
  // before the first reading, so the one line has one wording.
  return '';
}

/*
  The accent: how hard a kick's press lands, by where it falls in the bar.

  What a projectionist does with a rhythm plate, and what PLAN §10 step 3
  asks for: the big press on the one, a lighter one on three, the backbeat
  and the "and" left to the plate's own motion. The one, or wherever else
  this song's low end comes down hardest (`BarGrid.weighAt`), and then the
  one itself is felt as three is. With `amount` at 0 every
  kick is 1, exactly, which is the show as it was; at 1 the one lands at
  ONE_GAIN, three at THREE_GAIN, and everything else not at all. Between,
  it slides. Where only the half bar is known, the strong beats keep their
  press (1) and the weak ones lose it, as two and four would.

  The one after a fill (no kick for FILL_GAP_BEATS up to FILL_GAP_MAX_BEATS,
  then a kick on a strong beat) lands at AFTER_FILL_GAIN: the moment a
  drummer's fill is for. Two and a half beats at the least, because the
  longest ordinary gap is a rock beat's, from the "and" of three to the next
  one: a beat and a half. Four and a half at the most: a fill is the last
  beat or two of a bar, so the gap it leaves runs from the kick before it to
  the next bar's one, at most a whole bar and the half beat a late kick
  adds; a gap longer than that is not a fill but the beat coming back, which
  the song's shape hears (a drop). A kick on a strong beat after
  a fill is taken for the one even where the grid knows only the half bar:
  a fill ends on the one. The kicks are the ones the plate reacts to, so in
  the app a beat clock that keeps firing through a fill on its own
  prediction hides the fill from this. And no gap as long may have ended
  within the bar before (FILL_APART_BEATS, a bar of four and a half beat): a
  one-drop's kick comes once a bar, a waltz's once in three beats, and a
  tumbao's bass leaves two and a half in every bar, and by the gap alone every
  one of those was a fill's end, so the whole song was pressed at
  AFTER_FILL_GAIN and no fill in it could be told from the rest. (As long less
  FILL_LOOSE: a tumbao's gap is FILL_GAP_BEATS to the hair, so a player's few
  hundredths of a second put it under the mark in one bar and over it in the
  next.) That the kick
  before the gap had been close on the one before it was tried first, and let
  the tumbao through.

  Where the grid is unsure (no beat, no bar, a kick heard before the grid has
  gathered enough) every kick is 1, as though the setting were off: an
  accent on the wrong beat is worse than none, and the plate never goes
  still because the grid lost the bar.

  ONE_GAIN 1.25: at the squeeze's full a press is already the plate's
  biggest move, so the one is lifted by a quarter and not doubled; the
  contrast comes from the others falling away. THREE_GAIN 0.4: three is the
  half-bar, and a rock kick is on it; felt, not pressed.
*/
const ONE_GAIN = 1.25;
const AFTER_FILL_GAIN = 1.5;
const THREE_GAIN = 0.4;
const FILL_GAP_BEATS = 2.5, FILL_GAP_MAX_BEATS = 4.5, FILL_APART_BEATS = 4.5, FILL_LOOSE = 0.25;

/** A kick's weight by its place (`BarGrid.weighAt`): 1 when `amount` is 0 or the grid is unsure. */
export function accentGain(place: number | null, amount: number, afterFill = false): number {
  const a = Math.max(0, Math.min(1, amount));
  if (!(a > 0) || place === null) return 1;
  if (afterFill && (place === 0 || place === STRONG_BEAT)) return 1 + a * (AFTER_FILL_GAIN - 1);
  if (place === 0) return 1 + a * (ONE_GAIN - 1);
  if (place === STRONG_BEAT) return 1;
  if (place === 2) return 1 - a * (1 - THREE_GAIN);
  return 1 - a;
}

/**
 * The accent for the kicks as they come: remembers when the last one was, so
 * the one after a fill is known. `kick(grid, t, amount)` at each kick the
 * plate reacts to, on the grid's clock.
 */
export class Accent {
  private lastKick = -Infinity;
  private lastLongGap = -Infinity;
  private place: number | null = null;
  private afterFill = false;
  reset(): void { this.lastKick = -Infinity; this.lastLongGap = -Infinity; this.place = null; this.afterFill = false; }
  kick(grid: BarGrid, t: number, amount: number): number {
    this.hear(grid, t);
    return this.gain(amount);
  }
  /**
   * The last kick heard, at `amount`. Held from one kick to the next, so a
   * hand that is still coming up is not weighed again half way (`setMasters`
   * asks this every frame for the press that is a cord).
   */
  gain(amount: number): number { return accentGain(this.place, amount, this.afterFill); }
  hear(grid: BarGrid, t: number): void {
    // A clock that goes back is another song's, as the grid takes it.
    if (t < this.lastKick - 0.5) this.reset();
    this.place = grid.weighAt(t);
    const period = grid.now.period;
    const gap = t - this.lastKick;
    this.afterFill = period > 0 && gap >= FILL_GAP_BEATS * period && gap <= FILL_GAP_MAX_BEATS * period && t - this.lastLongGap > FILL_APART_BEATS * period;
    this.lastKick = t;
    if (gap >= (FILL_GAP_BEATS - FILL_LOOSE) * period) this.lastLongGap = t;
  }
}

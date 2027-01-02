/**
 * The groove: what kind of bar and beat this song has, past the three or four
 * beats and the heaviest half beat the grid already hears (barGrid.ts,
 * barEvidence.ts).
 *
 * What was asked. The owner, having seen the looks press on the heavy beat
 * and answer on the off-beat (PLAN.md 57-33, 57-34): "expand the menu of
 * music types and time signatures that we can detect and take advantage of."
 *
 * Why this is a list of measures and not a list of styles. barEvidence.ts
 * records what was tried: telling reggae from rock by the kick and snare's
 * pattern failed on recordings (of ninety-nine reggae recordings two looked
 * like a textbook one-drop), and measuring where the low end lands worked.
 * A style's name is a bundle of a few things a hand can use, and the same
 * few things turn up under many names. So the reading below holds those
 * things, each one something a hand on the plate does differently for:
 *
 *   beats, groups   how long the bar is and where it is stressed inside.
 *                   Five as three and two, seven as four and three. A hand
 *                   that turns once a bar turns once in five; the accent
 *                   falls on the one and, lighter, on the start of the
 *                   second group.
 *   split, swing    whether the beat divides in two or in three, and where
 *                   its "and" falls. A shuffle, swing, a twelve-eight blues
 *                   and six-eight are all a beat in three. The off-beat hand
 *                   (offbeat.ts) listens half way through the beat today, and
 *                   a shuffle's "and" is two thirds of the way.
 *   feel            the backbeat's pace against the beat. Half-time (trap,
 *                   dubstep, a heavy middle eight) has one snare a bar where
 *                   rock has two, and a two-beat (polka, punk, bluegrass) one
 *                   to every beat. The slow hands, a rock of the dish or a
 *                   drop's hold, go by the backbeat and not by the hats.
 *   floor           a kick as hard on every beat (house, disco, techno).
 *                   There is no heaviest beat to press on, and saying so is
 *                   different from not knowing.
 *   strikes         every place the low end comes down, heaviest first, where
 *                   the grid's `heavy` is only the first: the three strikes
 *                   of a tresillo (son, afrobeats, reggaeton's bass).
 *   phrase          bars to the phrase (four, eight, sixteen), which is how
 *                   long a hold after a drop lasts.
 *
 * Every field is null while the ear is unsure of it, each by itself, and null
 * is what a hand must take to mean "do as you did before this was heard": a
 * bar of four, a straight "and", a backbeat on two and four. A wrong five
 * would put the accent on a different beat every bar, which is worse than no
 * accent, so the ear says nothing rather than guess. That is the rule the
 * grid already keeps, and `npm run groove` holds this module to it twice: a
 * song with no beat at all must leave every field null, and no song may be
 * called something it is not for more than a twentieth of its length.
 *
 * ## Hearing bars of three, four, five and seven (PLAN.md 57-91)
 *
 * `BeatEar` keeps how like each beat is to the ones 1 to 14 beats back
 * (`BarGrid.beatLike`), fading with a half-life of about 46 beats. A bar of
 * five stands out at lags 5 and 10 (measured on the made songs: mean contrast
 * 0.47 to 0.69) and nowhere else (at most 0.09 on any other song with a beat);
 * seven stands out at lags 7 and 14 (0.48 to 0.58; at most 0.06 on any other
 * song with a beat, and 0.24 on the beatless `free` song). So five and seven
 * ask for a higher mark than three-or-four's 0.08: 0.30 to come on and 0.15 to
 * stay, once `LIKE_LEAST` (4) pairs fourteen apart have been compared.
 *
 * Where neither five nor seven is heard, three passes on the grid's own metre
 * only once the grid is sure of its one (`place !== null`), so a beatless song
 * whose `BeatEar.metre` wanders to 3 stays null. Four passes on the grid's
 * bar when sure (`place !== null`), covering house and two-beat whose beats
 * look much alike, OR when lags 4, 8 and 12 stand at least 0.20 over the
 * non-four lags (0.10 to stay) with `LIKE_LEAST` pairs twelve apart: on
 * twelve-eight, whose kick on the last triplet of two makes the grid slip
 * once and drop `place` to 46 % of the song, lags 4, 8 and 12 stay 0.29 to
 * 0.44 above the rest for 76 % of the song.
 *
 * ## Finding the one and the groups inside five and seven
 *
 * The grid stays "not yet the bar" on five and seven, so this module folds
 * two cues per beat modulo 5 and modulo 7 (`BarFold`, decay 0.993 a beat, the
 * grid's own):
 *
 *   1. The low end's rise at each beat (kick band amplitude, `beatAt - 0.03`
 *      to `beatAt + 0.25 * period`), not its loudness because basses ring over.
 *      In the made fives and sevens — and in most real ones — the kick starts
 *      each group, so the two group starts stand far above the third heaviest
 *      beat (paired t of 5.9 to 26.1, lighter share 0.26 to 0.81). Requiring
 *      each group to hold at least two beats (`2 <= gap <= beats - 2`) keeps a
 *      half-speed count of a fast five (where the two kicks land one slow beat
 *      apart) from guessing a bogus split.
 *   2. Which of those two group starts is the one. On kick rise alone the
 *      1.0 vs 0.85 difference is comparable to a drummer's hit-to-hit spread,
 *      so on seven-three-four the second start leads for long stretches. As
 *      `barEvidence.ts` measured for three and four, the chord changes on the
 *      one: folding the two-beat chroma change (`notesChange(j, 2)`) puts the
 *      one clearly ahead (paired t of 4.6 to 10.3 on all four made songs).
 *      When the note change is not yet clear (`|t| < 1.5`), a clear kick-rise
 *      advantage (`t >= 2.2`, lighter share `>= 0.06`) still breaks the tie
 *      for songs played on one chord.
 *
 * `feel`, `floor` and `strikes` live in `grooveFeel.ts` (`GrooveFeelEar`,
 * PLAN.md 57-93) so this file stays well under 40 KB.
 *
 * The remaining fields (`split`, `swing`, `phrase`) stay null until their
 * items (57-92, 57-94).
 *
 * Not listened for, and why: fast uneven bars counted in eighths (a 7/8 as
 * two, two and three, the aksak rhythms of the Balkans and Turkey), because
 * their beats are not the same length and the grid's beat is; and a clave's
 * two-bar pattern, because nothing on the plate yet lasts two bars. Both are
 * in the plan (57-98).
 */
import type { AudioReading } from './audioFeatures.ts';
import { BarFold, mod } from './barEvidence.ts';
import { type BarGrid, MIN_BEAT_CONFIDENCE } from './barGrid.ts';
import { GrooveFeelEar } from './grooveFeel.ts';

/** The backbeat's pace: one a bar of four, two a bar, or one to every beat. */
export type Feel = 'half' | 'even' | 'double';

/** Beats from one backbeat to the next, for each feel. */
export const BACKBEAT_BEATS: Readonly<Record<Feel, number>> = { half: 4, even: 2, double: 1 };

/**
 * How many bars a count of five or seven is kept once this ear stops being
 * sure of it (57-95b), before the grid goes back to what it counts by itself.
 * A fill, a break or a verse without its bass leaves the ear unsure for a bar
 * or two while the song is still in five, and a Swirl that stopped going round
 * for that would be wrong twice, out and back again. Four because that is the
 * shortest phrase: after it the song has more likely changed than paused. A
 * choice and not a measurement, so it is written here once, and
 * `npm run grooveuses` (group `lapse`) reads it from here.
 */
export const COUNT_KEPT_BARS = 4;

export interface GrooveNow {
  /** Beats in the bar, where the ear is sure of it. Null while unsure, when the grid's own `beats` stands. */
  beats: 3 | 4 | 5 | 7 | null;
  /**
   * The beats that begin a group inside a bar of five or seven, the one first:
   * [0, 3] is three and two, [0, 2] two and three, [0, 4] four and three.
   * Null in a bar of three or four, and while unsure.
   */
  groups: readonly number[] | null;
  /** Whether the beat divides in two (straight) or in three (a shuffle, swing, twelve-eight, six-eight). */
  split: 2 | 3 | null;
  /** Where in the beat the "and" falls: 0.5 straight, 0.667 a true triplet, between them for a light swing. */
  swing: number | null;
  /** The backbeat's pace against the grid's beat (`BACKBEAT_BEATS`). */
  feel: Feel | null;
  /** True where the kick is as hard on every beat; false where some beats carry more than others. */
  floor: boolean | null;
  /** Where in the bar the low end comes down, in beats from the one (1.5 is the "and" of two), heaviest first. */
  strikes: readonly number[] | null;
  /** Bars to the phrase: 4, 8 or 16. */
  phrase: number | null;
}

const KICK_BAND = 1;
const SNARE_BAND = 3;
const NOTES = 12;
const LIKE_LEAST = 4;
const METRE_LAG = 12;
const SEVEN_LAG = 14;
// Five and seven demand higher contrast than three's 0.08 so beatless music
// and other bars stay silent while all made fives (0.47-0.69) and sevens
// (0.48-0.58) clear with wide margin.
const ODD_ON = 0.30, ODD_OFF = 0.15;
// Four-beat likeness contrast (4, 8, 12 against the non-four lags): clears
// twelve-eight (0.29-0.44) while staying above waltz (0.05-0.08), five (<=0.02),
// seven (<=-0.07) and free seed 1 (<=0.13).
const FOUR_ON = 0.20, FOUR_OFF = 0.10;
const FOLD_DECAY = 0.993;
const HEFT_TOP = 8;
const KICK_FLOOR_AMP = 10 ** (-70 / 20);
const KICK_THERE_RATIO = 10 ** (-12 / 20);
const KICK_HOLD_BEATS = 3;
// Marks for the two group starts standing clear of the third heaviest beat.
const GROUP_STAND_ON = 3.0, GROUP_STAND_OFF = 2.0;
const GROUP_LIGHTER_ON = 0.15, GROUP_LIGHTER_OFF = 0.10;
// Marks for ordering the two group starts to find the one: matches barGrid.ts.
const ONE_SURE_ON = 2.2, ONE_SURE_OFF = 1.5;
const RISE_TIE_LIGHTER_ON = 0.06, RISE_TIE_LIGHTER_OFF = 0.04;
const SLIP = 0.2, TEMPO_SLIP = 0.04;
// Ring sizes: 1024 frames holds ~17 s at 60 Hz (~8.5 s at 120 Hz); 16 beats
// covers the two-beat chroma window and beat-advance interpolation with room.
const FRAME_CAP = 1024;
const BEAT_CAP = 16;

// Pre-allocated group answers so listening allocates nothing per frame and
// keeps the same array reference while the grouping does not change.
const GROUPS_5: readonly (readonly number[] | null)[] = [null, null, [0, 2], [0, 3], null];
const GROUPS_7: readonly (readonly number[] | null)[] = [null, null, [0, 2], [0, 3], [0, 4], [0, 5], null];

const groupsTuple = (m: 5 | 7, g2: number): readonly number[] | null => (m === 5 ? GROUPS_5[g2] : GROUPS_7[g2]) ?? null;

export class Groove {
  /** What is heard now. One object for the life of the ear: read it, never keep it. */
  readonly now: GrooveNow = { beats: null, groups: null, split: null, swing: null, feel: null, floor: null, strikes: null, phrase: null };

  // Frame ring for measuring per-beat low-end rise, snare-band rise and unit chroma.
  private readonly frameT = new Float64Array(FRAME_CAP);
  private readonly frameLow = new Float64Array(FRAME_CAP);
  private readonly frameSnare = new Float64Array(FRAME_CAP);
  private readonly frameChroma = new Float64Array(FRAME_CAP * NOTES);
  private frameHead = 0;
  private frameCount = 0;
  private lastTime = -Infinity;

  // Beat numbering aligned to the grid's `beatAt` / `period`.
  private anchorAt: number | null = null;
  private anchorPeriod = 0;
  private anchorIndex = 0;
  private lastAgreeTime = -Infinity;
  private lastLikes12 = 0;
  private lastLikes14 = 0;

  // Recent beats awaiting their rise (0.25 period after) and chroma (1 period after) windows.
  private readonly beatIdx = new Float64Array(BEAT_CAP).fill(-Infinity);
  private readonly beatT = new Float64Array(BEAT_CAP);
  private readonly beatPeriod = new Float64Array(BEAT_CAP);
  private nextRiseAt = 0;
  private nextNoteAt = 0;
  private lastKickBeat = -Infinity;
  private recentKickPeak = 0;
  private riseMean = 0;

  // Per-beat unit chroma vectors for two-beat change (`notesChange(j, 2)`).
  private readonly chromaBuf = new Float64Array(BEAT_CAP * NOTES);
  private readonly chromaIdx = new Float64Array(BEAT_CAP).fill(-Infinity);
  private readonly tmpChroma = new Float64Array(NOTES);

  // Folded evidence modulo 5 and 7: low-end rise picks the two group starts;
  // two-beat chroma change (or clear kick-rise excess) picks which is the one.
  private readonly riseFold5 = new BarFold(5, FOLD_DECAY);
  private readonly riseFold7 = new BarFold(7, FOLD_DECAY);
  private readonly noteFold5 = new BarFold(5, FOLD_DECAY);
  private readonly noteFold7 = new BarFold(7, FOLD_DECAY);
  private readonly feelEar = new GrooveFeelEar();

  // Hysteresis state for the heard bar length and grouping.
  private oddBar: 0 | 5 | 7 = 0;
  private fourByLike = false;
  private groupA = -1;
  private groupB = -1;

  /** Another song: everything heard of the last one is let go. */
  reset(): void {
    this.frameHead = 0;
    this.frameCount = 0;
    this.lastTime = -Infinity;
    this.forgetBar();
    const now = this.now;
    now.beats = null; now.groups = null; now.split = null; now.swing = null;
    now.feel = null; now.floor = null; now.strikes = null; now.phrase = null;
  }

  private forgetBar(): void {
    this.anchorAt = null;
    this.anchorPeriod = 0;
    this.anchorIndex = 0;
    this.lastAgreeTime = -Infinity;
    this.lastLikes12 = 0;
    this.lastLikes14 = 0;
    this.beatIdx.fill(-Infinity);
    this.nextRiseAt = 0;
    this.nextNoteAt = 0;
    this.lastKickBeat = -Infinity;
    this.recentKickPeak = 0;
    this.riseMean = 0;
    this.chromaIdx.fill(-Infinity);
    this.riseFold5.forget();
    this.riseFold7.forget();
    this.noteFold5.forget();
    this.noteFold7.forget();
    this.feelEar.forget();
    this.oddBar = 0;
    this.fourByLike = false;
    this.groupA = -1;
    this.groupB = -1;
    this.now.beats = null;
    this.now.groups = null;
    this.now.feel = null;
    this.now.floor = null;
    this.now.strikes = null;
  }

  /**
   * One reading, after the grid has had it (`grid.update`) and on the same
   * clock. Today this fills `beats` (3, 4, 5 or 7), `groups` (for five and
   * seven), `feel`, `floor` and `strikes`; `split`, `swing` and `phrase` stay
   * null until PLAN.md 57-92 and 57-94.
   */
  listen(reading: AudioReading, time: number, grid: BarGrid): void {
    if (this.lastTime > -Infinity && (time < this.lastTime - 0.5 || time > this.lastTime + 5)) this.reset();
    this.lastTime = time;
    if (!reading || !reading.db) {
      this.oddBar = 0;
      this.fourByLike = false;
      this.feelEar.clearLive();
      this.now.beats = null;
      this.now.groups = null;
      this.now.feel = null;
      this.now.floor = null;
      this.now.strikes = null;
      return;
    }
    this.pushFrame(time, reading);

    const g = grid.now;
    const likes12 = grid.beatLikeCount(METRE_LAG);
    const likes14 = grid.beatLikeCount(SEVEN_LAG);
    // `likes` only grows between resets/forgets (0.985 * x + 1 >= x for x <= 66.7),
    // so any drop means the grid threw away its old count after a slip or reset.
    if (likes12 < this.lastLikes12 - 1e-6 || likes14 < this.lastLikes14 - 1e-6) this.forgetBar();
    this.lastLikes12 = likes12;
    this.lastLikes14 = likes14;

    if (!(g.period > 0) || g.beatAt === null || g.beatConfidence < MIN_BEAT_CONFIDENCE) {
      this.oddBar = 0;
      this.fourByLike = false;
      this.groupA = -1;
      this.groupB = -1;
      this.feelEar.clearLive();
      this.now.beats = null;
      this.now.groups = null;
      this.now.feel = null;
      this.now.floor = null;
      this.now.strikes = null;
      return;
    }

    this.trackBeats(time, g.beatAt, g.period);

    let beats: 3 | 4 | 5 | 7 | null = null;
    if (likes14 >= LIKE_LEAST) {
      const s5 = this.scoreFive(grid);
      const s7 = this.scoreSeven(grid);
      const on5 = s5 > (this.oddBar === 5 ? ODD_OFF : ODD_ON);
      const on7 = s7 > (this.oddBar === 7 ? ODD_OFF : ODD_ON);
      if (on5 && (!on7 || s5 >= s7)) this.oddBar = 5;
      else if (on7) this.oddBar = 7;
      else this.oddBar = 0;
    } else {
      this.oddBar = 0;
    }

    if (this.oddBar === 5 || this.oddBar === 7) {
      this.fourByLike = false;
      beats = this.oddBar;
    } else if (g.beats === 3 && g.place !== null) {
      this.fourByLike = false;
      beats = 3;
    } else if (g.beats === 4) {
      if (likes12 >= LIKE_LEAST) {
        const s4 = this.scoreFour(grid);
        this.fourByLike = s4 > (this.fourByLike ? FOUR_OFF : FOUR_ON);
      } else {
        this.fourByLike = false;
      }
      beats = g.place !== null || this.fourByLike ? 4 : null;
    } else {
      this.fourByLike = false;
    }

    this.now.beats = beats;
    this.now.groups = beats === 5 || beats === 7 ? this.pickGroups(beats) : ((this.groupA = -1), (this.groupB = -1), null);
    this.now.feel = this.feelEar.pickFeel(beats);
    this.now.floor = this.feelEar.pickFloor(beats, this.anchorIndex, this.lastKickBeat, this.riseFold5, this.riseFold7);
    this.now.strikes = this.feelEar.pickStrikes(beats, this.anchorIndex, g.place, g.half, this.groupA, this.now.floor, this.now.strikes);
  }

  private pushFrame(time: number, reading: AudioReading): void {
    const slot = (this.frameHead + this.frameCount) % FRAME_CAP;
    this.frameT[slot] = time;
    this.frameLow[slot] = 10 ** (reading.db[KICK_BAND] / 20);
    this.frameSnare[slot] = 10 ** (reading.db[SNARE_BAND] / 20);
    const ch = reading.chroma, base = slot * NOTES;
    for (let k = 0; k < NOTES; k++) this.frameChroma[base + k] = ch ? ch[k] : 0;
    if (this.frameCount === FRAME_CAP) this.frameHead = (this.frameHead + 1) % FRAME_CAP;
    else this.frameCount++;
  }

  private slotAt(i: number): number { return (this.frameHead + i) % FRAME_CAP; }

  private seek(t: number): number {
    let a = 0, b = this.frameCount;
    while (a < b) {
      const m = (a + b) >> 1;
      if (this.frameT[this.slotAt(m)] < t) a = m + 1;
      else b = m;
    }
    return a;
  }

  private trackBeats(time: number, beatAt: number, period: number): void {
    if (this.anchorAt === null) {
      this.anchorAt = beatAt;
      this.anchorPeriod = period;
      this.anchorIndex = 0;
      this.lastAgreeTime = time;
      this.recordBeat(0, beatAt, period);
      this.nextRiseAt = 0;
      this.nextNoteAt = 0;
    } else {
      const moved = (beatAt - this.anchorAt) / this.anchorPeriod;
      const step = Math.round(moved);
      const agrees = Math.abs(moved - step) <= SLIP && Math.abs(period - this.anchorPeriod) <= TEMPO_SLIP * period;
      if (!agrees) {
        // An early beat locked at a slightly wrong tempo (tresillo, waltz) can
        // disagree with the settled grid forever without `beatLikeCount` dropping;
        // re-anchor once disagreement persists past four beats (3 s floor) so
        // tracking recovers without wiping healthy folds during a brief slip.
        if (this.lastAgreeTime > -Infinity && time - this.lastAgreeTime > Math.max(3.0, 4 * period)) {
          this.forgetBar();
          this.anchorAt = beatAt;
          this.anchorPeriod = period;
          this.anchorIndex = 0;
          this.lastAgreeTime = time;
          this.recordBeat(0, beatAt, period);
          this.nextRiseAt = 0;
          this.nextNoteAt = 0;
        }
        return;
      }
      this.lastAgreeTime = time;
      if (step > 0) {
        const prev = this.anchorIndex;
        const next = prev + step;
        for (let b = prev + 1; b <= next; b++) {
          this.recordBeat(b, beatAt - (next - b) * period, period);
        }
        this.anchorIndex = next;
        this.anchorAt = beatAt;
        this.anchorPeriod = period;
      } else {
        this.anchorAt = beatAt;
        this.anchorPeriod = period;
      }
    }

    while (this.nextRiseAt <= this.anchorIndex) {
      const b = this.nextRiseAt, slot = mod(b, BEAT_CAP);
      if (this.beatIdx[slot] !== b) { this.nextRiseAt++; continue; }
      const bt = this.beatT[slot], bp = this.beatPeriod[slot];
      if (time < bt + 0.25 * bp) break;
      this.foldRise(b, bt, bp);
      this.nextRiseAt++;
    }

    while (this.nextNoteAt <= this.anchorIndex) {
      const b = this.nextNoteAt, slot = mod(b, BEAT_CAP);
      if (this.beatIdx[slot] !== b) { this.nextNoteAt++; continue; }
      const bt = this.beatT[slot], bp = this.beatPeriod[slot];
      if (time < bt + bp) break;
      this.foldNote(b, bt, bp);
      this.feelEar.foldBeat(b, bt, bp, this.frameT, this.frameLow, this.frameSnare, this.frameHead, this.frameCount, FRAME_CAP);
      this.nextNoteAt++;
    }
  }

  private recordBeat(index: number, t: number, period: number): void {
    const slot = mod(index, BEAT_CAP);
    this.beatIdx[slot] = index;
    this.beatT[slot] = t;
    this.beatPeriod[slot] = period;
  }

  private foldRise(index: number, beatAt: number, period: number): void {
    const from = beatAt - 0.03, to = beatAt + 0.25 * period;
    let low = Infinity, rise = 0, peak = 0;
    for (let i = this.seek(from - 0.05); i < this.frameCount; i++) {
      const s = this.slotAt(i), t = this.frameT[s];
      if (t > to) break;
      const amp = this.frameLow[s];
      if (t < from + 0.02 && amp < low) low = amp;
      if (t >= from) {
        if (amp - low > rise) rise = amp - low;
        if (amp > peak) peak = amp;
      }
    }
    this.recentKickPeak = Math.max(peak, this.recentKickPeak * 0.96);
    if (peak >= KICK_FLOOR_AMP && peak >= this.recentKickPeak * KICK_THERE_RATIO) this.lastKickBeat = index;
    if (index - this.lastKickBeat > KICK_HOLD_BEATS) return;
    this.riseMean = this.riseMean > 0 ? 0.98 * this.riseMean + 0.02 * rise : rise;
    const x = this.riseMean > 0 ? Math.min(HEFT_TOP, rise / this.riseMean) : 0;
    this.riseFold5.add(index, x);
    this.riseFold7.add(index, x);
    this.feelEar.addBeatRise(index, x);
  }

  private foldNote(index: number, beatAt: number, period: number): void {
    const c = this.tmpChroma;
    for (let k = 0; k < NOTES; k++) c[k] = 0;
    for (let i = this.seek(beatAt + 0.04); i < this.frameCount; i++) {
      const s = this.slotAt(i);
      if (this.frameT[s] >= beatAt + period) break;
      const base = s * NOTES;
      for (let k = 0; k < NOTES; k++) c[k] += this.frameChroma[base + k];
    }
    let len = 0;
    for (let k = 0; k < NOTES; k++) len += c[k] * c[k];
    len = Math.sqrt(len) || 1;
    const dst = mod(index, BEAT_CAP), dstBase = dst * NOTES;
    for (let k = 0; k < NOTES; k++) this.chromaBuf[dstBase + k] = c[k] / len;
    this.chromaIdx[dst] = index;

    const j = index - 1;
    const sm1 = mod(j - 1, BEAT_CAP), sp0 = mod(j, BEAT_CAP);
    if (this.chromaIdx[sm1] === j - 1 && this.chromaIdx[sp0] === j) {
      let d1 = 0;
      for (let k = 0; k < NOTES; k++) d1 += Math.abs(this.chromaBuf[sp0 * NOTES + k] - this.chromaBuf[sm1 * NOTES + k]);
      this.feelEar.addChromaChange1(j, d1);
    }

    const sm2 = mod(j - 2, BEAT_CAP), sp1 = mod(j + 1, BEAT_CAP);
    if (this.chromaIdx[sm2] !== j - 2 || this.chromaIdx[sm1] !== j - 1 || this.chromaIdx[sp0] !== j || this.chromaIdx[sp1] !== j + 1) return;
    let d2 = 0;
    for (let k = 0; k < NOTES; k++) {
      d2 += Math.abs((this.chromaBuf[sp0 * NOTES + k] + this.chromaBuf[sp1 * NOTES + k] - this.chromaBuf[sm1 * NOTES + k] - this.chromaBuf[sm2 * NOTES + k]) / 2);
    }
    this.noteFold5.add(j, d2);
    this.noteFold7.add(j, d2);
  }

  private scoreFive(grid: BarGrid): number {
    const own = (grid.beatLike(5) + grid.beatLike(10)) / 2;
    let other = 0;
    for (let lag = 1; lag <= SEVEN_LAG; lag++) if (lag !== 5 && lag !== 10) other += grid.beatLike(lag);
    return own - other / 12;
  }

  private scoreSeven(grid: BarGrid): number {
    const own = (grid.beatLike(7) + grid.beatLike(14)) / 2;
    let other = 0;
    for (let lag = 1; lag <= SEVEN_LAG; lag++) if (lag !== 7 && lag !== 14) other += grid.beatLike(lag);
    return own - other / 12;
  }

  private scoreFour(grid: BarGrid): number {
    const own = (grid.beatLike(4) + grid.beatLike(8) + grid.beatLike(12)) / 3;
    let other = 0;
    for (let lag = 1; lag <= SEVEN_LAG; lag++) if (lag !== 2 && lag !== 4 && lag !== 8 && lag !== 12) other += grid.beatLike(lag);
    return own - other / 10;
  }

  private pickGroups(m: 5 | 7): readonly number[] | null {
    const rf = m === 5 ? this.riseFold5 : this.riseFold7;
    const nf = m === 5 ? this.noteFold5 : this.noteFold7;
    // Top three places by fading low-end rise, without allocating.
    let a = -1, b = -1, c = -1;
    let sa = -Infinity, sb = -Infinity, sc = -Infinity;
    for (let q = 0; q < m; q++) {
      const s = rf.sumAt(q);
      if (s > sa) { c = b; sc = sb; b = a; sb = sa; a = q; sa = s; }
      else if (s > sb) { c = b; sc = sb; b = q; sb = s; }
      else if (s > sc) { c = q; sc = s; }
    }
    if (a < 0 || b < 0 || c < 0) { this.groupA = -1; this.groupB = -1; return null; }
    const gap = mod(b - a, m);
    if (gap < 2 || gap > m - 2) { this.groupA = -1; this.groupB = -1; return null; }
    const heldSame = this.groupA === a && this.groupB === b;
    const heldFlip = this.groupA === b && this.groupB === a;
    const heldPair = heldSame || heldFlip;
    const tbc = rf.over(b, c), lcb = rf.lighter(c, b);
    if (tbc < (heldPair ? GROUP_STAND_OFF : GROUP_STAND_ON) || lcb < (heldPair ? GROUP_LIGHTER_OFF : GROUP_LIGHTER_ON)) {
      this.groupA = -1; this.groupB = -1;
      return null;
    }

    const tn = nf.over(a, b);
    const tr = rf.over(a, b);
    const lr = rf.lighter(b, a);
    let first = -1, second = -1;
    if (Math.abs(tn) >= (heldPair ? ONE_SURE_OFF : ONE_SURE_ON)) {
      first = tn > 0 ? a : b;
      second = tn > 0 ? b : a;
    } else if (tr >= (heldSame ? ONE_SURE_OFF : ONE_SURE_ON) && lr >= (heldSame ? RISE_TIE_LIGHTER_OFF : RISE_TIE_LIGHTER_ON)) {
      first = a;
      second = b;
    } else {
      this.groupA = -1; this.groupB = -1;
      return null;
    }
    this.groupA = first;
    this.groupB = second;
    return groupsTuple(m, mod(second - first, m));
  }
}

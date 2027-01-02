/**
 * The count that jumped: hearing that a song skipped a beat, and putting the
 * count back (PLAN.md 57-96b).
 *
 * ## What was reported
 *
 * After a skip in a song (a DJ's cut, a beat dropped by a band, a seek) or a
 * silence of a few seconds, the off-beat hand never came back: on the made
 * songs of `npm run countjump`, a beat cut out at thirty seconds left it at
 * 0 % of its off-beats to the end of the minute.
 *
 * ## What was wrong
 *
 * The grid (barGrid.ts) numbers the beats and folds what each one holds on its
 * number modulo four, fading by half in a hundred beats. A cut of a part of a
 * beat throws the grid off its phase, which it notices. A cut of a whole beat
 * does not: every beat still lands where a beat is due, and only the numbers
 * are wrong, by one. From then on two counts are folded on top of each other,
 * the old one with up to a hundred beats behind it, and nothing stands out
 * until the new one has as many: a minute, at 120 bpm. All that time the one
 * is unknown or, worse, is the old one, a beat out.
 *
 * ## What is done
 *
 * 1. **The jump is heard.** The shape of a bar, how hard the low end and the
 *    middle come down on each of its half beats, is kept in two parts: the
 *    last JUMP_BEATS beats, and those before them. Turned by one, two or three
 *    beats, the new part is laid over the old. Where a turn fits well
 *    (JUMP_FIT) and no turn does not (worse by JUMP_BETTER), the count has
 *    jumped by that much: the grid's numbers are moved, and the evidence is
 *    what it was before the jump, with the last beats told again under their
 *    right numbers. Nothing is forgotten, so the one is known again within two
 *    bars. The jump was rarely just JUMP_BEATS beats back, so the last
 *    KEPT_APART are kept out of the long count, and the jump is put where they
 *    lie closest to the shape (`since`). At first the newest eight were moved
 *    and the one or two before them stayed on the wrong beats: a one-drop cut
 *    by a beat twice had a kick among its chops, lost the chop on two for good,
 *    and met 6 of its last 12. Each part's own mean is taken out and the fit is a correlation, so a
 *    louder chorus is not a jump.
 *
 *    Kick and snare alternating make a bar whose halves are nearly alike. There
 *    a turn by one fits no better than by three (JUMP_ALONE), so which beat is
 *    the one cannot be said, and only what the two turns share, which beats the
 *    low end lands on, is kept. The one is learned again. The off-beat hand
 *    needs no more than that.
 *
 *    A bar of seven counted in fours is out by one at each of its bar lines, and
 *    was taken for a song that skips once a bar: seventeen jumps in a minute of
 *    a made seven, each of which spoiled the likeness that seven is heard by
 *    (`npm run groove`). So a jump is asked about only in a song heard to go
 *    round in the bars it is counted in (`BeatEar.goesRoundIn`).
 *
 * 2. **The last bars against the long count**, for the jump the shape did not
 *    show (a fill at the cut, a new part of the song):
 *     - if the one had been known, and the last ONE_WINDOW beats alone are sure
 *       (ONE_SURE) of another, theirs is taken;
 *     - if the last PAIR_WINDOW beats alone have the low end on another pair of
 *       places, half a bar apart, than the long count has, theirs is taken. One
 *       made song cut nine seconds in (by 1.4 beats) is brought back by this
 *       alone: its grid is young, its window kept, and its evidence mixed.
 *
 * ## Measured
 *
 * On 626 recordings with marked beats which nothing here was tuned on (half of
 * 1,251; private, so only the numbers are here), each with one beat cut out at
 * thirty seconds, in the sixteen seconds from there and then to the minute:
 *
 *                                      before        after
 *   off-beat hits right / wrong      73 / 190     597 / 196    30 to 46 s
 *                                   977 / 192    2795 / 418    46 s on
 *   the one right, songs             2.2 %        13.8 %       30 to 46 s
 *                                   10.4 %        29.1 %       46 s on
 *   the one right, drum takes        4.5 %        26.8 %       30 to 46 s
 *                                   19.6 %        57.7 %       46 s on
 *
 * and with nothing cut, 46 s on: hits 2909 / 456 before and 3000 / 455 after;
 * the one right on 37.8 % before and 37.4 % after for the songs, 63.0 % and
 * 58.8 % for the drum takes, whose tempo wanders and whose fills are long (on
 * the half it was tuned on, 35.7 and 35.0 %, 64.6 and 64.8 %).
 *
 * ## Tried, and not kept
 *
 * Dropping everything once the one had been lost for twenty-four beats: it
 * threw away true counts in breakdowns. The window against the long count with
 * no shape (2. alone): right, but six bars late. A shorter shape of four beats
 * heard jumps in every fill.
 *
 * The numbers. JUMP_LEAST: beats before the last ones there must be for a shape
 * to compare with. SHAPE_LEAST: the share the newest beat has in the long
 * shape, so that a verse's shape gives way to a chorus's in some twenty bars.
 *
 * Pure, and nothing is allocated after the start.
 */
import { BarFold, mod } from './barEvidence.ts';
import { OffbeatEar } from './offbeat.ts';

const JUMP_BEATS = 8, JUMP_LEAST = 16, KEPT_APART = 12;
const JUMP_FIT = 0.85, JUMP_BETTER = 0.3, JUMP_ALONE = 0.1;
const SHAPE_LEAST = 0.05, SHAPE_HEARD = 3;
const ONE_WINDOW = 24, ONE_SURE = 2.6;
const PAIR_WINDOW = 12, PAIR_SURE = 3, PAIR_HEAVIER = 0.15;
/** A beat in the ring: its number, its evidence for the one, then the low end's rise on it and on its "and", and the middle's. */
const STRIDE = 6, RING = 32;

/** What is heard under one count: the folds and the off-beat's ear. */
class Count {
  readonly fours: BarFold;
  readonly threes: BarFold;
  readonly heft4: BarFold;
  readonly heft3: BarFold;
  constructor(decay: number, heftDecay: number) {
    this.fours = new BarFold(4, decay);
    this.threes = new BarFold(3, decay);
    this.heft4 = new BarFold(8, heftDecay);
    this.heft3 = new BarFold(6, heftDecay);
  }
  forget(): void {
    this.fours.forget();
    this.threes.forget();
    this.heft4.forget();
    this.heft3.forget();
  }
}

export class BarRecount {
  /** The last bars' own count, when `wants` has said to take it. */
  readonly last: Count;
  /** How many beats it was made from. */
  private span = ONE_WINDOW;

  // Everything but the last KEPT_APART beats, under the count as it was.
  private readonly before: Count;
  private readonly beforeOffbeat = new OffbeatEar();
  private beforeBeats = 0;
  // Its shape, for a bar of four beats and of three: the low end at each half
  // beat, then the middle; and how often each has been heard.
  private readonly shape = [new Float64Array(16), new Float64Array(12)];
  private readonly shapeHeard = [new Float64Array(8), new Float64Array(6)];
  private readonly recent = new Float64Array(16);
  private readonly recentHeard = new Float64Array(8);
  private readonly fit = new Float64Array(4);

  private readonly ring = new Float64Array(RING * STRIDE);
  private beats = 0;
  private knewOne = false;

  constructor(decay: number, heftDecay: number) {
    this.last = new Count(decay, heftDecay);
    this.before = new Count(decay, heftDecay);
  }

  forget(): void {
    this.before.forget();
    this.beforeOffbeat.forget();
    this.beforeBeats = 0;
    for (let b = 0; b < 2; b++) { this.shape[b].fill(0); this.shapeHeard[b].fill(0); }
    this.beats = 0;
    this.knewOne = false;
  }

  /** One beat, as the grid folded it: `told` is `BeatEar.told`. */
  add(at: number, evidence: number, told: Float64Array): void {
    const r = this.ring;
    if (this.beats >= KEPT_APART) this.settle(this.slot(KEPT_APART));
    this.beats++;
    const o = this.slot(1);
    r[o] = at;
    r[o + 1] = evidence;
    for (let i = 0; i < 4; i++) r[o + 2 + i] = told[i];
  }

  /** Where in the ring the beat `back` from the end is (1 is the last). */
  private slot(back: number): number { return ((this.beats - back) % RING) * STRIDE; }

  /** A beat leaves the last ones for all those before. */
  private settle(o: number): void {
    const r = this.ring, at = r[o];
    this.tell(this.before, o);
    this.beforeBeats++;
    for (let h = 0; h < 2; h++) {
      const half = 2 * at + h;
      this.beforeOffbeat.learn(half, r[o + 4 + h]);
      for (let b = 0; b < 2; b++) {
        const halves = b ? 6 : 8, p = mod(half, halves), shape = this.shape[b];
        const share = Math.max(SHAPE_LEAST, 1 / ++this.shapeHeard[b][p]);
        shape[p] += (r[o + 2 + h] - shape[p]) * share;
        shape[halves + p] += (r[o + 4 + h] - shape[halves + p]) * share;
      }
    }
  }

  private tell(count: Count, o: number): void {
    const r = this.ring, at = r[o];
    count.fours.add(at, r[o + 1]);
    count.threes.add(at, r[o + 1]);
    for (let h = 0; h < 2; h++) { count.heft4.add(2 * at + h, r[o + 2 + h]); count.heft3.add(2 * at + h, r[o + 2 + h]); }
  }

  /** How many beats the count must move on by to be right again, or 0. The last beats are renumbered here; the grid moves its own. */
  jumped(beats: number): number {
    if (this.beforeBeats < JUMP_LEAST || this.beats < JUMP_BEATS) return 0;
    if (!this.turns(beats)) return 0;
    const fit = this.fit;
    let s = 0;
    for (let q = 1; q < beats; q++) if (fit[q] > fit[s]) s = q;
    if (!s || fit[s] < JUMP_FIT || fit[s] - fit[0] < JUMP_BETTER) return 0;
    for (let k = this.since(beats, s); k >= 1; k--) this.ring[this.slot(k)] += s;
    // The turn it could be taken for: half a bar on in four, the other one in three.
    const other = beats === 3 ? 3 - s : (s + 2) % 4;
    if (other && fit[s] - fit[other] < JUMP_ALONE) { this.before.fours.forget(); this.before.threes.forget(); }
    return s;
  }

  /**
   * How many beats ago the song jumped by `s`: of the beats kept apart, the
   * newest so many that, turned, and with the rest left as they are, they lie
   * closest to the shape.
   */
  private since(beats: number, s: number): number {
    const r = this.ring, b = beats === 3 ? 1 : 0, was = this.shape[b], halves = 2 * beats, held = Math.min(KEPT_APART, this.beats);
    let low = 0, mid = 0;
    for (let p = 0; p < halves; p++) { low += was[p]; mid += was[halves + p]; }
    let sum = 0, least = Infinity, best = JUMP_BEATS;
    for (let k = 1; k <= held; k++) {
      const o = this.slot(k);
      for (let h = 0; h < 2; h++) {
        const stay = mod(2 * r[o] + h, halves), turn = (stay + 2 * s) % halves, x = r[o + 2 + h], y = r[o + 4 + h];
        sum += (((x - was[turn]) ** 2 - (x - was[stay]) ** 2)) / (low * low) + (((y - was[halves + turn]) ** 2 - (y - was[halves + stay]) ** 2)) / (mid * mid);
      }
      if (sum < least) { least = sum; best = k; }
    }
    return best;
  }

  /** How well the last beats fit the shape of those before, turned by 0, 1, 2 (and 3) beats, in `fit`. False where there is nothing to go by. */
  private turns(beats: number): boolean {
    const b = beats === 3 ? 1 : 0, halves = 2 * beats;
    const was = this.shape[b], now = this.recent, heard = this.recentHeard, r = this.ring;
    now.fill(0);
    heard.fill(0);
    for (let k = 1; k <= JUMP_BEATS; k++) {
      const o = this.slot(k);
      for (let h = 0; h < 2; h++) {
        const p = mod(2 * r[o] + h, halves);
        heard[p]++;
        now[p] += r[o + 2 + h];
        now[halves + p] += r[o + 4 + h];
      }
    }
    for (let p = 0; p < halves; p++) {
      if (!heard[p] || this.shapeHeard[b][p] < SHAPE_HEARD) return false;
      now[p] /= heard[p];
      now[halves + p] /= heard[p];
    }
    for (let s = 0; s < beats; s++) {
      let xy = 0, xx = 0, yy = 0;
      for (let band = 0; band < 2 * halves; band += halves) {
        let nowMean = 0, wasMean = 0;
        for (let p = 0; p < halves; p++) { nowMean += now[band + p] / halves; wasMean += was[band + p] / halves; }
        if (!(nowMean > 0) || !(wasMean > 0)) return false;
        // Each band in units of its own mean, or the louder would be all there is.
        for (let p = 0; p < halves; p++) {
          const x = (now[band + p] - nowMean) / wasMean, y = was[band + (p + 2 * s) % halves] / wasMean - 1;
          xy += x * y; xx += x * x; yy += y * y;
        }
      }
      const size = Math.sqrt(xx * yy);
      this.fit[s] = size > 0 ? xy / size : 0;
    }
    return true;
  }

  /** After a jump: what was heard before it, and the last beats told again. */
  again(fours: BarFold, threes: BarFold, ear: { heft4: BarFold; heft3: BarFold; offbeat: OffbeatEar }): void {
    const r = this.ring;
    fours.take(this.before.fours);
    threes.take(this.before.threes);
    ear.heft4.take(this.before.heft4);
    ear.heft3.take(this.before.heft3);
    ear.offbeat.take(this.beforeOffbeat);
    for (let k = Math.min(KEPT_APART, this.beats); k >= 1; k--) {
      const o = this.slot(k), at = r[o];
      fours.add(at, r[o + 1]);
      threes.add(at, r[o + 1]);
      for (let h = 0; h < 2; h++) {
        ear.heft4.add(2 * at + h, r[o + 2 + h]);
        ear.heft3.add(2 * at + h, r[o + 2 + h]);
        ear.offbeat.learn(2 * at + h, r[o + 4 + h]);
      }
    }
  }

  /** Whether the last bars alone, now in `last`, should be taken in place of the long count, whose one is `one` and whose weights are `heft`. */
  wants(beats: number, one: number, sureOfOne: boolean, heft: BarFold): boolean {
    if (sureOfOne) this.knewOne = true;
    if (beats === 4 && this.beats >= PAIR_WINDOW) {
      this.fold(PAIR_WINDOW);
      const pair = this.last.heft4.pair(PAIR_SURE, PAIR_HEAVIER);
      if (pair >= 0 && pair !== heft.bestPair()) return true;
    }
    if (!this.knewOne || this.beats < ONE_WINDOW) return false;
    this.fold(ONE_WINDOW);
    const fold = beats === 3 ? this.last.threes : this.last.fours, best = fold.best();
    return best !== one && fold.stands(best) >= ONE_SURE;
  }

  private fold(span: number): void {
    this.span = span;
    this.last.forget();
    for (let k = span; k >= 1; k--) this.tell(this.last, this.slot(k));
  }

  /** The middle of the last bars, told to the off-beat's ear. */
  tellOffbeat(ear: OffbeatEar): void {
    for (let k = this.span; k >= 1; k--) {
      const o = this.slot(k);
      for (let h = 0; h < 2; h++) ear.learn(2 * this.ring[o] + h, this.ring[o + 4 + h]);
    }
  }
}

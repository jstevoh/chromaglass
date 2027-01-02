/**
 * The backbeat's pace (`feel`), whether the kick is level on every beat
 * (`floor`), and every place the low end comes down (`strikes`) for `Groove`
 * (PLAN.md 57-93).
 *
 * Kept beside `groove.ts` so neither file approaches `npm run sizes`'s 40 KB
 * warning. Everything here allocates once at construction and mutates the
 * published `strikes` array only when its contents change.
 *
 * ## Backbeat pace (`feel`: 'half' | 'even' | 'double' | null)
 *
 * `feel` is how many of the grid's beats pass between one backbeat and the
 * next (4, 2 or 1; `BACKBEAT_BEATS`). At each completed beat, the snare band's
 * (`reading.db[3]`, 1–5 kHz) linear amplitude rise is measured in the four
 * quarters of the beat (`t0 - 0.025` to `t0 + 0.22 * period`) and kept in a
 * ring of the last `SNARE_HIST` (24) beats. Comparing each beat's four-quarter
 * profile against the beats 1, 2 and 4 back with a pooled zero-mean
 * autocorrelation over that window is strictly gain-invariant, avoids
 * polluting the estimate with noisy opening beats when the tempo first locks,
 * and adapts within a few bars if a song changes feel. Using a pooled mean and
 * variance lets quiet quarters stay quiet instead of amplifying noise
 * (`two-beat` hits only the "and", quarter 2). A bar of 3, 5 or 7 has no 1/2/4
 * backbeat feel and stays null; a snareless ride (`swing`) fails both the
 * autocorrelation mark and the sharpness of the folded peak over its mean, so
 * it stays null too.
 *
 * ## Level kick (`floor`: boolean | null)
 *
 * The same per-beat kick-band rise used for 57-91's grouping is folded modulo
 * 3 and 4 beside 5 and 7 (`BarFold`, decay 0.993), selecting the fold matching
 * `beats` so a bar of five or seven is never judged modulo four. Dividing each
 * beat's fading sum by its own fading count removes the slight `0.993^(m-1)`
 * recency skew between slots. When at least `FLOOR_MIN_BEATS` (8) beats have
 * been folded and the kick is present, a least-to-most ratio at or above 0.75
 * (0.65 to stay) says true; at or below 0.60 (0.70 to stay) with paired t at
 * least 2.2 (1.5 to stay) says false; in between, unsure stays null.
 *
 * ## Low-end strikes (`strikes`: readonly number[] | null)
 *
 * Every place the low end comes down in the grid's beats from the one,
 * heaviest first. It folds kick-band rise in quarter beats (`t0 - 0.015` to
 * `t0 + 0.20 * period`, normalised by the fading peak rather than the mean so
 * a sparse one-drop is not clamped relative to a lighter bass note): quarter
 * resolution catches `half-time` counted at 70 bpm, where the second kick
 * falls at 1.25 beats. A quarter counts when it is a circular local peak over
 * half the heaviest (0.42 to stay) and at least three times the bar's median
 * floor, keeping steady eighth-note or quarter-note bass lines (rock, shuffle)
 * from turning into fake strikes. When a 4-beat bar is not `floor` and both
 * its active low-end strikes and its single-beat chroma change repeat across
 * the two halves (like `half-time` at 70 bpm, whose true bar is two grid
 * beats), it folds onto two beats using `grid.now.half`. Where the one is
 * known and is itself a strike, another strike takes the heaviest slot only
 * when it outweighs the one by at least 10 % (6 % to stay), matching
 * `barGrid.ts`'s `findHeavy` so velocity spread on rock or seven does not flip
 * the leader.
 */
import { BarFold, mod } from './barEvidence.ts';
import type { Feel } from './groove.ts';

const QUARTERS = 4;
const FOLD_DECAY = 0.993;
const PEAK_TOP = 4;
const KICK_FLOOR_AMP = 10 ** (-70 / 20);
const KICK_THERE_RATIO = 10 ** (-12 / 20);
const KICK_HOLD_BEATS = 3;
// Snare-band feel marks: floor at -90 dB keeps quiet (-20 dB) songs readable
// while ignoring digital silence and dither; pooled autocorrelation over the
// last 24 beats clears tresillo (0.82) and half-time-84 (0.92) while staying
// far above swing (0.25) and free of early-lock pollution.
const SNARE_FLOOR_AMP = 10 ** (-90 / 20);
const SNARE_LAGS = 4;
const SNARE_HIST = 24;
const SNARE_MIN_BEATS = 8;
const FEEL_ON = 0.65, FEEL_OFF = 0.50;
const FEEL_HALF_GAP = 0.25;
const FEEL_SHARP_ON = 2.2, FEEL_SHARP_OFF = 1.8;
// Floor marks: true when least/most >= 0.75 (within a quarter), false when
// <= 0.60 with paired t sure, null in between while unsure. Two bars of four
// (8 beats) lets twelve-eight recover after its mid-song slip without guessing.
const FLOOR_MIN_BEATS = 8;
const FLOOR_TRUE_ON = 0.75, FLOOR_TRUE_OFF = 0.65;
const FLOOR_FALSE_ON = 0.60, FLOOR_FALSE_OFF = 0.70;
const FLOOR_SURE_ON = 2.2, FLOOR_SURE_OFF = 1.5;
// Quarter-beat strike marks: over half the heaviest (0.42 to stay) and clear
// of the bar's median floor (3x), catching funk (0.59) and half-time (0.56)
// while rejecting rock's steady eighth-note bass (0.16 over 0.08 floor).
const STRIKE_ON = 0.50, STRIKE_OFF = 0.42;
const STRIKE_OVER_FLOOR = 3.0;
const HALF_BAR_MATCH = 0.75;
// Matches barGrid.ts's HEAVIER_ON/OFF for taking the heaviest slot from the one.
const TAKE_ONE_ON = 0.10, TAKE_ONE_OFF = 0.06;
const MAX_BAR_BEATS = 7;
const MAX_QUARTERS = MAX_BAR_BEATS * QUARTERS;

export class GrooveFeelEar {
  // Per-beat kick-rise folds for `floor` (5 and 7 live in Groove for groups).
  private readonly riseFold3 = new BarFold(3, FOLD_DECAY);
  private readonly riseFold4 = new BarFold(4, FOLD_DECAY);
  private readonly riseCount3 = new Float64Array(3);
  private readonly riseCount4 = new Float64Array(4);
  private readonly riseCount5 = new Float64Array(5);
  private readonly riseCount7 = new Float64Array(7);
  private readonly d1Fold4 = new Float64Array(4);
  private readonly d1Count4 = new Float64Array(4);
  private beatsFolded = 0;

  // Quarter-beat low-end rise folded modulo 3, 4, 5 and 7 bars (`strikes`).
  private readonly qSum3 = new Float64Array(3 * QUARTERS);
  private readonly qCount3 = new Float64Array(3 * QUARTERS);
  private readonly qSum4 = new Float64Array(4 * QUARTERS);
  private readonly qCount4 = new Float64Array(4 * QUARTERS);
  private readonly qSum5 = new Float64Array(5 * QUARTERS);
  private readonly qCount5 = new Float64Array(5 * QUARTERS);
  private readonly qSum7 = new Float64Array(7 * QUARTERS);
  private readonly qCount7 = new Float64Array(7 * QUARTERS);
  private readonly qCur = new Float64Array(QUARTERS);
  private readonly qMeanBuf = new Float64Array(MAX_QUARTERS);
  private readonly qSortBuf = new Float64Array(MAX_QUARTERS);
  private readonly strikeHeld = new Uint8Array(MAX_QUARTERS);
  private readonly strikeIdx = new Int32Array(MAX_QUARTERS);
  private readonly strikeVal = new Float64Array(MAX_QUARTERS);
  private readonly strikesCand = new Float64Array(MAX_QUARTERS);
  private readonly strikesBuf: number[] = [];
  private strikeHeldBeats = 0;
  private strikeHeldTwo = false;
  private strikeTookOne = false;
  private lastQKickBeat = -Infinity;
  private recentQKickPeak = 0;
  private qPeakRef = 0;

  // Snare-band rise in quarters per beat over the last `SNARE_HIST` beats.
  private readonly snRing = new Float64Array(SNARE_HIST * QUARTERS);
  private readonly snAt = new Float64Array(SNARE_HIST).fill(-Infinity);
  private readonly snCur = new Float64Array(QUARTERS);
  private readonly snFoldTmp = new Float64Array(4 * QUARTERS);
  private readonly snFoldCnt = new Float64Array(4 * QUARTERS);
  private snHistHead = 0;
  private snHistCount = 0;
  private recentSnarePeak = 0;
  private tmpRise = 0;
  private tmpPeak = 0;

  private feelState: Feel | null = null;
  private floorState: boolean | null = null;

  forget(): void {
    this.riseFold3.forget();
    this.riseFold4.forget();
    this.riseCount3.fill(0);
    this.riseCount4.fill(0);
    this.riseCount5.fill(0);
    this.riseCount7.fill(0);
    this.d1Fold4.fill(0);
    this.d1Count4.fill(0);
    this.beatsFolded = 0;
    this.qSum3.fill(0); this.qCount3.fill(0);
    this.qSum4.fill(0); this.qCount4.fill(0);
    this.qSum5.fill(0); this.qCount5.fill(0);
    this.qSum7.fill(0); this.qCount7.fill(0);
    this.strikeHeld.fill(0);
    this.strikeHeldBeats = 0;
    this.strikeHeldTwo = false;
    this.strikeTookOne = false;
    this.lastQKickBeat = -Infinity;
    this.recentQKickPeak = 0;
    this.qPeakRef = 0;
    this.snRing.fill(0);
    this.snAt.fill(-Infinity);
    this.snHistHead = 0;
    this.snHistCount = 0;
    this.recentSnarePeak = 0;
    this.feelState = null;
    this.floorState = null;
  }

  clearLive(): void {
    this.feelState = null;
    this.floorState = null;
  }

  /** Fold one beat's normalised kick rise (called from `Groove.foldRise`). */
  addBeatRise(index: number, x: number): void {
    this.riseFold3.add(index, x);
    this.riseFold4.add(index, x);
    this.addCount(this.riseCount3, index, 3);
    this.addCount(this.riseCount4, index, 4);
    this.addCount(this.riseCount5, index, 5);
    this.addCount(this.riseCount7, index, 7);
    this.beatsFolded++;
  }

  /** Fold one beat's single-beat chroma change modulo 4 (for half-speed 2-beat detection). */
  addChromaChange1(j: number, d1: number): void {
    for (let q = 0; q < 4; q++) { this.d1Fold4[q] *= FOLD_DECAY; this.d1Count4[q] *= FOLD_DECAY; }
    const slot = mod(j, 4);
    this.d1Fold4[slot] += d1;
    this.d1Count4[slot] += 1;
  }

  /** Fold one completed beat's quarter-beat kick and snare rises from `Groove`'s frame ring. */
  foldBeat(
    index: number, beatAt: number, period: number,
    frameT: Float64Array, frameLow: Float64Array, frameSnare: Float64Array,
    frameHead: number, frameCount: number, cap: number,
  ): void {
    let beatPeak = 0, maxRise = 0;
    for (let q = 0; q < QUARTERS; q++) {
      const t0 = beatAt + (q * period) / QUARTERS;
      this.riseIn(frameT, frameLow, frameHead, frameCount, cap, t0 - 0.015, t0 + 0.2 * period);
      this.qCur[q] = this.tmpRise;
      if (this.tmpPeak > beatPeak) beatPeak = this.tmpPeak;
      if (this.tmpRise > maxRise) maxRise = this.tmpRise;
    }
    this.recentQKickPeak = Math.max(beatPeak, this.recentQKickPeak * 0.96);
    if (beatPeak >= KICK_FLOOR_AMP && beatPeak >= this.recentQKickPeak * KICK_THERE_RATIO) this.lastQKickBeat = index;
    if (index - this.lastQKickBeat <= KICK_HOLD_BEATS) {
      this.qPeakRef = Math.max(maxRise, this.qPeakRef * FOLD_DECAY);
      const ref = this.qPeakRef;
      this.addQuarterBeat(this.qSum3, this.qCount3, 3, index, ref);
      this.addQuarterBeat(this.qSum4, this.qCount4, 4, index, ref);
      this.addQuarterBeat(this.qSum5, this.qCount5, 5, index, ref);
      this.addQuarterBeat(this.qSum7, this.qCount7, 7, index, ref);
    }

    let snPeak = 0;
    for (let q = 0; q < QUARTERS; q++) {
      const t0 = beatAt + (q * period) / QUARTERS;
      this.riseIn(frameT, frameSnare, frameHead, frameCount, cap, t0 - 0.025, t0 + 0.22 * period);
      this.snCur[q] = this.tmpRise;
      if (this.tmpPeak > snPeak) snPeak = this.tmpPeak;
    }
    this.recentSnarePeak = Math.max(snPeak, this.recentSnarePeak * 0.96);
    const slot = (this.snHistHead + this.snHistCount) % SNARE_HIST;
    const to = slot * QUARTERS;
    for (let q = 0; q < QUARTERS; q++) this.snRing[to + q] = this.snCur[q];
    this.snAt[slot] = index;
    if (this.snHistCount === SNARE_HIST) this.snHistHead = (this.snHistHead + 1) % SNARE_HIST;
    else this.snHistCount++;
  }

  pickFeel(beats: 3 | 4 | 5 | 7 | null): Feel | null {
    if (beats === 3 || beats === 5 || beats === 7 || this.snHistCount < SNARE_MIN_BEATS || this.recentSnarePeak < SNARE_FLOOR_AMP) {
      this.feelState = null;
      return null;
    }
    const n = this.snHistCount * QUARTERS;
    let sum = 0;
    for (let i = 0; i < this.snHistCount; i++) {
      const slot = (this.snHistHead + i) % SNARE_HIST;
      for (let q = 0; q < QUARTERS; q++) sum += this.snRing[slot * QUARTERS + q];
    }
    const mean = sum / n;
    let sq = 0;
    for (let i = 0; i < this.snHistCount; i++) {
      const slot = (this.snHistHead + i) % SNARE_HIST;
      for (let q = 0; q < QUARTERS; q++) {
        const d = this.snRing[slot * QUARTERS + q] - mean;
        sq += d * d;
      }
    }
    const variance = sq / n;
    if (!(variance > 0)) {
      this.feelState = null;
      return null;
    }
    const prev = this.feelState;
    const a1 = this.snAcf(1, mean, variance), a2 = this.snAcf(2, mean, variance), a4 = this.snAcf(SNARE_LAGS, mean, variance);
    const onD = prev === 'double' ? FEEL_OFF : FEEL_ON;
    const onE = prev === 'even' ? FEEL_OFF : FEEL_ON;
    const onH = prev === 'half' ? FEEL_OFF : FEEL_ON;
    const shD = prev === 'double' ? FEEL_SHARP_OFF : FEEL_SHARP_ON;
    const shE = prev === 'even' ? FEEL_SHARP_OFF : FEEL_SHARP_ON;
    const shH = prev === 'half' ? FEEL_SHARP_OFF : FEEL_SHARP_ON;
    let next: Feel | null = null;
    if (a1 >= onD && a2 >= onD && a4 >= onD && this.snSharp(1) >= shD) next = 'double';
    else if (a2 >= onE && a4 >= onE && this.snSharp(2) >= shE) next = 'even';
    else if (a4 >= onH && a2 < a4 - FEEL_HALF_GAP && this.snSharp(4) >= shH) next = 'half';
    this.feelState = next;
    return next;
  }

  pickFloor(
    beats: 3 | 4 | 5 | 7 | null, anchorIndex: number, lastKickBeat: number,
    riseFold5: BarFold, riseFold7: BarFold,
  ): boolean | null {
    if (beats === null || this.beatsFolded < FLOOR_MIN_BEATS || anchorIndex - lastKickBeat > KICK_HOLD_BEATS) {
      this.floorState = null;
      return null;
    }
    const rf = beats === 3 ? this.riseFold3 : beats === 4 ? this.riseFold4 : beats === 5 ? riseFold5 : riseFold7;
    const rc = beats === 3 ? this.riseCount3 : beats === 4 ? this.riseCount4 : beats === 5 ? this.riseCount5 : this.riseCount7;
    let hi = -1, lo = -1, hiVal = -Infinity, loVal = Infinity;
    for (let q = 0; q < beats; q++) {
      if (!(rc[q] > 0)) { this.floorState = null; return null; }
      const v = rf.sumAt(q) / rc[q];
      if (v > hiVal) { hiVal = v; hi = q; }
      if (v < loVal) { loVal = v; lo = q; }
    }
    if (hi < 0 || lo < 0 || !(hiVal > 0)) { this.floorState = null; return null; }
    const ratio = loVal / hiVal;
    const prev = this.floorState;
    let next: boolean | null = null;
    if (ratio >= (prev === true ? FLOOR_TRUE_OFF : FLOOR_TRUE_ON)) next = true;
    else if (ratio <= (prev === false ? FLOOR_FALSE_OFF : FLOOR_FALSE_ON) && rf.over(hi, lo) >= (prev === false ? FLOOR_SURE_OFF : FLOOR_SURE_ON)) next = false;
    this.floorState = next;
    return next;
  }

  pickStrikes(
    beats: 3 | 4 | 5 | 7 | null, anchorIndex: number,
    place: number | null, half: number | null, groupA: number,
    floorNow: boolean | null, current: readonly number[] | null,
  ): readonly number[] | null {
    if (beats === null || anchorIndex - this.lastQKickBeat > KICK_HOLD_BEATS) return null;
    const sums = beats === 3 ? this.qSum3 : beats === 4 ? this.qSum4 : beats === 5 ? this.qSum5 : this.qSum7;
    const counts = beats === 3 ? this.qCount3 : beats === 4 ? this.qCount4 : beats === 5 ? this.qCount5 : this.qCount7;
    const n = beats * QUARTERS, mean = this.qMeanBuf, sort = this.qSortBuf;
    let top = 0;
    for (let i = 0; i < n; i++) {
      if (!(counts[i] > 0)) return null;
      const v = sums[i] / counts[i];
      mean[i] = v; sort[i] = v;
      if (v > top) top = v;
    }
    if (!(top > 0)) return null;

    let oneBeat = -1, len = n, two = false;
    if (beats === 4 && half !== null && floorNow !== true) {
      const oneHalf = mod(anchorIndex - half, 2);
      if (this.twoBeatRepeat(n, mean, oneHalf)) {
        two = true;
        len = 2 * QUARTERS;
        oneBeat = oneHalf;
        for (let q = 0; q < len; q++) {
          sort[q] = 0.5 * (mean[mod(oneHalf * QUARTERS + q, n)] + mean[mod((oneHalf + 2) * QUARTERS + q, n)]);
        }
        top = 0;
        for (let q = 0; q < len; q++) { mean[q] = sort[q]; if (sort[q] > top) top = sort[q]; }
      }
    }
    if (!two) {
      if (beats === 5 || beats === 7) {
        if (groupA < 0) return null;
        oneBeat = groupA;
      } else {
        if (place === null) return null;
        oneBeat = mod(anchorIndex - place, beats);
      }
    }

    if (this.strikeHeldBeats !== beats || this.strikeHeldTwo !== two) {
      this.strikeHeld.fill(0);
      this.strikeHeldBeats = beats;
      this.strikeHeldTwo = two;
      this.strikeTookOne = false;
    }

    // In-place insertion sort for median floor without allocating a subarray view.
    for (let i = 1; i < len; i++) {
      const key = sort[i];
      let j = i - 1;
      while (j >= 0 && sort[j] > key) { sort[j + 1] = sort[j]; j--; }
      sort[j + 1] = key;
    }
    const barFloor = sort[len >> 1];
    const origin = two ? 0 : mod(oneBeat * QUARTERS, len);
    const idx = this.strikeIdx, val = this.strikeVal, cand = this.strikesCand;
    let found = 0;
    for (let q = 0; q < len; q++) {
      const v = mean[q];
      const prev = mean[mod(q - 1, len)], next = mean[mod(q + 1, len)];
      const cut = this.strikeHeld[q] ? STRIKE_OFF : STRIKE_ON;
      const keep = v >= prev && v >= next && v >= cut * top && v >= STRIKE_OVER_FLOOR * barFloor;
      this.strikeHeld[q] = keep ? 1 : 0;
      if (!keep) continue;
      let pos = found;
      while (pos > 0 && val[pos - 1] < v) { idx[pos] = idx[pos - 1]; val[pos] = val[pos - 1]; pos--; }
      idx[pos] = q; val[pos] = v;
      found++;
    }
    if (!found) return null;
    if (floorNow !== true && idx[0] !== origin) {
      let oneAt = -1;
      for (let i = 1; i < found; i++) if (idx[i] === origin) { oneAt = i; break; }
      if (oneAt > 0 && (val[0] - val[oneAt]) / val[0] < (this.strikeTookOne ? TAKE_ONE_OFF : TAKE_ONE_ON)) {
        const qi = idx[oneAt], vi = val[oneAt];
        for (let i = oneAt; i > 0; i--) { idx[i] = idx[i - 1]; val[i] = val[i - 1]; }
        idx[0] = qi; val[0] = vi;
        this.strikeTookOne = false;
      } else {
        this.strikeTookOne = true;
      }
    } else {
      this.strikeTookOne = false;
    }
    for (let i = 0; i < found; i++) cand[i] = mod(idx[i] - origin, len) / QUARTERS;

    let same = current === this.strikesBuf && this.strikesBuf.length === found;
    if (same) {
      for (let i = 0; i < found; i++) if (this.strikesBuf[i] !== cand[i]) { same = false; break; }
    }
    if (!same) {
      this.strikesBuf.length = found;
      for (let i = 0; i < found; i++) this.strikesBuf[i] = cand[i];
    }
    return this.strikesBuf;
  }

  private addCount(counts: Float64Array, index: number, m: number): void {
    for (let q = 0; q < m; q++) counts[q] *= FOLD_DECAY;
    counts[mod(index, m)] += 1;
  }

  private addQuarterBeat(sums: Float64Array, counts: Float64Array, beats: number, index: number, ref: number): void {
    const n = beats * QUARTERS, base = mod(index, beats) * QUARTERS;
    for (let i = 0; i < n; i++) { sums[i] *= FOLD_DECAY; counts[i] *= FOLD_DECAY; }
    for (let q = 0; q < QUARTERS; q++) {
      const x = ref > 0 ? Math.min(PEAK_TOP, this.qCur[q] / ref) : 0;
      sums[base + q] += x;
      counts[base + q] += 1;
    }
  }

  private riseIn(
    frameT: Float64Array, buf: Float64Array, head: number, count: number, cap: number,
    from: number, to: number,
  ): void {
    const target = from - 0.05;
    let a = 0, b = count;
    while (a < b) {
      const m = (a + b) >> 1;
      if (frameT[(head + m) % cap] < target) a = m + 1;
      else b = m;
    }
    let low = Infinity, rise = 0, peak = 0;
    for (let i = a; i < count; i++) {
      const s = (head + i) % cap, t = frameT[s];
      if (t > to) break;
      const amp = buf[s];
      if (t < from + 0.02 && amp < low) low = amp;
      if (t >= from) {
        if (amp - low > rise) rise = amp - low;
        if (amp > peak) peak = amp;
      }
    }
    this.tmpRise = rise;
    this.tmpPeak = peak;
  }

  private snAcf(lag: number, mean: number, variance: number): number {
    let cov = 0, pairs = 0;
    for (let i = lag; i < this.snHistCount; i++) {
      const a = (this.snHistHead + i) % SNARE_HIST;
      const b = (this.snHistHead + i - lag) % SNARE_HIST;
      if (this.snAt[a] - this.snAt[b] !== lag) continue;
      for (let q = 0; q < QUARTERS; q++) {
        cov += (this.snRing[a * QUARTERS + q] - mean) * (this.snRing[b * QUARTERS + q] - mean);
      }
      pairs++;
    }
    return pairs >= 2 ? cov / (pairs * QUARTERS * variance) : 0;
  }

  private snSharp(periodBeats: 1 | 2 | 4): number {
    const bins = periodBeats * QUARTERS, tmp = this.snFoldTmp, cnt = this.snFoldCnt;
    for (let i = 0; i < bins; i++) { tmp[i] = 0; cnt[i] = 0; }
    for (let i = 0; i < this.snHistCount; i++) {
      const slot = (this.snHistHead + i) % SNARE_HIST;
      const dst = mod(this.snAt[slot], periodBeats) * QUARTERS;
      for (let q = 0; q < QUARTERS; q++) {
        tmp[dst + q] += this.snRing[slot * QUARTERS + q];
        cnt[dst + q] += 1;
      }
    }
    let top = 0, sum = 0;
    for (let i = 0; i < bins; i++) {
      const v = cnt[i] > 0 ? tmp[i] / cnt[i] : 0;
      if (v > top) top = v;
      sum += v;
    }
    return sum > 0 ? top / (sum / bins) : 0;
  }

  private twoBeatRepeat(n: number, mean: Float64Array, oneHalf: number): boolean {
    const b0 = mod(oneHalf, 4), b2 = mod(oneHalf + 2, 4);
    if (!(this.d1Count4[b0] > 0) || !(this.d1Count4[b2] > 0)) return false;
    const c0 = this.d1Fold4[b0] / this.d1Count4[b0];
    const c2 = this.d1Fold4[b2] / this.d1Count4[b2];
    const cMax = Math.max(c0, c2);
    if (!(cMax > 0) || Math.min(c0, c2) / cMax < HALF_BAR_MATCH) return false;
    let top = 0;
    for (let i = 0; i < n; i++) if (mean[i] > top) top = mean[i];
    if (!(top > 0)) return false;
    const half = n >> 1;
    let matched = 0;
    for (let q = 0; q < half; q++) {
      const a = mean[mod(oneHalf * QUARTERS + q, n)];
      const b = mean[mod((oneHalf + 2) * QUARTERS + q, n)];
      const hi = Math.max(a, b);
      if (hi >= STRIKE_OFF * top) {
        if (Math.min(a, b) / hi < HALF_BAR_MATCH) return false;
        matched++;
      }
    }
    return matched >= 1;
  }
}

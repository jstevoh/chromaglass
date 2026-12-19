/**
 * The twelve notes of the octave, heard in a spectrum: how much of what is
 * sounding is an A, how much a B flat, and so on round to G sharp, whatever
 * octave each is played in.
 *
 * PLAN.md 28g. A song map read by the clock fits only the recording it was
 * made from; a band playing the same song live plays it slower or faster, on
 * other instruments, in another mix, and a solo runs as long as it runs. What
 * survives all of that is the harmony: the chords of the verse are the chords
 * of the verse whoever plays them. So the follower (`songFollow.ts`) matches
 * the map and the room by this profile, frame by frame, and not by anything
 * the sound's colour decides (its brightness, its drums, its loudness).
 *
 * The same function makes both sides of the match. The live ear computes it
 * from the analyser's bins every frame (`audioFeatures.ts`), and the map is
 * made by running the analyser's own arithmetic over the recorded listen
 * (`songFollow.ts` `mapChroma`), at the sample rate and FFT size that give
 * bins of the same width as the room's. A profile made at a finer resolution
 * than the one it is compared with is systematically sharper, and a match of
 * a sharp profile against a blurred one costs the difference on every frame.
 *
 * Why the bins are spread and weighted as they are. The show's analyser has
 * 1024 points: at 44.1 kHz a bin is 43 Hz wide, which is three semitones at
 * 220 Hz and a sixth of one at 4 kHz. A bin wider than about two semitones
 * cannot say which note it holds, so the profile starts where a bin is two
 * semitones wide (about 370 Hz there) and runs to 4 kHz: the second to
 * fourth harmonics of a pad's chord, the guitar's and piano's body, the
 * voice; not the bass's fundamental, which the kick shares. Each bin is
 * shared between the notes either side of its centre (a triangle a semitone
 * wide, or half the bin's own width where that is wider), and weighted by its
 * width in semitones, so that every octave counts the same: unweighted, the
 * octave from 2 to 4 kHz has eight times the bins of the one from 250 to 500
 * and would decide the profile alone. The level is in decibels above a floor
 * CHROMA_RANGE_DB under the frame's loudest bin: a log compression, as the
 * literature's chroma features use (Müller's CLP chroma), so a loud note
 * does not drown a quiet one of the same chord, and a mix that turns the
 * guitar up does not change which chord it is.
 */

/** Below this the bins are too wide to tell a note from its neighbours (at the analyser's own size; see above). */
export const CHROMA_MAX_SEMITONES_PER_BIN = 2;
/** The time over which each bin's median is taken, to keep the notes and lose the drums (see `ChromaEar`). */
export const CHROMA_MEDIAN_SEC = 0.25;
/** The top of the profile: above it, harmonics and drums, not notes. */
export const CHROMA_HIGH_HZ = 4000;
/** Bins this far under the frame's loudest count nothing. */
export const CHROMA_RANGE_DB = 50;
/** A frame whose loudest bin in the range is under this is silence: an all-zero profile. */
export const CHROMA_SILENCE_DB = -90;

/** The bins the profile reads, for bins `hzPerBin` wide, `count` of them (see the header). */
export function chromaRange(hzPerBin: number, count: number): { first: number; last: number } {
  // Scalar fast-path so per-frame callers do not allocate `${hzPerBin}/${count}`.
  if (hzPerBin === lastRangeHz && count === lastRangeCount && lastRange !== null) return lastRange;
  const key = `${hzPerBin}/${count}`;
  const cached = ranges.get(key);
  if (cached) {
    lastRangeHz = hzPerBin; lastRangeCount = count; lastRange = cached;
    return cached;
  }
  // A bin k spans k ± 1/2; its width in semitones is 12·log2((k+½)/(k-½)).
  const width = (k: number) => 12 * Math.log2((k + 0.5) / (k - 0.5));
  let first = 2;
  while (first < count - 1 && width(first) > CHROMA_MAX_SEMITONES_PER_BIN) first++;
  const range = { first, last: Math.max(first, Math.min(count - 2, Math.floor(CHROMA_HIGH_HZ / hzPerBin))) };
  ranges.set(key, range);
  lastRangeHz = hzPerBin; lastRangeCount = count; lastRange = range;
  return range;
}
const ranges = new Map<string, { first: number; last: number }>();
let lastRangeHz = 0;
let lastRangeCount = -1;
let lastRange: { first: number; last: number } | null = null;

/**
 * The profile of one spectrum in dBFS (`db`, bins `hzPerBin` wide), written
 * into `out` (twelve values, C first) and summed to 1; all zero for silence.
 *
 * Notes are read as peaks: a bin louder than both its neighbours, its
 * frequency refined by the parabola through the three (the standard
 * quadratic interpolation of a windowed sinusoid's peak, good to a tenth of
 * a bin), and its level in decibels over the floor shared between the two
 * notes either side of that frequency. Measured, on a pad's A minor in the
 * intro of `npm run songfollow`'s song: a bin's centre taken as its note
 * read the A at 440 Hz (bin 10.2 at 43 Hz) as G sharp and A by halves and
 * the profile's A at 0.04 of the frame; the refined peak is where the note
 * is. And the skirt of a louder note below the range (the window's leakage
 * from a 200 Hz fundamental into the 390 Hz bin) falls away monotonically,
 * so it is no peak: integrated instead of peak-picked, that skirt was G, A
 * and B flat in every frame of the song, and every frame correlated 0.99
 * with every other.
 */
// Raw-double scratch slots so V8 never boxes loop doubles into HeapNumbers (`npm run eargc`).
const CACC = new Float64Array(16);

export function chromaFromDb(db: ArrayLike<number>, hzPerBin: number, out: number[] | Float64Array): void {
  const { first, last } = chromaRange(hzPerBin, db.length);
  CACC[13] = hzPerBin;
  CACC[0] = -Infinity;
  for (let k = first; k <= last; k++) if (db[k] > CACC[0]) CACC[0] = db[k];
  for (let i = 0; i < 12; i++) out[i] = 0;
  chromaFromDbFromPeak(db, first, last, CACC, 13, out);
}

function chromaFromDbFromPeak(
  db: ArrayLike<number>,
  first: number,
  last: number,
  hzArr: Float64Array,
  hzIdx: number,
  out: number[] | Float64Array,
): void {
  const acc = CACC;
  if (!(acc[0] >= CHROMA_SILENCE_DB)) return;
  const hz = hzArr[hzIdx];
  const floor = acc[0] - CHROMA_RANGE_DB;
  acc[2] = 0; // total
  for (let k = first; k <= last; k++) {
    const a = db[k - 1], b = db[k], c = db[k + 1];
    if (!(b >= a && b >= c)) continue;
    const v = b - floor;
    if (v <= 0) continue;
    const den = a - 2 * b + c;
    if (den < 0) {
      acc[8] = (0.5 * (a - c)) / den;
      if (acc[8] < -0.5) acc[8] = -0.5;
      else if (acc[8] > 0.5) acc[8] = 0.5;
    } else {
      acc[8] = 0;
    }
    const m = 69 + 12 * Math.log2(((k + acc[8]) * hz) / 440);
    const lo = Math.floor(m);
    const fr = m - lo;
    const pc = ((lo % 12) + 12) % 12;
    out[pc] += v * (1 - fr);
    out[(pc + 1) % 12] += v * fr;
    acc[2] += v;
  }
  const total = acc[2];
  if (total > 0) for (let i = 0; i < 12; i++) out[i] /= total;
}

/**
 * The profile as the show hears it, frame by frame: each bin's median over
 * the last CHROMA_MEDIAN_SEC, then `chromaFromDb`.
 *
 * Why the median. A note is held; a drum is a hit. The median of a bin over
 * a quarter second keeps what sounds through most of that quarter second
 * and drops what sounds through less than half of it, which is Fitzgerald's
 * median-filtering separation of the harmonic from the percussive (2010),
 * done along time only. Without it the snare's and the hats' noise, peaks
 * everywhere in the range, were most of a groove's profile: two copies of
 * the same chorus in one recording correlated about 0.7 frame by frame.
 *
 * The live ear (`audioFeatures.ts`) and the map (`songFollow.ts`
 * `mapChroma`) each hold one, fed every frame, so both sides of the match
 * are made by the same arithmetic.
 *
 * How the medians are kept (54i-3f). Until 12-19 every push sorted each
 * bin's live values afresh, by insertion into a sorted run: about m²/4 moves
 * a bin, and in the AudioWorklet the ear hops every 256 samples, so the
 * quarter-second window is always full (32 slots, the ring's size) and the
 * ~130 bins from C2 to B6 cost about 34,000 moves a hop. A profile of
 * `npm run onsettime` put this push at 11.6% of the ear's CPU, the largest
 * single piece after the FFT and the frame itself. Between two pushes only
 * the overwritten slot and the ones that aged out leave, and one slot
 * comes in, so each bin now keeps its sorted column from push to push: a
 * leaving value is found by bisection and closed over, the new one is
 * opened into place, about m/2 moves each. The median is a function of the
 * multiset alone, so it is the same number as before, and the profile is
 * the same bit for bit: `npm run eargc`'s chroma lines push the same frames
 * into this class and into the old sort and compare every output with
 * Object.is. (One thing the multiset does not fix: −0 and +0 compare equal,
 * so where both sit in a column the old sort's order of arrival and the
 * new one's can differ, and a median of exactly 0 dB can come out with the
 * other sign. The profile cannot see it, since every use of a median there
 * is a comparison, a difference or `k + offset`, which drop a zero's sign;
 * the check holds a stream of nothing but ±0 and -1 dB to the profile.)
 *
 * Which slots are live is still asked of every slot's time on every push,
 * by the same test as before, never assumed from the order the ring was
 * written in: a clock that steps back (a `songFollow` map restarted, a
 * worklet's clock re-based) then gives the same window as the old code
 * did. A NaN can't be found by bisection and has no place in a sorted
 * column (the old sort left it wherever it arrived), so while a slot with
 * a NaN in it is live the columns are rebuilt each push by the old
 * insertion sort, in the old order, and the incremental path resumes once
 * it has left.
 */
export class ChromaEar {
  private ring: Float64Array[] = [];
  private times = new Float64Array(0);
  private pos = 0;
  private lastHzPerBin = 0;
  private lastCount = -1;
  private first = 0;
  private last = 0;
  private med = new Float64Array(0);
  /** Bin k's sorted live values at `(k - first + 1) * 32`, `m` of them. */
  private cols = new Float64Array(0);
  private m = 0;
  /** Whether `cols` holds, sorted, exactly the slots marked in `inCol`. */
  private sorted = true;
  private readonly inCol = new Uint8Array(32);
  private readonly hasNaN = new Uint8Array(32);
  private readonly keep = new Uint8Array(32);
  private readonly gone = new Int32Array(32);
  /**
   * How many pushes took the old full sort instead of moving one value out
   * and one in (a NaN live, a slot back after the clock stepped back). The
   * profile is the same either way, so only this count shows the cheap path
   * still runs: `npm run eargc` holds it at zero on a steady clock and above
   * zero where a rebuild is owed.
   */
  rebuilds = 0;

  reset(): void { this.ring = []; this.times = new Float64Array(0); this.pos = 0; this.lastHzPerBin = 0; this.lastCount = -1; }

  private initRing(hzPerBin: number, n: number): void {
    this.lastHzPerBin = hzPerBin;
    this.lastCount = n;
    const { first, last } = chromaRange(hzPerBin, n);
    this.first = first;
    this.last = last;
    this.ring = Array.from({ length: 32 }, () => new Float64Array(n));
    this.times = new Float64Array(32).fill(-Infinity);
    this.pos = 0;
    this.med = new Float64Array(n).fill(-Infinity);
    this.cols = new Float64Array((last - first + 3) * 32);
    this.m = 0;
    this.sorted = true;
    this.inCol.fill(0);
    this.hasNaN.fill(0);
  }

  /** One frame of bins in dBFS, at `time` seconds; writes the profile into `out`. */
  push(db: ArrayLike<number>, hzPerBin: number, time: number, out: number[] | Float64Array): void {
    CACC[13] = hzPerBin;
    CACC[15] = time;
    this.pushFrom(db, CACC, 13, CACC, 15, out);
  }

  /** Same as `push`, reading `hzPerBin` and `time` from typed array slots so callers never box doubles across an un-inlined call. */
  pushFrom(db: ArrayLike<number>, hzArr: Float64Array, hzIdx: number, timeArr: Float64Array, timeIdx: number, out: number[] | Float64Array): void {
    const n = db.length;
    const acc = CACC;
    acc[13] = hzArr[hzIdx];
    acc[14] = timeArr[timeIdx];
    // Enough slots for a quarter second at 120 fps; frames older than the
    // window are skipped by their time, so 30 fps takes the median of 8.
    if (acc[13] !== this.lastHzPerBin || n !== this.lastCount) this.initRing(acc[13], n);
    const first = this.first;
    const last = this.last;
    const pos = this.pos;
    const ring = this.ring;
    const times = this.times;
    const inCol = this.inCol;
    const keep = this.keep;
    const hasNaN = this.hasNaN;
    // Which slots are in the window at the new time: the old test, slot by
    // slot. The slot about to be overwritten leaves whatever its time; it
    // comes back below as the new frame, which is live unless the time is
    // NaN (the old test, `t >= t`, says the same).
    let g = 0;
    let nan = 0;
    let back = 0;
    for (let j = 0; j < 32; j++) {
      acc[12] = times[j];
      keep[j] = j !== pos && acc[14] >= acc[12] && acc[14] - acc[12] < CHROMA_MEDIAN_SEC - 1e-9 ? 1 : 0;
      if (inCol[j] && !keep[j]) this.gone[g++] = j;
      if (keep[j] && hasNaN[j]) nan = 1;
      // A slot back in the window after a clock stepped back is not in
      // the columns: rebuild, as for a NaN.
      if (keep[j] && !inCol[j]) back = 1;
    }
    keep[pos] = acc[14] >= acc[14] ? 1 : 0;
    const cols = this.cols;
    let m = this.m;
    // Close the leaving values out of each column while the overwritten
    // slot still holds its old frame.
    if (this.sorted && g > 0) {
      for (let a = 0; a < g; a++) {
        const old = ring[this.gone[a]];
        for (let k = first - 1, o = 0; k <= last + 1; k++, o += 32) {
          acc[12] = old[k];
          let lo = o;
          let hi = o + m;
          while (lo < hi) { const mid = (lo + hi) >> 1; if (cols[mid] < acc[12]) lo = mid + 1; else hi = mid; }
          for (let i = lo, e = o + m - 1; i < e; i++) cols[i] = cols[i + 1];
        }
        m--;
      }
    }
    const slot = ring[pos];
    let slotNaN = 0;
    for (let k = first - 1; k <= last + 1; k++) { slot[k] = db[k]; if (slot[k] !== slot[k]) slotNaN = 1; }
    hasNaN[pos] = slotNaN;
    times[pos] = acc[14];
    this.pos = (pos + 1) % ring.length;
    if (keep[pos] && slotNaN) nan = 1;
    if (this.sorted && !nan && !back) {
      // Open the new value into each column.
      if (keep[pos]) {
        for (let k = first - 1, o = 0; k <= last + 1; k++, o += 32) {
          acc[12] = slot[k];
          let b = o + m;
          while (b > o && cols[b - 1] > acc[12]) { cols[b] = cols[b - 1]; b--; }
          cols[b] = acc[12];
        }
        m++;
      }
    } else {
      // A NaN is live or was last push, or a slot came back: the old insertion sort over every
      // live slot in slot order, exactly as the ear did before 54i-3f.
      this.rebuilds++;
      m = 0;
      for (let j = 0; j < 32; j++) {
        if (!keep[j]) continue;
        const v = ring[j];
        for (let k = first - 1, o = 0; k <= last + 1; k++, o += 32) {
          acc[12] = v[k];
          let b = o + m;
          while (b > o && cols[b - 1] > acc[12]) { cols[b] = cols[b - 1]; b--; }
          cols[b] = acc[12];
        }
        m++;
      }
    }
    this.sorted = !nan;
    this.m = m;
    for (let j = 0; j < 32; j++) inCol[j] = keep[j];
    const med = this.med;
    const h = m >> 1;
    acc[0] = -Infinity;
    for (let k = first - 1, o = 0; k <= last + 1; k++, o += 32) {
      // An empty window (only a NaN time gets here) is NaN, as the old
      // `0.5 * (col[-1] + col[0])` was.
      if (m === 0) acc[12] = NaN;
      else if (m % 2) acc[12] = cols[o + h];
      else acc[12] = 0.5 * (cols[o + h - 1] + cols[o + h]);
      med[k] = acc[12];
      if (k >= first && k <= last && acc[12] > acc[0]) acc[0] = acc[12];
    }
    for (let i = 0; i < 12; i++) out[i] = 0;
    chromaFromDbFromPeak(med, first, last, hzArr, hzIdx, out);
  }
}

/**
 * A profile with its mean taken out and scaled to length 1, so that the dot
 * product of two is their correlation: 1 for the same chord, about 0 for
 * unrelated ones, negative for chords with no note in common. Taking the
 * mean out is what makes the drums not matter: a snare or a hat lifts every
 * note about equally, which moves the mean and not the shape. Returns false
 * (and zeros) for a flat or silent profile, which says nothing about harmony.
 */
export function centreChroma(v: ArrayLike<number>, out: number[] | Float64Array): boolean {
  let m = 0;
  for (let i = 0; i < 12; i++) m += v[i];
  m /= 12;
  let n = 0;
  for (let i = 0; i < 12; i++) { out[i] = v[i] - m; n += out[i] * out[i]; }
  n = Math.sqrt(n);
  if (!(m > 0) || !(n > 1e-3 * m * 12)) { for (let i = 0; i < 12; i++) out[i] = 0; return false; }
  for (let i = 0; i < 12; i++) out[i] /= n;
  return true;
}

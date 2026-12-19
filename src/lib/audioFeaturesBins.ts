/**
 * Region definitions and bin-level helpers for `AudioFeatures` (PLAN 54i-3e):
 * precomputed region ranges, once-per-hop dB-to-power conversion, and an
 * incremental 15-frame median spectrum.
 *
 * Why this exists beside `audioFeatures.ts`. Moving the ear onto the audio
 * clock (PLAN 54i-3, `earWorklet.ts`) runs `AudioFeatures.update` every 5 ms
 * hop on the audio thread. After `SortedWindow` (54i-3c) took the seventeen
 * onset detectors from ~87 µs to ~5 µs a hop, a CPU profile put the bulk of
 * `update`'s remaining time in two places:
 *
 *   1. The per-region bin loop called `Math.pow(10, x / 10)` for every bin in
 *      every overlapping region (up to four times a bin, plus a second call on
 *      fresh rises) and walked the same bins across 18 regions. Converting each
 *      bin's dB to power once per hop into a reused `Float64Array` (and
 *      reusing `exp(floor * ln(10)/10)` for bins at or below `floor`), then
 *      summing each region over its contiguous bin range `[start, end]`, cuts
 *      most of the `pow` calls while keeping the exact ascending-bin summation
 *      order.
 *   2. The 15-frame median spectrum gathered 15 strided rows from 15 separate
 *      `Float64Array`s and ran a 15-element insertion sort on every bin. A
 *      contiguous ring + sorted column per bin updates in place by removing
 *      one outgoing sample and inserting one incoming sample (0 work when
 *      unchanged), and caches the linear power of `hDb` for tonal sources so
 *      non-slow hops do zero `exp`/`pow` calls for them.
 *
 * All loop accumulators, per-bin temporaries, and float parameters used in
 * loops live in `BACC` (`Float64Array`) and conditional `Float64Array` stores
 * use `if`/`else` instead of ternaries mixing a `Float64` with a Smi parameter
 * or `0`, so V8 never creates a Tagged Phi that boxes doubles into HeapNumbers
 * (`npm run eargc`).
 */

import { TIMBRE_HIGH_HZ, TIMBRE_LOW_HZ } from './harmony.ts';

export const LN10_10 = Math.LN10 / 10;
const LN10_20 = Math.LN10 / 20;
const TIMBRE_SPAN_OCT = Math.log2(TIMBRE_HIGH_HZ / TIMBRE_LOW_HZ);

// Raw-double scratch slots so V8 never boxes loop doubles into HeapNumbers (`npm run eargc`).
const BACC = new Float64Array(16);

/** Bins of one region; an empty range borrows the bin nearest its centre. */
export function binsFor(lo: number, hi: number, hzPerBin: number, top: number, minBins: number): number[] {
  const out: number[] = [];
  for (let k = 1; k <= top; k++) {
    const f = k * hzPerBin;
    if (f >= lo && f < hi) out.push(k);
  }
  const centre = Math.sqrt(lo * hi) / hzPerBin;
  while (out.length < Math.min(minBins, top)) {
    let best = -1;
    for (let k = 1; k <= top; k++) {
      if (!out.includes(k) && (best < 0 || Math.abs(k - centre) < Math.abs(best - centre))) best = k;
    }
    out.push(best);
  }
  return out.sort((a, b) => a - b);
}

/** Power-weighted spectral centroid in Hz over bins within 50 dB of `peak`. */
export function spectralCentroid(db: Float64Array, top: number, hzPerBin: number, peak: number): number {
  BACC[14] = hzPerBin;
  BACC[15] = peak;
  spectralCentroidInto(db, top, BACC, 14, BACC, 15, BACC, 12, 13);
  return BACC[12];
}

/** Same as `spectralCentroid`, reading `hzPerBin` from `hzSrc[hzIdx]` and `peak` from `peakSrc[peakIdx]`, writing `[brightness, timbre]` into `out[bIdx]` and `out[tIdx]`. */
export function spectralCentroidInto(
  db: Float64Array,
  top: number,
  hzSrc: Float64Array,
  hzIdx: number,
  peakSrc: Float64Array,
  peakIdx: number,
  out: Float64Array,
  bIdx: number,
  tIdx: number,
): void {
  const acc = BACC;
  acc[0] = 0;
  acc[1] = 0;
  acc[6] = hzSrc[hzIdx];
  acc[7] = peakSrc[peakIdx];
  acc[2] = acc[7] - 50;
  for (let k = 1; k <= top; k++) {
    if (db[k] > acc[2]) {
      acc[3] = Math.exp((db[k] - acc[7]) * LN10_20);
      acc[0] += k * acc[6] * acc[3];
      acc[1] += acc[3];
    }
  }
  if (acc[1] > 0) {
    acc[4] = acc[0] / acc[1];
    out[bIdx] = acc[4];
    if (acc[4] > 0 && Number.isFinite(acc[4])) {
      acc[5] = Math.log2(acc[4] / TIMBRE_LOW_HZ) / TIMBRE_SPAN_OCT;
      if (acc[5] < 0) acc[5] = 0;
      else if (acc[5] > 1) acc[5] = 1;
      else if (!Number.isFinite(acc[5])) acc[5] = 0;
      out[tIdx] = acc[5];
    } else {
      out[tIdx] = 0;
    }
  } else {
    out[bIdx] = 0;
    out[tIdx] = 0;
  }
}

/**
 * Harmonic product sum across `minBin..maxBin` on `hDb`; writes `[maxHps, bestBin]`
 * into `out` (a `Float64Array` of length >= 2) to avoid allocating a tuple.
 */
export function maxHarmonicSum(
  hDb: Float64Array,
  top: number,
  minBin: number,
  maxBin: number,
  out: Float64Array,
): void {
  const acc = BACC;
  acc[0] = -Infinity;
  let bestBin = -1;
  for (let b = minBin; b <= maxBin; b++) {
    acc[1] = hDb[b];
    if (2 * b <= top) acc[1] += hDb[2 * b];
    if (3 * b <= top) acc[1] += hDb[3 * b];
    if (4 * b <= top) acc[1] += hDb[4 * b];
    if (acc[1] > acc[0]) {
      acc[0] = acc[1];
      bestBin = b;
    }
  }
  out[0] = acc[0];
  out[1] = bestBin;
}

/** Converts dB array input into `db`, clamped at `absFloorDb`, and returns the peak across `1..top`. */
export function fillDbAndPeak(
  bins: ArrayLike<number>,
  scale: 'db' | 'byte' | 'magnitude',
  minDb: number,
  maxDb: number,
  n: number,
  top: number,
  absFloorDb: number,
  db: Float64Array,
  specOut?: Float64Array,
): number {
  const acc = BACC;
  acc[0] = absFloorDb; // peak
  acc[4] = absFloorDb; // unboxed floor parameter
  if (scale === 'db') {
    for (let k = 0; k < n; k++) {
      acc[1] = bins[k];
      if (acc[1] > acc[4] && acc[1] < Infinity) acc[2] = acc[1];
      else acc[2] = acc[4];
      db[k] = acc[2];
      if (k >= 1 && k <= top && acc[2] > acc[0]) acc[0] = acc[2];
    }
  } else if (scale === 'byte') {
    acc[5] = minDb;
    acc[3] = (maxDb - minDb) / 255;
    for (let k = 0; k < n; k++) {
      acc[1] = acc[5] + bins[k] * acc[3];
      if (acc[1] > acc[4] && acc[1] < Infinity) acc[2] = acc[1];
      else acc[2] = acc[4];
      db[k] = acc[2];
      if (k >= 1 && k <= top && acc[2] > acc[0]) acc[0] = acc[2];
    }
  } else {
    for (let k = 0; k < n; k++) {
      acc[3] = bins[k];
      if (acc[3] > 0) acc[1] = 20 * Math.log10(acc[3]);
      else acc[1] = -Infinity;
      if (acc[1] > acc[4] && acc[1] < Infinity) acc[2] = acc[1];
      else acc[2] = acc[4];
      db[k] = acc[2];
      if (k >= 1 && k <= top && acc[2] > acc[0]) acc[0] = acc[2];
    }
  }
  if (specOut) for (let k = 0; k <= top; k++) specOut[k] = db[k];
  return acc[0];
}

/**
 * Fifteen-frame median spectrum kept sorted per bin in contiguous memory,
 * together with the cached linear power of each median bin for tonal sources.
 */
export class MedianSpectrum15 {
  private readonly len: number;
  private readonly floorDb: number;
  private readonly floorPow: number;
  private readonly ring: Float64Array;
  private readonly sorted: Float64Array;
  readonly hPowRaw: Float64Array;
  private pos = 0;

  constructor(len: number, floorDb: number) {
    this.len = len;
    this.floorDb = floorDb;
    this.floorPow = Math.exp(floorDb * LN10_10);
    this.ring = new Float64Array(len * 15);
    this.sorted = new Float64Array(len * 15);
    this.hPowRaw = new Float64Array(len);
    this.ring.fill(floorDb);
    this.sorted.fill(floorDb);
    this.hPowRaw.fill(this.floorPow);
  }

  reset(hDb: Float64Array): void {
    this.pos = 0;
    this.ring.fill(this.floorDb);
    this.sorted.fill(this.floorDb);
    hDb.fill(this.floorDb);
    this.hPowRaw.fill(this.floorPow);
  }

  /** Pushes `db[0..len-1]` into the 15-frame window and updates `hDb` and `hPowRaw`. */
  update(db: Float64Array, hDb: Float64Array): void {
    const pos = this.pos;
    this.pos = (pos + 1) % 15;
    const ring = this.ring;
    const sorted = this.sorted;
    const hPowRaw = this.hPowRaw;
    const len = this.len;
    const acc = BACC;
    for (let k = 0; k < len; k++) {
      acc[0] = db[k]; // val
      const base = k * 15;
      acc[1] = ring[base + pos]; // old
      if (acc[0] === acc[1]) continue;
      ring[base + pos] = acc[0];
      let lo = base;
      let hi = base + 15;
      while (lo < hi) {
        const mid = (lo + hi) >> 1;
        if (sorted[mid] < acc[1]) lo = mid + 1;
        else hi = mid;
      }
      if (acc[0] > acc[1]) {
        const end = base + 14;
        while (lo < end && sorted[lo + 1] < acc[0]) {
          sorted[lo] = sorted[lo + 1];
          lo++;
        }
      } else {
        while (lo > base && sorted[lo - 1] > acc[0]) {
          sorted[lo] = sorted[lo - 1];
          lo--;
        }
      }
      sorted[lo] = acc[0];
      acc[2] = sorted[base + 7]; // med
      if (acc[2] !== hDb[k]) {
        hDb[k] = acc[2];
        hPowRaw[k] = Math.exp(acc[2] * LN10_10);
      }
    }
  }
}

/**
 * Precomputed bin layout and reused per-bin scratch arrays for the 18
 * frequency regions of `AudioFeatures`, built once per `(sampleRate, fftSize, count)`.
 */
export class RegionBinLayout {
  readonly regionStart: Int32Array;
  readonly regionEnd: Int32Array;
  readonly regionLen: Int32Array;
  readonly minOdf: Float64Array;
  readonly allContiguous: boolean;
  readonly minNonTonalBin: number;
  readonly maxNonTonalBin: number;
  readonly maxBin: number;
  readonly binPow: Float64Array;
  readonly binRise: Float64Array;
  readonly binFresh: Float64Array;
  readonly tonalMask: Uint8Array;
  readonly needFreshMask: Uint8Array;
  readonly regions: number[][];
  private readonly noteIdx: number;
  private readonly lag: number;
  private readonly scalars = new Float64Array(4);
  private readonly prevRing: Float64Array[];
  private prevPos = 0;
  private prevCount = 0;
  private rangeBank: RangeBank | null = null;
  private heard: Uint8Array | null = null;
  private valsOut: Float64Array | null = null;
  private bandsBuf: number[] | null = null;
  private dbBuf: number[] | null = null;
  private levelDb: Float64Array | null = null;
  private odf: Float64Array | null = null;
  private fresh: Float64Array | null = null;
  private lowMidIdx = 0;
  private bandStart = 0;

  constructor(
    regions: number[][],
    sourceCount: number,
    tonalStart: number,
    tonalEnd: number,
    noteIdx: number,
    lowMidIdx: number,
    odfMinDb: number,
    odfNoiseDb: number,
    kickIdx: number,
    snareIdx: number,
    hatsIdx: number,
    refFall = 0,
    floorBelow = 0,
    lowUnder = 0,
    freshRise = 0,
    lag = 1,
    binCount = 0,
  ) {
    this.regions = regions;
    this.noteIdx = noteIdx;
    this.lag = lag;
    this.scalars[0] = refFall;
    this.scalars[1] = floorBelow;
    this.scalars[2] = lowUnder;
    this.scalars[3] = freshRise;
    this.prevRing = Array.from({ length: lag }, () => new Float64Array(binCount));
    const R = regions.length;
    this.regionStart = new Int32Array(R);
    this.regionEnd = new Int32Array(R);
    this.regionLen = new Int32Array(R);
    this.minOdf = new Float64Array(sourceCount);
    this.tonalMask = new Uint8Array(R);
    this.needFreshMask = new Uint8Array(R);

    let allContiguous = true;
    let minNT = 0x7fffffff;
    let maxNT = 0;
    let maxBin = 1;

    for (let r = 0; r < R; r++) {
      const bins = regions[r];
      const len = bins.length;
      this.regionLen[r] = len;
      if (r < sourceCount) {
        this.minOdf[r] = odfMinDb + odfNoiseDb / Math.sqrt(len);
      }
      const isTonal = r >= tonalStart && r <= tonalEnd;
      if (isTonal) this.tonalMask[r] = 1;
      if (r === kickIdx || r === snareIdx || r === hatsIdx || r === lowMidIdx) {
        this.needFreshMask[r] = 1;
      }

      if (len > 0) {
        const s = bins[0];
        const e = bins[len - 1];
        this.regionStart[r] = s;
        this.regionEnd[r] = e;
        if (e > maxBin) maxBin = e;
        if (len !== e - s + 1) {
          allContiguous = false;
        } else {
          for (let i = 0; i < len; i++) {
            if (bins[i] !== s + i) { allContiguous = false; break; }
          }
        }
        if (!isTonal) {
          for (let i = 0; i < len; i++) {
            const k = bins[i];
            if (k < minNT) minNT = k;
            if (k > maxNT) maxNT = k;
          }
        }
      }
    }

    this.allContiguous = allContiguous;
    this.minNonTonalBin = minNT <= maxNT ? minNT : 1;
    this.maxNonTonalBin = maxNT;
    this.maxBin = maxBin;
    const bufLen = maxBin + 1;
    this.binPow = new Float64Array(bufLen);
    this.binRise = new Float64Array(bufLen);
    this.binFresh = new Float64Array(bufLen);
  }

  resetPrev(): void {
    this.prevPos = 0;
    this.prevCount = 0;
  }

  bindRange(
    rangeBank: RangeBank,
    heard: Uint8Array,
    valsOut: Float64Array,
    bandsBuf: number[],
    dbBuf: number[],
    levelDb: Float64Array,
    odf: Float64Array,
    fresh: Float64Array,
    lowMidIdx: number,
    bandStart: number,
  ): void {
    this.rangeBank = rangeBank;
    this.heard = heard;
    this.valsOut = valsOut;
    this.bandsBuf = bandsBuf;
    this.dbBuf = dbBuf;
    this.levelDb = levelDb;
    this.odf = odf;
    this.fresh = fresh;
    this.lowMidIdx = lowMidIdx;
    this.bandStart = bandStart;
  }

  /** Advances clock/reference scalars, converts non-tonal bins once per hop, and sums all 18 regions. */
  stepRegions(
    db: Float64Array,
    hDb: Float64Array,
    hPowRaw: Float64Array,
    st: Float64Array,
    fAcc: Float64Array,
    top: number,
    silent: boolean,
    first: boolean,
  ): void {
    const was = this.stepScalars(db, st, fAcc, top, silent);
    const sc = this.scalars;
    const acc = BACC;
    acc[0] = fAcc[9];
    acc[1] = fAcc[3];
    acc[7] = sc[3];
    const binPow = this.binPow;
    const binRise = this.binRise;
    const binFresh = this.binFresh;
    const lo = this.minNonTonalBin;
    const hi = this.maxNonTonalBin;
    for (let k = lo; k <= hi; k++) {
      acc[2] = db[k];
      if (acc[2] > acc[0]) {
        acc[3] = Math.exp(acc[2] * LN10_10);
        binPow[k] = acc[3];
        acc[4] = was[k];
        if (!first && acc[2] > acc[4]) {
          if (acc[4] > acc[0]) acc[5] = acc[4];
          else acc[5] = acc[0];
          acc[6] = acc[2] - acc[5];
          binRise[k] = acc[6];
          if (acc[6] > acc[7]) {
            if (acc[4] > acc[0]) binFresh[k] = acc[3] - Math.exp(acc[5] * LN10_10);
            else binFresh[k] = acc[3] - acc[1];
          } else {
            binFresh[k] = 0;
          }
        } else {
          binRise[k] = 0;
          binFresh[k] = 0;
        }
      } else {
        binPow[k] = acc[1];
        binRise[k] = 0;
        binFresh[k] = 0;
      }
    }
    this.sumContiguous(was, hDb, hPowRaw, fAcc, 9, 3, 10, first, this.lowMidIdx, this.levelDb!, this.odf!, this.fresh!);
    this.prevRing[this.prevPos].set(db);
    this.prevPos = (this.prevPos + 1) % this.lag;
    if (this.prevCount < this.lag) this.prevCount++;
    this.rangeBank!.step(this.levelDb!, fAcc, 8, silent, this.heard!, this.valsOut!, this.bandsBuf!, this.dbBuf!, this.bandStart);
  }

  private stepScalars(db: Float64Array, st: Float64Array, fAcc: Float64Array, top: number, silent: boolean): Float64Array {
    const was = this.prevRing[this.prevCount < this.lag ? 0 : this.prevPos];
    if (silent) {
      st[7] = 0;
      st[8] = 0;
    } else {
      spectralCentroidInto(db, top, st, 11, fAcc, 1, st, 7, 8);
    }
    const sc = this.scalars;
    fAcc[8] = fAcc[0] - st[2];
    if (!(fAcc[8] >= 0)) fAcc[8] = 0;
    st[2] = fAcc[0];
    if (fAcc[8] > 0 && fAcc[8] < 0.25) {
      if (st[3] === 0) st[3] = fAcc[8];
      else st[3] += (fAcc[8] - st[3]) * 0.1;
      st[10] = 8 * st[3] * this.lag;
    }
    fAcc[2] = st[0] - sc[0] * fAcc[8];
    if (fAcc[1] > fAcc[2]) st[0] = fAcc[1];
    else st[0] = fAcc[2];
    fAcc[9] = st[0] - sc[1];
    fAcc[10] = st[4];
    fAcc[11] = st[0] - sc[2];
    st[1] = fAcc[1];
    fAcc[3] = Math.exp(fAcc[9] * LN10_10);
    fAcc[13] = st[11];
    return was;
  }

  /** Contiguous region summation across all 18 regions (falling back when non-contiguous), reading scalar floats from `fAcc`. */
  sumContiguous(
    was: Float64Array,
    hDb: Float64Array,
    hPowRaw: Float64Array,
    fAcc: Float64Array,
    floorIdx: number,
    powFloorIdx: number,
    maxHpsIdx: number,
    first: boolean,
    lowMidIdx: number,
    levelDb: Float64Array,
    odf: Float64Array,
    fresh: Float64Array,
  ): void {
    if (!this.allContiguous) {
      this.sumFallback(was, hDb, hPowRaw, fAcc[floorIdx], fAcc[powFloorIdx], first, fAcc[maxHpsIdx], levelDb, odf, fresh);
      return;
    }
    const acc = BACC;
    acc[10] = fAcc[floorIdx];
    acc[3] = fAcc[powFloorIdx];
    acc[12] = fAcc[maxHpsIdx];
    const binPow = this.binPow;
    const binRise = this.binRise;
    const binFresh = this.binFresh;
    const R = this.regions.length;
    const regionLen = this.regionLen;
    const starts = this.regionStart;
    const ends = this.regionEnd;
    const tonalMask = this.tonalMask;
    const needFreshMask = this.needFreshMask;
    const noteIdx = this.noteIdx;
    for (let r = 0; r < R; r++) {
      const len = regionLen[r];
      const lo = starts[r];
      const hi = ends[r];
      if (tonalMask[r]) {
        acc[0] = 0;
        acc[1] = 0;
        for (let k = lo; k <= hi; k++) {
          acc[5] = hDb[k];
          if (acc[5] > acc[10]) {
            acc[0] += hPowRaw[k];
            if (!first) {
              acc[6] = was[k];
              if (acc[5] > acc[6]) {
                if (acc[6] > acc[10]) acc[2] = acc[6];
                else acc[2] = acc[10];
                acc[1] += acc[5] - acc[2];
              }
            }
          } else {
            acc[0] += acc[3];
          }
        }
        levelDb[r] = 10 * Math.log10(acc[0] / len + 1e-30);
        odf[r] = acc[1] / len;
        fresh[r] = 0;
      } else if (r === noteIdx) {
        acc[1] = 0;
        if (!first) for (let k = lo; k <= hi; k++) acc[1] += binRise[k];
        levelDb[r] = acc[12] / 4;
        odf[r] = acc[1] / len;
        fresh[r] = 0;
      } else if (r === lowMidIdx) {
        acc[2] = 0;
        if (!first) for (let k = lo; k <= hi; k++) acc[2] += binFresh[k];
        fresh[r] = acc[2] / len;
      } else if (needFreshMask[r]) {
        acc[0] = 0; acc[1] = 0; acc[2] = 0;
        for (let k = lo; k <= hi; k++) { acc[0] += binPow[k]; acc[1] += binRise[k]; acc[2] += binFresh[k]; }
        levelDb[r] = 10 * Math.log10(acc[0] / len + 1e-30);
        odf[r] = acc[1] / len;
        fresh[r] = acc[2] / len;
      } else {
        acc[0] = 0; acc[1] = 0;
        for (let k = lo; k <= hi; k++) { acc[0] += binPow[k]; acc[1] += binRise[k]; }
        levelDb[r] = 10 * Math.log10(acc[0] / len + 1e-30);
        odf[r] = acc[1] / len;
        fresh[r] = 0;
      }
    }
  }

  /** Fallback region summation if any custom bin list is non-contiguous. */
  sumFallback(
    was: Float64Array,
    hDb: Float64Array,
    hPowRaw: Float64Array,
    floor: number,
    powFloor: number,
    first: boolean,
    maxHps: number,
    levelDb: Float64Array,
    odf: Float64Array,
    fresh: Float64Array,
  ): void {
    const acc = BACC;
    acc[10] = floor;
    acc[3] = powFloor;
    acc[12] = maxHps;
    const binPow = this.binPow;
    const binRise = this.binRise;
    const binFresh = this.binFresh;
    const R = this.regions.length;
    const regionLen = this.regionLen;
    for (let r = 0; r < R; r++) {
      const bins = this.regions[r];
      const len = regionLen[r];
      acc[0] = 0;
      acc[1] = 0;
      acc[2] = 0;
      if (this.tonalMask[r]) {
        for (let bi = 0; bi < len; bi++) {
          const k = bins[bi];
          acc[9] = hDb[k];
          if (acc[9] > acc[10]) {
            acc[0] += hPowRaw[k];
            if (!first) {
              acc[6] = was[k];
              if (acc[9] > acc[6]) {
                if (acc[6] > acc[10]) acc[7] = acc[6];
                else acc[7] = acc[10];
                acc[1] += acc[9] - acc[7];
              }
            }
          } else {
            acc[0] += acc[3];
          }
        }
      } else {
        for (let bi = 0; bi < len; bi++) {
          const k = bins[bi];
          acc[0] += binPow[k];
          acc[1] += binRise[k];
          acc[2] += binFresh[k];
        }
      }
      levelDb[r] = r === this.noteIdx ? acc[12] / 4 : 10 * Math.log10(acc[0] / len + 1e-30);
      odf[r] = acc[1] / len;
      fresh[r] = acc[2] / len;
    }
  }
}

const DEFAULT_FLOOR_RISE = 25;
const DEFAULT_CEIL_FALL = 12;
const FAST_ATTACK = 0.35;

/**
 * Typed-array bank of the 17 `AutoRange` trackers inside `AudioFeatures`
 * (PLAN 46j-5): identical arithmetic to `AutoRange.update` + `normalize`,
 * updating all sources in one loop without per-source call boundaries that box
 * `value` and `dt` in V8.
 */
export class RangeBank {
  private readonly count: number;
  private readonly minSpan: number;
  private readonly maxSpan: number;
  private readonly floor: Float64Array;
  private readonly ceiling: Float64Array;
  private readonly seeded: Uint8Array;

  constructor(count: number, minSpan: number, maxSpan: number) {
    this.count = count;
    this.minSpan = minSpan;
    this.maxSpan = maxSpan;
    this.floor = new Float64Array(count);
    this.ceiling = new Float64Array(count);
    this.seeded = new Uint8Array(count);
  }

  reset(): void {
    this.floor.fill(0);
    this.ceiling.fill(0);
    this.seeded.fill(0);
  }

  /** Updates all ranges (when `!silent`) and writes normalized 0..1 values and dB outputs. */
  step(
    levelDb: Float64Array,
    dtArr: Float64Array,
    dtIdx: number,
    silent: boolean,
    heard: Uint8Array,
    valsOut: Float64Array,
    bandsOut: number[],
    dbOut: number[],
    bandStart: number,
  ): void {
    const acc = BACC;
    const n = this.count;
    const floor = this.floor;
    const ceiling = this.ceiling;
    const seeded = this.seeded;
    const minSpan = this.minSpan;
    const maxSpan = this.maxSpan;
    if (!silent) {
      acc[0] = dtArr[dtIdx];
      if (acc[0] < 0) acc[0] = 0;
      else if (acc[0] > 0.25) acc[0] = 0.25;
      acc[1] = 1 - Math.exp(-acc[0] / DEFAULT_FLOOR_RISE);
      acc[2] = 1 - Math.exp(-acc[0] / DEFAULT_CEIL_FALL);
      for (let r = 0; r < n; r++) {
        acc[3] = levelDb[r];
        if (heard[r]) {
          acc[4] = ceiling[r] - maxSpan;
          if (acc[4] > acc[3]) acc[3] = acc[4];
        }
        if (!seeded[r]) {
          floor[r] = acc[3];
          ceiling[r] = acc[3] + minSpan;
          seeded[r] = 1;
        } else {
          acc[5] = floor[r];
          acc[6] = ceiling[r];
          if (acc[3] < acc[5]) {
            acc[5] += (acc[3] - acc[5]) * FAST_ATTACK;
          } else {
            acc[7] = Math.exp(-(acc[3] - acc[5]) / (minSpan * 2));
            acc[5] += (acc[3] - acc[5]) * acc[1] * acc[7];
          }
          if (acc[3] > acc[6]) acc[6] += (acc[3] - acc[6]) * FAST_ATTACK;
          else acc[6] += (acc[3] - acc[6]) * acc[2];
          if (acc[6] < acc[5] + minSpan) acc[6] = acc[5] + minSpan;
          floor[r] = acc[5];
          ceiling[r] = acc[6];
        }
        if (floor[r] < ceiling[r] - maxSpan) floor[r] = ceiling[r] - maxSpan;
        heard[r] = 1;
      }
    }
    for (let r = 0; r < n; r++) {
      acc[8] = levelDb[r];
      acc[9] = ceiling[r] - floor[r];
      if (acc[9] <= 0) {
        acc[10] = 0;
      } else {
        acc[10] = (acc[8] - floor[r]) / acc[9];
        if (acc[10] < 0) acc[10] = 0;
        else if (acc[10] > 1) acc[10] = 1;
      }
      valsOut[r] = acc[10];
      dbOut[r] = acc[8];
      if (r >= bandStart) bandsOut[r - bandStart] = acc[10];
    }
  }
}

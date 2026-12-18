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

export const LN10_10 = Math.LN10 / 10;
const LN10_20 = Math.LN10 / 20;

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
  const acc = BACC;
  acc[0] = 0;
  acc[1] = 0;
  acc[2] = peak - 50;
  for (let k = 1; k <= top; k++) {
    if (db[k] > acc[2]) {
      acc[3] = Math.exp((db[k] - peak) * LN10_20);
      acc[0] += k * hzPerBin * acc[3];
      acc[1] += acc[3];
    }
  }
  return acc[1] > 0 ? acc[0] / acc[1] : 0;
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
  ) {
    this.regions = regions;
    this.noteIdx = noteIdx;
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

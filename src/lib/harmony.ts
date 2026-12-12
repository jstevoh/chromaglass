/**
 * Timbre and harmony as cord sources (PLAN 48r).
 *
 * The ear (`audioFeatures.ts`) already works out the spectrum's centroid in Hz
 * (`brightness`) and the twelve notes sounding (`chroma`, `chroma.ts`), which
 * only the song follower read. Here both become 0..1 readings a patch cord or
 * Sound Learn mapping can follow (`hitSource.ts`):
 *
 *   - **timbre**: where the spectral centroid sits on a musical log-frequency
 *     scale from 80 Hz (a warm sub-bass sine) to 8 kHz (hats and cymbals),
 *     0 in silence. Log-spaced because octaves, not kilohertz, are how
 *     brightness is heard: a sweep from a pure sine to a sawtooth at one note
 *     lifts the centroid across three to four octaves while leaving the pitch
 *     where it was, and reads the same at full level or 20 dB down;
 *   - **harmony**: how much the chord has changed over the last second,
 *     measured as `1 − r` where `r` is the correlation (`centreChroma` dot
 *     product) between the chord sounding now and the mean chord over the
 *     window a third of a second to a second and a quarter back. A held chord
 *     correlates with itself (`r ≈ 1`, change `0`); a step to the relative
 *     minor reads about `0.44`, to the fourth or fifth `0.89`, and to a chord
 *     with no shared notes `1`, settling back to `0` once the new chord holds;
 *   - **majorMinor**: whether the triad sounding is minor (`0`) or major (`1`),
 *     `0.5` on a single note or open fifth with neither third, and decaying to
 *     `0` in silence so a stopped player moves nothing.
 *
 * Why `chordChromaFromDb` reads down to 110 Hz with linear magnitude rather
 * than borrowing `chromaFromDb` (`chroma.ts`) alone: `chromaFromDb` starts
 * near 390 Hz and compresses 50 dB of range logarithmically so a live band's
 * mix matches a recorded song map (`songFollow.ts`). On a triad around middle C
 * (C4 = 261.6 Hz, E4 = 329.6 Hz, G4 = 392 Hz), starting at 390 Hz drops the
 * root and third of a pure-tone chord outright and gives the fifth harmonic of
 * a bright bass (a major third two octaves up) nearly the weight of the root.
 * Parabolic peak interpolation on the Blackman main lobe already resolves a
 * peak to a tenth of a bin (~4 Hz, half a semitone at A2 = 110 Hz and a
 * quarter at middle C), and linear amplitude weights fundamentals over upper
 * partials in proportion to `1/h`. When a reading carries no raw `spectrum`
 * (a hand-made test stub), `reading.chroma` is used directly.
 */

import type { AudioReading } from './audioFeatures.ts';
import { CHROMA_SILENCE_DB, centreChroma, chromaRange } from './chroma.ts';

/** Bottom and top of the timbre scale, Hz: a warm bass sine (0) to cymbals and air (1). */
export const TIMBRE_LOW_HZ = 80;
export const TIMBRE_HIGH_HZ = 8000;
const TIMBRE_SPAN_OCT = Math.log2(TIMBRE_HIGH_HZ / TIMBRE_LOW_HZ);

/** Chord-chroma search band, Hz: resolved partials above `chromaRange.first`, falling back down to 110 Hz on pure low chords. */
const CHORD_LOW_HZ = 110;
const CHORD_HIGH_HZ = 3200;
const CHORD_RANGE_DB = 42;
const CHORD_MEDIAN_S = 0.22;
const CHROMA_SMOOTH_S = 0.16;

/** Window (seconds ago) representing "the last second's chroma" before a chord transition's smear. */
const REF_NEAR_S = 0.35;
const REF_FAR_S = 1.1;
const HISTORY_KEEP_S = 1.4;

const TIMBRE_GLIDE_S = 0.06;
const HARMONY_GLIDE_S = 0.06;
const QUALITY_GLIDE_S = 0.12;
const SILENCE_FALL_S = 0.2;

const clamp01 = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : Number.isFinite(x) ? x : 0);

/** Spectral centroid in Hz mapped log-linearly onto 0..1 across `TIMBRE_LOW_HZ..TIMBRE_HIGH_HZ` (0 in silence). */
export function timbreFromHz(hz: number): number {
  if (!(hz > 0) || !Number.isFinite(hz)) return 0;
  return clamp01(Math.log2(hz / TIMBRE_LOW_HZ) / TIMBRE_SPAN_OCT);
}

/**
 * Twelve-note pitch-class profile of a spectrum (`db` in dBFS, bins `hzPerBin`
 * wide), C first, summed to 1 (all zero in silence). Reads resolved partials
 * from `chromaRange.first` (~370 Hz, where bins are ≤ 2 semitones wide so
 * adjacent chord thirds do not merge into one bin) weighted by linear
 * amplitude, and falls back down to 110 Hz when a pure-tone chord has fewer
 * than two resolved peaks above ~370 Hz.
 */
function addChordBin(k: number, d: number, b: number, hzPerBin: number, peak: number, out: number[] | Float64Array): number {
  const hz = (k + d) * hzPerBin;
  if (!(hz > 0)) return 0;
  const mag = Math.pow(10, (b - peak) / 20) / Math.sqrt(Math.max(1, hz / 350));
  const m = 69 + 12 * Math.log2(hz / 440);
  const lo = Math.floor(m), fr = m - lo;
  out[((lo % 12) + 12) % 12] += mag * (1 - fr);
  out[(((lo + 1) % 12) + 12) % 12] += mag * fr;
  return mag;
}

export function chordChromaFromDb(db: ArrayLike<number>, hzPerBin: number, out: number[] | Float64Array): void {
  for (let i = 0; i < 12; i++) out[i] = 0;
  if (!(hzPerBin > 0) || db.length < 4) return;
  const { first: hiFirst } = chromaRange(hzPerBin, db.length);
  const loFirst = Math.max(2, Math.ceil(CHORD_LOW_HZ / hzPerBin));
  const last = Math.max(hiFirst, Math.min(db.length - 2, Math.floor(CHORD_HIGH_HZ / hzPerBin)));
  let peak = -Infinity;
  for (let k = loFirst; k <= last; k++) if (db[k] > peak) peak = db[k];
  if (!(peak >= CHROMA_SILENCE_DB)) return;
  const floor = peak - CHORD_RANGE_DB;
  let total = 0;
  let hiPeaks = 0;
  for (let k = hiFirst; k <= last; k++) {
    const a = db[k - 1], b = db[k], c = db[k + 1];
    if (!(b >= a && b >= c) || !(b > floor)) continue;
    const den = a - 2 * b + c;
    const d = den < 0 ? Math.max(-0.5, Math.min(0.5, (0.5 * (a - c)) / den)) : 0;
    total += addChordBin(k, d, b, hzPerBin, peak, out);
    hiPeaks++;
  }
  if (hiPeaks < 2) {
    for (let k = loFirst; k < hiFirst; k++) {
      const a = db[k - 1], b = db[k], c = db[k + 1];
      const den = a - 2 * b + c;
      if (!(den < -0.5 && b > floor)) continue;
      const d = Math.max(-0.5, Math.min(0.5, (0.5 * (a - c)) / den));
      total += addChordBin(k, d, b, hzPerBin, peak, out);
    }
  }
  if (total > 0) for (let i = 0; i < 12; i++) out[i] /= total;
}

/**
 * Major (`1`) vs minor (`0`) triad quality from a normalised 12-note chroma
 * profile (`0.5` when sound has pitch classes but neither triad third, `null`
 * when the profile is empty/silent). Scoring each triad by `min * cbrt(r·3·5)`
 * requires all three notes to be genuinely present so a lone note/fifth reads
 * `0.5` and a weak fifth overtone (`3f`) never ties the root triad.
 */
export function majorMinorOf(chroma: ArrayLike<number>): number | null {
  let sum = 0;
  for (let i = 0; i < 12; i++) sum += chroma[i] ?? 0;
  if (!(sum > 1e-6)) return null;
  let bestMaj = 0;
  let bestMin = 0;
  for (let r = 0; r < 12; r++) {
    const root = (chroma[r] ?? 0) / sum;
    const fifth = (chroma[(r + 7) % 12] ?? 0) / sum;
    const maj3 = (chroma[(r + 4) % 12] ?? 0) / sum;
    const min3 = (chroma[(r + 3) % 12] ?? 0) / sum;
    const majMin = Math.min(root, maj3, fifth);
    const minMin = Math.min(root, min3, fifth);
    const majScore = majMin * majMin * (root + maj3 + fifth);
    const minScore = minMin * minMin * (root + min3 + fifth);
    if (majScore > bestMaj) bestMaj = majScore;
    if (minScore > bestMin) bestMin = minScore;
  }
  if (bestMaj < 1e-5 && bestMin < 1e-5) return 0.5;
  const signed = Math.max(-1, Math.min(1, ((bestMaj - bestMin) / (bestMaj + bestMin + 1e-5)) * 1.15));
  return 0.5 + 0.5 * signed;
}

/** Stateful frame-by-frame tracker for `timbre`, `harmony` and `majorMinor`. */
export class HarmonyEar {
  // Held in a Float64Array so per-frame updates do not box HeapNumbers under pointer compression.
  private readonly out = new Float64Array(3);
  get timbre(): number { return this.out[0]; }
  get harmony(): number { return this.out[1]; }
  get majorMinor(): number { return this.out[2]; }

  private specHz = 0;
  private specCount = -1;
  private specRing: Float64Array[] = [];
  private specTimes: number[] = [];
  private specPos = 0;
  private med = new Float64Array(0);
  private readonly col = new Float64Array(24);
  private readonly live = new Int32Array(24);

  private readonly rawChroma = new Float64Array(12);
  private readonly chroma = new Float64Array(12);
  private readonly centred = new Float64Array(12);
  private readonly ref = new Float64Array(12);
  private readonly histTimes = new Float64Array(256).fill(-Infinity);
  private readonly histChroma = new Float64Array(256 * 12);
  private histPos = 0;
  private histCount = 0;
  private chromaHeard = false;
  private timbreHeard = false;
  private qualityHeard = false;

  reset(): void {
    this.out.fill(0);
    this.specHz = 0;
    this.specCount = -1;
    this.specRing = [];
    this.specTimes = [];
    this.specPos = 0;
    this.chroma.fill(0);
    this.histTimes.fill(-Infinity);
    this.histPos = 0;
    this.histCount = 0;
    this.chromaHeard = false;
    this.timbreHeard = false;
    this.qualityHeard = false;
  }

  update(reading: AudioReading | null, time: number, dt: number): void {
    const out = this.out;
    const fall = Math.exp(-dt / SILENCE_FALL_S);
    if (!reading || reading.silent) {
      out[0] *= fall;
      out[1] *= fall;
      out[2] *= fall;
      if (!reading) {
        this.chromaHeard = false;
        this.timbreHeard = false;
        this.qualityHeard = false;
        this.histTimes.fill(-Infinity);
        this.histPos = 0;
        this.histCount = 0;
      }
      return;
    }

    // 1. Timbre (spectral brightness, 0..1 on the log-Hz scale).
    const rawTimbre = reading.brightness > 0
      ? timbreFromHz(reading.brightness)
      : clamp01(reading.timbre ?? 0);
    out[0] = this.timbreHeard
      ? out[0] + (rawTimbre - out[0]) * (1 - Math.exp(-dt / TIMBRE_GLIDE_S))
      : rawTimbre;
    this.timbreHeard = true;

    // 2. Harmonic profile: short time-median on the spectrum when present, else reading.chroma, smoothed over CHROMA_SMOOTH_S.
    if (reading.spectrum && reading.hzPerBin && reading.spectrum.length >= 4) {
      this.medianChroma(reading.spectrum, reading.hzPerBin, time, this.rawChroma);
    } else if (reading.chroma && reading.chroma.length === 12) {
      for (let i = 0; i < 12; i++) this.rawChroma[i] = reading.chroma[i] ?? 0;
    } else {
      this.rawChroma.fill(0);
    }
    let rawSum = 0;
    for (let i = 0; i < 12; i++) rawSum += this.rawChroma[i];
    if (rawSum > 1e-6) {
      const kSmooth = this.chromaHeard ? 1 - Math.exp(-dt / CHROMA_SMOOTH_S) : 1;
      for (let i = 0; i < 12; i++) this.chroma[i] += (this.rawChroma[i] - this.chroma[i]) * kSmooth;
      this.chromaHeard = true;
    }

    // 3. Harmony change: distance between current centred chroma and the last second's reference.
    const valid = rawSum > 1e-6 && centreChroma(this.chroma, this.centred);
    if (valid) {
      this.ref.fill(0);
      let count = 0;
      let oldestIdx = -1;
      let oldestAge = -1;
      const cap = this.histTimes.length;
      for (let j = 0; j < this.histCount; j++) {
        const idx = (this.histPos - 1 - j + cap) % cap;
        const age = time - this.histTimes[idx];
        if (age < 0 || age > HISTORY_KEEP_S) continue;
        if (age > oldestAge) { oldestAge = age; oldestIdx = idx; }
        if (age >= REF_NEAR_S && age <= REF_FAR_S) {
          const base = idx * 12;
          for (let i = 0; i < 12; i++) this.ref[i] += this.histChroma[base + i];
          count++;
        }
      }
      // Before the first 0.3 s of a chord has aged into the reference window, compare against the earliest frame heard so a held chord starts at 0 rather than flashing 1.
      if (count === 0 && oldestIdx >= 0) {
        const base = oldestIdx * 12;
        for (let i = 0; i < 12; i++) this.ref[i] = this.histChroma[base + i];
        count = 1;
      }
      let target = 0;
      if (count > 0) {
        let norm = 0;
        for (let i = 0; i < 12; i++) norm += this.ref[i] * this.ref[i];
        if (norm > 1e-12) {
          norm = Math.sqrt(norm);
          let dot = 0;
          for (let i = 0; i < 12; i++) dot += this.centred[i] * (this.ref[i] / norm);
          target = clamp01((1 - dot - 0.065) / 0.935);
        }
      }
      out[1] += (target - out[1]) * (1 - Math.exp(-dt / HARMONY_GLIDE_S));
      const writeBase = this.histPos * 12;
      for (let i = 0; i < 12; i++) this.histChroma[writeBase + i] = this.centred[i];
      this.histTimes[this.histPos] = time;
      this.histPos = (this.histPos + 1) % cap;
      if (this.histCount < cap) this.histCount++;
    } else {
      out[1] *= fall;
    }

    // 4. Major vs minor triad quality.
    const quality = majorMinorOf(this.chroma);
    if (quality !== null) {
      out[2] = this.qualityHeard
        ? out[2] + (quality - out[2]) * (1 - Math.exp(-dt / QUALITY_GLIDE_S))
        : quality;
      this.qualityHeard = true;
    } else {
      out[2] *= fall;
    }
  }

  private medianChroma(db: Float64Array, hzPerBin: number, time: number, out: Float64Array): void {
    const n = db.length;
    if (hzPerBin !== this.specHz || n !== this.specCount) {
      this.specHz = hzPerBin;
      this.specCount = n;
      this.specRing = Array.from({ length: 24 }, () => new Float64Array(n).fill(-Infinity));
      this.specTimes = new Array(24).fill(-Infinity);
      this.specPos = 0;
      this.med = new Float64Array(n).fill(-Infinity);
    }
    const first = Math.max(2, Math.ceil(CHORD_LOW_HZ / hzPerBin));
    const last = Math.max(first, Math.min(n - 2, Math.floor(CHORD_HIGH_HZ / hzPerBin)));
    const slot = this.specRing[this.specPos];
    for (let k = first - 1; k <= last + 1; k++) slot[k] = db[k];
    this.specTimes[this.specPos] = time;
    this.specPos = (this.specPos + 1) % this.specRing.length;

    let m = 0;
    for (let j = 0; j < this.specRing.length; j++) {
      if (time >= this.specTimes[j] && time - this.specTimes[j] < CHORD_MEDIAN_S - 1e-9) this.live[m++] = j;
    }
    if (m === 0) {
      chordChromaFromDb(db, hzPerBin, out);
      return;
    }
    const col = this.col;
    for (let k = first - 1; k <= last + 1; k++) {
      for (let a = 0; a < m; a++) {
        const v = this.specRing[this.live[a]][k];
        let b = a;
        while (b > 0 && col[b - 1] > v) { col[b] = col[b - 1]; b--; }
        col[b] = v;
      }
      const h = m >> 1;
      this.med[k] = m % 2 ? col[h] : 0.5 * (col[h - 1] + col[h]);
    }
    chordChromaFromDb(this.med, hzPerBin, out);
  }
}

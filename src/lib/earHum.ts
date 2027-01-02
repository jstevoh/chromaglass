/**
 * Steady 50 or 60 Hz mains hum detection and notch frequencies (PLAN 14g-1f).
 *
 * Measured on a real USB interface in the native Mac app (docs/plan/log/2026-12/
 * 25-14g-1-interface-reading.md): with the player silent, both inputs carried
 * -39 to -42 dBFS RMS strongest at 30, 60, 90 and 120 Hz, about 11 dB under the
 * music. Because the ear's kick band is 30–120 Hz (just two bins in a 1024-pt
 * FFT), that floor compressed every kick's dB rise and cost half the kicks —
 * 48 of 96 heard in the app, 55 of 108 in node, and 108 of 108 once the hum was
 * 10 dB lower — while the input meter still looked healthy.
 *
 * Why a decimated Blackman Goertzel detector instead of the ear's own FFT:
 *   - The ear's 1024-pt FFT has ~47 Hz bins at 48 kHz, far too wide to tell
 *     50 Hz from 60 Hz or a hum line from a kick drum.
 *   - A 16384-sample window (341 ms at 48 kHz) has a Blackman main lobe ~8.8 Hz
 *     wide, cleanly separating 50 Hz, 60 Hz, their harmonics and ±7 Hz off-line
 *     neighbours — while staying inside the Web Audio `AnalyserNode.fftSize`
 *     limit (32768) and letting mains drift by ±0.15 Hz with no loss.
 *   - Hum only lives below 210 Hz, so a two-pass boxcar (triangular) decimator
 *     down to ~3 kHz drops the work 16× (~0.11 ms per call in node) and puts
 *     its first alias around 2.94 kHz ~68 dB down.
 *
 * Pure music rejection: each candidate line is tracked by the 15th percentile
 * of its power over the last 4 s, so kicks and bass notes that pause or change
 * pitch fall away while a steady hum never drops. A family triggers only when
 * its floor clears HUM_FLOOR_DB (-60 dBFS, well above -75 dBFS preamp hiss)
 * AND either the fundamental stands >= 12 dB above its ±7 Hz neighbours with at
 * least one harmonic/sub-harmonic >= 10 dB above its own neighbours, or the
 * fundamental alone stands >= 22 dB above its neighbours (catching a pure 50 or
 * 60 Hz sine hum while rejecting musical humps and detuned bass notes).
 *
 * Nothing here touches Web Audio or the DOM, so `npm run earsides` and scratch
 * harnesses run the exact detector in node.
 */

/** Samples per hum reading at 44.1 / 48 kHz (341 ms at 48 kHz, 371 ms at 44.1 kHz). */
export const HUM_WINDOW = 16384;
/** Window size for a given sample rate, doubled above 56 kHz so 96 kHz keeps the same frequency resolution. */
export function humWindowFor(sampleRate: number): number {
  return sampleRate > 56000 ? 32768 : HUM_WINDOW;
}
/** Seconds between measurements of one side. */
export const HUM_READ_S = 0.25;
/** Readings kept per side (16 × 0.25 s = 4 s). */
export const HUM_HISTORY = 16;
/** Readings required before the first alert (8 × 0.25 s = 2 s). */
export const HUM_MIN_READS = 8;
/** Lower percentile taken over the history window so steady hum persists under music. */
export const HUM_PCT = 0.15;
/** Minimum family RMS floor (dBFS) to call hum: well above -75 dBFS line hiss. */
export const HUM_FLOOR_DB = -60;
/** Fundamental SNR (dB) over ±7 Hz neighbours when a harmonic/sub-harmonic is also present. */
export const HUM_PEAK_DB = 12;
/** Harmonic or sub-harmonic SNR (dB) over ±7 Hz neighbours. */
export const HUM_HARM_DB = 10;
/** Fundamental-only SNR (dB) over ±7 Hz neighbours when no harmonic clears HUM_HARM_DB. */
export const HUM_SOLO_DB = 22;
/** Seconds the warning and notch hold after the last positive reading. */
export const HUM_HOLD_S = 4;
/**
 * Notch filter Q for `connectSides`: at Q = 20, a ±0.05 Hz mains tone drops
 * ~30 dB, ±0.15 Hz drops ~20 dB, and ±5 Hz drops only 0.4 dB, so steady hum
 * vanishes while adjacent kick energy survives.
 */
export const HUM_NOTCH_Q = 20;
/** Time constant (s) for crossfading the dry and notched paths without a click or false onset. */
export const HUM_FADE_S = 0.25;
/** Maximum notch biquads in series (covers 60, 120, 180, 30, 90 or 50, 100, 150, 200). */
export const HUM_NOTCH_COUNT = 5;

export type HumHz = 50 | 60;

// Disjoint families (300 Hz is excluded because it is both 5×60 and 6×50).
const FAMILY_50_MEMBERS = [100, 150, 200] as const;
const FAMILY_60_MEMBERS = [120, 180, 30, 90] as const;

const PROBE_FREQS = [
  50, 43, 57,
  100, 93, 107,
  150, 143, 157,
  200, 193, 207,
  60, 53, 67,
  120, 113, 127,
  180, 173, 187,
  30, 23, 37,
  90, 83, 97,
] as const;

const PROBE_INDEX = new Map<number, number>(PROBE_FREQS.map((f, i) => [f, i]));

interface Decimator {
  readonly windowSize: number;
  readonly decim: number;
  readonly effSr: number;
  readonly outLen: number;
  readonly win: Float32Array;
  readonly buf: Float32Array;
  readonly scale: number;
  readonly coeffs: Float64Array;
  readonly gains: Float64Array;
}

function makeDecimator(sampleRate: number): Decimator {
  const windowSize = humWindowFor(sampleRate);
  const decim = Math.max(1, Math.floor(sampleRate / 3000));
  const effSr = sampleRate / decim;
  const outLen = Math.floor((windowSize - decim) / decim);
  const win = new Float32Array(outLen);
  let winSum = 0;
  for (let i = 0; i < outLen; i++) {
    const x = i / outLen;
    win[i] = 0.42 - 0.5 * Math.cos(2 * Math.PI * x) + 0.08 * Math.cos(4 * Math.PI * x);
    winSum += win[i];
  }
  const scale = Math.SQRT2 / winSum;
  const coeffs = new Float64Array(PROBE_FREQS.length);
  const gains = new Float64Array(PROBE_FREQS.length);
  for (let i = 0; i < PROBE_FREQS.length; i++) {
    const hz = PROBE_FREQS[i];
    coeffs[i] = 2 * Math.cos((2 * Math.PI * hz) / effSr);
    const u = (Math.PI * hz * decim) / sampleRate;
    const sinc = u === 0 ? 1 : Math.sin(u) / u;
    // Compensate the triangular kernel's sinc^2 droop (tiny at <= 207 Hz: -0.13 dB at 200 Hz).
    const g = scale / Math.max(0.1, sinc * sinc);
    gains[i] = g * g;
  }
  return { windowSize, decim, effSr, outLen, win, buf: new Float32Array(outLen), scale, coeffs, gains };
}

function decimate(samples: Float32Array, dec: Decimator): Float32Array {
  const { decim, outLen, win, buf } = dec;
  const invD2 = 1 / (decim * decim);
  const start = samples.length - (outLen + 1) * decim;
  for (let i = 0; i < outLen; i++) {
    const base = start + i * decim;
    let sum = 0;
    for (let k = 0; k < decim; k++) sum += (k + 1) * samples[base + k];
    for (let k = 0; k < decim - 1; k++) sum += (decim - 1 - k) * samples[base + decim + k];
    buf[i] = sum * invD2 * win[i];
  }
  return buf;
}

function goertzelPow(wbuf: Float32Array, coeff: number, gainSq: number): number {
  let s1 = 0;
  let s2 = 0;
  for (let i = 0; i < wbuf.length; i++) {
    const s0 = wbuf[i] + coeff * s1 - s2;
    s2 = s1;
    s1 = s0;
  }
  const pow = s1 * s1 + s2 * s2 - coeff * s1 * s2;
  return pow > 0 ? pow * gainSq : 0;
}

interface FamilyResult {
  base: HumHz;
  hit: boolean;
  totDb: number;
  lines: number[];
  score: number;
}

/** One channel's steady-hum tracker. */
class HumSide {
  private readonly rings: Float64Array[];
  private readonly tmp = new Float64Array(HUM_HISTORY);
  private pos = 0;
  private count = 0;
  hz: HumHz | null = null;
  lines: number[] = [];
  db = -140;
  private held = 0;

  constructor(private readonly dec: Decimator) {
    this.rings = PROBE_FREQS.map(() => new Float64Array(HUM_HISTORY));
  }

  private percentile(hz: number): number {
    const idx = PROBE_INDEX.get(hz)!;
    const ring = this.rings[idx];
    const tmp = this.tmp;
    const n = this.count;
    for (let i = 0; i < n; i++) tmp[i] = ring[i];
    const slice = tmp.subarray(0, n);
    slice.sort();
    return slice[Math.floor((n - 1) * HUM_PCT)] ?? 0;
  }

  private snr(hz: number): { sig: number; snrDb: number } {
    const sig = this.percentile(hz);
    const nbr = 0.5 * (this.percentile(hz - 7) + this.percentile(hz + 7)) + 1e-18;
    return { sig, snrDb: 10 * Math.log10((sig + 1e-18) / nbr) };
  }

  private evaluate(base: HumHz, members: readonly number[]): FamilyResult {
    const fund = this.snr(base);
    let totPow = fund.sig;
    const lines: number[] = [];
    let otherStrong = false;
    for (const f of members) {
      const m = this.snr(f);
      totPow += m.sig;
      if (m.snrDb >= HUM_HARM_DB && 10 * Math.log10(m.sig + 1e-18) >= HUM_FLOOR_DB - 15) {
        lines.push(f);
        otherStrong = true;
      }
    }
    const totDb = 10 * Math.log10(totPow + 1e-18);
    const hit = totDb >= HUM_FLOOR_DB && (
      (fund.snrDb >= HUM_PEAK_DB && otherStrong) || fund.snrDb >= HUM_SOLO_DB
    );
    if (hit) lines.unshift(base);
    return { base, hit, totDb, lines, score: fund.snrDb + lines.length * 6 };
  }

  hear(samples: Float32Array, dt: number): void {
    if (samples.length < this.dec.windowSize) return;
    const wbuf = decimate(samples, this.dec);
    for (let i = 0; i < PROBE_FREQS.length; i++) {
      this.rings[i][this.pos] = goertzelPow(wbuf, this.dec.coeffs[i], this.dec.gains[i]);
    }
    this.pos = (this.pos + 1) % HUM_HISTORY;
    if (this.count < HUM_HISTORY) this.count++;
    if (this.count < HUM_MIN_READS) return;

    const f50 = this.evaluate(50, FAMILY_50_MEMBERS);
    const f60 = this.evaluate(60, FAMILY_60_MEMBERS);
    const winner = f50.hit && f60.hit
      ? (f50.score >= f60.score ? f50 : f60)
      : f60.hit ? f60 : f50.hit ? f50 : null;

    if (winner) {
      this.hz = winner.base;
      this.lines = winner.lines;
      this.db = winner.totDb;
      this.held = HUM_HOLD_S;
    } else {
      this.held = Math.max(0, this.held - Math.max(0, dt));
      if (this.held === 0) {
        this.hz = null;
        this.lines = [];
        this.db = -140;
      }
    }
  }
}

/**
 * Watches both sides of an input, before `SideBalance` leans, for steady 50 or
 * 60 Hz mains hum. Passing `sampleRate <= 0` disables measurement cleanly (used
 * by the node stand-in audio context in `scripts/earsides.mjs`).
 */
export class HumWatch {
  readonly windowSize: number;
  private readonly sides: [HumSide, HumSide] | null;
  private combinedHz: HumHz | null = null;
  private combinedLines: number[] = [];
  private combinedDb = -140;

  constructor(sampleRate: number) {
    if (sampleRate > 0) {
      const dec = makeDecimator(sampleRate);
      this.windowSize = dec.windowSize;
      this.sides = [new HumSide(dec), new HumSide(dec)];
    } else {
      this.windowSize = 0;
      this.sides = null;
    }
  }

  /** Detected mains fundamental (50 or 60 Hz), or null when clean. */
  get hz(): HumHz | null { return this.combinedHz; }
  /** Individual hum frequencies to notch (fundamental first, capped at HUM_NOTCH_COUNT). */
  get lines(): readonly number[] { return this.combinedLines; }
  /** Estimated floor RMS level (dBFS) of the detected hum family, or -140 when clean. */
  get db(): number { return this.combinedDb; }

  /** Measures one side (`0` left, `1` right) over its last `windowSize` samples. */
  hearSide(side: 0 | 1, samples: Float32Array, dt: number): void {
    if (!this.sides) return;
    this.sides[side].hear(samples, dt);
    this.refresh();
  }

  /** Convenience: measures both sides together. */
  hear(left: Float32Array, right: Float32Array, dt: number): void {
    if (!this.sides) return;
    this.sides[0].hear(left, dt);
    this.sides[1].hear(right, dt);
    this.refresh();
  }

  private refresh(): void {
    const [a, b] = this.sides!;
    const pick = a.hz !== null && b.hz !== null
      ? (a.db >= b.db ? a : b)
      : a.hz !== null ? a : b.hz !== null ? b : null;
    if (!pick) {
      this.combinedHz = null;
      this.combinedLines = [];
      this.combinedDb = -140;
      return;
    }
    const base = pick.hz!;
    const merged: number[] = [base];
    for (const s of this.sides!) {
      if (s.hz !== base) continue;
      for (const f of s.lines) {
        if (!merged.includes(f) && merged.length < HUM_NOTCH_COUNT) merged.push(f);
      }
    }
    this.combinedHz = base;
    this.combinedLines = merged;
    this.combinedDb = pick.db;
  }
}

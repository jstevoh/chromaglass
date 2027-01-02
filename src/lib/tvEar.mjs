// The ear: sound in, five numbers out. Runs on the phone; only what `measure`
// returns ever leaves it, never a sample of the sound.
//
//   level, bass, mid, treble   0..1, against the loudest the last while has been
//   hit                        0..1, the attack of a drum or a chord, 0 between them
//
// Everything is relative because a phone on a sofa hears a TV at anything from a
// murmur to a party, and phone makers do not agree on how loud a number is.
const N = 1024;                     // low-band window for bass pitch resolution
const HALF = N >> 1;
const NH = 512;                     // short window for sharp snare/brush timing
const HALF_H = NH >> 1;

function makeFftPlan(size) {
  const rev = new Uint16Array(size);
  for (let i = 0; i < size; i++) {
    let x = i, y = 0;
    for (let b = 1; b < size; b <<= 1) { y = (y << 1) | (x & 1); x >>= 1; }
    rev[i] = y;
  }
  const stages = Math.round(Math.log2(size));
  const wr = new Float64Array(stages), wi = new Float64Array(stages);
  for (let s = 0; s < stages; s++) {
    const a = (-2 * Math.PI) / (2 << s);
    wr[s] = Math.cos(a); wi[s] = Math.sin(a);
  }
  return { size, rev, wr, wi };
}

function fftInPlace(re, im, plan) {
  const n = plan.size, rev = plan.rev, wrTab = plan.wr, wiTab = plan.wi;
  for (let i = 0; i < n; i++) {
    const j = rev[i];
    if (i < j) { const t = re[i]; re[i] = re[j]; re[j] = t; }
  }
  for (let len = 2, s = 0; len <= n; len <<= 1, s++) {
    const wr = wrTab[s], wi = wiTab[s], h = len >> 1;
    for (let i = 0; i < n; i += len) {
      let cr = 1, ci = 0;
      for (let k = i; k < i + h; k++) {
        const xr = re[k + h] * cr - im[k + h] * ci;
        const xi = re[k + h] * ci + im[k + h] * cr;
        re[k + h] = re[k] - xr; im[k + h] = im[k] - xi;
        re[k] += xr; im[k] += xi;
        const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t;
      }
    }
  }
}

function shellSort(arr, count) {
  for (let gap = count >> 1; gap > 0; gap >>= 1) {
    for (let i = gap; i < count; i++) {
      const v = arr[i];
      let j = i;
      while (j >= gap && arr[j - gap] > v) { arr[j] = arr[j - gap]; j -= gap; }
      arr[j] = v;
    }
  }
}

const PLAN_LOW = makeFftPlan(N);
const PLAN_HI = makeFftPlan(NH);
const WIN_LOW = Float32Array.from({ length: N }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N));
const WIN_HI = Float32Array.from({ length: NH }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / NH));
const SCALE_LOW = (16 / (3 * N * N)) * 2;
const SCALE_HI = (16 / (3 * NH * NH)) * 2;

const HARD_SILENCE = -88;           // dBFS floor for digital silence
const NOISE_FREE = -58;             // above this a signal is clearly over room hiss
const NOISE_MARGIN = 4.0;           // dB above tracked room floor required below NOISE_FREE
const FLOOR = new Float64Array([-54, -58, -58, -72]);
const RANGE = 26;                   // dB from "barely there" to full

const LOG_K = 1;                    // gentle log1p keeps guitar strums under kicks riding on bass
const LOW_FLOOR = 0.15;             // keeps silent bass bands from amplifying hiss or hum
const THR_LOW = 0.22;
const THR_PERC = 0.015;
const KMAD_LOW = 3.5;
const KMAD_PERC = 4.0;
const HARD_MIN = 0.15;
const PERC_SCALE = 10;              // matches percussion margin floor to low margin floor
const HOLD_LAG = 0.0107;            // ~10.7 ms comparison lag stops rising attacks from self-masking
const LOCKOUT = 0.14;
const RETRIG_AFTER = 0.045;         // avoids double-firing a drum's own two-hop rise
const RETRIG_MULT = 1.3;            // lets a real drum break through a weak prior ripple

export class Ear {
  // Default 256-sample hop (~5.3 ms at 48 kHz) avoids beating against 60 fps frames so a
  // drum always lands well inside the 1024-sample window by the first frame after onset.
  constructor(sampleRate, hop = 256) {
    this.rate = sampleRate; this.hop = hop;
    const dt = hop / sampleRate;
    this.dt = dt;
    this.buf = new Float32Array(N); this.tail = new Float32Array(hop); this.fresh = 0;
    this.re = new Float32Array(N); this.im = new Float32Array(N);
    this.reH = new Float32Array(NH); this.imH = new Float32Array(NH);
    this.pow = new Float32Array(HALF);
    this.magH = new Float32Array(HALF_H); this.holdH = new Float32Array(HALF_H);

    // Precompute all band bin indices so step() allocates nothing and skips lookups.
    this.bAllA = this.bin(40, N); this.bAllB = this.bin(10000, N);
    this.bBassA = this.bin(40, N); this.bBassB = this.bin(160, N);
    this.bMidA = this.bin(200, N); this.bMidB = this.bin(2000, N);
    this.bTrA = this.bin(2500, N); this.bTrB = this.bin(10000, N);
    this.lowA = this.bin(140, N); this.lowB = this.bin(260, N);
    this.hiA = this.bin(800, NH); this.hiB = this.bin(2200, NH);
    this.hiC = this.bin(5000, NH); this.hiD = this.bin(11000, NH);
    this.invSqrtN3 = 1 / Math.sqrt(Math.max(1, this.hiB - this.hiA));
    this.invSqrtN4 = 1 / Math.sqrt(Math.max(1, this.hiC - this.hiB));
    this.invSqrtN5 = 1 / Math.sqrt(Math.max(1, this.hiD - this.hiC));

    // Precompute exponential decay coefficients once for this sample rate and hop.
    this.avgAlpha = 1 - Math.exp(-dt / 3);
    this.atkAlpha = 1 - Math.exp(-dt / 0.015);
    this.relAlpha = 1 - Math.exp(-dt / 0.16);
    this.floorDown = 1 - Math.exp(-dt / 0.35);
    this.floorUp = 1 - Math.exp(-dt / 15);
    this.holdDecay = Math.exp(-dt / 0.09);
    this.lowDecay = Math.exp(-dt / 0.06);
    this.fullDecay = Math.exp(-dt / 6);
    this.hardDecay = Math.exp(-dt / 8);

    // Delay hold updates to ~HOLD_LAG seconds so finer hops stay invariant to attack rise time.
    this.lagSteps = Math.max(0, Math.round(HOLD_LAG / dt) - 1);
    this.magRing = this.lagSteps > 0 ? Array.from({ length: this.lagSteps }, () => new Float32Array(HALF_H)) : null;
    this.e1Lag = this.lagSteps > 0 ? new Float32Array(this.lagSteps) : null;
    this.lagPos = 0;

    // Short flat hold suppresses 2-hop harmonic beating and early room reflections.
    this.lowRingLen = Math.max(2, Math.round(0.032 / dt));
    this.r1 = new Float32Array(this.lowRingLen);
    this.rPos = 0; this.h1 = 0;

    this.winLen = Math.max(24, Math.round(1.2 / dt));
    this.histLow = new Float32Array(this.winLen); this.histPerc = new Float32Array(this.winLen);
    this.histPos = 0; this.histCount = 0;
    this.scratch = new Float32Array(this.winLen); this.scratch2 = new Float32Array(this.winLen);

    this.peak = new Float64Array([-45, -45, -45, -45]);
    this.avg = new Float64Array(4); this.hasAvg = false;
    this.db = new Float64Array(4);
    this.floorDb = 0; this.hasFloor = false; this.steps = 0;
    this.out = { level: 0, bass: 0, mid: 0, treble: 0, hit: 0 };
    this.fullAll = 0; this.full1 = 0;
    this.hardLow = 0; this.hardPerc = 0;
    this.since = 1; this.last = 0; this.heldHit = 0;
  }
  bin(hz, size) { return Math.max(1, Math.min((size >> 1) - 2, Math.round((hz * size) / this.rate))); }
  /** Feed samples as they come; any length. */
  push(x) {
    for (let i = 0; i < x.length; i++) {
      this.tail[this.fresh++] = x[i];
      if (this.fresh === this.hop) {
        this.buf.copyWithin(0, this.hop); this.buf.set(this.tail, N - this.hop);
        this.fresh = 0; this.step();
      }
    }
  }
  medianThreshold(ring, count, kMad, base) {
    if (count === 0) return base;
    const s = this.scratch, s2 = this.scratch2;
    for (let i = 0; i < count; i++) s[i] = ring[i];
    shellSort(s, count);
    const med = s[count >> 1];
    for (let i = 0; i < count; i++) s2[i] = Math.abs(s[i] - med);
    shellSort(s2, count);
    return med + kMad * s2[count >> 1] + base;
  }
  step() {
    const dt = this.dt, buf = this.buf, re = this.re, im = this.im;
    for (let i = 0; i < N; i++) { re[i] = buf[i] * WIN_LOW[i]; im[i] = 0; }
    fftInPlace(re, im, PLAN_LOW);

    // Run a shorter window on the newest samples so high-frequency snare and brush
    // attacks are localized without adding lookahead wait.
    const reH = this.reH, imH = this.imH, off = N - NH;
    for (let i = 0; i < NH; i++) { reH[i] = buf[off + i] * WIN_HI[i]; imH[i] = 0; }
    fftInPlace(reH, imH, PLAN_HI);

    const pow = this.pow, magH = this.magH, holdH = this.holdH;
    let eAll = 0, eBass = 0, eMid = 0, eTr = 0;
    for (let k = 1; k < HALF; k++) {
      const p = (re[k] * re[k] + im[k] * im[k]) * SCALE_LOW;
      pow[k] = p;
      if (k >= this.bAllA && k <= this.bAllB) eAll += p;
      if (k >= this.bBassA && k <= this.bBassB) eBass += p;
      if (k >= this.bMidA && k <= this.bMidB) eMid += p;
      if (k >= this.bTrA && k <= this.bTrB) eTr += p;
    }
    for (let k = 1; k < HALF_H; k++) {
      magH[k] = Math.sqrt((reH[k] * reH[k] + imH[k] * imH[k]) * SCALE_HI);
    }

    const db = this.db;
    db[0] = 10 * Math.log10(eAll + 1e-12);
    db[1] = 10 * Math.log10(eBass + 1e-12);
    db[2] = 10 * Math.log10(eMid + 1e-12);
    db[3] = 10 * Math.log10(eTr + 1e-12);
    const dbLevel = db[0];
    this.steps++;
    // Wait until the analysis buffer is full before seeding the room floor so a
    // half-empty first frame does not bias the floor 3 dB low on steady hiss.
    const bufFull = this.steps * this.hop >= N;
    if (bufFull) {
      if (!this.hasFloor) { this.floorDb = dbLevel; this.hasFloor = true; }
      else this.floorDb += (dbLevel - this.floorDb) * (dbLevel < this.floorDb ? this.floorDown : this.floorUp);
    }
    const audible = bufFull && dbLevel > HARD_SILENCE && (dbLevel > NOISE_FREE || dbLevel > this.floorDb + NOISE_MARGIN);

    if (!this.hasAvg) {
      for (let i = 0; i < 4; i++) this.avg[i] = db[i];
      this.hasAvg = true;
    }
    const peak = this.peak, avg = this.avg, out = this.out;
    for (let i = 0; i < 4; i++) {
      // The loudest lately: up at once, down 1.5 dB a second, so a quiet song
      // after a loud one is heard again within ten seconds.
      const p = Math.max(db[i], peak[i] - 1.5 * dt, FLOOR[i]);
      peak[i] = p;
      avg[i] += (db[i] - avg[i]) * this.avgAlpha;
      const near = Math.min(1, Math.max(0, (db[i] - (p - RANGE)) / RANGE));
      const over = i === 0 ? 1 : Math.min(1, Math.max(0, 0.5 + (db[i] - avg[i]) / 14));
      const v = audible ? near * over : 0;
      const prev = i === 0 ? out.level : i === 1 ? out.bass : i === 2 ? out.mid : out.treble;
      const next = prev + (v - prev) * (v > prev ? this.atkAlpha : this.relAlpha);
      if (i === 0) out.level = next;
      else if (i === 1) out.bass = next;
      else if (i === 2) out.mid = next;
      else out.treble = next;
    }

    // Low channel: kick-punch energy in 140-260 Hz (above guitar chord fundamentals
    // and mains hum, below vowel F1). Dropping the 40-140 Hz sub term stops sustained
    // power-chord strums and bass room modes from triggering false hits, while gentle
    // log1p(1 * x) keeps quiet strums smaller than kicks riding on bass or reverb.
    let p1 = 0;
    for (let k = this.lowA; k < this.lowB; k++) p1 += pow[k];
    const e1 = Math.sqrt(p1);
    const allE = Math.sqrt(eAll);
    this.fullAll = Math.max(allE, this.fullAll * this.fullDecay);
    this.full1 = Math.max(e1, this.full1 * this.fullDecay, LOW_FLOOR * this.fullAll);
    let m1 = this.h1 * this.lowDecay;
    const r1 = this.r1;
    for (let i = 0; i < this.lowRingLen; i++) {
      if (r1[i] > m1) m1 = r1[i];
    }
    const sc1 = LOG_K / Math.max(this.full1, 1e-9);
    const fLow = Math.max(0, Math.log1p(e1 * sc1) - Math.log1p(m1 * sc1));
    let d1 = e1;
    if (this.lagSteps > 0) {
      d1 = this.e1Lag[this.lagPos];
      this.e1Lag[this.lagPos] = e1;
    }
    r1[this.rPos] = d1;
    this.rPos = (this.rPos + 1) % this.lowRingLen;
    this.h1 = Math.max(d1, m1);

    // Broadband percussion channel: SuperFlux against a decaying per-bin hold
    // across three upper octaves (0.8-2.2, 2.2-5, 5-11 kHz). Taking the geometric
    // mean rejects speech (quiet above 3.5 kHz), bowed strings, and weak hats while
    // keeping snares, claps, brush slaps, and kick clicks strong. Dividing each band
    // by sqrt(bin count) keeps density stable across FFT size and sample rate.
    let d3 = 0, d4 = 0, d5 = 0;
    for (let k = this.hiA; k < this.hiB; k++) {
      const df = magH[k] - Math.max(holdH[k - 1], holdH[k], holdH[k + 1]);
      if (df > 0) d3 += df;
    }
    for (let k = this.hiB; k < this.hiC; k++) {
      const df = magH[k] - Math.max(holdH[k - 1], holdH[k], holdH[k + 1]);
      if (df > 0) d4 += df;
    }
    for (let k = this.hiC; k < this.hiD; k++) {
      const df = magH[k] - Math.max(holdH[k - 1], holdH[k], holdH[k + 1]);
      if (df > 0) d5 += df;
    }
    const percRaw = Math.cbrt((d3 * this.invSqrtN3) * (d4 * this.invSqrtN4) * (d5 * this.invSqrtN5));
    if (this.lagSteps > 0) {
      const delayed = this.magRing[this.lagPos];
      for (let k = 1; k < HALF_H; k++) { holdH[k] = Math.max(delayed[k], holdH[k] * this.holdDecay); delayed[k] = magH[k]; }
      this.lagPos = (this.lagPos + 1) % this.lagSteps;
    } else {
      for (let k = 1; k < HALF_H; k++) holdH[k] = Math.max(magH[k], holdH[k] * this.holdDecay);
    }
    const fPerc = percRaw / Math.max(this.fullAll, 1e-9);

    const c = this.histCount;
    const thrLow = this.medianThreshold(this.histLow, c, KMAD_LOW, THR_LOW);
    const thrPerc = this.medianThreshold(this.histPerc, c, KMAD_PERC, THR_PERC);
    this.since += dt;
    let overLow = 0, overPerc = 0;
    if (c > 20 && audible) {
      overLow = Math.max(0, fLow - thrLow);
      overPerc = Math.max(0, fPerc - thrPerc);
    }
    this.histLow[this.histPos] = fLow; this.histPerc[this.histPos] = fPerc;
    this.histPos = (this.histPos + 1) % this.winLen;
    if (this.histCount < this.winLen) this.histCount++;

    // Per-channel running peak lets brushes and soft kicks press firmly without
    // letting loud snares drown out kicks.
    this.hardLow = Math.max(overLow, this.hardLow * this.hardDecay, HARD_MIN);
    this.hardPerc = Math.max(overPerc, this.hardPerc * this.hardDecay, HARD_MIN / PERC_SCALE);
    const hitLow = overLow > 0 ? overLow / this.hardLow : 0;
    const hitPerc = overPerc > 0 ? overPerc / this.hardPerc : 0;
    const hit = hitLow > hitPerc ? hitLow : hitPerc;
    if (hit > 0.12 && (this.since > LOCKOUT || (this.since > RETRIG_AFTER && hit > RETRIG_MULT * this.last))) {
      if (hit > this.heldHit) this.heldHit = hit;
      this.last = hit; this.since = 0;
    }
  }
  /** The numbers to send. A hit is handed over once, so none is lost or doubled. */
  measure() {
    const o = this.out;
    const m = { level: o.level, bass: o.bass, mid: o.mid, treble: o.treble, hit: this.heldHit };
    this.heldHit = 0;
    return m;
  }
}

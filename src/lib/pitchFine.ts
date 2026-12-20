// The melody's pitch, read between the analyser's bins (PLAN 24.3-place). Moved out of
// audioFeatures.ts (PLAN 19ai, the size ratchet), which calls it once a reading.

/** Where the melody's pitch starts looking, Hz: above a kick's body, at about A2. */
export const MELODY_LOW_HZ = 110;

/*
  The melody's pitch (melodyWalk.ts), kept apart from the analyser's
  `pitch`, because the colour of the music follows that one's class (True
  Synesthesia) and would move if the note were read differently. Two
  differences, both measured by `npm run melody` on a scale of known
  notes with a kick on every beat:

  Between the bins. The `pitch` is a bin's, 43 Hz wide at 1024
  points and 44.1 kHz: two to three semitones at middle C and an octave
  across C2 to C3, so a scale read through it climbs in steps of a bin
  rather than of a note. The peak's neighbours, in the same summed
  decibels, say which side of the bin the note sits, as a parabola
  through the three (the Hann window's main lobe is a parabola near its
  top in decibels).

  Out of the kick's reach. The `pitch` product searches from 55 Hz, where
  a kick's body (45 to 120 Hz) is the loudest thing there is, and under
  a kick on each beat the median's `pitch` read the drum for half of every
  beat (28.8 where the notes were 57 to 81). The melody's search starts
  at MELODY_LOW_HZ, above the body, so the drum is not in its product
  at the fundamental; its harmonics at 2 to 4 times are, and are the
  weaker.
*/
/**
 * `hDb` is the analyser's spectrum in decibels (index = bin), `top` its last bin,
 * `maxHpsBin` the highest fundamental to try. The pitch in MIDI notes with a
 * fraction, 0 where there is no peak.
 */
function hpsInto(hDb: ArrayLike<number>, top: number, b: number, slot: number): void {
  const acc = PACC;
  acc[slot] = hDb[b];
  if (2 * b <= top) acc[slot] += hDb[2 * b];
  if (3 * b <= top) acc[slot] += hDb[3 * b];
  if (4 * b <= top) acc[slot] += hDb[4 * b];
}

export function finePitch(hDb: ArrayLike<number>, top: number, hzPerBin: number, maxHpsBin: number): number {
  PACC[6] = hzPerBin;
  finePitchInto(hDb, top, PACC, 6, maxHpsBin, PACC, 7);
  return PACC[7];
}

/** Same as `finePitch`, reading `hzPerBin` from `hzArr[hzIdx]` and writing into `out[outIdx]`. */
export function finePitchInto(
  hDb: ArrayLike<number>,
  top: number,
  hzArr: Float64Array,
  hzIdx: number,
  maxHpsBin: number,
  out: Float64Array,
  outIdx: number,
): void {
  const acc = PACC;
  acc[6] = hzArr[hzIdx];
  const fineLo = Math.max(2, Math.ceil(MELODY_LOW_HZ / acc[6]));
  let fineBin = -1;
  acc[1] = -Infinity;
  for (let b = fineLo; b <= maxHpsBin; b++) {
    acc[0] = hDb[b];
    if (2 * b <= top) acc[0] += hDb[2 * b];
    if (3 * b <= top) acc[0] += hDb[3 * b];
    if (4 * b <= top) acc[0] += hDb[4 * b];
    if (acc[0] > acc[1]) { acc[1] = acc[0]; fineBin = b; }
  }
/*
  A peak, and only a peak. In silence, and under a kick's skirt, the
  product is flat or climbs to the search's own floor, and "the highest"
  of a flat run is its first bin: 47.8, the floor's note, read for
  silence and laid as a drop (the review of #537). A reading counts only
  where the product is strictly above both neighbours.
      */
  if (fineBin > 1 && fineBin < top) {
    hpsInto(hDb, top, fineBin - 1, 2);
    hpsInto(hDb, top, fineBin + 1, 3);
    if (acc[2] < acc[1] && acc[3] < acc[1]) {
      acc[4] = acc[2] - 2 * acc[1] + acc[3];
      if (acc[4] < 0) {
        acc[5] = (0.5 * (acc[2] - acc[3])) / acc[4];
        if (acc[5] < -0.5) acc[5] = -0.5;
        else if (acc[5] > 0.5) acc[5] = 0.5;
      } else {
        acc[5] = 0;
      }
      out[outIdx] = 69 + 12 * Math.log2(((fineBin + acc[5]) * acc[6]) / 440);
      return;
    }
  }
  out[outIdx] = 0;
}

const PEAK_CAP = 64;
const LN10_20 = Math.LN10 / 20;
const H_WEIGHT = new Float64Array([0, 1, 0.9, 0.81, 0.729, 0.6561, 0.59049, 0.531441, 0.4782969]);
const peakHzBuf = new Float64Array(PEAK_CAP);
const peakMagBuf = new Float64Array(PEAK_CAP);
const candHzBuf = new Float64Array(PEAK_CAP * 2);
// Raw-double scratch slots so V8 never boxes loop accumulators into HeapNumbers (`npm run eargc`, see pulseEar.ts).
const PACC = new Float64Array(16);

/**
 * Sub-bin fundamental MIDI pitch from spectral harmonic peaks (40 Hz..1 kHz,
 * 0 in silence or broadband drum noise; PLAN 48f-4, 48r). Resolves bass notes
 * between the 43 Hz FFT bins without sub-octave ties on pure tones.
 */
export function subBinPitch(hDb: Float64Array, top: number, hzPerBin: number, silenceDb: number): number {
  PACC[12] = hzPerBin;
  PACC[13] = silenceDb;
  subBinPitchInto(hDb, top, PACC, 12, 13, PACC, 14);
  return PACC[14];
}

/** Same as `subBinPitch`, reading `hzPerBin` and `silenceDb` from `src` and writing into `out[outIdx]`. */
export function subBinPitchInto(
  hDb: Float64Array,
  top: number,
  src: Float64Array,
  hzIdx: number,
  silenceIdx: number,
  out: Float64Array,
  outIdx: number,
): void {
  const acc = PACC;
  acc[14] = src[hzIdx]; // hzPerBin
  acc[15] = src[silenceIdx];
  acc[0] = -Infinity; // hPeak
  for (let k = 1; k <= top; k++) if (hDb[k] > acc[0]) acc[0] = hDb[k];
  if (acc[0] < acc[15]) { out[outIdx] = 0; return; }
  subBinProminence(hDb, top, out, outIdx);
}

function subBinProminence(hDb: Float64Array, top: number, out: Float64Array, outIdx: number): void {
  const acc = PACC;
  const rawMax = Math.ceil(3600 / acc[14]);
  const maxK = rawMax < top - 1 ? rawMax : top - 1;
  acc[1] = 0; // sumDb
  acc[2] = acc[0] - 60;
  for (let k = 1; k <= maxK; k++) acc[1] += hDb[k] > acc[2] ? hDb[k] : acc[2];
  if (acc[0] - acc[1] / (maxK > 1 ? maxK : 1) < 12) { out[outIdx] = 0; return; }
  solveSubBinPitch(hDb, maxK, out, outIdx);
}

function solveSubBinPitch(hDb: Float64Array, maxK: number, out: Float64Array, outIdx: number): void {
  const acc = PACC;
  acc[2] = acc[0] - 36; // floor
  let np = 0;
  for (let k = 1; k <= maxK && np < PEAK_CAP; k++) {
    acc[3] = hDb[k];
    if (acc[3] <= acc[2]) continue;
    if (k > 1) acc[4] = hDb[k - 1];
    else if (hDb[0] < acc[3]) acc[4] = hDb[0];
    else acc[4] = acc[3];
    acc[5] = hDb[k + 1];
    if (!(acc[3] >= acc[4] && acc[3] >= acc[5] && (acc[3] > acc[4] || acc[3] > acc[5]))) continue;
    acc[6] = acc[4] - 2 * acc[3] + acc[5];
    if (acc[6] < -1e-6) {
      acc[7] = (0.5 * (acc[4] - acc[5])) / acc[6];
      if (acc[7] < -0.5) acc[7] = -0.5;
      else if (acc[7] > 0.5) acc[7] = 0.5;
    } else {
      acc[7] = 0;
    }
    acc[7] = (k + acc[7]) * acc[14];
    if (acc[7] >= 38) {
      peakHzBuf[np] = acc[7];
      peakMagBuf[np] = Math.exp((acc[3] - acc[0]) * LN10_20);
      np++;
    }
  }
  if (np === 0) { out[outIdx] = 0; return; }
  let nc = 0;
  for (let i = 0; i < np; i++) {
    acc[3] = peakHzBuf[i];
    if (acc[3] >= 40 && acc[3] <= 1000) candHzBuf[nc++] = acc[3];
    if (i + 1 < np && nc < candHzBuf.length) {
      acc[4] = peakHzBuf[i + 1] - acc[3];
      if (acc[4] >= 40 && acc[4] <= 500) {
        acc[5] = acc[3] / acc[4];
        const h = Math.round(acc[5]);
        acc[6] = acc[5] - h;
        if (acc[6] < 0) acc[6] = -acc[6];
        if (h >= 1 && h <= 6 && acc[6] < 0.1) candHzBuf[nc++] = acc[3] / h;
      }
    }
  }
  acc[0] = 0; // bestScore
  acc[1] = 0; // bestHz
  for (let c = 0; c < nc; c++) {
    acc[2] = candHzBuf[c]; // f0
    scoreSubBinCandidate(np);
  }
  if (acc[1] > 0) out[outIdx] = 69 + 12 * Math.log2(acc[1] / 440);
  else out[outIdx] = 0;
}

function scoreSubBinCandidate(np: number): void {
  const acc = PACC;
  acc[3] = 0; // score
  acc[4] = 0; // fSum
  acc[5] = 0; // wSum
  let hMask = 0;
  for (let h = 1; h <= 8; h++) {
    acc[8] = h * acc[2];
    if (acc[8] > 3600) break;
    acc[9] = 0.35 * acc[14];
    acc[10] = 0.045 * acc[8];
    if (acc[10] > acc[9]) acc[9] = acc[10];
    bestHarmonicPeak(np);
    if (acc[6] > 0) {
      hMask |= 1 << h;
      acc[3] += acc[6] * H_WEIGHT[h];
      if (acc[8] > 120) acc[11] = acc[6] * 2;
      else acc[11] = acc[6] * 0.6;
      acc[4] += acc[11] * (acc[7] / h);
      acc[5] += acc[11];
    }
  }
  if ((hMask & 2) === 0 && (hMask & 12) !== 12) return;
  acc[12] = Math.log2(acc[2] / 40);
  if (!(acc[12] > 0)) acc[12] = 0;
  acc[3] /= 1 + 0.05 * acc[12];
  if (acc[3] > acc[0] && acc[5] > 0) {
    acc[0] = acc[3];
    acc[1] = acc[4] / acc[5];
  }
}

function bestHarmonicPeak(np: number): void {
  const acc = PACC;
  acc[6] = 0; // hitMag
  acc[7] = 0; // hitHz
  for (let p = 0; p < np; p++) {
    acc[10] = peakHzBuf[p] - acc[8];
    if (acc[10] < 0) acc[10] = -acc[10];
    if (acc[10] <= acc[9] && peakMagBuf[p] > acc[6]) {
      acc[6] = peakMagBuf[p];
      acc[7] = peakHzBuf[p];
    }
  }
}

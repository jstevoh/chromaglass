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
function hpsAt(hDb: ArrayLike<number>, top: number, b: number): number {
  const acc = PACC;
  acc[0] = hDb[b];
  if (2 * b <= top) acc[0] += hDb[2 * b];
  if (3 * b <= top) acc[0] += hDb[3 * b];
  if (4 * b <= top) acc[0] += hDb[4 * b];
  return acc[0];
}

export function finePitch(hDb: ArrayLike<number>, top: number, hzPerBin: number, maxHpsBin: number): number {
  const fineLo = Math.max(2, Math.ceil(MELODY_LOW_HZ / hzPerBin));
  let fineBin = -1;
  PACC[1] = -Infinity;
  for (let b = fineLo; b <= maxHpsBin; b++) {
    const h = hpsAt(hDb, top, b);
    if (h > PACC[1]) { PACC[1] = h; fineBin = b; }
  }
  const fineBest = PACC[1];
/*
  A peak, and only a peak. In silence, and under a kick's skirt, the
  product is flat or climbs to the search's own floor, and "the highest"
  of a flat run is its first bin: 47.8, the floor's note, read for
  silence and laid as a drop (the review of #537). A reading counts only
  where the product is strictly above both neighbours.
      */
  if (fineBin > 1 && fineBin < top) {
    const a = hpsAt(hDb, top, fineBin - 1), c = hpsAt(hDb, top, fineBin + 1);
    if (a < fineBest && c < fineBest) {
      const den = a - 2 * fineBest + c;
      const delta = den < 0 ? Math.max(-0.5, Math.min(0.5, 0.5 * (a - c) / den)) : 0;
      return 69 + 12 * Math.log2(((fineBin + delta) * hzPerBin) / 440);
    }
  }
  return 0;
}

const PEAK_CAP = 64;
const LN10_20 = Math.LN10 / 20;
const H_WEIGHT = new Float64Array([0, 1, 0.9, 0.81, 0.729, 0.6561, 0.59049, 0.531441, 0.4782969]);
const peakHzBuf = new Float64Array(PEAK_CAP);
const peakMagBuf = new Float64Array(PEAK_CAP);
const candHzBuf = new Float64Array(PEAK_CAP * 2);
// Raw-double scratch slots so V8 never boxes loop accumulators into HeapNumbers (`npm run eargc`, see pulseEar.ts).
const PACC = new Float64Array(12);

/**
 * Sub-bin fundamental MIDI pitch from spectral harmonic peaks (40 Hz..1 kHz,
 * 0 in silence or broadband drum noise; PLAN 48f-4, 48r). Resolves bass notes
 * between the 43 Hz FFT bins without sub-octave ties on pure tones.
 */
export function subBinPitch(hDb: Float64Array, top: number, hzPerBin: number, silenceDb: number): number {
  const acc = PACC;
  acc[0] = -Infinity; // hPeak
  for (let k = 1; k <= top; k++) if (hDb[k] > acc[0]) acc[0] = hDb[k];
  if (acc[0] < silenceDb) return 0;
  const maxK = Math.min(top - 1, Math.ceil(3600 / hzPerBin));
  acc[1] = 0; // sumDb
  acc[2] = acc[0] - 60;
  for (let k = 1; k <= maxK; k++) acc[1] += hDb[k] > acc[2] ? hDb[k] : acc[2];
  if (acc[0] - acc[1] / Math.max(1, maxK) < 12) return 0;
  acc[2] = acc[0] - 36; // floor
  let np = 0;
  for (let k = 1; k <= maxK && np < PEAK_CAP; k++) {
    acc[3] = hDb[k];
    if (acc[3] <= acc[2]) continue;
    acc[4] = k > 1 ? hDb[k - 1] : (hDb[0] < acc[3] ? hDb[0] : acc[3]);
    acc[5] = hDb[k + 1];
    if (!(acc[3] >= acc[4] && acc[3] >= acc[5] && (acc[3] > acc[4] || acc[3] > acc[5]))) continue;
    acc[6] = acc[4] - 2 * acc[3] + acc[5];
    acc[7] = acc[6] < -1e-6 ? Math.max(-0.5, Math.min(0.5, (0.5 * (acc[4] - acc[5])) / acc[6])) : 0;
    acc[7] = (k + acc[7]) * hzPerBin;
    if (acc[7] >= 38) {
      peakHzBuf[np] = acc[7];
      peakMagBuf[np] = Math.exp((acc[3] - acc[0]) * LN10_20);
      np++;
    }
  }
  if (np === 0) return 0;
  let nc = 0;
  for (let i = 0; i < np; i++) {
    if (peakHzBuf[i] >= 40 && peakHzBuf[i] <= 1000) candHzBuf[nc++] = peakHzBuf[i];
    if (i + 1 < np && nc < candHzBuf.length) {
      acc[3] = peakHzBuf[i + 1] - peakHzBuf[i];
      if (acc[3] >= 40 && acc[3] <= 500) {
        acc[4] = peakHzBuf[i] / acc[3];
        const h = Math.round(acc[4]);
        if (h >= 1 && h <= 6 && Math.abs(acc[4] - h) < 0.1) candHzBuf[nc++] = peakHzBuf[i] / h;
      }
    }
  }
  acc[0] = 0; // bestScore
  acc[1] = 0; // bestHz
  for (let c = 0; c < nc; c++) {
    acc[2] = candHzBuf[c]; // f0
    acc[3] = 0; // score
    acc[4] = 0; // fSum
    acc[5] = 0; // wSum
    let hasH1 = false, hasH2 = false, hasH3 = false;
    for (let h = 1; h <= 8; h++) {
      acc[8] = h * acc[2];
      if (acc[8] > 3600) break;
      acc[9] = 0.35 * hzPerBin;
      acc[10] = 0.045 * acc[8];
      if (acc[10] > acc[9]) acc[9] = acc[10];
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
      if (acc[6] > 0) {
        if (h === 1) hasH1 = true;
        else if (h === 2) hasH2 = true;
        else if (h === 3) hasH3 = true;
        acc[3] += acc[6] * H_WEIGHT[h];
        acc[11] = acc[6] * (acc[8] > 120 ? 2 : 0.6);
        acc[4] += acc[11] * (acc[7] / h);
        acc[5] += acc[11];
      }
    }
    if (!(hasH1 || (hasH2 && hasH3))) continue;
    acc[3] /= 1 + 0.05 * Math.max(0, Math.log2(acc[2] / 40));
    if (acc[3] > acc[0] && acc[5] > 0) {
      acc[0] = acc[3];
      acc[1] = acc[4] / acc[5];
    }
  }
  return acc[1] > 0 ? 69 + 12 * Math.log2(acc[1] / 440) : 0;
}

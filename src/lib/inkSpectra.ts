/*
  Measured ink spectra and fluorescence, the CPU reference for PLAN 53-19
  (with 47c's absorption law and 18l-1's depth turning).

  An ink in `src/lib/dye.ts` is three numbers (one absorbance per band), so
  no colour can change hue order with depth and nothing gives light back.
  Here every ink keeps its measured PhotochemCAD absorption and emission
  curves across 300 to 780 nm at 2 nm steps (241 samples; see
  `src/lib/inkSpectraData.ts` for table numbers, solvents and citations):
    - H. Du, R. A. Fuh, J. Li, A. Corkan, J. S. Lindsey,
      Photochem. Photobiol. 68, 141–142 (1998).
    - J. M. Dixon, M. Taniguchi, J. S. Lindsey,
      Photochem. Photobiol. 81, 212–213 (2005).

  Physics model (one well-mixed layer, transmission geometry, full spectrum):
    - Lamp: `'white'` is the app's 5500 K Planck blackbody from 380 nm
      (zero in the UV below 380 nm, matching `lampLinear` in
      `src/lib/filmTable.ts`). A narrow lamp `{ nm, width }` is a Gaussian
      centred at `nm` with FWHM `width`, scaled to carry the same total
      radiant power across the grid as `'white'`.
    - Units: an amount of 1 equals `c · L = 1e-5 M·cm` in Beer–Lambert's
      decadic form `A(λ) = ln(10) · ε(λ) · c · L`, with `ε(λ)` in M⁻¹ cm⁻¹
      from PhotochemCAD. Relative molar extinctions between all five inks
      are preserved; strong dyes have Napierian optical depth ~1 around
      amount 1.
    - Transmission: Beer–Lambert through the summed absorbance `A(λ)` of
      every ink present: `L_through(λ) = L(λ) · exp(-A(λ))`.
    - Fluorescence: both the **photon energy (Stokes) factor** and the
      **glow's own self-reabsorption** are kept:
        * Quantum yield `Φ_k` counts photons emitted per photon absorbed.
          Converting incident power absorbed at `λ_ex` to photon rate,
          emitting with normalised photon shape `e_k(λ_em)` (which sums to 1
          regardless of excitation wavelength, Kasha's rule), and converting
          back to emitted power at `λ_em` introduces the factor `λ_ex / λ_em`.
        * Half of the isotropic emission travels toward the viewer.
        * In transmission geometry (lamp at depth `u = 0`, viewer at
          `u = 1`), light absorbed in slice `du` at depth `u ∈ [0, 1]` sees
          incident attenuation `exp(-A(λ_ex) · u)` and its viewer-bound
          glow sees escape attenuation `exp(-A(λ_em) · (1 - u))`. Integrating
          over `u ∈ [0, 1]` gives the closed-form inner-filter kernel:

            I(A_ex, A_em) = (exp(-A_ex) - exp(-A_em)) / (A_em - A_ex),

          evaluated as `exp(-0.5 * (A_ex + A_em)) * (1 + d² / 24)` when
          `|d| = |A_em - A_ex| < 1e-6` to avoid 0/0 cancellation.
    - Colour: both `through` and `glow` are integrated against `cie` from
      `src/lib/filmTable.ts`, white-balanced to the `'white'` lamp's D65
      point `(0.9505, 1, 1.089)` exactly as `lampLinear` does, and converted
      to linear sRGB (unclamped, so narrow spectral lamps outside the sRGB
      gamut may carry negative channels). Under `'white'`, an empty layer
      returns `(1, 1, 1)` (within 0.0002, matching `lampLinear`) and zero
      glow.

  No GPU or DOM code lives here; the plate shader and its UV Lamp dial are
  a separate later step (PLAN 53-19b).
*/

import { cie, planck } from './filmTable';
import {
  INK_NM_COUNT,
  INK_NM_START,
  INK_NM_STEP,
  INK_SPECTRA_DATA,
} from './inkSpectraData';

/** Narrow spectral lamp: a Gaussian line centred at `nm` with FWHM `width` (both nm). */
export type InkLamp = 'white' | { nm: number; width: number };

/** Linear sRGB light transmitted through the layer and emitted toward the viewer. */
export interface InkLight {
  through: [number, number, number];
  glow: [number, number, number];
}

/** Named inks backed by measured PhotochemCAD tables. */
export const INKS: readonly string[] = Object.freeze([
  'fluorescein',
  'rhodamineB',
  'chlorophyllA',
  'betaCarotene',
  'quinine',
]);

/*
  Converts PhotochemCAD's decadic molar extinction ε (M⁻¹ cm⁻¹) into
  Napierian optical depth per unit `amount` (1 amount = 1e-5 M·cm).
*/
const OPTICAL_UNIT = Math.LN10 * 1e-5;
const FWHM_TO_SIGMA = 1 / (2 * Math.sqrt(2 * Math.LN2));
const HALF_TO_VIEWER = 0.5;
const DIFF_EPS = 1e-6;

interface PreparedInk {
  /** Napierian absorbance per unit amount at each grid wavelength. */
  abs: Float64Array;
  /** Quantum yield (0 for non-fluorescent inks). */
  quantumYield: number;
  /** Normalised emission weights (sum === 1) or null. */
  ems: Float64Array | null;
  /** Indices where `ems[j] > 0`, to skip empty spectral regions. */
  emsIdx: Int32Array | null;
}

const NM = new Float64Array(INK_NM_COUNT);
const CIE_X = new Float64Array(INK_NM_COUNT);
const CIE_Y = new Float64Array(INK_NM_COUNT);
const CIE_Z = new Float64Array(INK_NM_COUNT);
const WHITE = new Float64Array(INK_NM_COUNT);

let whiteXw = 0;
let whiteYw = 0;
let whiteZw = 0;
let whitePower = 0;

for (let i = 0; i < INK_NM_COUNT; i++) {
  const l = INK_NM_START + i * INK_NM_STEP;
  NM[i] = l;
  const [x, y, z] = cie(l);
  CIE_X[i] = x;
  CIE_Y[i] = y;
  CIE_Z[i] = z;
  const p = l >= 380 ? planck(l, 5500) : 0;
  WHITE[i] = p;
  whiteXw += p * x;
  whiteYw += p * y;
  whiteZw += p * z;
  whitePower += p;
}

const SCALE_X = 0.9505 / whiteXw;
const SCALE_Y = 1 / whiteYw;
const SCALE_Z = 1.089 / whiteZw;

function spectrumToLinearSrgb(spec: Float64Array): [number, number, number] {
  let X = 0;
  let Y = 0;
  let Z = 0;
  for (let i = 0; i < INK_NM_COUNT; i++) {
    const v = spec[i];
    if (v === 0) continue;
    X += v * CIE_X[i];
    Y += v * CIE_Y[i];
    Z += v * CIE_Z[i];
  }
  X *= SCALE_X;
  Y *= SCALE_Y;
  Z *= SCALE_Z;
  return [
    3.2406 * X - 1.5372 * Y - 0.4986 * Z,
    -0.9689 * X + 1.8758 * Y + 0.0415 * Z,
    0.0557 * X - 0.204 * Y + 1.057 * Z,
  ];
}

const PREPARED: Record<string, PreparedInk> = Object.create(null);

for (const name of INKS) {
  const raw = INK_SPECTRA_DATA[name];
  const abs = new Float64Array(INK_NM_COUNT);
  for (let i = 0; i < INK_NM_COUNT; i++) {
    abs[i] = raw.abs[i] * OPTICAL_UNIT;
  }

  let ems: Float64Array | null = null;
  let emsIdx: Int32Array | null = null;
  if (raw.ems && raw.quantumYield > 0) {
    let sum = 0;
    for (let i = 0; i < INK_NM_COUNT; i++) sum += raw.ems[i];
    if (sum > 0) {
      ems = new Float64Array(INK_NM_COUNT);
      const active: number[] = [];
      for (let i = 0; i < INK_NM_COUNT; i++) {
        const v = raw.ems[i] / sum;
        ems[i] = v;
        if (v > 0) active.push(i);
      }
      emsIdx = Int32Array.from(active);
    }
  }

  PREPARED[name] = { abs, quantumYield: raw.quantumYield, ems, emsIdx };
}

function buildLamp(lamp: InkLamp, out: Float64Array): void {
  if (lamp === 'white') {
    out.set(WHITE);
    return;
  }
  const { nm, width } = lamp;
  if (!Number.isFinite(nm) || !Number.isFinite(width) || width <= 0) {
    out.fill(0);
    return;
  }
  const invSigma = 1 / (width * FWHM_TO_SIGMA);
  let sum = 0;
  for (let i = 0; i < INK_NM_COUNT; i++) {
    const z = (NM[i] - nm) * invSigma;
    const g = Math.exp(-0.5 * z * z);
    out[i] = g;
    sum += g;
  }
  if (sum <= 0 || !Number.isFinite(sum)) {
    out.fill(0);
    return;
  }
  const scale = whitePower / sum;
  for (let i = 0; i < INK_NM_COUNT; i++) out[i] *= scale;
}

/*
  Scratch buffers kept at module scope? No — `inkLight` is a pure reference
  called from node harnesses (never inside a tight per-frame GPU loop), and
  fresh typed arrays keep it trivially re-entrant. At 241 Float64s each the
  allocation is ~2 KB and runs in microseconds.
*/

/**
 * Light transmitted through one well-mixed layer of measured inks and the
 * fluorescence glow emitted toward the viewer, both as linear sRGB where
 * an empty layer under `'white'` is `(1, 1, 1)` with no glow.
 */
export function inkLight(layer: Record<string, number>, lamp: InkLamp): InkLight {
  const incident = new Float64Array(INK_NM_COUNT);
  buildLamp(lamp, incident);

  const totalAbs = new Float64Array(INK_NM_COUNT);
  const activeInks: Array<{ ink: PreparedInk; amount: number }> = [];

  for (const key of Object.keys(layer)) {
    const ink = PREPARED[key];
    if (!ink) continue;
    const amount = layer[key];
    if (!Number.isFinite(amount) || amount <= 0) continue;
    activeInks.push({ ink, amount });
    const a = ink.abs;
    for (let i = 0; i < INK_NM_COUNT; i++) {
      totalAbs[i] += a[i] * amount;
    }
  }

  const expAbs = new Float64Array(INK_NM_COUNT);
  const transmitted = new Float64Array(INK_NM_COUNT);
  for (let i = 0; i < INK_NM_COUNT; i++) {
    const e = Math.exp(-totalAbs[i]);
    expAbs[i] = e;
    transmitted[i] = incident[i] * e;
  }

  const emitted = new Float64Array(INK_NM_COUNT);
  for (let k = 0; k < activeInks.length; k++) {
    const { ink, amount } = activeInks[k];
    if (!ink.ems || !ink.emsIdx || !(ink.quantumYield > 0)) continue;
    const inkAbs = ink.abs;
    const ems = ink.ems;
    const emsIdx = ink.emsIdx;
    const gain = HALF_TO_VIEWER * ink.quantumYield;

    for (let i = 0; i < INK_NM_COUNT; i++) {
      const li = incident[i];
      if (!(li > 0)) continue;
      const ai = totalAbs[i];
      const inkAi = inkAbs[i] * amount;
      if (!(ai > 0) || !(inkAi > 0)) continue;
      const expAi = expAbs[i];
      const coeff = gain * li * inkAi * NM[i];

      if (!Number.isFinite(ai) || !Number.isFinite(coeff)) {
        const share = Number.isFinite(ai) ? inkAi / ai : 1 / activeInks.length;
        const fall = gain * li * share * NM[i];
        for (let m = 0; m < emsIdx.length; m++) {
          const j = emsIdx[m];
          emitted[j] += (fall * expAbs[j] * ems[j]) / NM[j];
        }
        continue;
      }

      for (let m = 0; m < emsIdx.length; m++) {
        const j = emsIdx[m];
        const aj = totalAbs[j];
        const d = aj - ai;
        let depthInt: number;
        if (Math.abs(d) < DIFF_EPS) {
          depthInt = Math.exp(-0.5 * (ai + aj)) * (1 + (d * d) / 24);
        } else {
          depthInt = (expAi - expAbs[j]) / d;
        }
        emitted[j] += (coeff * depthInt * ems[j]) / NM[j];
      }
    }
  }

  return {
    through: spectrumToLinearSrgb(transmitted),
    glow: spectrumToLinearSrgb(emitted),
  };
}

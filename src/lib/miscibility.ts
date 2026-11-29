/**
 * Pairwise liquid miscibility from Flory–Huggins regular-solution theory (PLAN RM-D).
 *
 * `repel` in `lib/liquidPhase.ts` was a single scalar per cell, so any liquid with
 * `repel > 0` refused to mix with *everything*, including another oil of its own
 * nonpolar family. Real liquids mix or part in pairs, governed by the dimensionless
 * Flory–Huggins interaction parameter χ_ij = z Δε_ij / (k_B T) (Flory 1942; Huggins
 * 1942; Mao, Kuldinow, Haataja & Košmrlj 2019, Soft Matter 15:1297):
 *
 *   - Equal-molar-volume binary spinodal / critical point: χ_c = 2.0.
 *   - χ_ij < 2.0: miscible in all proportions (positive effective Fickian diffusivity
 *     D_eff = M (1 − 2 χ_ij φ (1 − φ)) > 0 across every composition).
 *     Example: sunflower/mineral oil + 50 cSt PDMS silicone oil (χ = 0.20 < 2), or
 *     water + glycerine (χ = 0.05 < 2), or water + syrup (χ = 0.08 < 2).
 *   - χ_ij > 2.0: immiscible, phase-separating into coexisting phases with equilibrium
 *     mutual solubility φ_eq ≈ exp(−χ_ij) for χ_ij ≳ 3.5.
 *     Example: oil + water (χ = 4.5, φ_eq ≈ 1.1%), silicone + water (χ = 5.0,
 *     φ_eq ≈ 0.7%), ferrofluid (hydrocarbon carrier) + water (χ = 4.8).
 *   - Amphiphiles and cosolvents (alcohol, ouzo, soap) sit below χ_c against both
 *     water and oils, coupling into multicomponent Cahn–Hilliard / Onsager fluxes.
 */

import type { LiquidBehaviour } from '../types';

/** Critical Flory–Huggins parameter χ_c for symmetric binary demixing. */
export const FLORY_HUGGINS_CRITICAL = 2.0;

/** Canonical shelf liquid IDs in the pairwise miscibility table. */
export const MISCIBILITY_SPECIES = [
  'water',
  'oil',
  'silicone',
  'glycerine',
  'syrup',
  'milk',
  'alcohol',
  'ouzo',
  'soap',
  'ferrofluid',
  'ink',
  'acid',
  'base',
  'reagent',
  'activator',
] as const;

export type MiscibilitySpecies = (typeof MISCIBILITY_SPECIES)[number];

/*
  Symmetric Flory–Huggins interaction parameters χ_ij at room temperature (20–25 °C):
    - Aqueous / hydrogen-bonding group (water, glycerine, syrup, milk, ink, acid,
      base, reagent, activator): χ ∈ [0, 0.35], completely miscible.
    - Nonpolar hydrocarbon / siloxane group (oil, silicone, ferrofluid):
      oil–silicone χ = 0.20 (light mineral / vegetable oil blends with low-MW PDMS),
      oil–ferrofluid χ = 0.15 (EFH1's light hydrocarbon carrier), silicone–ferrofluid χ = 0.30;
      each has χ ∈ [4.2, 5.2] against the aqueous group (immiscible, < 2% mutual solubility).
    - Cosolvents / amphiphiles (alcohol, ouzo, soap): χ ∈ [0.25, 1.35] against both groups.
*/
const PAIR_TABLE: Readonly<Record<string, number>> = {
  'water:oil': 6.5,
  'water:silicone': 7.0,
  'water:ferrofluid': 6.8,
  'water:glycerine': 0.05,
  'water:syrup': 0.08,
  'water:milk': 0.15,
  'water:alcohol': 0.45,
  'water:ouzo': 0.65,
  'water:soap': 0.35,

  'oil:silicone': 0.2,
  'oil:ferrofluid': 0.15,
  'oil:glycerine': 6.7,
  'oil:syrup': 6.8,
  'oil:milk': 5.8,
  'oil:alcohol': 1.35,
  'oil:ouzo': 1.1,
  'oil:soap': 1.25,

  'silicone:ferrofluid': 0.3,
  'silicone:glycerine': 7.2,
  'silicone:syrup': 7.2,
  'silicone:milk': 6.2,
  'silicone:alcohol': 1.55,
  'silicone:ouzo': 1.35,
  'silicone:soap': 1.35,

  'ferrofluid:glycerine': 7.0,
  'ferrofluid:syrup': 7.0,
  'ferrofluid:milk': 6.0,
  'ferrofluid:alcohol': 1.45,
  'ferrofluid:ouzo': 1.2,
  'ferrofluid:soap': 1.3,

  'glycerine:syrup': 0.06,
  'glycerine:milk': 0.2,
  'glycerine:alcohol': 0.4,
  'glycerine:ouzo': 0.65,
  'glycerine:soap': 0.4,

  'syrup:milk': 0.18,
  'syrup:alcohol': 0.5,
  'syrup:ouzo': 0.75,
  'syrup:soap': 0.4,

  'milk:alcohol': 0.65,
  'milk:ouzo': 0.85,
  'milk:soap': 0.3,

  'alcohol:ouzo': 0.1,
  'alcohol:soap': 0.35,
  'ouzo:soap': 0.45,
};

const AQUEOUS_TRACE = new Set(['water', 'ink', 'acid', 'base', 'reagent', 'activator']);

function canonicalId(id: string): string {
  const k = id.trim().toLowerCase();
  return AQUEOUS_TRACE.has(k) ? 'water' : k;
}

/**
 * Pairwise Flory–Huggins interaction parameter χ_ij ≥ 0 between two shelf species IDs.
 * Identical species have χ = 0; pairs below `FLORY_HUGGINS_CRITICAL` (2.0) mix, pairs above part.
 */
export function pairwiseChi(a: string, b: string): number {
  const ca = canonicalId(a);
  const cb = canonicalId(b);
  if (ca === cb) return 0;
  return PAIR_TABLE[`${ca}:${cb}`] ?? PAIR_TABLE[`${cb}:${ca}`] ?? 0.2;
}

/** True when species `a` and `b` are thermodynamically miscible (χ_ab < 2.0). */
export function isMiscible(a: string, b: string): boolean {
  return pairwiseChi(a, b) < FLORY_HUGGINS_CRITICAL;
}

/**
 * Estimate χ_ab for custom Liquid Designer bottles from their polarity (−1 nonpolar .. +1 polar)
 * and amphiphile/ethanol cosolvent content, agreeing with the shelf's polar/nonpolar split.
 */
export function behaviourChi(
  a: Pick<LiquidBehaviour, 'polarity' | 'soap' | 'ethanol' | 'solvent'> | undefined,
  b: Pick<LiquidBehaviour, 'polarity' | 'soap' | 'ethanol' | 'solvent'> | undefined,
): number {
  const pa = a?.polarity ?? 0;
  const pb = b?.polarity ?? 0;
  const amphA = Math.max(0, Math.min(1, (a?.soap ?? 0) + (a?.ethanol ?? 0) + (a?.solvent ?? 0)));
  const amphB = Math.max(0, Math.min(1, (b?.soap ?? 0) + (b?.ethanol ?? 0) + (b?.solvent ?? 0)));
  const cosolvent = Math.max(amphA, amphB);
  const dp = Math.abs(pa - pb);
  return 5.2 * dp * dp * (1 - 0.72 * cosolvent);
}

/**
 * Six upper-triangle Flory–Huggins entries `[χ01, χ02, χ03, χ12, χ13, χ23]` for a 4-component
 * GPU `multiPhase` field (defaulting to `['water', 'oil', 'silicone', 'alcohol']`).
 */
export function fourPhaseChi(
  species: readonly [string, string, string, string] = ['water', 'oil', 'silicone', 'alcohol'],
): [number, number, number, number, number, number] {
  const [s0, s1, s2, s3] = species;
  return [
    pairwiseChi(s0, s1),
    pairwiseChi(s0, s2),
    pairwiseChi(s0, s3),
    pairwiseChi(s1, s2),
    pairwiseChi(s1, s3),
    pairwiseChi(s2, s3),
  ];
}

/**
 * Measure cross-interface mixing fraction (0 = completely parted, 1 = completely uniform)
 * across an interface where species `chA` started on `x < 0.5` and `chB` on `x >= 0.5`.
 * Computed as `2 * min(minorityShareLeft, minorityShareRight)` inside an interface band
 * `|x - 0.5| <= bandHalfWidth` (default 0.12 of the plate), so two identical uniform halves
 * read `1.0` (100% mixed) and two pure unmixed halves read `0.0` (0% mixed).
 */
export function interfaceMixingFraction(
  data: Float32Array,
  n: number,
  chA: 0 | 1 | 2 | 3,
  chB: 0 | 1 | 2 | 3,
  bandHalfWidth = 0.12,
): number {
  let leftMinor = 0;
  let leftTotal = 0;
  let rightMinor = 0;
  let rightTotal = 0;
  for (let j = 0; j < n; j++) {
    const y = (j + 0.5) / n;
    if (Math.hypot(0, y - 0.5) > 0.35) continue;
    for (let i = 0; i < n; i++) {
      const x = (i + 0.5) / n;
      const dx = x - 0.5;
      if (Math.abs(dx) > bandHalfWidth) continue;
      const idx = (j * n + i) * 4;
      const a = Math.max(0, data[idx + chA]);
      const b = Math.max(0, data[idx + chB]);
      const sum = a + b;
      if (!(sum > 1e-6)) continue;
      if (dx < 0) {
        leftMinor += b;
        leftTotal += sum;
      } else {
        rightMinor += a;
        rightTotal += sum;
      }
    }
  }
  const fL = leftTotal > 0 ? leftMinor / leftTotal : 0;
  const fR = rightTotal > 0 ? rightMinor / rightTotal : 0;
  return Math.min(1, 2 * Math.min(fL, fR));
}

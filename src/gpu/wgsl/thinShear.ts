/**
 * The thin gap's drag for a liquid that thins as it is sheared (PLAN 53-17):
 * Carreau's law, a cell at a time, in hsPrep. The law, its numbers and why
 * the wall's rate stands for the cell are in src/lib/rheology.ts.
 *
 * Two pieces of WGSL, spliced into hsPrep (thinGap.ts): the state's binding
 * and the step that scales the cell's drag. They live here and not in
 * thinGap.ts because that file is 82 KB and this is a law of its own.
 *
 * What the step reads, all of it already in hsPrep:
 *
 *   u0       the cell's velocity at the end of the last step (hsPrev): the
 *            lag. The step's own flow is what the viscosity decides, so it
 *            cannot also be what the viscosity is read from.
 *   hw       the cell's gap, in gap units, floored as the drag's is
 *   shearLaw.x  Carreau's exponent (n − 1)/2: 0 with the dial off
 *   shearLaw.y  λ · 6 · metres per solver velocity over metres per gap
 *            unit, so shearLaw.y · |u0| / (seconds · hw) is λγ̇ at the
 *            wall. The two are a uniform of their own (binding 18, filled
 *            by FluidCover.rimEdge): the rim's uniform beside it is full.
 *   lnClear  ln of the clear liquid's viscosity over water's: the floor.
 *            A thickened liquid is a thickener in water and cannot thin
 *            below water, μ_∞/μ_0 = exp(−lnClear); a look already as thin
 *            as water has nothing to comb out and does not thin at all.
 *   share, oilC, rP  how much of the cell is ferrofluid, oil body and
 *            poured bottle. Those are Newtonian (a mineral oil, glycerine,
 *            syrup, alcohol) and keep their own viscosity; the thinning is
 *            the clear liquid's, so it enters with the clear liquid's
 *            share of the cell as an exponent, the same log mixing rule
 *            every other viscosity in this kernel mixes by.
 *
 * What it keeps: one float a cell, the share of its viscosity the shear
 * has taken (0 at rest, up to 1 − floor), eased toward Carreau's value over
 * SHEAR_SETTLE_S (rheology.ts says why it is damped as well as lagged). A
 * new or regridded plate starts it at 0, Newtonian, and it is at its value
 * within a few steps.
 *
 * With the dial off the branch is not taken: nothing is read or written and
 * the drag is the one main computes, to the bit (`npm run shearthin`, line
 * 1, compares the fields bit for bit with a lab built with this step cut
 * out of the kernel). The state then keeps whatever it last held; the first
 * steps after the dial comes back ease it from there.
 */
import { SHEAR_SETTLE_S } from '../../lib/rheology';

/** hsPrep's bindings for the thinning: its state, the share of each cell's viscosity the shear has taken, and the law's two numbers. */
export const SHEAR_THIN_BINDING = /* wgsl */ `
@group(0) @binding(17) var<storage, read_write> shearTaken: array<f32>;
@group(0) @binding(18) var<uniform> shearLaw: vec4f;`;

/*
  Per-liquid shear thinning for poured liquids (PLAN 37x-12a, 53-17e), kept
  in its own exports before SHEAR_THIN_STEP so scripts/shearthin.mjs's
  NO_THINNING control (which strips SHEAR_THIN_STEP alone) keeps bindings 19
  and 20 statically used and still isolates the carrier's branch.

  `pouredShear` is an rgba32float sidecar texture (all four channels of
  `species` are already taken by share, lnNu, scatter, and refractive index):
    .r  column share r_t of shear-thinning poured liquid (n < 1)
    .g  sum r_t * ln(nu_0 / nu_water), its own rest viscosity sum
    .b  sum r_t * (1 - n) / 2, positive because bodyAdvect floors channels at 0
  With nothing shear-thinning poured, `pouredShear` is the 1x1 blank texture
  and this whole block is skipped. With a pad poured and the dial at 0,
  `shearLaw.x` is 0 (so the carrier's block is skipped) while this block runs
  using `shearLaw.y` and stores each cell's thinned share in `shearTakenPad`,
  so a cell holding both carrier and pad keeps separate eased shares and
  separate indices and floors.
*/
export const POURED_SHEAR_BINDING = /* wgsl */ `
@group(0) @binding(19) var pouredShear: texture_2d<f32>;
@group(0) @binding(20) var<storage, read_write> shearTakenPad: array<f32>;`;

/** hsPrep's step for poured shear-thinning liquids. Needs q, n, u0, hw, rP, A, shearLaw.y. */
export const POURED_SHEAR_STEP = /* wgsl */ `
  if (textureDimensions(pouredShear).x > 1u) {
    let ps = textureLoad(pouredShear, min(q, vec2i(textureDimensions(pouredShear)) - 1), 0);
    let rT = min(clamp(ps.r, 0.0, 1.0), rP);
    let padAt = q.x + q.y * n;
    if (rT > 0.0) {
      let padRate = shearLaw.y * length(u0) / (max(A.a.y, 1e-6) * hw);
      let lnPad = ps.g / max(ps.r, 1e-6);
      let pPad = -clamp(ps.b / max(ps.r, 1e-6), 0.0, 0.5);
      let padWant = (1.0 - exp(-max(lnPad, 0.0))) * (1.0 - pow(1.0 + padRate * padRate, pPad));
      let padNow = mix(shearTakenPad[padAt], padWant, 1.0 - exp(-A.a.y / ${SHEAR_SETTLE_S.toFixed(4)}));
      shearTakenPad[padAt] = padNow;
      kdt *= pow(max(1.0 - padNow, 1e-6), rT);
    } else {
      shearTakenPad[padAt] = 0.0;
    }
  }`;

/** hsPrep's step: scales `kdt` (a var) by the cell's Carreau factor. Needs q, n, u0, hw, share, oilC, rP, lnClear, A. */
export const SHEAR_THIN_STEP = /* wgsl */ `
  if (shearLaw.x < 0.0) {
    let shearAt = q.x + q.y * n;
    let shearRate = shearLaw.y * length(u0) / (max(A.a.y, 1e-6) * hw);
    let shearWant = (1.0 - exp(-max(lnClear, 0.0))) * (1.0 - pow(1.0 + shearRate * shearRate, shearLaw.x));
    let shearNow = mix(shearTaken[shearAt], shearWant, 1.0 - exp(-A.a.y / ${SHEAR_SETTLE_S.toFixed(4)}));
    shearTaken[shearAt] = shearNow;
    kdt *= pow(max(1.0 - shearNow, 1e-6), max(1.0 - share - oilC - rP, 0.0));
  }`;

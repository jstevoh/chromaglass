/**
 * Two-way thin-gap solver coupling for Wyart–Cates discontinuous shear
 * thickening (DST) and parity-breaking odd/Hall viscosity (PLAN 34a-15).
 *
 * Kept in its own WGSL module beside `thinShear.ts` so:
 *  - `thinGap.ts` stays lean;
 *  - `scripts/shearthin.mjs`'s `NO_THINNING` build plugin (which strips
 *    `SHEAR_THIN_STEP` from `thinShear.ts` alone) keeps every binding intact.
 *
 * Channel layout of the existing `shearLaw: vec4f` uniform (hsPrep binding 18,
 * hsGradient binding 11, filled by `FluidCover.rimEdge`):
 *   .x  Carreau thinning exponent (n − 1)/2 (0 when off)
 *   .y  wall shear-rate scale λ · 6 · disp · dish / gap
 *   .z  Wyart–Cates DST jamming gain (0 when off)
 *   .w  signed Darcy–Hall odd viscosity coefficient α_H (0 when off)
 *
 * Zero-regression guarantee: every snippet is guarded by `shearLaw.z > 0.0` or
 * `abs(shearLaw.w) > 1e-5`. When both new dials sit at their default 0, no
 * extra arithmetic runs and `npm run shearthin` remains bit-identical.
 */
import { JAM_RATE_CRIT } from '../../lib/rheology';

/**
 * hsPrep step (right after `SHEAR_THIN_STEP` / `POURED_SHEAR_STEP`):
 * multiplies `kdt` by `1 + shearLaw.z * fJam` where `fJam = r⁶ / (1 + r⁶)` is
 * the Wyart–Cates frictional jamming fraction. Because `kdt` only increases,
 * local mobility `c = 1 / (1 + kdt + grip)` drops smoothly toward zero in
 * fast-sheared zones, locking jammed lobes while the elliptic pressure solve
 * routes surrounding liquid around them.
 * Needs `u0`, `hw`, `A`, `kdt` (var), `shearLaw`.
 */
export const SHEAR_THICK_STEP = /* wgsl */ `
  if (shearLaw.z > 0.0) {
    let jamR = (shearLaw.y * length(u0) / (max(A.a.y, 1e-6) * hw)) / ${JAM_RATE_CRIT.toFixed(4)};
    let jamR2 = jamR * jamR;
    let jamR6 = jamR2 * jamR2 * jamR2;
    let fJam = jamR6 / (1.0 + jamR6);
    kdt *= 1.0 + shearLaw.z * fJam;
  }`;

/**
 * hsPrep step (right after `var ustar = ...`): adds the parity-breaking 2D odd
 * viscous stress ν_o ∇² u⊥ = ν_o ∇²(-v, u) from the previous velocity field
 * `prev`. Scaled by `0.04 * min(1, kdt)` and capped strictly proportional to
 * `|u0|` (no noise-amplifying floor) so the Von Neumann amplification factor
 * `sqrt(1 + g²) / (1 + kdt)` stays strictly `< 1` at every wavenumber including
 * Nyquist checkerboard, guaranteeing unconditional long-run stability.
 * Needs `q`, `n`, `prev`, `u0`, `kdt`, `ustar` (var), `shearLaw`.
 */
export const ODD_VISC_STEP = /* wgsl */ `
  if (abs(shearLaw.w) > 1e-5) {
    let uE = textureLoad(prev, vec2i(min(q.x + 1, n - 1), q.y), 0).xy;
    let uW = textureLoad(prev, vec2i(max(q.x - 1, 0), q.y), 0).xy;
    let uN = textureLoad(prev, vec2i(q.x, min(q.y + 1, n - 1)), 0).xy;
    let uS = textureLoad(prev, vec2i(q.x, max(q.y - 1, 0)), 0).xy;
    let lapU = uE + uW + uN + uS - 4.0 * u0;
    let oddRaw = vec2f(-lapU.y, lapU.x) * (shearLaw.w * 0.04 * min(1.0, kdt));
    let oddMag = length(oddRaw);
    let oddCap = length(u0) * 0.25;
    if (oddMag > 1e-6) { ustar += oddRaw * min(1.0, oddCap / oddMag); }
  }`;

/**
 * hsGradient binding 11 and corner stream-function helpers for exact discrete
 * divergence-free Darcy–Hall transverse pressure flux.
 *
 * In a Hele-Shaw thin gap, ~95% of motion is driven by the squeeze-film
 * pressure gradient −M∇p solved after hsPrep. Rotating that flux by the Hall
 * tensor yields q = −M∇p + α_H ∇⊥(M p). Defining ψ = M p on cell corners via
 * `hallCorner(cx, cy)` (the 2×2 average at the NE corner of cell (cx, cy)) and
 * differencing ψ along each face makes the net transverse outflow around every
 * cell telescope identically to zero:
 *   (ψ_NE − ψ_SE) − (ψ_NW − ψ_SW) − (ψ_NE − ψ_NW) + (ψ_SE − ψ_SW) ≡ 0,
 * preserving discrete ∇·u = 0 to machine precision while deflecting radial
 * pressure surges into chiral spirals.
 */
export const ODD_HALL_GRAD_BINDING = /* wgsl */ `
@group(0) @binding(11) var<uniform> shearLaw: vec4f;
fn hallMp(x: i32, y: i32, n: i32) -> f32 {
  if (!hsIn(x, y, n)) { return 0.0; }
  let m = mob[x + y * n];
  if (m < 0.0) { return 0.0; }
  return m * pr[hsPacked(x, y, n)];
}
fn hallCorner(cx: i32, cy: i32, n: i32) -> f32 {
  return 0.25 * (hallMp(cx, cy, n) + hallMp(cx + 1, cy, n) + hallMp(cx, cy + 1, n) + hallMp(cx + 1, cy + 1, n));
}`;

/**
 * hsGradient `faceVel` step (right after `var f = ...`): adds the corner-
 * differenced Darcy–Hall transverse flux on interior faces.
 * East face (`ax == 0`):  +α_H · S.n · (ψ_NE − ψ_SE)
 * North face (`ax == 1`): −α_H · S.n · (ψ_NE − ψ_NW)
 * Needs `q`, `ax`, `n`, `S`, `f` (var), `shearLaw`.
 */
export const ODD_HALL_FACE_STEP = /* wgsl */ `
  if (abs(shearLaw.w) > 1e-5) {
    let psiA = hallCorner(q.x, q.y, n);
    let psiB = select(hallCorner(q.x - 1, q.y, n), hallCorner(q.x, q.y - 1, n), ax == 0);
    let sgn = select(-1.0, 1.0, ax == 0);
    f += sgn * shearLaw.w * S.n * (psiA - psiB);
  }`;

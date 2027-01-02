/**
 * Thin-gap marbling, strict oil/water dye partitioning, and hand-on-glass
 * stick-slip kinematics WGSL kernels (PLAN 34a-17).
 *
 * Three tightly-scoped pieces, all zero-cost / bit-identical when off (0):
 *  1. `STICK_SLIP_STEP` (spread into `hsPrep` in `thinGap.ts`): reads the
 *     unused 8th float `R.b.w` of `thin rim edge` (filled by `FluidCover.rimEdge`)
 *     and applies Coulomb/Stribeck static-vs-kinetic glass adhesion on slow
 *     cover-glass drift (`A.b.zw`) and hand motion (`hs`), releasing a bounded
 *     elastic-meniscus snap past yield.
 *  2. `dyeDispersePartition` (in `MARBLING_KERNELS`): mass-conserving shear
 *     dispersion + molecular diffusion gated by a symmetric hydrophobic phase
 *     barrier `exp(-oilPartition * 24 * |φ_L - φ_R|)` read from `mix.r`.
 *  3. `marbleSharpen` (in `MARBLING_KERNELS`): conservative minmod-limited TVD
 *     anti-diffusive pass that keeps combed Ebru/Suminagashi striations crisp
 *     down to 1–2 cells without creating extrema, ringing, or cross-phase bleed.
 */
import { HEAD, W } from './fluid/shared';
import {
  OIL_PARTITION_BARRIER,
  STICK_SLIP_CRIT_BASE,
  STICK_SLIP_CRIT_SPAN,
  STICK_SLIP_PIN_GAIN,
  STICK_SLIP_SNAP_GAIN,
} from '../../lib/marbling';

/**
 * hsPrep step (right before `let c = 1.0 / (1.0 + kdt + grip);`):
 * applies Coulomb/Stribeck static-vs-kinetic adhesion when `R.b.w > 0.0`.
 * Needs `u0`, `A`, `S`, `R`, `hs`, `chi`, `kdt` (var), `ustar` (var).
 */
export const STICK_SLIP_STEP = /* wgsl */ `
  if (R.b.w > 0.0) {
    let ssStrength = clamp(R.b.w, 0.0, 1.0);
    let rawHandVel = select(vec2f(0.0), hs.xy / max(hs.z, 1e-4) / max(S.l * S.disp, 1e-4), chi > 0.01);
    let handVel = clamp(select(vec2f(0.0), rawHandVel, finite2(rawHandVel)), vec2f(-8.0), vec2f(8.0));
    let ssDrive = min(length(u0) * 6.0 + length(A.b.zw) * 8.0 + length(handVel) * 3.0, 64.0);
    let ssCrit = max(${STICK_SLIP_CRIT_BASE.toFixed(4)} + ${STICK_SLIP_CRIT_SPAN.toFixed(4)} * ssStrength, 1e-4);
    let ssR = min(ssDrive / ssCrit, 32.0);
    let ssR2 = ssR * ssR;
    let ssR4 = ssR2 * ssR2;
    let ssRel = ssR4 / (1.0 + ssR4);
    // Below yield: static contact-line adhesion pins liquid to glass (high kdt).
    kdt *= 1.0 + ssStrength * ${STICK_SLIP_PIN_GAIN.toFixed(2)} * (1.0 - ssRel);
    // Right across the Stribeck transition (peak at ssRel ≈ 0.5): bounded slip-snap release.
    let ssSnap = ssStrength * ${STICK_SLIP_SNAP_GAIN.toFixed(4)} * 4.0 * ssRel * (1.0 - ssRel);
    let snapDir = A.b.zw + handVel * chi + u0 * 0.25;
    let snapMag = length(snapDir);
    if (ssSnap > 1e-5 && snapMag > 1e-5) {
      let kick = snapDir * (ssSnap * min(1.0, (length(ustar) * 0.35 + 0.08) / max(snapMag * ssSnap, 1e-5)));
      if (finite2(kick)) { ustar += clamp(kick, vec2f(-2.0), vec2f(2.0)); }
    }
  }`;

export const MARBLING_KERNELS: Record<string, string> = {
  /**
   * Mass-conserving shear dispersion + molecular diffusion with a symmetric
   * hydrophobic barrier across oil/water interfaces (`oilMix.r`).
   * A.a = [dm, kappaT, REST_GAP, dispCells], A.b = [dispCap, oilPartition, 0, 0].
   */
  dyeDispersePartition: `${HEAD}
@group(0) @binding(2) var dye: texture_2d<f32>;
@group(0) @binding(3) var vel: texture_2d<f32>;
@group(0) @binding(4) var sq: texture_2d<f32>;
@group(0) @binding(5) var oilMix: texture_2d<f32>;
@group(0) @binding(6) var dst: texture_storage_2d<DYE_FORMAT, write>;

fn inDish(p: vec2i) -> bool {
  return S.thinGap < 0.5 || !pastOpenRim(p);
}

fn getDye(p: vec2i, n: i32) -> vec4f {
  return textureLoad(dye, clamp(p, vec2i(0), vec2i(n - 1)), 0);
}

fn getDyeFrom(p: vec2i, c0: vec4f, n: i32) -> vec4f {
  let q = clamp(p, vec2i(0), vec2i(n - 1));
  if (!inDish(q)) { return c0; }
  return textureLoad(dye, q, 0);
}

fn getDisp(p: vec2i, n: i32) -> vec3f {
  let q = clamp(p, vec2i(0), vec2i(n - 1));
  let v = textureLoad(vel, q, 0).xy * A.a.w;
  let gapVal = clamp(textureLoad(sq, q, 0).r, 0.004, 0.06);
  let gapRel = gapVal / A.a.z;
  let dm = A.a.x;
  let kappaT = A.a.y;
  let v2 = dot(v, v);
  let shear = kappaT * gapRel * gapRel * v2;
  let shearLim = min(shear, max(0.0, A.b.x - dm));
  let fac = select(0.0, shearLim / max(v2, 1e-9), v2 > 1e-9);
  return vec3f(dm + fac * v.x * v.x, dm + fac * v.y * v.y, fac * v.x * v.y);
}

fn phaseBarrier(a: vec2i, b: vec2i) -> f32 {
  let dims = textureDimensions(oilMix);
  if (dims.x <= 1u || dims.y <= 1u) { return 1.0; }
  let lim = vec2i(dims) - vec2i(1);
  let phiA = textureLoad(oilMix, clamp(a, vec2i(0), lim), 0).r;
  let phiB = textureLoad(oilMix, clamp(b, vec2i(0), lim), 0).r;
  return exp(-A.b.y * ${OIL_PARTITION_BARRIER.toFixed(1)} * abs(phiB - phiA));
}

fn fluxX(p: vec2i, DL: vec3f, DR: vec3f, n: i32) -> vec4f {
  if (p.x < 0 || p.x >= n - 1 || p.y < 0 || p.y >= n) { return vec4f(0.0); }
  let pR = p + vec2i(1, 0);
  if (!inDish(p) || !inDish(pR)) { return vec4f(0.0); }
  let Dxx = 0.5 * (DL.x + DR.x);
  let Dxy = 0.5 * (DL.z + DR.z);
  let cL = getDye(p, n);
  let cR = getDye(pR, n);
  let dc_dx = cR - cL;
  let dc_dy = 0.25 * (
    (getDyeFrom(p + vec2i(0, 1), cL, n) - getDyeFrom(p - vec2i(0, 1), cL, n)) +
    (getDyeFrom(pR + vec2i(0, 1), cR, n) - getDyeFrom(pR - vec2i(0, 1), cR, n))
  );
  let prim = Dxx * dc_dx;
  let cross = Dxy * dc_dy;
  let cross_lim = clamp(cross, -0.5 * abs(prim), 0.5 * abs(prim));
  return -(prim + cross_lim) * phaseBarrier(p, pR);
}

fn fluxY(p: vec2i, DB: vec3f, DT: vec3f, n: i32) -> vec4f {
  if (p.y < 0 || p.y >= n - 1 || p.x < 0 || p.x >= n) { return vec4f(0.0); }
  let pT = p + vec2i(0, 1);
  if (!inDish(p) || !inDish(pT)) { return vec4f(0.0); }
  let Dyx = 0.5 * (DB.z + DT.z);
  let Dyy = 0.5 * (DB.y + DT.y);
  let cB = getDye(p, n);
  let cT = getDye(pT, n);
  let dc_dy = cT - cB;
  let dc_dx = 0.25 * (
    (getDyeFrom(p + vec2i(1, 0), cB, n) - getDyeFrom(p - vec2i(1, 0), cB, n)) +
    (getDyeFrom(pT + vec2i(1, 0), cT, n) - getDyeFrom(pT - vec2i(1, 0), cT, n))
  );
  let prim = Dyy * dc_dy;
  let cross = Dyx * dc_dx;
  let cross_lim = clamp(cross, -0.5 * abs(prim), 0.5 * abs(prim));
  return -(prim + cross_lim) * phaseBarrier(p, pT);
}

${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (!inGrid(id)) { return; }
  let p = vec2i(id.xy);
  let n = i32(S.n);
  let Dc = getDisp(p, n);
  let De = getDisp(p + vec2i(1, 0), n);
  let Dw = getDisp(p - vec2i(1, 0), n);
  let Dn = getDisp(p + vec2i(0, 1), n);
  let Ds = getDisp(p - vec2i(0, 1), n);
  let fE = fluxX(p, Dc, De, n);
  let fW = fluxX(p - vec2i(1, 0), Dw, Dc, n);
  let fN = fluxY(p, Dc, Dn, n);
  let fS = fluxY(p - vec2i(0, 1), Ds, Dc, n);
  let out = getDye(p, n) - (fE - fW + fN - fS);
  textureStore(dst, p, capDye(max(vec4f(0.0), select(vec4f(0.0), out, finite4(out)))));
}`,

  /**
   * Conservative TVD flux-limited marbling sharpening (`marbleSharpen`).
   * Compresses smooth pigment ramps into razor-sharp Ebru/Suminagashi bands
   * without creating new extrema or pulling dye across oil/water boundaries.
   * A.a.x = gain (0..MARBLE_SHARPEN_GAIN), A.a.y = oilPartition (0..1).
   */
  marbleSharpen: `${HEAD}
@group(0) @binding(2) var dye: texture_2d<f32>;
@group(0) @binding(3) var oilMix: texture_2d<f32>;
@group(0) @binding(4) var dst: texture_storage_2d<DYE_FORMAT, write>;

fn inDish(p: vec2i) -> bool {
  return S.thinGap < 0.5 || !pastOpenRim(p);
}

fn getDye(p: vec2i, n: i32) -> vec4f {
  return textureLoad(dye, clamp(p, vec2i(0), vec2i(n - 1)), 0);
}

fn minmod4(a: vec4f, b: vec4f) -> vec4f {
  let same = step(vec4f(0.0), a * b);
  return sign(a) * min(abs(a), abs(b)) * same;
}

fn sharpenFlux(a: vec2i, b: vec2i, stepDir: vec2i, n: i32) -> vec4f {
  if (a.x < 0 || a.y < 0 || b.x < 0 || b.y < 0 || a.x >= n || a.y >= n || b.x >= n || b.y >= n) {
    return vec4f(0.0);
  }
  if (!inDish(a) || !inDish(b)) { return vec4f(0.0); }
  // Never transport dye across an oil/water interface: strict phase partitioning.
  let dims = textureDimensions(oilMix);
  var barrier = 1.0;
  if (dims.x > 1u && dims.y > 1u) {
    let lim = vec2i(dims) - vec2i(1);
    let phiA = textureLoad(oilMix, clamp(a, vec2i(0), lim), 0).r;
    let phiB = textureLoad(oilMix, clamp(b, vec2i(0), lim), 0).r;
    barrier = exp(-A.a.y * ${OIL_PARTITION_BARRIER.toFixed(1)} * abs(phiB - phiA));
  }
  if (barrier < 1e-4) { return vec4f(0.0); }
  let cA = getDye(a, n);
  let cB = getDye(b, n);
  let cAA = getDye(a - stepDir, n);
  let cBB = getDye(b + stepDir, n);
  // Anti-diffusive flux moves pigment UP its own local gradient (from low to high),
  // strictly capped by minmod(cA - cAA, cBB - cB) and by 0.20 of donor cell mass
  // so no cell ever overshoots neighbors or drops below zero.
  let jump = cB - cA;
  let slope = minmod4(jump, minmod4(cA - cAA, cBB - cB));
  let raw = A.a.x * barrier * slope;
  let donorCap = 0.20 * select(cB, cA, raw >= vec4f(0.0));
  return clamp(raw, -donorCap, donorCap);
}

${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (!inGrid(id)) { return; }
  let p = vec2i(id.xy);
  let n = i32(S.n);
  let sx = vec2i(1, 0);
  let sy = vec2i(0, 1);
  let fE = sharpenFlux(p, p + sx, sx, n);
  let fW = sharpenFlux(p - sx, p, sx, n);
  let fN = sharpenFlux(p, p + sy, sy, n);
  let fS = sharpenFlux(p - sy, p, sy, n);
  let out = getDye(p, n) - (fE - fW + fN - fS);
  textureStore(dst, p, capDye(max(vec4f(0.0), select(vec4f(0.0), out, finite4(out)))));
}`,
};

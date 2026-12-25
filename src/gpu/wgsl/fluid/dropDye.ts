/**
 * Dye over a ferrofluid drop in a thin gap (PLAN §29b): the drop's sessile
 * height on the solver grid, the remaining water column fraction (gap − h)/gap,
 * and the conservative Couette slip carry of dye riding between the moving
 * drop's surface and the stationary top glass.
 *
 * Physics:
 * - A drop of oil-based ferrofluid under water on clean glass satisfies the
 *   screened-Poisson sessile balance h − l_c² ∇²h = P inside its contact line
 *   (same equation and units as wgsl/ferroDrop.ts, capped at 0.95 of the live
 *   gap so a thin lubricating water film remains above the drop; standing
 *   domes above full add FILM_H0 · max(phase − 1, 0)).
 * - Default contact angle 112° (Relief / 3D 0.7): oil-based ferrofluid on
 *   clean glass under water, independent of camera display settings.
 * - The water layer z ∈ [h, g] above a drop moving at mean velocity u_d
 *   obeys two-layer Stokes shear balance (no slip at z = 0 on the bottom
 *   glass, no slip at z = g on the top glass, continuous velocity u_s and
 *   shear stress μ_f u_f' = μ_w u_w' at z = h):
 *     u_s = 6 / (4 + r · h / h_w) · u_d,   ū_w = ½ u_s = 3 / (4 + r · h / h_w) · u_d
 *   where r = ν_clear / ν_ff. As h → g (thin film pinched near the top
 *   glass), ū_w → 0; in open water (h = 0), water keeps its full Poiseuille
 *   mean u_mix. Blended linearly by f = h / g, α(f) = mix(1, α_c, f), so the
 *   slip flux relative to u_mix (which advect dye already applied) is
 *   u_slip = (α(f) − 1) · u_mix.
 * - Because ū_w < u_d, dye on the drop travels forward with it, thins as the
 *   column shrinks toward the crown, and steadily drifts back across the top
 *   to shed at the rear stagnation point into a wake trail.
 */

import { HEAD, W } from './shared';
import { FERRO_LC_METRES } from '../spikes';
import { FILM_H0 } from '../standing';
import { DISH_GAP_FIELD_METRES } from '../../../lib/turntable';

// Default sessile plateau (112° contact angle, 0.7 * 160°): 2 sin(θ/2) in l_c.
const DROP_PLATEAU_DEFAULT_LC = 2 * Math.sin((0.7 * 160 * Math.PI) / 180 / 2);
const DROP_MAX_FRAC = 0.95;
const DROP_WATER_MIN = 1 - DROP_MAX_FRAC;
const GAP_TO_LC = DISH_GAP_FIELD_METRES / FERRO_LC_METRES;

/** Shared WGSL helper returning a cell's drop height as a fraction of the live gap, in [0, 0.95]. */
export const DROP_FRAC_WGSL = /* wgsl */ `
const DROP_GAP_TO_LC: f32 = ${GAP_TO_LC};
const DROP_FILM_H0: f32 = ${FILM_H0};
const DROP_MAX_FRAC: f32 = ${DROP_MAX_FRAC};
const DROP_WATER_MIN: f32 = ${DROP_WATER_MIN};
fn dropFracAt(q: vec2i, phase: texture_2d<f32>, dropH: texture_2d<f32>, sq: texture_2d<f32>) -> f32 {
  let p = clampP(q, S.n);
  let ph = max(textureLoad(phase, p, 0).r, 0.0);
  let g = max(textureLoad(sq, p, 0).r, 0.004) * DROP_GAP_TO_LC;
  let h = max(textureLoad(dropH, p, 0).r, 0.0) + DROP_FILM_H0 * max(ph - 1.0, 0.0);
  let f = clamp(h / g, 0.0, DROP_MAX_FRAC);
  return select(0.0, f, f > 0.001);
}
`;

export const DROP_DYE_KERNELS: Record<string, string> = {
  /*
    One Jacobi sweep of the sessile balance h − l_c² ∇²h = min(P, 0.95 g) on
    the solver grid (same contact-line penalty and units as wgsl/ferroDrop.ts,
    without the camera's magnet-height lean or Baiocchi squeeze because capping
    the source at 0.95 g preserves 0 ≤ h ≤ 0.95 g by the discrete maximum
    principle).
  */
  dropHeightRelax: `${HEAD}
@group(0) @binding(2) var phase: texture_2d<f32>;
@group(0) @binding(3) var sq: texture_2d<f32>;
@group(0) @binding(4) var hin: texture_2d<f32>;
@group(0) @binding(5) var hout: texture_storage_2d<r32float, write>;
fn hAt(q: vec2i) -> f32 { return textureLoad(hin, clampP(q, S.n), 0).r; }
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (!inGrid(id)) { return; }
  let p = vec2i(id.xy);
  let ph = max(textureLoad(phase, p, 0).r, 0.0);
  // Contact line sits on the half-full line (ph = 0.5), matching the display's
  // razor edge: clamping from 0.2 to 0.8 pinned penalty > 0 up to ph = 0.8,
  // pushing the meniscus inward by several cells and piling displaced dye
  // inside the drop's own black rim instead of outside it.
  let chi = smoothstep(0.25, 0.55, ph);
  let g = max(textureLoad(sq, p, 0).r, 0.004) * ${GAP_TO_LC};
  let lcCells = ${FERRO_LC_METRES} * S.n / max(S.dish, 1e-4);
  let a = 1.0 / (lcCells * lcCells);
  let s = min(f32(${DROP_PLATEAU_DEFAULT_LC}), ${DROP_MAX_FRAC} * g);
  let nb = hAt(p + vec2i(1, 0)) + hAt(p - vec2i(1, 0)) + hAt(p + vec2i(0, 1)) + hAt(p - vec2i(0, 1));
  let h = clamp((nb + chi * s * a) / (4.0 + a + 40.0 * (1.0 - chi)), 0.0, ${DROP_MAX_FRAC} * g);
  textureStore(hout, p, vec4f(select(0.0, h, finite1(h)), 0.0, 0.0, 0.0));
}`,

  /*
    Conservative Couette slip carry for dye in the water column above a moving
    drop. advect dye already moved all dye by the cell's mixture velocity u_mix;
    over the drop the water film moves at α(f) · u_mix instead, so this applies
    the relative flux u_slip = (α(f) − 1) · scale · u_mix across each face.
    Every face flux is antisymmetric and scaled by its donor's summed outflow
    so no cell can go negative and total dye is strictly conserved.

    A.a = (disp, slipScale, muClear / muFerro, 0).
  */
  dropDyeSlip: `${HEAD}
@group(0) @binding(2) var dye: texture_2d<f32>;
@group(0) @binding(3) var vel: texture_2d<f32>;
@group(0) @binding(4) var phase: texture_2d<f32>;
@group(0) @binding(5) var dropH: texture_2d<f32>;
@group(0) @binding(6) var sq: texture_2d<f32>;
@group(0) @binding(7) var dst: texture_storage_2d<DYE_FORMAT, write>;
${DROP_FRAC_WGSL}
fn couetteAlpha(f: f32, r: f32) -> f32 {
  if (f <= 0.001) { return 1.0; }
  let w = max(1.0 - f, DROP_WATER_MIN);
  let alphaC = 3.0 / (4.0 + r * (f / w));
  return mix(1.0, alphaC, f);
}
fn slipCourant(a: vec2i, e: vec2i, n: i32) -> f32 {
  let b = a + e;
  if (a.x < 0 || a.y < 0 || a.x >= n || a.y >= n || b.x < 0 || b.y < 0 || b.x >= n || b.y >= n) { return 0.0; }
  let ff = 0.5 * (dropFracAt(a, phase, dropH, sq) + dropFracAt(b, phase, dropH, sq));
  if (ff <= 0.001) { return 0.0; }
  let vf = 0.5 * dot(textureLoad(vel, a, 0).xy + textureLoad(vel, b, 0).xy, vec2f(e));
  let slip = (couetteAlpha(ff, A.a.z) - 1.0) * A.a.y * vf;
  return clamp(slip * A.a.x * f32(n), -0.45, 0.45);
}
fn donorScale(q: vec2i, n: i32) -> f32 {
  let outSum = max(slipCourant(q, vec2i(1, 0), n), 0.0)
             + max(-slipCourant(q - vec2i(1, 0), vec2i(1, 0), n), 0.0)
             + max(slipCourant(q, vec2i(0, 1), n), 0.0)
             + max(-slipCourant(q - vec2i(0, 1), vec2i(0, 1), n), 0.0);
  return select(1.0, 1.0 / outSum, outSum > 1.0);
}
fn slipFlux(a: vec2i, e: vec2i, n: i32) -> vec4f {
  let c = slipCourant(a, e, n);
  if (c == 0.0) { return vec4f(0.0); }
  let d = select(a + e, a, c > 0.0);
  return c * donorScale(d, n) * textureLoad(dye, d, 0);
}
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (!inGrid(id)) { return; }
  let p = vec2i(id.xy);
  let n = i32(S.n);
  let d = slipFlux(p, vec2i(1, 0), n) - slipFlux(p - vec2i(1, 0), vec2i(1, 0), n)
        + slipFlux(p, vec2i(0, 1), n) - slipFlux(p - vec2i(0, 1), vec2i(0, 1), n);
  let out = max(textureLoad(dye, p, 0) - d, vec4f(0.0));
  textureStore(dst, p, select(vec4f(0.0), out, finite4(out)));
}`,
};

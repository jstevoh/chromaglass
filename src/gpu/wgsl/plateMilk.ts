import { DISH_METRES } from '../../lib/turntable';
import { PROJECTOR_NA } from './caustic';

/**
 * Milky and turbid scattering (PLAN 18j, 38i, 38r-17, 48n).
 *
 * One wavelength-dependent scattering model serves both reflected backscatter
 * (Kubelka-Munk R = τ/(1+τ)) and forward projector transmission through each
 * layer's real gap (`layerGapM` in metres, 2 mm at rest):
 *
 *   - Particle size sets the spectral exponent p ∈ [0, 4]: Rayleigh λ⁻⁴ for
 *     fine particles (≪ 0.55 μm) and for a thin milky veil, grading through
 *     Mie (≈ 1 μm ouzo droplets) to neutral grey for large droplets.
 *   - Total slab energy is conserved: R + T_slab = 1 (with T_slab = 1/(1+τ)).
 *   - Forward scatter inside the projector lens's acceptance cone (`DROP_NA`)
 *     blur-spreads across radius gap·tan(DROP_NA)/DISH_METRES in plate units
 *     and is drawn strictly from light left in T_slab - exp(-τ), so direct +
 *     forward never exceeds 1 at any pixel.
 */

const CONE_RADIUS_PER_M = (Math.tan(PROJECTOR_NA) / DISH_METRES).toFixed(6);
const F_CONE = 0.20;

export const MILK_WGSL = /* wgsl */ `
var<private> milkUm: f32 = 0.0;

fn milkLightOut(c: vec3f) -> vec3f {
  if (U.lightModel > 0.001) { return max(c, vec3f(0.0)); }
  return displayOf(c);
}

fn milkExponent(sc: f32, um: f32) -> f32 {
  if (um > 0.001) { return 4.0 / (1.0 + pow(um / 0.42, 1.5)); }
  return mix(4.0, 1.0, smoothstep(0.05, 1.4, sc));
}

fn milkTau(sc: f32, gapM: f32, layerGap: f32, um: f32) -> vec3f {
  let dMm = max(0.0, gapM * 1000.0 * layerGap);
  let p = milkExponent(sc, um);
  return sc * dMm * pow(vec3f(550.0) / vec3f(610.0, 550.0, 465.0), vec3f(p));
}

fn milkDiffuseReflectance(sc: f32, gapM: f32, layerGap: f32, um: f32) -> vec3f {
  if (sc <= 0.001) { return vec3f(0.0); }
  let tau = milkTau(sc, gapM, layerGap, um);
  return tau / (vec3f(1.0) + tau);
}

fn milkDirectFilter(sc: f32, gapM: f32, layerGap: f32, um: f32) -> vec3f {
  if (sc <= 0.001) { return vec3f(1.0); }
  let tau = milkTau(sc, gapM, layerGap, um);
  let tLin = exp(-tau) + ${F_CONE.toFixed(2)} * max(vec3f(1.0) / (vec3f(1.0) + tau) - exp(-tau), vec3f(0.0));
  return milkLightOut(min(vec3f(1.0), tLin));
}

fn milkForwardCone(sc: f32, gapM: f32, layerGap: f32, um: f32) -> vec3f {
  if (sc <= 0.001) { return vec3f(0.0); }
  let tau = milkTau(sc, gapM, layerGap, um);
  let tSlab = vec3f(1.0) / (vec3f(1.0) + tau);
  let tDir = exp(-tau);
  return ${F_CONE.toFixed(2)} * max(tSlab - tDir, vec3f(0.0));
}

fn milkTransmission(tIn: vec3f, vtex: texture_2d<f32>, fuv: vec2f, gapM: f32, layerGap: f32, um: f32) -> vec3f {
  let sc = max(0.0, tex2(vtex, fuv).a);
  let r = max(0.0, gapM * layerGap) * ${CONE_RADIUS_PER_M};
  let s0 = max(0.0, tex2(vtex, fuv + vec2f(-r, -r)).a);
  let s1 = max(0.0, tex2(vtex, fuv + vec2f(r, -r)).a);
  let s2 = max(0.0, tex2(vtex, fuv + vec2f(-r, r)).a);
  let s3 = max(0.0, tex2(vtex, fuv + vec2f(r, r)).a);
  if (sc <= 0.001 && s0 <= 0.001 && s1 <= 0.001 && s2 <= 0.001 && s3 <= 0.001) { return tIn; }
  let tau = milkTau(sc, gapM, layerGap, um);
  let tDir = exp(-tau);
  let fwd = 0.25 * (
    milkForwardCone(s0, gapM, layerGap, um) +
    milkForwardCone(s1, gapM, layerGap, um) +
    milkForwardCone(s2, gapM, layerGap, um) +
    milkForwardCone(s3, gapM, layerGap, um)
  );
  return tIn * milkLightOut(min(vec3f(1.0), tDir + fwd));
}
`;

/**
 * Coupled thin-film lubrication kernels for a fresh pour's surfactant film (PLAN 38w-3b).
 *
 * Models the film-thickness field `h` (metres, `r32float`) carried alongside the
 * pour film's surface coverage `Γ` (`oilSpread`, `rgba32float`), following
 * Troian, Herbolzheimer & Safran (PRL 65, 333, 1990) and Jensen & Grotberg
 * (JFM 239, 255, 1992):
 *
 *   p   = −σ(Γ) ∇²h
 *   q   = (h² / 2μ) ∇σ(Γ) − (h³ / 3μ) ∇p      (∂h/∂t + ∇·q = 0)
 *   u_s = (h / μ) ∇σ(Γ)  − (h² / 2μ) ∇p       (∂Γ/∂t + ∇·(Γ u_s) = D_s ∇²Γ − Γ/τ)
 *
 * where `σ(Γ) = max(σ_min, σ_water − Π(Γ))` uses the same surface-pressure
 * equation of state `Π(Γ) = wet · S₀ · (1 − (1 − min(Γ, 1))²)` as `oilSpreadFlux`
 * in `wet.ts`. The Marangoni stress thins `h` behind the advancing front and
 * piles a capillary ridge at the front; the capillary pressure `p` opposes sharp
 * curvature and sets the ridge width. Surface diffusion `D_s` is kept at the real
 * molecular surfactant diffusivity (not inflated) so angular modes are not
 * damped beyond the grid's own discretization.
 *
 * Kept in its own module so `wgsl/fluid/wet.ts` keeps `oilSpreadSplat` and
 * `oilSpreadFlux` untouched (RM-D's oil lens stays on its original path).
 */

import { HEAD, W } from './shared';

/** Shared helpers: dish mask, carrier wetness, and `Π(Γ)` matching `oilSpreadFlux`. */
const FILM_SHARED = `
fn pfWetAt(q: vec2i) -> f32 {
  let wd = vec2i(textureDimensions(wetT));
  if (wd.x <= 1) { return 1.0; }
  let c = clamp(q, vec2i(0), wd - 1);
  return clamp(textureLoad(wetT, c, 0).r, 0.0, 1.0);
}
fn pfPiAt(q: vec2i, n: i32) -> f32 {
  let c = clamp(q, vec2i(0), vec2i(n - 1));
  let m = max(textureLoad(covT, c, 0), vec4f(0.0));
  let gamma = m.r;
  if (gamma <= 1e-7) { return 0.0; }
  let s0 = max(m.g / max(gamma, 1e-6), 0.0);
  let gMono = min(gamma, 1.0);
  return pfWetAt(c) * s0 * (1.0 - (1.0 - gMono) * (1.0 - gMono));
}
fn pfInsideDish(q: vec2i, n: i32, rim: f32) -> bool {
  if (q.x < 0 || q.y < 0 || q.x >= n || q.y >= n) { return false; }
  if (rim <= 0.0) { return true; }
  let uv = (vec2f(q) + 0.5) / f32(n);
  return length(uv - vec2f(0.5)) < rim;
}
`;

export const POUR_FILM_KERNELS: Record<string, string> = {
  /**
   * Capillary pressure `p = −σ(Γ) ∇²h` (`r32float`, Pa) with zero-flux dish rim
   * (`∂h/∂n = 0`: out-of-dish neighbors mirror the centre cell so a flat film
   * has `p = 0` everywhere including the rim).
   * Args: `A.a = (σ_water, 1/dx², σ_min, rim)`.
   */
  pourFilmPressure: `${HEAD}
@group(0) @binding(2) var hT: texture_2d<f32>;
@group(0) @binding(3) var covT: texture_2d<f32>;
@group(0) @binding(4) var wetT: texture_2d<f32>;
@group(0) @binding(5) var dst: texture_storage_2d<r32float, write>;
${FILM_SHARED}
fn pfH(q: vec2i, hc: f32, n: i32, rim: f32) -> f32 {
  if (!pfInsideDish(q, n, rim)) { return hc; }
  return max(textureLoad(hT, q, 0).r, 0.0);
}
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (!inGrid(id)) { return; }
  let p = vec2i(id.xy);
  let n = i32(S.n);
  let rim = A.a.w;
  if (!pfInsideDish(p, n, rim)) {
    textureStore(dst, p, vec4f(0.0));
    return;
  }
  let hc = max(textureLoad(hT, p, 0).r, 0.0);
  let lap = (pfH(p + vec2i(1, 0), hc, n, rim) + pfH(p - vec2i(1, 0), hc, n, rim)
           + pfH(p + vec2i(0, 1), hc, n, rim) + pfH(p - vec2i(0, 1), hc, n, rim)
           - 4.0 * hc) * A.a.y;
  let sigma = max(A.a.z, A.a.x - pfPiAt(p, n));
  let cap = -sigma * lap;
  let ok = cap == cap && abs(cap) < 1e20;
  textureStore(dst, p, vec4f(select(0.0, cap, ok), 0.0, 0.0, 0.0));
}`,

  /**
   * Conservative face-flux transport for the lubrication-coupled pour film.
   * Mode (`A.a.y`):
   *   0 = dye (`DYE_FORMAT`), carried by surface velocity `u_s`
   *   1 = coverage (`rgba32float`), carried by `u_s` + `D_s ∇²Γ`, then desorbed by `keep`
   *   2 = film thickness `h` (`r32float`), carried by depth-averaged velocity `v_d = q/h`
   *
   * Uses a minmod TVD slope limiter on the donor face value to limit artificial
   * numerical diffusion of the advancing surfactant front and capillary ridge.
   * Named numerical guard: per-face dimensionless velocity is clamped to `±0.22`
   * cells per substep (same stability bound as `oilSpreadFlux`).
   *
   * Args:
   *   `A.a = (dtSub / (μ dx²), mode, keep, hFloor)`
   *   `A.b = (rim, D_s dtSub / dx², 0, 0)`
   */
  pourFilmFlux: `${HEAD}
@group(0) @binding(2) var src: texture_2d<f32>;
@group(0) @binding(3) var covT: texture_2d<f32>;
@group(0) @binding(4) var wetT: texture_2d<f32>;
@group(0) @binding(5) var hT: texture_2d<f32>;
@group(0) @binding(6) var pT: texture_2d<f32>;
@group(0) @binding(7) var dst: texture_storage_2d<DYE_FORMAT, write>;
${FILM_SHARED}
fn minmod4(a: vec4f, b: vec4f) -> vec4f {
  let same = a * b > vec4f(0.0);
  let pick = select(b, a, abs(a) < abs(b));
  return select(vec4f(0.0), pick, same);
}
fn loadSrc(q: vec2i, n: i32) -> vec4f {
  let c = clamp(q, vec2i(0), vec2i(n - 1));
  return max(textureLoad(src, c, 0), vec4f(0.0));
}
fn tvdFace(a: vec2i, e: vec2i, b: vec2i, n: i32, cfl: f32) -> vec4f {
  let va = loadSrc(a, n);
  let vb = loadSrc(b, n);
  if (cfl >= 0.0) {
    let slope = minmod4(va - loadSrc(a - e, n), vb - va);
    return max(va + 0.5 * (1.0 - abs(cfl)) * slope, vec4f(0.0));
  }
  let slope = minmod4(loadSrc(b + e, n) - vb, vb - va);
  return max(vb - 0.5 * (1.0 - abs(cfl)) * slope, vec4f(0.0));
}
fn pfFace(a: vec2i, e: vec2i, n: i32) -> vec4f {
  let rim = A.b.x;
  let b = a + e;
  if (!pfInsideDish(a, n, rim) || !pfInsideDish(b, n, rim)) { return vec4f(0.0); }
  let wa = pfWetAt(a);
  let wb = pfWetAt(b);
  if (wa <= 0.02 || wb <= 0.02) { return vec4f(0.0); }
  let ha = max(textureLoad(hT, a, 0).r, 0.0);
  let hb = max(textureLoad(hT, b, 0).r, 0.0);
  let hF = 0.5 * (ha + hb);
  let dSigma = pfPiAt(a, n) - pfPiAt(b, n);
  let dP = textureLoad(pT, b, 0).r - textureLoad(pT, a, 0).r;
  let k = A.a.x;
  let mode = A.a.y;
  // Surface velocity u_s = (h/μ)∇σ − (h²/2μ)∇p; depth-averaged v_d = (h/2μ)∇σ − (h²/3μ)∇p.
  let cRaw = select(
    k * (hF * dSigma - 0.5 * hF * hF * dP),
    k * (0.5 * hF * dSigma - (hF * hF / 3.0) * dP),
    mode > 1.5,
  );
  let cfl = clamp(cRaw, -0.22, 0.22);
  var flux = cfl * tvdFace(a, e, b, n, cfl);
  // Real molecular surface diffusion D_s ∇²Γ on the coverage field only (mode == 1).
  if (mode > 0.5 && mode < 1.5 && A.b.y > 0.0) {
    let diff = A.b.y * (loadSrc(b, n) - loadSrc(a, n));
    flux -= vec4f(diff.x, diff.y, 0.0, 0.0);
  }
  return flux;
}
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (!inGrid(id)) { return; }
  let p = vec2i(id.xy);
  let n = i32(S.n);
  let here = max(textureLoad(src, p, 0), vec4f(0.0));
  let x = vec2i(1, 0);
  let y = vec2i(0, 1);
  let div = pfFace(p, x, n) - pfFace(p - x, x, n)
          + pfFace(p, y, n) - pfFace(p - y, y, n);
  let keep = select(1.0, A.a.z, A.a.z > 0.0);
  var out = max(here - div, vec4f(0.0)) * keep;
  // Disjoining-pressure floor for film thickness (mode == 2): prevents h = 0 pinchoff.
  if (A.a.y > 1.5 && pfInsideDish(p, n, A.b.x)) {
    out.x = max(out.x, A.a.w);
  }
  textureStore(dst, p, select(vec4f(0.0), out, finite4(out)));
}`,
};

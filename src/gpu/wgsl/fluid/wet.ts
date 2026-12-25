/**
 * Clear carrier wetness, drying, Harkins–Marangoni oil spreading, and multicomponent
 * Flory–Huggins phase separation / mixing (PLAN RM-D, RM-F).
 *
 *   - `wetSplat`, `wetDry`: the clear liquid mask `wet` ∈ [0, 1] (`r32float`),
 *     where 1 is wet carrier (clear water has `wet = 1, dye = 0`, optical path
 *     1.333·h) and 0 is bare dry glass (air gap, optical path 1.0·h). Drying
 *     lowers `wet` at a steady thin-film evaporation rate so a pool dries below
 *     0.1 in `dryTime` seconds without deleting pigment.
 *   - `oilSpreadSplat`, `oilSpreadFlux`: conservative face-flux Marangoni
 *     spreading of oil surface coverage Γ_o (`rgba32float`: `.r` total coverage,
 *     `.g` Γ_o·S₀, `.b` newly poured drop tracer, `.a` unused), driven by surface
 *     pressure Π(q) = wet(q) · S₀(q) · (1 − (1 − min(Γ_o(q), 1))²). Enters
 *     transport directly across faces rather than velocity pre-projection, so
 *     the pressure solve never strips the gradient force, clean wet water
 *     spreads oil past 2× radius, an already oil-covered plate (Γ_o ≥ 1) sits
 *     under 1.1×, dry glass (`wet = 0`) does not spread, and total coverage × area
 *     is conserved. A fresh pour lays a surfactant film into the same field
 *     (38w-3), and the flux's `A.a.z` is its per-step desorption (0 keeps all,
 *     as for oil); total coverage × area is conserved only while it is 0. When
 *     `oilSpreadSplat` receives `A.b.w > 0.5` (only from `layPourFilm`, PLAN
 *     38w-3d, 38w-3e), it applies Harkins' spreading coefficient per cell
 *     against the surface pressure already present (`S = S₀_clean − Π_local`)
 *     where the existing film is another liquid, and keeps the liquid's own
 *     `S₀` where it is the same liquid (so a held stream does not dilute its
 *     own equation of state). RM-D's oil fill is unchanged when `A.b.w` is 0.
 *   - `multiPhaseMu`, `multiPhaseStep`: 4-component conservative Flory–Huggins
 *     Cahn–Hilliard / Onsager solver (`rgba32float`), reading the six pairwise
 *     interaction parameters χ_ij so immiscible pairs (oil–water, χ = 4.5 > 2)
 *     stay parted (< 5% mixing) while miscible pairs (oil–silicone, χ = 0.2 < 2)
 *     interdiffuse freely (> 50% mixing).
 */

import { HEAD, W } from './shared';

/**
 * Most of the difference between two cells' films one face may even out in a
 * sub-step. With four faces a cell, a quarter is the most that cannot carry a
 * cell past its neighbours, but there a checkerboard only swaps its cells and
 * never dies; at 0.22 it loses a quarter of itself a sub-step.
 */
export const FILM_FACE_SHARE = 0.22;

/*
  The film's law on a face, for every kernel that moves it (oilSpreadFlux here,
  layerFace in layer.ts), so the two cannot drift apart.

  Why the mobility is held (PLAN 59-20f). Poster, 1969 filmed on the Mac app
  had round patches flipping light and dark on every cell, 46 to 72 levels of
  255 over a fifth to a third of the picture. The flow was clean; the film was
  not. Written out, the film's spreading is a diffusion of coverage, and its
  number a sub-step is k·Γ·dΠ/dΓ, which grows as the square of the grid: at the
  2 mm gap a sixtieth of a second asks k = 273 on a 256 plate and 1,092 on the
  app's 512. The sub-steps were chosen for k = 10 each and capped at 24, so a
  512 plate ran at 45 where milk's 27 mN/m goes unstable past 18. Every
  sub-step then carried each cell past its neighbours and back, the 0.22 clamp
  kept it from blowing up, and what it settled into was a checkerboard in the
  film with the colour riding it. The checks pour on 128, where even their
  long steps (a fifteenth of a second) ask no more than 273.

  So a face carries k·ΔΠ only as far as that evens its two cells out by a
  share (FILM_FACE_SHARE here, less in layer.ts), and past it the flow it may carry is that share: a film the
  sub-steps can follow moves exactly as before, and one they cannot spreads
  slower instead of ringing. filmAt gives (Π, the monolayer's share g, half of
  Π's slope in g), the two halves of a face summing to ΔΠ/Δg for one liquid,
  exactly and not only for small differences.
*/
export const FILM_FACE = `
@group(0) @binding(3) var covT: texture_2d<f32>;
@group(0) @binding(4) var wetT: texture_2d<f32>;
fn wetAt(q: vec2i) -> f32 {
  let wd = vec2i(textureDimensions(wetT));
  if (wd.x <= 1) { return 1.0; }
  return clamp(textureLoad(wetT, clamp(q, vec2i(0), wd - 1), 0).r, 0.0, 1.0);
}
fn filmAt(q: vec2i, n: i32) -> vec3f {
  if (textureDimensions(covT).x <= 1) { return vec3f(0.0); } // no film on the plate: the 1 × 1 blank
  let c = clamp(q, vec2i(0), vec2i(n - 1));
  let m = max(textureLoad(covT, c, 0), vec4f(0.0));
  if (m.r <= 1e-7) { return vec3f(0.0); }
  let s = wetAt(c) * m.g / max(m.r, 1e-6);
  let g = min(m.r, 1.0);
  return vec3f(s * (1.0 - (1.0 - g) * (1.0 - g)), g, s * (1.0 - g));
}
// The mobility k a face may use: all of it, or as much as evens the two films out by share.
fn filmHold(k: f32, share: f32, a: vec3f, b: vec3f) -> f32 {
  let giving = select(b.y, a.y, a.x >= b.x);
  return min(k, share / max(giving * (a.z + b.z), 1e-9));
}
fn insideDish(q: vec2i, n: i32) -> bool {
  if (q.x < 0 || q.y < 0 || q.x >= n || q.y >= n) { return false; }
  if (A.b.x <= 0.0) { return true; }
  let uv = (vec2f(q) + 0.5) / f32(n);
  return length(uv - vec2f(0.5)) < A.b.x;
}`;

export const WET_KERNELS: Record<string, string> = {
  wetSplat: `${HEAD}
@group(0) @binding(2) var src: texture_2d<f32>;
@group(0) @binding(3) var dst: texture_storage_2d<r32float, write>;
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (!inGrid(id)) { return; }
  let p = vec2i(id.xy);
  let d = length(uvOf(id) - A.a.xy) / max(A.a.z, 1e-6);
  let add = select(0.0, (1.0 - d * d) * A.a.w, d < 1.0);
  let w = clamp(textureLoad(src, p, 0).r + add, 0.0, 1.0);
  textureStore(dst, p, vec4f(w, 0.0, 0.0, 1.0));
}`,

  wetDry: `${HEAD}
@group(0) @binding(2) var src: texture_2d<f32>;
@group(0) @binding(3) var dst: texture_storage_2d<r32float, write>;
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (!inGrid(id)) { return; }
  let p = vec2i(id.xy);
  let w = max(clamp(textureLoad(src, p, 0).r, 0.0, 1.0) - A.a.x, 0.0);
  textureStore(dst, p, vec4f(w, 0.0, 0.0, 1.0));
}`,

  oilSpreadSplat: `${HEAD}
@group(0) @binding(2) var src: texture_2d<f32>;
@group(0) @binding(3) var dst: texture_storage_2d<rgba32float, write>;
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (!inGrid(id)) { return; }
  let p = vec2i(id.xy);
  let cur = max(textureLoad(src, p, 0), vec4f(0.0));
  let d = length(uvOf(id) - A.a.xy) / max(A.a.z, 1e-6);
  let prof = smoothstep(1.0, 0.72, d);
  // When A.b.w > 0.5 (set only from layPourFilm; RM-D's oil fill passes 0 so
  // its coverage stays unchanged), apply Harkins' spreading coefficient against
  // the surface actually present at this cell (Harkins & Feldman 1922; PLAN
  // 38w-3d). A drop spreads on a contaminated liquid surface only if its own
  // tension is below that surface's tension. Here the existing film holds a
  // surface pressure Π(Γ) = S₀·(1 − (1 − min(Γ, 1))²) (matching filmAt in
  // FILM_FACE above), lowering the local surface tension to σ_local =
  // σ_water − Π_local. Because A.b.y carries S₀_clean = σ_water − σ_drop, the
  // effective spreading coefficient is S = σ_local − σ_drop = S₀_clean − Π_local.
  // Where the film already in the cell is the same liquid (cur.g / Γ matches
  // A.b.y within f32 advection drift, PLAN 38w-3e), adding more of it keeps
  // that liquid's own monolayer S₀ in the equation of state instead of
  // diluting it with S₀ − Π_local (which dropped pourstreaks' held milk reach
  // from ×6.26 to ×5.13 under 38w-3d and risked a 1-ULP jump at Γ ≥ 1). For
  // another liquid, where S > 0, the drop lays its film with that reduced S;
  // where S ≤ 0, it cannot spread and lays nothing (no Γ, no Γ·S₀, no tracer
  // tag), leaving any stronger film already there undiluted.
  var sEff = A.b.y;
  var canSpread = true;
  if (A.b.w > 0.5) {
    let gamma = cur.r;
    let sameLiquid = gamma > 1e-7 && abs(cur.g - gamma * A.b.y) <= gamma * max(1e-6, 1e-4 * A.b.y);
    if (!sameLiquid) {
      var piLocal = 0.0;
      if (gamma > 1e-7) {
        let s0Prev = max(cur.g / max(gamma, 1e-6), 0.0);
        let gMono = min(gamma, 1.0);
        piLocal = s0Prev * (1.0 - (1.0 - gMono) * (1.0 - gMono));
      }
      sEff = A.b.y - piLocal;
      canSpread = sEff > 0.0;
    }
  }
  let addCov = select(0.0, prof * A.b.x, canSpread);
  let addTag = select(0.0, prof * A.b.z, canSpread);
  let prevTag = select(cur.b, 0.0, A.a.w > 0.5);
  let out = vec4f(cur.r + addCov, cur.g + select(0.0, addCov * sEff, canSpread), prevTag + addTag, 0.0);
  textureStore(dst, p, select(vec4f(0.0), out, finite4(out)));
}`,

  oilSpreadFlux: `${HEAD}
@group(0) @binding(2) var src: texture_2d<f32>;${FILM_FACE}
@group(0) @binding(5) var dst: texture_storage_2d<DYE_FORMAT, write>;
@group(0) @binding(6) var covOut: texture_storage_2d<rgba32float, write>;
struct Moved { dye: vec4f, cov: vec4f };
fn spreadFace(a: vec2i, e: vec2i, n: i32) -> Moved {
  let b = a + e;
  if (!insideDish(a, n) || !insideDish(b, n)) { return Moved(vec4f(0.0), vec4f(0.0)); }
  // Oil spreads across a wet substrate (RM-F); dry bare glass carries no Marangoni film.
  if (wetAt(a) <= 0.02 || wetAt(b) <= 0.02) { return Moved(vec4f(0.0), vec4f(0.0)); }
  let fa = filmAt(a, n); let fb = filmAt(b, n);
  let v = clamp(filmHold(A.a.x, ${FILM_FACE_SHARE}, fa, fb) * (fa.x - fb.x), -0.22, 0.22);
  let donor = select(b, a, v >= 0.0);
  // The colour's share of the film's flux (Pour Sweep, FluidWet's A.a.y; the film itself crosses whole).
  // A film drags only the liquid's surface: under it the pressure it builds drives a return flow, so a
  // colour mixed through the depth of a pour moves less than the film does, and 1 is the colour all on top.
  return Moved(v * A.a.y * max(textureLoad(src, donor, 0), vec4f(0.0)), v * max(textureLoad(covT, donor, 0), vec4f(0.0)));
}
// The colour and the film cross the same faces in one pass: A.a.x the mobility, A.a.y the colour's share, A.a.z what the film keeps (0: all).
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (!inGrid(id)) { return; }
  let p = vec2i(id.xy);
  let n = i32(S.n);
  let x = vec2i(1, 0);
  let y = vec2i(0, 1);
  let r = spreadFace(p, x, n); let l = spreadFace(p - x, x, n);
  let u = spreadFace(p, y, n); let d = spreadFace(p - y, y, n);
  let dye = max(max(textureLoad(src, p, 0), vec4f(0.0)) - (r.dye - l.dye + u.dye - d.dye), vec4f(0.0));
  // The pour film's per-step desorption (38w-3); RM-D's oil keeps everything.
  let keep = select(1.0, A.a.z, A.a.z > 0.0);
  let cov = max(max(textureLoad(covT, p, 0), vec4f(0.0)) - (r.cov - l.cov + u.cov - d.cov), vec4f(0.0)) * keep;
  textureStore(dst, p, select(vec4f(0.0), dye, finite4(dye)));
  textureStore(covOut, p, select(vec4f(0.0), cov, finite4(cov)));
}`,

  multiPhaseMu: `${HEAD}
@group(0) @binding(2) var src: texture_2d<f32>;
@group(0) @binding(3) var dst: texture_storage_2d<rgba32float, write>;
fn phiAt(q: vec2i, n: i32) -> vec4f {
  let c = clamp(q, vec2i(0), vec2i(n - 1));
  let raw = max(textureLoad(src, c, 0), vec4f(0.0));
  let s = raw.x + raw.y + raw.z + raw.w;
  return select(vec4f(1.0, 0.0, 0.0, 0.0), raw / s, s > 1e-6);
}
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (!inGrid(id)) { return; }
  let p = vec2i(id.xy);
  let n = i32(S.n);
  let phi = phiAt(p, n);
  let lap = phiAt(p + vec2i(1, 0), n) + phiAt(p - vec2i(1, 0), n)
          + phiAt(p + vec2i(0, 1), n) + phiAt(p - vec2i(0, 1), n) - 4.0 * phi;
  // Pairwise Flory–Huggins χ_ij: A.a = (χ01, χ02, χ03, χ12), A.b = (χ13, χ23, κ, 0).
  let c01 = A.a.x; let c02 = A.a.y; let c03 = A.a.z; let c12 = A.a.w;
  let c13 = A.b.x; let c23 = A.b.y; let kap = A.b.z;
  let inter = vec4f(
    c01 * phi.y + c02 * phi.z + c03 * phi.w,
    c01 * phi.x + c12 * phi.z + c13 * phi.w,
    c02 * phi.x + c12 * phi.y + c23 * phi.w,
    c03 * phi.x + c13 * phi.y + c23 * phi.z,
  );
  // Present species only: an absent component (φ < 1e-6) contributes no chemical potential jump.
  let lnPhi = log(max(phi, vec4f(1e-4)));
  let mu = lnPhi + inter - kap * lap;
  textureStore(dst, p, select(vec4f(0.0), mu, finite4(mu)));
}`,

  multiPhaseStep: `${HEAD}
@group(0) @binding(2) var src: texture_2d<f32>;
@group(0) @binding(3) var muT: texture_2d<f32>;
@group(0) @binding(4) var dst: texture_storage_2d<rgba32float, write>;
fn phiAt(q: vec2i, n: i32) -> vec4f {
  let c = clamp(q, vec2i(0), vec2i(n - 1));
  let raw = max(textureLoad(src, c, 0), vec4f(0.0));
  let s = raw.x + raw.y + raw.z + raw.w;
  return select(vec4f(1.0, 0.0, 0.0, 0.0), raw / s, s > 1e-6);
}
fn fhFace(a: vec2i, e: vec2i, n: i32) -> vec4f {
  let b = a + e;
  if (a.x < 0 || a.y < 0 || b.x >= n || b.y >= n) { return vec4f(0.0); }
  let pa = phiAt(a, n);
  let pb = phiAt(b, n);
  let pbar = 0.5 * (pa + pb);
  let liveMask = vec4f(
    select(0.0, 1.0, pa.x + pb.x > 1e-5),
    select(0.0, 1.0, pa.y + pb.y > 1e-5),
    select(0.0, 1.0, pa.z + pb.z > 1e-5),
    select(0.0, 1.0, pa.w + pb.w > 1e-5),
  );
  let pAct = pbar * liveMask;
  let pSum = pAct.x + pAct.y + pAct.z + pAct.w;
  if (pSum <= 1e-6) { return vec4f(0.0); }
  let pNorm = pAct / pSum;
  let dMu = (textureLoad(muT, b, 0) - textureLoad(muT, a, 0)) * liveMask;
  let meanMu = dot(pNorm, dMu);
  var j = -A.a.x * pNorm * (dMu - vec4f(meanMu)) * liveMask;
  j = clamp(j, -0.2 * pb, 0.2 * pa);
  let jSum = j.x + j.y + j.z + j.w;
  return j - pNorm * jSum;
}
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (!inGrid(id)) { return; }
  let p = vec2i(id.xy);
  let n = i32(S.n);
  let here = phiAt(p, n);
  let x = vec2i(1, 0);
  let y = vec2i(0, 1);
  let div = fhFace(p, x, n) - fhFace(p - x, x, n)
          + fhFace(p, y, n) - fhFace(p - y, y, n);
  let raw = max(here - div, vec4f(0.0));
  let s = raw.x + raw.y + raw.z + raw.w;
  let out = select(here, raw / s, s > 1e-6);
  textureStore(dst, p, select(here, out, finite4(out)));
}`,
};

/**
 * The Marangoni drop on a liquid layer of finite depth (PLAN 47g).
 *
 * What it models. A drop of something with a lower surface tension (soap, oil
 * that spreads, alcohol) put on a thin layer of water pulls the surface out
 * from under itself: the surface runs from low tension to high tension, the
 * layer under it is dragged along by viscosity, and the liquid piles into a
 * raised ring at the spreading front while the layer behind it thins. The dye
 * dissolved in the layer goes with the liquid, so the centre clears and the rim
 * darkens: the "soap on peppered water" or "dish soap on milk" picture. Once
 * the surfactant is spent, gravity flattens the layer back and the dye drifts
 * back in with it.
 *
 * Why a layer of its own. The RM-D spreading (`oilSpreadFlux`, wet.ts) moves
 * the film and the dye at the surface velocity over a layer of fixed depth: the
 * layer never thins, never piles up, and the depth only scales the speed. The
 * real spreading is set by the depth (Jensen & Grotberg 1992, JFM 240: an
 * axisymmetric drop of fixed mass spreads as r ∝ (Π h₀ / μ)^{1/4} t^{1/4}, so a
 * layer twice as deep spreads 2^{1/4} ≈ 1.19× as far in the same time), and the
 * thinning behind the front is what clears the dye. This is the lubrication
 * (thin-film) model of that paper, on the plate's grid.
 *
 * The equations. With H = h / h₀ the layer's thickness over its resting depth,
 * Π the surface pressure of the film (the tension it removes, wet.ts `filmAt`),
 * μ the carrier's viscosity, ρ g the weight:
 *
 *   ∂h/∂t + ∇·q = 0,   q = h² ∇Π / (2 μ)  [Couette: the stress drags the layer]
 *                          − ρ g h³ ∇h / (3 μ)  [Poiseuille: gravity levels it]
 *
 * and the surface (which carries the film, ∂Γ/∂t + ∇·(Γ u_s) = 0) moves at
 *
 *   u_s = h ∇Π / μ − ρ g h² ∇h / (2 μ).
 *
 * In grid units per sub-step, with kM = h₀ Δt / (2 μ Δx²) and
 * kG = ρ g h₀³ Δt / (3 μ Δx²) (wet layer, `stepLayer` in gpu/fluid/layer.ts):
 *
 *   T   = kM H_f² ΔΠ + kG H_f³ ΔH        (volume through a face, in H)
 *   v_s = 2 kM H_f ΔΠ + 1.5 kG H_f² ΔH    (surface cells moved through a face)
 *
 * with H_f the face's mean thickness and Δ the difference across the face
 * (here minus there, so a positive value flows from here to there).
 *
 * Why face fluxes and not a force on the flow: a radial Marangoni stress is
 * curl-free, and the plate's pressure projection removes every curl-free force
 * (the 38w-3 lesson), so the layer's transport has to cross the faces directly,
 * as RM-D's does. Every face is computed the same way by the two cells that
 * share it, so H, the dye and the film are conserved to rounding.
 *
 * Shortcuts, named (PLAN 47g-2): the capillary term (σ h³ ∇∇²h / 3μ), which
 * rounds the rim on a scale under a millimetre, is left out; the gravity face
 * conductance is capped at LAYER_GRAVITY_CAP and the volume through a face at
 * LAYER_FACE_LIMIT of the giving cell, so a coarse step can never drive H
 * negative (the sub-step count keeps both from biting in the drop's own range);
 * the surface velocity is clamped at 0.22 of a cell a sub-step, as RM-D's is.
 *
 *   - `layerH` (`r32float`): one sub-step of the layer's thickness H.
 *   - `layerMove`: one sub-step of a carried field (bound at 6) through the
 *     same faces. `A.a.w` 0 moves the dye with the volume (amount ∝ c·h: what
 *     the eye sees through the layer), conservative and never negative;
 *     `A.a.w` 1 moves the film (`rgba32float` Γ, Γ·S₀, tracer) with the
 *     surface velocity and its desorption `A.a.z` (0 keeps all).
 *
 * `driveT` (binding 5) is `tensionDrive`'s output (alcohol.ts, PLAN 42n-1,
 * 47g-7): soap's and ethanol's surface-tension drop in units of `SOAP_DROP`,
 * converted back to N/m and added to the film's Π so a squirt of soap or
 * alcohol thins the shallow pool and pushes up a rim just as a pour film does.
 * A 1×1 blank texture contributes zero, leaving pour-film and RM-D runs unchanged.
 *
 * Args: `A.a.x` kM, `A.a.y` kG, `A.a.z` the film's keep per sub-step, `A.a.w`
 * the mode, `A.b.x` the dish's open rim (0: the whole plate).
 */

import { HEAD, W } from './shared';
import { FILM_FACE } from './wet';
import { SOAP_DROP } from '../../fluid/soap';

/** Most of a cell's layer one face may pass in a sub-step: four faces at 0.24 leave it 4%. */
export const LAYER_FACE_LIMIT = 0.24;
/** Ceiling on the gravity face conductance kG·H³, under explicit diffusion's 0.25 a face and low enough not to ring with the film (below). */
export const LAYER_GRAVITY_CAP = 0.06;
/*
  The film's share on a face over a finite layer, under FILM_FACE_SHARE
  because here the film has a second mover. Its pull heaps the water where the
  film is thin, and the heap's own weight then slides the film back: two
  steps, each steady alone, that ring together. A CPU model of the two (milk
  on 1 mm at 512, this kernel's 32 sub-steps; it reads the GPU's own 72% of
  tiles checkered at a share of a quarter over a cap of 0.12) is clean at 0.18
  over 0.06 and checkered at 0.18 over 0.12, so both come down: 0.15 over 0.06.
*/
const LAYER_FILM_SHARE = 0.15;

const LAYER_FACE = `
@group(0) @binding(2) var hT: texture_2d<f32>;${FILM_FACE}
@group(0) @binding(5) var driveT: texture_2d<f32>;
// Soap's and ethanol's pull at a cell, N/m (tensionDrive): 0 where neither is on.
fn driveAt(q: vec2i, n: i32) -> f32 {
  if (textureDimensions(driveT).x <= 1) { return 0.0; }
  return wetAt(q) * max(textureLoad(driveT, clamp(q, vec2i(0), vec2i(n - 1)), 0).g, 0.0) * ${SOAP_DROP};
}
fn hAt(q: vec2i, n: i32) -> f32 {
  return max(textureLoad(hT, clamp(q, vec2i(0), vec2i(n - 1)), 0).r, 0.0);
}
// The face from a to a + e: (volume T in H, surface cells moved v, the giving cell's H).
fn layerFace(a: vec2i, e: vec2i, n: i32) -> vec3f {
  let b = a + e;
  if (!insideDish(a, n) || !insideDish(b, n)) { return vec3f(0.0); }
  if (wetAt(a) <= 0.02 || wetAt(b) <= 0.02) { return vec3f(0.0); }
  let ha = hAt(a, n); let hb = hAt(b, n);
  let hf = 0.5 * (ha + hb);
  let fa = filmAt(a, n); let fb = filmAt(b, n);
  // The film's pull on the surface, 2·kM·H·ΔΠ, held to what evens the two cells out (FILM_FACE, wet.ts); the volume under it goes with it.
  // Soap's and ethanol's pull is added whole: these faces do not carry it, so it has nothing to ring against.
  let pull = 0.5 * filmHold(2.0 * A.a.x * hf, ${LAYER_FILM_SHARE}, fa, fb) * (fa.x - fb.x)
    + A.a.x * hf * (driveAt(a, n) - driveAt(b, n));
  let dH = ha - hb;
  let g = min(A.a.y * hf * hf * hf, ${LAYER_GRAVITY_CAP});
  /*
    The surface goes downhill by the same held conductance as the water under
    it (3/2 of its mean, g / H a cell). It was given the whole kG·H², past the
    cap the water is held to, so a ripple in H threw the film further than it
    moved the water (PLAN 59-20f, npm run filmgrid).
  */
  let t = clamp(pull * hf + g * dH, -${LAYER_FACE_LIMIT} * hb, ${LAYER_FACE_LIMIT} * ha);
  let v = clamp(2.0 * pull + 1.5 * g / max(hf, 1e-6) * dH, -0.22, 0.22);
  return vec3f(t, v, select(hb, ha, t >= 0.0));
}`;

export const LAYER_KERNELS: Record<string, string> = {
  layerH: `${HEAD}${LAYER_FACE}
@group(0) @binding(6) var dst: texture_storage_2d<r32float, write>;
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (!inGrid(id)) { return; }
  let p = vec2i(id.xy); let n = i32(S.n);
  let x = vec2i(1, 0); let y = vec2i(0, 1);
  let div = layerFace(p, x, n).x - layerFace(p - x, x, n).x + layerFace(p, y, n).x - layerFace(p - y, y, n).x;
  let out = max(hAt(p, n) - div, 0.0);
  textureStore(dst, p, vec4f(select(hAt(p, n), out, finite1(out)), 0.0, 0.0, 0.0));
}`,

  layerMove: `${HEAD}${LAYER_FACE}
@group(0) @binding(6) var src: texture_2d<f32>;
@group(0) @binding(7) var dst: texture_storage_2d<DYE_FORMAT, write>;
fn moved(a: vec2i, e: vec2i, n: i32) -> vec4f {
  let f = layerFace(a, e, n);
  let byFilm = A.a.w > 0.5;
  let s = select(f.x, f.y, byFilm);
  // The volume's share of the giving cell (T / H ≤ LAYER_FACE_LIMIT) or the surface's cells moved.
  let share = select(f.x / max(f.z, 1e-6), f.y, byFilm);
  let donor = select(a + e, a, s >= 0.0);
  return share * max(textureLoad(src, donor, 0), vec4f(0.0));
}
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (!inGrid(id)) { return; }
  let p = vec2i(id.xy); let n = i32(S.n);
  let here = max(textureLoad(src, p, 0), vec4f(0.0));
  let x = vec2i(1, 0); let y = vec2i(0, 1);
  let div = moved(p, x, n) - moved(p - x, x, n) + moved(p, y, n) - moved(p - y, y, n);
  let keep = select(1.0, A.a.z, A.a.w > 0.5 && A.a.z > 0.0);
  let out = max(here - div, vec4f(0.0)) * keep;
  textureStore(dst, p, select(here, out, finite4(out)));
}`,
};

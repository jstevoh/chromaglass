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
 * μ the carrier's viscosity, ρ g the weight, σ the water's surface tension:
 *
 *   ∂h/∂t + ∇·q = 0,   q = h² ∇Π / (2 μ)  [Couette: the stress drags the layer]
 *                          − ρ g h³ ∇p / (3 μ)  [Poiseuille: its own head levels it]
 *
 * and the surface (which carries the film, ∂Γ/∂t + ∇·(Γ u_s) = 0) moves at
 *
 *   u_s = h ∇Π / μ − ρ g h² ∇p / (2 μ).
 *
 * p is the layer's own pressure head, its height less what the surface's
 * curvature holds up: p = h − (σ / ρ g) ∇²h, with √(σ / ρ g) = 2.7 mm water's
 * capillary length. The second half is capillary levelling (PLAN 47g-2). Over
 * a centimetre it is a few percent of gravity's; over the rim's own front, a
 * millimetre or two wide, it is the larger of the two, and it is what rounds
 * the rim and sets its width in millimetres whatever the grid.
 *
 * In grid units, with kM = h₀ Δt / (2 μ Δx²), kG = ρ g h₀³ Δt / (3 μ Δx²)
 * (`stepLayer` in gpu/fluid/layer.ts) and P = H − ℓ² ∇²H, ℓ² = σ / (ρ g Δx²)
 * the capillary length squared in cells (3 at 128 across the 200 mm plate, 48
 * at 512):
 *
 *   T   = kM H_f² ΔΠ + kG H_f³ ΔP        (volume through a face, in H)
 *   v_s = 2 kM H_f ΔΠ + 1.5 kG H_f² ΔP    (surface cells moved through a face)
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
 * Why the levelling is implicit (PLAN 47g-2). Levelling is a diffusion of H
 * with a fourth-order part: the fastest mode on the grid decays at
 * 8 kG H³ (1 + 8 ℓ²) a step, which at a sixtieth of a second is 2.4 at 128
 * on 0.3 mm and past 10⁴ at 512 on 1 mm, where an explicit step is stable
 * only under 2. The layer used to
 * leave the capillary part out and cap the gravity face conductance at 0.06
 * (`LAYER_GRAVITY_CAP`), which slowed levelling below the real rate on fine
 * grids and deep layers. Now each step first solves, once, the linearly
 * implicit system for the layer after the step, u, and its pressure head, p,
 *
 *   u − ∇·(M ∇p) = H,   p − u + ℓ² ∇²u = 0,   M = kG H_f³ on each face,
 *
 * and the sub-steps then move the layer, the dye and the film down that p,
 * held still for the step, beside the film's pull, which stays explicit. A
 * pressure solved for the end of the step cannot overshoot, so no cap is
 * needed and a deep layer levels at its real rate; the conductance H_f³ is the
 * step's own (the scheme is first order in time, like the rest of the layer).
 *
 * How it is solved: geometric multigrid on the pair (u, p), two V(2,2)
 * cycles a step with p started from the last step's. Each cell's two unknowns
 * are solved together (a 2×2 block, red cells then black) because eliminating
 * either one leaves a fourth-order operator a point smoother does not damp.
 * The coarse grids take the fine grid's FACE conductances and open weights,
 * averaged over the two fine faces behind each coarse face, not a conductance
 * from the averaged H: the thin floor behind a rim is one or two cells wide,
 * and a cell average opens a path the fine grid does not have (measured on a
 * CPU model of this solve: with cell averages the residual stalls or grows
 * from 512 on 1 mm; with face averages each cycle leaves 0.09–0.37 of it from
 * 128 to 1024). Restriction is the mean of four cells' residuals, prolongation
 * the parent's correction added to each open child; the coarsest grid (4 to 7
 * cells across) takes eight sweeps.
 *
 * Shortcuts, named: the volume through a face is held at LAYER_FACE_LIMIT of
 * the giving cell, so a coarse step can never drive H negative; the surface
 * velocity is clamped at 0.22 of a cell a sub-step, as RM-D's is; the film's
 * pull is explicit, so past the sub-step ceiling (gpu/fluid/layer.ts) its
 * fastest faces are held by that limit (PLAN 47g-11).
 *
 *   - `layerCoef`, `layerCoarsen`: the solve's face conductances and tension
 *     shares (+x, +y of each cell: M_x, M_y, w_x, w_y, where w is the share of
 *     clean water's surface tension left on the face after the film's Π and
 *     `driveT`'s soap/ethanol pull, clamped to [0, 1]; PLAN 47g-12), on the
 *     plate's grid from H and on each coarser grid from the one above.
 *   - `layerStart`: the solve's first guess (u = H, p from the last step or,
 *     cold, H − ℓ² ∇²H) and its right side, as (u, p, f, g).
 *   - `layerSmooth`, `layerRestrict`, `layerProlong`: the multigrid's sweep
 *     of one colour, its residual taken down a grid and its correction brought
 *     back up. These take their grid's size from `A.a.x`, not `S.n`.
 *   - `layerSplat` (`r32float`): adds a pour's own volume as a rounded cap
 *     `A.a.w * max(0, 1 - d²)` over radius `A.a.z` at `A.a.xy` (PLAN 47g-17),
 *     uncapped so a heavy stream on a shallow pool stands as tall as it is.
 *   - `layerStatsTiles`, `layerStatsFold`: two-pass reduction of H into one
 *     `vec4f` (`mean(H − 1)`, `max H`, `min H`, non-finite count) across
 *     `LAYER_REDUCE_GROUPS` workgroups so the CPU can quiet or end the layer
 *     without stalling or reading the whole texture back (PLAN 47g-21). On a
 *     round dish (`A.rim > 0`), cells at or past `A.rim` are skipped so the
 *     mean and span cover only cells inside the dish.
 *   - `layerH` (`r32float`): one sub-step of the layer's thickness H.
 *   - `layerMove`: one sub-step of a carried field (bound at 7) through the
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
 * `layerCoef` reads it too (binding 5) so soap and ethanol lower the levelling
 * solve's surface tension alongside the film's Π (PLAN 47g-12).
 * `pT` (binding 6) is the solve's (u, p, f, g); a 1×1 blank there means no
 * levelling this step.
 *
 * Args of the face kernels: `A.a.x` kM, `A.a.y` kG, `A.a.z` the film's keep
 * per sub-step, `A.a.w` the mode, `A.b.x` the dish's open rim (0: the whole
 * plate). `layerCoef` takes the whole step's kG in the same place. The
 * multigrid's: `A.a.x` the grid's size, `A.a.y` the colour swept or 1 for a
 * cold start, `A.a.z` ℓ² on that grid (a quarter of the finer grid's).
 */

import { HEAD, W } from './shared';
import { FILM_FACE } from './wet';
import { SOAP_DROP } from '../../fluid/soap';
import { WATER_SIGMA } from '../../../lib/alcohol';

/** Workgroups in `layerStatsTiles`' first reduction pass (matches `STATS_GROUPS` in `stats.ts`; PLAN 47g-21). */
export const LAYER_REDUCE_GROUPS = 64;

// Plain shared-memory tree (no `/*#if subgroups*/` marks from foldWgsl, because
// `LAYER_KERNELS` sits in `KERNELS` and `scripts/wgsl-entry.ts` validates
// `KERNELS` without running `specialise`).
const LAYER_STATS_HEAD = /* wgsl */ `
struct LayerStatsArgs {
  n: f32,
  groups: u32,
  rim: f32,
  pad: f32,
};
@group(0) @binding(0) var<uniform> A: LayerStatsArgs;

const GROUP = 256u;
struct LayerStatsFold {
  main: vec4f,
  count: f32,
};
var<workgroup> foldDiff: array<f32, 256>;
var<workgroup> foldHi: array<f32, 256>;
var<workgroup> foldNegLo: array<f32, 256>;
var<workgroup> foldBad: array<f32, 256>;
var<workgroup> foldCount: array<f32, 256>;
fn foldLayer(lid: u32, diff: f32, hi: f32, negLo: f32, bad: f32, count: f32) -> LayerStatsFold {
  foldDiff[lid] = diff;
  foldHi[lid] = hi;
  foldNegLo[lid] = negLo;
  foldBad[lid] = bad;
  foldCount[lid] = count;
  workgroupBarrier();
  var s = GROUP / 2u;
  loop {
    if (s == 0u) { break; }
    if (lid < s) {
      foldDiff[lid] += foldDiff[lid + s];
      foldHi[lid] = max(foldHi[lid], foldHi[lid + s]);
      foldNegLo[lid] = max(foldNegLo[lid], foldNegLo[lid + s]);
      foldBad[lid] += foldBad[lid + s];
      foldCount[lid] += foldCount[lid + s];
    }
    workgroupBarrier();
    s = s / 2u;
  }
  return LayerStatsFold(vec4f(foldDiff[0], foldHi[0], foldNegLo[0], foldBad[0]), foldCount[0]);
}
`;

/** Most of a cell's layer one face may pass in a sub-step: four faces at 0.24 leave it 4%. */
export const LAYER_FACE_LIMIT = 0.24;
/**
 * Fixed depth step for `dropLayer` and every face flux (`2^-20` of a pool's
 * depth; PLAN 47g-20). IEEE-754 f32 represents every integer up to 2^24
 * exactly, so every multiple of `1 / LAYER_H_STEPS` in `[0, 16]` pools adds
 * and subtracts with zero rounding error regardless of how different the two
 * cells on a face are. At a 1 mm pool one step is 0.95 nm (104,858 steps in
 * 0.1 mm, 2,097 in a 0.002 mm film, 41,943 in finelayer's 0.04 film).
 */
export const LAYER_H_STEPS = 1048576;
const LAYER_H_STEPS_WGSL = `${LAYER_H_STEPS}.0`;
const LAYER_H_STEP_WGSL = `(1.0 / ${LAYER_H_STEPS}.0)`;
/*
  The film's share on a face over a finite layer, under FILM_FACE_SHARE
  because here the film has a second mover. Its pull heaps the water where the
  film is thin, and the heap's own weight then slides the film back: two
  steps, each steady alone, that ring together. A CPU model of the two (milk
  on 1 mm at 512, this kernel's 32 sub-steps; it reads the GPU's own 72% of
  tiles checkered at a share of a quarter over a gravity cap of 0.12) was
  clean at 0.18 over a cap of 0.06 and checkered at 0.18 over 0.12, so it came
  down to 0.15. The cap is gone (the weight's side is implicit now, 47g-2);
  the share stays where it was measured clean.
*/
const LAYER_FILM_SHARE = 0.15;

/*
  Which faces carry anything, shared by the sub-steps and the solve so the two
  agree on the layer's shape: both cells inside the dish's rim and wet.
*/
const LAYER_OPEN = `
@group(0) @binding(2) var hT: texture_2d<f32>;${FILM_FACE}
@group(0) @binding(5) var driveT: texture_2d<f32>;
// Round a depth to 2^-20 of the pool (exact in f32 up to 16 pools; PLAN 47g-20).
// Above 16, f32 spacing is already at least 2^-19, so leaving v unchanged is exact and avoids overflow.
fn quantH(raw: f32) -> f32 {
  let v = max(raw, 0.0);
  if (!finite1(v)) { return 0.0; }
  if (v >= 16.0) { return v; }
  return round(v * ${LAYER_H_STEPS_WGSL}) * ${LAYER_H_STEP_WGSL};
}
fn hAt(q: vec2i, n: i32) -> f32 {
  return quantH(textureLoad(hT, clamp(q, vec2i(0), vec2i(n - 1)), 0).r);
}
// Soap's and ethanol's pull at a cell, N/m (tensionDrive): 0 where neither is on.
fn driveAt(q: vec2i, n: i32) -> f32 {
  if (textureDimensions(driveT).x <= 1) { return 0.0; }
  return wetAt(q) * max(textureLoad(driveT, clamp(q, vec2i(0), vec2i(n - 1)), 0).g, 0.0) * ${SOAP_DROP};
}
fn openFace(a: vec2i, b: vec2i, n: i32) -> bool {
  if (!insideDish(a, n) || !insideDish(b, n)) { return false; }
  return wetAt(a) > 0.02 && wetAt(b) > 0.02;
}`;

const LAYER_FACE = `${LAYER_OPEN}
@group(0) @binding(6) var pT: texture_2d<f32>;
// The layer's pressure head P = H − ℓ²∇²H at the end of the step, from the solve.
fn headAt(q: vec2i, n: i32) -> f32 {
  return textureLoad(pT, clamp(q, vec2i(0), vec2i(n - 1)), 0).g;
}
// The face from a to a + e: (volume T in H, surface cells moved v, the giving cell's H).
fn layerFace(a: vec2i, e: vec2i, n: i32) -> vec3f {
  let b = a + e;
  if (!openFace(a, b, n)) { return vec3f(0.0); }
  let ha = hAt(a, n); let hb = hAt(b, n);
  let hf = 0.5 * (ha + hb);
  let fa = filmAt(a, n); let fb = filmAt(b, n);
  // The film's pull on the surface, 2·kM·H·ΔΠ, held to what evens the two cells out (FILM_FACE, wet.ts); the volume under it goes with it.
  // Soap's and ethanol's pull is added whole: these faces do not carry it, so it has nothing to ring against.
  let pull = 0.5 * filmHold(2.0 * A.a.x * hf, ${LAYER_FILM_SHARE}, fa, fb) * (fa.x - fb.x)
    + A.a.x * hf * (driveAt(a, n) - driveAt(b, n));
  var dP = 0.0;
  if (textureDimensions(pT).x > 1) { dP = headAt(a, n) - headAt(b, n); }
  if (!finite1(dP)) { dP = 0.0; }
  let g = A.a.y * hf * hf * hf;
  /*
    The surface goes downhill by the same conductance as the water under it
    (3/2 of its mean, g / H a cell), so a ripple in H cannot throw the film
    further than it moves the water (PLAN 59-20f, npm run filmgrid).
  */
  let tRaw = clamp(pull * hf + g * dP, -${LAYER_FACE_LIMIT} * hb, ${LAYER_FACE_LIMIT} * ha);
  // Quantise the face's volume flux once, identically for both cells sharing this face,
  // and bound it by floored step counts so four rounded outflows can never exceed the cell (PLAN 47g-20).
  var t = 0.0;
  if (finite1(tRaw)) {
    let hi = select(${LAYER_FACE_LIMIT} * ha, floor(${LAYER_FACE_LIMIT} * ha * ${LAYER_H_STEPS_WGSL}) * ${LAYER_H_STEP_WGSL}, ha <= 64.0);
    let lo = -select(${LAYER_FACE_LIMIT} * hb, floor(${LAYER_FACE_LIMIT} * hb * ${LAYER_H_STEPS_WGSL}) * ${LAYER_H_STEP_WGSL}, hb <= 64.0);
    let tQ = select(tRaw, round(tRaw * ${LAYER_H_STEPS_WGSL}) * ${LAYER_H_STEP_WGSL}, abs(tRaw) < 16.0);
    t = clamp(tQ, lo, hi);
  }
  let v = clamp(2.0 * pull + 1.5 * g / max(hf, 1e-6) * dP, -0.22, 0.22);
  return vec3f(t, v, select(hb, ha, t >= 0.0));
}`;

/*
  The solve's two textures on one grid and the sums every one of its kernels
  needs at a cell: over the four faces, the conductances M and M·(p' − p), and
  ℓ² times the face tension shares w and w·(u' − u). Written in difference form
  so a flat pool at any height has exact zero Laplacian and zero pressure step
  regardless of grid size or Metal FMA rounding (at 512², a 1-ULP error in
  (1 + ℓ²Σw)·u − ℓ²Σwu multiplied by M moved a flat H = 2 pool by > 0.005 pools
  a step and kept it from going quiet; PLAN 47g-21).
  A cell's +x and +y faces are its own; its −x and −y faces are its
  neighbours' +x and +y. Past the grid's edge there is no face (zero).
*/
const LAYER_MG = `
@group(0) @binding(2) var stT: texture_2d<f32>;
@group(0) @binding(3) var cfT: texture_2d<f32>;
fn cf(q: vec2i, n: i32) -> vec4f {
  if (q.x < 0 || q.y < 0 || q.x >= n || q.y >= n) { return vec4f(0.0); }
  return textureLoad(cfT, q, 0);
}
fn st(q: vec2i, n: i32) -> vec4f { return textureLoad(stT, clamp(q, vec2i(0), vec2i(n - 1)), 0); }
struct Sums { m: f32, dp: f32, w: f32, du: f32 }
fn sums(q: vec2i, n: i32, l2: f32, u0: f32, p0: f32) -> Sums {
  let x = vec2i(1, 0); let y = vec2i(0, 1);
  let c = cf(q, n); let cx = cf(q - x, n); let cy = cf(q - y, n);
  let e = st(q + x, n); let w = st(q - x, n); let o = st(q + y, n); let s = st(q - y, n);
  var r: Sums;
  r.m = c.x + cx.x + c.y + cy.y;
  r.dp = c.x * (e.y - p0) + cx.x * (w.y - p0) + c.y * (o.y - p0) + cy.y * (s.y - p0);
  r.w = l2 * (c.z + cx.z + c.w + cy.w);
  r.du = l2 * (c.z * (e.x - u0) + cx.z * (w.x - u0) + c.w * (o.x - u0) + cy.w * (s.x - u0));
  return r;
}
fn onGrid(id: vec3u, n: i32) -> bool { return i32(id.x) < n && i32(id.y) < n; }`;

export const LAYER_KERNELS: Record<string, string> = {
  layerCoef: `${HEAD}${LAYER_OPEN}
@group(0) @binding(6) var dst: texture_storage_2d<rgba32float, write>;
// Share of clean water's surface tension left at a cell (PLAN 47g-12): clamped
// at 0 so a strong film over soap cannot flip curvature into pushing crests up.
fn tensionShareAt(q: vec2i, n: i32) -> f32 {
  let pull = max(filmAt(q, n).x, 0.0) + driveAt(q, n);
  return clamp((${WATER_SIGMA} - pull) / ${WATER_SIGMA}, 0.0, 1.0);
}
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (!inGrid(id)) { return; }
  let p = vec2i(id.xy); let n = i32(S.n);
  let x = vec2i(1, 0); let y = vec2i(0, 1);
  var out = vec4f(0.0);
  let h = hAt(p, n);
  let tw = tensionShareAt(p, n);
  if (p.x + 1 < n && openFace(p, p + x, n)) {
    let hf = 0.5 * (h + hAt(p + x, n));
    out.x = A.a.y * hf * hf * hf;
    out.z = 0.5 * (tw + tensionShareAt(p + x, n));
  }
  if (p.y + 1 < n && openFace(p, p + y, n)) {
    let hf = 0.5 * (h + hAt(p + y, n));
    out.y = A.a.y * hf * hf * hf;
    out.w = 0.5 * (tw + tensionShareAt(p + y, n));
  }
  textureStore(dst, p, select(vec4f(0.0), out, finite4(out)));
}`,

  // A coarse face is two fine faces side by side over twice the distance: half their summed flux for a cell of four, so a quarter of their mean conductance; the tension share is their mean (ℓ² carries its own quarter).
  layerCoarsen: `${HEAD}
@group(0) @binding(2) var fineT: texture_2d<f32>;
@group(0) @binding(3) var dst: texture_storage_2d<rgba32float, write>;
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  let n = i32(A.a.x) / 2;
  if (i32(id.x) >= n || i32(id.y) >= n) { return; }
  let p = vec2i(id.xy);
  let a = textureLoad(fineT, 2 * p + vec2i(1, 0), 0);
  let b = textureLoad(fineT, 2 * p + vec2i(1, 1), 0);
  let c = textureLoad(fineT, 2 * p + vec2i(0, 1), 0);
  textureStore(dst, p, vec4f(0.125 * (a.x + b.x), 0.125 * (c.y + b.y), 0.5 * (a.z + b.z), 0.5 * (c.w + b.w)));
}`,

  // stT is the layer's H here (its red channel is the solve's first u).
  layerStart: `${HEAD}${LAYER_MG}
@group(0) @binding(4) var prevT: texture_2d<f32>;
@group(0) @binding(5) var dst: texture_storage_2d<rgba32float, write>;
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (!inGrid(id)) { return; }
  let p = vec2i(id.xy); let n = i32(S.n);
  let h = max(textureLoad(stT, p, 0).r, 0.0);
  let s = sums(p, n, A.a.z, h, h);
  let cold = h - s.du;
  let warm = textureLoad(prevT, p, 0).g;
  let head = select(warm, cold, A.a.y > 0.5 || !finite1(warm));
  textureStore(dst, p, vec4f(h, head, h, 0.0));
}`,

  /*
    One colour's cells, each solved for its increment (dU, dP) from (u0, p0)
    with its neighbours held: dU + ΣM dP = rU, dP − c dU = rP with c = 1 + ℓ²Σw,
    so a flat pool gives rU = rP = dU = dP = 0 bit-for-bit.
  */
  layerSmooth: `${HEAD}${LAYER_MG}
@group(0) @binding(4) var dst: texture_storage_2d<rgba32float, write>;
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  let n = i32(A.a.x);
  if (!onGrid(id, n)) { return; }
  let p = vec2i(id.xy);
  let s0 = textureLoad(stT, p, 0);
  if (((p.x + p.y) & 1) != i32(A.a.y)) { textureStore(dst, p, s0); return; }
  let s = sums(p, n, A.a.z, s0.x, s0.y);
  let c = 1.0 + s.w;
  let rU = (s0.z - s0.x) + s.dp;
  let rP = (s0.w - s0.y) + s0.x - s.du;
  let dU = (rU - s.m * rP) / (1.0 + s.m * c);
  let dP = rP + c * dU;
  let out = vec4f(s0.x + dU, s0.y + dP, s0.z, s0.w);
  textureStore(dst, p, select(s0, out, finite4(out)));
}`,

  layerRestrict: `${HEAD}${LAYER_MG}
@group(0) @binding(4) var dst: texture_storage_2d<rgba32float, write>;
fn resid(q: vec2i, n: i32) -> vec2f {
  let s0 = textureLoad(stT, q, 0);
  let s = sums(q, n, A.a.z, s0.x, s0.y);
  return vec2f((s0.z - s0.x) + s.dp, (s0.w - s0.y) + s0.x - s.du);
}
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  let n = i32(A.a.x);
  if (!onGrid(id, n / 2)) { return; }
  let p = vec2i(id.xy); let q = 2 * p;
  let r = 0.25 * (resid(q, n) + resid(q + vec2i(1, 0), n) + resid(q + vec2i(0, 1), n) + resid(q + vec2i(1, 1), n));
  textureStore(dst, p, vec4f(0.0, 0.0, select(vec2f(0.0), r, finite1(r.x) && finite1(r.y))));
}`,

  layerProlong: `${HEAD}${LAYER_MG}
@group(0) @binding(4) var coarseT: texture_2d<f32>;
@group(0) @binding(5) var dst: texture_storage_2d<rgba32float, write>;
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  let n = i32(A.a.x);
  if (!onGrid(id, n)) { return; }
  let p = vec2i(id.xy);
  let s0 = textureLoad(stT, p, 0);
  let c = cf(p, n); let cx = cf(p - vec2i(1, 0), n); let cy = cf(p - vec2i(0, 1), n);
  let e = textureLoad(coarseT, p / 2, 0);
  // A cell with no open face is not in the system: it keeps u = H. Check M too,
  // since a wet face whose tension fell to 0 still levels by gravity (PLAN 47g-12).
  let open = c.x + cx.x + c.y + cy.y > 0.0 || c.z + cx.z + c.w + cy.w > 0.0;
  textureStore(dst, p, select(s0, s0 + vec4f(e.x, e.y, 0.0, 0.0), open));
}`,

  layerSplat: `${HEAD}
@group(0) @binding(2) var src: texture_2d<f32>;
@group(0) @binding(3) var dst: texture_storage_2d<r32float, write>;
fn quantH(raw: f32) -> f32 {
  let v = max(raw, 0.0);
  if (!finite1(v)) { return 0.0; }
  if (v >= 16.0) { return v; }
  return round(v * ${LAYER_H_STEPS_WGSL}) * ${LAYER_H_STEP_WGSL};
}
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (!inGrid(id)) { return; }
  let p = vec2i(id.xy);
  let here = quantH(textureLoad(src, p, 0).r);
  let d = length(uvOf(id) - A.a.xy) / max(A.a.z, 1e-6);
  let add = select(0.0, (1.0 - d * d) * A.a.w, d < 1.0);
  let raw = here + add;
  let out = select(here, quantH(raw), finite1(raw));
  textureStore(dst, p, vec4f(out, 0.0, 0.0, 0.0));
}`,

  layerH: `${HEAD}${LAYER_FACE}
@group(0) @binding(7) var dst: texture_storage_2d<r32float, write>;
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (!inGrid(id)) { return; }
  let p = vec2i(id.xy); let n = i32(S.n);
  let x = vec2i(1, 0); let y = vec2i(0, 1);
  let fE = layerFace(p, x, n).x;
  let fW = layerFace(p - x, x, n).x;
  let fN = layerFace(p, y, n).x;
  let fS = layerFace(p - y, y, n).x;
  let here = hAt(p, n);
  // Subtract outgoing flows first so intermediate sums stay within [0, 16]
  // (exact multiples of 2^-20 in f32) whenever here and the result do (PLAN 47g-20).
  let stay = here - max(fE, 0.0) - max(-fW, 0.0) - max(fN, 0.0) - max(-fS, 0.0);
  let raw = stay + max(-fE, 0.0) + max(fW, 0.0) + max(-fN, 0.0) + max(fS, 0.0);
  let out = select(here, quantH(raw), finite1(raw));
  textureStore(dst, p, vec4f(out, 0.0, 0.0, 0.0));
}`,

  layerMove: `${HEAD}${LAYER_FACE}
@group(0) @binding(7) var src: texture_2d<f32>;
@group(0) @binding(8) var dst: texture_storage_2d<DYE_FORMAT, write>;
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

  /** Each workgroup's share of H: sum(H − 1), max H, max(−H), non-finite count, and counted cells (PLAN 47g-21). */
  layerStatsTiles: `${LAYER_STATS_HEAD}
@group(0) @binding(1) var hT: texture_2d<f32>;
@group(0) @binding(2) var<storage, read_write> partials: array<vec4f>;
@compute @workgroup_size(256)
fn main(@builtin(global_invocation_id) gid: vec3u, @builtin(local_invocation_id) lid: vec3u, @builtin(workgroup_id) wid: vec3u) {
  let n = u32(A.n);
  let total = n * n;
  let stride = GROUP * A.groups;
  var diff = 0.0;
  var hi = -3.4e38;
  var negLo = -3.4e38;
  var bad = 0.0;
  var count = 0.0;
  var i = gid.x;
  loop {
    if (i >= total) { break; }
    let p = vec2i(i32(i % n), i32(i / n));
    // On a round dish (thinGap: 1), openFace closes every face past OPEN_RIM,
    // so the corners outside the rim stay at their initial depth (H = 1) for ever.
    // Leaving those cells out of both the span and the cell count keeps a flat pool
    // inside the dish from reading a permanent span against the corners and keeps
    // "back at rest" on the dish's own mean rather than diluting it across the square.
    if (A.rim > 0.0) {
      let uv = (vec2f(p) + 0.5) / f32(n);
      if (length(uv - vec2f(0.5)) >= A.rim) {
        i += stride;
        continue;
      }
    }
    let raw = textureLoad(hT, p, 0).r;
    let ok = raw == raw && abs(raw) < 1e30;
    let v = select(0.0, max(raw, 0.0), ok);
    diff += v - 1.0;
    hi = max(hi, v);
    negLo = max(negLo, -v);
    bad += select(1.0, 0.0, ok);
    count += 1.0;
    i += stride;
  }
  let all = foldLayer(lid.x, diff, hi, negLo, bad, count);
  if (lid.x == 0u) {
    partials[wid.x * 2u] = all.main;
    partials[wid.x * 2u + 1u] = vec4f(all.count, 0.0, 0.0, 0.0);
  }
}`,

  /** Fold the workgroup partials into one vec4f: (mean(H − 1), max H, min H, non-finite count). */
  layerStatsFold: `${LAYER_STATS_HEAD}
@group(0) @binding(1) var<storage, read> partials: array<vec4f>;
@group(0) @binding(2) var<storage, read_write> result: array<vec4f>;
@compute @workgroup_size(256)
fn main(@builtin(local_invocation_id) lid: vec3u) {
  var diff = 0.0;
  var hi = -3.4e38;
  var negLo = -3.4e38;
  var bad = 0.0;
  var count = 0.0;
  var i = lid.x;
  loop {
    if (i >= A.groups) { break; }
    let s = partials[i * 2u];
    diff += s.x;
    hi = max(hi, s.y);
    negLo = max(negLo, s.z);
    bad += s.w;
    count += partials[i * 2u + 1u].x;
    i += GROUP;
  }
  let all = foldLayer(lid.x, diff, hi, negLo, bad, count);
  if (lid.x == 0u) {
    // Divide by the cells actually counted inside the dish (or over the whole square
    // when A.rim <= 0), never n * n, so the mean is unbiased on a round dish.
    if (all.count > 0.0) {
      result[0] = vec4f(all.main.x / all.count, all.main.y, -all.main.z, all.main.w);
    } else {
      result[0] = vec4f(0.0, 0.0, 0.0, 1.0);
    }
  }
}`,
};

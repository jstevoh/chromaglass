/**
 * The oil's capillary force at the thin solve's faces (balanced-force CSF,
 * PLAN 38e-2b; `npm run droplaw`).
 *
 * What was there. On the open thin gap mixForce laid σκ∇c̃ at the cells:
 * the oil's blur's gradient by central differences, times its curvature,
 * added to the cell's velocity as a body force. The solve's faces then took
 * the mean of two cells' M·u* (FACE_STAR in ../thinFlow.ts), so a face
 * carried σ times the mean of two cells' κ·(c̃₊₁ − c̃₋₁)/2, a stencil four
 * cells wide, weighted by the arithmetic mean of the two cells' mobilities;
 * and the pressure that answers it pushed through the same face as
 * M_harm·(p_b − p_a), two cells wide, weighted by their harmonic mean. A
 * round drop's force is a gradient, σκ∇c̃ with κ the same all round, which
 * between two glasses moves nothing (u = M(f − ∇p), the pressure takes all
 * of it), but only if the discrete force is the discrete gradient the
 * pressure is made of. It was not, and what was left over is the spurious
 * current every continuum-surface-force solver has (Brackbill, Kothe and
 * Zemach 1992), largest where M jumps across the edge (the oil is twice as
 * mobile as the clear liquid in the lab, 44 times less against water). It
 * grows with σ, so a per-cell clip held it down: half a cell a step
 * (OIL_CELLS) until PLAN 38e-2, which found that clip rounding small drops
 * at 1–2% of the Hele-Shaw rate and loosened it six times on wide bodies
 * (OIL_WIDE_CELLS) as a named shortcut, because with no clip at all the
 * edge read half again as wide and a faint halo grew three times as fast.
 *
 * What is here. The force is laid where the pressure is: at each face, the
 * jump in the blur across it times the mean of its two cells' σκ, and
 * through the face's own harmonic mobility, exactly as the pressure's
 * gradient is (Francois, Cummins, Dendy, Kothe, Sicilian and Williams, J.
 * Comput. Phys. 213, 2006):
 *
 *   flux_f = M_harm · K · ( ½(σκ_a + σκ_b)(c̃_b − c̃_a) − (Φ_b − Φ_a) )
 *
 * K the step's Darcy drive for a body force (hsPrep's, A.a.y here, over the
 * cover's gap squared), Φ the rim's held pressure (CAPILLARY in
 * ./capillary.ts), whose gradient was already taken off the cell's force
 * and is now taken off at the face, where it is exactly a gradient. Where κ
 * is the same all round, as on a round drop, the force through every face
 * is σκ times the face difference of c̃, and p = σκc̃ answers it to the
 * bit: the drop sits still (in the lab with κ held at one number, a round
 * drop's current read 2e-5 in the flow's units). What is left is κ's own
 * error from cell to cell, the curvature read off a diffuse edge, which is
 * the part balanced force cannot take out, and the explicit step's own
 * limit on the fastest waves: the spread below (capSpreadFor) takes both.
 *
 * So no clip: the force goes through as the law has it at every size, on
 * every grid (the clip was in cells a step, and bound on bigger drops the
 * finer the grid). That is a wide body's pull (WIDE_ACROSS in
 * ./capillary.ts). A thread and the beads it breaks into keep theirs at the
 * cells, slowed by THREAD_PULL and clipped as before (capillaryAt), because
 * on the faces they broke wrong: `npm run pinch` read the right bead
 * spacing (4.38 widths) but the fastest-growing wave at kr 0.85 against the
 * law's 0.70, the short waves outgrowing it, and with the spread laid on
 * them as well the long waves came out too slow. A thread's pull is the
 * thread's own sum over its two curvatures (THREAD), which the spread
 * along one edge does not see; moving it to the faces is PLAN 27f-9s. The
 * old plate and the sealed bottle still take the force at their cells,
 * clipped (OIL_CELLS, SEALED_CELLS): neither has these faces, and the
 * bottle's haze is tuned to its clip (27f-9q).
 *
 * capCurve, capSpread and capFace write, a cell at a time, (σκ, c̃, Φ, 1
 * inside the rim) into an rgba32float field; hsDivergence reads it beside
 * u* (CAP_FACE_FLUX), adds
 * each face's flux to what u* carries, and keeps it in flowStar with the
 * rest, so hsGradient's faces, and the cell velocity built from them, carry
 * the capillary flow as they carry every other. A cell past the rim writes
 * no force (inside 0): a body straddling the open rim must not feed an
 * unopposed capillary force into the solve (PLAN 19ak-24d), and no face
 * with a rim cell on either side carries one.
 */

import { DISH_GAP_FIELD_UV } from '../../../lib/turntable';
import { HEAD, W } from './shared';
import { RIM_SIDE } from './oil';
import { CAPILLARY, THREAD, RIM_HELD, FILM_WGSL } from './capillary';

/** capFlux(q, ax, n): the capillary flux through cell q's east (ax 0) or north (ax 1) face, including Dangla–Kayi–Baroud out-of-plane confinement −σ·c̃·∇(2/h) (PLAN 18g-8). Needs `mob`, `sq`, `capF`; A.a.y the drive, A.b.w the pull σ, 0 for none. */
export const CAP_FACE_FLUX = /* wgsl */ `
fn capGapCells(q: vec2i) -> f32 {
  return max(textureLoad(sq, q, 0).r, 0.004) * ${DISH_GAP_FIELD_UV.toFixed(6)} * S.n;
}
fn capFlux(q: vec2i, ax: i32, n: i32) -> f32 {
  if (A.a.y == 0.0) { return 0.0; }
  let b = q + select(vec2i(0, 1), vec2i(1, 0), ax == 0);
  if (q.x < 0 || q.y < 0 || b.x >= n || b.y >= n) { return 0.0; }
  let ma = mob[q.x + q.y * n];
  let mb = mob[b.x + b.y * n];
  if (ma == 0.0 || mb == 0.0) { return 0.0; }
  let ca = textureLoad(capF, q, 0);
  let cb = textureLoad(capF, b, 0);
  if (ca.w < 0.5 || cb.w < 0.5) { return 0.0; }
  let conf = -A.b.w * 0.5 * (ca.y + cb.y) * (2.0 / capGapCells(b) - 2.0 / capGapCells(q));
  let f = A.a.y / (S.cover * S.cover) * hsHarm(abs(ma), abs(mb)) * (0.5 * (ca.x + cb.x) * (cb.y - ca.y) + conf - (cb.z - ca.z));
  return select(0.0, f, abs(f) < 1e30);
}
`;

/*
  κ, spread along the edge (capCurve, capSpread, capFace). Balanced force
  takes out the stencil's error and leaves κ's own, and a diffuse edge's κ
  is not one number. Read off the blur's normals it is each level set's
  curvature, 1/(R + d) at a distance d out from the edge's middle, which
  across a five-cell blur is ±30% on an R 8 drop, and in the band's tails,
  where the normals fade (nrm), the fade's own slope reads as a curvature of
  either sign several times 1/R. The force through a face is the jump in c̃
  times the mean σκ of its two cells, so a σκ that changes across the band
  is a force that is not a gradient. So each cell's κ is first carried to
  the edge's middle, κ₀ = κ/(1 − κd) with d = (½ − c̃)/|∇c̃| (a circle's
  1/(R + d) back to 1/R), and then averaged by |∇c̃|², which is the edge's
  middle's and hardly the tails': one σκ across the band, the edge's own, as
  a sharp interface has one curvature. Worked offline on a tanh edge blurred
  as mixSmooth blurs (R 16): what the pressure cannot take back fell from
  5% of the force with κ read cell by cell to 1%.

  That 1% is not the end of it, and why the average is a Gaussian of the
  step's capillary length and not a few cells' box. Measured in the lab
  (512², Oil Tension 0.9, three round drops of R 8, 16 and 32 laid and left):
  with the force at the faces and no clip, the current round them was 0.009
  in the flow's units after one step, the 1%, and then grew 1.7 times a
  step to 1.3 by step ten and stayed there, the edge four times as wide
  and the halo more than twice main's by step forty. Halving the step and
  quartering it changed neither: it is not a current but an instability.
  Between two glasses an edge's wave of wavenumber k relaxes at
  λ = Mσk³, M the two liquids' reduced mobility (the drop law's own, its
  m/(1+m) of the reference liquid's: droplaw's header), and on this grid
  that Mσ is about thirty cells³ a step, so every wave shorter than about
  sixteen cells relaxes faster than one step, past λΔt = 2, where an
  explicit step overshoots it: each step sends it back larger the other
  way. A real edge's short waves are gone within the frame; the explicit
  step amplifies them. The clip had been what stopped that, by flattening
  everything above half a cell a step, small drops' rounding with it.
  Spreading κ along the edge by a Gaussian of width s cuts a wave's pull by
  exp(−k²s²/2), so capSpreadFor finds the narrowest s that holds the most
  of λΔt over every k, with mixSmooth's own blur of the oil in it, at
  CAP_LIMIT (1.5, under the overshoot at 2, with room), M the pair's
  reduced mobility (capFaces in ../../fluid/passes.ts works it out): about
  2.7 cells on the lab's plate, near 0.86 of the step's capillary length
  (MσΔt)^(1/3). A drop's own rounding, its mode 2 at k = 2/R, keeps 0.87 of
  its pull at R 10 and all but 1% of it at R 40. It is the
  answer the implicit step would give (a wave's pull times 1/(1 + λΔt),
  Hysing's semi-implicit tension), drawn with a Gaussian because that is
  local and has no negative lobes: a box filter's reverse the pull of the
  waves it should calm. The width is set by the step and the tension, not
  the grid, so on 1024² it is the same millimetre at twice the cells, and a
  lower Oil Tension spreads it less. With it (the same drops): the current
  0.002 round R 32 and 0.01 at most (R 8, three gaps across, whose band's
  tails are partly a thread's: 38e-2c), against main's 0.47, the edge 291 cells against
  main's 352 and the halo 597 against 1,697 (541 with no current at all).
*/
/** The furthest the spread reads, in cells, either way (a lifted cover's tension on 1024² still within 2.5 widths). */
export const CAP_REACH = 16;
/** The most λΔt any edge wave may have once spread (capSpreadFor): under the explicit step's overshoot at 2, with room. */
export const CAP_LIMIT = 1.5;
// The last two answers, for S rounded to 1% (S has the frame's own seconds in it, which wander): a
// steady show works nothing out again, and a spread 0.3% off moves nothing.
const spreadAsked = [-1, -1];
const spreadIs = [0, 0];
let spreadNext = 0;
// The most of λΔt over every wave along the edge, for S and a spread w (capSpreadFor).
function mostWave(S: number, w: number): number {
  let m = 0;
  for (let k = 0.02; k <= Math.PI; k += 0.02) m = Math.max(m, S * k ** 3 * Math.cos(k / 2) ** 4 * Math.exp(-0.5 * k * k * w * w));
  return m;
}
/**
 * The narrowest Gaussian spread, in cells, that holds every wave along an
 * edge under CAP_LIMIT: λΔt = S·k³·cos⁴(k/2)·exp(−k²s²/2) for k up to π,
 * S = MσΔt in cells³ (the pair's reduced mobility), cos⁴(k/2) mixSmooth's own
 * blur of the oil along the edge. Zero where the blur alone holds them (a
 * weak tension, or a slow pair: S under about 1.6).
 * Bisected, and the last two kept (S to 1%), so a step with the same tension works nothing out.
 */
export function capSpreadFor(S0: number): number {
  const S = S0 > 0 ? Math.exp(Math.round(Math.log(S0) * 100) / 100) : 0;
  if (S === spreadAsked[0]) return spreadIs[0];
  if (S === spreadAsked[1]) return spreadIs[1];
  let lo = 0, hi = CAP_REACH / 2.5;
  if (!(S > 0) || mostWave(S, 0) <= CAP_LIMIT) hi = 0;
  else for (let i = 0; i < 24; i++) { const w = (lo + hi) / 2; if (mostWave(S, w) > CAP_LIMIT) lo = w; else hi = w; }
  spreadAsked[spreadNext] = S;
  spreadIs[spreadNext] = hi;
  spreadNext = 1 - spreadNext;
  return hi;
}

// Two cells whose pulls the faces lay (capCurve's kind 1): only those spread among each other.
const ON_FACES = /* wgsl */ `
fn onFaces(kind: f32) -> bool { return kind >= 0.999; }
`;

export const CAP_FACE_KERNELS: Record<string, string> = {
  /*
    Each wide body's cell's σκ (capPull of the edge's curvature carried to
    its middle) and its weight |∇c̃|²: (wσκ, w, σκ, 1). A thread's cell, whose
    pull stays at the cells, writes kind ½ and a cell past the rim −1.
    A.a = (σ, the cap, σ times Film Hold for the waist, the spread's width).

    The waist's pull taken back (PLAN 38e-2), here since the pull is: the
    blur reads two drops a film apart as one body with a waist, whose
    curvature is up to about one over a cell, and Film Hold's push (mixFilm)
    is 0.55 at the two or three cells a film is drawn as. That pull is the
    blur's artefact, not a force a real film feels: a held film's faces are
    each its own drop's surface, flat or bowed into the bigger drop by the
    smaller's 1/R, never a neck as tight as the blur's. So in a film
    (FILM_WGSL's filmSqueeze: oil past 0.55 on both sides of the cell along
    one of four lines within FILM_REACH, the very cells whose water the hold
    charges for in mixMu) the concave part of κ is taken back by Film
    Hold's share, and the push answers the drops' own Laplace pressure, as
    a real disjoining pressure does. A lone round drop is convex everywhere
    and reads no film, so it is untouched to the bit (\`npm run filmhold\`).
  */
  capCurve: `${HEAD}${CAPILLARY}${THREAD}${RIM_SIDE}${FILM_WGSL}
@group(0) @binding(2) var soft: texture_2d<f32>;
@group(0) @binding(3) var sq: texture_2d<f32>;
@group(0) @binding(4) var mix: texture_2d<f32>;
@group(0) @binding(5) var dst: texture_storage_2d<rgba32float, write>;
fn cc(p: vec2i, n: f32) -> f32 { return textureLoad(mix, clampP(p, n), 0).r; }
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (!inGrid(id)) { return; }
  let p = vec2i(id.xy);
  let n = S.n;
  if (rimSide(p, n)) { textureStore(dst, p, vec4f(0.0, 0.0, 0.0, -1.0)); return; }
  let g = grad(p, n);
  let gl = length(g);
  let kappa = curvature(p, n);
  let tw = threadCurve(p, g, n);
  // A thread and its beads lay their own pull at the cells (atFaces): kind ½, nothing here but the rim's Φ.
  if (!atFaces(tw)) { textureStore(dst, p, vec4f(0.0, 0.0, 0.0, 0.5)); return; }
  // The level set's curvature carried to the edge's middle (above CAP_REACH says why).
  let d = clamp((0.5 - cs(p, n)) / max(gl, 1e-3), -3.0, 3.0);
  let k0 = kappa / clamp(1.0 - kappa * d, 0.5, 2.0);
  var k = capPull(tw, k0);
  if (A.a.z > 0.0 && filmSqueeze(p, n) > 0.01) { k -= A.a.z * min(kappa, 0.0); }
  k = select(0.0, k, abs(k) < 1e30);
  let w = gl * gl;
  textureStore(dst, p, vec4f(w * k, w, k, 1.0));
}`,
  /*
    The spread along x, then along y (capFace): a Gaussian of A.a.w cells
    (capSpreadFor), out to CAP_REACH, of the weighted σκ and of the weights,
    among cells whose pull the faces lay only.
  */
  capSpread: `${HEAD}${ON_FACES}
@group(0) @binding(2) var curve: texture_2d<f32>;
@group(0) @binding(3) var dst: texture_storage_2d<rgba32float, write>;
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (!inGrid(id)) { return; }
  let p = vec2i(id.xy);
  let here = textureLoad(curve, p, 0);
  let s = max(A.a.w, 0.05);
  let reach = min(i32(ceil(2.5 * s)), ${CAP_REACH});
  var t = vec2f(0.0);
  for (var i = -reach; i <= reach; i++) {
    let c = textureLoad(curve, clampP(p + vec2i(i, 0), S.n), 0);
    if (onFaces(c.w)) { t += exp(-0.5 * f32(i * i) / (s * s)) * c.xy; }
  }
  textureStore(dst, p, vec4f(t, here.zw));
}`,
  capFace: `${HEAD}${CAPILLARY}${RIM_HELD}${ON_FACES}
@group(0) @binding(2) var curve: texture_2d<f32>;
@group(0) @binding(3) var soft: texture_2d<f32>;
@group(0) @binding(4) var rimPhi: texture_2d<f32>;
@group(0) @binding(5) var dst: texture_storage_2d<rgba32float, write>;
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (!inGrid(id)) { return; }
  let p = vec2i(id.xy);
  let n = S.n;
  let here = textureLoad(curve, p, 0);
  if (here.w <= 0.0) { textureStore(dst, p, vec4f(0.0)); return; }
  let held = rimHeld(p, n);
  let soft0 = textureLoad(soft, clampP(p, n), 0).r;
  if (!onFaces(here.w)) { textureStore(dst, p, vec4f(0.0, soft0, held, 1.0)); return; }
  let s = max(A.a.w, 0.05);
  let reach = min(i32(ceil(2.5 * s)), ${CAP_REACH});
  var t = vec2f(0.0);
  for (var j = -reach; j <= reach; j++) {
    let c = textureLoad(curve, clampP(p + vec2i(0, j), n), 0);
    if (onFaces(c.w)) { t += exp(-0.5 * f32(j * j) / (s * s)) * c.xy; }
  }
  let k = select(here.z, t.x / t.y, t.y > 1e-12);
  textureStore(dst, p, vec4f(k, soft0, held, 1.0));
}`,
};

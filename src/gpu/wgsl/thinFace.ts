/**
 * The face between a liquid cell and a cell held at the air's pressure, in
 * the thin gap's level-0 solve, placed where the liquid really ends (PLAN
 * 38r-16, the fingers).
 *
 * What was measured. With air under a lifted glass the front fingers, as
 * Saffman and Taylor's cell does, and the fingers check (`npm run airedge`)
 * read a quarter to two fifths of the front's power in mode 4, the grid's
 * own square, against the thirty fingers the lift asks for: the front ran
 * ahead along the axes and lagged on the diagonals, 43.5 cells against 50.2
 * on a 128² lab plate by 0.6 of the cover. These faces were built first for
 * that square, and their first numbers (mode 4 from 0.19 to 0.02) were
 * measured with a stale bind-group cache that left the level-0 smoother,
 * residual and warm start on the old harmonic faces while the divergence
 * and the gradient took these: two operators, not one. With one operator
 * the square came back, and its seed was the Laplace pressure's curvature,
 * not the faces (fluid/edgeCurvature.ts says how it was found and mended).
 * The faces stay because they are the right faces, not because they mend
 * the square: with the curvature still Sobel's, mode 4 by 0.6 of the cover
 * read 0.43, 0.42 and 0.48 with θ floored at ½, ¼ and a tenth, against the
 * harmonic faces' 0.38, within a single seed's noise either way.
 *
 * Why. A cell is solved or held: liquid (w ≥ ½) or air, and the face between
 * them was the harmonic mean of the two mobilities, the liquid's and fifty-
 * five times it, so about twice the liquid's: the boundary sat half a cell
 * from the liquid's centre whatever the wet fraction said. The edge was the
 * cells' staircase. On a staircase the flow toward a boundary drawn along an
 * axis and one drawn on a diagonal differ at the cell's scale, and in a
 * fingering front that difference is not damped, it is a seed the
 * instability grows: every lattice model of viscous fingering grows its
 * fingers along the lattice's axes for this reason (the anisotropy of
 * diffusion-limited aggregation; Kertész and Vicsek 1986), and a level-set
 * Hele-Shaw solve takes it out by putting the pressure condition at the
 * interface itself, inside the cell (Gibou, Fedkiw, Cheng and Kang 2002, a
 * symmetric second-order discretisation of the Poisson equation with the
 * boundary at a sub-cell distance θ).
 *
 * So: the face's conductance is the liquid's mobility over θ, the share of
 * the way from the liquid cell's centre to the held cell's at which the
 * interface crosses. Each cell's level is its signed distance to the edge,
 * in cells, positive in the liquid: the distance from its centre to the
 * straight line that cuts the cell with its liquid share across the edge's
 * normal (PLIC, the 2-D inverse of the cut square's area, Scardovelli and
 * Zaleski 2000; wetPrep writes it into the second half of the jump buffer,
 * the normal from its Sobel stencil on the blurred field). Gibou's θ is the
 * linear zero of the level between the two centres, a/(a − b), with a ≥ 0
 * the liquid cell's distance and b < 0 the held cell's. A full cell beside
 * an empty one on an axis is ½ and −½, θ = ½, the old face to within the
 * 1.96 of the harmonic mean: nothing changes where the edge does lie on the
 * face. θ is floored at GHOST_THETA_MIN, ½: the interface is never put
 * inside the liquid cell, because a liquid cell's deficit there is the
 * carry's smear and not an edge. The first build read θ with a floor of
 * 0.1, and on the thick (Darcy) liquid a smeared cell read as an edge a
 * tenth of a cell away, a face ten times the liquid's, and the air sank in
 * ahead of the front and stranded wedges of liquid behind its tips (10% of
 * the liquid at 192², the front's mean 52 cells against 70). A second build
 * read θ as a height along the face's axis from the two cells' shares
 * alone, which is right for an edge across the axis and wrong by up to half
 * a cell for one at 45°; the PLIC distance carries the normal. The open rim
 * keeps its old faces: rim cells carry a level of 1, past the 0.75 that
 * reads as "not an edge", because the rim drawn as a sub-cell circle let
 * the bead pour in too fast (the air 7.6% short of the ledger's on the
 * first step).
 *
 * A jump buffer too short for the levels (the zero one, no air edge) is the
 * old face, so a plate with no air under its glass solves bit for bit as
 * before (`npm run onepass`).
 *
 * Every kernel that takes a level-0 face from a liquid cell to a held one
 * takes it from here: the smoother and the residual (hsSums0), the energy
 * of the warm start, the capillary jump's right-hand side and the gradient
 * that makes the flow, so the operator the solve inverts is the one whose
 * faces carry the liquid. The coarse levels keep their harmonic faces: they
 * only correct the fine level's error, and the fine level decides.
 */

import { OPEN_RIM } from '../../lib/turntable';

export const GHOST_THETA_MIN = 0.5;

/*
  The signed distance from a cell's centre to the straight edge that cuts the
  cell with liquid share w across the outward normal nrm, in cells, positive
  inside the liquid (Scardovelli and Zaleski 2000, the 2-D inverse of the
  cut square's area). With the normal on an axis it is w − ½.
*/
export const PLIC_DISTANCE_WGSL = /* wgsl */ `
fn plicDistance(w: f32, nrm: vec2f) -> f32 {
  let a = abs(nrm);
  let s = a.x + a.y;
  let wc = clamp(w, 0.0, 1.0);
  if (s < 1e-4) { return wc - 0.5; }
  let m1 = min(a.x, a.y) / s;
  let m2 = max(a.x, a.y) / s;
  let lo = min(wc, 1.0 - wc);
  let al = select(lo * m2 + 0.5 * m1, sqrt(2.0 * m1 * m2 * lo), lo < 0.5 * m1 / m2);
  let d = (0.5 - al) / length(vec2f(m1, m2));
  return select(-d, d, wc >= 0.5);
}
`;

/*
  The open rim's face: water and oil each meet the air there with their own
  meniscus (PLAN 18g-8e, the owner's choice of 12-23). What was reported:
  `npm run rimhold`, oil that touches the open rim drains past it. The first
  answer (19ak-63 d-5) held the oil's share of the face shut until the
  carry's tally said it overflowed, and so held a lens at the rim at rest
  under the cover glass. But that is not what the dish does. The glass
  weighs on its liquid, P = w·g/A, about 49 Pa for the 157 g cover, and
  what holds the liquid in at the cover's edge is the meniscus there,
  2σ·sinθ/h: about 62 Pa for the water (σ 0.072 at the 2 mm gap) but only
  about 19 Pa for the oil at full tension (σ 0.024). So the water's edge
  holds the glass up and the oil's does not: oil that reaches the edge is
  squeezed out even at rest, and the water from the bead flows in behind
  it. Under a hand's lift the liquid is drawn in, and both edges hold.

  So the dish cell beside the rim has two sub-faces, its water's (1 − c)
  and its oil's (c). The water's is the solve's p = 0 past the rim, as
  before. The oil's sees its own edge pressure, e_o = hold_o − P in the
  solve's p′ (the glass's weight taken out), and is a one-way valve: it
  lets oil out only while the cell's p′ is above e_o, since a meniscus
  that is not pushed past its hold stays pinned at the lip. Open, the oil's
  share of the face flows to e_o instead of 0, a ghost pressure on that
  share alone; shut, that share is closed (b = c).

  What each sub-face opens is what stands behind it to come through (PLAN
  18g-8i, hsPrep): the oil's, s_o, is the cell's c held to the oil the cell
  and what flows in behind it can give in a step; the water's, s_w, is 1 − c, and where the water is
  drawn back in, only the trough's own share of water of that.

  hsPrep writes, per dish cell beside the rim, the shut share b = 1 − s_o − s_w
  into the mobility buffer's second N², the oil's drive J = s_o·e_o (0 when
  shut) into its third and s_o itself into its fourth, since b alone no longer
  says which liquid it shuts; the gradient writes into its fifth how fast the
  face pulls on the cell's oil and into its sixth how fast the cell is filled
  from behind, which the next hsPrep reads. The carry's rim
  (fluid.ts rimOilFlux) takes s_o, b and J, so the oil it moves is the oil the
  solve drove. The face's flux out is G·((1 − b)·p − J), G the
  open face's coefficient: (1 − b) in the operator (hsRim, in the smoother,
  the residual, the warm start, level 0's coarsening and the star flux),
  G·J in the right-hand side (hsDivergence) and in the face (hsGradient),
  so the volume that leaves is the volume the carry lets leave. The valve
  is decided on the last step's p: one step late, which the PR names.
  A buffer under 2·N² long (a coarse level's,
  or a plate with no thin gap) reads w = 1, the old face, and one under 3·N²
  no drive. The sealed bottle binds its old hold (b = c under half, else 0;
  the carry's lip shut): its rim is glass, a follow-up in PLAN.
*/
export function thinRimWgsl(buf: string): string {
  return /* wgsl */ `
fn hsPastRim(i: i32, n: i32) -> bool {
  let p = vec2i(i % n, i / n);
  return length((vec2f(p) + 0.5) / f32(n) - vec2f(0.5)) >= ${OPEN_RIM.toFixed(2)} || p.x == 0 || p.y == 0 || p.x == n - 1 || p.y == n - 1;
}
fn hsRim(k: i32, kq: i32, n: i32) -> f32 {
  let nn = n * n;
  if (arrayLength(&${buf}) < u32(2 * nn) || min(k, kq) < 0 || max(k, kq) >= nn) { return 1.0; }
  let ra = hsPastRim(k, n);
  if (ra == hsPastRim(kq, n)) { return 1.0; }
  return 1.0 - clamp(${buf}[nn + select(k, kq, ra)], 0.0, 1.0);
}
`;
}

/*
  Needs `wetJump`, `mob` and `hsHarm` declared by the kernel. `mi` is the liquid
  cell's mobility (≥ 0), `mn` the other cell's, `k` and `kq` their indices.
  Plane 2 of `wetJump` (when allocated to 3·N²) holds each liquid cell's 4-bit
  rim-pin mask written by `wetPinUpdate` (PLAN 38r-16b): bit 0 = +x, 1 = −x,
  2 = +y, 3 = −y. A pinned rim face is closed (no-flux) in the solve itself so
  the matrix matches the carry's Gibbs-pinned contact line.
*/
export const THIN_FACE_WGSL = /* wgsl */ `${thinRimWgsl('mob')}
fn hsDirBit(d: vec2i) -> u32 {
  if (d.x == 1) { return 1u; }
  if (d.x == -1) { return 2u; }
  if (d.y == 1) { return 4u; }
  if (d.y == -1) { return 8u; }
  return 0u;
}
fn hsRimBit(k: i32, kq: i32, n: i32) -> u32 {
  let d = kq - k;
  if (d == 1) { return 1u; }
  if (d == -1) { return 2u; }
  if (d == n) { return 4u; }
  if (d == -n) { return 8u; }
  return 0u;
}
fn hsRimDirPinned(k: i32, bit: u32, n: i32) -> bool {
  let nn = n * n;
  if (arrayLength(&wetJump) < u32(3 * nn) || k < 0 || k >= nn || bit == 0u) { return false; }
  return (u32(wetJump[2 * nn + k]) & bit) != 0u;
}
fn hsRimPinned(k: i32, kq: i32, n: i32) -> bool {
  return hsRimDirPinned(k, hsRimBit(k, kq, n), n);
}
fn hsEdge(mi: f32, mn: f32, k: i32, kq: i32, n: i32) -> f32 {
  let nn = n * n;
  if (mn >= 0.0 || mi < 0.0) { return hsHarm(mi, abs(mn)); }
  if (hsRimPinned(k, kq, n)) { return 0.0; }
  let rim = hsHarm(mi, abs(mn)) * hsRim(k, kq, n);
  if (arrayLength(&wetJump) < u32(2 * nn)) { return rim; }
  let a = max(wetJump[nn + k], 0.0);
  let b = wetJump[nn + kq];
  if (b > 0.75) { return rim; }
  let th = a / max(a - min(b, 0.0), 1e-4);
  return mi / clamp(th, ${GHOST_THETA_MIN.toFixed(3)}, 1.0);
}
// The oil's own drive across the open rim, G·J (above; PLAN 18g-8e): 0 off the rim, on the air edge's
// faces (hsEdge's other path), on a Gibbs-pinned rim face, and on a buffer that does not hold it.
fn hsOilEdge(mi: f32, mn: f32, k: i32, kq: i32, n: i32) -> f32 {
  let nn = n * n;
  if (mn >= 0.0 || mi < 0.0 || arrayLength(&mob) < u32(3 * nn) || min(k, kq) < 0 || max(k, kq) >= nn) { return 0.0; }
  if (hsRimPinned(k, kq, n)) { return 0.0; }
  let ra = hsPastRim(k, n);
  if (ra == hsPastRim(kq, n)) { return 0.0; }
  if (arrayLength(&wetJump) >= u32(2 * nn) && wetJump[nn + kq] <= 0.75) { return 0.0; }
  return hsHarm(mi, abs(mn)) * mob[2 * nn + select(k, kq, ra)];
}
`;

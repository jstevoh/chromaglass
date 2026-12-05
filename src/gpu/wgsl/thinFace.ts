/**
 * The face between a liquid cell and a cell held at the air's pressure, in
 * the thin gap's level-0 solve, placed where the liquid really ends (PLAN
 * 38r-16, the fingers).
 *
 * What was measured. With air under a lifted glass the front fingers, as
 * Saffman and Taylor's cell does, and the fingers check (`npm run airedge`)
 * read a quarter to two fifths of the front's power in mode 4, the grid's
 * own square, against the thirty fingers the lift asks for. Its phase is
 * the grid's: the front ran ahead along the axes and lagged on the
 * diagonals, 43.5 cells against 50.2 on a 128² lab plate by 0.6 of the
 * cover, and the same with the sharpening off, the relaxation off, the
 * curvature off, the carry's velocity term off, the air edge's rim moved a
 * cell and a half in from the grid's edge, and the solve run to 24 cycles a
 * step. Three steps into the lift, with the front still at the rim, the
 * liquid's inward flow at a third of the radius already had a mode 4 of
 * 0.3% in that phase: the flow, not the carry, and from the first step.
 *
 * Why. A cell is solved or held: liquid (w ≥ ½) or air, and the face between
 * them was the harmonic mean of the two mobilities, the liquid's and fifty-
 * five times it, so about twice the liquid's: the boundary sat half a cell
 * from the liquid's centre whatever the wet fraction said. The edge was the
 * cells' staircase. On a staircase the flow toward a boundary drawn along an
 * axis and one drawn on a diagonal differ at the cell's scale, and in a
 * fingering front that difference is not damped, it is the seed the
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
 * interface crosses, read off each cell's signed level ψ. ψ is w − ½ inside
 * the rim (a sharpened wet fraction is a signed distance in cells there, to
 * a scale both cells share, and θ is a ratio) and the distance to the open
 * rim's circle past it, so the rim too is the circle and not its staircase;
 * a cell takes the lesser of the two. A full cell beside an empty one is
 * θ = ½, the old face to within the 1.96 of the harmonic mean: nothing
 * changes where the edge does lie on the face. θ is floored at
 * GHOST_THETA_MIN, so a cell all but empty is a stiff face and not a
 * division by nothing (its pressure is then the interface's, as it should
 * be). wetPrep writes ψ into the second half of the jump buffer; a jump
 * buffer that short (the zero one, no air edge) is the old face, so a
 * plate with no air under its glass solves bit for bit as before.
 *
 * Every kernel that takes a level-0 face from a liquid cell to a held one
 * takes it from here: the smoother and the residual (hsSums0), the energy
 * of the warm start, the capillary jump's right-hand side and the gradient
 * that makes the flow, so the operator the solve inverts is the one whose
 * faces carry the liquid. The coarse levels keep their harmonic faces: they
 * only correct the fine level's error, and the fine level decides.
 */

export const GHOST_THETA_MIN = 0.5;

/*
  Needs `wetJump` and `hsHarm` declared by the kernel. `mi` is the liquid
  cell's mobility (≥ 0), `mn` the other cell's, `k` and `kq` their indices.
*/
export const THIN_FACE_WGSL = /* wgsl */ `
fn hsEdge(mi: f32, mn: f32, k: i32, kq: i32, n: i32) -> f32 {
  let nn = n * n;
  if (mn >= 0.0 || mi < 0.0 || arrayLength(&wetJump) < u32(2 * nn)) { return hsHarm(mi, abs(mn)); }
  let a = wetJump[nn + k];
  let b = wetJump[nn + kq];
  if (b > 0.75) { return hsHarm(mi, abs(mn)); }
  let ko = clamp(2 * k - kq, 0, nn - 1);
  let o = wetJump[nn + ko];
  let wa = a + 0.5;
  let wb = max(b + 0.5, 0.0);
  let th = select(0.5 * wa + wb, wa - 0.5 + wb, o >= 0.0);
  return mi / clamp(th, ${GHOST_THETA_MIN.toFixed(2)}, 1.0);
}
`;

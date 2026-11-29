/**
 * The oil's column share at its wall: a half-round meniscus half the gap wide
 * (PLAN 47b-7).
 *
 * What was reported. The owner's macro films of soap foam (2026-11-28,
 * Cosmodernism's) draw every border between two cells as a thick glassy band:
 * under dark-field light two bright lines with a clear core, the whole width
 * curved, pink in the middle and azure on the flanks. Ours, under the same
 * light (47b), drew a hairline at each side of a film and nothing between:
 * the reelreader structure read put double-line borders at 65% of the
 * reference's edges and 19% of ours, the borders' share of the light 1.78x
 * against 1.13x, and our foam 0.61 "illustrated" against its 0.18.
 *
 * Why. The plate draws the light from the optical path's gradient (the derive
 * pass's |grad OPL|, plateDarkField.ts), and the path through a column takes
 * the oil's share of it from the solver's phase field. That field is an
 * outline: the double well's wall is a tanh about a cell and a half wide
 * (measured on Foam Cells at 384² after two seconds: 0.976, 0.819, 0.425,
 * 0.044 a cell apart), so the path stepped from water to oil in a cell and a
 * half and lay flat across the rest of the drop. That is a drop with a wall
 * standing upright across the whole gap. A drop the glass does not wet (oil
 * in water, air in soap water) has no such wall: the water wets both glasses,
 * so the drop's face meets each one tangentially, and in the plane of the gap
 * its edge is a half round of radius H/2 (Hele-Shaw drops and bubbles; it is
 * why a pressed bubble's outline is a dark band half the gap wide in every
 * photograph of one, and the bubble block in plate.ts already draws the air's
 * that way, airWallSeen and meniscusBend). Across that band the share of the
 * column the drop fills at a distance s inside its outline is
 *
 *     share(s) = sqrt(1 − (1 − s/R)²),  R = H/2,  1 past s = R
 *
 * steep at the outline and level at R. Two cells pressed together are two
 * such walls back to back with the water's film between: two curved bands,
 * each a lens, and a core where they meet. That is the Plateau border seen
 * from above: double lines with a clear core, its curve spanning the band.
 *
 * How. This pass writes that share, mixed with the outline by the Meniscus
 * dial (0 is the field as it was, so every look made before is the same
 * picture to the byte: packView reads the oil as before when this pass did
 * not run), and packView puts it in the view's oil, where the plate's path,
 * its colour's depth and everything else that reads the oil's share take it.
 * The distance s is the smallest |k| + d_k over the oil-side taps k of the
 * wall within the reach, d_k the tap's own distance inside the outline read
 * from the tanh (WALL_CELLS · atanh(2φ − 1)); by the triangle inequality each
 * is at least the true distance and the tap on the normal gives it exactly,
 * so it is right to a fraction of a cell without a distance transform. A cell
 * whose ring of probes at the reach and half of it is all deep oil is past R
 * and skips the search; on the water's side of the outline the column is the
 * water's alone.
 *
 * Named shortcut: the water. The band's water, sqrt-shaped, is more than the
 * cell and a half of the tanh held: a film four cells across with a wall of
 * R = 5.8 cells on each side reads as 6.5 cells of water in the column, not
 * four. The field does not carry the borders' water as a thickness (28k-2 (a),
 * a film carried as its own field), so the share drawn is the wet-limit wall
 * the gap's own geometry sets, and the volume the solver holds is not moved.
 * PLAN 47b-7b replaces it with the borders' own water once the film is a field.
 */

/** The double well's wall, in cells per unit of atanh(2φ − 1): Foam Cells at 384², 2 s (above). */
export const WALL_CELLS = 0.9;
/** The farthest the search reaches, in cells: the rest gap's half at 512² is 7.7. */
export const MENISCUS_REACH = 8;

/** CPU twin of the share, for the check: s and R in cells. */
export function meniscusShare(s: number, R: number): number {
  if (s <= 0) return 0;
  if (s >= R) return 1;
  const u = 1 - s / R;
  return Math.sqrt(1 - u * u);
}

/*
  A.a.x is the Meniscus dial, 0..1. The gap (sq.r) is in dish widths, 0.03 at
  rest (6 mm on the 0.2 m dish), and the grid spans the dish, so the wall's
  radius in cells is half the gap times S.n.
*/
export const OIL_MENISCUS_WGSL = (head: string, w: string) => `${head}
@group(0) @binding(2) var mixT: texture_2d<f32>;
@group(0) @binding(3) var sq: texture_2d<f32>;
@group(0) @binding(4) var dst: texture_storage_2d<r32float, write>;
const WALL_CELLS: f32 = ${WALL_CELLS.toFixed(4)};
const REACH: i32 = ${MENISCUS_REACH};
const FOOT: f32 = 2.0;
/*
  The share over the cell, not at its middle: the wall stands upright at the
  outline, so the share at the middle steps from 0 to 0.4 in the cell the
  outline crosses, by however far into it the outline lies, and the plate drew
  that as a staircase round every cell. Four samples across the cell along the
  normal are the cell's mean, as the solver's own fields are.
*/
fn wallShare(s: f32, R: f32) -> f32 {
  if (s <= 0.0) { return 0.0; }
  let u = 1.0 - min(s / R, 1.0);
  return sqrt(max(0.0, 1.0 - u * u));
}
fn cellShare(s: f32, R: f32) -> f32 {
  var t = 0.0;
  for (var k = 0; k < 8; k++) { t += wallShare(s + (f32(k) - 3.5) * FOOT / 8.0, R); }
  return t / 8.0;
}
fn phiAt(q: vec2i) -> f32 { return textureLoad(mixT, clamp(q, vec2i(0), vec2i(i32(S.n) - 1)), 0).r; }
${w} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (!inGrid(id)) { return; }
  let p = vec2i(id.xy);
  let phi = phiAt(p);
  let dial = clamp(A.a.x, 0.0, 1.0);
  // The water's side: only a cell the outline crosses holds any of the wall.
  if (phi <= 0.5) {
    let sw = select(-3.0, WALL_CELLS * atanh(max(2.0 * phi - 1.0, -0.96)), phi > 0.02);
    textureStore(dst, p, vec4f(mix(phi, cellShare(sw, max(0.5, 0.5 * textureLoad(sq, p, 0).r * S.n)), dial), 0.0, 0.0, 1.0));
    return;
  }
  let R = max(0.5, 0.5 * textureLoad(sq, p, 0).r * S.n);
  let reach = min(REACH, i32(ceil(R)));
  // Deep oil: every probe on the ring at the reach and half of it past the wall.
  var deep = phi >= 0.98;
  for (var k = 0; k < 16 && deep; k++) {
    let a = f32(k) * 0.3926991;
    let d = vec2f(cos(a), sin(a));
    deep = phiAt(p + vec2i(round(d * f32(reach)))) >= 0.98 && phiAt(p + vec2i(round(d * f32(reach) * 0.5))) >= 0.98;
  }
  if (deep) { textureStore(dst, p, vec4f(mix(phi, 1.0, dial), 0.0, 0.0, 1.0)); return; }
  var s = f32(reach) + 1.0;
  for (var j = -reach; j <= reach; j++) {
    for (var i = -reach; i <= reach; i++) {
      let r2 = i * i + j * j;
      if (r2 > reach * reach) { continue; }
      let f = phiAt(p + vec2i(i, j));
      let r = sqrt(f32(r2));
      if (f < 0.5) { s = min(s, r); continue; }
      if (f >= 0.98) { continue; }
      s = min(s, r + WALL_CELLS * atanh(2.0 * f - 1.0));
    }
  }
  textureStore(dst, p, vec4f(mix(phi, cellShare(s, R), dial), 0.0, 0.0, 1.0));
}`;

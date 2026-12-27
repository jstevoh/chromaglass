/**
 * The pull between two drops' faces across a thin film (PLAN 47z-6), for
 * `capFace`'s film push. Film Hold is the push; this is the shallow well just
 * outside it that lets drops rest against each other.
 *
 * Tried first and failed (47z-6's own note): a long-range pull added to the
 * push in the phase field, e^(−h/5) against e^(−h/2.5). The pull reached inside
 * the push and the drops merged at every strength from 0.3 up. Here the two do
 * not overlap: the well starts at the gap where the push has nearly died
 * (`STICK_REST`) and ends before the next drop but one (`STICK_REACH`), so a
 * drop is drawn in and then stopped.
 *
 * The shortcut, named: a real pull reaches a few tens of nanometres, and a
 * grid cell is about half a millimetre. The well is laid in cells, as the push
 * is, so its energy is the real one and its reach is not (PLAN 47z-6a).
 */

/** The gap, in cells, the pull starts at: where Film Hold's push has nearly died. */
export const STICK_REST = 4;
/** How many cells wide the well is, rim to rim (1.5 of them ramp at each side, so its area is 3.5). */
export const STICK_WIDTH = 5;
/** The gap past which drops do not feel each other. */
export const STICK_REACH = STICK_REST + STICK_WIDTH;

export const FILM_STICK_WGSL = /* wgsl */ `
// The dial's well depth out of the pass's last argument: capFaces packs it with the vote flag (1 + depth where voted, -depth where not).
fn filmStickOf() -> f32 { return max(0.0, select(-A.b.w, A.b.w - 1.0, A.b.w > 0.5)); }
fn filmStickWell(h: f32) -> f32 {
  return smoothstep(${STICK_REST.toFixed(1)}, ${(STICK_REST + 1.5).toFixed(1)}, h) * smoothstep(${STICK_REACH.toFixed(1)}, ${(STICK_REACH - 1.5).toFixed(1)}, h);
}
`;

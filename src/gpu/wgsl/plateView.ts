/**
 * The derive pass's reading of the solver's packed view (viewProps) and the
 * optical path it makes of it (calcOpl), moved out of plate.ts, which is held
 * at its size (`npm run sizes`), so the meniscus could change how the oil is
 * read (PLAN 47b-7).
 *
 * One change rides with the move, in plate.ts beside the call: the derive
 * pass reads each tap's own view only where the middle has oil, a film or a
 * poured liquid (perTap), and otherwise takes the middle's for all of them.
 * The phase field's tanh never quite reaches 0 beside a drop, so a film's
 * middle always read its taps; the meniscus's water is 0 to the last bit, so
 * every water cell took its middle's view for its taps, found no gradient,
 * and the film drew as a hard-edged black band with a staircase down each
 * side, a cell a step (the lab at 256²). With the Meniscus dial up every cell
 * reads its taps; at 0 the test is as it was.
 */

export const VIEW_PROPS_WGSL = /* wgsl */ `
// Clear carrier wetness (PLAN RM-F): 1×1 blank when the whole plate is wet, else r ∈ [0, 1] per cell (0 bare dry glass).
@group(0) @binding(8) var wetSrc: texture_2d<f32>;
var<private> viewWet: f32 = 1.0;

fn viewProps(uv: vec2f) -> vec3f {
  let wDims = textureDimensions(wetSrc);
  let hasWet = wDims.x > 1u;
  if (hasWet) {
    let wCoord = clamp(vec2i(uv * vec2f(wDims)), vec2i(0), vec2i(wDims) - 1);
    viewWet = clamp(textureLoad(wetSrc, wCoord, 0).r, 0.0, 1.0);
  } else {
    viewWet = 1.0;
  }
  let dims = textureDimensions(viewSrc);
  if (dims.x <= 1u) { return vec3f(0.0, 0.03, select(0.0, 2.0, hasWet)); }
  let coord = clamp(vec2i(uv * vec2f(dims)), vec2i(0), vec2i(dims) - 1);
  let q = textureLoad(viewSrc, coord, 0);
  let oil = unpack2x16unorm(q.x).y;
  let gap = unpack2x16unorm(q.w).x * 0.06;
  let film = f32(q.w >> 24u) / 255.0;
  return vec3f(oil, gap, film + select(0.0, 2.0, hasWet));
}
`;

export const CALC_OPL_WGSL = /* wgsl */ `
/*
  The optical path through the column, OPL = n·h, with h in rest gaps
  (DISH_REST_GAP, 6 mm on the 0.2 m dish), so a column of clear water at
  rest reads 1.333, and bare dry glass (wet = 0, air gap n = 1.0, PLAN RM-F)
  reads 1.000. dyeN is dyeDn's (dyeIndex.ts), v is viewProps' (oil, gap,
  film + 2 when wetSrc is live), dn is pouredDn's: every term an index rise.
*/
// The column's depth in rest gaps, from the view's gap (calcOpl's h).
fn oplDepth(gap: f32) -> f32 { return select(1.0, clamp(gap / 0.03, 0.3, 3.0), gap > 0.001); }
fn oplIor(dyeN: f32, v: vec3f, dn: f32) -> f32 {
  if (v.z < 1.5) {
    return N_CLEAR + dyeN + v.x * 0.137 + v.z * 0.087 + dn;
  }
  let film = v.z - 2.0;
  let deltaOil = v.x * 0.137;
  let deltaFilm = film * 0.087;
  let nWet = N_CLEAR + dyeN + deltaOil + deltaFilm + dn;
  let nDry = 1.0 + deltaOil + deltaFilm;
  return mix(nDry, nWet, viewWet);
}
fn calcOpl(dyeN: f32, v: vec3f, dn: f32) -> f32 {
  return oplIor(dyeN, v, dn) * oplDepth(v.y);
}
`;

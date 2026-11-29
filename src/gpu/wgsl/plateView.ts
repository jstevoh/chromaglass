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
fn viewProps(uv: vec2f) -> vec3f {
  let dims = textureDimensions(viewSrc);
  if (dims.x <= 1u) { return vec3f(0.0, 0.03, 0.0); }
  let coord = clamp(vec2i(uv * vec2f(dims)), vec2i(0), vec2i(dims) - 1);
  let q = textureLoad(viewSrc, coord, 0);
  let oil = unpack2x16unorm(q.x).y;
  let gap = unpack2x16unorm(q.w).x * 0.06;
  let film = f32(q.w >> 24u) / 255.0;
  return vec3f(oil, gap, film);
}
`;

export const CALC_OPL_WGSL = /* wgsl */ `
/*
  The optical path through the column, OPL = n·h, with h in rest gaps
  (DISH_REST_GAP, 6 mm on the 0.2 m dish), so a column of clear water at
  rest reads 1.333. dyeN is dyeDn's (dyeIndex.ts), v is viewProps' (oil,
  gap, film), dn is pouredDn's: every term an index rise, so they add.
*/
fn calcOpl(dyeN: f32, v: vec3f, dn: f32) -> f32 {
  let deltaOil = v.x * 0.137;
  let deltaFilm = v.z * 0.087;
  let n = N_CLEAR + dyeN + deltaOil + deltaFilm + dn;
  let gap = v.y;
  let h = select(1.0, clamp(gap / 0.03, 0.3, 3.0), gap > 0.001);
  return n * h;
}
`;

/**
 * The kaleidoscope: where on the picture under the mirrors a place on the
 * screen is looking.
 *
 * The screen is dealt into `folds` wedges about its middle, every wedge the
 * same one seen in a mirror, and that one is turned by the rig (`turn`) and
 * drawn in or out (`zoom`, how much of the picture feeds it).
 *
 * The picture under the mirrors ends, at the frame's own edges, and a wedge
 * that turns reaches past them: the frame is wider than it is tall, so what
 * was looking along it comes round to look up. Until PLAN 59-42 such a place
 * was handed the nearest one on the edge, and every pixel of the edge was drawn
 * out into a straight stripe. On the first films of the mandalas to a song
 * (2026-12-23, the Mac app) that was 10% of Pop Mandala when it opened and 63%
 * of it eighteen seconds in, swinging bars where a rose window should be. A
 * real kaleidoscope cannot do it: its mirrors run down to the glass and stand
 * round it. So the frame's four edges are mirrors too (`mirrorEdge`), and a
 * place past one sees the picture folded back. Inside the frame nothing moves.
 */
export const MIRRORS_WGSL = /* wgsl */ `
/** The picture folded back at its edges: 0 to 1 is itself, 1 to 2 is 1 back to 0, and so on both ways. */
fn mirrorEdge(p: vec2f) -> vec2f { return clamp(abs(p - 2.0 * round(p * 0.5)), vec2f(0.001), vec2f(0.999)); }
fn kaleidoUv(uv: vec2f, aspect: f32, folds: f32, turn: f32, zoom: f32) -> vec2f {
  let c = (uv - 0.5) * vec2f(aspect, 1.0);
  let wedge = 6.28318530718 / folds;
  let ang = atan2(c.y, c.x);
  var a = ang - wedge * floor(ang / wedge);
  if (a > wedge * 0.5) { a = wedge - a; }
  a += turn;
  return mirrorEdge(vec2f(cos(a), sin(a)) * length(c) * zoom / vec2f(aspect, 1.0) + vec2f(0.5));
}
`;

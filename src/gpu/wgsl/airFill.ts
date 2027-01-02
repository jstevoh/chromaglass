/**
 * The liquid beside a bubble, given back what the bubble's air took out of
 * its cell (PLAN 38h-16ck). Included by the kernels that pack the solver's
 * fields for the plate: packVel and packOil (wgsl/pack.ts) and packView
 * (wgsl/fluid/fields.ts).
 */

/** Texels either side of a cell the fill gathers from, less the skirt's own three (wgsl/air.ts AIR_SKIRT), where the field names a bubble. */
const REACH = 2;

export const AIR_FILL_WGSL = /* wgsl */ `
/*
  What was reported: bright patches in white, pink or orange beside bubbles,
  most of all where one sits by the edge of a drop. They were a copy. The
  plate read the colour and the relief in a band round every bubble from
  liquid up to six texels further out (bubbleShape.ts, pastHole until
  38h-16ck), because read where it stands that band was a dark ring.

  Where the ring came from, read back cell by cell round a bubble of 2.5
  cells in an oil body (128 cells a side, the lab): the solver keeps amounts
  per cell of the plate, so a cell that is 30% air holds 30% less of the
  liquid. Its dye was 0.54 where the oil round it was 0.80, and its oil share
  0.67 where the oil round it was 1.00. Both are right as amounts. But the
  plate reads an oil share of 0.67 as a cell a third water, and water bends
  light less than oil, so round every bubble in oil it found the wall of a
  drop that is not there: an optical slope of 0.061 against 0.000 with no
  bubble. The dye's hole was held out of that slope (plateSlope.ts); the
  oil's never was, which is why reading the dye alone in place only made the
  ring darker.

  What a pixel of liquid beside a bubble shows is the liquid's concentration,
  the amount over the liquid it is in. So that is what the plate is handed:
  each amount over the liquid's share of its cell, 1 - air. No copy is needed,
  and an edge beside a bubble stays where it is.

  The liquid's share is not 1 - air exactly. The carries mix a little of each
  cell into the next every step, so the hole is blurred: the first cell clear
  of the same bubble held 0.976 of its oil and the next 1.000 after 10 steps
  (0.675 read on the rim's cell; 1 - air blurred by 0.08 gives 0.976 and
  0.688). After 20 steps with oil bodies on (bubbleoptics line 14, 192 grid,
  2.5-cell bubble), the first cell clear of the bubble held 0.929 with 0.643
  air beside it and 0.865 with 0.035 own and 0.867 beside it (0.110 to 0.115
  per neighbour air). At 0.08, reading the oil right at the rim (38h-16cm)
  left 0.953 to 0.988 and missed the CPU oil meniscus by 1.71 levels (bar 1);
  at 0.12 it misses by 0.69 levels. A flow leaves it lopsided by more, so the
  quotient alone would swing where the share is small. The cell's neighbours
  settle that: each counts by the square of the liquid it holds, and by how
  much this cell is short, so a cell with no air by it is handed on untouched
  to the last bit, and one mostly air takes the liquid's value from those
  that have it.

  And never more than the most any of them holds, since no liquid here is
  stronger than the strongest near it, nor less than the cell has.

  A cell that is all air has no liquid to have a strength, but within two
  cells of the rim it takes its neighbours'. The plate reads its fields with
  a cubic (tex2), which under a step undershoots two cells away: left empty,
  the first cells inside the rim of a bubble of 10 cells counted against the
  liquid outside it, and a line half a cell wide along the rim stood up to 9
  levels of 255 too dark (npm run bubbleoptics, line 9; bar 6). Further in a
  bubble is a hole still, which the slopes are held under (plateSlope.ts,
  airShare) and the bubble's own picture covers.
*/
const AIR_LEAK: f32 = 0.12;
const AIR_FILL_REACH: i32 = ${REACH};
const AIR_FILL_N: i32 = ${2 * REACH + 1};
// A cell under this share of liquid says nothing about the liquid's strength.
const AIR_FILL_LEAST: f32 = 0.02;
var<private> fillW: array<f32, ${(2 * REACH + 1) ** 2}>;
var<private> fillL: f32 = 1.0;

// The weights for the cell at p, and whether there is a hole to fill there at all.
fn airFillAt(air: texture_2d<f32>, p: vec2i) -> bool {
  let n = vec2i(textureDimensions(air));
  // No bubbles, or none within the skirt: most of the plate, for one load.
  if (n.x <= 1 || textureLoad(air, p, 0).a < 0.5) { return false; }
  // The skirt runs wider than the hole: with no air in the cell or beside it, handed on for five loads more.
  if (textureLoad(air, p, 0).r + textureLoad(air, max(p - vec2i(1, 0), vec2i(0)), 0).r + textureLoad(air, max(p - vec2i(0, 1), vec2i(0)), 0).r
    + textureLoad(air, min(p + vec2i(1, 0), n - 1), 0).r + textureLoad(air, min(p + vec2i(0, 1), n - 1), 0).r <= 0.0) { return false; }
  var a: array<f32, ${(2 * REACH + 3) ** 2}>;
  for (var j = 0; j < AIR_FILL_N + 2; j++) { for (var i = 0; i < AIR_FILL_N + 2; i++) {
    let q = clamp(p + vec2i(i, j) - AIR_FILL_REACH - 1, vec2i(0), n - 1);
    a[i + j * (AIR_FILL_N + 2)] = textureLoad(air, q, 0).r;
  } }
  var l: array<f32, ${(2 * REACH + 1) ** 2}>;
  for (var j = 0; j < AIR_FILL_N; j++) { for (var i = 0; i < AIR_FILL_N; i++) {
    let k = i + 1 + (j + 1) * (AIR_FILL_N + 2);
    let near = a[k - 1] + a[k + 1] + a[k - AIR_FILL_N - 2] + a[k + AIR_FILL_N + 2];
    l[i + j * AIR_FILL_N] = clamp(1.0 - (1.0 - 4.0 * AIR_LEAK) * a[k] - AIR_LEAK * near, 0.0, 1.0);
  } }
  let mid = AIR_FILL_REACH * (AIR_FILL_N + 1);
  let own = l[mid];
  fillL = 0.0;
  for (var j = 0; j < AIR_FILL_N; j++) { for (var i = 0; i < AIR_FILL_N; i++) {
    let k = i + j * AIR_FILL_N;
    let d = vec2f(vec2i(i, j) - AIR_FILL_REACH);
    let lk = select(l[k], 0.0, l[k] < AIR_FILL_LEAST);
    fillW[k] = select((1.0 - own) * lk * lk * exp(-0.8 * dot(d, d)), lk, k == mid);
    fillL += fillW[k] * l[k];
  } }
  return fillL > 1e-7;
}

// Field t at p with the hole filled, by the weights airFillAt left.
fn airFilled(t: texture_2d<f32>, p: vec2i) -> vec4f {
  let hi = vec2i(textureDimensions(t)) - 1;
  let own = textureLoad(t, p, 0);
  var sum = vec4f(0.0);
  var most = own;
  for (var j = 0; j < AIR_FILL_N; j++) { for (var i = 0; i < AIR_FILL_N; i++) {
    let w = fillW[i + j * AIR_FILL_N];
    if (w <= 0.0) { continue; }
    let v = textureLoad(t, clamp(p + vec2i(i, j) - AIR_FILL_REACH, vec2i(0), hi), 0);
    sum += w * v;
    most = max(most, v);
  } }
  return clamp(sum / fillL, own, most);
}
`;

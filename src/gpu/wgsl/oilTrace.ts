/*
  A trace of one liquid in the other is not an edge between them.

  The solver keeps the oil as a share of each cell, and a share between nought
  and one means one of two things that nothing in the number itself tells apart.
  Beside an edge it is the edge: oil and water do not mix, the real boundary is
  a few molecules wide, and Cahn-Hilliard spreads it over two or three cells
  because it has to. Out in the open it is a trace: a few per cent of oil the
  carry smeared off a rim, or a drop that dissolved, with no boundary near it.

  Two places have to know which, and they take these same two numbers: the
  solver's edge step (mixPhase, fluid/oil.ts), which packs an edge narrow and
  would pack a trace into specks, and the plate's light (pack.ts), which draws
  the liquids side by side at an edge and must not in a trace. An edge is a
  place where both liquids stand within a cell of here, each at more than the
  first share, wholly so from the second. An edge two or three cells wide holds
  a cell of nearly each liquid that close; a trace holds a few per cent of one,
  however wide it lies.
*/
export const OIL_TRACE = { none: 0.1, full: 0.3 } as const;

/**
 * For a compute pass with the mix bound as a texture: how much of an edge
 * stands at a texel (0 a trace or one liquid, 1 an edge), from the nine about it.
 */
export const OIL_TRACE_WGSL = /* wgsl */ `
fn oilEdgeAt(t: texture_2d<f32>, p: vec2i, own: f32) -> f32 {
  let last = vec2i(textureDimensions(t)) - 1;
  var most = own;
  var least = own;
  for (var j = -1; j <= 1; j++) {
    for (var i = -1; i <= 1; i++) {
      let c = clamp(textureLoad(t, clamp(p + vec2i(i, j), vec2i(0), last), 0).r, 0.0, 1.0);
      most = max(most, c);
      least = min(least, c);
    }
  }
  return smoothstep(${OIL_TRACE.none}, ${OIL_TRACE.full}, most) * smoothstep(${OIL_TRACE.none}, ${OIL_TRACE.full}, 1.0 - least);
}
struct TwoLiquids { oil: vec4f, water: vec4f, share: f32 }
// The trace handed to the liquid it is mixed into, dye and all; the rest left side by side.
fn sideBySide(oil: vec4f, water: vec4f, share: f32, edge: f32) -> TwoLiquids {
  let mixed = 1.0 - edge;
  if (share < 0.5) { return TwoLiquids(oil * edge, water + oil * mixed, share * edge); }
  return TwoLiquids(oil + water * mixed, water * edge, 1.0 - (1.0 - share) * edge);
}
`;

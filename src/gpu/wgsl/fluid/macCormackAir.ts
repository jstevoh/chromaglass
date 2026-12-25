/**
 * The old plate's dye carry on a step with air on the plate (Thin Gap off,
 * bubbles on): `macCormackAir`, derived from `macCormack` in carry.ts, and
 * the liquid's share of a column it and gap.ts's `airExclude` both read.
 * It is here and not in gap.ts, where it was until PLAN 38h-16w, because
 * that file had no room left for what the carry grew into; the thin gap's
 * own air carry, a different rule on flux faces, is airCarry.ts.
 */

/*
  The liquid's share of a cell's column where air stands in it, and the three
  numbers the old plate's dye carry (`macCormackAirKernel`, below) reads it
  by. It is apart from gap.ts's AIR_SHARE, which takes it, because that
  carry binds neither `dye` nor the other names `airRing` reads.

  AIR_CARRY_LEAST is the least liquid share a cell is asked for its dye per
  unit of liquid at: below it the cell is a bubble's inside at full clearing,
  what dye it still holds is what `airExclude` left a thousandth of, and a
  division by it would hand the carry a concentration made of rounding.
  AIR_CARRY_MOVED is the least change in a cell's air share that counts as
  the air having moved there this step: the air field is a half float, whose
  smallest step near one is 5e-4, so a bubble that stood still reads zero and
  one that moved at all reads past this. AIR_CARRY_REACH is how far along
  each axis the projection spreads the air's source, in cells: its divergence
  and its gradient are each a central difference, a cell either side, so the
  two together reach two.
*/
export const AIR_LIQUID = /* wgsl */ `
fn airLiquid(a: f32, clear: f32) -> f32 { return 1.0 - clear * clamp(a, 0.0, 1.0); }
const AIR_CARRY_LEAST: f32 = 1e-3;
const AIR_CARRY_MOVED: f32 = 1e-4;
const AIR_CARRY_REACH: i32 = 2;`;

/**
 * Derive `macCormackAir` from `macCormack`: the old plate's dye carry on a
 * step with air on the plate. It differs from the plain kernel in two things,
 * both about a dye field that holds a column (the dye in a cell, c times the
 * liquid's share h of it) and not a concentration.
 *
 * What was reported (PLAN 38h-16w): with Thin Gap off a bubble drifting
 * through dyed liquid made dye, +0.120% of the plate's total over the sixty
 * steps of `npm run bubbleair`'s drift against its 0.1% bar, while a bubble
 * put down and left, and one popped, kept it to 0.03%. What was measured:
 * with the air's push on the flow off the drift read -0.003%, so the dye was
 * made by the carry through the flow the air pushes and not by `airExclude`,
 * which keeps its own sum.
 *
 * 1. The carry is per unit of liquid. A liquid carries its dye as a
 *    concentration: along the flow c holds, and the column q = c h changes
 *    only as h does. The plain kernel interpolates q. Across a bubble's edge
 *    q steps from the liquid's full column to almost nothing though c is the
 *    same on both sides, and the flow there is the air's own (a source at the
 *    leading crescent, a sink at the trailing one), so an interpolated q
 *    hands the cells ahead of the bubble a blend of a full column and an
 *    empty one where the liquid that arrived was simply liquid: dye from
 *    nowhere at one crescent, not matched at the other. Here the same
 *    scheme (forward, back, half the error, the same velocity, the same
 *    departure points) is run on the liquid's share as it stood before this
 *    step's air, and the dye per unit of liquid is the ratio of the two
 *    corrected values: with one colour everywhere the ratio is that colour
 *    whatever the edge does. It is held to the range of the four departure
 *    cells' own dye per liquid (the plain kernel's limiter, on the quantity
 *    that is carried), and the cell gets it times its own share before this
 *    step's air. `airExclude`, which runs next, takes that share to this
 *    step's and puts the displaced dye in the layer's level, so the two
 *    together write c h for the air as it now stands. A cell whose departure
 *    cells are all air has no liquid to have arrived and keeps what it held.
 *    Where there is no air within the stencil every share is exactly one and
 *    the result is the plain kernel's to the bit. Flux form (the thin gap's
 *    `bodyAdvect`) would also be right, and was not taken: the old plate's
 *    looks were tuned on this carry's unsplit faces.
 *
 * 2. The Jacobian is held off where the air moved. The plain kernel thins or
 *    thickens the column by the flow's divergence (a press spreads the film
 *    under it). The air's arrival is a divergence too, put into `vel` by
 *    `project()`, and it is not a thinning: it is the liquid's share
 *    changing, which `airExclude` applies exactly. Until 38h-16w this kernel
 *    subtracted the source as it was asked for, at the cell (PLAN 38h-16f,
 *    38h-16k). But the old plate's projection is approximate: divergence and
 *    gradient are central differences round a compact Laplacian, so the
 *    divergence the flow ends with is the asked one spread over the cells up
 *    to AIR_CARRY_REACH along each axis, about a quarter to each side. The
 *    difference, plus at one cell and minus at the next, sums to nothing
 *    over a uniform column and does not across a bubble's edge, where the
 *    column steps: with the carry of (1) alone the drift read -0.060%, a
 *    steady loss of 0.0014% a step, -0.083% with the source not subtracted
 *    at all, and +0.021% (-0.007% over the drift itself) with no Jacobian
 *    anywhere. So within that reach of a cell whose air share changed this
 *    step the Jacobian is not applied: there the divergence is the
 *    projection's answer to the air. Reach 0 read -0.050%, 1 -0.011%, 2
 *    +0.011%, and the axes alone read as the full square did, as the stencil
 *    says they should. A bubble that stands still changes no air and keeps
 *    the Jacobian whole, under it and round it. What this gives up is a
 *    press's thinning in the two cells beside a moving bubble's edge for the
 *    step it moves (PLAN 38h-16ab asks for the projection's own error read
 *    from the pressure instead).
 *
 * Read with both (the old plate's drifting bubble in the bubble air check):
 * +0.010% against the plate before the bubble, where it read +0.120%, and
 * -0.018% over the sixty steps of the drift itself.
 */
export function macCormackAirKernel(src: string): string {
  const bind = '@group(0) @binding(6) var dst: texture_storage_2d<DYE_FORMAT, write>;\n@group(0) @binding(7) var lin: sampler;';
  const divLine = 'let div = ((vR - vL) + (vU - vD)) * 0.5 * S.n;';
  const clampLine = 'var o = clamp(r, mn, mx);';
  const holdLine = 'o = select(o * j, min(o * j, max(mx, o)), j > 1.0);';
  if ([bind, divLine, clampLine, holdLine].some((line) => src.split(line).length !== 2)) {
    throw new Error('macCormackAirKernel: expected macCormack anchor lines moved');
  }
  return src
    .replace(bind, `@group(0) @binding(6) var airCur: texture_2d<f32>;\n@group(0) @binding(7) var airPrev: texture_2d<f32>;\n@group(0) @binding(8) var dst: texture_storage_2d<DYE_FORMAT, write>;\n@group(0) @binding(9) var lin: sampler;
${AIR_LIQUID}
// The liquid's share of a cell before this step's air: the share the dye
// field arriving here was written against (A.b.x is Bubble Clearing).
fn liquidWas(p: vec2i) -> f32 { return airLiquid(textureLoad(airPrev, p, 0).r, A.b.x); }
// That share carried one step by the flow to cell p: the forward pass of the
// scheme, as the 'advect' kernel makes it for the dye (same velocity, same
// departure point, same clamp a texel in from the wall).
fn liquidCarried(p: vec2i) -> f32 {
  let uv = (vec2f(p) + 0.5) / S.n;
  let v = textureSampleLevel(vel, lin, uv, 0.0).xy;
  let pos = clamp(uv - v * A.a.x, vec2f(1.0 / S.n), vec2f(1.0 - 1.0 / S.n));
  return airLiquid(textureSampleLevel(airPrev, lin, pos, 0.0).r, A.b.x);
}
fn airMovedAt(p: vec2i) -> bool {
  let c = clampP(p, S.n);
  return abs(textureLoad(airCur, c, 0).r - textureLoad(airPrev, c, 0).r) > AIR_CARRY_MOVED;
}
// Whether the air's share changed this step at p or within AIR_CARRY_REACH
// cells of it along either axis: the cells whose source the projection's
// stencil spreads onto p.
fn airMovedNear(p: vec2i) -> bool {
  if (airMovedAt(p)) { return true; }
  for (var i = 1; i <= AIR_CARRY_REACH; i++) {
    if (airMovedAt(p + vec2i(i, 0)) || airMovedAt(p - vec2i(i, 0)) || airMovedAt(p + vec2i(0, i)) || airMovedAt(p - vec2i(0, i))) { return true; }
  }
  return false;
}`)
    .replace(clampLine, `let lHere = liquidWas(q);
  let lFoot = vec4f(liquidWas(vec2i(lo.x, lo.y)), liquidWas(vec2i(hi.x, lo.y)), liquidWas(vec2i(lo.x, hi.y)), liquidWas(vec2i(hi.x, hi.y)));
  // The back pass for the liquid's share, as 'advect' makes phi0b from phi1:
  // the carried share read where this cell's liquid is going.
  let ahead = clamp(uv + v * A.a.x, vec2f(1.0 / S.n), vec2f(1.0 - 1.0 / S.n)) * S.n - 0.5;
  let af = floor(ahead);
  let at = ahead - af;
  let alo = vec2i(clamp(af, vec2f(0.0), hiN));
  let ahi = vec2i(clamp(af + 1.0, vec2f(0.0), hiN));
  let l1 = liquidCarried(q);
  let l0b = mix(mix(liquidCarried(vec2i(alo.x, alo.y)), liquidCarried(vec2i(ahi.x, alo.y)), at.x),
                mix(liquidCarried(vec2i(alo.x, ahi.y)), liquidCarried(vec2i(ahi.x, ahi.y)), at.x), at.y);
  let lr = l1 + 0.5 * (lHere - l0b);
  var foot = array<vec4f, 4>(a, b, c, d);
  var cmn = vec4f(3.0e38);
  var cmx = vec4f(-3.0e38);
  var wet = false;
  for (var i = 0; i < 4; i++) {
    if (lFoot[i] > AIR_CARRY_LEAST) {
      let ci = foot[i] / lFoot[i];
      cmn = min(cmn, ci);
      cmx = max(cmx, ci);
      wet = true;
    }
  }
  var o = textureLoad(phi0, q, 0);
  var top = mx;
  if (wet) {
    // Dye per unit of liquid: the corrected column over the corrected share,
    // the first-order pair where the corrected share has run out, the middle
    // of the departure cells' range where that has too.
    let first = textureSampleLevel(phi1, lin, uv, 0.0);
    let per = select(select(0.5 * (cmn + cmx), first / l1, l1 > AIR_CARRY_LEAST), r / lr, lr > AIR_CARRY_LEAST);
    o = lHere * clamp(per, cmn, cmx);
    top = lHere * cmx;
  }`)
    .replace(holdLine, 'o = select(o * j, min(o * j, max(top, o)), j > 1.0);')
    .replace(divLine, 'let div = select(((vR - vL) + (vU - vD)) * 0.5 * S.n, 0.0, airMovedNear(q));');
}

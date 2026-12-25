/**
 * A bubble's outline drawn from the bubble itself, at the screen's own
 * resolution (PLAN 38h-15), kept beside `plate.ts` and built into it after
 * `TRANSMIT_WGSL` (it falls back to `camBubble` there).
 *
 * ── What was reported ──
 *
 * The owner, 2026-11-11: "the bubbles still look shitty and pixelated. They
 * look like a old computer drew them." Rendered in the lab (a row of bubbles
 * from 1.2 to 10 cells on a 256 grid, at 800 px), every bubble's outline on
 * the plate was a polygon: a small one an octagon, a big one a circle made
 * of short flat facets, one facet per texel of the air field, five to eleven
 * screen pixels each at the app's sizes. The window inside each was round.
 *
 * ── Why ──
 *
 * The projector's bubble was as opaque as the air field's coverage there,
 * `smoothstep(0.02, 0.28, coverage)`, and the coverage is the bubble stamped
 * into the solver's grid (`wgsl/air.ts`), point-sampled at texel centres,
 * read back through bilinear filtering. A contour of a bilinear field is a
 * chain of hyperbolic pieces, one per texel: on a disc a few texels across,
 * a polygon with its corners on the grid. The closeup hid it better, fitting
 * a centre and a radius to sixteen gathered texels (`camBubble`), but its
 * radius came from the field's packed size, sixteen steps on a log scale 28%
 * apart, and the fit's fallback was a staircase on a bubble a texel or two
 * across.
 *
 * Nothing about the bubble is coarse except that copy of it. Each bubble is
 * a disc the CPU moves (`lib/bubbles.ts`), with an exact centre, radius,
 * opacity and rim (its fingers), and the solver needs the grid's copy only to
 * push the liquid out of its way. So the field now says *which* bubble a
 * texel belongs to (its index in the list, `wgsl/air.ts`), the list as it was
 * stamped is handed to the plate (`WebGPUAir.geo`), and the plate draws the
 * outline from the disc: an edge one screen pixel wide wherever it lands,
 * at any zoom, and the radius the bubble really has.
 *
 * ── Why the index and not the list ──
 *
 * The plate drew bubbles from a list once, forty uniforms and a metaball
 * loop per pixel, and that loop was why there was a cap of forty. Reading
 * the index from the field costs one gather and, near a bubble, one to four
 * reads of the list: the four texels round the point each name a bubble (or
 * none), and the one the point is most inside is the one drawn, so two
 * bubbles side by side each keep their own rim. Texels just past a rim carry
 * the index too (a skirt three texels wide, coverage 0, so the solver never
 * sees it), or a pixel half a texel outside a bubble would find no bubble to
 * be outside of, and the edge would be cut back to the field's.
 *
 * Where the field holds air no list put there (the boiling's steam pockets,
 * `AIR_BOIL_WGSL`), the bubble is drawn from the field as it was.
 */
import { AIR_RIM_WGSL } from './air';

/** Number of vec4f words per bubble in the touching-neighbour tail of `airGeo` (two 10-bit indices packed per float, 16 slots per bubble). */
export const AIR_GEO_NBR_VEC4S = 2;
/** Every vec4f the list holds for one bubble: its disc, its rim, its touching neighbours and its stretch. */
export const AIR_GEO_VEC4S = 3 + AIR_GEO_NBR_VEC4S;

export const BUBBLE_SHAPE_WGSL = /* wgsl */ `
${AIR_RIM_WGSL}
const AIR_GEO_NBR_VEC4S: u32 = ${AIR_GEO_NBR_VEC4S}u;
const AIR_NBR_SLOTS: i32 = ${AIR_GEO_NBR_VEC4S * 8};
/**
 * The bubbles as the air field was last stamped from them (WebGPUAir.geo):
 * first 2 * cap interleaved disc and rim pairs (kept in front so plateSurface.ts
 * reads them unchanged), then AIR_GEO_NBR_VEC4S * cap touching-neighbour words
 * (each float packs two 10-bit slots lo + hi * 1024; 0 marks end, 1..512 maps
 * to bubble index v - 1; max 524,800 stays exact in float32 with no subnormals),
 * then cap stretches, one vec4f each (stretchAt, wgsl/air.ts).
 */
@group(0) @binding(20) var<storage, read> airGeo: array<vec4f>;

/** A bubble at a point: where its centre is taken to be, its radius, its film, its number, and how opaque this pixel of it is. */
struct AirHere {
  geo: vec3f,
  /** Its true centre and its rim's radius at this angle (plate uv); rim 0 for air no list laid. */
  centre: vec2f,
  rim: f32,
  film: f32,
  id: f32,
  opac: f32,
};

/*
  Which of the list a texel's index names (wgsl/air.ts, AIR_LOOK): -1 for
  none or for air no list laid.
*/
fn airIndex(v: f32) -> i32 {
  let k = i32(floor(v + 0.5));
  if (k >= AIR_LOOK_IN && k < AIR_LOOK_IN + AIR_LOOK_SPAN) { return k - AIR_LOOK_IN; }
  if (k >= AIR_LOOK_SKIRT && k < AIR_LOOK_SKIRT + AIR_LOOK_SPAN) { return k - AIR_LOOK_SKIRT; }
  return -1;
}

/*
  Where a ray from bubble i's centre in unit direction uRay (pixel at
  distance r) meets the shared wall with touching neighbour j, returning
  min(edge, hit). Two pressed pockets share one film obeying Laplace's law
  (PLAN 38g-2): curvature 1/R_small - 1/R_big, straight between equals, and
  bulging into the larger pocket. sag and the arc-circle roots are written
  in rationalized form so float32 does not cancel when R and Q are close.
*/
fn airWallEdge(edge: f32, r: f32, uRay: vec2f, ci: vec2f, R: f32, j: i32) -> f32 {
  let dj = airGeo[2 * j];
  let Q = dj.z;
  if (Q <= 0.0 || dj.w <= 0.0) { return edge; }
  let toJ = dj.xy - ci;
  let D = length(toJ);
  let diff = abs(R - Q);
  if (D <= diff || D >= R + Q) { return edge; }
  let eu = dot(uRay, toJ / D);
  let t = (D * D + R * R - Q * Q) / (2.0 * D);
  if (diff <= 1e-4 * max(R, Q)) {
    if (eu > 1e-6) { return min(edge, t / eu); }
    return edge;
  }
  let rho = R * Q / diff;
  let h2 = max(0.0, R * R - t * t);
  let sag = h2 / (rho + sqrt(max(0.0, rho * rho - h2)));
  if (R < Q) {
    let xApex = t + sag;
    let k = xApex - rho;
    // Small pocket pushed past the wall: its centre sits outside its own side of the arc.
    if (k <= -rho) {
      let m0 = rho * rho * eu * eu + xApex * (2.0 * rho - xApex) * (1.0 - eu * eu);
      if (eu < 0.0 && m0 > 0.0) {
        let sRoot = sqrt(m0);
        let s1 = k * eu - sRoot;
        let s2 = k * eu + sRoot;
        if (r < s1) { return min(edge, 2.0 * r - s1); }
        return min(edge, s2);
      }
      return min(edge, k + rho);
    }
    let m = max(0.0, rho * rho * eu * eu + xApex * (2.0 * rho - xApex) * (1.0 - eu * eu));
    let sRoot = sqrt(m);
    let ke = k * eu;
    let hit = select(ke + sRoot, (xApex * (2.0 * rho - xApex)) / max(sRoot - ke, 1e-12), ke < 0.0);
    return min(edge, hit);
  }
  if (eu <= 0.0) { return edge; }
  let xApex = t - sag;
  if (xApex <= 0.0) { return min(edge, xApex); }
  let k = xApex + rho;
  let m = rho * rho * eu * eu - xApex * (2.0 * rho + xApex) * (1.0 - eu * eu);
  if (m > 0.0) {
    let hit = (xApex * (2.0 * rho + xApex)) / max(k * eu + sqrt(m), 1e-12);
    return min(edge, hit);
  }
  return edge;
}

/*
  ONE CALL SITE EACH, BY LOOPS (PLAN 38g-2s). A shader compiler pastes a
  function's body in at every place that calls it, and the places multiply
  down the chain. The shared walls landed as a chain of short, unrolled calls:
  the wall solve twice in a packed word, the word eight times in a disc, the
  disc three times in airHere, and airHere at five places in the plate. That
  is 240 copies of the wall solve, for a plate that may hold no bubble at all.
  SwiftShader (the cloud's software GPU) compiled every copy, and was as slow
  to draw it with no bubble on the plate: the closeup's first picture went
  from 6.2 s to 75.7 s and each 384 px draw after it from 1.3 s to 11 s, and
  the still-closeup check ran out its eight minutes without a line. Written as
  loops with one airWallEdge in airDiscN and one airDiscN in airHere, there is
  one copy a call of airHere, and a pocket that touches nothing goes round the
  inner loop no times: 6.3 s and 1.3 to 1.6 s, and the picture is the same to
  the byte (ten pictures of pressed pockets, up to fourteen round one). So do
  not unroll these again to save a branch: the copies cost more than the loop.
*/
/*
  The neighbour in a touching list's slot (two to a word, four words to a
  vec4f), or -1 past the list's end.
*/
fn airNbr(words: vec4f, slot: i32) -> i32 {
  let v = u32(words[(slot >> 1u) & 3]);
  return i32(select(v & 1023u, v >> 10u, (slot & 1) == 1)) - 1;
}

struct AirDiscN {
  d: vec4f,
  nbr0: vec4f,
};

fn airDiscN(fuv: vec2f, i: i32, cap: i32) -> AirDiscN {
  let d = airGeo[2 * i];
  let off = fuv - d.xy;
  let r = length(off);
  let uRay = select(vec2f(1.0, 0.0), off / r, r > 1e-6);
  // Its rim, stretched as the stamp stretched it; both words here are y-down, so the axis needs no turning.
  var edge = rimAt(atan2(-off.y, off.x), airGeo[2 * i + 1]) * d.z
    * stretchAt(uRay, airGeo[cap * (2 + i32(AIR_GEO_NBR_VEC4S)) + i].xy);
  let nbrBase = cap * 2 + i * i32(AIR_GEO_NBR_VEC4S);
  let nbr0 = airGeo[nbrBase];
  let slots = select(0, AIR_NBR_SLOTS, nbr0.x != 0.0 && d.z > 0.0 && d.w > 0.0);
  var words = nbr0;
  for (var slot = 0; slot < slots; slot++) {
    // The second vec4f is read only when the first is full (nine or more touching neighbours).
    if (slot == 8) { words = airGeo[nbrBase + 1]; }
    let j = airNbr(words, slot);
    if (j < 0) { break; }
    if (j < cap) { edge = airWallEdge(edge, r, uRay, d.xy, d.z, j); }
  }
  var res: AirDiscN;
  res.d = vec4f(off / max(edge, 1e-6), d.z, edge - r);
  res.nbr0 = nbr0;
  return res;
}

/*
  The bubble here and how far inside its rim (or shared wall) the point is,
  in plate uv (negative outside). The point in its bubble is in units of the
  rim at its angle, as the field's position is (wgsl/air.ts), and the angle
  is read in clip space's y-up, as the stamp reads it.
*/
fn airDisc(fuv: vec2f, i: i32) -> vec4f {
  let cap = i32(arrayLength(&airGeo) / (3u + AIR_GEO_NBR_VEC4S));
  return airDiscN(fuv, i, cap).d;
}

/*
  looks: the field's fourth channel gathered round the point; airC its
  filtered sample, whose coverage and position are the field's own word for
  air the list did not lay; spx a screen pixel in plate uv.
*/
fn airHere(fuv: vec2f, looks: vec4f, airC: vec4f, spx: f32, dropCam: f32) -> AirHere {
  var o: AirHere;
  // No bubble and no steam round this point: most of the plate, at a gather's cost.
  if (max(max(looks.x, looks.y), max(looks.z, looks.w)) < 0.5) { return o; }
  var best = -1;
  var bestIn = -1e9;
  var bestD = vec4f(0.0);
  var bestNbr0 = vec4f(0.0);
  var seen = vec4i(-1);
  let cap = i32(arrayLength(&airGeo) / (3u + AIR_GEO_NBR_VEC4S));
  // The four field texels' own bubbles first, then (c from 4) the touching
  // neighbours of the one the point is nearest inside. By a wall the four
  // texels can all name the neighbour (the field's max blend keeps the higher
  // index, whose wall cuts it back to negative here). Because a shared wall
  // separates the two pockets cleanly, a positive bestIn after the texels
  // already names the owner, and the neighbours are not tried.
  var words = vec4f(0.0);
  var nbrBase = 0;
  for (var c = 0; c < 4 + AIR_NBR_SLOTS; c++) {
    var i = -1;
    if (c < 4) {
      i = airIndex(looks[c]);
    } else {
      if (c == 4) {
        if (best < 0 || bestIn > 0.0) { break; }
        words = bestNbr0;
        nbrBase = cap * 2 + best * i32(AIR_GEO_NBR_VEC4S);
      }
      if (c == 12) { words = airGeo[nbrBase + 1]; }
      i = airNbr(words, c - 4);
      if (i < 0) { break; }
    }
    if (i < 0 || i >= cap || any(vec4i(i) == seen)) { continue; }
    if (c < 4) { seen[c] = i; }
    let dn = airDiscN(fuv, i, cap);
    if (dn.d.w > bestIn) { best = i; bestIn = dn.d.w; bestD = dn.d; bestNbr0 = dn.nbr0; }
  }
  if (best >= 0) {
    let d = airGeo[2 * best];
    let rim = airGeo[2 * best + 1];
    o.geo = vec3f(fuv - bestD.xy * bestD.z, bestD.z);
    o.centre = d.xy;
    o.rim = bestIn + length(fuv - o.centre);
    o.film = clamp(rim.w, 0.0, 1.0);
    o.id = (floor(fract(rim.z / 6.2831853) * 7.99) + 0.5) / 8.0;
    // An edge one screen pixel wide, on the rim, in both views. d.w is the
    // pocket's share of its column (bubbles.ts voidShare), which the solver
    // takes the liquid by; a ball filling a third of its column is still a
    // whole ball to look through, so any share draws it whole.
    o.opac = select(0.0, 1.0, d.w > 0.0) * clamp(0.5 + bestIn / spx, 0.0, 1.0);
    return o;
  }
  // Air the list did not lay: drawn from the field, as every bubble was.
  let look = max(max(looks.x, looks.y), max(looks.z, looks.w));
  let aC = airC.r;
  let p0 = clamp((airC.gb / max(aC, 1e-3) - vec2f(0.5)) * 2.0, vec2f(-1.0), vec2f(1.0));
  o.geo = vec3f(fuv - p0 * AIR_BOIL_R, AIR_BOIL_R);
  if (dropCam > 0.001) { o.geo = mix(o.geo, camBubble(fuv, p0, AIR_BOIL_R), dropCam); }
  o.film = AIR_BOIL_FILM;
  o.id = (floor(look) - f32(AIR_LOOK_BOIL) + 0.5) / 8.0;
  let pr = length((fuv - o.geo.xy) / o.geo.z);
  o.opac = select(0.0, mix(smoothstep(0.02, 0.28, aC), clamp(0.5 + (1.0 - pr) * o.geo.z / spx, 0.0, 1.0), dropCam), aC > 0.02);
  return o;
}

/*
  The liquid at uv for the camera's wall, with the grid's hole kept inside
  the bubble. The solver takes the dye out where the field says air, on its
  grid, and a grid's hole has a grid's edge: a ramp a texel and a half inside
  the rim and, through the plate's bicubic reads, a texel or two outside it.
  The camera sees the liquid round a bubble through its wall (closeupDepth.ts),
  at the point the wall's lens lands on, and where that landed in the ramp
  outside the rim it read thinned dye with the grid's stair-stepped edge. The
  liquid at a meniscus is the liquid round it, so a read that lands in the
  ramp past the rim is taken radially out to where the grid's hole ends
  (AIR_HOLE texels past the rim).

  Inside the rim the field's own hole is read, as it was: a ray the wall bends
  outward by less than a small ball's radius lands there, and what it finds
  under a ball is the liquid the 2D solver took out of its footprint, which
  airColumn puts back only in part (npm run airlens holds the camera's
  through-the-wall light to the liquid round it). A sharp hole there is the
  rest of 38h-16, with that line re-derived for a ray traced through a ball.
  Air no list laid (rim 0) reads the field's hole as it is.
*/
const AIR_HOLE: f32 = 2.0;
fn airLiquid(uv: vec2f, h: AirHere) -> vec4f {
  let off = uv - h.centre;
  let r = length(off);
  let reach = h.rim + AIR_HOLE / f32(textureDimensions(air0).x);
  let at = select(uv, h.centre + off / max(r, 1e-6) * reach, h.rim > 0.0 && r >= h.rim && r < reach);
  return decodeFluid(layer0, at, 0.0, false);
}

/*
  The column of liquid the plate decodes at a point inside a bubble's rim
  (PLAN 38h-16): where to read the liquid (xy) and what share of the gap it
  fills there (z), 1 and the point itself everywhere else.

  What was reported (the owner, 2026-12-06, watching the jitter run's
  takes): "the bubbles are still pixelated around the edges." Cropped from
  those takes, Oil & Water's big bubbles had a round outer rim (38h-15
  draws it from the disc) and inside it a band with a ragged, faceted inner
  edge and a bright line along it: the solver grid's hole, a polygon with a
  corner every texel, a dozen screen pixels each at the app's sizes.

  Why it showed: the plate decodes the dye at each pixel from the grid, and
  the solver takes the liquid out from under a bubble on that grid, so the
  hole has the grid's edge, and on a moving bubble it lags the disc by a
  cell or two, leaving a crescent of liquid inside the rim. The bubble is
  then laid over that picture at its strength, 0.35 to 0.9 (0.51 on Oil &
  Water), so half of every bubble pixel was the grid's hole, its facets and
  the relief the slope read off them.

  What is really there. A bubble between two glasses is a pancake of air
  whose edge is a meniscus: a half-round of radius ρ, half the gap, the
  liquid wetting both glasses (dropBand, view.ts, gives where across it a
  point is, 0 at its inner edge, 1 at the rim; a ball narrower than the gap
  is all meniscus, its half-round its own radius). Looking straight down
  through a pancake, the light crosses air for 2ρ·√(1 − t²) of the gap's
  2ρ and liquid for the rest. So the liquid's share of the column is
  1 − √(1 − t²): none over the flat window, where the glasses hold only
  air, rising to the whole gap at the rim. Beer and
  Lambert make the dye's absorbance go as the path, and every decode scales
  its amount by gapScale, so the share
  goes there, and the plate draws the meniscus's own thin wedge of dye with
  no grid in it at all.

  The liquid in that wedge is the liquid round the bubble, read radially
  out to where the grid's hole ends (COLUMN_HOLE texels past the rim), as
  the camera's airLiquid does. Only inside the rim: taking the reads outside it
  radially out too drew streaks between two bubbles a few cells apart
  (38h-16's tried list), and outside the rim the liquid really is the
  whole gap. The rim itself stays the one-pixel edge airHere draws.

  A ball narrower than the gap (38h-16b, shipped for the projector
  2026-12-22 after the owner's report that small bubbles "white/black out"
  what is under them). It rides up against the top glass with liquid under
  it, 1 − (R/ρ)·√(1 − t²) of the column at its middle. The solver now takes
  only the ball's share of its column out (voidShare, bubbles.ts: 2R/3ρ for
  a ball), so the dye under and over it is still in the grid, and the
  projector's bubble reads that column at the pixel itself, stood back up
  to one gap, as the liquid bubbleLight's share sits in (bubblesDrops.ts).
  The pin-point at a small bubble's centre is dimmed by what that liquid
  absorbs, as a real one is. The camera's airColumn still puts the liquid
  above and below back its own way.

  The camera's bubble (dropCam) reads its own wall (airLiquid, airColumn)
  and keeps the field's hole inside the rim for now, its npm run airlens
  line still to be re-derived from a traced ray (38h-16's rest).
*/
/*
  Where a pixel outside the rim, on the grid's hole, reads the liquid (PLAN
  38h-19g). What was reported: the owner's Metal film of 2026-12-11 (Oil &
  Water, a straw pocket blown into an oil drop's side) had dark radial
  streaks round the pocket, out to about a third of its radius, and a jagged
  dark blob on one side. Until this, every pixel between the rim and
  COLUMN_HOLE texels past it read the same point, the one at rim + hole on
  its own ray: across those three texels the colour was constant along each
  ray, so whatever varied round that ring was drawn as spokes. On a plain
  pool nothing varies there and nothing showed. Beside an oil body the ring
  crosses the oil's edge, the dark line where the oil lens bends the lamp's
  light away, and the jagged grid-scale wander of that edge was smeared
  into wedges a hole deep. In the lab (a pocket of 6 cells pressed into an
  oil body of 10 on Oil & Water's plate) the oil's dark edge ran into the rim
  as a straight radial cut instead of curving round it.

  What is really there: the liquid, whole up to the meniscus; the grid has
  only its hole. Its best stand-in is the liquid just past the hole, laid in
  without collapsing the band onto one ring. The band cannot be widened to
  make room (tried: pressing the band out to two holes read the band beyond
  it evenly, but the air field names a bubble only about a hole past its
  rim, so the read stopped on the field's square skirt and drew square
  steps in the oil's edge). So the band is the liquid past it mirrored in
  the hole's edge: a pixel d inside that edge reads d outside it. At the
  edge it reads itself (no seam), at the rim two holes out (past the hole,
  so the halo stays gone), and each radius reads its own radius, so a line
  that crosses the band keeps crossing it, bent at the edge, instead of
  turning into a spoke.
*/
fn pastHole(r: f32, rim: f32, hole: f32) -> f32 {
  return rim + hole + clamp(rim + hole - r, 0.0, hole);
}

/*
  How far past the rim, in texels, the wedge reads the liquid round it: a
  texel more than the camera's AIR_HOLE. The hole's ramp runs a texel or
  two outside the rim through the bicubic read, and in the lab (a bubble
  of 8 cells on Oil & Water's plate) the brightness round a circle inside
  the rim still varied by 11 to 14 levels read 2 texels out, 8 to 10 read
  3 out, the rest the dye's own slope across the bubble.
*/
const COLUMN_HOLE: f32 = 3.0;
fn bubbleColumn(fuv: vec2f, spx: f32, dropCam: f32) -> vec3f {
  let none = vec3f(fuv, 1.0);
  if (U.bubbleStrength <= 0.001) { return none; }
  let h = airHere(fuv, textureGather(3, air0, samp, fuv), textureSampleLevel(air0, samp, fuv, 0.0), spx, 0.0);
  if (h.rim <= 0.0) { return none; }
  let off = fuv - h.centre;
  let r = length(off);
  let hole = COLUMN_HOLE / f32(textureDimensions(air0).x);
  let reach = h.rim + hole;
  if (r >= reach) { return none; }
  let at = h.centre + off / max(r, 1e-6) * pastHole(r, h.rim, hole);
  /*
    Outside the rim, across the hole's ramp (PLAN 38h-18, 38h-9): the liquid
    there is the liquid, whole up to the meniscus, and what the grid has is
    its hole's edge, thinned dye a texel or two past the rim with a facet per
    texel. In the lab with the bubble drawn off, that ramp was a pale glowing
    ring round a polygon; on the lamp ground in the closeup it read 119
    against the liquid's 105 just past an 18-cell bubble's contact (measured
    2026-11-01). So it is read radially out past the hole in both views
    (projector and closeup alike), at full depth, as the relief is
    (bubbleRelief), and like the relief not where that point lies by another
    bubble, eased back over a texel past the other's reach so no line runs
    between the two.
  */
  if (r >= h.rim) {
    let o = airHere(at, textureGather(3, air0, samp, at), textureSampleLevel(air0, samp, at, 0.0), spx, 0.0);
    if (o.rim <= 0.0 || distance(o.centre, h.centre) <= 1e-6) { return vec3f(at, 1.0); }
    let keep = clamp((distance(at, o.centre) - o.rim - hole) * f32(textureDimensions(air0).x), 0.0, 1.0);
    return vec3f(mix(fuv, at, keep), 1.0);
  }
  // Inside the rim, the closeup camera keeps the field's hole until airlens
  // is re-derived for a traced ray through a ball (38h-16's rest, 38h-18e).
  if (dropCam >= 0.999) { return none; }
  /*
    Inside the rim the projector no longer reads this decode (38h-18: its
    bubble is the meniscus traced, wgsl/bubbleOptics.ts); only the closeup's
    camera mixes it in, and the camera still shapes its bubble's wall from
    the drops' half gap (closeupDepth.ts), so the share here keeps that wall
    until both move to the real gap together (PLAN 38h-18e). Moved alone, the
    camera's 2.5-cell bubble read 1.07 of the liquid through its wall where
    it reads 1.0 (npm run airlens).
  */
  let inAt = h.centre + off / max(r, 1e-6) * reach;
  let R = h.geo.z;
  let rho = camBubbleHalfGap(fuv);
  let tB = dropBand(min(1.0, length((fuv - h.geo.xy) / max(R, 1e-6))), R, rho);
  let share = clamp(1.0 - sqrt(max(0.0, 1.0 - tB * tB)), 0.0, 1.0);
  return vec3f(inAt, share);
}

/*
  Where the plate reads the liquid's relief by a bubble (PLAN 38h-16b): the
  point to read the derive pass's slopes at (xy), and how much of that relief
  to keep (z), the point itself and 1 everywhere else.

  What was reported: on the Air's film of 38h-16 (PR 1285, Oil & Water),
  the meniscus ring of every bubble kept a ripple, its outer edge toothed
  like a bottle cap, and a dark halo ran round it just outside the rim with
  the same teeth. Laid in the lab on an oil body (a bubble of 8 cells
  drifting through the amber oil on Oil & Water's plate), the teeth came one
  to a texel of the grid, and on the plain water plate line 4 reads they
  hardly showed: the oil's index (1.47 against the water's 1.33) makes its
  optical path's step at the hole four times the water's dye alone.

  Why: the relief is the liquid's own surface, read from the derive pass's
  slopes (near0: the dye's slope for the normal, the optical path's
  gradient for the light a slope bends out of the lens, pupilLight). Those
  are worked out on the solver's grid, which takes the liquid out from
  under a bubble cell by cell, so at every bubble they hold the hole's
  edge: a slope a texel and a half inside the rim and, through the bicubic
  read, a texel or two outside it, a facet per texel. 38h-16 took the
  hole out of the colour inside the rim, but the relief still read it, so
  the hole's facets came back as light and shade: the toothed ring, and
  the dark halo where the hole's slope bent the lamp's light out of the
  lens.

  What is really there: the liquid round the bubble, whole up to the rim,
  then the meniscus, whose bend of the light the plate already draws from
  the disc (meniscusBend, darkLight, the rim airHere draws a pixel wide).
  So inside the rim, and across the hole's ramp outside it, the liquid's
  relief is the liquid's past the hole: read radially out to RELIEF_HOLE
  texels past the rim, as the colour's column reads (COLUMN_HOLE). The
  meniscus's own bend is not lost: it is the bubble's, drawn once.

  Two bubbles closer than the reach: the read radially out from one lands
  in the other's hole (38h-17's radial streaks, the colour's tried list),
  so where it does the relief is taken flat (z 0), eased back over a
  texel past the other's reach. Between two bubbles a
  couple of cells apart the liquid is a bridge whose surface is the two
  menisci, which each bubble draws; the grid's slopes there are the holes.

  A cost of one more gather and up to four reads of the list per pixel,
  and only within a few cells of a bubble (airHere returns at once where
  the field names none).
*/
const RELIEF_HOLE: f32 = 3.0;
fn bubbleRelief(fuv: vec2f, spx: f32, dropCam: f32) -> vec3f {
  let none = vec3f(fuv, 1.0);
  if (U.bubbleStrength <= 0.001) { return none; }
  let h = airHere(fuv, textureGather(3, air0, samp, fuv), textureSampleLevel(air0, samp, fuv, 0.0), spx, 0.0);
  if (h.rim <= 0.0) { return none; }
  let off = fuv - h.centre;
  let r = length(off);
  let hole = RELIEF_HOLE / f32(textureDimensions(air0).x);
  if (r >= h.rim + hole) { return none; }
  // Inside the rim, the closeup camera keeps the field's read as bubbleColumn does (38h-9, 38h-18e).
  if (dropCam >= 0.999 && r < h.rim) { return none; }
  let at = h.centre + off / max(r, 1e-6) * select(h.rim + hole, pastHole(r, h.rim, hole), r >= h.rim);
  // The point read lies by another bubble: no relief from the grid there, eased over a texel so no hard line runs between the two.
  let o = airHere(at, textureGather(3, air0, samp, at), textureSampleLevel(air0, samp, at, 0.0), spx, 0.0);
  if (o.rim <= 0.0 || distance(o.centre, h.centre) <= 1e-6) { return vec3f(at, 1.0); }
  return vec3f(at, clamp((distance(at, o.centre) - o.rim - hole) * f32(textureDimensions(air0).x), 0.0, 1.0));
}
`;

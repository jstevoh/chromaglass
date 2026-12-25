/**
 * The oil (the mix field) and Oil Bodies: a hand's carry, what lands in a body
 * and how it partitions, the cap at full, Marangoni, and the oil's update and
 * smoothing. Its capillary force and the rim are in `capillary.ts`.
 *
 * Kernels moved here from `wgsl/fluid.ts` as they were (PLAN 19ai-6); that file's
 * header says what the WGSL port changes everywhere, and `KERNELS` there is still
 * the one table every pass is asked for by name.
 */

import { OPEN_RIM } from '../../../lib/turntable';
import { HEAD, W } from './shared';
import { MIX_PHASE_EPS, MIX_PHASE_FLOW, MIX_PHASE_MAX_CFL } from '../../fluid/phase';

/*
  The open rim for the mix's own evolution (PLAN 18g-7): which side of it a
  cell is on, on a thin gap. The rim is open to flow: what the liquid
  carries over it goes, as the colour does (18g). But the oil's
  Cahn–Hilliard relaxation is not a flow, it is the oil's own diffusion down
  its chemical potential, and it read its neighbours past the rim as if the
  rim were not there: a body against the rim relaxed its edge into the
  cells past it, and they, with no body of their own, took it. In the lab a
  lens of radius 0.06 laid against the rim at a hundredth of the looks'
  tension (\`npm run oillift\`, held by a 6° tilt) lost 6% of its oil over
  54 s, almost all of it while spread along the rim; with the plate level
  it lost 1.4%. The dye's diffusion has had the zero-flux condition at the
  rim since 18g (dyeDisperse): mixMu and mixUpdate take the same, a
  neighbour across the rim read as the cell itself, so neither ∇c nor ∇μ
  has a face there and nothing crosses by relaxation. ∇c·n = 0 is
  Cahn–Hilliard's own natural condition at a wall, and it sets the edge
  meeting the rim square, the 90° that 18g-8 says the rim has no better
  number for yet.

  The rim is every cell the pressure solve holds at the reservoir's
  pressure, which is pastOpenRim's (shared.ts): the circle's own cells and
  the grid's outermost row and column, where the circle runs off the grid
  at the middle of each side (16 cells of column 0 at 128²). This took the
  circle alone until 19ak-63 d, so at the middle of each side the solve held
  p = 0 in cells the mixing and the capillary faces still counted as dish:
  a lens laid there met a strip at no pressure that nothing on the rim's
  side answered. Taking the strip too cut what a lens at the grid's edge
  had lost past the rim after 180 steps at 128² from 11.1 cells' worth of
  oil to 9.3 (12.1 on main before 38e-2d); the rest was the hold's own
  reading (rimRing, capillary.ts).
*/
export const RIM_SIDE = /* wgsl */ `
fn rimSide(p: vec2i, n: f32) -> bool {
  let m = i32(n);
  return S.thinGap > 0.5 && (length((vec2f(p) + 0.5) / n - vec2f(0.5)) >= ${OPEN_RIM.toFixed(2)} || p.x <= 0 || p.y <= 0 || p.x >= m - 1 || p.y >= m - 1);
}`;

export const OIL_KERNELS: Record<string, string> = {
  /*
    Oil Bodies: the oil dragged by a hand, as the dye is (carryMix, and
    carryDye in the app). The dye's carry is a take and a put, on the CPU,
    through the deltas; the oil lives only here, so its carry is here, the
    same geometry as a gather: each cell keeps what the hand did not take
    from it and receives what was taken a hop behind it. Run as the gesture
    happens, before the frame's deltas fold in, so the colour the same drag
    carries lands in oil that has already arrived (bodyLand) and stays the
    oil's. Without it a finger drew a body's colour out across the water and
    left the oil where it was, colourless.

    A.a = (x, y, radius, take), A.b.xy = the hop, all in plate units.

    A.b.w = 1 is the Press's carry instead (PLAN 15d, pressMix): A.b.z is
    the outer edge of the ring squeezeOut lands the dye on (R to 1.7R), and
    A.b.x, when above zero, the share a ring cell receives, counted on the
    CPU as the colour's is (a small palm's ring, a puff's, does not tile:
    the formula's 1 / K lost 3.3% of the oil it moved, PLAN 15c). The
    Press moved the colour and left the oil, so with Oil Bodies a press drew
    a body's colour out into the water and the body stayed where it was,
    colourless: the Finger's fault before this kernel, on the other tool.

    The oil and the dye go the same way, cell for cell. The dye's take is
    flat across the palm (the same share of every cell), so the oil's is
    too, not the Finger's cone: a cone took a third of the dye's share
    averaged over the palm, and two thirds of the colour a press moved still
    left without its oil. And both are laid on the ring R to 1.7R area for
    area: a point s from the middle lands at sqrt(R^2 + s^2 K),
    K = (O^2 - R^2) / R^2, which carries the disc onto the ring with a
    constant stretch of K, so every ring cell receives 1 / K of the cell it
    maps back to. The dye's half (pressDye, src/lib/pressRing.ts) is the same
    map on the CPU; it used to spread what it took evenly round the whole
    ring, so a palm half over a body put half the body's colour in the water
    on the far side while the oil went out on its own. A first cut here that
    hopped each point straight out by 0.7R landed a fifth of the oil back
    under the palm, where no dye goes.

    Only what has somewhere to go is taken. The app's palm is big (a
    quarter of the plate across, R = 45 cells of 192), so from most places a
    person presses, part of its ring is off the plate, and a gather cannot
    receive at a cell that is not there: the oil taken for it was lost, 5%
    of what a press moved at (0.3, 0.4), 27% at (0.15, 0.5). So a cell whose
    landing point is off the plate keeps its oil (and its colour, in
    pressDye), which the receiving side sees the same way because it asks
    the same took() of the cell it gathers from.
  */
  mixCarry: `${HEAD}
@group(0) @binding(2) var src: texture_2d<f32>;
@group(0) @binding(3) var dst: texture_storage_2d<rgba32float, write>;
// The Press's K: the ring's area over the palm's.
fn stretch() -> f32 { return (A.b.z * A.b.z - A.a.z * A.a.z) / (A.a.z * A.a.z); }
fn took(uv: vec2f) -> f32 {
  let rel = uv - A.a.xy;
  let d = length(rel);
  if (A.b.w < 0.5) { return A.a.w * max(0.0, 1.0 - d / A.a.z); }
  if (d >= A.a.z) { return 0.0; }
  let to = A.a.xy + rel * sqrt(A.a.z * A.a.z + d * d * stretch()) / max(d, 1e-6);
  if (any(to < vec2f(0.0)) || any(to >= vec2f(1.0))) { return 0.0; }
  return A.a.w;
}
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (!inGrid(id)) { return; }
  let p = vec2i(id.xy);
  let uv = uvOf(id);
  let m = textureLoad(src, p, 0);
  var back = uv - A.b.xy;
  var keep = 1.0;
  if (A.b.w > 0.5) {
    // Only the ring receives, from the point of the palm that maps onto it
    // (pressDye in src/lib/pressRing.ts lands the colour by the same map). At
    // r = R a fused multiply-add can leave r*r - R*R a hair below zero: max().
    let rel = uv - A.a.xy;
    let r = length(rel);
    let R = A.a.z;
    keep = 0.0;
    if (r >= R && r < A.b.z) {
      back = A.a.xy + rel * sqrt(max(0.0, r * r - R * R) / stretch()) / r;
      // What a ring cell gets of the palm cell it reads: counted on the CPU
      // (A.b.x, pressShare), as the colour's is, or 1 / K from the formula.
      keep = select(1.0 / stretch(), A.b.x, A.b.x > 0.0);
    }
  }
  let q = vec2i(floor(back * S.n));
  var got = 0.0;
  if (keep > 0.0 && q.x >= 0 && q.y >= 0 && q.x < i32(S.n) && q.y < i32(S.n)) {
    got = textureLoad(src, q, 0).r * took((vec2f(q) + 0.5) / S.n) * keep;
  }
  textureStore(dst, p, vec4f(m.r * (1.0 - took(uv)) + got, m.gba));
}`,

  /*
    Oil Bodies: what lands in a body becomes its colour.

    The frame's dye (the deltas, pours and splats alike) is shared at the
    moment it lands, by how much of the cell is oil: all of it the oil's deep
    in a body, none of it in open water, and in between at the edge. So a
    drop of dyed oil poured with its colour keeps it, edge and all, and
    painting over a body colours the oil. The first version handed dye to a
    body only where the whole neighbourhood was oil (it still does that for
    anything else that reaches the dye), and a fresh drop's own colour at
    its edge counted as the water's, was levelled out into the water, and
    ringed the drop with its own colour. The oil's share takes the same
    multiplier as the dye (a fade, a drain), so the two stay one plate.
  */
  /*
    Oil Bodies: what lands in a body becomes its colour (`A.a.x <= 0.5`,
    from `mixT`), or a look's lay saying which colour is the oil's
    (`A.a.x > 0.5`, from `layT`, PLAN 47z-1; inputs.ts foldDye says why).
  */
  bodyLand: `${HEAD}
@group(0) @binding(2) var oil: texture_2d<f32>;
@group(0) @binding(3) var addT: texture_2d<f32>;
@group(0) @binding(4) var mulT: texture_2d<f32>;
@group(0) @binding(5) var auxT: texture_2d<f32>;
@group(0) @binding(6) var dst: texture_storage_2d<DYE_FORMAT, write>;
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (!inGrid(id)) { return; }
  let p = vec2i(id.xy);
  let add = max(textureLoad(addT, p, 0), vec4f(0.0));
  let delta = select(add * clamp(textureLoad(auxT, p, 0).r, 0.0, 1.0), clamp(textureLoad(auxT, p, 0), vec4f(0.0), add), A.a.x > 0.5);
  let o = textureLoad(oil, p, 0) * textureLoad(mulT, p, 0).r + delta;
  textureStore(dst, p, select(vec4f(0.0), max(o, vec4f(0.0)), finite4(o)));
}`,

  /*
    Oil Bodies: each liquid keeps its own colour.

    The plate's dye is one field, and everything that reads or moves it
    (the picture, the regulator, the drain, the bubbles) goes on doing so.
    Beside it the oil carries its own share of that dye, so the water's share
    is what is left: w = dye − o, both per channel. Two things keep each
    share in its own liquid, both exchanges between neighbouring cells,
    computed the same way from both sides, so no dye is made or lost.

    **Each colour evened out through its own liquid, across the edge.**
    What is levelled is the colour per unit of its liquid, w/(1 − c) for the
    water's and o/c for the oil's, so at rest a cell half oil holds half the
    water colour the open water beside it does, and none is pushed past the
    edge into the wrong liquid. That one rule does all four jobs the ferrofluid
    needed two passes for (phaseDisplace): where the oil advances into a
    cell, the water there thins in water, its colour's concentration rises
    and it leaves ahead of the edge; the oil's colour, thin in the new oil,
    is drawn in behind it; where the oil retreats, the reverse. It moves
    only across the edge (the band where either cell is between about a
    tenth and nine tenths oil): run everywhere it would blur the water's
    swirls, which is the picture. Inside a body a little more of the oil's
    own evening-out (A.a.z) blends two drops that have merged, slowly, as
    two dyed oils do.

    Cahn–Hilliard is why this has to be told rather than carried: the oil's
    edge mostly moves by an exchange of oil between cells with no liquid
    moving, as the ferrofluid's does, so no flow could have taken the
    colour along.

    **What lands in a body becomes its colour.** Dye poured deep inside
    the oil (or, the other way, into open water with no oil within two
    cells) has no edge to be levelled across, so it is handed to the liquid
    it landed in (A.a.y a pass). Painting over an oil body colours the oil; a drop of
    dyed oil poured with its colour keeps it. That is the performer's
    dropper: the colour and the oil go in together.

    A.a = (evening-out rate, hand-over rate, inside rate, 1 to write the
    oil's share, 0 the whole dye). Run twice a pass, once for each output,
    from the same inputs.
  */
  bodyPartition: `${HEAD}
@group(0) @binding(2) var dye: texture_2d<f32>;
@group(0) @binding(3) var oil: texture_2d<f32>;
@group(0) @binding(4) var mixT: texture_2d<f32>;
@group(0) @binding(5) var reachT: texture_2d<f32>;
@group(0) @binding(6) var dst: texture_storage_2d<DYE_FORMAT, write>;
fn reach(p: vec2i) -> f32 { return textureLoad(reachT, clampP(p, S.n), 0).r; }
struct Share { w: vec4f, o: vec4f, f: f32 };
fn share(p: vec2i) -> Share {
  let t = max(textureLoad(dye, p, 0), vec4f(0.0));
  let o = clamp(textureLoad(oil, p, 0), vec4f(0.0), t);
  return Share(t - o, o, clamp(textureLoad(mixT, p, 0).r, 0.0, 1.0));
}
// How much of an edge a cell is: 1 from about a sixth to five sixths oil,
// falling to 0 in open water and deep in a body.
fn band(f: f32) -> f32 { return clamp(6.0 * f * (1.0 - f), 0.0, 1.0); }
// How far a colour is from its own liquid: 1 in a cell with almost none of
// it (f its liquid's fraction), 0 from a tenth up.
fn astray(f: f32) -> f32 { return 1.0 - smoothstep(0.02, 0.1, f); }
/*
  Keeps the concentrations finite where a cell has none of a liquid. It was
  0.02, and that is not small here: levelled to equal o/(f + E), a cell with
  no oil at all holds a fiftieth of the oil's colour concentration, so every
  cell of open water along a body's rim kept some of the body's colour by
  right, and the hand-over below then made it the water's. That was a steady
  leak (the oil's colour in the water went up about 1.6% of it every hundred
  steps in \`npm run bodies\`, worse than with the setting off). At a
  thousandth the colour in a cell with no oil is at a concentration so high
  that the evening-out carries it to the nearest cell that has some.
*/
const E = 0.001;
/*
  Where the oil's colour that is astray is pulled: to the oil nearest it,
  through the one face that leads there (PLAN 47z-1d).

  What was reported: a drop inside another drop (the Splodascope's compound
  drops: a hole of water in a drop of one colour, with a drop of another in
  it) goes dark where they meet. What was measured (\`npm run compounddrop\`,
  192², the look's own step, nothing stirring, the water film between the
  two four cells wide and open the whole time): the film was drawn as the
  water it is. What darkened was the host, an olive halo round the hole
  (0.454 by the hole against 0.594 clear of it at 10 s), and it was the
  inner drop's colour in the host's oil: 24.8% of the inner drop's colour
  was in the host after 10 s and 43.5% after 20 s, a steady 2.5% of it a
  second for as long as the two sat there, with 1.3% of the host's come the
  other way. No liquid crossed (each drop's oil stayed 0.995 or more, the
  film's fullest cell 0.15), so it was this pass.

  The drift below took a stray colour up the wide blur of the oil, through
  every face that climbed it. A blur four cells wide is the right guide for
  a colour lost in open water, and the wrong one in a film between two
  bodies: it is weighted by how much oil lies within its width, so it leans
  to the bigger body, not the nearer. In the film's emptiest cell on the
  inner drop's own side the blur read 0.406 toward the host and 0.386
  toward the drop the colour had just left, 1.7 cells away. So the colour
  that the carry smeared a cell into the film each step was sent on to the
  host. With the drift of the oil's colour switched off, 10.3% crossed in
  10 s instead of 24.8%; the rest was the levelling (see \`go\` below).

  What a dye does: an oil's dye dissolved a little way into water goes back
  into oil at the interface it reaches first, which is the nearest one; how
  big the body behind that interface is does not come into it. The oil's
  own share says which way that is as soon as there is any oil in reach (a
  body's tail falls off over a few cells), and the blur says it only
  beyond that. So the pull is the blur plus NEAR_OIL times the cell's own
  oil: with a rim's tail changing by a hundredth of the oil or more from
  one cell to the next and the blur by 0.03 to 0.06, eight lets the oil
  beside a cell outweigh the blur wherever there is some, and leaves the
  blur to guide where there is none. And the colour goes through the one
  face that climbs the pull most, not shared among every face that climbs
  it at all: shared, a cell in the middle of the film gave to both bodies.
  With both (and the levelling's gate), 0.12% of the inner drop's colour is
  in the host at 10 s. The water's colour drifts as it did (down the blur):
  a film of oil between two waters would want the same, and is not laid by
  anything yet.

  That held for 10 s and not for 40. Two things were left, each measured
  on the same plate. The first was the rate. The drift moved a fifth of a
  stray cell's colour a pass, inside the levelling's cap, and the carry
  smears a body's colour into the film every step: where the film had
  thinned to one cell of near-water between the two tails, that cell held
  a standing stock at the body's own concentration (0.028 to 0.052 of a
  cell's worth; about 35% of it went home a step), and the same smear
  carried the stock on into the host's tail. 0.74% of the inner drop's
  colour was in the host at 30 s and 2.1% at 40 s. So a stray colour goes
  home at DRIFT_HOME, nine tenths a pass, through its one face: 0.07% at
  30 s. That is outside the levelling's fifth, and safe there, because a
  cell that is astray levels nothing (the gate at \`across\` below is shut
  under a tenth of oil), so its one face is all it gives through.

  The second was which oil is home. In that run the inner drop then crept
  toward the host's wall (see the plan log: nothing stirs it, and where it
  goes differs from run to run), and from 30 s to 40 s the leak jumped
  from 0.07% to 2.9% with no stock left in the film to explain it. Where
  the film is one cell wide, or runs diagonally so a cell of it touches
  both tails, the highest pull is simply the fuller neighbour: the host's
  wall at 0.59 of oil against the drop's tail at 0.13. Fullness says where
  oil is, not whose colour this is, and the colour the advancing drop
  smeared into that cell was handed to the host nine tenths a pass. The
  colour itself says whose it is: a dye left in the film by the smear is
  the colour of the oil it came from. So the face is chosen first by how
  well the neighbour's oil matches the stray colour (likeOil, the cosine
  between the two), and by the pull only among neighbours that match
  equally: a neighbour with no oil colour of its own, or one that is
  itself a tail, raises no objection (it matches as 1), so across open
  water and along a chain of tails the pull still guides as before, and
  between bodies of one colour nothing changes. With it, 0.07% of the
  inner drop's colour is in the host at 40 s and 0.03% of the host's in
  the drop, and the host by the hole is drawn 0.978 of its own luminance.
  Two colours closer than SAME_COLOUR (a cosine within 0.02) are not told
  apart, and a cell holding both bodies' smear goes whole to the better
  match; both are limits of a repair. The repair itself stands in for a
  carry that would move an oil's colour only with the oil's own flux
  (PLAN 47z-1d-carry in the log), which is the real law and outside this
  pass.

  Each face's exchange must still be computed the same from both of its
  cells, or colour is made or lost: so every pull is formed by pullOf from
  the same two texel reads, and the giver's steepest climb is found by the
  same function whichever cell asks, from that cell's own colour and its
  four neighbours'. It reads those neighbours' colours as well as their
  oil, and is called only for a cell that holds oil colour with almost no
  oil.
*/
const NEAR_OIL = 8.0;
const DRIFT_HOME = 0.9;
fn pullOf(r: f32, f: f32) -> f32 { return r + NEAR_OIL * f; }
fn pull(p: vec2i) -> f32 {
  let c = clampP(p, S.n);
  return pullOf(textureLoad(reachT, c, 0).r, clamp(textureLoad(mixT, c, 0).r, 0.0, 1.0));
}
const SAME_COLOUR = 0.02;
// How well a neighbour's oil matches a stray cell's colour: the cosine between
// the two colours where the neighbour is oil with colour of its own, and 1 (no
// objection) where it has none to compare or is itself only a tail.
fn likeOil(oc: vec4f, d: vec2i) -> f32 {
  let s = share(d);
  let nc = length(oc);
  let nd = length(s.o);
  if (astray(s.f) > 0.0 || nc < 1e-12 || nd < 1e-12) { return 1.0; }
  return dot(oc, s.o) / (nc * nd);
}
// The one face a cell's stray oil colour leaves through, among those it may
// give to (the faces main() uses: inside the grid, never across the thin
// gap's open rim): the neighbour whose oil is its colour, and among those
// that match equally (within SAME_COLOUR) the one with the highest pull, the
// first of them in main()'s order where two tie, so a cell never gives
// through two faces. Returns that neighbour's pull and its place in the
// order (-1, -1 if none).
fn steepest(c: vec2i) -> vec2f {
  let n = i32(S.n);
  let offs = array<vec2i, 4>(vec2i(1, 0), vec2i(-1, 0), vec2i(0, 1), vec2i(0, -1));
  let oc = share(c).o;
  var ms = array<f32, 4>(-2.0, -2.0, -2.0, -2.0);
  var top = -2.0;
  for (var i = 0; i < 4; i++) {
    let d = c + offs[i];
    if (d.x < 0 || d.y < 0 || d.x >= n || d.y >= n) { continue; }
    if (S.thinGap > 0.5 && pastOpenRim(c) != pastOpenRim(d)) { continue; }
    ms[i] = likeOil(oc, d);
    top = max(top, ms[i]);
  }
  var m = vec2f(-1.0, -1.0);
  for (var i = 0; i < 4; i++) {
    if (ms[i] < -1.5 || ms[i] < top - SAME_COLOUR) { continue; }
    let v = pull(c + offs[i]);
    if (v > m.x) { m = vec2f(v, f32(i)); }
  }
  return m;
}
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (!inGrid(id)) { return; }
  let p = vec2i(id.xy);
  let n = i32(S.n);
  let h = share(p);
  let rh = reach(p);
  let ph = pullOf(rh, h.f);
  // This cell's oil colour is astray (some colour, almost no oil): then, and
  // only then, the one face it may give through is looked for.
  let strayH = astray(h.f) > 0.0 && any(h.o > vec4f(0.0));
  var bh = -1;
  if (strayH) { bh = i32(steepest(p).y); }
  var w = h.w;
  var o = h.o;
  let offs = array<vec2i, 4>(vec2i(1, 0), vec2i(-1, 0), vec2i(0, 1), vec2i(0, -1));
  for (var i = 0; i < 4; i++) {
    let q = p + offs[i];
    if (q.x < 0 || q.y < 0 || q.x >= n || q.y >= n) { continue; }
    /*
      No face across the thin gap's open rim (PLAN 18a-23). What was
      reported (the owner, 2026-11-27): Lava Pop left running emptied; on the
      owner's Mac it lost 4 to 5% of its dye every two minutes with nothing
      driving it, Evaporation, Air and Rock each ruled out. These exchanges
      read their neighbours past the rim as if the rim were not there, and
      past it is the reservoir round the cover glass, where decayDye clears
      the colour every step and the oil is cleared too (rimSide). So every
      cell of water at the rim had a neighbour holding no colour and no oil:
      the evening-out levelled the water's colour into it, and the drift
      back to its own liquid, down the oil's blur, which falls off past the
      rim where the oil is gone, pushed it there; and each step decay took
      it off. Measured in the lab (Lava Pop's own step and the app's own lay
      of its oil cells, 128², \`npm run rimdye\`): with Oil Bodies on the
      dish lost 1.15% in 600 steps, with it off 0.03%; and a pool past the
      rim that counted and gave back every colour the step's carry moved
      across it took in a hundredth of a unit while the dish lost 121, so
      almost none of it was liquid crossing: it was this. A rim is not a
      place a colour levels through: the dye's own dispersion stops there
      (dyeDisperse) and the oil's relaxation does (18g-7, mixMu and
      mixUpdate). Liquid pushed over the rim still takes its colour with it,
      in the carries.
    */
    if (S.thinGap > 0.5 && pastOpenRim(p) != pastOpenRim(q)) { continue; }
    let s = share(q);
    let edge = max(band(h.f), band(s.f));
    // A fifth of what the giver holds, at most, to each of four: never more
    // than it has, whatever the concentrations say.
    let gw = edge * (2.0 - h.f - s.f) * 0.5;
    /*
      The oil's colour is levelled only where the oil itself changes across
      the face (PLAN 12-tv-loops-5t). This exchange is here so a colour
      follows its oil when Cahn–Hilliard moves the oil between cells with no
      liquid moving, and Cahn–Hilliard moves oil only where its share
      varies: across an edge, not along it and not inside a body. Weighted
      by the band alone, it levelled the colour through the oil's tail deep
      in a body (a cell at 0.997 oil is still 0.02 of an edge) and round the
      rim: 0.007 cells² a step, which in \`npm run oilmarble\` took 19% of the
      contrast out of amber and teal stripes three cells wide in 120 steps
      with nothing else mixing them, and a dish's merged bodies to one colour
      along their rims in a minute. A step of a tenth of the oil or more
      between the cells is an edge crossed (a body's rim is a few cells
      wide, a third of the oil or so from one to the next); along the rim and
      inside, where the oil hardly changes, the colours stay where the flow
      put them, as two oils' dyes do (OIL_DYE_DIFFUSION, the inside rate).

      And only where both cells have oil (PLAN 47z-1d; what was reported
      and measured is at NEAR_OIL above). The concentration o/(f + E) means
      something only where there is oil to hold it. A sharp rim drawn on a
      grid has a tail, and across a film of water four cells wide between
      two drops the tails of both meet at 0.004 to 0.016 of oil: cells this
      pass already calls astray, water with a trace, and no bridge of oil. Yet
      the face from a cell at 0.05 to one at 0.005 is a step of the oil
      across an edge, so the levelling ran there, filled the film's emptiest
      cell to the inner drop's concentration, and the next face handed it to
      the host's tail: a dye that dissolves in oil and not in water, crossing
      four cells of water.
      With this levelling and the drift both off, 2.6% of the inner drop's
      colour reached the host in 10 s instead of 24.8% (and 19.5% sat
      stranded in the film, which is what the drift is for); with the
      levelling gated and the old drift, 3.8%. The gate opens where
      astray ends, from a tenth of oil in the lesser cell to a fifth, so
      the two rules hand over to each other with no cell under both: under
      a tenth a colour is astray, in part or whole, and drifts home; from a
      tenth up it is in its liquid and levels with it. Opened lower, over
      astray's own band (a fiftieth to a tenth), a cell of the film at 0.03
      to 0.04 still levelled a little with the tails at 0.10 to 0.13 either
      side of it, and 5.0% of the inner drop's colour was in the host at
      40 s; opened at a tenth, 2.1%, and the rest was the drift's (NEAR_OIL
      above). The colour a cell with no oil holds is brought back by the
      drift, as it was, no longer by this (E above).
    */
    let lesser = min(h.f, s.f);
    let rq = reach(q);
    let pq = pullOf(rq, s.f);
    let across = smoothstep(0.1, 0.2, lesser) * edge * (h.f + s.f) * 0.5 * min(1.0, 10.0 * abs(h.f - s.f));
    let go = across + A.a.z * lesser;
    /*
      Colour astray from its liquid drifts back to it, the water's down a
      wide blur of the oil a fifth of a cell's colour a face at most, the
      oil's to the oil of its own colour and up the pull, nine tenths a
      pass through one face (NEAR_OIL and DRIFT_HOME above). Nothing else
      could bring it back: the flow's transport
      smears the oil's edge and its colour alike every step, Cahn–Hilliard
      sharpens the oil back and not its colour, and a cell with no oil in
      it has no concentration to level. So a faint halo of each body's
      colour spread into the water, a cell or two a second, and at 360
      steps of the bodies check held 2% of the oil's colour; riding the
      oil's own Cahn–Hilliard flux instead made it worse (1.2% against 0.9%
      at 90 steps). Only a cell with almost none of the liquid (astray) is
      moved, so the colour a rim's tail rightly holds stays. Each face's
      exchange is the giver's, computed the same from both sides. The
      water's is combined with dispersion before the 0.2 cap so four faces
      cannot drain > 0.8 of a cell's colour (otherwise w + o < o drops
      dilute water dye to zero); the oil's is added after it, and cannot
      overdraw either: a cell gives it through one face only, nine tenths
      at most, and where it gives at all (under a tenth of oil) the
      levelling's gate is shut.
    */
    let up = clamp(A.b.x * (rq - rh), -0.2, 0.2);
    let upO = clamp(A.b.x * (pq - ph), -DRIFT_HOME, DRIFT_HOME);
    var give = 0.0;
    if (strayH && pq > ph && i == bh) { give = upO * astray(h.f); }
    var take = 0.0;
    if (ph > pq && astray(s.f) > 0.0 && any(s.o > vec4f(0.0))) {
      if (i32(steepest(q).y) == (i ^ 1)) { take = -upO * astray(s.f); }
    }
    let dw = A.a.x * gw * (s.w / (1.0 - s.f + E) - h.w / (1.0 - h.f + E))
      + max(up, 0.0) * s.w * astray(1.0 - s.f) - max(-up, 0.0) * h.w * astray(1.0 - h.f);
    w += clamp(dw, -0.2 * h.w, 0.2 * s.w);
    let d_o = A.a.x * go * (s.o / (s.f + E) - h.o / (h.f + E));
    o += clamp(d_o, -0.2 * h.o, 0.2 * s.o) + take * s.o - give * h.o;
  }
  /*
    Handed over only where the whole neighbourhood is the one liquid: next to
    an edge the evening-out above is what puts a colour back where it
    belongs, and a hand-over there turned the oil's colour that a stir had
    left a cell outside its body into the water's, for good. The lab showed
    it as a green haze (amber in teal) along the trailing side of a body.

    And only where there is truly none of the liquid, under a hundredth in
    all 25 cells: a body's edge is a smooth profile with a tail several
    cells long at a few hundredths of oil, and that tail holds the oil's
    colour rightly. Handed over below a tenth, as it first was, it drained
    the body's colour into the water through its own rim every step.
  */
  let needOil = h.f > 0.99 && any(h.w > vec4f(0.0));
  let needWater = h.f < 0.01 && any(h.o > vec4f(0.0));
  var lo = 1.0;
  var hi = 0.0;
  if (needOil || needWater) {
    for (var j = -2; j <= 2; j++) {
      for (var i = -2; i <= 2; i++) {
        let c = clamp(textureLoad(mixT, clampP(p + vec2i(i, j), S.n), 0).r, 0.0, 1.0);
        lo = min(lo, c);
        hi = max(hi, c);
        if ((needOil && lo <= 0.99) || (needWater && hi >= 0.01)) { break; }
      }
      if ((needOil && lo <= 0.99) || (needWater && hi >= 0.01)) { break; }
    }
    let toOil = select(vec4f(0.0), A.a.y * smoothstep(0.99, 0.998, lo) * h.w, needOil);
    let toWater = select(vec4f(0.0), A.a.y * (1.0 - smoothstep(0.002, 0.01, hi)) * h.o, needWater);
    w += toWater - toOil;
    o += toOil - toWater;
  }
  let out = select(w + o, o, A.a.w > 0.5);
  textureStore(dst, p, select(vec4f(0.0), max(out, vec4f(0.0)), finite4(out)));
}`,

  /*
    Oil Bodies (the thin gap's carry and the old plate's, PLAN 38w-32): the plate's dye split into its two liquids'
    shares for the carry, and joined again after it (PLAN 38w-29, the
    advect dye stage says why). bodyWater writes the water's share, the
    dye less the oil's (never more of the oil's than the dye holds, as
    bodyPartition's share() reads it); bodyJoin writes the water's share
    carried plus the oil's carried. Both read the dye's texture and the
    oil's share.
  */
  bodyWater: `${HEAD}
@group(0) @binding(2) var dye: texture_2d<f32>;
@group(0) @binding(3) var oil: texture_2d<f32>;
@group(0) @binding(4) var dst: texture_storage_2d<DYE_FORMAT, write>;
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (!inGrid(id)) { return; }
  let p = vec2i(id.xy);
  let t = max(textureLoad(dye, p, 0), vec4f(0.0));
  let w = t - clamp(textureLoad(oil, p, 0), vec4f(0.0), t);
  textureStore(dst, p, select(vec4f(0.0), w, finite4(w)));
}`,
  bodyJoin: `${HEAD}
@group(0) @binding(2) var dye: texture_2d<f32>;
@group(0) @binding(3) var oil: texture_2d<f32>;
@group(0) @binding(4) var dst: texture_storage_2d<DYE_FORMAT, write>;
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (!inGrid(id)) { return; }
  let p = vec2i(id.xy);
  let t = max(textureLoad(dye, p, 0), vec4f(0.0)) + max(textureLoad(oil, p, 0), vec4f(0.0));
  textureStore(dst, p, select(vec4f(0.0), t, finite4(t)));
}`,

  /*
    Marangoni flow: what rides the surface is carried away from soap.

    Soap lowers the surface tension, and a surface pulls toward where its
    tension is higher, so it streams away from the soap at a speed that goes
    with the tension's gradient: u = −k ∇Γ. It is a surface flow, and a
    spreading one. Added to the velocity it did not work either way it was
    tried: before the projection it is a pure gradient and was deleted whole
    (a soap drop moved no dye), and after it the dye's backtrace, which has
    no term for a spreading flow, made twice the dye there had been.

    So what rides the surface (the dye, the soap itself, the oil) is moved
    along that flow directly, in flux form: each face's flux the same from
    both sides, so the surface thins where it spreads and piles up at the
    front and nothing is made or lost. The milk-and-soap burst, and the
    fronts a drop of detergent sends across a plate.

    What drives it is the surface's coverage θ = min(soap, 1), not the
    soap: a surface holds one monolayer, and the soap over that is in the
    water as micelles with the tension at its floor (src/gpu/fluid/soap.ts,
    PLAN 38c). So a pool of strong soap pulls only at its edge, and a plate
    soaped all over pulls nowhere. The soap itself is moved as the monolayer
    the surface carries (θ upwind), never the micelles under it, so a strong
    pool feeds its front at the rate the surface draws it off.

    The dye is not the soap: it is dissolved through the liquid's depth,
    and a flow of the liquid it is dissolved in cannot concentrate it.
    Carried at the surface speed whatever the column it landed in already
    held (as it was until 2026-12-10), the dye heaped wherever the surface
    flow converged (in the clean water between two soapy bands, at a
    burst's front) into lines a cell or two thick, three to six times as
    dense as it was poured; and on a tipped plate a line that dense is
    heavy over clear water and drips Rayleigh–Taylor fingers, which were
    the comb on Acid Trip's music film (PLAN 34a-9e, `npm run soapheap`).
    Nothing physical set the line's width, only the carry's own numerical
    diffusion, which is why the teeth's spacing went with the grid. In a
    real layer the liquid a converging surface flow brings goes down and
    back underneath, so a column fills toward the liquid that arrives and
    never past it. So a face carries the share min(1, H/dx · (1 − ρ_into /
    ρ_from)) of the giver's column (ρ the dye's density, .a; the colour in
    the giver's own proportions): all of it onto clear water, as before,
    and between two dyed columns the exchange of the roll the surface stress
    drives, which is as deep as the layer (H, the rest gap, A.b.y in cells):
    a mixing of D = u·H, the same on every grid. It is why soap no longer
    blows a hole in an even pool of colour: the columns either side of the
    hole hold the same, and the return flow brings back what the surface
    takes (the owner chose dissolved colour, 2026-12-10). Monotone only
    while u·H·dt is under a quarter of a cell², so the dye takes its own
    passes per soap substep (soapPlan's [6], SOAP_EXCHANGE_METRES).

    What drives it is bound in .g of `mix`: the mix itself, or with alcohol
    on the plate the tension both pull it down by (tensionDrive in
    alcohol.ts, PLAN 42n-1), which is the same number where there is no
    alcohol. The soap's own spread then carries the soap's monolayer (its
    own .g, upwind, at most 1), never the drive.

    A.a.x = h / dx (s/m, converts m/s face speed to cells a substep);
    A.a.y = 1 when what is moved is the mix itself (the soap's own spread,
    leaving acidity .b for mode 3);
    2 when it is the ouzo's solvent field, whose ethanol is carried as the
    dye is, a column through the layer's depth, its exchange read from the
    ethanol (.g) where the dye's is read from its density (.a);
    3 when what is moved is the mix's dissolved acidity (.b, signed: + acid,
    − base), exchanged symmetrically across the layer's depth H by the
    zero-net-flux Couette–Poiseuille roll (D = |u_s|·H) in sp[6] passes per
    soap substep, leaving .r, .g and .a untouched;
    A.a.z = the face speed's CFL cap, cells a substep (soapPlan);
    A.b.x = the open rim's radius on a thin gap (0 for a closed plate): no
    face across it carries, since the trough beyond holds the same soapy
    overflow and there is no clean surface there to pull toward. The grid's
    own edge cells count as past the rim too, as pastOpenRim
    (./shared.ts) counts them: on a square grid some sixteen cells a side
    at the middle of each edge sit inside the 0.5 circle, and the ouzo's
    solvent pass and the rim's own kernels empty them every step. While
    rimmed() left them out, the real 38c-1 front speed poured ethanol into
    them and the rim drained it at once: a resting pool lost 33% in two
    minutes where Henry's law gives 1.96% (`npm run alcohol` line 3).
    A.b.y = the dissolved exchange reach, H over dx (modes 0, 2 and 3).
  */
  /*
    Marangoni surface velocity (PLAN 38c-1): the shallow water layer's
    surface flow accelerated by the tension gradient against viscous drag.
    Staggered on each cell's east (.x) and north (.y) face, in m/s:
      ρ δ ∂u/∂t = −Δσ ∇θ − (4μ/h) u
    with δ = h/3 the upper outflowing layer of the zero-net-flux
    Couette–Poiseuille profile u(z) = u_s·(z/h)(3z/h − 2), integrated with
    semi-implicit drag so the step stays stable at every grid and frame
    rate without capping the front's real speed.

    A.a.x = Δσ · dial · h / (ρ · δ · dx), m/s per unit Δθ;
    A.a.y = 1 / (1 + h · drag), semi-implicit drag factor;
    A.a.z = explicit CFL limit in m/s (cfl · dx / h);
    A.a.w = open rim radius on a thin gap (0 for a closed plate), the
    grid's edge cells counted past it as in the flux below.
  */
  marangoniVel: `${HEAD}
@group(0) @binding(2) var vel: texture_2d<f32>;
@group(0) @binding(3) var mix: texture_2d<f32>;
@group(0) @binding(4) var dst: texture_storage_2d<rgba32float, write>;
fn gm(p: vec2i, n: i32) -> f32 { return clamp(textureLoad(mix, clamp(p, vec2i(0), vec2i(n - 1)), 0).g, 0.0, 1.0); }
fn rimmed(q: vec2i) -> bool { let m = i32(S.n); return A.a.w > 0.0 && (length((vec2f(q) + 0.5) / S.n - vec2f(0.5)) >= A.a.w || q.x <= 0 || q.y <= 0 || q.x >= m - 1 || q.y >= m - 1); }
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (!inGrid(id)) { return; }
  let p = vec2i(id.xy);
  let n = i32(S.n);
  let v = textureLoad(vel, p, 0);
  let ta = gm(p, n);
  let pR = rimmed(p);
  var vx = 0.0;
  var vy = 0.0;
  if (p.x + 1 < n) {
    let q = p + vec2i(1, 0);
    if (!pR && !rimmed(q)) {
      vx = clamp((v.x - A.a.x * (gm(q, n) - ta)) * A.a.y, -A.a.z, A.a.z);
    }
  }
  if (p.y + 1 < n) {
    let q = p + vec2i(0, 1);
    if (!pR && !rimmed(q)) {
      vy = clamp((v.y - A.a.x * (gm(q, n) - ta)) * A.a.y, -A.a.z, A.a.z);
    }
  }
  let outVal = vec4f(vx, vy, 0.0, 0.0);
  textureStore(dst, p, select(vec4f(0.0), outVal, finite4(outVal)));
}`,

  marangoniFlux: `${HEAD}
@group(0) @binding(2) var src: texture_2d<f32>;
@group(0) @binding(3) var vel: texture_2d<f32>;
@group(0) @binding(4) var dst: texture_storage_2d<DYE_FORMAT, write>;
fn rimmed(q: vec2i) -> bool { let m = i32(S.n); return A.b.x > 0.0 && (length((vec2f(q) + 0.5) / S.n - vec2f(0.5)) >= A.b.x || q.x <= 0 || q.y <= 0 || q.x >= m - 1 || q.y >= m - 1); }
fn face(a: vec2i, e: vec2i, n: i32) -> vec4f {
  let b = a + e;
  if (b.x < 0 || b.y < 0 || b.x >= n || b.y >= n || a.x < 0 || a.y < 0 || a.x >= n || a.y >= n) { return vec4f(0.0); }
  if (rimmed(a) || rimmed(b)) { return vec4f(0.0); }
  let v = textureLoad(vel, a, 0);
  let c = clamp(select(v.y, v.x, e.x > 0) * A.a.x, -A.a.z, A.a.z);
  let sa = textureLoad(src, a, 0);
  let sb = textureLoad(src, b, 0);
  // The mix's acidity (.b, signed: + acid, − base) is dissolved through the
  // layer's depth H, as the dye and alcohol are. Carried at the raw surface
  // speed in mode 1 it heaped inside a converging soap ring past ±1, where
  // mixUpdate's clamp threw away 70–89% of the acid or base, and blew a hole
  // in an even pool (PLAN 34a-9e-5, npm run acidheaps). In a shallow layer
  // the surface flow u_s is balanced by a return flow underneath, so the two
  // columns exchange dissolved solute at D = |u_s|·H regardless of sign:
  // acid and base cancel symmetrically, and because sp[6] holds |c|·H/dx to
  // at most 0.25 per face (clamped here against float rounding), every cell
  // stays a convex average of itself and its four neighbours.
  if (A.a.y > 2.5) {
    let alpha = min(abs(c) * A.b.y, 0.25);
    return vec4f(0.0, 0.0, alpha * (sa.b - sb.b), 0.0);
  }
  var f = c * select(sb, sa, c >= 0.0);
  // The soap's own spread carries the monolayer θ upwind (never the
  // micelles under it). The wave CFL keeps total outflow per cell under 1.
  // Acidity (.b) rides mode 3 instead, so mode 1 leaves it untouched.
  if (A.a.y > 0.5 && A.a.y < 1.5) {
    let up = clamp(select(sb.g, sa.g, c >= 0.0), 0.0, 1.0);
    f.g = c * up;
    f.b = 0.0;
  } else {
    // The dye's column is its density (.a); the alcohol's, its ethanol (.g, mode 2).
    let ra = max(select(sa.a, sa.g, A.a.y > 1.5), 0.0);
    let rb = max(select(sb.a, sb.g, A.a.y > 1.5), 0.0);
    let giver = select(rb, ra, c >= 0.0);
    let taker = select(ra, rb, c >= 0.0);
    f *= select(1.0, clamp(A.b.y * (1.0 - taker / giver), 0.0, 1.0), giver > 1e-6);
  }
  return f;
}
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (!inGrid(id)) { return; }
  let p = vec2i(id.xy);
  let n = i32(S.n);
  let d = face(p, vec2i(1, 0), n) - face(p - vec2i(1, 0), vec2i(1, 0), n)
        + face(p, vec2i(0, 1), n) - face(p - vec2i(0, 1), vec2i(0, 1), n);
  let outVal = textureLoad(src, p, 0) - d;
  textureStore(dst, p, select(vec4f(0.0), outVal, finite4(outVal)));
}`,

  /*
    The mix's own packing relaxation (`A.b.z > 0.5`, face share `A.b.w` or 0.24
    when left at 0) and soap/acid evolution when oil tension is off (`A.b.z <= 0.5`).
    Packing relaxation keeps oil within 0..1 across neighbours (same pressure
    as phaseRelax).

    Both move oil between two cells, and what they move is a volume: the
    share times the gap. The share alone was moved until 59-13, so a tenth of
    a column handed from a deep cell to a shallow one arrived as a tenth of a
    shallower column, and the difference left the plate. On an even gap that
    is nothing. On the grooved glass (59-9) a channel is 4.7 times as deep as
    the land beside it, the edge's pull packs the oil into the channels and
    this relaxation hands the excess out over the land, the same way round
    every step: `npm run grooves` line 7 kept 0.9135 of the oil on Metal. So
    a face carries the shallower side's column, min(h_p, h_q), over the
    cell's own gap, as mixPhase's faces do: what one side loses, c·h, the
    other gains, and on an even gap the factor is exactly 1.
  */
  mixUpdate: `${HEAD}
@group(0) @binding(2) var src: texture_2d<f32>;
@group(0) @binding(3) var sq: texture_2d<f32>;
@group(0) @binding(4) var dst: texture_storage_2d<rgba32float, write>;
fn mm4(p: vec2i, n: f32) -> vec4f { return textureLoad(src, clampP(p, n), 0); }
${RIM_SIDE}
fn bad(p: vec2i, n: i32) -> vec2f {
  if (p.x < 0 || p.y < 0 || p.x >= n || p.y >= n) { return vec2f(0.0, 0.0); }
  let c = textureLoad(src, p, 0).r;
  return vec2f(max(c - 1.0, 0.0) + min(c, 0.0), 1.0);
}
fn pair(a: f32, b: vec2f, k: f32) -> f32 { return select(0.0, k * (a - b.x), b.y > 0.5); }
// Not across the open rim (RIM_SIDE): the share is the oil's own packing, not a flow.
fn pairN(a: f32, p: vec2i, e: vec2i, n: i32, k: f32) -> f32 {
  return select(pair(a, bad(p + e, n), k), 0.0, rimSide(p, f32(n)) != rimSide(p + e, f32(n)));
}
// A neighbour across the open rim reads as this cell: no flux through that face (RIM_SIDE).
fn mmN(p: vec2i, e: vec2i, n: f32, m: vec4f) -> vec4f {
  return select(mm4(p + e, n), m, rimSide(p, n) != rimSide(clampP(p + e, n), n));
}
// Face-midpoint degenerate mobility 4m(1 - m) (PLAN 47z-1d, 53-3d): zero in pure
// oil or pure water so drops cannot ripen across a water film; symmetric in (p, q)
// so Cahn–Hilliard still conserves total oil.
fn cMob(cp: f32, cq: f32) -> f32 {
  let m = 0.5 * (clamp(cp, 0.0, 1.0) + clamp(cq, 0.0, 1.0));
  return 4.0 * m * (1.0 - m);
}
// The gap at a cell, 1 on a plate with none, and a face's share of a neighbour's liquid (above).
fn gapAt(p: vec2i, n: i32) -> f32 {
  if (S.thinGap < 0.5 || textureDimensions(sq).x <= 1u) { return 1.0; }
  return max(textureLoad(sq, clamp(p, vec2i(0), vec2i(n - 1)), 0).r, 0.004);
}
fn faceGap(hp: f32, q: vec2i, n: i32) -> f32 { return min(hp, gapAt(q, n)) / hp; }
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (!inGrid(id)) { return; }
  let p = vec2i(id.xy);
  let n = S.n;
  let m = mm4(p, n);
  let hp = gapAt(p, i32(n));
  let wE = faceGap(hp, p + vec2i(1, 0), i32(n));
  let wW = faceGap(hp, p + vec2i(-1, 0), i32(n));
  let wN = faceGap(hp, p + vec2i(0, 1), i32(n));
  let wS = faceGap(hp, p + vec2i(0, -1), i32(n));
  if (A.b.z > 0.5) {
    let ni = i32(n);
    let k = select(0.24, A.b.w, A.b.w > 0.0);
    let e = max(m.r - 1.0, 0.0) + min(m.r, 0.0);
    let out = wE * pairN(e, p, vec2i(1, 0), ni, k) + wW * pairN(e, p, vec2i(-1, 0), ni, k)
            + wN * pairN(e, p, vec2i(0, 1), ni, k) + wS * pairN(e, p, vec2i(0, -1), ni, k);
    let outVal = vec4f(m.r - out, m.gba);
    textureStore(dst, p, select(vec4f(0.0), outVal, finite4(outVal)));
    return;
  }
  let nE = mmN(p, vec2i(1, 0), n, m);
  let nW = mmN(p, vec2i(-1, 0), n, m);
  let nN = mmN(p, vec2i(0, 1), n, m);
  let nS = mmN(p, vec2i(0, -1), n, m);
  let lap = nE + nW + nN + nS - 4.0 * m;
  let divJ = wE * cMob(m.r, nE.r) * (nE.a - m.a)
           + wW * cMob(m.r, nW.r) * (nW.a - m.a)
           + wN * cMob(m.r, nN.r) * (nN.a - m.a)
           + wS * cMob(m.r, nS.r) * (nS.a - m.a);
  let g = vec2f(-8.0, 8.0);
  let c = select(m.r, clamp(m.r + A.a.x * divJ, g.x, g.y), A.a.x > 0.0);
  let rim = A.a.z > 0.0 && length(uvOf(id) - vec2f(0.5)) >= A.a.z;
  let s = select(clamp((m.g + A.a.y * lap.g) * A.b.x, 0.0, 64.0), 0.0, rim);
  let a = clamp(m.b + A.a.w * lap.b, -1.0, 1.0);
  let outVal = vec4f(c, s, a, m.a);
  textureStore(dst, p, select(vec4f(0.0), outVal, finite4(outVal)));
}`,

  /*
    Conservative phase field for oil and water (Jain 2022, J. Comput. Phys. 469,
    PLAN 53-16 rung 2), replacing the Cahn-Hilliard `mixMu` + `mixUpdate` jobs:
    - Interface sharpening via psi = ln(c / (1 - c)) with face-interpolated
      sech^2(psi_f / 2) and interface normal from grad(psi)/|grad(psi)|, keeping
      every drop's mass and avoiding curvature-driven dissolution of small drops.
    - Flow-coupled Gamma = Gamma_0 + c_Gamma |u_f| paced across substeps
      (`max(paceSubs, sub[1])`) so sheared drops hold a crisp edge.
    - Film Hold's chemical-potential push (`muFilm`) applied conservatively across
      faces when `A.b.z > 0`.
    - Soap diffusion/decay and acid diffusion run on `k === 0` (`A.b.y > 0.5`).
    - Keeps the `±8` runaway guard (`let g = vec2f(-8.0, 8.0);`, which
      `scripts/lavaround.mjs` inspects) so wax packed against a sealed bottle's
      wall is never clipped before `mixRelax` shares it back.
  */
  mixPhase: `${HEAD}
@group(0) @binding(2) var src: texture_2d<f32>;
@group(0) @binding(3) var dst: texture_storage_2d<rgba32float, write>;
@group(0) @binding(4) var vel: texture_2d<f32>;
@group(0) @binding(5) var sq: texture_2d<f32>;
@group(0) @binding(6) var muFilm: texture_2d<f32>;
@group(0) @binding(7) var<storage, read> sub: array<f32>;
${RIM_SIDE}
fn mm4(p: vec2i, n: f32) -> vec4f { return textureLoad(src, clampP(p, n), 0); }
fn mmN(p: vec2i, e: vec2i, n: f32, m: vec4f) -> vec4f {
  return select(mm4(p + e, n), m, rimSide(p, n) != rimSide(clampP(p + e, n), n));
}
var<workgroup> tC: array<f32, 144>;
var<workgroup> tPsi: array<f32, 144>;
var<workgroup> tRim: array<u32, 144>;
var<workgroup> tVel: array<vec2f, 100>;
var<workgroup> tH: array<f32, 100>;
var<workgroup> tFilm: array<f32, 100>;
var<workgroup> tAny: atomic<u32>;
var<workgroup> tAnyFlag: u32;
fn faceFlux(
  p: vec2i, e: vec2i, ni: i32,
  sc: i32, stepS: i32, tStepS: i32,
  ic: i32, stepI: i32,
  mEff: f32, hasSq: bool, hasFilm: bool,
) -> f32 {
  let q = p + e;
  if (q.x < 0 || q.y < 0 || q.x >= ni || q.y >= ni) { return 0.0; }
  let rp = tRim[sc];
  let sqIdx = sc + stepS;
  if (rp != tRim[sqIdx]) { return 0.0; }
  let cp = tC[sc];
  let cq = tC[sqIdx];
  let pp = tPsi[sc];
  let pq = tPsi[sqIdx];
  let ppTp = select(pp, tPsi[sc + tStepS], tRim[sc + tStepS] == rp);
  let ppTm = select(pp, tPsi[sc - tStepS], tRim[sc - tStepS] == rp);
  let pqTp = select(pq, tPsi[sqIdx + tStepS], tRim[sqIdx + tStepS] == rp);
  let pqTm = select(pq, tPsi[sqIdx - tStepS], tRim[sqIdx - tStepS] == rp);
  let dn = pq - pp;
  let dt = 0.25 * ((ppTp - ppTm) + (pqTp - pqTm));
  let nDotE = dn / sqrt(dn * dn + dt * dt + 1e-8);
  let psiF = 0.5 * (pp + pq);
  let th = tanh(0.5 * psiF);
  let sech2 = 1.0 - th * th;
  let iq = ic + stepI;
  let vf = 0.5 * (tVel[ic] + tVel[iq]);
  let flowCells = length(vf) * S.disp * S.n;
  let tau = min((A.a.x + ${MIX_PHASE_FLOW.toFixed(4)} * flowCells) / mEff, ${(MIX_PHASE_MAX_CFL / MIX_PHASE_EPS).toFixed(6)});
  var f = tau * (${MIX_PHASE_EPS.toFixed(4)} * (cq - cp) - 0.25 * sech2 * nDotE);
  if (hasFilm) {
    let m = 0.5 * (clamp(cp, 0.0, 1.0) + clamp(cq, 0.0, 1.0));
    // Film Hold's push is the film step shared over this step's substeps, and nothing
    // else. It was written as tau * (film step / base tau), meant as the same share, but
    // tau above also carries Jain's flow term (MIX_PHASE_FLOW * the face's speed in cells
    // a step), which belongs to the sharpening alone: Jain scales the regularisation with
    // |u| so the edge keeps its width against the carry's smearing, and the film's
    // disjoining pressure has no such reason to grow with speed. With tau the push was
    // (1 + speed / base tau) times main's: about 84 times at sixty's fastest film faces
    // (4.27 cells a step against a base tau of 0.0512 on filmrate's 512 grid) and about
    // 110 times at thirty's (11.15 against 0.102), so the faster a film face ran the
    // harder the film was pushed there, more so at thirty. filmrate's fastest face read
    // 2.61 times a sixty step at thirty with it (bar 2.4, main 2.27) and 2.29 without,
    // 2026-12-19, cloud lab. joinpace and oilpace run with Film Hold off, so they cannot
    // see this line either way.
    f += (A.b.z / mEff) * (4.0 * m * (1.0 - m)) * (tFilm[iq] - tFilm[ic]);
  }
  if (hasSq) {
    let hp = tH[ic];
    f *= min(hp, tH[iq]) / hp;
  }
  return f;
}
${W} fn main(@builtin(global_invocation_id) id: vec3u, @builtin(local_invocation_id) lidu: vec3u, @builtin(workgroup_id) wg: vec3u) {
  let lid = vec2i(lidu.xy);
  let tid = lidu.y * 8u + lidu.x;
  let base = vec2i(wg.xy) * 8;
  let n = S.n;
  let ni = i32(n);
  let hasSq = S.thinGap > 0.5 && textureDimensions(sq).x > 1u;
  let hasFilm = A.b.z > 0.0 && textureDimensions(muFilm).x > 1u;
  if (tid == 0u) { atomicStore(&tAny, 0u); }
  workgroupBarrier();
  var localAny = false;
  for (var k = tid; k < 144u; k += 64u) {
    let lx = i32(k % 12u) - 2;
    let ly = i32(k / 12u) - 2;
    let q = clamp(base + vec2i(lx, ly), vec2i(0), vec2i(ni - 1));
    let c = textureLoad(src, q, 0).r;
    tC[k] = c;
    let cc = clamp(c, 1e-6, 1.0 - 1e-6);
    tPsi[k] = log(cc / (1.0 - cc));
    tRim[k] = select(0u, 1u, rimSide(q, n));
    if (c != 0.0) { localAny = true; }
  }
  if (localAny) { atomicStore(&tAny, 1u); }
  workgroupBarrier();
  if (tid == 0u) { tAnyFlag = atomicLoad(&tAny); }
  let anyOil = workgroupUniformLoad(&tAnyFlag) != 0u;
  if (!anyOil && A.b.y < 0.5) {
    if (inGrid(id)) {
      let p = vec2i(id.xy);
      textureStore(dst, p, textureLoad(src, p, 0));
    }
    return;
  }
  if (anyOil) {
    for (var k = tid; k < 100u; k += 64u) {
      let lx = i32(k % 10u) - 1;
      let ly = i32(k / 10u) - 1;
      let q = clamp(base + vec2i(lx, ly), vec2i(0), vec2i(ni - 1));
      tVel[k] = textureLoad(vel, q, 0).xy;
      tH[k] = 1.0;
      if (hasSq) { tH[k] = max(textureLoad(sq, q, 0).r, 0.004); }
      tFilm[k] = 0.0;
      if (hasFilm) { tFilm[k] = textureLoad(muFilm, q, 0).r; }
    }
    workgroupBarrier();
  }
  if (!inGrid(id)) { return; }
  let p = vec2i(id.xy);
  let m = mm4(p, n);
  var c = m.r;
  if (anyOil) {
    let sc = (lid.y + 2) * 12 + (lid.x + 2);
    let ic = (lid.y + 1) * 10 + (lid.x + 1);
    let mEff = max(A.b.w, max(sub[1], 1.0));
    let divJ = faceFlux(p, vec2i(1, 0), ni, sc, 1, 12, ic, 1, mEff, hasSq, hasFilm)
             + faceFlux(p, vec2i(-1, 0), ni, sc, -1, 12, ic, -1, mEff, hasSq, hasFilm)
             + faceFlux(p, vec2i(0, 1), ni, sc, 12, 1, ic, 10, mEff, hasSq, hasFilm)
             + faceFlux(p, vec2i(0, -1), ni, sc, -12, 1, ic, -10, mEff, hasSq, hasFilm);
    let g = vec2f(-8.0, 8.0);
    c = clamp(m.r + divJ, g.x, g.y);
  }
  var s = m.g;
  var a = m.b;
  if (A.b.y > 0.5) {
    let nE = mmN(p, vec2i(1, 0), n, m);
    let nW = mmN(p, vec2i(-1, 0), n, m);
    let nN = mmN(p, vec2i(0, 1), n, m);
    let nS = mmN(p, vec2i(0, -1), n, m);
    let lap = nE + nW + nN + nS - 4.0 * m;
    let rim = A.a.z > 0.0 && length(uvOf(id) - vec2f(0.5)) >= A.a.z;
    s = select(clamp((m.g + A.a.y * lap.g) * A.b.x, 0.0, 64.0), 0.0, rim);
    a = clamp(m.b + A.a.w * lap.b, -1.0, 1.0);
  }
  let outVal = vec4f(c, s, a, m.a);
  textureStore(dst, p, select(vec4f(0.0), outVal, finite4(outVal)));
}`,

  /*
    The oil, blurred [1 4 6 4 1]² into a scratch texture, for mixForce to
    take the edge's direction and curvature from.
  */
  mixSmooth: `${HEAD}
@group(0) @binding(2) var src: texture_2d<f32>;
@group(0) @binding(3) var dst: texture_storage_2d<r32float, write>;
var<workgroup> tile: array<f32, 144>;
${W} fn main(@builtin(global_invocation_id) id: vec3u, @builtin(workgroup_id) wg: vec3u, @builtin(local_invocation_id) lid: vec3u, @builtin(local_invocation_index) lidx: u32) {
  let base = vec2i(wg.xy) * 8 - 2;
  for (var idx = i32(lidx); idx < 144; idx += 64) {
    let tp = base + vec2i(idx % 12, idx / 12);
    tile[idx] = clamp(textureLoad(src, clampP(tp, S.n), 0).r, 0.0, 1.0);
  }
  workgroupBarrier();
  if (!inGrid(id)) { return; }
  let p = vec2i(id.xy);
  let lx = i32(lid.x) + 2;
  let ly = i32(lid.y) + 2;
  let w = array<f32, 5>(1.0, 4.0, 6.0, 4.0, 1.0);
  var t = 0.0;
  for (var j = -2; j <= 2; j++) { for (var i = -2; i <= 2; i++) {
    t += w[i + 2] * w[j + 2] * tile[(ly + j) * 12 + (lx + i)];
  } }
  textureStore(dst, p, vec4f(t / 256.0, 0.0, 0.0, 0.0));
}`,
};

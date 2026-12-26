/**
 * The carries: semi-Lagrangian and MacCormack advection, the conserving carries
 * of the oil and the bodies, the substep plan a thin gap takes them in, a field
 * carried onto a new grid, and the glass's drift taken out.
 *
 * Kernels moved here from `wgsl/fluid.ts` as they were (PLAN 19ai-6); that file's
 * header says what the WGSL port changes everywhere, and `KERNELS` there is still
 * the one table every pass is asked for by name.
 */

import { RIM_SIDE } from './oil';
import { HEAD, PACKED, THIN_FACE, W } from './shared';

/*
  The corner of a face's flux (PLAN 18a-8, 18c-8): what the flow across the
  face carries in the half step it takes, while the flow along the face is
  carrying the donor cell's colour sideways at the same time.

  What was reported: a ring of colour pressed out under a fast radial flow
  came out squared off (the pressed rings in the owner's picture), and a small
  window piled its pushed dye on its four diagonals. What was measured (the
  lab, `npm run gridiso`): a thin ring of dye turned by a solid swirl on
  Galaxy's gap, 128², two hundred steps. Its width grew by a fifth, and how
  much it grew depended on the direction the flow crossed the grid: the
  variance it gained had a fourfold part a third the size of its mean (0.33),
  the grid's square printed on the liquid.

  Why. The carry moved each axis's share across its own faces from the same
  old colour, at once (unsplit donor cell, with MUSCL's slope). A flow along a
  diagonal crosses the east face and the north face of a cell in one step, and
  the colour it carries north out of the cell's north-east corner was taken
  from the cell, not from the cell to its west that the flow brought it from.
  The error is a diffusion of ½|u_x|Δx along x plus ½|u_y|Δx along y: along an
  axis it spreads the colour only along the flow, along a diagonal it spreads
  it across the flow as well, so a ring blurs most where its tangent runs at
  45° and a radial front is pushed further on its diagonals than on its axes.
  Real dye in water spreads the same way whichever way the glass is turned.

  The fix is Colella's corner transport upwind (CTU, J. Comput. Phys. 87,
  1990): the colour that crosses a face is the donor's carried half a step,
  along the face as well as across it. Across it is MUSCL's slope, as before;
  along it is the donor's colour moved by the transverse flow, upwind:
  q − ½·c⊥·Δ⊥q, with c⊥ the donor cell's Courant number along the face and
  Δ⊥q the one-sided difference from the side that flow comes from. It is still
  a flux (each face's amount leaves one cell and enters the other, so nothing
  is made or lost), and the transverse part is a convex mix of the donor and
  its upstream neighbour for c⊥ ≤ 1 (here ≤ 0.45), so it makes no colour below
  zero. Measured with the ring (`npm run gridiso`): the fourfold part of the
  variance it gained 0.331 → 0.218, the variance itself 1.43 → 1.08 cells²
  (the cross-flow blur the corner was making is gone too, so it is sharper as
  well as rounder), and a small window's radius 0.013 → 0.009 fourfold.

  What it costs: the transverse share is a second-order-accurate predictor
  laid on MUSCL's, and together they are not exactly positive where the flow
  is fast and changes across a cell, so the floor below (there for a half
  float's rounding) now and then lifts a cell that would have gone a hair
  under zero. On the fast ring that added 0.088% of the colour over two
  hundred steps; at dyeedge's speed, a look's, 0.000%. The planned carries
  now hold each face to its donor's share of what it holds (wgsl/fluid/held.ts,
  PLAN 19ak-38d-2e), which also keeps a face from carrying against its flow,
  so that lift is gone there too (gridiso's ring: colour 0.000%).

  `vel` is the cell's flow (on a thin gap hsGradient's, the mean of the solve's
  faces, which is what the transverse share of the donor is), `k` the step's
  displacement in cells per unit of velocity (substepped as the face is).

  Only on a thin gap (`cornered` in wgsl/fluid.ts: bodyAdvectSub,
  bodyAdvectThin and the pair carry), where the reports were and where the
  carries cross the solve's own faces. The old plate (Thin Gap off) keeps its
  unsplit faces: its looks were tuned on them, and `npm run liquidsgpu`'s
  milk, whose held edge there reads 0.0002 of its spread (owed 15e-4), sits
  below the size the corner moves a pool's spread by (0.5%).
*/
export const ACROSS = /* wgsl */ `
fn across(d: vec2i, side: vec2i, k: f32, n: i32) -> vec4f {
  let ct = clamp(dot(textureLoad(vel, d, 0).xy, vec2f(side)) * k, -0.45, 0.45);
  let dl = mx(d, n) - mx(d - side, n);
  let dr = mx(d + side, n) - mx(d, n);
  return 0.5 * ct * mm(dl, dr);
}
`;

/*
  The fastest face's key (carryCourant) and its face again (the plan in carryCourant), PLAN
  47p-7c-2w-d-3. The Courant number goes on a log scale because what the
  key is for is telling 0.5 of a cell from 150, not 150 from 150.4: 128
  steps an octave from 2^-8 to 2^8 is 11 bits, and a number past either end
  is held at it (0 is no face at all). A face is its cell's index times two
  plus its axis (0 east, 1 north), on a grid halved by courantShift until
  its cells fit the 20 bits left, so to 1024² every cell is its own.
*/
const COURANT_KEY = /* wgsl */ `
fn courantShift(n: i32) -> u32 { var s = 0u; while ((n >> s) > 1024) { s++; } return s; }
fn courantKey(c: f32, p: vec2i, ax: u32, n: i32) -> u32 {
  let q = u32(clamp(round((log2(max(c, 1e-30)) + 8.0) * 128.0), 1.0, 2047.0));
  let s = courantShift(n);
  let m = n >> s;
  return (q << 21u) | ((u32((p.x >> s) + (p.y >> s) * m) << 1u) | ax);
}`;

export const CARRY_KERNELS: Record<string, string> = {
  // Semi-Lagrangian advection. A.a.x is the displacement's sign and scale.
  advect: `${HEAD}
@group(0) @binding(2) var src: texture_2d<f32>;
@group(0) @binding(3) var vel: texture_2d<f32>;
@group(0) @binding(4) var dst: texture_storage_2d<DYE_FORMAT, write>;
@group(0) @binding(5) var lin: sampler;
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (!inGrid(id)) { return; }
  let uv = uvOf(id);
  let v = textureSampleLevel(vel, lin, uv, 0.0).xy;
  let pos = clamp(uv - v * A.a.x, vec2f(1.0 / S.n), vec2f(1.0 - 1.0 / S.n));
  // Finite only: this carries the velocity too, whose signs must survive.
  let o = textureSampleLevel(src, lin, pos, 0.0);
  textureStore(dst, vec2i(id.xy), select(vec4f(0.0), o, finite4(o)));
}`,

  // MacCormack: phi1 + ½(phi0 − phi0b), clamped to the four cells the forward step sampled.
  macCormack: `${HEAD}
@group(0) @binding(2) var phi0: texture_2d<f32>;
@group(0) @binding(3) var phi1: texture_2d<f32>;
@group(0) @binding(4) var phi0b: texture_2d<f32>;
@group(0) @binding(5) var vel: texture_2d<f32>;
@group(0) @binding(6) var dst: texture_storage_2d<DYE_FORMAT, write>;
@group(0) @binding(7) var lin: sampler;
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (!inGrid(id)) { return; }
  let q = vec2i(id.xy);
  let uv = uvOf(id);
  let v = textureSampleLevel(vel, lin, uv, 0.0).xy;
  let pos = clamp(uv - v * A.a.x, vec2f(1.0 / S.n), vec2f(1.0 - 1.0 / S.n));
  let f = floor(pos * S.n - 0.5);
  let hiN = vec2f(S.n - 1.0);
  let lo = vec2i(clamp(f, vec2f(0.0), hiN));
  let hi = vec2i(clamp(f + 1.0, vec2f(0.0), hiN));
  let a = textureLoad(phi0, vec2i(lo.x, lo.y), 0);
  let b = textureLoad(phi0, vec2i(hi.x, lo.y), 0);
  let c = textureLoad(phi0, vec2i(lo.x, hi.y), 0);
  let d = textureLoad(phi0, vec2i(hi.x, hi.y), 0);
  let mn = min(min(a, b), min(c, d));
  let mx = max(max(a, b), max(c, d));
  let r = textureSampleLevel(phi1, lin, uv, 0.0) + 0.5 * (textureSampleLevel(phi0, lin, uv, 0.0) - textureSampleLevel(phi0b, lin, uv, 0.0));
  var o = clamp(r, mn, mx);
  /*
    A.a.y is 1 for the dye: what is carried is an amount on the plate, and
    where the flow spreads it has to thin.

    A backtrace copies the value at the foot of the path, which is right for
    a flow that neither spreads nor gathers and wrong for one that does:
    the cell's dye came from a patch of plate smaller than the cell where
    the flow diverges (larger where it converges), and a copy spreads it
    over more plate than it came from. The flow the dye rides diverges in
    several places on purpose — a press and the beat squeeze are sources
    in the projection, a bubble's air is another, and the forces added
    after the projection (fingering, tension, the drip) are not projected
    at all — so the plate made dye wherever they spread it, and destroyed
    it wherever they gathered it. The Finger showed it worst: its carry
    makes steep edges, the fingering push (taken out since; see forcesB)
    ran along the dye's own gradient, and where the push ran outward the
    plate gained forty to sixty per cent of what it held (npm run tools, 592 -> 899; in the lab,
    the Finger's own path under the fingering push, 636 -> 756 against 687
    left alone). The patch's size is the Jacobian of the backtrace,
    1 - disp * div(v) to first order, taken here as its exponential so it
    cannot go negative, and held to a factor of about 1.6 either way in a
    single step so one bad texel of velocity cannot empty or flood a cell.

    And a gathering flow may thicken a cell only up to the most dye the
    cells it came from held. The fingering push was a push up the gradient
    where its noise was negative, and carried conservatively that is
    diffusion run backwards: in the lab a plate whose densest cell was 1.0
    grew a speck at the ceiling (6.0) inside five seconds. Held to its
    neighbourhood it could not make a new peak, and what the hold kept out
    was lost, as the ceiling's own cap loses it: 3 per cent in that window,
    where the backtrace alone lost 5. Over ten seconds of forty pools that
    loss came to more than half the plate, which is why the push was taken
    out rather than carried (forcesB). The hold stays for what is left
    that gathers: tension, the drip, a press.
  */
  if (A.a.y > 0.5) {
    let vR = textureLoad(vel, clampP(q + vec2i(1, 0), S.n), 0).x;
    let vL = textureLoad(vel, clampP(q - vec2i(1, 0), S.n), 0).x;
    let vU = textureLoad(vel, clampP(q + vec2i(0, 1), S.n), 0).y;
    let vD = textureLoad(vel, clampP(q - vec2i(0, 1), S.n), 0).y;
    let div = ((vR - vL) + (vU - vD)) * 0.5 * S.n;
    let j = exp(clamp(-A.a.x * div, -0.5, 0.5));
    o = select(o * j, min(o * j, max(mx, o)), j > 1.0);
  }
  textureStore(dst, q, select(vec4f(0.0), o, finite4(o)));
}`,

  /*
    The mix rides the flow in flux form, as the ferrofluid does (see
    phaseAdvect): each face's flux computed the same way from both sides, so
    none of it is made or lost. μ (a) is derived and is not carried.

    **The lip** (lipShare): across the open rim the oil goes only with an
    overflow. On a thin gap the rim is open to the flow and held at the
    oil's own pressure there (CAPILLARY in capillary.ts, PLAN 18g-6), and
    the oil's own relaxation does not cross it (RIM_SIDE in oil.ts, 18g-7).
    Its carry did, by whatever the face's velocity was, and in the 2 mm
    gap (PLAN 38r) two checks read what that lets out, both at the looks'
    scale of nine times the steps a reading took in the 6 mm gap:
    \`npm run rimhold\`, a lens laid against the rim on the diagonal with
    the plate level, 98.1% of its oil kept and still losing 0.2% a reading
    at the end; \`npm run oillift\`, a lens sent up into the rim by a tilt
    at a hundredth of the tension, 98.1% kept against 98.5%, the loss all
    in the readings after it had arrived. Neither is the oil carried out by
    the flow, and the suspect, the Rhie–Chow term across the jump to the
    held cell's zero, was not it: read back from the solve (P and the
    mobility, scratch/rimprobe2.mjs), p′ in the rim's cells of oil is zero
    to within 3e-5 of the lens's own 3e-3, and the pressure term across the
    lens's rim faces points inward throughout.

    Level, on the diagonal: a lens laid tangent to the rim pulls off it (its
    oil within three cells of the rim 16 → 3.4 of a cell's worth over the
    six readings), drawing water in through the rim at the contact (the
    face velocity there −0.1, summed with the oil on it) and sending it out
    through the 86 faces beside it (+0.012). Those faces hold no body: the
    oil on them averages 0.014, the foot of the Cahn–Hilliard profile, two
    and three cells out from the interface. The water carries the foot
    over the rim, the relaxation cannot take it back (closed since 18g-7),
    so the body refills its foot and the lens drains through it: 6% in 54
    seconds of settling, none of it from a cell over a half of oil. Inside
    the dish that foot is the interface's own width and the flow that
    carries it out one side the relaxation carries back from the other; at
    the rim it is cut, and a sharp interface, which is what the profile
    stands for, has no oil in the water beside a lens.

    Tilted, at the middle of the grid's edge: the lens arrives, flattens
    along the rim (nothing holds its shape at that tension) and its body
    drifts on through the open rim at about 3% of its free speed, into the
    strip of held cells between the rim's circle and the grid's wall and a
    little beyond (of the 2.2 lost, 1.4 lies in the wall's own column). A
    real rim is a lip: a lens floated up against it stays, water poured in
    goes over it with whatever it carries (rimhold's third check, the
    pour). The two differ in the pressure at the lip: a pour, a press, a
    gap closing raise the dish's pressure above the trough's and the liquid
    overflows; a lens pressing by its own buoyancy, or a dish circulating
    through an open rim, does not. In the solve that pressure is p′ in the
    rim's own cell: p − Φ, the liquid's pressure over the oil's own there,
    zero at rest and positive only when something pushes the dish over.
    So the oil crosses a rim face outward only while the dish's cell behind
    it is above the trough's zero; otherwise the lip holds it and the water
    goes on without it, as the soap and the acid in it do (.g, .b). The
    face is not closed to the oil (a lip that held against a pour pushed
    none, and rimhold's meter wants the pour's share of the lens over it),
    and the rim's pressure is not reshaped for it: the line integral round
    the ring cannot hold a body force's head (the head is across the body,
    not along the rim), and the gap's own meniscus (18g-8, open) would hold
    nothing at a hundredth of the tension, where oillift reads it.

    **A sealed bottle holds all of it** (A.a.x, PLAN 27f-9q). A standing
    plate is a sealed bottle (27f-9, seal.ts): its weight goes round inside
    the wall as a closed circulation, but the gap's solve still has the
    open rim, so the water crosses the circle both ways and the lip above
    lets the oil over with it wherever the dish's pressure stands above the
    trough's. In a lamp nothing is outside the glass to overflow into, and
    the wax that crossed was lost to the lamp. At the tension it had, the
    wax never pressed the wall hard enough to cross; at the four times it
    now has (SEALED_TENSION) 4.8% of it went out over the rim in 120
    seconds (scratch roundlab, 256², Σc in the disc 4373 → 4165), and 20%
    with the force's cap at two cells. So in a sealed bottle no oil crosses
    the rim, outward or in: measured, Σc 4373 to the cell over 180 seconds
    at every tension tried. The water still goes, carrying its soap and
    acid, as before.

    Only the oil's face is held: the oil's own packing (mixRelax) shares
    what piles against the lip back into its body, as it does against a
    hand. On a closed plate there is no rim and nothing changes.

    And an overflow takes the body, not the foot (PLAN 18g-12). A lens
    flattened against the rim at the middle of the grid's edge, the plate
    level (rimhold's first line), turns the water beside it: in at its
    contact, out over the rim along its flanks, and where water goes out
    p′ is above zero, so the lip as first written opened there and the
    water took the profile's foot with it, cell after cell: 1.55% of the
    lens in six seconds, 0.3% a second and not slowing (the Mac read 98.5%
    kept, 0.9% in the last three seconds against a bar of 0.5%; this
    cloud's lab the same, the oil all found in the strip past the rim).
    With the lip holding every face (p′ ignored) the same lens lost
    nothing, so all of it was crossing where p′ > 0. A cell under half oil
    is on the water's side of the interface the profile stands for, so its
    oil is the diffuse interface's, not a body's, and a real overflow
    carries none of it: the lip lets oil over only from a cell of the body
    (c ≥ ½) with p′ above zero. Measured on the edge lens: 100.0% kept
    over the six seconds, nothing past the rim. A pour still takes a lens
    laid across the rim, whose rim cells are its body (rimhold's pour).

    On the thin gap the lip reads the dish's net overflow, not p′ (PLAN
    19ak-63 d-5). Once the rim was held at the body's free-edge pressure
    (freeEdge in capillary.ts) instead of the trough's zero, p′ in the rim's
    own cells stopped saying whether the dish is overflowing: beside the
    edge lens, in the reservoir column where it touches the wall, the
    pressure swung from −0.9 to +1.2 as the lens's own circulation went out
    and came back in, and the lip opened on every positive half. The lens
    kept 90.1% after six seconds and was still losing about 1.6% a second
    (bar 92%). A pin on p′ (opening only above 1.2e-4) kept 86.8%; a lip
    shut to the oil kept 99.1% and let no pour over. What tells a pour from
    a lens at rest is the volume: a pour, a press, a gap closing put more
    liquid in the dish than leaves it, so more crosses the rim outward than
    in; a lens pressing on the rim, or a dish circulating through it, sends
    out what it takes back. So carryCourant tallies, as it walks the faces,
    the Courant number of every rim face, outward and inward apart (most[2],
    most[3]), and the plan thread turns them into the share of the outflow
    that is net overflow, (out − in)/out, clamped to [0, 1], in sub[31]. The
    oil's outward flux over the rim from a cell of the body (c ≥ ½, 18g-12
    above) is that share of what the face's velocity would carry; the water
    goes on whole. At rest the share is near zero and the lens stays; in a
    pour the oil leaves as its share of the overflow. Measured, cloud lab,
    2 mm gap: the edge lens 99.1% kept at six seconds (its oil on the rim's
    cells 13.8 → 6.9 cells' worth, the last three seconds gaining rather
    than losing), the weak pour 0.71 and the full pour 0.79 of the meter's
    share (bars 0.6–1.5 and 0.25–1.5). The tally is one step late (this
    step's faces, read by the next step's carry) and costs two atomics a
    workgroup.

    This is a shortcut, said so: a real lip holds an interface by Gibbs'
    criterion at the sharp edge, up to a pressure of about 2σ/h across the
    gap, and lets it over where that is exceeded, locally. The share is one
    number for the whole rim, so an overflow on one side of the dish lets
    oil over on the other side too, in proportion. The contact-line
    condition at the cover glass's edge (PLAN 18g-8) is what replaces it.
  */
  mixAdvect: `${HEAD}
@group(0) @binding(2) var src: texture_2d<f32>;
@group(0) @binding(3) var vel: texture_2d<f32>;
@group(0) @binding(4) var dst: texture_storage_2d<rgba32float, write>;
// The face velocity is built as phaseAdvect's is, for the same reasons: the
// oil's capillary force is as sharp at a drop's rim as the maze's.
@group(0) @binding(5) var<storage, read> pr: array<f32>;
${PACKED}
${RIM_SIDE}
fn mx(p: vec2i, n: i32) -> vec3f { return textureLoad(src, clamp(p, vec2i(0), vec2i(n - 1)), 0).rgb; }
fn mm(a: vec3f, b: vec3f) -> vec3f {
  return select(vec3f(0.0), select(max(a, b), min(a, b), a > vec3f(0.0)), a * b > vec3f(0.0));
}
/*
  The oil's own share (.r) is carried with superbee's slope, the soap and the
  acid with minmod's (Classic round five, PLAN 38w-27).

  What was seen: under Beat Squeeze and Plate Rock the colours washed out
  over a take. Measured in the app (Classic, beatSqueeze 0.6, plateRock 1.6,
  40 s): the share of the plate in an interface (0.1 < c < 0.9) went from
  0.07 on a still plate to 0.24–0.28 under the drive, the oil's level inside
  its bodies fell from 0.95 to 0.80, and the cells that read as a body
  (c > 0.9) from about 6900 to 2360. The bodies were turning into a wide
  smear of half oil, and half oil is drawn half bright.

  Why: minmod is the most diffusive of the TVD limiters, and a carried edge
  under a flow that crosses it at a slant loses about a cell of sharpness
  in tens of steps. The oil and the water do not mix: their interface is
  molecularly thin, and the only thing that ought to widen it is nothing at
  all (the interdiffusion of an oil in water is far below a cell in a show's
  length). The width minmod gives it is numerical error, and Cahn–Hilliard
  (mixMu, mixUpdate) restores the tanh profile only as fast as its mobility
  allows. Superbee is still TVD (no new extremum, no negative oil) and is
  the compressive one: a step stays a step. Its known fault, squaring off a
  smooth profile, does not arise for c, which is meant to be a step and
  which CH puts back into its tanh. The soap and the acid are smooth
  concentrations that really do spread, so they keep minmod.

  Measured, same run: superbee here, interface 0.11–0.14, bodies at
  0.88–0.90, 5070 body cells. Eight Cahn–Hilliard substeps a step as well
  gained a little more (0.09–0.12, 0.91–0.92, 6450) and were left out: they
  kept less of the oil's colour after 42 s (9250 against 10,400 at four),
  and they emptied the oil from under a bubble put down in it (0.149 left
  to 0.013, npm run bubbleair), the half of an owed item (15g-8e, the
  mix's carry taking the air) that the check reads as built and short.
  Superbee in the glass's drift shift too (driftShift) gained nothing and
  was left out.
  The oil's colour (oilDye, bodyAdvect) stays on minmod, and that was
  measured, not assumed. Carrying it with superbee too, so its edge would
  match the oil's, lost the oil's colour to the water four times as fast
  (the oil's own colour from 9200 to 5300 in 43 s, against 10,070 to 9250
  with minmod), and so did carrying the whole dye with superbee as well
  (10,530 to 6560). The colour did not follow Cahn–Hilliard's flux then,
  which moved the oil and not what is dissolved in it, so a sharper colour
  edge was left further from where CH put the oil's, and bodyPartition
  handed what it found astray to the water. The colour rides the oil's own
  fluxes now, through the carry (split.ts) and Cahn–Hilliard alike
  (oilDyeCarry.ts, PLAN 47z-1d-carry); this kernel's limiter was measured
  before that.
*/
fn sb(a: f32, b: f32) -> f32 {
  if (a * b <= 0.0) { return 0.0; }
  return sign(a) * max(min(2.0 * abs(a), abs(b)), min(abs(a), 2.0 * abs(b)));
}
fn lim(a: vec3f, b: vec3f) -> vec3f { return vec3f(sb(a.x, b.x), mm(a, b).yz); }
// The lip (above): the face a → a + e crosses the rim outward, with the flow's
// sign c, from a cell of the body (c ≥ ½, 18g-12). lipNet is the share of that
// outflow the lip lets over: off the thin gap 1 while the dish's cell is above
// the trough's pressure (p′ > 0) and 0 otherwise; on the thin gap mixVolumed
// (fluid.ts) swaps it for sub[31], the dish's net overflow (out − in)/out that
// carryCourant tallied over the rim's faces.
fn lipNet(d: vec2i, n: i32) -> f32 { return select(1.0, 0.0, packedAt(d.x, d.y, n) <= 0.0); }
fn lipShare(a: vec2i, e: vec2i, c: f32, n: i32) -> f32 {
  let ra = rimSide(a, f32(n));
  if (ra == rimSide(a + e, f32(n))) { return 1.0; }
  if (A.a.x > 0.5) { return 0.0; }
  let dish = select(a, a + e, ra);
  if ((c >= 0.0) == ra) { return 1.0; }
  if (mx(dish, n).r < 0.5) { return 0.0; }
  return lipNet(dish, n);
}
fn flux(a: vec2i, e: vec2i, n: i32) -> vec3f {
  let b = a + e;
  if (b.x < 0 || b.y < 0 || b.x >= n || b.y >= n || a.x < 0 || a.y < 0 || a.x >= n || a.y >= n) { return vec3f(0.0); }
  let t = vec2i(e.y, e.x);
  let va = textureLoad(vel, clamp(a - t, vec2i(0), vec2i(n - 1)), 0).xy + 2.0 * textureLoad(vel, a, 0).xy + textureLoad(vel, clamp(a + t, vec2i(0), vec2i(n - 1)), 0).xy;
  let vb = textureLoad(vel, clamp(b - t, vec2i(0), vec2i(n - 1)), 0).xy + 2.0 * textureLoad(vel, b, 0).xy + textureLoad(vel, clamp(b + t, vec2i(0), vec2i(n - 1)), 0).xy;
  let pa = packedAt(a.x, a.y, n);
  let pb = packedAt(b.x, b.y, n);
  let wide = 0.25 * ((pb - packedAt(a.x - e.x, a.y - e.y, n)) + (packedAt(b.x + e.x, b.y + e.y, n) - pa));
  let ve = dot(va + vb, vec2f(e)) * 0.125 + (wide - (pb - pa)) * f32(n) * A.b.z;
  let c = clamp(ve * A.b.y * f32(n), -0.45, 0.45);
  var f: vec3f;
  if (c >= 0.0) {
    let s = lim(mx(a, n) - mx(a - e, n), mx(b, n) - mx(a, n));
    f = c * (mx(a, n) + 0.5 * (1.0 - c) * s);
  } else {
    let s = lim(mx(b, n) - mx(a, n), mx(b + e, n) - mx(b, n));
    f = c * (mx(b, n) - 0.5 * (1.0 + c) * s);
  }
  return vec3f(f.r * lipShare(a, e, c, n), f.g, f.b);
}
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (!inGrid(id)) { return; }
  let p = vec2i(id.xy);
  let n = i32(S.n);
  let here = textureLoad(src, p, 0);
  let d = flux(p, vec2i(1, 0), n) - flux(p - vec2i(1, 0), vec2i(1, 0), n)
        + flux(p, vec2i(0, 1), n) - flux(p - vec2i(0, 1), vec2i(0, 1), n);
  let m = here.rgb - d;
  let out = vec4f(m.r, max(m.g, 0.0), m.b, here.a);
  textureStore(dst, p, select(vec4f(0.0), out, finite4(out)));
}`,

  /*
    Oil Bodies: the dye rides the flow the way the oil does (oilBodies).

    The dye is otherwise carried by a backtrace (macCormack), and the oil by
    the fluxes across each cell's faces (mixAdvect). Those are two different
    answers to where the liquid went, and over a stir they part: the oil's
    edge is in one place and its colour's edge a cell or two from it, and
    the colour is on the wrong side. So with Oil Bodies on, both shares of
    the dye (the plate's whole dye, and the oil's part of it, see
    bodyPartition) go through the same faces with the same fluxes as the oil,
    and a body's colour and its edge move as one.

    It is also the only way the dye survives the oil's own flow. The backtrace
    thins or thickens a cell by how much the flow spreads or gathers there
    (the Jacobian in macCormack), and the capillary flow's leftovers at the
    grid scale, which a collocated projection cannot see, spread and gather
    from one cell to the next; a thickening is held to the neighbourhood's
    most, a thinning is not, so every step lost a little. Measured in the lab
    (128², one oil drop with its colour, Oil Tension 0.5, 120 steps): 61% of
    the dye kept with the backtrace. Fluxes across faces are conservative
    whatever the flow does, and these are Rhie–Chow faces, which see the
    grid-scale part the projection cannot.

    A copy of mixAdvect over four channels, into the dye's own format, but
    with a different slope limiter (PLAN 1l, asked 2026-11-22: Galaxy looked
    like a blurry lens, not a sharp Hubble picture). mixAdvect's minmod takes
    the smaller of the two one-sided slopes, and wherever they differ much,
    which is at every edge of colour, it gives back first-order upwind, whose
    error is a diffusion of about ½|u|Δx(1 − c). At a look's speeds on a 192²
    grid that is near 1e-7 m²/s, about three hundred times what dye in water
    spreads by itself (D_MOLECULAR, 4e-10 m²/s, a Péclet number of some
    25 000 for a centimetre swirl): every edge the flow carried came out a
    ramp several cells wide, however fine the grid. This one uses the
    monotonized central limiter (van Leer's MC): the centred slope, held to
    twice either one-sided slope. It is still total-variation diminishing, so
    it makes no new peaks or dips and the flux makes and loses nothing, but
    it keeps second order in smooth colour and gives an edge twice the slope
    before it falls back. Measured with `npm run dyeedge` (three flat discs on
    Galaxy's thin gap, 128², two hundred steps of a solid swirl): part-full
    cells per full cell 0.713 with minmod, 0.541 with MC, 0.457 with
    superbee, against about 0.29 for a disc carried exactly and resampled.
    Superbee would be sharper still, but it is compressive: it steepens a
    smooth ramp into a step, so a soft wash of colour would square off into
    terraces, which is a look the liquid does not have. mixAdvect and the
    phase field are the other case: what they carry is an interface between
    two liquids that do not mix, where a sharp step is the real thing. PLAN
    1m left them on minmod until it was measured; both were, and both now
    take superbee (38w-27 for the oil's share, 9aa for the ferrofluid).
  */
  bodyAdvect: `${HEAD}
@group(0) @binding(2) var src: texture_2d<f32>;
@group(0) @binding(3) var vel: texture_2d<f32>;
@group(0) @binding(4) var dst: texture_storage_2d<DYE_FORMAT, write>;
@group(0) @binding(5) var<storage, read> pr: array<f32>;
${PACKED}
fn mx(p: vec2i, n: i32) -> vec4f { return textureLoad(src, clamp(p, vec2i(0), vec2i(n - 1)), 0); }
fn mm(a: vec4f, b: vec4f) -> vec4f {
  let l = min(min(2.0 * abs(a), 2.0 * abs(b)), 0.5 * abs(a + b));
  return select(vec4f(0.0), sign(a) * l, a * b > vec4f(0.0));
}
// Third-order piecewise parabolic reconstruction (Colella & Woodward 1984) with its monotone limiter.
// Returns the effective slope for q0 + dir * 0.5 * (1 - |c|) * s, falling back to 0 when s == 0 (extrema or mutant).
fn ppm(d: vec2i, e: vec2i, qm1: vec4f, q0: vec4f, qp1: vec4f, s: vec4f, dir: f32, cAbs: f32, n: i32) -> vec4f {
  if (all(s == vec4f(0.0))) { return vec4f(0.0); }
  let qm2 = mx(d - 2 * e, n);
  let qp2 = mx(d + 2 * e, n);
  let sm1 = mm(qm1 - qm2, q0 - qm1);
  let sp1 = mm(qp1 - q0, qp2 - qp1);
  var qL = 0.5 * (qm1 + q0) - (1.0 / 6.0) * (s - sm1);
  var qR = 0.5 * (q0 + qp1) - (1.0 / 6.0) * (sp1 - s);
  var dq = qR - qL;
  var q6 = 6.0 * (q0 - 0.5 * (qL + qR));
  let dq2 = dq * dq;
  let overL = dq * q6 > dq2;
  let overR = !overL & (-dq * q6 > dq2);
  qL = select(qL, 3.0 * q0 - 2.0 * qR, overL);
  qR = select(qR, 3.0 * q0 - 2.0 * qL, overR);
  dq = qR - qL;
  q6 = 6.0 * (q0 - 0.5 * (qL + qR));
  let eff = dq + dir * ((2.0 * cAbs - 1.0) / 3.0) * q6;
  let mono = ((qR - q0) * (q0 - qL) > vec4f(0.0)) & (s != vec4f(0.0));
  return select(vec4f(0.0), eff, mono);
}
fn flux(a: vec2i, e: vec2i, n: i32) -> vec4f {
  let b = a + e;
  if (b.x < 0 || b.y < 0 || b.x >= n || b.y >= n || a.x < 0 || a.y < 0 || a.x >= n || a.y >= n) { return vec4f(0.0); }
  let t = vec2i(e.y, e.x);
  let va = textureLoad(vel, clamp(a - t, vec2i(0), vec2i(n - 1)), 0).xy + 2.0 * textureLoad(vel, a, 0).xy + textureLoad(vel, clamp(a + t, vec2i(0), vec2i(n - 1)), 0).xy;
  let vb = textureLoad(vel, clamp(b - t, vec2i(0), vec2i(n - 1)), 0).xy + 2.0 * textureLoad(vel, b, 0).xy + textureLoad(vel, clamp(b + t, vec2i(0), vec2i(n - 1)), 0).xy;
  let pa = packedAt(a.x, a.y, n);
  let pb = packedAt(b.x, b.y, n);
  let wide = 0.25 * ((pb - packedAt(a.x - e.x, a.y - e.y, n)) + (packedAt(b.x + e.x, b.y + e.y, n) - pa));
  let ve = dot(va + vb, vec2f(e)) * 0.125 + (wide - (pb - pa)) * f32(n) * A.b.z;
  let k = A.b.y * f32(n);
  let c = clamp(ve * k, -0.45, 0.45);
  if (c >= 0.0) {
    var sp: vec4f;
    {
      let s = mm(mx(a, n) - mx(a - e, n), mx(b, n) - mx(a, n));
      sp = ppm(a, e, mx(a - e, n), mx(a, n), mx(b, n), s, 1.0, c, n);
    }
    let s = sp;
    return c * (mx(a, n) + 0.5 * (1.0 - c) * s);
  }
  var sp: vec4f;
  {
    let s = mm(mx(b, n) - mx(a, n), mx(b + e, n) - mx(b, n));
    sp = ppm(b, e, mx(a, n), mx(b, n), mx(b + e, n), s, -1.0, -c, n);
  }
  let s = sp;
  return c * (mx(b, n) - 0.5 * (1.0 + c) * s);
}
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (!inGrid(id)) { return; }
  let p = vec2i(id.xy);
  let n = i32(S.n);
  let d = flux(p, vec2i(1, 0), n) - flux(p - vec2i(1, 0), vec2i(1, 0), n)
        + flux(p, vec2i(0, 1), n) - flux(p - vec2i(0, 1), vec2i(0, 1), n);
  // Upwind and limited, but a cell whose faces together carry out more than
  // it holds goes under nothing and the floor makes colour (PLAN 19ak-38d-2e).
  // Every carry built from this one holds each face to its donor's share
  // (heldOutflow, wgsl/fluid/held.ts; the old plate's and the maze's since
  // PLAN 19ak-38d-2f), so the floor is only rounding.
  let out = max(textureLoad(src, p, 0) - d, vec4f(0.0));
  textureStore(dst, p, select(vec4f(0.0), out, finite4(out)));
}`,

  /*
    How far the step's flow carries anything across a face, at the most,
    in cells: for the carries' substeps in a thin gap (the plan below, and why).

    The face velocity is the thin carries' own (THIN_FACE, the faces the
    thin solve made conserve liquid), so the number is the Courant number
    the flux step itself would clamp, not an estimate of it. Each cell reads its east and north faces; a workgroup keeps its
    largest and hands one atomicMax to the buffer. A positive float's bits
    order as the float does, so the maximum of the bits is the bits of the
    maximum. A.b.y is the step's displacement and A.b.w the rest gap, as
    the carries take them. And it keeps the two faces it built, with the
    solve's P beside them, in \`faces\`, which every carry in the plan reads
    in place of building them again (PREBUILT_FACE, PLAN 52-13a-1).

    The faces that count are the dish's own, both cells inside its open
    rim (the mobility not negative, wgsl/thinGap.ts's hsPrep): the picture
    never shows past the rim, and what lies there is not the liquid between
    the glasses the substeps are for. Counted, it set them. Under Plate
    Rock's cover glass the colour the film carries out past the rim piles
    against the grid's wall (no face through the wall carries anything),
    heavier than the plate's mean, and the tilt drives that pile on toward
    the wall: the grid's corner cells went 1.7 cells a step where the dish
    went 0.6, and the cells on the rim against the wall 0.9 where the dish
    went 0.3, and they asked three substeps of every carry where the liquid
    inside asked one (lab, the checker of \`npm run rides\` 5b, full rock).
    Past the rim the carries still carry, each substep held to its 0.45 of
    a cell, so what lies there keeps every amount and goes no faster than
    that (PLAN 27a-6).

    And where the fastest face is (PLAN 47p-7c-2w-d-3). The number alone
    said Classic, Oil & Water and Clock Glass asked 20 to 154 cells a step
    on 384² under the band on the owner's MacBook Pro, up to 40% of the
    plate in a sixtieth of a second, which no liquid between two glasses
    does, and could not say which face read it. So beside the maximum each
    workgroup hands one atomicMax of a key: the Courant number on a log
    scale in the top 11 bits (128 to an octave, from 1/256 of a cell to
    256 cells, a step of half a percent) and the face below them, its cell
    and its axis (21 bits, a cell of every grid to 1024²; past that a cell
    of the grid halved until it fits). The largest key is the fastest face
    to within that half percent, and the plan reads what lies there.

    One kernel, two dispatches (PLAN 53-12d-3b): the plan below was its own
    pipeline (carryPlan) until 53-12d-3b folded it in here, the same way
    hsSmooth took level 0's smoother, to build one pipeline fewer on a new
    grid. The plan's dispatch is still its own, after
    this one in the same pass, so it still reads every workgroup's
    maximum; A.a.x tells the two apart (zero here, the substep's most in
    the plan). Its bindings come first and the ride (\`vel\`) last, so a
    check that binds the plan alone (\`npm run carryheld\`) binds what it
    always did and a blank for the ride.

    The plan (carryPlanOnce): how many substeps this step's carries take,
    decided on the GPU from the Courant number the pass above found, so a press is followed from its first
    step with nothing read back.

    The carries move an amount across each face, upwind and limited, and a
    face may carry no more than 0.45 of a cell in one go (the clamp in
    bodyAdvect). That is plenty for a stir, and nowhere near a hand on the
    glass: on a thin gap the app's Press thins the film by half in its first
    steps, and the liquid it squeezes out crosses up to 8 cells of a 384²
    solver a step even with the film closing as h³ (squeezeUpdate; 75 when
    it closed by subtraction), measured in the lab on Classic's clock.
    Clamped, the colour stayed where the liquid left it: the ring
    round a press went 42% of the way the displaced volume sends it, and
    when the glass came back up, slowly enough to be carried, it was drawn
    in past where it began. The fast stroke out and the slow stroke back
    were two different flows to the dye, so a press could never be undone.

    So the carries are split into n substeps of 1/n of the step each, n
    enough to keep every face under A.a.x of a cell. n is odd: one substep
    is run as always, then the rest in pairs, each pair from the read field
    to the write field and back, so the result lands in the same texture
    whatever n is and the encoder needs no count. Each pair is an indirect
    dispatch; a pair this step does not need is given no workgroups.
    A.a.y is the most substeps this step encoded (odd), A.a.z the
    workgroups across the grid, A.a.w the pairs encoded; A.b.y the most
    substeps the solver's grid takes (carrySubstepsAt) and A.b.z its pairs,
    after which carryClamped's slot sits (PLAN 47p-7c-2w-d: a step encodes
    the pairs the last steps asked for, carryPairsFor). `sub` is 1/n, n and
    the Courant number, for the carries and for a check to read.

    And two counts that only rise (PLAN 53-2), read back by the solver a
    frame late (`carryHeard` in src/gpu/fluid/reads.ts) for the governor
    and the checks: sub[3] the steps whose fastest face asked for more
    substeps than the plan holds (capped: each substep then carries over
    A.a.x of a cell), and sub[4] the steps where even the cap's substeps
    ask more than the flux step's clamp, A.b.x (clamped: the colour falls
    behind its liquid, as it did before the substeps, measured 30 to 90% of
    the way at 768² under a press). They are counts, not flags, so a read
    that comes back a frame or two late still sees every step it missed.
    And sub[5], short: the steps that asked more than the pairs encoded
    for them, carried in those (PLAN 47p-7c-2w-d-2), which the governor
    does not act on: the next steps encode more.

    And where (PLAN 47p-7c-2w-d-3): sub[6] this step's fastest face (its
    cell's index times two plus its axis, -1 for none), and the fastest
    the solver has carried, with what lay there on that step: sub[7] its
    Courant number, sub[8] its face, sub[9] the narrower of the face's two
    gaps over the rest gap (A.b.w), sub[10] how fast that gap was moving
    (the squeeze's rate, the two cells' mean, gap over the step's dt,
    below zero closing) and sub[11] how
    many cells within two of it are not the dish's liquid (past the rim or
    the air edge, the mobility below zero). A peak, not a step's: the
    readback lands one step in one to three, and the face that matters is
    the one that set the most substeps, which a sampled step would miss.
    The solver's own, so a new grid starts it again.

    And what made it (PLAN 47p-7c-2w-d-3b). The owner's MacBook Pro read
    Classic's fastest face at 428 cells a step on 512², a tenth of the
    radius from the middle, the gap at rest (0.99) and opening, no rim or
    air within two cells: none of the places the first read suspected (a
    pinch, the rim, the air edge). A liquid between two glasses at rest gap
    moves by the pressure's gradient, the forces laid on it before the
    solve, or what the step lays on after it (the tilt's slosh, the glass's
    drift, the ferrofluid's ride), and the face is the sum, so at the peak
    the plan keeps the parts apart: sub[12] counts the solver's steps and
    sub[13] is the step the peak came on (a grid move's first steps, or a
    show's), sub[14] the face as carried, sub[15] the solve's own face
    (hsGradient's, \`flow\`), both signed in cells a step, the difference
    what was laid on after the solve; sub[16] what the step's forces asked
    of the face before the solve took the divergence out (\`flowStar\`, u*
    with the oil's capillary flux, M·u* so in the gap's units, scaled as the
    face is), and sub[17], sub[18] the oil's share in the face's two cells
    (the mix's c, 0 with no oil): a face on an oil edge, where the capillary
    force sits, has two different shares.

    The MacBook Pro's third read (180 s a look) caught Classic's spike with
    those parts: 578.7 cells a step on 512², the solve's own face 1015.9
    from a u* of -14.7, in a closing film at 0.85 of rest with oil either
    side, 0.07 of the radius out. No press, pour or bubble lays that much
    liquid in a step (a kick's whole dent is a few hundred cells' worth over
    its whole rim), so either the solve left that cell far from conserving
    liquid or the flow runs round a loop the sources do not see. So the plan
    also keeps, at the peak, the solve's P and the mobility in the face's two
    cells (sub[19..22]) and each cell's four faces as the solve left them,
    outward, in cells a step (sub[23..26] the west cell's east, north, west,
    south; sub[27..30] the east or north cell's): a cell whose four sum to
    far more than its own dent did not conserve, and a pair of big faces in
    and out on the same line is a channel.
  */
  carryCourant: `${HEAD}
@group(0) @binding(2) var<storage, read_write> most: array<atomic<u32>>;
@group(0) @binding(3) var<storage, read_write> ind: array<u32>;
@group(0) @binding(4) var<storage, read_write> sub: array<f32>;
@group(0) @binding(5) var sq: texture_2d<f32>;
@group(0) @binding(6) var<storage, read> mob: array<f32>;
@group(0) @binding(7) var<storage, read> flow: array<vec4f>;
@group(0) @binding(8) var<storage, read> flowStar: array<vec2f>;
@group(0) @binding(9) var<storage, read_write> faces: array<vec4f>;
@group(0) @binding(10) var mixT: texture_2d<f32>;
@group(0) @binding(11) var vel: texture_2d<f32>;
${THIN_FACE}
${RIM_SIDE}
var<workgroup> wgMost: atomic<u32>;
var<workgroup> wgWhere: atomic<u32>;
var<workgroup> wgOut: atomic<u32>;
var<workgroup> wgIn: atomic<u32>;
// The rim's tally (lipShare): what one face p → p + e carries across the open
// rim this step, in cells (its Courant number), out of the dish or into it,
// in fixed point at RIM_TALLY_ONE a cell. A face's share is capped at four
// cells, which no planned carry reaches (CARRY_COURANT), so a ring of 2000
// faces at the cap still fits a u32 (8000 · 2^18 < 2^32).
const RIM_TALLY_ONE: f32 = 262144.0;
fn rimTally(p: vec2i, e: vec2i, v: f32, n: i32) {
  let rp = rimSide(p, f32(n));
  if (rp == rimSide(p + e, f32(n))) { return; }
  let o = clamp(select(v, -v, rp) * A.b.y * f32(n), -4.0, 4.0);
  if (o > 0.0) { atomicAdd(&wgOut, u32(o * RIM_TALLY_ONE)); }
  else { atomicAdd(&wgIn, u32(-o * RIM_TALLY_ONE)); }
}
fn faceCourant(a: vec2i, e: vec2i, v: f32, n: i32) -> f32 {
  let b = a + e;
  if (mob[a.x + a.y * n] < 0.0 || mob[b.x + b.y * n] < 0.0) { return 0.0; }
  return abs(v * A.b.y * f32(n));
}
${COURANT_KEY}
// The plan: one thread, after every workgroup of the Courant pass has handed in its maximum.
fn carryPlanOnce() {
  let c = bitcast<f32>(atomicLoad(&most[0]));
  let key = atomicLoad(&most[1]);
  // Ready for the next step's maximum.
  atomicStore(&most[0], 0u);
  atomicStore(&most[1], 0u);
  // The lip's share (lipShare): of what left the dish across the open rim
  // this step, the part that was the dish's net overflow, not water that came
  // back in elsewhere on the ring.
  let rimOut = f32(atomicLoad(&most[2]));
  let rimIn = f32(atomicLoad(&most[3]));
  atomicStore(&most[2], 0u);
  atomicStore(&most[3], 0u);
  sub[31] = select(0.0, clamp((rimOut - rimIn) / max(rimOut, 1.0), 0.0, 1.0), rimOut > 0.0);
  // Clamped as a float first: a float past u32's range has no defined conversion.
  let n = u32(clamp(ceil(c / A.a.x), 1.0, A.a.y)) | 1u;
  let w = u32(A.a.z);
  for (var k = 0u; k < u32(A.a.w); k++) {
    let on = 2u * k + 1u < n;
    ind[3u * k] = select(0u, w, on);
    ind[3u * k + 1u] = select(0u, w, on);
    ind[3u * k + 2u] = 1u;
  }
  // And carryClamped's, after all the solver's pairs: a step whose largest face asks past the clamp a substep (wgsl/fluid/held.ts, PLAN 19ak-38d-2g).
  let clamps = c / f32(n) > A.b.x;
  let at = 3u * u32(A.b.z);
  ind[at] = select(0u, w, clamps);
  ind[at + 1u] = select(0u, w, clamps);
  ind[at + 2u] = 1u;
  sub[0] = 1.0 / f32(n);
  sub[1] = f32(n);
  sub[2] = c;
  // Capped and clamped against the solver's most (A.b.y), what the grid can carry; short against what this step encoded (PLAN 47p-7c-2w-d).
  sub[3] += select(0.0, 1.0, ceil(c / A.a.x) > A.b.y);
  sub[4] += select(0.0, 1.0, c > A.b.x * A.b.y);
  sub[5] += select(0.0, 1.0, ceil(c / A.a.x) > A.a.y);
  // Where the fastest face was, and the fastest yet with what lay there (PLAN 47p-7c-2w-d-3).
  let g = i32(S.n);
  let s = courantShift(g);
  let k = key & 0x1FFFFFu;
  let cell = i32(k >> 1u);
  let ax = k & 1u;
  let p = vec2i((cell % (g >> s)) << s, (cell / (g >> s)) << s);
  let face = f32(p.x + p.y * g) * 2.0 + f32(ax);
  sub[6] = select(-1.0, face, key != 0u);
  sub[12] += 1.0;
  if (key != 0u && c > sub[7]) {
    let b = min(p + select(vec2i(1, 0), vec2i(0, 1), ax == 1u), vec2i(g - 1));
    let ga = textureLoad(sq, p, 0);
    let gb = textureLoad(sq, b, 0);
    var edge = 0.0;
    for (var j = -2; j <= 2; j++) { for (var i = -2; i <= 2; i++) {
      let q = clamp(p + vec2i(i, j), vec2i(0), vec2i(g - 1));
      edge += select(0.0, 1.0, mob[q.x + q.y * g] < 0.0);
    } }
    sub[7] = c;
    sub[8] = face;
    sub[9] = min(ga.r, gb.r) / A.b.w;
    sub[10] = 0.5 * (ga.g + gb.g);
    sub[11] = edge;
    // The parts, in cells a step: the face's velocity times what turns it into c.
    let i = p.x + p.y * g;
    let v = select(faces[i].x, faces[i].y, ax == 1u);
    let per = c / max(abs(v), 1e-30);
    sub[13] = sub[12];
    sub[14] = v * per;
    sub[15] = select(flow[i].x, flow[i].y, ax == 1u) * per;
    sub[16] = select(flowStar[i].x, flowStar[i].y, ax == 1u) * per;
    let md = vec2i(textureDimensions(mixT)) - 1;
    sub[17] = textureLoad(mixT, min(p, md), 0).r;
    sub[18] = textureLoad(mixT, min(b, md), 0).r;
    let j = b.x + b.y * g;
    sub[19] = flow[i].z;
    sub[20] = flow[j].z;
    sub[21] = mob[i];
    sub[22] = mob[j];
    for (var e = 0u; e < 2u; e++) {
      let q = select(p, b, e == 1u);
      let at = q.x + q.y * g;
      let o = 23u + 4u * e;
      sub[o] = flow[at].x * per;
      sub[o + 1u] = flow[at].y * per;
      sub[o + 2u] = select(0.0, -flow[at - 1].x, q.x > 0) * per;
      sub[o + 3u] = select(0.0, -flow[at - g].y, q.y > 0) * per;
    }
  }
}
${W} fn main(@builtin(global_invocation_id) id: vec3u, @builtin(local_invocation_index) li: u32) {
  // The plan's dispatch (A.a.x, the substep's most, is above zero; the Courant pass's is zero): one workgroup, its first thread. A uniform branch, so every thread of a workgroup takes it or none does.
  if (A.a.x > 0.0) {
    if (li == 0u) { carryPlanOnce(); }
    return;
  }
  // No early return: the barriers below have to be reached by the whole workgroup.
  if (li == 0u) { atomicStore(&wgMost, 0u); atomicStore(&wgWhere, 0u); atomicStore(&wgOut, 0u); atomicStore(&wgIn, 0u); }
  workgroupBarrier();
  if (inGrid(id)) {
    let p = vec2i(id.xy);
    let n = i32(S.n);
    var c = 0.0;
    var ax = 0u;
    // The faces themselves, kept for the step's carries (PREBUILT_FACE in shared.ts); nothing through the grid's wall.
    var east = 0.0;
    var north = 0.0;
    if (p.x + 1 < n) { east = thinFaceVel(p, vec2i(1, 0), n); c = max(c, faceCourant(p, vec2i(1, 0), east, n)); }
    if (p.y + 1 < n) { north = thinFaceVel(p, vec2i(0, 1), n); let cn = faceCourant(p, vec2i(0, 1), north, n); if (cn > c) { c = cn; ax = 1u; } }
    // And what all four of its faces carry out, summed, for the carries' held outflow (wgsl/fluid/held.ts, PLAN 19ak-38d-2e).
    var west = 0.0;
    var south = 0.0;
    if (p.x > 0) { west = thinFaceVel(p, vec2i(-1, 0), n); }
    if (p.y > 0) { south = thinFaceVel(p, vec2i(0, -1), n); }
    let out = max(east, 0.0) + max(north, 0.0) + max(west, 0.0) + max(south, 0.0);
    faces[p.x + p.y * n] = vec4f(east, north, flow[p.x + p.y * n].z, out);
    if (p.x + 1 < n) { rimTally(p, vec2i(1, 0), east, n); }
    if (p.y + 1 < n) { rimTally(p, vec2i(0, 1), north, n); }
    // A NaN fails this and counts as nothing: safeVel has already zeroed any such cell.
    if (c > 0.0) { atomicMax(&wgMost, bitcast<u32>(min(c, 1e30))); atomicMax(&wgWhere, courantKey(c, p, ax, n)); }
  }
  workgroupBarrier();
  if (li == 0u) {
    atomicMax(&most[0], atomicLoad(&wgMost));
    atomicMax(&most[1], atomicLoad(&wgWhere));
    let wo = atomicLoad(&wgOut);
    let wi = atomicLoad(&wgIn);
    if (wo > 0u) { atomicAdd(&most[2], wo); }
    if (wi > 0u) { atomicAdd(&most[3], wi); }
  }
}`,

  /*
    A field carried onto a new grid (PLAN 9w): the old solver's texture, read
    whole, written at this solver's size. A.a = (the old grid, this grid).

    Each new cell takes the mean of the old cells under it, weighted by how
    much of each it covers, which is the one resampling that keeps what the
    field holds: a cell's value times its area, summed over the plate, comes
    out the same on either grid to the last rounding. That matters because
    these fields are amounts. The ferrofluid's is how much of each cell it
    fills; the oil's is the same, and Cahn–Hilliard holds the total exactly
    from then on (npm run physics). A bilinear read would put a little more
    or less liquid on the plate at every move of the grid, and the governor
    moves it whenever the frame time crosses a rung.

    What it does not keep is an edge sharper than the coarser grid: going up,
    an edge that was one old cell wide is a step two or three new cells wide,
    which the field's own separation (phaseSeparate, mixRelax) narrows back
    to its own width in a few steps; going down, an edge narrower than a new
    cell is averaged into it, as it would be by any grid that size. Nothing
    is clamped: a mean of values between 0 and 1 is between them already.

    Reads by textureLoad, never a sampler, because the phase is r32float
    and not filterable on every device.
  */
  carryArea: `${HEAD}
@group(0) @binding(2) var src: texture_2d<f32>;
@group(0) @binding(3) var dst: texture_storage_2d<DYE_FORMAT, write>;
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  // Counted in integers, in old cells times the new grid: a new cell spans
  // [id·old, (id+1)·old) and an old one [k·new, (k+1)·new), so every
  // overlap is exact. In floats, a cell's edge 255 cells in was off by
  // about 1e-5 of a cell and so was its weight.
  let oldN = i32(A.a.x);
  let newN = i32(A.a.y);
  let me = vec2i(id.xy);
  if (me.x >= newN || me.y >= newN) { return; }
  let lo = me * oldN;
  let hi = lo + vec2i(oldN);
  let k0 = lo / newN;
  let k1 = min((hi - vec2i(1)) / newN, vec2i(oldN - 1));
  var sum = vec4f(0.0);
  for (var y = k0.y; y <= k1.y; y++) {
    let wy = min(hi.y, (y + 1) * newN) - max(lo.y, y * newN);
    for (var x = k0.x; x <= k1.x; x++) {
      let wx = min(hi.x, (x + 1) * newN) - max(lo.x, x * newN);
      sum += f32(wx * wy) * textureLoad(src, vec2i(x, y), 0);
    }
  }
  textureStore(dst, me, sum / (f32(oldN) * f32(oldN)));
}`,

  /*
    The glass's drift taken out of the flow the carries ride (PLAN 27a-1;
    fluid.ts, driftCells, says why): the velocity less A.a.xy, the drift in
    the velocity's units. What is left is the flow as seen from a frame
    going with the film, which the carries take in as many substeps as it
    needs; driftShift moves every carried field the rest of the way.
  */
  driftOff: `${HEAD}
@group(0) @binding(2) var vel: texture_2d<f32>;
@group(0) @binding(3) var dst: texture_storage_2d<DYE_FORMAT, write>;
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (!inGrid(id)) { return; }
  let v = textureLoad(vel, vec2i(id.xy), 0);
  textureStore(dst, vec2i(id.xy), vec4f(v.xy - A.a.xy, v.zw));
}`,

  /*
    A carried field moved with the glass's drift, A.a.xy cells (whole cells,
    each at most a sixteenth of the plate a sixtieth either way, driftMostOf: 8 on 128², 24 on 384², twice at thirty) and A.a.zw more (a fraction, at most half a
    cell either way): what driftOff took out of the flow.

    The whole cells are a shift, which is exact: nothing is interpolated,
    so a drift of three cells a step blurs nothing, where a carry would cut
    the step into eight substeps to move it and smear a little at each.
    The fraction is one step of the carries' own flux (bodyAdvect's upwind,
    limited, through every face alike at the fraction's Courant number),
    which is what a carry would do with it, in one pass where the carry
    would have needed two more substeps of the whole flow to stay under
    its 0.4 of a cell.

    At the grid's wall both do what the carries do there (no face through
    the wall carries anything; bodyAdvect's \`courant\`): what is carried
    into the wall piles up in the cell against it, and the cells it left on
    the far side are left empty. So every amount on the plate is kept, as
    across faces. \`at\` gathers a cell of the shifted field from the range
    [lo, hi] of cells that land in it, per axis: one cell inside, every
    cell carried past it for the cell against the wall, none for a cell the
    drift left.

    What is moved is what its carry moves, so A.b.x says which:
      0, an amount a cell, as bodyAdvect carries the colour, the poured
         liquids, the reaction and the species, floored at 0 as it does;
      1, the mix, as mixAdvect carries it: the oil (.g, floored), the
         oil's colour (.r) and the acidity (.b, signed: + acid, − base),
         and its chemical potential (.a) not carried at all;
      2, the ferrofluid's share of the column, which on a thin gap its
         carry keeps as a volume, c·h (phaseAdvect): the share times the
         gap is what moves, and what lands is divided by the gap it lands
         in, so where the gap varies (a press, a kick) the drift keeps the
         ferrofluid's volume as the carry it stands in for did.
    `3` is `mix`'s volume mode (`mixAdvect`'s `.r` moved as volume under `sq`, `.gb` as amounts).
    `sq` is the gap, read by 2 and 3.
  */
  driftShift: `${HEAD}
@group(0) @binding(2) var src: texture_2d<f32>;
@group(0) @binding(3) var sq: texture_2d<f32>;
@group(0) @binding(4) var dst: texture_storage_2d<DYE_FORMAT, write>;
/*
  The gap is read only for the ferrofluid's volume (2): a \`select\` reads
  both of its sides, so as one it loaded the gap at every cell of every
  field the drift moves.
*/
fn gapAt(q: vec2i) -> f32 {
  if (A.b.x > 1.5) { return max(textureLoad(sq, q, 0).r, 0.004); }
  return 1.0;
}
fn sources(j: i32, s: i32, n: i32) -> vec2i {
  var lo = j - s;
  var hi = j - s;
  if (j == n - 1) { hi = n - 1; }
  if (j == 0) { lo = 0; }
  return vec2i(max(lo, 0), min(hi, n - 1));
}
// The field moved by the whole cells, at q (clamped to the grid, as the carries read past it).
fn at(q0: vec2i, n: i32) -> vec4f {
  let q = clamp(q0, vec2i(0), vec2i(n - 1));
  let sx = sources(q.x, i32(round(A.a.x)), n);
  let sy = sources(q.y, i32(round(A.a.y)), n);
  var sum = vec4f(0.0);
  for (var y = sy.x; y <= sy.y; y++) {
    for (var x = sx.x; x <= sx.y; x++) {
      let v = textureLoad(src, vec2i(x, y), 0);
      let g = gapAt(vec2i(x, y));
      sum += select(v * g, vec4f(v.r * g, v.gba), A.b.x > 2.5);
    }
  }
  return sum;
}
fn mm(a: vec4f, b: vec4f) -> vec4f {
  return select(vec4f(0.0), select(max(a, b), min(a, b), a > vec4f(0.0)), a * b > vec4f(0.0));
}
/*
  Third-order PPM flux for amount fields (A.b.x < 0.5); the oil's share and
  the ferrofluid have their own steps, with superbee.
*/
fn facePpm(qm2: vec4f, qm1: vec4f, q0: vec4f, qp1: vec4f, qp2: vec4f, dir: f32, cAbs: f32) -> vec4f {
  let s = mm(q0 - qm1, qp1 - q0);
  if (A.b.x > 0.5) { return s; }
  if (all(s == vec4f(0.0))) { return vec4f(0.0); }
  let sm1 = mm(qm1 - qm2, q0 - qm1);
  let sp1 = mm(qp1 - q0, qp2 - qp1);
  var qL = 0.5 * (qm1 + q0) - (1.0 / 6.0) * (s - sm1);
  var qR = 0.5 * (q0 + qp1) - (1.0 / 6.0) * (sp1 - s);
  var dq = qR - qL;
  var q6 = 6.0 * (q0 - 0.5 * (qL + qR));
  let dq2 = dq * dq;
  let overL = dq * q6 > dq2;
  let overR = !overL & (-dq * q6 > dq2);
  qL = select(qL, 3.0 * q0 - 2.0 * qR, overL);
  qR = select(qR, 3.0 * q0 - 2.0 * qL, overR);
  dq = qR - qL;
  q6 = 6.0 * (q0 - 0.5 * (qL + qR));
  let eff = dq + dir * ((2.0 * cAbs - 1.0) / 3.0) * q6;
  let mono = ((qR - q0) * (q0 - qL) > vec4f(0.0)) & (s != vec4f(0.0));
  return select(vec4f(0.0), eff, mono);
}
fn face(am2: vec4f, am: vec4f, a: vec4f, b: vec4f, bp: vec4f, bp2: vec4f, c: f32) -> vec4f {
  if (c > 0.0) { return c * (a + 0.5 * (1.0 - c) * facePpm(am2, am, a, b, bp, 1.0, c)); }
  return c * (b - 0.5 * (1.0 + c) * facePpm(am, a, b, bp, bp2, -1.0, -c));
}
/*
  The flux through a cell's two faces along e at Courant number c: \`o\` to
  p + e, \`i\` from p − e, nothing through the grid's wall (as bodyAdvect).
*/
struct Faces { o: vec4f, i: vec4f }
fn faces(p: vec2i, e: vec2i, c: f32, n: i32, here: vec4f) -> Faces {
  if (c == 0.0) { return Faces(vec4f(0.0), vec4f(0.0)); }
  let back2 = at(p - 2 * e, n);
  let back = at(p - e, n);
  let on = at(p + e, n);
  let on2 = at(p + 2 * e, n);
  let far = at(p + select(3, -3, c > 0.0) * e, n);
  let q = p + e;
  let r = p - e;
  return Faces(select(vec4f(0.0), face(select(back2, far, c < 0.0), back, here, on, on2, far, c), q.x < n && q.y < n),
               select(vec4f(0.0), face(far, back2, back, here, on, select(on2, far, c > 0.0), c), r.x >= 0 && r.y >= 0));
}
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (!inGrid(id)) { return; }
  let n = i32(S.n);
  let p = vec2i(id.xy);
  let x = vec2i(1, 0);
  let y = vec2i(0, 1);
  let cx = clamp(A.a.z, -0.5, 0.5);
  let cy = clamp(A.a.w, -0.5, 0.5);
  let here = at(p, n);
  let fx = faces(p, x, cx, n, here);
  let fy = faces(p, y, cy, n, here);
  // Summed in the order the old kernel summed them: on SwiftShader the field is the same to the bit.
  let moved = here - (fx.o - fx.i + fy.o - fy.i);
  var out = max(moved, vec4f(0.0));
  if (A.b.x > 2.5) { out = vec4f(moved.r / gapAt(p), max(moved.g, 0.0), moved.b, textureLoad(src, p, 0).a); }
  else if (A.b.x > 1.5) { out = max(moved / gapAt(p), vec4f(0.0)); }
  else if (A.b.x > 0.5) { out = vec4f(moved.r, max(moved.g, 0.0), moved.b, textureLoad(src, p, 0).a); }
  textureStore(dst, p, select(vec4f(0.0), out, finite4(out)));
}`,
};

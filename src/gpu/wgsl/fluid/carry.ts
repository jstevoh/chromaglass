/**
 * The carries: semi-Lagrangian and MacCormack advection, the conserving carries
 * of the oil and the bodies, the substep plan a thin gap takes them in, a field
 * carried onto a new grid, and the glass's drift taken out.
 *
 * Kernels moved here from `wgsl/fluid.ts` as they were (PLAN 19ai-6); that file's
 * header says what the WGSL port changes everywhere, and `KERNELS` there is still
 * the one table every pass is asked for by name.
 */

import { HELD_WGSL } from './held';
import { RIM_SIDE } from './oil';
import { HEAD, PACKED, PREBUILT_FACE, THIN_FACE, W } from './shared';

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
  let up = select(mx(d + side, n) - mx(d, n), mx(d, n) - mx(d - side, n), ct >= 0.0);
  return 0.5 * ct * up;
}
`;

// Shared lip guard for mixAdvect and mixAdvectSub (`lavaround.mjs` patches `lipSealed` once).
const MIX_LIP = `${RIM_SIDE}
fn lipSealed() -> bool {
  if (A.a.x > 0.5) { return true; }
  return false;
}
fn lipOpenCheck(a: vec2i, e: vec2i, c: f32, n: i32) -> i32 {
  let ra = rimSide(a, f32(n));
  if (ra == rimSide(a + e, f32(n))) { return 0; }
  if (lipSealed()) { return 1; }
  return select(0, 2, (c >= 0.0) != ra);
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

    **The lip** (lipHolds): across the open rim the oil goes only with an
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
  */
  mixAdvect: `${HEAD}
@group(0) @binding(2) var src: texture_2d<f32>;
@group(0) @binding(3) var vel: texture_2d<f32>;
@group(0) @binding(4) var dst: texture_storage_2d<rgba32float, write>;
// The face velocity is built as phaseAdvect's is, for the same reasons: the
// oil's capillary force is as sharp at a drop's rim as the maze's.
@group(0) @binding(5) var<storage, read> pr: array<f32>;
${PACKED}
${MIX_LIP}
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
  (10,530 to 6560). The colour does not follow Cahn–Hilliard's flux, which
  moves the oil and not what is dissolved in it, so a sharper colour edge
  is left further from where CH puts the oil's, and bodyPartition hands
  what it finds astray to the water. The colour riding the oil's own fluxes
  (its concentration times the oil's flux, through the carry and CH alike)
  is the real fix, and PLAN 38w-29 holds it.
*/
fn sb(a: f32, b: f32) -> f32 {
  if (a * b <= 0.0) { return 0.0; }
  return sign(a) * max(min(2.0 * abs(a), abs(b)), min(abs(a), 2.0 * abs(b)));
}
fn lim(a: vec3f, b: vec3f) -> vec3f { return vec3f(sb(a.x, b.x), mm(a, b).yz); }
// The lip (above): the face a → a + e crosses the rim outward, with the flow's
// sign c, and the dish's cell behind it is not above the trough's pressure
// or is not the body's (under half oil: the interface's foot, 18g-12).
fn lipHolds(a: vec2i, e: vec2i, c: f32, n: i32) -> bool {
  let st = lipOpenCheck(a, e, c, n);
  if (st != 2) { return st == 1; }
  let dish = select(a, a + e, rimSide(a, f32(n)));
  return packedAt(dish.x, dish.y, n) <= 0.0 || mx(dish, n).r < 0.5;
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
  return vec3f(select(f.r, 0.0, lipHolds(a, e, c, n)), f.g, f.b);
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
    phase field keep minmod for now (PLAN 1m): what they carry is an
    interface profile that mixRelax and the phase field's own step hold to a
    set width, so a sharper limiter there would fight that relaxation rather
    than keep a real edge; whether it would help them is measured apart.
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
    let s = mm(mx(a, n) - mx(a - e, n), mx(b, n) - mx(a, n));
    return c * (mx(a, n) + 0.5 * (1.0 - c) * s);
  }
  let s = mm(mx(b, n) - mx(a, n), mx(b + e, n) - mx(b, n));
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
    3-channel (warm h*T+, cold h*T-, h) advection for carryHeat (47p-7c-2j),
    keeping exact PREBUILT_FACE + HELD_WGSL math over .xyz via direct L1 texture
    loads with zero workgroup barriers.
  */
  mixAdvectSub: `${HEAD}
@group(0) @binding(2) var src: texture_2d<f32>;
@group(0) @binding(3) var vel: texture_2d<f32>;
@group(0) @binding(4) var dst: texture_storage_2d<rgba32float, write>;
@group(0) @binding(5) var<storage, read> flow: array<vec4f>;
@group(0) @binding(6) var<storage, read> sub: array<f32>;
@group(0) @binding(7) var sq: texture_2d<f32>;
@group(0) @binding(8) var<storage, read> mob: array<f32>;
@group(0) @binding(9) var<storage, read> mixGap: array<f32>;
${PREBUILT_FACE}
${MIX_LIP}
var<workgroup> mSrc: array<vec4f, 144>;
var<workgroup> mGap0: array<f32, 100>;
var<workgroup> mGap1: array<f32, 100>;
var<workgroup> mAny: atomic<u32>;
var<workgroup> mFlag: u32;
fn mIdx(q: vec2i, base: vec2i) -> i32 {
  return clamp(q.y - base.y + 2, 0, 11) * 12 + clamp(q.x - base.x + 2, 0, 11);
}
fn gIdx(q: vec2i, base: vec2i) -> i32 {
  return clamp(q.y - base.y + 1, 0, 9) * 10 + clamp(q.x - base.x + 1, 0, 9);
}
fn mm(a: vec3f, b: vec3f) -> vec3f {
  return select(vec3f(0.0), select(max(a, b), min(a, b), a > vec3f(0.0)), a * b > vec3f(0.0));
}
fn sb(a: f32, b: f32) -> f32 {
  if (a * b <= 0.0) { return 0.0; }
  return sign(a) * max(min(2.0 * abs(a), abs(b)), min(abs(a), 2.0 * abs(b)));
}
fn lim(a: vec3f, b: vec3f) -> vec3f { return vec3f(sb(a.x, b.x), mm(a, b).yz); }
fn lipHolds(a: vec2i, e: vec2i, c: f32, base: vec2i, n: i32) -> bool {
  let st = lipOpenCheck(a, e, c, n);
  if (st != 2) { return st == 1; }
  let dish = select(a, a + e, rimSide(a, f32(n)));
  return tfP(dish, n) <= 0.0 || mSrc[mIdx(dish, base)].r < 0.5;
}
fn flux(a: vec2i, e: vec2i, base: vec2i, t0: f32, vol: bool, n: i32) -> vec3f {
  let b = a + e;
  if (b.x < 0 || b.y < 0 || b.x >= n || b.y >= n || a.x < 0 || a.y < 0 || a.x >= n || a.y >= n) { return vec3f(0.0); }
  let ve = thinFaceVel(a, e, n);
  let c = clamp(ve * A.b.y * sub[0] * f32(n), -0.45, 0.45);
  if (c == 0.0) { return vec3f(0.0); }
  let va = mSrc[mIdx(a, base)].xyz;
  let vb = mSrc[mIdx(b, base)].xyz;
  var f: vec3f;
  if (c >= 0.0) {
    let s = lim(va - mSrc[mIdx(a - e, base)].xyz, vb - va);
    f = c * (va + 0.5 * (1.0 - c) * s);
  } else {
    let s = lim(vb - va, mSrc[mIdx(b + e, base)].xyz - vb);
    f = c * (vb - 0.5 * (1.0 + c) * s);
  }
  var rFlux = f.r;
  if (vol) {
    let ga = gIdx(a, base);
    let gb = gIdx(b, base);
    let hf0 = 0.5 * (mix(mGap0[ga], mGap1[ga], t0) + mix(mGap0[gb], mGap1[gb], t0));
    let hf1 = 0.5 * (mGap1[ga] + mGap1[gb]);
    let co = clamp(ve * A.b.y * sub[0] * f32(n) * hf1 / hf0, -0.45, 0.45);
    var ro: f32;
    if (co >= 0.0) {
      let s = sb(va.r - mSrc[mIdx(a - e, base)].r, vb.r - va.r);
      ro = va.r + 0.5 * (1.0 - co) * s;
    } else {
      let s = sb(vb.r - va.r, mSrc[mIdx(b + e, base)].r - vb.r);
      ro = vb.r - 0.5 * (1.0 + co) * s;
    }
    rFlux = hf0 * co * ro;
  }
  return vec3f(select(rFlux, 0.0, lipHolds(a, e, c, base, n)), f.g, f.b);
}
${W} fn main(@builtin(global_invocation_id) id: vec3u, @builtin(local_invocation_id) local_id: vec3u, @builtin(workgroup_id) wg_id: vec3u) {
  let tid = local_id.y * 8u + local_id.x;
  let base = vec2i(wg_id.xy) * 8;
  let n = i32(S.n);
  var anyM = false;
  for (var k = tid; k < 144u; k += 64u) {
    let lx = i32(k % 12u) - 2;
    let ly = i32(k / 12u) - 2;
    let gp = clamp(base + vec2i(lx, ly), vec2i(0), vec2i(n - 1));
    let mv = textureLoad(src, gp, 0);
    mSrc[k] = mv;
    if (mv.x != 0.0 || mv.y != 0.0 || mv.z != 0.0) { anyM = true; }
  }
  if (anyM) { atomicStore(&mAny, 1u); }
  workgroupBarrier();
  if (tid == 0u) { mFlag = atomicLoad(&mAny); }
  if (workgroupUniformLoad(&mFlag) == 0u) {
    if (inGrid(id)) {
      let p = vec2i(id.xy);
      textureStore(dst, p, vec4f(0.0, 0.0, 0.0, mSrc[mIdx(p, base)].a));
    }
    return;
  }
  let vol = A.a.z > 0.5;
  if (vol) {
    for (var k = tid; k < 100u; k += 64u) {
      let lx = i32(k % 10u) - 1;
      let ly = i32(k / 10u) - 1;
      let qc = clamp(base + vec2i(lx, ly), vec2i(0), vec2i(n - 1));
      mGap0[k] = max(mixGap[qc.x + qc.y * n], 0.004) / A.b.w;
      mGap1[k] = max(textureLoad(sq, qc, 0).r, 0.004) / A.b.w;
    }
    workgroupBarrier();
  }
  if (!inGrid(id)) { return; }
  let p = vec2i(id.xy);
  let t0 = A.a.y * sub[0];
  let d = flux(p, vec2i(1, 0), base, t0, vol, n) - flux(p - vec2i(1, 0), vec2i(1, 0), base, t0, vol, n)
        + flux(p, vec2i(0, 1), base, t0, vol, n) - flux(p - vec2i(0, 1), vec2i(0, 1), base, t0, vol, n);
  let here = mSrc[mIdx(p, base)];
  var m = here.rgb - d;
  if (vol) {
    let gi = gIdx(p, base);
    let g0 = mix(mGap0[gi], mGap1[gi], t0);
    let g1 = mix(mGap0[gi], mGap1[gi], (A.a.y + 1.0) * sub[0]);
    m = vec3f((here.r * g0 - d.r) / g1, m.y, m.z);
  }
  let out = vec4f(m.r, max(m.g, 0.0), m.b, here.a);
  textureStore(dst, p, select(vec4f(0.0), out, finite4(out)));
}`,

  heatAdvectSub: `${HEAD}
@group(0) @binding(2) var src: texture_2d<f32>;
@group(0) @binding(3) var vel: texture_2d<f32>;
@group(0) @binding(4) var dst: texture_storage_2d<rgba16float, write>;
@group(0) @binding(5) var<storage, read> flow: array<vec4f>;
@group(0) @binding(6) var<storage, read> sub: array<f32>;
@group(0) @binding(7) var sq: texture_2d<f32>;
@group(0) @binding(8) var<storage, read> mob: array<f32>;
${HELD_WGSL}
var<workgroup> hSrc: array<vec3f, 144>;
var<workgroup> hVel: array<vec2f, 100>;
var<workgroup> hFlw: array<vec3f, 100>;
var<workgroup> hFX: array<vec3f, 72>;
var<workgroup> hFY: array<vec3f, 72>;
var<workgroup> hAny: atomic<u32>;
var<workgroup> hFlag: u32;
fn mm3(a: vec3f, b: vec3f) -> vec3f {
  let l = min(min(2.0 * abs(a), 2.0 * abs(b)), 0.5 * abs(a + b));
  return select(vec3f(0.0), sign(a) * l, a * b > vec3f(0.0));
}
fn heldFaceTile(a: vec2i, b: vec2i, ia: i32, ib: i32, sa: i32, stepS: i32, isX: bool, k: f32, n: i32) -> vec3f {
  if (a.x < 0 || a.y < 0 || b.x >= n || b.y >= n) { return vec3f(0.0); }
  let ve = select(hFlw[ia].y, hFlw[ia].x, isX);
  let c = clamp(ve * k, -0.45, 0.45);
  if (c == 0.0) { return vec3f(0.0); }
  let posC = c >= 0.0;
  let sb = sa + stepS;
  let qd = select(hSrc[sb], hSrc[sa], posC);
  if (all(qd <= vec3f(0.0))) { return vec3f(0.0); }
  let idon = select(ib, ia, posC);
  let stepT = select(12, 1, isX);
  let stepN = select(1, 12, isX);
  let ct = clamp(select(hVel[idon].x, hVel[idon].y, isX) * k, -0.45, 0.45);
  let va = hSrc[sa];
  let vb = hSrc[sb];
  var fd: vec3f;
  if (posC) {
    let s = mm3(va - hSrc[sa - stepT], vb - va);
    let up = select(hSrc[sa + stepN] - va, va - hSrc[sa - stepN], ct >= 0.0);
    fd = c * (va + 0.5 * (1.0 - c) * s - 0.5 * ct * up);
  } else {
    let s = mm3(vb - va, hSrc[sb + stepT] - vb);
    let up = select(hSrc[sb + stepN] - vb, vb - hSrc[sb - stepN], ct >= 0.0);
    fd = c * (vb - 0.5 * (1.0 + c) * s - 0.5 * ct * up);
  }
  let outS = hFlw[idon].z * k;
  let cap = max(qd, vec3f(0.0)) * (abs(c) / max(max(outS, abs(c)), 1e-20));
  return select(clamp(fd, -cap, vec3f(0.0)), clamp(fd, vec3f(0.0), cap), posC);
}
${W} fn main(@builtin(global_invocation_id) id: vec3u, @builtin(local_invocation_id) local_id: vec3u, @builtin(workgroup_id) wg_id: vec3u) {
  let tid = local_id.y * 8u + local_id.x;
  let base = vec2i(wg_id.xy) * 8;
  let n = i32(S.n);
  var anyNZ = false;
  for (var k = tid; k < 144u; k += 64u) {
    let lx = i32(k % 12u) - 2;
    let ly = i32(k / 12u) - 2;
    let gp = clamp(base + vec2i(lx, ly), vec2i(0), vec2i(n - 1));
    let hv = textureLoad(src, gp, 0).xyz;
    hSrc[k] = hv;
    if (any(hv > vec3f(0.0))) { anyNZ = true; }
  }
  if (anyNZ) { atomicStore(&hAny, 1u); }
  workgroupBarrier();
  if (tid == 0u) { hFlag = atomicLoad(&hAny); }
  if (workgroupUniformLoad(&hFlag) == 0u) {
    if (inGrid(id)) { textureStore(dst, vec2i(id.xy), vec4f(0.0)); }
    return;
  }
  for (var k = tid; k < 100u; k += 64u) {
    let lx = i32(k % 10u) - 1;
    let ly = i32(k / 10u) - 1;
    let qc = clamp(base + vec2i(lx, ly), vec2i(0), vec2i(n - 1));
    hVel[k] = textureLoad(vel, qc, 0).xy;
    let f = flow[qc.x + qc.y * n];
    hFlw[k] = vec3f(f.x, f.y, f.w);
  }
  workgroupBarrier();
  let kh = heldK(n);
  for (var k = tid; k < 72u; k += 64u) {
    let fx = i32(k % 9u) - 1;
    let fy = i32(k / 9u);
    let aE = base + vec2i(fx, fy);
    let iaE = (fy + 1) * 10 + (fx + 1);
    hFX[k] = heldFaceTile(aE, aE + vec2i(1, 0), iaE, iaE + 1, (fy + 2) * 12 + (fx + 2), 1, true, kh, n);

    let nx = i32(k % 8u);
    let ny = i32(k / 8u) - 1;
    let aN = base + vec2i(nx, ny);
    let iaN = (ny + 1) * 10 + (nx + 1);
    hFY[k] = heldFaceTile(aN, aN + vec2i(0, 1), iaN, iaN + 10, (ny + 2) * 12 + (nx + 2), 12, false, kh, n);
  }
  workgroupBarrier();
  if (!inGrid(id)) { return; }
  let p = vec2i(id.xy);
  let lid = vec2i(local_id.xy);
  let d = hFX[lid.y * 9 + lid.x + 1] - hFX[lid.y * 9 + lid.x]
        + hFY[(lid.y + 1) * 8 + lid.x] - hFY[lid.y * 8 + lid.x];
  let out = max(hSrc[(lid.y + 2) * 12 + (lid.x + 2)] - d, vec3f(0.0));
  let ok = (bitcast<u32>(out.x) & 0x7f800000u) != 0x7f800000u
        && (bitcast<u32>(out.y) & 0x7f800000u) != 0x7f800000u
        && (bitcast<u32>(out.z) & 0x7f800000u) != 0x7f800000u;
  textureStore(dst, p, select(vec4f(0.0), vec4f(out, 0.0), ok));
}`,

  /*
    How far the step's flow carries anything across a face, at the most,
    in cells: for the carries' substeps in a thin gap (carryPlan, and why).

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
  */
  carryCourant: `${HEAD}
@group(0) @binding(2) var vel: texture_2d<f32>;
@group(0) @binding(3) var<storage, read> flow: array<vec4f>;
@group(0) @binding(4) var<storage, read_write> most: array<atomic<u32>>;
@group(0) @binding(5) var sq: texture_2d<f32>;
@group(0) @binding(6) var<storage, read> mob: array<f32>;
@group(0) @binding(7) var<storage, read_write> faces: array<vec4f>;
${THIN_FACE}
var<workgroup> wgMost: atomic<u32>;
fn faceCourant(a: vec2i, e: vec2i, v: f32, n: i32) -> f32 {
  let b = a + e;
  if (mob[a.x + a.y * n] < 0.0 || mob[b.x + b.y * n] < 0.0) { return 0.0; }
  return abs(v * A.b.y * f32(n));
}
${W} fn main(@builtin(global_invocation_id) id: vec3u, @builtin(local_invocation_index) li: u32) {
  // No early return: the barriers below have to be reached by the whole workgroup.
  if (li == 0u) { atomicStore(&wgMost, 0u); }
  workgroupBarrier();
  if (inGrid(id)) {
    let p = vec2i(id.xy);
    let n = i32(S.n);
    var c = 0.0;
    // The faces themselves, kept for the step's carries (PREBUILT_FACE in shared.ts); nothing through the grid's wall.
    var east = 0.0;
    var north = 0.0;
    if (p.x + 1 < n) { east = thinFaceVel(p, vec2i(1, 0), n); c = max(c, faceCourant(p, vec2i(1, 0), east, n)); }
    if (p.y + 1 < n) { north = thinFaceVel(p, vec2i(0, 1), n); c = max(c, faceCourant(p, vec2i(0, 1), north, n)); }
    // And what all four of its faces carry out, summed, for the carries' held outflow (wgsl/fluid/held.ts, PLAN 19ak-38d-2e).
    var west = 0.0;
    var south = 0.0;
    if (p.x > 0) { west = thinFaceVel(p, vec2i(-1, 0), n); }
    if (p.y > 0) { south = thinFaceVel(p, vec2i(0, -1), n); }
    let out = max(east, 0.0) + max(north, 0.0) + max(west, 0.0) + max(south, 0.0);
    faces[p.x + p.y * n] = vec4f(east, north, flow[p.x + p.y * n].z, out);
    // A NaN fails this and counts as nothing: safeVel has already zeroed any such cell.
    if (c > 0.0) { atomicMax(&wgMost, bitcast<u32>(min(c, 1e30))); }
  }
  workgroupBarrier();
  if (li == 0u) { atomicMax(&most[0], atomicLoad(&wgMost)); }
}`,

  /*
    How many substeps this step's carries take, decided on the GPU from the
    Courant number carryCourant found, so a press is followed from its first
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
    A.a.y is the most substeps (odd), A.a.z the workgroups across the grid,
    A.a.w the pairs. `sub` is 1/n, n and the Courant number, for the
    carries and for a check to read.

    And two counts that only rise (PLAN 53-2), read back by the solver a
    frame late (`carryHeard` in src/gpu/fluid/reads.ts) for the governor
    and the checks: sub[3] the steps whose fastest face asked for more
    substeps than the plan holds (capped: each substep then carries over
    A.a.x of a cell), and sub[4] the steps where even the cap's substeps
    ask more than the flux step's clamp, A.b.x (clamped: the colour falls
    behind its liquid, as it did before the substeps, measured 30 to 90% of
    the way at 768² under a press). They are counts, not flags, so a read
    that comes back a frame or two late still sees every step it missed.
  */
  carryPlan: `${HEAD}
@group(0) @binding(2) var<storage, read_write> most: array<atomic<u32>>;
@group(0) @binding(3) var<storage, read_write> ind: array<u32>;
@group(0) @binding(4) var<storage, read_write> sub: array<f32>;
@compute @workgroup_size(1)
fn main() {
  let c = bitcast<f32>(atomicLoad(&most[0]));
  // Ready for the next step's maximum.
  atomicStore(&most[0], 0u);
  // Clamped as a float first: a float past u32's range has no defined conversion.
  let n = u32(clamp(ceil(c / A.a.x), 1.0, A.a.y)) | 1u;
  let w = u32(A.a.z);
  for (var k = 0u; k < u32(A.a.w); k++) {
    let on = 2u * k + 1u < n;
    ind[3u * k] = select(0u, w, on);
    ind[3u * k + 1u] = select(0u, w, on);
    ind[3u * k + 2u] = 1u;
  }
  // And carryClamped's, after the pairs: a step whose largest face asks past the clamp a substep (wgsl/fluid/held.ts, PLAN 19ak-38d-2g).
  let clamps = c / f32(n) > A.b.x;
  let at = 3u * u32(A.a.w);
  ind[at] = select(0u, w, clamps);
  ind[at + 1u] = select(0u, w, clamps);
  ind[at + 2u] = 1u;
  sub[0] = 1.0 / f32(n);
  sub[1] = f32(n);
  sub[2] = c;
  sub[3] += select(0.0, 1.0, ceil(c / A.a.x) > A.a.y);
  sub[4] += select(0.0, 1.0, c > A.b.x * A.a.y);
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
    each at most 8 either way) and A.a.zw more (a fraction, at most half a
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
  bodyAdvect's limited upwind flux through a face at Courant number c, from
  the four cells along it: am, a | b, bp. Only one of am and bp is read,
  by c's sign.
*/
fn face(am: vec4f, a: vec4f, b: vec4f, bp: vec4f, c: f32) -> vec4f {
  if (c > 0.0) { return c * (a + 0.5 * (1.0 - c) * mm(a - am, b - a)); }
  return c * (b - 0.5 * (1.0 + c) * mm(b - a, bp - b));
}
/*
  The flux through a cell's two faces along e at Courant number c: \`o\` to
  p + e, \`i\` from p − e, nothing through the grid's wall (as bodyAdvect).
  The five cells along the line are each read once, and of the two cells
  two away only the upwind one; the kernel this replaces called \`at\`
  once per use, twenty-one times a cell, two loads each (PLAN QA-25).
*/
struct Faces { o: vec4f, i: vec4f }
fn faces(p: vec2i, e: vec2i, c: f32, n: i32, here: vec4f) -> Faces {
  if (c == 0.0) { return Faces(vec4f(0.0), vec4f(0.0)); }
  let back = at(p - e, n);
  let on = at(p + e, n);
  let far = at(p + select(2, -2, c > 0.0) * e, n);
  let q = p + e;
  let r = p - e;
  return Faces(select(vec4f(0.0), face(back, here, on, far, c), q.x < n && q.y < n),
               select(vec4f(0.0), face(far, back, here, on, c), r.x >= 0 && r.y >= 0));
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

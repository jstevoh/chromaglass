/**
 * What every fluid pass is built from: the Sim and Args buffers, noise, the
 * bilinear and packed reads, a thin gap's faces, the workgroup line, and the
 * magnet's energy. Moved from `wgsl/fluid.ts` as they were (PLAN 19ai-6).
 */

import { SPIKE_PITCH, SPIKES_WGSL } from '../spikes';
import { FILM_H0 } from '../standing';
import { DISH_GAP_FIELD_UV, DISH_GAP_RANGE, OPEN_RIM } from '../../../lib/turntable';
import { halfStored } from '../halfStore';
import { GROOVE_ACROSS, GROOVE_DEPTH } from '../../fluid/constants';

const TAU = (2 * Math.PI).toFixed(6);

/**
 * What every pass gets: the grid, the step, and the forces. One buffer,
 * written once a step (the fields that change between passes of one step
 * travel in `Args`).
 */
export const SIM_STRUCT = /* wgsl */ `
struct Sim {
  n: f32,              // physical grid
  l: f32,              // logical grid the CPU works in (192)
  dt: f32,
  time: f32,
  disp: f32,           // velocity → uv displacement for advection
  visc: f32,
  turbScale: f32,
  holdCap: f32,        // the most Hold Apart may add in a step (HOLD_APART_CELLS in this unit, PLAN 18d-6); the music's eddies had the slot (PLAN 38u-5)
  tension: f32,        // Hold Apart's stress coefficient for the step (holdApartPull), 0 where dyes mix as dyes do
  thinGap: f32,        // 1 on a thin gap (PLAN 18a), 0 on legacy plate
  vibI: f32,
  vibF: f32,
  drip: f32,
  air: f32,
  smear: vec2f,
  damping: f32,
  heatAir: f32,        // the air's loss of the heat over the step, 2·h_air·s/C (heatSlots, PLAN 38f-3); kept exp(−that)
  maxSpeed: f32,
  evap: f32,
  sharp: f32,
  turbDetail: i32,
  // The lasting current.
  curDamp: f32,
  curBuoy: f32,
  curGrav: f32,
  cometX: f32,        // explicit constant flow force for comet effects
  meanD: f32,
  maxCur: f32,
  rock: vec2f,
  /*
    The two glasses, and how they sit together.

    plateCurve is the shape of the gap they leave at rest. Zero is two flats,
    perfectly parallel, which is what this modelled before and which no real
    pair of clock glasses is: negative makes them touch in the middle and
    open toward the rim, positive makes the rim the tight part and the liquid
    pool in the centre. It decides where dye gathers and which way a press
    throws it.

    gapSpring is how fast they come back apart, and gapMemory how long the
    squeeze that a press made outlives the press.
  */
  plateCurve: f32,
  gapSpring: f32,
  gapMemory: f32,
  cometY: f32,
  // Up the screen, in the plate: the dish is drawn turned, the room is not.
  up: vec2f,
  /*
    The other magnets: one per finger past the first on a touch screen, each
    at the first one's height and strength (x, y, height, strength; strength
    0 is none). The first stays in Args with the pass that uses it; these
    ride the Sim because every magnet pass reads them the same way.
  */
  mags: array<vec4f, 3>,
  // The magnet's radius, every one of them (magnetDisc.ts): Magnet Size's.
  magRadius: f32,
  // 1 where decayDye clears thin mist first (sparse dark looks only; lib/dyeTarget.ts).
  surfaceClear: f32,
  // The lamp's warming over the step for dye that takes all of it, I·dimmer·s/C in kelvin (heatSlots, PLAN 38f-3).
  lampHeat: f32,
  // The cover glass's gap on its liquid, in gap units, 0.03 at 2 mm (PLAN 38r-5, lib/cover.ts): the dome's mean.
  cover: f32,
  /*
    The oil's weight against the water, cold, in the dye's units (Oil
    Weight, oilRhoOf: −0.15 the mineral oil every oil look had), and how much
    more than the water it swells with heat, per unit of oil (OIL_EXPAND).
    PLAN 27f-9c: a lava lamp's wax is the oil, heavy cold and light warm.
  */
  oilRho: f32,
  oilExpand: f32,
  /*
    A standing plate's lamp: how far its glass draws a water cell's heat
    down in one step, π²κ·secs/h² on the step's real seconds and the gap
    (PLAN 27f-9e, constants.ts KAPPA_WAX), the heat kept exp(−that).
  */
  lampCool: f32,
  // ln of the oil's drag over water's, ρν against ν_water (Oil Thickness, constants.ts oilBodyLn, PLAN 38w-31): hsPrep's oilBody.
  oilVisc: f32,
  // The two faces' radiation over the step, 2εσ·s/C per K⁴ (heatSlots, PLAN 38f-3).
  heatRad: f32,
  // Phase Edge's double-well height W for the ferrofluid's Cahn–Hilliard (phaseWellOf, PLAN QA-33b-3): 1 from 0.3 to 0.75, the edge every saved look has.
  phaseWell: f32,
  // The plate's width in metres, 0.2 for the clock glass (FluidCore.dishMetres, PLAN 58-2): what a cell is in a real length, S.dish / S.n.
  dish: f32,
  // Grooved Glass, 0..1: how deep the channels pressed into the glass are (grooved(), PLAN 59-9). 0 is plain glass.
  groove: f32,
  // The gear drop's coil field (fluid/gear.ts, PLAN 53-22b): √N_Br, ±√|N_Ba|, χ and the length L they are counted in, in plate widths. L of 0 is no field.
  gear: vec4f,
};
@group(0) @binding(0) var<uniform> S: Sim;

/** What changes between the passes of one step: iteration constants and signs. */
struct Args {
  a: vec4f,            // jacobi's a, or another pass's four numbers
  b: vec4f,            // jacobi's 1/(1+4a), or four more
};
@group(0) @binding(1) var<uniform> A: Args;

/*
  Grooved Glass (PLAN 59-9): winding channels pressed into the glass, so the
  liquid runs along them and creeps over the land between.

  The owner, on a reference film: "the detailed flow of fluids through channels
  is awesome. Can we build that?" Nothing is painted and no force is added. The
  groove is only a rest gap that differs from place to place, and the thin
  gap's solve already moves liquid as h² (a film's mean speed under a given
  push) and carries h³ of it: at full depth a channel is 1.65 of the cover's
  gap and the land 0.35. A thick liquid pushed straight along would run up to
  (1.65/0.35)², 22 times, as fast in the channel; in these bends, at the
  default thickness, it measures 4 (npm run grooves). The mean stays the
  cover's, so the glass holds the liquid it held.

  The pattern is GROOVE_ACROSS stripes bent by three slow waves. The waves'
  slopes along x add up to 7.8, under the stripes' own 13, so the phase only
  grows across the dish at any height: no channel can close into a ring or end
  inside the glass, each one runs from rim to rim and has somewhere to flow
  to. (A noise field cut at a level looks as winding and is mostly closed
  pools.) At 13 across, a channel and its land are 8% of the dish, 30 cells at
  384, and never under 12 where the bends crowd them.
*/
fn grooveMap(uv: vec2f) -> f32 {
  let p = uv - vec2f(0.5);
  let turns = ${GROOVE_ACROSS.toFixed(1)} * p.x + 0.9 * sin(${TAU} * (1.3 * p.y + 0.17))
    + 0.5 * sin(${TAU} * (2.7 * p.y + 1.1 * p.x)) + 0.3 * sin(${TAU} * (5.1 * p.y - 2.3 * p.x + 0.4));
  return clamp(1.6 * sin(${TAU} * turns), -1.0, 1.0);
}
// A rest gap with the grooves in it. Plain glass (0) hands back the same number, so no look without them can move.
fn grooved(rest: f32, uv: vec2f, depth: f32) -> f32 {
  if (depth <= 0.0) { return rest; }
  return clamp(rest * (1.0 + ${GROOVE_DEPTH.toFixed(2)} * min(depth, 1.0) * grooveMap(uv)), ${DISH_GAP_RANGE[0]}, ${DISH_GAP_RANGE[1]});
}

fn uvOf(id: vec3u) -> vec2f { return (vec2f(id.xy) + 0.5) / S.n; }
fn inGrid(id: vec3u) -> bool { return id.x < u32(S.n) && id.y < u32(S.n); }
fn clampP(p: vec2i, n: f32) -> vec2i { return clamp(p, vec2i(0), vec2i(i32(n) - 1)); }
/*
  Past a thin gap's open rim: out at the rim's radius, or on the grid's own
  edge, where the inscribed rim meets the box's wall. The thin solve holds
  the air's pressure in both (hsPrep, PLAN 27a-1), so liquid that reaches
  either has left the dish, and whatever leaves with it is taken off the
  plate in the same cells: the species' rim (speciesSplat) and the colour's
  (decayDye), and the colour's spreading stops at the same edge (dyeDisperse).

  They took the radius alone, and so missed the edge: four strips of
  sixteen cells on a 128² plate, each a few cells either side of a point
  where the rim touches the wall, inside the radius but past the solve's
  rim, where the flow carried what it pushed out and nothing took it off.
  Flushing a dish of glycerine, a converged solve let out exactly the water
  poured (127.54 against 127.55, the lab's units, at 20 V-cycles a step), and
  still the glycerine left read 0.757 of the dish against the volume's
  0.750: the strips held 2.07 a cell, 0.99% of the dish's glycerine piled
  where it could not be seen and would never leave (PLAN 38r-15).
*/
fn pastOpenRim(p: vec2i) -> bool {
  let n = i32(S.n);
  return length((vec2f(p) + 0.5) / S.n - vec2f(0.5)) >= ${OPEN_RIM.toFixed(2)} || p.x == 0 || p.y == 0 || p.x == n - 1 || p.y == n - 1;
}
/** True when a thin-gap cell lies on/outside the open circular rim or grid edge, where pressure is unprojected. */
fn phaseOut(p: vec2i) -> bool { return S.thinGap > 0.5 && pastOpenRim(p); }
/*
  Whether all four numbers are finite, read off the exponent bits.

  The guards this replaces were x == x, which a compiler that assumes no NaN
  (fast math, as Metal's often does) folds to true and deletes, and which
  let an infinity through to the clamp after it, where inf * 0 made the NaN.
  A plate that went non-finite in one cell then stayed non-finite in every
  cell for good: Acid Trip, Solar Flare, Jellyfish Bloom, Boiling Point and
  Lacing Run were 36864 of 36864 cells NaN by their eighth second. The bits
  cannot be optimised away.
*/
fn finite1(x: f32) -> bool {
  return (bitcast<u32>(x) & 0x7f800000u) != 0x7f800000u;
}
fn finite2(v: vec2f) -> bool {
  let e = bitcast<vec2u>(v) & vec2u(0x7f800000u);
  return all(e != vec2u(0x7f800000u));
}
fn finite4(v: vec4f) -> bool {
  let e = bitcast<vec4u>(v) & vec4u(0x7f800000u);
  return all(e != vec4u(0x7f800000u));
}
/*
  Where things enter a step, not only where it ends.

  A seed that piles thirty splats into a cell arrives at many times the dye
  cap, and the tension force scales with that density and the square of the
  colour step beside it: on the first step, before decay had capped
  anything, the force could run the velocity past what its half-float
  texture holds, and an infinity there was the NaN that took the plate.

  The dye gets decay's own cap. The velocity does not get decay's speed
  limit: that is in the units of the end of the step, and applied at every
  write it froze the plate (the fastest cell fell from about 1 to 0.0028 on
  every preset). What a velocity write needs is only to stay finite and
  inside what rgba16float can hold, so the bound is an overflow guard,
  hundreds of times any real speed and far under 65504.
*/
const VEL_BOUND = 1000.0;
fn safeVel(v: vec4f) -> vec4f {
  if (!finite4(vec4f(v.xyz, 0.0))) { return vec4f(0.0); }
  let sp = length(v.xy);
  var o = v;
  if (sp > VEL_BOUND) { o = vec4f(v.xy * (VEL_BOUND / sp), v.z, v.w); }
  o.z = clamp(o.z, -VEL_BOUND, VEL_BOUND);
  return o;
}
fn capDye(d: vec4f) -> vec4f {
  if (!finite4(d)) { return vec4f(0.0); }
  var c = max(d, vec4f(0.0));
  if (c.a > 6.0) { c *= 6.0 / c.a; }
  return c;
}
`;

/**
 * Shared WGSL reader for `drainT` (`r32float`, or 1x1 blank when inactive).
 * Returns the effective hold fraction in [0, 1]: 1 while draining, ramping
 * smoothly to 0 over u in [0.95, 1.0] so rupture completes without flicker.
 */
export const FILM_DRAIN_READ_WGSL = /* wgsl */ `
fn filmDrainFactor(drainT: texture_2d<f32>, p: vec2i) -> f32 {
  let dims = vec2i(textureDimensions(drainT));
  if (dims.x <= 1) { return 1.0; }
  let u = textureLoad(drainT, clamp(p, vec2i(0), dims - 1), 0).r;
  return 1.0 - smoothstep(0.92, 0.99, u);
}
`;

/** Ashima/McEwan simplex noise, as the GLSL has it (`NOISE` in gpuFluid.ts). */
export const NOISE_WGSL = /* wgsl */ `
fn mod289v3(x: vec3f) -> vec3f { return x - floor(x * (1.0 / 289.0)) * 289.0; }
fn mod289v2(x: vec2f) -> vec2f { return x - floor(x * (1.0 / 289.0)) * 289.0; }
fn permute3(x: vec3f) -> vec3f { return mod289v3(((x * 34.0) + 1.0) * x); }
fn snoise(v: vec2f) -> f32 {
  let C = vec4f(0.211324865405187, 0.366025403784439, -0.577350269189626, 0.024390243902439);
  var i = floor(v + dot(v, C.yy));
  let x0 = v - i + dot(i, C.xx);
  var i1 = vec2f(0.0, 1.0);
  if (x0.x > x0.y) { i1 = vec2f(1.0, 0.0); }
  var x12 = x0.xyxy + C.xxzz;
  x12 = vec4f(x12.xy - i1, x12.zw);
  i = mod289v2(i);
  let p = permute3(permute3(i.y + vec3f(0.0, i1.y, 1.0)) + i.x + vec3f(0.0, i1.x, 1.0));
  var m = max(0.5 - vec3f(dot(x0, x0), dot(x12.xy, x12.xy), dot(x12.zw, x12.zw)), vec3f(0.0));
  m = m * m; m = m * m;
  let x = 2.0 * fract(p * C.www) - 1.0;
  let h = abs(x) - 0.5;
  let ox = floor(x + 0.5);
  let a0 = x - ox;
  m *= 1.79284291400159 - 0.85373472095314 * (a0 * a0 + h * h);
  var g: vec3f;
  g.x = a0.x * x0.x + h.x * x0.y;
  let gyz = a0.yz * vec2f(x12.x, x12.z) + h.yz * vec2f(x12.y, x12.w);
  g = vec3f(g.x, gyz.x, gyz.y);
  return 130.0 * dot(m, g);
}
`;

/**
 * Bilinear from a grid of size n, by uv, with textureLoad. The passes that
 * read a neighbour "one logical cell away" use this rather than a sampler:
 * the same arithmetic, and it asks nothing of the format (a 32-bit field can
 * only be filtered where `float32-filterable` exists).
 */
export const BILERP_N = /* wgsl */ `
fn bilerpN(t: texture_2d<f32>, uv: vec2f, n: f32) -> vec4f {
  let p = uv * n - 0.5;
  let i = floor(p);
  let f = p - i;
  let lo = vec2i(clamp(i, vec2f(0.0), vec2f(n - 1.0)));
  let hi = vec2i(clamp(i + 1.0, vec2f(0.0), vec2f(n - 1.0)));
  let a = textureLoad(t, vec2i(lo.x, lo.y), 0);
  let b = textureLoad(t, vec2i(hi.x, lo.y), 0);
  let c = textureLoad(t, vec2i(lo.x, hi.y), 0);
  let d = textureLoad(t, vec2i(hi.x, hi.y), 0);
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}
`;

/**
 * Reading a scalar field that is stored as two contiguous colour planes.
 *
 * Every kernel that touches one names its buffer `pr`, so this is a snippet
 * rather than a function taking a pointer — a pointer parameter would have to
 * pick an access mode, and the writers hold theirs `read_write` while the
 * readers hold theirs `read`.
 *
 * There is one copy because there is one chance to get it wrong. The layout is
 * checked once, on the GPU, by `pressureSelfTest` running a packed sweep beside
 * a row-major one and requiring the same field cell for cell — and anything
 * using this snippet inherits that proof. A second hand-written copy would not.
 */
export const PACKED = /* wgsl */ `
fn packedAt(x: i32, y: i32, n: i32) -> f32 {
  // Neumann at the wall: the value outside is the value at the edge, so the
  // gradient across it is zero. The clamp comes first and the colour after
  // it — a neighbour that clamps back into the grid can land on the reader's
  // own colour, which is what happens at x = 0 reading its left.
  let cx = clamp(x, 0, n - 1);
  let cy = clamp(y, 0, n - 1);
  let half = n / 2;
  return pr[((cx + cy) & 1) * n * half + cy * half + (cx >> 1)];
}
`;

/*
  A face's velocity on a thin gap, as the thin solve made it conserve liquid
  (wgsl/thinGap.ts), for the carries that move what the liquid holds across
  faces: the colour, the oil, the ferrofluid's volume (phaseAdvect) and the
  step's count of substeps (carryCourant).

  Since PLAN 18a-8 the face velocities are the flow's own state: hsGradient
  leaves each cell's east and north faces in `flow`, the velocity across
  each as the solve made it conserve liquid (its volume flux over the face's
  gap, the mean of its two cells'), and each cell's velocity is the mean of
  its two faces on each axis. So the face is one load, where before it was
  rebuilt from the two cells' h·u and the second difference of the solve's
  M_f·ΔP (a dozen loads, exact only because the cells were what the solve
  had left them).

  What the carries ride is not always the solve's own flow, though: the
  tilt's slosh is added after the solve, the glass's drift is taken off when
  the plate rides with the glass, and the ferrofluid rides its coherent
  drop's velocity (phaseVelocity). Each is a change to the cells' velocities,
  so each is laid onto the face as the mean of its two cells' change, h·Δu,
  over the face's gap; Δu is the ridden cell's velocity less the one
  hsGradient left, which is the mean of its faces rounded as the half float
  it was stored in (halfStored, ../halfStore.ts; quantizeToF16 until PLAN 46e-7e-5), so on a step with none of those the
  change is exactly nothing and the face is exactly the solve's.

  What the carries had before PLAN 15b: the two cells' velocities filtered
  [1 2 1] along the face, swapped back to the compact gradient with c·P
  (Rhie–Chow on the old solve's pressure). That is exact where the drag c is
  even, and a Finger is a solid in the solve, c forty times smaller inside
  the hand than outside it (hsPrep): across its rim those faces gathered
  liquid that was not there to gather (the pool lost 43% of itself in one
  stroke, `npm run fingerflow`'s check 7).

  Needs `vel` (the flow the carries ride), `flow` (hsGradient's faces, a
  vec4f a cell: its east face's velocity, its north's, and the solve's P
  there, zero past the open rim, for the oil's lip in mixAdvect), `sq`
  (the gap), `mob` (the mobility, zero in a bubble's core) and the rest gap
  in the expression given (A.b.w for the carries, A.a.w for phaseAdvect).
*/
export function thinFaceWith(restGap: string): string {
  return /* wgsl */ `
fn tfIn(q: vec2i, n: i32) -> bool { return q.x >= 0 && q.y >= 0 && q.x < n && q.y < n; }
fn tfGap(q: vec2i) -> f32 { return max(textureLoad(sq, q, 0).r, 0.004) / ${restGap}; }
// The solve's velocity through the face of cell q on the axis ax (0 east, 1 north); nothing past the grid.
fn tfFlow(q: vec2i, ax: i32, n: i32) -> f32 {
  if (!tfIn(q, n)) { return 0.0; }
  let f = flow[q.x + q.y * n];
  return select(f.y, f.x, ax == 0);
}
// The solve's P at a cell (zero past the open rim), which hsGradient keeps beside its faces.
fn tfP(q: vec2i, n: i32) -> f32 { return flow[clamp(q.x, 0, n - 1) + clamp(q.y, 0, n - 1) * n].z; }
${halfStored('tfHalf')}
// The cell's velocity on the axis as hsGradient stored it: the mean of its two faces, as a half float (halfStore.ts, PLAN 46e-7e-5).
fn tfCell(q: vec2i, ax: i32, n: i32) -> f32 {
  let back = select(vec2i(0, 1), vec2i(1, 0), ax == 0);
  return tfHalf(0.5 * (tfFlow(q, ax, n) + tfFlow(q - back, ax, n)));
}
// The velocity through the face a → a + e, both cells inside the grid.
fn thinFaceVel(a: vec2i, e: vec2i, n: i32) -> f32 {
  let b = a + e;
  // Nothing through a bubble's core, which the solve shut (hsPrep's standingLiquid, PLAN 15g-8d).
  if (mob[a.x + a.y * n] == 0.0 || mob[b.x + b.y * n] == 0.0) { return 0.0; }
  let ax = select(1, 0, e.x != 0);
  let s = f32(e.x + e.y);
  // The face is the east (north) face of whichever of the two cells lies west (south).
  let solve = s * tfFlow(select(a, b, s < 0.0), ax, n);
  let ha = tfGap(a);
  let hb = tfGap(b);
  let da = dot(textureLoad(vel, a, 0).xy, vec2f(e)) - s * tfCell(a, ax, n);
  let db = dot(textureLoad(vel, b, 0).xy, vec2f(e)) - s * tfCell(b, ax, n);
  return solve + (ha * da + hb * db) / (ha + hb);
}
`;
}
export const THIN_FACE = thinFaceWith('A.b.w');

/*
  The same faces, read where carryCourant left them (PLAN 52-13a-1), for the
  carries that run in the step's planned substeps.

  What was measured: on the Air at 768² the four substepped carries (the
  dye's two shares, the mix, the heat, and the surface's height) are about
  four fifths of a Classic step, and their cost follows the face, not the
  field. The heat carries half the dye's bytes and costs 0.6 of the dye's
  time; the species carried beside the colour doubled the bytes and added
  nothing (`npm run thick`, bodyAdvectPairSub above). thinFaceVel reads the
  ride on both sides, the solve's faces on three, the gap and the mobility
  on both: about nine loads a face, built twice a face (each of its cells
  builds its four), in every one of 13 to 33 substeps of every carry. None
  of what it reads changes between carryCourant and the step's last carry
  (the ride, hsFlow, the squeeze and the mobility are all final before the
  advect dye stage, which is why carryCourant can plan the substeps from
  them at all), so each face is the same number every time it is built.

  So carryCourant, which already works out every cell's east and north face
  to find the largest, keeps them: a vec4f a cell, its east face's
  velocity, its north's, the solve's P (tfP, for the oil's lip in
  mixAdvect), and what its four faces carry out summed (the held outflow's
  share, wgsl/fluid/held.ts, PLAN 19ak-38d-2e), in the binding the solve's
  faces had. Every carry in the
  plan reads its faces from there, four loads a cell where there were
  about thirty-six. Every face the carries use is built in the east or
  north direction from its west or south cell, by the same thinFaceVel with
  the same inputs, so the number is the one each carry built for itself:
  the carries are the same arithmetic, read from memory instead of done
  again. The one face read the other way (e negative) is the stored one
  negated, which is what thinFaceVel gives there too, bar the order a
  compiler may fuse its multiply and add in.

  Why a vec4f and not the rg32float the research note proposed: the mix's
  lip reads P beside the faces, and keeping the binding's type means each
  kernel changes in one place (`prebuiltFaces`), not in its bindings; the
  fourth float is the cost of that, 4 B a cell a substep. f32, not f16:
  the face's velocity sets every flux, and the carries conserve to the
  last bits of f32 (#1022).
*/
export function prebuiltFaceWith(restGap: string, withP = true): string {
  return /* wgsl */ `
fn tfIn(q: vec2i, n: i32) -> bool { return q.x >= 0 && q.y >= 0 && q.x < n && q.y < n; }
fn tfGap(q: vec2i) -> f32 { return max(textureLoad(sq, q, 0).r, 0.004) / ${restGap}; }${withP ? '\n// The solve\'s P at a cell (zero past the open rim), which carryCourant kept beside the faces.\nfn tfP(q: vec2i, n: i32) -> f32 { return flow[clamp(q.x, 0, n - 1) + clamp(q.y, 0, n - 1) * n].z; }' : ''}
// The velocity through the face a → a + e, both cells inside the grid, as carryCourant built it this step.
fn thinFaceVel(a: vec2i, e: vec2i, n: i32) -> f32 {
  let s = e.x + e.y;
  let w = select(a, a + e, s < 0);
  let f = flow[w.x + w.y * n];
  return f32(s) * select(f.y, f.x, e.x != 0);
}
`;
}
export const PREBUILT_FACE = prebuiltFaceWith('A.b.w');

/** A carry's kernel with THIN_FACE's rebuild swapped for the faces carryCourant kept (PREBUILT_FACE). */
export function prebuiltFaces(src: string, name: string): string {
  if (src.split(THIN_FACE).length !== 2) throw new Error(`${name} cannot read the step's faces: THIN_FACE is not in it once`);
  return src.replace(THIN_FACE, PREBUILT_FACE);
}

/** The same, sampled between cells, matching `bilerpN` exactly. */
export const PACKED_BILERP = /* wgsl */ `
fn packedBilerp(uv: vec2f, n: f32) -> f32 {
  let p = uv * n - 0.5;
  let i = floor(p);
  let f = p - i;
  let lo = vec2i(clamp(i, vec2f(0.0), vec2f(n - 1.0)));
  let hi = vec2i(clamp(i + 1.0, vec2f(0.0), vec2f(n - 1.0)));
  let ni = i32(n);
  let a = packedAt(lo.x, lo.y, ni);
  let b = packedAt(hi.x, lo.y, ni);
  let c = packedAt(lo.x, hi.y, ni);
  let d = packedAt(hi.x, hi.y, ni);
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}
`;

export const HEAD = SIM_STRUCT;
// phaseSeparate's and phaseGrid's blur of the ferrofluid (each defines raw()).
export const PHASE_MEAN3 = /* wgsl */ `
// The field blurred by the binomial [1 2 1]² kernel, which both cells of a
// pair read alike. The sharpening follows it: the kernel's response to a
// checkerboard is exactly zero, so one is never fed (a plain 3×3 mean passes
// a ninth of it, and the plate grew a checkerboard over the magnet).
fn mean3(p: vec2i, n: i32) -> f32 {
  var t = 0.0;
  for (var j = -1; j <= 1; j++) { for (var i = -1; i <= 1; i++) {
    let w = f32((2 - abs(i)) * (2 - abs(j)));
    t += w * clamp(raw(clamp(p + vec2i(i, j), vec2i(0), vec2i(n - 1))), 0.0, 1.0);
  } }
  return t / 16.0;
}
`;
export const W = '@compute @workgroup_size(8, 8)';

/*
  What a magnet under the glass does to the ferrofluid, as a drift velocity in
  plate widths a second. m = (x, y, height, strength), vmax the terminal speed.

  The force on a magnetisable liquid is not the field, it is the field's
  *gradient*: a soft magnetic fluid is pulled toward where the field is
  stronger, with a force density that goes as ∇|B|² (the linear, unsaturated
  case, which is where a hand-held magnet at a few centimetres sits). The
  magnet is a cylinder under the plate, pointing up (magnetDisc.ts, PLAN.md 9v;
  until then a dipole a height h below). Seen from a few of its widths off
  it is a dipole, so there |B|² ∝ (r² + 4h²) / (r² + h²)⁴, and its radial
  gradient is

      F(r) ∝ r (r² + 5h²) / (r² + h²)⁵

  toward the magnet. Three things follow, and all three are how a real one
  behaves: the pull is zero directly over the magnet (the liquid pools there
  rather than being yanked through a point), it peaks off-axis, and it
  falls away as the seventh power of distance, so lifting the magnet weakens
  it everywhere and fast. Closer in, within a few of its own widths, the
  field is the magnet's own shape, worked out exactly, not a point's.

  And it does not care which way up the magnet is. A ferrofluid is
  magnetised *by* the field, so its moment always lines up with it and both
  poles attract. (The old model pushed the liquid away with the magnet
  flipped, which no ferrofluid does.)

  The force density is φ ∇ψ, with ψ this energy (times the liquid's
  susceptibility), and it acts on the liquid: the ferrofluid can only go
  where the water it displaces goes. See phaseForce.
*/
/*
  Where a magnet stands the ferrofluid up into domes (wgsl/standing.ts, PLAN
  §9t), the layer's own film moves it there: tension, gravity, the field's
  lift and the glass's wetting, on its thickness, with a cell past full a
  dome. The plate's own keeping of the ferrofluid (the separation's
  sharpening and grid filter, Cahn–Hilliard, the maze's flow, the magnet's
  pull and the advection) would pull every dome back down to full and pack
  the pool, which is the area-keeping layer the film replaces. So each
  exchange between two cells is weighted by how far neither is under the
  film (stand, its window): the same weight read from both sides, so what
  moves is still conserved. The cap at full is raised under it instead
  (phaseRelax). The advection is the one exception: it still carries the
  layer's mean there, which the film does not move (phaseAdvect, carried).
  stand is 0 wherever no film runs and the weight exactly 1, so every
  other look is as it was, to the bit.
*/
export const STAND_ASIDE = /* wgsl */ `
fn aside(p: vec2i, q: vec2i, n: f32) -> f32 {
  return 1.0 - max(textureLoad(stand, clampP(p, n), 0).r, textureLoad(stand, clampP(q, n), 0).r);
}`;
/** Shared ceiling helper: 1.0 outside standing spikes, or the cover-glass gap ceiling under a full standing film. */
export const PHASE_TOP = /* wgsl */ `
fn phaseGap(p: vec2i) -> f32 {
  return select(S.cover, max(textureLoad(sq, p, 0).r, 0.004), S.thinGap > 0.5);
}
fn phaseTopAt(gRaw: f32, st: f32) -> f32 {
  let g = select(S.cover, gRaw, S.thinGap > 0.5);
  let ft = max(1.0, ((g * ${DISH_GAP_FIELD_UV / (SPIKE_PITCH / (2 * Math.PI))} - 0.03) / ${FILM_H0}) * (S.cover / g));
  return select(1.0, ft, st > 0.99);
}
fn phaseTop(p: vec2i) -> f32 {
  return phaseTopAt(max(textureLoad(sq, p, 0).r, 0.004), textureLoad(stand, p, 0).r);
}
`;

/*
  The gear drop's static crossed field, as the pressure it puts across the
  ferrofluid's edge (PLAN 53-22b; the physics, the units and why it is
  written at the edge are in fluid/gear.ts). h is the field in units where
  |h|² is the Kelvin potential Ψ over τ/L: the coils' part √N_Br r pointing
  outward, the wire's ±√|N_Ba| / r going round, r in L from the plate's
  middle. Inside the wire (GEAR_WIRE of L) its field falls linearly to
  nothing at the axis, as inside any conductor carrying a uniform current.

  gearPull is the bracket of gear.ts: Ψ, plus the step in magnetisation's
  pull χ (h·n)², n the edge's normal, read from the slope g it is handed as
  (h·g)² / |g|² (GEAR_EDGE only keeps a flat cell, where there is no normal
  and nothing to push, from dividing by nothing). Less `round`, what the
  bracket is everywhere on a round drop of radius L: N_Br (1 + χ) + N_Ba.
  A constant along the edge is a pressure and moves no liquid, so taking it
  out changes no flow; it is taken out because phaseCapillary caps a cell's
  force, and at the check's strong arm the constant is 75 beside the few
  units that tell a tooth's tip from its root, so the cap cut the whole edge
  to one size and no tooth grew (measured: the drop stayed round at N_Br 37
  until this line went in).

  Returned per cell of L (S.gear.w * n cells), so phaseCapillary multiplies
  it by the same pull as its curvature and the two Bond numbers are ratios
  to the tension this plate's ferrofluid has, at any grid.
*/
export const GEAR_WGSL = /* wgsl */ `
const GEAR_WIRE = 0.25;
const GEAR_EDGE = 1e-12;
fn gearH(cell: vec2f, n: f32) -> vec2f {
  let r = (cell - 0.5 * n) / (S.gear.w * n);
  return S.gear.x * r + S.gear.y * vec2f(-r.y, r.x) / max(dot(r, r), GEAR_WIRE * GEAR_WIRE);
}
fn gearPull(cell: vec2f, n: f32, g: vec2f) -> f32 {
  let h = gearH(cell, n);
  let hn = dot(h, g);
  let round = S.gear.x * S.gear.x * (1.0 + S.gear.z) + S.gear.y * S.gear.y;
  return (dot(h, h) + S.gear.z * hn * hn / max(dot(g, g), GEAR_EDGE) - round) / (S.gear.w * n);
}
`;

export const MAGNET_WGSL = /* wgsl */ `
// The magnetic energy density a magnet under the glass sets up in the plate,
// up to its constant. m = (x, y, height, strength); its field B is the
// magnet's (magnetDisc.ts) times the strength, on the scale where the hand's
// magnet pressed to the glass is 0.9 (magnetShare, spikes.ts).
//
// And the liquid saturates. A ferrofluid's magnetisation follows a Langevin
// curve: in a weak field it grows with the field, so the energy goes as B²;
// in a strong one every particle is already aligned and it stops growing, so
// the energy goes as B. A hand magnet a few centimetres off is well into the
// second, which is why ψ = B² / (1 + B/Bs): quadratic far away, linear close
// in. Without it the pull right over the magnet was a spike hundreds of times
// the pull a little way off, which no real ferrofluid feels.
//
// Bs is a field, on the same scale as B (PLAN.md 9v): see magnetFieldEnergy
// in spikes.ts, which the solver and npm run disc share.
/*
  The hand's magnet in the solver (spikesClose below; phaseMu). Under it the
  layer stands up into domes, which the film does (wgsl/standing.ts, PLAN
  §9t); this is what the hand's field does past them, where its fingers grow.

  FINGER_REPEL: how many times more the dipoles repel under a magnet close
  enough to raise domes. Rendered in the lab (a pool poured past the domes'
  reach, 384², six seconds, on Classic's settings while the hand's push
  still ran there too; it runs only under a Labyrinth now, fluid.ts
  HAND_SCREEN): at 1 the fingers are black with round tips; at 0 they
  stopped as stubs a finger's width long, and at 5 went out as haze.

  STRIPE_CURVE: see phaseMu, where the double well is steepened for the
  push.

  What was here before the film: wells in μ on spikes.ts's ring lattice
  (SPIKE_WELL 2), the dipoles' repulsion five times over among them
  (SPIKE_REPEL) and the double well steepened 2.5 times (SPIKE_SHARP), so a
  plan view that cannot stand up would pack the pool into domes where the
  lattice put them. The film raises them where the layer does instead.
*/
const STRIPE_CURVE = 0.52;
const FINGER_REPEL = 1.0;
fn magnetRadius() -> f32 { return S.magRadius; }
fn magnetEnergy(uv: vec2f, m: vec4f) -> f32 {
  return magnetFieldEnergy(magnetShare(uv, m));
}
/*
  All the magnets: the one in Args and the fingers' (S.mags). Their fields
  add as vectors and the energy is the sum's (PLAN 38k). Until 38k each
  magnet's energy was added, |B₁|² + |B₂|², which drops the cross term
  2 B₁·B₂: between two like-poled fingers their B_z add, so the field there
  is up to twice either's and the liquid is pulled in between them, where
  the sum of energies drew no such ridge; beside a magnet another's B_ρ
  can cancel its own. The magnets are all poled the same way, as a hand's
  would be. One magnet reads exactly as it did (magnetDiscFieldVec).
*/
fn magnetsEnergy(uv: vec2f, m: vec4f) -> f32 {
  return magnetFieldEnergy(magnetsShare(uv, m, S.mags));
}
${SPIKES_WGSL}
/*
  How far into spikes the closest magnet is on its own axis: 0 for every
  look's own magnet, 1 for the Magnet tool pressed up under the glass. What
  turns the magnet's own push on (phaseMu), and how much of it moves the
  liquid only by flow.
*/
fn spikesClose(m: vec4f) -> f32 {
  var bz = abs(magnetsVec(m.xy, m, S.mags).z);
  for (var k = 0; k < 3; k++) {
    if (S.mags[k].w > 0.0) {
      bz = max(bz, abs(magnetsVec(S.mags[k].xy, m, S.mags).z));
      bz = max(bz, abs(magnetsVec(0.5 * (m.xy + S.mags[k].xy), m, S.mags).z));
    }
  }
  return smoothstep(SPIKE_ONSET, SPIKE_FULL, bz);
}
`;

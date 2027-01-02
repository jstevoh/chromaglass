/**
 * The plate as a Hele-Shaw cell (PLAN §18a): the flow between two glasses.
 *
 * What was there, and why it had to go. The solver's velocity was damped by a
 * per-step factor and then clamped to `MAX_SPEED` in `decayVel`, and 99.7% of
 * the dyed cells sat at that clamp (docs/evaluation-2026-09.md). So nothing the
 * liquid was pushed by lasted past the step it was pushed in: the colour rode
 * the noise added after the pressure solve and a half-resolution current kept
 * beside the field to get some memory back, and every tool moved the colour by
 * a hand-written carry because the flow could not.
 *
 * What a plate of liquid between two glasses actually is. When the gap h is
 * small against the plate, the flow across the gap is a parabola (Poiseuille),
 * and averaged over the gap the in-plane velocity obeys
 *
 *     ρ ∂u/∂t = −∇p + f − (12μ / h²) u,        ∇·(h u) = −∂h/∂t,
 *
 * the second being only that liquid is conserved: where the glasses close, the
 * liquid between them has to leave sideways. The drag term is the glass itself,
 * the shear across the gap, and its time ρh²/12μ is the plate's memory: about
 * a third of a second for water in the plate's 2 mm gap (PLAN 38r; three
 * seconds in the 6 mm gap it had before), a hundredth for a light oil,
 * nothing at all for glycerine. That is what decides how long a push lasts, and
 * the clamp was standing in for it.
 *
 * The step, as these kernels take it:
 *
 *   1. `hsPrep`: every force of the step (the magnet, the mix, the stirring)
 *      was written by kernels that were tuned as one step's velocity, because
 *      one step was all a velocity lasted. Here each is read as the speed that
 *      force drives the liquid to against the glass at the plate's rest gap
 *      (its terminal velocity there), which is the same number with the drag
 *      time put back: the force is k₀·(that speed), with k₀ = 12ν/h₀², and a
 *      step adds k₀·Δt of it. So a look's forces keep their size on an open
 *      plate, take the drag time to get there and to fade, and, being forces
 *      and not speeds, move the liquid less where the gap is tight (as h²,
 *      the Darcy mobility of a body force). Since 18a-2 the body forces (the
 *      magnet, the mix, Rain Drip's heavy colour and Updraft's shear, which
 *      `hsBody` adds) are read against the default liquid's k₀ rather than
 *      this one's, so a thick liquid answers them slowly; the look's stirring
 *      keeps this liquid's k₀, a dial; and a sliding glass (Glass Smear) is a
 *      drag toward its speed, not a force (hsPrep says each). Then the drag, implicitly, cell by
 *      cell: c = 1/(1 + kΔt) with k = 12ν/h², so a thick liquid in a tight gap
 *      stops at once and a thin one in a deep gap coasts.
 *   2. `hsDivergence`: what the flux h·c·u* would pile up or drain, and what
 *      the gap closing pushes out (−∂h/∂t, the press).
 *   3. The pressure that makes the flux conserve liquid, ∇·(M∇p) = ∇·(M u*) +
 *      ∂h/∂t, with the mobility M = h·c: h³/12μ once the drag dominates, the
 *      Reynolds equation for a squeeze film. A variable-coefficient multigrid
 *      (`hsSmooth` and `hsRestrict`, each one kernel for level 0 and the
 *      coarse levels, `hsCoarsen`, `hsProlong`), face coefficients as harmonic means, which
 *      is the mean that gets a flux through two cells in series right.
 *   4. `hsGradient`: u = c u* − M∇p / h, the correction taken face by face so
 *      a step in the gap moves the flux the way a step in a pipe would.
 *
 * What the step no longer does. The old solver projected, carried the velocity
 * along itself (semi-Lagrangian), and projected again to take out what the carry
 * put back. The second projection was only there for the carry, and the carry is
 * the inertial term ρ(u·∇)u, which in a gap is weighed against the drag, not
 * against viscosity across the plate: their ratio is the reduced Reynolds number
 * Re·h/L. For the oils and anything thicker it is under a tenth at the plate's
 * speeds, so the drag has taken a push long before the push has carried itself
 * anywhere, and dropping the carry costs nothing a person can see. For water in
 * the 2 mm middle of the plate it is near 0.2 (it was near 2 in the 6 mm gap
 * before PLAN 38r: it goes as h²), so even a water look loses little; a
 * plate opened past rest (the ceiling is 4 mm, near 0.9) keeps less inertia
 * than real water would. That is a shortcut kept for the step's
 * time (an advection and a projection, the largest part of it), and PLAN §18a
 * has it as its own item to measure on the Water looks.
 * The ferrofluid's share of the carry is taken (phaseMomentum, wgsl/fluid.ts):
 * its drag time in the rest gap is 0.07 s (0.6 s in the 6 mm gap before
 * PLAN 38r), so a drop dragged at the hand's speed
 * outran its own momentum and fell behind the magnet (PLAN 29c).
 *
 * And the rim is open. The old projection was a closed box, so every source
 * had to be balanced by a uniform sink over the whole plate, and a press pushed
 * nothing anywhere in particular (and a variable mobility could not show:
 * docs/physics-plan.md, "What is not here"). The dish is the plate's inscribed
 * circle (the picture never shows its corners), so past it the liquid is at the
 * air's pressure, p = 0, and what a press squeezes out leaves across the rim
 * and comes back when the glass lifts, as it does between two real glasses.
 *
 * Level 0's mobility is one buffer, row-major, one number a cell, negative on
 * the open cells past the rim: the sign is the boundary and the size is still
 * the cell's mobility, which the face beside it needs. The coarse levels keep
 * a coefficient a face instead (hsCoarsen says why) and a sign a cell.
 */

import { HAND_GRIP } from '../../lib/handSolid';
import { DISH_GAP_FIELD_METRES, OPEN_RIM } from '../../lib/turntable';
import { THIN_FACE_WGSL, thinRimWgsl } from './thinFace';
import { WATER_NU, GLYCERINE_LN_NU, THERMAL_ROOM_C, THERMAL_GLYCERINE_B, THERMAL_GLYCERINE_T0, THERMAL_OIL_E } from '../../lib/liquidProps';
import { thinWarmKernels } from './thinWarm';
import { thinKrylovKernels } from './thinKrylov';
import { thinCoarseKernels } from './thinCoarse';
import { FACE_STAR } from './thinFlow';
import { halfStored } from './halfStore';
import { CAP_FACE_FLUX } from './fluid/capFace';
import { BOTTLE_RIM } from '../fluid/bottle';
import { POURED_SHEAR_BINDING, POURED_SHEAR_STEP, SHEAR_THIN_BINDING, SHEAR_THIN_STEP } from './thinShear';
import { ODD_HALL_FACE_STEP, ODD_HALL_GRAD_BINDING, ODD_VISC_STEP, SHEAR_THICK_STEP } from './thinCoupling';
import { STICK_SLIP_STEP } from './marbling';

/**
 * The kernels, built on the solver's own head (the Sim and Args structs) and
 * its packed-plane reader, which are passed in rather than imported so this
 * file does not import the module that spreads it into its kernel table.
 */
/**
 * The draught's gusts on a thin gap (hsBody, PLAN 18a-16): the stress laid as
 * ∇⊥χ, χ a noise of about unit size, times Air and this. 14 lays gusts as
 * strong as the two noises it replaces (Air × 4 each): in the lab at Air
 * 0.35 the old flow's rms about its mean was 1.73e-2 (its mean, 6.90e-2, was
 * the slide out of the dish) and at 50 this laid 6.02e-2, so 50 × 1.73/6.02.
 * The draught's uniform part is gone: a closed dish answers it with its own
 * pressure, and nothing moves.
 */
const AIR_GUST = 14;
/** The least share of its mobility a cell part air keeps (standingLiquid in hsPrep, PLAN 15g-8d). */
const AIR_RIM_LEAST = 0.05;

/*
  Whether a cell of the oil lift's grid (m on a side) is where Ψ is solved:
  inside the rim by three of its cells. The flow is ∇⊥ψ by central
  differences, and the flux through a face between two cells is the
  difference of ψ across the face's two ends, the cells either side of
  it; with ψ = 0 on every cell near the rim no face of it carries any of
  the lift. Held at the rim's own cells, the cells just inside it still had
  ψ, and a lens rocked into the rim lost 7% of its oil through it in three
  seconds at 6° (lab, at a hundredth of the looks' Oil Tension, so the
  surface tension's own drain, PLAN 18g-6 then, was out of it); two cells in, it
  lost 2.3% in six; three, 0.9%, of which the same lens left level there
  loses 0.2%. The lens stops three cells short of the rim, 3 mm on a 192
  plate, a meniscus's width.
*/
export const LIFT_GRID = /* wgsl */ `
fn liftIn(q: vec2i, m: i32) -> bool {
  return q.x >= 0 && q.y >= 0 && q.x < m && q.y < m && length((vec2f(q) + 0.5) / f32(m) - vec2f(0.5)) < ${OPEN_RIM.toFixed(2)} - 3.0 / f32(m);
}
`;

export function thinGapKernels(HEAD: string, W: string, NOISE: string): Record<string, string> {
  /*
    Shared by every kernel below: where a cell sits in the packed level-0
    pressure (the two colour planes pressureRedBlack uses, see PACKED in
    wgsl/fluid.ts), and the harmonic mean.

    Harmonic, not arithmetic, because two cells side by side are two
    resistances in series: a tight cell next to an open one lets through
    about what the tight one lets through, and an arithmetic mean would let
    the open one leak liquid through a gap that is nearly closed.
  */
  const COMMON = /* wgsl */ `
fn hsPacked(x: i32, y: i32, n: i32) -> i32 { let half = n / 2; return ((x + y) & 1) * n * half + y * half + (x >> 1); }
fn hsHarm(a: f32, b: f32) -> f32 { return 2.0 * a * b / max(a + b, 1e-20); }
fn hsIn(x: i32, y: i32, n: i32) -> bool { return x >= 0 && y >= 0 && x < n && y < n; }
/*
  The gap in units of the rest gap at the plate's middle, floored where the
  squeeze floors it (0.004 of the plate). hsPrep and hsGradient both take it
  from here: the mobility is h·c and the gradient divides by h again to get
  c back, so the two must agree to the bit.
*/
fn hsGap(g: f32, h0: f32) -> f32 { return max(g, 0.004) / h0; }
`;

  /*
    The neighbour sum of one coarse level, for the smoother and the residual
    alike: Σ K_f over the cell's faces, and Σ K_f p over the neighbours that
    are not held at the rim's pressure. A coarse level keeps its faces' own
    coefficients (\`fc\`: every cell's east face, then every cell's north
    face; see hsCoarsen for why a face and not a cell), and a face off the
    edge of the grid is stored as zero, a wall with no flux through it (the
    old projection's Neumann wall, now only in the plate's corners, which are
    past the rim anyway). \`cell\` is negative on a cell held at p = 0.
  */
  const rowsWith = (pName = 'p', cellName = 'cell') => /* wgsl */ `
fn hsRowSums(x: i32, y: i32, n: i32) -> vec2f {
  let nn = n * n;
  let i = x + y * n;
  var f = array<f32, 4>(fc[i], 0.0, fc[nn + i], 0.0);
  var q = array<i32, 4>(i + 1, i - 1, i + n, i - n);
  if (x > 0) { f[1] = fc[i - 1]; }
  if (y > 0) { f[3] = fc[nn + i - n]; }
  var den = 0.0;
  var num = 0.0;
  for (var k = 0; k < 4; k++) {
    if (f[k] <= 0.0) { continue; }
    den += f[k];
    if (${cellName}[q[k]] >= 0.0) { num += f[k] * ${pName}[q[k]]; }
  }
  return vec2f(den, num);
}
`;
  const ROWS = rowsWith();


  /*
    The water's share of a cell's colour, for the colour's weight on a
    tipped plate with oil on it (hsBody). With Oil Bodies the oil carries its
    own share (\`oilDye\`, bodyPartition) and the water's is what is left;
    without, the colour is not kept to either liquid and the water's share
    is taken as the water's share of the column, d(1 − c). \`oilDye\` is
    1×1 and empty without Oil Bodies; \`mixT\` is bound beside it.
  */
  const WATER_DYE = /* wgsl */ `
fn waterDye(q: vec2i, d: f32) -> f32 {
  if (textureDimensions(oilDye).x > 1u) { return max(d - textureLoad(oilDye, q, 0).a, 0.0); }
  return d * (1.0 - clamp(textureLoad(mixT, min(q, vec2i(textureDimensions(mixT)) - 1), 0).r, 0.0, 1.0));
}
`;

  /* The same on level 0, whose pressure is packed and whose mobility is `mob`. */
  const ROWS0 = /* wgsl */ `${THIN_FACE_WGSL}
fn hsSums0(x: i32, y: i32, n: i32, mi: f32, openWall: bool) -> vec2f {
  var den = 0.0;
  var num = 0.0;
  var o = array<vec2i, 4>(vec2i(-1, 0), vec2i(1, 0), vec2i(0, -1), vec2i(0, 1));
  for (var k = 0; k < 4; k++) {
    let q = vec2i(x, y) + o[k];
    if (!hsIn(q.x, q.y, n)) {
      if (openWall && !hsRimDirPinned(x + y * n, hsDirBit(o[k]), n)) { den += hsHarm(mi, 55.0 * mi); }
      continue;
    }
    let mn = mob[q.x + q.y * n];
    let f = hsEdge(mi, mn, x + y * n, q.x + q.y * n, n);
    den += f;
    if (mn >= 0.0) { num += f * pr[hsPacked(q.x, q.y, n)]; }
  }
  return vec2f(den, num);
}
`;

  return {
    // The warm start fitted to this step (PLAN 38r-12): see wgsl/thinWarm.ts.
    ...thinWarmKernels(HEAD, COMMON, ROWS0),
    // The V-cycles as flexible conjugate-gradient directions (PLAN 48t-9): see wgsl/thinKrylov.ts.
    ...thinKrylovKernels(HEAD, COMMON, ROWS0),
    // The coarse levels of 48² or less in one dispatch (PLAN H2c-1): see wgsl/thinCoarse.ts.
    ...thinCoarseKernels(HEAD, COMMON),
    /*
      Two of the look's own forces as the forces they are, on a thin gap
      only (PLAN 18a-2). The old plate keeps forcesB's versions, and every
      look's step on it is what it was.

      **Rain Drip is heavy dye on a plate stood up.** What it drew was
      streaks of the plate sliding downhill (a noise's streaks pushed down,
      and a second, made-up friction between them). What runs down a glass
      is the coloured liquid being denser than the clear round it, and
      between two glasses that is a Hele-Shaw cell with a heavy liquid over
      a light one, which is unstable (Rayleigh–Taylor in a gap: growth
      k·Δρ·g·h²/12μ, the drag's mobility times the weight): the colour
      falls in fingers and the clear liquid rises between them, and nobody
      draws the streaks. So the force is the dye's excess weight over the
      plate's mean, down the plate (Boussinesq: the mean's weight is the
      still liquid's pressure, held by the dish's own bottom), A.a.x the
      weight of a unit of dye in the reference liquid's speeds at the rest
      gap. It moves no liquid on balance, it is fastest where the colour is
      thickest, and a thick liquid drips slowly (it is a body force, read
      as one in hsPrep).

      **Updraft is a draught's shear on the liquid.** Air moving over a
      liquid drags its surface with a stress τ, which in a layer this thin
      drives a shear across it: its mean goes at τh/2μ, in proportion to
      the depth (the same model 15g gives Blow). So the force is the old
      push over the gap in rest gaps: through the gap's Darcy mobility (h²)
      it moves the liquid as h, half as fast where the glass is pressed to
      half the gap, and as 1/μ, slower in a thick liquid. And it moves all
      the liquid, not only the colour: the old push was only where there
      was dye, and air does not know what colour it is blowing on.

      **Plate Rock is the same weight down a tipped plate.** A hand
      rocking the glass tips it a few degrees, which puts g·sinθ in the
      plate, and the colour where it is thicker than the mean slides
      downhill as Rain Drip's does, the clear liquid rising past it (PLAN
      27a). A.b.xy is that tilt's in-plane gravity times the weight of a
      unit of dye (fluid.ts, ROCK_FALL), signed downhill.

      **A Blow's breath is the same physics where the hand blows** (PLAN
      15g, lib/breath.ts): the air's stress τ on the surface, laid in
      pascals, drives the column's mean at τh/2μ. A.a.w turns τ into
      τh₀/2μ_ref in the flow's units, the speed it drives the reference
      liquid to at the rest gap, which is how hsPrep reads a body force;
      over the gap in rest gaps, as Updraft's, the liquid then answers as h
      and as its own viscosity. \`breath\` is 1×1 and empty with no Blow.

      **And the oil rises up the same tipped plate** (PLAN 27f-5). A body of
      oil is lighter than the water round it, ρ₁/ρ = 0.88, so under the
      cover glass it goes the other way from the heavy colour: a bubble under
      a tipped glass. Its force is the oil's share c times Δρ g sinθ, uphill
      (L, A.b.zw, from fluid.ts OIL_LIFT), and between two glasses what that
      force does is a circulation: the oil goes up, the water comes down
      round it, and nothing else moves. An even sheet of oil moves nothing,
      and the dish's rim holds what reaches it.

      The force is laid as that circulation and no more, the closed dish's
      Darcy flow at an even gap: u = ∇⊥ψ, ψ = L_y Ψ_x − L_x Ψ_y, with
      −∇²Ψ_a = ∂c/∂a inside the rim and Ψ = 0 on it (hsLiftSource,
      hsLiftRelax). That is the force with its gradient part taken off, which
      between two glasses is a pressure and moves nothing (the curl of c L is
      the curl of the flow, and ψ = 0 on the rim is no flux through it). Laid
      as c L itself, as the colour's weight is, the gap's own solve takes the
      rim as open (the plate's free edge, past which a press's liquid goes,
      p = 0), and a lens that reached it went out through it: in the lab 88%
      of a lens was gone over the uphill rim in three seconds of a 6° tilt,
      the oil of Clock Glass's bodies draining from the picture a lean at a
      time. The clock glass's rim is its wall, and a circulation closed inside
      it is what a tipped dish does. ψ vanishing on the rim also makes the
      flow's mean over the dish zero, so the oil cannot slide the frame: the
      first try, on the two-layer dish's rafts alone, slid an oil sheet and
      the whole picture with it at 4 mm/s every lean (PLAN 27f-5 has it).
      And where the oil is thicker than the water (PLAN 27f-7) the circulation
      is the uneven one: Darcy's u = (−∇p + f)/k with k the column's drag,
      k_clear·B, B = hsPrep's oilBody, curled, is −∇·(B∇ψ) = curl f/k_clear,
      so Ψ relaxes with B on its faces (hsLiftRelaxOil) and the force laid is
      k·∇⊥ψ, the lift and its own pressure together: here B times the
      even-drag circulation, which hsPrep's drag then divides by the same B,
      so what reaches the gap's solve is ∇⊥ψ, divergence-free, nothing through
      the rim. Laid as the even circulation alone, hsPrep's thicker drag on
      the oil slowed the lens's upflow and not the water's return round it, and
      the open rim took the difference: a half sheet tipped along its edge slid
      the frame 0.10 mm/s and Clock Glass's lay 7.9% of its own speed
      (\`npm run oillift\`). Where the gap is not even (a press, a domed plate)
      the gap's solve still takes what is left, with its own mobility: exact
      on an even gap, the shortcut PLAN 27f-7 names.

      With the oil there, the colour's weight is the water's colour alone
      (WATER_DYE). ROCK_FALL weighs a unit of dye as dyed water against clear
      water; the oil's colour is an oil-soluble dye whose weight is inside the
      oil's own density, and laid as the water's it sent the oil's coloured
      bodies downhill against their buoyancy (Clock Glass lays its bodies at
      twice the water's wash, oilLay.ts's BODY_DYE, and a unit of dye weighs
      about four times a full cell of oil's lift). And that weight goes
      through the same closed circulation as the oil's lift: both are a
      density times the one tilt, so the force is the tilt times
      φ = wd + κc (wd the water's colour, κ the lift over the colour's weight
      per unit, hsLiftSource), and Ψ is relaxed on φ. Laid directly, as it
      is with no oil, the colour's push has a gradient part, which the gap's
      solve takes off with its own mobility; with no oil that mobility is
      even and what it takes off has no mean (∫∇p is p round the rim, zero
      at the open rim), but with oil thicker than the water it is not, and the
      difference left the frame sliding: Clock Glass's lay at 4.5% of its own
      speed with the colour weighed over a mean taken by 1/B, 5.1% over the
      plain mean (\`npm run oillift\`, bar 3%). A closed dish cannot move its
      contents as a whole however its colour lies, and the circulation is
      that. Past LIFT_MOST the circulation's grid is coarser than the
      solver's and the colour's finest swirl is lost (PLAN 27f-7).

      **With no oil the colour's weight is the same circulation** (PLAN
      18a-17, A.b.w 2, Ψ relaxed on the colour alone, κ 0, B 1). What was
      found: with the treble's sparks gone (PLAN 38v-1) and the draught
      closed (18a-16), Rain Drip on a standing plate still emptied its dish,
      1.8% of its dye left after 600 lab steps, and Plate Rock tipped with
      no oil 0.5%. Both were laid as A.b.xy·w and S.up·A.a.x·w straight into
      the gap's solve, whose rim is open; with no oil the solve takes off
      the force's gradient part, but what reaches the rim downhill is a
      weight pressing on a free edge, and the colour poured out over it as a
      drop off a tilted plate's edge. A clock glass's colour falls to its
      bottom and lies in a pool there, the clear liquid rising past it: the
      closed circulation, Rain Drip's pull down S.up added to the tilt's,
      both one in-plane weight on the one colour. \`npm run draught\`: Rain
      Drip keeps 99.8% and its colour's middle falls 0.14 of the plate;
      Plate Rock keeps 100% and moves 0.18 downhill. With oil Rain Drip stays
      laid directly, its colour's whole weight over the app's mean (a
      standing plate's oil is PLAN 27f-6, and κ is the lift over the tilt's
      weight, not Rain Drip's).

      **And the comet's pull is a tilt's** (PLAN 18a-25). Comet Flow is "a
      steady pull on the heavy dye, as a tilt or a wind would give": the
      colour's weight over the mean times a constant (S.cometX, S.cometY),
      which is Plate Rock's law with its own direction. It was laid straight
      into the open-rim solve, as Rain Drip was before 18a-17, and drained
      the dish the same way: on Classical Vibe's pours (the owner's Mac) it
      took the mean dye from 0.59 to 0.05 in 10 s, and in the lab (128², a
      disc to r 0.44, 600 steps, with the draught on so that this pass runs)
      Comet 1.5 kept 0.04% of the dish where the draught alone kept 100%.
      Now it is added to the tilt's pull L, so ψ = L_y Ψ_x − L_x Ψ_y carries
      it: the heavy colour runs down the pull in tongues and the clear liquid
      comes back past it, the comets the dial is for, and none of either
      leaves. fluid.ts counts the comet as a tilt (\`rockOn\`) for that, so the
      circulation is built where the comet alone is on, and with oil the
      oil's lift goes against it as it goes up a tipped plate. Until the
      circulation is built (A.b.w 0) it is laid directly, as the tilt is.

      A.a = (Rain Drip's weight, Updraft's share of the old push (fluid.ts,
      AIR_SHEAR), the rest gap h0, the breath's pascals to the flow's speed);
      A.b = (Plate Rock's pull on the colour, x and y; with the oil, its
      ln B per unit of oil and 1; with no oil and the circulation built, 0
      and 2 (Rain Drip's pull joins it); zero until it is built, when the
      colour's weight is laid directly). \`psi\` is hsLiftRelaxOil's (Ψ_x, Ψ_y) of φ, on its
      own square grid (its side the buffer's length's square root).
    */
    hsBody: `${HEAD}${NOISE}${COMMON}
@group(0) @binding(2) var vel: texture_2d<f32>;
@group(0) @binding(3) var dye: texture_2d<f32>;
@group(0) @binding(4) var sq: texture_2d<f32>;
@group(0) @binding(5) var dst: texture_storage_2d<rgba16float, write>;
@group(0) @binding(6) var breath: texture_2d<f32>;
@group(0) @binding(7) var mixT: texture_2d<f32>;
@group(0) @binding(8) var<storage, read> psi: array<vec2f>;
${LIFT_GRID}
// Ψ at a point of the plate, bilinear between its cell middles, zero past the rim.
fn psiAt(uv: vec2f, m: i32) -> vec2f {
  let g = uv * f32(m) - 0.5;
  let c0 = vec2i(floor(g));
  let f = g - vec2f(c0);
  return mix(mix(liftAt(c0, m), liftAt(c0 + vec2i(1, 0), m), f.x),
             mix(liftAt(c0 + vec2i(0, 1), m), liftAt(c0 + vec2i(1, 1), m), f.x), f.y);
}
fn liftAt(q: vec2i, m: i32) -> vec2f {
  if (!liftIn(q, m)) { return vec2f(0.0); }
  return psi[q.x + q.y * m];
}
// The draught's stream function at a point (the air, below): its gusts drifting down the plate, nothing over the dish's outer tenth.
fn airChi(uv: vec2f) -> f32 {
  let p = uv * S.l;
  let r = length(uv - vec2f(0.5));
  return snoise(vec2f(p.x * 0.05, p.y * 0.05 - S.time)) * (1.0 - smoothstep(${(OPEN_RIM - 0.1).toFixed(2)}, ${OPEN_RIM.toFixed(2)} - 2.0 / S.n, r));
}
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (!inGrid(id)) { return; }
  let q = vec2i(id.xy);
  var v = textureLoad(vel, q, 0);
  // Rain Drip's heavy colour down a standing plate, and Plate Rock's tilt (A.b.xy, fluid.ts ROCK_FALL):
  // both the dye's weight over the plate's mean, the second down whichever way the hand tips the glass.
  // The comet's pull (S.cometX, S.cometY) is a tilt's on the same colour, and joins the circulation with it (PLAN 18a-25).
  // With the oil (A.b.w), the water's colour and the oil's lift together as the closed circulation (above).
  if (A.a.x > 0.0 || any(A.b != vec4f(0.0)) || S.cometX != 0.0 || S.cometY != 0.0) {
    let dRim = uvOf(id) - vec2f(0.5);
    let rRim = length(dRim);
    let rMax = ${OPEN_RIM.toFixed(2)} - 1.0 / S.n;
    let qDish = select(q, clampP(vec2i((vec2f(0.5) + dRim * (rMax / max(rRim, 1e-6))) * S.n), S.n), rRim >= ${OPEN_RIM.toFixed(2)});
    let dq = textureLoad(dye, qDish, 0).a;
    let w = dq - S.meanD;
    var rock = A.b.xy * w;
    // With no oil (A.b.w 2, PLAN 18a-17) Rain Drip's pull down the standing plate joins the tilt's in the circulation.
    let dripClosed = A.b.w > 1.5;
    let h = S.cover / max(A.a.z, 1e-6);
    let comet = vec2f(S.cometX, S.cometY) * (h * h);
    let pull = A.b.xy + comet - select(vec2f(0.0), S.up * A.a.x, dripClosed);
    if (A.b.w > 0.0) {
      // u = ∇⊥ψ = (∂ψ/∂y, −∂ψ/∂x), ψ = L_y Ψ_x − L_x Ψ_y with L the colour's pull, by differences a cell of Ψ's grid apart:
      // on every cell, the rim's and past it too, so its divergence is zero on all of them (LIFT_GRID).
      let m = i32(round(sqrt(f32(arrayLength(&psi)))));
      let e = 1.0 / f32(m);
      let uv = uvOf(id);
      let dx = (psiAt(uv + vec2f(e, 0.0), m) - psiAt(uv - vec2f(e, 0.0), m)) * (0.5 * f32(m));
      let dy = (psiAt(uv + vec2f(0.0, e), m) - psiAt(uv - vec2f(0.0, e), m)) * (0.5 * f32(m));
      // Times B, which hsPrep's drag divides out again (above): the same oilBody, from the same oil.
      let md = vec2i(textureDimensions(mixT));
      let oilB = exp(clamp(clamp(textureLoad(mixT, min(q * md / i32(S.n), md - 1), 0).r, 0.0, 1.0) * A.b.z, -9.0, 9.0));
      rock = oilB * vec2f(pull.y * dy.x - pull.x * dy.y, -pull.y * dx.x + pull.x * dx.y);
    }
    v = vec4f(v.xy - S.up * (select(A.a.x, 0.0, dripClosed) * w) + select(comet * w, vec2f(0.0), A.b.w > 0.0) + rock, v.z, v.w);
  }
  if (S.air > 0.1) {
    /*
      The draught's gusts as a closed circulation (PLAN 18a-16).

      What was reported: Solar Flare, filmed to Hymn to the Dawn on main,
      faded to an empty dish by about 2:40. What was measured, on the
      owner's Mac (Metal, gpu=mid, no music): every build since 11-21
      drains the dish to 5 to 7% of its opening dye in 150 s, the middle
      first, then the rim. Before PLAN 38v-1 the treble's white sparks
      poured 1200 to 3900 of dye a ten seconds back in and hid it; with
      them gone (rightly: no projectionist has that hand) the leak showed.
      On a thin gap the one place dye leaves is the open rim (decayDye),
      so something was carrying the liquid out over it.

      It was the draught. Its push was a uniform −y shear, S.air × 8 a
      second, plus two noises, laid here straight into the gap's solve,
      which holds p = 0 past the rim. Between two glasses whose rim is
      open to the air that is a through-flow: the whole dish slides down
      and out, and clear liquid comes in at the top. In the lab (128², dt
      0.05, a disc of dye to r 0.44, 600 steps) Air 0.35 left 0% of the
      dish's dye against 100% with it off.

      A dish does not do that. Wind on a liquid in a basin piles it a
      little against the downwind wall, and that set-up's pressure carries
      the shear's mean back under it: the depth-averaged flow of a uniform
      stress over an even layer in a closed basin is zero (Darcy's
      u = (h²/12μ)(−∇p) + τh/2μ with no flux through the wall gives
      ∇p = 6τ/h and u = 0). What a draught does move is its curl: gusts,
      stronger here than there, turn the liquid in gyres that close inside
      the rim. So the stress laid here is that part alone, made closed by
      construction: τ = ∇⊥χ, χ a noise drifting down the plate as the old
      gusts did (the draught still goes somewhere, its eddies travel with
      it), held to zero over the outer tenth of the dish. ∇⊥χ has no
      divergence, and with χ = 0 at the rim no flux through it, so the gap's
      solve has nothing to push out. AIR_GUST sets the gusts as strong as the
      old noises were (the lab: their rms flow 1.69e-2 against 1.73e-2,
      \`npm run draught\`), and the dish now keeps 100% of its dye.

      The shortcut named: χ is a new noise, not the Hodge projection of the
      old field onto closed flows, which would need the Ψ solve the oil's
      lift uses (hsLiftRelax); PLAN 18a-17 has it, with the colour's weight
      on a rocked plate with no oil and Rain Drip on a standing plate, which
      still go through the open rim the same way.
    */
    let e = 1.0 / S.n;
    let uv = uvOf(id);
    let cx = airChi(uv + vec2f(e, 0.0)) - airChi(uv - vec2f(e, 0.0));
    let cy = airChi(uv + vec2f(0.0, e)) - airChi(uv - vec2f(0.0, e));
    // ∇⊥χ in the plate's cells (S.l of them across), the differences 2e apart in uv.
    let g = vec2f(cy, -cx) / (2.0 * e * S.l) * S.air * ${AIR_GUST.toFixed(1)} * S.dt;
    v = vec4f(v.xy + g * A.a.y / hsGap(textureLoad(sq, q, 0).r, A.a.z), v.z, v.w);
  }
  if (A.a.w > 0.0) {
    let tau = textureLoad(breath, min(q, vec2i(textureDimensions(breath)) - 1), 0).xy;
    v = vec4f(v.xy + tau * A.a.w / hsGap(textureLoad(sq, q, 0).r, A.a.z), v.z, v.w);
  }
  textureStore(dst, q, safeVel(v));
}`,

    /*
      The tipped dish's closed circulation (hsBody says why): the
      right-hand side of −∇·(B∇Ψ_a) = ∂φ/∂a, φ = wd + κc + κ_l w_eff, the
      water's colour, the oil's lift over the colour's weight per unit (κ),
      and a poured bottle's weight over that same weight (κ_l, PLAN 15e-12:
      w_eff = (liquids0.a − liquids1.g)·max(1 − oil − ph, 0), keeping the
      guard against double-counting an oil lens poured into both fields,
      which \`npm run liquidfall\` line 5 checks, or ferrofluid buoyancy from
      phaseTilt). On a grid of its own, m on a side (the solver's, coarser
      past LIFT_MOST in fluid.ts, which says why), each cell's c, wd and w_eff
      are the mean of the cells under it.
      Written as h²·∂φ/∂a, h = 1/m, by central differences: h·(φ₊ − φ₋)/2,
      the term the relaxation adds. And each cell's B, the oil's drag over
      the clear liquid's at its c (hsPrep's oilBody), for hsLiftRelaxOil's
      faces. A.a = (m, ln B per unit of oil, κ, κ_l).
    */
    hsLiftSource: `${HEAD}
@group(0) @binding(2) var mixT: texture_2d<f32>;
@group(0) @binding(3) var<storage, read_write> src: array<vec2f>;
@group(0) @binding(4) var<storage, read_write> liftB: array<f32>;
@group(0) @binding(5) var dye: texture_2d<f32>;
@group(0) @binding(6) var oilDye: texture_2d<f32>;
@group(0) @binding(7) var liquids0: texture_2d<f32>;
@group(0) @binding(8) var liquids1: texture_2d<f32>;
@group(0) @binding(9) var phase: texture_2d<f32>;
${LIFT_GRID}
${WATER_DYE}
// The block of a texture n on a side under lift cell q.
fn block(q: vec2i, m: i32, n: vec2i) -> vec4i {
  let r = clamp(q, vec2i(0), vec2i(m - 1));
  let lo = r * n / m;
  return vec4i(lo, max((r + 1) * n / m, lo + 1));
}
fn oilOf(q: vec2i, m: i32) -> f32 {
  let b = block(q, m, vec2i(textureDimensions(mixT)));
  var s = 0.0;
  for (var j = b.y; j < b.w; j++) { for (var i = b.x; i < b.z; i++) {
    s += clamp(textureLoad(mixT, vec2i(i, j), 0).r, 0.0, 1.0);
  } }
  return s / f32((b.z - b.x) * (b.w - b.y));
}
fn liquidOf(q: vec2i, m: i32) -> f32 {
  if (A.a.w == 0.0) { return 0.0; }
  let ld = vec2i(textureDimensions(liquids0));
  if (ld.x <= 1) { return 0.0; }
  let md = vec2i(textureDimensions(mixT));
  let pd = vec2i(textureDimensions(phase));
  let b = block(q, m, ld);
  var s = 0.0;
  for (var j = b.y; j < b.w; j++) { for (var i = b.x; i < b.z; i++) {
    let p = vec2i(i, j);
    let oil = select(0.0, clamp(textureLoad(mixT, min(p * md / ld, md - 1), 0).r, 0.0, 1.0), md.x > 1);
    let ph = select(0.0, clamp(textureLoad(phase, min(p * pd / ld, pd - 1), 0).r, 0.0, 1.0), pd.x > 1);
    let w = textureLoad(liquids0, p, 0).a - textureLoad(liquids1, p, 0).g;
    s += w * max(1.0 - oil - ph, 0.0);
  } }
  return s / f32((b.z - b.x) * (b.w - b.y));
}
fn coarse(q: vec2i, m: i32) -> f32 {
  let b = block(q, m, vec2i(textureDimensions(dye)));
  var s = 0.0;
  for (var j = b.y; j < b.w; j++) { for (var i = b.x; i < b.z; i++) {
    s += waterDye(vec2i(i, j), textureLoad(dye, vec2i(i, j), 0).a);
  } }
  return s / f32((b.z - b.x) * (b.w - b.y)) + A.a.z * oilOf(q, m) + A.a.w * liquidOf(q, m);
}
/*
  A neighbour past the rim is read as this cell: the force is the liquid
  inside the dish, and its curl is the interior's. The rim's own jump, oil
  or colour against the wall, is the wall's to hold, which Ψ = 0 there does.
*/
fn inside(q: vec2i, here: f32, m: i32) -> f32 {
  if (!liftIn(q, m)) { return here; }
  return coarse(q, m);
}
@compute @workgroup_size(64) fn main(@builtin(global_invocation_id) id: vec3u) {
  let m = i32(A.a.x);
  let k = i32(id.x);
  if (k >= m * m) { return; }
  let q = vec2i(k % m, k / m);
  if (!liftIn(q, m)) { src[k] = vec2f(0.0); liftB[k] = 1.0; return; }
  let c = coarse(q, m);
  liftB[k] = exp(clamp(oilOf(q, m) * A.a.y, -9.0, 9.0));
  src[k] = 0.5 / f32(m) * vec2f(inside(q + vec2i(1, 0), c, m) - inside(q - vec2i(1, 0), c, m),
                                inside(q + vec2i(0, 1), c, m) - inside(q - vec2i(0, 1), c, m));
}`,

    /*
      One red-black sweep of over-relaxed Gauss–Seidel on −∇²Ψ = s, both Ψ
      at once, Ψ = 0 past the rim (a cell there counts as zero). Warm: Ψ is
      kept from step to step, because it is the oil's shape and not the
      tilt's (the tilt multiplies it in hsBody), and the oil changes shape
      slowly; a few sweeps a step keep up with it. And Ψ anywhere short of
      converged is still a circulation with nothing through the rim, so a
      lag is a lens a little slow, never the frame moving.
      A.a = (m, the colour, the over-relaxation ω, the second Ψ's ω if over 0:
      the momentum carry's, which the stir relaxes beside its own, PLAN 19ak-40c).
    */
    hsLiftRelax: `${HEAD}
@group(0) @binding(2) var<storage, read> src: array<vec2f>;
@group(0) @binding(3) var<storage, read_write> psi: array<vec2f>;
${LIFT_GRID}
fn at(q: vec2i, m: i32) -> vec2f {
  if (!liftIn(q, m)) { return vec2f(0.0); }
  return psi[q.x + q.y * m];
}
@compute @workgroup_size(64) fn main(@builtin(global_invocation_id) id: vec3u) {
  let m = i32(A.a.x);
  let half = m / 2;
  let k = i32(id.x);
  if (k >= m * half) { return; }
  let y = k / half;
  let x = 2 * (k % half) + ((y + i32(A.a.y)) & 1);
  let q = vec2i(x, y);
  let i = x + y * m;
  if (!liftIn(q, m)) { psi[i] = vec2f(0.0); return; }
  let gs = 0.25 * (at(q + vec2i(1, 0), m) + at(q - vec2i(1, 0), m) + at(q + vec2i(0, 1), m) + at(q - vec2i(0, 1), m) + src[i]);
  psi[i] = psi[i] + A.a.z * (gs - psi[i]);
}`,
    /*
      The same sweep with the oil's drag on Ψ's faces (hsBody says why):
      −∇·(B∇Ψ) = s, each face's B the mean of the two cells', a face past the
      rim this cell's. B is a resistance, and Ψ the dual of the pressure, so
      its faces add as the pressure's resist in series, arithmetically. With
      no oil thicker than the water B is 1 and this is hsLiftRelax.
    */
    hsLiftRelaxOil: `${HEAD}
@group(0) @binding(2) var<storage, read> src: array<vec2f>;
@group(0) @binding(3) var<storage, read_write> psi: array<vec2f>;
@group(0) @binding(4) var<storage, read> liftB: array<f32>;
${LIFT_GRID}
fn at(q: vec2i, m: i32) -> vec2f {
  if (!liftIn(q, m)) { return vec2f(0.0); }
  return psi[q.x + q.y * m];
}
fn face(q: vec2i, b: f32, m: i32) -> f32 {
  if (!liftIn(q, m)) { return b; }
  return 0.5 * (b + liftB[q.x + q.y * m]);
}
@compute @workgroup_size(64) fn main(@builtin(global_invocation_id) id: vec3u) {
  let m = i32(A.a.x);
  let half = m / 2;
  let k = i32(id.x);
  if (k >= m * half) { return; }
  let y = k / half;
  let x = 2 * (k % half) + ((y + i32(A.a.y)) & 1);
  let q = vec2i(x, y);
  let i = x + y * m;
  if (!liftIn(q, m)) { psi[i] = vec2f(0.0); return; }
  let b = liftB[i];
  let e = face(q + vec2i(1, 0), b, m); let w = face(q - vec2i(1, 0), b, m);
  let nn = face(q + vec2i(0, 1), b, m); let ss = face(q - vec2i(0, 1), b, m);
  let gs = (e * at(q + vec2i(1, 0), m) + w * at(q - vec2i(1, 0), m) + nn * at(q + vec2i(0, 1), m) + ss * at(q - vec2i(0, 1), m) + src[i]) / (e + w + nn + ss);
  psi[i] = psi[i] + A.a.z * (gs - psi[i]);
}`,

    /*
      The step's forces, the drag, and the mobility.

      A.a = (k scale, real seconds this step, the rest gap h0, the rim's
      radius), A.b = (the ferrofluid's viscosity over the clear liquid's,
      the reference liquid's viscosity over this one's, the glass's own
      velocity halved).
      k = A.a.x / h², with h in gap units: A.a.x is 12ν/G², the liquid's
      kinematic viscosity over G², G the metres in a unit of the gap field
      (lib/turntable.ts DISH_GAP_FIELD_METRES, a fifteenth of a metre at
      the 2 mm rest gap: PLAN 38r), so the drag is in real seconds whatever
      grid or look clock the plate runs at.

      Three snapshots of the velocity: \`prev\` before any of this step's
      forces, \`mid\` after the body forces, \`vel\` after the rest. Each
      difference is what its forces asked for as one step's velocity, the
      number they were tuned as, and the two are taken differently, because
      they are different things (PLAN 18a-2):

      - **Body forces** (mid − prev): the magnet's pull on the ferrofluid,
        the maze's, the oil's surface tension, the soap's Marangoni stress,
        the dye's weight, the heavy dye of Rain Drip and the draught of
        Updraft (thinBody). These are forces on the liquid, and a force
        does not know how thick the liquid it pushes is: what it moves the
        liquid at is f·h²/12μ, Darcy's, so the same pull moves glycerine a
        thousandth as fast as water. Each is read as the speed it drives the
        *reference* liquid to at the rest gap (the default Thickness, whose
        looks every one of them was tuned on), so the force is k_ref·(that
        speed), A.b.y = ν_ref/ν times this liquid's k₀. On the default
        Thickness that is exactly what it was; on any other the liquid
        answers as its own viscosity says. Before, each was read against
        this liquid's own k₀, which made the force itself scale with the
        liquid's viscosity: the magnet pulled the ferrofluid 45 times harder
        through glycerine than through the default oil, and the oil's
        surface tension moved water no faster than glycerine.
      - **The look's stirring** (vel − mid): Turbulence and the music's swirl
        (the hand stir), Polarity's hold between colours, vorticity
        confinement, and the lasting current (18a-4). These are dials, not
        a phenomenon: a hand or a stick through the layer imposes its own
        motion, which the liquid takes whatever its thickness, so each is
        still read as the speed it drives *this* liquid to at the rest gap,
        k₀·(that speed). Kept as named dials (PLAN §18, "Kept, named as
        dials"); Polarity's becomes a capillary jump and a viscosity
        contrast in 0-fingering.

      And **the glass itself moving** (A.b.zw, Glass Smear): a glass slid
      over the liquid at U drags the column with a shear, linear across the
      gap with nothing pressing, so the column's mean goes at U/2, and the
      gap's drag is then toward U/2, not toward rest:
      ρ∂u/∂t = −∇p + f − (12μ/h²)(u − U/2). Taken with the drag, kΔt·U/2
      into u*, so the liquid reaches half the glass's speed in its drag time
      and holds it at any thickness and any gap, and where the gap changes
      (a press, a domed plate) the flux h·U/2 does not conserve and the
      pressure turns it. It is uniform: a glass is rigid.

      z and w (the heat, and nothing) are taken from after the forces, which
      the lamp warms.
    */
    hsPrep: `${HEAD}${COMMON}
@group(0) @binding(2) var vel: texture_2d<f32>;
@group(0) @binding(3) var prev: texture_2d<f32>;
@group(0) @binding(4) var mid: texture_2d<f32>;
@group(0) @binding(5) var sq: texture_2d<f32>;
@group(0) @binding(6) var phase: texture_2d<f32>;
@group(0) @binding(7) var hand: texture_2d<f32>;
@group(0) @binding(8) var dst: texture_storage_2d<rgba16float, write>;
@group(0) @binding(9) var<storage, read_write> mob: array<f32>;
@group(0) @binding(10) var species: texture_2d<f32>;
@group(0) @binding(11) var film: texture_2d<f32>;
@group(0) @binding(12) var air: texture_2d<f32>;
@group(0) @binding(13) var airPrev: texture_2d<f32>;
@group(0) @binding(14) var mixT: texture_2d<f32>;
// The open rim's oil edge (thinFace.ts; PLAN 18g-8e): a = (Pa to the solve's units, the glass's weight
// and hand in Pa, 2σ_o·sinθ in N/m, the gap's metres per gap unit), b.x = 1 on a sealed plate, b.z = 1 on a bottle
// (a sealed plate stood on edge, whose rim is glass: fluid/bottle.ts).
struct RimEdge { a: vec4f, b: vec4f }
@group(0) @binding(15) var<uniform> R: RimEdge;
@group(0) @binding(16) var<storage, read> hsPLast: array<f32>;${SHEAR_THIN_BINDING}${POURED_SHEAR_BINDING}
/*
  The liquid a cell's air leaves to flow in, as a share of its mobility
  (PLAN 15g-8d). Between two glasses a pocket of air spanning the gap is
  not liquid: the liquid goes round it, as round a post. The solve gave the
  air the liquid's own mobility, so the flow ran straight through a bubble:
  a drifting one's front, where the air arrives and the liquid has to
  leave, drained through it to its back, where the air leaves and the
  liquid comes back, and the carries, which take the colour where the
  liquid goes, left 6.6% of the pool's colour in its middle
  (\`npm run bubbledye\`) and drew the flow outside it as if it were not
  there.

  The air standing through the step (the least of the field before it and
  after it) takes its share of the cell from the liquid's mobility; the air
  arriving or leaving does not, because that is the liquid being pushed out
  or let back in, which has to cross the cell's faces (hsDivergence's
  source). A cell the air fills through the step has none at all: no liquid
  crosses its faces (hsDivergence, thinFaceVel), its pressure is no part of
  the solve, and what it holds stays until the air leaves (the
  carries empty it first: wgsl/fluid/airDonor.ts). Not a small
  number in its place: at a thousandth the pressure inside a bubble,
  joined to the rest by faces a thousand times weaker, floated free, and
  where a drifting bubble's back let the liquid in again it brought that
  pressure with it, and liquid still seeped through the core at a cell
  nearly full of air, piling 5% more colour than the pool held behind it.

  A cell at the rim, part air, keeps at least AIR_RIM_LEAST of its
  mobility, so a cell all but full of air is never a jump of more than
  twenty from the liquid beside it, inside what the multigrid's coarse
  faces were built to take (a press's dent is fifty; hsCoarsen).
*/
fn standingLiquid(q: vec2i, clear: f32) -> f32 {
  let k = min(q, vec2i(textureDimensions(air)) - 1);
  let stand = min(clamp(textureLoad(air, k, 0).r, 0.0, 1.0), clamp(textureLoad(airPrev, k, 0).r, 0.0, 1.0));
  let l = 1.0 - clamp(clear, 0.0, 1.0) * stand;
  return select(max(l, ${AIR_RIM_LEAST.toFixed(2)}), 0.0, l <= 0.0);
}

${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (!inGrid(id)) { return; }
  let q = vec2i(id.xy);
  let n = i32(S.n);
  let uf = textureLoad(vel, q, 0);
  let u0 = textureLoad(prev, q, 0).xy;
  let um = textureLoad(mid, q, 0).xy;
  let g = textureLoad(sq, q, 0).r;
  let hw = max(g, 0.004);
  /*
    The ferrofluid's own viscosity (A.b.x, its ratio to the clear liquid's;
    1 with none on the plate). A cell part ferrofluid has the two in its
    column side by side, and the column's drag is their geometric mean by
    share, which takes the ratio smoothly from one liquid to the other
    across the edge. This is what makes a front between them unstable the
    way a real one is (Saffman–Taylor): where the thinner liquid pushes
    the thicker, a bump that runs ahead has less drag in front of it and
    runs further. \`phase\` is 1×1 and empty with none poured.
  */
  let share = clamp(textureLoad(phase, min(q, vec2i(textureDimensions(phase)) - 1), 0).r, 0.0, 1.0);
  /*
    And a poured liquid's own (PLAN 18d, src/lib/liquidProps.ts): the
    species field carries, for the share r of the column that is glycerine,
    syrup, milk or alcohol, Σ share·ln(ν/ν_water) in g. The rest of the
    column is the clear liquid, whose ν is in A.a.x (12ν/G², G the gap
    field's metres), so the column's viscosity against the clear liquid's is
    exp(g − r·ln(ν_clear/ν_water)), the same geometric mixing by share as
    the ferrofluid's above. Glycerine in the default clear liquid is fifty
    times its drag, so where it lies the flow has to go round it (the
    mobility below carries it into the pressure) and it crawls; alcohol in
    a thick look is a thin patch that the clear liquid's push runs into.
    \`species\` is 1×1 and empty with nothing poured.
  */
  let sp = textureLoad(species, min(q, vec2i(textureDimensions(species)) - 1), 0);
  let filmDims = vec2i(textureDimensions(film));
  let fm = clamp(textureLoad(film, min(q * filmDims / n, filmDims - 1), 0).r, 0.0, 1.0);
  let lnClear = log(max(A.a.x * ${(DISH_GAP_FIELD_METRES * DISH_GAP_FIELD_METRES / 12 / WATER_NU).toFixed(4)}, 1e-6));
  let poured = exp(clamp(sp.g - clamp(sp.r, 0.0, 1.0) * lnClear, -9.0, 9.0));
  /*
    And the oil bodies' own (PLAN 27f-7, 38w-12). The mix field's r is the
    share c of the column that is oil, the cells a light show lays between
    the glasses: mineral oil, about fifty times water's viscosity
    (OIL_NU, lib/turntable.ts). The drag left them out, so a cell was a
    patch of the clear liquid with a coloured rim: the same mobility inside
    as out, and a push on the plate moved oil and water as one sheet. That
    is what the owner saw in round four, "none of the liquids are really
    interacting". A real cell between two glasses is a Hele-Shaw drop: the
    water has to stream round it, a drop of viscosity ratio λ = μ_oil/μ_water
    rides a far-field flow at 2/(1 + λ) of its speed (Taylor & Saffman
    1959), so the water overtakes the oil and shears past its rim, and where
    the thin water pushes into the thick oil the front fingers. The column's
    viscosity against the clear liquid's is exp(c·ln(ν_oil/ν_clear)), the
    same geometric mix by share as the ferrofluid and the poured liquids
    above (spinSwirl in fluid/forces.ts mixes the oil's the same way), and
    it goes into the mobility below and with it the pressure, so the flow
    goes round the cells rather than through them. The drag in a column is
    its dynamic viscosity over the one density the solve carries, so the
    oil's is ρ_oil ν_oil, 0.88 of fifty (SPIN_OIL_LIGHT): λ is 44 against
    water and 1.9 against the default Thickness. Which oil it is comes from
    Oil Thickness (S.oilVisc, ln of ρ_oil ν_oil over ν_water, constants.ts
    oilBodyLn, PLAN 38w-31): a lava lamp's molten paraffin is about nine,
    λ 0.35 against the default; held at fifty, it could not sink.
    \`mixT\` is 1×1 and empty with no oil laid.
  */
  let mixDims = vec2i(textureDimensions(mixT));
  let oilC = clamp(textureLoad(mixT, min(q * mixDims / n, mixDims - 1), 0).r, 0.0, 1.0) * (1.0 - share);
  let oilBody = exp(clamp(oilC * (S.oilVisc - lnClear), -9.0, 9.0));
  /*
    Each liquid's own temperature–viscosity law (PLAN 18f-4, 38v):
    - Water follows Vogel's equation, μ = 2.414e-5 · 10^(247.8 / (T_K − 140))
      (3.59× thinner at ΔT = 80 K / 100 °C).
    - Glycerine (both Thickness > 0 and poured glycerine/syrup species) follows
      its steeper Vogel law (~4× water's slope near 20 °C).
    - Mineral oil (clear film, oil bodies, and EFH1 ferrofluid) follows its own
      Arrhenius law (~2× water's slope near 20 °C).
    In a layered cell (film), each layer keeps its own temperature-dependent
    viscosity inside the two-layer Poiseuille flux instead of scaling the
    whole cold product by water's factor.
  */
  let dT = clamp(select(0.0, uf.z, finite1(uf.z)), -15.0, 130.0);
  let tK = ${(THERMAL_ROOM_C + 273.15).toFixed(2)} + dT;
  let fWater = pow(10.0, 247.8 / (tK - 140.0) - 247.8 / ${(THERMAL_ROOM_C + 273.15 - 140).toFixed(2)});
  let fGlyc = exp(${THERMAL_GLYCERINE_B.toFixed(1)} / (tK - ${THERMAL_GLYCERINE_T0.toFixed(1)}) - ${THERMAL_GLYCERINE_B.toFixed(1)} / ${(THERMAL_ROOM_C + 273.15 - THERMAL_GLYCERINE_T0).toFixed(2)});
  let fOil = exp(${THERMAL_OIL_E.toFixed(1)} / tK - ${THERMAL_OIL_E.toFixed(1)} / ${(THERMAL_ROOM_C + 273.15).toFixed(2)});
  let fClear = exp(mix(log(fWater), log(fGlyc), clamp(lnClear / ${Math.log(1000).toFixed(6)}, 0.0, 1.0)));
  let rP = clamp(sp.r, 0.0, 1.0);
  let gP = clamp(sp.g / ${GLYCERINE_LN_NU.toFixed(6)}, 0.0, rP);
  let pouredTherm = pow(fWater / fClear, rP - gP) * pow(fGlyc / fClear, gP);
  let oilTherm = pow(fOil / fClear, oilC);
  let phaseTherm = pow(fOil / fClear, share);
  // Two layers stacked across a pressure-driven Poiseuille gap (oil thickness fm against one
  // wall, water depth a = 1 - fm against the other, continuous velocity and shear stress at
  // the interface): dynamic viscosity ratio μ_oil / μ_carrier = exp(S.oilVisc - lnClear) (PLAN 38s).
  // Then each liquid's own temperature law above (18f-4): the oil thins by fOil, the carrier by fClear.
  let oilRelMu = clamp(exp(S.oilVisc - lnClear), 0.01, 1000.0) * fOil / fClear;
  let a_w = 1.0 - fm;
  let B_poiseuille = (1.0 + (oilRelMu - 1.0) * a_w * a_w) / (2.0 * oilRelMu * (1.0 + (oilRelMu - 1.0) * a_w));
  let C_poiseuille = 1.0 / (2.0 * oilRelMu) - B_poiseuille;
  let Q_poiseuille = -a_w * a_w * a_w / 6.0 + oilRelMu * B_poiseuille * a_w * a_w * 0.5
    - (1.0 - a_w * a_w * a_w) / (6.0 * oilRelMu) + B_poiseuille * (1.0 - a_w * a_w) * 0.5
    + C_poiseuille * (1.0 - a_w);
  let filmDrag = 1.0 / max(12.0 * Q_poiseuille, 1e-4);
  var kdt = A.a.x / (hw * hw) * A.a.y * pow(max(A.b.x, 1e-6), share) * phaseTherm * poured * pouredTherm * oilBody * oilTherm * filmDrag * fClear;
  /*
    And a clear liquid that thins as it is sheared (PLAN 53-17, thinShear.ts):
    Carreau's law at the wall's shear rate of the last step's flow, taken
    off the clear liquid's share of this drag and eased in. Not taken with
    the dial off (R.b.z = 0), which leaves the line above as it always was.
  */${SHEAR_THIN_STEP}${POURED_SHEAR_STEP}${SHEAR_THICK_STEP}
  var ustar = u0 + ((um - u0) * A.b.y + (uf.xy - um)) * (A.a.x / (S.cover * S.cover) * A.a.y) + A.b.zw * kdt;${ODD_VISC_STEP}
  /*
    A hand in the liquid (PLAN 15b, 18a-3): a solid moving through the
    layer, and the liquid it touches moves with it. Brinkman's penalised
    solid: inside the hand the liquid feels a second drag, toward the hand's
    own velocity rather than toward rest, so this cell's implicit update is
    u = (u* + K·Δt·U) / (1 + k·Δt + K·Δt). It is in the solve and not laid
    over the velocity beforehand, because the mobility h·c carries it into
    the pressure: where the hand grips, c is small, so the pressure that
    makes the flow conserve liquid barely moves the liquid there, and the
    liquid round the hand is what gives way (the flow past a moving
    obstacle). Laid over beforehand, as the deltas did, the solve took the
    divergent half of a disc moving through still liquid straight back out,
    and with it nearly all of the push.

    \`hand\` is (Σ χ·U, Σ χ), U in the hands' cells a step (CPU grid), χ how
    much of the cell the hand fills; a cell two hands share takes their mean
    velocity. 1/(S.l·S.disp) turns cells a step into the solver's velocity,
    and the grip K·Δt where χ is 1 is HAND_GRIP over the cell's own drag
    (lib/handSolid.ts). 1×1 and empty with no hand down.
  */
  let hs = textureLoad(hand, min(q, vec2i(textureDimensions(hand)) - 1), 0);
  let chi = clamp(hs.z, 0.0, 1.0);
  // In units of the cell's own drag, so the hand wins over a thick liquid
  // (the ferrofluid's, glycerine's) as surely as over water: a solid's speed
  // does not depend on what it moves through.
  let grip = chi * ${HAND_GRIP.toFixed(1)} * (1.0 + kdt);
  if (grip > 0.0) { ustar += grip * hs.xy / max(hs.z, 1e-6) / max(S.l * S.disp, 1e-9); }${STICK_SLIP_STEP}
  let c = 1.0 / (1.0 + kdt + grip);
  var mo = hsGap(g, A.a.z) * c * standingLiquid(q, A.a.w);
  /*
    Past the rim the liquid is open to the air: p is held at zero there.
    And on the grid's own edge, which the rim touches at the middle of
    each side: the inscribed circle leaves a strip of cells there, about
    ten either side of the middle on a 192² solver, that were inside the
    rim and walled by the grid. The dish has no wall there, only its open
    rim, and walled, those cells turned every flow across the plate
    sideways: under Plate Rock's cover glass, whose drag moves the whole
    film together, the liquid against the wall went 3.4 times as fast as
    the plate's middle (lab, full rock), the fastest faces on the plate,
    so they and not the film's drift set the carries' substeps (fluid.ts,
    driftCells; PLAN 27a-1).

    A bottle's rim is glass (R.b.z; fluid/bottle.ts, 1): the same faces at
    BOTTLE_RIM of their mobility, so the tension's pressure inside the wax
    drives next to nothing out past the circle and in again.
  */
  if (pastOpenRim(q)) { mo = -mo * select(1.0, ${BOTTLE_RIM.toFixed(6)}, R.b.z > 0.5); }
  mob[q.x + q.y * n] = mo;
  /*
    The oil's sub-face of the cell's rim face (thinFace.ts; PLAN 18g-8e): its edge pressure
    e_o = 2σ_o·sinθ/h − P in the solve's units, h this cell's own gap; open while the cell's
    p′ (the last step's) is past it, and then its share c drives to e_o (J = c·e_o), else shut
    (b = c). On the sealed bottle's old hold the share stays shut (and open there only on half a
    cell of oil). On a step with no last p′ (a new plate or grid) the valve reads the rim's own
    pressure, 0.
    Any oil at all opens it, not half a cell: the share is c wide, so a thin cell's oil drives
    through a thin share, as the real meniscus does wherever oil touches the edge. Opening only
    from half a cell (as it was) stopped the squeeze of a lens against the rim after a second:
    the cells beside the rim drained faster than the lens behind refilled them, its flanks drew
    the trough's water in (p′ below the rim's 0 there) and the column along the rim fell to
    c 0.2 to 0.35 within 27 steps, every face of it shut, and the lens behind sat sealed under a
    glass that outweighs its edge (scratch probe, 128², θ = π, the standard glass: open faces
    10 → 0 by step 27, the dish's oil 10.90 → 9.52 and then flat; with any oil opening it,
    10.90 → 3.45 by step 432 and still draining).
  */
  let rimC = clamp(textureLoad(mixT, min(q * mixDims / n, mixDims - 1), 0).r, 0.0, 1.0);
  let nn = n * n;
  let kq = q.x + q.y * n;
  let eo = (R.a.z / max(max(g, 0.004) * R.a.w, 1e-9) - R.a.y) * R.a.x;
  let lastP = select(0.0, hsPLast[hsPacked(q.x, q.y, n)], arrayLength(&hsPLast) >= u32(nn) && R.b.y > 0.5);
  let sealed = R.b.x > 0.5;
  /*
    Each liquid's sub-face opens only on what stands behind it (PLAN 18g-8i). The solve drove
    both as if the cell's shares held all step, so on the 128² edge lens it asked for liquid
    nobody had and the carry could take 0.37 of the oil it asked for (\`npm run rimflux\`).

    The oil, in the cell. A rim cell of 0.046 was asked for 0.055 in one step, 1.2 times all it
    held, and the lens behind refilled it by the next. Water follows the oil in, so the oil's
    share of the face falls as the cell empties, dc/dt = −C·c, C the cells of oil the face pulls a step:
    the share through the step is c·(1 − e^−C)/C, and what leaves, 1 − e^−C of the cell, is
    never more than it held. C is the last step's (the gradient's, in the fifth N²), as the valve's p′ is.

    Oil also flows in behind as the face lets it out, and on a pressed plate that is nearly all
    there is: the kicked dish of \`npm run oilkept\` sends about ten cells' worth through a rim
    cell in one step. Counting only what the cell held, e^−C of it, left a tenth of the face open
    and shut the rest (b 0.98), while the oil kept coming, and the cell packed to 6.35 of full.
    So dc/dt = F·c_in − C·c, with F the cells of liquid its inner faces brought in last step (the
    sixth N²) and c_in the share of the cells upstream, now: the share through the step is
    w + (c − w)·(1 − e^−C)/C, w = (F/C)·c_in. With nothing behind (F = 0) that is the line above,
    with as much coming in as going out and the same liquid behind it is c, the whole face is
    open and the step is main's. The water leaving with it is replaced from behind the same way.
    The packing goes to 1.03, where main reads 1.12.

    The water, in the trough. Drawn back in (p′ < 0) it came at 1 − c of the face however
    little water the trough still had: beside a trough cell 0.96 oil, all but a twenty-fifth of
    what the solve drew in was not there to draw. So that share is what is water of
    the trough's cell beside it (the wetter of two at a corner).

    With these the oil carried is 0.974 of the oil driven at this step and all of it at half the
    step: what is left is oil that the solve has coming in and going out again within one step,
    and the carry lets a cell give no more than it holds.
  */
  let pulls = select(0.0, mob[4 * nn + kq], arrayLength(&mob) >= u32(6 * nn) && R.b.y > 0.5) * S.l * S.disp;
  let gives = select(1.0, (1.0 - exp(-pulls)) / max(pulls, 1e-6), pulls > 1e-3);
  var through = 0.0;
  var behind = rimC;
  if (pulls > 1e-3 && !sealed) {
    through = clamp(mob[5 * nn + kq] * S.l * S.disp / pulls, 0.0, 1.0);
    var came = 0.0;
    var oilCame = 0.0;
    for (var ax = 0; ax < 2; ax++) {
      let va = select(uf.y, uf.x, ax == 0);
      let nb = q - select(vec2i(0, 1), vec2i(1, 0), ax == 0) * select(-1, 1, va > 0.0);
      if (nb.x < 0 || nb.y < 0 || nb.x >= n || nb.y >= n || pastOpenRim(nb)) { continue; }
      came += abs(va);
      oilCame += abs(va) * clamp(textureLoad(mixT, min(nb * mixDims / n, mixDims - 1), 0).r, 0.0, 1.0);
    }
    if (came > 1e-9) { behind = oilCame / came; }
  }
  let oilOpen = !sealed && (rimC > 0.0 || through * behind > 0.0) && lastP > eo;
  var oilShare = select(0.0, min(through * behind + (rimC - through * behind) * gives, 1.0), oilOpen);
  if (sealed && rimC >= 0.5) { oilShare = rimC; }
  var waterShare = 1.0 - rimC;
  if (oilOpen) { waterShare += through * (rimC - behind) * (1.0 - gives); }
  if (oilOpen && lastP < 0.0) {
    var water = 0.0;
    for (var wf = 0; wf < 4; wf++) {
      let nb = q + select(vec2i(0, select(1, -1, wf == 3)), vec2i(select(1, -1, wf == 1), 0), wf < 2);
      if (nb.x < 0 || nb.y < 0 || nb.x >= n || nb.y >= n || !pastOpenRim(nb)) { continue; }
      water = max(water, 1.0 - clamp(textureLoad(mixT, min(nb * mixDims / n, mixDims - 1), 0).r, 0.0, 1.0));
    }
    waterShare *= water;
  }
  var shut = clamp(1.0 - oilShare - waterShare, 0.0, 1.0);
  var drive = select(0.0, oilShare * eo, oilOpen);
  if (pastOpenRim(q)) { shut = 0.0; drive = 0.0; oilShare = 0.0; }
  if (arrayLength(&mob) >= u32(2 * nn)) { mob[nn + kq] = shut; }
  if (arrayLength(&mob) >= u32(3 * nn)) { mob[2 * nn + kq] = drive; }
  if (arrayLength(&mob) >= u32(4 * nn)) { mob[3 * nn + kq] = oilShare; }
  /*
    Under a hand what is stored is u* + K·Δt·U, which the gradient takes
    back down by c, and at a brisk hand's speed it is past VEL_BOUND: the
    bound cut a hand at five cells a step to 2.8 (\`npm run fingerflow\`).
    So the hand's cells are bounded at what the half float holds instead;
    elsewhere the speed stays held to VEL_BOUND as it was.
  */
  if (grip > 0.0) {
    var o = vec4f(ustar, uf.z, uf.w);
    if (!finite4(vec4f(o.xyz, 0.0))) { o = vec4f(0.0); }
    let sp = length(o.xy);
    if (sp > 60000.0) { o = vec4f(o.xy * (60000.0 / sp), o.z, o.w); }
    o.z = clamp(o.z, -VEL_BOUND, VEL_BOUND);
    textureStore(dst, q, o);
    return;
  }
  textureStore(dst, q, safeVel(vec4f(ustar, uf.z, uf.w)));
}`,

    /*
      The right-hand side, in the units the old projection's divergence used
      (its 4p − Σp = b became Σ M_f (p − p_nb) = b), so the air's terms come
      across unchanged.

      The flux through each face is the mean of the two cells' M·u*, and a
      wall's ghost cell mirrors the normal component so that mean is zero on
      the wall (the old \`velG\`).

      The press is the flux form of the old −(1/h)∂h/∂t: −∂h/∂t itself, since
      the h is in the mobility now, in the rest gap's units and in the flow's
      clock. And it is the gap's own change since the last step, kept here a
      cell at a time in \`gapBefore\`, not the squeeze field's rate. That rate was a
      press's push drawn out over a quarter of a second by \`gapMemory\`
      while the dent itself landed at once, so the liquid it moved was not the
      liquid the glass displaced: integrated, it moved what the memory said,
      whatever the gap did. (A thin gap runs no memory now, PLAN 18a-5, and
      the rate is the gap's change too; the gap is still the one read.) Read off the gap, what leaves is exactly what the
      glass pushed out, and what the spring lets back in comes back. No plate
      mean is taken off it, because the rim is open: that uniform sink is
      what made a press push nothing in particular.

      The bubbles are the old kernel's two terms, each already averaging to
      zero: the air arriving as a source, and the air standing as no
      mobility (hsPrep, PLAN 15g-8d), so the liquid goes round a bubble.

      A.a = (air push, unused, air cover, h0),
      A.b = (the air's mean per displacement, 1/disp, 1 to take the gap as it is without a rate).
    */
    pourVolume: `${HEAD}${COMMON}
@group(0) @binding(2) var<storage, read_write> poured: array<f32>;
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (!inGrid(id)) { return; }
  let d = length(uvOf(id) - A.a.xy) / max(A.a.z, 1e-6);
  if (d >= 1.0) { return; }
  let k = i32(id.x) + i32(id.y) * i32(S.n);
  poured[k] = poured[k] + clamp((1.0 - d * d) * A.a.w, 0.0, 1.0);
}`,

    hsDivergence: `${HEAD}${COMMON}
@group(0) @binding(2) var vel: texture_2d<f32>;
@group(0) @binding(3) var sq: texture_2d<f32>;
@group(0) @binding(4) var air: texture_2d<f32>;
@group(0) @binding(5) var airPrev: texture_2d<f32>;
@group(0) @binding(6) var dst: texture_storage_2d<r32float, write>;
@group(0) @binding(7) var<storage, read> mob: array<f32>;
@group(0) @binding(8) var<storage, read_write> gapBefore: array<f32>;
@group(0) @binding(9) var<storage, read_write> poured: array<f32>;
@group(0) @binding(10) var<storage, read> flow: array<vec4f>;
@group(0) @binding(11) var<storage, read_write> flowStar: array<vec2f>;
@group(0) @binding(12) var capF: texture_2d<f32>;
@group(0) @binding(13) var<storage, read> wetJump: array<f32>;
${THIN_FACE_WGSL}
const DRY_FACES = array<vec2i, 4>(vec2i(1, 0), vec2i(-1, 0), vec2i(0, 1), vec2i(0, -1));
${FACE_STAR}
${CAP_FACE_FLUX}
// Cell q's star flux east (ax 0) or north (ax 1), on the open rim only its water and its overflow (thinFace.ts, hsRim).
fn rimStar(q: vec2i, ax: i32, n: i32) -> f32 {
  let b = q + select(vec2i(0, 1), vec2i(1, 0), ax == 0);
  return (starFace(q, ax, n) + capFlux(q, ax, n)) * hsRim(q.x + q.y * n, b.x + b.y * n, n);
}
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (!inGrid(id)) { return; }
  let p = vec2i(id.xy);
  let n = i32(S.n);
  /*
    What the step's u* would carry through each face, M·u* (FACE_STAR in
    wgsl/thinFlow.ts, PLAN 18a-8): the face's own velocity from the last
    step plus what this step's forces asked of its two cells. A face of a
    cell the air fills (no mobility, hsPrep) carries nothing: not the
    pressure's flux, whose coefficient is zero there, and not u*'s either.
    Left in, half the liquid's beside it pushed into the air with nothing
    to answer it, and the air's pressure rose without bound; so the dry
    cell's own equation is p = anything, b = 0. The grid's wall carries
    nothing either. This cell's east and north faces are kept for
    hsGradient, which takes the solve's correction from them. And the oil's
    capillary flux, laid at the faces with the pressure's own weights so a
    round drop's force is exactly a gradient (capFace, PLAN 38e-2b).
  */
  let east = rimStar(p, 0, n);
  let north = rimStar(p, 1, n);
  flowStar[p.x + p.y * n] = vec2f(east, north);
  let div = east - rimStar(p - vec2i(1, 0), 0, n) + north - rimStar(p - vec2i(0, 1), 1, n);
  let dry = mob[p.x + p.y * n] == 0.0;
  let now = clamp(textureLoad(air, p, 0).r, 0.0, 1.0);
  let was = clamp(textureLoad(airPrev, p, 0).r, 0.0, 1.0);
  let g = textureLoad(sq, p, 0).r;
  /*
    The air arriving since the last step, as the liquid it displaces: the
    share of the cell it now fills, times the cell's depth in rest gaps, per
    unit of the step's displacement (A.b.y), in the units of the press's dh
    and the pour below. Less the plate's mean (A.b.x, the same in the same
    units), so the cover glass takes up what the bubbles add, as it did.

    It was the share per second of the plate's clock, clamped to ±40 (PLAN
    15g-8b). On Classic's step (dt 0.0018 s, displacement 0.00065) a bubble
    arriving whole asked for 541 a second and got 40, and the right source
    is 1546: the flow carried 2.6% of the liquid the bubble stood on, a
    growing one 14%, and airExclude deleted the rest and the CPU painted a
    copy of it back round the rim from the readback mirror, which on a slow
    machine was frames out of date. No standing air term: a still bubble
    pushes nothing (see divergence in wgsl/fluid.ts).
  */
  let rate = (now - was) * hsGap(g, A.a.w) * A.b.y - A.b.x;
  let k = p.x + p.y * n;
  let dh = select((g - gapBefore[k]) / A.a.w * A.b.y, 0.0, A.b.z > 0.5);
  gapBefore[k] = g;
  /*
    Liquid poured onto the plate since the last step (PLAN 18c, pourVolume):
    a share of the column, so h·share of liquid in rest-gap units, which
    has to go somewhere, so it is a source, as a gap opening is a sink, in
    the same units (per displacement, A.b.y). It pushes the liquid round it
    outward, u_r = Q/(2πrh), and what reaches the open rim leaves. Taken and
    emptied here, as gapBefore is kept here.
  */
  let pour = poured[k] * hsGap(g, A.a.w) * A.b.y;
  poured[k] = 0.0;
  let q = rate * A.a.x - dh + pour;
  var edgeJump = 0.0;
  let mi = mob[k];
  let openEdge = arrayLength(&wetJump) >= u32(n * n) && mi >= 0.0;
  if (openEdge) {
    for (var fk = 0; fk < 4; fk++) {
      let nb = p + DRY_FACES[fk];
      if (!hsIn(nb.x, nb.y, n)) {
        if (!hsRimDirPinned(k, hsDirBit(DRY_FACES[fk]), n)) { edgeJump += hsHarm(mi, 55.0 * mi) * wetJump[k]; }
        continue;
      }
      let mn = mob[nb.x + nb.y * n];
      if (mn < 0.0) {
        edgeJump += hsEdge(mi, mn, k, nb.x + nb.y * n, n) * (wetJump[k] + wetJump[nb.x + nb.y * n]);
      }
    }
  }
  // The oil's own drive across the open rim, G·J (thinFace.ts, hsOilEdge; PLAN 18g-8e): outside openEdge,
  // which only a wetted plate binds, since the oil meets the rim at every step.
  if (mi >= 0.0) {
    for (var fo = 0; fo < 4; fo++) {
      let nb = p + DRY_FACES[fo];
      if (hsIn(nb.x, nb.y, n)) { edgeJump += hsOilEdge(mi, mob[nb.x + nb.y * n], k, nb.x + nb.y * n, n); }
    }
  }
  var b = -div / S.n + q / (S.n * S.n) + edgeJump;
  if (!(abs(b) < 1e30) || dry) { b = 0.0; }
  textureStore(dst, p, vec4f(b, 0.0, 0.0, 0.0));
}`,

    /*
      Red-black Gauss-Seidel on level 0 (packed pressure, A.a.x == 0) and on
      row-major coarse levels (A.a.x == n). A.a = (n or 0 for level 0, parity,
      openEdge on level 0 / first on coarse). Fused into one entry point so cold
      open compiles one pipeline.
    */
    hsSmooth: `${HEAD}${COMMON}
@group(0) @binding(2) var<storage, read> b: array<f32>;
@group(0) @binding(3) var<storage, read_write> pr: array<f32>;
@group(0) @binding(4) var<storage, read> mob: array<f32>;
@group(0) @binding(5) var<storage, read> fc: array<f32>;
@group(0) @binding(6) var dv: texture_2d<f32>;
@group(0) @binding(7) var<storage, read> wetJump: array<f32>;
${ROWS0}
${rowsWith('pr', 'mob')}
@compute @workgroup_size(64)
fn main(@builtin(global_invocation_id) id: vec3u) {
  let fine = A.a.x < 0.5;
  let n = select(i32(A.a.x), i32(S.n), fine);
  let half = (n + 1) / 2;
  let i = i32(id.x);
  if (i >= n * half) { return; }
  let parity = i32(A.a.y);
  let y = i / half;
  let x = 2 * (i % half) + ((y + parity) & 1);
  if (x >= n) { return; }
  let mi = mob[x + y * n];
  if (fine) {
    if (mi < 0.0) { pr[parity * n * half + i] = 0.0; return; }
    let s = hsSums0(x, y, n, mi, A.a.z > 0.5);
    pr[parity * n * half + i] = select(0.0, (textureLoad(dv, vec2i(x, y), 0).r + s.y) / s.x, s.x > 0.0);
    return;
  }
  if (mi < 0.0) { pr[x + y * n] = 0.0; return; }
  let s = hsRowSums(x, y, n);
  let num = select(s.y, 0.0, A.a.z > 0.5);
  pr[x + y * n] = select(0.0, (b[x + y * n] + num) / s.x, s.x > 0.0);
}`,

    /*
      A coarse level's faces, from the level above it.

      A mobility a cell, each coarse cell's the mean of the four under it,
      is wrong exactly where the physics is: a press floors the gap in a dent
      whose edge is a jump of fifty in mobility, and a coarse cell straddling
      that edge averages it to half open, so the coarse grid sees a leak the
      fine grid does not have.

      So a coarse level keeps a coefficient a face, built as a flux through
      the fine cells would go. Between two coarse centres a row crosses three
      fine faces in series (half of the one inside the first coarse cell, the
      one on the coarse face, half of the one inside the second), so its
      conductance is 1 / (½/f₁ + 1/f₂ + ½/f₃); the two rows the coarse face
      covers are side by side, so theirs add. On an even mobility that is
      the fine coefficient again, which is the old coarse operator; across a
      jump it is the series sum a pipe would give.

      A coarse cell is held at the rim's pressure when any of its four is.
      Its correction goes bilinearly onto the fine cells round it, and a
      coarse cell half past the rim that carries one lays it on the last fine
      cells inside, which the fine sweeps then have to take back off. Held at
      zero, the coarse level carries only the inside's correction and the
      fine sweeps settle the last cell. Measured on a press in a floored dent
      at 128², the flow left after the step that should remove it: 8% with a
      coarse cell held when two of its four were, 1.7% when any was (and it
      diverged when three had to be).


      One kernel for every level: A.a.y is 1 when the level above is level
      0, whose faces are the harmonic means of its cells (\`mf\` read as
      cells, \`ff\` unused), and 0 when it is a coarse level with faces of
      its own. A.a.x is the fine level's size.
    */
    hsCoarsen: `${HEAD}${COMMON}
@group(0) @binding(2) var<storage, read> mf: array<f32>;
@group(0) @binding(3) var<storage, read> ff: array<f32>;
@group(0) @binding(4) var<storage, read_write> mc: array<f32>;
@group(0) @binding(5) var<storage, read_write> fcOut: array<f32>;
${thinRimWgsl('mf')}
// The fine level's face toward +x (axis 0) or +y (axis 1) from (x, y); zero off the grid; level 0's open rim as thinFace.ts.
fn fineFace(x: i32, y: i32, axis: i32, n: i32) -> f32 {
  let qx = x + select(0, 1, axis == 0);
  let qy = y + select(0, 1, axis == 1);
  if (!hsIn(x, y, n) || !hsIn(qx, qy, n)) { return 0.0; }
  if (A.a.y > 0.5) { return hsHarm(abs(mf[x + y * n]), abs(mf[qx + qy * n])) * hsRim(x + y * n, qx + qy * n, n); }
  return ff[axis * n * n + x + y * n];
}
// One row's conductance from a coarse centre to the next: three fine faces in series.
// Any face that is there and shut (a bubble's core, PLAN 15g-8d) shuts the row:
// floored at 1e-20 instead, a coarse cell walled by two shut rows read a
// conductance of 1e-20, its correction came out 1e20 times its residual, and the
// plate's colour broke into a checkerboard the step after a bubble stood.
// The third face may also not be there at all, on an odd level's last row or
// column (fluid/core.ts, the levels): the next coarse cell is then the one fine
// cell beyond the middle face, and the row ends at its centre, two faces in
// series, not three (third false). Read as a face of 1e-20 instead, the edge
// column's cells had one conductance of 2e-20 and nothing else, the sweeps set
// their pressure to the residual over it, and the prolongation laid that on the
// fine cells at the dish's edge: in the 2 mm gap on 130², the flux round a lifted
// press grew 3% a step from nothing, to 6,000 times the press's own flux by the
// 300th step. Read as shut, as a bubble's face is, the edge column is cut off.
fn series(a: f32, b: f32, c: f32, third: bool) -> f32 {
  if (a <= 0.0 || b <= 0.0) { return 0.0; }
  if (!third) { return 1.0 / (0.5 / a + 1.0 / b); }
  if (c <= 0.0) { return 0.0; }
  return 1.0 / (0.5 / a + 1.0 / b + 0.5 / c);
}
@compute @workgroup_size(64)
fn main(@builtin(global_invocation_id) id: vec3u) {
  let n = i32(A.a.x);
  let nc = (n + 1) / 2;
  let i = i32(id.x);
  if (i >= nc * nc) { return; }
  let x = 2 * (i % nc);
  let y = 2 * (i / nc);
  let ex = x + 3 < n;
  let ny = y + 3 < n;
  let east = series(fineFace(x, y, 0, n), fineFace(x + 1, y, 0, n), fineFace(x + 2, y, 0, n), ex)
           + series(fineFace(x, y + 1, 0, n), fineFace(x + 1, y + 1, 0, n), fineFace(x + 2, y + 1, 0, n), ex);
  let north = series(fineFace(x, y, 1, n), fineFace(x, y + 1, 1, n), fineFace(x, y + 2, 1, n), ny)
            + series(fineFace(x + 1, y, 1, n), fineFace(x + 1, y + 1, 1, n), fineFace(x + 1, y + 2, 1, n), ny);
  fcOut[i] = east;
  fcOut[nc * nc + i] = north;
  // A fine cell past an odd level's edge is not there, so it is not open either (fineFace, and fluid/core.ts on the levels).
  let a = mf[x + y * n];
  let b = select(1.0, mf[x + 1 + y * n], x + 1 < n);
  let c = select(1.0, mf[x + (y + 1) * n], y + 1 < n);
  let d = select(1.0, mf[x + 1 + (y + 1) * n], x + 1 < n && y + 1 < n);
  var nOpen = select(0, 1, a < 0.0) + select(0, 1, b < 0.0) + select(0, 1, c < 0.0) + select(0, 1, d < 0.0);
  if (A.a.z > 0.5 && (x == 0 || y == 0 || x + 1 >= n - 1 || y + 1 >= n - 1)) { nOpen += 1; }
  mc[i] = select(1.0, -1.0, nOpen >= 1);
}`,

    /*
      The residual, summed four fine cells to a coarse one, on level 0
      (packed pressure, A.a.x == 0) and on the row-major coarse levels
      (A.a.x == n). b is in cell units, so the coarse right-hand side is the
      sum, as mgRestrict0 and mgRestrict do. Nothing from a cell held at the
      rim's pressure: its equation is p = 0, and it holds. A.a.z is level
      0's openEdge (the wet edge's air held at the rim's pressure); the
      coarse levels carry theirs in the mobility already.

      Level 0 and the coarse levels were two kernels (hsRestrict0 and
      hsRestrict) until PLAN 53-12d-3b, and are one entry point now for the
      same reason hsSmooth is: every pipeline is compiled before the plate's
      first thin step, and the cold open pays for each (53-12d-3). The two
      branches are the two kernels' bodies as they were, chosen by A.a.x,
      which is uniform, so the dispatches, their sizes and what each cell
      computes are unchanged; the level's unused bindings get the blanks
      hsSmooth's do (passes.ts, hsLevelsOf).
    */
    hsRestrict: `${HEAD}${COMMON}
@group(0) @binding(2) var<storage, read> b: array<f32>;
@group(0) @binding(3) var<storage, read> pr: array<f32>;
@group(0) @binding(4) var<storage, read> mob: array<f32>;
@group(0) @binding(5) var<storage, read> fc: array<f32>;
@group(0) @binding(6) var dv: texture_2d<f32>;
@group(0) @binding(7) var<storage, read> wetJump: array<f32>;
@group(0) @binding(8) var<storage, read_write> bc: array<f32>;
${ROWS0}
${rowsWith('pr', 'mob')}
// Zero for a fine cell past the grid: an odd level's last coarse row or column covers one fine cell (fluid/core.ts, the levels).
fn res0(x: i32, y: i32, n: i32) -> f32 {
  if (!hsIn(x, y, n)) { return 0.0; }
  let mi = mob[x + y * n];
  if (mi < 0.0) { return 0.0; }
  let s = hsSums0(x, y, n, mi, A.a.z > 0.5);
  return textureLoad(dv, vec2i(x, y), 0).r - (s.x * pr[hsPacked(x, y, n)] - s.y);
}
fn res(x: i32, y: i32, n: i32) -> f32 {
  if (!hsIn(x, y, n) || mob[x + y * n] < 0.0) { return 0.0; }
  let s = hsRowSums(x, y, n);
  return b[x + y * n] - (s.x * pr[x + y * n] - s.y);
}
@compute @workgroup_size(64)
fn main(@builtin(global_invocation_id) id: vec3u) {
  let fine = A.a.x < 0.5;
  let n = select(i32(A.a.x), i32(S.n), fine);
  let nc = (n + 1) / 2;
  let i = i32(id.x);
  if (i >= nc * nc) { return; }
  let x = 2 * (i % nc);
  let y = 2 * (i / nc);
  if (fine) {
    bc[i] = res0(x, y, n) + res0(x + 1, y, n) + res0(x, y + 1, n) + res0(x + 1, y + 1, n);
    return;
  }
  bc[i] = res(x, y, n) + res(x + 1, y, n) + res(x, y + 1, n) + res(x + 1, y + 1, n);
}`,

    /*
      The coarse correction brought up, bilinear between cell centres as
      mgProlong does, and never onto a cell held at the rim's pressure. A.a.x
      is the fine level's size, or 0 for level 0's packed pressure.
    */
    hsProlong: `${HEAD}${COMMON}
@group(0) @binding(2) var<storage, read> e: array<f32>;
@group(0) @binding(3) var<storage, read_write> p: array<f32>;
@group(0) @binding(4) var<storage, read> m: array<f32>;
fn ec(x: i32, y: i32, k: i32) -> f32 { return e[clamp(x, 0, k - 1) + clamp(y, 0, k - 1) * k]; }
@compute @workgroup_size(64)
fn main(@builtin(global_invocation_id) id: vec3u) {
  let fine = A.a.x < 0.5;
  let n = select(i32(A.a.x), i32(S.n), fine);
  let k = (n + 1) / 2;
  let i = i32(id.x);
  if (i >= n * n) { return; }
  if (m[i] < 0.0) { return; }
  let x = i % n;
  let y = i / n;
  let c = (vec2f(f32(x), f32(y)) + 0.5) * 0.5 - 0.5;
  let c0 = vec2i(floor(c));
  let f = c - vec2f(c0);
  let j = select(i, hsPacked(x, y, n), fine);
  p[j] = p[j] + mix(mix(ec(c0.x, c0.y, k), ec(c0.x + 1, c0.y, k), f.x),
                    mix(ec(c0.x, c0.y + 1, k), ec(c0.x + 1, c0.y + 1, k), f.x), f.y);
}`,

    /*
      The velocity the step ends with: u = c u* − M∇p / h, face by face.

      Each face's flux is what u* would carry through it (hsDivergence's
      flowStar) less its own coefficient times the pressure step across it,
      M_f·ΔP, which is what the solve made conserve liquid; its velocity is
      that over the face's gap (the mean of its two cells'), and it is kept
      as the flow's state for the next step and for the carries (\`flow\`,
      PLAN 18a-8). The cell's velocity is the mean of its two faces on each
      axis, for everything that reads the flow at a cell. On a plate of one
      gap and one liquid that is c u* − c∇p by central differences, the old
      gradientSubtract with the drag in it; where the gap changes, the face
      beside a tight cell carries what a tight cell can. A face on the
      grid's wall carries nothing, and a neighbour past the rim is at p = 0.
      A.a.x is h0.

      Before 18a-8 the cell kept its own M·u* less the mean of its faces'
      corrections, and the faces saw only the mean of two cells' u*: a
      checkerboard in the cells' velocities was a mode the solve never saw,
      which only the drag took out (a laid one kept 93% of itself through
      a step of water, \`npm run gridnull\`; 4e-8 now).
    */
    hsGradient: `${HEAD}${COMMON}
@group(0) @binding(2) var vel: texture_2d<f32>;
@group(0) @binding(3) var sq: texture_2d<f32>;
@group(0) @binding(4) var dst: texture_storage_2d<rgba16float, write>;
@group(0) @binding(5) var<storage, read> pr: array<f32>;
@group(0) @binding(6) var<storage, read_write> mob: array<f32>;
@group(0) @binding(7) var<storage, read_write> seen: array<f32>;
@group(0) @binding(8) var<storage, read> flowStar: array<vec2f>;
@group(0) @binding(9) var<storage, read_write> flow: array<vec4f>;
@group(0) @binding(10) var<storage, read> wetJump: array<f32>;${ODD_HALL_GRAD_BINDING}
${THIN_FACE_WGSL}
${halfStored('hgHalf')}
const RIM_FACES = array<vec2i, 4>(vec2i(1, 0), vec2i(-1, 0), vec2i(0, 1), vec2i(0, -1));
fn pAt(x: i32, y: i32, n: i32) -> f32 {
  if (mob[x + y * n] < 0.0) { return 0.0; }
  return pr[hsPacked(x, y, n)];
}
// The velocity through the east (ax 0) or north (ax 1) face of cell q, as the solve made it conserve liquid.
// A face that is not a finite number carries nothing, decided by the face alone, so both cells beside it
// read the same face (the cell's velocity is safeVel's, a cell blown past VEL_BOUND asks to come back next step).
fn faceVel(q: vec2i, ax: i32, n: i32) -> f32 {
  let e = select(vec2i(0, 1), vec2i(1, 0), ax == 0);
  let b = q + e;
  let qIn = hsIn(q.x, q.y, n);
  let bIn = hsIn(b.x, b.y, n);
  if (!qIn && !bIn) { return 0.0; }
  if (!qIn || !bIn) {
    if (arrayLength(&wetJump) < u32(n * n)) { return 0.0; }
    let inC = select(b, q, qIn);
    let mIn = mob[inC.x + inC.y * n];
    if (mIn < 0.0) { return 0.0; }
    let dOut = select(-e, e, qIn);
    if (hsRimDirPinned(inC.x + inC.y * n, hsDirBit(dOut), n)) { return 0.0; }
    // Match hsDivergence's sign for the open grid-edge face: outward flux is positive when p > wetJump.
    let f = S.n * hsHarm(mIn, 55.0 * mIn) * select(1.0, -1.0, qIn) * (wetJump[inC.x + inC.y * n] - pAt(inC.x, inC.y, n));
    let v = f / hsGap(textureLoad(sq, inC, 0).r, A.a.x);
    return select(0.0, v, abs(v) < 1e30);
  }
  let mp = mob[q.x + q.y * n];
  let mq = mob[b.x + b.y * n];
  let ma = abs(mp);
  let mb = abs(mq);
  let star = flowStar[q.x + q.y * n];
  var jump = 0.0;
  if (arrayLength(&wetJump) >= u32(n * n) && (mp < 0.0) != (mq < 0.0)) {
    jump = select(-1.0, 1.0, mp >= 0.0) * (wetJump[q.x + q.y * n] + wetJump[b.x + b.y * n]);
  }
  // A face from liquid to a held cell is where the liquid ends inside the cell (thinFace.ts); between like cells the mean.
  let kq = q.x + q.y * n;
  let kb = b.x + b.y * n;
  if (arrayLength(&wetJump) >= u32(3 * n * n) && (mp < 0.0) != (mq < 0.0)) {
    let liq = select(kb, kq, mp >= 0.0);
    let air = select(kq, kb, mp >= 0.0);
    if (hsRimPinned(liq, air, n)) { return 0.0; }
  }
  let fc = select(select(hsEdge(mq, mp, kb, kq, n), hsEdge(mp, mq, kq, kb, n), mp >= 0.0), hsHarm(ma, mb), (mp < 0.0) == (mq < 0.0));
  // The oil's own drive across an open rim face, G·J, out of the dish cell (thinFace.ts, hsOilEdge; PLAN 18g-8e).
  var oil = 0.0;
  if ((mp < 0.0) != (mq < 0.0)) { oil = select(-hsOilEdge(mq, mp, kb, kq, n), hsOilEdge(mp, mq, kq, kb, n), mp >= 0.0); }
  var f = select(star.y, star.x, ax == 0) - S.n * (fc * (pAt(b.x, b.y, n) - pAt(q.x, q.y, n) + jump) + oil);${ODD_HALL_FACE_STEP}
  let h = 0.5 * (hsGap(textureLoad(sq, q, 0).r, A.a.x) + hsGap(textureLoad(sq, b, 0).r, A.a.x));
  let v = f / h;
  return select(0.0, v, abs(v) < 1e30);
}
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (!inGrid(id)) { return; }
  let q = vec2i(id.xy);
  let n = i32(S.n);
  let v = textureLoad(vel, q, 0);
  let mi = abs(mob[q.x + q.y * n]);
  let pi = pAt(q.x, q.y, n);
  let east = faceVel(q, 0, n);
  let north = faceVel(q, 1, n);
  let west = faceVel(q - vec2i(1, 0), 0, n);
  let south = faceVel(q - vec2i(0, 1), 1, n);
  let u = 0.5 * vec2f(east + west, north + south);
  flow[q.x + q.y * n] = vec4f(east, north, pi, 0.0);
  // Already a half float (halfStore.ts), so the store keeps it exactly and the faces' kernels read back the same number on any adapter.
  textureStore(dst, q, safeVel(vec4f(hgHalf(u.x), hgHalf(u.y), v.z, v.w)));
  let h = hsGap(textureLoad(sq, q, 0).r, A.a.x);
  /*
    The pressure the rest of the step sees. bodyAdvect, phaseAdvect and
    mixAdvect correct their face velocities with the last projection's
    pressure (Rhie–Chow): the old projection took the wide gradient of p
    from every cell, so they put back the face's compact one in its place.
    This one took (M/h)·∇P, the mobility over the gap, which is the drag's
    c = 1/(1 + kΔt) where the gap is smooth: so the pressure that plays the
    old p's part here is c·P, and that is what they are given. Handing them
    P itself over-corrected by 1/c, a factor of 7 on the thickest liquid;
    c·P is exact where c is flat and never corrects more than P would where
    it is not (c ≤ 1). The solve keeps P in a buffer of its own, so the old
    solver's pressure buffer only ever holds a pressure in its own sense.

    On a thin gap the colour's and the oil's carries, carryCourant and the
    ferrofluid's volume carry no longer read it: they cross the solve's own
    faces (THIN_FACE in wgsl/fluid.ts, PLAN 15b; since 18a-8 the faces this
    writes to \`flow\`), which are exact where c is not flat, at a hand's
    rim above all. What
    still reads c·P here is phaseAdvect's area form (Phase Volume off, or
    the step before it is primed) and the old plate's carries.
  */
  seen[hsPacked(q.x, q.y, n)] = select(pi * mi / h, 0.0, mob[q.x + q.y * n] < 0.0);
  /*
    How fast the open rim pulls on this dish cell's oil and how fast its
    inner faces fill it (PLAN 18g-8i), for the next hsPrep to open no more of
    the face than the cell and what comes in behind can fill: the
    oil's own outward velocity, (v − v_J)/(1 − b) + v_J/s_o with v_J its drive
    G·J over the face's gap, summed over the cell's rim faces, face gap over
    cell gap. Times l·disp it is the cells of oil pulled a step.
    The faces are the four already read for u, not read again: faceVel
    inlined four more times in the loop made SwiftShader's compile of this
    kernel take twelve minutes against main's twenty seconds.
  */
  let nn = n * n;
  if (arrayLength(&mob) >= u32(6 * nn)) {
    let k0 = q.x + q.y * n;
    let mk = mob[k0];
    let so = mob[3 * nn + k0];
    var pull = 0.0;
    var feed = 0.0;
    if (mk >= 0.0) {
      for (var fo = 0; fo < 4; fo++) {
        let d = RIM_FACES[fo];
        let nb = q + d;
        if (!hsIn(nb.x, nb.y, n)) { continue; }
        // The four faces' velocities are the ones read above, outward: east, west, north, south as RIM_FACES.
        let vo = select(select(-south, north, fo == 2), select(-west, east, fo == 0), fo < 2);
        let hf = 0.5 * (h + hsGap(textureLoad(sq, nb, 0).r, A.a.x));
        if (mob[nb.x + nb.y * n] >= 0.0) { feed += max(-vo, 0.0) * hf / h; continue; }
        let vj = -S.n * hsOilEdge(mk, mob[nb.x + nb.y * n], k0, nb.x + nb.y * n, n) / max(hf, 1e-9);
        pull += max((vo - vj) / max(1.0 - mob[nn + k0], 1e-6) + select(0.0, vj / so, so > 0.0), 0.0) * hf / h;
      }
    }
    mob[4 * nn + k0] = pull;
    mob[5 * nn + k0] = feed;
  }
}`,
  };
}

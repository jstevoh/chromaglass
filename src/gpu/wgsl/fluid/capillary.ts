/**
 * The oil's capillary physics: its chemical potential, the rim's pressure round
 * the ring, the capillary force σ κ ∇c̃, and the film between drops that keeps
 * two drops two.
 *
 * Kernels moved here from `wgsl/fluid.ts` as they were (PLAN 19ai-6); that file's
 * header says what the WGSL port changes everywhere, and `KERNELS` there is still
 * the one table every pass is asked for by name.
 */

import { OPEN_RIM, DISH_GAP_FIELD_UV, DISH_METRES, DISH_REST_GAP, DISH_GAP_RANGE } from '../../../lib/turntable';
import { HEAD, W, FILM_DRAIN_READ_WGSL } from './shared';
import { RIM_SIDE } from './oil';
import { OIL_SPINODAL, OIL_WELL, KAPPA_WAX, KAPPA_WATER, GLASS_FIN_METRES, LAMP_COOL_FROM, LAMP_GLASS, OIL_THERMAL_DSIGMA, OIL_TENSION_SIGMA, SEALED_TENSION } from '../../fluid/constants';

/*
  How far inside the rim the rim's pressure is laid in (CAPILLARY, below), in
  cells. A gradient moves nothing wherever it is laid, so the width is only
  how gently Φ comes up: over a band this wide its radial part is about the
  capillary force's own size at an edge four cells wide, and the band is
  still a twentieth of a 192 plate's radius.
*/
const RIM_BAND = 8;
/** The most samples rimLaplace takes round the ring (its workgroup arrays' length; fluid.ts sizes the ring). */
export const RIM_SAMPLES = 1024;
/*
  How far in from the ring rimLaplace looks for the free edge of a body the
  ring runs through, as a share of the grid (RIM_MARCH, PLAN 19ak-63 d), in
  RIM_MARCH_STEPS strides, and the least oil on a ring sample that counts it
  as part of a body (RIM_RUN_OIL). A third of the grid is past the far side
  of any lens that lies against the rim and short of the dish's middle; a
  body whose free edge is further in than that is held at the reservoir's
  zero (rimLaplace says why). 48 strides is under a cell a stride on a
  128² grid, and the edge is then found to a sixteenth of a stride.
*/
const RIM_MARCH = 0.3;
const RIM_MARCH_STEPS = 48;
const RIM_RUN_OIL = 0.02;
/** The narrowest thread the oil's field draws, in cells: its edge's own width (THREAD, PLAN 38w-27). */
export const THREAD_CELLS = 2.0;
/** How far THREAD reads across the oil each way, in cells: past a 768² grid's rest gap (7.7 cells) and its blur; a walk that runs out of it is across a wide body. */
export const THREAD_REACH = 12;
/*
  How many gaps across a body of oil must be before THREAD_PULL no longer
  slows its pull on the open thin gap, and before it is laid at the solve's
  faces unclipped (capFace, PLAN 38e-2b) and not at the cells. Measured (`npm run pinch`, 512², the
  gap 5.1 cells): with every body that is not a thread held at the wide
  cap, a thread's beads and bulges, wider than the gap but not by much,
  pulled at six caps beside a neck that THREAD_PULL slows, so they sucked
  the neck dry before Rayleigh–Plateau's wave could set the spacing: 8.18
  widths a bead against the law's 4.7. A body is a Hele-Shaw pancake, the
  drop whose rounding 38e-2 measures, once it is several gaps across every
  way; under that its in-plane curve is the gap's own size and it belongs
  with the thread it came from, at the cells and the cap the thread is
  tuned to (38e-2 had wide bodies at six caps, 38e-2b at the faces). So both
  ways: two gaps along the edge's normal (the thread's own walk, carried
  on), and as broad again a gap in from the edge, across the normal.
  Width along the normal alone was not enough (6.70 widths a bead): at a
  bead's shoulder or a thread's tip the normal runs along the thread, not
  across it, and reads it wide; a gap in, across, it reads the thread.
  Both: 4.40 widths (the law's within 7%). A curvature gate instead (κ
  under 1/h or 2/h) split one oval drop into capped tips and uncapped
  flanks, which stretched it rather than rounding it (R 10 at −0.03 of
  the law at 1/h); the breadth a gap in is the same at a small drop's tip
  and flank, and R 10 rounds at 0.88, as with no gate.
*/
export const WIDE_ACROSS = 2;

/*
  A thread's pull, slowed as a whole (PLAN 47k, \`npm run pinch\`): σ in a
  thread's cells is at most THREAD_PULL caps (A.a.y, OIL_CELLS a step) per
  unit of curvature and edge, about four cells³ a step on any grid.

  Measured on main: the beads came at the wrong spacing, and waves too short
  to bead grew. Every cell's capillary force is clipped to the most the oil
  may move in a step, and at the oil's tension (0.024 N/m, Darcy's
  h²/12μ on the 2 mm gap) a 4-cell thread's edge asks for about twelve times
  that: so every edge cell of a thread pushed at the cap whatever its
  curvature, the neck and the bulge alike, and the force kept only its sign.
  Rayleigh–Plateau lives in the difference between the neck's pressure and
  the bulge's, and the clip had taken it out: on main a wave at kr = 1.5,
  which a real thread smooths, grew at 0.055 a step, faster than the one at
  0.55, and four threads from the same noise broke into 13 to 28 beads.

  The obvious fix, no clip, cannot run: a thread a millimetre wide on the
  real gap breaks at σ/r³, about a thousand a second, and the explicit
  force's stable step is a hundredth of a frame. A smaller clip, or a soft
  one, has the same fault, since whatever bounds each cell's force by its
  own size flattens the law. What keeps the law is one factor for the whole
  thread: every thread cell's force times the same number, so the neck's
  pull over the bulge's is what the curvatures say and the thread beads at
  the law's wavelength, 9.4 radii for the plate's oil (4.7 widths; Rayleigh's
  inviscid free thread is 9.0), only slower: it pinches in about a second,
  where a real one takes milliseconds the frame cannot show. The factor is
  set by the grid's step, as the clip is, so on a finer grid the same thread
  is slower; eight caps keeps a 4-cell thread's edge at about half a cap,
  under the clip, which still stood behind it for the thinnest threads and
  their tips until PLAN 38e-2c.

  What the factor is now (38e-2c, capFace.ts's step). On the open thin gap
  a thread's pull is laid at the faces on the semi-implicit step, unclipped,
  and the explicit step's limit that the factor was set by is gone. What is
  left is the grid's: at the solver's own σ (89.5 cells³ a step at Oil
  Tension 0.9) a 3.5-cell thread's fastest wave grows by 0.93 a step, and
  the diffuse edge, a few cells of part-oil, cannot follow a pinch past
  about a tenth a step (\`npm run pinch\` at σ 4 reads the law within 7 to
  11%, at σ 20 6 to 36% slow, at 45 worse). So the factor stays, as the
  frame's time resolution, and it now slows a thread's beads too: every
  open-gap cell that is not a wide body's (WIDE_ACROSS), where until 38e-2c
  a bead was clipped. Wide bodies take none of it, so where a thread leaves
  a pool the two sides are still not on one law (the skeptic pass on
  \`npm run pinch\`, 2026-11-28); capFace spreads each law only among its
  own cells, and one spread over both broke pinch's noisy threads into 5
  and 8 beads. And while the factor binds, from Oil Tension 0.05 or so up
  on the thin gap, the dial no longer changes a thread's speed.
*/
export const THREAD_PULL = 8;
/*
  The oil's capillary force, σ κ ∇c̃, at one cell (mixForce has the physics),
  shared by mixForce and rimLaplace so the rim reads the very force the flow
  is given. Both bind the oil's blur as \`soft\`; A.a.x is σ and A.a.y the most
  it may add, both mixForce's.

  And the rim's share of it (PLAN 18g-6). The thin gap's rim is open: past
  it the liquid is the reservoir round the cover glass, held at the air's
  pressure, p = 0 (wgsl/thinGap.ts). That is the water's pressure there, and
  a cell of water at the rim is right to have it. A cell of oil is not: the
  oil's interface makes the oil σκ above the water round it (Young–Laplace),
  and a body cut by the rim still has its interface past it, in the water
  of the reservoir, so the oil at the rim is at σκ, not at zero. Held at
  zero, the oil just inside the rim was at its body's Laplace pressure and
  the rim's own cells at none, and the difference drained the body out
  through the rim by its own surface tension, with the plate level and
  nothing stirring: in the lab a lens of radius 0.06 laid against the rim at
  Clock Glass's Oil Tension kept 9.6% of its oil after six seconds (\`npm
  run rimhold\`), and the same lens at a hundredth of the tension, or in the
  middle of the dish, kept all of it.

  So the rim holds each cell at the oil's own pressure there, φ: the line
  integral of the capillary force along the rim, ∮ f·dl from a cell of water
  (rimLaplace), which across an interface is the jump σκ the force makes and
  across water or the inside of a body is nothing. Not laid into the
  pressure solve's held cells (which every carry's faces read too,
  THIN_FACE), but as the same thing said in the force: the gradient of
  Φ = w(r)·φ(θ), a ramp w from nothing to one over the last RIM_BAND cells
  inside the rim, taken off the capillary force. A gradient moves nothing
  between two glasses (the pressure takes it, whatever the drag in each
  cell: u = c(f − ∇p)), so inside the band the flow is the flow it was; and
  the solve's p' = p − Φ held at zero on the rim is p held at φ there.
  Everywhere short of the band the force is untouched, to the bit.
*/
/*
  The oil's gradient, and so the edge's normal and its curvature, read the
  same whichever way the edge faces the grid (PLAN 38w-7).

  What was reported (filmed 2026-11-21): Classic's small cells came out as
  rounded squares. A drop squashed between two glasses is round, because its
  surface tension pulls its rim to the shortest outline for its area, and the
  glass has no axes; only the solver's square cells do. Measured in the lab
  (\`npm run cellround\`: still drops of 4.5 to 8 cells' radius in Classic's
  liquid, 192², five seconds, the rim read along 128 rays): the oil came out
  square by a fourfold part of 0.0049 of its radius, every drop the same way
  round, corners on the diagonals (a true square reads 0.07); on Classic's own
  dish at 256² the drawn rims strayed from a circle by 0.15 to 0.34 px,
  against 0.01 to 0.02 for a circle drawn at that size. The picture draws the
  solver's half contour exactly (the field read the same way gives the same
  numbers), so it was the liquid's shape, not the drawing's. With the
  capillary step off the fourfold part fell to 0.0004; Film Hold off changed
  nothing, and Cahn–Hilliard's nine-point Laplacian only trimmed it (0.0050
  to 0.0042). So it was the tension's own reading of the edge.

  Why: the gradient was a central difference along each axis alone. Its
  error goes as ∂³c/∂x³ along x and ∂³c/∂y³ along y, which is not the same
  along an axis and along a diagonal, so on a circle whose band is a cell or
  two wide the normals, and the curvature differenced from them, read
  differently at 0° and at 45°. The pull answers that with a pressure that is
  not the same all round, and a still drop is driven by a small fourfold flow
  (the "spurious currents" every surface-tension solver on a grid has) until
  its outline is the shape whose read curvature is even: a rounded square.

  So each difference is now averaged across it with the weights 1, 4, 1
  (over twelve): the error becomes ∂/∂x of ∇²c, a Laplacian's, the same in
  every direction to leading order. Measured: fourfold 0.0049 → 0.0014 with
  no sign common to the drops, the stray from round 0.025 → 0.012 cells
  (0.011 with no tension at all); on Classic's dish at 256² the drawn rims'
  fourfold part 0.24 → 0.09 px for cells 5 to 7 across, 0.26 → 0.15 for 7
  to 9. Everything built on grad takes it: the
  normals and the curvature differenced from them, the thread's walk across
  itself (THREAD), and capFace's weights and offset to the edge's middle.

  Failed, so not this: κ written out from 3 × 3 isotropic second
  derivatives (∇²c/r − gᵀHg/r³, Mehrstellen weights) read the middle of an
  edge well, and Classic's cells round (0.0011), but a cell off the middle
  badly, where it cancels two large terms: a thread and a film read their
  pull there, and \`npm run pinch\` grew threads 33–39% under the law with 3 to
  5 beads where 21 to 28 belong, and Film Hold moved a lone drop's edge
  (0.023, bar 0.01). Normals from isotropic gradients at all nine cells and
  their isotropic divergence held threads (pinch's waves as main) but left a
  faint common square (−0.0016). Differencing the normals (normalising
  first) is what keeps a cell off the middle right; the normals had to be
  round.

  Then the divergence too (53-16). The normals' divergence was a central
  difference along each axis alone, the same ∂³/∂x³ error the gradient had,
  and on the smallest drops (four to five cells) it read a diamond: under
  Cahn–Hilliard that was hidden, because Cahn–Hilliard's own surface
  diffusion pulls a drop the other way (the faint square above). Jain's
  conservative phase field (oil.ts, mixPhase) has no surface diffusion, only
  a profile it keeps, so cellround on 53-16's branch read what the tension
  alone does: with the curvature zeroed the drops it judges were round
  (signed fourfold −0.0002, the 4.5-cell drop 0.0000), with it a diamond
  (+0.0015, bar ±0.0012; the 4.5-cell drop +0.0055). Averaging each of the
  divergence's differences across it 1 : 4 : 1, as grad's are, made it
  −0.0007 (4.5 cells +0.0010, 3.5 cells +0.0151 → −0.0010), the stray from
  round 0.014 → 0.013 cells, sizes as before. It is the divergence that
  "held threads" above; its common square was Cahn–Hilliard's. The nine
  normals come from one 5 × 5 read of the blurred oil (25 loads, where four
  normals by grad took 32), so the round reading costs less than the old.

  Failed, so not this (53-16): making the oil's [1 4 6 4 1]² blur isotropic
  at fourth order (mixSmooth less 1/384 of a spacing-two mixed fourth
  difference) made the diamond worse (+0.0019): the blur's lean was against
  it, not its cause. Curvature from the log-ratio ψ = ln(c/(1 − c)) the phase
  field steers by, worse again (+0.0019).

  On the 53-16 hybrid (Jain's field plus half a Cahn-Hilliard step, phase.ts
  MIX_PHASE_CH) cellround reads fourfold 0.0011, signed −0.0011, stray 0.012 (12-19, cloud lab), with axis
  normals (grad and gradIn) as its control still failing.
*/
export const CAPILLARY = /* wgsl */ `
fn cs(p: vec2i, n: f32) -> f32 { return textureLoad(soft, clampP(p, n), 0).r; }
// The oil's gradient, each central difference averaged across it 1 : 4 : 1 so it reads the same every way (above).
fn grad(p: vec2i, n: f32) -> vec2f {
  let ne = cs(p + vec2i(1, 1), n);
  let nw = cs(p + vec2i(-1, 1), n);
  let se = cs(p + vec2i(1, -1), n);
  let sw = cs(p + vec2i(-1, -1), n);
  return vec2f(4.0 * (cs(p + vec2i(1, 0), n) - cs(p - vec2i(1, 0), n)) + (ne - nw) + (se - sw),
    4.0 * (cs(p + vec2i(0, 1), n) - cs(p - vec2i(0, 1), n)) + (ne - se) + (nw - sw)) / 12.0;
}
// The edge's unit normal, fading to nothing where there is no edge to have one.
fn edgeUnit(g: vec2f) -> vec2f { return g / sqrt(dot(g, g) + 0.0004); }
fn nrm(p: vec2i, n: f32) -> vec2f { return edgeUnit(grad(p, n)); }
// grad's stencil at cell k of a 5 × 5 read (row-major, five to a row), and the normal from it.
fn gradIn(c: ptr<function, array<f32, 25>>, k: i32) -> vec2f {
  return vec2f(4.0 * ((*c)[k + 1] - (*c)[k - 1]) + ((*c)[k + 6] - (*c)[k + 4]) + ((*c)[k - 4] - (*c)[k - 6]),
    4.0 * ((*c)[k + 5] - (*c)[k - 5]) + ((*c)[k + 6] - (*c)[k - 4]) + ((*c)[k + 4] - (*c)[k - 6])) / 12.0;
}
fn nrmIn(c: ptr<function, array<f32, 25>>, k: i32) -> vec2f { return edgeUnit(gradIn(c, k)); }
// κ = −∇·n̂, by differences of the normals themselves, each averaged across it 1 : 4 : 1 (above);
// positive where the oil is convex.
fn curvature(p: vec2i, n: f32) -> f32 {
  var c: array<f32, 25>;
  for (var j = 0; j < 5; j++) { for (var i = 0; i < 5; i++) { c[j * 5 + i] = cs(p + vec2i(i - 2, j - 2), n); } }
  let e = nrmIn(&c, 13); let w = nrmIn(&c, 11); let u = nrmIn(&c, 17); let d = nrmIn(&c, 7);
  let ne = nrmIn(&c, 18); let nw = nrmIn(&c, 16); let se = nrmIn(&c, 8); let sw = nrmIn(&c, 6);
  return -(4.0 * (e.x - w.x) + (ne.x - nw.x) + (se.x - sw.x) + 4.0 * (u.y - d.y) + (ne.y - se.y) + (nw.y - sw.y)) / 12.0;
}
/*
  The ring rimLaplace integrates along: five cells inside the rim, inside
  every cell the solve holds (the rim's and the grid's edge, hsPrep).

  It was two (18g-6), and a lens laid against the rim at the middle of the
  grid's edge drained out through it: rimhold's edge lens kept 3.6% of its
  oil over six seconds on main. Read in the lab after 60 steps at 128²
  (19ak-63 d): the lens's own pull at its free edge, P on the faces where
  the oil is a half to four fifths, is 0.37 to 0.39, and the hold φ(π) it
  should be answered by read 0.02 (−0.10 before 38e-2d). Two cells in, the
  ring runs through the corners where the lens's edge meets the rim, and
  there c̃ is near one and P is the curvature of a nearly flat, wall-bent
  edge, as large as ±0.9 in single cells: ∫P dc̃ along the ring took its
  jump at the corners and not across the lens's free edge, so the hold
  under-read the body's pressure and the body was pushed out across the
  rim. A body's pressure is one number inside it, so it may be read
  anywhere its free edge crosses the ring; moving the ring in until it
  crosses that edge clear of the corners reads it. Four cells in φ(π) was
  0.23, six 0.36 (and 0.42 on the diagonal, past the edge's 0.37); what the
  edge lens had lost past the rim after 180 steps went 9.3 → 1.8 (five) →
  1.6 (six). Five is the least that reads the edge, and still inside the
  band rimRamp lays Φ over (eleven cells): a drop against the rim that
  reaches less than five cells in is not crossed by the ring and so not
  held, as one reaching less than two was not before. Since 2026-12-22
  the ring reads a body's pressure at its free edge, walked in to from
  here (rimLaplace's "Which pressure"), so the ring only has to cross the
  body, and five cells is kept as the depth the band was laid for.
*/
fn rimRing(n: f32) -> f32 { return ${OPEN_RIM.toFixed(2)} - 5.0 / n; }
// w(r): nothing short of the band, one from a cell and a half inside the rim outward.
fn rimRamp(r: f32, n: f32) -> f32 { return smoothstep(${OPEN_RIM.toFixed(2)} - (1.5 + ${RIM_BAND.toFixed(1)}) / n, ${OPEN_RIM.toFixed(2)} - 1.5 / n, r); }
`;
/*
  A thread's curvature across the gap (PLAN 38w-27), and the capillary force
  σ κ ∇c̃ with it, for mixForce and rimLaplace, which bind the gap (the
  squeeze's red, \`sq\`) beside the oil's blur.

  Reported in the owner's round five: a press stretches Classic's oil into
  threads that stay threads, where the 1969 footage strings them into beads.
  The plate's oil is a field in the plane, and its tension the curvature of
  the outline it draws there. A straight thread drawn that way cannot bead,
  in any model: a varicose wave along it only lengthens its outline, so the
  in-plane tension smooths the wave away. A real thread beads because it is
  round. Its section is a disc of diameter w, whose rim is curved 2/w across
  the thread, out of the plane, so the oil in a neck is at σ(2/w) more than
  the water and the oil in a bulge at less, and the neck empties into the
  bulges until it pinches (Plateau 1873, Rayleigh 1878). That only holds
  while the thread is narrower than the gap. A wider one touches both glasses
  and is a ribbon, its edge a meniscus across the gap whose curvature is
  2/h wherever the gap is the same, so its pressure does not change along
  it and nothing drives a neck: confinement holds a ribbon whole, as Humphry,
  Ajdari, Fernández-Nieves, Stone and Weitz measured in microchannels (Phys.
  Rev. E 79, 056310, 2009). So a pressed thread is a ribbon and holds; let
  the glass up off it, or stretch it thinner than the gap, and it beads.

  So the edge's curvature gains 2/w − 2/h where the oil there is narrower
  than the gap (the 2/h is a ribbon's own, the same everywhere along it, and
  taken off so a ribbon and every wide body read exactly what they did). The
  width is read across the oil along the edge's own normal: from the cell,
  the blurred oil summed a cell at a time both ways until it gives out,
  which across a thread is its width (the blur keeps the sum) and across a
  small drop its diameter, where the same 2/w is the drop's own
  out-of-plane curvature: a drop narrower than the gap is a sphere, 4/D, the
  in-plane outline's 2/D and this one's 2/D. Past the gap the sum stops, as
  only the gap matters, and a walk still in the oil at THREAD_REACH is
  across a wide body (a lifted gap on a 1024² grid is 20 cells).

  The grid sets the floor. The field draws no thread narrower than its own
  edge, two cells or so (THREAD_CELLS), so a gap no wider than that on the
  grid (a 2 mm gap at 192² is 1.9 cells: the CPU mirror and the 192 labs)
  has no thread to bead and nothing changes there; at the app's 512² the
  gap is 5.1 cells and at 768² 7.7.
*/
export const THREAD = /* wgsl */ `
// The oil's blur between its four cells round g, in cells. (Not mix(): mixForce's oil texture has that name.)
fn csAt(g: vec2f, n: f32) -> f32 {
  let c0 = vec2i(floor(g));
  let f = g - floor(g);
  let a = cs(c0, n) + (cs(c0 + vec2i(1, 0), n) - cs(c0, n)) * f.x;
  let b = cs(c0 + vec2i(0, 1), n) + (cs(c0 + vec2i(1, 1), n) - cs(c0 + vec2i(0, 1), n)) * f.x;
  return a + (b - a) * f.y;
}
// 1 where the oil at q runs on along ±t for far cells' worth (the body's
// breadth there, read the same way the walk below reads its width).
fn broad(q: vec2f, t: vec2f, far: f32, n: f32) -> f32 {
  var w = csAt(q, n);
  if (w < 0.5) { return 0.0; }
  for (var k = 1; k <= ${THREAD_REACH}; k++) { let s = csAt(q + t * f32(k), n); if (s < 0.02) { break; } w += s; if (w >= far) { return 1.0; } }
  for (var k = 1; k <= ${THREAD_REACH}; k++) { let s = csAt(q - t * f32(k), n); if (s < 0.02) { break; } w += s; if (w >= far) { return 1.0; } }
  return 0.0;
}
// x: the thread's own curvature across the gap, 2/w − 2/h (0 off a thread
// and on a body wider than the gap); y: 1 on a body wide both ways,
// WIDE_ACROSS gaps along the normal and as broad a gap in from the edge, and
// off the thin gap or off an edge: the only oil that is not a thread's,
// whose pull THREAD_PULL does not slow on the open thin gap (WIDE_ACROSS).
fn threadCurve(p: vec2i, g: vec2f, n: f32) -> vec2f {
  if (S.thinGap < 0.5) { return vec2f(0.0, 1.0); }
  // The gap in this solver's cells: the field in gap units, times DISH_GAP_FIELD_UV for the 200 mm plate's
  // widths, times 0.2 / S.dish for this solver's (PLAN 58-3a). Until then a 2 mm gap read 1.9 cells on the
  // 25 mm dish, where it is 15.4, so every thread there read as one and its 2/h came eight times too strong.
  // On the 200 mm plate the factor is 0.2 / 0.2, one exactly, and the plate is unchanged to the bit.
  let h = max(textureLoad(sq, clampP(p, n), 0).r, 0.0) * ${DISH_GAP_FIELD_UV.toFixed(6)} * n * (${DISH_METRES.toFixed(1)} / S.dish);
  let gl = length(g);
  if (gl < 0.004) { return vec2f(0.0, 1.0); }
  let u = g / gl;
  let o = vec2f(p);
  let far = ${WIDE_ACROSS.toFixed(1)} * h;
  // A gap in from the edge's middle (c̃ ½), not from the cell, so every cell across one edge's band reads
  // the same: from the cell, an R 8 drop's outer tail read thin and its pull went to the cells (PLAN 38e-2b).
  let wide = broad(o + u * (clamp((0.5 - cs(p, n)) / gl, -3.0, 3.0) + h), vec2f(-u.y, u.x), far, n);
  var w = cs(p, n);
  // A walk that runs out of reach still in the oil is across a wide body
  // (a lifted gap on a fine grid is wider than the reach), and reads as one.
  var out = 0;
  for (var k = 1; k <= ${THREAD_REACH}; k++) {
    let s = csAt(o + u * f32(k), n);
    if (s < 0.02) { out++; break; }
    w += s;
    if (w >= far) { return vec2f(0.0, wide); }
  }
  for (var k = 1; k <= ${THREAD_REACH}; k++) {
    let s = csAt(o - u * f32(k), n);
    if (s < 0.02) { out++; break; }
    w += s;
    if (w >= far) { return vec2f(0.0, wide); }
  }
  if (out < 2) { return vec2f(0.0, wide); }
  // A gap no wider than the field's narrowest thread has no thread to bead (THREAD), and nothing to slow.
  if (h <= ${THREAD_CELLS.toFixed(1)}) { return vec2f(0.0, 1.0); }
  if (w >= h) { return vec2f(0.0, 0.0); }
  return vec2f(2.0 / max(w, ${THREAD_CELLS.toFixed(1)}) - 2.0 / h, 0.0);
}
/*
  The meniscus across the gap on a curved glass (PLAN 12-tv-loops-5b).

  What was reported (the owner's half-hour TV film, 2026-12-14): Clock Glass,
  left to Evolve for half an hour, broke into ever smaller dark holes where a
  real clock-glass dish gathers its oil into a few large bodies. Measured on
  the owner's MacBook at 768² (scratch probe, every 20 s): 14 bodies at the
  start, 34 to 68 from minute 8 on, most of them under a few hundred cells,
  each one a drop Evolve's hand had let go of, sitting where it landed.

  Why a real one gathers. The oil does not wet the glass; the water does. So
  every edge of a body is a meniscus bent across the gap, of curvature 2/h,
  and the oil stands at σ·2/h above the water for that alone. Between flat
  glasses h is the same everywhere, so that pressure is the same all round
  every body and moves nothing, which is why THREAD above takes it off. A
  clock glass is not flat: the gap is deepest in the middle and thinnest at
  the rim (Plate Shape, \`plateCurve\`, the rest dome gapRest lays; Clock Glass
  sets 0.6, a gap about 1.6 times the cover's in the middle and 0.4 times at
  the rim). A drop on such a gap is at higher pressure on its rim side than
  on its middle side, so the water pushes it inward until it meets the
  others in the deep middle and merges: a non-wetting drop in a wedge
  migrates toward the wide end (Reyssat, J. Fluid Mech. 748, 2014;
  Dangla, Kayi and Baroud, PNAS 110, 2013, the same force made by etched
  steps). With the term gone it had no reason to move.

  So every edge's curvature gains 2/h_rest − 2/h_cover, the dome's part of
  the meniscus, read at the point given (the edge's middle in capCurve, as
  its own curvature is). Against the cover's gap, so the flat dish's 2/h
  stays off and a flat look (every look but those with a Plate Shape) adds
  exactly zero: the same float divided the same way on both sides. Only the
  rest dome, not the live gap a press makes: a press thins the gap and would
  push the oil out from under it by the same law, but that changes every
  pressed look and is its own item (PLAN 12-tv-loops-5q).
*/
fn domeCurve(q: vec2f, n: f32) -> f32 {
  if (S.thinGap < 0.5 || (S.plateCurve == 0.0 && S.groove <= 0.0)) { return 0.0; }
  let d = (q + vec2f(0.5)) / n - vec2f(0.5);
  let r2 = clamp(dot(d, d) * 4.0, 0.0, 1.0);
  let rest = grooved(clamp(S.cover - ${DISH_REST_GAP} * S.plateCurve * (r2 - 0.5) * 2.0, ${DISH_GAP_RANGE[0]}, ${DISH_GAP_RANGE[1]}), d + vec2f(0.5), S.groove);
  let flat = clamp(S.cover, ${DISH_GAP_RANGE[0]}, ${DISH_GAP_RANGE[1]});
  // Cells of this solver's dish (S.dish), as threadCurve's h: on the 25 mm dish the 200 mm plate's
  // widths made the dome's 2/h eight times too strong, and a resting drop ran away under it (PLAN 58-3a).
  let cells = ${DISH_GAP_FIELD_UV.toFixed(6)} * n * (${DISH_METRES.toFixed(1)} / S.dish);
  return 2.0 / (rest * cells) - 2.0 / (flat * cells);
}
// σ κ ∇c̃. The normal's divergence by central differences of the normals
// themselves, not a second derivative of c: that is the step that keeps the
// grid out of it. And the thread's own curvature across the gap (above),
// its whole pull slowed by THREAD_PULL's one factor before the clip, so the
// clip does not flatten Rayleigh–Plateau (PLAN 47k).
// On the open thin gap (A.a.y < 0) every pull is laid at the solve's faces, unclipped: a wide body's since
// PLAN 38e-2b, a thread's and its beads' since 38e-2c (capFace), and a bottle's since 59-37b (fluid/bottle.ts).
// A tipped plate's and the old plate's at the cells.
fn atFaces(tw: vec2f) -> bool { return A.a.y < 0.0; }
// σ(κ + t) at a cell, the pull per unit of ∇c̃, a thread's slowed by THREAD_PULL caps (|A.a.y|): on the
// open thin gap every cell that is not a wide body's (tw.y, WIDE_ACROSS), a thread's beads too (PLAN 38e-2c).
fn capPull(tw: vec2f, kappa: f32) -> f32 {
  var k = A.a.x * (kappa + tw.x);
  if (tw.x != 0.0 || (A.a.y < 0.0 && tw.y < 0.5)) { k *= min(1.0, ${THREAD_PULL.toFixed(2)} * abs(A.a.y) / max(A.a.x, 1e-20)); }
  return k;
}
// The force at a cell, clipped at |A.a.y| (the old plate's OIL_CELLS, a tipped plate's SEALED_CELLS) but
// where the faces lay it (atFaces, the open thin gap): there it is the unclipped force, or nothing for
// \`own\`, mixForce's ask for what the cell lays itself (rimLaplace's line integral takes the whole force).
fn capillaryAt(p: vec2i, n: f32, own: bool) -> vec2f {
  let g = grad(p, n);
  let tw = threadCurve(p, g, n);
  let dome = A.a.x * domeCurve(vec2f(p), n);
  if (atFaces(tw)) { return select((capPull(tw, curvature(p, n)) + dome) * g, vec2f(0.0), own); }
  var f = (capPull(tw, curvature(p, n)) + dome) * g;
  let l = length(f);
  if (l > abs(A.a.y)) { f *= abs(A.a.y) / l; }
  return f;
}
`;
/*
  Film Hold: the water film between two drops of oil, and why it holds.

  Asked from a photograph of a splodascope (the owner, 2026-10-25): a
  crowd of round cells of yellow, red, pink and green oil packed edge to
  edge in blue water, some inside others, none merging. On this plate two
  bodies of oil merged the moment their edges met, because a single
  Cahn–Hilliard field charges for boundary and nothing else, and two
  boundaries a few cells apart are cheaper as none, and the capillary force
  pulls them shut besides (mixFilm says why). In the lab (192², the look's
  crowd of 35 drops, six seconds) the plate as it was left 3 bodies; with
  the hold, 31 (npm run filmhold).

  Real drops do not merge on touching. Two drops pressed together first
  have to squeeze out the water between them, and a light show's water
  carries soap or the dyes' own wetting agents, whose molecules sit on both
  faces of the film. When the faces come within a few tens of nanometres
  they repel (the double layers' charge and the surfactant's tails: the
  disjoining pressure Π(h), Derjaguin's), and the film stops thinning at
  the thickness where Π balances the drops' Laplace pressure. That is why a
  soapy emulsion, or foam, is a crowd of cells with walls between them, and
  why the walls between unequal drops curve into the bigger one. The film
  breaks only if something presses harder than Π can hold: a hand on the
  glass, a hard current, the top glass pushed down.

  Simulated as the disjoining pressure is in a diffuse-interface model:
  an energy for the water in a film, added to the oil's chemical potential
  there, so oil flows out of a thinning film and back into its own drop
  (the push back), and nothing anywhere else changes. A cell is in a film
  when it has oil on both sides of it along a line: along the two axes and
  the two diagonals, the most oil within FILM_REACH cells ahead and the
  most behind, the lesser of the two, the greatest of the four lines. Each
  is weighted by how far off it is, falling by e every FILM_DECAY cells,
  so a thinner film pushes harder, as Π does (an exponential, the double
  layer's own form). A cell beside one drop has oil on one side only and
  reads nothing, so a lone drop rounds as before, and Film Hold at 0 adds
  nothing at all. Only oil well past a half counts (0.55 to 0.9): the
  field's edge is a few cells of part-oil, and read as oil, a cell in
  that band saw it on both sides along the edge's own tangent and the
  hold reshaped a lone drop's edge (the filmhold check, 0.081 of a cell's
  oil at worst, against the bar of 0.01); and only a cell that is water
  itself is in a film, for the same reason on the oil's side (0.026).

  Shortcuts, named (PLAN 28k-2): a real film is tens of nanometres; on the
  grid it is the narrowest the field can draw, two or three cells, so the
  wall between two cells is drawn as thick as the field's own edge. And the
  film breaks when it is pressed past what Π holds, which is the threshold
  of the real rupture but not its timing: a real film also breaks by chance
  as it drains, sooner when it is dirty or hot.
*/
/** rimHeld(q, n): Φ = w(r)·φ(θ) at a cell (CAPILLARY), for mixForce and capFace; needs `rimPhi`. */
export const RIM_HELD = /* wgsl */ `
fn rimHeld(q: vec2i, n: f32) -> f32 {
  let d = (vec2f(q) + 0.5) / n - vec2f(0.5);
  let w = rimRamp(length(d), n);
  if (w <= 0.0) { return 0.0; }
  let k = i32(textureDimensions(rimPhi).x);
  let s = fract(atan2(d.y, d.x) / 6.2831853 + 1.0) * f32(k) - 0.5;
  let i0 = i32(floor(s));
  let a = textureLoad(rimPhi, vec2i((i0 + k) % k, 0), 0).r;
  let b = textureLoad(rimPhi, vec2i((i0 + 1 + k) % k, 0), 0).r;
  // (Not mix(): the oil's texture has that name in this kernel.)
  return w * (a + (b - a) * (s - floor(s)));
}
`;
export const FILM_REACH = 6;
export const FILM_DECAY = 2.5;
const reachFloor = Math.exp(-(FILM_REACH - 1) / FILM_DECAY);
const filmDecays = (len: number) =>
  Array.from({ length: FILM_REACH }, (_, i) => {
    const d = (i + 1) * len;
    return Math.max(0, (Math.exp(-(d - 1) / FILM_DECAY) - reachFloor) / (1 - reachFloor)).toFixed(8);
  }).join(', ');
export const FILM_WGSL = /* wgsl */ `
const FILM_AX = array<f32, ${FILM_REACH}>(${filmDecays(1)});
const FILM_DG = array<f32, ${FILM_REACH}>(${filmDecays(Math.SQRT2)});
// Weights vanish continuously at FILM_REACH rather than stepping across pockets ~FILM_REACH cells across (PLAN 38w-17b).
fn filmReach(p: vec2i, e: vec2i, n: f32) -> f32 {
  let diag = e.x != 0 && e.y != 0;
  var m = 0.0;
  for (var k = 1; k <= ${FILM_REACH}; k++) {
    let w = select(FILM_AX[k - 1], FILM_DG[k - 1], diag);
    if (w <= 0.0) { break; }
    let c = cc(p + e * k, n);
    if (c > 0.55) {
      m = max(m, smoothstep(0.55, 0.9, c) * w);
      if (c >= 0.9) { break; }
    }
  }
  return m;
}
fn filmSqueeze(p: vec2i, n: f32) -> f32 {
  let r0p = filmReach(p, vec2i(1, 0), n);
  var s = select(0.0, min(r0p, filmReach(p, vec2i(-1, 0), n)), r0p > 0.0);
  let r1p = filmReach(p, vec2i(0, 1), n);
  if (r1p > s) { s = max(s, min(r1p, filmReach(p, vec2i(0, -1), n))); }
  let r2p = filmReach(p, vec2i(1, 1), n);
  if (r2p > s) { s = max(s, min(r2p, filmReach(p, vec2i(-1, -1), n))); }
  let r3p = filmReach(p, vec2i(1, -1), n);
  if (r3p > s) { s = max(s, min(r3p, filmReach(p, vec2i(-1, 1), n))); }
  return s;
}
`;

export const CAPILLARY_KERNELS: Record<string, string> = {
  /*
    Oil and water: the Cahn–Hilliard chemical potential.

    μ = f′(c) − κ∇²c, with f a double well whose two floors are pure water
    and pure oil. The first term drives a mixed cell toward one or the
    other; the second charges for every bit of boundary, which is what
    surface tension *is*: a blob rounds up because a circle is the shortest
    boundary for its area, and a thin thread breaks into drops for the same
    reason (Rayleigh–Plateau). Neither is drawn; both fall out. Stored in
    the mix's alpha for the update and the force to read.

    **The well is a deep quench** (PLAN 38f-2). It was c²(1 − c)², whose
    spinodal (where f″ turns negative and a mixture comes apart by itself)
    sits at 0.21 from either side: a cell under a fifth oil was metastable,
    and with nothing to nucleate it, it stayed so. Once the heat rode the
    flow (38f-1) the Lava Lamp's wax rose in plumes, and the carry spread
    each plume's trailing edge into cells about 0.15 oil that never came
    back: at 192², 6 s, 4,370 cells of haze, half the oil and its colour in
    them, the dish 67% clear. Real wax and water are not like that. They
    mix to parts per million (the regular solution at large χ, Flory–
    Huggins' deep quench), so their spinodal lies within a few per cent of
    the pure liquids and a smear of one in the other is unstable at any
    share: it comes apart into drops, which ripen into the bodies.

    So f′ is that shape, laid in two lines a side: from each pure liquid a
    steep wall, f′ = (OIL_WELL / OIL_SPINODAL)·y for y (the share of the
    other liquid) up to OIL_SPINODAL, then down in a straight line to 0 at
    half full, a curvature of −1 there, the old well's own at the middle,
    so an edge keeps the width it had. The capillary force does not read μ
    (it is σκ∇c̃, mixForce), so the tension a body shows is unchanged; what
    changes is that the mixture now has nowhere to rest between the two.
    The same lab: haze 1,474 cells, 72% of the colour in the bodies against
    42%, the dish 83% clear. Past the pure liquids the wall goes on, so an
    overshoot is pulled back as before.

    And, with Film Hold (A.a.x), the water film between two bodies of oil
    pushes back as it thins: FILM_WGSL says what that is and why.
  */
  mixMu: `${HEAD}${FILM_WGSL}${FILM_DRAIN_READ_WGSL}
@group(0) @binding(2) var src: texture_2d<f32>;
@group(0) @binding(3) var drainT: texture_2d<f32>;
@group(0) @binding(4) var dst: texture_storage_2d<rgba32float, write>;
fn cc(p: vec2i, n: f32) -> f32 { return textureLoad(src, clampP(p, n), 0).r; }
${RIM_SIDE}
// ∇c·n = 0 at the open rim (RIM_SIDE in oil.ts says why): a neighbour across it reads as this cell.
fn ccN(p: vec2i, e: vec2i, n: f32, c: f32) -> f32 {
  return select(cc(p + e, n), c, rimSide(p, n) != rimSide(clampP(p + e, n), n));
}
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (!inGrid(id)) { return; }
  let p = vec2i(id.xy);
  let n = S.n;
  let m = textureLoad(src, p, 0);
  let c = m.r;
  /*
    ∇²c on nine points, 4 : 1 between the edge and the corner neighbours (the
    isotropic stencil: its error is the same every way to fourth order, where
    the five-point one's grows along the axes). The five-point Laplacian was
    Cahn-Hilliard's for its 0.40-cell edge, and there its lean hid under the
    gradient's (above). Under the 53-16 hybrid this step rounds Jain's edge,
    half a cell wide and sharper, and with five points it rounded drops toward
    a square: cellround's signed fourfold −0.0018, −0.0020 against a bar of
    ±0.0012. Nine points read −0.0011 (12-19, cloud lab).
  */
  let lap = (4.0 * (ccN(p, vec2i(1, 0), n, c) + ccN(p, vec2i(-1, 0), n, c) + ccN(p, vec2i(0, 1), n, c) + ccN(p, vec2i(0, -1), n, c))
    + ccN(p, vec2i(1, 1), n, c) + ccN(p, vec2i(-1, 1), n, c) + ccN(p, vec2i(1, -1), n, c) + ccN(p, vec2i(-1, -1), n, c) - 20.0 * c) / 6.0;
  // The deep quench's slope (above): y the share of the other liquid, the wall then the slope to half full.
  let y = min(c, 1.0 - c);
  let well = select((${(OIL_WELL / OIL_SPINODAL).toFixed(4)}) * y, ${OIL_WELL.toFixed(4)} * (0.5 - y) / ${(0.5 - OIL_SPINODAL).toFixed(4)}, y > ${OIL_SPINODAL.toFixed(4)});
  var mu = select(well, -well, c > 0.5) - lap;
  // In the water only: an edge cell on the oil's side sees its own oil
  // both ways along the edge's tangent, and is not in a film.
  if (A.a.x > 0.0 && c < 0.5) { mu += A.a.x * filmDrainFactor(drainT, p) * filmSqueeze(p, n) * (1.0 - smoothstep(0.15, 0.5, c)); }
  let outVal = vec4f(m.rgb, mu);
  textureStore(dst, p, select(vec4f(0.0), outVal, finite4(outVal)));
}`,

  /*
    The oil's pressure along the rim, φ(θ), for mixForce to hold the open rim
    at (CAPILLARY has the physics). One workgroup: the ring two cells inside
    the rim sampled K times (the texture's width, a cell or so apart), at
    each sample the capillary force mixForce lays, bilinear between its
    cells, and its component along the ring times the arc, which summed
    round the ring is ∮ f·dl.

    From a cell of water: the sample with the least oil on it is zero, as
    the reservoir's water is. Across an interface the sum rises by the jump
    σκ and inside a body it is flat, so a body cut by the rim reads its own
    Laplace pressure from end to end. The sum round the whole ring is zero
    only for a force that is a gradient; a body that is not round has a
    different curvature where it enters the ring and where it leaves, and
    the two jumps do not cancel. What is left over is laid along the ring by
    the oil it crosses (the share of the ring's oil passed so far), so the
    water's samples stay at the water's zero and a body's pressure runs
    from one end's jump to the other's across it, as the pressure inside a
    body that is still rounding does.

    Which force (PLAN 38e-2d). Since 38e-2b and 38e-2c every pull on the
    open thin gap is laid at the solve's faces (capFace.ts), as ½(P_a + P_b)
    times the jump in c̃ across the face, with P the edge's σκ read at its
    middle, spread along it, on the semi-implicit step, and a thread's
    slowed by THREAD_PULL. The ring went on integrating the cells' raw pull,
    σκ read cell by cell times the blur's gradient, unslowed and unspread,
    and the two are not the same number at a body's edge: where the ring
    crossed a lens against the rim it read a different jump than the faces
    laid, the rim's cells were held off the oil's own pressure by the
    difference, and the lens drained through the rim by its own tension
    again (\`npm run rimhold\` on Metal, 2026-11-29: the lens at the grid's
    edge kept 75.9% over six seconds, 9.0% of it lost in the last three
    against none at a hundredth of the tension). So where the faces laid
    the pull last step (\`capPrev\`, capFace's field: P, c̃, Φ, inside; 1×1
    when they did not), the ring takes the faces' own line integral, P
    times the change in c̃ along the ring, with last step's P (the step's
    own history, one step's lag, which the faces' step already carries) and
    this step's c̃. Inside a body and across water c̃ does not change and
    nothing is summed, so the water's zero and a body's flat inside are as
    before; across an edge the sum rises by the very P the faces push with.
    The cells' raw pull is still the ring's on a tipped plate, sealed and
    clipped at its cells, and on a step with no faces' history.

    Which pressure (PLAN 19ak-63 d, 2026-12-22). The faces' integral still
    read a lens against the rim's middle low, even five cells in: φ(π) 0.295
    against the 0.37 to 0.39 its free edge pulls with (lab, 180 steps at
    128²), and rimhold's edge lens went on losing oil past the rim, 86.9% kept
    over six seconds in the cloud lab against a bar of 92. ∫P dc̃ takes its
    jump wherever c̃ climbs along the ring, and a ring that crosses a lens
    close to the wall climbs through the lens's wall-bent shoulders, where P
    is the curvature of a nearly flat edge and not the body's; moving the
    ring further in overshot instead (six cells read 0.42 on the diagonal,
    past the edge's own 0.37). But a body between two glasses has one
    pressure inside it, the Laplace jump σκ its free interface sets, and a
    meniscus pinned at the gap's mouth holds whatever that pressure is, as a
    capillary tube's mouth holds the column behind it. So where the faces'
    field is there, the ring reads the pressure where it is set: from each
    sample in oil it walks in toward the dish's middle to the first point
    where c̃ falls below a half, the body's free edge, and reads the faces' P
    there (freeEdge). The ring's samples group into bodies, runs of samples
    with oil on them (RIM_RUN_OIL); a body's pressure is the oil-weighted
    mean of what its samples found, and each sample holds c̃ times it, so
    across the body's own ends on the ring the hold falls to the water's
    zero as the oil does, and water's samples stay at zero. A sample whose
    walk finds no edge within RIM_MARCH adds nothing to its body's mean, and
    a body none of whose samples finds one (oil that fills the ring or
    reaches past the dish's middle) is held at the reservoir's zero, as the
    open rim held all oil before 18g-6. The edge lens's φ(π) then read 0.369
    against its free edge's 0.378, and the lens kept 90.1% after six seconds
    against main's 86.9%. A steady drain of about 1.6% a second was left:
    the oil went out through the reservoir column where the lens touches the
    wall, because the pressure read beside it swung from −0.9 to +1.2 and
    the carry's lip opened on p′ above zero. The lip now reads the dish's
    net overflow instead (lipShare in carry.ts, PLAN 19ak-63 d-5), and the
    edge lens keeps 99.1%.

    A.a = mixForce's (σ, the most a cell may add).
  */
  rimLaplace: `${HEAD}${CAPILLARY}${THREAD}
@group(0) @binding(2) var soft: texture_2d<f32>;
@group(0) @binding(3) var sq: texture_2d<f32>;
@group(0) @binding(4) var capPrev: texture_2d<f32>;
@group(0) @binding(5) var dst: texture_storage_2d<r32float, write>;
var<workgroup> ring: array<f32, ${RIM_SAMPLES}>;
var<workgroup> oilOn: array<f32, ${RIM_SAMPLES}>;
var<workgroup> part: array<vec2f, 64>;
var<workgroup> least: array<vec2f, 64>;
var<workgroup> total: vec3f;
// A cell's (capillary force, oil) between the four cells round g. The force at the cells, κ read cell by
// cell, where the faces lay κ read at the edge's middle on the semi-implicit step (capFace). Used only on a
// step with no faces' field from the last (the first, or with the capillary history off): otherwise the
// ring reads the faces' own P (faceAt), so Φ answers a body at the rim with the pull its faces lay (38e-2d).
fn sampleAt(g: vec2f, n: f32) -> vec3f {
  let c0 = vec2i(floor(g));
  let f = g - floor(g);
  let a = vec3f(capillaryAt(c0, n, false), cs(c0, n));
  let b = vec3f(capillaryAt(c0 + vec2i(1, 0), n, false), cs(c0 + vec2i(1, 0), n));
  let c = vec3f(capillaryAt(c0 + vec2i(0, 1), n, false), cs(c0 + vec2i(0, 1), n));
  let d = vec3f(capillaryAt(c0 + vec2i(1, 1), n, false), cs(c0 + vec2i(1, 1), n));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}
// The faces' (P, c̃) between the four cells round g, from last step's field: P weighted by the cells inside
// the rim whose faces carried it (w, capFace's), c̃ this step's blur, as the faces read it.
fn faceAt(g: vec2f, n: f32) -> vec2f {
  let c0 = vec2i(floor(g));
  let f = g - floor(g);
  var pw = vec2f(0.0);
  var cv = 0.0;
  for (var j = 0; j < 4; j++) {
    let o = vec2i(j & 1, j >> 1);
    let wt = select(1.0 - f.x, f.x, o.x == 1) * select(1.0 - f.y, f.y, o.y == 1);
    let q = clampP(c0 + o, n);
    let h = textureLoad(capPrev, q, 0);
    let inside = select(0.0, 1.0, h.w > 0.5 && abs(h.x) < 1e30);
    pw += wt * inside * vec2f(h.x, 1.0);
    cv += wt * cs(q, n);
  }
  return vec2f(select(0.0, pw.x / pw.y, pw.y > 1e-6), cv);
}
// c̃ between the four cells round g, as the faces read it.
fn softAt(g: vec2f, n: f32) -> f32 {
  let c0 = vec2i(floor(g));
  let f = g - floor(g);
  return mix(mix(cs(c0, n), cs(c0 + vec2i(1, 0), n), f.x), mix(cs(c0 + vec2i(0, 1), n), cs(c0 + vec2i(1, 1), n), f.x), f.y);
}
// The faces' P where the body under a ring sample g0 ends, walking in toward the dish's middle: the first
// point the oil falls under half, found to a sixteenth of a stride. 1e30 where the sample is not inside a
// body, or the walk finds no edge the faces pulled at within its reach.
fn freeEdge(g0: vec2f, inward: vec2f, n: f32) -> f32 {
  if (softAt(g0, n) < 0.5) { return 1e30; }
  let ds = ${RIM_MARCH.toFixed(2)} * n / ${RIM_MARCH_STEPS.toFixed(1)};
  var a = 0.0;
  for (var j = 1; j <= ${RIM_MARCH_STEPS}; j++) {
    let b = f32(j) * ds;
    if (softAt(g0 + b * inward, n) < 0.5) {
      var lo = a;
      var hi = b;
      for (var h = 0; h < 4; h++) {
        let m = 0.5 * (lo + hi);
        if (softAt(g0 + m * inward, n) < 0.5) { hi = m; } else { lo = m; }
      }
      let e = faceAt(g0 + 0.5 * (lo + hi) * inward, n);
      return select(1e30, e.x, e.x != 0.0);
    }
    a = b;
  }
  return 1e30;
}
@compute @workgroup_size(64) fn main(@builtin(local_invocation_index) t: u32) {
  let n = S.n;
  let faces = textureDimensions(capPrev).x > 1u;
  let k = i32(textureDimensions(dst).x);
  let per = k / 64;
  let first = i32(t) * per;
  let rs = rimRing(n);
  let step = 6.2831853 / f32(k);
  let arc = step * rs * n;
  var mine = vec2f(0.0);
  for (var j = 0; j < per; j++) {
    let i = first + j;
    let th = (f32(i) + 0.5) * step;
    let dir = vec2f(cos(th), sin(th));
    let g0 = (vec2f(0.5) + rs * dir) * n - 0.5;
    if (faces) {
      ring[i] = freeEdge(g0, -dir, n);
      oilOn[i] = clamp(softAt(g0, n), 0.0, 1.0);
      continue;
    }
    let s = sampleAt(g0, n);
    ring[i] = dot(s.xy, vec2f(-dir.y, dir.x)) * arc;
    oilOn[i] = clamp(s.z, 0.0, 1.0);
    mine += vec2f(ring[i], oilOn[i]);
  }
  if (faces) {
    workgroupBarrier();
    if (t == 0u) {
      // The least-oil sample, where every run of oil along the ring starts.
      var i0 = 0;
      for (var i = 1; i < k; i++) { if (oilOn[i] < oilOn[i0]) { i0 = i; } }
      // Each run of samples with oil on it is one body: its pressure the oil-weighted mean of the P its
      // free edge is pulled at, laid on each of its samples by the oil there.
      var start = 0;
      var sp = vec2f(0.0);
      for (var m = 0; m <= k; m++) {
        let i = (i0 + m) % k;
        let inRun = m < k && oilOn[i] > ${RIM_RUN_OIL};
        if (inRun) {
          if (ring[i] < 1e29) { sp += oilOn[i] * vec2f(ring[i], 1.0); }
          continue;
        }
        let body = select(0.0, sp.x / sp.y, sp.y > 1e-6);
        for (var r = start; r < m; r++) { let q = (i0 + r) % k; ring[q] = oilOn[q] * body; }
        if (m < k) { ring[i] = 0.0; }
        start = m + 1;
        sp = vec2f(0.0);
      }
    }
    workgroupBarrier();
    for (var j = 0; j < per; j++) {
      let i = first + j;
      textureStore(dst, vec2i(i, 0), vec4f(ring[i], 0.0, 0.0, 0.0));
    }
    return;
  }
  part[t] = mine;
  workgroupBarrier();
  if (t == 0u) {
    var run = vec2f(0.0);
    for (var i = 0; i < 64; i++) { let here = part[i]; part[i] = run; run += here; }
    total = vec3f(run, 0.0);
  }
  workgroupBarrier();
  let sums = total.xy;
  var run = part[t];
  var low = vec2f(2.0, 0.0);
  for (var j = 0; j < per; j++) {
    let i = first + j;
    let here = vec2f(ring[i], oilOn[i]);
    let mid = run + 0.5 * here;
    let share = select(mid.y / sums.y, (f32(i) + 0.5) / f32(k), sums.y < 1e-6);
    run += here;
    ring[i] = mid.x - sums.x * share;
    if (here.y < low.x) { low = vec2f(here.y, f32(i)); }
  }
  least[t] = low;
  workgroupBarrier();
  if (t == 0u) {
    var best = least[0];
    for (var i = 1; i < 64; i++) { if (least[i].x < best.x) { best = least[i]; } }
    total.z = best.y;
  }
  workgroupBarrier();
  let zero = ring[i32(total.z)];
  for (var j = 0; j < per; j++) {
    let i = first + j;
    textureStore(dst, vec2i(i, 0), vec4f(ring[i] - zero, 0.0, 0.0, 0.0));
  }
}`,

  /*
    What the mix does to the flow, and what gravity does to the dye.

    **Capillary force**, σ κ ∇c̃ (continuum surface force, Brackbill 1992):
    surface tension as a push along the edge's normal, as strong as the edge
    is curved, with κ = −∇·(∇c̃/|∇c̃|) and c̃ the oil blurred [1 4 6 4 1]²
    (mixSmooth). It is what makes an oil blob in water pull itself round and
    carry the dye inside it along. A.a.x = σ (in cells, so the host scales it
    by N² for the same force on every grid), A.a.y the most it may add.

    It was the Korteweg form, −σ c ∇μ, which is the same force on paper and
    is what the Cahn–Hilliard energy hands you. On a grid it is not: μ is a
    Laplacian of c, its gradient a third derivative, and a third derivative
    of an edge four cells wide is mostly the grid. The force it made pointed
    every way at once, cell to cell, a flow full of divergence at the scale
    the projection cannot see; MacCormack's conserving limiter then took the
    dye out cell by cell (it caps a thickening and not a thinning), and an
    oil drop went black in about a second. Measured in the lab: a settled
    drop kept 41% of its dye after 120 steps; in a disc that had long stopped
    rounding the fastest flow was still 0.77 (the solver's velocity), the
    "parasitic currents" every diffuse-interface code fights. The curvature
    form reads only first derivatives of a blurred field, and the normal's
    divergence is smooth wherever the edge is: 88% of the plate's dye kept, and 86% of
    it still inside the drop (`npm run bodies`), the
    settled disc's fastest flow 0.031, and a strip of oil still pulls round (the
    physics check's aspect 5.58 → 1.89). Blurring and capping the old force
    was tried first: the dye was lost more slowly and the strip no longer
    rounded, since the blur took the curvature with the noise.

    (Marangoni flow is not here: see marangoniFlux.)

    **Buoyancy**, g (βₛ(ρ − ρ̄) − β_T T): dye makes the liquid heavier, heat
    makes it lighter. On a plate standing up (or tilted) that is a
    Rayleigh–Taylor instability: heavy dye above light sinks in fingers. With
    heat diffusing faster than the dye (the double-diffusive case, see
    doubleDiffusion) it makes salt fingers. A.b.xy = gravity in the plate
    (with its size), A.b.z = βₛ, A.b.w = β_T.

    **The lamp**: heat A.a.z a step into the dye below A.a.w plate widths
    from the centre, downhill, where a standing plate goes out of view; or,
    where the wax is the oil, the warm glass floor (LAMP_GLASS) it lies on.
  */
  mixForce: `${HEAD}${CAPILLARY}${THREAD}${RIM_SIDE}${RIM_HELD}
@group(0) @binding(2) var vel: texture_2d<f32>;
@group(0) @binding(3) var mix: texture_2d<f32>;
@group(0) @binding(4) var dye: texture_2d<f32>;
@group(0) @binding(5) var soft: texture_2d<f32>;
@group(0) @binding(6) var rimPhi: texture_2d<f32>;
@group(0) @binding(7) var sq: texture_2d<f32>;
@group(0) @binding(8) var dst: texture_storage_2d<rgba16float, write>;
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (!inGrid(id)) { return; }
  let p = vec2i(id.xy);
  let n = S.n;
  var v = textureLoad(vel, p, 0);
  // On the open thin gap a wide body's force is laid at the solve's faces (capFace, PLAN 38e-2b), not here.
  var capillary = capillaryAt(p, n, true);
  // On a thin gap, the rim held at the oil's own pressure (CAPILLARY says why).
  // Past the open rim there is no cover glass and no pressure solve (hsPrep
  // holds p = 0 there): a body straddling the rim must not feed an unopposed
  // trough capillary force into hsDivergence, which raised pressure inside the
  // rim and pumped an unpoured lens out over it (PLAN 19ak-24d). On the open
  // thin gap and in a bottle Φ's gradient is taken off at the faces (capFace);
  // a tipped plate's, whose cap is positive, here.
  if (S.thinGap > 0.5) {
    if (rimSide(p, n)) {
      capillary = vec2f(0.0);
    } else if (A.a.y > 0.0) {
      capillary -= 0.5 * vec2f(rimHeld(p + vec2i(1, 0), n) - rimHeld(p - vec2i(1, 0), n), rimHeld(p + vec2i(0, 1), n) - rimHeld(p - vec2i(0, 1), n));
    }
  }
  let wax = textureLoad(dye, p, 0).a;
  let oil = textureLoad(mix, p, 0).r;
  /*
    The oil's own weight (Oil Weight, S.oilRho: −0.15 the mineral oil that
    floats up a standing plate, PLAN §18f; heavier than the water for a lava
    lamp's wax, PLAN 27f-9c), and its heat lift beyond the water's: an oil
    swells with heat two or three times what water does (OIL_EXPAND), so a
    warmed body of it lifts more than the warmed water beside it, which is
    what turns a lamp's wax from heavy to light.
  */
  let rho = wax - S.meanD + S.oilRho * oil;
  let buoy = A.b.xy * (A.b.z * rho - A.b.w * v.z * (1.0 + S.oilExpand * oil));
  var heat = v.z;
  if (A.a.z > 0.0) {
    /*
      Where the wax is dye (no oil heavier than the water, S.oilRho at 0) it
      has no body to lie anywhere, so the lamp's heat is a kick into the dye
      in the band just past the view (A.a.w), where a dye spreads out of
      sight. Into the wax, not the water round it: warming everything in that
      band alike lifts nothing, the wax is still the heaviest thing there.

      Where the wax is a liquid of its own (the oil, PLAN 27f-9c) the dye is
      only its colour, and the lamp is the glass floor it lies on (PLAN
      27f-9h; constants.ts LAMP_GLASS has what was measured). The floor is
      hot, and everything touching it comes toward its temperature by the
      gap's own conduction (S.lampCool, the wax at its κ), over the glass's
      fin length up from the floor: the cool glass below, turned over. Water
      and wax alike, which is the point. It was a kick into the wax alone
      first (LAMP_HEAT a second in a band over the floor, the water left
      cold), and that lamp stopped: a body sinking into the band was light
      again in a quarter of a second, so the wax parked on the band's upper
      edge as one weightless slab and hovered (the lab's centre of mass at
      0.49 to 0.50 from 22 s on). With the floor warming the water too, the
      column is warm below and cool above, a rising body is lighter against
      it the higher it goes, and a sunk one takes ten seconds to warm, by
      which time it is on the floor: the lab's lamp goes round every 32 s
      and is still doing it at three minutes.
    */
    let down = dot(uvOf(id) - vec2f(0.5), normalize(A.b.xy));
    let isWax = S.oilRho > 0.0;
    let dyeWax = select(clamp(wax * 2.0, 0.0, 1.0), 0.0, isWax);
    heat += A.a.z * smoothstep(A.a.w - 0.08, A.a.w, down) * dyeWax * (1.0 - oil);
    // (The wax's κ over the water's, by how much of the cell is wax; not mix(), the oil's texture's name here.)
    let across = S.lampCool * (1.0 - ${(1 - KAPPA_WAX / KAPPA_WATER).toFixed(5)} * clamp(oil, 0.0, 1.0));
    // down is 0 at the middle and 0.5 at the floor, so the height over the floor is 0.5 − down.
    // The fin's 17 mm in plate widths, on this solver's plate (S.dish, PLAN 58-2): 0.085 on the 0.2 m one.
    let fin = ${GLASS_FIN_METRES.toFixed(5)} / S.dish;
    let warm = select(0.0, exp(-max(0.5 - down, 0.0) / fin), isWax);
    heat = ${LAMP_GLASS.toFixed(3)} + (heat - ${LAMP_GLASS.toFixed(3)}) * exp(-across * warm);
    /*
      And out through the cool upper glass (PLAN 27f-9e; constants.ts
      KAPPA_WAX has the physics): every cell's heat crosses the gap to the
      two glasses at the gap's slowest conduction rate, π²κ/h² (S.lampCool,
      water's, on the step's real seconds), the wax's at its own κ, and the
      glass takes it where it is cold: the plate's upper part, from
      LAMP_COOL_FROM of its height, coming in over the glass's fin length
      (GLASS_FIN_METRES, over this plate's width). So a body that rose off the lamp keeps its heat through
      the warm lower half, gives it up in the upper one in a few seconds,
      is heavy again and comes down to be warmed: the cycle. Toward the
      room's temperature, zero, from either side, so a hand's cold goes too.
    */
    let cold = 1.0 - exp(-max(${(0.5 - LAMP_COOL_FROM).toFixed(3)} - down, 0.0) / fin);
    heat *= exp(-across * cold);
  }
  /*
    Thermal Marangoni drift on every oil drop's rim (Young, Goldstein & Block 1959, PLAN 48y):
    since σ falls with temperature (−dσ/dT > 0), the lower surface tension on the hot side
    produces an unbalanced tangential thermocapillary stress γ_T (I − n̂n̂)∇T |∇c̃| driving the
    drop toward the hot side. Zero wherever ∇T = 0.

    On a standing plate (A.a.z > 0) the pull is read off A.a.x, the oil's σ, whose slot the lamp's
    reach has; and a standing thin plate is sealed (fluid.ts), its σ SEALED_TENSION times the oil's
    own, which dσ/dT is not. The cap's sign told a sealed plate until a bottle's went to the faces
    (fluid/bottle.ts), so it is the thin gap that tells it now: for the steps before the seal's
    kernels are built the plate is not sealed and this pull is a quarter of its own.
  */
  var thermo = vec2f(0.0);
  let thermoPull = select(A.a.w, A.a.x * ${(OIL_THERMAL_DSIGMA / OIL_TENSION_SIGMA).toFixed(6)} / select(1.0, ${SEALED_TENSION.toFixed(6)}, S.thinGap > 0.5), A.a.z > 0.0);
  if (A.a.x > 0.0 && thermoPull > 0.0 && !(S.thinGap > 0.5 && rimSide(p, n))) {
    let g = grad(p, n);
    let gl = length(g);
    if (gl > 0.004) {
      let nhat = g / sqrt(gl * gl + 0.0004);
      let tE = textureLoad(vel, clampP(p + vec2i(1, 0), n), 0).z;
      let tW = textureLoad(vel, clampP(p - vec2i(1, 0), n), 0).z;
      let tN = textureLoad(vel, clampP(p + vec2i(0, 1), n), 0).z;
      let tS = textureLoad(vel, clampP(p - vec2i(0, 1), n), 0).z;
      let tGrad = 0.5 * vec2f(tE - tW, tN - tS);
      let tang = tGrad - nhat * dot(nhat, tGrad);
      thermo = thermoPull * gl * tang;
    }
  }
  v = vec4f(v.xy + capillary + thermo + buoy, heat, v.w);
  textureStore(dst, p, safeVel(v));
}`,

  /*
    Film Hold's push on the flow: the near-contact force (FILM_WGSL has the
    physics). The disjoining pressure is a pressure, so the film pushes on
    the liquid as well as costing the oil: without this, two drops a few
    cells apart were pulled together by the capillary force itself, which is
    taken from the oil blurred five cells wide (mixSmooth) and so reads two
    drops that close as one body with a waist, whose curvature pulls the
    waist shut. That is the numerical coalescence every smoothed-interface
    solver has, and it is cured the way Montessori, Lauricella, Tirelli and
    Succi cure it in their lattice Boltzmann emulsions (J. Fluid Mech. 872,
    2019): a force on each interface, along its normal into its own drop,
    wherever another interface faces it across the water within
    FILM_REACH cells, stronger the thinner the film. The two faces of a film
    are pushed apart alike, so it makes no momentum.

    Each edge cell on the oil's side looks out along its own normal through
    the water: past the edge it is on (the oil falling under a half) to where
    oil rises over a half again, and the distance h there sets the push,
    exp(−h / FILM_DECAY) tapered smoothly to zero at FILM_REACH, times how
    much edge the cell holds (|∇c̃|). Reading the facing rim bilinearly,
    tapering the cutoff at FILM_REACH, and fading the push out over the bare
    water beyond the interface (c under 0.10) avoid cell-scale shear eddies
    at the reach cutoff in open pockets ~FILM_REACH cells across while
    keeping close drops from stretching (PLAN 38w-17b).

    The fade starts at c = 0, not inside the interface (PLAN 19ak-43j).
    A disjoining pressure acts on the whole of each face of a film, and a
    smoothed face is a few cells deep, half of them on the water's side.
    38w-17b first gated the push from c = 0.10 to 0.35, which took that
    water half away: a film two to four cells across lost most of the push
    holding its faces apart, drained, and the short films between small
    cells closed. Foam Cells kept 38 junctions of its 44 (npm run foam, 30
    read of the lay's 35 against 29.75 wanted; 29 on the Macs). Fading only
    under 0.10 keeps the interface whole and still quiets the bare water's
    tail: foam 41 junctions, 36 read, 72% within 10°, median 7.1°.

    A.a.x = the push at h = 0 per unit of edge (σ's own scale times Film
    Hold), A.a.y = the most a cell may add, as mixForce's; negative, the open
    thin gap, where nothing clips it (PLAN 38e-2b). A.a.z = the post-rupture
    van der Waals / capillary bridge pull once the drained film ruptures
    (drainF -> 0), pulling the facing interfaces across mixFilm's 4-6 cell
    equilibrium gap until the oil bridges (h -> -1). The waist's pull the
    blur makes in a film is taken back where the pull itself is laid
    (capFace's take-back on the open thin gap, PLAN 38e-2).
  */
  mixFilm: `${HEAD}${CAPILLARY}${FILM_DRAIN_READ_WGSL}
@group(0) @binding(2) var vel: texture_2d<f32>;
@group(0) @binding(3) var mix: texture_2d<f32>;
@group(0) @binding(4) var soft: texture_2d<f32>;
@group(0) @binding(5) var drainT: texture_2d<f32>;
@group(0) @binding(6) var dst: texture_storage_2d<rgba16float, write>;
fn oilCell(p: vec2i, n: f32) -> f32 { return textureLoad(mix, clampP(p, n), 0).r; }
fn oilAt(q: vec2f, n: f32) -> f32 {
  let g = q - 0.5;
  let c0 = vec2i(floor(g));
  let f = g - floor(g);
  let a = oilCell(c0, n) + (oilCell(c0 + vec2i(1, 0), n) - oilCell(c0, n)) * f.x;
  let b = oilCell(c0 + vec2i(0, 1), n) + (oilCell(c0 + vec2i(1, 1), n) - oilCell(c0 + vec2i(0, 1), n)) * f.x;
  return a + (b - a) * f.y;
}
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (!inGrid(id)) { return; }
  let p = vec2i(id.xy);
  let n = S.n;
  var v = textureLoad(vel, p, 0);
  let g = grad(p, n);
  let edge = length(g);
  if (edge > 0.01) {
    let into = g / edge;           // toward this cell's own oil
    let here = vec2f(p) + 0.5;
    var out = false;
    var h = -1.0;
    for (var k = 1; k <= ${FILM_REACH * 2}; k++) {
      let d = 0.5 * f32(k);
      let c = oilAt(here - into * d, n);
      if (!out) { out = c < 0.5; }
      else if (c > 0.5) { h = d; break; }
    }
    if (h > 0.0) {
      let lo = vec2f(0.0);
      let hi = vec2f(n - 1.0);
      let f1 = filmDrainFactor(drainT, vec2i(clamp(floor(here - into * (0.35 * h)), lo, hi)));
      let f2 = filmDrainFactor(drainT, vec2i(clamp(floor(here - into * (0.50 * h)), lo, hi)));
      let f3 = filmDrainFactor(drainT, vec2i(clamp(floor(here - into * (0.65 * h)), lo, hi)));
      let drainF = min(filmDrainFactor(drainT, p), min(f1, min(f2, f3)));
      let cp = oilCell(p, n);
      let taper = smoothstep(${FILM_REACH.toFixed(1)}, ${(FILM_REACH - 2.0).toFixed(1)}, h);
      let wRep = exp(-h / ${FILM_DECAY.toFixed(2)}) * taper * smoothstep(0.0, 0.10, cp);
      let wPull = exp(-h / ${(FILM_DECAY + 1.0).toFixed(2)}) * smoothstep(${(FILM_REACH + 1.0).toFixed(1)}, ${(FILM_REACH - 1.0).toFixed(1)}, h) * smoothstep(0.0, 0.10, cp);
      var f = (A.a.x * wRep * drainF - A.a.z * wPull * (1.0 - drainF)) * g;
      let l = length(f);
      if (A.a.y > 0.0 && l > A.a.y) { f *= A.a.y / l; }
      if (A.a.w > 0.0) {
        let s = 2.0 * length(f) * A.a.w / ${FILM_DECAY.toFixed(2)};
        let vg = dot(v.xy, into);
        f = (f - select(0.0, s * vg, dot(f, into) > 0.0) * into) / (1.0 + s);
      }
      v = vec4f(v.xy + f, v.zw);
    }
  }
  textureStore(dst, p, safeVel(v));
}`,
};

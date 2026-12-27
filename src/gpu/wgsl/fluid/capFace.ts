/**
 * The oil's capillary force at the thin solve's faces (balanced-force CSF,
 * PLAN 38e-2b; `npm run droplaw`).
 *
 * What was there. On the open thin gap mixForce laid σκ∇c̃ at the cells:
 * the oil's blur's gradient by central differences, times its curvature,
 * added to the cell's velocity as a body force. The solve's faces then took
 * the mean of two cells' M·u* (FACE_STAR in ../thinFlow.ts), so a face
 * carried σ times the mean of two cells' κ·(c̃₊₁ − c̃₋₁)/2, a stencil four
 * cells wide, weighted by the arithmetic mean of the two cells' mobilities;
 * and the pressure that answers it pushed through the same face as
 * M_harm·(p_b − p_a), two cells wide, weighted by their harmonic mean. A
 * round drop's force is a gradient, σκ∇c̃ with κ the same all round, which
 * between two glasses moves nothing (u = M(f − ∇p), the pressure takes all
 * of it), but only if the discrete force is the discrete gradient the
 * pressure is made of. It was not, and what was left over is the spurious
 * current every continuum-surface-force solver has (Brackbill, Kothe and
 * Zemach 1992), largest where M jumps across the edge (the oil is twice as
 * mobile as the clear liquid in the lab, 44 times less against water). It
 * grows with σ, so a per-cell clip held it down: half a cell a step
 * (OIL_CELLS) until PLAN 38e-2, which found that clip rounding small drops
 * at 1–2% of the Hele-Shaw rate and loosened it six times on wide bodies
 * (OIL_WIDE_CELLS) as a named shortcut, because with no clip at all the
 * edge read half again as wide and a faint halo grew three times as fast.
 *
 * What is here. The force is laid where the pressure is: at each face, the
 * jump in the blur across it times the mean of its two cells' σκ, and
 * through the face's own harmonic mobility, exactly as the pressure's
 * gradient is (Francois, Cummins, Dendy, Kothe, Sicilian and Williams, J.
 * Comput. Phys. 213, 2006):
 *
 *   flux_f = M_harm · K · ( ½(σκ_a + σκ_b)(c̃_b − c̃_a) − (Φ_b − Φ_a) )
 *
 * K the step's Darcy drive for a body force (hsPrep's, A.a.y here, over the
 * cover's gap squared), Φ the rim's held pressure (CAPILLARY in
 * ./capillary.ts), whose gradient was already taken off the cell's force
 * and is now taken off at the face, where it is exactly a gradient. Where κ
 * is the same all round, as on a round drop, the force through every face
 * is σκ times the face difference of c̃, and p = σκc̃ answers it to the
 * bit: the drop sits still (in the lab with κ held at one number, a round
 * drop's current read 2e-5 in the flow's units). What is left is κ's own
 * error from cell to cell, the curvature read off a diffuse edge, which is
 * the part balanced force cannot take out, and the explicit step's own
 * limit on the fastest waves: the step below (the step's comment, above CAP_REACH, with
 * capSpreadFor's spread) takes both.
 *
 * So no clip: the force goes through as the law has it at every size, on
 * every grid (the clip was in cells a step, and bound on bigger drops the
 * finer the grid). Since PLAN 38e-2c that is every pull on the open thin
 * gap, a thread's and its beads' too, slowed by THREAD_PULL (capPull in
 * ./capillary.ts: the grid's time resolution, measured below, no longer the
 * explicit step's limit) and spread only among their own cells. The old
 * plate and a tipped one still take the force at their cells, clipped
 * (OIL_CELLS, SEALED_CELLS): the old plate has not these faces, and the
 * tipped looks were made on the clip. A plate stood on edge, a bottle,
 * takes it here since PLAN 59-37b, with a rim of glass, its own step's
 * spread and no more than a step carries (../../fluid/bottle.ts).
 *
 * capCurve, capSpread and capFace write, a cell at a time, (σκ, c̃, Φ, 1
 * inside the rim) into an rgba32float field; hsDivergence reads it beside
 * u* (CAP_FACE_FLUX), adds
 * each face's flux to what u* carries, and keeps it in flowStar with the
 * rest, so hsGradient's faces, and the cell velocity built from them, carry
 * the capillary flow as they carry every other. A cell past the rim writes
 * no force (inside 0): a body straddling the open rim must not feed an
 * unopposed capillary force into the solve (PLAN 19ak-24d), and no face
 * with a rim cell on either side carries one.
 */

import { FILM_STICK_WGSL, STICK_REACH } from './filmStick';
import { HEAD, W, FILM_DRAIN_READ_WGSL } from './shared';
import { RIM_SIDE } from './oil';
import { CAPILLARY, THREAD, RIM_HELD, FILM_REACH, FILM_DECAY } from './capillary';
import { FILM_PUSH, FILM_RUPTURE_PULL } from '../../fluid/constants';

/** capFlux(q, ax, n): the capillary flux through cell q's east (ax 0) or north (ax 1) face. Needs `mob`, `capF`; A.a.y the drive, 0 for none. */
export const CAP_FACE_FLUX = /* wgsl */ `
fn capFlux(q: vec2i, ax: i32, n: i32) -> f32 {
  if (A.a.y == 0.0) { return 0.0; }
  let b = q + select(vec2i(0, 1), vec2i(1, 0), ax == 0);
  if (q.x < 0 || q.y < 0 || b.x >= n || b.y >= n) { return 0.0; }
  let ma = mob[q.x + q.y * n];
  let mb = mob[b.x + b.y * n];
  if (ma == 0.0 || mb == 0.0) { return 0.0; }
  let ca = textureLoad(capF, q, 0);
  let cb = textureLoad(capF, b, 0);
  if (ca.w < 0.5 || cb.w < 0.5) { return 0.0; }
  let f = A.a.y / (S.cover * S.cover) * hsHarm(abs(ma), abs(mb)) * (0.5 * (ca.x + cb.x) * (cb.y - ca.y) - (cb.z - ca.z));
  return select(0.0, f, abs(f) < 1e30);
}
`;

/*
  κ, spread along the edge (capCurve, capSpread, capFace). Balanced force
  takes out the stencil's error and leaves κ's own, and a diffuse edge's κ
  is not one number. Read off the blur's normals it is each level set's
  curvature, 1/(R + d) at a distance d out from the edge's middle, which
  across a five-cell blur is ±30% on an R 8 drop, and in the band's tails,
  where the normals fade (nrm), the fade's own slope reads as a curvature of
  either sign several times 1/R. The force through a face is the jump in c̃
  times the mean σκ of its two cells, so a σκ that changes across the band
  is a force that is not a gradient. So each cell's κ was first carried to
  the edge's middle, κ₀ = κ/(1 − κd) with d = (½ − c̃)/|∇c̃| (a circle's
  1/(R + d) back to 1/R), and then averaged by |∇c̃|², which is the edge's
  middle's and hardly the tails': one σκ across the band, the edge's own, as
  a sharp interface has one curvature. Worked offline on a tanh edge blurred
  as mixSmooth blurs (R 16): what the pressure cannot take back fell from
  5% of the force with κ read cell by cell to 1%. Since PLAN 47z-2d the
  carry is a read: κ at the edge's middle itself, between the four cells
  round the point d along the normal (curvMid), the same number at every
  cell across one band (the step's comment, above CAP_REACH says why the carry was not
  enough once the step kept what it is given).

  That 1% is not the end of it, and why the average is a Gaussian of the
  step's capillary length and not a few cells' box. Measured in the lab
  (512², Oil Tension 0.9, three round drops of R 8, 16 and 32 laid and left):
  with the force at the faces and no clip, the current round them was 0.009
  in the flow's units after one step, the 1%, and then grew 1.7 times a
  step to 1.3 by step ten and stayed there, the edge four times as wide
  and the halo more than twice main's by step forty. Halving the step and
  quartering it changed neither: it is not a current but an instability.
  Between two glasses an edge's wave of wavenumber k relaxes at
  λ = Mσk³, M the two liquids' reduced mobility (the drop law's own, its
  m/(1+m) of the reference liquid's: droplaw's header), and on this grid
  that Mσ is about thirty cells³ a step, so every wave shorter than about
  sixteen cells relaxes faster than one step, past λΔt = 2, where an
  explicit step overshoots it: each step sends it back larger the other
  way. A real edge's short waves are gone within the frame; the explicit
  step amplifies them. The clip had been what stopped that, by flattening
  everything above half a cell a step, small drops' rounding with it.
  Spreading κ along the edge by a Gaussian of width s cuts a wave's pull by
  exp(−k²s²/2), so capSpreadFor finds the narrowest s that holds the most
  of λΔt over every k, with mixSmooth's own blur of the oil in it, at
  1.5 (under the overshoot at 2, with room; CAP_LIMIT is now the step's own
  bound, below), M the pair's
  reduced mobility (capFaces in ../../fluid/passes.ts works it out): about
  2.7 cells on the lab's plate, near 0.86 of the step's capillary length
  (MσΔt)^(1/3). A drop's own rounding, its mode 2 at k = 2/R, keeps 0.87 of
  its pull at R 10 and all but 1% of it at R 40. It is the
  answer the implicit step would give (a wave's pull times 1/(1 + λΔt),
  Hysing's semi-implicit tension), drawn with a Gaussian because that is
  local and has no negative lobes: a box filter's reverse the pull of the
  waves it should calm. The width is set by the step and the tension, not
  the grid, so on 1024² it is the same millimetre at twice the cells, and a
  lower Oil Tension spreads it less. With it (the same drops): the current
  0.002 round R 32 and 0.01 at most (R 8, three gaps across, whose band's
  tails are partly a thread's: 38e-2c), against main's 0.47, the edge 291 cells against
  main's 352 and the halo 597 against 1,697 (541 with no current at all).
*/
/*
  The step (PLAN 47z-2d, 38e-2c; the shortcut 27f-9s named). What the spread
  above lays is G·σκ, a wave's pull times its g, and that is the implicit
  step's answer only while the wave is moving: it scales the steady pull as
  well. In droplaw's shear a small drop holds where its pull meets the push,
  and its pull was its mode's g short (0.90 at R 12, 0.95 at R 16), so it
  held stretched past the law: R 12 at 1.49 times the law's ε and R 16 at
  1.32, the pull's steady stiffness read apart at 0.65 and 0.75 of the law.
  Hysing's semi-implicit tension (2006) calms a wave's motion and leaves its
  steady shape exact: a^{n+1} = (a^n + ΔtD)/(1 + λΔt) under a drive D,
  which written in the pull is P = G·K*, G = 1/(1 + λΔt), K* the edge's σκ
  moved on by the step's drive alone. That drive is read off the last step:
  K* = K + (K − K') + λΔt·P' (primes last step's, at the same cell), and
  λΔt·G = 1 − G, so
  
    P = P' + G·(2K − K' − P')
  
  which is what capFace lays: the spread acts on what the pull lacks, not
  on the pull. At rest K = K' and P comes to K whatever G is; where the drive
  held still over the step it is the implicit step to the bit. G is still
  the Gaussian (for the reasons above), so it is not quite 1/(1 + λΔt), and
  a wave's two roots, μ = λΔt and g the spread's, are then those of
  z² − (2 − g − 2gμ)z + (1 − g − gμ): inside the unit circle while
  g(3μ + 2) < 4 (Jury's test). capSpreadFor holds g(3μ + 2) at CAP_LIMIT,
  3, on every wave, which on the lab's plate is a spread of 3.4 cells where
  the old bound's was 2.7. A wave it nearly zeroes keeps its pull and gains
  what it lacks at g a step, so nothing overshoots; a slow wave's root is
  1 − μ/(1 + 2μ) to first order, g nowhere in it, so a drop's rounding no
  longer pays the spread's 0.87 (R 10) either.

  What one such step a frame cost was pace (53-3k, `npm run joinpace`).
  The spread widened with S, which is the step's seconds, so at 30 steps a
  second a neck's short waves (k 0.6 to 0.8) were damped harder a second
  than at 60, and two drops 4 cells apart joined in 0.918 s against 0.765 s
  (0.641 s at 120). Any one step a frame inside the bound above does the
  same, whatever its shape: at thirty the bound holds a wave's gain at k 0.7
  to about 0.16 a step against sixty's 0.29, so a backward-Euler step (the
  Bänsch coupling's, the tension implicit in the gap's pressure) or a
  one-level exponential one would still join about 15% slow by the roots.
  Only a narrower spread or more steps move it. And the bound is the linear
  model's, conservative by more than twice on the plate: at 8/60 s a step
  (capwave's S 241) half the step's own S's width holds the edge's waves as
  today's does (the tallest other wave 0.22 cells, today's 0.23), and on
  Classic's dish at thirty sixty's width keeps filmrate's fastest face at
  2.25 times sixty's (its bar 2.4). So every step is spread at sixty's
  width (capPaceOf, 53-3k-1): S·(1/60)/Δt into capSpreadFor, which is
  sixty's S whatever the step, and past 1/30 s half the step's own. Sixty
  is today's to the bit; 120 joins at 0.756 s and thirty at 0.790 s, 1.013
  and 1.032 of sixty's, one flow solve a frame as before. A step's own
  frame wobble no longer moves the width either (S/Δt is the tension's).
  A standing bottle is the one exception (PLAN 59-37b, fluid/bottle.ts):
  its pull is capped a step (bottleMost) and spread at the step's own
  width, because sixty's width under a thirty's pull left its wax in dust.

  Exact at rest is exact to what it is given, and two things it was given
  were the diffuse edge's, not the law's. κ carried to the middle still
  read, across an R 40 drop's band, σκ 10 inside its edge and −6 outside
  (1.7 at the middle, in the pull's units), which the old spread had
  averaged by |∇c̃|² and the step walked toward: R 20 and R 40 rounded at
  0.67 and 0.69 of the law. Read at the middle (curvMid) the band reads 1.5
  to 2.1. Not on a thread: there the middle of one edge is within a cell or
  two of the other's, the read mixes both edges' curvature, and pinch's
  long waves grew 36 to 40% over the law and kr 1.5 grew; a thread's κ is
  carried to its middle as before, which reads the law within 7 to 11%.

  One edge, one law, films and all (PLAN 13-native-1h-2i). From a
  projector at the wall's true 3840x2160 came square steps along every edge
  of oil, about eight pixels each, which is one cell of the 512² grid.
  Nothing drawn after the solver has a cell that size, and a drawn circle
  read back through the plate is round: the stair was in the oil. It was
  not in the lay either. It grew in Classic's first three steps, from a rim
  that strayed 0.042 of a cell from its own smooth line to 0.136 (`npm run
  edgesteps`; round drops, which have no steps, read 0.015 there).

  What grew it was the law changing along one edge. Three could be laid
  here. A body's edge pulls by its whole σκ, spread as wide as its S
  needs. A thread's and its beads' is slowed (THREAD_PULL) and spread
  narrow. A film's, water held thin between two bodies, was its whole pull
  walked along the edge by a third field. Each cell read for itself which
  it was, and a rim passes from one to the next many times. Where it does
  the laid pressure jumps, a jump in a pressure drives a flow, and the
  flow draws one cell of the rim out past its neighbour. The tension that
  ought to take the tooth back is the very thing its two laws disagree
  about, so it stands. A real rim has one tension the whole way round.

  So the films have no law of their own now. Four were tried between 19ak-31
  and 47p-7c-2w-d-3f-d-2 (a thread's width, a body's, the pull slowed, the
  walk), each because the one before let go of Classic's drops of water or
  ran away at a finer grid, and all of them were for one thing: Film Hold's
  push was laid by the cells (mixFilm, a force down each cell's own
  gradient) while the tension it answers was laid at the faces, spread. Two
  forces that nearly cancel, read on two footings, do not cancel, and what
  was left over was tuned each time. The push is a pressure in the film,
  so it is one more term of the edge's own pressure jump: filmPush reads it
  from the edge's middle and adds it to σκ before the spread, and the two
  meet as they do in a real film, at the one interface. The film's edge is
  then a body's edge with a push on it, laid and spread as one.

  And which law an edge has, a body's or a thread's, is the edge's to say
  and not the cell's: a vote (it began as PLAN 47p-7c-2w-d-3h, entry (g),
  on 1024² where the same patches climbed past 40 cells a step). capSpread
  sums, round every cell, the edges' weight w within VOTE_REACH (a box,
  along x there and along y in capFace), that of cells whose own read is
  thin (a thread, a bead, a tip, a dip, a ribbon), and that of a true
  thread's cells (oil narrower than the gap, tw.x not 0). capFace leaves
  the answer in its field's w for the next step: 1.5 slowed, 1 whole, 1.25
  with no edge near, which reads as whole. A step with none before it is
  laid twice, the first time by each cell's own read and only for that
  answer (capFaces in passes.ts): laid whole for want of a vote, one step
  threw pinch's threads out of step with the law for good (eight waves 0.04
  to 0.46 deep at step 5, not 0.16 to 0.23), and laid once by each cell's
  own read it cut the stair the vote is there to stop (edgesteps 0.16). An edge is
  slowed where VOTE_SLOW of the weight round it is thin and VOTE_THREAD of
  it is a thread's own: pinch's thread with its beads is, and is slowed all
  along. A tip, a dip or a small drop beside a body goes with the body.
  Without the second share Classic's small drops, thin by their own read
  and with no thread near, were voted slow in patches. Each cell keeps its
  own read in its kind beside the law it was laid by, so the next vote
  counts what the cells are and not what the last vote made of them.

  The one thing it does take from the last vote is a parted bead. Counted
  by its width a bead is only thin (wider than the gap, so no thread), and
  the step it came away the vote found no thread round it and handed it the
  whole pull at once, several times the one that had drawn it: pinch's
  snapped ends flared into flat fronts and shed one-cell specks (35 bodies
  at step 105 from a thread that parts into some 20). The liquid has one
  tension before the neck goes and after, so a bead laid slowed counts as
  its thread's, and keeps that law until a wide body takes it in: the four
  noisy threads then part just as they do by each cell's own read (26, 20,
  15 and 18 beads at step 105, every one the same size to the cell). A drop
  that was never a thread's has no such law to keep, and is whole as before.

  Measured at the wall's 512² after three steps, the rim's stray: 0.136
  as it was, 0.027 with this. At 384² the push alone left 0.130 and the vote
  brought it to 0.029, because the vote had only run past S 16 and 384²'s
  is 12.7. It had been held off there because it cost classicdish its held
  water (14 of 18 drops, a mottled web), which was the films' separate law
  again: a ring of oil round a held drop voted whole beside a film walked on
  its own. With the push on the edge the vote may run at 384².

  Not lower. At VOTE_S_LEAST and under, 256² at sixty (S 3.77), every
  cell's own read decides. The two laws are near each other there (the
  thread's share is a third or more) and the vote still made the plate
  livelier: on substeps' plate over sixty steps the carry moved 23.7 grids,
  33 cells at the fastest and one step capped, against 14.7 grids, 17 and
  none with each cell's own read, and 18.0 and 23 before any of this. It
  starts as single teeth where a blob's convex corner is voted whole. Why
  a corner should mind at that S and not at 12.7 is not traced, so a 256²
  grid keeps some of its stair (13-native-1h-2i-1). The S asked is sixty's
  (capPaceOf), so a rate the governor changes does not change the law.

  Why a box and not the body itself: a body's own extent (its connected
  oil) takes a labelling of every body each step, as many passes as a
  body is long; the box is two passes, and a thread is narrow and long,
  so the cells round it are its own and its beads'.

  And along the edge κ still wanders from cell to cell by a percent or so,
  which the step also walks toward, a wave the spread nearly zeroes at g a
  step: the current round three still drops crept up from step 20 to
  40 (R 16 0.009 → 0.015). So the pull leans by CAP_LEAK a step toward the
  spread's own G·K, which is a wave's g/(g + ε(1 − g)) of its law at rest:
  0.98 for R 12's mode 2, a twentieth for the cell-to-cell waves. With both
  (512², software WebGPU, droplaw's runs): at rest R 10, 20, 40 round at
  0.85, 0.90, 0.91 of the law (they were 0.77, 0.83, 0.86); sheared, R 12
  holds at 1.28 times the law's ε and R 16 at 1.19 (1.49, 1.32), of which
  the push's own 7% and the shear's 4% at the drop (47z-2b) are most; the
  still drops' current 0.011, 0.005 and 0.004 at step 40 and steady.

  A thread at the faces too (PLAN 38e-2c), on the same step, unclipped. Its
  pull is still slowed by THREAD_PULL, and that is measured now, not the
  step's limit: at the solver's own σ (89.5 cells³ a step at Oil Tension
  0.9) a 3.5-cell thread's fastest wave grows by 0.93 a step, and the
  diffuse edge cannot follow it. `npm run pinch` at the factor's σ (4, Oil
  Tension 0.04, every pull one law) passes 6/6, the long waves within 7 to
  11% of the law; at σ 20 they read 6 to 36% slow and the beads 11% wide;
  at 45, 17 to 76% and 33%: past about a tenth a step the field's own
  edge, a few cells of part-oil, is what pinches, not the law. And each law
  is spread only among its own cells (ofLaw), each at its own width (the
  slowed σ's, A.b.y): one spread over both, a thread's slowed pull with a
  body's whole one, broke two of pinch's four noisy threads into 5 and 8
  beads. With both, at Oil Tension 0.9: pinch 6/6, 4.34 widths a bead.

  The history (last step's σκ, a field of its own, and last step's faces)
  is none on the first step and after a step without the faces: there K' is
  this step's and P' nothing, so that step is the spread's G·K, the step
  before this one. A cell with no edge last step (NO_EDGE) takes K' as this
  step's, and P' as what the spread laid there from the edges near it, so a
  drop moving into new cells meets its own pull there.

  Along the edge and never across (PLAN 38h-16cy). On 1024² Classic tore
  itself into black and white noise within seconds, with nothing laid and
  no music: its fastest face went 2.6, 4.8, 2.1 and then 27, 45, 71 cells a
  step, capped from step nine. The spread is called one along the edge, but
  what was laid is a plain Gaussian over the grid, and it reads every edge
  within its reach. At S 241 that is 22 cells at a width of 6.9, and
  Classic is full of walls thinner than that: a pocket of water near its
  drop's rim, two drops side by side, a ring. The edge across a wall faces
  the other way, so when the wall bends the one's σκ rises by what the
  other's falls. The average of the two is nothing, and the wall has no
  tension left against the one motion it is freest to make. Read on one
  pocket (R 13 in an R 45 drop, 256², the tension raised to S 241): with
  18 cells of oil between the two edges it lies still, with 14 it creeps,
  and with 10 its wave grows 1.3 times a step to a cusp and bursts the
  wall. At 512² the width is 3.4 cells and few walls are that thin, which
  is why it was only ever seen here. The vote, the slowed threads' law and
  Film Hold's push each make it start sooner; taken out in turn, and all
  together, it still ran.

  So a source counts by the way its edge faces. With c the cosine between
  its normal and the reader's, its share is (1 + c)(1 + CAP_TURN(1 − c)):
  two for an edge facing as this one does, nothing for the one facing it,
  however near. It has to be nothing: with a fifth or a third of the facing
  edge let in (1.5 + c, 2 + c) the noise only came later, at step 20 and
  15. The first factor alone does that, but round a small drop it leaves the
  spread half its circle to average over, and a circle's mode 2 then passes
  the step's own bound of 4: 5.1 at R 4 and S 241, where a line's worst wave
  is 3. The second factor is nothing to a flat edge (it is one at c = 1) and
  takes that back, because what it adds, sin², is a mode 2 of the other
  sign. It is a polynomial in the normal, so the sums still part into x and
  y, over the pull times (1, nx, ny, nx², nx·ny), ny² being 1 − nx².

  How much of it depends on the circle. The mode 2 the first factor leaves
  goes as (R/w)², and the second takes back a quarter of T, so what cancels
  it is T = (R/w)²: held at a quarter everywhere it is right down to R w/2 and
  overshoots below, where the whole circle is well inside the spread. That
  is R 3.5 at S 268, but with the liquids at their thinnest or the glass
  lifted (S 1073, w 11.4) such a drop's mode 2 stood at 16. R/w need not be
  known: on a circle well inside the spread the mean of cos 2θ over the edges
  the spread reads, θ from this one's way to theirs, is I₂/I₀ of (R/w)²,
  its square over 8, and the sums hold that mean. So T is √8r, CAP_TURN at
  most. On a flat edge and across a wall r is 1 and T is CAP_TURN. With it
  every circle from R 3 up is under CAP_LIMIT's 3 at every S
  from 30 to 9471, 1024²'s stiffest (capbound's 5f).

  The slowed law keeps the plain spread. A thread is all wall, its two edges
  a few cells apart by what it is, its spread is the slowed S's and narrow,
  and pinch is measured on it as it stands. It is counted twice, the share a
  whole edge gives its own, so a cell that takes both laws weighs them as
  before.

  With it pockets behind walls of eight cells lie still whichever way the
  wall faces, and one laid bent comes round (`npm run capwall`, where the
  plain spread bursts every one), and Classic on 1024² runs 2.6, 4.5, 4.7
  and then 0.8 to 3.1 for 28 steps, none capped, inside the law's own 2 to 8.
*/
/*
  The furthest the spread reads, in cells, either way. A ceiling on what a
  step can cost, not a width: every loop runs to its own widths' end
  (capReach) and stops there, so a higher one costs a softer edge nothing.
  The width an edge needs goes as S^⅓, which is as the grid (one millimetre
  at twice the cells), and this was 16, room for S 193 and no more. 1024² at
  sixty has S 241 at Oil Tension 0.9 and 268 at 1, so there the spread
  stopped at 6.4 cells where the bound asks for 6.9, the worst wave reached
  3.61 against CAP_LIMIT's 3, and past S 273 the step's own 4 broke: a
  thinner liquid (396 at Thickness 0), a thinner oil with it (9471 with Oil
  Thickness 0 too) or a lifted glass (its gap squared) grew its edges' waves
  every step (PLAN 53-16s). 96 has room for S 11500: 1024² with every one of
  those dials at its end and the glass at rest, or the glass lifted to six
  times its gap with the default liquids. The thinnest pair under a lifted
  glass is still past it. Splitting the step instead is two tension steps at
  half S for a width a fifth narrower, twice every pass here for what a few
  more cells do. One drop on the solver at S 1071 (512², the tension raised):
  with 16 cells its fastest face went from 2 to 214 cells a step in twelve
  steps, now it falls from 1.9 to 0.01. `npm run capbound` holds the bound.

  And how many widths it reads (CAP_ENDS). A Gaussian cut at x widths ends
  on a step exp(−x²/2) of its middle high, and a step's transform does not
  die away as the Gaussian's does: it lets a little of the short waves
  through, which λΔt, S·k³, multiplies. Cut at 2.5 that leak stood as teeth
  on a still drop's edge, waves eight cells long a quarter of a cell high
  that never went (at S 103, 768², and at S 241; none at S 30), and at S 1073
  it alone took the worst wave to 5.8, over the step's 4, with a spread as
  wide as the bound asked. The leak at a wave is the end's height over the
  Gaussian's sum, exp(−x²/2)/w, times S·k³, and with S as w³ it goes as
  exp(−x²/2)·w²: so to hold it the same at any S, x² = 4·ln w + a constant.
  1.5 holds what is let through under 0.62 of a wave's own pull from S 30 to
  the reach's end (it was 1.1 where teeth stood), and the teeth are 0.01 to
  0.03 of a cell. It is read so past CAP_LONG_FROM cells (S 49, between 512² and 768²
  at sixty): 22 cells and not 18 at 1024²; under it 2.5, as it always was,
  to the bit.
*/
export const CAP_REACH = 96;
/** The width, in cells, past which the spread's end is CAP_ENDS's and not 2.5 widths (CAP_REACH's account). */
export const CAP_LONG_FROM = 4;
/** How many widths a wide spread is read to, squared, over 4·ln of its width (CAP_REACH's account). */
export const CAP_ENDS = 1.5;
/** How far a spread of the width named `s` in the shader reads, in whole cells either way (CAP_REACH's account). */
const capReach = (s: string): string => `min(i32(ceil(select(2.5, sqrt(${CAP_ENDS} + 4.0 * log(max(${s}, 1.0))), ${s} > ${CAP_LONG_FROM}.0) * ${s})), ${CAP_REACH})`;
// The widest spread that end leaves whole inside the reach (25.3 cells): w·√(CAP_ENDS + 4·ln w) = CAP_REACH, by its own fixed point.
const CAP_WIDEST = (() => { let w = CAP_REACH / 4; for (let i = 0; i < 40; i++) w = CAP_REACH / Math.sqrt(CAP_ENDS + 4 * Math.log(w)); return w; })();
/** The most g·(3λΔt + 2) any edge wave may have once spread (capSpreadFor): the step's own bound is 4 (the step above). */
export const CAP_LIMIT = 3;
/** The step rate whose spread every step takes (capPaceOf, the pace account above): sixty a second, today's look. */
export const CAP_PACE_RATE = 60;
/** The least capPaceOf scales a step's S by: sixty's at thirty; a longer step (a stall) keeps half its own. */
export const CAP_PACE_LEAST = 0.5;
/**
 * What a step's S is scaled by before capSpreadFor: S is MσΔt, so S·(1/60)/Δt
 * is sixty's S whatever the step, and every rate's edge is spread at sixty's
 * width (the pace account above). Past 1/30 s, half the step's own S.
 */
export function capPaceOf(seconds: number | undefined): number {
  const dt = seconds !== undefined && seconds > 0 ? seconds : 1 / CAP_PACE_RATE;
  return Math.max(CAP_PACE_LEAST, 1 / (CAP_PACE_RATE * dt));
}
// The last two answers, for S rounded to 1% (S has the frame's own seconds in it, which wander): a
// steady show works nothing out again, and a spread 0.3% off moves nothing.
const spreadAsked = [-1, -1];
const spreadIs = [0, 0];
let spreadNext = 0;
// The most of g·(3λΔt + 2) over every wave along the edge, for S and a spread w (capSpreadFor, the step's own bound).
function mostWave(S: number, w: number): number {
  // The worst wave sits near √3/w and its peak is as narrow, so a wide spread is sampled finer; 0.02 up to ten cells.
  const dk = Math.min(0.02, 0.2 / Math.max(w, 1e-6));
  let m = 0;
  for (let k = dk; k <= Math.PI; k += dk) m = Math.max(m, Math.exp(-0.5 * k * k * w * w) * (3 * S * k ** 3 * Math.cos(k / 2) ** 4 + 2));
  return m;
}
/**
 * The narrowest Gaussian spread, in cells, that holds every wave along an
 * edge under CAP_LIMIT: g·(3λΔt + 2) with g = exp(−k²s²/2) and
 * λΔt = S·k³·cos⁴(k/2) for k up to π, S = MσΔt in cells³ a step, cos⁴(k/2)
 * mixSmooth's own blur of the oil along the edge. In S (capFaces) σΔt at the
 * reference liquid's mobility is σ times the cap's disp·N, and M the pair's
 * reduced mobility, (ν_ref/ν)/(1 + B) in the reference's units, B the oil's
 * drag over the clear liquid's (oilBodyLn): a third on the lab's plate, nearer
 * one for a thin wax in a thick liquid. Zero
 * where the blur alone holds them (a weak tension, or a slow pair).
 * Bisected, and the last two kept (S to 1%), so a step with the same tension works nothing out.
 */
export function capSpreadFor(S0: number): number {
  const S = S0 > 0 ? Math.exp(Math.round(Math.log(S0) * 100) / 100) : 0;
  if (S === spreadAsked[0]) return spreadIs[0];
  if (S === spreadAsked[1]) return spreadIs[1];
  let lo = 0, hi = CAP_WIDEST;
  if (!(S > 0) || mostWave(S, 0) <= CAP_LIMIT) hi = 0;
  else for (let i = 0; i < 24; i++) { const w = (lo + hi) / 2; if (mostWave(S, w) > CAP_LIMIT) lo = w; else hi = w; }
  spreadAsked[spreadNext] = S;
  spreadIs[spreadNext] = hi;
  spreadNext = 1 - spreadNext;
  return hi;
}

/** The least |∇c̃| capCurve reads an edge at (a cell's blur changing by under 0.4% a cell has no edge to pull). */
const EDGE_LEAST = '0.004';
// capCurve's σκ where there was no edge, kept for the next step to see (anything past NO_EDGE_BELOW).
const NO_EDGE = '1e30';
const NO_EDGE_BELOW = '1e29';
// How far the pull leans each step toward the spread's own G·σκ (the step above): what keeps the edge's cell-to-cell κ out.
export const CAP_LEAK = 0.1;
/** How much more an edge a quarter-turn round counts in the spread, over (1 + c) (the turned share, above CAP_REACH). */
export const CAP_TURN = 0.25;
// capCurve's kinds of cell on the faces: a wide body's, a thread's or its beads' (slowed), no edge at all.
const KIND_WIDE = '1.0';
const KIND_SLOW = '0.75';
const KIND_NONE = '0.875';
// A cell whose own read is a body's, on an edge last step's vote slowed (VOTE_SLOW), and one whose own read is a
// bead's, a ribbon's or a tip's on an edge the vote pulls whole: each of its law (ofLaw), its own read told apart.
const KIND_SLOW_BODY = '0.745';
const KIND_WIDE_THIN = '0.995';
// A thread's own cell (its oil narrower than the gap, tw.x not 0) on a slowed edge, and on one the vote pulls whole.
const KIND_SLOW_THREAD = '0.755';
const KIND_WIDE_THREAD = '1.005';
/**
 * How far round a cell the vote reads the edges' own kinds, each way (a box), as a share of the grid: a 32nd, 32
 * cells at 1024² and 8 at 256², about three of the dish's gaps on every grid (PLAN 47p-7c-2w-d-3h, entry (g)).
 */
export const VOTE_REACH = 1 / 32;
const VOTE_CELLS = `max(2, i32(round(S.n * ${VOTE_REACH.toFixed(6)})))`;
/** The share of the edges' weight round a cell, of cells whose own read is thin, past which its law is slowed. */
export const VOTE_SLOW = 0.85;
/** The least share of it that must be a thread's own (oil narrower than the gap, or its beads) for that law to be slowed at all. */
export const VOTE_THREAD = 0.2;
/** The least S at sixty's step (cells³, A.b.z) the vote runs at: under it each cell's own read decides (the vote's account). */
export const VOTE_S_LEAST = 8;
// A cell whose pull the faces lay (capCurve's kinds over 0.7).
const ON_FACES = /* wgsl */ `
fn onFaces(kind: f32) -> bool { return kind >= 0.7; }
// Whether a cell of kind c is a source of the law's spread: a whole edge's (KIND_WIDE), or a slowed one's
// (KIND_SLOW). A cell with no edge of its own (KIND_NONE) takes both laws and gives neither.
fn ofLaw(c: f32, law: f32) -> bool { return onFaces(c) && abs(c - law) < 0.01; }
`;

// κ between the four cells round q (q in cells, as vec2f(p) is a cell).
const MID_WGSL = /* wgsl */ `
fn curvMid(q: vec2f, n: f32) -> f32 {
  let c0 = vec2i(floor(q));
  let f = q - floor(q);
  // (Not mix(): capCurve's oil texture has that name.)
  let k00 = curvature(c0, n);
  let k01 = curvature(c0 + vec2i(0, 1), n);
  let a = k00 + (curvature(c0 + vec2i(1, 0), n) - k00) * f.x;
  let b = k01 + (curvature(c0 + vec2i(1, 1), n) - k01) * f.x;
  return a + (b - a) * f.y;
}
`;

export const CAP_FACE_KERNELS: Record<string, string> = {
  /*
    Each cell's σκ (capPull of the edge's curvature at its middle, a slowed
    edge's by THREAD_PULL's share, with Film Hold's push on it) and its
    weight w = |∇c̃|², as (w·Y, w·n, kind): n the edge's normal, Y the step's
    X = 2σκ − σκ' − P' leaning by CAP_LEAK to σκ (the step above). And σκ
    into its own field for the next step. The kind:
    KIND_WIDE or KIND_SLOW, a hair to either side when the cell's own read
    is not its edge's law (the vote), KIND_NONE; ½ for a pull the cells lay
    (none on the open gap), −1 past the rim.
    A.a = (σ, the cap, σ times Film Hold, the whole pull's spread);
    A.b = (1 with last step's history, the slowed pull's spread, sixty's S
    for the vote).

    Film Hold's push (filmPush) is the disjoining pressure of the water held
    between two bodies of oil. It walks from this edge's middle out through
    the water, half a cell at a time, to where the oil begins again, and h
    is that distance between the two half contours: the film's own
    thickness, not how much oil a stencil sees. The pressure falls off with
    h (FILM_DECAY) and is nothing by FILM_REACH, and once the film has
    drained (capFilmDrain) it turns to the draw that opens the bridge. mixFilm
    laid the same two on the cells; it still does where the cells lay the
    tension too (the sealed bottle, the old plate).

    Nothing is taken back from σκ in a film any more. PLAN 38e-2 took the
    concave part of κ away there by Film Hold's share, because a push read
    off a cell's own oil was 0.55 where the blur's waist pulled at one over a
    cell. Read at the middle of the edge the waist is the edge's own bow,
    and the push is measured at the same place (\`npm run filmhold\`).

    PLAN 53-16a had found what that share cost at 512²: the wall of a round
    pocket of water has oil both ways along itself, so it read as a film,
    lost the concave pull that is its own, and frayed into specks in
    Splodascope's rings. It narrowed the share, and the films' law with it, to
    water with other oil straight across and open along the edge (filmFaces).
    With neither the share nor that law left there is nothing to narrow, and
    \`npm run oilspeckle\` holds the rings clean on this.
  */
  capCurve: `${HEAD}${CAPILLARY}${THREAD}${RIM_SIDE}${FILM_DRAIN_READ_WGSL}${MID_WGSL}
@group(0) @binding(2) var soft: texture_2d<f32>;
@group(0) @binding(3) var sq: texture_2d<f32>;
@group(0) @binding(4) var mix: texture_2d<f32>;
@group(0) @binding(5) var prevK: texture_2d<f32>;
@group(0) @binding(6) var prevF: texture_2d<f32>;
@group(0) @binding(7) var drainT: texture_2d<f32>;
@group(0) @binding(8) var dst: texture_storage_2d<rgba32float, write>;
@group(0) @binding(9) var dstK: texture_storage_2d<r32float, write>;
fn cc(p: vec2i, n: f32) -> f32 { return textureLoad(mix, clampP(p, n), 0).r; }
// The oil at a point, in cells (a cell's middle at its half), read bilinearly.
fn oilAt(q: vec2f, n: f32) -> f32 {
  let c0 = vec2i(floor(q - 0.5));
  let f = q - 0.5 - floor(q - 0.5);
  let a = cc(c0, n) + (cc(c0 + vec2i(1, 0), n) - cc(c0, n)) * f.x;
  let b = cc(c0 + vec2i(0, 1), n) + (cc(c0 + vec2i(1, 1), n) - cc(c0 + vec2i(0, 1), n)) * f.x;
  return a + (b - a) * f.y;
}
// Film Hold's push at the edge whose middle is m, into the unit normal toward its own oil: the film's pressure where
// oil faces this edge across less than FILM_REACH cells of water, less the draw of a drained film (above capCurve).
// The walk opens a cell inside the oil, so the edge's own half contour is measured too and h runs from contour to
// contour: read from the cell instead, h would jump by up to a cell from one edge cell to the next, a stair again.
${FILM_STICK_WGSL}fn filmPush(m: vec2f, into: vec2f, drainF: f32, n: f32) -> f32 {
  let start = m + into * 1.0;
  var was = oilAt(start, n);
  var near = 0.0;
  var out = was < 0.5;
  let stick = filmStickOf();
  let reach = select(${FILM_REACH * 2 + 4}, ${STICK_REACH * 2 + 4}, stick > 0.0);
  for (var i = 1; i <= reach; i++) {
    let c = oilAt(start - into * 0.5 * f32(i), n);
    let at = 0.5 * (f32(i) - 1.0 + (was - 0.5) / select(was - c, 1e-6, abs(was - c) < 1e-6));
    if (!out) { if (c < 0.5) { out = true; near = at; } }
    else if (c > 0.5) {
      let h = max(at - near, 0.0);
      let rep = exp(-h / ${FILM_DECAY.toFixed(2)}) * smoothstep(${FILM_REACH.toFixed(1)}, ${(FILM_REACH - 2).toFixed(1)}, h);
      let draw = exp(-h / ${(FILM_DECAY + 1).toFixed(2)}) * smoothstep(${(FILM_REACH + 1).toFixed(1)}, ${(FILM_REACH - 1).toFixed(1)}, h);
      return A.a.z * ${FILM_PUSH.toFixed(2)} * rep * drainF - A.a.x * stick * filmStickWell(h) * drainF - A.a.x * ${FILM_RUPTURE_PULL.toFixed(2)} * draw * (1.0 - drainF);
    }
    was = c;
  }
  return 0.0;
}
fn capFilmDrain(p: vec2i, g: vec2f, gl: f32, n: f32) -> f32 {
  if (gl <= 0.004) { return filmDrainFactor(drainT, p); }
  let dir = -g / gl;
  var f = select(1.0, filmDrainFactor(drainT, p), cc(p, n) < 0.5);
  var inWater = cc(p, n) < 0.5;
  for (var k = 1; k <= 5; k++) {
    let q = clampP(vec2i(round(vec2f(p) + dir * f32(k))), n);
    if (cc(q, n) < 0.5) {
      inWater = true;
      f = min(f, filmDrainFactor(drainT, q));
    } else if (inWater) {
      break;
    }
  }
  return f;
}
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (!inGrid(id)) { return; }
  let p = vec2i(id.xy);
  let n = S.n;
  if (rimSide(p, n)) { textureStore(dst, p, vec4f(0.0, 0.0, 0.0, -1.0)); textureStore(dstK, p, vec4f(${NO_EDGE})); return; }
  let g = grad(p, n);
  let gl = length(g);
  let tw = threadCurve(p, g, n);
  // A pull the cells lay (atFaces: a tipped sealed plate's short of a bottle, never the open gap's since 38e-2c nor a bottle's since 59-37b): kind ½, nothing here but the rim's Φ.
  if (!atFaces(tw)) { textureStore(dst, p, vec4f(0.0, 0.0, 0.0, 0.5)); textureStore(dstK, p, vec4f(${NO_EDGE})); return; }
  // No edge here: nothing to say this step, and no last step's σκ for the next (NO_EDGE).
  if (gl < ${EDGE_LEAST}) { textureStore(dst, p, vec4f(0.0, 0.0, 0.0, ${KIND_NONE})); textureStore(dstK, p, vec4f(${NO_EDGE})); return; }
  let kappa = curvature(p, n);
  // A whole edge's curvature is read at its middle (c̃ ½) along the normal from here (curvMid; the step, above
  // CAP_REACH, says why); a slowed one's, a thread's and its beads', is carried there, κ/(1 − κd), as before 47z-2d.
  let d = clamp((0.5 - cs(p, n)) / gl, -3.0, 3.0);
  let drainF = select(1.0, capFilmDrain(p, g, gl, n), A.a.z > 0.0);
  let wide = tw.x == 0.0 && tw.y > 0.5;
  // The edge's law (the vote's account above CAP_REACH): slowed where last step's vote round here says a thread's
  // (capFace's .w: 1.5 slowed, 1 whole, 1.25 no edge near), whole everywhere else. Under VOTE_S_LEAST the cell's own
  // read is the law, and so it is on the lay a first step makes for its vote (A.b.w 0).
  let vote = select(select(1.5, 1.0, wide), textureLoad(prevF, p, 0).w, A.b.w > 0.5 && A.b.z > ${VOTE_S_LEAST.toFixed(1)});
  let slowed = vote > 1.4;
  let k0 = select(curvMid(vec2f(p) + g / gl * d, n), kappa / clamp(1.0 - kappa * d, 0.5, 2.0), slowed);
  // σκ, and on a slowed edge σ(κ + 2/w − 2/h) by THREAD_PULL's share. (capPull slows what its tw reads as a thread
  // or a bead, tw.y < ½: so every cell of a slowed edge is passed as one, and every cell of a whole one as a body's.)
  var k = capPull(select(vec2f(0.0, 1.0), vec2f(tw.x, 0.0), slowed), k0);
  // The dome's part of the meniscus across the gap, at the edge's middle (domeCurve; 0 on flat glasses).
  k += A.a.x * domeCurve(vec2f(p) + g / gl * d, n);
  // A film's own force, Film Hold's push or a drained film's draw, on the same edge (filmPush).
  if (A.a.z > 0.0) { k += filmPush(vec2f(p) + 0.5 + g / gl * d, g / gl, drainF, n); }
  k = select(0.0, k, abs(k) < 1e30);
  // The step (above CAP_REACH): what the spread is laid on is 2σκ − σκ' − P', last step's σκ and pull at
  // this cell; with no history (A.b.x 0) σκ' is this step's and P' nothing, and with no edge here last step
  // σκ' is this step's and P' what the spread laid here from the edges near it.
  let was = textureLoad(prevK, p, 0).r;
  let kPrev = select(k, was, A.b.x > 0.5 && was < ${NO_EDGE_BELOW});
  let pPrev = select(0.0, textureLoad(prevF, p, 0).x, A.b.x > 0.5);
  let x = 2.0 * k - kPrev - pPrev;
  let w = gl * gl;
  let thread = tw.x != 0.0;
  let own = select(select(${KIND_WIDE_THIN}, ${KIND_WIDE_THREAD}, thread), ${KIND_WIDE}, wide);
  let ownSlow = select(select(${KIND_SLOW}, ${KIND_SLOW_THREAD}, thread), ${KIND_SLOW_BODY}, wide);
  let kind = select(own, ownSlow, slowed);
  textureStore(dst, p, vec4f(w * ((1.0 - ${CAP_LEAK}) * x + ${CAP_LEAK} * k), gl * g, kind));
  textureStore(dstK, p, vec4f(k));
}`,
  /*
    The spread along x (capFace takes it along y): a Gaussian of each law's
    own width, A.a.w for a whole edge's pull (capSpreadFor) and A.b.y for a
    slowed one's, out to CAP_REACH, each law's among its own cells only
    (ofLaw), at every cell whatever that cell's own kind. For a whole edge it
    is w·Y and w themselves, each times 1, nx, ny and nx² (capFace weighs an
    edge by the way it faces, CAP_TURN's account), in a field each; the
    fifth, times nx·ny, shares the third field with the slowed law's two
    plain sums, four fields being what a pass may write. A cell with no edge of its own takes both.

    Until PLAN 47p-7c-2w-d-3g this pass summed, at each cell, only the
    sources of that cell's own kind, and capFace's pass along y took only
    the cells of its own kind. Either way that is right along a level band,
    but the two passes make one Gaussian only if the pass along y reads
    every cell's sum along x. On a slanted edge the cells beside the band
    (no edge of their own, KIND_NONE) hold the band's sums along x and were
    skipped, so the spread was cut to the few cells of band in each column:
    on a 45° edge three or four either way, a box and no longer the Gaussian,
    whose short waves it does not calm (the account above CAP_REACH says why
    a box reverses them). The spread's width was right only along the
    grid's axes, and the step's bound with it. Measured on one round drop
    of R 120 at 512², its tension raised eightfold to S 241 (Classic's at
    1024² and sixty): waves eighty to ninety round (about nine cells long,
    four times eleven or so, one for each slant of the grid) grew three to
    four times a step from noise, the fastest face from 0.3 to 12 cells a
    step in eight steps; at S 30 the spread is narrow enough that the cut
    cost little. Each law's sums kept apart and read whole, every edge
    wave sees the width capSpreadFor sets: `npm run capwave`.
  */
  // And, into a third field, the vote's sums along x (capFace takes them along y): the edges' weight w within
  // VOTE_REACH, and that of cells whose own read is thin (a thread's, a bead's, a ribbon's, a tip's), whatever law
  // they were laid on. The third is the threads' own and their beads' (thin, and laid slowed by a vote). On the lay
  // made only for its vote (A.b.w 0) every thin cell is laid slowed by its own read, which says nothing of a thread,
  // so there the beads are left out. (A kernel of its own, capVote, until the pull had to be whole at a plate's first
  // step: one pipeline fewer to wait for, the same sums over the same cells, PLAN 53-12d-4i.)
  capSpread: `${HEAD}${ON_FACES}
@group(0) @binding(2) var curve: texture_2d<f32>;
@group(0) @binding(3) var dstWide: texture_storage_2d<rgba32float, write>;
@group(0) @binding(4) var dstWeight: texture_storage_2d<rgba32float, write>;
@group(0) @binding(5) var dstSlow: texture_storage_2d<rgba32float, write>;
@group(0) @binding(6) var dstVote: texture_storage_2d<rgba32float, write>;
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (!inGrid(id)) { return; }
  let p = vec2i(id.xy);
  let here = textureLoad(curve, p, 0);
  let sw = max(A.a.w, 0.05);
  let ss = max(A.b.y, 0.05);
  let rw = ${capReach('sw')};
  let rs = ${capReach('ss')};
  let reach = max(rw, rs);
  // A whole edge's pull (tw) and weight (ww), each times (1, nx, ny, nx²) of the source's normal, and both times nx·ny
  // (xy), for capFace to weigh by the way it faces (the turned share, above CAP_REACH). A slowed one's plain (ts).
  var tw = vec4f(0.0);
  var ww = vec4f(0.0);
  var xy = vec2f(0.0);
  var ts = vec2f(0.0);
  for (var i = -reach; i <= reach; i++) {
    let c = textureLoad(curve, clampP(p + vec2i(i, 0), S.n), 0);
    let wide = abs(i) <= rw && ofLaw(c.w, ${KIND_WIDE});
    if (!wide && !(abs(i) <= rs && ofLaw(c.w, ${KIND_SLOW}))) { continue; }
    let s = select(ss, sw, wide);
    let w = length(c.yz);
    let e = exp(-0.5 * f32(i * i) / (s * s));
    if (!wide) { ts += e * vec2f(c.x, w); continue; }
    let m = c.yz / max(w, 1e-12);
    let turns = vec4f(1.0, m, m.x * m.x);
    tw += e * c.x * turns;
    ww += e * w * turns;
    xy += e * vec2f(c.x, w) * m.x * m.y;
  }
  textureStore(dstWide, p, tw);
  textureStore(dstWeight, p, ww);
  textureStore(dstSlow, p, vec4f(xy, ts));
  var v = vec3f(0.0);
  let r = ${VOTE_CELLS};
  for (var i = -r; i <= r; i++) {
    let c = textureLoad(curve, clampP(p + vec2i(i, 0), S.n), 0);
    if (!onFaces(c.w)) { continue; }
    let thread = abs(c.w - ${KIND_SLOW_THREAD}) < 0.002 || abs(c.w - ${KIND_WIDE_THREAD}) < 0.002;
    let bead = abs(c.w - ${KIND_SLOW}) < 0.002;
    let thin = thread || bead || abs(c.w - ${KIND_WIDE_THIN}) < 0.002;
    let w = length(c.yz);
    v += vec3f(select(0.0, w, thin), w, select(0.0, w, thread || (bead && A.b.w > 0.5)));
  }
  textureStore(dstVote, p, vec4f(v, here.w));
}`,
  capFace: `${HEAD}${CAPILLARY}${RIM_HELD}${ON_FACES}
@group(0) @binding(2) var wideX: texture_2d<f32>;
@group(0) @binding(3) var weightX: texture_2d<f32>;
@group(0) @binding(4) var slowX: texture_2d<f32>;
@group(0) @binding(5) var soft: texture_2d<f32>;
@group(0) @binding(6) var rimPhi: texture_2d<f32>;
@group(0) @binding(7) var prevF: texture_2d<f32>;
@group(0) @binding(8) var voteX: texture_2d<f32>;
@group(0) @binding(9) var dst: texture_storage_2d<rgba32float, write>;
// One law's sums along x (capSpread), taken along y at width s: every cell's, whatever its own kind (here's
// is kind, which only the capwave check's control reads, to put back the cut the account above capSpread tells).
// A whole edge's source counts by the way it faces, m the way this cell's does: (1 + c)(1 + T(1 − c)), c = n·m, which
// with ny² written as 1 − nx² is o over the source's (1, nx, ny, nx²) and oxy over its nx·ny. Two for an edge facing as
// this one does and nothing for the one facing it. T is CAP_TURN, or less where the edges in reach turn all the way
// round (CAP_TURN's account): r is the mean of cos 2θ over them, θ from this one's way to theirs. A slowed one's
// source counts two wherever it is. x is the pull, y the weight.
fn alongY(slow: bool, p: vec2i, s: f32, n: f32, kind: f32, m: vec2f) -> vec2f {
  let reach = ${capReach('s')};
  var pull = vec4f(0.0);
  var weight = vec4f(0.0);
  var rest = vec4f(0.0);
  for (var j = -reach; j <= reach; j++) {
    let q = clampP(p + vec2i(0, j), n);
    let e = exp(-0.5 * f32(j * j) / (s * s));
    rest += e * textureLoad(slowX, q, 0);
    if (slow) { continue; }
    pull += e * textureLoad(wideX, q, 0);
    weight += e * textureLoad(weightX, q, 0);
  }
  if (slow) { return 2.0 * rest.zw; }
  let along = weight.x * m.y * m.y + weight.w * (m.x * m.x - m.y * m.y) + 2.0 * rest.y * m.x * m.y;
  let r = 2.0 * along / max(weight.x, 1e-12) - 1.0;
  let T = min(${CAP_TURN}, sqrt(8.0 * max(r, 0.0)));
  let o = vec4f(1.0 + T * (1.0 - m.y * m.y), m, T * (m.y * m.y - m.x * m.x));
  let oxy = -2.0 * T * m.x * m.y;
  return vec2f(dot(pull, o), dot(weight, o)) + oxy * rest.xy;
}
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (!inGrid(id)) { return; }
  let p = vec2i(id.xy);
  let n = S.n;
  let here = textureLoad(voteX, p, 0);
  if (here.w <= 0.0) { textureStore(dst, p, vec4f(0.0)); return; }
  let held = rimHeld(p, n);
  let soft0 = textureLoad(soft, clampP(p, n), 0).r;
  if (!onFaces(here.w)) { textureStore(dst, p, vec4f(0.0, soft0, held, 1.0)); return; }
  // A cell takes its own edge's law's spread, and a cell with no edge of its own both laws'.
  let slow = abs(here.w - ${KIND_SLOW}) < 0.01;
  let none = abs(here.w - ${KIND_NONE}) < 0.01;
  // The way this cell's edge faces, fading to no way at all where it has none (EDGE_LEAST).
  let g = grad(p, n);
  let m = g / max(length(g), ${EDGE_LEAST});
  var t = vec2f(0.0);
  if (!slow) { t += alongY(false, p, max(A.a.w, 0.05), n, here.w, m); }
  if (slow || none) { t += alongY(true, p, max(A.b.y, 0.05), n, here.w, m); }
  // P = P' + G[w(2σκ − σκ' − P')]/G[w], leaning by CAP_LEAK toward G[wσκ]/G[w] (the step, above CAP_REACH).
  // Out of every edge's reach, nothing: no face there has a jump in c̃ to carry it.
  let pPrev = select(0.0, textureLoad(prevF, p, 0).x, A.b.x > 0.5);
  var k = select(0.0, (1.0 - ${CAP_LEAK}) * pPrev + t.x / t.y, t.y > 1e-12);
  k = select(0.0, k, abs(k) < 1e30);
  // The vote for next step's capCurve: slowed (1.5) where VOTE_SLOW of the edges' weight round here is thin reads.
  var v = vec3f(0.0);
  let r = ${VOTE_CELLS};
  for (var j = -r; j <= r; j++) { v += textureLoad(voteX, clampP(p + vec2i(0, j), n), 0).xyz; }
  let vote = select(1.25, select(1.0, 1.5, v.x > ${VOTE_SLOW} * v.y && v.z > ${VOTE_THREAD} * v.y), v.y > 1e-12);
  textureStore(dst, p, vec4f(k, soft0, held, vote));
}`,
};

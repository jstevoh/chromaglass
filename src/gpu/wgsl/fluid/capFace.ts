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

import { HEAD, W, FILM_DRAIN_READ_WGSL } from './shared';
import { RIM_SIDE } from './oil';
import { CAPILLARY, THREAD, RIM_HELD, FILM_WGSL, FILM_REACH } from './capillary';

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

  Nor in a film (PLAN 19ak-31), for the same reason, and a film's pull is
  laid as a thread's is. A film is water held thin between two bodies of
  oil: Film Hold's cells (filmSqueeze, oil past 0.55 on both sides along a
  line within FILM_REACH; since PLAN 53-16a only those of them with other
  oil straight across, filmFaces below), which Classic's dish is full of,
  cells laid touching and drops of water laid between and inside them. Its
  two edges
  are two or three cells apart, so the middle of one is read inside the
  other's band, at the waist the blur draws between them; and Film Hold
  takes back the concave part of the curvature at the cell itself (kappa),
  which is what its share was measured against (filmhold). From 38e-2c on
  the films were read at the middle and spread with the body's wide pull,
  and classicdish on Metal, of the drops of water laid in cells, held 11
  of 18 and 13 of 16 after five seconds where it had held 18 and 16 (bar
  75%; red on main from that merge on, by a bisect over main's commits on
  GitHub's Mac, 12-05). Now a film is not wide: its κ is the cell's,
  carried as a thread's is, and its kind is the thread's (KIND_SLOW), so
  its pull is spread only among threads' and films' cells, at their
  narrower width (A.b.y), not into the body beside it: 15 of 18 and 15 of
  16, with droplaw 14/14, pinch 6/6, beads 5/5, bodies 17/17, rimstir 8/8,
  filmhold and foam as on main. Each half alone was measured and is not
  enough: the cell's κ with the body's kind held 13 of 18 and 14 of 16; a
  kind of the films' own, spread at the body's width, 13 and 13; taking
  back the middle read instead (min(k0, 0)), 13 of 18. So what holds the
  drops is the film's pull kept narrow and apart from the body's, which
  is the ofLaw rule above for a thread; why the body's width is too wide
  for a film is not yet traced (19ak-31e).

  But a film's pull is not a thread's: capPull slows a thread's and its
  beads' by THREAD_PULL, and a film, read between two wide bodies, keeps
  the whole σκ. Spread among the threads' cells it was right to be (that is
  what held the drops above); spread at their width it was not. The
  thread's width is set for the slowed pull, whose S·slow is THREAD_PULL ·
  OIL_CELLS · the pair's mobility at every grid and rate, a fixed 0.9 cells
  on Classic's dish; a whole pull's S goes as N³ and as the step's seconds.
  On 256² at sixty the two were taken for one number (the slow share 0.98),
  which is where Film Hold was set; on 512² at thirty a second the film's
  S is 16 times the slowed one, its shortest waves past λΔt = 2 at that
  width, and each step sent them back larger the other way (PLAN
  47p-7c-2w-d-3f, reported on the MacBook Pro as Classic's fastest face at
  579 cells a step, flipping sign, a few steps after the governor halved
  the rate). #1549 gave such a film its own kind, KIND_FILM, gathered at
  the width its whole pull needs, the body's (spreadOf(S)): `npm run
  filmrate` (Classic at 512², 0.3 s at sixty and 0.3 s at thirty, each
  opened by a kick) read its fastest face 3.86 cells a step → 14.84 (3.84
  times, two steps capped) before and 3.90 → 8.24 (2.12) with it, but
  classicdish's seed 1 at 384² held 16 of 18 water drops where it had
  held 18, and on the lab's own Classic at 256² and sixty, whose tension
  is higher (S 3.77, the slow share 0.36, so 1.51 cells for the film
  where the thread's is 0.89), the plate never came to rest: from the
  third press on the carry's fastest face climbed between presses, 0.8
  to 13.9 cells a step, the substeps' median 3 → 7 and largest 15 → 33,
  one step capped (`npm run substeps`, PLAN 19ak-54). That is the body's
  width again, which 19ak-31 had measured lets go of drops: a film is two
  edges two or three cells apart, and a spread past one cell reads one
  edge's pull into the other's. Three other ways of keeping the width
  were tried there and each ran away the same: each source spread at its
  own width, films kept apart from threads, threads and films both at
  the body's width. So the width stays the thread's, and what is changed
  is the pull: a film's is slowed by THREAD_PULL as a thread's is (its
  edges are as few cells apart as a thread's, the question #1549 left
  open as 2w-d-3f-c), so the thread's width is the width its own S
  needs, on every grid and at every rate. substeps: median 3, largest
  13, none capped (before #1549 3 and 15); filmrate: 3.72 → 7.86 (2.11,
  the window's end 1.98), none capped.

  But slowed so, the films let go of the water (47p-7c-2w-d-3f-c). On
  Classic's dish at 384² (classicdish seed 1) the slow share is 0.106, a
  tenth of the pull, and a drop of water held inside a cell is a film to
  filmSqueeze (oil on both sides within FILM_REACH; a small one is none to
  filmFaces since PLAN 53-16a), so its own rounding pull went with it: drops held 18 → 13 of 18 (bar 75%), the water between
  the cells a mottled web (spread 5.0 → 25.7 levels, bar 10), a dark ring
  round the cells (97.5 → 89.4%, bar 92). Main before 19ak-54 read 16, 5.0
  and 97.5 on the same run, so all three were that one slowing. Taking
  Film Hold's take-back out of the slowing (the slowed curvature, the
  take-back whole) held 2 of 18: a held drop's edge is concave all round,
  and a take-back of 0.8 of the whole pull against a tenth of it turns
  the drop's own tension the other way.
  The real film keeps its whole σκ; what cannot is the step. Measured,
  capFaces' S on the lab's Classic is 3.77 at 256² and sixty, 12.7 at 384²
  and sixty, 30.2 at 512² and sixty and 60.3 at 512² and thirty, where the
  fault was. The linear wave's arithmetic (mostWave) says the thread's
  0.89 cells holds a pull to S 1.35 only, yet a whole film ran at 12.7 on
  the dish and 3.77 in substeps for weeks without a wave growing: κ is read
  off the blurred c̃, which damps the cell-to-cell waves that arithmetic
  counts. So a film keeps its whole pull up to FILM_S_MOST cells³ a step,
  and past it is slowed to that S (never below a thread's share): at 32
  filmrate read 3.86 → 10.70 (2.77, not climbing but past 2.4), at 16
  3.77 → 7.90 (2.10, the window's end 2.16), none capped, its control
  3.84 and capped as before. With 16: classicdish seed 1 holds 18 of 18
  drops, the web 2.36 levels, the ring 97.3%, 13 of 13 lines; substeps
  median 3, largest 15 (the bar 7 and 20). Past FILM_S_MOST (512² at
  sixty and up, a raised Oil Tension) a film's pull was still a shortcut
  for the step, not the liquid (PLAN 47p-7c-2w-d-3f-d).

  So a film is spread along its edge only (47p-7c-2w-d-3f-d), and keeps its
  whole pull at every S. Everything above about the width comes down to
  this: the spread is the implicit step's answer for waves along an edge
  (capSpreadFor's k runs along it), and the x-then-y Gaussian also reads
  across the edge, which on a wide body is the one σκ across its band it
  should be, and on a film is the film's other edge two or three cells
  away: its pull, its curvature the other way, read into this one's. So
  the film's kind (KIND_FILM) carries the angle of its edge's normal, and
  capSpread (its third field) walks from each film cell a cell at a time each way along the
  tangent, turning at every cell to that cell's own (FILM_WALK), as far as
  the edge is a film's, gathering by the Gaussian of the distance walked
  at the width the whole pull needs, the body's (A.a.w): along the edge as
  wide as a body's, across it nothing. No ceiling and no slowing: the pull
  is σκ whatever the grid and rate, and the step holds its waves because
  the spread is wide enough along the only direction they run. filmrate
  (512², sixty then thirty): 4.06 → 9.50 (2.34, the window's end 2.23),
  none capped; its control, a film laid as a thread at the thread's width,
  3.86 → 14.84 (3.84, two capped) as it read on #1549's main. substeps
  median 3, largest 13; filmhold 35 → 33 bodies; pinch 6/6.

  Once each law's spread was read whole (47p-7c-2w-d-3g), that read 2.61:
  the walk stopped at the first cell that was not a whole film's, and a
  wide body's spread took no film's, so a drop's one edge was cut wherever
  its cells changed kind, and the cells beside a cut were spread from one
  side only. The walk now runs on along its drop's open edge and through
  every film cell, and a wide body's spread takes the films' (FILM_WALK
  says how): filmrate 3.80 → 7.44 (1.96, the window's end 1.75), none
  capped; control 3.69 → 11.20 (3.04) (PLAN 47p-7c-2w-d-3f-d-2).

  One law to an edge, by a vote (PLAN 47p-7c-2w-d-3h, entry (g)). On
  1024² at sixty (S 241) Classic's fastest carry face climbed past 40
  cells a step on Dawn, capped, where 512² sits near two. Read cell by cell
  (kind, σκ and laid P round the fastest face) the cause at every layer
  was one law's cells inside another's edge: a few cells read thin (a
  body's tip, a dip, a drop under two gaps across) slowed to a thread's
  share, 0.0056 at 1024², beside cells of the same body pulling whole. A
  patch of a law spreads only among its own cells, so a small one is
  spread over itself alone and its P is the drive's noise (+130 to +450
  beside the body's −10), and where the law changes half way along one
  edge the faces there carry the jump. So past VOTE_S_LEAST the law is the
  edge's: capVote sums, round every cell, the edges' weight w within
  VOTE_REACH (a box, along x there and along y in capFace) and that of
  cells whose own read is thin, and capFace leaves the vote in its field's
  w for the next step (1.5 slowed, 1 whole, 1.25 with no edge near, where
  the cell's own read decides, as on a first step). An edge is slowed
  only where VOTE_SLOW of the weight round it is thin: a thread on its own
  (pinch's) with its beads is, and its beads stay slowed; a tip, a dip or
  a small drop beside a wide body is pulled whole with it and read as the
  body is (curvMid, on the body's law), its kind KIND_WIDE_THIN so the
  vote still counts it thin (a body's cell among threads, KIND_SLOW_BODY).
  A thread's own cells (narrower than the gap, tw.x not 0) vote too: kept
  slowed whatever the vote, a lone thread cell or two inside a wide edge
  was where filmrate's fastest face sat at thirty on 512² (σκ −150 beside
  the body's +80 to +120), 2.96 → 7.14 (2.42, past its 2.4); voted with
  the edge, the probe's peak at thirty fell from 7.1 to 3.5 and 1024²'s
  from 30 to 28. (When the vote ran at every S, threads voting whole failed
  substeps on 256²; under VOTE_S_LEAST they no longer vote.) A film keeps what capPull
  leaves it and its walk along its edge (the films' account above). And
  the vote runs only past VOTE_S_LEAST: under it the thread's share is a
  tenth or more, and there the vote cost classicdish (384², S 12.7) its
  held water (14 of 18 and 14 of 16 drops, main 18 and 16; the water a
  mottled web, spread 17.7 levels, main 2.3): a thin ring of oil round a
  held drop reads as a ribbon, and voted whole with its cell lets the
  drop go. Under it every cell's own read decides, to the bit.
  Measured on Dawn (software Vulkan, Classic, the fastest face a step):
  1024² 12 9.5 15 14 17 26 23 29 35, none capped (without the vote 12 23
  23 25 39 33 31 42 49, capped from the fifth); filmrate (512²) 3.08 →
  6.53, 2.12 times (without, on the same box, 3.60 → 8.38, 2.33). Tried: a majority in a 33-cell box,
  15 → 45 capped (the patches grew to the box's size); 85% there, 15 → 30.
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
  thinner liquid (396 at Thickness 0) or a lifted glass (its gap squared)
  grew its edges' waves every step (PLAN 53-16s). 48 has room for S 2951:
  1024² at the whole of Oil Tension with the glass lifted to three times its
  rest gap (2414), or Thickness 0 and the oil thinned to 8 mm²/s (2229).
  Splitting the step instead is two tension steps at half S for a width a
  fifth narrower, twice every pass here for what a few more cells do. One
  drop on the solver at S 1071 (512², the tension raised): with 16 cells its
  fastest face went from 2 to 266 cells a step in twelve steps, now it stays
  under 0.33. `npm run capbound` holds the bound.

  And how many widths it reads. A Gaussian cut at 2.5 widths ends on a step
  4% of its middle high, and a step's transform does not die away as the
  Gaussian's does: it lets a little of the short waves through, which λΔt,
  S·k³, multiplies. At S 1073 that alone is 5.8, over the step's 4 with a
  spread as wide as the bound asked; and well under it the leak still stood
  as teeth on a still drop's edge, waves eight cells long a quarter of a cell
  high that never went (0.25 cells at S 103, 768², and at S 241; none at S
  30). Read to three widths, where the step it ends on is 1% high, they are
  0.02 to 0.03. So past CAP_LONG_FROM cells (S 49, between 512² and 768² at
  sixty) it is read to three, 21 cells and not 18 at 1024²; under it 2.5, as
  it always was, to the bit.
*/
export const CAP_REACH = 48;
/** The width, in cells, past which the spread is read to three widths and not 2.5 (CAP_REACH's account). */
export const CAP_LONG_FROM = 4;
/** How far a spread of the width named `s` in the shader reads, in whole cells either way (CAP_REACH's account). */
const capReach = (s: string): string => `min(i32(ceil(select(2.5, 3.0, ${s} > ${CAP_LONG_FROM}) * ${s})), ${CAP_REACH})`;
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
 * λΔt = S·k³·cos⁴(k/2) for k up to π, S = MσΔt in cells³ (the pair's reduced
 * mobility), cos⁴(k/2) mixSmooth's own blur of the oil along the edge. Zero
 * where the blur alone holds them (a weak tension, or a slow pair).
 * Bisected, and the last two kept (S to 1%), so a step with the same tension works nothing out.
 */
export function capSpreadFor(S0: number): number {
  const S = S0 > 0 ? Math.exp(Math.round(Math.log(S0) * 100) / 100) : 0;
  if (S === spreadAsked[0]) return spreadIs[0];
  if (S === spreadAsked[1]) return spreadIs[1];
  let lo = 0, hi = CAP_REACH / 3;
  if (!(S > 0) || mostWave(S, 0) <= CAP_LIMIT) hi = 0;
  else for (let i = 0; i < 24; i++) { const w = (lo + hi) / 2; if (mostWave(S, w) > CAP_LIMIT) lo = w; else hi = w; }
  spreadAsked[spreadNext] = S;
  spreadIs[spreadNext] = hi;
  spreadNext = 1 - spreadNext;
  return hi;
}

/*
  Which waist Film Hold takes back (PLAN 53-16a; `npm run oilspeckle`).

  Two drops a few cells apart are blurred into each other, and the blur reads
  a waist between them: a concave edge, up to one over a cell, that no liquid
  has and that pulls the drops shut. Film Hold takes that pull back. It did so
  on every cell filmSqueeze calls a film, whose four lines (two axes, two
  diagonals) ask only for oil on both sides within FILM_REACH, and the wall
  of any round pocket of water passes that: a line along the wall meets the
  same wall again both ways, for every pocket under some 36 cells across the
  radius at 512². There the concave curvature is the liquid's own, and it is
  what draws a finger of water back out of the oil. With the whole of it
  taken away and the pull between the fingers left, the wall frayed: every
  ring in Splodascope at 512², from the first second, clean in 256²'s fewer
  cells. The push (mixFilm) looks down the edge's own normal and never took
  part: at 25 steps the rings are smooth with it alone and ragged with the
  take-back alone.

  So the take-back asks what the blur asks: is there other oil straight
  across the water, within the cells the blur and the curvature's stencil
  read (two of the blur, one of the gradient, one of its divergence)? Whole
  to three cells, nothing at five.

  And only of a water that goes on along the edge: a drop of water a few
  cells across, shut in oil, has oil straight across it too, its own far
  wall, and its concave pull is all that keeps it round. Oil within
  FILM_REACH both ways along the tangent as well as across is such a drop
  (filmFaces' last line), and no film.

  The film's law asks the same (capCurve's film). It was read off
  filmSqueeze too, so patches of a pocket's wall a few cells long took the
  films' spread, which walks only along film cells: a patch shorter than the
  spread is averaged over itself alone, the pull that step can hold is a
  tenth of what 512² lays, and its wave grew into specks of water in the oil
  beside it. The crowd's specks of water and of oil after 25 steps, at
  sixty steps a second and at thirty (`npm run oilspeckle`'s lines 3 and
  5), with the pour's fault (mixPour) and the take-back's already mended:
  8 and 21 with the law read off filmSqueeze, 6 and 12 with the oil across
  alone, 1 and 1 with the drop let out as well, and 1 and 0 with no film's
  law at all (which Classic's held drops need, the films' account above).

  What was tried after that, and is not kept. The oil across lets go of more
  than pockets and shut drops. On Classic's plate at 512², fifteen steps
  into `npm run filmrate`, filmSqueeze marks 7152 cells, 5606 of them in a
  film in open water and 1546 in a shut pocket; 1415 are still films, with
  a twentieth of the take-back's weight. Down the middle of a film the
  blurred oil's gradient points along the film, toward its neck, so the
  walk down it meets only water and the middle row is no film; and water
  wider than five cells between two drops is none at all. So a second test
  asked for the film itself, in filmSqueeze's place for the law, the spread
  and the take-back alike: water whose two walls face each other (the
  gradients at the first oil each way along a line, their dot under −0.25)
  and that goes on between them for twelve cells. It kept four in five of
  the cells of a film in open water (4571 of 5606) and one in seventeen of
  a shut pocket's (93 of 1546), and cleared Splodascope as this does. But
  `npm run filmwait`'s large pair joined at 22.9 s, where the check allows
  22 (main 18.4, this 16.8). The walls at a film's two mouths turn away
  from each other, so 4 of that film's 48 cells were no film in the first
  second, and the drain's clock, which rides the slow flow along the film,
  lagged from there. Letting two walls that both bend as a drop's does
  stand 60° apart brought those cells back (80 of 80 over both pairs), and
  the pair was still apart at 23.2 s, with `npm run filmhold` at 27 of 35
  drops, under its 28 (main 33, this and the walls' test 29 on Metal).

  How far those checks swing, read on the way, so the next change is not
  weighed on one reading. `npm run filmrate` kicks once, and a kick moved
  by a part in a hundred thousand moves its ratio by 0.4: over five such
  kicks on Metal main read 2.32 to 2.70 (mean 2.56, four of the five over
  its 2.4) and the walls' test 2.45 to 2.96, and this read 2.28, 2.90 and
  3.18 over three. Its 3.18 was taken for this fix's fault, and is what
  started the second test. `npm run filmwait`'s large pair joins on main at
  18.4 s as laid, at 19.7 s with the drops 1% larger, at 21.3 s laid half a
  cell down and near 22.1 s half a cell across (this at 16.8, 17.6, 16.8
  and 17.6 s). `npm run filmhold` moves less with where its crowd is laid:
  at three half-cell places main holds 33, 33 and 33 of 35, and this 29,
  31 and 29.
*/
export const FILM_FACES = [3, 5];
/** The least |∇c̃| capCurve reads an edge at (a cell's blur changing by under 0.4% a cell has no edge to pull). */
const EDGE_LEAST = '0.004';
// capCurve's σκ where there was no edge, kept for the next step to see (anything past NO_EDGE_BELOW).
const NO_EDGE = '1e30';
const NO_EDGE_BELOW = '1e29';
// How far the pull leans each step toward the spread's own G·σκ (the step above): what keeps the edge's cell-to-cell κ out.
export const CAP_LEAK = 0.1;
// capCurve's kinds of cell on the faces: a wide body's, a thread's or its beads' (slowed), no edge at all; a film's is KIND_FILM.
const KIND_WIDE = '1.0';
const KIND_SLOW = '0.75';
const KIND_NONE = '0.875';
/*
  A water film's kind (the films' account above CAP_REACH, 47p-7c-2w-d-3f-d): KIND_FILM plus the angle, 0 to π, of
  its edge's normal, so the spread can walk along the edge from any film cell (filmWalk) without reading c̃ again.
*/
const KIND_FILM = '2.0';
// A cell whose own read is a body's, on an edge last step's vote slowed (VOTE_SLOW), and one whose own read is a
// bead's, a ribbon's or a tip's on an edge the vote pulls whole: each of its law (ofLaw), its own read told apart.
const KIND_SLOW_BODY = '0.745';
const KIND_WIDE_THIN = '0.995';
/**
 * How far round a cell the vote reads the edges' own kinds, each way (a box), as a share of the grid: a 32nd, 32
 * cells at 1024² and 8 at 256², about three of the dish's gaps on every grid (PLAN 47p-7c-2w-d-3h, entry (g)).
 */
export const VOTE_REACH = 1 / 32;
const VOTE_CELLS = `max(2, i32(round(S.n * ${VOTE_REACH.toFixed(6)})))`;
/** The share of the edges' weight round a cell, of cells whose own read is thin, past which its law is slowed. */
export const VOTE_SLOW = 0.85;
/** The least capFaces' S (cells³ a step, A.b.z) the vote runs at: under it each cell's own read decides (the vote's account). */
export const VOTE_S_LEAST = 16;
// A cell whose pull the faces lay (capCurve's kinds over 0.7).
const ON_FACES = /* wgsl */ `
fn onFaces(kind: f32) -> bool { return kind >= 0.7; }
// Whether a cell of kind c is a source of the law's spread: a wide body's (KIND_WIDE), or a thread's and its
// beads', slowed (KIND_SLOW). A film (KIND_FILM + its edge's angle) is a source of the wide law too, and walks
// its own edge (capSpread's third field). A cell with no edge of its own (KIND_NONE) takes both laws and gives neither.
fn ofLaw(c: f32, law: f32) -> bool { return onFaces(c) && abs(c - law) < 0.01; }
fn isFilm(kind: f32) -> bool { return kind >= ${KIND_FILM} - 0.5; }
// A cell on a body's edge at the body's width: a wide body's or a film's (the films' walk, FILM_WALK).
fn onBody(kind: f32) -> bool { return isFilm(kind) || ofLaw(kind, ${KIND_WIDE}); }
// The film's edge's tangent at a film cell, from the angle its kind carries.
fn filmTangent(kind: f32) -> vec2f { let a = kind - ${KIND_FILM}; return vec2f(-sin(a), cos(a)); }
`;

/*
  A film's spread, along its edge only (filmWalk; the films' account above CAP_REACH, 47p-7c-2w-d-3f-d): from p
  a cell at a time each way along the tangent, turned at every cell to that cell's own tangent (so the walk
  bends with a drop's edge), as far as the edge stays a body's, out to where every spread ends (capReach). Each place is read between
  its four cells, a body's edge's only (onBody), by the Gaussian of the distance walked: the edge's waves are
  what the spread is for (capSpreadFor's k is along the edge), and the film's other edge, two or three cells
  across, is never read.

  The walk goes on where the film ends and the same drop's edge opens onto wide water (a wide body's cell,
  KIND_WIDE, which carries no angle: the walk keeps its last direction there), and every film cell walks,
  whether its own pull is whole or a thread's (capCurve's kind). Until PLAN 47p-7c-2w-d-3f-d-2 the walk
  stopped at the first cell that was not a whole film's, and a wide body's spread took no film's pull, so
  one drop's edge was cut into pieces wherever its cells changed kind, and the cells beside each cut were
  spread from one side only: a Gaussian cut in half, too narrow for the whole pull (the account above
  CAP_REACH says what a too-narrow spread does to the short waves). On Classic at 512² those cuts were where
  the fastest faces sat when the step rate halved: a lone thread's cell inside a patch of film (its oil, read
  along that cell's own normal, a bead), and a film running into its drop's open edge. One edge is one
  liquid surface whatever its cells read as, and its relaxation runs along all of it (filmrate 2.61 → 1.96).
*/
const FILM_WALK = /* wgsl */ `
fn filmRead(q: vec2f, n: f32) -> vec3f {
  let c0 = vec2i(floor(q));
  let f = q - floor(q);
  var t = vec3f(0.0);
  for (var j = 0; j < 4; j++) {
    let o = vec2i(j & 1, j >> 1);
    let c = textureLoad(curve, clampP(c0 + o, n), 0);
    let b = select(1.0 - f, f, vec2<bool>(o.x == 1, o.y == 1));
    if (onBody(c.w)) { t += b.x * b.y * c.xyz; }
  }
  return t;
}
fn filmWalk(p: vec2i, here: vec4f, s: f32, n: f32) -> vec3f {
  let reach = ${capReach('s')};
  var t = here.xyz;
  for (var side = -1.0; side <= 1.0; side += 2.0) {
    var q = vec2f(p);
    var dir = side * filmTangent(here.w);
    for (var i = 1; i <= reach; i++) {
      q += dir;
      let c = textureLoad(curve, clampP(vec2i(round(q)), n), 0);
      if (!onBody(c.w)) { break; }
      t += exp(-0.5 * f32(i * i) / (s * s)) * filmRead(q, n);
      if (isFilm(c.w)) { let tn = filmTangent(c.w); dir = select(-tn, tn, dot(tn, dir) >= 0.0); }
    }
  }
  return t;
}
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
    Each cell's σκ (capPull of the edge's curvature at its middle, a thread's
    and its beads' slowed) and its weight w = |∇c̃|², as (w·X, w·σκ, w, kind)
    with X = 2σκ − σκ' − P' (the step above), and σκ into its own field for
    the next step. The kind: KIND_WIDE, KIND_SLOW, KIND_NONE, or KIND_FILM plus
    its edge's angle for a film whose pull is whole; ½ for a pull
    the cells lay (none on the open gap), −1 past the rim.
    A.a = (σ, the cap, σ times Film Hold for the waist, the spread's width);
    A.b = (1 with last step's history, the slowed pull's spread, S for the vote).

    The waist's pull taken back (PLAN 38e-2), here since the pull is: the
    blur reads two drops a film apart as one body with a waist, whose
    curvature is up to about one over a cell, and Film Hold's push (mixFilm)
    is 0.55 at the two or three cells a film is drawn as. That pull is the
    blur's artefact, not a force a real film feels: a held film's faces are
    each its own drop's surface, flat or bowed into the bigger drop by the
    smaller's 1/R, never a neck as tight as the blur's. So in a film
    (filmFaces' cells since PLAN 53-16a: water with other oil straight
    across it within FILM_FACES and open along its edge. Until then every
    cell of FILM_WGSL's filmSqueeze, oil past 0.55 on both sides along one
    of four lines within FILM_REACH, which are still the cells whose water
    the hold charges for in mixMu) the concave part of κ is taken back by
    Film Hold's share, and the push answers the drops' own Laplace pressure,
    as a real disjoining pressure does. A lone round drop is convex everywhere
    and reads no film, so it is untouched to the bit (\`npm run filmhold\`).

    A film's cells are its water's only (c < ½), as mixMu's charge for
    them is (PLAN 58-3a). filmSqueeze alone reads oil past 0.55 both ways
    along a line, and the oil's own side of any edge sees its own oil both
    ways along the tangent: on a lone drop of twenty cells' radius the
    tangent rises only 0.8 of a cell in FILM_REACH. So every lone drop's
    inner edge was taken for a film, read by a thread's law (its own cell's
    κ, not curvMid's) and gathered by the films' walk, while its outer edge
    was read as the body's. Its concave share was nought there, which is
    why the plate never showed it; but one edge read by two laws is not one
    pull, and on the 25 mm dish, where the oil is 512 times as mobile against
    its cells, a resting drop ran away under it (45.6 mm/s at its sixth step
    with the dish's 2/h mended, against 0.04 with this too).
  */
  capCurve: `${HEAD}${CAPILLARY}${THREAD}${RIM_SIDE}${FILM_WGSL}${FILM_DRAIN_READ_WGSL}${MID_WGSL}
@group(0) @binding(2) var soft: texture_2d<f32>;
@group(0) @binding(3) var sq: texture_2d<f32>;
@group(0) @binding(4) var mix: texture_2d<f32>;
@group(0) @binding(5) var prevK: texture_2d<f32>;
@group(0) @binding(6) var prevF: texture_2d<f32>;
@group(0) @binding(7) var drainT: texture_2d<f32>;
@group(0) @binding(8) var dst: texture_storage_2d<rgba32float, write>;
@group(0) @binding(9) var dstK: texture_storage_2d<r32float, write>;
fn cc(p: vec2i, n: f32) -> f32 { return textureLoad(mix, clampP(p, n), 0).r; }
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
// How much of a film's waist is the blur's here (0 to 1): the oil facing this cell's own across the water, straight
// down the edge's normal, near enough for the blur to have mixed the two edges (FILM_FACES, above).
fn filmFaces(p: vec2i, g: vec2f, gl: f32, n: f32) -> f32 {
  var m = 0.0;
  for (var k = 1; k <= ${FILM_REACH}; k++) {
    let q = vec2i(round(vec2f(p) - g / gl * f32(k)));
    m = max(m, smoothstep(0.55, 0.9, cc(q, n)) * smoothstep(${FILM_FACES[1].toFixed(1)}, ${FILM_FACES[0].toFixed(1)}, f32(k)));
  }
  // Shut in along the edge both ways too: a small drop of water's own far wall, not another's.
  let t = vec2f(-g.y, g.x) / gl;
  var up = false;
  var down = false;
  for (var k = 1; k <= ${FILM_REACH} && m > 0.0; k++) {
    up = up || cc(vec2i(round(vec2f(p) + t * f32(k))), n) > 0.55;
    down = down || cc(vec2i(round(vec2f(p) - t * f32(k))), n) > 0.55;
  }
  return select(m, 0.0, up && down);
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
  // A wide body's curvature read at its edge's middle (c̃ ½) along the normal from here (curvMid; the step,
  // above CAP_REACH, says why); a thread's and its beads' carried there, κ/(1 − κd), as before 47z-2d.
  // A film is read and laid as a thread is (PLAN 19ak-31; the step's account above CAP_REACH says why).
  let d = clamp((0.5 - cs(p, n)) / gl, -3.0, 3.0);
  let drainF = select(1.0, capFilmDrain(p, g, gl, n), A.a.z > 0.0);
  // A film is water (c < ½): the oil's own side of an edge is its body's (above, PLAN 58-3a).
  // And water with other oil straight across it and open along its edge: not a round pocket's own wall, nor a
  // small shut drop's (filmFaces, FILM_FACES, PLAN 53-16a).
  let faces = select(0.0, filmFaces(p, g, gl, n), A.a.z > 0.0 && drainF > 0.0 && cc(p, n) < 0.5);
  let film = faces > 0.01;
  let wide = tw.x == 0.0 && tw.y > 0.5 && !film;
  // The edge's law (the vote's account above CAP_REACH): last step's vote round here (capFace's .w: 1.5 slowed,
  // 1 whole, 1.25 no edge near), past VOTE_S_LEAST, a thread's own cell's too; a film as capPull leaves it, and
  // with no vote the cell's own read. A cell of a whole edge is read as the body's (curvMid, no 2/w − 2/h).
  let vote = select(1.25, textureLoad(prevF, p, 0).w, A.b.x > 0.5 && A.b.z > ${VOTE_S_LEAST.toFixed(1)});
  let slowed = select(select(!wide, false, vote < 1.1), true, vote > 1.4);
  let whole = !film && !slowed;
  let k0 = select(kappa / clamp(1.0 - kappa * d, 0.5, 2.0), curvMid(vec2f(p) + g / gl * d, n), whole);
  // σ(κ + 2/w − 2/h), a thread's and its beads' slowed by THREAD_PULL (capPull) and, since 38e-2c, here too.
  // (capPull slows what its tw reads as a thread or a bead, tw.y < ½: so a slowed edge's cell is passed as one.)
  var k = capPull(select(select(vec2f(tw.x, 0.0), vec2f(0.0, 1.0), whole), tw, film), k0);
  if (film) { k -= A.a.z * drainF * faces * min(kappa, 0.0); }
  // The dome's part of the meniscus across the gap, at the edge's middle (domeCurve; 0 on flat glasses).
  k += A.a.x * domeCurve(vec2f(p) + g / gl * d, n);
  // A film keeps the pull capPull left it (whole unless its oil reads as a thread's), spread along its edge
  // with every other film cell's and its drop's open edge's (FILM_WALK; the films' account above CAP_REACH).
  let edgeAngle = atan2(g.y, g.x) + select(0.0, 3.14159265, g.y < 0.0);
  k = select(0.0, k, abs(k) < 1e30);
  // The step (above CAP_REACH): what the spread is laid on is 2σκ − σκ' − P', last step's σκ and pull at
  // this cell; with no history (A.b.x 0) σκ' is this step's and P' nothing, and with no edge here last step
  // σκ' is this step's and P' what the spread laid here from the edges near it.
  let was = textureLoad(prevK, p, 0).r;
  let kPrev = select(k, was, A.b.x > 0.5 && was < ${NO_EDGE_BELOW});
  let pPrev = select(0.0, textureLoad(prevF, p, 0).x, A.b.x > 0.5);
  let x = 2.0 * k - kPrev - pPrev;
  let w = gl * gl;
  let kind = select(select(select(${KIND_SLOW}, ${KIND_SLOW_BODY}, wide), select(${KIND_WIDE_THIN}, ${KIND_WIDE}, wide), whole), ${KIND_FILM} + edgeAngle, film);
  textureStore(dst, p, vec4f(w * x, w * k, w, kind));
  textureStore(dstK, p, vec4f(k));
}`,
  // The vote's sums along x (capFace takes them along y): the edges' weight w within VOTE_REACH, and that of cells
  // whose own read is thin (a thread's, a bead's, a ribbon's, a tip's), whatever law they were laid on.
  capVote: `${HEAD}${ON_FACES}
@group(0) @binding(2) var curve: texture_2d<f32>;
@group(0) @binding(3) var dst: texture_storage_2d<rgba32float, write>;
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (!inGrid(id)) { return; }
  let p = vec2i(id.xy);
  var v = vec2f(0.0);
  let r = ${VOTE_CELLS};
  for (var i = -r; i <= r; i++) {
    let c = textureLoad(curve, clampP(p + vec2i(i, 0), S.n), 0);
    if (!onFaces(c.w)) { continue; }
    let thin = abs(c.w - ${KIND_SLOW}) < 0.002 || abs(c.w - ${KIND_WIDE_THIN}) < 0.002;
    v += vec2f(select(0.0, c.z, thin), c.z);
  }
  textureStore(dst, p, vec4f(v, 0.0, 0.0));
}`,
  /*
    The spread along x (capFace takes it along y): a Gaussian of each law's
    own width, A.a.w for a wide body's pull (capSpreadFor) and A.b.y for a
    thread's and its beads', out to CAP_REACH, of w·X, w·σκ and w, each
    law's among its own cells only (ofLaw; a film's among the wide law's,
    onBody) and into its own field, at every cell whatever that cell's own
    kind. The third field is a film cell's walk along its edge (FILM_WALK,
    the films' account above CAP_REACH), which capFace takes as it is, and
    nothing elsewhere. A wide body's cell beside a film reads the film's
    pull, as the film's walk reads the wide cells it runs into: one edge,
    one spread (PLAN 47p-7c-2w-d-3f-d-2). A cell with no edge of its own
    reads the films through the wide law, at the same width as before.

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
  capSpread: `${HEAD}${ON_FACES}
@group(0) @binding(2) var curve: texture_2d<f32>;
@group(0) @binding(3) var dstWide: texture_storage_2d<rgba32float, write>;
@group(0) @binding(4) var dstSlow: texture_storage_2d<rgba32float, write>;
@group(0) @binding(5) var dstFilm: texture_storage_2d<rgba32float, write>;
${FILM_WALK}
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (!inGrid(id)) { return; }
  let p = vec2i(id.xy);
  let here = textureLoad(curve, p, 0);
  let sw = max(A.a.w, 0.05);
  let ss = max(A.b.y, 0.05);
  let rw = ${capReach('sw')};
  let rs = ${capReach('ss')};
  let reach = max(rw, rs);
  var tw = vec3f(0.0);
  var ts = vec3f(0.0);
  var tf = vec3f(0.0);
  for (var i = -reach; i <= reach; i++) {
    let c = textureLoad(curve, clampP(p + vec2i(i, 0), S.n), 0);
    let ii = f32(i * i);
    if (abs(i) <= rw && onBody(c.w)) { tw += exp(-0.5 * ii / (sw * sw)) * c.xyz; }
    if (abs(i) <= rs && ofLaw(c.w, ${KIND_SLOW})) { ts += exp(-0.5 * ii / (ss * ss)) * c.xyz; }
  }
  if (isFilm(here.w)) { tf = filmWalk(p, here, sw, S.n); }
  textureStore(dstWide, p, vec4f(tw, here.w));
  textureStore(dstSlow, p, vec4f(ts, here.w));
  textureStore(dstFilm, p, vec4f(tf, here.w));
}`,
  capFace: `${HEAD}${CAPILLARY}${RIM_HELD}${ON_FACES}
@group(0) @binding(2) var curve: texture_2d<f32>;
@group(0) @binding(3) var slowX: texture_2d<f32>;
@group(0) @binding(4) var filmX: texture_2d<f32>;
@group(0) @binding(5) var soft: texture_2d<f32>;
@group(0) @binding(6) var rimPhi: texture_2d<f32>;
@group(0) @binding(7) var prevF: texture_2d<f32>;
@group(0) @binding(8) var voteX: texture_2d<f32>;
@group(0) @binding(9) var dst: texture_storage_2d<rgba32float, write>;
// One law's sums along x (capSpread), taken along y at width s: every cell's, whatever its own kind (here's
// is kind, which only the capwave check's control reads, to put back the cut the account above capSpread tells).
fn alongY(t: texture_2d<f32>, p: vec2i, s: f32, n: f32, kind: f32) -> vec3f {
  let reach = ${capReach('s')};
  var sum = vec3f(0.0);
  for (var j = -reach; j <= reach; j++) {
    let c = textureLoad(t, clampP(p + vec2i(0, j), n), 0);
    sum += exp(-0.5 * f32(j * j) / (s * s)) * c.xyz;
  }
  return sum;
}
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (!inGrid(id)) { return; }
  let p = vec2i(id.xy);
  let n = S.n;
  let here = textureLoad(curve, p, 0);
  if (here.w <= 0.0) { textureStore(dst, p, vec4f(0.0)); return; }
  let held = rimHeld(p, n);
  let soft0 = textureLoad(soft, clampP(p, n), 0).r;
  if (!onFaces(here.w)) { textureStore(dst, p, vec4f(0.0, soft0, held, 1.0)); return; }
  // A wide body's cell takes its law's spread (films' among it), a thread's its own, a film's its walk along
  // its edge as it is (capSpread's third field), and a cell with no edge of its own both laws.
  let slow = abs(here.w - ${KIND_SLOW}) < 0.01;
  let none = abs(here.w - ${KIND_NONE}) < 0.01;
  var t = textureLoad(filmX, p, 0).xyz;
  if (!isFilm(here.w)) {
    t = vec3f(0.0);
    if (!slow) { t += alongY(curve, p, max(A.a.w, 0.05), n, here.w); }
    if (slow || none) { t += alongY(slowX, p, max(A.b.y, 0.05), n, here.w); }
  }
  // P = P' + G[w(2σκ − σκ' − P')]/G[w], leaning by CAP_LEAK toward G[wσκ]/G[w] (the step, above CAP_REACH).
  // Out of every edge's reach, nothing: no face there has a jump in c̃ to carry it.
  let pPrev = select(0.0, textureLoad(prevF, p, 0).x, A.b.x > 0.5);
  var k = select(0.0, (1.0 - ${CAP_LEAK}) * (pPrev + t.x / t.z) + ${CAP_LEAK} * t.y / t.z, t.z > 1e-12);
  k = select(0.0, k, abs(k) < 1e30);
  // The vote for next step's capCurve: slowed (1.5) where VOTE_SLOW of the edges' weight round here is thin reads.
  var v = vec2f(0.0);
  let r = ${VOTE_CELLS};
  for (var j = -r; j <= r; j++) { v += textureLoad(voteX, clampP(p + vec2i(0, j), n), 0).xy; }
  let vote = select(1.25, select(1.0, 1.5, v.x > ${VOTE_SLOW} * v.y), v.y > 1e-12);
  textureStore(dst, p, vec4f(k, soft0, held, vote));
}`,
};

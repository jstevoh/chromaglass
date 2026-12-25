/**
 * The gear drop's coil field (PLAN 53-22b; the spec is 53-22a's log entry,
 * docs/plan/log/2026-12/17-53-22a-geardrop-spec.md).
 *
 * What was asked: a ferrofluid drop that grows teeth and turns them, as in
 * Yu and Christov, "Tuning a magnetic field to generate spinning ferrofluid
 * droplets with controllable speed via nonlinear periodic interfacial waves",
 * Phys. Rev. E 103, 013103 (2021). The plan's first row for it said "a
 * rotating field", which 53-22a showed is wrong: a uniform field turning in
 * the plane only stretches the drop into an ellipse (mode 2) and carries the
 * ellipse round. The teeth come from a field that does not turn at all.
 *
 * The real apparatus. A drop between two plates, a long straight wire
 * through its middle normal to the glass, and a pair of coils wound against
 * each other (anti-Helmholtz) above and below. In the plane of the plate:
 *
 *   H = I/(2πr) e_θ + (H0/L) r e_r,      M = χ H,
 *
 * the wire's field going round and falling off as 1/r, the coils' pointing
 * outward and growing with r. Nothing in it depends on time. The liquid
 * feels two things. In its bulk the Kelvin force, the gradient of
 * Ψ = μ0 χ |H|²/2: a magnetisable liquid is drawn to where the field is
 * stronger, outward by the coils and inward by the wire. At its edge the
 * magnetisation ends, and the step in it pulls the edge outward along its
 * normal by (μ0/2)(M·n)². Against the edge's tension τ these are two
 * numbers, the magnetic Bond numbers of their Eq. 9:
 *
 *   N_Br = μ0 χ H0² L / (2τ)        the coils',
 *   N_Ba = μ0 χ I² / (8π² τ L)      the wire's.
 *
 * The coils' pull grows with r, so a bump on the edge that reaches further
 * out is pulled harder than tension pulls it back: teeth, most of them where
 * the growth is fastest, k = √((1 − 2N_Ba/R + 2(1+χ)N_Br R³)/3) for a drop
 * of radius R in units of L (7 at N_Br 37, 4 at 12.25). And the edge's pull
 * goes as (M·n)², which on a tilted edge has a cross term 2χ H_r H_θ times
 * the tilt: a tooth's two flanks, tilted opposite ways, are pulled unequally,
 * and the whole pattern travels round the drop at 2χ √(N_Ba N_Br) k/R², the
 * way the wire's field points. No wire, no turning; the current reversed,
 * the turning reversed. That is the whole effect and it is all that is
 * built: nothing here draws a tooth or sets an angle.
 *
 * In the solver's units. A liquid that cannot be squeezed answers a body
 * force −c ∇Ψ exactly as it answers a force Ψ ∇c written on its edge: the
 * two differ by the gradient of cΨ, which the pressure solve removes. So
 * the whole field can be written at the edge, as the jump in pressure across
 * it (their Eq. 6). With lengths in L and pressures in τ/L that jump is
 *
 *   κ − [ N_Br r² + N_Ba/r² + χ (√N_Br r (e_r·n) + √N_Ba (e_θ·n)/r)² ],
 *
 * κ the edge's curvature. The kernel is handed the two square roots (the
 * wire's signed, for the way the current runs), χ and L, and makes one
 * vector h from them whose square is the bracket's first two terms and whose
 * part along the edge's normal, squared, times χ, is its third (gearPull in
 * wgsl/fluid/shared.ts).
 *
 * Where it goes: into the thin gap's own tension force (phaseCapillary in
 * wgsl/fluid/phaseForces.ts), beside κ and times the same pull, so N_Br and
 * N_Ba are true ratios to the tension this plate's ferrofluid has, at any
 * grid, gap and plate width. Yu and Christov's drop is a Hele-Shaw one: its
 * flow is Darcy's, the velocity proportional to the pressure's slope, and
 * both the count of teeth and their turning are results of that law. The
 * solver has that flow already, the thin gap (PLAN §18a, wgsl/thinGap.ts),
 * so the field brings it on by itself (gearAsked, read by thinGapOn in
 * fluid.ts and by the lab's opening): a plate that asks for the coils is a
 * plate between two sheets of glass, whatever its Thin Gap says. The first
 * build (the 12-25 log entry "53-22b-geardrop-measured") wrote the field
 * into the plain plate's Cahn–Hilliard potential instead and read 4 of 6 on
 * `npm run geardrop`: that plate's flow has inertia, the weak arm stayed
 * round, and the turning missed its ratios (no wire 0.30 of the forward
 * rate where under 0.15 is asked, the wire reversed −0.65 where −0.75 to
 * −1.33 is).
 *
 * Three things the thin gap needed before the check read 6 of 6, each
 * measured and each written where it lives:
 *
 *  - The edge is read as a line, not as a soft shoulder (gearEdge in
 *    wgsl/fluid/phaseForces.ts): the theory's tension and pull meet on one
 *    contour, and laid across twenty cells of shoulder they led four teeth
 *    where seven are due.
 *  - The round drop's own pressure is taken out (gearPull's `round`). On a
 *    circle of radius L the bracket is N_Br(1+χ) + N_Ba, 75 at the check's
 *    strong arm, beside a κ of 1 and beside the few units by which a tooth's
 *    tip differs from its root, which do all the work. A constant along the
 *    edge moves nothing, but phaseCapillary caps the force a cell may be
 *    given, and with the constant left in, the cap cut every cell of the
 *    edge to one size, tips and roots alike: no teeth at any N_Br.
 *  - The share's grid filter under the thin gap is of sixth order
 *    (phaseGrid in wgsl/fluid/phase.ts): the fourth-order one took enough
 *    of a six-tooth ripple each step to hand the lead to five.
 *
 * Never into the separation's potential. The Bond numbers here are tens,
 * and constant-mobility Cahn–Hilliard given the field as a diffusion
 * potential would answer by raising the "empty" plate round the drop to
 * about a quarter full, a grey vapour no real ferrofluid makes: it is
 * carried, it does not dissolve toward a field. The same reason the hand's
 * push went to the flow in PLAN §9i.
 *
 * What is chosen and not measured from an apparatus: L, the length the two
 * numbers are counted in, is 0.08 of the plate (the check lays its drop's
 * edge there, so its drop is R = 1); and the wire has a thickness, a quarter
 * of L, inside which its field falls linearly to nothing at the axis as it
 * does inside any real conductor carrying a uniform current, where the 1/r
 * of a line would be infinite. The axis is the plate's middle.
 */
import type { GpuStepParams } from '../solverTypes';

/** L, the length the coil field's two Bond numbers are counted in, in plate widths. */
export const GEAR_LENGTH = 0.08;
/** The most each dial reaches: N_Br 150 would ask 14 teeth of a drop of radius L, past what 15 cells of edge can carry. */
export const GEAR_BR_MOST = 150;
export const GEAR_BA_MOST = 40;
export const GEAR_CHI_MOST = 4;
// Half the width, in cells, of the edge the gear field's forces are written on,
// and the least slope of the ferrofluid's share (a cell) read as an edge.
export const GEAR_EDGE_CELLS = 2;
export const GEAR_EDGE_SLOPE = 0.01;
// Newton steps the edge read takes to the half-share contour (gearEdge, and why two).
export const GEAR_EDGE_NEWTON = 2;
/*
  When the edge read's kernel is built (fluid.ts, prepare's list). gearEdge is
  dispatched only while a coil field is asked for (gearAsked), and no look
  opens with one: both of its dials rest at 0 and no preset sets them. Waited
  for at the open it would hold every thin-gap ferrofluid look's first frame
  for a kernel none of them runs, which `npm run startup` fails as waited for
  by a look and asked for by none. So like phaseCarry it is built behind the
  show, and is there by the time a hand reaches the dials; a dial reached
  sooner than that compiles it on the spot (core.ts, pipeline).
*/

const fin = (x: number | undefined, most: number, least = 0) => {
  const v = typeof x === 'number' && Number.isFinite(x) ? x : 0;
  return Math.max(least, Math.min(most, v));
};

/**
 * The plate's two dials as the two Bond numbers (Gear Teeth and Gear Turn,
 * `gearCoils` and `gearWire` in the settings). Each dial is a current, which
 * is what a hand at the bench turns: the coils' from nothing to their most,
 * the wire's from its most one way through nothing to its most the other.
 * A field goes as its current and a Bond number as the field squared, so the
 * numbers go as the dials squared, and that is also the travel a dial wants:
 * the low third is the four-tooth gear and its slow turn (coils 0.29 is
 * N_Br 12.25), half way is the paper's seven teeth (37.5), and the top is
 * past what the grid's edge can carry cleanly (GEAR_BR_MOST), where a look
 * may still go. The wire at 0.16 with the coils at a half is the paper's
 * own pair (N_Ba 1), which `npm run geardrop` measures.
 */
export function gearDials(coils: number | undefined, wire: number | undefined): { gearBr: number; gearBa: number } {
  const c = fin(coils, 1);
  const w = fin(wire, 1, -1);
  return { gearBr: GEAR_BR_MOST * c * c, gearBa: GEAR_BA_MOST * w * Math.abs(w) };
}

/**
 * Whether a step's settings ask for the coil field at all (the coils' or the
 * wire's). The solver reads it to run the plate as a thin gap and to draw
 * the edge (fluid.ts); the lab reads it to build the thin gap's kernels
 * before the first step.
 */
export function gearAsked(p: Partial<GpuStepParams>): boolean {
  return fin(p.gearBr, GEAR_BR_MOST) > 1e-6 || Math.abs(fin(p.gearBa, GEAR_BA_MOST, -GEAR_BA_MOST)) > 1e-6;
}

/**
 * Writes the coil field into the Sim buffer's four floats from `at` (S.gear:
 * √N_Br, ±√|N_Ba|, χ, L) and says whether it is on. Off writes zeros, and a
 * kernel reads L > 0 as "on", so a plate without the field pays one compare.
 * On needs a plate with ferrofluid and a field: the coils' or the wire's.
 */
export function writeGearField(f: Float32Array, at: number, phaseLive: boolean, p: GpuStepParams): boolean {
  const br = fin(p.gearBr, GEAR_BR_MOST);
  const ba = fin(p.gearBa, GEAR_BA_MOST, -GEAR_BA_MOST);
  const on = phaseLive && gearAsked(p);
  f[at] = on ? Math.sqrt(br) : 0;
  f[at + 1] = on ? Math.sign(ba) * Math.sqrt(Math.abs(ba)) : 0;
  f[at + 2] = on ? fin(p.gearChi ?? 1, GEAR_CHI_MOST) : 0;
  f[at + 3] = on ? GEAR_LENGTH : 0;
  return on;
}

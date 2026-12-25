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
 * In the solver's units. With lengths in L and pressures in τ/L,
 *
 *   Ψ L/τ = N_Br r² + N_Ba / r²,
 *   (μ0/2)(M·n)² L/τ = χ (√N_Br r (e_r·n) + √N_Ba (e_θ·n)/r)²,
 *
 * so the kernel is handed the two square roots (the wire's signed, for the
 * way the current runs), χ and L, and makes one vector h from them whose
 * square is Ψ and whose part along the edge's normal, squared, times χ, is
 * the edge's pull (gearMu in wgsl/fluid/shared.ts). The ferrofluid's own
 * tension is the Cahn–Hilliard edge's, √(2W)/6 a cell (the energy of a
 * W c²(1−c)² + |∇c|²/2 profile across the edge), so both are multiplied by
 * that over L in cells and go into μ beside the double well and the
 * Laplacian whose flow is that tension: N_Br and N_Ba are then true ratios
 * to the tension the plate has, at any grid and any Phase Edge.
 *
 * Into the flow's μ only (phaseMu's .r), never the separation's (.g). The
 * Bond numbers here are tens: at N_Br 37 the potential at the drop's edge
 * is 0.57 in μ's units, half the double well's height, and constant-mobility
 * Cahn–Hilliard given that as a diffusion potential would answer by raising
 * the "empty" plate round the drop to about a quarter full (c ≈ Ψ/2W), a
 * grey vapour no real ferrofluid makes: it is carried, it does not dissolve
 * toward a field. The same reason the hand's push went to the flow in
 * PLAN §9i. So with the field on, the maze's flow (mazeForce) runs on a plate
 * with no Labyrinth and no magnet, moving the liquid by −c ∇μ before the
 * projection, tension and field together.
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

const fin = (x: number | undefined, most: number, least = 0) => {
  const v = typeof x === 'number' && Number.isFinite(x) ? x : 0;
  return Math.max(least, Math.min(most, v));
};

/**
 * Writes the coil field into the Sim buffer's four floats from `at` (S.gear:
 * √N_Br, ±√|N_Ba|, χ, L) and says whether it is on. Off writes zeros, and a
 * kernel reads L > 0 as "on", so a plate without the field pays one compare.
 * On needs a plate with ferrofluid and a field: the coils' or the wire's.
 */
/** Whether a step's settings ask for the coil field at all (the coils' or the wire's). */
export function gearAsked(p: Partial<GpuStepParams>): boolean {
  return fin(p.gearBr, GEAR_BR_MOST) > 1e-6 || Math.abs(fin(p.gearBa, GEAR_BA_MOST, -GEAR_BA_MOST)) > 1e-6;
}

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

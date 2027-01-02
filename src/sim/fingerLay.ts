/**
 * The dye-carry half of `FluidSimulation.fingerDrag` on the legacy open dish
 * (PLAN 15b, 19ai-5), moved beside `fluidSimulation.ts` unchanged so adding
 * `fingerAlong` (PLAN 62-1h) keeps that file under its base size budget.
 */
import { carryDyeAlong } from '../lib/handCarry';

/**
 * Dye taken from behind a gesture and put in front of it.
 *
 * And the dye is carried, because adding velocity does not carry it.
 *
 * The velocity above is kept — it disturbs the beads and feeds the flow —
 * but it is not what moves the liquid, and the commit that added this tool
 * claimed otherwise. It argued that a drag leaves a shear, which is
 * vorticity, which survives the projection. That was a hypothesis and it
 * was never measured. Measured now, against an idle plate over the same
 * window:
 *
 *   idle          speed 2.47e-1   dye moved 0.1382
 *   addVelocity   speed 2.49e-1   dye moved 0.1012   (0.5 a cell, 250x the clamp)
 *   blow          speed 2.52e-1   dye moved 0.1138
 *   finger        speed 2.48e-1   dye moved 0.1182
 *
 * Every tool leaves the plate at an idle plate's speed. Strength is not it
 * (a quarter-thousand times the speed clamp does nothing) and neither is
 * the clamp (raising it tenfold does nothing). It is the projection, for
 * the seventh time in this codebase: a localised blob of velocity is mostly
 * a gradient, and a gradient is what the projection exists to remove.
 *
 * So the dye is moved the way the press moves it and the magnet moves the
 * phase — as transport, on the CPU, where the gesture's geometry is known.
 * Dye is taken from behind the finger and put in front of it, conserving
 * because both halves read the same mirror.
 */
export function carryFingerDye(
  rbDyeView: Float32Array, size: number, cx: number, cy: number, r: number, ux: number, uy: number, take: number,
  out: { mul: Float32Array; density: Float32Array; densityR: Float32Array; densityG: Float32Array; densityB: Float32Array },
): boolean {
  // A short hop: far enough to read as carried, short enough that the dye
  // lands somewhere the finger is still touching.
  const hop = Math.max(1, Math.round(r * 0.45));
  return carryDyeAlong(rbDyeView, size, cx, cy, r, ux, uy, take, hop, out) > 0;
}

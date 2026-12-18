/**
 * One step of the slosh dish beside `FluidSimulation` (PLAN 18a-13, 53-13-2):
 * moved out of `fluidSimulation.ts` so the solver's file stays under its size
 * budget while reusing scratch tuples and `SloshDrive` across steps.
 */
import { THIN_GAP_THICKNESS, thinGapViscosity } from '../gpu/fluid';
import type { GpuStepParams, PlateSolver } from '../gpu/solverTypes';
import {
  SloshClock, SloshSpin, glassHeld, rockAccel, sloshAccel, sloshDrag, sloshNu,
  type SloshDrive, type SloshPress,
} from '../lib/slosh';
import { KICK_HOLD, KICK_RELEASE } from '../lib/squish';

export interface DishKick {
  x: number;
  y: number;
  amount: number;
  radii: number[];
  t: number;
}

const ACCEL_H_SCRATCH: [number, number] = [0, 0];
const ACCEL_R_SCRATCH: [number, number] = [0, 0];
const SLOSH_SPIN_SCRATCH = { spin: 0, rate: 0, wakes: false };

export function stepPlateSlosh(
  gpu: PlateSolver | null,
  thinGap: boolean,
  sloshDial: number,
  sway: number,
  extTiltX: number,
  extTiltY: number,
  swingX: number,
  swingY: number,
  dishSpin: number,
  p: GpuStepParams,
  sloshClock: SloshClock,
  sloshSpin: SloshSpin,
  dishKicks: DishKick[],
  presses: SloshPress[],
  drive: SloshDrive,
  plateAngle = 0,
): void {
  if (!gpu) return;
  const dt = p.magnetSeconds ?? 1 / 60;
  // The CPU film and the other layers' solvers without a thin gap ignore it (PLAN 18a-13).
  if (!thinGap) {
    if (sloshClock.live) gpu.setSlosh(null);
    sloshClock.stop();
    dishKicks.length = 0;
    sloshSpin.read(dishSpin, 0, 0, SLOSH_SPIN_SCRATCH);
    return;
  }
  const [hx, hy] = sloshAccel(sloshDial, p.plateUpright ?? 0, p.gravityX ?? 0, p.gravityY ?? 0, extTiltX, extTiltY, ACCEL_H_SCRATCH);
  const [rx, ry] = rockAccel(swingX, swingY, sway, ACCEL_R_SCRATCH, plateAngle);
  const ax = hx + rx, ay = hy + ry;
  /*
    Only the rhythm sheet's one-radius dent (k.radii.length === 1, PLAN
    18a-13h-2) is handed to the dish as a pressure head; a whole-glass kick
    (k.radii.length > 1, KICK_RADII across the dish to the rim) is dropped
    here as well as in `layKick` (PLAN 53-1b, 18a-13h). Under the whole glass
    the gap's squeeze solve already drives the liquid out at Stefan's law
    while the glass moves and stops when it stops, so taking it here as a
    free-surface head pushes the liquid twice on the down stroke and rings on
    after the glass is at rest.
  */
  presses.length = 0;
  let anyPress = false;
  if (dishKicks.length > 0) {
    let write = 0;
    for (let i = 0; i < dishKicks.length; i++) {
      const k = dishKicks[i];
      if (k.radii.length !== 1) continue;
      const held = glassHeld(k.t, KICK_HOLD, KICK_RELEASE);
      const depth = k.amount * held;
      if (depth > 0) anyPress = true;
      presses.push({ x: k.x, y: k.y, radius: k.radii[0] / 128, depth });
      k.t += dt;
      if (k.t < KICK_HOLD + KICK_RELEASE + dt) dishKicks[write++] = k;
    }
    dishKicks.length = write;
  }
  const r = sloshDrag(thinGapViscosity(p.gapThickness ?? THIN_GAP_THICKNESS));
  const sp = sloshSpin.read(dishSpin, dt, r, SLOSH_SPIN_SCRATCH);
  const driven = ax !== 0 || ay !== 0 || anyPress || sp.wakes;
  const tick = sloshClock.tick(dt, driven, r);
  if (!tick) { gpu.setSlosh(null); return; }
  drive.ax = ax; drive.ay = ay; drive.nu = sloshNu(r); drive.presses = presses;
  drive.level = tick.level; drive.spin = sp.spin; drive.spinRate = sp.rate;
  gpu.setSlosh(drive);
}

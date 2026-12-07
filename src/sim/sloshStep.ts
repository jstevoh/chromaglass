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
  const [rx, ry] = rockAccel(swingX, swingY, sway, ACCEL_R_SCRATCH);
  const ax = hx + rx, ay = hy + ry;
  // The kicks' glass, over the radii the gap was pressed with (kickPress: the sheet's one dent, or the glass's three nested discs on a frame-moving look), held and let go as the thin gap's are.
  presses.length = 0;
  let anyPress = false;
  if (dishKicks.length > 0) {
    let write = 0;
    for (let i = 0; i < dishKicks.length; i++) {
      const k = dishKicks[i];
      const held = glassHeld(k.t, KICK_HOLD, KICK_RELEASE);
      for (const rad of k.radii) {
        const depth = k.amount * held;
        if (depth > 0) anyPress = true;
        presses.push({ x: k.x, y: k.y, radius: rad / 128, depth });
      }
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

/**
 * The Rings tool's lay (PLAN 56-1a): a vortex pair fired into the plate, the
 * slice of a smoke ring through its middle (lib/vortexPair.ts has the
 * physics and why it is laid as a stream function).
 *
 * A hand, a pad, a MIDI pad or a replayed take fires one ring at a point,
 * along a way. The pair is laid into the plate's velocity deltas, so on a
 * thin gap it tops the liquid up to the pair's own flow (deltaFold), and the
 * solver carries it from there: its momentum along itself (thinMomentum,
 * gpu/fluid/fields.ts), its spin dragged down by the glass at the gap's drag
 * time. How far a ring goes is the liquid's, not the tool's: in water
 * (Thickness 0, a third of a second) about a tenth of the plate, in the
 * default light oil (a sixtieth) it puffs where it lands, as a ring fired
 * into oil between two glasses would. The Vortex Rings look (56-1b) is the
 * deep, clear water that lets one run.
 *
 * The colour it carries is the slug of liquid a nozzle pushes out: the dye
 * of the bottle in the hand, laid over the pair's own body of liquid (the
 * oval that travels with a pair, about 2b across), so it rolls up into the
 * two cores as the pair goes. A clear bottle lays none, and the ring is then
 * seen only in what it stirs.
 */
import { VORTEX_ON_HOLD } from '../lib/vortexHold';
import type { FluidSimulation } from './fluidSimulation';
import { GRID_SIZE } from './constants';
import { aimInward, gammaFor, layPair, velocityPerPlateSecond } from '../lib/vortexPair';

/*
  The ring's size and speed at the tool's Amount (k, the Amount squared, 1
  at the default; kSoft its root, as the other tools take a push and a
  reach). Measured in `npm run rings` on the lab's plate: at the default a
  pair a tenth of the plate across (b = 0.05) with cores half of b, fired at
  0.2 of the plate a second, whose core turns about a third of a radian a
  step at sixty steps a second, which the carry's midpoint trace follows.
  A smaller, faster ring turns faster than the step can follow and the
  carry loses its spin: b = 0.035 with cores 0.45 b at 0.3 plates a second
  kept 0.89 of the circulation the glass alone leaves it over half a
  second and ran at 0.84 of its law (PLAN 56-1d, a second-order carry).
*/
export const RING_B = 0.05;
export const RING_CORE = 0.5;
export const RING_SPEED = 0.2;
/** Seconds between rings while a hand holds the tool on the glass. */
export const RINGS_EVERY = 0.35;

/** A ring's half-spacing (plates) and speed (plates a second) at the tool's Amount, k = Amount². */
export function ringShape(k: number): { b: number; speed: number } {
  const soft = Math.sqrt(Math.max(0, k));
  return {
    b: Math.min(0.07, Math.max(0.03, RING_B * Math.sqrt(soft))),
    speed: Math.min(0.5, Math.max(0.08, RING_SPEED * soft)),
  };
}

/**
 * Whether a hand held `clock` steps (0 on the step it landed) fires a ring
 * this step: at once, then every RINGS_EVERY seconds, at any step rate.
 */
export function ringDue(clock: number, stepSeconds: number): boolean {
  if (clock <= 0) return true;
  const every = RINGS_EVERY / Math.max(1e-4, stepSeconds);
  return Math.floor(clock / every) > Math.floor((clock - 1) / every);
}

/**
 * Fire one ring at grid cell (x, y) of the 192-cell plate along (dx, dy)
 * (any length; none aims it in toward the middle, aimInward), at the
 * tool's k, laying `dye` of colour rgb with it. Returns false when the
 * plate has not stepped yet (no step to size the ring's speed by) or the
 * ring missed the plate.
 */
export function layRing(
  af: FluidSimulation, x: number, y: number, dx: number, dy: number, k: number,
  rgb: { r: number; g: number; b: number }, dye: number,
): boolean {
  // On hold (lib/vortexHold.ts, PLAN 56-1k): no ring, from a hand, a pad, a remote, a take or the assistant.
  if (VORTEX_ON_HOLD) return false;
  const step = af.lastStep;
  if (!step) return false;
  const px = x / GRID_SIZE, py = y / GRID_SIZE;
  const aim = Math.hypot(dx, dy) > 1e-6 ? { dx, dy } : aimInward(px, py);
  const perUnit = velocityPerPlateSecond(step.dt, step.advection, af.gpu?.N ?? af.size, af.dtSeconds);
  if (!(perUnit > 0)) return false;
  const { b, speed } = ringShape(k);
  const pair = { x: px, y: py, dirX: aim.dx, dirY: aim.dy, b, a: RING_CORE * b, gamma: gammaFor(speed / perUnit, b) };
  if (!layPair(pair, af.size, (i, j, u, v) => af.addVelocity(i, j, u, v))) return false;
  af.markDirty();
  if (dye > 0) {
    // The slug: a dome over the pair's body, 1.4 b round its middle.
    const R = 1.4 * b * af.size, R2 = R * R, cx = px * af.size, cy = py * af.size;
    for (let j = Math.max(1, Math.floor(cy - R)); j <= Math.min(af.size - 2, Math.ceil(cy + R)); j++) {
      for (let i = Math.max(1, Math.floor(cx - R)); i <= Math.min(af.size - 2, Math.ceil(cx + R)); i++) {
        const d2 = (i + 0.5 - cx) ** 2 + (j + 0.5 - cy) ** 2;
        if (d2 < R2) af.addDensity(i, j, dye * (1 - d2 / R2), rgb.r, rgb.g, rgb.b);
      }
    }
  }
  return true;
}

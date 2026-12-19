import { hypot } from './hypot.ts';
/**
 * A vortex pair: the slice of a smoke ring through its middle (PLAN 56-1a).
 *
 * A ring of spin cut through by the plate is two cores of opposite spin side
 * by side, and each carries the other along: the pair travels straight ahead,
 * between its cores, at U = Γ / (4π b), where Γ is the circulation of one core
 * and b half the distance between them (Lamb, Hydrodynamics §155). That is the
 * whole of the Rings tool. It lays such a pair into the liquid and lets the
 * solver do the rest: on a free plate the pair runs on at its own speed, and
 * on a thin gap the glass drags both cores down together, so the pair keeps
 * its law, U(t) = Γ(t) / (4π b), while Γ fades as e^(−t/τ) with the gap's own
 * drag time τ = h² / 12ν (wgsl/thinGap.ts). It goes U₀·τ and stops, which is
 * what a puff does in a film of water between two glasses. `npm run rings`
 * holds the solver to both, and to what two pairs do head on: they swap
 * partners and leave at right angles to the way they came.
 *
 * Each core is a Lamb–Oseen vortex, the shape viscosity gives any core:
 * swirl speed Γ/(2πr)·(1 − e^(−r²/a²)), the core radius a. Laid as two cores'
 * velocity alone, a pair is a dipole whose flow falls off as 1/r² over the
 * whole plate, and cut off at some radius it is no longer free of divergence,
 * which the pressure solve then takes back as it would a push. So the pair is
 * laid as a stream function ψ (the two cores' own, whose constants cancel
 * because the circulations do), tapered to nothing over a window W round the
 * pair, and its velocity is the curl of Wψ: u = ∂(Wψ)/∂y, v = −∂(Wψ)/∂x,
 * taken analytically. Whatever the window, that has no divergence, so the
 * solve leaves it all alone; inside the window it is exactly the pair.
 *
 * Everything here is in plate units (0..1 across) for places and lengths, and
 * the solver's own velocity units for speeds (a unit of velocity carries the
 * colour stepDisplacement plates a step, lib/detailFlow.ts), so Γ is in
 * velocity × plate. `velocityPerPlateSecond` turns a speed in plates a second
 * into those units for the step the plate is running.
 */

/**
 * The exponential integral E₁(x) = ∫ₓ^∞ e^(−t)/t dt, for x > 0: the core's
 * part of a Lamb–Oseen stream function. The power series below 1 (to 1e-12),
 * and above it Abramowitz and Stegun 5.1.56, a rational fit good to 5e-5 of
 * the value: E₁ is a small correction at the core's edge and falls as e^(−x)/x,
 * so that is far below anything the plate can show.
 */
export function expint1(x: number): number {
  if (!(x > 0)) return Infinity;
  if (x < 1) {
    let sum = 0, term = 1;
    for (let k = 1; k < 40; k++) {
      term *= -x / k;
      const add = term / k;
      sum += add;
      if (Math.abs(add) < 1e-14) break;
    }
    return -0.5772156649015329 - Math.log(x) - sum;
  }
  if (x > 700) return 0;
  const num = x * x + 2.334733 * x + 0.250621;
  const den = x * x + 3.330657 * x + 1.681534;
  return (Math.exp(-x) / x) * (num / den);
}

/** A pair to lay: its middle, the way it travels, its half-spacing b, core radius a, and Γ. */
export interface VortexPair {
  x: number;
  y: number;
  /** The way the pair travels (normalised here). */
  dirX: number;
  dirY: number;
  /** Half the distance between the cores, in plates. */
  b: number;
  /** Each core's Lamb–Oseen radius, in plates. */
  a: number;
  /** Each core's circulation, velocity × plate (positive). */
  gamma: number;
}

/*
  The window: full inside WINDOW_IN·b of the pair's middle, nothing past
  WINDOW_OUT·b, a smoothstep between. At 4b a pair's own flow is a twentieth
  of its speed and at 8b under a hundredth, so what the taper cuts is the
  far field a pair laid by a hand never had time to set up anyway (a real
  ring fired from a nozzle builds its far field as it goes). Measured in
  `npm run rings`: the lone pair's speed is the law's within its band with
  this window, and the plate outside 8b does not move.
*/
export const WINDOW_IN = 4;
export const WINDOW_OUT = 8;

/** The pair's own speed, U = Γ / (4π b), in the solver's velocity units. */
export const pairSpeed = (p: Pick<VortexPair, 'gamma' | 'b'>): number => p.gamma / (4 * Math.PI * p.b);

/** The circulation that sends a pair of half-spacing b at speed U. */
export const gammaFor = (speed: number, b: number): number => 4 * Math.PI * b * speed;

/** A unit of velocity in plates a second: what one step carries (stepDisplacement) over the step's seconds. */
export function velocityPerPlateSecond(dt: number, advection: number, grid: number, stepSeconds: number): number {
  const disp = dt * advection * ((grid - 2) / grid);
  return stepSeconds > 0 ? disp / stepSeconds : 0;
}

/**
 * One core's stream function and its gradient at offset (dx, dy) from it,
 * for circulation g (positive anticlockwise): ψ = −(g/4π)(ln r² + E₁(r²/a²)),
 * whose swirl speed −dψ/dr is g/(2πr)·(1 − e^(−r²/a²)). Written into `o`
 * as [ψ, ∂ψ/∂x, ∂ψ/∂y].
 */
function core(dx: number, dy: number, g: number, a2: number, o: number[]): void {
  const r2 = dx * dx + dy * dy;
  const c = g / (4 * Math.PI);
  if (r2 < 1e-12 * a2) {
    // At the centre ψ's two logarithms cancel: ln r² + E₁(r²/a²) → ln a² − γ.
    o[0] = -c * (Math.log(a2) - 0.5772156649015329); o[1] = 0; o[2] = 0;
    return;
  }
  const q = r2 / a2;
  o[0] = -c * (Math.log(r2) + expint1(q));
  // dψ/d(r²) = −c (1 − e^(−q)) / r², and ∂/∂x of r² is 2dx.
  const d = -c * (q < 1e-6 ? 1 / a2 - r2 / (2 * a2 * a2) : (1 - Math.exp(-q)) / r2) * 2;
  o[1] = d * dx; o[2] = d * dy;
}

const tmp = [0, 0, 0];

/**
 * The pair's velocity at (px, py), in the solver's units, into `out` as
 * [u, v]; 0 outside the window. The left core (seen along the way it goes)
 * turns anticlockwise and the right one clockwise, so between them the
 * liquid goes forward and the pair with it.
 */
export function pairVelocity(p: VortexPair, px: number, py: number, out: number[]): void {
  const len = hypot(p.dirX, p.dirY) || 1;
  const ex = p.dirX / len, ey = p.dirY / len;
  const rx = px - p.x, ry = py - p.y;
  const rho2 = rx * rx + ry * ry;
  const rin = WINDOW_IN * p.b, rout = WINDOW_OUT * p.b;
  if (rho2 >= rout * rout) { out[0] = 0; out[1] = 0; return; }
  // The left of the way it goes is (−ey, ex).
  const nx = -ey, ny = ex, a2 = p.a * p.a;
  let psi = 0, gx = 0, gy = 0;
  // Left core anticlockwise (+Γ), right core clockwise (−Γ): forward flow between them.
  core(rx - nx * p.b, ry - ny * p.b, p.gamma, a2, tmp); psi += tmp[0]; gx += tmp[1]; gy += tmp[2];
  core(rx + nx * p.b, ry + ny * p.b, -p.gamma, a2, tmp); psi += tmp[0]; gx += tmp[1]; gy += tmp[2];
  let w = 1, wx = 0, wy = 0;
  const rho = Math.sqrt(rho2);
  if (rho > rin) {
    const s = (rho - rin) / (rout - rin);
    w = 1 - s * s * (3 - 2 * s);
    const dw = (-6 * s * (1 - s)) / (rout - rin) / rho;   // dW/dρ over ρ, times (rx, ry) below
    wx = dw * rx; wy = dw * ry;
  }
  out[0] = w * gy + psi * wy;
  out[1] = -(w * gx + psi * wx);
}

/**
 * Lay the pair on a size × size plate, cell centres at (i + 0.5)/size: `add`
 * is handed each cell (i, j) the window reaches and the pair's velocity
 * there, for the caller to add to its deltas. Returns false if the window
 * missed the plate.
 */
export function layPair(p: VortexPair, size: number, add: (i: number, j: number, u: number, v: number) => void): boolean {
  const rout = WINDOW_OUT * p.b;
  const i0 = Math.max(1, Math.floor((p.x - rout) * size)), i1 = Math.min(size - 2, Math.ceil((p.x + rout) * size));
  const j0 = Math.max(1, Math.floor((p.y - rout) * size)), j1 = Math.min(size - 2, Math.ceil((p.y + rout) * size));
  if (i0 > i1 || j0 > j1) return false;
  const o = [0, 0];
  for (let j = j0; j <= j1; j++) {
    for (let i = i0; i <= i1; i++) {
      pairVelocity(p, (i + 0.5) / size, (j + 0.5) / size, o);
      if (o[0] !== 0 || o[1] !== 0) add(i, j, o[0], o[1]);
    }
  }
  return true;
}

/**
 * Which way a ring fired at (x, y) goes when the hand gives no way of its
 * own (a tap, a pad, a held hand standing still): in toward the middle of
 * the plate, as a ring fired from a nozzle at the rim of a dish goes in;
 * from the middle itself, up the plate.
 */
export function aimInward(x: number, y: number): { dx: number; dy: number } {
  const dx = 0.5 - x, dy = 0.5 - y, len = hypot(dx, dy);
  return len > 0.03 ? { dx: dx / len, dy: dy / len } : { dx: 0, dy: 1 };
}

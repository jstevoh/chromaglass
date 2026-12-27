import { AIR_DENSITY, breathSpeed } from './breath';
import { hypot } from './hypot';
import { OIL_SIGMA } from './liquidProps';
import { GAP_FLOOR, plateRest } from './sheet';
import { DISH_GAP_FIELD_METRES, DISH_METRES } from './turntable';

/*
  The dent air makes in the film it blows on (PLAN.md 15g-2).

  What was seen (the owner's film of the snare's puff, 2026-12-26): on Comet
  River, Aurora Borealis and Solar Flare a small dark disc with a ring round it
  appeared where each puff landed, and stayed. Laid in the lab with the dent
  and without, on the same plate under the same air, the disc is the dent and
  nothing else: with the drag alone the spot is not there at all.

  What was there. Every step of every breath laid one stroke of the Press (the
  tool that pushes the glass down), as deep as the air's whole pressure,
  ½ρU² = 118 Pa at a firm 14 m/s, would push it. Three things about that are
  not air on a liquid. The air was taken to fall straight down, where a breath
  across a dish comes in low and runs along it. The strokes added up for as
  long as the air blew, with no depth at which the liquid's weight holds the
  air's push, so every breath ended at the floor. And what it left was the
  glass's to give back, by the look's Press Lift, tens of seconds for a deep
  one, where a liquid with nothing on it runs back level before the eye sees it.

  What it is. Air that meets a surface at an angle θ gives up only the part of
  its motion that points into it, U sin θ, and the rest goes on along the
  surface as the jet whose drag breath.ts lays. So the push into the liquid is
  ½ρU² sin²θ: all of it under a straw held upright, a twenty-third of it at
  twelve degrees. (That is the momentum argument for a jet that arrives as wide
  as its footprint; Beltaos, "Oblique impingement of circular turbulent jets",
  J. Hydraulic Res. 14, 1976, is the measured case, and is where to go if the
  angle is ever made a control.) And a round jet cut by the surface at a slant
  covers an ellipse, as wide as the jet and 1/sin θ times as long, lying
  downwind of the edge where it first touches.

  How deep. The liquid goes down until its own weight and its skin hold the
  air: Δh = p / (ρg + 4σ(1/a² + 1/b²)), the second term the curvature of a
  bowl with half-axes a and b (Banks and Chandrasekhara, J. Fluid Mech. 15,
  1963, balance the same two under an upright jet). A firm breath at twelve
  degrees presses 5 Pa and dents the 2 mm film by about 0.4 mm. Straight down
  it would dent a deep dish by 7 mm, so on this film it blows a hole to the
  glass, which is what a straw held over a film does.

  How fast. The dent goes to that depth, and back when the air stops, as fast
  as liquid can get out of the way: a wave as wide as the dent on a layer this
  deep, √(gk + σk³/ρ) tanh(kh), about a sixtieth of a second, and on top of it
  the drag of the film on the glass, 3μ / (h³k²(ρg + σk²)), which is nothing at
  2 mm of the default liquid and is what slows the last tenth of a millimetre
  down, by the cube of what is left. A thick liquid is slower by its viscosity.
  Both are the numbers of this footprint, so a draught over the whole plate is
  this same dent, wide, shallow and slow, when something wants to lay one.

  It is laid as the solver's held dent (`layGlass`, sim/gapLays.ts), each step
  only the change of it: what closes pushes its liquid out, what opens draws it
  back, and the look's Press Lift has no part in it. Where a dent meets a glass
  already down, the solver's floor holds and what it refuses is owed back.

  What it leaves out: the ridge the pushed liquid makes ahead (15g-3), a cover
  thinner or thicker than the rest gap (the depth it may go is read from 2 mm),
  and each cell's own liquid, one viscosity for the plate.
*/

/** How low a breath across the dish comes in, radians: 12°, a straw 3 cm over the liquid landing 14 cm off. */
export const BREATH_SLANT = 12 * Math.PI / 180;

const GRAVITY = 9.81, LIQUID_DENSITY = 1000;
/** Under this everywhere (gap units, a tenth of a micron) the dent is gone. */
const GONE = GAP_FLOOR * 4e-4;

/** The push into the liquid, pascals, of air at `share` of a firm breath's drag meeting it at `slant` radians. */
export function airPressure(share: number, slant: number): number {
  const into = breathSpeed(share) * Math.sin(slant);
  return 0.5 * AIR_DENSITY * into * into;
}

/** How deep that push holds a dent in deep liquid, metres, under a jet `r` metres in radius. */
export function airDentDepth(share: number, slant: number, r: number): number {
  const sin = Math.sin(slant);
  return airPressure(share, slant) / (LIQUID_DENSITY * GRAVITY + 4 * OIL_SIGMA * (1 + sin * sin) / (r * r));
}

/** Seconds a dent `r` metres across the half takes to form or fill, on a film `h` metres deep of a liquid of `nu` m²/s. */
export function airDentSeconds(r: number, h: number, nu: number): number {
  const k = 2.405 / r, lift = GRAVITY + OIL_SIGMA * k * k / LIQUID_DENSITY;
  return 1 / Math.sqrt(lift * k * Math.tanh(k * h)) + 3 * nu / (h * h * h * k * k * lift);
}

interface Air { x: number; y: number; r: number; ux: number; uy: number; long: number; depth: number }

export class AirDents {
  /** The air on the film this step: laid anew each step it blows, gone at the next. */
  private air: Air[] = [];
  private held: Float32Array | null = null;
  private L = 0;
  /** The cells a dent is held in, and the jet radius (cells) that made it: how fast it fills. */
  private x0 = 1; private x1 = 0; private y0 = 1; private y1 = 0; private r = 1;

  /** Whether air is on the film or a dent is still filling. */
  get live(): boolean { return this.air.length > 0 || this.x0 <= this.x1; }

  /**
   * A step of air landing at cell (x, y) of an L-cell plate, `r` cells in
   * radius, blowing along (dx, dy) at `share` of a firm breath's drag. With no
   * way to go it is a straw held upright.
   */
  blow(L: number, x: number, y: number, r: number, dx: number, dy: number, share: number, slant = BREATH_SLANT): void {
    if (!(r > 0) || !(share > 0) || !Number.isFinite(x + y + share)) return;
    const len = hypot(dx, dy), along = len > 1e-6;
    const angle = along ? slant : Math.PI / 2;
    const ux = along ? dx / len : 1, uy = along ? dy / len : 0, long = r / Math.sin(angle);
    // The ellipse's near edge is where the drag's plume has its own, one radius upwind of the landing (breath.ts, jetShare).
    this.air.push({
      x: x + ux * (long - r), y: y + uy * (long - r), r, ux, uy, long,
      depth: airDentDepth(share, angle, r / L * DISH_METRES) / DISH_GAP_FIELD_METRES,
    });
  }

  /**
   * One step of `dt` seconds: the dent goes toward what the air holds, and the
   * change is added to `out` (gap units, L × L, negative closes). `nu` is the
   * liquid's viscosity, m²/s, `curve` Plate Shape. Returns the cells laid.
   */
  step(L: number, dt: number, nu: number, curve: number, out: Float32Array): number {
    if (this.L !== L) { this.forget(); this.held = new Float32Array(L * L); this.L = L; }
    if (!this.live) return 0;
    const held = this.held!, air = this.air, seconds = Number.isFinite(dt) && dt > 0 ? dt : 1 / 60;
    let { x0, x1, y0, y1 } = this;
    if (air.length) this.r = 1;
    for (const a of air) {
      this.r = Math.max(this.r, a.r);
      const ex = hypot(a.ux * a.long, a.uy * a.r), ey = hypot(a.uy * a.long, a.ux * a.r), none = x0 > x1;
      const ax = Math.max(0, Math.floor(a.x - ex)), bx = Math.min(L - 1, Math.ceil(a.x + ex));
      const ay = Math.max(0, Math.floor(a.y - ey)), by = Math.min(L - 1, Math.ceil(a.y + ey));
      if (ax > bx || ay > by) continue;
      x0 = none ? ax : Math.min(x0, ax); x1 = none ? bx : Math.max(x1, bx);
      y0 = none ? ay : Math.min(y0, ay); y1 = none ? by : Math.max(y1, by);
    }
    const r = this.r / L * DISH_METRES;
    let cells = 0, nx0 = L, nx1 = -1, ny0 = L, ny1 = -1;
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const i = x + y * L, now = held[i];
        let want = 0;
        for (const a of air) {
          const px = x - a.x, py = y - a.y, s = (px * a.ux + py * a.uy) / a.long, t = (py * a.ux - px * a.uy) / a.r;
          const q = 1 - s * s - t * t;
          if (q > 0) want += a.depth * q * q;
        }
        if (want === 0 && now === 0) continue;
        const rest = plateRest((x + 0.5) / L, (y + 0.5) / L, curve);
        want = Math.min(want, rest - GAP_FLOOR);
        const share = -Math.expm1(-seconds / airDentSeconds(r, (rest - now) * DISH_GAP_FIELD_METRES, nu));
        let next = now + (want - now) * share;
        if (want === 0 && next < GONE) next = 0;
        // What is laid is what is kept, to the last bit, so a dent that has filled has given back exactly what it took.
        held[i] = next;
        out[i] += now - held[i];
        cells++;
        if (held[i] === 0) continue;
        if (x < nx0) nx0 = x;
        if (x > nx1) nx1 = x;
        if (y < ny0) ny0 = y;
        if (y > ny1) ny1 = y;
      }
    }
    this.x0 = nx0; this.x1 = nx1; this.y0 = ny0; this.y1 = ny1;
    this.air.length = 0;
    return cells;
  }

  /** No air and no dent, nothing laid: a cleared plate, or one that keeps no dents. */
  forget(): void {
    this.air.length = 0;
    this.held?.fill(0);
    this.x0 = this.y0 = 1; this.x1 = this.y1 = 0;
  }
}

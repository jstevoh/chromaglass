/**
 * A magnetic stir bar in the dish (PLAN 47f, the S step of 53-15 "More
 * folding"): a capsule of solid, `STIR_BAR.lengthM` long, spinning about its
 * middle under a hand that holds it, ramped up and down as a real stirrer is.
 *
 * Why a stir bar and not a "vortex" painted on. 53-15 asks for dye drawn into
 * finer threads by the flow itself, and found that in the plate's thin gap
 * the glass's drag stops a free vortex in about nine steps (47a-4): nothing
 * already on the plate folds the dye. The obvious tool is a rotlet, a point
 * vortex with a core and a 1/r tail laid into the flow. In a 2 mm gap that
 * is not what liquid does. The flow outside a solid is Darcy flow (the
 * Hele-Shaw limit: velocity the gradient of a pressure), which carries no
 * circulation at all, so there is no 1/r tail to lay; a vortex painted with
 * one would be the solver imitating the look of a big beaker. What a bar
 * spinning in a thin layer does instead: the liquid it touches turns with it
 * as a solid body (the Rankine core, under the bar and nowhere else), the
 * liquid ahead of each arm has to get out of the way and the liquid behind
 * closes in, a quadrupole of give-way whose speed falls off fast with
 * distance (about 1/r³ far away for a slender rotating body in Darcy flow).
 * The winding comes from the solid core turning inside liquid that barely
 * moves a bar-length out: a stripe of dye across the bar is wound round it,
 * the inner end turning with the bar and the outer end left behind, so the
 * stripe is drawn into a spiral of ever finer arms. One bar turning at a
 * steady rate in the middle of a gap is a steady flow seen from the bar,
 * and a steady two-dimensional flow cannot be chaotic: the arms lengthen
 * only in proportion to the number of turns (the plate's walls, far off
 * against a 1/r³ give-way, break that only weakly). The exponential
 * stretching and folding of chaotic advection (Aref's blinking vortex)
 * needs the flow itself to change with time: a bar moved while it spins,
 * or two bars (PLAN 47f-3). At the plate's Reynolds numbers it is the
 * number of turns, not the rate, that sets how fine the threads get.
 *
 * So the bar is laid the way the Finger is, as a solid the thin gap's solve
 * holds (lib/handSolid.ts, hsPrep in gpu/wgsl/thinGap.ts), and the solve
 * works out the give-way. The hands' laying takes discs, each moving at one
 * velocity, so the capsule is a chain of overlapping discs `halfWidthM`
 * in radius spaced at no more than half a radius, each moving at the rigid
 * rotation of its own centre plus the bar's travel. Where discs overlap the
 * solve takes the χ-weighted mean of their velocities, which for a rigid
 * rotation is the rotation at a point on the bar's axis beside the cell: the
 * push normal to the bar (ω·s at a distance s along it, what moves liquid
 * out of the arm's way) is exact; the slide along the bar's flank (ω times
 * the cell's distance off the axis, at most a quarter of the tip's speed
 * with a 3 mm half-width on a 12.5 mm arm) is lost. It is the price of
 * laying through the public fingerDrag rather than a new laying path in a
 * solver file that cannot grow (sim/fluidSimulation.ts is at its size
 * baseline); the check (`npm run stirflow`) measures the core against the
 * rigid rotation and says how close it comes.
 *
 * A fast bar turns further in one solver step than its own width: at 10
 * turns a second on the default 60 steps a second the tip moves 1 rad, 12
 * cells, a step, and a bar laid only where it ends up would jump across
 * liquid it should have swept. So a step lays the bar at as many angles
 * across the step's turn as keep the tip within a radius of the last, each
 * at its own rigid velocity: the cells the bar swept hold its mean motion
 * over the step, which is what a solid sweeping through them does to them
 * on average.
 *
 * Pure: no allocation per step; `lay` is the caller's (the app's fingerDrag,
 * the lab's layFinger).
 */

export const STIR_BAR = {
  /** A common 25 mm capsule bar, a sixth of the dish's 0.2 m across. */
  lengthM: 0.025,
  /** The capsule's half-width, 3 mm (a 6 mm-thick bar): three whole cells on the app's 192 plate,
   * so the bar is solid across more than a hand's Brinkman edge (about 1.1 cells) either side. */
  halfWidthM: 0.003,
  /** Turns a second at the tool's Amount 1 (120 rpm, a gentle stirrer setting). */
  revS: 2,
  /** The motor's time to come up to speed (and back down), e-folding seconds. */
  rampS: 0.5,
  /** How long with no hand before the motor is switched off and the bar runs down. */
  quietS: 0.25,
  /** The most a bar's middle follows the hand in one step, in cells: a bar drags behind a fast
   * hand as a real one does behind the magnet under the dish. */
  followCells: 1.5,
  /** The most angles one step lays (a very fast bar on a very slow step rate). */
  maxSweep: 12,
} as const;

export type StirBar = {
  /** The bar's middle, cells. */
  x: number;
  y: number;
  /** Where the hand holds it, cells. */
  hx: number;
  hy: number;
  /** The bar's angle, radians. */
  angle: number;
  /** Its spin now and the motor's set speed, radians a second. */
  omega: number;
  target: number;
  /** Seconds since a hand last held it. */
  quiet: number;
};

export type StirLay = (x: number, y: number, r: number, mx: number, my: number) => void;

export function createStirBar(x: number, y: number): StirBar {
  return { x, y, hx: x, hy: y, angle: 0, omega: 0, target: 0, quiet: 0 };
}

/** A hand holds the bar at (x, y) cells with the motor set to `revS` turns a second. */
export function holdStirBar(bar: StirBar, x: number, y: number, revS: number): void {
  bar.hx = x;
  bar.hy = y;
  bar.target = 2 * Math.PI * Math.max(0, Math.min(10, revS));
  bar.quiet = 0;
}

/** Half the bar's length in cells of a plate `cellsPerMetre` cells to the metre. */
export function stirHalfLength(cellsPerMetre: number): number {
  return 0.5 * STIR_BAR.lengthM * cellsPerMetre;
}

/** The radius of the bar's discs in whole cells (the hands' laying rounds it so), at least 2. */
export function stirRadius(cellsPerMetre: number): number {
  return Math.max(2, Math.round(STIR_BAR.halfWidthM * cellsPerMetre));
}

/**
 * One solver step of the bar: ramp the motor, follow the hand, turn, and lay
 * the bar's discs through `lay` (velocities in cells a step, the disc
 * radius `stirRadius`). Returns false once the hand has
 * let go and the bar has run down, for the caller to drop it.
 */
export function stepStirBar(bar: StirBar, stepS: number, cellsPerMetre: number, lay: StirLay): boolean {
  const r = stirRadius(cellsPerMetre);
  bar.quiet += stepS;
  if (bar.quiet > STIR_BAR.quietS) bar.target = 0;
  bar.omega += (bar.target - bar.omega) * (1 - Math.exp(-stepS / STIR_BAR.rampS));
  const hl = stirHalfLength(cellsPerMetre);
  const reach = Math.max(0, hl - r);
  // Run down: once the tip moves under a hundredth of a cell a step with the motor off, the bar is still.
  if (bar.target === 0 && Math.abs(bar.omega) * stepS * hl < 0.01) return false;
  let tx = bar.hx - bar.x, ty = bar.hy - bar.y;
  const d = Math.sqrt(tx * tx + ty * ty);
  if (d > STIR_BAR.followCells) { tx *= STIR_BAR.followCells / d; ty *= STIR_BAR.followCells / d; }
  bar.x += tx;
  bar.y += ty;
  const turn = bar.omega * stepS;
  const sweep = Math.max(1, Math.min(STIR_BAR.maxSweep, Math.ceil((Math.abs(turn) * hl) / Math.max(1, r))));
  const spacing = Math.max(0.5, r / 2);
  const n = Math.max(1, Math.ceil((2 * reach) / spacing));
  for (let a = 0; a < sweep; a++) {
    const th = bar.angle + (turn * (a + 1)) / sweep;
    const ux = Math.cos(th), uy = Math.sin(th);
    for (let i = 0; i <= n; i++) {
      const s = -reach + (2 * reach * i) / n;
      const ox = s * ux, oy = s * uy;
      // The rigid velocity at the disc's centre, ω × offset, in cells a step, plus the bar's travel.
      lay(bar.x + ox, bar.y + oy, r, tx - turn * oy, ty + turn * ox);
    }
  }
  bar.angle += turn;
  if (bar.angle > Math.PI * 2) bar.angle -= Math.PI * 2;
  return true;
}

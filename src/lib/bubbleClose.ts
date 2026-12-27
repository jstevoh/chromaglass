import type { Bubble } from './bubbles';
import { DISH_GAP_FIELD_METRES } from './turntable';
import { expNear0, GAP_FLOOR, plateRest } from './sheet';

/*
  A popped pocket shuts, and the liquid that shuts it overshoots (PLAN 38h-16ay).

  What was wrong. A pocket a drop landed on was taken off the list in the step
  it popped, so the liquid had one step to fill the whole hole and nothing
  after: the projection drew it in as a sink for a single step, at whatever
  speed that step's length made it, and the plate was still the next. The
  inward kick that used to be drawn over this (`popBubble`) was rightly taken
  out, being no flow a pop makes (PLAN 15g-17), but nothing real took its place.

  The phenomenon. An open pocket between two glasses holds energy in its
  surface: σ on both faces of the ring of liquid round it, 2σ/b for each unit
  of area across the gap b (the meniscus wets both glasses) and σ/R round its
  edge. Once its air is free to leave, that energy pulls the rim in. Two
  things hold it back, and in a gap this size they are about equal:

  - the drag of the liquid drawn through the gap, Darcy's 12μ/b² on a flow
    that reaches from the pocket's edge R to the dish's edge L, so
    D = 12μ ln(L/R) / 2πb² for each unit of area closed a second;
  - the mass of the liquid that has to move, ρ ln(L/R) / 2π by the same count.

  With q the area closed a second, kM q̇ + ½k (dM/dt) q + D q = 2σ/b + σ/R,
  which is Rayleigh's and Plesset's law in two dimensions with the gap's drag
  in it. A 5 mm pocket in the default oil shuts in about 75 ms: four or five
  frames, where it took one.

  And when it shuts, the liquid is still coming. A 5 mm pocket's inflow holds
  about as much energy at that moment as its surface let go. It runs together
  over where the pocket was and stands there as a pile, against its own weight
  (stiffness 1.8 ρg / πF² for a pile (1 − r²/F²)² of footprint F), and comes
  back down, pushing the liquid out again: a mass, a drag and a spring, solved
  exactly each step. In the default oil it goes once up and once down; with the
  dial past nature it rings.

  How it reaches the liquid. No velocity is added anywhere. The hole is stamped
  in the air field as it shrinks, and the pile is laid as the gap it opens, and
  the projection makes the flow out of those two volumes, as it does for every
  bubble that grows and every glass that is pressed.

  The shortcut in it. The cover over the pile gives as a free surface does, just
  over the pile. The clock glass on a real dish floats on the liquid, and would
  lift and tilt whole. Replacing that needs the glass as a body with a weight
  (PLAN 38h-16az).
*/

/** Gravity, m/s². */
const G = 9.81;
/** Parts a step's closing is walked in: the last tenth of it is over in a millisecond. */
const PARTS = 32;
/** A pocket smaller than this (cells) shuts unseen, and its pile would be under one cell. */
const LEAST_R = 0.5;
/** A pile's footprint is never under this many cells, so that the grid can hold its shape. */
const LEAST_FOOT = 2.5;
/** A pile lower than this share of the gap is flat. */
const FLAT = 1e-3;
/** The most pockets shutting or settling at once; the oldest goes first. */
export const MOST_CLOSES = 48;

/** One popped pocket: its hole while it shuts, then its pile. Metres and seconds, but for where it is. */
export interface BubbleClose {
  /** The pocket, for its place, its outline and its look while the hole lasts; its `r` is the hole's, in cells. */
  b: Bubble;
  /** The hole's area, m² (0 once shut). */
  area: number;
  /** The area closing a second, m²/s. */
  q: number;
  /** The radius the pocket popped at, m. */
  r0: number;
  /** The liquid standing over where it was, m³, and how fast it is arriving. */
  vol: number;
  dvol: number;
}

/** What a closing needs to know of the liquid and the dish, in metres. */
export interface CloseLiquid { mu: number; sigma: number; rho: number; gap: number; dish: number; cell: number }

/** The pile's footprint radius, m. */
export function pileFoot(r0: number, cell: number): number { return Math.max(LEAST_FOOT * cell, r0); }

/** The pile's height at its middle, m: a pile (1 − r²/F²)² holds a third of its box. */
export function pileHeight(c: BubbleClose, cell: number): number {
  const F = pileFoot(c.r0, cell);
  return (3 * c.vol) / (Math.PI * F * F);
}

/** A pocket of radius `r` cells popped just now, `q` (m²/s) already closing. */
export function openClose(b: Bubble, cell: number, area: number, q: number, r0: number): BubbleClose {
  return { b, area, q, r0: r0 * cell, vol: 0, dvol: 0 };
}

/** Whether a pocket this size leaves anything to see. */
export function closes(r: number): boolean { return r >= LEAST_R; }

/**
 * Every popped pocket on by `dt`: holes shut, piles rise and settle, the
 * settled go. `k` scales the mass of the moving liquid: 1 is nature, 0 a
 * liquid with none (the old creeping plate), above 1 it carries on further.
 */
export function stepCloses(cs: BubbleClose[], dt: number, k: number, lq: CloseLiquid): void {
  const { mu, sigma, rho, gap, dish, cell } = lq;
  const L = dish / 2;
  for (let i = cs.length - 1; i >= 0; i--) {
    const c = cs[i];
    let left = dt;
    if (c.area > 0) {
      const h = dt / PARTS;
      while (left > 1e-12 && c.area > 0) {
        const R = Math.sqrt(c.area / Math.PI);
        const span = Math.max(0.5, Math.log(L / R)) / (2 * Math.PI);
        const M = k * rho * span, D = (12 * mu * span) / (gap * gap);
        // ½ dM/dt = ρq / 8πA, the mass gathering as the rim runs in. Taken at the
        // new speed, so it holds for any step and is the creeping law where k is 0.
        const gather = (k * rho * c.q) / (8 * Math.PI * c.area);
        c.q = (M * c.q + h * ((2 * sigma) / gap + sigma / R)) / (M + h * (D + gather));
        const took = Math.min(h, c.area / c.q);
        c.area = took < h ? 0 : c.area - c.q * h;
        left -= took;
      }
      c.b.r = Math.sqrt(c.area / Math.PI) / cell;
      if (c.area > 0) continue;
      // Shut. What was drawing in goes on arriving.
      c.dvol = c.q * gap;
      c.q = 0;
    }
    const F = pileFoot(c.r0, cell);
    if (k < 1e-6) { cs.splice(i, 1); continue; }
    const mass = (k * rho * Math.max(0.5, Math.log(L / F))) / (2 * Math.PI * gap);
    const w2 = (1.8 * rho * G) / (Math.PI * F * F) / mass;
    const half = (6 * mu) / (k * rho * gap * gap);
    const disc = half * half - w2, root = Math.sqrt(Math.abs(disc));
    let co = 0, sn = 0;
    if (root * left < 1e-6) {
      co = Math.exp(-half * left); sn = co * left;
    } else if (disc < 0) {
      const e = Math.exp(-half * left);
      co = e * Math.cos(root * left); sn = (e * Math.sin(root * left)) / root;
    } else {
      const slow = Math.exp(-(w2 / (half + root)) * left), fast = Math.exp(-(half + root) * left);
      co = 0.5 * (slow + fast); sn = (slow - fast) / (2 * root);
    }
    const v = c.vol, d = c.dvol;
    c.vol = v * (co + half * sn) + d * sn;
    c.dvol = -w2 * sn * v + d * (co - half * sn);
    // Flat, and without the speed to stand up again.
    const flat = FLAT * gap * Math.PI * F * F;
    if (Math.abs(c.vol) < flat && Math.abs(c.dvol) < flat * Math.max(half, Math.sqrt(w2))) cs.splice(i, 1);
  }
}

/** What the piles are read from: the bubbles' field (lib/bubbles.ts). */
export interface PopSource {
  readonly closing: readonly BubbleClose[];
  /** The field's cells across, and one cell in metres. */
  readonly cells: number;
  readonly cellMetres: number;
}

/**
 * The piles as the gap they open, laid through the sheet's channel
 * (fluid/gap.ts), which takes a change of gap as given and answers for no
 * more. As the clock glass does (lib/glassPress.ts), it keeps what the plate
 * holds after its own spring and lays the difference, so the volume that
 * stands in the gap at the end of the step is the pile's, and the volume laid
 * by the time it has settled is nothing. The spring would take back up to a
 * fifth of a step's opening before the solve saw it, so the change is laid
 * that much larger.
 */
export class PopPiles {
  private held: Float32Array | null = null;
  private target: Float32Array | null = null;
  private heldL = 0;
  private i0 = 1; private i1 = 0; private j0 = 1; private j1 = 0;
  /** Cells laid, and the most the gap was opened (gap units): for the checks. */
  laidCells = 0;
  highest = 0;

  /** Whether any gap is still held open. */
  get live(): boolean { return this.i0 <= this.i1; }

  forget(): void {
    this.held?.fill(0);
    this.i0 = this.j0 = 1; this.i1 = this.j1 = 0;
  }

  /**
   * One step. `out` is the sheet's gap change (opening positive), L × L;
   * `from` the bubbles' field; `thin` whether the plate holds the
   * pile itself (a thin gap: its spring pulls to rest plus what is laid here,
   * fluid/gap.ts, PLAN 59-57m) or pulls all of it back to rest, so that what
   * the spring takes is laid again (the old plate).
   * Returns the cells laid.
   */
  step(L: number, from: PopSource, spring: number, thin: boolean, curve: number, out: Float32Array): number {
    if (this.heldL !== L) {
      this.held = new Float32Array(L * L); this.target = new Float32Array(L * L);
      this.heldL = L; this.i0 = this.j0 = 1; this.i1 = this.j1 = 0;
    }
    const held = this.held!, target = this.target!;
    const piles = from.closing, cell = from.cellMetres, scale = L / from.cells;
    let a0 = this.i0, a1 = this.i1, b0 = this.j0, b1 = this.j1;
    let any = false;
    for (let p = 0; p < piles.length; p++) {
      const c = piles[p];
      if (c.area > 0 || c.vol === 0) continue;
      const F = (pileFoot(c.r0, cell) / cell) * scale;
      const top = pileHeight(c, cell) / DISH_GAP_FIELD_METRES;
      const cx = c.b.x * scale, cy = c.b.y * scale;
      const x0 = Math.max(0, Math.ceil(cx - F)), x1 = Math.min(L - 1, Math.floor(cx + F));
      const y0 = Math.max(0, Math.ceil(cy - F)), y1 = Math.min(L - 1, Math.floor(cy + F));
      if (x0 > x1 || y0 > y1) continue;
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const s = 1 - ((x - cx) ** 2 + (y - cy) ** 2) / (F * F);
        if (s > 0) target[x + y * L] += top * s * s;
      }
      if (a0 > a1) { a0 = x0; a1 = x1; b0 = y0; b1 = y1; }
      else { a0 = Math.min(a0, x0); a1 = Math.max(a1, x1); b0 = Math.min(b0, y0); b1 = Math.max(b1, y1); }
      any = true;
    }
    if (a0 > a1) return 0;
    const plain = expNear0(Math.log(Math.max(1e-6, 1 - Math.min(1, Math.max(0, spring)))));
    let n = 0, i0 = L, i1 = -1, j0 = L, j1 = -1;
    for (let y = b0; y <= b1; y++) for (let x = a0; x <= a1; x++) {
      const i = x + y * L;
      let t = target[i];
      target[i] = 0;
      if (t === 0 && held[i] === 0) continue;
      const rest = plateRest((x + 0.5) / L, (y + 0.5) / L, curve);
      // Never opened past twice its rest, nor drawn down past half of it: a pile taller than the gap has spread.
      t = Math.min(rest, Math.max(-0.5 * (rest - GAP_FLOOR), t));
      const keep = thin ? 1 : plain;
      // What it takes, before the spring, to end the step at t. A spring that gives nothing back in a step cannot be led.
      const u = keep > 0.2 ? t / keep : t;
      out[i] += u - held[i];
      held[i] = keep > 0.2 ? t : t * keep;
      n++;
      if (t > this.highest) this.highest = t;
      if (held[i] !== 0) { if (x < i0) i0 = x; if (x > i1) i1 = x; if (y < j0) j0 = y; if (y > j1) j1 = y; }
    }
    if (any || i1 >= 0) { this.i0 = i0; this.i1 = i1; this.j0 = j0; this.j1 = j1; } else { this.i0 = this.j0 = 1; this.i1 = this.j1 = 0; }
    if (this.i1 < this.i0) { this.i0 = this.j0 = 1; this.i1 = this.j1 = 0; }
    this.laidCells += n;
    return n;
  }
}

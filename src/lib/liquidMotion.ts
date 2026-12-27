/**
 * How the liquid moves, in the contract's units (`docs/link.md`, PLAN 61a-4).
 *
 * The velocity field is solved in plate widths per unit of advection
 * displacement (`stepDisplacement`). On a dish with a wall, the plain mean of
 * the velocity and the plain mean of the curl both vanish, so `turning` is the
 * rigid-disc angular rate that carries the liquid's spin about the middle
 * (Σ(x·v − y·u) / Σ(x² + y²), turns a minute, positive anticlockwise as the
 * audience sees it) and `drift` is the velocity weighted by dye density (where
 * the colour is going, plate widths a second; 0 when no dye sits on the glass).
 */
import { hypot } from './hypot';
import { rimMask } from './rimMask';

/** One plate's motion, or all live layers combined into one (docs/link.md). */
export interface PlateMotion {
  /** Mean flow speed over the glass (dish on a thin gap, else full plate), plate widths a second. */
  speed: number;
  /** Rigid-disc spin rate about the middle, turns a minute (+ anticlockwise as seen by the audience). */
  turning: number;
  /** Dye-weighted mean velocity across the wall (+ right), plate widths a second. */
  driftX: number;
  /** Dye-weighted mean velocity across the wall (+ up), plate widths a second. */
  driftY: number;
}

/** One layer's motion reading, with how full it is and how far its dish has turned. */
export interface LayerMotion extends PlateMotion {
  /** How much of the glass its dye covers (0..1). */
  fill: number;
  /** Dish turn in radians, anticlockwise as the audience sees it. */
  angle?: number;
}

const TURNS_PER_MIN = 60 / (2 * Math.PI);

/**
 * Convert the GPU reduction's 7 sums (`[spin, arm, fast, cells, ink, dx, dy]`)
 * and the step's displacement-per-second scale (`perUnit`) into `PlateMotion`.
 * Writes into `out` when supplied so the frame path allocates nothing.
 */
export function motionFromSums(f: ArrayLike<number>, perUnit: number, out?: PlateMotion): PlateMotion {
  const spin = f[0], arm = f[1], fast = f[2], cells = f[3];
  const ink = f[4], dx = f[5], dy = f[6];
  const speed = cells > 0 ? (fast / cells) * perUnit : 0;
  const turning = arm > 0 ? (spin / arm) * perUnit * TURNS_PER_MIN : 0;
  const driftX = ink > 1e-6 ? (dx / ink) * perUnit : 0;
  const driftY = ink > 1e-6 ? (dy / ink) * perUnit : 0;
  if (out) {
    out.speed = speed;
    out.turning = turning;
    out.driftX = driftX;
    out.driftY = driftY;
    return out;
  }
  return { speed, turning, driftX, driftY };
}

/**
 * Reduce a CPU-side mirror (`dyeA`, `vx`, `vy`, row-major `n × n`) straight into
 * `PlateMotion`. Matches the GPU reduction in `src/gpu/wgsl/stats.ts`:
 * drift sums over the whole grid, while `speed` and `turning` stay inside the
 * circular rim (`rimMask(n)`) on a thin gap.
 */
export function motionFromGrid(
  dyeA: ArrayLike<number>,
  vx: ArrayLike<number>,
  vy: ArrayLike<number>,
  n: number,
  thinGap: boolean,
  perUnit: number,
  out?: PlateMotion,
): PlateMotion {
  const rim = thinGap ? rimMask(n) : null;
  let spin = 0, arm = 0, fast = 0, cells = 0, ink = 0, dx = 0, dy = 0;
  for (let j = 0; j < n; j++) {
    const y = (j + 0.5) / n - 0.5;
    const y2 = y * y;
    const row = j * n;
    for (let i = 0; i < n; i++) {
      const idx = row + i;
      const u = vx[idx], v = vy[idx];
      const a = dyeA[idx];
      ink += a;
      dx += a * u;
      dy += a * v;
      if (rim && !rim[idx]) continue;
      const x = (i + 0.5) / n - 0.5;
      spin += x * v - y * u;
      arm += x * x + y2;
      fast += hypot(u, v);
      cells++;
    }
  }
  const speed = cells > 0 ? (fast / cells) * perUnit : 0;
  const turning = arm > 0 ? (spin / arm) * perUnit * TURNS_PER_MIN : 0;
  const driftX = ink > 1e-6 ? (dx / ink) * perUnit : 0;
  const driftY = ink > 1e-6 ? (dy / ink) * perUnit : 0;
  if (out) {
    out.speed = speed;
    out.turning = turning;
    out.driftX = driftX;
    out.driftY = driftY;
    return out;
  }
  return { speed, turning, driftX, driftY };
}

/**
 * Combine live layers' motion readings into one reading for the wall
 * (`docs/link.md`). Weighted by each layer's `fill`; when no layer holds dye,
 * all layers count equally. Only `drift` turns with each dish's `angle`
 * (radians, anticlockwise as the audience sees it); `speed` and `turning` stay
 * in the dish's frame.
 */
export function motionOf(layers: readonly LayerMotion[], out?: PlateMotion): PlateMotion | null {
  const count = layers.length;
  if (count === 0) return null;
  let totalFill = 0;
  for (let i = 0; i < count; i++) {
    const f = layers[i].fill;
    if (Number.isFinite(f) && f > 0) totalFill += f;
  }
  const equal = totalFill <= 0;
  let speed = 0, turning = 0, driftX = 0, driftY = 0;
  for (let i = 0; i < count; i++) {
    const l = layers[i];
    const f = Number.isFinite(l.fill) && l.fill > 0 ? l.fill : 0;
    const w = equal ? 1 / count : f / totalFill;
    if (w <= 0) continue;
    speed += w * l.speed;
    turning += w * l.turning;
    const a = l.angle ?? 0;
    const c = Math.cos(a), s = Math.sin(a);
    driftX += w * (l.driftX * c - l.driftY * s);
    driftY += w * (l.driftX * s + l.driftY * c);
  }
  if (out) {
    out.speed = speed;
    out.turning = turning;
    out.driftX = driftX;
    out.driftY = driftY;
    return out;
  }
  return { speed, turning, driftX, driftY };
}

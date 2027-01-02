/**
 * Cornstarch in the shaken dish (PLAN 34a-22d): the numbers and the one law
 * behind the holes and the fingers. The field is gpu/cornstarchPlate.ts, the
 * kernels gpu/wgsl/cornstarch.ts, the check `npm run cornstarch`.
 *
 * What is seen. Merkt, Deegan, Goldman, Rericha & Swinney (PRL 92, 184501,
 * 2004) shook half a centimetre of cornstarch and water straight up and down.
 * A flat layer stays flat. Poke it, more than about half way down, and under
 * about 10 g the dent closes; over it the dent stays open, round, for as long
 * as anyone watched (millions of shakes); harder still its rim rises and
 * grows fingers that wander over the dish. Water shaken the same closes every
 * time: in water the liquid runs back into a hole while the dish pushes up as
 * easily as it runs out while the dish drops away, and it weighs more on the
 * way in.
 *
 * Why it happens. In cornstarch the two are not as easy. Under a hard push
 * the grains are forced into contact and lock; under a soft one they slide
 * past each other on a film of water (Wyart & Cates, PRL 112, 098302, 2014).
 * Shaken at more than 1 g the layer is heavier than at rest for half the
 * cycle, when its weight drives it INTO a hole, and upside-down heavy for
 * part of the other half, when it is driven OUT, and that push is the gentler
 * of the two by 1 g each way. So there is a range of slopes where the way in
 * is locked and the way out runs. Deegan (PRE 81, 036319, 2010) finds the
 * same root, a stress that is not the same going up as coming down.
 *
 * So nothing here knows what a hole or a finger is. The layer's height moves
 * by the flow its own weight and its surface tension drive through a depth of
 * a liquid with Wyart and Cates's curve, worked at six moments of the shake
 * and averaged (gpu/wgsl/cornstarch.ts has the sum). Measured on a 5 mm layer
 * at Merkt's 120 Hz before any of it was on the GPU: a dent 80% deep closed
 * at 6 g, held at 10 g and grew at 17 g, with no number fitted to that.
 */

/** Cells across the dish: the water's own grid (wgsl/faraday.ts), so the plate reads either dish the same way. */
export const CORN_N = 256;
/** The layer at rest, metres: Merkt's half centimetre. */
export const CORN_DEPTH = 5e-3;
/** The mix's density, kg/m^3, and its water's surface tension, N/m. */
export const CORN_RHO = 1200;
export const CORN_SIGMA = 0.07;
/**
 * How thick it is while it still runs, Pa s. Cornstarch mixes are measured
 * from about 0.1 to several Pa s there, by how much starch and how long it
 * stood; the thin end is used, because it sets only how fast the shapes come
 * (a hole opens in a second or two, not ten) and not which shapes come.
 */
export const CORN_ETA = 0.1;
/** The stress that starts to force grains together, Pa: 3 to 10 for cornstarch. */
export const CORN_LOCK_STRESS = 5;
/** The share of grains at which rough contacts lock the mix, and at which even smooth ones do. */
export const CORN_PHI_ROUGH = 0.56;
export const CORN_PHI_SMOOTH = 0.64;
/** The film the grains leave on the glass in a hole, metres: never quite dry. */
export const CORN_FILM = 5e-5;
/** One shake for the water's dial is this many for the cornstarch's (cornShake). */
export const CORN_SHAKE_GAIN = 10;
/** The most the dish is shaken, g: past it Merkt's layer leaves the plate. */
export const CORN_SHAKE_MAX = 20;
/**
 * The puff of air a kick is (Merkt's dish was started with one): its radius,
 * metres, which leaves a dent 9 mm across at half its depth, and the kick
 * (lib/squish.ts kickDepth) whose puff reaches the bottom.
 */
export const CORN_PUFF_RADIUS = 8e-3;
export const CORN_PUFF_FULL = 1e-3;
/** The radius of a push as the kernel lays it, for a bowl of radius 1: the same width at half its depth. */
export const CORN_BOWL = 0.96;
/** The moments of half a shake the flow is averaged over (the other half is the same run back). */
export const CORN_PHASES = 6;
/** Entries in the table of the flow's ease, and the stresses it runs between, Pa. */
export const CORN_TABLE = 256;
export const CORN_STRESS_LO = 1e-2;
export const CORN_STRESS_HI = 1e4;

/** Whether the dish on the shaker holds cornstarch: Shear Thickening up and the Shaker on. */
export function cornOn(thickening: number | undefined, hz: number | undefined): boolean {
  return (thickening ?? 0) > 0 && (hz ?? 0) > 0;
}

/**
 * The share of the mix that is grains, by Shear Thickening. At nothing it is
 * 0.50, which thickens and never locks; from about a half (0.55) up it can
 * lock solid; 0.60 at the top locks at the first hard push.
 */
export function cornPhi(thickening: number): number {
  const t = Math.max(0, Math.min(1, Number.isFinite(thickening) ? thickening : 0));
  return 0.5 + 0.1 * t;
}

/**
 * How hard the dish is shaken, g, by the Shake dial. The dial was made for
 * water, whose waves stand at a few tenths of a g, and stops at 2; cornstarch
 * does nothing until several g. So with cornstarch in the dish the same dial
 * runs ten times as far. (A shortcut of the desk's and not of the physics:
 * the dial's own readout still says the water's number, PLAN 34a-22d-1.)
 */
export function cornShake(dial: number): number {
  return Math.max(0, Math.min(CORN_SHAKE_MAX, (Number.isFinite(dial) ? dial : 0) * CORN_SHAKE_GAIN));
}

/** How freely the mix runs at a stress, 1 where no grains touch and 0 where it is locked (Wyart & Cates). */
export function cornFluidity(stress: number, phi: number): number {
  const touching = stress > 0 ? Math.exp(-CORN_LOCK_STRESS / stress) : 0;
  const jam = CORN_PHI_ROUGH * touching + CORN_PHI_SMOOTH * (1 - touching);
  const room = Math.max(0, 1 - phi / jam), rest = 1 - phi / CORN_PHI_SMOOTH;
  return (room / rest) ** 2;
}

/**
 * The flow through the whole depth, over what a plain liquid of CORN_ETA
 * would carry, at each stress on the floor (log spaced, CORN_TABLE of them).
 * The stress falls to nothing at the free surface, so a layer locked at the
 * floor still slides where it is soft above: m(T) = 3/T^3 times the integral
 * of s^2 fluidity(s) from 0 to T.
 */
export function cornTable(phi: number, out = new Float32Array(CORN_TABLE)): Float32Array {
  const lo = Math.log(CORN_STRESS_LO), step = (Math.log(CORN_STRESS_HI) - lo) / (CORN_TABLE - 1);
  // Sixteen finer steps an entry: the curve's own bend is a tenth of an entry wide where it locks.
  const fine = 16;
  let sum = CORN_STRESS_LO ** 3 / 3, s = CORN_STRESS_LO, f = s * s * cornFluidity(s, phi);
  out[0] = 1;
  for (let i = 1; i < CORN_TABLE; i++) {
    for (let j = 1; j <= fine; j++) {
      const s2 = Math.exp(lo + step * (i - 1 + j / fine)), f2 = s2 * s2 * cornFluidity(s2, phi);
      sum += 0.5 * (f + f2) * (s2 - s);
      s = s2; f = f2;
    }
    out[i] = (3 * sum) / s ** 3;
  }
  return out;
}

/** The table read at a stress, as the kernel reads it. */
export function cornEase(table: Float32Array, stress: number): number {
  const lo = Math.log(CORN_STRESS_LO), step = (Math.log(CORN_STRESS_HI) - lo) / (CORN_TABLE - 1);
  const p = Math.max(0, Math.min(CORN_TABLE - 1.001, (Math.log(Math.max(stress, CORN_STRESS_LO)) - lo) / step));
  const i = Math.floor(p), w = p - i;
  return table[i] * (1 - w) + table[i + 1] * w;
}

/**
 * How much of the shake reaches the floor as a steady push would: a deep or
 * thin-running layer shaken fast lags its own weight, and its inertia takes
 * the rest up (Stokes's layer under a free surface, |tanh q / q| with
 * q = h sqrt(i w rho / eta)). It is why Merkt's dish needs 10 g at 120 Hz.
 */
export function cornReach(depth: number, hz: number): number {
  const a = Math.max(1e-3, Math.min(20, depth * Math.sqrt((Math.PI * hz * CORN_RHO) / CORN_ETA)));
  const c = Math.cosh(2 * a), k = Math.cos(2 * a);
  return Math.sqrt((c - k) / (c + k)) / (a * Math.SQRT2);
}

/**
 * The flow down a slope, averaged over a shake, as a share of what the same
 * slope of a plain liquid at rest would carry: under nought it runs UP the
 * slope, out of the hole. Surface tension aside; for the check, and to say
 * where a look's dials stand.
 */
export function cornDownhill(slope: number, depth: number, shakeG: number, hz: number, table: Float32Array, phases = CORN_PHASES): number {
  const reach = shakeG * cornReach(depth, hz);
  let sum = 0;
  for (let j = 0; j < phases; j++) {
    const w = 1 + reach * Math.cos((Math.PI * (j + 0.5)) / phases);
    sum += w * cornEase(table, CORN_RHO * 9.81 * Math.abs(w) * slope * depth);
  }
  return sum / phases;
}

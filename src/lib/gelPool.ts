/**
 * A pool of indicator in Chemical Clock's gel, at the gel's own strength: the
 * one shape both the look's seed (sim/fluidSimulation.ts, its 'chemical-clock'
 * lay) and the resting hand (engine/frame/stepRest.ts, PLAN 12-tv-loops-5n)
 * lay, so fresh colour on a resting dish is exactly the colour the dish began
 * with.
 *
 * What was reported. Left with no music, Chemical Clock's coloured pools are
 * stirred by the dish's turn (Rotation 0.22) into one purple wash by minute 4
 * to 6, and from then on all that reads is the blue of its reaction's waves
 * over that wash, the "blue maze" (the owner's MacBook Pro, 20 minutes at 768,
 * 2026-12-14: stills every two minutes, vivid red, green and blue swirls at 2
 * minutes, a uniform wash from 6). The resting hand's first try fed it as it
 * feeds every dish, with dropper drops, and that was worse: the gel (Global
 * Speed 0.027, Thick) never carries a drop off, a dropper's drop is
 * concentrate, and through the lamp (light through dye, Beer and Lambert,
 * transmission exp(-absorbance x amount)) a pool that strong is near black:
 * hard black discs, the frame's grey 57-63 down to 35-38 by minute 16. So the
 * dropper was taken off a reaction's dish (#1605) and the dish faded as before.
 *
 * Why this shape. A gel holds its indicator in place, and what moves it is
 * diffusion alone: a spot of solute soaked into a gel spreads as a Gaussian
 * whose width grows as the square root of time (sigma^2 = 2 D t, Fick). The
 * seed lays the dish's pools that way, already soaked in, each at a peak of
 * GEL_POOL_PEAK in splatBlob's units, which with the look's Exposure 0.58
 * keeps the lamp shining through (PLAN 28i-2: seed mean about 0.68 against a
 * budget of 0.75). A person keeping a gel dish alive adds the same stock the
 * dish was made from, a pipette of it left to soak in, never a concentrate.
 * So the hand's fresh pool is the seed's own: the same Gaussian, the same
 * peak, on the same ring of places the seed laid its six, in one of the
 * look's own colours. The dish's turn then stirs it into new swirls as it
 * stirred the first ones.
 *
 * What is still a shortcut. The wash forms because the dish turns and mixes,
 * which is the look's, and because every look's dye fades uniformly (the
 * regulator's named fade, PLAN 18g, 12-tv-loops-5k); a gel's indicator does
 * not fade. This pool counters the mixing the way an artist would; the fade
 * is 5k's.
 */
import { GRID_SCALE } from '../sim/constants';

/** A pool's width, the Gaussian's sigma in splatBlob's 128-grid units (times GRID_SCALE in cells). */
export const GEL_POOL_R = 12;
/** A pool's peak amount, at its centre (the seed's strength). */
export const GEL_POOL_PEAK = 1.55;
/** The ring the seed lays its six pools on, as a share of the plate across (x) and down (y) from its centre. */
export const GEL_RING_X = 0.24;
export const GEL_RING_Y = 0.2;

/** What a pool is laid into: the plate's own `addDensity` (dye in grid cells), and its size in cells. */
export interface GelDish {
  size: number;
  addDensity(x: number, y: number, amount: number, r: number, g: number, b: number): void;
}

/**
 * Lay one pool centred on (cx, cy) cells in colour `c`: splatBlob's Gaussian
 * (the seed's), over a round window wide enough that it has died away at its
 * edge, nothing under a hundredth of the peak. Returns the dye laid.
 */
export function layGelPool(dish: GelDish, cx: number, cy: number, c: { r: number; g: number; b: number },
  radius = GEL_POOL_R, peak = GEL_POOL_PEAK): number {
  const sigma = radius * GRID_SCALE;
  const reach = Math.ceil(sigma * 2.6), reach2 = reach * reach;
  const x0 = Math.floor(cx), y0 = Math.floor(cy), n = dish.size;
  let laid = 0;
  for (let dy = -reach; dy <= reach; dy++) {
    for (let dx = -reach; dx <= reach; dx++) {
      const d2 = dx * dx + dy * dy;
      if (d2 > reach2) continue;
      const x = x0 + dx, y = y0 + dy;
      if (x < 1 || x >= n - 1 || y < 1 || y >= n - 1) continue;
      const w = Math.exp(-d2 / (2 * sigma * sigma));
      if (w < 0.01) continue;
      dish.addDensity(x, y, peak * w, c.r, c.g, c.b);
      laid += peak * w;
    }
  }
  return laid;
}

/** The seed's ring at angle `a` (radians), in cells of a `size` grid, written into `out`. */
export function gelRingPoint(a: number, size: number, out: { x: number; y: number }): void {
  out.x = size / 2 + Math.cos(a) * size * GEL_RING_X;
  out.y = size / 2 + Math.sin(a) * size * GEL_RING_Y;
}

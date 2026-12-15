/**
 * A pool of indicator in Chemical Clock's gel, at the gel's own strength: the
 * shape the look's seed lays (sim/fluidSimulation.ts, its 'chemical-clock'
 * lay), and the resting hand's feed for the gel as it was tried (PLAN
 * 12-tv-loops-5n to 5n-d) and taken back (below, "Taken back"): the soak and
 * the room stay here, held by `npm run restingdish`, for 5n-e.
 *
 * Taken back (2026-12-15). Four 20-minute films on the MacBook Pro at 768,
 * untended / laid whole / soaked in / only what was lost: mean light over
 * minutes 7-20 55 / 44 / 41 / 44, near black 0 / 15 / 12 / 11 %, least
 * minute light 0.93 / 0.75 / 0.78 / 0.75 (bar 0.8). Every fresh pool went
 * near black as it soaked into the wash, whatever the dish held, so the
 * pool itself reads wrong under this lamp, by its strength or by its colour
 * over the wash's; stepRest no longer feeds a reaction's dish until 5n-e
 * measures which on the lab.
 *
 * What the lab found (5n-e, `npm run gelpool`): neither, first. Under Beer
 * and Lambert a pool keeps its contrast on the wash in every colour; the
 * look's Exposure stretches dye above the plate's film level by a gain that
 * sits at its ceiling (9.1) on a flat wash, so a fresh pool reads about nine
 * times its strength (sim/filmExposure.ts). The feed waits on 5n-g, an
 * exposure of the light rather than of the dye, and its dyes on 5n-h.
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
 * How it soaks in (12-tv-loops-5n-c). The first version laid the whole
 * pool in one step on top of whatever the gel already held, and the MacBook
 * Pro's 20-minute film (2026-12-15) showed what that does: about once a
 * minute a soft patch of 16 to 36 % of the frame went near black in a single
 * frame (20 jumps in 20 minutes), the stock's 1.55 on top of the wash under
 * the lamp, and 15 to 20 % of the frame near black in most minutes as pools
 * piled up (least minute's light 0.75 of the first, against a bar of 0.8).
 * A gel soaked with stock does neither: the indicator diffuses in from the
 * stock, so each place approaches the stock's own concentration at a rate set
 * by the diffusion, dc/dt = (c_stock - c) / tau, and never passes it. So the
 * hand's pool is laid as that: a share 1 - e^(-dt/tau) of what each cell
 * still lacks of the stock's Gaussian (none where the gel already holds as
 * much), a quarter second at a time for GEL_SOAK_S, and it is put where the
 * ring's gel holds the least (gelPlace), as a person adds stock where the
 * dish has gone thin, not on a pool already there.
 *
 * How much (12-tv-loops-5n-d). Soaked in, the flashes were gone, but the
 * second film was the dimmest of the three (2026-12-15, the MacBook Pro, 768:
 * light over minutes 7 to 20 averaged 41 against the untended dish's 55,
 * least minute 0.78 of the first; 12 % of the frame near black against 0 %).
 * The hand added stock about once a minute whatever the dish held, so the gel
 * kept more indicator than it was ever made with, and under the lamp more
 * dye is less light (Beer and Lambert). A dish has the indicator it was made
 * with; what an artist adds back is what has been lost. So the hand adds
 * stock only while the dish holds under GEL_ROOM of what the seed laid
 * (`fill`, the plate's mean dye against the look's target, 1 = as laid), and
 * stops soaking once it holds as much as it was laid with. Fresh colour then
 * replaces what fades rather than piling on it.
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

/** The soak's time constant (seconds): a pool reaches 63 % of the stock in one, 95 % in three. */
export const GEL_SOAK_TAU_S = 4;
/** How long the hand soaks one pool in (three time constants), and how often it lays a share. */
export const GEL_SOAK_S = 12;
export const GEL_SOAK_EVERY_S = 0.25;
/** How many places on the ring the hand weighs before it adds stock to the thinnest. */
export const GEL_PLACES = 12;

/** The share of the seed's dye under which the dish is given stock (fill, 1 = as laid). */
export const GEL_ROOM = 0.85;

/** Whether a dish holding `fill` of what its seed laid is given a fresh pool, and whether a pool soaking in goes on. */
export const gelFeeds = (fill: number): boolean => fill < GEL_ROOM;
export const gelSoaks = (fill: number): boolean => fill < 1;

/** What a pool is laid into: the plate's own `addDensity` (dye in grid cells), and its size in cells. */
export interface GelDish {
  size: number;
  addDensity(x: number, y: number, amount: number, r: number, g: number, b: number): void;
}

/**
 * Lay one pool centred on (cx, cy) cells in colour `c`: splatBlob's Gaussian
 * (the seed's), over a round window wide enough that it has died away at its
 * edge, nothing under a hundredth of the peak. With `held` (the gel's dye a
 * cell, the plate's readback), `share` of what each cell still lacks of the
 * Gaussian, none where it holds as much: one soak step. Returns the dye laid.
 */
export function layGelPool(dish: GelDish, cx: number, cy: number, c: { r: number; g: number; b: number },
  radius = GEL_POOL_R, peak = GEL_POOL_PEAK, held: ArrayLike<number> | null = null, share = 1): number {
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
      const a = held ? share * Math.max(0, peak * w - held[x + y * n]) : peak * w;
      if (!(a > 1e-6)) continue;
      dish.addDensity(x, y, a, c.r, c.g, c.b);
      laid += a;
    }
  }
  return laid;
}

/** The seed's ring at angle `a` (radians), in cells of a `size` grid, written into `out`. */
export function gelRingPoint(a: number, size: number, out: { x: number; y: number }): void {
  out.x = size / 2 + Math.cos(a) * size * GEL_RING_X;
  out.y = size / 2 + Math.sin(a) * size * GEL_RING_Y;
}

/**
 * The place on the seed's ring where the gel holds the least dye under a
 * pool's core (within one sigma), of GEL_PLACES evenly round it from the
 * angle `u` turns, written into `out`. Returns what it holds there, a cell.
 */
export function gelPlace(held: ArrayLike<number>, size: number, u: number, out: { x: number; y: number }): number {
  const sigma = GEL_POOL_R * GRID_SCALE, r = Math.ceil(sigma), p = { x: 0, y: 0 };
  let best = Infinity;
  for (let k = 0; k < GEL_PLACES; k++) {
    gelRingPoint((u + k / GEL_PLACES) * Math.PI * 2, size, p);
    const x0 = Math.floor(p.x), y0 = Math.floor(p.y);
    let sum = 0, cells = 0;
    for (let dy = -r; dy <= r; dy += 2) {
      for (let dx = -r; dx <= r; dx += 2) {
        const x = x0 + dx, y = y0 + dy;
        if (dx * dx + dy * dy > r * r || x < 1 || x >= size - 1 || y < 1 || y >= size - 1) continue;
        sum += held[x + y * size]; cells++;
      }
    }
    const mean = cells > 0 ? sum / cells : Infinity;
    if (mean < best) { best = mean; out.x = p.x; out.y = p.y; }
  }
  return best;
}

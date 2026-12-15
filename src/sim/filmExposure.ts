/**
 * The plate's film level and gain (the Exposure setting, and every macro
 * close-up): read once a frame from the dye the CPU holds (engine/frame/
 * macro.ts) and handed to the plate shader, where dye under the level reads
 * as bare ground and the density above it is stretched by the gain
 * (`exposed`, gpu/wgsl/plate/shared.ts).
 *
 * Moved here unchanged from the frame (PLAN 12-tv-loops-5n-e), so the lab
 * reads a plate's level the way the app does: `npm run gelpool` found that
 * this stretch, not the pool's strength or its colour, is what turns Chemical
 * Clock's fresh pools near black on its wash. On a flat wash the level sits
 * at the wash and the gap to the near-peak is under its floor, so the gain is
 * at its ceiling, 3.2 / 0.35 = 9.1: a fresh pool's every unit above the wash
 * is read as nine. A camera's exposure scales light; this scales dye, which
 * Beer and Lambert never do, and it is PLAN 12-tv-loops-5n-g to replace it.
 */
import { FILM_BIN_SCALE, FILM_BINS } from './constants';

/** Where the densest seventh of the plate begins (the level) and where its densest thirtieth does (the near-peak), in dye units. */
export interface FilmLevels { level: number; peakBin: number }

/**
 * Read the plate's dye (`density`, a `size` × `size` grid, as FluidSimulation's
 * `readDensity`) every third cell inside its edge into `bins` (FILM_BINS long,
 * filled here), and walk down from the densest bin to the paint/ground split
 * (14 % of the samples) and the near-peak (3 %).
 */
export function filmLevels(density: ArrayLike<number>, size: number, bins: { length: number; [i: number]: number; fill(v: number): unknown }): FilmLevels {
  if (density.length < size * size) throw new Error(`filmLevels: ${density.length} cells for a ${size}² grid`);
  bins.fill(0);
  let samples = 0;
  for (let j = 1; j < size - 1; j += 3) {
    for (let i = 1; i < size - 1; i += 3) {
      const d = density[i + j * size];
      const b = d <= 0 ? 0 : Math.min(FILM_BINS - 1, (d * FILM_BIN_SCALE) | 0);
      bins[b]++;
      samples++;
    }
  }
  const paintCount = samples * 0.14;
  const peakCount = samples * 0.03;
  let acc = 0, levelBin = 0, peakBin = FILM_BINS - 1;
  for (let b = FILM_BINS - 1; b >= 0; b--) {
    acc += bins[b];
    if (acc >= peakCount && peakBin === FILM_BINS - 1) peakBin = b;
    if (acc >= paintCount) { levelBin = b; break; }
  }
  return { level: levelBin / FILM_BIN_SCALE, peakBin };
}

/**
 * The gain the level is slewed toward: the range from the level to the
 * near-peak stretched onto 3.2 units, the range floored at 0.35 so a flat
 * histogram does not ask for an endless gain (which is the ceiling a flat
 * wash sits at, 9.1). `level` may have been lowered by the frame first
 * (zoomed in, never above what is in view).
 */
export function filmGainOf(level: number, peakBin: number): number {
  const peak = Math.max(level + 0.35, peakBin / FILM_BIN_SCALE);
  return 3.2 / (peak - level);
}

import { placeBlob, type Opening } from './openingPicture';
import { layThread, newNeedle, strike, strokeOn, NEEDLE_S } from '../lib/needleStroke';

/** How many threads Glow Ink opens on: about what a verse of drums keeps in the dish. */
const OPENING_THREADS = 8;

/**
 * Glow Ink's opening (PLAN 62-1): threads drawn by the look's own needle,
 * so the dish opens as it will be played and not as round drops a needle
 * never made. Each is a whole stroke at once, dipped in the next of the
 * look's dyes, a little off the middle and of its own strength; `rand` says
 * where, so no two openings are alike. The look's Opening Variety moves each
 * thread whole, by where its middle stands (`opening`, openingPicture.ts): a
 * thread mapped cell by cell would open gaps wherever the map stretches.
 */
export function layNightThreads(
  S: number, rand: () => number, col: (i: number) => { r: number; g: number; b: number },
  dye: (x: number, y: number, amount: number, c: { r: number; g: number; b: number }) => void,
  opening: Opening | null = null,
): void {
  const nd = newNeedle(), n0 = 1 + Math.floor(rand() * 512), R = S / 2, at = new Float64Array([0, 0, 1]);
  for (let i = 0; i < OPENING_THREADS; i++) {
    at[0] = S * (0.5 + 0.44 * (rand() - 0.5)); at[1] = S * (0.5 + 0.44 * (rand() - 0.5));
    let reach = R * (0.35 + 0.4 * rand());
    if (opening) { placeBlob(opening, S, at[0], at[1], at); reach *= at[2]; }
    const cx = at[0], cy = at[1];
    strike(nd, n0 + i, 0.5 + 0.5 * rand(), cx, cy, reach);
    const c = col(i);
    while (strokeOn(nd, NEEDLE_S / 48, cx, cy, reach)) layThread({ dye }, nd, reach, S, 1, c);
  }
}

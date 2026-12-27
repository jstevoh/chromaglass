import { layThread, newNeedle, strike, strokeOn, NEEDLE_S } from '../lib/needleStroke';

/** How many threads Glow Ink opens on: about what a verse of drums keeps in the dish. */
const OPENING_THREADS = 11;

/**
 * Glow Ink's opening (PLAN 62-1): threads drawn by the look's own needle,
 * so the dish opens as it will be played and not as round drops a needle
 * never made. Each is a whole stroke at once, dipped in the next of the
 * look's dyes, a little off the middle and of its own strength; `rand` says
 * where, so no two openings are alike.
 */
export function layNightThreads(
  S: number, rand: () => number, col: (i: number) => { r: number; g: number; b: number },
  dye: (x: number, y: number, amount: number, c: { r: number; g: number; b: number }) => void,
): void {
  const nd = newNeedle(), n0 = 1 + Math.floor(rand() * 512), R = S / 2;
  for (let i = 0; i < OPENING_THREADS; i++) {
    const cx = S * (0.5 + 0.24 * (rand() - 0.5)), cy = S * (0.5 + 0.24 * (rand() - 0.5)), reach = R * (0.5 + 0.35 * rand());
    strike(nd, n0 + i, 0.5 + 0.5 * rand(), cx, cy, reach);
    const c = col(i);
    while (strokeOn(nd, NEEDLE_S / 48, cx, cy, reach)) layThread({ dye }, nd, reach, S, 1, c);
  }
}

/**
 * The disc an area cord's heat or dye is laid over (PLAN 50c-7c-7): every
 * cell within R of the hand, weighted by `areaWeight`, off the plate's
 * border. Beside lib/areaCords.ts, whose `AreaHands.lay` calls it, because
 * that file is past the size warning (CLAUDE.md "Size").
 */
import { areaWeight, type AreaSink } from './areaCords.ts';

/*
  Every cell of a disc of radius R (cells) round (cx, cy), with its weight,
  off the plate's border: heat into it (`discHeat`) or dye (`discDye`).

  The loop written once per target, not one `disc` that called back an arrow
  for every cell (PLAN 50c-7c-7, as squishDisc was in 46j). With the heat's
  and the dye's arrows both reaching `disc`'s one call site, V8 inlined
  neither, and every weight passed to them was a new heap number: Poster's
  bass heat cord alone made 26 KB a step, at up to 120 steps a second.

  `Math.sqrt(dx * dx + dy * dy)`, not `Math.hypot`: hypot boxes its two
  arguments on every call (a test of the disc alone made 213 KB a call pair
  with it, 59 KB without) and guards an overflow a plate's few hundred cells
  never reach. The two can differ in the last bit; areaWeight is a smooth
  fall-off of that distance, so a last-bit change moves a weight by about
  1e-16 of itself, and `npm run eargc`'s dye line holds that the heat and dye
  laid match hypot's to 1e-12.
*/
export function discHeat(sink: AreaSink, cx: number, cy: number, R: number, size: number, k: number): void {
  const x0 = Math.max(1, Math.floor(cx - R)), x1 = Math.min(size - 2, Math.ceil(cx + R));
  const y0 = Math.max(1, Math.floor(cy - R)), y1 = Math.min(size - 2, Math.ceil(cy + R));
  for (let y = y0; y <= y1; y++) {
    const dy = y + 0.5 - cy;
    for (let x = x0; x <= x1; x++) {
      const dx = x + 0.5 - cx;
      const w = areaWeight(Math.sqrt(dx * dx + dy * dy), R);
      if (w > 0) sink.heat(x, y, k * w);
    }
  }
}

export function discDye(sink: AreaSink, cx: number, cy: number, R: number, size: number, k: number, rgb: { r: number; g: number; b: number }): void {
  const x0 = Math.max(1, Math.floor(cx - R)), x1 = Math.min(size - 2, Math.ceil(cx + R));
  const y0 = Math.max(1, Math.floor(cy - R)), y1 = Math.min(size - 2, Math.ceil(cy + R));
  for (let y = y0; y <= y1; y++) {
    const dy = y + 0.5 - cy;
    for (let x = x0; x <= x1; x++) {
      const dx = x + 0.5 - cx;
      const w = areaWeight(Math.sqrt(dx * dx + dy * dy), R);
      if (w > 0) sink.dye(x, y, k * w, rgb);
    }
  }
}

/**
 * Which rung a wall opens on when it takes over from a wall of another size
 * (PLAN 13-native-1h-2o).
 *
 * What was read. On a Mac with a 4K projector (2026-12-25) the plate had
 * fallen to half of the 4K wall each way, 1920x1080, and missed frames even
 * there, so half was the right size for that GPU. The projector then changed
 * to 1920x1080, and the plate was drawn at 960x540 and enlarged, for the whole
 * half minute it stayed there, at 59 frames a second: soft, and with most of
 * the GPU's time to spare.
 *
 * Why. A rung on a wall is a share of that wall's pixels, and the feed keeps
 * the rung it is on when the wall changes size (`governor.ts`). Half of a
 * smaller wall is a smaller picture: 0.5 of 3840x2160 is 1920x1080, 0.5 of
 * 1920x1080 is 960x540, a quarter of what the same GPU was drawing a moment
 * before. The climb back is the governor's slow one, over ten seconds a rung,
 * so a show that changes projector mode is soft for half a minute.
 *
 * What this does. On a smaller wall it opens on the largest share, on the same
 * grid, that draws no more pixels than the last wall was drawn with. Same
 * grid, same pixels: the frame costs what it cost, so no price is guessed and
 * nothing is tried that was not already being done. And because that is a
 * choice made for the smaller wall, a wall as large as the first undoes it:
 * whole at 1920x1080 carried back to 4K would be four times the pixels, so it
 * opens on the lower of where it is and where it was lifted from. A plate that
 * held the large wall whole was never lifted, and keeps the governor's rule
 * both ways.
 *
 * What it does not reach. "On the same grid" is only as good as the ladder:
 * the smallest grid has one share on it, half, so a plate that had fallen all
 * the way to 256² opens the smaller wall at half too, and climbs from there by
 * the governor's own rule. A dearer grid is a price nobody has measured, and
 * that plate was already missing frames.
 *
 * Why not simply the ladder's start, which is what a launch on that wall
 * would get. The start is a guess made before anything is known about the
 * plate; here the last wall has said what it carries. A plate that had fallen
 * by its own weight, on a wall of nearly the same size, would be put back up
 * onto what it had just failed at (case 4 of `npm run rungsreturn`).
 *
 * What counts as proven. The pixels are the last wall's only once the plate
 * has stood on it for `PROVEN_S`, or once the governor has moved there, which
 * is it speaking (that half is a second way to the same answer, no case in
 * `npm run rungsreturn` turns on it alone). Without that, a wall window dragged smaller would compare
 * each size with the one just before it, find no step large enough to lift,
 * and end at a quarter of its pixels all the same; and a small wall that went
 * to 4K for two seconds and back would come back trusted with four times what
 * it had carried.
 *
 * Nothing here is called in a frame: only when the engine re-ladders.
 */
import type { QualityRung } from '../lib/platform';

type Share = Pick<QualityRung, 'grid' | 'dpr'>;
export type WallSize = { width: number; height: number } | null;

/** How long a plate stands on a wall before its pixels count as carried: the governor's own wait before it tries a rung up (`UP_AFTER_S`, lib/governor.ts). */
const PROVEN_S = 8;
/** Sizes round to whole pixels, so two that mean the same may differ by one each way. */
const ROUNDING = 1.01;

const pixels = (size: WallSize) => (size ? size.width * size.height : 0);
const same = (a: Share, b: Share) => a.grid === b.grid && a.dpr === b.dpr;

export interface WallShare {
  /** The rung to open `next` on, as an index into its `rungs`, or -1 to leave it to the feed's own rule. */
  open: (next: WallSize, rungs: readonly QualityRung[], was: Share | null | undefined, now: number) => number;
  /** What the feed opened on, or stayed on: the wall and rung the next change is measured from. */
  settled: (size: WallSize, rung: Share, now: number) => void;
}

export function makeWallShare(): WallShare {
  /** The wall being drawn (0 when none is), since when, and the rung it was opened on. */
  let wall = 0;
  let since = 0;
  let opened: Share | null = null;
  /** The pixels a frame is known to carry. */
  let carried = 0;
  /** Where the plate stood, and on how large a wall, before this lifted it. */
  let lifted: { wall: number; rung: Share } | null = null;

  const open: WallShare['open'] = (next, rungs, was, now) => {
    const size = pixels(next);
    if (!was || !wall || !size) { carried = 0; lifted = null; return -1; }
    if (size === wall) return -1;
    if (now - since >= PROVEN_S || (opened && !same(opened, was))) carried = wall * was.dpr * was.dpr;
    // The ladder runs from the dearest rung down, so the first that fits is the largest share.
    const fits = rungs.findIndex((r) => r.grid === was.grid && size * r.dpr * r.dpr <= carried * ROUNDING);
    if (size < wall) {
      if (fits < 0 || rungs[fits].dpr <= was.dpr) return -1;
      lifted ??= { wall, rung: { grid: was.grid, dpr: was.dpr } };
      return fits;
    }
    if (!lifted) return -1;
    const from = rungs.findIndex((r) => same(r, lifted!.rung));
    const on = rungs.findIndex((r) => same(r, was));
    // Part of the way back up: what fits the pixels carried, or where it was lifted from when nothing does.
    if (size * ROUNDING < lifted.wall) return Math.max(on, fits >= 0 ? fits : from);
    lifted = null;
    return Math.max(on, from);
  };

  const settled: WallShare['settled'] = (size, rung, now) => {
    const next = pixels(size);
    if (next === wall && opened) return;
    wall = next;
    since = now;
    opened = { grid: rung.grid, dpr: rung.dpr };
  };

  return { open, settled };
}

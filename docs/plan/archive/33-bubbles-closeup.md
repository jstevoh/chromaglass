# Archive: 33. Bubbles and the closeup, per liquid (asked 2026-10-19)

The closed items of [`docs/plan/33-bubbles-closeup.md`](../33-bubbles-closeup.md), moved here whole by `node scripts/planarchive.mjs`
and kept for reference. Ids are unchanged: `grep -rn '<id>' docs/plan/` finds an item here or
in the live file. Stories moved before 2026-11-21 are in `docs/plan-shipped.md`, under the same numbers.
## ~~33a. No stepped ring round a bubble's hole~~ — **Shipped** (a hue gate on the line between two dyes, `boundaryDiff` in `src/gpu/wgsl/plate.ts`; `npm run holeline`). Story in `docs/plan-shipped.md` §33a (moved 2026-10-29, 19m-2).

## ~~33b. The soft glow still left round a hole~~ — **Shipped** (`airNear` flattens the dye's normal beside an air hole, `src/gpu/wgsl/plate.ts`; `npm run holeline`). Story in `docs/plan-shipped.md` §33b (moved 2026-10-29, 19m-2).

Left from it, so none of it is lost:

## ~~33e. The bubble as the projector throws it, not a donut~~ — **Shipped** (the clear middle is the plate, `plate.ts`'s projected bubble; `npm run bubblelook`). Story in `docs/plan-shipped.md` §33e (moved 2026-10-29, 19m-2).

Left from it, so none of it is lost:

## ~~33g. The closeup: the liquid nearer and in relief, not cells~~ — **Shipped** (Paint Cells and Macro Lacing default to 0; `npm run macroview`; 20c-1 is closed by it)

**Shipped.** Story in `docs/plan-shipped.md` §33g (moved 2026-10-29, 19m; the heading's numbers moved 2026-10-29, 19m-2).

## 33q. Fewer beads, and the oil in the dye's place (asked 2026-11-26)

- ~~**33q-1. The Beads dial is oil, not a count.**~~ **Shipped** (this PR): the dial sets
  how much of the glass the oil covers (5% at full, `BEAD_COVER` in `src/lib/beads.ts`),
  `beadPopulation` turns that into a count for the beads' size, and the field is held to
  that oil (`populate(..., byOil)`): a merge keeps its r squared, so the field coarsens
  into fewer, bigger beads instead of being refilled. The default holds 44 beads where it
  held 125, Macro Bead 112 where it held 312, and the closeup a quarter of the count at
  twice the size. `npm run drops`: held by count for 1200 frames the plate carried 2.16 x
  the dial's oil, held by oil 1.09 x, in 62 beads instead of 119.
- ~~**33q-4. The air bubbles' amount in looks.**~~ **Shipped** (this PR, the owner's choice
  of 2026-11-27): Bubbles is 0 in `DEFAULT_SETTINGS` and so in `LOOK_BASE`, and air is laid
  only by the looks where a second glass closes over the liquid and traps it: Lava Pop, Oil &
  Water, Clock Glass and Splodascope at 0.2 (the amount 33q-1 was judged at), and the moiré
  looks laid over two of them. Feeling Lucky rolls air one look in five at 0.1 to 0.3 (was
  four in five at 0.2 to 1). The dial still turns it on anywhere. `npm run lookair`: looks
  laying air 34 of 42 on main, 7 of 42 here; 2/7 on main, 7/7 here.

## ~~33b. The soft glow still left round a hole~~ — **Shipped** (`airNear` flattens the dye's normal beside an air hole, `src/gpu/wgsl/plate.ts`; `npm run holeline`). Story in `docs/plan-shipped.md` §33b (moved 2026-10-29, 19m-2).

- ~~**33b-5. The held air held only its own share.**~~ **Shipped** (2026-11-28, with 38u-10):
  the slope's reads under a bubble's air were held at the pixel's own density by the air's
  share, but the solver empties the dye wherever any air is (`airExclude` multiplies by
  1 − air every step), so the soft rim's half-held ramp lit a pool's edge at every hole:
  3.46 levels within 3 cells of a 14-cell hole on main (bar 1), 15.4 at the boost 38u-10
  asks it at, unseen while `holeline` threw on its rim check. Held now by
  `airShare` (air × `AIR_WALL` 12, clamped; `wgsl/plateSlope.ts`): 0.30 levels, the
  pool's rim beside a hole kept at the control's 27.69. `npm run holeline`.

## 33q. Fewer beads, and the oil in the dye's place (asked 2026-11-26)

- **33q-6** — **Shipped** 2026-12-26, #2467 (`docs/plan/log/2026-12/26-33q-6-quiet-air.md`). the air a look lays is a few tiny balls, never a white disc (shipped here).
  - 2026-12-26, #2467: filmed on a real GPU, one 60 s take per look and build under the same music and seed. Bubbles on the plate on average, before to after: Classic 6.0 to 2.5, Oil & Water 6.0 to 2.6, Clock Glass 6.5 to 2.0. Widest: 5.8 to 1.7 mm, 5.4 to 1.5, 4.5 to 1.4. No white disc is left in any of the three. The film is with the owner; whether it is quiet enough is not answered yet.

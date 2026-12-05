# Archive: 53. Speed, then visuals: one order for the solver and the picture

The closed items of [`docs/plan/53-speed-then-visuals.md`](../53-speed-then-visuals.md), moved here whole by `node scripts/planarchive.mjs`
and kept for reference. Ids are unchanged: `grep -rn '<id>' docs/plan/` finds an item here or
in the live file. Stories moved before 2026-11-21 are in `docs/plan-shipped.md`, under the same numbers.

## Stage A. Fix the flow, and see where we are (days; set by the Air's queue)

- ~~**53-3f** The display's water colour at an oil edge, from its own word~~ **shipped
  2026-12-05** (found by 19ak-28b): Oil Bodies' display found the water's dye as the whole less
  the oil's, two 8-bit square-root codes, and in an edge cell where both are near 2.0 and the
  water's is 0.05 one rounding step (0.031) halved it, so an edge's colour jumped with a
  thousandth's change in the solver and with the step count (`dropcolour` 0.055 to 0.142 over 50
  to 120 steps at 128²; 0.002 or 0.101 at 256²). packOil packs the water's dye in a word of its own
  (OIL_PACK_WORDS 3, src/gpu/wgsl/pack.ts): `dropcolour` 4/4, 0.064 to 0.069 at 128², 0.066 at
  256². The pack is 12 bytes a cell where it was 8, on looks with Oil Bodies only.

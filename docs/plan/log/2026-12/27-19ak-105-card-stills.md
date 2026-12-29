# 19ak-105: Spark Field and Cut Gels card stills at clearer moments

Ships: 19ak-105

Added `STILL_MOMENTS` to `scripts/lookstills-entry.ts` and redrew only `public/looks/spark-field.webp` and `public/looks/cut-gels.webp` with the looks' own opening settings, lamps and crop; every other look keeps its existing moment and picture.

- `cut-gels` is drawn at its own gel clock (`clocks.cut`, 3.0 moves at 6 s) instead of the hardcoded `4.9` shared by all gel looks, so its cuts sit in a different arrangement from `gel-pool`. Distance from `gel-pool.webp` moved from `19.5` (and `19.1` in the earlier sweep) to `86.3`; closest other still is `red-cabbage.webp` at `72.4`. File size is `6,978 B` (under 17 KB).
- `spark-field` reads `lumiaSeconds` at second `2181` of its show (`lumiaSpeed` 3, giving `6543` lumia seconds, `t = 229.0`) instead of `6 s` at `1×`, so the bent metal's violet-magenta fold crosses the dark water behind the sparks rather than hugging the top rim. Its fluid holds no dye, bubbles, beads, chemistry or rotation, so only `lumiaSeconds` moves with the show clock. Luminance spread moved from `5.0` (`5.1` in `looksgrid`) to `11.4`, colour spread from `11.9` (`11.8` in `looksgrid`) to `25.6` (bar 20); closest other still is `vortex-rings.webp` at `21.7`. File size is `6,566 B` (under 17 KB).

`npm run looksgrid -- --owed=preview` no longer names either `spark-field.webp` or `cut-gels.webp` in `34b-1`. Its `34b-2` line remains owed by another item (`all 0 ok (1 owed)` on `--budget --owed=budget`).

## Found
- **19ak-105b** (S, open): `npm run looksgrid -- --owed=preview` still reports one unrelated pair in `34b-1` on `main`: `/looks/chemical-garden.webp ~ /looks/edge-light.webp 16.1` (bar `> 20`), which was previously hidden behind `spark-field` and `cut-gels` in `and 1 more`. Not touched here because neither picture is in this item's territory.

## Notes
- **19ak-105**: The two redrawn stills were rendered through `npm run lookstills -- --only spark-field,cut-gels`, and both were inspected before committing: `spark-field.webp` shows gold sparks over black water with a curving violet-magenta fold on the right, and `cut-gels.webp` shows the separated teal disc, dark circle, amber half-disc, angled strips, triangle, yellow ring and punched dot row.

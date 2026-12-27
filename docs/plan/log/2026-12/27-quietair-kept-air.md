# 38h-16ds: the straw bubble's expected width comes from its air

Ships: 38h-16ds

`npm run quietair` asks that a bubble somebody blows for three seconds is as large as they blew
it. It worked that width out as a disc in a 2 mm gap, 12.4 cells, but the straw stands in the
middle of the curved dish, where the glasses are 3 mm apart. Since 38h-16d a bubble keeps its
air, so the same breath stands taller there and comes to 10.5 cells, and the line went red.

The line now works the width out from the air blown and the shape between the glasses (a flat
middle, a half-round rim), in the check itself and not through `src/lib/bubbleVolume.ts`. The
10% tolerance is unchanged. The owner said yes to this expectation on 2026-12-27.

- With 38h-16d: 25 passed, 1 failed before; 26 passed, 0 failed after (10.5 cells, 10.5 meant).
- The new line on the law from before 38h-16d (b23e4dd4): 25 passed, 1 failed (12.5 cells, 10.5
  meant), so it still tells the two laws apart.

## Found
- **38h-16dt** (S, open): in `src/lib/bubbleStep.ts` dissolving and rim venting still take air from
  a bubble as area (`b.r * b.r` less the area lost, a flat disc as deep as the gap), while every
  other change of size goes through `bubbleVolume.ts`. A ball or a narrow pancake holds less air
  than that disc, so it should lose width faster. Read from the code, not measured: it needs a
  check of a ball's lifetime against its own volume first.

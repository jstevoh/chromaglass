# 13-native-1h-2o: a smaller wall opens at the pixels the plate has shown it can draw (2026-12-25)
Ships: 13-native-1h-2o

On the first real mode change (the Air, 2026-12-25, 2:02 PM Pacific) the engine drew half the
wall each way: 1920 x 1080 under the 4K wall, which is what that GPU can carry (46.7 new frames a
second there), and 960 x 540 once the wall was 1920 x 1080, which is not: it then showed 59.4 of 60
and stayed at half for the thirty seconds it was watched. The share of the wall is a rung of the
governor's ladder, and a rung kept its name when the wall's size changed. A half of 4K became a
half of 1080p, a quarter of the pixels the plate had just been drawing, and only the slow climb
(one rung in about ten seconds) could undo it. A wall from 4K to 2560 x 1440 did not even reach
that: both sizes spell the same ladder, so the governor saw no change at all.

Now the governor carries the pixels and not the name (`src/engine/wallShare.ts`). When the wall
shrinks, the plate opens at the largest share of the same liquid grid that asks for no more pixels
than it was drawing. When the wall grows back, it opens on the share it was left on there, not on
the whole that suited the small one. A size counts as proven only after eight seconds on it, so
a wall passed through on the way to another teaches nothing.

`npm run rungsreturn`, the same 23 lines on both: 15 of 23 with the governor of `aeb6548`, 23 of
23 now. The line that is the report: 4K drawn at 1920 x 1080, then the 1080p wall at 960 x 540
before and at 1920 x 1080 now. `npm run rungs` 306 of 306, unchanged. That is a model of the
governor and of a GPU whose cost goes by the pixel, not a screen.

**Can the show Mac do this?** Only after it has fallen. It holds the 4K wall whole (13-native-1h-2),
and whole of 4K was whole of 1080p before this too. A look heavy enough to bring it to half at 4K
would have opened a 1080p wall at half, and taken about 21 seconds to be whole, by the model.

The mode-change reading now says the canvas's share beside its size, and every size it went
through with the moment of each, so a climb is timed and not guessed at. No bar moved.

## Found
- **13-native-1h-2p** (S, Claude, open) a plate that has fallen to the 256 grid opens a smaller
  wall at half all the same, since that grid has one share on the ladder (`256@0.5`): it climbs
  by the slow clock. Also a 4K wall that is closed, and a smaller one opened later as a new
  wall, returns to its remembered share the same way. To do: only if a real reading shows either;
  both are read from the code.
- **13-native-1h-2q** (S, Claude, open) the native app keeps none of the solver's grid from the
  helper's report, so a reading on a wall can say the canvas's share and not which rung it is.
  To do: keep the grid beside the canvas where the app reads the report.

## Notes
- **13-native-1h-2l** The reading on the show Mac is still owed, and its need now says which part of
  the line answers this item.

# 59-13: oil keeps its volume on glass of uneven depth

Ships: 59-13

`npm run grooves` line 7, new with the grooved glass (59-9), failed on its first Metal run: oil laid
over the channels kept 0.9135 of its volume in 150 steps (bar 2%). Software had kept 0.9943 and
passed. The loss needed full-depth grooves and the oil's edge tension together; either alone kept
all of it.

Two passes hand oil from cell to cell by its share of the column: the packing relaxation (oil past
full pushed to its neighbours) and Cahn–Hilliard's step, both `mixUpdate`. What a share is worth is
the share times the gap, and a channel is 4.7 times as deep as the land beside it. The edge's pull
packs oil into the channels, the relaxation hands the excess out over the land, and each handful
arrived as the same share of a shallower column; the rest left the plate, the same way round every
step. Now a face carries the shallower side's column over the cell's own gap, as `mixPhase` already
did. On an even gap the factor is exactly 1 and nothing changes.

| `npm run grooves` line 7, software, 150 steps | before | after |
|---|---|---|
| 192² | 0.9943 | 1.0000 |
| 128² | 0.9201 | 1.0000 |

The line now asks at both sizes with a bar of 0.2% (was 2% at 192² alone), so a session with no
graphics chip sees the fault that only the Mac could.

## Found
- **59-13** (S, shipped here): oil on the grooved glass loses volume wherever a pass hands it between
  a deep cell and a shallow one.
- **59-14** (S, open): the oil packs past full in the channels, up to 1.9 of a column at 128² after
  150 steps (1.7 before this change). Its volume is right but it stands where it cannot fit, so its
  colour reads thicker there than it should. The edge's pull on the channels' sides goes on pushing
  faster than the relaxation spreads. May be the same thing as 59-12's crosshatch.

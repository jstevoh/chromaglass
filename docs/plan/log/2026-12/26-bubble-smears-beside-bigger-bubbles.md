# 38h-16ck: a bigger bubble no longer paints a patch of its neighbour beside itself (2026-12-26)

Ships: 38h-16ck

Bubbles from 1.2 cells up still wore bright white, pink or orange patches beside a colour edge, 17% of
them on film. The patches were a copy: the plate drew a band outside every rim from liquid up to six
texels away (`pastHole`), because the liquid read where it stands there was a dark ring. So the ring was
the thing to cure.

**Where the ring came from.** The solver keeps amounts per cell. A cell that is 30% air holds 30% less
dye and 30% less oil, which is right as an amount. The plate read an oil share of 0.67 as a cell a third
water, and water bends light less than oil, so it found the wall of a drop that is not there: an optical
slope of 0.061 round a bubble in plain oil, where the same plate with no bubble has 0.000. The dye's hole
was already held out of that slope and the oil's never was.

**The fix.** What a pixel of liquid shows is its concentration, the amount over the liquid it is in. The
passes that pack the solver's fields for the plate now divide each amount by the liquid's share of its
cell (`src/gpu/wgsl/airFill.ts`), and the liquid beside a bubble is read where it stands. The copied band
is gone, and with it the shortcut that 38h-16cj had said was one. Cells that are all air stay empty but
for the two next to the liquid.
`AIR_WALL` goes from 12 to 2.5 from half air up, for dye and oil alike: 12 was set when the solver took
dye out of a bubble's cells every step, which it has not done since 38h-16f.

`npm run bubblebeside` now lays 12 bubbles of 1.2 to 2.5 cells along an oil body's edge as well, both
sides of it, and asks two things: how much each paints beside itself (in bubble areas, with the bubble
drawn against not drawn), and how far the picture beside it is from the same plate that never had a
bubble (in square cells, all twelve together).

| | band (before) | ships | no fill, no band |
|---|---|---|---|
| 1.2 cells, most of four | 3.87 | 0.01 | 0.06 |
| 1.6 cells, most of four | 2.64 | 0.03 | 1.00 |
| 2.5 cells, most of four | 1.32 | 0.04 | 0.60 |
| all twelve, off a plate with no bubble | 187.5 | 41.4 | 115.3 |
| worst ring in plain oil, 0.7 to 2.5 cells, levels (bar 12) | 1.3 | 1.4 | 58.1 |

**The film** (the owner's Mac, both builds on the 384 grid, Fizz 0.5 and 1, normal zoom). Bubbles flagged
with a bright patch beside them, by the measure 38h-16cj used, with the same circle where no bubble is:

| radius, cells | before | after | no bubble there, before / after |
|---|---|---|---|
| 0.7 to 1.0 | 5 of 140 (4%) | 2 of 152 (1%) | 3% / 3% |
| 1.0 to 1.2 | 19 of 178 (11%) | 2 of 186 (1%) | 1% / 2% |
| 1.2 and up | 113 of 560 (20%) | 34 of 585 (6%) | 3% / 4% |

The measure also flags a drop's real edge: none of the 38 left is a smear by eye, most are the grey patches
of 38h-16aw. On an earlier take of the fix (before the last two corrections below), looked at one by one with the labels hidden, smears went from
80 of 596 bubbles to 1 of 580 in the Fizz 1 pair (some tiles had been seen before, so not fully blind).
At 2x the soft dark lobes round bubbles in coloured liquid are mostly gone by eye; the measure does not
see them (4.4% for both builds). What stays at 2x: small dark blocky marks where a bubble sits by a
drop's grey wall, smaller than before.

The 2x film gave one doubt: hard slices of colour inside bubbles over clear liquid, in 6 of 32 on main and
11 of 36 on the fix, different liquid each take. Drawn in the lab from one frozen dish by both builds, forty
bubbles over hard-edged pools, the fix has no more of them: sharp folds in 8.8% of the pixels inside before
and 4.5% after for bubbles of 0.9 to 3.3 cells, 3.9% and 3.9% for 1.5 to 6 cells, stretched and fingered.

**Checks that had the copy built in.** Three checks read the liquid by a rim, and each assumed the copy
or the unfilled hole:

- `bubblespoke` asked that no liquid by a rim be lighter than what lies past it on the same ray. A mirror
  can never fail that. Read where it stands, the pale inside of a drop meets the rim with the drop's own
  dark edge beyond it: 62.7 levels lighter, and right. It now asks, on the rays with one liquid all the
  way (by the solver's own dye, 107 of 360), that the band is within the same 12 levels of that liquid,
  darker or lighter: 6.0 with the fix, 80.7 with the hole unfilled.
- `holeline` finds its holes in the picture before it judges the glow round them, and a hole of 1.8 or 3
  cells is now filled. It finds them in the same plate drawn with the air field withheld; the bars and
  the holes are the same, and its control leaves the hole unfilled. 21 of 21.
- `bubbleround` line 5's control hid the fault once the slopes held the oil too (6.0 levels against the
  10 it must pass). It now leaves the hole unfilled and unheld: 12.4, and a halo of 25.4 against 8.

The owner agreed to the first two on 2026-12-26.

**Two checks went red and were right.** Neither was changed.

- `bubbleoptics` line 9, 9 levels against 6: a line half a cell wide along the rim stood too dark. The
  plate's cubic read undershoots two cells from a step, and the first cells inside the rim were still
  empty. They now take the liquid's strength too: 187 pixels over 5 levels, then none.
- `bubbletint`, off by 0.056 against 0.04: the film under a bubble was laid from six reads of the ring
  round it, and two could land in the thin clear wedges between two dyes. The old copied band was paler
  than the liquid that is there, which hid it. Twelve reads now, only where there is a film: 0.029, and
  each side's lean is off by 0.001 where it was 0.011.
- Found while in there: a ball's own column was stood up to a whole gap by the pack and again in the
  bubble, so the dye under a small bubble drew too deep. Once now, and as on main (0.60, 0.39 and 0.19 of
  the density beside it at 0.4, 0.6 and 0.8 mm; main 0.60, 0.40 and 0.18).

## Found
- **38h-16cn** (S, open): a bubble blown quickly into a plate (0.3 cells of radius a step) leaves the liquid
  round it up to a third short of its dye, out to three cells past the air, and nothing took it: in the
  `bubblespoke` scene the water beside the pocket holds 0.53 to 0.77 where the pool holds 0.80, in cells
  with no air. It draws a faint pale arc, on the old shader too. The solver should push that dye out
  ahead of the rim, not thin it.
- **38h-16co** (S, open): the fill reads up to 49 texels of air and 25 of each field, in the cells by a
  bubble only. On the Mac, four rounds with the builds in turn, 128 bubbles: the pack pass 0.019 to 0.049 ms,
  the plate pass 4.68 and 4.63 ms, 60 frames a second. In a crowd of 90 wide bubbles the pack is 0.068 ms and
  the plate 10.0 and 11.1 ms, within one build's own swing (9.0 to 12.7), so the twelve film reads may cost up
  to 1 ms there. That crowd runs at 17 frames a second on main too, most of it the solver. A phone's GPU has
  not been read.
- **38h-16cp** (S, open): at 2x zoom small dark blocky marks remain where a bubble sits by a drop's grey
  wall, on film with 38h-16ck in. Older than it, and larger before it.
- **38h-16cx** (S, open): a stretched or fingered bubble, or one overlapping another, can draw hard bright
  streaks and slices from its middle. On main and with 38h-16ck alike, in the lab's frozen dish, and more the more it is stretched; by that,
  the rim's shape as the bubble's own optics reads it, not the liquid beside it (cause not traced).

## Notes
- **38h-16cm** is easy now: the rim's colour (`holeB`) reads three texels out to clear a hole that is no
  longer there, so it can read at the rim.
- **38h-16aw** (pale hard patches in the dye itself) is not touched by this. It is in the dye the solver
  hands over, bubbles or none. On film about 10% of bubbles have such a patch touching, against 4% of the
  same circles with no bubble, and they stand out more with the smears gone.
- **38h-16ck**: not covered by `npm run bubblebeside` are a bubble pressed against another, and one carried faster than
  0.1 cells a step. At 0.3 the lab's reading is the oil body's own edge, on the old shader and the new
  alike, so it says only that the two are equal there.

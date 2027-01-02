# 9aa: four ferrofluid checks read the liquid as it is now

Ships: none

What was left of the six red ferrofluid checks (`02-9aa-ferro-red-group.md`), each read again on
Metal (an M4) before anything moved. The owner answers each bar; the PR waits for that answer.

| check | was | is | reads | why |
|---|---|---|---|---|
| `standing`, turned down | 480 steps | 960 steps, peak still under 1.2 | 1.24 → 1.06 | since 29c-5 the domes stand closer in and start to sink 480 steps later (below) |
| `ferropress`, comes back | every ring to 0.03 | half-full circle to 2%, volume to 1% and every ring to 0.08 (the old solver's pool is 0.239 off), by area must miss by 10% | 0.6% (by area 72%) | same volume and size; a cell pressed full stays full, so the rim is steeper. Given 1800 steps the rings still part by 0.034 |
| `ferropour`, whole plate | ring after 240 steps, under 70% | ring as poured, under 70%, and under 90% once played | 77% → 42% | the magnet spreads the ring; the line is about the pour |
| `ferrodye`, the colour leaves | under 30% | under 55% | 49% (off 108%) | the water over the ferrofluid is 45% of the column there, weighed by the dye |
| `ferrodye`, push alone | over 90% | over 85% | 89% (with the exchange 41%) | the drop's sloping edge reaches the middle that is read (29b) |

`ferrodye`'s first line went 39% to 48% at the haze fix (160e4552), when the cells the black grows
into doubled, 961 to 1997: a different set of cells, over the same law.

**`standing`, what slowed it.** The leg read 1.03 on 2026-12-05 (f196e6d4) and 1.21 from 91965fb5
(29c-5, #1917, 12-23), found by bisection on one Mac. That merge took the 2.4 cells a step limit
off the magnet's pull. The liquid under the magnet is as deep as before (1.003, then 1.004), but
it stands in 7 domes over 0.35 of the circle, not 15 over 0.42, and has to run back out first.
After that it sinks along the same curve 480 steps later (depth 0.848, 0.777, 0.734 at 480, 960
and 1440 steps before; 0.846, 0.776, 0.733 at 960, 1440 and 1920 after). The wait grows by those
480 steps. Merges after it halve the delay (depth 0.807 at 960, where the fast build had 0.808 at 720) and leave
the peak a little higher for the same depth (1.06 against 0.97 at
depth 0.807); which one was not looked for, and the pool still ends at a never-domed one's 0.91.

`fingers` line 3 is not in the table and stays red: its limit is not what is wrong (below).

## Found

- **9aa-13** (M, open): thin ferrofluid sits in the gaps between a magnet's fingers. On the circle
  `fingers` samples, 1133 of 1270 gap samples hold 2% to 20% of a full cell, 9.8% on average, and
  real absorption (38j, 448ea2db) draws that black: 0.0966 against 0.399 where the gap is clean. The
  amounts were the same before 38j, which only made them show (gaps lit 42%, then 9%, now 13%; the
  line asks 33%). Even with no magnet a pool's rim there reads 2% to 3%. Find whether that is the
  fingers' own edges or a film the solver leaves behind, before the limit is looked at.

## Notes

- **9aa-11**: the readings its need owed are done.

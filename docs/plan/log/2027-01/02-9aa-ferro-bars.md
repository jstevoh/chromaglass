# 9aa: four ferrofluid checks read the liquid as it is now

Ships: none

What was left of the six red ferrofluid checks (`02-9aa-ferro-red-group.md`), each read again on
Metal (an M4) before anything moved. The owner answers each bar; the PR waits for that answer.

| check | was | is | reads | why |
|---|---|---|---|---|
| `standing`, turned down | 480 steps | 960 steps, peak still under 1.2 | 1.24 → 1.06 | the heap was caught still sinking: 0.91 at 1920 steps, the reading of a pool that never stood a dome |
| `ferropress`, comes back | every ring to 0.03 | half-full circle to 2% and volume to 1%, by area must miss by 10% | 0.6% (by area 72%) | same volume and size; a cell pressed full stays full, so the rim is steeper. Given 1800 steps the rings still part by 0.034 |
| `ferropour`, whole plate | ring after 240 steps, under 70% | ring as poured, under 70%, and under 90% once played | 77% → 42% | the magnet spreads the ring; the line is about the pour |
| `ferrodye`, the colour leaves | under 30% | under 55% | 49% (off 108%) | the water over the ferrofluid is 45% of the column there, weighed by the dye |
| `ferrodye`, push alone | over 90% | over 85% | 89% (with the exchange 41%) | the drop's sloping edge reaches the middle that is read (29b) |

`ferrodye`'s first line went 39% to 48% at the haze fix (160e4552), when the cells the black grows
into doubled, 961 to 1997: a different set of cells, over the same law.

**`standing` is not settled.** The same leg ended at 1.06 to 1.08 on 2026-12-05 (f196e6d4) and ends at
1.24 now, so the heap is taller or sinks slower than it did. The wait does not move until the merge
that did it is found and is right physics.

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

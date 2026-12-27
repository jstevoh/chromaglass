# 38h-16cv-1: evenly mixed oil is not packed into a dotted grid

Ships: 38h-16cv-1

A fine dotted grid stood in pale patches of oil, in films with bubbles and without. The oil's edge step (`faceFlux`,
`wgsl/fluid/oil.ts`) took the way its edge faces from the two cells of a face and made it a whole unit for any difference at
all, so evenly mixed oil was packed cell against cell and came to rest as a one-cell checkerboard.

**Fix.** The slope is taken at each cell from both its sides and averaged to the face, as Jain (2022) has it, and is a whole
unit only from a quarter of an edge's own slope up. The first half alone left 6.5% of the cells in a zigzag at ten steps and
three-cell dots after; the second half is what lets mixed oil come apart by Cahn-Hilliard instead. No new
dispatch and no new read outside the kernel's tile.

**Check.** `npm run oilgrid` (new): share of the cells of a square of mixed oil in a one-cell zigzag, the most over 2 s.

| oil's share | steps | before | after |
|---|---|---|---|
| 0.6 | 10 / 30 / 120 | 62.7 / 50.0 / 9.6% | 0.0 / 0.0 / 0.3% |
| 0.87 | 10 / 30 / 120 | 62.3 / 72.8 / 55.6% | 0.0 / 0.0 / 0.9% |

The mixed oil still comes apart (0.05 to 0.97 of a cell across the square in 2 s), and still drops of 2, 3 and 5 cells keep
100.0% of their oil and stay 98.3, 99.5 and 99.9% as gathered as before (with no sharpening at all: 22.7, 29.1, 46.6%).

`oiltrace` 16/16, `oilspeckle` 6/6, `oilpace` 7/7, `joinpace` 5/5, `oilkept`, `pinch` and `oildyecarry` pass on a cloud machine. `oiltrace`'s
`before` control now puts the old facing back as well, since this fix alone thins the specks it must show; no bar moved. `cellround` 5/5, `dropcolour` 4/4. `compounddrop` 7/8, its red on main too (Found).

**Tried and not kept** (a model of the step alone): packing only equal to the spreading on weak slopes melts drops two and
three cells in radius in 30 s; twice it, a smeared drop heals slower. Four times is what ships.

## Found

- **38h-16cv-1** (S): the dotted grid in pale oil, split from 38h-16cv.
- **47z-1d-join** (S): `npm run compounddrop`'s first line is red with and without this fix. Its control, Film Hold 0, is to
  close the ring within 4 s (3 s when it was written) and closes it at 5: fullest 0.17 at 4 s and 0.77 at 5 with the old edge
  step, 0.19 and 0.83 with the new. Find the merge that slowed it (`npm run culprit`) before touching the 4 s.

## Notes

- **38h-16cv** The grid is cured (38h-16cv-1). Still open: the broken marks on Classic's red dye and the large black hole
  in Oil & Water.
- **38h-16cy** Classic's black and white noise at 1024 is one to a few cells wide, as this grid was. Film it again after
  38h-16cv-1 before looking for its cause: not tested here.

# 47g-18: a finger's width still moves with the grid, but it is not a count of cells

Ships: none

47g-18 says nothing in the layer sets how wide a surfactant finger is. That rested on two cell sizes of a CPU strip and one of the layer. It is read now on four grids of the layer itself, on a real GPU, and the answer is in between: the width does not hold when the cells are halved, so there is no width to promise and no look to build yet, but it narrows much more slowly than the cell does. No shader changed. `npm run layerpull` gains line 5 behind `--width`.

**What line 5 does.** It lays the heaped drop of lines 3 and 4 (0.05 mm on a 0.002 mm film, 50 mm dish, oil 15% wider than the heap) on the grid asked for and on one of half as many cells, and asks that the finger's width in millimetres at 100 s agree within 1.25 times. Three things would have made two grids differ for no reason of the liquid's, and are held the same: the step (both take the fine grid's), the 2% noise (one field on 0.2 mm knots, not one value a cell) and the ring band the ripple is read in (in millimetres). A third run on the fine grid lays the noise on 0.1 mm knots, so a width that only copied its starting noise would show. Each grid has its own no-oil heap. `--owed=width` excuses a miss only when fingers did grow on both grids and the widths disagree; a run where nothing grew is a FAIL.

**The reading** (MacBook Pro, Metal, 0.2 mm knots, 100 s):

| cells across | cell, mm | width, mm | width, cells | ripple | film ahead | rim |
|---|---|---|---|---|---|---|
| 256 | 0.195 | 2.01 | 10.3 | 0.0224 | 0.304 | 1.74 |
| 384 | 0.130 | 1.73 | 13.3 | 0.0374 | 0.281 | 1.78 |
| 512 | 0.098 | 1.50 | 15.4 | 0.0551 | 0.263 | 1.80 |
| 768 | 0.065 | 1.32 | 20.3 | 0.0798 | 0.238 | 1.83 |

- 256 against 512: 1.34 times apart. 384 against 768: 1.31 times. Both miss the bar of 1.25, so line 5 reads owed.
- Noise on knots half the size moves the width 1.02 times on both fine grids. The strongest single mode does depend on the noise (1.50 or 1.31 mm at 512, 1.51 or 0.94 mm at 768), which is why the line judges the spectrum's mean width and only prints the mode.
- The ripple is real: 4.5 to 11.9 times its start and 5.8 to 14.0 times the no-oil heap's. It is stronger on every finer grid and has not levelled off either.
- A straight line through the four widths ends at 0.99 mm for a vanishing cell; a power law (width as the cell to the 0.39) fits as well and has no end. A 1536 grid would read 1.16 mm by the first and 1.00 by the second, about eight hours of Mac time for a small difference, so it was not run.

**What the equations say.** A linear growth model of the same drop (its rings spreading and thinning as the layer's do) finds short ripples damped early and no wavelength favoured after. That gives no support to a guess that surface tension already sets about 1 mm.

**Line 4 at 512**, the reading the needs file asked for: it misses. Ripple 0.0310 at 100 s against the bar of 0.1, no oil 0.0031, strongest mode 42 around the ring, 1.53 mm, 15.7 cells. At 256: 0.0245, no oil 0.0038, 2.58 mm, 13.2 cells. The needs file is deleted. (Line 4 lays its noise a value a cell, so its ripple is not line 5's.)

Both `--width` runs end red, as `main` does, on lines 1 and 2 (47g-10), and also on line 3's water (below).

## Found
- **47g-20** (S, open): the heaped drop loses or gains more water on a finer grid. Line 3 allows 1e-5 of the total and reads 1.05e-5 at 512 and 3.34e-5 at 768 over its 10 s; over line 4's 100 s it is 4.34e-5 at 256 and 3.91e-4 at 512. It grows with the number of steps. The cause is not established: rounding in 32-bit floats summed over many small steps is a guess, not tested. Too small to have moved the widths above, but line 3 cannot be green at 512 or finer until it is found. The bar stays.

## Notes
- **47g-18**: stays open, reworded by the reading: the width is not a fixed count of cells (a cell three times finer narrowed it 1.52 times), and it has not settled by 0.065 mm. The next step is what is missing from the model, not a finer grid: name what sets the width on a bench, put it in the layer, and line 5 is the check that it holds.
- **47g-5**: stays open. The Mac reading it waited on is taken and line 4 misses at 512. No fingers look before 47g-18.
- **47g-10**: `layerpull` is still in no shard, for its lines 1 and 2.

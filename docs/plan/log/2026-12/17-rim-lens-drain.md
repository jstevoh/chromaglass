# 19ak-63 d: the rim's hold read five cells in, and the grid's edge strip counted as rim

Ships: none

`rimhold`'s edge lens (a lens of oil laid against the rim at the grid's west edge) kept 3.6% of
its oil after 6 s on main (the fifth's run; 9.6% before). Read in the lab at 128² (SwiftShader,
`scratch/rimprobe.mjs`: the oil past the lens's own edge after 180 steps, in cells' worth):
main 12.1; with 38e-2d's faces' P (`capPrev`, ported here from ce8a92d0) 11.1; with the strip
counted as rim too 9.3; with the ring five cells in 1.8 (six cells: 1.6).

Three changes in how the rim holds oil, and two check inputs the owner chose (below):

- **The rim's Φ from last step's faces' own P** (38e-2d's port): `rimLaplace` reads the faces'
  field (`capPrevious()`, binding 4) and integrates `P·Δc̃` along the ring.
- **The ring five cells inside the rim** (`rimRing`, was two). Two cells in, the ring runs through
  the corners where the lens meets the rim (c̃ near 1, P up to ±0.9), so its integral read the
  lens's hold at 0.02 against the lens's own Laplace P of 0.37-0.39 (−0.10 before the port).
  Four cells read 0.23, five 0.28, six 0.36; five is the least that crosses the lens's free edge
  and stays inside `rimRamp`'s band.
- **`rimSide` takes every cell the solve holds** (`pastOpenRim`: the circle and the grid's
  outermost rows and columns), not the circle alone.

## Found
- **19ak-63 d-5** (S-M, open): a slow drain is left. Six runs of 180 steps at ring 5 read the lens's
  spilled oil 1.8, 3.4, 5.3, 7.4, 9.5, 11.7 (about 1.1 per 180 steps, near 6% of the lens in 2 s,
  so `rimhold`'s 92% at 6 s stays red). A flow probe at 360 steps shows the whole lens moving
  west into the wall at 35-40e-4 a step, and 2.0e-2 of oil a step crossing into the strip, where
  `rimSide` clears it. The hold's Φ still reads 0.28 against the lens's 0.37, so the lens's own
  tension pushes it outward: the ring's integral, not a dial, is the lever (six cells read 0.36,
  0.42 on the diagonal). Never a looser bar.
- **19ak-63 d-6** (S, owner): with `oilride` line 3 read per unit of oil, no line bounds oil moving
  together with its colour from the cells over half oil into the films (0.05-0.5): line 2 keeps the
  whole share, line 5 the open water, but a drift into the films would pass. A floor on the oil
  kept over half (old plate reads 97.6%) would be a new bar, so it is the owner's to set.

## Notes
- **38e-2d**: its faces' P reaches main here (with `capPrevious`); its Film Hold push is not in this PR.
- **19ak-63 d-3** (`oilride --plate=old` 98.08% vs 98.5): the oil itself stays (97.6% kept in cells
  over half full) and its colour per unit of oil reads 100.5%. The owner chose (2026-12-17) to read
  line 3 per unit of oil: colour in the cells over half oil over the oil in them, end against start.
  KEPT unchanged; line 4 (strength as laid) still guards against a carry that makes colour.
- **19ak-63 d** (`filmhold` "the hold makes and loses no oil" 9377→9042): the count was area (Σc),
  while the oil's volume moves +0.04%. The owner chose (2026-12-17) to count volume as `oilkept`
  does (Σc·h/REST plus the beads' oil); bar unchanged at 1%.

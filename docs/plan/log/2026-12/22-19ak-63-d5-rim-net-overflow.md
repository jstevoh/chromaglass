# 19ak-63 d-5: the rim lets the oil over only with the dish's net overflow

Ships: 19ak-63

`npm run rimhold`'s first line ("The rim holds the oil that touches it") was red on main: a lens
flattened against the rim at the middle of the grid's edge, the plate level, kept 86.9% of its oil
after six seconds (the Air read 87.0%, bar over 92%). Two changes, one PR (this one takes over #1965).

**The rim held at the body's free edge (from #1965, `capillary.ts`).** The ring's held pressure
Φ = rimRamp(r)·φ(θ) now reads each oil body's pressure at its own free edge (freeEdge: a march
from each ring sample inward to c̃ < ½, RIM_MARCH, RIM_MARCH_STEPS, RIM_RUN_OIL), oil-weighted
over the body's run of samples, and the thin solve's unknown is p′ = p − Φ held at zero on the
rim's cells. Edge lens 86.9% → 90.1%, still losing about 1.6% a second.

**The lip reads the dish's net overflow (`carry.ts`, `wgsl/fluid.ts`).** The drain was through the
reservoir column where the lens touches the wall: p′ beside it swung from −0.9 to +1.2 with the
lens's own circulation, and the lip opened on every positive half. carryCourant now tallies the
Courant number over every rim face, outward and inward apart (carryMost slots 2 and 3, fixed
point RIM_TALLY_ONE), and the plan thread writes the net share (out − in)/out, clamped to [0, 1],
into carrySub slot 31. On the thin gap the oil's outward rim flux from a cell of the body is
scaled by that share (lipShare; mixVolumed swaps lipNet for sub[31]). Off the thin gap and in a
sealed bottle nothing changes. No host change: both slots were free.

Measured in the cloud lab (2 mm gap, scratch/rimcase.mjs and scratch/pouronly.mjs):

| case | before (#1965) | after |
|---|---|---|
| edge lens kept at 6 s (bar > 92%) | 90.1% | 99.1% (rim oil 13.8 → 6.9 cells' worth; last 3 s gain) |
| edge lens, last 3 s change (within 0.5 pt of weak) | about −1.6 pt/s | +0.5 pt (98.6 → 99.1) |
| weak lens (1/100 tension) kept, last 3 s | n/a | 99.9%, −0.1 pt |
| diagonal lens kept at 6 s (bar > 92%) | n/a | 100.3% |
| middle lens (no rim) kept | n/a | 100.0% |
| weak pour ratio (0.6–1.5) | 0.71 | 0.71 |
| full pour ratio (0.25–1.5) | 0.74 | 0.79 |

Checks run here: `npm run wgsl`, `lint`, `sizes`, `planlog`; lab `sealed` 5/5, `airedge` 4/4,
`gridnull` 4/4, `thincurrent` 10/10, `cellround`, `bubblenotch`, `flush` 10/10 pass.
**The rim face passes the water and holds the oil (`thinFace.ts`, `thinGap.ts`, `wgsl/fluid.ts`).**
With the lip alone, `oilkept` ask 2 failed: under Classic's kick press the largest share reached
1.4892 at the rim (bar 1.05). The press sends out about as much as it takes back, so the net share
stays low and the lip holds the oil, but the solve's face still let the cell's whole volume out:
the water and the oil left together, only the water's share of it was gone, and the oil packed.
The face itself now carries only what may cross. hsPrep writes, per dish cell, the share of its
rim face the oil holds shut, b = c·(1 − s) (s the net share, 0 below c = ½), into the mobility
buffer's second half, and every level-0 face that crosses the open rim (hsEdge in the smoother,
residual, warm start, Krylov and gradient; hsCoarsen's level-0 face; hsDivergence's provisional
flux) is scaled by the water-only share 1 − b (hsRim, thinRimWgsl). The carry's lip reads the same
b: of what still crosses, the oil's share is (c − b)/(c(1 − b)), so oil and volume leave together
and c stays at or under 1 by construction. A per-cell mobility of 0 shut every face of the cell
(faces are harmonic means of their two cells) and packed it to 1.89; a face share does not.
In a sealed bottle the hsPrep pass binds a buffer with the share at 1, so b = 0 and nothing changes.

| case | lip only (3f71bff) | water-only face |
|---|---|---|
| `oilkept` ask 2, largest share (bar ≤ 1.05) | 1.4892 | 1.0216 |
| `oilkept` ask 1, volume kept | | −0.002% |
| `oilkept` ask 3, middle third gap | red on main (1.28 of rest) | 0.401, ok |
| `rimhold` edge lens kept at 6 s (bar > 92%) | 99.1% | 100.0%, last 3 s 0.0 pt |
| `rimhold` diagonal lens | 100.3% | 100.3% |
| `rimhold` weak pour (0.6–1.5) / full pour (0.25–1.5) | 0.71 / 0.79 | 0.72 / 0.80 |

Checks run here: `npm run wgsl` (367 shaders), `lint`, `sizes`, `planlog`; lab `oilkept` 4/4, `rimhold` 7/7, `sealed` 5/5, `gridnull` 4/4, `thincurrent` 10/10, `onepass` 35/35, `airedge` 4/4.

## Found

- **18g-8b** (M, open): the rim's net-overflow lip (19ak-63 d-5) is a shortcut to replace (the owner's standing rule on real physics). The
  net-overflow share is one number for the whole rim: an overflow on one side of the dish lets
  oil over on the other side too, in proportion, and it stands in for what a real lip does, pin
  the interface at the cover glass's sharp edge by Gibbs' criterion up to about 2σ/h and let it
  over locally past that. Replace it with the contact-line condition at the cover's edge
  (18g-8), then take the share out (lipShare in carry.ts, carrySub slot 31, and the face share b in hsPrep).
- **18g-8c** (S, open): a sealed bottle binds a net share of 1 in hsPrep, so its rim faces keep the old full face (b = 0) and the sealed path's own hold does the work, as before this change. Check whether a sealed rim should instead read as shut to both water and oil (b = 1, a wall) and what `npm run sealed` reads then.

## Notes

- **19ak-63**: d-5 tried and failed (do not retry): mirroring the oil's blur across the rim (82.7% kept); holding
  by the rim cells' oil (71%); a pointwise pin on p′ at 1.2e-4 (86.8%); a lip shut to the oil
  (99.1% but no pour goes over); opening the lip for a cell packed past full (oilkept 1.03, edge 85.8%); a release keyed to the Gibbs hold (the packing cell sits at rest pressure, p′ 0.0002–0.0007 against a hold near 0.028); a per-cell mobility of 0 at a held rim cell (ask 2 1.89); matching the carry's rim flux to the solve's (moot: the thin carry already rides the solve's faces).
- **19ak-63**: the Mac reading of `npm run rimhold` at 128² is owed (docs/plan/needs/19ak-63d-rimhold-mac.md).

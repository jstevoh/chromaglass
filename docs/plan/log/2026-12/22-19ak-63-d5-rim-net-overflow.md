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
**`oilkept` ask 2 fails**: under Classic's kick press the largest share reaches 1.4892 at the
rim (bar 1.05; main 1.0126, #1965 1.0101). The press sends out and takes back about as much
as it sends, so the net share stays low, the lip holds and the oil packs against it. Opening
the lip for a cell packed past full (slope 25 from c = 1) brought oilkept to 1.0332 but
drained the edge lens to 85.8%: the edge lens's own rim cells sit at c 1.04–1.09 when held, so
a packing threshold cannot tell the two apart. Not mergeable until ask 2 passes.

## Found

- **18g-8b** (M, open): the rim's net-overflow lip (19ak-63 d-5) is a shortcut to replace (the owner's standing rule on real physics). The
  net-overflow share is one number for the whole rim: an overflow on one side of the dish lets
  oil over on the other side too, in proportion, and it stands in for what a real lip does, pin
  the interface at the cover glass's sharp edge by Gibbs' criterion up to about 2σ/h and let it
  over locally past that. Replace it with the contact-line condition at the cover's edge
  (18g-8), then take the share out (lipShare in carry.ts, carrySub slot 31).

## Notes

- **19ak-63**: next for d-5, a local release: open the lip where p′ at the dish cell passes
  the Gibbs hold (about 2σ/h in the solve's units), taking the larger of that and the net
  share; measure p′ at the rim under oilkept's press first (the edge lens swings −0.9 to +1.2).

- **19ak-63**: d-5 tried and failed (do not retry): mirroring the oil's blur across the rim (82.7% kept); holding
  by the rim cells' oil (71%); a pointwise pin on p′ at 1.2e-4 (86.8%); a lip shut to the oil
  (99.1% but no pour goes over); opening the lip for a cell packed past full (oilkept 1.03, edge 85.8%).
- **19ak-63**: the Mac reading of `npm run rimhold` at 128² is owed (docs/plan/needs/19ak-63d-rimhold-mac.md).

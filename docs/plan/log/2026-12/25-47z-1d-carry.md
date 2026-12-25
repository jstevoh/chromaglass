# 47z-1d-carry: an oil's dye goes where its oil goes

Ships: 47z-1d-carry

**What was wrong.** A dye dissolved in oil has no road through water, so it can only go where
the oil goes. The plate moves oil twice a step: the liquid carries it (dye and all, 38w-33), and
then the oil's own edge moves it again, un-mixing it from the water and keeping its rim sharp
(`mixUpdate`, `mixPhase`). The second motion moved the oil and left its dye standing. So every
step put a sliver of oil colour in water, and `bodyPartition` had to find it and guess which
drop it came from. 47z-1d (this morning) made that a better guess, by colour; it was still a guess,
and could not tell two drops of nearly the same colour apart.

**What changed.** The two edge kernels now keep a book of the oil they put through each cell's
faces (`mixUpdateBooked`, `mixPhaseBooked`), and one new pass, `dyeWithOil`
(`src/gpu/wgsl/fluid/oilDyeCarry.ts`), moves the dye through the same faces: oil crossed, times
the dye in each unit of the oil it left. Oil passing between two cells that are both water is a
trace dissolved in it and brings no colour. And what the flow's own carry still leaks (a grid's
carry spreads an edge a little each step) goes back up the oil's own slope, as Jain and Mani
return a scalar that lives in one liquid of two ("A computational model for transport of immiscible
scalars in two-phase flows", J. Comput. Phys. 2023, https://arxiv.org/pdf/2011.10705). A cell that is
water (under a twentieth oil) keeps none; an edge cell keeps what its own oil holds at the strength next
door, and only what is over that goes. The colour guess (`likeOil`, `SAME_COLOUR`,
`DRIFT_HOME`) is gone from `bodyPartition`, not set to 0.

**Measured** (software WebGPU).

| | before 47z-1d | 47z-1d's guess | the oil's own flux |
|---|---|---|---|
| inner drop's dye out in the host, 10 s / 40 s (bar 0.02) | 0.236 / 0.418 at 20 s | 0.0000 / 0.0007 | 0.0001 / 0.0002 |
| host's dye inside the ring, 10 s / 40 s (bar 0.02) | 0.055 at 10 s | 0.0000 / 0.0003 | 0 / 0 |
| either's dye in water, 10 s / 40 s (bar 0.02) | not read | 0.004 / 0.003 | 0.012 / 0.016 |
| darkest host round the ring, of its own light (bar 0.9) | 0.676 / 0.643 at 20 s | 0.963 / 0.978 | 0.976 / 0.941 |
| `npm run compounddrop` | red | 8/8 | 8/8 |

The dye in water is up from the guess's, because an edge cell now keeps what its own oil holds and the
guess emptied it; it stays under the bar at 40 s, with a fifth of the bar to spare.

`npm run oildyecarry` (new, 15 lines) asks the law itself: a hazy disc un-mixes for a second (9% of its
oil changes cells) and the dye in each unit of oil is 0.29% off what was laid at the root mean square, 2.24%
with the oil's fluxes never booked. Stray dye laid in the water on four sides of a small drop is 99.9% home
in it after a second and a half, 33% with the way home taken out, and 0.09% is in a larger drop four
cells away. Five faults put in on purpose each turn a line red.

**The price.** In the haze with the way home open the dye is 2.4% off at the root mean square and 6.8% at the
worst: the colour of a haze's thin tail is gathered into the edge beside it. Round two plain drops it is 1.3%
and 3.4%. That comes of the grid's edge being cells thick where the real one is molecules
(47z-1d-carry-tail, below).

**Tried and measured on the way.** Riding only the half Cahn-Hilliard step's flux: 1.2% of the inner drop's colour
outside at 90 steps against 0.9% riding both. No colour gate: 0.21% in the host at 3 s, 0.49% at 5 s. The gate with no way home: 0.20%
at 9 s and doubling every second or two. Sending all the dye in water home, not only what is astray: right on
the compound drop, but it drew the colour out of every body's thin edge, 2.5% too strong inside
at the root mean square. Leaving every water cell the dye in proportion to its trace of oil, as the paper has it: 5.6% of
the inner drop's worth of colour stood in cells under a tenth oil at 10 s and 6.0% at 40 s (bar 2%), so
`compounddrop` line 5 was red; the same judged by the neighbour's oil and not the cell's: 5.3%. Returning only what the net flux had moved: 30 to 45% less leaked, not enough.

## Found
- **47z-1d-carry-tail** (S, open, Claude): the dye of an edge's thin tail is gathered into the edge beside
  it, 1.3% too strong round a drop and 2.4% in a haze. A thinner edge (53-16's sharpening) would leave less
  to gather. **Pass mark:** `npm run oildyecarry`'s haze within 1.2% with the way home open.
- **47z-1d-carry-packed** (S, open, Claude): the book's entry for oil packed past full (`pairN` in
  `mixUpdateBooked`) is reached by no check: with it left out, `oildyecarry` still passes. It needs a plate that
  holds oil over 1, which `addMix` clamps away. **Pass mark:** a line in `oildyecarry` that is red with that
  entry left out.
- **38w-33-pace** (S, open, Claude): `npm run splitcarry`'s "thin: and cheaper" line is red in the cloud, on main
  and here alike (1.10 on main, 1.11 here, bar 0.95, each run alone on the machine): the one-pass carry of the two
  shares is no cheaper than four passes on the software adapter today, where it was 0.78 to 0.89 when written.
  The other 21 lines pass. **Pass mark:** the line green with its bar as it is, or a reading on a real GPU that says
  which way is cheaper there.

## Notes
- **47z-1d**: its repair is replaced by the law; `npm run compounddrop` asks the same lines at the same bars.

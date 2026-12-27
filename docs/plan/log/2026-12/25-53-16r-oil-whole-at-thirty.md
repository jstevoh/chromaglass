# 53-16r: oil drops stay whole at thirty steps a second

Ships: 53-16r, 53-16a

**What was open.** Since 53-16a and 53-16c the full 512² plate keeps its drops at sixty steps a second. At
thirty (ambient mode, and a machine that cannot hold sixty) Classic and Splodascope still broke into speckle.

**What it was.** The oil's surface tension is taken with a semi-implicit step, calm only while the worst
edge wave's g·(3λΔt + 2) is under 4. Every step is spread along the edge at sixty's width, whatever its length
(`capPaceOf`, so a drop joins at the same pace at any rate), and under that width a thirty's worst wave is
5.4. Each step overshot and the next one overshot the other way.

**What changed (`src/gpu/wgsl/fluid/capFace.ts`, `stepGain`).** Each edge cell answers a step by the share of it
that the step can hold: 1, or 3 over its worst wave, worked out once a step for each law (`capWorstWave`). Where the pull settles is the same whatever the share, so a drop at
rest is what it was; a stiff edge gets there over a few steps and not one. At sixty and faster the share is 1, so nothing changes there but the last bit of rounding.
This is the damping an implicit step would give those waves, taken a cell at a time and not solved for the
plate (53-16u).

**What it measured.** 512², left alone for thirty seconds on a Metal Mac (`npm run dropsalive`):

| look, steps a second | drops, start to end | specks at the end | fastest face, cells a step |
|---|---|---|---|
| Classic, 30, before | 168 → 20 | 267 | 40.0 |
| Classic, 30, after | 168 → 105 | 3 | 7.6 |
| Splodascope, 30, before | 35 → 2 | 308 | 25.9 |
| Splodascope, 30, after | 35 → 31 | 9 | 15.1 |
| Classic, 60, before and after | 168 → 103 both | 1 after | 4.8, 5.9 |
| Splodascope, 60, before and after | 35 → 29, 35 → 33 | 13, 6 | 7.4, 6.6 |

**Tried and left out.** Putting back alone at thirty: the film push (still 35 → 3), the edges' vote (35 → 1), Film Hold
off (35 → 2); none is the cause. Spreading a thirty at its own width calms part of it and merges the drops
(Classic 43 left), with the share as well (45). A film's push and pull are a spring too, which the bound never counted, so three forms of the share
counted it as well: they kept fewer of Classic's drops at thirty (93 to 97, against 103 without), slowed films at sixty, and
Splodascope kept no more (28 to 30, against 30). This also closes the older try at the same fault, which damped the film by a slit's drag
and laid its pull on the oil's side: that one left the fastest face at 19.5 cells a step.

**The checks.** `npm run capbound` 8 to 8d: with the share no wave of tension's is over the limit at 5 to 120 steps a
second, S 0.5 to the stiffest dial (54 steps, most 3.02), with the old whole step (5.1 to 5.5) as the control. `npm run dropsalive -- --thirty` runs both looks for ten seconds in the
nightly Mac shard, 4 of 4 on Metal in 41 seconds, its control breaking in both. `droplaw`'s `unspread` control puts the share out along with the spread, since the share alone now
keeps an unspread edge calm: the control is the same fault as before, and no bar moved.

## Found
- **53-16u** (M, open): the share of a step is worked out a cell at a time from the worst wave any edge could carry, so at thirty a long gentle curve is slowed as much as a one-cell tooth. An implicit solve along the edge would slow each wave by its own amount. Worth it only if joining at thirty reads slower than at sixty (`joinpace`).

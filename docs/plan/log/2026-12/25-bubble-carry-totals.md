# Every total under a bubble is now read, and the carry that would hold them is not built

Ships: 38h-16ah

This set out to ship 38h-16z (give the poured liquids and the chemistry the carry the dye has
under a bubble on the old plate) and 38h-16ab (take the hold out of that carry). Neither ships.
What ships is the reading 38h-16z asked for first, as a check, the reason the fix it names does
not work, and the carry moved to a file where the real fix can be written.

**The reading (`npm run bubblecarry`, new).** One pool of dye, two poured liquids (one with body, a
light one over it, so both of the liquids' fields hold something) and reagent on a 128-cell plate
with Thin Gap off. A bubble is put down, stands, pops, drifts fast and slow, and
grows; each line is the change in a family's plate total, worst channel, against 0.1%.

| | dye | poured liquid | chemistry |
|---|---|---|---|
| no bubble, sixty steps | -0.003% | 0.000% | 0.000% |
| put down (radius 0.05) | +0.055% | +0.006% | +0.038% |
| standing sixty steps | -0.001% | 0.000% | 0.000% |
| popped, thirty steps on | +0.053% | +0.006% | +0.038% |
| the pop alone (sixtieth step to thirty on) | 0.000% | 0.000% | 0.000% |
| a smaller bubble put down off the middle (radius 0.04) | +0.033% | +0.010% | -0.012% |
| drifting 0.43 cell a step, since put-down | -0.019% | **-0.601%** | **-4.283%** |
| drifting a twelfth of a cell a step | -0.017% | **-0.785%** | **-4.534%** |
| growing from radius 0.005 to 0.05 | **+0.573%** | **-0.402%** | **-0.339%** |

The bold lines are over the bar and printed as owed (`--owed=liquids,chem,grow`); the other 35
are held. An owed line is excused for missing the bar and not for getting worse: past one
and a half times the figure above it is red. The check also shows it reads something: every
channel it names holds something before a bubble and no other does, the plate is the old one,
each bubble is on the plate from its first step, and the drifting bubble moves every channel
cell by cell (0.007 to 0.063 of its total, against 0.0000 with no bubble), so a total kept is a
carry that conserves and not a field left alone. 38h-16z guessed right that the poured liquid and the chemistry lose to a drifting
bubble, and by more than the dye ever did (the dye's drift read +0.120% before 38h-16w).

**Why 38h-16z's fix does not ship.** It was built: the poured liquids and the chemistry on
`macCormackAir` and through `airExclude`, as the dye is. The drift mended (the poured liquid to
-0.018% since its put-down, the chemistry inside 0.04%). The rest broke: a put-down then added
0.13% to 0.23% of the poured liquid and 2.0% of the chemistry's second channel, and a growing
bubble 1.43% and 20.6%. (Read one merge earlier, before 38h-16ae changed the air field; main's
own lines then read +0.50% for the growing dye and -0.53% for the drifting liquid.)

**The fault under it, 38h-16ag.** The projection gives the flow a source where air arrives and a
sink over the whole plate, the level rising to make room. Both are the air's displacement. The
exclusion then does that same displacement exactly: it lifts what the air stands on and levels
it. The carry runs between the two, per unit of liquid, along a flow that spreads, and so copies
what the cells beside the bubble hold outwards. The dye is displaced once by the carry and again
by the lift. A drifting bubble's source ahead and sink behind nearly cancel, which is why the
dye's drift holds; a growing one has only the source, and the dye gains 0.57%. The steeper the
edge, the more it makes, which is why the poured liquid and the chemistry fared worse.

**Four ways to take it out inside this kernel, none shipped** (the dye, same rig, one merge
earlier): the whole divergence with the source as a flux term (drift -0.155%, put-down -0.074%);
that with the liquid share's own divergence taken off (drift -0.067%, put-down -0.075%); the
hold with the air's own clamped source taken at the cell (drift +0.186%, growth -0.27%); the hold
with the plate-wide sink given back (growth +0.41%, put-down -0.255%). The amount steps by its
whole size across one cell where the divergence sits, and the projection's clamps (the source at
forty a second, the kernel's half an e-fold) break any balance worked out cell by cell. A mass
fixer that scales the plate back to its total would turn every line green and model nothing.

**What does hold a total.** A carry that moves amounts across cell faces at the faces' own
velocities keeps every total by construction, as the thin gap's does. The old plate's projection
is at cell centres and has no such velocities. So the real piece is 38h-16ab's second reading:
project the old plate on faces, carry by flux, and let the air's displacement be that flux and
nothing else (the exclusion's lift then goes too).

**The move.** `src/gpu/fluid.ts` and `src/gpu/fluid/passes.ts` are held at their ceilings by
`npm run sizes` and could not take a line of any of this. The old plate's carry without Oil
Bodies and `runAirExclude` moved whole to `src/gpu/fluid/airCarry.ts` (`FluidAirCarry`, between
`FluidAlcohol` and `WebGPUFluid`); `macCormack` lost its air branch and its sixth argument.
`npm run bubblecarry` prints the same 42 lines on main's two files and on the moved ones.

Phone: the phone runs the same solver; nothing of its own changes.

## Found
- **38h-16ah** (S, Claude, done here): the first half of 38h-16z, "read their totals with Thin
  Gap off": `npm run bubblecarry` reads the plate's total of dye, poured liquid and chemistry
  through a bubble put down, standing, popped, drifting and growing (35 lines held, 7 owed).
- **38h-16ag** (L, Claude, open): on the old plate the air's displacement is counted twice, by
  the carry along the projection's source and sink and by `airExclude`'s lift and levelling. A
  growing bubble adds 0.573% of the plate's dye and takes 0.402% of a poured liquid and 0.339% of
  the chemistry. Needs the face-centred projection and flux carry of 38h-16ab; a fix inside
  `macCormackAir` was tried four ways (above) and should not be tried a fifth. Done when
  `grow` comes out of `--owed` of `npm run bubblecarry`.
- **38h-16ai** (S, Claude, open): the poured liquids and the chemistry never meet `airExclude`, so
  their share stays in the cells a bubble stands on, where there is no liquid to hold it. Their
  totals keep through a put-down for that reason alone (+0.006%, +0.038%). Whether a poured
  liquid's field is an amount in the cell (and should be lifted, as the dye is) or a fraction of
  the liquid there (and should be left, and drawn as nothing under air) decides how 38h-16z is
  finished; read `stepLiquids` and what draws them before building either.
- **38h-16aj** (S, Claude, open): `npm run bubblecarry` reads the old plate without Oil Bodies.
  With Oil Bodies on, the dye, the liquids and the chemistry cross faces (`bodyAdvect`,
  `carryShares`) and only the dye meets `airExclude`; no line reads their totals under a bubble
  there, nor the oil's.
- **38h-16ak** (S, Claude, open): the chemistry's second channel is the worst reading on the
  page (4.3% lost to one drifting bubble) because it is the thinnest pool (94.6 against the
  first channel's 4286): a small amount with a sharp edge. A look that seeds a chemical clock
  under a crowd of bubbles could lose its autocatalyst this way; worth one film on a real GPU
  once 38h-16z is finished, to see whether the clock stalls round bubbles today.

## Notes
- **38h-16z** (the one in `25-bubble-carry.md`): stays open. Its reading shipped as 38h-16ah; the
  fix it names (the dye's carry for the other fields) was built, measured and not shipped, for
  the numbers above. It waits on 38h-16ag. Its lines are `liquids` and `chem` in `--owed` of
  `npm run bubblecarry`.
- **38h-16z**: the id is used twice. `25-38h-16e-pocket-air-volume.md` gave it to a rig that
  hands a hole in as the whole column; `25-bubble-carry.md` to the carry of the other fields.
  This entry means the second. The plan run should give one of them a new id.
- **38h-16ab**: stays open, and is now the way to 38h-16ag and 38h-16z both. Its first reading
  (the carry's divergence read from the pressure the projection solved) was tried in two forms
  (the whole divergence with a flux-form source; the same less the liquid share's own) and both
  lose more than the hold does. Its second reading (the projection on faces) is the one to
  build, as one piece with the flux carry; size L, not M.
- **38h-16aa**: the dye's put-down now reads +0.055% for a bubble 0.05 across (it read +0.043%
  before 38h-16ae gave the pocket its own volume). Same cause as 38h-16ag, seen on one step.
- **38h-16ac**: `npm run bubblecarry` now holds the line it asked for: with no bubble sixty steps
  keep each family to 0.02% (the dye reads -0.003%, the others 0.000%).
- **38h-16af**: the check's rig still hands `setBubbles` a third number, which nothing reads.

# 53-21: a foam's cells are dark glass, and a foam can grow old

Ships: 53-21a, 53-21g

The owner reads our foam as illustrated, and the row asks two things of it: darker cells, and a foam that
coarsens as a real one does, with a number.

**Darker cells.** Under Foam Optics (Foam Light is the one look that ships with it on) the clear middle of a
cell drew the lamp's azure ground at `GROUND_RADIANCE` 0.22, a lit blue pane. Three frames of the owner's
reference film (the project's shared files) have the middle of a cell at 0.023, 0.034 and 0.009 of white in
linear light, 0.022 in the mean, under highlights at 0.85. Foam Light in the lab, 384² plate, by ground:

| `GROUND_RADIANCE` | middle of a cell, of white | its 8-bit luma | frame `npm run foamoptics` counts as lit azure (bar 40%) |
| --- | --- | --- | --- |
| 0.22 (was) | 0.102 | | not read here; green in the nightly sweep |
| 0.07 | not read | | 86.5% |
| 0.05 (ships) | 0.027 | 42 | 66.6% |
| 0.04 (the film's mean) | 0.023 | 38 | 21.6%, red |

0.05 is the darkest step measured that keeps `npm run foamoptics`' line that a cell still reads as lit glass
(it counts a cell from a luma of 40 up). It is a quarter of the old brightness, inside the film's own range
and a fifth over its mean. With it `npm run foamoptics` reads lit azure 67.2%, near-black 3.0%, azure borders
4.8% of the frame and all of them blue; `npm run foamlight -- --part=look`, `npm run litstage -- --controls`
(6/6) and `npm run darkfield` (13/13) pass in a cloud session. Foam Light's default look changes by this, on purpose; no other look has Foam Optics on.

**A foam that grows old.** Foam Coarsening (`foamCoarsen`, 0 to 1, 0 by default and in every look; Chemistry
under Film Hold, the remote, the phone's look controls, MIDI) is the real chain on the solver's own fields: each
cell stands at a pressure (the thin gap's Hele-Shaw pressure, smoothed through the cell's own oil), the water
films carry a steady dissolved-gas ramp between the cells they part (Henry, Fick), and oil share moves face by
face down that ramp, every face giving exactly what its other side takes. Summed round a cell that is von
Neumann's law. `npm run foamage` lays the Foam Cells foam on a 384² plate, runs it with the dial at 1 beside
the same foam at 0, follows every cell, and asks nine things. Read in a cloud session at 20 s of plate (an hour
to eighty minutes a run there; the 60 s reading is the Mac's, `docs/plan/needs/53-21-foamage-mac.md`): 5/9.

**Main moved under it, and the films broke.** The first build read 7/9 on this branch before it took main's
commits of 12-25: 38 cells became 13 with the dial at 1 and 22 with it at 0, the line 20.9 cells²/s per side,
zero at 5.1 sides. Main then gave an edge of oil one surface tension, and on that tree the same build read 3/9:
38 cells were 25 at 3.3 s and 3 at 20 s, the oil share out to 1.31. The cause was in the gas, not in main. A
film's own gas trailed the rise its two cells take together each step, so oil moved off both cells into the
film between them until it broke; the old edge had hidden it. Two changes, both in the gas pass. Only water
that is a film carries the gas now (cell oil within eight grid cells both ways along one of four axes); wider
water, a border or the open plate, is shut. And on a step's first sweep a film takes the rise its two cells
take, weighted by which it is nearer, so the ramp across it moves with its cells. With the first alone a 3.3 s
run still lost 13 cells; with both it keeps all 38, and the films about to pop number 32 where they were 1399
(the control 8). The table is the merged tree with both:

| | dial 0 | dial 1 |
| --- | --- | --- |
| cells, of 38 laid, after 20 s | 31 | 26 |
| cells shrunk away (not popped) | 1 | 1 |
| cells lost when a film popped | 9 | 16 |
| three-sided cells, cells²/s (readings) | none | −38.2 (3) |
| four-sided | −0.6 (33) | −26.7 (40) |
| five-sided | −0.4 (36) | −3.7 (22) |
| six-sided | −1.0 (68) | +11.0 (43) |
| seven-sided | −0.3 (9) | +66.1 (5) |
| the line, cells²/s per side (correlation) | −0.1 (−0.02) | 21.5 (0.76) |
| the correlation with the cell's size held fixed | | 0.40 |
| the line in the first 5 s, 35 of 38 cells standing | −0.2 | 13.5 |
| the line's zero, sides | none | 5.3 |
| oil×gap against the control's, worst | | −0.66% |
| oil share, smallest to largest | −0.000 to 1.208 (the peak at 1.7 s; 1.000 from 5 s on) | −0.101 to 1.092 |

What that says. The count of sides sets a cell's rate and the control shows nothing of the kind: that is the
law, and it is the gas's doing. Five-sided cells now shrink and seven-sided grow, the row's own words, though
on five readings of seven sides where the line asks six. The zero sits at 5.3 sides and not six, which is
what a wet foam does: our films are four grid cells across on cells of fifty, so the corners are fat borders
gas does not cross, and the border-crossing model (Schimming and Durian, Phys. Rev. E 96, 032805, 2017;
measured by Chieco and Durian, Phys. Rev. E 103, 012610, 2021) puts the zero at about 6/(1 + 6r/√(3πA)), 4.6
for borders of eight cells on a cell of fifty across. That is an estimate, not a fit: the border's radius was
not measured. The top of the dial is about eleven thousand times a real froth's pace (13.5 cells²/s a side is
3.7 mm²/s on the 0.2 m dish, against 1.20 mm²/hr a side in Roth, Jones and Durian, Phys. Rev. E 87, 042304,
2013). That the rate follows the dial in proportion was read before main's change (5.2 per side at the dial's
0.5 against 10.9 at 1, in the first five seconds) and not again since: a run is over an hour here and the
check has no flag for the dial, so that reading is the Mac's too.

**Four lines are red, and the check says so; no bar moved.**
- The foam coarsens (line 3): the mean cell ends 1.17 of the control's, over the bar, but one cell shrank away
  where the line asks three more than the control's one. Under the dial films still go sooner than the foam's
  own (16 cells lost to popped films against 9), so a small cell is merged away before it can shrink to
  nothing (53-21n).
- The dry law (line 5): five-sided −3.7 on 22 readings, seven-sided +66.1 on 5, one reading short of the six
  the line asks. The signs are the row's (53-21h).
- The mean cell grows in a straight line, and by the gas (line 7): a line explains 91%, but the second half's
  slope is 2.48 of the first's (the line allows 2) and the control's own mean cell grows to 1.19 of its start
  (it allows 1.1), because the foam's own films go from about three seconds with nothing pressed (53-21i).
- The oil share stays a share (line 9): −0.101 to 1.092, where the line allows 0.05 past either end. The
  transfer does not look at the giving cell's own share (53-21b, 53-21k).

So 53-21 stays open. The full check is not in CI (hours on a hosted runner); its sums are, as
`npm run foamagemarks`: fourteen made foams and made readings with planted answers, among them von Neumann's
own foam, which passes both wordings, and a straight line over a control that grew, which fails.

The check had its one review (check-skeptic), and it found three ways the first draft passed while measuring
nothing. A foam whose cells shrink for being small, with no side count anywhere in it, passed the law: few-sided
cells are the small ones, so its signs, slope, correlation and zero all read as von Neumann's. The law now also
asks that the rate climbs with sides among cells of one size (the correlation of rate with sides with the area
held fixed, at least 0.25): that foam reads -0.12, von Neumann's made foam 0.48, the plate 0.40. A field gone
to NaN read as consent on the oil and share lines (a comparison with NaN is false); the sampler now throws and
both lines ask for numbers. And a control with no foam in it agreed with everything; the lay is now asked of
both runs, the control must have readings to each side of six, and the coarsening run must lose three more
cells than the control, not three. Each has a made foam that must fail.

Row 21 of §53 itself stays open. Darker cells shipped (53-21a) and the foam coarsens by the law a wet foam owes
(53-21g), with a lab number. The row's 60 s check as worded is red for the reasons in 53-21h, 53-21i and
53-21n; the power diagram fallback was not built, because the law's sign, slope and control came out right and
what is off is the films (how thick they are, and how soon they go), which a power diagram under the same
optics would not change.

## Found
- **53-21c** (S, open, the owner's call): the film's own level is `GROUND_RADIANCE` 0.04, and at it `npm run foamoptics`
  goes red on "lit azure" (a cell draws at a luma of 38, the line counts from 40: 21.6% against 40%). Should
  that line count a cell from the film's level, so the ground can go there? Asked in `docs/plan/needs/53-21-owner-eyes.md`.
- **53-21d** (S, open): `npm run foamoptics`' lone-bubble line (the dark wall's centre within 3 px of the plate's) is red
  on a cloud session's software GPU at main's own ground: 3.22 px at 0.22 and 3.11 px at 0.05 with Light 0
  (2.58 and 2.50 with Light 1). It is green on GitHub's runner in the nightly sweep. Either the bar is a hair
  tight for a software GPU's rounding or the wall is drawn a fifth of a pixel off; find which.
- **53-21e** (S, open): the film's highlights sit at 0.85 of white (99th centile) and Foam Light's at 0.31 to 0.40.
  With the cells dark the films and rings carry the picture, and ours are half as bright as the film's.
- **53-21f** (S, open): `npm run foam` reads 6/7 on main (525d21a) in a cloud session before this change: "no oil
  made or lost" at −2.04% against 1%. It is a Mac shard's check (`fifth`); say whether it is red there too.
- **53-21a** (S, done): Foam Light's cells are dark glass: `GROUND_RADIANCE` 0.22 to 0.05, the middle of a cell
  at 0.027 of white against the reference film's 0.022.
- **53-21g** (M, done): Foam Coarsening, the dial and its two kernels, on the desk, the remote, the phone and MIDI,
  0 by default; `npm run foamage` (the law by count of sides against a control, oil conserved) and
  `npm run foamagemarks` in CI.
- **53-21b** (M, open): the shortcuts in Foam Coarsening, to replace with the real thing. The rate: the top of the
  dial is about eleven thousand times a froth's, and a real froth's pace is a dial of 0.0001. The cells are oil
  standing for gas, so a cell's pressure is the solver's Hele-Shaw pressure smoothed to one number a cell, not a
  gas's. The transfer does not look at the giving cell's own share, so the share runs to −0.101 and 1.092
  in 20 s at the dial's 1 (`npm run foamage` line 9, red against 0.05; it was −0.027 and 1.023 before main's
  one-tension edge).
- **53-21h** (M, open): the dry law, the row's own words: five-sided cells shrink while seven-sided grow.
  `npm run foamage` line 5 is red by one reading: five-sided −3.7 cells²/s on 22 readings, seven-sided +66.1 on
  5 where it asks 6, zero at 5.3 sides (10 interior cells of 38 in the lay). A lay with more interior cells, or
  the full 60 s, gives the sevens to read. The zero is still under six: thinner films against the cell (47z-8's
  smaller cells go the wrong way; a finer grid or a film two cells across) move it up. Or measure the border's
  radius and ask the border-crossing model's zero in place of six, which is the owner's call since it changes
  what the row asks. The row's fallback, cells as a power diagram under the built optics, is still there.
- **53-21i** (M, open): a Foam Cells foam left alone loses its films. With Foam Coarsening at 0 and nothing
  pressed, on a 384² plate, 38 cells are 31 after 20 s, the first film gone at about 3 s (22 after 20 s before
  main's one-tension edge); 47z-7 words the films as holding until a kick presses one. Find whether they break
  (Film Hold too weak at rest), drain (oil×gap fell 1.2% in the same run, 53-21f) or thin under what the check
  reads as a film. Until then no check can ask that the mean cell grows in a straight line for a minute by gas
  alone (`npm run foamage` line 7, red: the control's mean cell 1.19 of its start against 1.1). A second thing
  the line owes: a foam still leaving a near-regular lay speeds up before it runs straight (von Neumann's own
  made foam's second half is 2.53 times its first, the plate's 2.48), so the ask wants a foam past its lay, a
  longer run or a rougher lay, and not a wider bar on the halves.
- **53-21n** (M, open): under Foam Coarsening the films go sooner than the foam's own. At the dial's 1, 16 cells
  are lost to popped films in 20 s against the control's 9 (26 cells left against 31), and at 3.3 s the films
  about to pop number 32 against 8. So a small cell is merged into its neighbour before it shrinks to nothing:
  one cell shrank away where `npm run foamage` line 3 asks three more than the control's one. What was found
  and fixed on the way is in the story above (a film's gas trailing its cells broke every film; it now rises
  in step). What is left may be the real thing in part (a film thins as its small cell empties), or the
  transfer taking oil from a film's own faces; read which faces lose oil in the steps before a film pops.
- **53-21k** (S, open): the dial's 0.5 was read only before main's one-tension edge (line 7.3 cells²/s per side,
  correlation 0.66, 5.2 in the first five seconds against 10.9 at the dial's 1; the oil share reached 1.058 at
  one sample). Read it again on the merged tree, with a flag for the dial in `npm run foamage`: that the rate
  is the dial's in proportion, and whether the share's overshoot scales with it.
- **53-21m** (S, open): the share line of `npm run foamage` reads the oil share only where it samples, every
  1.7 s in a 20 s run and every 5 s in the 60 s one, and the first second after the lay is not seen by either. A
  one second run, sampled every tenth of a second, shows the lay itself overshooting with the dial at 0 and no gas
  moving: the control's largest share goes 1.0007 at 0.1 s, 1.25 at 0.6 s, 1.18 at 1.0 s, and it read 1.048 by
  1.7 s in the longer runs. With the dial at 1 the peak is 1.37 at 0.5 s and the smallest share -0.026 at 0.3 s, so
  the gas adds about 0.11 to a swing that is the foam's own. Read the share's range every step, ask the
  coarsening run to stay within the bar of the control's range, and find what in the lay swings a quarter past
  full (whether it is new since the 12-25 merges is not known).
- **53-21p** (S, open): the oil the gas moves is not in the oil's book. Main's 47z-1d-carry, merged under this
  branch after the 20 s reading, sends an oil's dye after the oil its two edge kernels put through each face;
  the gas's transfer moves oil through a film too and writes nothing there, so the dye of a cell that is
  emptying is left behind and only finds its way home up the oil's slope. In a real foam the gas crosses the
  film and the colour stays in the liquid, so it may be right that the dye does not follow; look at a shrinking
  cell's colour with the dial up and decide, and if it should follow, write the transfer in the book. A 3.3 s
  run on the merged tree holds its films (38 cells of 38, 14 films about to pop against 32 before that merge).

## Notes
- **47z-7**: its check ("cells under six sides shrink and over six grow") is `npm run foamage` line 4, green with
  Foam Coarsening up. Its films popping by draining is not this; and see 53-21i, films already go unasked.
- **47z-8**: smaller cells with the same four-cell film make the foam wetter, and the law's zero falls further
  below six (53-21h).

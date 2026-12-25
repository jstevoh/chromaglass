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
a run there; the 60 s reading is the Mac's, `docs/plan/needs/53-21-foamage-mac.md`): 7/9.

| | dial 0 | dial 0.5 | dial 1 |
| --- | --- | --- | --- |
| cells, of 38 laid, after 20 s | 22 | 19 | 13 |
| cells shrunk away (not popped) | 1 | 2 | 4 |
| four-sided cells, cells²/s | −0.5 | −8.3 | −26.0 |
| five-sided | −1.0 | +0.5 | +3.6 |
| six-sided | −0.3 | +6.7 | +14.4 |
| the line, cells²/s per side (correlation) | −0.0 (0.00) | 7.3 (0.66) | 20.9 (0.72) |
| the same in the first 5 s, before a film has gone | 0.3 | 5.2 | 10.9 |
| the line's zero, sides | none | 5.1 | 5.1 |
| oil×gap against the control's, worst | | +0.28% | −0.57% |

What that says. The count of sides sets a cell's rate, the rate follows the dial in proportion (5.2 at half,
10.9 at the top), and the control shows nothing of the kind: that is the law, and it is the gas's doing. Its
zero sits at five sides and not six, which is what a wet foam does: our films are four grid cells across on
cells of fifty, so the corners are fat borders gas does not cross, and the border-crossing model (Schimming
and Durian, Phys. Rev. E 96, 032805, 2017; measured by Chieco and Durian, Phys. Rev. E 103, 012610, 2021) puts
the zero at about 6/(1 + 6r/√(3πA)), 4.6 for borders of eight cells on a cell of fifty across. That is an
estimate, not a fit: the border's radius was not measured. The top of the dial is about nine thousand times a
real froth's pace (10.9 cells²/s a side is 2.95 mm²/s on the 0.2 m dish, against 1.20 mm²/hr a side in Roth,
Jones and Durian, Phys. Rev. E 87, 042304, 2013).

The row's own two lines are **not met, and the check says so in red**: five-sided cells hold (+3.6) where the
row has them shrink, and the lay has no interior cell of seven sides to read (line 5); and the mean cell's
straight-line growth (92% explained) is no evidence of gas, because with the dial at 0 and nothing pressed the
foam's own films go from about five seconds, twenty cells in twenty, and the control's mean cell grows to 1.66
of its start (line 7). So 53-21 stays open. The full check is not in CI (hours on a hosted runner); its sums
are, as `npm run foamagemarks`: fourteen made foams and made readings with planted answers, among them von
Neumann's own foam, which passes both wordings, and a straight line over a control that grew, which fails.

The check had its one review (check-skeptic), and it found three ways the first draft passed while measuring
nothing. A foam whose cells shrink for being small, with no side count anywhere in it, passed the law: few-sided
cells are the small ones, so its signs, slope, correlation and zero all read as von Neumann's. The law now also
asks that the rate climbs with sides among cells of one size (the correlation of rate with sides with the area
held fixed, at least 0.25): that foam reads -0.12, von Neumann's made foam 0.48, the plate 0.55 at the dial's 1
and 0.56 at 0.5. A field gone to NaN read as consent on the oil and share lines (a comparison with NaN is
false); the sampler now throws and both lines ask for numbers. And a control with no foam in it agreed with
everything; the lay is now asked of both runs, the control must have readings to each side of six, and the
coarsening run must lose three more cells than the control, not three. Each has a made foam that must fail.

All three runs were made on this branch before it took main's 30 commits of 12-25 (the thin gap's kernels
changed there behind settings that are off here); the sums were re-read from the kept samples after, the plate
was not re-run.

Row 21 of §53 itself stays open. Darker cells shipped (53-21a) and the foam coarsens by the law a wet foam owes
(53-21g), with a lab number. The row's 60 s check as worded is red on two lines for the reasons in 53-21h and
53-21i; the power diagram fallback was not built, because the law's sign, slope and control came out right and
what is off is the films' thickness, which a power diagram under the same optics would not change.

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
  dial is about nine thousand times a froth's, and a real froth's pace is a dial of 0.0001. The cells are oil
  standing for gas, so a cell's pressure is the solver's Hele-Shaw pressure smoothed to one number a cell, not a
  gas's. The transfer does not look at the giving cell's own share, so the share runs to −0.027 and 1.023.
- **53-21h** (M, open): the dry law, the row's own words: five-sided cells shrink while seven-sided grow.
  `npm run foamage` line 5 is red: five-sided +3.6 cells²/s, zero at 5.1 sides, no seven-sided interior cell in
  the lay (10 interior cells of 38). Thinner films against the cell (47z-8's smaller cells go the wrong way; a
  finer grid or a film two cells across) move the zero to six; a lay with more interior cells gives sevens to
  read. Or measure the border's radius and ask the border-crossing model's zero in place of six, which is the
  owner's call since it changes what the row asks. The row's fallback, cells as a power diagram under the built
  optics, is still there if neither does it.
- **53-21i** (M, open): a Foam Cells foam left alone loses its films. With Foam Coarsening at 0 and nothing
  pressed, on a 384² plate, 38 cells are 22 after 20 s, the first film gone at about 5 s; 47z-7 words the films
  as holding until a kick presses one. Find whether they break (Film Hold too weak at rest), drain (oil×gap fell
  1.9% in the same run, 53-21f) or thin under what the check reads as a film. Until then no check can ask that
  the mean cell grows in a straight line for a minute by gas alone (`npm run foamage` line 7, red). A second
  thing the line owes: a foam still leaving a near-regular lay speeds up before it runs straight (von Neumann's
  own made foam's second half is 2.53 times its first), so the ask wants a foam past its lay, a longer run or a
  rougher lay, and not a wider bar on the halves.
- **53-21k** (S, open): at the dial's 0.5 the oil share reached 1.058 at one sample (the line allows 1.05), where at
  the dial's 1 it stays under 1.023. One run; find whether it is the gas pass or a film going.
- **53-21m** (S, open): the share line of `npm run foamage` reads the oil share only where it samples, every
  1.7 s in a 20 s run and every 5 s in the 60 s one, and the first second after the lay is not seen by either. A
  one second run, sampled every tenth of a second, shows the lay itself overshooting with the dial at 0 and no gas
  moving: the control's largest share goes 1.0007 at 0.1 s, 1.25 at 0.6 s, 1.18 at 1.0 s, and it read 1.048 by
  1.7 s in the longer runs. With the dial at 1 the peak is 1.37 at 0.5 s and the smallest share -0.026 at 0.3 s, so
  the gas adds about 0.11 to a swing that is the foam's own. Read the share's range every step, ask the
  coarsening run to stay within the bar of the control's range, and find what in the lay swings a quarter past
  full (whether it is new since the 12-25 merges is not known).

## Notes
- **47z-7**: its check ("cells under six sides shrink and over six grow") is `npm run foamage` line 4, green with
  Foam Coarsening up. Its films popping by draining is not this; and see 53-21i, films already go unasked.
- **47z-8**: smaller cells with the same four-cell film make the foam wetter, and the law's zero falls further
  below six (53-21h).

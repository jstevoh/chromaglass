# 38w-19e: a press closes a cell only as far as the palm covers it (2026-12-25, 9:30 PM Pacific)

Ships: 38w-19e, 38w-19h, 38w-19i

A held press on the old plate (Thin Gap off) left two cells on its rim closing at a steady
rate for as long as the palm stayed down: -0.098 a second at 240 held steps, -0.093 at 360,
the same on the 0.2 dome, the 0.6 dome and the flat plate. A film that drains slows as it
thins, so one rate on three plates was a rate the press was writing, not a film draining.

The palm is a disc drawn on the hands' own grid (192 cells) and carried to the solver's (256)
by a straight-line blend. At the disc's edge that blend leaves solver cells which the palm
covers by a quarter, or by a sixty-fourth. Each was still pushed, a little every step, toward
the same floor as a cell wholly under the palm. A cell covered by a sixty-fourth took a
sixty-fourth of the push and the whole depth, so it was still on its way minutes later: a slow
leak of volume at the rim that no glass and no palm would make.

What a real edge does is geometry. A solver cell is a small patch of plate. If the palm covers
a share c of it, that share goes down to the floor and the rest stays where the glass rests, so
the cell's mean gap is c * floor + (1 - c) * rest, and there it stops. The solver now works out
c for each cell from the hands' grid and stops the press there (`palmShare` in
`src/gpu/wgsl/fluid/gap.ts`). It never lifts a gap that is already lower, so a small press
inside a big one leaves the big one's edge alone. A press that arrives by a path with no palm
drawn (the sound's own presses) keeps c = 1 and behaves as before.

Measured by the new `npm run pressrim` on the flat plate and both domes: every cell under the
palm stands within 0.29 to 0.40% of that law (bar 1%) and none is closing, and the liquid
pushed aside is the palm's own volume within 0.05%, a reading that does not use the law. The
hand's own palm, three nested discs, lands within 0.29% too. Main's solver passes 9 of the same
19 lines: its rim cells are 80% off with 32 to 34 still closing, and it pushes aside 11.6 to
14.7% more liquid than the palm covers.

This replaces #1802, which put Stefan's drain law on the old plate's press. That was the wrong
law here: the old plate has no film under the palm to drain (Thin Gap is the plate that does,
and `heldpress` measures its drain separately), and it left the held gap out of round, the
far plate moving more and `lift` short by two more lines.

`heldpress`'s rim line asked every closing rim cell to be slowing, and now none closes at all.
By the owner's own answer it also passes a rim that has stopped, as long as each edge cell
stands where its share of the palm puts it; the known-fault mark is off.

Two readings had been leaning on the fault, and both moved by the owner's own answer of
2026-12-26, with every bar left where it was.

**38w-19h.** Five `heldpress` lines compare the far plate at rest with the far plate "while the
press closes", and took that second reading at step 20. The press lands whole by about step 12,
so on the fixed solver step 20 read a plate already at rest: 2.32e-5 held against 4.23e-4
(0.055, bar a twentieth), though the steady flow is half of main's (4.36e-5) and far under its
own bar of 3e-4. On main, step 20 had 34 rim cells still closing: the line was passing on the
fault. It is read at step 8 now, when the press is really coming down and both solvers read the
same 1.8e-2. All five pass there: the held flow is about a thousandth of the closing one for
the presses, and a thirty-fourth for the trapped bubbles (bar a twentieth).

**38w-19i.** `lift`'s "and on the fast glass too" read 0.048 and five fingers against more than
0.05 and six (main 0.053 and six). The ring of dye is narrower now and stands just inside the
edge, between the three rings the check looked at (0.9, 1.0, 1.1 of the press). With 0.93 and
0.96 added it reads 0.055 and seven, and all 33 lines pass (30 before; main's solver 31 with
three rings, 33 with five).

## Found

- **38w-19h** (S, shipped here): five `heldpress` lines read the far plate "while the press
  closes" at step 20, after the press has landed. Read at step 8 now.
- **38w-19i** (S, shipped here): `lift`'s rim rings skipped the span between 0.9 and 1.0 of the
  press, where the ring of dye on the fast glass stands. 0.93 and 0.96 added.

## Notes

- **38w-19f**: it was opened for the held gap going out of round under #1802's drain law. That
  law is not on main and this fix does not use it. Close it unless it is seen without #1802.
- **38w-19g**: the same: its three red lines were read on #1802's solver.
- **38w-19c**: the old plate's own squeeze sweeps are untouched here.

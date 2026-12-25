# A bubble keeps its air at any resolution, and its rim stands on lit plate

Ships: 38h-16v, 38h-16ae

**Why.** `npm run bubblelook`'s line "a big bubble keeps its band on the lamp ground" was red on main: the
dark band inside a big bubble's rim, against the lit plate under it, has to be less than half the plate's
brightness. Run bare, commit by commit (10 and 13 cells):

| Commit | 10 cells | 13 cells |
|---|---|---|
| 4221243, before PR 2028 | 5.6% | 5.9% |
| db05350 (PR 2028, the grey ring) up to c18f7e5 | 37.4% | 42.8% |
| 87d1809 (PR 2110, displaced dye kept) | 46.6% | **50.3%** |
| 8ee5b1f (PR 2115) and 60dfebd | 46.6% | 50.3 to 50.4% |
| 972dffb (has PR 2234) | 50.7% | 55.3% |
| PR 2206 (38h-16g, a pocket's own chord) on main | 51% | **55%** |
| this PR | **22%** | **21%** |

PR 2110 is the merge that first took the 13-cell bubble to 50%. The band itself did not change over the
rows after PR 2028; the plate it is measured against got darker, because dyed liquid stood under the rim
where there should be air: the air field held a third to three quarters of each pocket. While the exclude
stage deleted displaced dye that hardly showed; once PR 2110 kept the dye, it did. The check's bar and
input are untouched.

**The cure, 38h-16ae.** 38h-16g laid the pocket's real chord, but only for a pocket packed with its share
of the column, as the app's are. A pocket packed as the whole column kept the old flat disc with a soft
rim, and that is what this check lays, with most of the labs' bubble rigs: so those checks measured a
bubble the app does not draw. No real pocket fills its whole column. One packed that way is now read as
giving a place and a size and no more, and `src/gpu/wgsl/air.ts` makes its shape from its radius and the
layer's own gap, by the same law the app packs with (`voidShare`). It reads the cover's one gap; the app packs with the
gap where the pocket sits, so on a curved dish a rig that wants the rim's gap packs its own share. The soft disc is gone. The app packs a
share under 1 for every bubble, so on the app's plate this part changes nothing; 38h-16v below does.
`npm run airchord` lays that pocket at seven sizes: within 1.02% of the solid, where the soft disc held
0.77 of its area; a second build with the soft rim put back is the control and reads 0.768.

**38h-16v.** 38h-16g never drew a pancake's meniscus under a texel and a half, so on the lowest rung
and at the curved dish's shallow rim a pancake still lost up to 15% of its air. The splat now averages the
chord over each texel at sixteen points (`src/gpu/wgsl/air.ts`), which is the volume in the texel, and the
floor is gone. `npm run airchord` gained that volume at three coarse benches, three lines:

| | before | now |
|---|---|---|
| two texels to a cell, the rim's gap | 6.8% low at worst | 0.88% |
| the lowest rung, the rest gap | 4.4% low | 1.42% |
| the lowest rung, the rim's gap | 15% low | 1.42% |

`npm run bubblelevel` gained the run "held" and its control, a build with the old fade (17 lines to 19):
the air field against each pocket's volume by geometry, 0.8 to 13 cells, twelve places each. The control
reads 0.33 to 0.77.

`npm run bubblenotch`'s spike control stopped drawing its fault: 23 black pixels before, 1 now, against its
bar of more than 4. The crisp read is held out of the air by the air field itself, and a hole of the true
depth closes that hold at the rim where the old faded one let some reads through. The bar is unchanged. The
control now reads the pocket at the crisp point with that hold off (179 black pixels), beside the same lab with
the pocket read in its place (0), so the one line between them is what is measured.

`npm run bubbleround`'s field control went unreadable for the same kind of reason. A rim is read against a ring
of liquid just outside it, 0.4 to 0.9 of a cell out, and the control's faceted band, drawn from the fuller
field, now reaches a whole cell past the rim and darkened that ring (8 of 96 rays had an edge on the 2.5 cell
bubble, 39 before, a third needed). The ring is now 1 to 1.5 cells out for a bubble with room round it, past
the reach of any texel the rim crosses. No bar moved: the control is 8.8 px out of round at least (bar 2.5), the
shader's bubbles read every ray at 0.86 px at worst (bar 1.5). Its oil line stays red as on main (19ak-59).

**Why nobody picked the red up.** The check is registered and does run, in the nightly sweep's `lab12`. It
passed at 37, 43% on 12-24 (run 51636812529) and was red on 12-25 (51717953009, 51743820098). Deploys skip
it, since a solver diff reaches too many checks to run there. There was no registration gap to mend; the
sweep's report was not read.

The phone draws the same solver, so there is no separate phone piece.

## Found

- **38h-16ae** A pocket packed as the whole column of the layer (most of the labs' bubble rigs) was drawn as a
  flat soft-rimmed disc holding a third to three quarters of its air. Found by `bubblelook`, shipped here.
- **38h-16af** `setBubbles`' third number (how soft a bubble's rim is) is read by nothing now. It stays in
  the signature because about thirty rigs and `src/sim/speciesPoll.ts` pass it. Remove it from all of them
  in one pure sweep.

## Notes

- **38h-16v** is closed by this.
- **15g-8f** (`bubbleair`'s owed `donor` lines): without `airShed` the bubble of radius 0.05 now leaves
  0.0198 of the pool in its middle, under the 0.02 bar, so that one line is held and no longer owed. The
  0.08 one still leaves 0.033, and both holes are still uneven after a pop (0.67 and 0.57 of the pool at
  worst), so the rest stays owed.

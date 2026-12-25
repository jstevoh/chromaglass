# 59-37b: Lava Lamp's wax keeps its edge in a bottle, lets go and rejoins, and is lit without stripes

Ships: 59-37b, 42a-10e

The lamp's wax was toothed and drew out into sheets with holes at the app's 512 grid (59-37b), `lavaround` had been
red since #1808 with two controls that saw nothing (42a-10e), and the owner called the look "pretty terrible"
(59-37). Three things change: how a standing bottle carries the wax's pull, how stiff the look's wax is, and how the
wax is lit.

**The bottle (`src/gpu/fluid/bottle.ts`, new).** A sealed plate clipped its capillary force per cell
(`SEALED_CELLS`). The clip is in cells a step and the pull grows eight times with each doubling of the grid, so the
app's 512 cut the force twice as hard as the lab's 256: roundness 0.25 at 512 against 0.36 at 256 on the look's own
lay. A plate standing at Gravity 0.9 or more (`bottleAt`: Lava Lamp and Zoom Tunnel, no house look, which stand at
0.05 to 0.4) now lays the pull at the solve's faces, unclipped, as the open plate does (`capFace.ts`, 27f-9s). Three
things had to come with it, each found by a control that puts the fault back:

- The cells past the rim get a thousandth of their mobility in the gap's solve (`BOTTLE_RIM`). With the whole
  mobility the lamp lost 84.73% of its wax over the rim in two minutes; at three hundredths the small lay still
  ended 21.5% short; with the faces shut altogether the run failed with wax stuck to the wall (not traced).
- The faces carry only so much pull a step (`bottleMost`): 150 cells³ at a step of 1/60 s or shorter, 75 at 1/30 s.
  With the cap off, 512² stepped each 1/30 s lost 59.29% of its oil in twenty seconds.
- The calming spread is sized for the step's own strength, not sixty's.

`lavaround` on the MacBook Pro's Metal: lines 1 to 8 all pass, where the last reading of main's five lines
(2026-12-23, the need's) was 2 of 5. The oil within 0.000% at every
reading (lip open lost 12.28%, the old guard back 12.07%: both controls read -0.00% on main); roundness 0.761
against 0.567 with the tension it had (main 0.615, bar 0.72); the look's own lay 0.608 against 0.310; at 512² and
1/60 s 0.638 against 0.332 without the bottle. `sealed` 6 of 6 (a press keeps 100.0%, fastest flow 0.071),
`lavawax` 3 of 3, `lavacycle` 8 of 8, `capwave` all ok.

**The look's wax, Oil Tension 0.18.** With the pull whole, the dial's top is as stiff as it says: filmed in the Mac
app (512, sixty steps a second, a minute, two songs) the wax joined into one dark body nine seconds in and only
swelled and sank. Films at 1, 0.5, 0.25 and 0.12 went to the owner, who picked blobs that split and rejoin over one
stiff round body (2026-12-24). 0.12 is that and also spatter (17 to 21 specks at once, torn scraps for eight
seconds of the minute); at 0.18 the picture holds two to five bodies all through, a column lets go of the floor and
comes back, a teardrop lets go near 52 s and is taken back a second later, and the specks are 6 to 12 at worst.
`lavacycle` reads the look's dial and is 8 of 8 at 0.18 (the look's own lay falls 0.36 and rises 0.21, then falls
0.21 and rises 0.25; at 0.12 the second trip was 0.18 and 0.15 against 0.2, one more reason for 0.18).

**The light (`src/gpu/wgsl/plate/wax.ts`).** Every body had stripes across it 0.022 of the plate apart, 85 pixels in
the app's frame: the walk towards the bulb summed the wax at ten steps, so the depth stepped as the walk's samples
crossed the body's edge. Finding the edge by halving took the stripes out and drew hard straight rays and a patch
of dents in their place (filmed). The walk now sums in eighths wherever two steps' oil differs. `waxglow` line 3b
(new): up a deep body a thousandth of the plate at a time, the light over the law ranges 3.6% on main's walk and
0.3% now (bar 1.5%). The wax far from the bulb was near black (mean 46 of 255 from 10 s): `WAX_FALL` 3 to 1.5 and
`WAX_TURNED` 0.45 to 0.6, mean 60 in the same film. Filmed again: no stripes, no dents, the rays are soft shadows.

**What the look is asked now (`lavaround` line 9).** Lines 1 to 8 are the solver's and are asked at the dial's top,
where each fault shows (at 0.12 every control lost 0.00% to 1.57% and the lines were red for want of a fault).
Line 9 is the look as played, at 512² and sixty for a minute: it keeps its oil (0.000% at worst), and read each
second from 20 s a blob of six thousandths of the wax or more is free of the main body at 21 of 41 readings, in
four spells, where the dial's top has none (bar: a fifth or more, and under a twentieth at the top). The blob's
size is from the film: the smallest drop that reads as a blob is 138 pixels across in a frame 2560 wide, 6.5
thousandths of the wax, and the crumbs beside it are 1.2. The count leans on that size (22 readings at 5
thousandths, 16 at 10, 8 at 20), and the first bar, a fiftieth at half of nine readings five seconds apart, read
1 of 9: over the whole plate the lamp is one body with blobs coming off and going back. `lavaround` is 10 of 10,
twice alike, two and a half minutes on an M4 (it was 62 s; its timeout goes from 6 to 15 minutes).

One line of the solver reaches plates that are not bottles: `capillary.ts`'s thermal pull is a quarter of its own
on any tipped thin plate now, where before it was so only once the seal's kernels were built (the first steps
after a look change). No check or film moved on it. And the opening (`opening.ts`) counts a bottle's face
pipelines among those a look waits for: found in review before the push, they would have compiled on a frame.

## Found
- **59-37e** (M, open): why the pull the faces can carry falls with the step's length. At 512², 1/60 s holds 146
  cells³ a step clean and 293 only with a spread wider than `CAP_REACH`; at 1/30 s 146 is at its limit (cog teeth)
  and 73 holds. `bottleMost` writes those two numbers down; the law behind them is not known, so a 1024 grid or a
  120 a second show is on a guess.
- **59-37f** (S, open): the lamp's wax packs above a cell's fill at the pool's floor, more with the pull (1% of the
  wax at 9 cells³ a step, 11 to 13% at 73). Not the solve's residual.
- **59-37g** (S, open): a ripple on the wax's edge about eight cells long, fixed to the grid, its height going
  with the tension: 3 to 4 pixels of the app's frame at the dial's top, 0.5 at 0.25, 0.2 at 0.12. A guess: the
  two-cycle multigrid's residual.
- **59-37h** (M, open): at the look's 0.18 the wax still tears. In the app's films: a toothed blob at 5 to 7 s, a
  ragged column top at 18 to 20 s, a small torn scrap from 20 to 31 s, toothed tops and tails from 45 to 57 s on
  the quiet song, and a few faint hairlines in the light at full size. It frays in its first seconds, where the
  wax laid high falls through the water: likely the gap's own fingering, which the stiffer wax held down.
- **59-37i** (S, open): `lavaround` line 9 counts blobs on the whole plate with no song. The film shows two thirds
  of the plate's width and a third of its height, so columns joined below the picture read as separate bodies,
  and the song's hands move the wax. A count in the camera's window, with a song, would ask what the owner sees.
- **59-37j** (S, open): `classichand` is red on the MacBook Pro without this change (2 of 7, lines 2 and 7, on
  the tree this branch started from) and reads the same with it.
- **59-37k** (S, open): opened alone eight times on an M4, Lava Lamp with this change asked four times for sixteen
  pipelines it had not waited for (`carryArea`, `mixBeadFold`, `mixBeadLay`, `divergence`, the `mg` set), once with
  the opening's line put back and never on main's base; the longest frame gap was 0.10 s in all three. `carryArea`
  is a grid change's, so a guess: the bottle's faces cost the first steps more and the grid steps down sooner.
  The four face pipelines themselves: 8 of 8 without the opening's fix, 0 of 8 with it. `startup`'s line "no
  pipeline was built on a frame" is green either way: it changes looks after everything is built and cannot see
  an opening's own.

## Notes
- **59-37c**: unchanged. The least wax in view is 7% at 10 s on the steady song and 3% at 13 to 14 s on the quiet.
- **59-37d**: Zoom Tunnel stands at Gravity 1 over the lamp, so it is a bottle too now, and it is laid from the
  lamp before its retune, so it keeps Oil Tension 1: the stiff wax the owner passed over. Still not filmed.
- **27f-9s**: the standing bottle's pull is on the faces' step now. `SEALED_TENSION` stays 4: at the app's 512 and
  sixty the cap passes about half of it, and the other tipped plates (Gravity under 0.9) keep the clipped cells.
- **42a-10e**: answered on the MacBook Pro, not the Air; `needs/42a-10e-lavaround-air.md` is deleted. The roundness
  was the clip's, not the dome's.

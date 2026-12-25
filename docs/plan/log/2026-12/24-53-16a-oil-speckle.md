# 53-16a: Splodascope keeps clean oil on the app's 512 grid

Ships: none

Filmed on the Mac app at 512, Splodascope broke into speckle: ring walls frayed and fresh drops came up
dotted, over half the lit picture by five seconds. On the 256 the oil checks step, the plate is clean.
Three causes, each measured by putting it back alone:

- **A pour thinned the oil it fell in.** `pourVolume` adds up to 0.42 of the column and the carry took
  that much oil out with it, as if every bottle poured water: full oil read 0.40 a step after an oil drop
  landed in it, and the phase field settles a mix like that into a checkerboard. The volume is now given
  the oil of the cells it goes into, and water poured in oil opens a hole (`mixPour`).
- **Film Hold took a round pocket's wall for a film.** Its take-back of the waist's pull ran on every
  cell `filmSqueeze` calls a film, whose four lines find the wall of any pocket under 36 cells' radius
  both ways. The wall lost its own tension and frayed. A film is now water with other oil straight across
  it within the blur's reach (`filmFaces`).
- **And a small drop of water in oil** for one too, its own far wall across it. Oil along the edge both
  ways as well is such a drop, and no film.

The guess in this row, the push (`mixFilm`) unclipped at the open gap, was tested and is not it: at 25
steps the rings are smooth with the push alone. The two open drafts scale or damp the same terms on the
same cells, so the misread stays: #1850's line was run and does not cure it.

Measured by `npm run oilspeckle` (512, 25 steps), on lavapipe: 144 specks and 204 ragged cells before, 1
and 2 with this; at thirty steps a second 220 and 441 before, 1 and 3. On the MacBook Pro (Metal): 116 and
163 before, 1 and 2 with this; at thirty 154 and 357 before, 2 and 4. The look itself, 25 steps: 150
specks to 20, all of them in one place, where a small drop joins a ring.

The other oil checks on the MacBook Pro read as main's or better. `filmhold` 6 of 6 (35 → 29 bodies, main
33, the bar 28), `filmwait` 6 of 6 (the pairs join at 4.53 and 16.53 s, main 4.27 and 18.13), and `foam`'s
rounding line passes where main fails it (66% and 6.6°, main 62% and 9.0°). `classicdish`, `joinpace` and
`bubbleair` are red on the lines main is red on, and `filmrate` is the coin it is on main (the note below).
Films in the Mac app at 512, fine speckle as a share of the lit picture at 18 s: Splodascope 13.2 → 2.1%,
Classic 5.8 → 1.3%, Pop Mandala 7.3 → 1.2%; Ferro Paint, Macro Bead, Soapy Mess, Lava Lamp and Galaxy read
the same before and after.

Tried after that and not kept (the account with its numbers is in `capFace.ts`, above `FILM_FACES`): a
test for the film itself, water between two walls that face each other and that goes on along them for
twelve cells, in `filmSqueeze`'s place. It cleared Splodascope as well and kept four in five of the cells
of a film in open water, but `filmwait`'s large pair joined at 22.9 s against a bar of 22, and the same
test with the films' mouths let back in held 27 of `filmhold`'s 35 drops against a bar of 28. No bar
was moved for either.

The thirty seconds the row owes, on the MacBook Pro (`npm run dropsalive`, one run each, a report and not
a check; drops are bodies of oil of 6 cells' worth at 256 or more, of 35 laid on Splodascope and 168 on
Classic; specks are water and oil, after 30 s):

| look, steps a second | main: drops, specks | this: drops, specks |
|---|---|---|
| Splodascope, 60 | 2, 1797 water and 40 oil | 13, 5 and 3 |
| Classic, 60 | 22, 121 and 8 | 30, 7 and 0 |
| Splodascope, 30 | 106 pieces, 9920 and 7009 | 5, 3548 and 148 |
| Classic, 30 | 109 pieces, 6242 and 9272 | 6, 2242 and 429 |

At sixty, the app's usual rate, this holds: the plate stays almost free of speckle where main is covered in
it (with Film Hold off main stays clean too, 0 or 1 specks of each, so at sixty the speckle came with Film
Hold). The drops still merge, as they do with Film Hold off (35 to 3, 168 to 14). **At thirty it does not
hold**: much less speckle than main, but both looks still break into it, Splodascope from 10 s and Classic
within 5, with the fastest face at 28 to 42 cells a step against 7 to 10 at sixty, where twice the step
would give twice. The app steps at thirty in ambient mode and on a machine that cannot hold sixty and has
no smaller grid to give. The walls' test below kept more drops at sixty (29 of 35, 42 of 168) and broke up
at thirty as this does.

## Found
- **53-16m** (S, open): where two drops close through a held film at 512, the water left between them breaks into a line of beads instead of draining (Splodascope, a small drop joining a ring, about 20 specks at 25 steps). With no film's law at all (`capCurve`'s `film` false) the two stay apart and nothing beads, so the law's spread along a short film is the place to look; `classicdish` holds its water drops by that law.
- **53-16r** (M, open): at thirty steps a second Splodascope and Classic still break into speckle on the 512 grid, before 53-16a and after it (table above). `oilspeckle` stops at 25 steps, under a second at thirty, and cannot see it. The fastest face grows about fourfold from sixty, not twofold, and Classic meets the substep cap, so the thirty-step case looks to be a limit of a term stepped explicitly rather than the three causes above; find which term by putting each back alone at thirty, then `npm run dropsalive` with `RATE=30`.
- **53-16o** (S, open): `filmrate` weighs one kick, and one kick's ratio moves by 0.4 when the kick is scaled by a part in a hundred thousand (the note on 53-3k below). Kick several times, hold the mean and print the spread, so a change of 0.1 can be told from the swing; its 2.4 was set on single readings.
- **53-16p** (S, open): `filmwait` passes on main by where its drops happen to sit. The large pair joins at 18.4 s as laid, 19.7 s with the radii 1% larger, 21.3 s laid half a cell down (a ratio of 5.27 where the check allows 5.2) and near 22.1 s half a cell across, against a bar of 22 s. With 53-16a the same four read 16.8, 17.6, 16.8 and 17.6 s, but half a cell across its small pair closes at 2.1 s (main's touches at 1.3 s and parts again), far ahead of the law, so the check would fail there on either. Lay each pair at several sub-cell places and hold the median.
- **53-16q** (M, open): since 53-16a the film test lets go of true films as well as pockets. Down the middle of a film the blurred oil's gradient points along the film, so `filmFaces` walks along it and meets only water, and water wider than five cells between two drops is no film at all (`FILM_FACES`): on Classic's plate at 512 `filmSqueeze` marks 7152 cells, 5606 of them in a film in open water, and 1415 are still films. The checks and films above do not miss the rest, and two tests that kept a true film of any width failed `filmwait` and `filmhold` (the story above). Whether those cells need the film's law or the take-back is the thing to measure first, by `dropsalive`'s count on Classic.

## Notes
- **53-16a**: its three causes are mended as above and `oilspeckle` holds them in CI, and at sixty steps a second the thirty seconds stay almost free of speckle. `Ships` waits for thirty steps a second (53-16r).
- **53-3k**: `filmrate`'s ratio moves by 0.4 with a part in a hundred thousand of its one kick. Five such kicks on the MacBook Pro on main at `b7777bc`: 2.32, 2.70, 2.59, 2.59, 2.61 (mean 2.56 against the bar's 2.4; sixty 5.69 and thirty 14.59 cells a step). With 53-16a three read 2.28, 2.90 and 3.18. On main's deploys since #2055 one Mac runner has read it 2.32 and the other 2.79, on the same commits. So 2.81 on the dome against 2.25 flat is inside one kick's swing and does not by itself say the dome moves it: read both as means over several kicks (53-16o) before the look or the bar moves.

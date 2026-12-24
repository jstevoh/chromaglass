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

## Found
- **53-16m** (S, open): where two drops close through a held film at 512, the water left between them breaks into a line of beads instead of draining (Splodascope, a small drop joining a ring, about 20 specks at 25 steps). With no film's law at all (`capCurve`'s `film` false) the two stay apart and nothing beads, so the law's spread along a short film is the place to look; `classicdish` holds its water drops by that law.
- **53-16n** (S, open): the thirty-second drop count 53-16a's row owes (`npm run dropsalive`, a report this adds: `splodascope` and `classic` at 512, sixty and thirty, with the carries' Courant number) has not been read since this; it needs a Mac, a minute a run.
- **53-16o** (S, open): `filmrate` weighs one kick, and one kick's ratio moves by 0.4 when the kick is scaled by a part in a hundred thousand (the note on 53-3k below). Kick several times, hold the mean and print the spread, so a change of 0.1 can be told from the swing; its 2.4 was set on single readings.
- **53-16p** (S, open): `filmwait` passes on main by where its drops happen to sit. The large pair joins at 18.4 s as laid, 19.7 s with the radii 1% larger, 21.3 s laid half a cell down (a ratio of 5.27 where the check allows 5.2) and near 22.1 s half a cell across, against a bar of 22 s. With 53-16a the same four read 16.8, 17.6, 16.8 and 17.6 s, but half a cell across its small pair closes at 2.1 s (main's touches at 1.3 s and parts again), far ahead of the law, so the check would fail there on either. Lay each pair at several sub-cell places and hold the median.
- **53-16q** (M, open): since 53-16a the film test lets go of true films as well as pockets. Down the middle of a film the blurred oil's gradient points along the film, so `filmFaces` walks along it and meets only water, and water wider than five cells between two drops is no film at all (`FILM_FACES`): on Classic's plate at 512 `filmSqueeze` marks 7152 cells, 5606 of them in a film in open water, and 1415 are still films. The checks and films above do not miss the rest, and two tests that kept a true film of any width failed `filmwait` and `filmhold` (the story above). Whether those cells need the film's law or the take-back is the thing to measure first, by 53-16n's count on Classic.

## Notes
- **53-16a**: its three causes are mended as above and `oilspeckle` holds them in CI; `Ships` waits only for the thirty-second count the row owes (53-16n).
- **53-3k**: `filmrate`'s ratio moves by 0.4 with a part in a hundred thousand of its one kick. Five such kicks on the MacBook Pro on main at `b7777bc`: 2.32, 2.70, 2.59, 2.59, 2.61 (mean 2.56 against the bar's 2.4; sixty 5.69 and thirty 14.59 cells a step). With 53-16a three read 2.28, 2.90 and 3.18. On main's deploys since #2055 one Mac runner has read it 2.32 and the other 2.79, on the same commits. So 2.81 on the dome against 2.25 flat is inside one kick's swing and does not by itself say the dome moves it: read both as means over several kicks (53-16o) before the look or the bar moves.

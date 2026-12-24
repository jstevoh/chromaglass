# 53-16a: Splodascope keeps clean oil on the app's 512 grid

Ships: 53-16a

Filmed on the Mac app at 512, Splodascope broke into speckle: ring walls frayed and fresh drops came up
dotted, over half the lit picture by five seconds. On the 256 the oil checks step, the plate is clean.
Three causes, each measured by putting it back alone:

- **A pour thinned the oil it fell in.** `pourVolume` adds up to 0.42 of the column and the carry took
  that much oil out with it, as if every bottle poured water: full oil read 0.40 a step after an oil drop
  landed in it, and the phase field settles a mix like that into a checkerboard. The volume is now given
  the oil of the cells it goes into, and water poured in oil opens a hole (`mixPour`).
- **Film Hold took a round pocket's wall for a film.** Its take-back of the waist's pull ran on every
  cell `filmSqueeze` calls a film, whose four lines find the wall of any pocket under 36 cells' radius
  both ways. The wall lost its own tension and frayed. A film is now water on a line whose two walls
  face each other, their normals 104° apart or more (`filmAcross`): a line along a pocket's wall meets
  one wall twice, 52° apart on Splodascope's rings.
- **And a small drop of water in oil** for one too, its own far wall across it. A walk along the film
  that keeps to the water runs on down a film and stops at such a drop's wall both ways (`filmGoesOn`).

The guess in this row, the push (`mixFilm`) unclipped at the open gap, was tested and is not it: at 25
steps the rings are smooth with the push alone. The two open drafts scale or damp the same terms on the
same cells, so the misread stays: #1850's line was run and does not cure it.

Measured by `npm run oilspeckle` (512, 25 steps): 144 specks and 204 ragged cells before, 1 and 2 with
this; at thirty steps a second 220 and 441 before, 1 and 3. The look itself, 25 steps: 150 specks to 20, all of them in one
place, where a small drop joins a ring. `filmhold` 6/6 (35 → 30 bodies).

## Found
- **53-16m** (S, open): where two drops close through a held film at 512, the water left between them breaks into a line of beads instead of draining (Splodascope, a small drop joining a ring, about 20 specks at 25 steps). With no film's law at all (`capCurve`'s `film` false) the two stay apart and nothing beads, so the law's spread along a short film is the place to look; `classicdish` holds its water drops by that law.
- **53-16n** (S, open): the thirty-second drop count of `53-6` (bodies on `splodascope` and `classic` at 512, sixty and thirty) has not been read again since this; it needs a Mac.

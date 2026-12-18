# The cellophane lab lines in `npm run polar`

Ships: 31p-3b

The owed lab lines of 31p-3b's check; the feature itself shipped in an earlier PR.

`npm run polar` section F4 puts the cellophane through the real plate shader on software WebGPU,
six lines, each against the laws in `lib/polarDish.ts`: one and two layers alone are the
one-retarder law at N times `CELLOPHANE_NM` at the cellophane's own angle (worst 1.1 levels, and
the two apart by 19); at the dish ring where the dish retards exactly one layer, a layer along the
hoop adds to the dish and a layer across it cancels, on all four axes (worst 2.0); a laid flow
with the dish and a layer is the three retarders in series, and with no dish the two (mean 3.2 and
2.5, p95 8.4 and 6.1); at 0 layers the angle changes no byte, with the dish in and out; at
Polarisers 0 the layers change no byte, each with a control that the dial reaches the picture.

Seven mutants of `platePolar.ts` were made and put back to set the bars: angle mirrored, layers
capped at one, 400 nm at 300, dish and liquid swapped in the three-retarder call, the layer
dropped under the dish, and 20 nm of stray retardation at 0 layers all turn lines red (the stray
one only the 0-byte line sees alone). The seventh, the branch taken at 0 layers, gives the same
bytes and is not told apart by any picture line. The numbers are in the comment at the lines.

## Found

- **31p-3b-gap** (S, open): the cellophane branch taken at 0 layers costs a three-retarder
  evaluation for nothing and no check can see it, because its picture is the same bytes. A
  per-frame cost reading would be the only line that could.
- **31p-3b-size** (S, open): `scripts/polar.mjs` is 58 KB, over the 40 KB warning. Its lab block is one `page.evaluate`; the
  next part added should go in a file of its own (`scripts/polar*.mjs`), not here.
- **31p-3b-rot** (S, open): no F4 line renders the plate turned, so nothing tells a cellophane
  angle fixed on the wall from one that turns with the plate (the dish and liquid angles go
  through the screen axes, `U.cellophaneAngle` is used raw). One `rotation: PI/4` render against
  the law, as `dPlaneTurned` does for the dish, would close it.

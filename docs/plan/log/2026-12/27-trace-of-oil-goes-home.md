# 38h-16aw: a trace of oil in the water goes home, and is not packed into pale specks (2026-12-27)

Ships: 38h-16aw

Pale patches with hard edges, a few cells across, stood in the dye of Classic's dish, with or without
bubbles, and once the smears beside the bubbles were gone they were what was left to look at.

**What they were.** Read from the solver's own fields after 40 s at 256² (MacBook Pro), each patch sat
where the water held 3 to 13% of oil with none of the oil's dye in it, or the oil that much clear water.
The plate reads a tenth of a column of clear liquid as a tenth of the lamp let through, which is right: at
one of them the oil share, 0.129, says a green of 97 of 255 and the picture had 83, against 1 beside it.
So the drawing was not at fault, and nothing in it changed.

**Where they came from.** Any moving rim leaves a smear of a few per cent behind it on a grid. The oil's
edge step (Jain's conservative phase field, `mixPhase`) then packed the smear up its own slope into
specks a cell or two wide and held them, because it takes the slope's direction at unit length however
faint the slope is. The colour had gone home without the liquid (`dyeWithOil`), so what it held was clear.
With the flow stopped, in a model of the two steps on that field: 16 specks at the start, 31 after 30 s of the edge
step alone, none after 10 s of Cahn-Hilliard alone, 6 after 30 s of both.

**The fix.** Jain's step is a model of an edge, and now runs only at one. The most oil and the most water
in the twelve cells about a face must each come to more than a trace (10 to 30%), or the step stands aside
and Cahn-Hilliard, which runs before it and holds the pressure a speck really has, takes the trace back to
the bodies (`atEdge`, `src/gpu/wgsl/fluid/oil.ts`).

`npm run oiltrace` (new) lays a trace of each liquid in the other on a still dish. Four seconds on, cells
over a twentieth: 0 and 0, with the old kernel 96 in the water and 125 in the oil. The largest step in the
picture from a cell to the next: 24 of 255, with the old kernel 83. Drops two, three and five cells in
radius keep 98.4, 99.5 and 99.8% of their oil (99.0, 99.7 and 99.9% before).

In Classic's own dish on the MacBook Pro, 40 s with the same hand in both builds, specks of one liquid in
the other (oil in water, then water in oil):

| dish | 20 s before | 20 s after | 40 s before | 40 s after |
|---|---|---|---|---|
| 256², no press | 5, 0 | 0, 0 | 12, 4 | 0, 0 |
| 256², glass pressed | 2, 2 | 0, 1 | 0, 8 | 0, 0 |
| 384², glass pressed | 3, 3 | 1, 0 | 2, 0 | 0, 0 |

By eye the hard patches are gone at 40 s in all three; at 20 s of the pressed 256² dish a few faint, soft ones are
left in drops that have just joined. Total oil is the same within 0.06%, rims are as wide as they were (2.10
cells and 2.12), and 40 s take as long to run (44 s and 43 at 256², 62 and 61 at 384²). Which drops join, and when,
differs from one build to the other; one run of each does not say whether joining got easier or harder, and
`joinpace` times two discs the same (0.527 s and 0.526).

A hard stir, five slightly different rates in each build (`stircount`'s dish, 512², no Film Hold): the specks the
stir leaves halve at rate 8 (1299 to 656) and fall by a fifth at rate 4 (279 to 224), and as many drops form within
the spread. Oil lost over the stir is the same at rate 2 (none) and rate 8 (2.5% before, 2.4% after); at rate 4 it was
0.22% (0.00 to 0.47) and is 0.73% (0.30 to 1.84), a lean and not a proof. `stircount` itself keeps its four red
lines in both builds, and `joinpace` its one.

**Tried and failed.** Dropping only the packing half of the edge step in a trace. Its spreading half, left on
by itself, draws oil out of every drop's tail: in the model a drop two cells in radius kept 67% of its oil over
30 s, 89% before.

## Found

- **38h-16cz** (S, open): with the glass pressed, some drops at 256² wear a rim of small teeth a cell apart,
  before and after this change alike.
- **38h-16da** (S, open): drops that have joined under the press carry broad cream areas where their dye has
  thinned. Not a trace of the other liquid; not looked into. Lava Pop's rolled glass (#2512) shows less of it.
- **38h-16db** (S, open): `npm run lavaround` stops before it judges anything. Its guard arm rewrites a line of the
  oil's kernel (`let g = vec2f(-8.0, 8.0);`) that `oilDyeCarry.ts` has asked for unchanged since #2300, so the arm throws.
  Neither file is touched here.

## Notes

- **38h-16aw**: a drop under about a cell and a half in radius is now a trace: in the model one of 1.5 cells kept 67% of
  its oil over 30 s (it kept all of it before), and one of a single cell goes. At 384² a cell of Classic's
  dish is about half a millimetre.

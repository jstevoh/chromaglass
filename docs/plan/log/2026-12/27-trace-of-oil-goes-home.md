# 38h-16aw: a trace of oil is not packed into pale specks, nor its dye heaped, nor drawn as a hole in the dye (2026-12-27)

Ships: 38h-16aw

Pale patches with hard edges, a few cells across, stood in the dye of Classic's dish, with or without
bubbles, and once the smears beside the bubbles were gone they were what was left to look at.

**What they were.** Read from the solver's own fields after 40 s at 256² (MacBook Pro), each patch sat
where the water held 3 to 13% of oil with none of the oil's dye in it, or the oil that much clear water.
The plate drew a tenth of a cell of clear liquid as a tenth of its area with no dye in it: at one of them
the oil share, 0.129, says a green of 97 of 255 by that rule, and the picture had 83, against 1 beside it.

**Where they came from.** Any moving rim leaves a smear of a few per cent behind it on a grid. The oil's
edge step (Jain's conservative phase field, `mixPhase`) then packed the smear up its own slope into
specks a cell or two wide and held them, because it takes the slope's direction at unit length however
faint the slope is. The colour had gone home without the liquid (`dyeWithOil`), so what it held was clear.
With the flow stopped, in a model of the two steps on that field: 16 specks at the start, 31 after 30 s of the edge
step alone, none after 10 s of Cahn-Hilliard alone, 6 after 30 s of both.

**The fix, first half.** Jain's step is a model of an edge, and now runs only at one. The most oil and the most water
in the twelve cells about a face must each come to more than a trace (10 to 30%), or the step stands aside
and Cahn-Hilliard, which runs before it and holds the pressure a speck really has, takes the trace back to
the bodies (`atEdge`, `src/gpu/wgsl/fluid/oil.ts`).

**What the films then showed.** With that alone (MacBook Pro, Classic left still for 40 s) the hard scraps were
gone and a wide, soft pale haze lay where they had been: 8.7% of the water pale, against 2.2% before. The
trace was the same few per cent, spread instead of packed, and the plate still drew it as a hole. Clear oil at
7% of a cell lit the deep blue's green channel from 5 to 71 of 255, with a front where the share crossed 1.2%.

**The fix, second half: the light.** The plate splits a cell's area between the two liquids because a drop
stands from glass to glass, so a cell that is part oil is the smear of a sharp edge (47z-1). A trace has no
edge near it. It is mixed through the depth, every ray crosses all the dye there is, and 7% of clear oil thins
the colour by 7% and no more. So where no edge stands within a cell (the same 10 to 30% as the solver asks,
`OIL_TRACE`, `src/gpu/wgsl/oilTrace.ts`) the trace and its dye are counted into the liquid they are mixed in,
as the plate's dye is packed (`pack.ts`), and the light goes through both by Beer and Lambert. Edges keep the
old rule: 0.03 of 255 the mean change over the edge cells.

`npm run oiltrace` (new) lays a trace of each liquid in the other on a still dish. Four seconds on, cells
over a twentieth: 0 and 0, with the old kernel 96 in the water and 125 in the oil. The largest step in the
picture from a cell to the next: 4 of 255, before 83. A wide 7% haze stands 6 levels over the clean water and 3
over the clean oil, with the old light 67 and 67. Drops two, three and five cells in
radius keep 98.4, 99.5 and 99.8% of their oil (99.0, 99.7 and 99.9% before).

**The third part: the dye.** Filmed again (MacBook Pro, the same two takes), the pale share of the still Classic dish's
water fell to 0.19% at 20 s and 0.47% at 40 s (2.77 and 2.18% before), and small dark squares stood where some of the
traces had been: 6 and 5 of them. The new light only showed what the solver held there. Two steps send stray dye back to
its own liquid, up the oil's slope (`homeward`) and down a blur of it (`bodyPartition`'s drift), and each took any
slope at all for the way home. In a trace out in the open that way leads to the trace's own middle, so its dye was
heaped there: in the lab a trace of 0.09 of a drop's dye in the water stood at 0.72 after two seconds, and one of 0.12
of the water's in the pool at 0.84 (2.07 after four). The oil's step now asks first whether a body is there to go
home to, by the same 10 to 30%. The water's follows a blur eight cells wide, and that blur is now of an oil whose
traces of water are counted as oil (`BODY_WAY`), so that only water which is a liquid of its own dips it and every way
in it leads there. A trace's dye then only thins: 0.074 and 0.064, and `oiltrace` holds it, the old way its control.

The first try at the water's side asked, like the oil's, whether the face stood near water. It cured the squares and
shut in whatever was more than four or five cells deep: a film of it had violet patches in the blue drops (9,357 pixels
at 20 s, 1,249 before), the water's pink caught in a fold and handed to the oil for good. No check of ours saw that. `oiltrace` now lays
the water's dye six cells inside a drop: two seconds on 33% of it is still in there (32% by the old way), and 88% with that first try,
which is the control.

**Filmed as shipped** (MacBook Pro, Classic left still, three starts, eight stills of each 40 s film): pale share of
the water, mean, 0.47, 0.38 and 0.47% against 2.09, 2.05 and 1.83% on main; hard pale border 0.30, 0.27 and 0.29%
against 1.34, 1.29 and 1.23%. The violet is as main's (67 pixels at 40 s, 66 on main). Soft red spots in the water went up,
89 over the 24 stills against 23: a trace of dyed oil now shows as faint dye where it used to show as a pale hole. No frame
dropped, and the solver step took as long as main's within the spread (timed on the build before last; only the
number the first blur is multiplied by has changed since).

The specks themselves, counted with the solver's first half alone: in Classic's own dish on the MacBook Pro, 40 s with the same hand in both builds, specks of one liquid in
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

Taking the haze home faster in the solver: a plain diffusion of whatever trace is over 1 or 2%, 12 cells² a second,
off at edges. It clears the haze in ten seconds and drains the small drops: two cells in radius kept 82.6% of
its oil over 10 s against 96.2%, and 95.0% with the drops' own side of each face held. The haze was the light's
mistake and not too much oil, so the solver is left as it was.

Asking of the water's drift, at each face, whether water stands near it: violet patches, above.

## Found

- **38h-16aw-2** (S, open): with the glass pressed, some drops at 256² wear a rim of small teeth a cell apart,
  before and after this change alike.
- **38h-16aw-3** (S, open): drops that have joined under the press carry broad cream areas where their dye has
  thinned. Not a trace of the other liquid; not looked into. Lava Pop's rolled glass (#2512) shows less of it.
- **38h-16aw-4** (S, open): `npm run lavaround` stops before it judges anything. Its guard arm rewrites a line of the
  oil's kernel (`let g = vec2f(-8.0, 8.0);`) that `oilDyeCarry.ts` has asked for unchanged since #2300, so the arm throws.
  Neither file is touched here.
- **38h-16aw-5** (M, open): soft red smears in Classic's pink water, near the water's own brightness, three to five times as
  many as before. They are the dyed trace a moving rim leaves, drawn rightly now; the thing to mend is the smear itself,
  in the carry (`splitcarry` measures it), not its light or its dye.
- **38h-16aw-6** (S, open): where a drop has just torn apart a clump of pale scraps still shows for a few seconds.
- **38h-16aw-7** (S, open): the biggest drop at 40 s was larger than on main in all three starts (15.0, 30.2 and 30.3% of the
  picture against 11.8, 24.9 and 16.7). Three films do not say drops join more easily; `joinpace` times two discs the same.

## Notes

- **38h-16aw**: a drop under about a cell and a half in radius is now a trace: in the model one of 1.5 cells kept 67% of
  its oil over 30 s (it kept all of it before), and one of a single cell goes. At 384² a cell of Classic's
  dish is about half a millimetre.

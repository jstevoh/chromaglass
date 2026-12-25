# 53-16s: the oil edge's tension step holds its bound on 1024², and still drops lose their teeth

Ships: 53-16s

**What was open.** The oil's surface tension is taken with a semi-implicit step (Hysing's),
which stays calm only if the pull is spread along the edge widely enough: the worst edge
wave's g·(3λΔt + 2) has to be under 4, and `capSpreadFor` picks the narrowest width that
holds it at 3. The spread could read 16 cells either way, room for a stiffness S of 193.
1024² at sixty steps a second is S 241 at the default Oil Tension, so there the width
stopped at 6.4 cells where 6.91 was asked, and past S 273 the 4 itself was broken.

**What changed (`src/gpu/wgsl/fluid/capFace.ts`).**

- `CAP_REACH` is 96 cells, not 16: room for S 11,500, which is every dial at its stiffest on
  1024² with the glass at rest. It is a ceiling and not a width. Every loop stops at its own
  width's end, so a softer edge costs what it did. Splitting the step was the other way: twice
  every pass for a width a fifth narrower.
- Past 4 cells of width (`CAP_LONG_FROM`, S 49: 768² and up at sixty) the Gaussian is read
  to √(1.5 + 4·ln w) widths (`CAP_ENDS`; 3.0 at the default on 1024²) and not 2.5. Its cut end
  lets a little of the shortest waves through, and the stiffness multiplies them, so a wider
  spread has to be read further to let through the same. This was not in the item; the new
  check line found it.

512² at sixty is under that width and is unchanged to the bit.

**The bound** (`npm run capbound`, 12 lines, seconds in node):

| 1024² at sixty | S | worst wave before | now (limit 3, step's own 4) |
| --- | --- | --- | --- |
| Oil Tension 0.9 | 241 | 3.608 | 3.0 |
| Oil Tension 1 | 268 | 3.945 | 3.0 |
| 1, Thickness 0 | 396 | 5.558 | 3.0 |
| 1, glass lifted to twice its gap | 1073 | 14.202 | 3.0 |
| 1, Thickness 0, Oil Thickness 0.3 | 2229 | 28.98 | 3.0 |
| 1, Thickness 0, Oil Thickness 0 | 9471 | 121.7 | 3.0 |

**On the solver** (one drop of radius 120 on 512², the tension raised to each S, Dawn on the
software GPU, main against this branch). These are steps of 8/60 s, and past 1/30 s a step is
spread at the width of half its own S (53-3k-1), so each is a harder case than 1024² at sixty
with the same S:

| S of the step | tallest wave not laid, cells | fastest edge face at the end, cells a step |
| --- | --- | --- |
| 30 | 0.00 → 0.00 | same to the bit |
| 103 | 0.25 → 0.01 | 0.07 → 0.01 |
| 241 | 0.24 → 0.02 | 0.16 → under 0.01 |
| 1071 | 14.45 → 0.03 | 214 → 0.01 |
| 9471 | main not run → 0.09 | main not run → 0.03 |

The width of the last row of the bound's table was run too, on the only step the probe can ask
it with, S 18942, twice its own. That one is not calm (Found, below).

So at the default tension the visible fault was not a runaway: it was about a hundred small
teeth, eight cells long and a quarter of a cell high, that stood on a still drop's edge for
good. The runaway is there with the glass lifted.

**Checks.** `capbound` line 5 asks for 3 on 1024² (it held 3.608 under 4), at the six settings
above and at 1975 S between (2.989 to 3.028). 5b sums the spread as the shader's own loops do
and holds their shape to the text; 5c and 5d are its controls; 5e holds what the cut end lets
through under 0.7 (0.611 at most; at 2.5 widths 1.65 to 26.7). `capwave` line 2's bar goes from
half a cell to a tenth: main's 0.22 teeth passed it. `pinch` 6 of 6 on this branch (its grids
sit where the spread is unchanged by the last widening): the beads 4.46 widths apart, the oil
17940.2 before and after. `edgesteps` all ok. All 376 shaders compile and build (Dawn in node; the
check's own page was lost here after ten minutes).

**Phone.** The phone runs the same solver on a smaller grid; nothing phone-specific.

## Found

- **53-16s-1** (S): **the tension step under a lifted glass with the thinnest liquids.** The thinnest pair (Thickness 0 and Oil Thickness 0) under a glass lifted to twice
  its gap is S 37,900 on 1024² at sixty, still past the reach (S 11,500). No scene sets it; the
  bound there wants the step split, or the tension's seconds capped as the bottle's are.
- **53-16s-2** (S): **the tension step at thirty a second with the thinnest liquids.** A step longer than 1/60 s is spread at half its own S at least (53-3k-1), a choice measured at
  S 241. It holds a drop still to S 9471 over 28 steps and does not at 18942: there an oval of
  2.7 cells grew on a drop of radius 120 in 28 steps, its fastest face under 1 cell a step. That
  is 1024² at thirty steps a second with both thickness dials at 0. Main's 6.4 cells are far
  under that width too, so it is not new; the law past 1/30 s wants its own bound there.

## Notes

- **53-16s**: cost. 1024² at the default tension reads 45 cells a pass, not 33, in the two
  spread passes. The frame time on a real GPU was not read.
- **13-native-1h-2i / 47p-7c-2w-d-3h**: this does not cure Classic's own runaway at 1024². Read
  before #2145 came in, both the old and the new spread went from 8 to about 50 cells a step
  there, so that has another cause. It was not read again after #2145.
- **53-16s**: `npm run capwave` in full (about twenty minutes on software) was not run on this branch; its
  own drop and step were, on Dawn: 0.22 of a cell on main after 24 steps, 0.02 here.
- **38h-16f**: `npm run checks` was red on main. Two changes that each fitted (#2209's `halves`, 9, and
  #2191's `marangoniburst`, 8.9) put lab49 at 20.9 of a part's 18 minutes. `bubblelevel` (3) runs in
  lab20 now, 15 minutes there and 17.9 left in lab49.

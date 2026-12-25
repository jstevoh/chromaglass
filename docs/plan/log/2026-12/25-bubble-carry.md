# A drifting bubble no longer makes dye: the old plate carries dye per unit of liquid

Ships: 38h-16w

With Thin Gap off, a bubble drifting a fifth of the plate left it with 0.120% more dye than it
began with, against the 0.1% bar of `npm run bubbleair`, the one line `oldplate` was still owed
for. The plate keeps dye as an amount a cell: the concentration times the liquid's share of that
cell's column. Under a bubble the air has part of the column, so the amount steps down at the
bubble's edge while the concentration of the liquid beside it does not. The carry
(`macCormackAir`) interpolated that amount along the flow, and the flow at a moving bubble is the
push the arriving air makes: out ahead of it, in behind it. Carrying the step in the amount
through that flow as though it were the liquid's own unevenness made a little dye every step.

Two things were wrong, and both are mended in the carry, where the fault was.

1. **Dye rides the liquid.** `macCormackAirKernel` now runs the same scheme on the amount and on
   the liquid's share as it was before the air moved, takes their ratio (dye per unit of liquid),
   holds it between the concentrations of the cells it was read from, and puts it on the arrival
   cell's own share. A uniform pool with a bubble in it is then carried as uniform, which is what
   the liquid does. Where no air is in the stencil the result is the plain kernel's to the bit.
2. **The flow's spreading is not counted where the air moved.** The carry thins or thickens a
   column by the flow's divergence. The air's push is a divergence the dye must not answer (the
   exclude stage already moves what the air displaces), and the old kernel subtracted the push
   asked for at each cell. But the old plate's projection is collocated and delivers that push
   smeared two cells along each axis, so the subtraction left a residue with both signs. Over a
   uniform column it cancels; across a bubble's edge, where the column steps, it does not. With
   (1) alone the drift read -0.060%. So within two cells along either axis of a cell whose air
   share changed this step the carry does not apply that term. A bubble that stands still changes
   no air and keeps the term whole.

Read on the check's plate (128², Classic, Thin Gap 0), dye total against the plate before the
bubble:

| | before | after | bar |
|---|---|---|---|
| drifting sixty steps | +0.120% | +0.010% | 0.1% |
| put down whole | +0.030% | +0.043% | 0.1% |
| popped | +0.029% | +0.043% | 0.1% |
| the popped hole fills back | 0.978 | 0.985 | over 0.5 |

`oldplate` is out of `--owed` in scripts/checks.json; no bar, plate or reading changed. The two
that rose are said plainly under Found (38h-16aa): putting a bubble down adds 0.043%, and the old
carry hid a third of it by thinning the ring beside the bubble by mistake.

The new kernel is in a module of its own, `src/gpu/wgsl/fluid/macCormackAir.ts`, with
`AIR_LIQUID` moved there from `gap.ts` (which imports it), so `gap.ts` shrank from 35.3 KB to
34.1 KB instead of passing 40 KB. No TypeScript in the step changed: the pass, its bindings and
its arguments are the ones PR 2110 gave it. The phone and the Mac run the same engine, so this is
their version too; no phone file or touch handler changed.

## Found
- **38h-16z** (M, Claude, open): the other things the liquid holds are still carried by the plain
  kernel through the air's flow on the old plate: a poured liquid's share, the oil, the chemistry.
  Each has the same step at a bubble's edge, so each should make or lose a little the same way.
  The `species`, `mix` and `maze` lines of `npm run bubbleair` read the thin gap's carries, not
  these. Read their totals with Thin Gap off, then give them the carry the dye has
  (`macCormackAirKernel` takes any kernel with the four anchors).
- **38h-16aa** (S, Claude, open): putting a bubble down adds 0.043% of the plate's dye (0.028% for
  the drifting one's), all of it on the step the air arrives and none after. With the
  air's push off it reads 0.000%. The push carries dyed liquid outward past the pool's edge while
  `airExclude`'s levelling also puts the footprint's whole amount back into the level, so the
  ring the push moved is counted twice. Inside the 0.1% bar, and one-off for each bubble, but a
  look that spawns hundreds adds it each time. The levelling should lift by what the air
  displaced less what the flow already carried out.
- **38h-16ab** (M, Claude, open): the hold in (2) is a shortcut. It gives up a press's thinning
  in the two cells beside a moving bubble's edge for the step it moves, and its reach is the
  stencil of this projection written down by hand. The real quantity is the divergence the
  projection left, which is known from the pressure it solved: read the carry's divergence from
  that (or move the old plate's projection to faces, as the thin gap's is) and the hold goes.
  It is also what is left of the drift's error: after the put-down the drifting bubble still
  loses 0.018% over its sixty steps, about 0.0003% a step where main made 0.0017% a step, so a
  bubble that drifts for six hundred steps would pass the bar's 0.1% the other way.
- **38h-16ac** (S, Claude, open): with no air at all the old plate's dye total falls 0.003% over
  sixty steps on this plate (the probe with the push off). Not the air's; the plain carry's
  clamp or the edge of the plate. Small, and worth a line in a conservation check.

- **38h-16ad** (S, Claude, open): from the skeptic's pass on the check. The `oldplate` total
  lines would also read green if the air's push on the old plate's flow were lost, since the
  carry then falls back to the plain kernel and reads 0.000% and -0.003%; the `press` lines that
  read the flow round a bubble run the thin gap. Give the old plate's drifting run a flow line
  (the liquid goes round the bubble, a number chosen before it is read). And no `oldplate` line
  reads where the dye is, only its total: a thin wake could be offset by the level elsewhere
  (`runIn` already returns the lowest and highest cell).

## Notes
- **15g-8c**: the drift's total no longer keeps it open: every `oldplate` line of
  `npm run bubbleair` holds as a plain line. What is left of it is `airExclude` itself, which
  15g-8c asked to go and 38h-16f kept and made keep the dye; 38h-16v (a height field the solver
  carries) is what would replace it.
- **38h-16f, 38h-16k**: `macCormackAirKernel` moved from `gap.ts` to `macCormackAir.ts`, and it
  no longer subtracts the air's asked divergence at the cell (see 2 above); the pass still hands
  it `invDt` and the scale, unused, so the step's code did not have to change beside two open
  PRs.

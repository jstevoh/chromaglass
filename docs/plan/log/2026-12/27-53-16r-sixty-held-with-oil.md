# 53-16r: a plate with poured oil keeps sixty steps a second and gives up its grid

Ships: 53-16r

**What was reported.** On a laptop that cannot hold sixty steps a second, oil poured by the music broke into a
mist of specks within seconds and stayed that way.

**What it was** (diagnosed in the thread before this one, on the owner's MacBook Air, Metal, Oil and Water with
its pour cords under the harness's music, thirty seconds a run). The governor's first move on a slow plate is to
halve the step rate, "the free thing to give". The oil edge's pull is one semi-implicit step a solver step, with
its curvature spread for a sixtieth of a second (`capPaceOf`), so over a thirtieth its worst wave is at 5.2 to
5.6 against a bound of 4. With the grid pinned at 512²: 6.67% of the plate mist at thirty against 1.07% held at
sixty, the fastest face 17.7 cells a step against 4.5, and 0.13 to 0.15 liquid seconds computed a wall second at
thirty against 0.21 at sixty. Thirty bought nothing and cost the oil its body.

No one step a frame passes both `joinpace` and `filmrate` at thirty (the share of a step each edge can stand,
the leak scaled by the rate, the spread at thirty's own width: each built, each fails one). So this is the
smallest form of the repair: the plate is not taken to thirty while an oil edge is on it.

**What changed.**
- The solver says each step whether the edge's pull ran on poured oil, and the rate that pull holds at
  (`edgeLaid` in `src/gpu/fluid/passes.ts`, set by `capFaces`; handed on as `carryHeard.edge` in `reads.ts`,
  with no readback). The renderer hands the largest of its layers' (`CarryReading.edgeRate`, `src/engine/start.ts`).
- The carry watch answers `holds(rate)` (`src/lib/carryWatch.ts`), kept for five seconds after the last such
  step (`EDGE_HOLD_S`), so a cord that takes Oil Tension to nothing between beats does not let the rate go.
- The governor (`src/lib/governor.ts`) asks it at both of its ways to thirty. Missed steps give up the next
  smaller grid (the next rung where none is smaller; at the last rung sixty is held and nothing moves). Slow
  frames with the GPU under budget give up the next rung. A plate found at thirty when oil is poured goes back
  to sixty at once, a grid down. The moves are logged as `edge`.
- The solver's step is not changed.

**What this costs, said plainly.** A slower Mac with oil on the plate now draws a coarser grid where before it
kept the grid a little longer and halved the rate. On the Air the old governor ended at 256² anyway, four
seconds later and at thirty, so there the trade is small; on a Mac that could hold 512² at thirty and cannot
hold it at sixty, the picture is a grid softer (384²) and the oil is whole. Stills of the same look pinned at
512², 384² and 256², and the before and after, are on a page for the owner.

**Read on the owner's MacBook Air** (Metal, quality on Auto, opening at 512² and sixty, Oil and Water with its
pour cords, 30 s a run, two runs an arm; identical runs differ up to twofold, so this is a direction, not a size):

| arm | mist, % of plate | oil mean | steps computed a second | ended on | the governor's moves |
|---|---|---|---|---|---|
| before, run 1 | 2.20 | 0.046 | 30 | 256² at thirty | thirty at 4.9 s, then 384² at 9.0 s, 256² at 13.2 s |
| before, run 2 | 3.66 | 0.031 | 19 | 256² at thirty | thirty at 4.8 s, 384² at 9.1 s, 256² at 13.2 s, then hunting between 256² and 512² |
| after, run 1 | 1.98 | 0.051 | 60 | 256² at sixty | `edge` to 384² at 4.8 s, to 256² at 8.8 s |
| after, run 2 | 1.43 | 0.049 | 60 | 256² at sixty | `edge` to 384² at 4.9 s, to 256² at 8.9 s |

The plate never left sixty after, and computed every step it owed (60 a second against 19 to 30). The mist fell
less than the pinned readings promised (a mean of 2.9% to 1.7%), because the old governor, left free, also
shrank the grid, which the diagnosis had pinned. Pinned at sixty the Air computed about 13 steps a second at
512², 36 at 384² and 60 at 256², which is why both arms end at 256².

**The checks.**
- `npm run carrycap` 20/20 to 28/28. New, each with its control: with an edge heard, missing steps at 512² move
  to 384² at sixty at 4.9 s where the same frames with none go to thirty at 4.9 s; slow frames under budget give
  up 512² at two pixels for 512² at one and keep sixty where the control halves the rate; a plate at thirty is
  back at sixty 17 ms after the pour, at 384²; twenty seconds of missed steps at 256² hold sixty with no move
  where the control ends at thirty; an edge last heard 4.9 s ago still holds and one 5.1 s ago does not; ambient
  mode makes no move on the edge; and the wiring, read from the source. Each of the three rules, the ambient
  guard and the last rung's hold, removed from a copy, turns its own line red.
- `npm run rungs` 306/306, `npm run substeps` 17/17, `npm run capbound` 16/16, as on main.
- On the Air at this branch's head, as on main: `joinpace` 5/5 (thirty takes 1.027 of sixty's time, limit 1.05),
  `classicdish` 13/13, and `filmrate` still red at its thirty arm (2.33 and 2.67 against 2.4). `filmrate` steps
  the solver at a thirtieth itself, so the governor cannot answer it; no limit or input of any check was moved.

## Found
- **53-16v** (S, open): ambient mode stands at thirty steps a second by its own rule (`stepRate`, `sample` in
  `src/lib/governor.ts`), so a look with poured oil left in ambient mode is still stepped at thirty and its oil
  still tears. This PR leaves ambient alone and `carrycap` holds that it makes no move there. It goes away with
  38h-16cy-6d (the edge stepped twice inside a thirty step); until then, either ambient keeps sixty while an
  edge is heard, or it is left. Read the mist in ambient on a Mac before choosing.
- **53-16w** (S, open): at the last rung with an oil edge, missed steps now move nothing (sixty is held, slow
  and whole). A heavy post pass could still be given up there and is not, since the missed-steps rule returns
  before the post level is tried. Small; needs a replay line in `carrycap` or `rungs` first.
- **53-16u** (M, open): each edge cell taking the share of a step its worst wave can stand (the held draft's
  form) is worked out from the worst wave any edge could carry, so at thirty a long gentle curve is slowed as
  much as a one-cell tooth. An implicit solve along the edge would slow each wave by its own amount. Only worth
  it if thirty is ever to be taken with oil by one step a frame, and only if joining then reads no slower than
  at sixty (`joinpace`).
- **52-13a-16** (S, open): held at sixty with Oil Tension 0, Oil and Water's fastest carried face is three
  times what the thin solve gave it (2.96 cells a step carried, 0.97 solved, in water). Something laid after
  the solve sets the carry's pass count there; find which force it is before anything else is sped up.
- **52-13a-17** (S, open): a step's cost is not in line with its carry passes once oil is on the plate (2
  passes hold sixty steps a second, 5 hold 15, 10 hold 11). Read the kernel timer with oil poured and tension
  off to see what else the oil costs.
- **52-13a-18** (M, open): even whole, poured oil keeps a small laptop from sixty at 512² (9 passes, about 13
  steps a second computed pinned at sixty; 36 at 384², 60 at 256²), so with this PR the Air draws Oil and Water
  at 256². The headroom to win back is the oil's own cost at 384² and 512² (52-13a-16 and 52-13a-17 say where
  to look first).

## Notes
- **38h-16cy-6d**: still open, and now the only form left of this repair: the edge's pull, the pressure solve
  and the carries stepped twice at a sixtieth inside a thirty step (`step()` in `src/gpu/fluid.ts`, which is
  about a hundred bytes under its size limit, so the new code goes in a module beside it; impulses laid once a
  step, the kick among them, must not be laid twice). It is what turns `filmrate` green, lets thirty be taken
  again with oil on the plate (the governor's `holds` then answers true and this PR's rules fall silent), and
  answers 53-16v.
- **53-16a**: the three drafts that carried the share of a step (the newest, and the two before it) are closed
  with a link to this PR, their branches kept: the share breaks `joinpace` (1.228 against 1.05) and does not
  keep the oil whole (2.32% mist at thirty).
- **52-13a-8**: its "86 carry passes" for Oil and Water under music is this fault, not a new one.
- **53-2b-2** (stop dropping the rate first): this PR does that only where an oil edge is heard; the general
  question is still the owner's.

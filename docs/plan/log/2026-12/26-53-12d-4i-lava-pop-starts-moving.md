# Lava Pop's drops move from its first step

Ships: 53-12d-4i

A film of Lava Pop opening on the Mac showed its drops lying nearly still for about 0.8 s and then all
setting off in the same frame (the difference between neighbouring frames went 0.051 to 0.365 in one).
53-12d-4f suspected the oil's own pull and asked for proof.

**What was wrong.** The pull is the oil's surface tension acting at its edges (`capCurve`, `capSpread`,
`capFace`). It was one of the parts built behind the show, so a plate opened with no surface tension at all
and got the whole of it in the one step where its last kernel was ready. Lava Pop has nothing else to move it
at the start: no music, a slow plate, drops laid at rest. A drop laid out of round is also furthest from round
at its start, so the pull came on at its strongest.

Shown with the parts held back on purpose until step 24 (`npm run opensmooth`, new; the speed of the
liquid under the oil's edges, in cells a step, 256²):

| | step 0 | step 1 | steps 20 to 23 | step 24 | step 25 | step 26 |
| --- | --- | --- | --- | --- | --- | --- |
| before | 0.0000 | 0.0000 | 0.0000 | 0.0640 | 0.0950 | 0.1003 |
| now | 0.0670 | 0.1060 | 0.0452 to 0.0463 | 0.0474 | 0.0473 | 0.0490 |
| every kernel ready from the start | 0.0669 | 0.1061 | 0.0465 to 0.0478 | 0.0483 | 0.0486 | 0.0478 |

**What changed.** The pull is waited for before the first step, as real surface tension is there from the
moment the oil is. Easing it in over half a second, the other way 4f offered, was not taken: a liquid whose
surface tension grows from nothing is not a real one.

**How it fits under the bar.** The pull was four pipelines and the opening's bar (52, the owner's) had room
for one. Three pairs of kernels that did nearly the same work are now one each, told which job they do by a
number in their arguments:

- the gap laid at rest (`gapRest`) is `squeezeUpdate` with its rest flag up;
- the seed's share of oil (`seedShare`) is `seedGrain` with its share flag up;
- the vote on what a drop is made of (`capVote`) is a third output of `capSpread`.

A plate with every kernel built is the same as `main`'s bit for bit: every field (velocity, oil mix, dye,
grain, oil dye, species, liquids) hashed on a new plate, after 5 steps, after a clear and after 3 steps of a
re-laid plate, at 256², and again at 512². With the late parts held back the two differ from the first step,
so the comparison does see a change.

At 512² the opening is the same: 0.2753, 0.4076, 0.3594 for the first three steps with the late parts held
back, 0.2748, 0.4081, 0.3599 with every kernel ready.

`openingtime --bar`: 52 asked of 52 allowed, none building on a frame (51 before). The phone and the Mac app
run the same engine and have this with no code of their own.

## Found
- **53-12d-4j** (S, open): the opening is at its bar with no room (52 of 52). The next part that asks for a
  pipeline before the first step has to give one back first.

## Notes
- **53-12d-4e**: `capCurve`, `capSpread` and `capFace` are now waited for on every look whose oil pulls, so
  part 2's and part 5's counts on the Mac move with them.

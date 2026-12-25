# Auto keeps what it learnt when the step rate changes, and sixty comes back on its own price

Ships: 47p-7c-2f, 53-2b-1

Five small speed leftovers, read against `origin/main` `e017870`. One is code (a part of 53-2b),
one was already shipped and only needed closing, one is a note, and two wait on a Mac or on a
better step.

**What was wrong (53-2b, the part taken).** The governor keeps what a step costs on each grid
(`stepAt`) with no word of the rate it was read at. A step is not the same price at every rate: at
thirty it covers twice the time, so the carries substep more and the film levels twice. After a
drop to thirty, a step that read more than 35% above sixty's kept value for five seconds was taken
by `remember()` for a different plate: every kept cost was dropped and the held rung forgotten. The
same happened again on the way back. And the climb back to sixty was priced with thirty's step, so
on a plate where `draw + step at thirty` was at or over the 11 ms budget sixty never came back,
though sixty's own step fitted. The climb block was also gated on this rate's own price being under
budget, so on such a plate no climb was even considered.

**What changed.** `src/lib/stepRates.ts` (new, `StepRates`) sits beside the kept costs. When the
rate changes it reads the ratio of the new rate's step to the old on the grid in use, keeps it if it
lies between one and the ratio of the two rates (within the same 35% the memo's drift allows), and
puts every kept cost in the new rate's terms; a reading outside that is a different plate, as
before. `workAt` prices a climb to another rate with that ratio (one until both rates have been
read, so a machine that never changed rate behaves as it did), and the climb's gate takes the
cheaper of this rate's price and the faster rate's when the governor is below sixty with no post
given up. `governor.ts` had 96 bytes of room under the 102,400 limit, so the eight places that
stamped a failure and then counted it were folded into `counted(which, at, now, held)`; the file is
102,395 bytes.

The governor's split (47p-7c-2s-a) merged while this change waited on its checks, and moved the
body of `remember()` into `src/lib/governorMemo.ts`. On the merged tree the `settle` call stays
in the governor's own `remember()`, in front of `GovernorMemo.remember` and under the memo's own
guard (a settled rung, no crossfade), `governor.ts` is 89,045 bytes, and `npm run rungs` reads
290 of 290 (284 of 290 with that one call taken out: the six replays above). `src/lib/README.md`
was 189 bytes under the size limit on main by then, so the passage this change adds to it was cut
from 401 bytes to 185; the file is 4 bytes under the limit and its split is already filed
(54r-6g, 13-native-1h-13h).

**What it measured.** `scripts/rungs-rates.mjs` (new, run by `npm run rungs`) replays made machines
whose step costs k times as much at thirty as at sixty, and four table lines on `StepRates` alone.

| | unchanged governor | this change |
|---|---|---|
| `npm run rungs`, the 266 lines main has | 266 of 266 | 266 of 266 |
| the 7 new replay lines | 1 of 7 | 7 of 7 |
| the 4 new table lines on `StepRates` | not there to run | 4 of 4 |
| `npm run carrycap` | 20 of 20 | 20 of 20 |

The six replays red on the unchanged governor: a 2.5 ms step 1.6 times dearer at thirty lost its
held rung for 44 of the seconds after the drop, and four seconds after each rate change its kept
cost was still the other rate's (2.5 ms at thirty, 4.0 ms back at sixty; 4.0 and 2.5 ms now); a
3.2 ms step at 1.6 times (at thirty from 61.8 s) and a 2.5 ms step at 2 times ended the 240 s run
still at thirty (sixty returns now, and both end at 512² Retina at sixty); a rung left for cost
(768², 7.5 ms a step) was climbed to again at 121.5 s, 20 s after the rate dropped, and left again
at 125.5 s (no climb now); and a plate that misses a third of its refreshes at sixty from the first
minute on, whose frame at thirty is over the budget, was never offered sixty again in ten minutes
(none against the two the same plate gets when its step costs the same at both rates; two against
two now). The one green before and after is the control, a step the same price at both rates.

The one skeptic pass (`check-skeptic`) found two of the first draft's lines could not fail for
their claim, and both were rewritten before the push. The kept cost was read thirty seconds after
the change, by when a governor that wipes its table has measured the step again; it is read at
four seconds now. The misses-at-sixty line missed from the start, so its plate never left 512² at
one device pixel, where thirty fits too, and it read two against two whatever the governor did; it
now misses only once the plate has settled, counts only moves from thirty to sixty, and asks for
at least one return and no more than two. Controls on the final file, each run and then put back:
`over()` made to return 1 turns 5 lines red (272 of 277); `settle` made a no-op, 8 (269); the
doubling of the retry wait taken out of the governor, 4 (273: the three lines main already has for
it, and this one at five returns against five).

No phone surface: nothing here draws or adds a control. No shortcut: the ratio is measured on the
machine, not assumed.

## Found
- **53-2b-1** (S, done here): the governor's kept step costs carry the rate they were read at; a
  rate change is not a different plate, and sixty is priced with sixty's own step
  (`src/lib/stepRates.ts`, `scripts/rungs-rates.mjs`).
- **53-2b-2** (S, the owner's call): stop dropping the rate first. Once thirty has been read to
  save nothing on a plate (the step at thirty near twice sixty's), the governor could give the rung
  and keep sixty. That trades resolution for smoothness, against "keep the MacBook Pro at top
  resolution", and `npm run rungs` ("gives up the rate first", "and only then starts giving up the
  picture", "the picture is restored before the step rate") and `npm run carrycap` ("halve the
  rate first, as main does") assert today's order. Not built: `docs/plan/needs/53-2b-2-rate-first-owner.md`.
- **53-2b-3** (M, open): predict a step's cost at a rate never visited from its pass and levelling
  counts (`carrySub`, the Cahn-Hilliard and soap plans, `levelSubs`), so the first drop to thirty is
  priced before it is made. Needs the counts to cross GPU, engine and `PlateRenderer` to the
  governor, a change of shape between domains, so the owner is asked first; and real pass costs
  from a Mac. 53-2b-1 learns the same ratio by making the move once.
- **53-2b-4** (S, open): the memo saved while at thirty holds thirty's step costs, and a launch
  opens at sixty, so it reads them as a different plate after five seconds, as before this change.
  Save the rate with the memo, in `src/lib/governorMemo.ts`, where the split (47p-7c-2s-a) put
  the memo's code.
- **53-2b-5** (S, open): read the real ratio on the Air: Classic's step at thirty over its step at
  sixty, on the same grid. The replays use 1.45 to 2. `docs/plan/needs/53-2b-5-step-ratio-air.md`.
- **53-2b-6** (S, idea): a drop to thirty that bought nothing (the ratio near two and the frame no
  shorter) could be undone at once, as a lag drop that bought nothing is (47p-7c-2n-b), instead
  of waiting out the retry. Goes with 53-2b-2.

## Notes
- **53-2b** 2026-12-25: a part shipped as 53-2b-1 (above). Still open: the rate-first order
  (53-2b-2, the owner's call), the prediction from pass counts (53-2b-3, a cross-domain export) and
  the Mac baselines (53-2b-5). The 0.05 s cap the row names was lifted at thirty by 46e-7e.
- **14aa-4** 2026-12-25: a climb to another rate is now priced with the ratio measured between the
  two rates (53-2b-1); a climb to a grid never visited is still predicted from the cells.
- **47p-7c-2f** 2026-12-25: closed here. Its fix was on main already (`FLOOR_MISS_SHARE` and
  `refreshMissShare` in `src/lib/governor.ts`) with its replay in `npm run rungs` ("47p-7c-2f:
  Classic on the Air at thirty steps ..."), green on `e017870`; the row only lacked its strike.
- **46j-4e** 2026-12-25: read, no code. With a live species snapshot `commit` (280 bytes) still
  falls outside the 920-byte inlining budget in `stepBubbleMerges` (691 + 152 + 67 = 910 before
  it), so it stays a call; it allocates nothing.
  A note, not work: close it unless a profile on the Mac shows the call.
- **48q-5** 2026-12-25: not taken; it needs films on a Mac (settings tried by eye and by
  `npm run pace -- --film`), which a cloud session cannot make.
  `docs/plan/needs/48q-5-splodascope-pace-mac.md`.
- **53-3k-2** 2026-12-25: stays an idea. A narrower spread at sixty needs the stabler,
  pressure-coupled tension step first and is judged on looks; nothing to build in this lane.
- **47p-7c-2s-a** 2026-12-25: the split merged while this change waited. `src/lib/stepRates.ts`
  stays a module beside the governor, and its one call into the memo's costs was carried to the
  governor's `remember()`, in front of `GovernorMemo.remember`.

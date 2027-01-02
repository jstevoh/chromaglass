# 46j-4g: the merge is compiled by itself, so the ear's check stops flickering

Ships: 46j-4g

`npm run eargc` went red and green on the same code, on line 46j-4c (a merge at V8's inlining
budget cut to 800 bytes makes within 10% of the bytes it makes with every callee inlined). Twenty
runs of the whole check on main (`131229b`, Node 22.24.0, a cloud session): 15 read `162.2 B a
merge at 800 against 162.2 at 3000` and passed 33 of 33, 5 read `684.2 B` (4.22x) and failed that
one line. After this change: 20 of 20 read 162.2 (one 154.6) and pass 33 of 33; the field alone
reads 162.2 in 40 runs of 40 at 800 (one 154.6), 10 of 10 at 3000, and in 48 of 48 with four,
eight and twelve runs sharing the four cores. The control holds: 30,049.6 B a merge at 300
(185x the floor; main reads 30,333.2).

What was wrong. The merge was the tail of `stepBubbleMerges`'s loop, and it asked the compiler to
inline three more helpers there (`volInto` twice, 161 bytes each, and `radiusInto`, 179) on top
of the three every touching pair needs (`pairReach` 351, `getPrev` 152, `keepNext` 67): 1,071
bytes, over the 800 the check holds and over V8's own 920. `--trace-turbo-inlining` over red and
green runs shows the last compile of the loop takes the three hot ones and then has room for
exactly one of the merge's three sites. Which one turns on the call counts at the moment it
compiles, and the loop is recompiled several times in the warm-up after eager deopts, so that
moment moves. With `%GetOptimizationStatus` printed over 30 runs, every 684.2 run (7 of 30) had
`volInto` still in baseline (one of its sites inlined, `radiusInto` left out), and every 162.2
run had `volInto` compiled by itself (`radiusInto` inlined). A helper left out of line boxes its
floats until it has been called often enough to be compiled alone. `volInto` runs twice a merge
and gets there inside the check's warm-up of 40 fields (1,600 merges); `radiusInto` runs once a
merge and needs more. Changing only the warm-up's length in a scratch copy of the field, eight
runs each on main: 30 and 35 fields read 639.0 or 684.2 in 8 of 8; 40 fields, 162.2 in 7 and
684.2 in 1; 80 fields, 162.2 in 8 of 8. So there were two outcomes, one settled by about 1,500
merges and one between 1,600 and 3,200, and the check measures at 1,600.

What changed. The merge is now `mergePair` in `src/lib/bubbleStep.ts`, a function of its own that
`stepBubbleMerges` calls once a pair's film has drained, with the pair's four floats (offset,
distance, reach) in a new `scratch.pair` so none is boxed as an argument. It is 1,532 bytes of
bytecode, past the size V8 inlines at all (460), so it never bids for the loop's budget (the
trace says "Cannot consider ... for inlining" every time), and its own compile has only the three
helpers to take in (501 bytes), which it does in every trace. The code inside is the old branch
moved, nothing else: ten bubble checks print the same numbers line for line on main and here.
`scripts/eargc.mjs`, `scripts/eargcbubbles.mjs` and `scripts/checks.json` are untouched.

## Found
- **46j-4h** (M, open): a full collection with no bubble alive throws the compiled bubble step
  away. Printing every window of 46j-4c's field (the check keeps the least of three), the third
  and later windows read 384,000 to 790,000 B a merge in 25 of 30 runs on main and in 6 of 6
  here: at the third `gc()` V8 prints "marking dependent code for deoptimization, reason: weak
  objects" for `pairReach`, `stepBubbleMotions`, `stepBubbleMerges`, `stepBubbleCrowding`,
  `stepBubbleRings` and `step`, then a "wrong map" deopt, and the whole step runs in the
  interpreter until it is hot again. Not traced to its object: the likely one is a hidden class
  that only bubbles carry, which V8 keeps for two collections after its last instance dies, and
  the field's windows each collect between one field and the next. In the app that would be a
  look without bubbles for a few full collections and then bubbles again, the step cold for some
  hundreds of frames; nobody has measured it there. A first step is `--trace-deopt-verbose` for
  the map's address, then holding one bubble of each shape for the field's life and reading the
  windows again.
- **46j-4i** (S, open): 46j-4c's field warms up with about six fields of room. It warms 40
  fields (1,600 merges) and this change settles after 33 to 35 (five runs each: 31 and 32 fields
  read 1,835.4; 33, mixed; 34, 162.2 in 4 of 5; 35 to 39, at the floor in 25 of 25). Left at 40
  (2027-01-02), so the check goes on asking for the floor within 1,600 merges and still catches
  code that is slow to settle. If the line goes red and green again, read this margin first: a
  change that moves the merge's compile by a sixth is enough. Warming 80 fields would give 2.4x
  the room, and would also pass code that takes up to 3,200 merges to settle, which is what main
  did before this change and what `pairVolumesInto` (46j-4f) probably did; that is a change to
  the check's input, so it waits for the owner's answer and is not made here.

## Notes
- **46j-4g**: the cost of the move. Until `mergePair` has run about 1,350 times it is baseline
  code and a merge allocates 1.8 to 2.2 KB (2,222 B after 5 warm-up fields, 2,075.6 after 10 to
  20, 1,835.4 after 30), where main's merge allocated 879 to 924 B up to 20 fields and 639 to
  684 after 30: about 2.7 MB before it settles against 1.3 to 2.4 MB. After the deopt of 46j-4h
  the later windows here settle at about 2,080 B a merge until it is hot again; main's settle at
  323.4 or 800.2.
- **46j-4g**: `commit` (280 bytes) is considered at every compile of `stepBubbleMerges` at 800 and
  never taken, before this change and after: with `pairReach` in the loop the callees are 850
  bytes. It takes no floats and returns nothing, so it allocates nothing; the function's comment
  still said it was inlined and now says what the trace shows.
- **46j-4g**: one run in 30 on main read 639.0 B with `volInto` compiled alone, a rarer third
  state that was not traced; it is also the reading at 30 and 35 warm-up fields. The 445.8 B
  run that 46j-4f's entry records did not come up in about 150 runs.
- **46j-4g**: the checks. `npm run eargc` 33 of 33, 20 runs; `bubblephysics` 37/37,
  `bubbleliquid` all 9 (its 25,098 numbers over 900 steps to the bit), `bubblecrowd` 6/0,
  `bubbledrift` 25/25, `bubblegap` 6/0, `rimvent` 8/0, `bubblefizz` 26/26, `quietair` 26/0,
  `straw` 11/11 and `airstone` all ok, each run on main and here and compared line by line with
  the timings taken out: no line differs. The lab's `npm run bubblewobble` (a merge and a pop
  carry the liquid) passes all 11 here. `npm run lint` and `npm run sizes` pass;
  `src/lib/bubbleStep.ts` goes from 31,177 to 35,370 bytes, under the 40 KB mark.
- **46j-4c**: the floor's rise from 138.2 to 162.2 B a merge at budget 3000 with PR #2610 is
  still open and still held by no bar (46j-4f's entry).

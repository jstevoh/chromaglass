# 50c-2f: the recorder reads the heartbeat in the engine's own thread

Ships: 50c-2f

`untilRunning` (`scripts/recorder.mjs`) waits for nine heartbeats in a row, polled 250 ms apart,
each higher than the last. On the worker path (`?engine=worker`) it was handed the page, and
waited its whole 45 s limit with `ok: false`. The plan item said the page's report copy lacks
`crash.beats`; reading the code found the method is there (the crash log is one log for both
threads, 50c-2c) but the worker hands the page its frame count only every 500 ms, so every second
250 ms sample repeats and nine strictly rising samples can never occur. The loop now runs where the
engine is: `engineSideOf(target)` (new, `scripts/engineside.mjs`) takes a side a harness made, or a
bare page, which it reads in the worker when the page's address says `engine=worker`. No caller
needed an edit, and `makeSide` now finds a worker that already exists when the side is asked for
after the page loaded. New check `npm run untilrunning` (node, about 15 s) has known answers and a
control: the coarse 500 ms copy is never steady, and the worker's own count is, in 2 s.

## Found
- The plan item's wording was wrong about the cause (a missing method); the cause is the 500 ms carry. The 50c-2f line in `docs/plan/50-agent-workflow.md` should say so when the log is folded.
- `film`, `moving`, `showreel`, `jitter`, `floodprobe`, `halfhour`, `sitefilms` and `tvloops` cannot load the worker at all today (`engineQuery()` in `scripts/frame.mjs` never adds `engine=worker`), so they were never hit and a blanket `engineSide(page)` in them would throw. Only `framecost`, `gridmove` and `toprung` take `--query` extras that can; they are fixed by the page's address.
- `gridmove`'s SOFTWARE branch has its own inline beat loop that still reads through the page.
- Idea: a `--worker` run of `film` (so the recorded plate is the worker's) needs `engineQuery()` to add `workerQuery()`; not part of this item.

## Notes
- 50c-2f: done in code; the real before/after start time needs a Mac (`docs/plan/needs/20-recorder-engine-side-mac.md`), a cloud run can only show beats 0 on software WebGPU either way.

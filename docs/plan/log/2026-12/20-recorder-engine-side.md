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
- **50c-2g** (S, open): `film`, `moving`, `showreel`, `jitter`, `floodprobe`, `halfhour`, `sitefilms` and `tvloops` cannot load the worker at all today, because `engineQuery()` in `scripts/frame.mjs` never adds `engine=worker`; they were never hit by 50c-2f, and a blanket `engineSide(page)` in them would throw. Make `engineQuery()` add `workerQuery()` under a `--worker` flag so a film of the worker's plate can be recorded. Only `framecost`, `gridmove` and `toprung` take `--query` extras that can load it today.
- **50c-2h** (S, open): `gridmove`'s SOFTWARE branch has its own inline beat loop that still reads through the page, so on the worker path it sees the coarse 500 ms copy; route it through `untilRunning` or `engineSideOf`.

## Notes
- **50c-2f**: the item's wording was wrong about the cause (a missing method); the cause is the 500 ms carry of the frame count, and the fold should say so. Done in code; the real before/after start time needs a Mac (`docs/plan/needs/20-recorder-engine-side-mac.md`), because a cloud run shows beats 0 on software WebGPU either way.

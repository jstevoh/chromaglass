# 19ak-66, 47p-7c-2l, 53-16, 19ak-63, 53-12d-5: the Air's readings of the night of 2026-12-21

Ships: none

The owed `Mac: air` and `Mac: any` readings, taken on the MacBook Air (Apple M4, macOS 27.2.1,
Chrome 159) in a fresh worktree at `main` `801eea047`, under maclock, 9:50 to 11:50 PM PT. Each
need file carries its own numbers; this is the summary.

**Answered.** 19ak-66, the Air's half: `npm run lenstypes` 14 of 14 and `npm run take` 9 of 9,
so `19ak-66-fixes-air.md` is deleted (the MacBook Pro's half is its own need).

**Passed, with something else still owed.** `macshell -- --core` 219 of 219 (54n-2c, hand steps
open); `rides` 36 of 36 (38r-11, the bar is to write); `crash` and `bottles` on the worker 42 of
42 and 45 of 45 (50c-2d, dyeprobe blind); `layout` 106 of 106 (54i-12b).

**Red.** `rimhold` 6 of 7, expected (19ak-63); `startup` 6 of 9 (53-12d-5); `bubbles` 16 of 18,
the two standing gaps (46j-4b); `phone` 495 of 496, one microphone line (54i-12b); in 53-16's
chain `pinch`, `filmrate` and `stircount`; `jitter` still cannot decide 47p-7c-2l on a loaded Air.

**Not run.** The three hand readings (13-native-3d, 14s-2, 16a-stacks) need a person. 19ak-66i's
`take` was cut off by the batch's time limit (7 ok lines, no FAIL, no exit code), and its rerun
was still waiting for the Mac's lock behind CI jobs after four hours, so `npm run take` is not read
and 19ak-66i's need stays open.

**The batch.** `npm run needs -- batch --mac air` still failed `bash -n` (50t-1), so the run used
an edited copy. The three needs whose `Run:` line was a hand step now carry a command that prints
"Not run" and exits 1, with the steps in their text, so the next batch parses.

## Found
- **50t-3** (S, bug) The Air's whole batch is now over two hours (17 needs), and maclock's
  `--timeout 7200` killed it while its last command was still running. Ask for three hours, or
  split the batch.
- **53-16h** (S, check) `npm run lavaround` throws before it measures: its guard control wants
  `let g = vec2f(-8.0, 8.0);` exactly once in `src/gpu/wgsl/fluid/oil.ts` and finds it three times
  (the old job, a comment and 53-16's new job).

## Notes
- **50t-1**: the three needs are worked round; the generator still writes any `Run:` line raw and
  does not `bash -n` its own output. The `--mac mbp` batch still does not parse for the same
  reason: 20 needs files have prose `Run:` lines (mostly `13-native-6b` and `6c`).
- **13-native-2f**: its need moved from the Air to the MacBook Pro. The line passed on the Air's
  1920x1080 screen, which has no notch, and the Air runs with its lid closed.
- **47z-2c**: `filmrate` 2.72 times (bar 2.4), `pinch` 5 of 6 and `stircount` 2 of 6 on Metal.
- **S16**: the first macshell of the night failed three lines more than the two after it (MIDI
  clock 123.72 BPM, 43 frames from the native web engine, no painted frame from the lit plate).

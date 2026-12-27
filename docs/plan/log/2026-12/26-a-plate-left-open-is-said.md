# A plate left open is said, not waited on for ever
Ships: none

Found while reviewing 19ak-77i, which had `npm run enginehop`'s made page wait for every plate it opened
to say `close` before the page's globals were put back. The wait had no end. A plate nobody released
never says `close`, and its readings interval keeps Node alive, so the check stood silent: stopped by hand
at 300 s, with `--lane-only` and without. A `stop` that never posts `close` ended as exit 13 with no words.

The wait now ends after 5 s and says so. Each fault was put in and taken back, `--lane-only`:

- as merged, nothing wrong: 35 ok, 1 s;
- the plate is never released: exit 1 in 6 s, "the made page was left with 1 plate open";
- `stop` never posts `close`: the same line, exit 1 in 6 s;
- `run` throws: its own error is the one read, exit 1;
- `stop` throws: its own error is the one read, exit 1.

`stop` is due on the next tick, so five seconds is only ever a fault.

The reason written beside "Taking the stand-by card down is not a GPU that came back" still said its two
lines were owed. They have been held since 55-20c (`npm run comebackword` 7 of 7, `npm run gpugone` 11 of
11; with that fix undone, 2 of the 7 fail). Words only.

## Found
- **19ak-77j** (S, open): two bare lockstep runs of the helper in `npm run enginehop` do not always end on
  the same picture. On software Vulkan in the cloud they end on one of two, 2.389 levels apart, with the
  same 18 frames, 17 steps, plate time and camera: 2 of 4 repeats differed from the first with 19ak-77i's
  file and 1 of 4 with the one before it, so that change is not the cause. "the finger stirred the plate"
  reads its floor from two such runs and fails when they differ. 13-native-6b-15 had read that floor as 0,
  and five runs on a Mac for 19ak-77i were all 49 ok, so whether it happens there is not known. Find what
  is not in step; the bar stays.

# 19aa-7b: read the held stretch from Chromium's trace on a cold Mac
Need: mac
Mac: any
Item: 19aa-7b
Run: STARTUP_COLD=1 npm run holdtrace
Run: STARTUP_COLD=1 npm run holdtrace -- --delay=3000
Run: STARTUP_COLD=1 npm run holdtrace -- --query='&prepare=0'
Run: npm run holdtrace -- --reload
Waits: closing `19aa-7b` under dropped `19aa-7`: the cause was read in a cloud session and is owed one reading where the reds were, on a Mac with Metal's shader cache emptied
Added: 2026-12-25

The cause of the held stretch was found on 2026-12-25 (plan log `docs/plan/log/2026-12/25-19aa-7b-hold-cause.md`,
`scripts/holdtrace.mjs`'s header): Chromium tears down the previous page's compositor in a task it delays by one
second, and the teardown keeps the page's thread until the GPU process answers a `Finish`. That was read on software
WebGPU with the compositor forced onto the GPU process. The Mac reading says whether the same is under the Macs' 0.74
to 1.60 s stretches, and what the GPU process is busy with there.

What to read in each run's print:

- First run: under the `== timer silent … ==` block that starts near 1 s, the line "the previous page's compositor
  torn down on the page's thread … in a task posted by … widget_base.cc Shutdown with a 1000 ms delay", and above it
  what the `GPU Process` rows were in for that time (that is what the cloud could not say for a Mac). If the run has
  no silence near 1 s (two of the seven deploys read had none), run it once more.
- `--delay=3000`: no silence near 1 s, and the teardown's line moved to about 3 s. If the silence stays at 1 s with
  the delay moved, the cause on a Mac is something else and 19aa-7b stays open with that reading.
- `--query='&prepare=0'`: the startup check's control arm, where most of the Mac stretches were read.
- `--reload`: how long the teardown takes after a reload on a real GPU (0.18 s in the cloud), which is what a person
  who refreshes the show meets.

Take the runs under maclock (each is under a minute; `npm run build` first). Nothing here moves a bar: the answer goes
in a plan log entry, and `19aa-7b` closes there if the first two runs read as above.

# 50c-2g, 50c-2h: the filming harnesses on the worker's plate, on Metal
Need: mac
Mac: any
Item: 50c-2g
Run: npm run framecost -- --query engine=worker
Run: npm run film -- --worker
Run: node scripts/moving.mjs --worker
Run: node scripts/jitter.mjs --worker
Run: node scripts/gridmove.mjs --app --worker
Waits: a real-GPU reading of the worker path through the eight harnesses that can now load it, and of gridmove's beat loop where the engine is
Added: 2026-12-21

A cloud session loads the worker in each of these on software WebGPU, where a frame takes seconds
and the heartbeat stays near 0, so it shows only that the page asks for `engine=worker` and the
worker answers. On a Mac, each line should read as it does without `--worker`: `film` and `showreel`
record a plate that is moving, `moving` reads the step ticker from the worker's own thread (its
`stepIndex` rows rise), `jitter` counts `stepFrames` and `lateStepFrames` from the worker (its presents and GPU-done columns read a dash under `--worker`, 50c-2k), and
`halfhour`, `tvloops`, `sitefilms` and `floodprobe` start (they wait for `untilRunning` in the
worker's thread, 50c-2f). `gridmove --worker` on Metal is the one that matters for 50c-2h: its
`running` line should read true with the beat loop running in the worker, not the 45 s wait the
page's coarse 500 ms copy gave. A miss names which harness and which read (the log's `Found`
lists the ones that still ask the page for an engine-only method, 50c-2i).

Reading 2026-12-23 on the MacBook Air at `fda70ed91` (plan log `docs/plan/log/2026-12/23-mbp-readings.md`): framecost engine=worker exit 0 (governor 256²/30 at about 17 fps; passes 7.96 ms = solver 4.38 + plate 3.22; rAF p99 2.60 ms; 2 long animation frames; CrGpuMain busy 0.545). film `--worker` not run: `node scripts/film.mjs` cannot load the .ts imports, so the Run line now says `npm run film -- --worker`. moving `--worker` 3 ok, 4 FAIL (take 0.1 s of 30; sound in 0 of 1 s; median change 0.000%; the planted freeze not found). jitter `--worker` exit 1, "the read cannot be trusted on this machine's takes" (the clean control: 329 of 329 at 663.2/min, worst 17.2 ms; 6 planted-miss checks ok); missed frames classic 0 at 59.9 Hz, soap-film 295 at 28.7 Hz, oil-and-water 48, chemical-clock 17, lava-lamp 120, ferro-paint 24. gridmove `--app --worker` 6 ok, 2 FAIL (lava-lamp: the move's 11 pipelines built behind the show).

Reading 2026-12-23 night on the MacBook Pro at `3ca62bb` (plan log `docs/plan/log/2026-12/24-mbp-readings.md`), screen on and the app's window in front: framecost engine=worker exit 0 (384² at 30 steps/s: solver 8.05 ms, recording 76 misses a minute; 768² at 60 held, 2.2 a minute; 512² at 30, none). film `--worker`: all 6 takes tried FAIL the same way, 0.3 s of 120 and silent (50c-2m); the full run is 69 looks by 3 seeds, about 8 hours, and was stopped. moving `--worker` 3 ok, 4 FAIL (a 0.1 s take of 30, no sound). jitter `--worker` "cannot be trusted": the clean control had 89 hitches (179 a minute, worst 30.8 ms). gridmove `--app --worker` 6 ok, 2 FAIL (lava-lamp: 11 pipelines not built behind the show).

Reading 2026-12-24 on the MacBook Air at `fda70ed91` (swap 9 to 12 GB on every run, so timings are not clean; plan log `docs/plan/log/2026-12/24-late-mbp-air-readings.md`): `npm run film -- --worker`: the 3 looks filmed all failed as on the MacBook Pro ("the take is 0.3 s, not 120; the picture stopped"); stopped after 3 rather than hold the lock about 2.5 h. One 30 s take of classic each way: `--worker` 30.9 s of sound but 1 video frame, the main thread 1453 frames. Read from the code: the take asks its capture track for each frame (`requestFrame` from `tapTakeFrame` in the frame task), and on the worker path that task runs in the worker, so the main thread never asks and the take holds its first frame (the cause of 50c-2m, as in 19ak-62a).

Reading 2026-12-25 on the MacBook Pro at `0ea4fc01d`, idle GPU (plan log `docs/plan/log/2026-12/25-mbp-readings-followup.md`): framecost engine=worker exit 0; film `--worker` 19 of 19 takes full length and moving, the full run not finished. moving, jitter and gridmove with `--worker` still owed.

Reading 2026-12-25, third run on the MacBook Pro at `0ea4fc01d` (plan log `docs/plan/log/2026-12/25-mbp-readings-third.md`): moving `--worker` PASS 7/7 (30.9 s of 30, sound in 31 of 31 s). jitter `--worker` FAIL, cannot be trusted (the misses planted at 15.0 and 22.5 s not found). gridmove `--app --worker` on chemical-clock 6/8, `running` true. Still owed: jitter, gridmove, and film with a few looks named.

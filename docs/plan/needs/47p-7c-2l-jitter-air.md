# 47p-7c-2l: the jitter table for the six launch looks, the submit take and the twin (Air)
Need: mac
Mac: air
Item: 47p-7c-2l
Run: npm run jitter
Run: npm run jitter -- --capture submit --no-build
Run: npm run jitter -- --twin-beside --no-build
Run: npm run jitter -- --no-build
Run: npm run jitter -- --capture submit --no-build
Run: npm run jitter -- --twin-beside --no-build
Waits: nothing held; 47p-7c-2l's decision to adopt captureStream(0) + requestFrame() in useRecorder.ts, or to leave the timer
Added: 2026-12-17

The three takes alternated twice, as 47p-7c-2l asks, so a drift in the Air's temperature shows as
the same take reading differently the second time. `jitter` runs under the film lock by itself.
The numbers to compare are hitches a minute per look at the same `GPU done`: adopt the submit
take only if it reads fewer on the looks and the twin; otherwise the log entry records why and
the timer stays.

2026-12-18, the Air at `6bc42b922`: all six ran (77 minutes). The submit take's controls were
clean both times; the plain take's controls were not (twin control 747.8 and 431.6 hitches a
minute, planted misses not found in run 4), so the two takes cannot be compared from this batch
(numbers in `docs/plan/log/2026-12/18-air-readings-batch.md`). Run again on a quiet Air before deciding.

2026-12-19, the Air at `27b2a2ade`, each run its own maclock run (10:22 PM to 1:27 AM PT): the load
never fell under 4 all night (Spotlight, an outside ffmpeg, deploy shards and Antigravity's queue;
16 to 20 for most of it, 108 at worst). Runs 2, 4 and 5 had clean controls (except WebGPU 72.6 in
run 4); runs 1, 3 and 6 did not (twin 8.1, 484.1; old/WebGPU 586.9/522.7), and both twin-beside runs
failed. The two submit runs (2, 5) read lower than the plain run 4 on classic, soap-film and
ferro-paint but not on chemical-clock, so the decision still waits. Soap-film's one long stall
(149 / 192 / 320 ms) is in every run. Numbers in `docs/plan/log/2026-12/19-air-readings-night.md`.
Needs an Air with the load under 4: take it when no deploy shard or Antigravity job is queued.

# 50c-2g, 50c-2h: the filming harnesses on the worker's plate, on Metal
Need: mac
Mac: any
Item: 50c-2g
Run: npm run framecost -- --query engine=worker
Run: node scripts/film.mjs --worker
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

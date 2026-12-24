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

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

2026-12-21, the Air at `5a4c720df` (show on an external 4K screen, the built-in panel mirrored): six runs, exits 1 0 1 0 0 1. Controls clean in runs 2, 4 and 5 (run 4's and 6's old 2D canvas read 784.1 and 530.1/min, which does not fail the run); run 1's twin read 141.1/min (untrusted) and run 6's twin 619.2/min; both twin-beside runs (3, 6) failed again. Hitches/min, classic / soap-film / oil-and-water / chemical-clock / lava-lamp / ferro-paint: plain run 4 369.5 / 53.5 / 212.1 / 52.5 / 58.5 / 110.0; submit run 2 47.6 / 31.7 / 29.7 / 237.8 / 40.6 / 61.4; submit run 5 44.6 / 56.5 / 572.7 / 513.9 / 40.6 / 64.4. As on 12-19, submit reads lower on classic (both takes, about an eighth) and ferro-paint, but oil-and-water and chemical-clock swing by 10× between the two submit takes, so the decision still waits. Soap-film's long stall is there again (145 / 165 / 327 ms).

2026-12-22 run (the night of 12-21), the Air at `801eea047`, under maclock: six `npm run jitter` runs, exits 0 0 1 1 0 1, with a load average that never fell under about 9. Hitches/min, classic / soap-film / oil-and-water / chemical-clock / lava-lamp / ferro-paint: plain (run 1) 442 / 111 / 266 / 55 / 105 / 126, controls ok (the old 2D control 689/min); submit (run 2) 22 / 30 / 133 / 153 / 51 / 33, controls clean; submit (run 5) 27 / 47 / 1352 / 1099 / 52 / 85, with oil-and-water and chemical-clock at 45% of the clock (GPU done 27.5 ms). Run 3 (twin-beside) failed because its twin control read 266/min. Run 4 (plain) missed all three planted misses (WebGPU control 492/min; looks 425 / 212 / 267 / 1055 / 825 / 463). Run 6 (twin-beside) missed all three planted misses again. Soap film's long stalls were back in the submit runs (238 and 312 ms). Both submit runs had clean controls and far fewer hitches than plain on classic, soap film, lava lamp and ferro paint, but not on oil-and-water and chemical clock in the hot run. The plain controls are untrustworthy again, so the decision still wants a quiet Air.

2026-12-23, the Air at `7047bbc84`, in daylight under maclock, load 3.0 to 20.5 across the six runs. Runs 2 and 5 (submit) and run 4 (plain, `--no-build`, load 20.49 at its start) passed; run 1 (plain, the default) and runs 3 and 6 (twin-beside) failed the clean control at 439.4, 683.4 and 425.6 hitches/min, and 3 and 6 missed all three planted gaps again. Hitches/min in the passing runs, classic / soap-film / oil-and-water / chemical-clock / lava-lamp / ferro-paint: submit run 2 33.7 / 305.6 / 341.7 / 89.2 / 71.3 / 103.0; plain run 4 365.6 / 231.1 / 363.6 / 76.3 / 349.5 / 125.8; submit run 5 32.7 / 251.9 / 161.6 / 870.7 / 28.7 / 84.2. Submit reads a tenth of plain on classic and lava-lamp in both takes, as on 12-19 and 12-22; chemical-clock swings tenfold between the two submit takes again. Three days of reads now agree on classic and lava-lamp; the twin control never passes on this Air, so the decision should not wait on it. Results on the Air in `~/chromaglass-films/jitter/2026-12-23-7047bbc84/jitter.md`.

# 50c-2d, 50c-2e: the worker path's photographs and magnitudes on Metal
Need: mac
Mac: any
Item: 50c-2d
Run: npm run crash -- --worker
Run: npm run bottles -- --worker
Run: npm run bubbles -- --worker
Run: npm run dyeprobe -- --worker --mode=live --seconds=120 --out=scratch/dyeprobe-worker
Waits: the worker path read on a real GPU: the crash report's screenshot taken from the worker, and the bottles/bubbles magnitudes at Metal's step rate
Added: 2026-12-19

A cloud session runs these on software WebGPU, where the crash harness skips its screenshot lines
("its screenshot is a painted frame, no wider than 960") and bottles/bubbles run their logic on a
twentieth of the steps. On a Mac, every line of all three should read as it does without
`--worker`: the crash report's `gpu` names the adapter and `screenshot` is a painted frame no wider
than 960 (the worker's `reportGrab`, thinned there), bottles' and bubbles' numbers match the page
path's within their bars, and dyeprobe's readings carry `dye`, `ledger` and `dials` (its engine half
from the worker, its dials from the page). A miss names which half of the split is wrong.

2026-12-21, the Air at `5a4c720df`: three of the four read as the page path does. `crash -- --worker` exit 0 (its screenshot a painted frame 960 wide, 81135 bytes; a destroyed device still returns, screenshot null, in 112 ms); `bottles -- --worker` exit 0; `bubbles -- --worker` the page path's same two reds and no others (1.163 under against 1.062 around; 65% / 99% of the saturation lost), within reach of the page's 1.188 / 1.025 and 53% / 98%. `dyeprobe -- --worker` exit 0 but said "the engine never beat steadily (waited 45 s, longest gap 1.3 s); the readings below may be blind", and its film step found no film.mp4; its readings do carry `dye`, `ledger` and `dials`. The dyeprobe half waits on a worker read that beats steadily.

2026-12-22 run (the night of 12-21), the Air at `801eea047`, under maclock: `crash -- --worker` 42 of 42 and `bottles -- --worker` 45 of 45. `bubbles -- --worker` 16 of 18, the same two FAILs as the page (no dye left under it, 1.121 against 1.001; 63% of the colour lost at the rim). `dyeprobe -- --worker --mode=live --seconds=120` exit 0 but blind again ("the engine never beat steadily (waited 45 s, longest gap 0.5 s)", no film.mp4), so the dyeprobe half still waits.

Reading 2026-12-23 on the MacBook Air at `fda70ed91` (plan log `docs/plan/log/2026-12/23-mbp-readings.md`): crash `--worker` 42 of 42 (painted, "apple metal-3 +f16 +subgroups"); bottles `--worker` 45 of 45; bubbles `--worker` 15 ok, 3 FAIL (333905 of 742000 pixels moved; 1.485 under the bubbles against 0.979 around; brightens the thick dye by 0.082 and the thin by 0.334 over 14745 lit pixels). dyeprobe `--worker` failed: "the engine never beat steadily (waited 45 s, longest gap 0.5 s)", the wall reached 1.74 s in 2.2 min (stepsPerSec 1.59, simMs 0.59), then "Target page, context or browser has been closed", no film.mp4.

Reading 2026-12-23 night on the MacBook Pro at `3ca62bb` (plan log `docs/plan/log/2026-12/24-mbp-readings.md`), screen on and the app's window in front: crash `--worker` 42 of 42 (painted screenshot); bottles `--worker` 45 of 45; bubbles `--worker` 15 ok, 3 FAIL (290022 pixels moved; 1.474 under against 1.109 around; the lamp brightens thick 0.172, thin 0.255); dyeprobe `--worker` exit 0 but the wall reached only 1.68 s in 2 minutes, then "page closed", and no film.mp4.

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

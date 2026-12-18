# 12-tv-loops-5u-c: the render ledger on the Air with the fade on the water only
Need: mac
Mac: air
Item: 12-tv-loops-5u-c
Run: npm run dyeprobe -- --mode=render --ledger=25:2000
Waits: 12-tv-loops-5u-b's reading on a real GPU
Added: 2026-12-18

The 5u ledger showed `decay` opening about 500 blue a step of gap by step 5,500 and the join
closing it. With 5u-b, `decay`'s `gapd` row should read about 0 every time, `slumpApply` should
have its own row, and the water's blue should stay near the 5u after-run (13-26k). Write the
rows in the log entry of the PR that deletes this file.

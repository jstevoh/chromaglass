# 50t: the Air's readings for 2026-12-25

Ships: none

One batch on the Air, `npm run needs -- batch --mac air`, cut to five blocks, under the Mac lock:
midnight to 12:29 AM Pacific, 28 minutes, nothing re-run, read at `577c089`. Load average 9.8 at
the start and 4.5 at the end, on AC power, free disk 30 GB to 27 GB. Nine commands exited 0 and
seven exited 1. No need is struck: every one of the five still has something unread or red.

Left out: the jitter table (47p-7c-2l), which films to disk and needs a quiet Mac, and the other
`any` needs. `lavaround` ran, but `main` moved to #2140 (Lava Lamp's wax) during the run, so its
three fails are of the lamp before that change.

## Found

- **50h-18** (S, open): `scripts/maclock.mjs` run from a checkout, with the disk under its 60 GB
  floor, prunes worktrees under the scratch folder before the job starts. It removed one clean,
  fully pushed worktree of 2026-12-22 (142 MB; that run's logs are untouched). `CG_DISK_PRUNE=0`
  stops it. The Air also had no `~/cg-scratch/bin/maclock.mjs`, the path the plan run's step 3g
  names, until this run copied it there.

## Notes

**47z-2c (53-16).** `wgsl` (373 shaders, 381 pipelines), `pinch` 6/6, `cellround` 5/5, `oilpace`
7/7, `droplaw` 14/14, `bodies` 17/17, `oilride` 9/9 and `lavacycle` 8/8 pass. `filmrate` fails:
the fastest face goes 4.02 cells a step at sixty to 12.40 at thirty, 3.09 times (bar 2.4), and
its control read 2.37 times, so it did not fail as it must. `stircount` 2/6: drop counts 6, 15, 6
at rates 2, 4, 8 (ratio 1.00, law 2.52), exponent -0.485 (law -1/3, residual 16.6%), no drop at
1.09 cells or under, pool oil 12870 to 12539 at rate 8. `lavaround` 3/6: the old guard back fell
-0.00%, roundness 0.640 against 0.545 (bar 0.72), with the look's own wax 0.342 against 0.316.

**28j-5.** `rotationfade` 2 FAIL: the turn reads in 21 of the Go's 35 windows (needs 30), the
biggest step is 15% of the drop, and the hand switch, the control, puts 26% in one step against
the 40% it must. The bar still needs work before the road is judged.

**42a-7.** `fx` 23/23 (60.1 fps off and on) and `ferrodrift` 7/7 pass. `albumplate -- --owed=carry`
fails its Go control (correlation 0.538 against 0.6, read 947 ms after the Go). `pools`: Velvet
Underground keeps 81.1, 94.4 and 50.7% (bar 85 each). `neonmix` 2 FAIL: dye held 99 to 86%,
25 to 26% and 40 to 43% by dish; Cyberpunk Neon's hue spread 28.6 to 19.1 deg (67%, needs 80).
`classichand` 6 of 7 in 1m28s: the water is sheared, not slid (whole 0.54 of what moves, bar 0.3).
The `time` line is that 1m28s, against a 35 minute timeout set on a guess.

**19ak-73b, 19ak-73f.** `grainedge` 3/4 over 66 looks: the back plate still fails (poster-1969's
back has 0.45 of the front's log texture, bar 0.9). `albumplate` 4 of 6: the album hook is still
undeclared (37x-3), and the Go control failed here too (0.571 against 0.6, 573 ms after the Go).

**59-19e.** `videoloop` passes all 41 lines; three trips of 0.2 s read 0.256 at 30, 60 and 120
frames a second. The looks' frame rates were not read: no script prints them, and the app was not
opened by hand.

**50h-10.** `maclock.mjs`, `macdeploy.mjs` and `filmturn.mjs` from `8836889` are now in the Air's
`~/cg-scratch/bin` (nothing was there to back up). `diskfloor.mjs` is not beside them and
`macrunner-setup.sh` was not run.

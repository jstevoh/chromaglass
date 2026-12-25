# 53-12d-5: the open shard's startup lines on a Mac after the keep and move fixes
Need: mac
Mac: any
Item: 53-12d-5
Run: npm run startup
Waits: the open shard's checks 2, 3 and 5 on Metal (main's deploy runs them; this is the reading if the shard has not run there yet)
Added: 2026-12-17

53-12d-5 stops the liquid ring's first keep compiling four kernels on the show's first frame
(`carryArea` ×3, `mixBeadFold`) and builds a grid move's eleven kernels first behind the show.
On main edde3b3 (run 50079397664) check 2 missed those four, check 3 counted 15 builds on a
frame, and check 5 listed `carryArea`/`mixBeadFold` late on every look. The reading wanted: those
names gone from all three lines. What check 5 still lists per look (the lifts and stirs of a
thin opening, `plate blit`, `plate/surfaceWrite`) is 53-12d-6 and brief J's, not this one's.

2026-12-22 run (the night of 12-21), the Air at `801eea047`, under maclock: `npm run startup` FAIL, 6 of 9. "The old way no slower (at most 1.75x)" had nothing to compare. The prebuild had 82 of 82 pipelines built before open in 0.49 s; the 253 of 253 behind took 5.23 s, 21 ms a build against 6 ms ahead (bar at most 6x), and waited for 77 of the 89 the old way built on its frames. All 33 looks waited for 43 to 82 pipelines and asked for ones they had not waited for (classic, for one, the plate blit in `bgra8unorm`).

Reading 2026-12-23 on the MacBook Air at `fda70ed91` (plan log `docs/plan/log/2026-12/23-mbp-readings.md`): startup 7 ok, 2 FAIL. Check 2 ok (0.22 s for 76 of 76, against 2.95 s), check 5 ok (longest frame wait 0.10 s). FAIL "every pipeline it asked for ahead was built ahead": 82 of 82 before it opened in 0.33 s, 263 of 263 behind it in 22.69 s (86 ms a build against 4 ms ahead; at most 6x). FAIL "every look opens on only what the show waited for" (classic: plate/plate blit bgra8unorm; comet ...). carryArea and mixBeadFold are not in the log.

Reading 2026-12-23 night on the MacBook Pro at `3ca62bb` (plan log `docs/plan/log/2026-12/24-mbp-readings.md`), screen on and the app's window in front: startup exit 1, 6 ok, 3 FAIL. Check 2 "nothing to compare" (it passed earlier on 12-23); check 3: 82 of 82 built ahead in 0.19 s, 269 of 269 behind in 0.26 s, but the show waited for 77 of the 89 the old way built (fluid/divergence:r32float among the others); "every look opens on only what the show waited for" FAILs too. Check 5 ok (longest frame wait 0.10 s, heartbeat 0.25 s).

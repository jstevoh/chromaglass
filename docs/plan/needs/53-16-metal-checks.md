# 53-16: Metal's read of stirred drop breakup, oilpace, and oil regression suite
Need: mac
Mac: air
Item: 47z-2c
Run: npm run wgsl
Run: npm run pinch
Run: npm run cellround
Run: npm run filmrate
Run: npm run stircount
Run: npm run oilpace
Run: npm run droplaw
Run: npm run bodies
Run: npm run oilride
Run: npm run lavaround
Run: npm run lavacycle
Waits: stircount lines 0..3 at 512^2 on Metal (and clearing green ids out of --owed in scripts/checks.json), 768^2 oilpace step cost within +10% of main, and oil regression checks (plus mixCompress Rung 2 step 1 comparison on Metal)
Added: 2026-12-18

The Air's maclock was held continuously by `needs-2026-12-18-air` (>100 min) past the 15-minute wait limit (`code 75`). Main vs branch Metal readings could not be taken in this run.

2026-12-21, the Air at `5a4c720df` (show on an external 4K screen, the built-in panel mirrored): exit 1 at the fourth check. wgsl, pinch and cellround green; filmrate FAIL on ask 1 (the fastest face 4.47 → 11.17 cells a step, 2.50 times, last 4 steps 2.67, against at most 2.4; its control read 3.02 times and passed), so the `&&` chain stopped and stircount, oilpace, droplaw, bodies, oilride, lavaround and lavacycle were not run. The 12-20 read of filmrate failed at 2.97 times. Next try: run the chain's remaining checks with `;` instead of `&&` so one red does not hide the rest.

2026-12-22 run (the night of 12-21), the Air at `801eea047`, under maclock: the eleven checks run one by one. wgsl, cellround, oilpace (7 of 7), droplaw (14 of 14), bodies (17 of 17), oilride and lavacycle (7 of 7) passed. pinch FAIL, 5 of 6: four 3.5-cell threads bead 4.71 widths apart overall, and thread by thread 4.46 / 4.96 / 4.36 / 6.75, with 24 / 22 / 24 / 17 beads. filmrate FAIL: the fastest face goes from 4.05 cells a step at 60 to 11.03 at 30, 2.72 times (last 4 steps 2.89; bar at most 2.4; 0 capped; 12-21 read 2.50). stircount FAIL, 2 of 6: the pool line (rmsVel 0.781, 1.56, 3.09; its flow scaling ok); drop counts 3, 13, 4 at rates 2, 4, 8 (ratio 1.33 against 2.52); the largest drop's R_max 57.5, 13.3, 33.7 cells (exponent -0.386, residual 54.9%), no small drops at rate 8, in-drop fractions 90.2 / 18.3 / 32.3%. lavaround is not a reading: its guard control threw before measuring (53-16h).

The Run lines are now one check each, so one red no longer hides the rest.

2026-12-23, the Air at `7047bbc84`, under maclock, stircount alone: 2 of 6. Check 0 FAIL, the pool line not ok. Check 1: drop counts 6, 14, 5 at rates 2, 4, 8 (ratio 0.83 against 2.52). Check 2: the largest drop's R_max 55.36, 16.03, 12.41 cells, exponent -1.079, residual 97.5%. Check 3: 0 drops at 1.24 cells or under. Still red on Metal; the 12-22 read was also 2 of 6 (counts 3, 13, 4).

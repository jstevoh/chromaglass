# Archive: 19. The checks, the build and the plan itself (continued)

The closed items of [`docs/plan/19-checks-build-plan-5.md`](../19-checks-build-plan-5.md), moved here whole by `node scripts/planarchive.mjs`
and kept for reference. Ids are unchanged: `grep -rn '<id>' docs/plan/` finds an item here or
in the live file. Stories moved before 2026-11-21 are in `docs/plan-shipped.md`, under the same numbers.
- **19ak-58.** — **Shipped** 2026-12-22, #1937 (`docs/plan/log/2026-12/22-19ak-58-already-shipped.md`). (2026-12-14, found by 47p-7c-2w-d-3h) `npm run pinch`'s last line, "the dish makes
  and loses no oil (its total within 0.1%)", fails on main on the cloud (Dawn, 5376616): 17940.2 →
  17868.1 cells' worth, −0.40%, with the other five lines green, and every variant 2w-d-3h tried
  read the same (−0.40 to −0.48%), so it is not the capillary step. Not traced. pinch sums Σ c̃,
  the oil's area; since #1544 the conserved total is the volume, Σ c·h over the rest gap, and
  since #1569 (2w-d-3e) the oil a trough's bead holds (B, `lab.mixBead()`) is apart from c, which
  oilkept and classichand count and pinch does not. Next: run pinch on a42afb7's parent to see if
  #1569 made it, and read its total as oilkept reads its volume (Σ c·h/rest + Σ B).
  - 2026-12-22, #1937: No commits have modified `scripts/pinch.mjs` since `2c05799ea` (`#1583`), and `scripts/pinch.mjs` on `origin/main` (`4b58335dc`) already sums `c * hAt(i, j)` plus `beads.oil`.
- **19ak-57d. Two merges that each fit overfill a lab part between them** — **Shipped** 2026-12-25, #2272 (`docs/plan/log/2026-12/25-lab-parts-packed.md`). (main red twice on
  2026-12-25, `lab48` 18.4 and `lab49` 20.9 min). Shipped here: the parts pack themselves.
- **19ak-59. Main's reds after the lab repack** — **Shipped** 2026-12-25, #2308 (`docs/plan/log/2026-12/25-bubble-ring-outer-face.md`). (plan run 12-14 5:17 AM, main 18d4110, deploy
  49263054522, the first finished run after #1579's 36 parts). FAIL lines diffed against
  f47ad83's run 49230273490 by text: one line is new, the album's (b below); every other lab red
  was there too, in the part it had then, and dated from older deploys' logs. **Shipped:**
  - `bubbleround` "in oil, no grid in the relief by a bubble" (lab29): the ring 9.6 levels round
    a circle past a round picture's, bar 8. Green on ac66a8b's deploy (12-12 00:42 UTC, 5.4), red
    from 5a4f9ae's on; in the cloud e990a3c (38h-18b, #1472) reads 9.6 and its parent 5.4. 38h-18b
    gave the meniscus the oil's index, so total internal reflection starts at s 0.68 rather than
    water's 0.75, and that cliff, most of the ring's light in a step, now lies inside the ring the
    line reads (0.85 to 0.97 R); the shader's four samples a quarter pixel apart across the
    radius caught it at a different place on each pixel round the circle. Not the oil read
    itself: the bubble sits wholly in oil, and reading the share off the body round it instead
    of the pixel's own line left 9.6. Eight samples an eighth apart draw 5.7, every line green
    (`wgsl/plate/bubblesDrops.ts`); only pixels on a bubble's band pay for them.
  - `logoreveal` "a MIDI pad's Reveal Logo does nothing": not so. #1462 (31f-2, 12-11) put
    `askMixAction` before `askMoment` in App's action switch default, and the check read the
    old line word for word; it now reads that the default still reaches `askMoment`. Its lab half
    was not hung: 8.2 and 8.9 minutes green on 12-11, then its 10-minute timeout on every
    finished deploy from 12-13; in the cloud every lab line is green in about 19 minutes beside
    two other lab checks. Timeout 16, lab31 to itself, minutes 14 (to re-read, 19ak-57 a-2).
  - `soapheap` (lab30): 5.9 and 7.2 minutes green on main's runners, its 8-minute timeout on
    the other four of six deploys from 12-13 (19ak-51i's slow runner was the same thing).
    Timeout 12, minutes 10, lab37.
  - Old, with items already: `backfoam` E and F (lab34) red the same since 12-07 (19ak-42d);
    `garden` 4 (19ak-40g, 19ak-57b); `nolight` 13 (19ak-51h); fifth's grating and rimhold, plate,
    show and tools as on f47ad83. lab3 (airedge), lab18 (faraday break) and lab25 (satellites
    population) cut at 25 alone: 19ak-57 a-3, 19ak-40b.

  **b open, the album's Go line on the MacBook Pro** (`npm run albumplate -- --owed=carry`,
  fifth): "a look taken with Go keeps the plate", pattern correlation 0.590 against 0.6 on
  owner-mac-b, read 579 ms after the Go. Not a change in the app: the same line read 0.614 to
  0.756 on the previous seven deploys (0.661 on the Air the run before), a reading that sits
  at its bar; it reads at a wall-clock time, so how far the plate has moved by then depends
  on the machine's steps in those milliseconds. Read it at a step count instead of milliseconds, or the bar is the
  owner's. **c open:** the lone parts at the bound are 19ak-57 a-3.
  - 2026-12-23, #2006: `npm run bubbleround`'s "in oil, no grid in the relief by a bubble" is red on main   before this change (main 4bdf8d1 in the cloud: the ring 8.8 levels past a round picture's, bar 8),   the line 19ak-59 tracks; this PR leaves the bubbles' shape alone.
  - 2026-12-23, #2097: `npm run bubbleround`'s "in oil, no grid in the relief by a bubble" is red on main   before this change (main 4bdf8d1 in the cloud: the ring 8.8 levels past a round picture's, bar 8),   the line 19ak-59 tracks; this PR leaves the bubbles' shape alone.
  - 2026-12-23, #2272: `npm run bubbleround`'s "in oil, no grid in the relief by a bubble" is red on main   before this change (main 4bdf8d1 in the cloud: the ring 8.8 levels past a round picture's, bar 8),   the line 19ak-59 tracks; this PR leaves the bubbles' shape alone.
  - 2026-12-25, #2272: still red, and now the only red line of `npm run bubbleround`, so the check stays   red on main until it is mended. Wants its own thread.

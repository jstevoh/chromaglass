# 19ak-65: the Mac reds new at edde3b3 are flips and old reds, not #1649

Ships: 19ak-65

Deploy run 50079397664 (edde3b3, 12-17 6:46 AM PST) against 3d9ca92, finished Mac shards only:
tools and show on the Air (`owner-mac`), fifth on the MacBook Pro (`owner-mac-b`). Every line
was dated with `npm run culprit -- --check '<name>' --line '<FAIL text>' --back 40`, on that
Mac alone where the runner moved. The brief suspected #1649 (oilpace on insoluble oil, the
Lava Lamp bead open-dish only). Nothing red here comes from it: #1649 changes the oil's pace
witness, `lavaround`/`lavacycle` and the trough bead on a sealed dish, and none of the lines below
reads those. Three of them went red between 7cda545 (green, same Mac) and edde3b3, and the only
merges there are #1650 (`scripts/moire.mjs`) and #1652 (a plan log), so no code the plate runs
changed between their green and their red. No fix ships; no bar or input moved.

| Shard, Mac | Line | Dated |
|---|---|---|
| tools, Air | "Every tool does what it says": straw blows none where it was pressed (7 steps before the stroke, 10 the other way) | red at edde3b3, green at 7cda545; red on 9 of the 15 deploys before: a flip |
| tools, Air | "Draw shows the wall and lands under the finger": turned dish (cell 21 off by 122) and its camera control | red at 7cda545 and edde3b3; red on 5 of 15 before (19ak-64, "Draw shows the wall", its control) |
| tools, Air | "The wall": "inside it the picture is still there" 0.294 → 0.080 against 0.3× = 0.088 | first red in 40 deploys; green at 7cda545 on the Air with nothing between: 19ak-65a |
| tools, Air | "The jitter run finds a dropped frame": the planted miss, among gaps of 0.4 s and 0.5 s the take dropped itself | red at 7cda545 and edde3b3, 1 of 15 before; a loaded Air dropping frames in a 2D-canvas take #1649 cannot reach |
| fifth, MBP | "The album's plate carries from song to song": Go's control 23 of 24, correlation 0.404 against 0.6 | green at 7cda545 on the MBP, red at edde3b3; red on 3 of 15 before (19ak-59b) |
| show, Air | offthread "a quarter as late" (ratios 0.72, 0.49, 0.66) and engineworker (page 6.7 ms, worker 5.9) | red on every real-Mac run since 12-15; last green only on GitHub's hosted Mac (19ak-27c, 19ak-64 h) |
| show, Air | "Lava Lamp's wax goes round": "keeps going round", the cool-glass-out control falls 0.33 | red on all 22 deploys read, first 78d468b on 12-15 (19ak-63) |

fifth's rim and hold lines ("lens against the rim", the hold 9377.2 → 9042.6) are 19ak-62 d and
brief D's; lab20, lab33, lab34 are 19ak-40g, 19ak-62 i and 19ak-42d.

## Found
- **19ak-65** (S, shipped): the Mac reds new at edde3b3 (deploy run 50079397664), each dated
  by `npm run culprit --line` on its own Mac: flips and old reds, none from #1649 (the table above).
- **19ak-65a** (S, open): `npm run wall` 7b "and inside it the picture is still there" compares
  the mean of one small square (0.43–0.57) of two different frames of a moving plate: the bare
  plate, then the plate a few frames later with one surface on. The 0.3 ratio holds while the
  middle of the plate is lit both times; at edde3b3 the middle went from 0.294 to 0.080 with no
  code changed since its green, 8% under the bar. The mask lines beside it test the
  dark side with room (0.000 against 0.01). If it reds again on the Air, the measure is the thing to fix: both grabs on
  one held plate (the paused solver), or the bare region read again right after the masked one
  and the smaller of the two taken. Either changes the check's input, so the owner's call.

## Notes
- **19ak-64**: offthread (19ak-27c) and engineworker (h) read red on every real-Mac run since 12-15 on both
  Macs (Air 0.66 median ratio at edde3b3); the owner's call on the line stands, now in
  `docs/plan/needs/19ak-64h-worker-lateness-bar.md`. Its "Known, not new" list held for this deploy; the brief's "new at edde3b3" came
  from comparing one deploy against one, where these lines flip run to run and the shards swap
  Macs. `culprit --line` with `--back 40` dates a line in one call and counts its earlier reds.

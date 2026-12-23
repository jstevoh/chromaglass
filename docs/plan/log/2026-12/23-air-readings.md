# The Air's readings of 2026-12-23: rim hold, the ledger gaps and the dish regrid answered

Ships: 12-tv-loops-5u-d, 42a-9, 19ak-73c, 19ak-73d

Seven readings on the Air (Metal) at main `7047bbc84`, one maclock job each, in daylight between
9:21 AM and 12:32 PM PT; the MacBook Pro was not used (held for the soak). Three needs are answered
and struck; four are still open, with the day's numbers added to each.

- **19ak-63 d rimhold**: 7 of 7 (12-22: 6 of 7, 87.0%). Struck.
- **12-tv-loops-5u-d**: `npm run dyeprobe -- --mode=render --ledger=25:2000`, exit 0, 100.4 min,
  14,460 frames, 301 ledger rows, 0 error rows, 0 non-finite, courant at most 47.56. Every gap total
  reads 0 except `bodyPartition`, which comes in pairs that cancel (#1/#2 and #3/#4), so `gapd
  splitJoin#1`, `gapd airShedSplit#1` and `gap bodyAdvectSplit#1` read 0 after dyeprobe's bracket
  fix. Struck.
- **42a-9**: oilkept 5 of 5 (ask 1 +0.000%, ask 4 +0.179% within 0.5%, ask 5 -0.020% at the 0.020%
  bar), regrid 7 of 7, oillaid 15 of 15, keepliquid 5 of 5, gridmove 14 of 15 (below). ferrokick 1
  of 2, red as expected (0.00108, bar 0.0005): that is 42a-8, whose need carries the number. Struck.
- **19ak-73c, 19ak-73d**: at main physics 20 of 20 and grooves 8 of 8; albumplate's 37x-3 red is a
  missing `window.chromaglassAlbum` hook at main and at the merge before #1990 alike, so #1990 is
  not the merge behind it. grainedge's back plate is still red (need kept, paragraph added).
- Still open, paragraphs added: 28j-5 rotationfade (red, and its control fails: 30% against 40%),
  53-16 stircount (2 of 6), 47p-7c-2l jitter (submit passes twice, plain once, twin never).
- `npm run heldpress` on #1802's head `30d585963`: 13 of 20 (main 19 of 20); the lines went to the
  thread landing Antigravity's held PRs, which owns docs/plan/needs/38w-19e-heldpress-lift-checks.md.

## Found

- **12-tv-loops-5u-e** (S): dyeprobe's render printed "engine never beat steadily (waited 45 s,
  longest gap 0.8 s)" and wrote no live contact sheet (no `min*.jpg`) on the Air, though the ledger
  itself is whole. The probe should say why the sheet is missing, or fail.
- **42a-9d** (S): gridmove's lava-lamp line fails on this Air for the Mac's own grid hold, not the
  move: it holds 256² before and 384² once settled, longest gaps 1.01 and 3.02 refreshes against a
  2.5 bar, while the move itself took 33.3 ms (2.01 refreshes). The line should read the move's
  frames only, or pin the grid before it.
- **19ak-73f** (S): albumplate 37x-3 needs `window.chromaglassAlbum` declared in
  src/lib/checkHooks.ts and set by the album page; red since before #1990.

## Notes

- **19ak-63** d: rimhold reads 7 of 7 on the Air at `7047bbc84` (12-22: 6 of 7, 87.0% kept), so
  the edge lens holds on Metal with d-5 on main; its need is struck.
- **19ak-73b**: grainedge check 4 is still red on Metal (least texture 0.179, stack-lava-star back).
- **28j-5**: rotationfade's control fails too (30% against 40%), so by its need's own rule the bar
  needs work before the road is judged.
- **42a-9c**: ask 5 on Metal reads -0.020%, at the 0.020% bar's edge and passing, so the margin is
  no more comfortable on the Mac than in the cloud (+0.018%).
- **19ak-73e**: "Go eases the rotation route" is the 28j-5 line; on the Air today it is 21 of 35
  windows again.

The Air's maclock queue waited 2 h 40 min behind deploy shards on the first try; a 6 h queue wait
got in.

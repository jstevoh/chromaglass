# No PR names a lab part any more: the parts pack themselves

Ships: 19ak-57d

Main's check of its own list of checks went red twice in three hours on 2026-12-25. Each lab check
named its part by hand (`lab1` to `lab51`), each PR was measured alone, and a lab part may hold 18
minutes of checks. Two PRs that each fitted could therefore overfill a part between them: `lab48`
reached 18.4 minutes, then `lab49` reached 20.9 with two nine-minute checks from two merges. Every
open PR's `Measure · logic` was red until somebody moved a check by hand, and several threads raced
to do it.

- **A lab check says `"shard": "lab"` and its `minutes`.** `scripts/labparts.mjs` works out the part
  when the list is read. A check keeps the number written on it while that part has room; one that
  does not fit goes to the fullest part that still has room for it, or to a new part. Nothing reads
  a part's number from the file any more, so there is no number for two merges to disagree on.
- **The 18 minutes did not move**, nor did any check's command, bar, input or minutes. The numbers on
  older entries stay, so their timings can still be compared from night to night.
- **A check that only moved part is not a changed check.** The deploy, a PR and `npm run quick`
  compare two lists by the check and not by its part, or a merge would run every check that shifted.
- **`npm run culprit`** looks for a lab check's log in the part its run packed it into, then in the one
  written there, then in today's. A walk back over older deploys would otherwise read a moved check
  as one that did not run.

| `npm run checks` | before | after |
|---|---|---|
| red lines on main's own list | 1 (`lab49` 20.9 min) | 0 |
| fullest part of two or more checks | 20.9 min | 18.0 min |
| checks that run in another part than the one written | | 1 of 596 |
| lab parts | 49 | 50 |
| the same after PR 2214, which moved that check by hand | 52 parts, 18.0 min | 52 parts, 18.0 min, 0 of 598 moved |
| fifty more checks merged one at a time, on that tree | | 0 parts overfilled (52 parts to 82) |

The two merges of 12-25 are now a line of the check: the parts as they were written add to 18.4 and
20.9, and pack to 18 or less.

A review of the check itself found five faults it would have let through, and each now has its line:
a check packed into a part the list never names, an edit to a check's command or minutes that a merge
would not have run, minutes written finer than a tenth (two of 9.04 read as 18.0 and are 18.1), a
control that leaned on one live entry, and `lab1`, which is another name for `lab`. Three of these were
put back by hand afterwards and `npm run checks` went red on the line meant for each.

## Found

- **19ak-57d. Two merges that each fit overfill a lab part between them** (main red twice on
  2026-12-25, `lab48` 18.4 and `lab49` 20.9 min). Shipped here: the parts pack themselves.

## Notes

- **19ak-57** a part is still held to 18 minutes by the minutes each check states. A check that says too
  few still overruns its part, as before.

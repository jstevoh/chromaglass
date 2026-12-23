# A red owed line so Antigravity has a build to take (38r-11c)

Ships: none

The Antigravity feed was dry from 2:41 AM PT: nothing waiting, and every launch-set item left was
one it cannot build (native, Mac, owner, or physics with no `npm run` check that exists). The
check-type needs that had a build behind them and no PR on them were written as `--owed=<id>`
lines, the pattern `compounddrop` set: a line is excused only while the exact old source is
there, prints as owed, fails with "no longer owed" the moment it passes, and fails with "built and
misses" if the build is there and the line still reads red.

| line | check | red reading today | the build |
|---|---|---|---|
| `hold2` (6c) | `npm run sheet -- --owed=hold2` | default oil's default kick keeps 97.18% of its own volume on the app's spring, glycerine's 97.95%; bar 2% | 38r-11b |

Plain, `SHEET_NODE=1 node scripts/sheet.mjs` fails 1 of 14, on its new line only. `hold2` reads against the same nine steps with no spring, not against the
stamp: a dent with no spring already settles 2.5% past the stamp in glycerine, so a bar against
the stamp would fail a perfect hold. With the hold's width widened to 0.1 the line reads 100.0% on
every row and fails as no longer owed.

## Found
- **38r-11c**: 6b's 3% and 8b's half stay as they are; 8b has no numeric target to write
  (docs/plan/needs/38r-11c-sheet-bars.md).
- **50r-3** (M, Claude, open): the feed's launch-set skips are 23 physics items with no named
  check (38w-19c-spress, 38h-16d to 16h, 46-0c-c, 46j-4d/4e, 47g-2 to 47g-8, 47f-4, 47f-6, 52-8d,
  52-10c, 53-3k-2, 53-16b, 53-16f) and 316 outside it; each needs a lab or node red line before
  Antigravity can take it. Only hold2 was writable from node in this pass (the 28g-7 pair was built by PR 2003 meanwhile).
- **50r-4** (S, open): the feed's low-water file was found under `feed/after-launch/`, moved there
  with `noted.txt` at 5:32 AM PT, not where feedwrite writes it.

## Notes
- **28g-7** two more owed lines (`sure-wiring`, `sure-phone`) were written here and dropped: PR 2003 built both while this PR waited, so there is nothing left to owe.
- **38r-11b** the build that closes `hold2`.

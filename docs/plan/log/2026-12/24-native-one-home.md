# The native app's open work has one home, and PLAN.md's front page is shorter

Ships: none

Step 2 of the plan review the owner asked for (all three steps, in order). A pure move: no item's text,
status or id changes, and the launch set is as it was.

- The native app's open items on the launch path (tier N) moved out of four section 13 files and one
  section 54 file into `docs/plan/60-native-app.md` and `60-native-app-2.md`, grouped under the risk each
  closes. The ranked risk list moved there from PLAN.md's "Now".
- The sprint list and the order of work's waves moved to `docs/plan/ledger.md`, the running order to
  `docs/plan/ledger-running-order.md`. PLAN.md went from 215,940 bytes to about 71,000.
- `planarchive` and the daily fold skip `ledger*.md`, as they never wrote to PLAN.md.
- A plan run's fold places a new 13-native item in the last section 13 file, not in `60-native-app.md`, so a new tier N
  item is moved there by hand.
- The plan picker takes a moved item's territory as section 60 rather than 13 or 54, so a batch can hold one
  native item from section 60 beside one still in section 13. Tiers and ranks are unchanged.
- The table of old lines to new files is in the pull request.

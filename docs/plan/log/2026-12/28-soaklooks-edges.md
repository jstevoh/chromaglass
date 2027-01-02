# 54r-1n-v: hold both edges of the next-ask row in soaklooks

Ships: none

Added two cases to `scripts/soaklooks.mjs` for a row written at the exact moment the next look is asked for (`r.t === until` in `looksSeen`), updated the matching `why` in `scripts/checks.json` (which still said "Owed until built" after PR 2632), and filed `docs/plan/needs/54r-1n-v-what-put-classic-back-mbp.md` for the Mac app log needed to find what put Classic back in the 2026-12-26 soak. `scripts/nativesoakPage.mjs` is unchanged.

- `scripts/soaklooks.mjs`: added a case where the row on the next ask (`1081 s`) shows a third look (`ferro-rose`), which must mark `oil-and-water` lost and name `ferro-rose` and `1081`; and a case where `oil-and-water` at `1081 s` is the only readable row (rows `781`, `841`, `901`, `961`, `1021` unreadable and no end reading), which must still count as seen. Both were added to the header list.
- Control: temporarily changing `r.t <= until` to `r.t < until` in `looksSeen` left every existing case `ok` and failed only the two new cases (`2 failed`).
- `scripts/checks.json`: updated `why` for "A look put back in a soak marks its row" to say held (PR 2632) and mention both next-ask edge cases.
- `docs/plan/needs/54r-1n-v-what-put-classic-back-mbp.md`: requests a Mac soak with look changes and the app's own log beside `minutes.jsonl` and `report.json` for Claude to read.

## Notes
- **54r-1n-v**: both edges of the next-ask row (`r.t === until`) are now held by `npm run soaklooks`. The item stays open until the app's own log from a Mac soak with look changes (`docs/plan/needs/54r-1n-v-what-put-classic-back-mbp.md`) shows what put Classic back at 961 and 1021 s on 2026-12-26.

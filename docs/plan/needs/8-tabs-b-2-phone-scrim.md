# 8-tabs-b-2: close `phone-sheet-tabs` before tapping `phone-open-more` in `scripts/phone.mjs`
Need: check
Item: 8-tabs-b-2
Waits: `npm run phone` stops at `scripts/phone.mjs:994` with a 60 s `TimeoutError`
Added: 2026-12-25

1. **Why the sheet stays open:** In `More › Tabs`, picking a tab (`mode-segmented-*`) switches which tab's stacked panels are shown, and picking a bottle (`phone-tab-bottle-*`) inside `PhoneBottlesPanel` matches `phone-sheet-dye` (`src/components/phone/PhoneStage.tsx:745`), which stays open so the performer can read the bottle's description and adjust dye/colour/stacked panels. Closing `phone-sheet-tabs` on bottle pick would also break `scripts/phoneTabs.mjs:31-32` (which asserts the tapped bottle radio stays mounted and `aria-checked="true"` after the tap) and open PR #2170 (which tests the other seven in-place panels the same way).
2. **What broke `scripts/phone.mjs:994`:** Before #1940 (`e2567efbd`), lines 988–991 opened `phone-sheet-dye` via `phone-tab-open-bottles` and then ran `if (dyeOpened) await tap(page, 'phone-sheet-scrim');`. When #1940 replaced that with `tabBottlesRead(page, tap)` (in-place), it dropped the scrim tap without closing `phone-sheet-tabs` before line 994 taps `phone-open-more`.
3. **Check move owed:** Add `await tap(page, 'phone-sheet-scrim');` between the `More › Tabs` check (line 991) and `await tap(page, 'phone-open-more');` (line 994) in `scripts/phone.mjs` (or fold it into PR #2170 after `tabPanelLines`), then verify `npm run phone` runs to its final line with 0 FAIL and no timeout (including landscape `phone-tool-magnet` at line 310).

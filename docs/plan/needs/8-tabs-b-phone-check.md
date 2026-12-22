# 8-tabs-b: move phone.mjs assertion from bottles button to in-place desk-own panels
Need: check
Item: 8-tabs-b
Waits: Claude Code to update `scripts/phone.mjs:1017-1022` to assert `bottles` (and the other desk-own panels) render in place inside `More › Tabs` rather than checking for the removed `phone-tab-open-bottles` button
Added: 2026-12-22

1. `scripts/phone.mjs:1017-1022` currently asserts `visible(page, 'phone-tab-open-bottles')` and taps it expecting `phone-sheet-dye`.
2. **8-tabs-b** replaces that redirect button with touch-sized in-place bodies (`phone-tab-bottles`, `phone-tab-dyes`, `phone-tab-tools`, `phone-tab-cues`, `phone-tab-rides`, `phone-tab-recipe`, `phone-tab-score`, `phone-tab-mixer`), leaving `phone` and `live` as `"On the laptop's desk."`.
3. Update `scripts/phone.mjs:1017-1022` (and verify with `npm run phone` and `npm run layout`) to assert `phone-tab-panel-bottles` draws `phone-tab-bottles` with `phone-tab-bottle-*` radio buttons (and no `phone-tab-open-bottles` button), and check touch target heights and switching for the other desk-own panels on Perform/Sequence.

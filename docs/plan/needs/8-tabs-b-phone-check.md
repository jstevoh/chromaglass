# 8-tabs-b: phone lines for the other in-place desk-own panels
Need: check
Item: 8-tabs-b
Waits: nobody is held; the feature is live, and this is coverage still owed by Claude Code
Added: 2026-12-22

1. **8-tabs-b** draws every desk-own panel in place in `More › Tabs` (`phone-tab-bottles`, `phone-tab-dyes`, `phone-tab-tools`, `phone-tab-cues`, `phone-tab-rides`, `phone-tab-recipe`, `phone-tab-score`, `phone-tab-mixer`).
2. `scripts/phone.mjs` checks the bottles body (in place, 44 px radios, a tap picks one). The other seven have no line.
3. Add to `scripts/phone.mjs`, for each of the seven on the tab that carries it: the body draws inside `phone-tab-panel-<id>`, its touch targets are 44 px or taller, and one tap changes what it shows (a tool picked, a cue fired, a ride or recipe value moved). Verify with `npm run phone`.

# 54i-12b: what 54i-11 and 54i-12 still leave open after their checks
Need: check
Item: 54i-12b
Waits: readable.mjs and guidenames.mjs lines for the Guide's performer pages; `npm run phone` and `npm run layout` on the Mac after Stage mode
Added: 2026-12-19

The 54i-11 and 54i-12 check lines shipped (`node scripts/stagemode.mjs`, and lines 5 to 5c of
`node scripts/offline.mjs`), so their needs files are gone. Left over:

1. `scripts/readable.mjs` (49i-guard-3) should hold the Guide's gig card and symptom pages, and
   the TrackPanel, to the 12 px and 60% opacity floors. Cloud work for Antigravity: open the
   Guide's `guide-tab-gig-card` tab in the views readable walks.
2. Optional: `scripts/guidenames.mjs` could cover the two performer markdown files the gig card
   is built from, so a renamed control in them goes red.
3. Mac: run `npm run phone` and `npm run layout` once on main after Stage mode (the cloud cannot
   read their lit-plate lines).
4. Owner's call: should `stageMode` survive Back with no `laterWrites` stamp? If yes, add
   `'stageMode'` to `SETUP_KEYS` (src/lib/lookFade.ts) and `SETUP` (scripts/rowfade.mjs).

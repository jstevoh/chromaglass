# 54i-12b: what 54i-11 and 54i-12 still leave open after their checks
Need: mac
Mac: any
Item: 54i-12b
Run: npm run phone
Run: npm run layout
Waits: `npm run phone` and `npm run layout` on the Mac after Stage mode; the owner's call on `stageMode` and Back
Added: 2026-12-19

The check lines shipped: `node scripts/readable.mjs` now opens the Guide's gig card, its symptom
page and the track panel through the command palette and holds them to the 12 px and 60%
floors, and `npm run guidenames` walks the two performer markdown files (2026-12-21). Left over:

1. Mac: run `npm run phone` and `npm run layout` once on main after Stage mode (the cloud cannot
   read their lit-plate lines).
2. Owner's call: should `stageMode` survive Back with no `laterWrites` stamp? If yes, add
   `'stageMode'` to `SETUP_KEYS` (src/lib/lookFade.ts) and `SETUP` (scripts/rowfade.mjs).

2026-12-22 run (the night of 12-21), the Air at `801eea047`, under maclock: `npm run layout` 106 of 106. `npm run phone` 495 of 496: "portrait: with the microphone on, Recalibrate room listens to the room again" failed with the room never calibrated ("Waiting for audio"). A headless browser hearing silence is the likely cause; that was not checked.

Reading 2026-12-23 on the MacBook Pro at `fda70ed91` (plan log `docs/plan/log/2026-12/23-mbp-readings.md`), lock screen up for part 1, so a smoke test for anything paced by the screen (not screen-paced): phone exit 1, one FAIL (the portrait plate keeps 66%, bar 67%). layout 106 of 108, 2 FAILs: the zoom chip sits 192 px outside the plate.

Reading 2026-12-23 night on the MacBook Pro at `3ca62bb` (plan log `docs/plan/log/2026-12/24-mbp-readings.md`), screen on and the app's window in front: the same as earlier on 12-23: phone 1 FAIL (the portrait plate keeps 66%, bar 67%); layout 106 ok, 2 FAIL (the zoom chip 192 px outside the plate). The owner's call is still owed.

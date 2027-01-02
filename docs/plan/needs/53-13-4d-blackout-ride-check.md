# 53-13-4d: update rowfade check regex so useBlackout can ride without 60 Hz React renders
Need: check
Item: 53-13-4d
Run: npm run rowfade && npm run ridewire && npm run inputstamp
Waits: Claude Code to update the source-text assertion in `scripts/rowfade.mjs:608-615` from `setBlackoutGain(next)` on every 16 ms tick to verifying `SettingRide` blackout overlay + endpoint sync
Added: 2026-12-30

`useBlackout` (`src/app/useBlackout.ts:31-43`) currently calls `setBlackoutGain(next)` inside a 16 ms (60 Hz) `showInterval` for the full 1.1 s blackout fade, causing ~68 full `App` React re-renders on every blackout toggle. Moving intermediate ticks onto `SettingRide` (leaving `blackoutGainRef` and endpoint React sync intact, matching `53-13-4b` and `53-13-4c`) is blocked only by the literal source regex at `scripts/rowfade.mjs:608-615`. Once that check tests behavior (or the `SettingRide` blackout overlay) instead of the `setBlackoutGain(next)` line, Antigravity can ship `53-13-4d` cleanly.

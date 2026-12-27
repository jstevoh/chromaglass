# 54r-0c-2e, 54r-0c-2f, 54r-0c-2g: Stand By pressed twice, asked twice, or retried after a failed load

Ships: 54r-0c-2e, 54r-0c-2f, 54r-0c-2g

Fixed all three Stand by startup/retry faults in `src/lib/liveStandby.ts` and the toggle buttons:

- `setStandby` now tracks `wanted` (true while a start is pending or the card is up, false when turned off or after a failed start) and exports `standbyWanted()`.
- The controller pad (`src/lib/moments.ts`), Load-in's bar (`src/components/desk/WallTestBar.tsx`), and the Live Show panel (`src/components/LiveShowPanel.tsx`) invert `standbyWanted()` instead of `standbyOn()` / `standby.on`, so a second press during the clip startup gap takes the card back down (`54r-0c-2e`).
- A repeated `on` while already up or still starting joins the existing `starting` promise (guarded against a synchronous throw in `ensure()`) instead of seeking and calling `play()` again, and an older superseded start pauses the video only when `!wanted` (also re-checked after `await c.resume()`), so `on` asked twice and three quick presses end playing instead of frozen (`54r-0c-2f`).
- When the kept video element has `v.error` or `v.networkState === v.NETWORK_NO_SOURCE`, `setStandby(true)` calls `v.load()` instead of `v.currentTime = 0`, and `catch` resets `wanted = false`, so the next press retries and brings the card up (`54r-0c-2g`).
- The phone remote's `StandbyPill` (`src/components/StandbyPill.tsx`) remembers its last tap for up to 2 s (cleared whenever `on` changes) so a second tap inside the round trip sends the opposite action instead of repeating `standby-on`, while keeping the wire actions idempotent by name and keeping `aria-pressed` and its label tied to the confirmed `on` prop.
- Removed `--owed=pad,bar,panel,frozen,retry` from `scripts/checks.json` (`standbypress`).
- The wall's own copy of the clip (`src/components/StandbyLayer.tsx`) had the same fault as `54r-0c-2g`: after one failed load the desk's clip came back on the next press and said the card was up, and the projector window went on showing the plate. It loads again too.

Measured with `npm run standbypress`:
- Before (`origin/main`, `--owed=pad,bar,panel,frozen,retry`): `all 11 passed, 5 owed` (`pad`, `bar`, `panel` ended with `the card is up, its clip paused`; `frozen` ended with `on, on: the card is up, its clip paused; three presses: the card is up, its clip paused`; `retry` ended with `the card is down, "the stand-by card would not play: The element has no support"`).
- After (nothing owed): `all 16 passed`; the script's inputs and limits for those 16 are as they were.
- Three lines added for the phone's pill, which had no check: with the pill as it was, `three quick taps sent on, on, on`; now `on, off, on`. `all 19 passed`.
- One line added to `npm run wallcard` for the wall after a failed load: `the card is 0.0% of the glass, the show 95.7%` before, `the card is 74.7% of the glass, the show 0.0%` after.

## Notes
- **54r-0c-2e**: the phone's pill is covered by `npm run standbypress` too.
- **54r-0c-2g**: fixed in both places that keep a video element, the desk's and the wall's.

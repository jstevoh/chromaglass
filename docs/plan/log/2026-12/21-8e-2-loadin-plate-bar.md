# 8e-2: Load-in's plate bar reads "Live | Test pattern" with Identify beside it

Ships: 8e-2

Added `src/components/desk/WallTestBar.tsx` and rendered it in `Desk.tsx`'s plate bar on the
Load-in tab (`setup`, plus `loadin` for tabs upgraded from Desk v2) in place of `Wall | Preview`.
It shows `Live | Test pattern` (`plate-wall-test-segmented`) and `Identify` (`plate-identify`)
beside it, driving `useOutput`'s one `WallTest` state through `app/projectorNow.ts` (`useProjectorNow`
and `askProjector`, the same holder the phone remote and assistant use). Other tabs (`perform`,
`sequence`, custom tabs) are unchanged and keep `Wall | Preview` (`plate-mode-segmented`). Reusing
`projectorNow.ts` keeps `App.tsx` untouched and keeps `Desk` itself from re-rendering on wall-test
changes, while keeping the plate bar and the Wall panel (`OutputPanel.tsx`) in sync.

**8e-1** was already shipped on `main` in #1731 (`16ac3c8e0`) with its check `npm run remotesongs`
added in #1760 and registered in `scripts/checks.json` in #1833, so it was skipped here.

## Found
- **8e-1b** (S, open): `8e-1` (#1731) shipped the `wall-test` toggle on the phone remote
  (`remote-wall-test`), but the phone remote still has no button to run `Identify` or step the
  projector's corners while standing at the wall.

## Notes
- **8e-2**: `scripts/layout.mjs:428` pins `plate-mode-segmented` in `ACTIONS` across `perform`,
  `sequence` and `setup`; moving Load-in's plate bar to `plate-wall-test-segmented` and
  `plate-identify` leaves a check move owed there (the bar now differs on `setup` by design).
  `scripts/panel.mjs`'s `"and they are the same actions on both"` only checks `layoutName`, so it
  stays green.

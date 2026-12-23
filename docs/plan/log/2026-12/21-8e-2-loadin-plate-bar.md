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
- **8e-2**: the owner said on 2026-12-22 that Load-in's plate bar may differ from the other tabs.
  So `npm run layout`'s "the plate bar and the header carry the same actions" holds each tab to its
  own switch (`scripts/layoutPlateBar.mjs`): `plate-mode-segmented` once on Perform and Sequence,
  `plate-wall-test-segmented` and `plate-identify` once on Load-in, and the other tab's switch
  drawn nowhere. It moved out of `scripts/layout.mjs` because that file sits at the 100 KB budget.
- **8e-2**: Live | Test pattern and Identify are 110 px wider than Wall | Preview, so at 1440×900
  Load-in's bar wrapped to two rows and dropped the plate 42 px below the other tabs. The name's
  floor is 64 px on Load-in (100 px elsewhere), which keeps the bar one row there, and the
  switch+Save group is pushed to the bar's right end (`ml-auto`), so Save sits in the same place
  on every tab whether the bar is one row or two. Measured: plate preview y142 h414 on Perform
  and Load-in at 1440×900, y184 h272 on both at 1280×800; Save at x842 on both at 1280×800
  (Perform's Save was at x509 before, Load-in's at x619).
- **8e-2**: `scripts/panel.mjs`'s `"and they are the same actions on both"` only checks
  `layoutName`, so it stays green.

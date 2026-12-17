# 14r-8b: showwarning check for the projector window and Warn with the switch off
Need: check
Item: 14r-8b
Waits: 14r-8 closing check in `scripts/showwarning.mjs` (plus Record take frames in `hooks/useRecorder.ts` after the Dec 30 show)
Added: 2026-12-17

Add a `showwarning` line checking that `CastDisplay` draws the photosensitivity card over its projector canvas from `showWarningNow()` / `onShowWarning` / `drawShowWarning()` and that pressing Warn raises it even when `showWarning` is off (`14r-8` remainder).

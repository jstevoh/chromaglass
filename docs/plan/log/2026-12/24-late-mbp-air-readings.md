# The late readings of 12-23 and 12-24: the Air's second run, the MacBook Pro's part 2, and two new helper faults

Ships: none

The second, short log of lane F of the move into the native app (the first is
`23-mbp-readings.md`, PR 2066). It carries what came in after that PR merged: the Air's second run
on the night of 12-23 (17 of 19 owed Air readings read; 16a-stacks and 14s-2 want a person at the
Mac) and the MacBook Pro's (Apple M5 Max, Metal) part 2 queue, which drained at 04:04 PT 12-24.
Every reading is appended to its need file as a "Reading 2026-12-24" paragraph; this log says what
they add up to and the three faults they turned up.

**What they add up to.** The helper still dies on its own in two new ways: the Air's 1326 px canvas
makes an IOSurface whose row is not a multiple of 16 bytes, and the helper aborts before its first
frame (13-native-6b-25); and on the MacBook Pro a reload asked from inside `--check-eval` takes the
eval down with it after about 13 s (13-native-6b-26). The page plate on the MacBook Pro is still
slow after the bead-list fix (6b-22).

**The MacBook Pro's part 2**, at `fda70ed91`, 21:50 PT 12-23 to 04:04 PT 12-24, one maclock job a
reading, the screen on throughout (lock flag absent, display on since 10:41, screenshots). Clean:
the MetalFX wall (119.5 fps, 4877 of 4877 presents through MetalFX at 0.29 ms, against 119.7 fps
bilinear), the take-back in place after a helper kill (mark kept, 3 canvases to 3, no reload),
the Preview kill (helper ended (9)), the governor's reserve edge on Metal (held 512² and 768², 0
capped steps), Macro's dish (4 ms a step, the plate's own), the film cost at 384² (6.20 and 4.94 ms
a step), the remote timing harness (67 of 67). Red: 42a-7's dish and look reds (9), 14ag-11's lean
display off by one to three bytes in three looks, 38h-12's closeup bubble wall (1.10 of a 1.05 bar),
58-1's portrait plate (66% of a 67% bar), and 13-native-7's control lines. Takes filmed with the engine in the worker hold one frame,
and the cause is now found (50c-2m). The leak arms of the same night found the nativesoak looks
mark failing runs that should pass (54r-1n-p).

## Found

- **13-native-6b-25** (S, open): on the Air a 1326 px wide canvas made the helper abort with
  "IOSurface bytesPerRow (5304) must be aligned to 16 bytes": `DawnPlate.swift`'s `makeSurfaces`
  passes width times 4 as the row, and 1326 x 4 is not a multiple of 16. Round the row up with
  `IOSurfaceAlignProperty(kIOSurfaceBytesPerRow, …)` and read the row back from the surface; a
  canvas whose width is not a multiple of 4 is a normal window size, so any user can hit it. The
  take-back after the abort was clean, so the page kept drawing.
- **13-native-6b-26** (S, open): on the MacBook Pro a reload from inside `--check-eval` ends the eval
  (exit 1 at about 13 s), so the reopen-after-reload reading (6b-11/6b-13) cannot be taken on the
  MacBook Pro the way the Air took it. Let the eval survive a reload (re-inject after the page's
  next load) or give the reload reading its own switch.
- **54r-1n-p** (S, open): nativesoak's looks mark fails runs that change looks as asked. At
  `--look-minutes 1` it read "0 of 21 seen": the only row it reads in the window from a look's time
  plus 10 s to the next look is taken just as the next look is set (around `nativesoak.mjs:354`), so
  it never sees the look it waits for. At `--look-minutes 0` it reads "0 of 0" and fails. Read the
  look from the row nearest the end of each window, and pass a run that asked for no looks.

## Notes

- **50c-2m**: the cause of the worker takes' single held frame (50c-2g on the Air, `--worker`
  takes hold 1 frame): `requestFrame` from `tapTakeFrame` runs inside the worker, so the main
  thread's recorder never asks for a frame; the same shape as 19ak-62a.
- **13-native-6b-22**: after the bead-list fix the MacBook Pro's page plate read 3.0 fps at a 39.3 Hz
  refresh with one helper error ("helper ended (11) after 120 frames"); at `15d0c3a` it read 4.6 fps
  and no error. The fix did not bring the pace up.
- **13-native-6b-14l**: `--under-page` still wrote no report; stopped by SIGTERM at 80 s.
- **13-native-3b**: the Air's left-only tone reads L -22.3 dB, R -91 dB in a vp9 + Opus 2 channel
  take of 9.5 s, so the take is stereo and keeps its sides.
- **13-native-6b-14d**: the Air's macpack is 227 MB and its check 32 of 33; the one FAIL is NDI Out.
- **13-native-6b-11, 6b-13**: the Air's enginehelper 14 of 14; one reload gave reopens 1, closes 0,
  errors 0, 38093 frames at 57.6 fps.
- **13-native-7**: the wall clock reads 100% whole refreshes at 512, 768 and 1024 on the MacBook Pro;
  its `--clock view` control fails at 768 and 1024 (99.0% and 98.7% whole, bar under 90%), likely
  because frames that slow land on whole refreshes whatever the clock, so the control may need a
  grid the plate draws at full rate.
- **13-native-6b-14d**: the MacBook Pro's reading wants the signed native release installed with
  Plate Drawn by Metal ticked by hand; the installed app there is the old Electron 1.3.2808.
- **13-native-6b-14i, 6b-14e** (Air): the Preview kill cannot be read until 6b-25 is fixed; the 2x/1x
  drag was skipped because the Air's screens were mirrored.

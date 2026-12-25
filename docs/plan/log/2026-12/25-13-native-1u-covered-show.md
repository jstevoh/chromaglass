# 13-native-1u: a show covered by another app's window, measured; the freeze not yet reproduced

Ships: none

On the projector (2026-12-24) another app's window over the show window froze the wall once: no
frame sent or presented in 1,201 refreshes, the last one standing. It was seen on the MacBook Pro
(macOS 27.3, a 120 Hz built-in screen) with the wall on the projector as its own 60 Hz screen, the
plate drawn by the page and the wall drawn by Metal. Which app covered it, and how, was not recorded.

No check could ask the question. The hide `npm run macshell` already used is a window of the app's
own, which macOS does not treat as another app's. This change adds the cover and the reading, and no
fix, because three readings on the MacBook Air (macOS 27.2.1, 60 Hz) did not freeze the wall and a
fix written against a cause nobody has seen is a guess.

- `cgcover` (`mac/Sources/cgcover`) is the other app: an opaque borderless square in a process of
  its own that takes the front and leaves when its parent does.
- `check-cover-app` (`mac/Sources/ChromaGlassNative/CoverCheck.swift`, debug builds only) lays it
  over the show window, 12 points larger all round, moves the show window clear of a wall on the
  same screen first, and answers what macOS says: whether the show window still counts as seen,
  which app and window are in front, how much of the show is hidden, and where each wall is.
- `npm run macshell -- --covered` (`scripts/macshell-covered.mjs`) waits for the wall to run at a
  steady rate, then counts it for 8 s in the clear, 8 s under the cover and 8 s after, once fed by
  the page (the arm the freeze was seen on) and once by the helper's plate. It holds the cover to
  have truly covered (in front, above, over 95% of the window, the show's app not active, macOS
  counting the window as not seen, at the start and at the end of the covered count), the wall to
  have stayed in view, and the covered count to four fifths of the clear one. Its judge is put
  through a passing reading and twelve wrong ones in `npm run macshell -- --core`.

The readings, all on the Air, the laptop left alone:

| Reading | The cover | The wall | Page-fed wall, new frames in 8 s: clear, covered, after | Helper-fed wall | Lines |
|---|---|---|---|---|---|
| 1 and 1b | a titled window | a window on the show's screen | not judged: macOS still counted the show window as seen | the same | 359 of 360, 359 of 365 |
| 2 | borderless, larger | a window on the show's screen | 266, 275, 275 | 261, 259, 259 | 380 of 380 |
| 3 and 3b | borderless, larger | full screen on a 3840 x 2160 screen of its own (mirroring taken off for the run) | 281, 244, 246 and 243, 248, 247 | never steady at 3840 x 2160, not judged | 374 of 375 twice |

Under a cover macOS counts as covering, the page stayed `visible`, kept 60 animation frames a second
and sent every one to the wall, in both layouts. So on this Mac `KeepDrawing.swift` does what it
says and the freeze does not follow from a covered window alone. What the Air cannot say is what the
MacBook Pro's 120 Hz screen and macOS 27.3 do (there a covered window's display link was measured at
1 to 3 Hz, 13-native-6b-22), nor a real projector on its own cable. That reading is
`docs/plan/needs/13-native-1u-covered-mbp.md`.

Checked in the cloud: `npm run lint`, `npm run sizes`, the judge's fourteen lines through node. The
Swift compiles only on a Mac (it did, first time, on the Air) and in the Native Mac app job.

## Found

- **13-native-1u-a** (S, Claude, open) the freeze is still unexplained. Read the covered check on the
  MacBook Pro, on its own screen and with the projector (the needs file). The decision the reading
  makes: if the page-fed wall's animation frames and sent frames fall away under the cover while the
  helper-fed wall keeps presenting, the cause is that nothing asks the page for a frame from the
  wall's side (13-native-1u-b); if both stop, read the display links before anything is written.
- **13-native-1u-b** (S, Claude, open) a page-fed Metal wall has no clock of its own: the page's
  frame task posts each frame to it (`src/lib/metalProjector.ts`) and the wall only receives, so
  whatever stops the page's animation frames stops the wall on its last frame with nothing said.
  The helper-fed wall asks for frames on its own refresh (`PlateClock`). The repair to write once a
  reading shows the stop: on the page-fed wall's refresh, when nothing has arrived for about two
  refreshes, the app asks the page for a frame (`window.__chromaglassFrame`), one ask outstanding at
  most, the rule a core struct beside `PlateClock` with known answers. Not written here: unproven.
- **13-native-1u-c** (S, Claude, open) a cover with a title bar and a shadow does not make macOS
  count the window under it as covered (`occlusionState` kept `.visible`, readings 1 and 1b). Any
  check that means "covered by another app" must read that state, not assume it.
- **13-native-1u-d** (S, Claude, open) for 6 to 21 s after the wall opens it takes in about 10
  frames a second of the 60 on offer, then jumps to all of them (the page-fed wall) or climbs (the
  helper-fed one). Seen in every reading on the Air; the first two readings' reds were this. Cause
  unread.
- **13-native-1u-e** (S, Claude, open) on the Air the wall shows a new frame on about half its
  refreshes, covered or not: 243 to 281 new frames of about 479 taken in over 8 s, the rest repeats,
  whether fed by the page or the helper, mirrored or on its own screen. The family of 13-native-1h-2n.
- **13-native-1u-f** (S, Claude, open) on the Air with a 3840 x 2160 screen of its own the helper's
  plate hands the wall 35 to 50 frames a second of 60 and drifts down over two minutes, so the
  covered check's helper arm never reaches its steady rate there and reads red at the warm-up. The
  check is right to stop (a baseline that moves judges nothing); the rate at that size is the fault.

## Notes

- **13-native-1u** stays open: measured, not fixed. The check exists and passes where the freeze
  does not happen; see 13-native-1u-a for the reading that decides the repair.
- **13-native-6b-22** `KeepDrawing.swift` held on the Air under a real cover by another app: the page
  stayed visible at 60 animation frames a second with the window counted as not seen.

# 13-native-6b-14i-2: does a film on the plate play through the take-back in the app?
Need: mac
Mac: mbp
Item: 13-native-6b-14i-2
Run: npm run metalpage
Waits: the Mac half of 13-native-6b-14i-2. Line 17b ("take-back: a film playing on the plate plays on, the same element, held by the plate mounted in its place") on the app's own WebKit, with its counts of `pause`, `emptied` and `loadstart` since the take-back and the film's time before and after
Added: 2026-12-25

The fix is in the page (`src/components/LiquidVisualizer.tsx` keeps the film's two boxes across
the remount, `keptFilm` in `src/components/plateFilm.ts`), and `npm run metalpage` proves it in
Chromium: before, 1 `emptied` and the film paused with no source at 0.00 s; after, none, the same
element playing on from 1.88 s to 2.28 s. What a cloud session cannot see is the app itself: the
take-back there is the helper going away under a real show (pull the helper with
`kill -9 <the helper's pid>` while a film plays, or let `npm run metalpage` do its own take-back
if the Mac runs it against the app), on WebKit, where a video element that changes owner may be
paused by the web view where Chromium lets it run.

If line 17b is green on the Mac, delete this file. If the film pauses in WebKit only, the next
place to look is the element's `play()` after the new plate takes it (`pageFilm` in
`src/components/plateFilm.ts`): WebKit can pause a video whose canvas left the page for a frame.
A poured video and the mark were not measured at the take-back by this PR (see its log entry's
Found).

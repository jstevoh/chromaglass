# 14s-2: the second file heard in the native Mac app
Need: mac
Mac: any
Item: 14s-2
Run: echo 'Not run. This reading is taken by hand, see its need file.'; false
Waits: Gate A row 14's native proof: the ear's level after the second and the third file start, each within a tenth of the first's
Added: 2026-12-19

By hand: `swift build` in mac/, launch the debug app, Sound → File, play three files in a row (pick each, let it play ten seconds), and read `chromaglassCastState().audio.energy` in the Web Inspector five seconds into each.

Gate A row 14 (PLAN 54n-A). The fault was confirmed and fixed where a cloud session can stand
in for the native app's web view: Chromium with `captureStream` taken off the media element,
which is the road `musicStream` (`src/app/useSoundSource.ts`) takes in WebKit. There the second
and third file read 0.0000 before the fix and 0.84 after (`npm run secondsong`). The same
reading in the real web view is the Mac's.

What to look at if the second file is silent to the ear there. `musicStream` now makes a fresh
`MediaStreamDestination` for the element's one media-element source whenever the kept one's
track is no longer live, and resumes the context. If WebKit ends the track some other way than
`readyState === 'ended'` (muted, say), the test in `musicStream` is the line to widen, with what
the Web Inspector shows for `track.readyState` and `track.muted` after the first file is
stopped. If the context stays suspended because the pick was not a gesture in WebKit's eyes,
`audioContext.state` says so. An iPhone takes the same road in Safari and is the same reading.

2026-12-21, the Air at `5a4c720df` (show on an external 4K screen, the built-in panel mirrored): not taken. The batch wrote this need's hand step as a shell line, and its unmatched backtick broke bash's parse of the whole script at this point (see the 21-air-readings log).

2026-12-22 run (the night of 12-21), the Air at `801eea047`, under maclock: not taken; the steps need a person.

2026-12-25, the MacBook Pro at `069176a`, from the show soak (54r-1n-s6): the second song is heard, 80.3
against the first's 84.6, so within a tenth. Those came off the Music shelf, one after the other, not from
the file picker, and there were only two. Still to read: the third, and the picker's road.

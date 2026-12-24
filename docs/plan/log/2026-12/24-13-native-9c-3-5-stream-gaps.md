# 13-native-9c-3, 9c-4, 9c-5: the Metal plate's stream, its gaps closed

Ships: 13-native-9c-3, 13-native-9c-4, 13-native-9c-5

Since 13-native-9c the native app encodes the stream's picture from the helper's surfaces
(`SurfaceStreamer.swift`), because under the Metal plate the page's canvas is empty. Three gaps
were left in that PR's Found.

**9c-3, the page takes the plate back mid-stream.** When the helper fails mid-set the page takes
the plate back (6b-14e) and draws its own canvas again, but nobody told the stream: the app's
streamer, fed no more surfaces, repeated its last frame on every destination for the rest of the
set. Now `src/lib/macApp.ts` hears the take-back once (`onMacPlateBack`, and `macDrawsPlate()`
turns false), and liveShow hands the running encoder back to the page
(`LiveEncoder.pictureToPage()`): the app's encoder is told to stop, the page's VideoEncoders are
made on the same outputs and the same clock, each output's first frame is a keyframe and its
config goes before it, and the sound track never stops. A hand-back asked while the start is
still under way waits for it. In the lab the picture comes back 566 to 600 ms after the
take-back (landscape and portrait alike, run to run), and the sound's widest hole across it is
40 ms. `LiveState.pictureGapMs` says how long it was held (576 ms in the last run) and the frames
due in it are counted skipped (17 at thirty a second), so the panel shows the freeze it was.

**9c-4, the Mixer stack under Metal.** The 'stack' source reads the page's stack canvas, which
is black when the app draws each plate. The fix chosen in 9c's Found: refuse it, with words.
A 'stack' start while the app draws the plate is refused with `STACK_UNDER_METAL` (the Live Show
panel shows it, and the phone and assistant learn it through `liveSetup.last`); the panel greys
the option with a note. After a take-back the stack streams again.

**9c-5, the counts' names.** The app's stream counts were spelled twice by hand, in
`SurfaceStreamer.counts()` and the page's `appVideoCounts`. Now the app's core
(`LiveVideo.swift`) holds the one list and builds the row, the page's list sits in an
import-free `src/lib/liveAppCounts.ts`, and the probe's `countfields` verb prints the core's
list and a row of known values, which macshell-live reads back through the page's own reader.

Checks: `npm run liveappvideo` 27 → 44 (a held hand-back, the whole console under a made Mac app
with two destinations and the real take-back event, the stack refused and then not).
`npm run macshell -- --core` 245 → 246 (the 9c-5 line: 7 names, each value read back), with
macshell-plate's take-back line now reading the event's name from `src/lib/macApp.ts`;
`npm run metalpage` 23/23 likewise. `PW_WEBGPU=1 npm run live` 51/51, `-- --no-processor` 51/51.

## Found

- **13-native-9c-3** (S, Claude, shipped here) the stream's picture handed back to the page's
  encoder when the page takes the plate back mid-stream.
- **13-native-9c-4** (S, Claude, shipped here) the Mixer stack refused under the Metal plate,
  with words on the panel and the phone.
- **13-native-9c-5** (S, Claude, shipped here) one list of the app's stream count names, held
  equal between the app's core and the page by macshell-live.
- **13-native-9c-3b** (S, Claude, open) after the hand-back each output's AVC config goes to the
  RTMP helper again mid-stream (`desktop/live.js` `videoConfig`, at timestamp 0). YouTube's
  ingest takes a new sequence header mid-stream in the spec, but it has not been watched doing
  so: the MBP reading in docs/plan/needs/13-native-9c-3-5-mbp.md says.
- **13-native-9c-3c** (S, Claude, open) the hand-back holds the picture about 0.6 s (the
  encoder's speed probe and the first page frame); probing once at the start and keeping the
  answer would bring it near one frame.
- **13-native-9c-4b** (M, Claude, open) stream the stack under Metal: the app composes the
  stack's plates over its surfaces itself, instead of refusing.

## Notes

- **13-native-9c** the MBP reading in docs/plan/needs/13-native-9c-mbp.md still stands; the
  take-back reading is its own file.

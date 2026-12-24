# 13-native-9c: the native app streams the Metal plate's own picture

Ships: 13-native-9c

The owner, 12-23: move everything into the native app now. Since 13-native-6g the plate is
drawn by Metal by default in the native app, and under it the page's canvas is empty (6c's
wall: the page makes no GPU ask), so the page's live encoder (`src/lib/liveStream.ts`) encoded
a black picture to every destination. The sound was right (9c-sound); the picture was not
there to read.

Now, when the plate is drawn by Metal and the source is the plate, the page asks the app to
encode the picture (`live.video`, `src/lib/liveShow.ts`'s door) and makes no VideoEncoder; it
still encodes the sound. `mac/Sources/ChromaGlassNative/SurfaceStreamer.swift` takes the
helper's just-shown IOSurfaces (one copy in flight, no faster than the stream's fps), crops and
scales each through Core Image to its output's size by the page's own crop (`src/lib/liveCrop.ts`,
ported as the core's `LiveCrop` in `LiveVideo.swift` and held equal to it), lays the page's
overlays over it, and on the stream's clock encodes the newest buffer, or the last again, with
one VTCompressionSession per output (H.264 AVCC, SDR Rec.709). The packets go down the RTMP
helper's pipe as the page's own `V`/`v` records, stamped in milliseconds from the page's clock so
they meet its sound. The song caption, the warnings and the stand-by card are still drawn by the
page (`src/lib/liveAppVideo.ts`) and POSTed to the app's `cgframe://frame/liveover` door per
layer and output; the bridge keeps one POST in flight and one waiting per layer and output, and
`stop`/`videoStop` drop what waits. `state()` carries the app's counts, and the Live panel's
numbers read from them (`pictureBy: 'app'`). The phone's live chip reads the same state, so it
needs no change. The ChromaGlassNative target does not build in the cloud: the PR's native Mac
job builds it, and the MBP reading in `docs/plan/needs/13-native-9c-mbp.md` streams it.

Checks: `npm run liveappvideo` 27/27 (new, lab shard 35: the page's half against a made door,
both outputs' specs, captions drawn as PNGs at each output's size, the caption and the stand-by
cover taken off within 400 ms of their end and before stop, the cover's light against the film's
contain-fit share (landscape 74.7..77.8 against 73.5, portrait 41.9..43.6 against 41.3), a
refusal by answer and by rejection both stopping the start). Four faults planted in
`liveAppVideo.ts` (no caption alpha 0, no cover alpha 0, no caption draw, no stand-by draw) each
turn two lines red. `scripts/macshell-live.mjs` liveCore 22 lines ok, four new (the app's records
on the wire, the plan and crop against `liveCrop`, the overlay body, `live.stop` dropping waiting
overlays); with `overWaiting.clear()` taken out of the bridge's `stop`, its line goes red.

## Found

- **13-native-9c** (M, Claude, shipped here) The native app's stream encodes the Metal plate's
  own surfaces (`SurfaceStreamer.swift`), with the page's sound and the page's overlays; MBP
  reading in `docs/plan/needs/13-native-9c-mbp.md`.
- **13-native-9c-2** (S, Claude, open) the stand-by card goes to the app as a JPEG every tick
  (about 30 a second per output, near 6 MB/s at 1080p over the bridge); the app should play
  `standby.mp4` itself, as `FilmFrames` plays films, and the page send only its strength.
- **13-native-9c-3** (S, Claude, open) a plate taken back by the page mid-stream
  (`ShowWindow.takePlateBack`, 6b-14e) leaves the app's streamer repeating its last frame until
  the stream stops; the page should switch the stream to its own encoder at the hand-back.
- **13-native-9c-4** (S, Claude, open) the `'stack'` source (the plate with the desk's layers)
  under the Metal plate is still encoded by the page, so it is black there; it needs the stack
  drawn over the surface in the app, or the source refused with a word on the panel.
- **13-native-9c-5** (S, Claude, open) the app's counts' field names (`encoded`, `keys`,
  `bytes`, `behind`, `repeats`, `failed`, `unwritten`) are copied by hand between
  `SurfaceStreamer.counts()` and `appVideoCounts`; a probe verb printing them would let
  macshell-live hold the two equal.

## Notes

- **13-native-9d** the HLG take's white is still open; this stream is SDR whatever the surfaces'
  format, so a half-float surface is tone-mapped by Core Image's working space, not by 9d's rule.
- **13-native-9c-sound-c** one tap for the take and the stream is still open; the stream's sound
  is still the page's.

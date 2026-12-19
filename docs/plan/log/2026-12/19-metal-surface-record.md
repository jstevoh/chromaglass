# 13-native-9, 6b-20: Record and stills from the Metal surface

Ships: 13-native-9, 13-native-6b-20

**13-native-9.** The native app's Record read the wall back through the page (the web view's
canvas into MediaRecorder), so on the Metal path a take would have cost a readback a frame and
missed the helper's own frame. `mac/Sources/ChromaGlassNative/SurfaceRecorder.swift` now takes
the IOSurfaces the helper draws into straight into VideoToolbox through AVAssetWriter: HEVC
Main10 with HLG and BT.2020 when the surfaces are half-float (the XDR in page mode), H.264 High
in BT.709 otherwise. A surface is converted on the GPU (Core Image over a Metal texture made on
the surface, extended linear sRGB in, the encoder's 4:2:0 out) on the recorder's own queue, and
the plate holds that surface out of its rotation until the GPU has read it, so the helper never
draws into a frame being copied; with two copies in flight a frame is dropped and counted
rather than queued. The system's sound comes from a second `SystemSound` tap through a new
`onSamples` hook (samples, channels, frames, layout, rate, host time), encoded AAC 48 kHz on the
same clock as the video; the audio track is added only when the tap starts, so a refused tap
cannot stall the video.

**13-native-6b-20.** A still is the helper's `grab` (the engine's own frame, 6b-10) written to
the saved-files folder; the plate matches grab answers to requests in order, since the answer
carries no path. The page door's `record` and `still` lines drive both; `--record` drives a
measuring run and its report carries each take's load (`takes`). Everything stays on the debug
`--dawn-plate` launch: the page's Record and snapshot buttons move only behind L1's switch.

Not measured: Swift does not build in the cloud. The Mac reading is
`docs/plan/needs/13-native-9-record-mbp.md` (lane L6). No phone version: this is the Mac app's
plumbing.

## Found
- **13-native-9b** (S, open): the page's Record and snapshot post `record`/`still` on the door
  when View → Plate Drawn by Metal is on (needs L1's switch).
- **13-native-9c** (M, open): the RTMPS stream (54n-A row 24) rides this encoder: a second
  output fed from the same compressed samples.
- **13-native-9d** (S, open): check the HLG take's diffuse white against the grab on the XDR;
  Core Image's extended-sRGB to HLG mapping may put page white at the wrong level.

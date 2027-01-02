# 13-native-9, 6b-20: a 30-second take from the helper's surfaces, read back
Need: mac
Mac: mbp
Item: 13-native-9, 13-native-6b-20
Run: `swift build` in mac/ (debug), then under maclock launch the debug app on the XDR with `--dawn-plate <out.json> --from-page --record <take-page.mp4> --record-seconds 30 --grab <grab.png>` (only `--from-page` makes the half-float surfaces an HDR take needs; without it a take is H.264 bt709 by design, 13-native-9e-4); again with `--sdr --record <take-sdr.mp4>`. Play a track so the system sound has something to tap. Read each take with `npm run watch -- <take.mp4>`
Waits: each report's `takes` entry (codec, hdr, offered/appended/dropped, copyMsMedian/Max, framesPerSecond, appCpuShare, audio.track and peak, megabitsPerSecond); watch's fps and dropped frames against the take's own count; the take's colour against `grab.png` (the page take's diffuse white should sit near the grab's white, not grey or blown: the HLG mapping is unverified); Console for any AVAssetWriter error
Added: 2026-12-19

Any build error in `SurfaceRecorder.swift`, `SystemSound.swift`, `DawnPlate.swift` or
`AppDelegate.swift` is this PR's: Swift does not build in the cloud. Bar: framesPerSecond
within 2% of the plate's own rate, dropped under 1%, copyMsMedian under 4 ms, the audio track
present and its peak above zero with music playing.

Reading 2026-12-21 at `394b352` (screen locked, so a smoke test only; plan log `docs/plan/log/2026-12/21-mbp-readings.md`): the page take is HEVC Main10 HLG but 13.7 s: the helper ended (11) after 81 frames (13-native-9e); the take without `--from-page` came out h264 bt709 SDR, 28.6 s; SDR take h264 28.6 s; no audio stream (no track played).

Reading 2026-12-22 at `4506f10` (screen on and display awake all night, checked before each run; plan log `docs/plan/log/2026-12/22-mbp-readings.md`): hdr take: h264 bt709, 30 s, still SDR (13-native-9e); page take (`--from-page`): HEVC HLG 28.4 s of 30 (13.7 s the night before, no crash this time); sdr take: h264 30 s. No take has an audio stream (13-native-9f).

Reading 2026-12-23 on the MacBook Pro at `fda70ed91` (plan log `docs/plan/log/2026-12/23-mbp-readings.md`), lock screen up for part 1, so a smoke test for anything paced by the screen: all three takes carry a stereo AAC track (the system tap works, so 13-native-9f looks fixed). The hdr take is H.264 bt709 (still SDR, 13-native-9e), 141 frames at 4.9 fps; the page take HEVC Main10 HLG 28.4 s, but the helper ended (11) after 149 frames; the sdr take H.264 28.4 s. Copy median about 0.3 ms, 0 dropped.

Reading 2026-12-23 night on the MacBook Pro at `3ca62bb` (plan log `docs/plan/log/2026-12/24-mbp-readings.md`), screen on and the app's window in front: hdr take 119.4 fps but H.264 bt709, hdr false (13-native-9e); 3582 appended, 1 dropped, copy median 0.25 ms (max 5.5), 35.6 Mbps, app CPU 0.22, AAC 48 kHz stereo peak -30.8 dB; watch: 119.4 fps, 21 hitches (42 a minute), worst 107 ms at 0:04.4. page take: HEVC Main10 HLG, but 59 frames at 1.65 fps and the helper ended (11) after 66. sdr take 118.9 fps, H.264 bt709, 3566 appended, copy median 0.27 ms. The takes' colour was not compared with a grab.

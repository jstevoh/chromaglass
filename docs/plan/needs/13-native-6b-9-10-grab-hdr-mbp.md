# 13-native-6b-9, 6b-10: the helper's HDR surfaces on the XDR, and a grab from it
Need: mac
Mac: mbp
Item: 13-native-6b-9, 13-native-6b-10
Run: rebuild dawn.node (`mac/dawn/build.sh`: `importIOSurface` takes a format now), `swift build` in mac/, then launch the debug app with `--dawn-plate <out.json> --from-page --seconds 20 --png <wall.png> --grab <grab.png>` on the XDR; again with `--sdr`; once on an external SDR display if one is plugged in
Waits: the report's `format` (rgba16float on the XDR, bgra8unorm with --sdr and on SDR), `headroom`, `extendedRange`, and its `grabs` (looks: non-zero and lit shares, colours, ms); the window seen drawing the page's look, highlights brighter than white on the XDR; then a Record take from the native app with the helper on
Added: 2026-12-19

Any build error in `CGMetalWall.mm` (`useExtendedRange:`), `DawnIOSurface.cpp` or
`DawnPlate.swift` is this PR's: none of the three builds in the cloud. The cloud check is
`npm run enginehelper -- --grab-only`.

Reading 2026-12-21 at `394b352` (screen locked, so a smoke test only; plan log `docs/plan/log/2026-12/21-mbp-readings.md`): XDR: 2 grabs, display-p3 rgba16float, lit 0.74; `--sdr`: srgb bgra8unorm, lit 0.43; 0 errors. Owed: headroom seen, an external SDR display, the Record take.

Reading 2026-12-22 at `4506f10` (screen on and display awake all night, checked before each run; plan log `docs/plan/log/2026-12/22-mbp-readings.md`): HDR: 2 grabs, display-p3, lit 0.996. `--sdr`: "helper ended (10) after 79 frames" and no grab (signal 10 is SIGBUS on macOS; the night before the same launch drew, srgb bgra8unorm). Highlights past white and the Record take need eyes at the Mac.

Reading 2026-12-23 on the MacBook Pro at `fda70ed91` (plan log `docs/plan/log/2026-12/23-mbp-readings.md`), lock screen up for part 1, so a smoke test for anything paced by the screen: HDR rgba16float P3, grab lit 0.83, then the helper ended (11) after 122 frames. `--sdr` bgra8unorm sRGB, two grabs lit 0.99, no crash.

Reading 2026-12-23 night on the MacBook Pro at `3ca62bb` (plan log `docs/plan/log/2026-12/24-mbp-readings.md`), screen on and the app's window in front: HDR on the XDR: rgba16float, headroom 16, extendedRange true, wall ExtendedDisplayP3; grabs lit 0.81 and 0.83 (display-p3, about 252 ms each). `--sdr`: bgra8unorm sRGB, a grab lit 0.96, then the helper ended (11) after 111 frames (13-native-9e). No external SDR display was plugged in; highlights past white still need eyes.

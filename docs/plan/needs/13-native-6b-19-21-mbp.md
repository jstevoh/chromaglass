# 13-native-6b-19, 6b-21: P3 and MetalFX on the Metal plate's HDR layer, on the XDR
Need: mac
Mac: mbp
Item: 13-native-6b-19, 13-native-6b-21
Run: `swift build` in mac/, then the debug app `--dawn-plate <p3.json> --from-page --seconds 20 --png <wall.png> --grab <grab.png>` on the XDR; then `--dawn-plate <off.json> --from-page --size 1024 --upscale 2 --seconds 30` and the same with `--metalfx` into `<on.json>`
Waits: the P3 report's `gamut` (p3), wall `colorSpace` (kCGColorSpaceExtendedDisplayP3), its grab's `space` (display-p3), the plate's reds and greens seen past sRGB's on the XDR; a known P3 patch grabbed and compared; a Record take and a page still on the P3 wall opened beside the wall (the take's source space extended Display P3, the still's PNG tagged P3) with no washed reds; the MetalFX pair's wall `gpuMsMeanMetalFX` (on, `presentedMetalFX` > 0, `scaler` metalfx, `refused` false) against `gpuMsMeanOther` (off), and missedPerMinute in both
Added: 2026-12-19

Any build error in `CGMetalWall.mm` (`useDisplayP3:`, the decode/encode pipelines, the
half-float scaler) or `DawnPlate.swift` (`--upscale`, `--metalfx`, `gamut`) or `SurfaceRecorder.swift` (`p3:`) is this PR's: none of
them builds in the cloud. The cloud check is `npm run enginehelper -- --grab-only`.

Reading 2026-12-21 at `394b352` (screen locked, so a smoke test only; plan log `docs/plan/log/2026-12/21-mbp-readings.md`): P3 grab ok (display-p3, rgba16float, lit 0.97), then the helper ended (11) after 147 frames (13-native-9e). GPU 4.83 ms MetalFX off, 8.85 ms on, 0 errors.

Reading 2026-12-22 at `4506f10` (screen on and display awake all night, checked before each run; plan log `docs/plan/log/2026-12/22-mbp-readings.md`): P3: the grab reads display-p3 rgba16float, lit 0.999, no helper crash this time. MetalFX at `--size 1024 --upscale 2`: 119.7 fps off and on at 120 Hz, GPU 2.26 ms off and 2.38 ms on. The P3 patch compare, the Record take and the still beside the wall still need eyes at the Mac.

Reading 2026-12-24 on the MacBook Pro at `fda70ed91` (screen on: lock flag absent, display on, checked before the run; plan log `docs/plan/log/2026-12/24-late-mbp-air-readings.md`): P3 grab painted, display-p3, rgba16float, lit 0.397, 131 colours at 1024 (the page plate drew 0.8 fps, refresh 1.3, 6b-22). MetalFX off: 119.7 fps at 120 Hz, bilinear, other scaler 0.049 ms, 0 dropped, 0 errors. MetalFX on: 119.5 fps, 4877 of 4877 wall presents through MetalFX at 0.291 ms, 0 dropped, 0 errors. All three ran past `--seconds` and were stopped by the watchdog at 80 to 90 s. The P3 patch compare and the take beside the wall are still owed.

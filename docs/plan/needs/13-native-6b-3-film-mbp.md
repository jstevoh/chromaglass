# 13-native-6b-3: a film reaches the Dawn plate as IOSurfaces, on Metal
Need: mac
Mac: mbp
Item: 13-native-6b-3
Run: `npm run helperfilm`; then `swift build` in mac/; then, under maclock, launch the debug app with `--dawn-plate <out.json> --from-page --film <test film> --grab <out.png> --seconds 60`, where the test film is a 10 s loop of one flat colour (e.g. `ffmpeg -f lavfi -i color=c=0x30c060:s=1280x720:r=60 -t 10 -c:v h264 -pix_fmt yuv420p green.mp4`)
Waits: helperfilm all ok on Metal; the Swift build clean; in out.json `film.helper.drawn` > 0 with `film.helper.lastError` empty and `refused` 0 (the pool's surfaces are found by id); `film.helper.skipped` over the 60 s (the dropped-frame count; frames named while the film was off are `skippedOff`, not drops) with `blitFailed` 0 and `film.helper.ageMean`/`ageMax` printed; `film.source.decoderDrops` printed; `film.helper.held` <= 12 (memory flat); the grab's centre patch within 24 levels of the film's colour (BT.709 limited range moves it a few levels; more than 24 is a fault)
Added: 2026-12-19

The cloud proved the path with stand-in surfaces the helper made itself: llvmpipe has no
IOSurfaces. On the Mac the helper imports the surfaces AVFoundation decodes into, so two things are
only proved there. First, whether the AVPlayerItemVideoOutput's pool honours `kIOSurfaceIsGlobal`
(deprecated, but the helper looks surfaces up by id from another process); if `refused` counts and
`lastError` says the lookup failed, the fix is to send the surface by mach port instead. Second, the
age and drops at 120 Hz on the XDR display. `FilmFrames.swift` and the `--film` edits to
`DawnPlate.swift` were written in the cloud and not built.

Reading 2026-12-21 at `394b352` (screen locked, so a smoke test only; plan log `docs/plan/log/2026-12/21-mbp-readings.md`): helperfilm 8 of 8 ok; the app with `--film` 302 frames, 0 errors. The report's film fields and the grab's centre patch were not read out; take them with the screen unlocked.

Reading 2026-12-22 at `4506f10` (screen on and display awake all night, checked before each run; plan log `docs/plan/log/2026-12/22-mbp-readings.md`): `npm run helperfilm` 7 ok, 1 FAIL: "25 of 30 drawn, 5 dropped (bar 0)" (8 of 8 the night before, with the screen locked).

Reading 2026-12-23 on the MacBook Pro at `fda70ed91` (plan log `docs/plan/log/2026-12/23-mbp-readings.md`), lock screen up for part 1, so a smoke test for anything paced by the screen: helperfilm 7 ok, 1 FAIL (device lost mid-film: 6 frames on the new device, patch (0.1, 25.8, 0.1) off green). The app: `film.helper` is `{}`, decoderDrops 3024, the grab's centre (174, 242, 110) against the film's (48, 192, 96), more than 24 levels off; 5.2 fps at a 7.6 Hz refresh (the lock).

Reading 2026-12-23 night on the MacBook Pro at `3ca62bb` (plan log `docs/plan/log/2026-12/24-mbp-readings.md`), screen on and the app's window in front: helperfilm 7 ok, 1 FAIL (device lost: 6 frames after, patch (0.1, 33, 0.1), 222 levels off green). The app: `film.helper` is `{}`, decoderDrops 3022, named 241, held 4; the grab's centre (107, 196, 124) against the film's (48, 192, 96), 59 levels off where the bar is 24; 4.48 fps at a 7.4 Hz refresh (13-native-6b-22).

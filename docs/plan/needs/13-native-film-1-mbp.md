# 13-native-film-1: a frame-stepped film from the native app on the MacBook Pro
Need: mac
Mac: mbp
Item: 13-native-film-1
Run: under maclock, `npm run nativefilm -- --seconds 10 --watch` (builds the page, the Dawn helper and a debug build of the app)
Waits: exit 0; the page's clock stepped (`steppedFilm.page`: steps true, told over 0, refused 0, behind at most the warm frames), and the frames a wall second printed (1f: before it, the wall's 8.4 Hz); the report's `steppedFilm` whole, kept 600, held 0; the take's appended 600, dropped 0, stepped true at the film's 60 fps; ffprobe 600 frames at 60/1, hevc, `arib-std-b67`, `bt2020`; `npm run watch` reads it with no frozen or doubled stretch
Added: 2026-12-23

`npm run helperstep` already holds the helper's side in the cloud (the engine stamps every frame
exactly 1/fps apart and steps exactly 60/fps a frame, begun before or during the show). What it
cannot see is the Swift side: the app holding the next frame until the encoder took the last,
`SurfaceRecorder`'s stepped timestamps, and the take's tags.

First run 12-23 (633b99b): kept 430 of 600, held 0, dropped 0, the take's tags right; cut short by
the old total-time stall cap with the page-mode wall at 8.4 Hz. The stall watch now waits on
progress, so the rerun takes about 3 minutes at that rate (13-native-film-1f).

Second run 12-23 (c094853): every wait above met (whole 600 of 600, held 0, dropped 0, the tags
right, 218 s at 7.93 Hz, watch clean) except the harness's own take line, which compared the flag
`stepped` to the rate; fixed after it. Owed: one run of `npm run nativefilm` on the fixed line, all ok.

13-native-film-1c, 1e, 1f (12-23): the page's show clock now steps with the film and frames are asked
as fast as the helper draws, so the same run also reads the page's lines and the film's speed; a
second run with `--film <movie>` reads 1e (the film's source stepped, named over 0). `npm run
macstep` holds the page's half in the cloud.

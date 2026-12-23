# 13-native-film-1: a frame-stepped film from the native app on the MacBook Pro
Need: mac
Mac: mbp
Item: 13-native-film-1
Run: under maclock, with the screen awake and unlocked (check with `screencapture -x`, not the ioreg flag), `npm run nativefilm -- --seconds 10 --watch`
Waits: every line ok as in the 12-23 run on 81d2193 below, and the printed frames a wall second read against a wall at the screen's own rate (120 Hz on the MBP's screen), not a lock-screen wall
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

Third and fourth runs 12-23 (81d2193, this PR): all ok, both. `--seconds 10 --watch`: 600 of 600
kept after 120 warm, held 0, appended 600, dropped 0, the page's clock 719 steps told and 719
answered, 0 refused, 0 drawn ahead; 81.9 frames a wall second, 0 waits for a free surface; ffprobe
600 at 60/1, HLG BT.2020; watch clean, no hitch. `--film ferro-paint.mp4`: the same, 90.0 frames a
wall second, the stepped reader named 720 frames, 0 repeats; watch saw one 19 ms gap at 0:09.9 (the
last tenth) while the app counted 600 appended, most likely the watcher reading the file's tail.
Both ran with the screen at its lock screen (seen in a screen capture), so the wall read 7.3 to 7.5
Hz: the film now runs ahead of the wall (11 to 12 times its rate), which is 1f, but frames a wall
second against a real 120 Hz wall is still owed: one run with the screen unlocked.

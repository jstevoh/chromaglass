# 13-native-6b-3b: the desk's film on the Metal plate, the steps by hand
Need: mac
Mac: mbp
Item: 13-native-6b-3b
Run: cd mac && swift build
Waits: steps 2 to 6 below, by a person at the Mac (the desk's file picker, the camera switch, a served film, the film against the preview)
Added: 2026-12-19

The cloud checks only read the Swift as text (`npm run enginewire`). There is no menu item for the
Metal plate yet (that is 6g); the only way in is the debug launch above. On the MacBook Pro:

1. Build the native app's debug binary from main and launch it as
   `ChromaGlassNative --dawn-plate /tmp/6b3b.json --from-page --seconds 120`, without `--film`.
2. In the show window, load a film from the desk with the file picker (the open panel; a dropped
   file is 6b-3f and counts as unfound). The desk has no pause, seek or rate for its film: let it
   play and loop at least twice. To try a pause and a seek, use Safari's Web Inspector on the
   window's film `<video>` (`v.pause()`, `v.currentTime = 20`, `v.play()`).
3. Read the report's `follow`: opened at least 1, unfound 0, source set, driftSeeks about one per
   seek made (a loop should add none); and the helper's film frames rising while it plays.
4. Switch the desk's film to the camera: the Metal plate should drop the film (no frozen frame left
   from the file). Switch back to the file: it should come back within a second.
5. Load a served film (an http(s) URL, e.g. one of the landing films). If unfound stays 0 but no
   frames draw, App Transport Security refused it: 13-native-6b-3h.
6. Film the plate against the desk's own preview for a before/after: the two should match in time
   within a quarter second.

Reading 2026-12-21 at `394b352` (screen locked, so a smoke test only; plan log `docs/plan/log/2026-12/21-mbp-readings.md`): 120 s, 661 frames, 0 dropped, 0 errors. Steps 2-6 (desk picker, camera switch, served film, film against the preview) are hands-on and still owed.

Reading 2026-12-22 at `4506f10` (screen on and display awake all night, checked before each run; plan log `docs/plan/log/2026-12/22-mbp-readings.md`): 120 s, 584 frames, 4.9 fps at 7.3 Hz (229 missed a minute), GPU 5.3 ms, 0 dropped, 0 errors. The Swift side ran clean; read the pace again once 13-native-6b-22 is found.

Reading 2026-12-23 on the MacBook Pro at `fda70ed91` (plan log `docs/plan/log/2026-12/23-mbp-readings.md`), lock screen up for part 1, so a smoke test for anything paced by the screen: 120 s, 647 frames, 5.4 fps at 7.8 Hz, 241 missed a minute, GPU 4.5 ms, 0 dropped, 0 errors.

Reading 2026-12-23 night on the MacBook Pro at `3ca62bb` (plan log `docs/plan/log/2026-12/24-mbp-readings.md`), screen on and the app's window in front: the Swift side ran 120 s with 0 errors (542 frames, 4.52 fps at a 6.9 Hz refresh, 222 missed a minute, GPU 4.4 ms, 0 dropped; the pace is 13-native-6b-22). Only steps 2 to 6 are left.

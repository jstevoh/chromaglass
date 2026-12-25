# 13-native-6b-14, 13-native-6: the Metal plate under the page canvas, read on the MacBook Pro
Need: mac
Mac: mbp
Item: 13-native-6b-14, 13-native-6
Run: `swift build` in mac/, then launch the debug app with `--dawn-plate <out.json> --from-page --under-page --seconds 20 --grab <grab.png>` (under maclock, the window in front: an occluded window stalls, a locked screen drops to about 11 Hz); while it plays, resize the window by hand and toggle a desk (Tab), letting a report land after each; then press on the plate at a canvas point and grab; then turn View → Plate Drawn by Metal on, quit and relaunch with no flags
Waits: the report's `layerFrame` equal to `canvasRect` (points) after the resize and after the desk toggle; `surfacePixels` equal to `drawablePixels` and to round(canvas × `scale`); `resizes` ≥ 1; the grab lit, the press stirring the plate where it landed; the web view's desks drawn over the plate with nothing of the page's own plate behind them; the relaunch with the switch on opening the plate under the page, the menu item checked
Added: 2026-12-19

Any build error in `PlateUnderPage.swift`, `PlatePlace.swift`, `DawnPlate.swift`,
`AppDelegate.swift` or `ShowWindow.swift` is this PR's: none builds in the cloud. The cloud
checks are `npm run enginehelper -- --size-only` (the helper's resize), `npm run macshell`
(the core's `place`) and `npm run enginewire` (the `rect` word).

Owed to this reading, not seen in the cloud: the helper importing the app's new IOSurfaces
(`importIOSurface` with new ids at the new size) after a resize. The cloud's
`enginehelper -- --size-only` resizes the helper's own textures only, so the import path at
a new size is read here first: after the window resize, the report's `resizes` ≥ 1 with no
`misfit` and the plate still moving.

Reading 2026-12-21 at `394b352` (screen locked, so a smoke test only; plan log `docs/plan/log/2026-12/21-mbp-readings.md`): the `--under-page` launch wrote no report and nothing on stdout or stderr (13-native-6b-14l); nothing read.

Reading 2026-12-22 at `4506f10` (screen on and display awake all night, checked before each run; plan log `docs/plan/log/2026-12/22-mbp-readings.md`): `--under-page` again wrote no report, now with the screen on, so 13-native-6b-14l is not the lock.

Reading 2026-12-24 on the MacBook Pro at `fda70ed91`, screen on (plan log `docs/plan/log/2026-12/24-late-mbp-air-readings.md`): `--under-page` still wrote no report; the app was still up at 80 s when the watchdog sent SIGTERM (13-native-6b-14l).

Reading 2026-12-24 on the MacBook Pro at `22bf706` (plan log `docs/plan/log/2026-12/24-page-plate-window-in-front.md`), 09:23 to 09:27 PT, under the job lock, the screen on: not answered, and now it says why. The run reached no plate: the helper's `open` faulted 1.9 s after launch ("importIOSurface: no IOSurface 280 (made without kIOSurfaceIsGlobal?)" at `openSurfaces` in `scripts/dawnplate-host.mjs`, surfaces 1326 x 684), the helper stayed alive, nothing fell back, and the stage stayed on the intro "Starting the graphics · 0 s" at 30 s. The app now writes `<out>-waiting.json` every `--seconds` while the engine has not begun (13-native-6b-14l), which is where this was read: `launch` stages page open 0.66 s, engine opened 0.66 s, fault 1.90 s, and the fault in `errors`. This reading waits on the helper opening at this width (13-native-6b-25 and its thread) and on a fault at open taking the plate back (13-native-6b-29); read `<out>-waiting.json` first on the next try.

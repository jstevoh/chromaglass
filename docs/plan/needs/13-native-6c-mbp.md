# 13-native-6c: the page doing none of a plate's work under Metal, read on the MacBook Pro
Need: mac
Mac: mbp
Item: 13-native-6c
Run: `swift build` in mac/, then launch the debug app with `--dawn-plate <out.json> --from-page --under-page --seconds 20 --grab <grab.png>` (under maclock, the window in front) with a film loaded on the plate and, in a second run, a video poured; read the WebContent process's CPU in Activity Monitor (or `top -pid`) over the twenty seconds, once on this build and once on the build before this PR
Waits: one plate in the window with nothing of the page's own behind the desks while the film plays; the web inspector's console carrying `[engine mac] the film's frames not made on the page` once and no `requestAdapter` call from the page (the door is there before the page's first script in WebKit as it is in the cloud's Chromium); the WebContent process's CPU with a film playing lower than on the build before this PR; the helper's frame pace in the report unchanged
Added: 2026-12-19

The cloud's check is `npm run metalpage`: the built page in Chromium with a stand-in door
asks for no GPU adapter, makes no bitmap (109 in three seconds before this item), posts no
`picture`, `pour` or `draw` and offers no frame ask, each against the same page without the
door. What it cannot see is WebKit: that the app's user script puts the door on the window
before `src/main.tsx` runs (so the early GPU ask is skipped there too), and what the saved
work is worth in the WebContent process on the MacBook Pro.

Not owed to this reading, and expected: the desk's film or a poured video does not show
on the Metal plate yet. Its frames no longer leave the page (they could not cross before
either); 13-native-6b-3 plays a file the harness is handed (`--film <path>`), and the
desk's own file reaching it is that lane's.

Reading 2026-12-21 at `394b352` (screen locked, so a smoke test only; plan log `docs/plan/log/2026-12/21-mbp-readings.md`): the `--under-page` launch wrote no report and nothing on stdout or stderr (13-native-6b-14l); nothing read.

Reading 2026-12-22 at `4506f10` (screen on and display awake all night, checked before each run; plan log `docs/plan/log/2026-12/22-mbp-readings.md`): no report (`--under-page`, 13-native-6b-14l); the WebContent process read 5.4–8.1% CPU over the run.

Reading 2026-12-23 on the MacBook Pro at `fda70ed91` (plan log `docs/plan/log/2026-12/23-mbp-readings.md`), lock screen up for part 1, so a smoke test for anything paced by the screen: `--under-page` wrote no report again (13-native-6b-14l).

Reading 2026-12-23 night on the MacBook Pro at `3ca62bb` (plan log `docs/plan/log/2026-12/24-mbp-readings.md`), screen on and the app's window in front: not answered: `--under-page` wrote no report again (13-native-6b-14l). WebContent CPU was 4.8 to 8.3% with the film, with no before-build beside it.

Reading 2026-12-24 on the MacBook Pro at `22bf706` (plan log `docs/plan/log/2026-12/24-page-plate-window-in-front.md`), 09:23 to 09:27 PT, under the job lock, the screen on: not answered, and now it says why. The run reached no plate: the helper's `open` faulted 1.9 s after launch ("importIOSurface: no IOSurface 280 (made without kIOSurfaceIsGlobal?)" at `openSurfaces` in `scripts/dawnplate-host.mjs`, surfaces 1326 x 684), the helper stayed alive, nothing fell back, and the stage stayed on the intro "Starting the graphics · 0 s" at 30 s. The app now writes `<out>-waiting.json` every `--seconds` while the engine has not begun (13-native-6b-14l), which is where this was read: `launch` stages page open 0.66 s, engine opened 0.66 s, fault 1.90 s, and the fault in `errors`. This reading waits on the helper opening at this width (13-native-6b-25 and its thread) and on a fault at open taking the plate back (13-native-6b-29); read `<out>-waiting.json` first on the next try.

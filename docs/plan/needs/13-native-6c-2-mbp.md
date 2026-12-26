# 13-native-6c-2: the Design desk's Preview on a second helper plate, read on the MacBook Pro
Need: mac
Mac: mbp
Item: 13-native-6c-2
Run: `swift build` in mac/, then launch the debug app with `--dawn-plate <out.json> --from-page --under-page --seconds 10` (under maclock, the window in front; in page mode each report is written again every ten seconds), open a projector window so a wall is up, go to the Design desk and press Preview, wait ten seconds, press Live, wait five, press Preview again, touch the Preview's plate on the touch screen, and take a screenshot in each state; copy `<out>.json` and `<out>-draft.json` in each state too
Waits: the build compiles the new Swift (the PR's native job should have said so first); in Preview one plate in the desk's box, drawn by Metal, moving, with the draft's settings, its edges on the box's edges and the wall's plate not showing around or behind it; `<out>-draft.json` there with `"draft": true`, frames drawn and a pace near the wall's; the wall's report still drawing through the Preview (the audience's plate plays on); no `requestAdapter` call from the page in the web inspector's console; back in Live the Preview's layer gone and the wall's plate showing as before; the second Preview comes up moving within a second, with no frame of the first one's picture first; a finger on the Preview's plate stirs the Preview and not the wall, and a finger on the wall in Live stirs the wall; the corners of the Preview's box (rounded on the desk) show the desk's colour past the round line and no square corner of the plate
Added: 2026-12-19

The cloud's checks are `npm run metalpage` (the built page in Chromium with both of the
app's doors stood in for: the Preview's plate goes to its own door as the draft, posts its
canvas's box, asks for no GPU adapter through two Previews, closes on leaving and opens
again, the wall's plate staying open at its own) and `npm run enginewire` (engine.js with
and without the app's word, and the Swift's seams read, not built). What neither can see is
the app: that the second helper starts, that its layer lies in the box under WebKit's
see-through page, and that it comes back at a second Preview.

Answered from the code on 2026-12-25 (plan log `25-preview-put-away-and-corners.md`), so a
glance to confirm and no longer a question. The corners (13-native-6c-7): the page covers them,
measured in Chromium on the app's own clear style; the app's WebKit is what is left to see. The
put-away Preview (13-native-6c-10): every ask for a frame stands behind a word that the page's
close takes down, so the draft's helper should sit idle in Live: its CPU near 0 in Activity
Monitor, and the frame count in `<out>-draft.json` the same in two copies ten seconds apart. If
it rises, that is a bug.
And the other way round: with the Preview up, the wall's layer lies wholly under a black
sheet. Its display link should keep asking (the frame count in `<out>.json` still rising
between two copies ten seconds apart); say if it stops, since the wall's plate must be
moving when the sheet comes off.

If it can be done safely: end the Preview's helper by its process id while the Preview is
up (`kill <pid>` of the second `node` helper only). The app and the wall's plate should
play on, the sheet over the wall's plate should come off, and `<out>-draft.json` should
name the end in its errors.

Expected and not owed to this reading: a film, a poured still or the mark does not show in
the Preview's plate (13-native-6c-4, as on the wall), and a Preview's helper that ends is
not made again until the next launch (13-native-6c-8).

Reading 2026-12-21 at `394b352` (screen locked, so a smoke test only; plan log `docs/plan/log/2026-12/21-mbp-readings.md`): the `--under-page` launch wrote no report and nothing on stdout or stderr (13-native-6b-14l); nothing read.

Reading 2026-12-22 at `4506f10` (screen on and display awake all night, checked before each run; plan log `docs/plan/log/2026-12/22-mbp-readings.md`): `--under-page` again wrote no report, with the screen on (13-native-6b-14l).

Reading 2026-12-23 on the MacBook Pro at `fda70ed91` (plan log `docs/plan/log/2026-12/23-mbp-readings.md`), lock screen up for part 1, so a smoke test for anything paced by the screen: `--under-page` wrote no report again (13-native-6b-14l). WebContent CPU 5.0 to 7.0% with a film playing.

Reading 2026-12-23 night on the MacBook Pro at `3ca62bb` (plan log `docs/plan/log/2026-12/24-mbp-readings.md`), screen on and the app's window in front: not answered: `--under-page` wrote no report again (13-native-6b-14l).

Reading 2026-12-24 on the MacBook Pro at `22bf706` (plan log `docs/plan/log/2026-12/24-page-plate-window-in-front.md`), 09:23 to 09:27 PT, under the job lock, the screen on: not answered, and now it says why. The run reached no plate: the helper's `open` faulted 1.9 s after launch ("importIOSurface: no IOSurface 280 (made without kIOSurfaceIsGlobal?)" at `openSurfaces` in `scripts/dawnplate-host.mjs`, surfaces 1326 x 684), the helper stayed alive, nothing fell back, and the stage stayed on the intro "Starting the graphics · 0 s" at 30 s. The app now writes `<out>-waiting.json` every `--seconds` while the engine has not begun (13-native-6b-14l), which is where this was read: `launch` stages page open 0.66 s, engine opened 0.66 s, fault 1.90 s, and the fault in `errors`. This reading waits on the helper opening at this width (13-native-6b-25 and its thread) and on a fault at open taking the plate back (13-native-6b-29); read `<out>-waiting.json` first on the next try.

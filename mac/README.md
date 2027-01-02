# ChromaGlass for the Mac, native

The show in a Swift app, in place of Electron (PLAN.md §13, **13-native**; asked by the
owner on 2026-11-28). It is being built beside the Electron app in `desktop/`, which
keeps shipping until this one does everything it does. It runs from the repository
(a debug build) and, from 13-native-4, ships as a second download, **ChromaGlass Native**
("Updates and the packed app" below).

## Why

The Electron app carries a whole browser and a Node process that the show server, the
menus and the windows all share, so a fault in any of them is Electron's own error
dialog over the show. A native app is small, opens at once, has real macOS menus and
display handling, reaches CoreAudio and CoreMIDI directly, and can keep its parts in
separate processes so one failing is a line in a log, not a dialog. The second stage,
drawing the plate on a Metal surface the app owns, is what gives one GPU device for
every window, frames shared with projectors, Syphon and NDI without copies, pacing from
the display's own clock at 120 Hz, and HDR out.

## What is here (13-native-1, 13-native-1b, 13-native-2a, 13-native-2b, 13-native-3, 13-native-5)

| Part | File | What it does |
|---|---|---|
| The core | `Sources/ChromaGlassShellCore/` | Everything that is not a window. Foundation only, so it builds on Linux, where its check runs |
| The show server as a helper | `ShowServer.swift`, `Resources/serve.mjs` | Runs `server/remote-server.js`, unchanged, as a child process. Picks the port (3000 or the next free of twenty), brings the helper back on the same port when it dies, and the helper stops when the app does, however the app goes |
| The kept key | `ShowStore.swift` | `show.json`, the Electron app's file and shape, so the day this app takes over that one's identity a linked phone stays linked |
| How often the app has started | `StartCount.swift` | `starts` in this launch's own `show.json`, handed to the page as the bridge's `startsBefore`, so the how-to-press hints stop after a person's first three starts even when the web view's storage is empty (src/lib/startHints.ts). A check's or measuring launch (`--check-eval`, `--dawn-plate`) is told 1000 and writes nothing. `cgshell-probe starts` drives it for `npm run macshell -- --core` (`scripts/macshell-starts.mjs`) |
| Where the projector choice is kept | `ProjectorChoice.swift` | PLAN 13-native-6g-3: View → Projector Drawn by Metal (`MetalProjectorChoice`, the app's) is kept under `projectorByMetal` (`{"word": Bool}`) in this launch's own `show.json`, off by default (`onByDefault`), not in the defaults every copy shares; `forced(environment:)` reads `CG_METAL_PROJECTOR` (`1` or `0`, one run, never written); `chosen(forced:)` is what this launch draws; `adopt(old:)` carries the old defaults key (`oldKey`) once when no word is kept, and the app does that only on its own folder (no `CHROMAGLASS_USER_DATA`), then takes the key out. `cgshell-probe projectorchoice` drives it for `npm run macshell -- --core` (`scripts/macshell-projector.mjs`) |
| Which plate a launch plays | `PlateChoice.swift` | PLAN 13-native-6g: the Metal helper's plate unless told otherwise (`onByDefault`). The performer's word (View → Plate Drawn by Metal) and a refusal are kept under `plateByMetal` in this launch's own `show.json`, so a copy pointed at its own folder cannot touch the performer's (13-native-6b-14g); a refusal names the build that failed (`build(version:number:stamp:)`) and holds for that build only; `forced(environment:)` reads `CG_METAL_PLATE`; `plays(forced:check:)` is what this launch does, `next` what the menu item ticks. `cgshell-probe platechoice` drives it for `npm run macshell -- --core` (`scripts/macshell-plate.mjs`) |
| The pixels a plate is drawn at under a stage | `PlateStage.swift` | PLAN 13-native-1h-2: while a projector wall is fed by the plate, the plate is drawn at the wall's size, not at its box's. `PlateStage.word` reads a line the page sends its engine and says whether it is the engine's stage command (set, with a size, or lifted) or anything else; `pixels` is the size the surfaces are made at (the stage's when one is set, held to a longest side of 8192; the stage's shape inside the box for the Preview plate, never enlarged; the box's own with none); `wall` is the stage a wall of some points and scale names. The app's half is in `ChromaGlassNative/DawnPlate.swift` (`staged`), `DawnPlateSurfaces.swift` (`fitToPlace`: one resize naming `pixels` beside the box) and `MetalProjector.swift` (`stage`). `cgshell-probe platestage word\|pixels\|wall` drives it for the check (`stageCore` in `scripts/macshell-platewall.mjs`) |
| The surfaces' size while the plate is drawn below the wall's | `PlateRung.swift` | PLAN 13-native-1h-2d: when the engine's governor lowers the plate under a projector wall, the surfaces take the lowered size, so the wall's MetalFX scaler does the enlarging and not the plate's last (bilinear) pass. `stage` is the stage the plate is drawn for, `drew` counts a smaller canvas (120 frames in a row and it returns true, once a rung), `outgrew` says a canvas has climbed past its surfaces (true at once), `opened` forgets the rung, and `size` is the held rung's pixels or nil for the whole stage. Asked from `ChromaGlassNative/DawnPlateRung.swift`; never for the Preview plate or with no wall. `cgshell-probe platerung` drives it for the check (`rungCore` in `scripts/macshell-platerung.mjs`) |
| The plate helper's output, cut into lines | `LineReader.swift` | PLAN 13-native-11: the helper answers in lines of JSON and the pipe hands them over in pieces of at most 64 KB. `LineReader.take` gives the lines a piece finishes and keeps the rest, looking for the newline only in what just came, so a long line costs its length. The loop it replaced (in `DawnPlatePlumbing.heard`) looked through all it held again for each piece: a 100 MB line held up every frame's answer behind it and the plate stood still. `cgshell-probe lines` drives it beside that old loop for `npm run macshell -- --core` (`scripts/macshell-lines.mjs`) |
| Which screen's refresh asks for a plate's frames | `PlateClock.swift` | PLAN 13-native-1h-2h: the helper draws one frame for each ask and the app asks once on every refresh of a screen, so which screen decides how often the engine draws and what rate its governor believes it must keep. With no wall fed the plate's own layer's refresh asks (the laptop's, 120 Hz on the show Mac); while a wall is fed by the plate the wall's refresh asks and the plate's own is silent (`asks(.fed)` true, `asks(.own)` false), because the first reading at 3840 x 2160 asked 120 frames a second of a 7.7 ms frame for a wall that shows 60 and the governor gave up pixels and grid to keep a rate nobody was shown. A fed wall whose link has said nothing for `silence` (0.25 s: a projector asleep, unplugged, its window not yet on a screen) hands the asking back to the plate's own refresh until it is heard again, so the laptop's plate never stops on a dead wall. The app's half: `PlateFeed.clock` in `MetalProjector.swift` gives or takes back the wall's `onRefresh`, and `DawnPlate.feedWall` and `tick(target:stamped:from:)` ask the rule; not under `--clock view`. `cgshell-probe plateclock` runs a made list of refreshes through it for the check (`clockCore` in `scripts/macshell-platewall.mjs`). `rate(own:fed:at:)` is the frames a second asked for at that moment, by the same test of silence: a take is stamped with it (13-native-1h-2j), where it used to say the laptop's 120 under a 60 Hz projector |
| What a check may believe of the plate | `PlateSeen.swift` | PLAN 13-native-1h-13: a capture of the laptop's screen read black on a plate the owner saw lit, so the plate says for itself what it shows. `PlateSeen.lit` reads the surface on screen (8-bit or half-float, 48 by 48 samples) and gives its mean, its peak and the share of samples over the bar (0.04 of white); `coverScript` is the text the app runs in its page to say what the page paints over the plate's box (the opening splash, a black body), by name. The app's half is in `ChromaGlassNative`: `DawnPlate.report()` writes both into the plate's report (`chromaglass-plate.json` in the temporary folder, every twenty seconds, in a packed app too) as `lit` and `cover`, beside whose report it is (`pid`), whether the helper has ended (`helperEnded`) and how long ago the last frame was drawn (`frameAge`), and `npm run plateseen` reads that file and says one word (lit, dark, covered, stale, another launch, helper ended, stalled, no box, no frame and the rest), lit only when every one of those holds. Not read: clipping by a parent's overflow, several faint layers summed, and another canvas over the box (named `unread`). |
| What a helper's plate did since it was last asked | `PlateMinute.swift`, the app's `PlateMinuteReport.swift` | PLAN 54r-1n-s2: under the helper the page draws nothing (its own frame count stays at 0), so the soak could not tell a show's real plate drawing from one that had stopped. `PlateMinute` counts the frames the app took from the helper, how many of them it handed to a projector wall, the seconds counted and the longest gap between two frames, where the time since the last frame counts as a gap too, so a helper that stopped reads a gap that grows instead of a quiet zero (`began`, `took`, `read(at:reset:)`). The app keeps one behind a lock (`PlateMinuteMeter.shared`: frames arrive on the plate's queue, the question on the main thread), fed by two lines in `DawnPlate.swift` (`begin` and `tookFrame`, never a draft plate), and the show's window answers the bridge message `plate-minute` (`{ reset }`) with `{ plate: { frames, fed, seconds, gap, presented, vsyncs, repeats }, helper: { pid, footprintMB } }`: the laptop wall's counts are the differences since the last asking, the footprint is the helper process's `phys_footprint` (what Activity Monitor calls Memory), left out when macOS refuses it. `{ error }` when no helper plate has begun. `npm run nativesoak -- --metal` asks it once a minute. `cgshell-probe plateminute` and `scripts/macshell-plateminute.mjs` hold the counting to known answers and pin the app's wiring by its text |
| The surfaces a helper is told of | `PlateSurfaces.swift` | PLAN 13-native-6b-27: a set of surfaces named in an `open` stays held (`NamedSets`) until the helper answers that open with `ready`, or ends. A global surface is gone with its last holder, and a helper slow to start then asked for one that was no longer there, so the plate under the page never opened. The app's half is in `ChromaGlassNative/DawnPlate.swift`: no new set and no resize before `ready`, then one resize to the latest box, and that `ready` is the newest open's (13-native-6b-27d): `NamedSets.noneOwed` says whether an open is still owed an answer, one sent or one kept back for its canvas's box, so an older open's `ready` leaves the wait on; a `close` marks the opens named before it (`NamedSets.closed`), whose `ready`s `answered` then calls unwanted, and an unwanted or older `ready` is neither acted on nor told to the page (13-native-6b-27f, 27g); and each surface's row is the size the system gives its width (13-native-6b-25), never width times the bytes of a pixel. `cgshell-probe platesurfaces` drives the hold for the check (`surfacesCore` in `scripts/macshell-plate.mjs`) |
| When a new size may be asked of the helper | `ResizeTurn.swift` | PLAN 13-native-6b-27c: while a window's corner is dragged the canvas's box changes on nearly every refresh, and each box that does not fit used to make a set of surfaces and send a resize, freeing the set the helper had not yet read of. `ResizeTurn` allows one resize at a time and a rest of 0.1 s after each answer, in which frames are drawn; the newest box is kept and asked for when the rest is over, so the plate always ends at the size the window ended at. The app's half is in `ChromaGlassNative/DawnPlate.swift` |
| When the projector's wall asks the page for a frame | `PageAsk.swift`, and `PageAsker.swift` in the app | PLAN 54n-11g: a page whose window is in the Dock has no animation frames, so its plate stopped and the Metal wall stood on its last picture (38 new frames a second, then 0.0 for the thirty seconds read). After a tenth of a second with no frame the wall asks on its own screen's refresh, two frames in hand at most, and stops once the page draws by itself. A wall fed by the helper never asks. `cgshell-probe pageask` plays it; the app is read by `npm run macshell -- --windowed` |
| When a plate is given up | `PlateWatch.swift`, `PlateFallback.swift` | PLAN 13-native-6b-29b, 29h, 27h: an `open` or a `resize` with no answer for `PlateWatch.limit` (30 s, counted from the newest answer, so a slow helper that keeps answering is never late) means the helper is stuck, and `DawnPlateWatch.swift` ends it with a kill from a queue of its own. A resize that failed is asked again on a new set of surfaces after 0.25, 1 and 3 s (`PlateResizes`) and given up at the fourth failure. Every way ends in `onEnded` once, with a status no process ends with (`openFailedStatus` -29, `resizeFailedStatus` -30, `silentStatus` -31), and `PlateFallback.note(_:status:)` says which it was. `npm run macshell -- --core` holds the rules (`scripts/macshell-platewatch.mjs`, probe mode `platewatch`); the limit against a real open is docs/plan/needs/13-native-6b-29b-mbp.md |
| The hand-over | `Handover.swift` | PLAN 54n-2c: at the first launch, the Electron app's folder (`~/Library/Application Support/ChromaGlass`, or `CHROMAGLASS_HANDOVER_FROM`; none with `CHROMAGLASS_USER_DATA` set) is carried into this app's: `show.json`, `license.json`, `tvs.json`, `assistant/`, `tls/` and the page's `handover-kit.json`, only what is absent here, once (`handover.json` marks it); `live-keys.json` stays (Electron's safeStorage). The page takes the kit once through the bridge's `handoverKit` (`takeKit`). `cgshell-probe handover carry|take|from` drives it for `npm run macshell -- --core` |
| The bridge | `Bridge.swift`, `Resources/bridge.js` | `window.__CHROMAGLASS_NATIVE__`, the same object `desktop/preload.cjs` makes, over WKWebView's message handler |
| The licence door | `LicenceDoor.swift` | Whether this launch asks for a Home or Pro key, and what of its environment may reach the show server. A packed app asks always and takes no signing key, no sign-in emulator and no other server, site or Node, and no NDI library path (`CHROMAGLASS_LIBNDI`, PLAN 13-native-4d-3) from its environment |
| The Show menu | `ShowMenu.swift` | The menu as data: the Electron app's items and titles, grey and unticked below Pro; the words of Show Server Details; the OSC choice kept in `show.json` |
| MIDI | `Midi.swift`, `Resources/midi.js` | CoreMIDI's packets to the bytes the page speaks and back, and `navigator.requestMIDIAccess` for a web engine that has none |
| The system's sound | `Pcm.swift` | The tap's samples folded to a left and a right (13-native-3b: even channels left, odd right, one channel to both) and packed for the page, so a take made with the system's sound plays in stereo as the Electron app's does. Since 54i-13a each packet carries `host` (ns, when the tap heard its first frame, counted back from the newest callback's host time) and `hostToWallMs` (the wall clock less the host clock, refit by `SystemSound` each minute); `cgshell-probe pcm --host <ns> --split <frames> --wall <ms>` drives it for `npm run macshell` |
| NDI Out (Pro) | `NdiOut.swift`, `ChromaGlassNative/NdiHost.swift`, `cgshell-probe/NdiProbe.swift` | PLAN 13.3-7: the Electron app's NDI Out (`desktop/ndi.js`, `ndiSender.js`, `libndi.js`) for this app. `NdiLibrary.places` looks for libndi where `libndiCandidates` does (`CHROMAGLASS_LIBNDI`, the app's `Resources/ndi`, `NDI_RUNTIME_DIR_V6`, NDI Tools' `/usr/local/lib`); with `packed: true` (`NdiHost(packed:)`, from `Launch.packed`) it reads the environment through the licence door, so a packed app never looks where `CHROMAGLASS_LIBNDI` points; `NdiOut` loads it at the first tick, sends each frame the page hands over (`NdiFrame`: a 28-byte `CGN1` header and the pixels; 29.97 sent as 30000/1001), counts what it dropped, and says what it is doing in the Show menu's grey line under the item, word for word Electron's `ndiStatusLine()`. The page's side is the bridge's `ndi` (`set`, `state`, `onState`): a MessageChannel port as Electron's preload hands over, its frames POSTed to `cgframe://frame/ndi`, one in flight. Pro only; a licence that drops below Pro turns it off. The About panel carries NDI's link and trademark line. `cgshell-probe ndi <libndi>` drives it against `scripts/ndistub/`, `ndiframe <file>` reads the bridge's bytes back, for `scripts/macshell-ndi.mjs` |
| The screens | `Screens.swift`, `Resources/screens.js` | The Mac's displays in the Window Management API's shape and coordinates, and `window.getScreenDetails` for a web engine that has none; where a window the page opens lands, and where a projector goes when the screens change |
| A projector nobody has met | `WallScreens.swift`, `ChromaGlassNative/ProjectorMenu.swift` | PLAN 13-native-1i: the Projector menu as data. `WallScreens.Attached` is a display as CoreGraphics lists it (a mirrored one too, which AppKit does not show), `menu(_:)` the items for a set of them (put the show on the projector, stop mirroring, swap the desks and the show, which of two outside screens is the wall, the modes worth offering and the way back; with the desks on the projector it opens on that and the swap, 13-native-1j), `notice(_:said:)` the one thing worth saying unasked, `Pick` the picked screen kept as `wallScreen` (`{"key": <the display's UUID>}`) in this launch's `show.json` and handed to `Screens` as `pick`. The app's half reads the displays and carries an item out; a new mode goes back by itself in 15 seconds unless somebody says the projector shows a picture, and every change of the displays ends at log out. `cgshell-probe wall` and `wallpick` drive the core for `scripts/macshell-wall.mjs` |
| Who may draw on the wall | `WallPermit.swift` | PLAN 13-native-1i: a launch made by a check, a film or a soak keeps off every outside screen, so a test never lands on a projector somebody is watching. `allowed(environment:arguments:)` reads `CHROMAGLASS_WALL` (`1` may, `0` may not) and, unsaid, refuses a launch with `--check-eval` or `--dawn-plate`; `mark(_:allowed:)` sets `off` on the outside `Screens.Display`s, which no page is told of and no window goes to. They stay in the list because the main display's height turns every coordinate over. A Mac with no built-in panel marks nothing. A mirrored projector cannot be kept off, since it repeats the laptop's own screen: `copied(_:allowed:)` is the line such a launch writes in its log (13-native-1k). `cgshell-probe wallpermit` and `wallcopy` drive it |
| Show mode | `ShowMode.swift`, `ChromaGlassNative/ShowModeHost.swift`, `MacSettings.swift`, `QuietShortcut.swift`, `ShowModeTrial.swift` | PLAN 13-native-1v: the Mac's own settings turned to a show's and owed back. `ShowMode.Keeper` writes each value to `showmode.json` before it is changed and puts back only what it changed: at the switch, by the watcher (this same program started as `--put-back <pid> <folder>`, which waits for the app to be gone however it went), or at the next launch. `ShowMode.lines` is what the menu says of it, `ShowModeSettings` the five things asked of macOS: `MacSettings` on a real Mac, `PretendSettings` (a file) in a check, so no check changes the Mac it runs on. Do Not Disturb goes through a shortcut the person adds once (`QuietShortcut`). `cgshell-probe showmode…` drives the core for `scripts/macshell-showmode.mjs`; `--showmode` tries the real settings |
| Saved files | `SavedFiles.swift` | The name and folder a file the page hands over is saved under |
| The live stream | `LiveWire.swift`, `LiveHelper.swift`, `LiveKeys.swift`, `Resources/live.mjs` | The Electron app's RTMP client (`desktop/liveSession.js`, unchanged) run in a Node helper of its own; the page's packets checked and written down its pipe; the stream keys in the login Keychain. "The live stream" below |
| The touch screen's region | `FingerRegion.swift` | Where the page's plates are (bridge `fingers.region`), which screen touches land on them, and the batch of fingers the page hears on `fingers`. `cgshell-probe fingers` drives it for the check |
| The pointer's press on the plate | `MousePress.swift`, `ChromaGlassNative/Fingers.swift` | PLAN 13-native-6b-4b: which of AppKit's mouse events (the trackpad's finger, a mouse, a pen) are the plate's, sent straight to the helper's finger lane under the page's id for the mouse while WebKit still gives the page the same event. `cgshell-probe mousepress` drives it for the check |
| The host log | `HostLog.swift`, `ChromaGlassNative/AppLog.swift` | PLAN 54n item 6 (39e and 13-exit for this app): `~/Library/Logs/ChromaGlass Native/host.log` (or `$CHROMAGLASS_LOG_DIR/host.log`), one line per event, rolled to `host.log.1` past 1 MB. The app writes its start (version, macOS, pid), why it quit (Quit, an update's relaunch, a log-out, SIGTERM), a crash's signal or uncaught exception, and the show and live helpers' last stderr lines and why they stopped (the show key written `[show key]`). The bridge's `hostLog` answers its last 40 lines with the home folder written `~` (`forNote`), and the feedback note carries them only with its logs tick (`src/lib/feedback.ts`); Electron's preload answers null. `cgshell-probe hostlog` and `serve --log` drive it for `npm run macshell -- --core` |
| The probe | `Sources/cgshell-probe/` | The core driven from a terminal, for the check |
| The Metal wall | `Sources/CGMetalWall/` | Symbolic links to `native/metal`'s `CGMetalWall.mm` and `.h`, the one library the Electron app's binding wraps too (SwiftPM takes no source from outside the package). The app's alone, a Mac's alone; `npm run macshell -- --core` fails if either stops being a link |
| The plate drawn by Dawn | `DawnPlate.swift`, `DawnPlatePlumbing.swift` (its takes, its pipe to the helper, the stepped film's watch, the frame clock's reading and the window's view, an extension of the same class; PLAN 13-native-6b-22c), `DawnPlateOptions.swift` (what a run is asked for, `Options`, and the launch's words read into it) and `DawnPlateSurfaces.swift` (its surfaces made and fitted to the page's box, the stage and the screen's scale, and the layer put under the page), both PLAN 13-native-6b-22d, `DawnPlateRung.swift` (its surfaces at a lowered rung's size under a wall, and a take's size through it; 13-native-1h-2d), `DawnPlateWatch.swift` (where a plate is given up: its helper's word, no surfaces, no answer, a size it cannot take), `DawnPlatePacked.swift`, `PlateSurfacePorts.swift`, `Sources/CGSurfacePorts/`, `FilmFrames.swift`, `FilmStep.swift`, `dawn/`, `scripts/dawnplate-surfaces.mjs`, `scripts/dawnplate-host.mjs`, `scripts/dawnplate-pack.mjs` | PLAN 13-native-6a, a debug build's `--dawn-plate` only: the engine's WGSL on Dawn in a Node helper (a dawn.node built by `dawn/build.sh` with one function added, `importIOSurface`, since the published one exports no Dawn symbol), drawing into three IOSurfaces this app made and shown on its own CAMetalLayer by the Metal wall with no copy. The app asks on the wall's own display link (`onRefresh`, 13-native-7) and stamps each ask with the refresh it is for, so the engine's frame clock reads the screen's refresh as a page's requestAnimationFrame would (`scripts/dawnplate-clock.mjs`; `--clock view` is the old CADisplayLink on the main thread, a control). The app asks for a frame only into a surface the wall is done with, and the helper answers only once the GPU finished it. `npm run dawnplate -- --app --web --webview` measures it against Chromium and the web view. Since 13-native-6b-1 the helper also reads the engine's messages (`src/engine/messages.ts`: `hello`, `open`, `settings`, `desk`, `clock`, `close`) on the same pipe, a line with a `type`, beside this frame lane; the app opens it with the frame lane's own `open`, except with `--from-page` (13-native-6b-7): then the page plays its worker plate through `Resources/engine.js`'s door, the app opens the engine lane with the page's own settings on its surfaces and passes every line both ways (`ShowWindow` `engine`, `DawnPlate` `fromPage`), and the helper's window shows what the page plays. Since 13-native-6b-9 the surfaces are half-float and the wall's layer extended-range on a display with headroom (`--sdr` keeps 8-bit), the page's `open` naming the format; since 13-native-6b-10 a frame-lane `{"grab":…}` (`--grab <png>`) reads the engine's own frame the way Record and the snapshot do, through a copy texture (an imported IOSurface has no `COPY_SRC`), and `importIOSurface` takes the surfaces' format as a fifth argument (rebuild with `dawn/build.sh`); since 13-native-9 and 6b-20 (`SurfaceRecorder.swift`) a take is the helper's own surfaces encoded by VideoToolbox through AVAssetWriter (HEVC Main10 HLG when the surfaces are half-float, H.264 otherwise), the system's sound muxed from `SystemSound`'s `onSamples`, a surface held out of the rotation while it is copied, nothing read back through the page; `--record <take.mp4> [--record-seconds 30]` records a measuring run and writes its load under `takes`, and the page door's `record` (`on`) and `still` lines start or stop a take and save a still from the helper's grab into the saved-files folder (since 13-native-9b the page's own Record and Save a still send them whenever the wall plays on this door, `src/app/useMacTake.ts`, and `"sound":false`, the page's Sound in the video off, makes a take with no sound track; the answers `recording`, `recorded` with the take's stats and `still` come back on the same door); since 13-native-6b-3 `--film <path>` (with `--from-page`) plays a film through `FilmFrames.swift`, AVFoundation decoding into global IOSurfaces whose numbers go to the helper as the engine's film pictures, imported on its device with no copy (`scripts/dawnplate-film.mjs`; `npm run helperfilm` is its cloud check). Since 13-native-6b-14 `--under-page` (with `--from-page`) puts that layer under the page instead of in a window of its own: `PlateUnderPage.swift` lays a black view with the layer under a transparent WKWebView, sized to the canvas's box the page sends (`rect`, parsed by the core's `PlatePlace.swift`, which `cgshell-probe underpage` drives), and the helper's surfaces follow it through `{"resize":…}`. View → Plate Drawn by Metal (`PlateByMetalChoice`, read once at launch) starts the app that way, and since 13-native-6g a launch plays it unless told otherwise: the rule is the core's `PlateChoice.swift` (on by default; the performer's word and a refusal kept in this launch's own `show.json`; `CG_METAL_PLATE=1` or `0` for one run, never written; a check launch, `--check-eval` or `--dawn-plate`, plays the page's plate unless forced). Since 13-native-6b-14d a signed app carries the helper: `scripts/macpack.mjs` packs it into `Resources/dawnplate/` (the host, the modules it imports, the engine bundle `plate.mjs` and a dawn.node thinned to arm64 and built for this app's lowest macOS, signed by the app's team), `DawnPlatePacked.swift` (`PackedPlateHelper`) finds it and runs it under the packed Node with its own environment, and the menu item shows only in an app that carries it. An app whose helper will not open or ends with an error is refused for that build (`PlateByMetalChoice.refuse`): the page draws its plate as before at this launch (or at the next, if the helper ended mid-set), and the build after it tries the helper again; since 13-native-6b-14e a wall helper that ends with an error mid-set hands the plate back to the page in the same launch (`ShowWindow.takePlateBack`: the engine's door scripts out, a reload, a short note on the page), a Preview helper that ends says so on the page and is made again at the next `open` (13-native-6c-8), and a move to a screen of another backing scale sends the helper the new `dpr` with the new surfaces (13-native-6b-14b); the rules are the core's `PlateFallback.swift`, which `cgshell-probe platefallback` drives for `npm run macshell -- --core`; `dawn/build.sh` builds for macOS 26 (`MACOSX_DEPLOYMENT_TARGET`), and a pack without a fitting dawn.node warns and ships without the item. Since 13-native-6c-2 the Design desk's Preview (the draft plate, with a wall up) is a second `DawnPlate` under the page: `engine.js` makes a second door, `window.__cgMacEngineDraft`, only when the app leaves its word first (`PlateUnderPage.draftDoorScript`, under the page only), the page's `engineDraft` lines start a second helper at the first of them (`AppDelegate.draft(of:show:)`, the wall's options through `Options.forDraft`, its numbers in `<name>-draft.json`), and its layer lies over the wall's and under the page in the Preview's box (`PlateUnderPage(over:layer:)`), given no size when the Preview's engine is closed, with a black sheet over the wall's plate while it is up and one over its own layer until the new engine's first frame. One for the launch: leaving Preview closes the engine and keeps the process; a helper that cannot start is said once in the log and the Preview's box shows the wall's plate. While the Preview is up the touch screen's fingers go to its helper alone. Since 13-native-6b-19 a half-float wall on a screen that shows P3 is tagged extended Display P3, the page's `open` names `gamut: 'p3'` (the report's `gamut`), and a take or still from it is tagged Display P3 too (`SurfaceRecorder`'s `p3:`, the still's PNG `cHRM`); since 13-native-6b-21 `--upscale <k>` shows the frames k times larger in the measuring window and `--metalfx` enlarges them through MetalFX (on the HDR layer too) instead of bilinearly, the report's wall `gpuMsMeanMetalFX` against `gpuMsMeanOther` ; since 13-native-film-1 `--film-step <fps>` (with `--record`) films frame-stepped: the helper's show clock steps exactly 1/fps a frame (`{"stepped": fps}`), one frame is drawn at a time and each goes to `SurfaceRecorder` (`stepped:`, its time `appended/fps`, not real time) when it is drawn, after `--film-warm <s>` of show; the report's `steppedFilm` counts what was kept, and `npm run nativefilm` drives it; since 54i-13f the app asks the helper's lane every five seconds (`{"lane":true}`, which reads no pixel and so answers on IOSurfaces, where `read` is refused) and the report carries the latest answer as `lane`, with `laneAge` (seconds since it came, null before the first) and `laneAnswers` (how many have come): once a page drives the plate, the ear's hops and the tap's age are `lane.fingers.earHop` and `lane.fingers.tapAge`, read from the results file with no print added to the helper; how the helper comes by the surfaces (13-native-6a-1): by number, the surfaces made with `kIOSurfaceIsGlobal`, unless the app is run with `CG_SURFACE_PORTS=1`. Then `PlateSurfacePorts.swift` checks a name in with launchd (`Sources/CGSurfacePorts`, C: the mach messages, shared with `dawn/DawnIOSurface.cpp` through its header's client), the surfaces are made without the flag, the helper is told the name in `CG_SURFACE_SERVICE` and asks it for each surface by its number, and the app answers with an `IOSurfaceCreateMachPort` right only when the asker is the process it started (the kernel's audit trailer names the pid). The helper's side is `scripts/dawnplate-surfaces.mjs` and dawn.node's `importIOSurfaceByPort`; its stderr line and the classic `ready`'s `by` say which way the surfaces came. `ChromaGlassNative --surface-ports-check` plays both ends in two processes and prints one line, read by `node scripts/macpack.mjs --check` (`scripts/macpack-ports.mjs`); `npm run surfaceports` holds the rest without a Mac. The same `build.sh` repairs a fault of Dawn's own that ended the helper mid-show (a buffer let go of while its map waits, 13-native-9e), and runs `scripts/dawnmaps.mjs` on what it built before it says where the file is. Off by default until the MacBook Pro's reading (`docs/plan/needs/13-native-6a-1-ports-mbp.md`); film frames still go by number (13-native-6a-1b); since 13-native-film-1c, 1e and 1f (`FilmStep.swift`) the page's own show clock steps with it (`stepped` when the page opens, `showStep` before each frame, answered by `src/components/plateMacStep.ts`, `steppedFilm.page` the counts), the next frame is asked the moment the last was handed over rather than on the wall's refresh (`stepAsk`), and `--film`'s pictures are read in order by `FilmSteps` and named by the show time of the frame they go under; `npm run macstep` checks the page's half. The checks that hold this class to its text read every `DawnPlate*.swift` of the folder as one, the class's own file first (`scripts/dawnPlateSource.mjs`, `npm run dawnplatesource`; 13-native-6b-22d), so a function moved from one of these files to another changes no check, and a new file of the class is read the day it is added. Every part of the class is therefore written in a `DawnPlate*.swift` of this folder: an extension of it in a file of any other name, or anywhere else under `mac/`, turns that check red |
| The projector drawn by rays | `RayShow.swift` | Rays above Off on a Mac that traces rays, with the Metal projector open: the `fields` route's bodies drawn by `ChromaGlassRay` and pushed to that wall (`MetalProjector.raysDraw`, `push`), the page's own frames let go while it does. The bridge's `metal-projector` op `rays` (tier, lamp) and `rays-stats` |
| The projector drawn by Metal | `MetalProjector.swift`, `ShowWindowMetal.swift` (the show window's end of it: the page's `metal-projector` messages, the wall opened and closed, the rays on it; an extension of `ShowWindow`, PLAN 13-native-1h-11), `FrameDoor.swift` | View → Projector Drawn by Metal (off by default). The page's frames arrive as bytes POSTed to `cgframe://frame/projector`, the app's own URL scheme, routed by path for whatever else leaves the page this way; the wall presents them through MetalFX on the projector screen's display link. Its window is `Projectors`' (`makeOnWall`), placed and parked as the web-view projector's. The page's side is `src/lib/metalProjector.ts`. Under the helper's plate (PLAN 13-native-1h) the page draws nothing to read back, so the same window is fed by the plate instead: `feedFromPlate` hands `DawnPlate.feedWall` a `PlateFeed`, each finished surface goes to both walls (no door, no 1920 x 1080 cap, the plate's format and gamut), and since PLAN 13-native-1h-2 those surfaces are the WALL's pixels and not the plate's box in the laptop's window: a wall fed by the plate names its whole size as the stage (`stage`, core `PlateStage.wall`: the screen's points times its scale, even sides, a longest side of 8192), the page passes it on as for any wall, and `DawnPlate` makes its surfaces at that size and tells the helper (`staged`; lifted when the wall goes). The surfaces' size is not the size drawn: the engine's stage rule opens a stage past 2880 x 1620 at three quarters each way and its governor climbs or falls from there, the helper's last pass drawing the canvas up over the surface. So the helper says its `canvas` with every frame, `PlateFeed.drew` carries it to the wall before the surface, the wall's stats keep `drawn` (the last) and `drawnLeast` (the smallest since the last reset), and the plate's report says `canvas`. The laptop's own layer shows the same surfaces made smaller, in the stage's shape inside the plate's box. The helper draws next into a surface neither wall still shows (core `PlateWalls.free`, probe `platewalls`). The app's state says `byPlate`, and the page opens this wall whatever the menu's tick says. The stage and the fill are read from the window's screen as it is now (the state's `screenHz` too; the presents ride the layer's own display link), and a change is told to the page (`stageChanged`), so a projector that changes mode in the show is followed. While a wall is fed the helper has one surface more (core `PlateWalls.pool`, 13-native-1h-4), and `WallRate.swift` tells each Metal wall its screen's refresh rate again when its window changes screen or a display changes mode (13-native-1h-9) |
| The page-driven plate's own readings | `DawnPlate.swift`, `DawnPlateReadings.swift` | PLAN 13-native-6b-22, 6b-14l. With `--from-page` and no `--under-page` the app opens two windows, the show's and the plate's own, and the plate's window floats above the show's as it does without the page. Until 2026-12-24 it did not: at the normal level it sat wholly covered by the show's window, and macOS all but stops the display link of a covered window's layer, which is the whole of "the page-driven plate draws four frames a second" (MacBook Pro, built-in 120 Hz display: covered 0.9 to 1.2 frames a second, 4.2 to 4.5 the night before; floated 105 to 119 drawn at 120 Hz; 118.5 without the page). `--plate-behind` keeps the covered placement so that before can be read again. The report's `framesPerSecond` is what the helper drew, not what the window showed: in the same floated runs the wall presented 1252 of 2366 frames, 63 new pictures a second where a run without the page showed 99 (13-native-6b-22b). A page-driven run whose engine never says `ready` writes `<out>-waiting.json` every `--seconds` until it does (`waiting: true`, `waitingFor` in words, the helper's errors, the lines each way and how many are still held), where it used to write nothing at all; in a full report `waiting` is a count, not that flag. Both reports carry `launch` (seconds from the start to each stage: `helper`, `pageOpen`, `pageRect`, `engineOpen`, `ready` or `fault`, `begun`), `windows` (each window's title, frame, level, whether it is visible, occluded or key, and which one is the plate's) and `appActive`; the full one adds `refreshArrivals` (the gaps between the wall's refresh calls in four bands, the seconds spent in gaps over 50 ms and the longest gap), which tells a starved display link (most gaps short, a few of them seconds long) from a slow helper (every gap long). The wall's display rate is `wall.hz`. The three readings' own types (`PlateLaunch`, the start's stages and what a waiting run waits for; `RefreshArrivals`, the gaps between the wall's refreshes; `PlateWindows`, the app's windows as the screen has them) are in `DawnPlateReadings.swift`, beside `DawnPlate.swift` and not in it, because that file is at the 100 KB limit for one file (`npm run sizes`); `DawnPlate.swift` keeps where each is touched. |
| Camera and window films | `FilmCapture.swift`, `CameraRate.swift` (ChromaGlassShellCore), `FilmFollow.swift`, `FrameDoor.swift` | PLAN 13-native-3e, 6b-3e..3i. WKWebView refuses `getDisplayMedia`, so Film → Window asks the app (`__CHROMAGLASS_NATIVE__.filmWindow.pick`, the show window's `film-window` message): the system's own `SCContentSharingPicker` (macOS 14), the pick captured by an `SCStream` into `LiveFilm`'s ring of global BGRA IOSurfaces. The page's `<video>` reads it back as JPEGs from the frame door's served GET route `cgframe://frame/film-window` (`FrameDoor.serve`, the only route that answers with a body, CORS to the page's own origin), drawn into a canvas stream (`src/lib/filmAppWindow.ts`). On the Metal plate the page names the film (`filmPlay`'s `{kind:'window'}` or `{kind:'camera', label}`) and `FilmFollow` hands the helper the window's surfaces, or opens the same camera by name (`AVCaptureSession`) and hands its frames the same way. A camera that runs faster than the plate draws films (120 Hz against 60) is slowed at the device to the plate's rate, or to the slowest it has above that; `CameraRate` picks one of the camera's own rates, since any other ends the app, and the film's state says what was asked and what the camera kept (`cameraRate`, 6b-3k). A film dropped on the page is found on the drag pasteboard by its name and size (`PickedFiles.lookForDropped`, 6b-3f); a new engine is named the film's held frame again, so a paused film or a still window shows at once (`again`, 6b-3i); `Info.plist` lets local http through App Transport Security for the show server's films (6b-3h) |
| The app | `Sources/ChromaGlassNative/` | AppKit and WKWebView: the show's window, the windows the page opens, the menus, the Mac kept awake. `ShowHost.swift` draws the Show menu and answers the page for the controller (`MidiHost.swift`, CoreMIDI) and the system's sound (`SystemSound.swift`, a CoreAudio tap on the output mix). `Projectors.swift` follows the displays and places, fills and parks the projector window; `Saver.swift` saves what the page hands over; `KeepDrawing.swift` keeps a covered show drawing; `FollowDisplay.swift` lets the page's frames follow the screen's own rate (120 on a ProMotion panel) where WebKit holds them near 60; `LiveHost.swift` hands the bridge's `live` and the byte door's `live` route to the core's LiveHelper. `Fingers.swift` is a gesture recognizer for the touch screen's direct touches (macOS 27, `NSIsTouchNative`): on the plates the page names it takes every finger, makes WebKit's own recognizers wait, and sends the fingers to the page (`src/engine/nativeFingers.ts`); anywhere else a finger stays the mouse click it was, so the desks work as before |

## The plate drawn by rays (52-13c, 52-13d)

`Sources/ChromaGlassRay/` is a library with no window in it: bubbles, drops and the
liquid's surfaces as real shapes in Metal's hardware ray tracing (Apple silicon from the
M3), finished by the MetalFX denoiser. `RayRenderer.swift` opens with what a frame is and
why. The app links it to draw the Metal projector (13-native-1b) when the show's Rays
setting is above Off (52-13d): the page POSTs the solver's fields to
`cgframe://frame/fields` (`src/engine/frame/rays.ts`, bytes by `src/lib/rays.ts`),
`RayFields.swift` reads them into a scene and `Sources/ChromaGlassNative/RayShow.swift`
draws each one and pushes it to the wall in the page's frames' place. `cgray-probe` drives
it from a terminal (`live <fields.bin>` is the app's own path, `render --move dx,dy --motion k`
a plate that moves and what the denoiser is told of it, `shaders text` the Metal compiled on a
Mac with no ray tracing), and `npm run raytrace`
holds its pictures to the physics.

| Export | What it is |
|---|---|
| `RayScene` | A frame's scene, in metres: up to two liquid surfaces as grids of heights (the solver's SurfaceHeight), the dye as absorbance a metre, spheres, lights, a camera with a real pupil |
| `RaySphere` | A bubble (soap film above the waterline, liquid against air below it) or a drop of another liquid, exact |
| `RayLight` | The shared optics' `OpticsLight`, field for field: a disc or a ring |
| `RayTier` | `still`, `low`, `high`, `max` and the judge, `reference`: the same physics at fewer pixels, paths and bounces; `phases` and `jitter(_:)`, the places in a pixel its frames look through and how many (eight for each shown pixel a traced one covers, what MetalFX asks) |
| `RayRenderer` | `library(device)` the shaders compiled and nothing else; `load(scene)` then `draw()`: the frame as a Metal texture in linear, unclipped light; `ms` its GPU cost by part; `setMotion(px)` the denoiser's motion; `cellRows(spheres:)` the foam's walls and corners as the shader was given them, for the check; `tone(texture, finish:, into:, bytesPerRow:)` the frame as BGRA bytes for a screen, by the plate's own finish (52-13q: metered exposure, the plate's tone curve, its encode and dimmer) |
| `RayFields` | The page's fields (52-13d) read from their bytes (`init?(Data)`), as a scene lit by the chosen lamp and framed on the plate's own view (`scene(aspect:)`, `lights(_:halfDiagonal:scale:at:)`, `view`, a `RayView`: the plate uv at the picture's middle, the span its height covers, the turntable's turn, `plate(_:)`, `picture(_:)`, `cut(from:)`; 52-13l), with the finish it asks for (`finish`, a `RayFinish`: the exposure, metered in bright field, and the plate's dimmer and Light knee from the body's `CGT1` tail, `dimmer`, `knee`, `finishSent`), the oil lying on the water from its `CGO1` tail (`oil`: its thickness in metres and its Cauchy index; `scene` makes of it a second surface, oil over water; 52-13n) and the denoiser's motion in traced pixels (`motionPixels(width:height:previous:)`, the liquid's travel and the camera's own move from the last fields' view) |
| `RayFinish` | How a traced frame becomes a picture (52-13q): `exposure`, `knee` (the tone curve's, a share of the lamp), `dimmer`, `meter` (divide by what clear liquid passes, so the lamp through it is the white) |

Its laws of light are not written here. `Resources/optics.msl` is
`src/gpu/wgsl/optics.ts` rewritten for Metal by `node scripts/opticsmsl.mjs`, never
edited by hand; change a law in `src/lib/optics.ts` and its WGSL twin, run the script,
and `npm run raytrace` is red until you do. `Resources/trace.msl` is the frame's work.
`node scripts/rayscene.mjs <folder>` writes a solver's plate out of the lab as scene
files (bright field, dark field, dark field under gels: only the lamps differ), with
the plate shader's own pictures of the same square, for judging one against the other.
On a Mac, `npm run raytrace` (under the Mac lock on the owner's) builds `cgray-probe`
and holds the finished pictures to the CPU's answers; anywhere else it fails and says
so, and `npm run raytrace -- --core` is the part that needs no Metal: it compiles the
kernel's own text for the processor (`scripts/raycpu.mjs`) and holds what the denoiser is told
to the geometry, and the foam to its own laws: the walls between pressed bubbles, the liquid thread
where three of them meet and the glinting specks (lines 0j to 0l). Line 0m asks line 14's question of threads drawn wrong on purpose, so the
Mac's reading is known to tell them apart before a Mac is asked.

## Updates and the packed app (13-native-4)

| Part | File | What it does |
|---|---|---|
| The updater's rules | `Sources/ChromaGlassShellCore/UpdateRules.swift` | The Electron app's (desktop/updates.js), for Sparkle: never a restart, a window or a question on its own; nothing fetched while the show is on a projector or live, looked at again ten minutes later; one notification a version, none over a projector; a version found stays found offline; Install Updates Automatically off fetches nothing until a click; Restart to Update mid-show asks first; the assistant is refused, never the room asked. Foundation only, so `npm run macshell -- --core` drives it on Linux (`cgshell-probe updates`, scripts/macshell-updates.mjs) |
| Sparkle | `Sources/ChromaGlassNative/Updater.swift` | Sparkle 2 under those rules: `checkForUpdateInformation` when nothing may be fetched, `checkForUpdatesInBackground` with silent downloads when it may, Sparkle's own window only after a click and only when macOS needs a password to replace the app. Sparkle's scheduler is off; the rules' clock is the only one. The ChromaGlass menu's two items, the bridge's `updates` (state, act, setAuto, onChange on "update") and quiet (provisional) notifications. Linked only into the packed app (`canImport(Sparkle)`), so the package keeps no dependencies |
| The packer | `scripts/macpack.mjs` | "ChromaGlass Native.app" (bundle id `art.chromaglass.native`, beside the Electron app's): the release build, Sparkle without its XPC services, Node (pinned, checksum checked, hardened runtime with only V8's two entitlements: `packaging/node.entitlements`), the server (the Electron build's own file list), the site, the stream's client; signed inside-out, notarized, a .dmg, the .zip Sparkle installs and the EdDSA-signed appcast. NDI's library in `Resources/ndi/` (fetched by `desktop/fetch-ndi.mjs`, never kept in the repository; `scripts/macpack-ndi.mjs`). `--check` holds each of those to the packed app, loads libndi on the packed Node, opens the app to see it serve its own site, tries its licence door (`scripts/macpack-door.mjs`, below), and asks the crash report Worker from the served origin with the address read out of the packed site (`scripts/macpack-workers.mjs`, `npm run macworkers`, PLAN 54n-13) |
| The release | `.github/workflows/desktop.yml` (`native`, `native-release`, `downloads`) | On GitHub's macOS 26 runner. "Publish ChromaGlass Native" on main: `native-v<version>`, never GitHub's "latest" (the Electron app's updater and the site read that one), and the appcast and the .dmg re-uploaded to the fixed `native-feed` release. What went live is then sent to the public `jstevoh/chromaglass-releases`, whose feed is the one installed copies read (`scripts/downloads.mjs`, PLAN.md 19ak-96b) |

The feed's public key is `packaging/sparkle-public-key.txt`; its private half is the
`SPARKLE_ED_PRIVATE_KEY` secret of the `mac-signing` environment and the owner's Mac's
keychain. Not yet: signed deltas (13-native-4c), the assistant's update door in this app
(13-native-4b).

## The bridge is one contract with two hosts

`src/` talks to a Mac app only through `window.__CHROMAGLASS_NATIVE__` and must never
ask which host made it. `npm run macshell` runs `desktop/preload.cjs` and
`Resources/bridge.js` (as the app injects it) and fails on any member one has and the
other lacks, or that differs in kind. A PR that adds a member to one adds it to the
other, or lists it in the check's `OWED` with the step that brings it. Owed today:
none (13.3-7 brought `ndi`, 12-19).

The whole list of what the Electron download has and this app owes, bridge or not, is
Gate A's parity list, PLAN.md 54n-A (`docs/plan/54-gig-instrument-product-2.md`).

And the other way: `metalProjector` is this app's alone (13-native-1b), so Electron's
preload has it too, answering what is true there, that there is none.

`onSystemAudioPcm` differs in one way the page cannot see: in this app, listening is
the ask. The CoreAudio tap starts with the first listener and stops with the last, so
a show on the microphone never lights the Mac's "recording the system's sound" mark.
The page asking to share the screen, which is how the Electron app is asked for the
same sound, is refused here by the web engine's own rule (the app has no public way to
answer it; PLAN.md 13-native-3e) and the page's own code carries on without it.

`systemAudioStats()` (message `system-audio-stats`) answers with the tap's own count,
`SystemSound.stats`: whether it is running, its reason when it could not start, the
frames it has delivered and the loudest sample among them. The app cannot ask macOS
whether it was let hear the system's sound, and a tap that was refused runs and delivers
silence, so the page asks this every two seconds while System audio is chosen and says so
under the source when frames have come for five seconds and every sample was zero
(`src/lib/systemHeard.ts`, `npm run systemheard`; PLAN.md 13-native-3a). Electron's
preload carries the member too and answers null: its picker asks macOS itself.

## The live stream and the recorder (13-native-5)

The page streams and records here exactly as in the Electron app: `src/lib/liveStream.ts`
encodes the plate and the sound with WebCodecs and hands each packet to
`__CHROMAGLASS_NATIVE__.live`, and `src/hooks/useRecorder.ts` runs MediaRecorder on the
plate's canvas and hands the take over as a download (saved to Downloads, as any file the
page hands over). Neither knows which app it is in. What is this app's is everything
under the bridge:

- **The packets are bytes, by the byte door.** The message handler carries property
  lists, where a frame would be an array of numbers, so `live.packet` and `live.config`
  POST their bytes to `cgframe://frame/live`. One request is in flight at a time and
  everything that waited goes in the next, in order: RTMP must see a header before its
  frames, and requests made side by side are not promised to arrive in order.
  `Sources/ChromaGlassShellCore/LiveWire.swift` gives the records' shape. The app refuses
  a body holding anything but the page's four kinds, so the page cannot write the app's
  own control records down the helper's pipe (a start with a key typed by the page, past
  the packed app's rule). A stall that lasts lets the video waiting go to the next
  keyframe in the page (`bridgeDropped` in `state()`), never the sound.
- **The RTMP client is the Electron app's, in a helper.** `Resources/live.mjs` runs
  `desktop/liveSession.js`'s `wireLive`, unchanged, as ipcMain would, in a Node process of
  its own, started at the first `start`: not the show server's process, so a fault in one
  never ends the other. A helper that dies ends its stream, the page is told it failed,
  and the next start brings a new one; nothing restarts a stream by itself.
- **The keys are in the login Keychain** (`LiveKeys.swift`), each a generic password under
  the service `art.chromaglass.native.stream-key`, set, listed by name and date (never the
  key) and removed by the app alone. The helper asks for a key by name when a stream
  starts on one, down its pipe, and holds it only for that stream; the page never has it.
  A packed app never takes a key the page hands over, as Electron's `isPackaged` rule. A
  key kept by the Electron app is in its own file under Chromium's key, which this app
  cannot read without asking: the hand-over asks for the keys once (PLAN 13-native-5a).
  A debug build run from the repository is a new binary each build, so macOS may ask once
  before letting it read a key an older build kept.
- **Under the Metal plate the app encodes the picture (13-native-9c).** With the plate
  drawn by Metal the page's canvas is empty, so a page encoder would send black. Then the
  page sends no video packets: `live.video({outputs, fps, keySeconds, t0Ago})` asks the
  app to encode each output itself, and `live.videoStop()` ends it. `SurfaceStreamer.swift`
  takes the helper's just-shown surfaces (one copy in flight, no faster than the fps),
  crops and scales each through Core Image to its output's size (the core's
  `LiveVideo.swift`: `LiveVideoPlan`, `LiveCrop`, the portrait slice as the page's
  `src/lib/liveCrop.ts` cuts it), lays the page's overlays over it (`LiveOverlay`) and
  encodes the newest on the stream's own clock with one VTCompressionSession per output,
  H.264 SDR Rec.709, repeating the last when no new surface came. Its AVCC goes down the
  helper's pipe as the page's own `V`/`v` records would (`LiveWire.appRecords`), stamped
  in milliseconds from the page's clock so they meet the page's sound, which the page
  still encodes. The song caption, the warnings and the stand-by card are drawn by the
  page and POSTed to `cgframe://frame/liveover` as `[layer][idLen][id][alpha f32][image]`
  (`live.overlay`; an empty image keeps the last, one POST in flight, one waiting per layer
  and output, and `stop`/`videoStop` drop what waits). `state()` carries the app's counts
  under `appVideo`, and `cgshell-probe appconfig|appvideo|appmedia|appwire|plan|crop|over`
  drives the core for `npm run liveappvideo` and `scripts/macshell-live.mjs`.
- **The stand-by card on the Metal wall** (`WallCard.swift`, PLAN 54r-0c-2): the wall has no page
  in it, so the app plays `live/standby.mp4` itself, muted, in an `AVPlayerLayer` above the
  wall's layer; the plate goes on being presented under it. The bridge's
  `metalProjector.standby(on)`, and `state().standby` as `{ on, showing, seconds, reason }`,
  `showing` being the layer uncovered with a decoded picture. Read by `npm run macshell`.

`npm run macshell` proves the core in the cloud (`scripts/macshell-live.mjs`: known packets
byte for byte at an RTMP server of its own, the wire's refusals, the helper killed on air,
the bridge's queue) and on a Mac streams the real plate from the app to both a landscape
and a portrait destination on keys kept in the Keychain, records a take by the Record key
and plays it back. `npm run macshell -- --live-seconds 600` is the ten-minute run.

## Web MIDI is not part of the bridge

The Mac's web engine has no Web MIDI, so the app provides the browser's own door,
`navigator.requestMIDIAccess`, over CoreMIDI (`Resources/midi.js`, `MidiHost.swift`).
`src/hooks/useMidi.ts` does not change and the Electron app, whose engine has Web
MIDI, needs nothing. A port's id is CoreMIDI's unique id, which the Mac keeps across
unplugging. System exclusive is refused, as a browser refuses it unasked. Because no
prompt stands in the way, the page switches MIDI on by itself in this app and lays out an
APC40 mkII that is plugged in (`src/app/useMidiAutoSetup.ts`, `npm run midiautosetup`).

## The screens and the projector

The page finds the wall with the Window Management API, which the Mac's web engine
lacks, so the app provides it as it provides Web MIDI (`Resources/screens.js`): every
NSScreen, in the page's coordinates (down from the main screen's top left; AppKit counts
up from its bottom left, and `Screens.swift` turns one into the other), the permission
granted to the app's own page, and `screenschange` whenever macOS says the displays
changed. `useProjector.ts` and `useCastSession.ts` do not change.

A window the page opens on a screen that is not the show's covers it at once: a
borderless window the size of the screen, above its menu bar, not macOS's full screen,
which would give it a Space of its own and a slide each way, and a window that cannot be
moved until it has left. On the show's own screen (no other screen, the laptop's "Make
it full screen") it is macOS's full screen, which a swipe leaves, never a window over the
desks. When a wall is unplugged its projector becomes a small window in the corner of
the show's screen, behind the show, and goes back up by itself on the next wall plugged
in; macOS on its own would have moved it, full screen, over the desks.

## Files the page hands over

A link with `download` on it (a take, a preset, a report, the settings) is saved to the
Downloads folder under the page's name, made safe and numbered past any file already
there, with no question, as Safari saves; the Dock's Downloads stack bounces for it. A
check's launch saves into its own folder instead.

## A covered show keeps drawing

The engine marks a covered window's page hidden, which stops its animation frames, and
slows a hidden page's timers and process. `KeepDrawing.swift` turns all three off, by the
engine's own setting names, each only if the engine answers to it. A window minimised to
the Dock still stops, whatever it is told, as in a browser; the projector window's own
frames carry the wall then (`askFrame` in src/engine/frame/run.ts). `npm run macshell` measures
both beside a bare web view.

That hide is a window of the app's own, which macOS does not treat as another app's. A
show on a projector is covered by something else: a browser, a mixer, a file window the
operator opens over the desk (PLAN 13-native-1u, a wall seen frozen once under one).
`cgcover` (`Sources/cgcover`) is that other app, a plain opaque square in a process of its
own, and `check-cover-app` (`CoverCheck.swift`, debug builds only) has the app lay it over
the show window, a little larger than it, and answer what macOS then says: whether the
show window still counts as seen, which window is in front, how much of it is hidden, and
where each wall is. `npm run macshell -- --covered` (`scripts/macshell-covered.mjs`) counts
the projector's Metal wall a second at a time: 8 s before the cover, 30 s under it (the
freeze was reported over twenty) and 8 s after, once fed by the page and once by the
helper's plate. Under the cover both what the wall shows and what it is fed must hold four
fifths of the clear rate, over the whole 30 s and over the last three by themselves.
A cover with a title bar and a shadow is not enough: macOS goes on counting the window
under it as seen, and the reading proves nothing.
With an outside screen plugged in, the check's launch keeps off it like any other check's
(`WallPermit.swift`) and the wall opens on the show's screen; `CHROMAGLASS_WALL=1` in the
command puts the wall on the outside screen, which is where the freeze was seen. The
"wall in view" line says which of the two was read.

`npm run macshell -- --windowed` (`scripts/macshell-windowed.mjs`) does the same for the two
things an operator does to the show window itself (PLAN 13-native-6b-27c, 54n-11g). It puts
the window in the Dock for thirty seconds with the wall up, once fed by the page and once by
the helper's plate, and holds the wall to the same four fifths. And with no wall it drags the
window's corner for three seconds, a new size sixty times a second, and reads that no resize
named surfaces already gone, that the plate drew on through the drag and that it ended at the
window's own size. The drag and the readings are `WindowedCheck.swift`, debug builds only.

`CHROMAGLASS_WALL=1 npm run macshell -- --modechange` (`scripts/macshell-modechange.mjs`,
PLAN 13-native-1h-2l) changes the outside screen's mode while the helper's plate feeds its
wall: to another size and back, and to half the clock and back where the screen lists it. It
holds the wall, the surfaces and the engine's canvas to the new size within five seconds, lit
and live, and the screen to being put back as it was. No other run does this. If the app dies
in the middle the screen stays in the other mode until the Displays pane or a log out.

## The screen's own rate

WebKit holds a page's animation frames near 60 a second whatever the display does
(`PreferPageRenderingUpdatesNear60FPSEnabled`, on by default), so on the MacBook Pro's
120 Hz panel the plate got half the frames Chromium gives it (PLAN 13-native-120).
`FollowDisplay.swift` turns the flag off through WebKit's own feature list
(`+[WKPreferences _features]`, `_setEnabled:forFeature:`), only if the engine lists it,
before the web view is made, so the windows the page opens inherit it. `npm run macshell`
reads the show's frames a second focused and with the app in the background, beside a bare
web view, and holds them to the screen's rate on a screen above 100 Hz.

## The licence door

`LicenceDoor.decide` is the whole rule and `Launch.swift` is its only caller. A
release build is packed wherever it runs; a debug build is packed when its binary is
inside an `.app`'s `Contents/MacOS`. A packed app looks for its
server, site and Node only inside itself (13-native-4 puts them there; until then a
packed copy finds no show and says so). `npm run macshell` holds the rule to the
Electron app's and tries it with a Pro key it signs itself.

`node scripts/macpack.mjs --check` tries the door on the real packed app (13-native-4d-2,
`scripts/macpack-door.mjs`). It forges a Pro key with a pair of its own and opens the app
with that key, its public half as `LICENSE_PUBLIC_KEY`, a sign-in emulator and a
`NODE_OPTIONS` hook. First it shows on the packed Node that the forgery works where the door
is open (the key verifies with its public half, the hook runs). Then the opened app's server must
answer Free with sign-in required, refuse the forged key (403), leave no hook mark and name what
it dropped in `host.log`. When the run holds the one-time check key (desktop.yml), a key signed
with it must unlock Pro, so the door is shown open to the right key too. Last, it copies the binary
out of its bundle and runs it with the network off and every repository and Node variable
pointing into the app. Released builds are always packed, so it must drop them all, say it could
not find its show and serve nothing. The page's own lines under WebKit with the network off are an
owner's-Mac reading (`docs/plan/needs/13-native-4d-2-mac.md`).

## Running it

```sh
npm run build                      # the site the app opens
cd mac && swift run ChromaGlassNative
npm run macshell                   # the check; -- --core leaves the app out
npm run macshell -- --projector    # only the Projector menu, pressed on the projector plugged in
npm run macshell -- --showmode     # only Show mode, on this Mac's own settings: switched off, killed, put back
npm run raytrace                   # the ray tracer's check (Metal ray tracing; -- --bench prints each tier's cost)
```

A launch with `--check-eval` or `--dawn-plate` (every film, soak and check) stays on the laptop's own
screen with a projector plugged in. A test of the projector itself asks for it: `CHROMAGLASS_WALL=1`,
which `npm run macshell -- --projector` sets for itself. A build from before 2026-12-24 does not know the
switch and still draws on the wall.

Environment, named as the Electron app names them: `CHROMAGLASS_USER_DATA` (the app's
folder; default `~/Library/Application Support/ChromaGlass Native`), `CHROMAGLASS_QUERY`
(added to the show's address, `?debug` for the checks), `CHROMAGLASS_OFFLINE` (nothing
leaves this Mac), `CHROMAGLASS_REQUIRE_SIGNIN` (the licence door), `CHROMAGLASS_REPO`
and `CHROMAGLASS_NODE` (where the repository and Node are, when not found by
themselves). A debug build run from the repository also takes `--check-eval <file>`,
which the check uses to read the plate, and then answers the check's own questions
(the menu as the bar holds it, a pick without a mouse, two virtual MIDI ports, what
the sound tap heard, the app's own process id, the show's window closed as its red
button closes it); a release build has neither, and a packed one ignores the flag.

The first time the show asks for the microphone, a camera or the system's sound,
macOS asks the person. The sentences it shows are in `Sources/ChromaGlassNative/Info.plist`,
which is written into the binary until 13-native-4 makes a real app bundle. Run from a
terminal, macOS puts the question to the terminal's app, not to this one.

## What it needs

macOS 26 or newer, on Apple silicon. That is where the system's web engine draws
WebGPU. Measured on the owner's Mac (macOS 27.2) on 2026-11-28, in a WKWebView:
`shader-f16`, `timestamp-query`, `float32-filterable`, `texture-formats-tier1` and
`tier2`, an `rgba16float` canvas with extended tone mapping, WebGPU and
`OffscreenCanvas` in workers, WebCodecs, MediaRecorder, WebRTC and AudioWorklet are all
there. Missing: Web MIDI, `getScreenDetails` and the `subgroups` shader feature. Web
MIDI and the screens the app now provides.

## What this costs

- **A Node runtime in the app**, for the helper, once it is packed (13-native-4). The
  alternative is the show server rewritten in Swift, all of `server/`, which `npm run show`
  also runs, kept equal by hand for ever.
- **The stream's client is Node too.** A packed app carries `desktop/liveSession.js`,
  `live.js` and `rtmp.js` beside the server (13-native-4a): the helper finds them in the
  `desktop/` folder next to the `server/` it runs.
- **Two Mac apps until the hand-over.** A desktop-only feature lands in both, held by
  the bridge check above.
- **No frame leaves a web view without a copy.** The projector drawn by Metal pays it
  today (13-native-1b): each frame is copied off the GPU in the page, through memory to
  the app and into a surface, 3.7 MB at 1280 x 720. Measured on the Air with the show at
  60: the web engine's process at 36 to 46% of a core against 22% for the web-view
  projector, and 73 to 87 ms from draw to glass against an estimated 30 to 50. With the
  show GPU-bound the copy waits behind the show's own queue (~205 ms) and the wall falls
  to 11 to 14 frames a second, so it is a choice, not the default. Syphon and NDI from
  this app pay the same until the plate is drawn outside the page (13-native-6), which
  waits on the engine leaving the page (§50c, §50d, 52-12).

## The order

PLAN.md §13 "The native Mac app" holds the steps, 13-native-1 to 13-native-8, and the
two gates: 13-native-1, 13-native-1b (the projector drawn by Metal), 13-native-2a,
13-native-2b, 13-native-2e, 13-native-3 and 13-native-5 shipped. The Metal passes themselves are
`native/metal/`'s: this app links that library (`Sources/CGMetalWall/`) and gives it a
layer of its own.
